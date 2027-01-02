/**
 * Copy and example data for the landing page (DESIGN.md §5). Every person, place and venture here
 * is an example, and the page says so.
 */

// ---- Beat 8: pull up a chair.

export const ROLES = ['Founder', 'Builder', 'Curious'] as const;
export type Role = (typeof ROLES)[number];

// ---- What the companion says when each section arrives (DESIGN.md §5.11).

export const SAY = {
  join: 'Saving you a seat, {skill} person.',
} as const;
