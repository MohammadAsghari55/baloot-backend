export const GeneralErrors = {
  NOT_FOUND: {
    code: "NOT_FOUND",
    message: "Resource not found",
    status: 404,
  },
  TOO_MANY_REQUESTS: {
    code: "TOO_MANY_REQUESTS",
    message: "Too many requests. Please try again later.",
    status: 429,
  },
  INTERNAL_ERROR: {
    code: "INTERNAL_ERROR",
    message: "Something went wrong",
    status: 500,
  },
} as const;
