import { searchByText } from '@begin/validators';
import { openAsks, type Ask, type Venture } from '../ventures/api';

/**
 * The caller's own ventures and asks are already loaded, so they are searched on the client,
 * with the same matching the server uses for people and other teams' ventures.
 */
export function searchVentures(ventures: readonly Venture[], q: string): Venture[] {
  return searchByText(q, ventures, (v) => [
    { text: v.name, weight: 3 },
    { text: v.text.topics.join(', '), weight: 2 },
    { text: v.text.oneLine, weight: 1 },
    { text: v.text.problem, weight: 1 },
    { text: v.text.idea, weight: 1 },
  ]);
}

export function searchAsks(ventures: readonly Venture[], q: string): Ask[] {
  return searchByText(q, openAsks(ventures), (a) => [
    { text: a.title, weight: 3 },
    { text: a.details.skills.join(', '), weight: 2 },
    { text: a.ventureName, weight: 1 },
    { text: a.details.description, weight: 1 },
  ]);
}
