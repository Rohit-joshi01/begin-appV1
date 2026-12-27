import { HydrationBoundary } from '@tanstack/react-query';
import { Search } from '~/features/search/Search';
import { queries } from '~/lib/queries';
import { servicesContext } from '../context';
import { ignore, prefetch } from '../prefetch.server';
import type { Route } from './+types/app.search';

export async function loader({ request, context }: Route.LoaderArgs) {
  const { api } = context.get(servicesContext);
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100);
  const dehydrated = await prefetch((qc) =>
    Promise.all([
      q ? qc.query(queries.people(api, q)).catch(ignore) : null,
      q ? qc.infiniteQuery(queries.publicVentures(api, q)).catch(ignore) : null,
      qc.query(queries.ventures(api)).catch(ignore),
    ]),
  );
  return { q, dehydrated };
}

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  return [{ title: loaderData.q ? `${loaderData.q} — Search — Begin` : 'Search — Begin' }];
}

export default function SearchRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydrated}>
      <Search key={loaderData.q} q={loaderData.q} />
    </HydrationBoundary>
  );
}
