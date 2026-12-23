import { defineConfig } from 'drizzle-kit';

// Used only by the drizzle-kit CLI (Node), never bundled into the Worker.
// `generate` needs no credentials; `migrate` reads the target database from the environment.
export default defineConfig({
  dialect: 'turso',
  schema: './src/schema/index.ts',
  out: './src/migrations',
  dbCredentials: {
    url: process.env.TURSO_DATABASE_URL ?? 'file:local.db',
    authToken: process.env.TURSO_AUTH_TOKEN,
  },
  strict: true,
  verbose: true,
});
