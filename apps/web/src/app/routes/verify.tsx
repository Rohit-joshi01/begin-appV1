import { Form, redirect } from 'react-router';
import { AuthLayout, authSwitchClass } from '~/features/auth/AuthLayout';
import { VerifyEmail } from '~/features/auth/VerifyEmail';
import { verifyAction } from '~/features/auth/verify.server';
import { servicesContext, sessionContext } from '../context';
import { requireSession, safeNext } from '../middleware.server';
import type { Route } from './+types/verify';

export const middleware: Route.MiddlewareFunction[] = [requireSession];

const nextPage = (url: URL) => safeNext(url.searchParams.get('next'));

export function loader({ url, context }: Route.LoaderArgs) {
  const { user } = context.get(sessionContext);
  if (user.emailVerified) throw redirect(nextPage(url));
  return { email: user.email };
}

export function action({ request, url, context }: Route.ActionArgs) {
  // Confirmed in another tab meanwhile: nothing left to do here.
  if (context.get(sessionContext).user.emailVerified) return redirect(nextPage(url));
  return verifyAction(request, context.get(servicesContext).api, nextPage(url));
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Confirm your email — Begin' }];
}

export default function Verify({ loaderData, actionData }: Route.ComponentProps) {
  return (
    <AuthLayout
      switchPrompt="Not your email?"
      switchControl={
        <Form method="post" action="/logout" reloadDocument>
          <button type="submit" className={authSwitchClass}>
            Log out
          </button>
        </Form>
      }
    >
      <VerifyEmail email={loaderData.email} actionResult={actionData} />
    </AuthLayout>
  );
}
