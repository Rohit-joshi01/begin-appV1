import { AuthForm } from '~/features/auth/AuthForm';
import { AuthLayout, AuthSwitchLink } from '~/features/auth/AuthLayout';
import { authAction } from '~/features/auth/auth.server';
import { redirectIfSignedIn } from '../middleware.server';
import { servicesContext } from '../context';
import type { Route } from './+types/signup';

export const middleware: Route.MiddlewareFunction[] = [redirectIfSignedIn];

export function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  return {
    email: url.searchParams.get('email')?.slice(0, 254) ?? '',
    oauthError: url.searchParams.get('error') === 'oauth',
  };
}

export function action({ request, context }: Route.ActionArgs) {
  return authAction(request, context.get(servicesContext), 'signup', '/onboarding');
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Join Begin' }];
}

export default function SignUp({ loaderData, actionData }: Route.ComponentProps) {
  return (
    <AuthLayout
      switchPrompt="Already on begin?"
      switchControl={<AuthSwitchLink to="/login">Log in</AuthSwitchLink>}
    >
      <AuthForm
        mode="signup"
        next="/onboarding"
        initialEmail={loaderData.email}
        initialError={
          loaderData.oauthError ? 'That sign-in did not finish. Try again or use your email.' : null
        }
        serverResult={actionData}
      />
    </AuthLayout>
  );
}
