import {
  accountEmailSchema,
  newPasswordSchema,
  requestPasswordResetSchema,
  resetCodeSchema,
} from '@begin/validators';
import { z } from 'zod';

export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Tell us your name').max(100, 'Keep it under 100 characters'),
  email: accountEmailSchema,
  password: newPasswordSchema,
});

export const logInSchema = z.object({
  email: accountEmailSchema,
  password: z.string().min(1, 'Enter your password'),
});

export const forgotPasswordSchema = requestPasswordResetSchema;

export const newPasswordFormSchema = z
  .object({ code: resetCodeSchema, password: newPasswordSchema, repeat: z.string() })
  .refine((v) => v.repeat === v.password, {
    path: ['repeat'],
    error: "The two passwords don't match",
    // Also while the code is wrong, so every problem shows at once.
    when: ({ value }) =>
      newPasswordSchema.safeParse((value as { password?: unknown }).password).success,
  });
