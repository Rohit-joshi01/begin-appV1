import { z } from '@hono/zod-openapi';
import {
  listVenturesQuerySchema,
  VENTURE_FEED_KINDS,
  VENTURE_STAGES,
  ventureFeedQuerySchema,
} from '@begin/validators';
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

const OpenCallSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  createdAt: z.string(),
});

export const VentureFeedItemSchema = z
  .object({
    kind: z.enum(VENTURE_FEED_KINDS),
    id: z.string(),
    createdAt: z.string(),
    venture: VentureSummarySchema,
    openCall: OpenCallSchema.nullable(),
  })
  .openapi('VentureFeedItem');

export const ListVenturesQuery = listVenturesQuerySchema;
export const VentureFeedQuery = ventureFeedQuerySchema;
export const VentureParamsSchema = z.object({ projectId: uuidParam('projectId') });
