import { data, redirect } from 'react-router';
import { describeAuthError } from '~/lib/auth-client';
import { fieldErrors } from '~/lib/validation';
import { logInSchema, signUpSchema } from './schemas';

export interface AuthActionResult {
  formError: string | null;
  errors: Record<string, string>;
  values: { name: string; email: string };
}

/**
 * Progressive-enhancement path for the auth forms: when JavaScript hasn't loaded, the form
 * posts here, we call Better Auth through the API and pass its session cookie to the browser.
 * Passwords therefore never end up in a URL, even before hydration.
 */
export async function authAction(
  request: Request,
  { apiUrl, fetchApi }: { apiUrl: string; fetchApi: typeof fetch },
  mode: 'signup' | 'login',
  next: string,
) {
  const form = await request.formData();
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === 'string' ? value : '';
  };
  const raw = { name: text('name'), email: text('email'), password: text('password') };
  const values = { name: raw.name, email: raw.email };
  const { data: valid, errors } = fieldErrors(mode === 'signup' ? signUpSchema : logInSchema, raw);
  if (!valid) return data<AuthActionResult>({ formError: null, errors, values }, { status: 400 });

  const path = mode === 'signup' ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email';
  const body =
    mode === 'signup'
      ? { name: raw.name.trim(), email: valid.email, password: raw.password }
      : { email: valid.email, password: raw.password };
  let res: Response;
  try {
    res = await fetchApi(new URL(path, apiUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: new URL(request.url).origin },
      body: JSON.stringify(body),
    });
  } catch {
    return data<AuthActionResult>(
      { formError: 'Could not reach Begin. Try again.', errors: {}, values },
      { status: 502 },
    );
  }
  if (!res.ok) {
    const problem = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    return data<AuthActionResult>(
      { formError: describeAuthError({ ...problem, status: res.status }), errors: {}, values },
      { status: res.status },
    );
  }
  const headers = new Headers();
  for (const cookie of res.headers.getSetCookie()) headers.append('set-cookie', cookie);
  return redirect(mode === 'signup' ? '/onboarding' : next, { headers });
}
