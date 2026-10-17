export const ValidationErrors = {
  SAME_PASSWORD: {
    code: "SAME_PASSWORD",
    message: "New password cannot be the same as the old password.",
    status: 400,
  },
  CANNOT_REUSE_OLD_PASSWORD: {
    code: "CANNOT_REUSE_OLD_PASSWORD",
    message: "You cannot reuse one of your recent passwords.",
    status: 400,
  },
  PROFILE_ALREADY_COMPLETED: {
    code: "PROFILE_ALREADY_COMPLETED",
    message: "Profile is already completed.",
    status: 400,
  },
  VALIDATION_ERROR: {
    code: "VALIDATION_ERROR",
    message: "Validation failed",
    status: 400,
  },
  INVALID_JSON: {
    code: "INVALID_JSON",
    message: "Invalid JSON in request body",
    status: 400,
  },
  PASSWORD_NOT_ALLOWED: {
    code: "PASSWORD_NOT_ALLOWED",
    message:
      "The chosen password is not allowed. Please choose a different one.",
    status: 400,
  },
} as const;
