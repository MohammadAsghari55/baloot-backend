import { describe, it, expect } from "vitest";
import BcryptService from "../services/bcrypt.service.js";

describe("BcryptService", () => {
  const bcryptService = new BcryptService();

  describe("hash", () => {
    it("returns a hashed string different from the plain input", async () => {
      const plain = "TestPass@123";
      const hashed = await bcryptService.hash(plain);

      expect(hashed).not.toBe(plain);
      expect(hashed.length).toBeGreaterThan(0);
    });

    it("returns different hashes for the same input (salt)", async () => {
      const plain = "TestPass@123";
      const hash1 = await bcryptService.hash(plain);
      const hash2 = await bcryptService.hash(plain);

      expect(hash1).not.toBe(hash2);
    });
  });

  describe("compare", () => {
    it("returns true when plain matches the hash", async () => {
      const plain = "TestPass@123";
      const hashed = await bcryptService.hash(plain);

      const result = await bcryptService.compare(plain, hashed);

      expect(result).toBe(true);
    });

    it("returns false when plain does not match the hash", async () => {
      const hashed = await bcryptService.hash("TestPass@123");

      const result = await bcryptService.compare("WrongPass@456", hashed);

      expect(result).toBe(false);
    });
  });

  describe("safeCompare", () => {
    it("returns true for equal strings", () => {
      const a = "abc123xyz";
      const b = "abc123xyz";

      const result = bcryptService.safeCompare(a, b);

      expect(result).toBe(true);
    });

    it("returns false for different strings with the same length", () => {
      const a = "abc123xyz";
      const b = "abc123xyZ";

      const result = bcryptService.safeCompare(a, b);

      expect(result).toBe(false);
    });

    it("returns false for strings with different lengths", () => {
      const a = "short";
      const b = "muchlonger";

      const result = bcryptService.safeCompare(a, b);

      expect(result).toBe(false);
    });
  });
});
