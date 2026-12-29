import { useEffect, useState } from 'react';
import { Button } from '~/components/ui/Button';
import { TextField } from '~/components/ui/Field';
import styles from './EmailCode.module.css';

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

/** Asks for another code, once `wait` seconds are over. Give it a new `key` for a new wait. */
export function ResendButton({
  wait,
  first = false,
  sending,
}: {
  wait: number;
  /** No code has been asked for yet. */
  first?: boolean;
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

/** The field for a code of `length` digits. */
export function CodeField({ length, error }: { length: number; error: string | undefined }) {
  const [code, setCode] = useState('');
  return (
    <TextField
      label="Code"
      name="code"
      className={styles.code}
      inputMode="numeric"
      autoComplete="one-time-code"
      placeholder={'0'.repeat(length)}
      value={code}
      // Pasting "123 456" works too, so the length is limited here and not by maxLength.
      onChange={(e) => {
        setCode(e.target.value.replace(/\D/g, '').slice(0, length));
      }}
      error={error}
    />
  );
}
