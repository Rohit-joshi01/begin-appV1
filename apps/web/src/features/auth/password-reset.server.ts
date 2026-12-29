import { createCookie, data, redirect, replace } from 'react-router';
import { z } from 'zod';
import type { ApiClient } from '~/lib/api';
import { ApiError, describeError, unwrap } from '~/lib/api-error';
import { fieldErrors } from '~/lib/validation';
import { forgotPasswordSchema, newPasswordFormSchema } from './schemas';

/**
 * Remembers between the two pages whose password is being reset. A cookie and not the address
 * bar: that ends up in the browser's history, in server logs and in analytics. It proves
 * nothing, only the code does.
 */
const resetCookie = createCookie('begin.password-reset', {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  maxAge: 60 * 60,
});
const resetStateSchema = z.object({
  email: z.string(),
  /** When another code can be asked for (ms since 1970). */
  nextAt: z.number(),
});
type ResetState = z.infer<typeof resetStateSchema>;

const isSecure = (request: Request) => new URL(request.url).protocol === 'https:';

/** The reset that is under way in this browser, if any. */
export async function readReset(request: Request): Promise<ResetState | null> {
  const value: unknown = await resetCookie.parse(request.headers.get('cookie'));
  return resetStateSchema.safeParse(value).data ?? null;
}

const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};
const statusOf = (error: unknown) => (error instanceof ApiError && error.status) || 502;

/** Asks for a code and returns the cookie that remembers it. */
async function requestCode(request: Request, api: ApiClient, email: string): Promise<string> {
  const { resendIn } = await unwrap(api.api.v1['password-reset'].$post({ json: { email } }));
  const state: ResetState = { email, nextAt: Date.now() + resendIn * 1000 };
  return resetCookie.serialize(state, { secure: isSecure(request) });
}

export interface ForgotPasswordResult {
  email: string;
  /** What is wrong with the address. */
  emailError?: string | undefined;
  formError?: string;
}

/** The form post on /forgot-password: emails a code and moves on to `resetPage`. */
export async function forgotPasswordAction(request: Request, api: ApiClient, resetPage: string) {
  const email = field(await request.formData(), 'email');
  const { data: valid, errors } = fieldErrors(forgotPasswordSchema, { email });
  if (!valid) {
    return data<ForgotPasswordResult>({ email, emailError: errors.email }, { status: 400 });
  }
  try {
    const cookie = await requestCode(request, api, valid.email);
    return redirect(resetPage, { headers: { 'set-cookie': cookie } });
  } catch (error) {
    return data<ForgotPasswordResult>(
      { email, formError: describeError(error) },
      { status: statusOf(error) },
    );
  }
}

export type ResetPasswordResult =
  /** `nextAt` tells which code was the newest when sending another one failed. */
  | { intent: 'send'; formError: string; nextAt: number }
  | { intent: 'reset'; errors: Record<string, string>; formError?: string };

/**
 * Form posts on /reset-password: emails another code and shows the page again, or sets the new
 * password and moves on to `loginPage`.
 */
export async function resetPasswordAction(
  request: Request,
  api: ApiClient,
  { thisPage, startPage, loginPage }: { thisPage: string; startPage: string; loginPage: string },
) {
  const reset = await readReset(request);
  if (!reset) return redirect(startPage);
  const form = await request.formData();

  if (form.get('intent') === 'send') {
    try {
      const cookie = await requestCode(request, api, reset.email);
      return replace(thisPage, { headers: { 'set-cookie': cookie } });
    } catch (error) {
      return data<ResetPasswordResult>(
        { intent: 'send', formError: describeError(error), nextAt: reset.nextAt },
        { status: statusOf(error) },
      );
    }
  }

  const { data: valid, errors } = fieldErrors(newPasswordFormSchema, {
    code: field(form, 'code').replace(/\s/g, ''),
    password: field(form, 'password'),
    repeat: field(form, 'repeat'),
  });
  if (!valid) return data<ResetPasswordResult>({ intent: 'reset', errors }, { status: 400 });
  try {
    const { code, password } = valid;
    const json = { email: reset.email, code, password };
    await unwrap(api.api.v1['password-reset'].confirm.$post({ json }));
  } catch (error) {
    const wrongCode = error instanceof ApiError && error.details.some((d) => d.path === 'code');
    const problem = describeError(error);
    return data<ResetPasswordResult>(
      wrongCode
        ? { intent: 'reset', errors: { code: problem } }
        : { intent: 'reset', errors: {}, formError: problem },
      { status: statusOf(error) },
    );
  }
  const forget = await resetCookie.serialize('', { maxAge: 0, secure: isSecure(request) });
  return redirect(loginPage, { headers: { 'set-cookie': forget } });
}
