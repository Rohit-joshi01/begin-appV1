import { z } from 'zod';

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
  problem: z.string().max(700, 'Keep the problem under 700 characters.'),
  idea: z.string().max(700, 'Keep the idea under 700 characters.'),
  topics: z.array(z.string()).max(8, 'Up to 8 topics.'),
  stageIndex: z.number().int().min(0).max(3),
});
