import { z } from 'zod';
import { normaliseUrl, type ProfileDraft } from './api';

const link = z
  .string()
  .max(2048)
  .refine((v) => {
    if (!v.trim()) return true;
    try {
      const url = new URL(normaliseUrl(v));
      return url.protocol === 'https:' && url.hostname.includes('.');
    } catch {
      return false;
    }
  }, 'Enter a web address, like github.com/you');

/** Client-side checks that mirror the API's limits, so most mistakes are caught before saving. */
export const profileDraftSchema = z.object({
  name: z.string().trim().min(1, 'Add your name').max(100, 'Keep your name under 100 characters'),
  college: z.string().max(100, 'Keep it under 100 characters'),
  year: z.string().max(20, 'Keep it short, like "2nd"'),
  branch: z.string().max(40, 'Keep it short, like "CSE"'),
  hours: z
    .number()
    .int()
    .min(0, 'Hours cannot be negative')
    .max(60, 'Up to 60 hours a week')
    .nullable(),
  about: z.string().max(280, 'Keep your bio under 280 characters'),
  madeLink: link,
  links: z.object({ linkedin: link, github: link, x: link, website: link }),
});

export function validateDraft(d: ProfileDraft): Record<string, string> {
  const result = profileDraftSchema.safeParse(d);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.');
    errors[key] ??= issue.message;
  }
  return errors;
}
