import { createRoute, z } from '@hono/zod-openapi';
import { sql } from 'drizzle-orm';
import { createRouter, envelope, jsonResponse, ok } from '../lib/openapi';

const HealthSchema = z
  .object({
    status: z.enum(['ok', 'degraded']),
    database: z.enum(['ok', 'unavailable']),
    timestamp: z.string(),
  })
  .openapi('Health');

const healthRoute = createRoute({
  method: 'get',
  path: '/health',
  tags: ['System'],
  summary: 'Liveness and database connectivity check',
  responses: {
    200: jsonResponse(envelope(HealthSchema), 'Service is healthy'),
    503: jsonResponse(envelope(HealthSchema), 'Database is unreachable'),
  },
});

export const healthRouter = createRouter().openapi(healthRoute, async (c) => {
  const timestamp = new Date().toISOString();
  try {
    await c.var.db.run(sql`select 1`);
    return c.json(ok({ status: 'ok' as const, database: 'ok' as const, timestamp }), 200);
  } catch (error) {
    console.error('[health] database check failed', error);
    return c.json(
      ok({ status: 'degraded' as const, database: 'unavailable' as const, timestamp }),
      503,
    );
  }
});
