/**
 * Path of the realtime endpoint on the API. Mirrors REALTIME_PATH in @begin/validators
 * (a unit test keeps them equal); not imported so this server-only module stays free of
 * the shared schema package.
 */
export const REALTIME_PATH = '/api/v1/realtime';

/** The part of a Cloudflare service binding this app uses (structurally a `Fetcher`). */
export interface ServiceFetcher {
  fetch(request: Request): Promise<Response>;
}

/**
 * Bindings of the web Worker (apps/web/wrangler.jsonc, or .dev.vars locally). They arrive
 * with each request; nothing here is read from `process.env` or kept in module scope.
 */
export interface WebEnv {
  /** Service binding to the Begin API Worker. When set, server-side API calls use it. */
  API?: ServiceFetcher;
  /**
   * Public origin of the API, e.g. https://getbegin.me. Used to build request URLs (and, with
   * no service binding, as the address that is fetched). Defaults to http://localhost:8787.
   */
  API_URL?: string;
  /** WebSocket URL handed to the browser. Defaults to API_URL (ws/wss) + REALTIME_PATH. */
  REALTIME_URL?: string;
}

/** Server-only configuration for one SSR request. */
export interface WebConfig {
  /** Origin of the Begin API, e.g. http://localhost:8787 or https://getbegin.me. */
  apiUrl: string;
  /**
   * WebSocket URL of the realtime endpoint, given to the browser. In production this is the
   * same origin the app is served from (with /api/* routed to the API Worker), so the session
   * cookie is sent.
   */
  realtimeUrl: string;
  /** How the server reaches the API: the service binding when bound, otherwise `fetch`. */
  fetchApi: typeof fetch;
}

/** Validates this request's bindings. Pure: safe to call for every request. */
export function loadWebConfig(env: WebEnv): WebConfig {
  const raw = env.API_URL?.trim() || 'http://localhost:8787';
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`API_URL must be an absolute URL, received "${raw}"`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('API_URL must use http or https');
  }
  return {
    apiUrl: url.origin,
    realtimeUrl: realtimeUrlFrom(url, env.REALTIME_URL),
    fetchApi: env.API ? fetchThrough(env.API) : (input, init) => fetch(input, init),
  };
}

function fetchThrough(binding: ServiceFetcher): typeof fetch {
  return (input, init) => binding.fetch(new Request(input, init));
}

function realtimeUrlFrom(apiUrl: URL, explicitValue: string | undefined): string {
  const explicit = explicitValue?.trim();
  if (explicit) {
    let url: URL;
    try {
      url = new URL(explicit);
    } catch {
      throw new Error(`REALTIME_URL must be an absolute URL, received "${explicit}"`);
    }
    if (url.protocol !== 'ws:' && url.protocol !== 'wss:') {
      throw new Error('REALTIME_URL must use ws or wss');
    }
    return url.toString();
  }
  const scheme = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${scheme}//${apiUrl.host}${REALTIME_PATH}`;
}

/**
 * Wraps an API fetch so each call carries the visitor's address. The API rate-limits by
 * `cf-connecting-ip`; without this, every SSR call would share one bucket. Cloudflare sets the
 * header on the incoming request, so it cannot be forged by the visitor.
 */
export function withClientIp(fetchApi: typeof fetch, request: Request): typeof fetch {
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip) return fetchApi;
  return (input, init) => {
    const outgoing = new Request(input, init);
    outgoing.headers.set('cf-connecting-ip', ip);
    return fetchApi(outgoing);
  };
}

/**
 * In production Cloudflare routes getbegin.me/api/* to the API Worker, so this app never sees
 * those paths. Where it does (a workers.dev preview, which has no routes), the request is handed
 * to the API Worker unchanged over the service binding: headers, body and WebSocket upgrades
 * included, which the React Router /api proxy cannot carry. Returns null when the request is
 * this app's to answer (no binding, or not an /api/ path).
 */
export function passToApi(request: Request, env: WebEnv): Promise<Response> | null {
  if (!env.API) return null;
  const { pathname } = new URL(request.url);
  return pathname.startsWith('/api/') ? env.API.fetch(request) : null;
}
