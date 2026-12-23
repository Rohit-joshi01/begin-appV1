import { createClient } from '@libsql/client/web';
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import { drizzle } from 'drizzle-orm/libsql/web';
import * as schema from './schema';

export type Schema = typeof schema;
export type Database = LibSQLDatabase<Schema>;

export interface DatabaseConfig {
  url: string;
  authToken?: string | undefined;
}

/**
 * Creates a Drizzle client over libSQL's HTTP/WebSocket transport, which works in
 * Cloudflare Workers (no native bindings, no filesystem).
 *
 * Call this per request with values from the Worker's env bindings; do not cache the
 * client in module scope, so credentials are never shared across environments.
 */
export function createDb(config: DatabaseConfig): Database {
  const client = createClient({ url: config.url, authToken: config.authToken });
  return drizzle(client, { schema });
}

/** The `tx` handed to `db.transaction(async (tx) => ...)`. */
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Repositories accept either, so they can run inside or outside a transaction. */
export type Executor = Database | Transaction;
