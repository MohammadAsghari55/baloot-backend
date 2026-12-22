import { describe, it, expect, vi } from "vitest";
import jwt from "jsonwebtoken";
import { Request, Response } from "express";
import tokenExtractorMiddleware from "../token.extractor.middleware.js";
import ITokenService from "../../domains/user/Interfaces/itoken.service.js";

describe("tokenExtractorMiddleware", () => {
  const makeReq = (cookies: Record<string, string> = {}): Request => {
    return { cookies } as unknown as Request;
  };

  const res = {} as Response;

  const makeMockTokenService = () => {
    const verifyAccessToken = vi.fn();
    const decodeAccessToken = vi.fn();
    const mockTokenService = {
      verifyAccessToken,
      decodeAccessToken,
    } as unknown as ITokenService;
    return { mockTokenService, verifyAccessToken, decodeAccessToken };
  };

  it("sets all request properties to null and tokenValidation false when no access token cookie is present", () => {
    const { mockTokenService, verifyAccessToken } = makeMockTokenService();
    const middleware = tokenExtractorMiddleware(mockTokenService);
    const req = makeReq({});
    const next = vi.fn();

    middleware(req, res, next);

    expect(req.userId).toBeNull();
    expect(req.deviceId).toBeNull();
    expect(req.role).toBeNull();
    expect(req.accessType).toBeNull();
    expect(req.tokenValidation).toBe(false);
    expect(next).toHaveBeenCalledTimes(1);
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  it("sets request properties from the payload when the token is valid", () => {
    const { mockTokenService, verifyAccessToken } = makeMockTokenService();
    verifyAccessToken.mockReturnValue({
      userId: "user-1",
      deviceId: "device-1",
      role: "user",
      accessType: "full",
    });

    const middleware = tokenExtractorMiddleware(mockTokenService);
    const req = makeReq({ accessToken: "valid-token" });
    const next = vi.fn();

    middleware(req, res, next);

    expect(req.userId).toBe("user-1");
    expect(req.deviceId).toBe("device-1");
    expect(req.role).toBe("user");
    expect(req.accessType).toBe("full");
    expect(req.tokenValidation).toBe(true);
    expect(verifyAccessToken).toHaveBeenCalledWith("valid-token");
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("decodes the payload and sets tokenValidation false when the token is expired", () => {
    const { mockTokenService, verifyAccessToken, decodeAccessToken } =
      makeMockTokenService();
    verifyAccessToken.mockImplementation(() => {
      throw new jwt.TokenExpiredError("jwt expired", new Date());
    });
    decodeAccessToken.mockReturnValue({
      userId: "user-1",
      deviceId: "device-1",
      role: "user",
      accessType: "full",
    });

    const middleware = tokenExtractorMiddleware(mockTokenService);
    const req = makeReq({ accessToken: "expired-token" });
    const next = vi.fn();

    middleware(req, res, next);

    expect(req.userId).toBe("user-1");
    expect(req.deviceId).toBe("device-1");
    expect(req.role).toBe("user");
    expect(req.accessType).toBe("full");
    expect(req.tokenValidation).toBe(false);
    expect(decodeAccessToken).toHaveBeenCalledWith("expired-token");
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("sets all request properties to null and tokenValidation false when the token is invalid (non-expiry error)", () => {
    const { mockTokenService, verifyAccessToken, decodeAccessToken } =
      makeMockTokenService();
    verifyAccessToken.mockImplementation(() => {
      throw new jwt.JsonWebTokenError("invalid signature");
    });

    const middleware = tokenExtractorMiddleware(mockTokenService);
    const req = makeReq({ accessToken: "invalid-token" });
    const next = vi.fn();

    middleware(req, res, next);

    expect(req.userId).toBeNull();
    expect(req.deviceId).toBeNull();
    expect(req.role).toBeNull();
    expect(req.accessType).toBeNull();
    expect(req.tokenValidation).toBe(false);
    expect(decodeAccessToken).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("sets all request properties to null when the token is expired and decode returns null", () => {
    const { mockTokenService, verifyAccessToken, decodeAccessToken } =
      makeMockTokenService();
    verifyAccessToken.mockImplementation(() => {
      throw new jwt.TokenExpiredError("jwt expired", new Date());
    });
    decodeAccessToken.mockReturnValue(null);

    const middleware = tokenExtractorMiddleware(mockTokenService);
    const req = makeReq({ accessToken: "expired-malformed-token" });
    const next = vi.fn();

    middleware(req, res, next);

    expect(req.userId).toBeNull();
    expect(req.deviceId).toBeNull();
    expect(req.role).toBeNull();
    expect(req.accessType).toBeNull();
    expect(req.tokenValidation).toBe(false);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
