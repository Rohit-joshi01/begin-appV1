import { useId, type KeyboardEvent } from 'react';
import { cx } from '~/lib/cx';
import styles from './Segmented.module.css';

export interface SegmentedProps<T extends string> {
  label: string;
  /** Hide the visible label (it stays available to assistive tech). */
  hideLabel?: boolean;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}

/** Grey track with a black selected segment. Behaves as a radio group. */
export function Segmented<T extends string>({
  label,
  hideLabel,
  options,
  value,
  onChange,
  size = 'md',
  className,
}: SegmentedProps<T>) {
  const id = useId();
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const index = options.findIndex((o) => o.value === value);
    const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
    const next = options[(index + step + options.length) % options.length];
    if (next) {
      onChange(next.value);
      const el = e.currentTarget.querySelector<HTMLButtonElement>(
        `[data-value="${CSS.escape(next.value)}"]`,
      );
      el?.focus();
    }
  }
  return (
    <div className={cx(styles.wrap, className)}>
      <span id={id} className={hideLabel ? 'visually-hidden' : styles.label}>
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={id}
        className={cx(styles.track, styles[size])}
        onKeyDown={onKeyDown}
      >
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              data-value={o.value}
              className={cx(styles.option, selected && styles.selected)}
              onClick={() => {
                onChange(o.value);
              }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
