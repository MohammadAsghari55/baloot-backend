import { z } from "zod";

export const verifyRegisterSchema = z.object({
  code: z.string().regex(/^\d{6}$/, {
    message: "Code must be exactly 6 digits",
  }),
});

export type VerifyRegisterDto = z.infer<typeof verifyRegisterSchema>;
