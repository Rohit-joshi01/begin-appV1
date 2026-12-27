import { z } from '@hono/zod-openapi';
import { listVenturesQuerySchema, VENTURE_STAGES } from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const VentureSummarySchema = z
  .object({
    id: z.string(),
    workspaceId: z.string().nullable(),
    name: z.string(),
    description: z.string().nullable(),
    stage: z.enum(VENTURE_STAGES),
    openCallCount: z.number().int(),
    leads: z.array(
      z.object({ userId: z.string(), name: z.string(), image: z.string().nullable() }),
    ),
    createdAt: z.string(),
  })
  .openapi('VentureSummary');

export const VentureSchema = VentureSummarySchema.extend({
  openCalls: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string().nullable(),
      createdAt: z.string(),
    }),
  ),
}).openapi('Venture');

export const ListVenturesQuery = listVenturesQuerySchema;
export const VentureParamsSchema = z.object({ projectId: uuidParam('projectId') });
