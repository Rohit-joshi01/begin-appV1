type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function omitToken(value: Json): Json {
  const { token: _token, ...rest } = value;
  return rest;
}

/** Removes session tokens from the shapes Better Auth answers with. */
export function stripSessionTokens(body: unknown): unknown {
  // GET /list-sessions: an array of sessions.
  if (Array.isArray(body)) {
    return (body as unknown[]).map((item) => (isObject(item) ? omitToken(item) : item));
  }
  if (!isObject(body)) return body;
  // POST /sign-in/*, /sign-up/*: `{ token, user }`. GET /get-session: `{ session, user }`.
  const rest = omitToken(body);
  return isObject(rest.session) ? { ...rest, session: omitToken(rest.session) } : rest;
}

/**
 * Better Auth repeats the session token in its JSON bodies for apps that send it as a bearer
 * token. Begin signs people in with an httpOnly cookie only, so scripts in the page never need
 * to see it. Status, headers and cookies pass through unchanged.
 */
export async function withoutSessionTokens(response: Response): Promise<Response> {
  if (!response.headers.get('content-type')?.includes('application/json')) return response;
  const text = await response.text();
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  let body = text;
  if (text) {
    try {
      body = JSON.stringify(stripSessionTokens(JSON.parse(text) as unknown));
    } catch {
      // Not JSON after all: hand it on as it came.
    }
  }
  return new Response(response.body === null ? null : body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
