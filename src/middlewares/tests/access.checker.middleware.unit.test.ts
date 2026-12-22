import { describe, it, expect, vi } from "vitest";
import { Request, Response } from "express";
import accessCheckerMiddleware from "../access.checker.middleware.js";
import IUserApplicationService from "../../domains/user/Interfaces/iuser.application.service.js";
import ITokenManagementApplicationService from "../../domains/user/Interfaces/itoken.management.application.service.js";
import ISessionService from "../../domains/user/Interfaces/isession.service.js";
import AppError from "../../shared/errors/app.error.js";

describe("accessCheckerMiddleware", () => {
  const makeReq = (overrides: Record<string, unknown> = {}): Request => {
    return {
      userId: "user-1",
      deviceId: "device-1",
      role: "user",
      tokenValidation: true,
      accessType: "full",
      ...overrides,
    } as unknown as Request;
  };

  const res = {} as Response;

  const setup = () => {
    const getSession = vi.fn();
    const setSession = vi.fn();
    const getVersion = vi.fn();
    const setVersion = vi.fn();
    const readById = vi.fn();
    const readActiveToken = vi.fn();

    const sessionService = {
      getSession,
      setSession,
      getVersion,
      setVersion,
    } as unknown as ISessionService;

    const userApplicationService = {
      readById,
    } as unknown as IUserApplicationService;

    const tokenManagementApplicationService = {
      readActiveToken,
    } as unknown as ITokenManagementApplicationService;

    const middleware = accessCheckerMiddleware(
      userApplicationService,
      tokenManagementApplicationService,
      sessionService,
      604800,
    );

    return {
      middleware,
      getSession,
      setSession,
      getVersion,
      setVersion,
      readById,
      readActiveToken,
    };
  };

  it("throws INVALID_ACCESS_TOKEN when userId is missing", async () => {
    const { middleware } = setup();
    const req = makeReq({ userId: null });
    const next = vi.fn();

    try {
      await middleware(req, res, next);
      expect.fail("middleware should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("INVALID_ACCESS_TOKEN");
    }
    expect(next).not.toHaveBeenCalled();
  });

  it("throws INVALID_ACCESS_TOKEN when deviceId is missing", async () => {
    const { middleware } = setup();
    const req = makeReq({ deviceId: null });
    const next = vi.fn();

    try {
      await middleware(req, res, next);
      expect.fail("middleware should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("INVALID_ACCESS_TOKEN");
    }
  });

  it("throws INVALID_ACCESS_TOKEN when role is missing", async () => {
    const { middleware } = setup();
    const req = makeReq({ role: null });
    const next = vi.fn();

    try {
      await middleware(req, res, next);
      expect.fail("middleware should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("INVALID_ACCESS_TOKEN");
    }
  });

  it("throws ACCESS_TOKEN_EXPIRED when tokenValidation is false", async () => {
    const { middleware } = setup();
    const req = makeReq({ tokenValidation: false });
    const next = vi.fn();

    try {
      await middleware(req, res, next);
      expect.fail("middleware should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("ACCESS_TOKEN_EXPIRED");
    }
    expect(next).not.toHaveBeenCalled();
  });

  it("calls next when Redis session is active and versions match", async () => {
    const { middleware, getSession, getVersion } = setup();
    getSession.mockResolvedValue({ status: "active", version: 1 });
    getVersion.mockResolvedValue(1);
    const req = makeReq();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(getSession).toHaveBeenCalledWith("user-1", "device-1");
    expect(getVersion).toHaveBeenCalledWith("user-1");
  });

  it("throws VERSION_MISMATCH when session version differs from redis version", async () => {
    const { middleware, getSession, getVersion } = setup();
    getSession.mockResolvedValue({ status: "active", version: 1 });
    getVersion.mockResolvedValue(2);
    const req = makeReq();
    const next = vi.fn();

    try {
      await middleware(req, res, next);
      expect.fail("middleware should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("VERSION_MISMATCH");
    }
    expect(next).not.toHaveBeenCalled();
  });

  it("falls back to Postgres when Redis session is inactive and succeeds", async () => {
    const {
      middleware,
      getSession,
      getVersion,
      readById,
      readActiveToken,
      setSession,
      setVersion,
    } = setup();
    getSession.mockResolvedValue({ status: "inactive", version: 1 });
    getVersion.mockResolvedValue(1);
    readById.mockResolvedValue({ id: "user-1", tokenVersion: 3 });
    readActiveToken.mockResolvedValue({
      userId: "user-1",
      tokenHash: "hash",
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    setSession.mockResolvedValue(undefined);
    setVersion.mockResolvedValue(undefined);
    const req = makeReq();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(readById).toHaveBeenCalledWith("user-1");
    expect(setSession).toHaveBeenCalledWith(
      "user-1",
      "device-1",
      { status: "active", version: 3 },
      604800,
    );
    expect(setVersion).toHaveBeenCalledWith("user-1", 3, 604800);
  });

  it("throws NOT_FOUND when user does not exist in fallback path", async () => {
    const { middleware, getSession, getVersion, readById } = setup();
    getSession.mockResolvedValue(null);
    getVersion.mockResolvedValue(null);
    readById.mockResolvedValue(null);
    const req = makeReq();
    const next = vi.fn();

    try {
      await middleware(req, res, next);
      expect.fail("middleware should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("NOT_FOUND");
    }
  });

  it("throws SESSION_INACTIVE when no active token exists in fallback", async () => {
    const { middleware, getSession, getVersion, readById, readActiveToken } =
      setup();
    getSession.mockResolvedValue(null);
    getVersion.mockResolvedValue(null);
    readById.mockResolvedValue({ id: "user-1", tokenVersion: 3 });
    readActiveToken.mockResolvedValue(null);
    const req = makeReq();
    const next = vi.fn();

    try {
      await middleware(req, res, next);
      expect.fail("middleware should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("SESSION_INACTIVE");
    }
  });

  it("throws SESSION_INACTIVE when the active token is expired", async () => {
    const { middleware, getSession, getVersion, readById, readActiveToken } =
      setup();
    getSession.mockResolvedValue(null);
    getVersion.mockResolvedValue(null);
    readById.mockResolvedValue({ id: "user-1", tokenVersion: 3 });
    readActiveToken.mockResolvedValue({
      userId: "user-1",
      tokenHash: "hash",
      expiresAt: new Date(Date.now() - 60_000),
      revokedAt: null,
    });
    const req = makeReq();
    const next = vi.fn();

    try {
      await middleware(req, res, next);
      expect.fail("middleware should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("SESSION_INACTIVE");
    }
  });

  it("falls back to Postgres when Redis read fails", async () => {
    const {
      middleware,
      getSession,
      getVersion,
      readById,
      readActiveToken,
      setSession,
      setVersion,
    } = setup();
    getSession.mockRejectedValue(new Error("Redis down"));
    readById.mockResolvedValue({ id: "user-1", tokenVersion: 3 });
    readActiveToken.mockResolvedValue({
      userId: "user-1",
      tokenHash: "hash",
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    setSession.mockResolvedValue(undefined);
    setVersion.mockResolvedValue(undefined);
    const req = makeReq();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(readById).toHaveBeenCalledWith("user-1");
    expect(setSession).toHaveBeenCalledWith(
      "user-1",
      "device-1",
      { status: "active", version: 3 },
      604800,
    );
    expect(setVersion).toHaveBeenCalledWith("user-1", 3, 604800);
    expect(getVersion).not.toHaveBeenCalled();
  });

  it("still calls next when Redis sync fails during fallback", async () => {
    const {
      middleware,
      getSession,
      getVersion,
      readById,
      readActiveToken,
      setSession,
      setVersion,
    } = setup();
    getSession.mockResolvedValue(null);
    getVersion.mockResolvedValue(null);
    readById.mockResolvedValue({ id: "user-1", tokenVersion: 3 });
    readActiveToken.mockResolvedValue({
      userId: "user-1",
      tokenHash: "hash",
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    setSession.mockRejectedValue(new Error("Redis down"));
    const req = makeReq();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(readById).toHaveBeenCalledWith("user-1");
    expect(setSession).toHaveBeenCalledWith(
      "user-1",
      "device-1",
      { status: "active", version: 3 },
      604800,
    );
    expect(setVersion).not.toHaveBeenCalled();
  });

  it("falls back to Postgres when Redis session is active but version is missing", async () => {
    const {
      middleware,
      getSession,
      getVersion,
      readById,
      readActiveToken,
      setSession,
      setVersion,
    } = setup();
    getSession.mockResolvedValue({ status: "active", version: 1 });
    getVersion.mockResolvedValue(null); // ← redisVersion null
    readById.mockResolvedValue({ id: "user-1", tokenVersion: 3 });
    readActiveToken.mockResolvedValue({
      userId: "user-1",
      tokenHash: "hash",
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    setSession.mockResolvedValue(undefined);
    setVersion.mockResolvedValue(undefined);
    const req = makeReq();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(readById).toHaveBeenCalledWith("user-1");
    expect(setSession).toHaveBeenCalledWith(
      "user-1",
      "device-1",
      { status: "active", version: 3 },
      604800,
    );
    expect(setVersion).toHaveBeenCalledWith("user-1", 3, 604800);
  });
});
