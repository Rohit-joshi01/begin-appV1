import { useEffect, useRef } from 'react';
import { Form, useFetcher, useNavigation } from 'react-router';
import { EMAIL_CODE_LENGTH } from '@begin/validators';
import { Button } from '~/components/ui/Button';
import { CodeField, ResendButton } from './EmailCode';
import type { VerifyActionResult } from './verify.server';
import authStyles from './AuthForm.module.css';
import styles from './EmailCode.module.css';

/**
 * Where people type the code we emailed them. The first code goes out by itself on arrival;
 * reloading doesn't send another, because the server sends at most one a minute. Both forms
 * are plain posts, so the page also works before its JavaScript has loaded.
 */
export function VerifyEmail({
  email,
  actionResult,
}: {
  email: string;
  actionResult?: VerifyActionResult | undefined;
}) {
  const sender = useFetcher<VerifyActionResult>({ key: 'email-code' });
  const confirming = useNavigation().formData?.get('intent') === 'confirm';

  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || actionResult) return;
    asked.current = true;
    void sender.submit({ intent: 'send' }, { method: 'post' });
  }, [sender, actionResult]);

  const posted = actionResult?.intent === 'send' ? actionResult : undefined;
  const sent = sender.data?.intent === 'send' ? sender.data : posted;
  const sending = sender.state === 'submitting';
  const checked = actionResult?.intent === 'confirm' ? actionResult : undefined;
  // Once a newer code is on its way, what was wrong with the last one no longer matters.
  const codeError = checked && checked.at >= (sent?.at ?? 0) ? checked.error : undefined;
  const address = <strong className={styles.email}>{email}</strong>;

  return (
    <div className={authStyles.wrap}>
      <h1 className={authStyles.title}>Check your email</h1>
      <p className={authStyles.subtitle}>
        {sent?.error === null ? (
          <>
            We sent a {EMAIL_CODE_LENGTH}-digit code to {address}
          </>
        ) : (
          <>
            Enter the {EMAIL_CODE_LENGTH}-digit code we email to {address}
          </>
        )}
      </p>
      <Form method="post" className={styles.form} noValidate>
        <input type="hidden" name="intent" value="confirm" />
        <CodeField length={EMAIL_CODE_LENGTH} error={confirming ? undefined : codeError} />
        <Button type="submit" block loading={confirming} loadingLabel="Checking">
          Confirm email
        </Button>
      </Form>
      <sender.Form method="post" className={styles.resend}>
        <input type="hidden" name="intent" value="send" />
        {sent?.error && !sending ? (
          <p className={authStyles.formError} role="alert">
            {sent.error}
          </p>
        ) : (
          <p>Nothing there? Look in spam, or get a new code.</p>
        )}
        <ResendButton
          key={sent?.error === null ? sent.at : 'none'}
          wait={sent?.error === null ? sent.resendIn : 0}
          first={!sent}
          sending={sending}
        />
      </sender.Form>
    </div>
  );
}
