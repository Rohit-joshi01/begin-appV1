import type { Ask, Venture } from '../ventures/api';

function matches(q: string, ...fields: (string | readonly string[] | null | undefined)[]): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return false;
  return fields.some((f) =>
    (Array.isArray(f) ? f.join(' ') : (f ?? '')).toString().toLowerCase().includes(needle),
  );
}

/** Ventures and asks are searched on the client: the API has no cross-campus venture search. */
export function searchVentures(ventures: readonly Venture[], q: string): Venture[] {
  return ventures.filter((v) =>
    matches(q, v.name, v.text.oneLine, v.text.problem, v.text.idea, v.text.topics),
  );
}

export function searchAsks(ventures: readonly Venture[], q: string): Ask[] {
  return ventures
    .flatMap((v) => v.asks)
    .filter(
      (a) =>
        a.status !== 'done' &&
        a.status !== 'cancelled' &&
        matches(q, a.title, a.details.description, a.details.skills, a.ventureName),
    );
}
