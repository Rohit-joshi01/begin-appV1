import { z } from 'zod';

export const EMAIL_CODE_LENGTH = 6;

export const emailCodeSchema = z
  .string()
  .regex(/^\d{6}$/, `Enter the ${EMAIL_CODE_LENGTH} digits from the email`);

export const confirmEmailSchema = z.object({ code: emailCodeSchema });
export type ConfirmEmailInput = z.infer<typeof confirmEmailSchema>;

/** Answer to asking for a code. */
export const emailCodeRequestViewSchema = z.object({
  /** The address codes go to: always the account's own. */
  email: z.string(),
  /** False when a code went out moments ago, or too many did: no new email was sent. */
  sent: z.boolean(),
  /** Seconds until another code can be asked for. */
  resendIn: z.number().int(),
});
export type EmailCodeRequestView = z.infer<typeof emailCodeRequestViewSchema>;
