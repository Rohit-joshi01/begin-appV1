import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useEffect } from 'react';
import { useUi } from '~/stores/StoresProvider';
import type { Toast } from '~/stores/ui';
import styles from './Toaster.module.css';

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useUi((s) => s.dismissToast);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      dismiss(toast.id);
    }, 4200);
    return () => {
      window.clearTimeout(timer);
    };
  }, [toast.id, dismiss]);
  const Icon = toast.tone === 'error' ? XCircle : toast.tone === 'info' ? Info : CheckCircle2;
  return (
    <li className={styles.toast} data-tone={toast.tone}>
      <Icon aria-hidden="true" className={styles.icon} />
      <span>{toast.message}</span>
      <button
        type="button"
        onClick={() => {
          dismiss(toast.id);
        }}
        aria-label="Dismiss"
        className={styles.close}
      >
        <X aria-hidden="true" />
      </button>
    </li>
  );
}

/** Black speech-label toasts, matching the landing page's companion bubbles. */
export function Toaster() {
  const toasts = useUi((s) => s.toasts);
  return (
    <ol className={styles.region} aria-live="polite" aria-label="Notifications">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </ol>
  );
}
