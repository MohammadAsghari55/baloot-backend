import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number(),

  NODE_ENV: z.enum(["development", "production", "test"]),

  DATABASE_URL: z.string().url().startsWith("postgresql://"),

  DB_POOL_MAX: z.coerce.number().positive().default(10),

  DB_CONNECTION_TIMEOUT: z.coerce.number().positive().default(5),

  JWT_ACCESS_SECRET: z.string().min(32),

  JWT_REFRESH_SECRET: z.string().min(32),

  MAX_ADMINS: z.coerce.number().positive().default(1),

  SMTP_HOST: z.string().min(1).default("localhost"),

  SMTP_PORT: z.coerce.number().positive().default(3025),

  SMTP_USER: z.string().optional(),

  SMTP_PASS: z.string().optional(),

  SMTP_SECURE: z.preprocess((val) => {
    if (typeof val === "string") {
      return val.toLowerCase() === "true";
    }
    return val;
  }, z.boolean().default(false)),

  ADMIN_REGISTER_EXPIRE_TIME: z.coerce.number().positive().default(3600),

  EMAIL_EXPIRE_TIME: z.coerce
    .number()
    .positive()
    .default(15 * 60),

  ACCESS_TOKEN_EXPIRE_TIME: z.coerce.number().positive().default(900),

  REFRESH_TOKEN_EXPIRE_TIME: z.coerce.number().positive().default(604800),

  PASSWORD_CHANGE_LOCKED_TIME: z.coerce.number().positive().default(86400),

  WRONG_PASSWORD_LOCKED_TIME: z.coerce.number().positive().default(900),

  REDIS_HOST: z.string().min(1).default("localhost"),

  REDIS_PORT: z.coerce.number().positive().default(6379),

  REDIS_PASSWORD: z.string().optional().default(""),

  REDIS_DB: z.coerce.number().min(0).default(0),

  CRON_SCHEDULE: z.string().default("0 3 * * *"),

  CLEANUP_BATCH_SIZE: z.coerce.number().positive().default(1000),

  ADMIN_USERNAME: z.string().min(5).default("BalootSuperAdmin"),

  ADMIN_EMAIL: z.string().email().default("admin@baloot.local"),

  ADMIN_PASSWORD: z.string().min(8),

  GLOBAL_RATE_LIMIT_WINDOW: z.coerce
    .number()
    .positive()
    .default(15 * 60),

  GLOBAL_RATE_LIMIT_MAX: z.coerce.number().positive().default(65),
});

export default envSchema;
