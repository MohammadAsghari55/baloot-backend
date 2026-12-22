import { describe, it, expect } from "vitest";
import AppError from "../errors/app.error.js";
import { ErrorCodes } from "../errors/error.catalogue.js";

describe("AppError", () => {
  describe("constructor", () => {
    it("sets all properties from arguments", () => {
      const error = new AppError("Something went wrong", 400, "SOME_CODE", {
        isPublic: false,
        publicMessage: "Public message",
        details: [{ path: "field", message: "invalid" }],
        cause: new Error("original"),
      });

      expect(error.message).toBe("Something went wrong");
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe("SOME_CODE");
      expect(error.isOperational).toBe(true);
      expect(error.isPublic).toBe(false);
      expect(error.publicMessage).toBe("Public message");
      expect(error.details).toEqual([{ path: "field", message: "invalid" }]);
      expect(error.cause).toBeInstanceOf(Error);
    });

    it("defaults isPublic to true when no options are provided", () => {
      const error = new AppError("msg", 400, "CODE");

      expect(error.isPublic).toBe(true);
      expect(error.publicMessage).toBeUndefined();
      expect(error.details).toBeUndefined();
      expect(error.cause).toBeUndefined();
    });

    it("is an instance of Error", () => {
      const error = new AppError("msg", 400, "CODE");

      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(AppError);
    });
  });

  describe("fromCode", () => {
    it("builds an AppError from the ErrorCodes catalogue", () => {
      const catalogueEntry = ErrorCodes.EMAIL_EXISTS;

      const error = AppError.fromCode("EMAIL_EXISTS");

      expect(error.message).toBe(catalogueEntry.message);
      expect(error.statusCode).toBe(catalogueEntry.status);
      expect(error.code).toBe(catalogueEntry.code);
    });

    it("uses the correct status for different error codes", () => {
      expect(AppError.fromCode("NOT_FOUND").statusCode).toBe(404);
      expect(AppError.fromCode("INVALID_CREDENTIALS").statusCode).toBe(401);
      expect(AppError.fromCode("EMAIL_EXISTS").statusCode).toBe(409);
      expect(AppError.fromCode("PASSWORD_CHANGE_LOCKED").statusCode).toBe(429);
      expect(AppError.fromCode("INTERNAL_ERROR").statusCode).toBe(500);
    });
  });

  describe("static status helpers", () => {
    it("badRequest returns status 400", () => {
      const error = AppError.badRequest("SAME_PASSWORD");

      expect(error.statusCode).toBe(400);
      expect(error.code).toBe("SAME_PASSWORD");
      expect(error.message).toBe(ErrorCodes.SAME_PASSWORD.message);
    });

    it("unauthorized returns status 401", () => {
      const error = AppError.unauthorized("INVALID_ACCESS_TOKEN");

      expect(error.statusCode).toBe(401);
      expect(error.code).toBe("INVALID_ACCESS_TOKEN");
    });

    it("forbidden returns status 403", () => {
      const error = AppError.forbidden("INVALID_ROLE");

      expect(error.statusCode).toBe(403);
      expect(error.code).toBe("INVALID_ROLE");
    });

    it("conflict returns status 409", () => {
      const error = AppError.conflict("EMAIL_EXISTS");

      expect(error.statusCode).toBe(409);
      expect(error.code).toBe("EMAIL_EXISTS");
    });

    it("notFound returns status 404", () => {
      const error = AppError.notFound("NOT_FOUND");

      expect(error.statusCode).toBe(404);
      expect(error.code).toBe("NOT_FOUND");
    });

    it("internal returns status 500", () => {
      const error = AppError.internal("INTERNAL_ERROR");

      expect(error.statusCode).toBe(500);
      expect(error.code).toBe("INTERNAL_ERROR");
    });
  });

  describe("validation", () => {
    it("creates a VALIDATION_ERROR with details", () => {
      const details = [{ path: "email", message: "Invalid email" }];

      const error = AppError.validation("Validation failed", details);

      expect(error.statusCode).toBe(400);
      expect(error.code).toBe("VALIDATION_ERROR");
      expect(error.message).toBe("Validation failed");
      expect(error.details).toEqual(details);
    });

    it("creates a VALIDATION_ERROR without details", () => {
      const error = AppError.validation("Validation failed");

      expect(error.statusCode).toBe(400);
      expect(error.code).toBe("VALIDATION_ERROR");
      expect(error.message).toBe("Validation failed");
      expect(error.details).toBeUndefined();
    });
  });

  describe("internalWithOptions", () => {
    it("overrides message and attaches options", () => {
      const cause = new Error("db down");

      const error = AppError.internalWithOptions("DB_SAVE_FAILED", {
        message: "Custom message",
        publicMessage: "Public custom",
        isPublic: false,
        cause,
      });

      expect(error.statusCode).toBe(500);
      expect(error.code).toBe("DB_SAVE_FAILED");
      expect(error.message).toBe("Custom message");
      expect(error.publicMessage).toBe("Public custom");
      expect(error.isPublic).toBe(false);
      expect(error.cause).toBe(cause);
    });

    it("uses catalogue message when no message option is provided", () => {
      const error = AppError.internalWithOptions("DB_SAVE_FAILED");

      expect(error.statusCode).toBe(500);
      expect(error.code).toBe("DB_SAVE_FAILED");
      expect(error.message).toBe(ErrorCodes.DB_SAVE_FAILED.message);
      expect(error.isPublic).toBe(true);
    });
  });
});
