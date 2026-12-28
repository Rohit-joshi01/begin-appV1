import type { ApiClient } from '~/lib/api';
import { unwrap } from '~/lib/api-error';

/** Names, skills and topics to suggest while someone types, most common first. */
export function fetchSearchTerms(
  api: ApiClient,
): Promise<{ people: string[]; ventures: string[] }> {
  return unwrap(api.api.v1.search.terms.$get());
}
