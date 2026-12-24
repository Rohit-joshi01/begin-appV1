/** Server-only configuration for the SSR web server (Node). */
export interface WebConfig {
  /** Origin of the Begin API (the Hono Worker), e.g. http://localhost:8787. */
  apiUrl: string;
}

let cached: WebConfig | undefined;

export function getWebConfig(): WebConfig {
  if (cached) return cached;
  const raw = process.env.API_URL?.trim() || 'http://localhost:8787';
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`API_URL must be an absolute URL, received "${raw}"`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('API_URL must use http or https');
  }
  cached = { apiUrl: url.origin };
  return cached;
}

/** Test hook: forget the cached configuration. */
export function resetWebConfig() {
  cached = undefined;
}
