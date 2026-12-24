import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .check(z.email({ error: 'Enter a valid email address' }));

export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Tell us your name').max(100, 'Keep it under 100 characters'),
  email,
  password: z.string().min(8, 'Use at least 8 characters').max(128, 'Use at most 128 characters'),
});

export const logInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});
