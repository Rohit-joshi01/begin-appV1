import { HydrationBoundary } from '@tanstack/react-query';
import { OpenCalls } from '~/features/open-calls/OpenCalls';
import { queries } from '~/lib/queries';
import { servicesContext } from '../context';
import { ignore, prefetch } from '../prefetch.server';
import type { Route } from './+types/app.open-calls';

export async function loader({ context }: Route.LoaderArgs) {
  const { api } = context.get(servicesContext);
  return { dehydrated: await prefetch((qc) => qc.query(queries.ventures(api)).catch(ignore)) };
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Open calls — Begin' }];
}

export default function OpenCallsRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydrated}>
      <OpenCalls />
    </HydrationBoundary>
  );
}
