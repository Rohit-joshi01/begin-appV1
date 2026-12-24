import { useRouteLoaderData } from 'react-router';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
}

/** The signed-in user, provided by the protected `/app` layout loader. */
export function useSessionUser(): SessionUser {
  const data = useRouteLoaderData<{ user: SessionUser }>('routes/app-layout');
  if (!data) throw new Error('useSessionUser must be used inside /app');
  return data.user;
}
