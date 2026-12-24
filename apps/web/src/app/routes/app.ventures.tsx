import { HydrationBoundary } from '@tanstack/react-query';
import { Ventures } from '~/features/ventures/Ventures';
import { queries } from '~/lib/queries';
import { servicesContext } from '../context';
import { ignore, prefetch } from '../prefetch.server';
import type { Route } from './+types/app.ventures';

export async function loader({ context }: Route.LoaderArgs) {
  const { api } = context.get(servicesContext);
  return { dehydrated: await prefetch((qc) => qc.query(queries.ventures(api)).catch(ignore)) };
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
