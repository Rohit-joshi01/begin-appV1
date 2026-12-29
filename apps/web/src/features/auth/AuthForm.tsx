import { useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import type { AuthActionResult } from './auth.server';
import { GitHubMark, GoogleMark } from '~/components/illustrations/BrandMarks';
import { Button } from '~/components/ui/Button';
import { TextField } from '~/components/ui/Field';
import { describeAuthError, getAuthClient } from '~/lib/auth-client';
import { fieldErrors } from '~/lib/validation';
import { logInSchema, signUpSchema } from './schemas';
import styles from './AuthForm.module.css';

type Mode = 'signup' | 'login';

/** Sign-up and log-in form backed by the Better Auth client (through the same-origin proxy). */
export function AuthForm({
  mode,
  next,
  initialEmail = '',
  initialError = null,
  notice = null,
  forgotPasswordPage,
  serverResult,
}: {
  mode: Mode;
  next: string;
  initialEmail?: string;
  initialError?: string | null;
  /** Good news to show above the form. */
  notice?: string | null;
  /** Where people go who can't log in with their password. */
  forgotPasswordPage?: string;
  /** Result of the no-JavaScript form post, if that path was used. */
  serverResult?: AuthActionResult | undefined;
}) {
  const [values, setValues] = useState({
    name: serverResult?.values.name ?? '',
    email: serverResult?.values.email ?? initialEmail,
    password: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>(serverResult?.errors ?? {});
  const [formError, setFormError] = useState<string | null>(
    serverResult?.formError ?? initialError,
  );
  const [pending, setPending] = useState<'email' | 'google' | 'github' | null>(null);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
  };

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const { data, errors: problems } = fieldErrors(
      mode === 'signup' ? signUpSchema : logInSchema,
      values,
    );
    setErrors(problems);
    if (!data) return;
    setPending('email');
    const auth = getAuthClient();
    const result =
      mode === 'signup'
        ? await auth.signUp.email({
            name: values.name.trim(),
            email: data.email,
            password: values.password,
          })
        : await auth.signIn.email({ email: data.email, password: values.password });
    if (result.error) {
      setFormError(describeAuthError(result.error));
      setPending(null);
      return;
    }
    // A full navigation lets every loader see the new session cookie.
    window.location.assign(mode === 'signup' ? '/onboarding' : next);
  }

  async function social(provider: 'google' | 'github') {
    setFormError(null);
    setPending(provider);
    const origin = window.location.origin;
    const result = await getAuthClient().signIn.social({
      provider,
      callbackURL: `${origin}${next}`,
      newUserCallbackURL: `${origin}/onboarding`,
      errorCallbackURL: `${origin}/${mode}?error=oauth`,
    });
    if (result.error) {
      setFormError(describeAuthError(result.error));
      setPending(null);
    }
  }

  const busy = pending !== null;
  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>{mode === 'signup' ? 'Join your campus' : 'Welcome back'}</h1>
      <p className={styles.subtitle}>
        {mode === 'signup' ? 'Make a page. Find your people.' : 'Log in to see who is around.'}
      </p>
      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}
      <div className={styles.oauth}>
        <Button
          variant="secondary"
          block
          onClick={() => void social('google')}
          disabled={busy}
          loading={pending === 'google'}
          loadingLabel="Opening Google"
          icon={<GoogleMark />}
        >
          Continue with Google
        </Button>
        <Button
          variant="secondary"
          block
          onClick={() => void social('github')}
          disabled={busy}
          loading={pending === 'github'}
          loadingLabel="Opening GitHub"
          icon={<GitHubMark />}
        >
          Continue with GitHub
        </Button>
      </div>
      <p className={styles.or}>
        <span>or</span>
      </p>
      <form method="post" className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        {mode === 'signup' && (
          <TextField
            label="Full name"
            name="name"
            autoComplete="name"
            placeholder="Your name"
            value={values.name}
            onChange={set('name')}
            error={errors.name}
            maxLength={100}
          />
        )}
        <TextField
          label={mode === 'signup' ? 'College email' : 'Email'}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@college.edu"
          value={values.email}
          onChange={set('email')}
          error={errors.email}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
          value={values.password}
          onChange={set('password')}
          error={errors.password}
          maxLength={128}
        />
        {forgotPasswordPage && (
          <Link to={forgotPasswordPage} className={styles.forgot}>
            Forgot password?
          </Link>
        )}
        {formError && (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        )}
        <Button
          type="submit"
          block
          disabled={busy}
          loading={pending === 'email'}
          loadingLabel={mode === 'signup' ? 'Creating account' : 'Logging in'}
        >
          {mode === 'signup' ? 'Create account' : 'Log in'}
        </Button>
      </form>
      <p className={styles.footnote}>
        {mode === 'signup'
          ? 'You decide what others can see on your profile.'
          : 'Your session stays signed in for a week.'}
      </p>
    </div>
  );
}
