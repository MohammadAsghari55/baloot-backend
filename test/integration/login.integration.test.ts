import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import pool from "../../src/infrastructure/database/pg.client.js";
import redisService from "../../src/infrastructure/redis/redis.service.js";
import {
  truncateAll,
  createTestUser,
  createVerificationCode,
} from "../helpers/postgres.helper.js";
import { flushTestDb, getTestRedisKeys } from "../helpers/redis.helper.js";

async function expectNoRedisState(userId: string): Promise<void> {
  const sessionKeys = await getTestRedisKeys(`session:${userId}:*`);
  expect(sessionKeys).toHaveLength(0);
  const version = await redisService.get(`version:${userId}`);
  expect(version).toBeNull();
}

describe("POST /api/v1/common/auth/login", () => {
  beforeEach(async () => {
    await truncateAll();
    await flushTestDb();
  });

  it("returns 200 with auth cookies for valid credentials", async () => {
    const { user, password } = await createTestUser({ tokenVersion: 7 });

    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const cookies = res.headers["set-cookie"];
    expect(cookies).toBeDefined();

    const cookieHeader = Array.isArray(cookies) ? cookies.join("; ") : cookies;
    expect(cookieHeader).toContain("accessToken=");
    expect(cookieHeader).toContain("refreshToken=");

    const tokenRow = await pool.query(
      `SELECT * FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );
    expect(tokenRow.rowCount).toBe(1);

    const deviceId = tokenRow.rows[0].device_id;

    const session = await redisService.get<{ status: string; version: number }>(
      `session:${user.id}:${deviceId}`,
    );
    expect(session).not.toBeNull();
    expect(session!.status).toBe("active");
    expect(session!.version).toBe(7);

    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(7);
  });

  it("returns 401 when the password is wrong", async () => {
    const { user } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password: "WrongPass@456" });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");

    const userRow = await pool.query(
      `SELECT wrong_password_number, wrong_password_until FROM users WHERE id = $1`,
      [user.id],
    );
    expect(userRow.rows[0].wrong_password_number).toBe(1);
    expect(userRow.rows[0].wrong_password_until).toBeNull();

    await expectNoRedisState(user.id);
  });

  it("returns 400 VALIDATION_ERROR when password is missing", async () => {
    const { user } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details).toBeDefined();

    const userRow = await pool.query(
      `SELECT wrong_password_number, wrong_password_until FROM users WHERE id = $1`,
      [user.id],
    );
    expect(userRow.rows[0].wrong_password_number).toBe(0);
    expect(userRow.rows[0].wrong_password_until).toBeNull();

    await expectNoRedisState(user.id);
  });

  it("returns 401 when the identifier does not exist", async () => {
    const res = await request(app).post("/api/v1/common/auth/login").send({
      identifier: "nonexistent@example.com",
      password: "TestPass@123",
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("returns 403 EMAIL_NOT_VERIFIED when email is unverified and no code is provided", async () => {
    const { user, password } = await createTestUser({
      isEmailVerified: false,
    });

    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("EMAIL_NOT_VERIFIED");

    await expectNoRedisState(user.id);
  });

  it("returns 400 INVALID_VERIFICATION_CODE when email is unverified and code is wrong", async () => {
    const { user, password } = await createTestUser({
      isEmailVerified: false,
    });
    await createVerificationCode(user.id, "111111");

    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password, code: "999999" });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_VERIFICATION_CODE");

    const userRow = await pool.query(
      `SELECT is_email_verified FROM users WHERE id = $1`,
      [user.id],
    );
    expect(userRow.rows[0].is_email_verified).toBe(false);

    const verificationRow = await pool.query(
      `SELECT * FROM email_verifications WHERE user_id = $1`,
      [user.id],
    );
    expect(verificationRow.rowCount).toBe(1);

    await expectNoRedisState(user.id);
  });

  it("returns 400 INVALID_VERIFICATION_CODE when the verification code is expired", async () => {
    const { user, password } = await createTestUser({ isEmailVerified: false });
    await createVerificationCode(user.id, "123456", -60_000);

    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password, code: "123456" });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_VERIFICATION_CODE");

    const verificationRow = await pool.query(
      `SELECT * FROM email_verifications WHERE user_id = $1`,
      [user.id],
    );
    expect(verificationRow.rowCount).toBe(1);

    await expectNoRedisState(user.id);
  });

  it("returns 400 INVALID_VERIFICATION_CODE when code is provided but no verification record exists", async () => {
    const { user, password } = await createTestUser({ isEmailVerified: false });

    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password, code: "123456" });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_VERIFICATION_CODE");

    const verificationRow = await pool.query(
      `SELECT * FROM email_verifications WHERE user_id = $1`,
      [user.id],
    );
    expect(verificationRow.rowCount).toBe(0);

    await expectNoRedisState(user.id);
  });

  it("returns 200 and verifies the email when the correct code is provided", async () => {
    const { user, password } = await createTestUser({
      isEmailVerified: false,
    });
    await createVerificationCode(user.id, "123456");

    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password, code: "123456" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const userRow = await pool.query(
      `SELECT is_email_verified FROM users WHERE id = $1`,
      [user.id],
    );
    expect(userRow.rows[0].is_email_verified).toBe(true);

    const verificationRow = await pool.query(
      `SELECT * FROM email_verifications WHERE user_id = $1`,
      [user.id],
    );
    expect(verificationRow.rowCount).toBe(0);

    const sessionKeys = await getTestRedisKeys(`session:${user.id}:*`);
    expect(sessionKeys).toHaveLength(1);
    const version = await redisService.get<number>(`version:${user.id}`);
    expect(version).toBe(1);
  });

  it("returns 403 ACCOUNT_LOCKED when the account is already locked", async () => {
    const { user, password } = await createTestUser({
      wrongPasswordUntil: new Date(Date.now() + 60_000),
    });

    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("ACCOUNT_LOCKED");

    const userRow = await pool.query(
      `SELECT wrong_password_number, wrong_password_until FROM users WHERE id = $1`,
      [user.id],
    );
    expect(userRow.rows[0].wrong_password_number).toBe(0);
    expect(userRow.rows[0].wrong_password_until).not.toBeNull();

    await expectNoRedisState(user.id);
  });

  it("locks the account after 3 wrong password attempts", async () => {
    const { user, password } = await createTestUser();

    const res1 = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password: "WrongPass@1" });
    expect(res1.status).toBe(401);
    expect(res1.body.success).toBe(false);
    expect(res1.body.error.code).toBe("INVALID_CREDENTIALS");

    const row1 = await pool.query(
      `SELECT wrong_password_number, wrong_password_until FROM users WHERE id = $1`,
      [user.id],
    );
    expect(row1.rows[0].wrong_password_number).toBe(1);
    expect(row1.rows[0].wrong_password_until).toBeNull();

    const res2 = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password: "WrongPass@2" });
    expect(res2.status).toBe(401);
    expect(res2.body.success).toBe(false);
    expect(res2.body.error.code).toBe("INVALID_CREDENTIALS");

    const row2 = await pool.query(
      `SELECT wrong_password_number, wrong_password_until FROM users WHERE id = $1`,
      [user.id],
    );
    expect(row2.rows[0].wrong_password_number).toBe(2);
    expect(row2.rows[0].wrong_password_until).toBeNull();

    const res3 = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password: "WrongPass@3" });
    expect(res3.status).toBe(403);
    expect(res3.body.success).toBe(false);
    expect(res3.body.error.code).toBe("ACCOUNT_LOCKED");

    const row3 = await pool.query(
      `SELECT wrong_password_number, wrong_password_until FROM users WHERE id = $1`,
      [user.id],
    );
    expect(row3.rows[0].wrong_password_number).toBe(0);
    expect(row3.rows[0].wrong_password_until).not.toBeNull();

    const res4 = await request(app)
      .post("/api/v1/common/auth/login")
      .send({ identifier: user.email, password });

    expect(res4.status).toBe(403);
    expect(res4.body.success).toBe(false);
    expect(res4.body.error.code).toBe("ACCOUNT_LOCKED");

    const row4 = await pool.query(
      `SELECT wrong_password_number, wrong_password_until FROM users WHERE id = $1`,
      [user.id],
    );
    expect(row4.rows[0].wrong_password_number).toBe(0);
    expect(row4.rows[0].wrong_password_until).not.toBeNull();

    await expectNoRedisState(user.id);
  });

  it("returns 400 INVALID_JSON when the request body is not valid JSON", async () => {
    const res = await request(app)
      .post("/api/v1/common/auth/login")
      .set("Content-Type", "application/json")
      .send("{not valid json");

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });
});
