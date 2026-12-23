import { createApp } from './app';
import type { Env } from './config/env';

const app = createApp();

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;
