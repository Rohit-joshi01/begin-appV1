import { HydrationBoundary } from '@tanstack/react-query';
import { Messages } from '~/features/messages/Messages';
import { queries } from '~/lib/queries';
import { servicesContext } from '../context';
import { ignore, prefetch } from '../prefetch.server';
import type { Route } from './+types/app.messages';

export async function loader({ context }: Route.LoaderArgs) {
  const { api } = context.get(servicesContext);
  return { dehydrated: await prefetch((qc) => qc.query(queries.ventures(api)).catch(ignore)) };
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Messages — Begin' }];
}

export default function MessagesRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydrated}>
      <Messages />
    </HydrationBoundary>
  );
}
