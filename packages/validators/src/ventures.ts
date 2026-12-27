import type { z } from 'zod';
import { paginationQuerySchema, searchQuerySchema } from './common';

/** The four stages of a venture, stored as the titles of its project's milestones. */
export const VENTURE_STAGES = ['Idea', 'Building MVP', 'Launched', 'Has users'] as const;
export type VentureStage = (typeof VENTURE_STAGES)[number];

/** Index of the current stage: the first stage milestone that is still open. */
export function currentStageIndex(
  milestones: readonly { title: string; status: string }[],
): number {
  const ordered = VENTURE_STAGES.map((stage) => milestones.find((m) => m.title === stage));
  const open = ordered.findIndex((m) => !m || m.status !== 'completed');
  return open === -1 ? VENTURE_STAGES.length - 1 : open;
}

export const listVenturesQuerySchema = paginationQuerySchema.extend({
  q: searchQuerySchema.optional(),
});
export type ListVenturesQuery = z.infer<typeof listVenturesQuerySchema>;
