import { data, redirect } from 'react-router';
import { emailCodeSchema } from '@begin/validators';
import type { ApiClient } from '~/lib/api';
import { ApiError, describeError, unwrap } from '~/lib/api-error';

/** `at` is when it was answered: it tells one answer from the next, and which came last. */
export type VerifyActionResult =
  | { intent: 'send'; at: number; error: string }
  | { intent: 'send'; at: number; error: null; resendIn: number }
  | { intent: 'confirm'; at: number; error: string };

const statusOf = (error: unknown) => (error instanceof ApiError && error.status) || 502;

/** Form posts on /verify: emails a code, or checks the one typed in and moves on to `next`. */
export async function verifyAction(request: Request, api: ApiClient, next: string) {
  const form = await request.formData();
  const endpoint = api.api.v1.users.me['email-verification'];

  if (form.get('intent') === 'send') {
    try {
      const { resendIn } = await unwrap(endpoint.$post());
      return data<VerifyActionResult>({ intent: 'send', at: Date.now(), error: null, resendIn });
    } catch (error) {
      return data<VerifyActionResult>(
        { intent: 'send', at: Date.now(), error: describeError(error) },
        { status: statusOf(error) },
      );
    }
  }

  const typed = form.get('code');
  const code = emailCodeSchema.safeParse(typeof typed === 'string' ? typed.replace(/\s/g, '') : '');
  if (!code.success) {
    const error = code.error.issues[0]?.message ?? 'Enter the code from the email';
    return data<VerifyActionResult>({ intent: 'confirm', at: Date.now(), error }, { status: 400 });
  }
  try {
    await unwrap(endpoint.confirm.$post({ json: { code: code.data } }));
  } catch (error) {
    return data<VerifyActionResult>(
      { intent: 'confirm', at: Date.now(), error: describeError(error) },
      { status: statusOf(error) },
    );
  }
  return redirect(next);
}
