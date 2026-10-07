export const VerificationErrors = {
  EMAIL_NOT_VERIFIED: {
    code: "EMAIL_NOT_VERIFIED",
    message:
      "Email address is not verified. Please provide the verification code.",
    status: 403,
  },
  INVALID_VERIFICATION_CODE: {
    code: "INVALID_VERIFICATION_CODE",
    message: "The verification code is invalid or expired.",
    status: 400,
  },
  ALREADY_VERIFIED: {
    code: "ALREADY_VERIFIED",
    message: "Email address is already verified.",
    status: 400,
  },
  RESET_REQUEST_INVALID: {
    code: "RESET_REQUEST_INVALID",
    message: "The reset request is no longer valid. Please start over.",
    status: 400,
  },
  INVALID_RESET_CODE: {
    code: "INVALID_RESET_CODE",
    message: "The password reset code is invalid or expired.",
    status: 400,
  },
} as const;
