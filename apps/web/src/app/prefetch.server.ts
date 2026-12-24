import { dehydrate, type DehydratedState, type QueryClient } from '@tanstack/react-query';
import { createQueryClient } from './providers/QueryProvider';

/**
 * Runs SSR prefetches into a request-scoped QueryClient and returns the dehydrated cache for
 * <HydrationBoundary>. Failed prefetches are left out, so the component shows its own
 * loading/error state instead of the whole page failing.
 */
/** Prefetch failures are swallowed on purpose: the page renders its own error state instead. */
export function ignore(): undefined {
  return undefined;
}

export async function prefetch(
  run: (qc: QueryClient) => Promise<unknown>,
): Promise<DehydratedState> {
  const qc = createQueryClient();
  await run(qc);
  return dehydrate(qc);
}
