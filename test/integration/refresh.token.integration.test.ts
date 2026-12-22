import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import jwt from "jsonwebtoken";
import config from "../../src/infrastructure/config/env.index.js";
import pool from "../../src/infrastructure/database/pg.client.js";
import redisService from "../../src/infrastructure/redis/redis.service.js";
import { truncateAll, createTestUser } from "../helpers/postgres.helper.js";
import { flushTestDb, getTestRedisKeys } from "../helpers/redis.helper.js";

function getCookieValue(
  res: request.Response,
  name: string,
): string | undefined {
  const setCookie = res.headers["set-cookie"];
  if (!setCookie) return undefined;
  const arr = Array.isArray(setCookie) ? setCookie : [setCookie];
  const found = arr.find((c: string) => c.startsWith(`${name}=`));
  if (!found) return undefined;
  return found.split(";")[0].replace(`${name}=`, "");
}

async function loginAndGetTokens(
  email: string,
  password: string,
): Promise<{
  accessToken: string;
  refreshToken: string;
}> {
  const loginRes = await request(app)
    .post("/api/v1/common/auth/login")
    .send({ identifier: email, password });

  expect(loginRes.status).toBe(200);

  return {
    accessToken: getCookieValue(loginRes, "accessToken")!,
    refreshToken: getCookieValue(loginRes, "refreshToken")!,
  };
}

