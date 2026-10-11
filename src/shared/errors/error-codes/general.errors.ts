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
} as const;
