import { z } from 'zod';

/** The most characters the problem and the idea can each have. */
export const STORY_MAX = 400;

export const ventureDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Give your venture a name.')
    .max(100, 'Keep the name under 100 characters.'),
  oneLine: z
    .string()
    .trim()
    .min(1, 'Add one line about it.')
    .max(200, 'Keep it to 200 characters.'),
  problem: z.string().max(STORY_MAX, `Keep the problem to ${STORY_MAX} characters.`),
  idea: z.string().max(STORY_MAX, `Keep the idea to ${STORY_MAX} characters.`),
  topics: z.array(z.string()).max(8, 'Up to 8 topics.'),
  stageIndex: z.number().int().min(0).max(3),
});
