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

/**
 * What a page needs before "Finish my page" lets someone in (the name is always required), in
 * form order. My page does not insist, so older pages can still be saved while incomplete.
 */
export const REQUIRED_FIELDS: readonly {
  key: 'college' | 'year' | 'branch' | 'about' | 'skills';
  label: string;
  filled: (d: ProfileDraft) => boolean;
  message: string;
}[] = [
  {
    key: 'college',
    label: 'College',
    filled: (d) => d.college.trim() !== '',
    message: 'Pick your college, or choose Other and type it',
  },
  { key: 'year', label: 'Year', filled: (d) => d.year.trim() !== '', message: 'Add your year' },
  {
    key: 'branch',
    label: 'Branch',
    filled: (d) => d.branch.trim() !== '',
    message: 'Add your branch',
  },
  {
    key: 'about',
    label: 'Bio',
    filled: (d) => d.about.trim() !== '',
    message: 'Write a line about what you are working on or curious about',
  },
  {
    key: 'skills',
    label: 'Skills',
    filled: (d) => d.skills.length > 0,
    message: 'Add at least one skill: type it and press Enter',
  },
];

/** Labels of the required fields still empty, name first, in form order. */
export function missingRequired(d: ProfileDraft): string[] {
  return [
    ...(d.name.trim() ? [] : ['Full name']),
    ...REQUIRED_FIELDS.filter((f) => !f.filled(d)).map((f) => f.label),
  ];
}

/**
 * Field errors, keyed by field (`links.github` for nested ones). With `required`, empty
 * required fields are errors too, as "Finish my page" needs them.
 */
export function validateDraft(
  d: ProfileDraft,
  { required = false }: { required?: boolean } = {},
): Record<string, string> {
  const errors: Record<string, string> = {};
  const result = profileDraftSchema.safeParse(d);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = issue.path.join('.');
      errors[key] ??= issue.message;
    }
  }
  if (required) {
    for (const field of REQUIRED_FIELDS) {
      if (!field.filled(d)) errors[field.key] ??= field.message;
    }
  }
  return errors;
}
