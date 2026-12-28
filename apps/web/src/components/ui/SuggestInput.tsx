import {
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { cx } from '~/lib/cx';
import styles from './Combobox.module.css';

/** `before` stays as it was typed, `word` takes the place of the word being typed. */
export interface Suggestion {
  before: string;
  word: string;
}

type SuggestInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'onKeyDown' | 'role' | 'type'
> & {
  suggest: (typed: string) => readonly Suggestion[];
  wrapClassName?: string;
};

/**
 * A search input that suggests one word at a time. Any text can be typed and submitted as it
 * is: a suggestion is only used when it is picked with the mouse, or with ↑ ↓ and Enter. Then
 * the word is filled in and the next one can follow.
 */
export function SuggestInput({
  suggest,
  wrapClassName,
  className,
  onBlur,
  maxLength,
  ...rest
}: SuggestInputProps) {
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  // Null while the list is closed. The input keeps its own value, so the form works before
  // (and without) JavaScript.
  const [typed, setTyped] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const options = typed ? suggest(typed) : [];
  const open = options.length > 0;
  const optionId = (i: number) => `${listId}-${String(i)}`;

  function show(text: string | null) {
    setTyped(text);
    setActive(-1);
  }

  function pick({ before, word }: Suggestion) {
    const text = `${before}${word} `.slice(0, maxLength);
    if (input.current) input.current.value = text;
    show(text);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter and the arrows belong to the keyboard's own word list while it is composing.
    if (!open || e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      // One extra stop, at -1: back in the text, with nothing picked.
      const stops = options.length + 1;
      setActive(((active + 1 + (e.key === 'ArrowDown' ? 1 : -1) + stops) % stops) - 1);
    } else if (e.key === 'Enter') {
      const option = options[active];
      if (option) {
        e.preventDefault();
        pick(option);
      } else {
        show(null);
      }
    } else if (e.key === 'Escape') {
      // The first Escape closes the list, the next one clears the field as usual.
      e.preventDefault();
      show(null);
    }
  }

  return (
    <div className={cx(styles.wrap, wrapClassName)}>
      <input
        {...rest}
        ref={input}
        type="search"
        role="combobox"
        className={className}
        maxLength={maxLength}
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={active >= 0 && open ? optionId(active) : undefined}
        onChange={(e) => {
          const { value, selectionEnd } = e.target;
          // Only at the end: in the middle, the last word is not the one being typed.
          show(selectionEnd === value.length ? value : null);
        }}
        onKeyDown={onKeyDown}
        onBlur={(e) => {
          show(null);
          onBlur?.(e);
        }}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label="Suggestions"
        className={styles.list}
        hidden={!open}
      >
        {options.map((option, i) => (
          <li
            key={option.word}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            className={cx(styles.option, styles.suggestion, i === active && styles.active)}
            // Mouse down, not click: picking must not take the focus out of the input.
            onMouseDown={(e: MouseEvent) => {
              e.preventDefault();
              pick(option);
            }}
            onMouseMove={() => {
              if (i !== active) setActive(i);
            }}
          >
            {option.before}
            <strong>{option.word}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
