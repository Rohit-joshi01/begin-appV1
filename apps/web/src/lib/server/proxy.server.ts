/**
 * Same-origin proxy from the web server to the Begin API, so the browser only ever talks to
 * one origin and the Better Auth session cookie is first-party.
 *
 * Production note: Cloudflare sets `cf-connecting-ip` to the caller's address, so requests
 * relayed by this server would all share the web server's rate-limit bucket. Deployments
 * should route `/api/*` on the web domain straight to the Worker; this proxy then only
 * serves local development and previews. See docs/frontend-integration.md.
 */

const ALLOWED_PATH = /^\/api\/(auth|v1)(\/|$)/;

const FORWARDED_REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'cookie',
  'origin',
  'referer',
  'user-agent',
] as const;

/** Headers that describe the hop, not the payload; fetch has already decoded the body. */
const DROPPED_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-encoding',
  'content-length',
  'set-cookie',
]);

export async function proxyToApi(
  request: Request,
  apiUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const url = new URL(request.url);
  if (!ALLOWED_PATH.test(url.pathname)) {
    return Response.json(
      { success: false, error: { code: 'RESOURCE_NOT_FOUND', message: 'Not found' } },
      { status: 404 },
    );
  }

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  let upstream: Response;
  try {
    upstream = await fetchImpl(new URL(url.pathname + url.search, apiUrl), {
      method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: 'manual',
    });
  } catch {
    return Response.json(
      {
        success: false,
        error: { code: 'INTERNAL_SERVER_ERROR', message: 'The Begin API is unreachable' },
      },
      { status: 502 },
    );
  }

  const out = new Headers();
  upstream.headers.forEach((value, name) => {
    if (!DROPPED_RESPONSE_HEADERS.has(name)) out.set(name, value);
  });
  for (const cookie of upstream.headers.getSetCookie()) out.append('set-cookie', cookie);
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: out,
  });
}
