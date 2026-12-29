import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { Outlet, redirect } from 'react-router';
import { AppShell } from '~/app/layouts/AppShell';
import { fetchMyProfile } from '~/features/profile/api';
import { queries } from '~/lib/queries';
import { qk } from '~/lib/query-keys';
import { servicesContext, sessionContext } from '../context';
import { requireSession, verifyEmailFirst } from '../middleware.server';
import { ignore } from '../prefetch.server';
import { createQueryClient } from '../providers/QueryProvider';
import type { Route } from './+types/app-layout';
import { stayWithinApp } from '../revalidate';

export const middleware: Route.MiddlewareFunction[] = [requireSession];

export const shouldRevalidate = stayWithinApp;

export async function loader({ url, context }: Route.LoaderArgs) {
  const session = context.get(sessionContext);
  const { api, realtimeUrl } = context.get(servicesContext);
  // The reads are independent, so they run together: one API round trip of waiting, not three.
  const qc = createQueryClient();
  const [profile] = await Promise.all([
    fetchMyProfile(api).catch(verifyEmailFirst(url)),
    qc.query(queries.notifications(api)).catch(ignore),
    qc.query(queries.receivedInvitations(api)).catch(ignore),
  ]);
  if (!profile) throw redirect('/onboarding');
  qc.setQueryData(qk.myProfile, profile);
  const dehydrated = dehydrate(qc);
  return {
    user: {
      id: session.user.id,
      name: profile.name || session.user.name,
      email: session.user.email,
    },
    realtimeUrl,
    dehydrated,
  };
}

export default function AppLayout({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydrated}>
      <AppShell user={loaderData.user} realtimeUrl={loaderData.realtimeUrl}>
        <Outlet />
      </AppShell>
    </HydrationBoundary>
  );
}
