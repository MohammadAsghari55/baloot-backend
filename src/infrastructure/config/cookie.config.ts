import { CookieOptions } from "express";
import config from "./env.index.js";

export const accessCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: config.NODE_ENV === "production",
  maxAge: config.ACCESS_TOKEN_EXPIRE_TIME * 1000,
};

export const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: config.NODE_ENV === "production",
  maxAge: config.REFRESH_TOKEN_EXPIRE_TIME * 1000,
  path: "/api/v1/common/auth/refresh",
};
