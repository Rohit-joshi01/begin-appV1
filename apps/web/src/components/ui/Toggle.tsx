import { useId } from 'react';
import { cx } from '~/lib/cx';
import styles from './Toggle.module.css';

export interface ToggleProps {
  label: string;
  description?: string | undefined;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/** A labelled switch row, as in the Privacy settings. */
export function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled,
  className,
}: ToggleProps) {
  const id = useId();
  return (
    <div className={cx(styles.row, className)}>
      <div className={styles.text}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {description && (
          <p id={`${id}-d`} className={styles.description}>
            {description}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-d` : undefined}
        disabled={disabled}
        className={cx(styles.switch, checked && styles.on)}
        onClick={() => {
          onChange(!checked);
        }}
      >
        <span className={styles.knob} />
      </button>
    </div>
  );
}
