import bcrypt from "bcrypt";
import crypto from "crypto";
import IBcryptService from "../../domains/user/Interfaces/ibcrypt.service.js";

class BcryptService implements IBcryptService {
  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, 10);
  }
  async compare(plain: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(plain, hashed);
  }
  safeCompare(a: string, b: string): boolean {
    const bufferA = Buffer.from(a);
    const bufferB = Buffer.from(b);
    return (
      bufferA.length === bufferB.length &&
      crypto.timingSafeEqual(bufferA, bufferB)
    );
  }
}

export default BcryptService;
