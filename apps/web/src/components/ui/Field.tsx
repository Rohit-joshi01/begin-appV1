import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cx } from '~/lib/cx';
import styles from './Field.module.css';

interface FieldShellProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | undefined;
  counter?: { value: number; max: number } | undefined;
  className?: string | undefined;
  /** Marks the label with an asterisk; the control itself carries `required`/`aria-required`. */
  required?: boolean | undefined;
  id: string;
  children: ReactNode;
}

export function FieldShell({
  label,
  hint,
  error,
  counter,
  className,
  required,
  id,
  children,
}: FieldShellProps) {
  return (
    <div className={cx(styles.field, className)}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {required && <RequiredMark />}
      </label>
      {children}
      {error ? (
        <p className={styles.error} id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : counter ? (
        <p
          className={cx(styles.hint, counter.value > counter.max && styles.over)}
          id={`${id}-hint`}
        >
          {counter.value}/{counter.max}
        </p>
      ) : hint ? (
        <p className={styles.hint} id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** The asterisk after a required field's label. Screen readers hear `required` from the control. */
export function RequiredMark() {
  return (
    <span className={styles.required} aria-hidden="true">
      {' *'}
    </span>
  );
}

function describedBy(id: string, error?: string, hint?: unknown, counter?: unknown) {
  if (error) return `${id}-error`;
  if (hint || counter) return `${id}-hint`;
  return undefined;
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | undefined;
  showCount?: boolean;
  fieldClassName?: string;
};

export const TextField = forwardRef<HTMLInputElement, InputProps>(function TextField(
  { label, hint, error, showCount, fieldClassName, className, ...rest },
  ref,
) {
  const id = useId();
  const counter =
    showCount && rest.maxLength
      ? { value: String(rest.value ?? '').length, max: rest.maxLength }
      : undefined;
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      counter={counter}
      className={fieldClassName}
      required={rest.required}
    >
      <input
        ref={ref}
        id={id}
        className={cx(styles.control, className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint, counter)}
        {...rest}
      />
    </FieldShell>
  );
});

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | undefined;
  showCount?: boolean;
  fieldClassName?: string;
};

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextAreaField(
  { label, hint, error, showCount, fieldClassName, className, ...rest },
  ref,
) {
  const id = useId();
  const counter =
    showCount && rest.maxLength
      ? { value: String(rest.value ?? '').length, max: rest.maxLength }
      : undefined;
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      counter={counter}
      className={fieldClassName}
      required={rest.required}
    >
      <textarea
        ref={ref}
        id={id}
        className={cx(styles.control, styles.textarea, className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint, counter)}
        {...rest}
      />
    </FieldShell>
  );
});

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | undefined;
  fieldClassName?: string;
  options: readonly { value: string; label: string }[];
};

export function SelectField({
  label,
  hint,
  error,
  fieldClassName,
  className,
  options,
  ...rest
}: SelectProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={fieldClassName}>
      <select
        id={id}
        className={cx(styles.control, styles.select, className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export { styles as fieldStyles };
