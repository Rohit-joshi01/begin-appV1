import { createContext, useContext, useState, type ReactNode } from 'react';
import { createBrowserApi, type ApiClient } from '~/lib/api';

const ApiContext = createContext<ApiClient | null>(null);

/**
 * Browser API client for components. During SSR it is created but never called: queries do
 * not run on the server, which prefetches through loaders instead.
 */
export function ApiProvider({
  origin,
  children,
  client,
}: {
  origin: string;
  children: ReactNode;
  client?: ApiClient;
}) {
  const [api] = useState(
    () =>
      client ?? createBrowserApi(typeof window === 'undefined' ? origin : window.location.origin),
  );
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function useApi(): ApiClient {
  const api = useContext(ApiContext);
  if (!api) throw new Error('ApiProvider is missing');
  return api;
}
