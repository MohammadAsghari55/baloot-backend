import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import TokenService from "../services/token.service.js";
import config from "../config/env.index.js";

describe("TokenService", () => {
  const tokenService = new TokenService();

  describe("hashRefreshToken", () => {
    it("returns the same hash for the same input (deterministic)", () => {
      const token = "abc-123-xyz";

      const hash1 = tokenService.hashRefreshToken(token);
      const hash2 = tokenService.hashRefreshToken(token);

      expect(hash1).toBe(hash2);
    });

    it("returns different hashes for different inputs", () => {
      const hash1 = tokenService.hashRefreshToken("token-a");
      const hash2 = tokenService.hashRefreshToken("token-b");

      expect(hash1).not.toBe(hash2);
    });

    it("returns a hex string of 64 characters (SHA256)", () => {
      const hash = tokenService.hashRefreshToken("any-token");

      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });
  });

  describe("generateTokenPair", () => {
    it("returns accessToken, refreshToken, and hashedRefreshToken", async () => {
      const pair = await tokenService.generateTokenPair(
        "user-1",
        "device-1",
        "user",
        "full",
      );

      expect(typeof pair.accessToken).toBe("string");
      expect(typeof pair.refreshToken).toBe("string");
      expect(typeof pair.hashedRefreshToken).toBe("string");
      expect(pair.accessToken.length).toBeGreaterThan(0);
      expect(pair.refreshToken.length).toBeGreaterThan(0);
      expect(pair.hashedRefreshToken.length).toBeGreaterThan(0);
    });

    it("returns hashedRefreshToken that matches hashRefreshToken(refreshToken)", async () => {
      const pair = await tokenService.generateTokenPair(
        "user-1",
        "device-1",
        "user",
        "full",
      );

      const expectedHash = tokenService.hashRefreshToken(pair.refreshToken);
      expect(pair.hashedRefreshToken).toBe(expectedHash);
    });
  });

  describe("verifyAccessToken", () => {
    it("returns the payload for a valid token", () => {
      const token = tokenService.generateAccessToken(
        "user-1",
        "device-1",
        "user",
        "full",
      );

      const payload = tokenService.verifyAccessToken(token);

      expect(payload.userId).toBe("user-1");
      expect(payload.deviceId).toBe("device-1");
      expect(payload.role).toBe("user");
      expect(payload.accessType).toBe("full");
    });

    it("throws TokenExpiredError for an expired token", () => {
      const expiredToken = jwt.sign(
        { userId: "u", deviceId: "d", role: "user", accessType: "full" },
        config.JWT_ACCESS_SECRET,
        { expiresIn: -60 },
      );

      expect(() => tokenService.verifyAccessToken(expiredToken)).toThrow(
        jwt.TokenExpiredError,
      );
    });

    it("throws JsonWebTokenError (NOT TokenExpiredError) for a token signed with a wrong secret", () => {
      const forgedToken = jwt.sign(
        {
          userId: "hacker",
          deviceId: "d",
          role: "super_admin",
          accessType: "full",
        },
        "wrong-secret-at-least-32-characters-long!!",
        { expiresIn: 900 },
      );

      try {
        tokenService.verifyAccessToken(forgedToken);
        expect.fail("verifyAccessToken should have thrown for forged token");
      } catch (error) {
        expect(error).toBeInstanceOf(jwt.JsonWebTokenError);
        expect(error).not.toBeInstanceOf(jwt.TokenExpiredError);
      }
    });

    it("throws for a malformed token string", () => {
      expect(() => tokenService.verifyAccessToken("not-a-jwt")).toThrow();
    });
  });

  describe("decodeAccessToken", () => {
    it("returns the payload for a valid token", () => {
      const token = tokenService.generateAccessToken(
        "user-1",
        "device-1",
        "admin",
        "limited",
      );

      const payload = tokenService.decodeAccessToken(token);

      expect(payload).not.toBeNull();
      expect(payload!.userId).toBe("user-1");
      expect(payload!.deviceId).toBe("device-1");
      expect(payload!.role).toBe("admin");
      expect(payload!.accessType).toBe("limited");
    });

    it("returns the payload even for an expired token (decode does not verify)", () => {
      const expiredToken = jwt.sign(
        { userId: "u", deviceId: "d", role: "user", accessType: "full" },
        config.JWT_ACCESS_SECRET,
        { expiresIn: -60 },
      );

      const payload = tokenService.decodeAccessToken(expiredToken);

      expect(payload).not.toBeNull();
      expect(payload!.userId).toBe("u");
      expect(payload!.deviceId).toBe("d");
      expect(payload!.role).toBe("user");
      expect(payload!.accessType).toBe("full");
    });

    it("returns null for a malformed token", () => {
      const payload = tokenService.decodeAccessToken("not-a-jwt");

      expect(payload).toBeNull();
    });
  });
});
