import rateLimit from "express-rate-limit";
import AppError from "../shared/errors/app.error.js";
import config from "../infrastructure/config/env.index.js";

export const globalRateLimiter = rateLimit({
  windowMs: config.GLOBAL_RATE_LIMIT_WINDOW * 1000,
  max: config.GLOBAL_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(AppError.fromCode("TOO_MANY_REQUESTS"));
  },
});
