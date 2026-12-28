import { ChevronDown } from 'lucide-react';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '~/lib/cx';
import { FieldShell, fieldStyles } from './Field';
import styles from './Combobox.module.css';

export interface ComboboxProps {
  label: ReactNode;
  /** The chosen option, or '' for none. */
  value: string;
  onChange: (value: string) => void;
  /** The options matching what was typed, best first. */
  search: (query: string) => readonly string[];
  /** Always offered last, whatever was typed (e.g. "Other: not listed"). */
  extra?: string;
  placeholder?: string;
  error?: string | undefined;
  hint?: ReactNode;
  required?: boolean;
  noMatches?: string;
  fieldClassName?: string;
}

/**
 * A searchable dropdown: type to filter, then pick with the mouse or ↑ ↓ and Enter. Only an
 * option can be chosen; leaving the field without picking keeps the previous choice.
 * Follows the WAI-ARIA combobox pattern (list autocomplete).
 */
export function Combobox({
  label,
  value,
  onChange,
  search,
  extra,
  placeholder,
  error,
  hint,
  required,
  noMatches = 'No matches',
  fieldClassName,
}: ComboboxProps) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const matches = open ? search(query ?? '') : [];
  const options = extra && open ? [...matches, extra] : matches;
  const activeIndex = Math.min(active, options.length - 1);
  const optionId = (i: number) => `${id}-opt-${String(i)}`;

  function show(next: boolean) {
    setOpen(next);
    setActive(0);
    if (!next) setQuery(null);
  }

  function choose(option: string) {
    onChange(option);
    show(false);
  }

  function moveTo(i: number) {
    setActive(i);
    document.getElementById(optionId(i))?.scrollIntoView({ block: 'nearest' });
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        show(true);
        return;
      }
      if (options.length === 0) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      moveTo((activeIndex + step + options.length) % options.length);
    } else if (e.key === 'Enter') {
      if (!open) return;
      e.preventDefault();
      const option = options[activeIndex];
      if (option) choose(option);
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        show(false);
      }
    } else if (e.key === 'Tab') {
      show(false);
    }
  }

  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={fieldClassName}
    >
      <div className={styles.wrap}>
        <input
          id={id}
          type="text"
          role="combobox"
          className={cx(fieldStyles.control, styles.input)}
          value={query ?? value}
          placeholder={placeholder}
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && options.length ? optionId(activeIndex) : undefined}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={(e) => {
            e.target.select();
          }}
          onClick={() => {
            if (!open) show(true);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            show(false);
          }}
        />
        <ChevronDown aria-hidden="true" className={styles.chevron} />
        <ul
          id={listId}
          role="listbox"
          aria-label={typeof label === 'string' ? label : undefined}
          className={styles.list}
          hidden={!open}
        >
          {open && matches.length === 0 && (
            <li className={styles.empty} role="presentation">
              {noMatches}
            </li>
          )}
          {options.map((option, i) => (
            <li
              key={option}
              id={optionId(i)}
              role="option"
              aria-selected={option === value}
              className={cx(
                styles.option,
                i === activeIndex && styles.active,
                option === extra && styles.extra,
              )}
              // Mouse down, not click: picking must happen before the input's blur closes the list.
              onMouseDown={(e) => {
                e.preventDefault();
                choose(option);
              }}
              onMouseMove={() => {
                if (i !== activeIndex) setActive(i);
              }}
            >
              {option}
            </li>
          ))}
        </ul>
      </div>
    </FieldShell>
  );
}
