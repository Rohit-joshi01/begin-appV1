import { useState } from 'react';
import { Form, Link, useFetcher, useNavigation } from 'react-router';
import { RESET_CODE_LENGTH } from '@begin/validators';
import { Button } from '~/components/ui/Button';
import { TextField } from '~/components/ui/Field';
import { CodeField, ResendButton } from './EmailCode';
import type { ResetPasswordResult } from './password-reset.server';
import authStyles from './AuthForm.module.css';
import styles from './EmailCode.module.css';

/**
 * Step two of a new password: the code from the email and the password itself. The page never
 * says whether the address has an account. Works without JavaScript too.
 */
export function ResetPassword({
  email,
  nextAt,
  wait,
  startPage,
  result,
}: {
  email: string;
  /** When another code can be asked for; also tells one code from the next. */
  nextAt: number;
  /** Seconds until then. */
  wait: number;
  /** Where to enter another address. */
  startPage: string;
  result?: ResetPasswordResult | undefined;
}) {
  const sender = useFetcher<ResetPasswordResult>({ key: 'reset-code' });
  const sending = sender.state !== 'idle';
  const saving = useNavigation().formData?.get('intent') === 'reset';
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');

  const checked = result?.intent === 'reset' && !saving ? result : undefined;
  const failed = sender.data ?? result;
  // The fetcher keeps its last failure, which is over once a newer code went out.
  const sendError =
    failed?.intent === 'send' && failed.nextAt === nextAt && !sending
      ? failed.formError
      : undefined;

  return (
    <div className={authStyles.wrap}>
      <h1 className={authStyles.title}>Reset your password</h1>
      <p className={authStyles.subtitle}>
        If <strong className={styles.email}>{email}</strong> has an account, we sent it an{' '}
        {RESET_CODE_LENGTH}-digit code. <Link to={startPage}>Change email</Link>
      </p>
      <Form method="post" className={styles.form} noValidate>
        <input type="hidden" name="intent" value="reset" />
        {/* Tells password managers which account the new password belongs to. */}
        <input type="hidden" name="username" autoComplete="username" value={email} />
        <CodeField length={RESET_CODE_LENGTH} error={checked?.errors.code} />
        <TextField
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
          error={checked?.errors.password}
          maxLength={128}
        />
        <TextField
          label="Repeat new password"
          name="repeat"
          type="password"
          autoComplete="new-password"
          placeholder="The same again"
          value={repeat}
          onChange={(e) => {
            setRepeat(e.target.value);
          }}
          error={checked?.errors.repeat}
          maxLength={128}
        />
        {checked?.formError && (
          <p className={authStyles.formError} role="alert">
            {checked.formError}
          </p>
        )}
        <Button type="submit" block loading={saving} loadingLabel="Saving">
          Set new password
        </Button>
      </Form>
      <sender.Form method="post" className={styles.resend}>
        <input type="hidden" name="intent" value="send" />
        {sendError ? (
          <p className={authStyles.formError} role="alert">
            {sendError}
          </p>
        ) : (
          <p>Nothing there? Look in spam, or get a new code.</p>
        )}
        <ResendButton key={nextAt} wait={wait} sending={sending} />
      </sender.Form>
    </div>
  );
}
