import { describe, it, expect } from "vitest";
import UserDomainService from "../user/services/user.domain.service.js";
import User from "../user/entities/user.entity.js";
import AppError from "../../shared/errors/app.error.js";

describe("UserDomainService", () => {
  const service = new UserDomainService();

  const existingUser = User.createNew(
    "existing@example.com",
    "existing_user",
    "hashed_password",
    "user",
  );

  const userInput = {
    email: "test@example.com",
    username: "test_user",
    hashedPassword:
      "$2b$10$12345678901234567890123456789012345678901234567890123",
  };

  describe("checkUniqueness", () => {
    it("does not throw when neither email or username exists", () => {
      expect(() => service.checkUniqueness(null, null)).not.toThrow();
    });

    it("throws EMAIL_EXISTS when email already exists", () => {
      try {
        service.checkUniqueness(existingUser, null);
        expect.fail("checkUniqueness should have thrown for existing email");
      } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        expect((error as AppError).code).toBe("EMAIL_EXISTS");
      }
    });

    it("throws USERNAME_EXISTS when username already exists", () => {
      try {
        service.checkUniqueness(null, existingUser);
        expect.fail("checkUniqueness should have thrown for existing username");
      } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        expect((error as AppError).code).toBe("USERNAME_EXISTS");
      }
    });

    it("throws EMAIL_EXISTS (not USERNAME_EXISTS) when both exist — email is checked first", () => {
      try {
        service.checkUniqueness(existingUser, existingUser);
        expect.fail("checkUniqueness should have thrown");
      } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        expect((error as AppError).code).toBe("EMAIL_EXISTS");
      }
    });
  });

  describe("createUser", () => {
    it("creates a User with role 'user' by default", () => {
      const user = service.createUser(
        userInput.email,
        userInput.username,
        userInput.hashedPassword,
      );

      expect(user).toBeInstanceOf(User);
      expect(user.role).toBe("user");
      expect(user.email).toBe(userInput.email);
      expect(user.username).toBe(userInput.username);
      expect(user.passwordHash).toBe(userInput.hashedPassword);
    });

    it("creates a User with the given role when specified", () => {
      const admin = service.createUser(
        userInput.email,
        userInput.username,
        userInput.hashedPassword,
        "admin",
      );

      expect(admin).toBeInstanceOf(User);
      expect(admin.role).toBe("admin");
      expect(admin.email).toBe(userInput.email);
      expect(admin.username).toBe(userInput.username);
      expect(admin.passwordHash).toBe(userInput.hashedPassword);
    });

    it("creates a User with super_admin role when specified", () => {
      const superAdmin = service.createUser(
        userInput.email,
        userInput.username,
        userInput.hashedPassword,
        "super_admin",
      );

      expect(superAdmin).toBeInstanceOf(User);
      expect(superAdmin.role).toBe("super_admin");
      expect(superAdmin.email).toBe(userInput.email);
      expect(superAdmin.username).toBe(userInput.username);
      expect(superAdmin.passwordHash).toBe(userInput.hashedPassword);
    });
  });
});
