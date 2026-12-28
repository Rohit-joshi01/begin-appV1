import { redirect } from 'react-router';
import { Onboarding, parseStart } from '~/features/onboarding/Onboarding';
import { fetchMyProfile } from '~/features/profile/api';
import { servicesContext, sessionContext } from '../context';
import { requireSession } from '../middleware.server';
import type { Route } from './+types/onboarding';

export const middleware: Route.MiddlewareFunction[] = [requireSession];

export async function loader({ request, context }: Route.LoaderArgs) {
  const session = context.get(sessionContext);
  const profile = await fetchMyProfile(context.get(servicesContext).api);
  const params = new URL(request.url).searchParams;
  // Onboarding is for people without a page; ?edit=1 lets them walk it again.
  if (profile && !params.has('edit')) throw redirect('/app');
  // ?start=join: the first step's form, sent before the app loaded in the browser.
  const start = parseStart(params.get('start'));
  return { user: { id: session.user.id, name: session.user.name }, profile, start };
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Make your page — Begin' }];
}

export default function OnboardingRoute({ loaderData }: Route.ComponentProps) {
  return (
    <Onboarding
      user={loaderData.user}
      profile={loaderData.profile}
      initialStart={loaderData.start}
    />
  );
}
