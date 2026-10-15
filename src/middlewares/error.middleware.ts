import { Request, Response, NextFunction } from "express";
import AppError from "../shared/errors/app.error.js";
import ZodValidationError from "../shared/errors/zod.validation.error.js";
import zodErrorMapper from "../shared/utils/zod.error.mapper.js";
import config from "../infrastructure/config/env.index.js";
import { logger } from "../infrastructure/logger/winston.index.js";

function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction,
) {
  if (err instanceof ZodValidationError) {
    const mappedDetails = zodErrorMapper(err.details || []);
    return res.status(err.statusCode).json({
      success: false,
      error: {
        message: err.message,
        code: err.code,
        statusCode: err.statusCode,
        details: mappedDetails,
      },
    });
  }

  if (err instanceof AppError) {
    const message =
      config.NODE_ENV === "production"
        ? err.isPublic
          ? (err.publicMessage ?? err.message)
          : "Something went wrong"
        : err.message;

    return res.status(err.statusCode).json({
      success: false,
      error: {
        message,
        code: err.code,
        statusCode: err.statusCode,
        ...(err.details && { details: err.details }),
      },
    });
  }

  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({
      success: false,
      error: {
        message: "Invalid JSON in request body",
        code: "INVALID_JSON",
        statusCode: 400,
      },
    });
  }

  if (err instanceof Error) {
    logger.error("UNEXPECTED ERROR:", {
      message: err.message,
      stack: err.stack,
    });

    return res.status(500).json({
      success: false,
      error: {
        message:
          config.NODE_ENV === "production"
            ? "Something went wrong"
            : err.message,
        code: "INTERNAL_ERROR",
        statusCode: 500,
      },
    });
  }

  logger.error("UNEXPECTED ERROR:", err);

  return res.status(500).json({
    success: false,
    error: {
      message:
        config.NODE_ENV === "production"
          ? "Something went wrong"
          : "Unknown error",
      code: "INTERNAL_ERROR",
      statusCode: 500,
    },
  });
}

export default errorMiddleware;
