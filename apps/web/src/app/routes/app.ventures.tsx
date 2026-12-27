import { HydrationBoundary } from '@tanstack/react-query';
import { exploreSearch } from '~/features/ventures/public-ventures';
import { Ventures } from '~/features/ventures/Ventures';
import { queries } from '~/lib/queries';
import { servicesContext } from '../context';
import { ignore, prefetch } from '../prefetch.server';
import type { Route } from './+types/app.ventures';

export async function loader({ request, context }: Route.LoaderArgs) {
  const { api } = context.get(servicesContext);
  const params = new URL(request.url).searchParams;
  const dehydrated = await prefetch((qc) =>
    params.get('tab') === 'explore'
      ? qc.infiniteQuery(queries.publicVentures(api, exploreSearch(params))).catch(ignore)
      : qc.query(queries.ventures(api)).catch(ignore),
  );
  return { dehydrated };
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Ventures — Begin' }];
}

export default function VenturesRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydrated}>
      <Ventures />
    </HydrationBoundary>
  );
}
