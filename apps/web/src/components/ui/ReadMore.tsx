import { useEffect, useId, useRef, useState } from 'react';
import { cx } from '~/lib/cx';
import styles from './ReadMore.module.css';

/** Lines shown before the rest is folded away. ReadMore.module.css clamps to the same number. */
const LINES = 4;

/** A paragraph that folds after four lines, with a "Read more" button when there is more to read. */
export function ReadMore({ text, about }: { text: string; about: string }) {
  const id = useId();
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);

  // Whether it is too long depends on the width, so it is measured, not counted. scrollHeight is
  // the full height whether or not the text is folded.
  useEffect(() => {
    const el = paragraph.current;
    if (!el) return;
    const measure = () => {
      const line = Number.parseFloat(getComputedStyle(el).lineHeight);
      setLong(el.scrollHeight > line * LINES + 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, [text]);

  return (
    <div>
      <p ref={paragraph} id={id} className={cx(styles.text, !open && styles.folded)}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={id}
          aria-label={`${open ? 'Read less' : 'Read more'} about ${about}`}
          onClick={() => {
            setOpen(!open);
          }}
        >
          {open ? 'Read less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
