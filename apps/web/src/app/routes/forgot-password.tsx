import { AuthLayout, AuthSwitchLink } from '~/features/auth/AuthLayout';
import { ForgotPassword } from '~/features/auth/ForgotPassword';
import { forgotPasswordAction } from '~/features/auth/password-reset.server';
import { servicesContext } from '../context';
import { redirectIfSignedIn, withNext } from '../middleware.server';
import type { Route } from './+types/forgot-password';

export const middleware: Route.MiddlewareFunction[] = [redirectIfSignedIn];

export function loader({ url }: Route.LoaderArgs) {
  return { loginPage: withNext('/login', url) };
}

export function action({ request, url, context }: Route.ActionArgs) {
  const { api } = context.get(servicesContext);
  return forgotPasswordAction(request, api, withNext('/reset-password', url));
}

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Forgot your password? — Begin' }];
}

export default function ForgotPasswordPage({ loaderData, actionData }: Route.ComponentProps) {
  return (
    <AuthLayout
      switchPrompt="Remembered it?"
      switchControl={<AuthSwitchLink to={loaderData.loginPage}>Log in</AuthSwitchLink>}
    >
      <ForgotPassword result={actionData} />
    </AuthLayout>
  );
}
