import { X } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { cx } from '~/lib/cx';
import { RequiredMark } from './Field';
import fieldStyles from './Field.module.css';
import styles from './TagInput.module.css';

export interface TagInputProps {
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  max?: number;
  maxLength?: number;
  className?: string;
  hint?: string;
  error?: string | undefined;
  /** At least one tag is needed: marks the label and tells screen readers. */
  required?: boolean;
}

/** Chips inside an input: Enter or comma adds, Backspace on an empty field removes the last. */
export function TagInput({
  label,
  value,
  onChange,
  placeholder,
  max = 20,
  maxLength = 50,
  className,
  hint,
  error,
  required,
}: TagInputProps) {
  const id = useId();
  const [draft, setDraft] = useState('');

  function add(raw: string) {
    const tag = raw.trim().replace(/,+$/, '').slice(0, maxLength);
    if (!tag) return;
    const exists = value.some((v) => v.toLowerCase() === tag.toLowerCase());
    if (!exists && value.length < max) onChange([...value, tag]);
    setDraft('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(draft);
    } else if (e.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className={cx(fieldStyles.field, className)}>
      <label className={fieldStyles.label} htmlFor={id}>
        {label}
        {required && <RequiredMark />}
      </label>
      <div className={cx(fieldStyles.control, styles.box)} aria-invalid={error ? true : undefined}>
        <ul className={styles.list} aria-label={`${label} added`}>
          {value.map((tag) => (
            <li key={tag} className={styles.tag}>
              {tag}
              <button
                type="button"
                className={styles.remove}
                onClick={() => {
                  onChange(value.filter((v) => v !== tag));
                }}
                aria-label={`Remove ${tag}`}
              >
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <input
          id={id}
          className={styles.input}
          value={draft}
          placeholder={value.length === 0 ? placeholder : undefined}
          onChange={(e) => {
            setDraft(e.target.value);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            add(draft);
          }}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={hint || error ? `${id}-hint` : undefined}
        />
      </div>
      {(error ?? hint) && (
        <p className={error ? fieldStyles.error : fieldStyles.hint} id={`${id}-hint`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
