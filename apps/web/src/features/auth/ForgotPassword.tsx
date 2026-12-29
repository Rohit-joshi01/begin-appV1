import { useState } from 'react';
import { Form, useNavigation } from 'react-router';
import { Button } from '~/components/ui/Button';
import { TextField } from '~/components/ui/Field';
import type { ForgotPasswordResult } from './password-reset.server';
import authStyles from './AuthForm.module.css';
import styles from './EmailCode.module.css';

/** Step one of a new password: which account is it for? Works without JavaScript too. */
export function ForgotPassword({ result }: { result?: ForgotPasswordResult | undefined }) {
  const [email, setEmail] = useState(result?.email ?? '');
  const sending = useNavigation().formMethod === 'POST';
  return (
    <div className={authStyles.wrap}>
      <h1 className={authStyles.title}>Forgot your password?</h1>
      <p className={authStyles.subtitle}>
        Enter the email you joined with and we&apos;ll send you a code.
      </p>
      <Form method="post" className={styles.form} noValidate>
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@college.edu"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
          error={sending ? undefined : result?.emailError}
        />
        {result?.formError && !sending && (
          <p className={authStyles.formError} role="alert">
            {result.formError}
          </p>
        )}
        <Button type="submit" block loading={sending} loadingLabel="Sending code">
          Send code
        </Button>
      </Form>
      <p className={authStyles.footnote}>
        Joined with Google or GitHub? You can log in with them, no password needed.
      </p>
    </div>
  );
}
