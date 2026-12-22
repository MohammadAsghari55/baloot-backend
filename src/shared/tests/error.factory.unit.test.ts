import { describe, it, expect } from "vitest";
import ErrorFactory from "../errors/error.factory.js";
import AppError from "../errors/app.error.js";

describe("ErrorFactory", () => {
  describe("accountLocked", () => {
    it("returns status 403 with ACCOUNT_LOCKED code", () => {
      const error = ErrorFactory.accountLocked(15);

      expect(error).toBeInstanceOf(AppError);
      expect(error.statusCode).toBe(403);
      expect(error.code).toBe("ACCOUNT_LOCKED");
    });

    it("includes the minutes in the message", () => {
      const error = ErrorFactory.accountLocked(15);

      expect(error.message).toContain("15");
    });

    it("includes the minutes in the publicMessage", () => {
      const error = ErrorFactory.accountLocked(15);

      expect(error.publicMessage).toContain("15");
      expect(error.isPublic).toBe(true);
    });

    it("builds different messages for different minutes", () => {
      const error15 = ErrorFactory.accountLocked(15);
      const error30 = ErrorFactory.accountLocked(30);

      expect(error15.message).not.toBe(error30.message);
      expect(error15.message).toContain("15");
      expect(error30.message).toContain("30");
    });
  });

  describe("invalidCredentials", () => {
    it("returns status 401 with INVALID_CREDENTIALS code", () => {
      const error = ErrorFactory.invalidCredentials(2);

      expect(error).toBeInstanceOf(AppError);
      expect(error.statusCode).toBe(401);
      expect(error.code).toBe("INVALID_CREDENTIALS");
    });

    it("includes the remaining attempts in the message", () => {
      const error = ErrorFactory.invalidCredentials(2);

      expect(error.message).toContain("2");
    });

    it("includes the remaining attempts in the publicMessage", () => {
      const error = ErrorFactory.invalidCredentials(2);

      expect(error.publicMessage).toContain("2");
      expect(error.isPublic).toBe(true);
    });

    it("builds different messages for different attempt counts", () => {
      const error1 = ErrorFactory.invalidCredentials(1);
      const error2 = ErrorFactory.invalidCredentials(2);

      expect(error1.message).not.toBe(error2.message);
      expect(error1.message).toContain("1");
      expect(error2.message).toContain("2");
    });
  });
});