describe("POST /api/v1/common/auth/refresh", () => {
  beforeEach(async () => {
    await truncateAll();
    await flushTestDb();
  });

  it("returns 200 with rotated tokens for a valid refresh token", async () => {
    const { user, password } = await createTestUser({ tokenVersion: 6 });

    const { accessToken, refreshToken: oldRefreshToken } =
      await loginAndGetTokens(user.email, password);

    const res = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=${accessToken}`,
        `refreshToken=${oldRefreshToken}`,
      ]);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe("Token refreshed successfully");

    const newAccessToken = getCookieValue(res, "accessToken")!;
    const newRefreshToken = getCookieValue(res, "refreshToken")!;
    expect(newAccessToken).toBeDefined();
    expect(newRefreshToken).toBeDefined();
    expect(newRefreshToken).not.toBe(oldRefreshToken);

    const revokedRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );
    expect(revokedRows.rowCount).toBe(1);

    const activeRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeRows.rowCount).toBe(1);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(6);
  });

  it("rotates tokens on consecutive refreshes (accumulates revoked rows)", async () => {
    const { user, password } = await createTestUser({ tokenVersion: 2 });

    const { accessToken, refreshToken: firstRefreshToken } =
      await loginAndGetTokens(user.email, password);

    const firstRes = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=${accessToken}`,
        `refreshToken=${firstRefreshToken}`,
      ]);
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.success).toBe(true);
    expect(firstRes.body.message).toBe("Token refreshed successfully");

    const secondAccessToken = getCookieValue(firstRes, "accessToken")!;
    const secondRefreshToken = getCookieValue(firstRes, "refreshToken")!;
    expect(secondAccessToken).toBeDefined();
    expect(secondRefreshToken).toBeDefined();
    expect(secondRefreshToken).not.toBe(firstRefreshToken);

    const secondRes = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=${secondAccessToken}`,
        `refreshToken=${secondRefreshToken}`,
      ]);
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.success).toBe(true);
    expect(secondRes.body.message).toBe("Token refreshed successfully");

    const thirdAccessToken = getCookieValue(secondRes, "accessToken")!;
    const thirdRefreshToken = getCookieValue(secondRes, "refreshToken")!;
    expect(thirdAccessToken).toBeDefined();
    expect(thirdRefreshToken).toBeDefined();
    expect(thirdRefreshToken).not.toBe(firstRefreshToken);
    expect(thirdRefreshToken).not.toBe(secondRefreshToken);

    const revokedRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );
    expect(revokedRows.rowCount).toBe(2);

    const activeRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeRows.rowCount).toBe(1);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(2);
  });

  it("returns 401 INVALID_REFRESH_TOKEN (not INVALID_ACCESS_TOKEN) when both cookies are missing", async () => {
    const res = await request(app).post("/api/v1/common/auth/refresh");

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_REFRESH_TOKEN");
  });

  it("returns 401 INVALID_ACCESS_TOKEN when only refreshToken is provided (no accessToken)", async () => {
    const { user, password } = await createTestUser();
    const { refreshToken } = await loginAndGetTokens(user.email, password);

    const res = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [`refreshToken=${refreshToken}`]);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_ACCESS_TOKEN");

    const revokedRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );
    expect(revokedRows.rowCount).toBe(0);

    const activeRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeRows.rowCount).toBe(1);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(1);
  });

  it("returns 401 INVALID_REFRESH_TOKEN when only accessToken is provided (no refreshToken)", async () => {
    const { user, password } = await createTestUser();
    const { accessToken } = await loginAndGetTokens(user.email, password);

    const res = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [`accessToken=${accessToken}`]);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_REFRESH_TOKEN");

    const revokedRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );
    expect(revokedRows.rowCount).toBe(0);

    const activeRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeRows.rowCount).toBe(1);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(1);
  });

  it("returns 401 INVALID_ACCESS_TOKEN when the accessToken is malformed", async () => {
    const { user, password } = await createTestUser();
    const { refreshToken } = await loginAndGetTokens(user.email, password);

    const res = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=not-a-valid-jwt`,
        `refreshToken=${refreshToken}`,
      ]);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_ACCESS_TOKEN");

    const revokedRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );
    expect(revokedRows.rowCount).toBe(0);

    const activeRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeRows.rowCount).toBe(1);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(1);
  });

  it("returns 401 INVALID_REFRESH_TOKEN when the refreshToken does not match the stored hash", async () => {
    const { user, password } = await createTestUser();
    const { accessToken } = await loginAndGetTokens(user.email, password);

    const res = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=${accessToken}`,
        `refreshToken=wrong-token-value`,
      ]);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_REFRESH_TOKEN");

    const revokedRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );
    expect(revokedRows.rowCount).toBe(0);

    const activeRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeRows.rowCount).toBe(1);

    const blacklistKeys = await getTestRedisKeys("blacklist:*");
    expect(blacklistKeys).toHaveLength(0);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(1);
  });

  it("returns 401 REFRESH_TOKEN_EXPIRED when both the access token and the refresh token are expired", async () => {
    const { user, password } = await createTestUser();
    const { refreshToken } = await loginAndGetTokens(user.email, password);

    const tokenRow = await pool.query(
      `SELECT device_id FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    const deviceId = tokenRow.rows[0].device_id;

    const expiredAccessToken = jwt.sign(
      {
        userId: user.id,
        deviceId,
        role: user.role,
        accessType: "full",
      },
      config.JWT_ACCESS_SECRET,
      { expiresIn: -60 },
    );

    await pool.query(
      `UPDATE refresh_token SET expires_at = NOW() - interval '1 second'
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );

    const res = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=${expiredAccessToken}`,
        `refreshToken=${refreshToken}`,
      ]);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("REFRESH_TOKEN_EXPIRED");

    const revokedRows = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );
    expect(revokedRows.rowCount).toBe(0);

    const activeRows = await pool.query(
      `SELECT expires_at FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeRows.rowCount).toBe(1);
    expect(new Date(activeRows.rows[0].expires_at) < new Date()).toBe(true);

    const blacklistKeys = await getTestRedisKeys("blacklist:*");
    expect(blacklistKeys).toHaveLength(0);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(1);
  });

  it("returns 401 INVALID_REFRESH_TOKEN when a previously-rotated refresh token is reused", async () => {
    const { user, password } = await createTestUser();
    const { accessToken, refreshToken } = await loginAndGetTokens(
      user.email,
      password,
    );

    const firstRes = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=${accessToken}`,
        `refreshToken=${refreshToken}`,
      ]);
    expect(firstRes.status).toBe(200);

    const revokedAfterFirst = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );
    expect(revokedAfterFirst.rowCount).toBe(1);

    const activeAfterFirst = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeAfterFirst.rowCount).toBe(1);

    const blacklistAfterFirst = await getTestRedisKeys("blacklist:*");
    expect(blacklistAfterFirst).toHaveLength(1);

    const res = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=${accessToken}`,
        `refreshToken=${refreshToken}`,
      ]);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_REFRESH_TOKEN");

    const revokedAfterSecond = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );
    expect(revokedAfterSecond.rowCount).toBe(1);

    const activeAfterSecond = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeAfterSecond.rowCount).toBe(1);

    const blacklistAfterSecond = await getTestRedisKeys("blacklist:*");
    expect(blacklistAfterSecond).toHaveLength(1);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(1);
  });

  it("returns 401 INVALID_REFRESH_TOKEN when the refresh token has no active row in the database", async () => {
    const { user, password } = await createTestUser();
    const { accessToken, refreshToken } = await loginAndGetTokens(
      user.email,
      password,
    );

    const logoutRes = await request(app)
      .post("/api/v1/common/authProtected/logout")
      .set("Cookie", [
        `accessToken=${accessToken}`,
        `refreshToken=${refreshToken}`,
      ]);
    expect(logoutRes.status).toBe(200);

    const totalAfterLogout = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1`,
      [user.id],
    );
    expect(totalAfterLogout.rowCount).toBe(1);

    const activeAfterLogout = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeAfterLogout.rowCount).toBe(0);

    const res = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=${accessToken}`,
        `refreshToken=${refreshToken}`,
      ]);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_REFRESH_TOKEN");

    const totalAfterFailed = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1`,
      [user.id],
    );
    expect(totalAfterFailed.rowCount).toBe(1);

    const activeAfterFailed = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(activeAfterFailed.rowCount).toBe(0);

    const blacklistKeys = await getTestRedisKeys("blacklist:*");
    expect(blacklistKeys).toHaveLength(0);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(1);
  });

  it("returns 401 INVALID_REFRESH_TOKEN when access token is expired and the refresh token has no record in the database", async () => {
    const { user } = await createTestUser({ tokenVersion: 1 });

    const expiredAccessToken = jwt.sign(
      {
        userId: user.id,
        deviceId: "no-db-row-device",
        role: user.role,
        accessType: "full",
      },
      config.JWT_ACCESS_SECRET,
      { expiresIn: -60 },
    );

    const res = await request(app)
      .post("/api/v1/common/auth/refresh")
      .set("Cookie", [
        `accessToken=${expiredAccessToken}`,
        `refreshToken=some-random-token-not-in-db`,
      ]);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_REFRESH_TOKEN");

    const allTokens = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1`,
      [user.id],
    );
    expect(allTokens.rowCount).toBe(0);

    const blacklistKeys = await getTestRedisKeys("blacklist:*");
    expect(blacklistKeys).toHaveLength(0);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(0);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBeNull();
  });
});
