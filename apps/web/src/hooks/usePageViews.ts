import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { trackPageView } from '~/lib/analytics';

/**
 * Sends a GA4 page_view for the initial load and each client-side navigation. Effects never run
 * during SSR; the last-sent path guards against repeats (StrictMode re-runs, hash-only changes,
 * re-renders with the same URL).
 */
export function usePageViews() {
  const { pathname, search } = useLocation();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    const path = pathname + search;
    if (lastPath.current === path) return;
    lastPath.current = path;
    trackPageView(path);
  }, [pathname, search]);
}
