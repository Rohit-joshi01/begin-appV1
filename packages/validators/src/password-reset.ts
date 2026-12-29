import { z } from 'zod';
import { accountEmailSchema, newPasswordSchema } from './common';

/**
 * Longer than the code that confirms an email: that one needs a session, while anyone can try
 * to guess this one, for every account at once.
 */
export const RESET_CODE_LENGTH = 8;

export const resetCodeSchema = z
  .string()
  .regex(/^\d{8}$/, `Enter the ${RESET_CODE_LENGTH} digits from the email`);

export const requestPasswordResetSchema = z.object({ email: accountEmailSchema });
export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetSchema>;

/** The same for every address, so it doesn't tell which ones have an account. */
export const passwordResetRequestViewSchema = z.object({
  /** Seconds until another code can be asked for. */
  resendIn: z.number().int(),
});
export type PasswordResetRequestView = z.infer<typeof passwordResetRequestViewSchema>;

export const resetPasswordSchema = z.object({
  email: accountEmailSchema,
  code: resetCodeSchema,
  password: newPasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
