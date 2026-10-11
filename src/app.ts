import express from "express";
import healthRouter from "./api/health/health.route.js";
import adminProtectedRouter from "./api/v1/admin/admin.protected.routes.js";
import userRouter from "./api/v1/user/user.routes.js";
import authRouter from "./api/v1/common/auth/auth.routes.js";
import authProtectedRouter from "./api/v1/common/auth/auth.protected.routes.js";
import errorMiddleware from "./middlewares/error.middleware.js";
import cookieParser from "cookie-parser";
import { setupSwagger } from "./infrastructure/swagger/swagger.setup.js";
import { globalRateLimiter } from "./middlewares/global.rate.limit.middleware.js";
import config from "./infrastructure/config/env.index.js";

export const app = express();

// ─── Global Middlewares ───
app.use(cookieParser());
app.use(express.json());

// ─── Global Rate Limiting (Production) ───
if (config.NODE_ENV === "production") {
  app.set("trust proxy", "loopback");
  app.use(globalRateLimiter);
}

// ─── Swagger ───
await setupSwagger(app);

// ---------- Routes ----------
app.use("/health", healthRouter);
app.use("/api/v1/adminProtected", adminProtectedRouter);
app.use("/api/v1/user", userRouter);
app.use("/api/v1/common/auth", authRouter);
app.use("/api/v1/common/authProtected", authProtectedRouter);

// ─── Error Handler ───
app.use(errorMiddleware);
