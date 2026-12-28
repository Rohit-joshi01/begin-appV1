import { useEffect, useRef, useState } from 'react';
import { Form, useFetcher, useNavigation } from 'react-router';
import { EMAIL_CODE_LENGTH } from '@begin/validators';
import { Button } from '~/components/ui/Button';
import { TextField } from '~/components/ui/Field';
import type { VerifyActionResult } from './verify.server';
import authStyles from './AuthForm.module.css';
import styles from './VerifyEmail.module.css';

/** 45 → "45s", 600 → "10 min". */
export function formatWait(seconds: number): string {
  return seconds < 100 ? `${seconds}s` : `${Math.ceil(seconds / 60)} min`;
}

/** Counts down from `seconds`; correct again after the tab slept in the background. */
function useCountdown(seconds: number): number {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const end = Date.now() + seconds * 1000;
    const timer = setInterval(() => {
      const next = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(next);
      if (next === 0) clearInterval(timer);
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [seconds]);
  return left;
}

function ResendButton({
  wait,
  first,
  sending,
}: {
  wait: number;
  first: boolean;
  sending: boolean;
}) {
  const left = useCountdown(wait);
  return (
    <Button
      type="submit"
      variant="link"
      disabled={sending || left > 0}
      loading={sending}
      loadingLabel="Sending"
    >
      {left > 0 ? `Send again in ${formatWait(left)}` : first ? 'Email me a code' : 'Send again'}
    </Button>
  );
}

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
  const [code, setCode] = useState('');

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
        <TextField
          label="Code"
          name="code"
          className={styles.code}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder={'0'.repeat(EMAIL_CODE_LENGTH)}
          value={code}
          // Pasting "123 456" works too, so the length is limited here and not by maxLength.
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH));
          }}
          error={confirming ? undefined : codeError}
        />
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
