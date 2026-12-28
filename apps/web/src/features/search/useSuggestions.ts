import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useApi } from '~/app/providers/ApiProvider';
import { queries } from '~/lib/queries';
import { suggestWords, wordIndex } from './suggest';

const TEN_MINUTES = 10 * 60_000;

/**
 * Word suggestions for a search field. The terms are loaded once, when `start` is first called
 * (on focus), so every key press after that is answered in the browser.
 */
export function useSuggestions(scope: 'everything' | 'ventures') {
  const api = useApi();
  const [started, setStarted] = useState(false);
  const { data: terms } = useQuery({
    ...queries.searchTerms(api),
    enabled: started,
    staleTime: TEN_MINUTES,
  });
  // The caller's own ventures and asks, private ones too, if a page has loaded them already.
  const { data: own } = useQuery({ ...queries.ventures(api), enabled: false });

  const index = useMemo(() => {
    if (!started) return wordIndex([]);
    if (scope === 'ventures') return wordIndex(terms?.ventures ?? []);
    const mine = (own ?? []).flatMap((v) => [
      v.name,
      ...v.text.topics,
      ...v.asks.flatMap((a) => a.details.skills),
    ]);
    return wordIndex([...(terms?.people ?? []), ...(terms?.ventures ?? []), ...mine]);
  }, [started, scope, terms, own]);

  return {
    start: () => {
      setStarted(true);
    },
    suggest: (typed: string) => suggestWords(index, typed),
  };
}
