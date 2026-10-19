import { z } from "zod";

export const loginSchema = z.object({
  identifier: z
    .string()
    .min(5, { message: "identifier must be at least 5 characters" }),

  password: z.string().min(8, { message: "Password is required" }),

  code: z
    .string()
    .regex(/^[0-9]{6}$/, {
      message: "Code must be exactly 6 digits",
    })
    .optional(),
});

export type LoginDto = z.infer<typeof loginSchema>;
