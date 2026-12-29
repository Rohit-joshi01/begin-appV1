import { AuthForm } from '~/features/auth/AuthForm';
import { AuthLayout, AuthSwitchLink } from '~/features/auth/AuthLayout';
import { authAction } from '~/features/auth/auth.server';
import { redirectIfSignedIn, safeNext, withNext } from '../middleware.server';
import { servicesContext } from '../context';
import type { Route } from './+types/login';

export const middleware: Route.MiddlewareFunction[] = [redirectIfSignedIn];

export function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  return {
    next: safeNext(url.searchParams.get('next')),
    oauthError: url.searchParams.get('error') === 'oauth',
    passwordReset: url.searchParams.get('reset') === 'done',
    forgotPasswordPage: withNext('/forgot-password', url),
  };
}

export function action({ request, context }: Route.ActionArgs) {
  return authAction(
    request,
    context.get(servicesContext),
    'login',
    safeNext(new URL(request.url).searchParams.get('next')),
  );
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Log in — Begin' }];
}

export default function LogIn({ loaderData, actionData }: Route.ComponentProps) {
  return (
    <AuthLayout
      switchPrompt="New to begin?"
      switchControl={<AuthSwitchLink to="/signup">Join begin</AuthSwitchLink>}
    >
      <AuthForm
        mode="login"
        next={loaderData.next}
        forgotPasswordPage={loaderData.forgotPasswordPage}
        notice={loaderData.passwordReset ? 'Your new password is set. Log in with it.' : null}
        initialError={
          loaderData.oauthError ? 'That sign-in did not finish. Try again or use your email.' : null
        }
        serverResult={actionData}
      />
    </AuthLayout>
  );
}
