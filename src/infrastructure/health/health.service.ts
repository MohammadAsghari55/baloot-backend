import pool from "../database/pg.client.js";
import redisService from "../redis/redis.service.js";
import { emailService } from "../services/infrastructure.services.index.js";

export interface HealthStatus {
  status: "ok" | "degraded";
  services: {
    db: "ok" | "error";
    redis: "ok" | "error";
    smtp?: "ok" | "error";
  };
}

class HealthService {
  private async checkWithTimeout(
    promise: Promise<unknown>,
    timeoutMs: number,
  ): Promise<boolean> {
    try {
      await Promise.race([
        promise,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("timeout")), timeoutMs),
        ),
      ]);
      return true;
    } catch {
      return false;
    }
  }

  async liveCheck(): Promise<HealthStatus> {
    const [dbOk, redisOk] = await Promise.all([
      this.checkWithTimeout(pool.query("SELECT 1"), 3000),
      this.checkWithTimeout(redisService.ping(), 3000),
    ]);

    return {
      status: dbOk && redisOk ? "ok" : "degraded",
      services: {
        db: dbOk ? "ok" : "error",
        redis: redisOk ? "ok" : "error",
      },
    };
  }

  async readyCheck(): Promise<HealthStatus> {
    const [dbOk, redisOk, smtpOk] = await Promise.all([
      this.checkWithTimeout(pool.query("SELECT 1"), 3000),
      this.checkWithTimeout(redisService.ping(), 3000),
      this.checkWithTimeout(emailService.verify(), 3000),
    ]);

    return {
      status: dbOk && redisOk && smtpOk ? "ok" : "degraded",
      services: {
        db: dbOk ? "ok" : "error",
        redis: redisOk ? "ok" : "error",
        smtp: smtpOk ? "ok" : "error",
      },
    };
  }
}

export default new HealthService();
