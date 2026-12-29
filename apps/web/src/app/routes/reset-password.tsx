import { redirect } from 'react-router';
import { AuthLayout, AuthSwitchLink } from '~/features/auth/AuthLayout';
import { readReset, resetPasswordAction } from '~/features/auth/password-reset.server';
import { ResetPassword } from '~/features/auth/ResetPassword';
import { servicesContext } from '../context';
import { redirectIfSignedIn, withNext } from '../middleware.server';
import type { Route } from './+types/reset-password';

export const middleware: Route.MiddlewareFunction[] = [redirectIfSignedIn];

export async function loader({ request, url }: Route.LoaderArgs) {
  const reset = await readReset(request);
  const startPage = withNext('/forgot-password', url);
  if (!reset) throw redirect(startPage);
  return {
    ...reset,
    wait: Math.max(0, Math.ceil((reset.nextAt - Date.now()) / 1000)),
    startPage,
    loginPage: withNext('/login', url),
  };
}

export function action({ request, url, context }: Route.ActionArgs) {
  return resetPasswordAction(request, context.get(servicesContext).api, {
    thisPage: withNext('/reset-password', url),
    startPage: withNext('/forgot-password', url),
    loginPage: withNext('/login?reset=done', url),
  });
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Reset your password — Begin' }];
}

export default function ResetPasswordPage({ loaderData, actionData }: Route.ComponentProps) {
  return (
    <AuthLayout
      switchPrompt="Remembered it?"
      switchControl={<AuthSwitchLink to={loaderData.loginPage}>Log in</AuthSwitchLink>}
    >
      <ResetPassword
        email={loaderData.email}
        nextAt={loaderData.nextAt}
        wait={loaderData.wait}
        startPage={loaderData.startPage}
        result={actionData}
      />
    </AuthLayout>
  );
}
