import { HydrationBoundary } from '@tanstack/react-query';
import { Today } from '~/features/today/Today';
import { greeting, longDay, timeZoneFromCookie } from '~/lib/dates';
import { queries } from '~/lib/queries';
import { servicesContext } from '../context';
import { ignore, prefetch } from '../prefetch.server';
import type { Route } from './+types/app.today';

export async function loader({ request, context }: Route.LoaderArgs) {
  const { api } = context.get(servicesContext);
  const tz = timeZoneFromCookie(request.headers.get('cookie'));
  const now = new Date();
  const dehydrated = await prefetch((qc) =>
    Promise.all([
      qc.query(queries.people(api)).catch(ignore),
      qc.query(queries.ventures(api)).catch(ignore),
      qc.infiniteQuery(queries.ventureFeed(api)).catch(ignore),
    ]),
  );
  return { greeting: greeting(now, tz), day: longDay(now, tz), dehydrated };
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Today — Begin' }];
}

export default function TodayRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydrated}>
      <Today greeting={loaderData.greeting} day={loaderData.day} />
    </HydrationBoundary>
  );
}
