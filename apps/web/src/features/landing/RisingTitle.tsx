import { Fragment, useLayoutEffect, useRef } from 'react';
import { cx } from '~/lib/cx';
import { animate, motion } from './motion';
import h from './home.module.css';

/** A section heading whose words rise out of their line, once, as it scrolls into view. */
export function RisingTitle({
  id,
  lines,
  className,
}: {
  id: string;
  lines: readonly string[];
  className?: string | undefined;
}) {
  const root = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(
    () =>
      animate(root.current, () => {
        motion().gsap.from('[data-rise]', {
          yPercent: 115,
          duration: 1,
          ease: 'power4.out',
          stagger: 0.04,
          scrollTrigger: { trigger: root.current, start: 'top 88%', once: true },
        });
      }),
    [],
  );

  return (
    <h2 ref={root} id={id} className={cx(h.title, className)} aria-label={lines.join(' ')}>
      {lines.map((line) => (
        <span key={line} className={h.line} aria-hidden="true">
          {line.split(' ').map((word, i) => (
            <Fragment key={i}>
              {i > 0 && ' '}
              <span className={h.mask}>
                <span data-rise="">{word}</span>
              </span>
            </Fragment>
          ))}
        </span>
      ))}
    </h2>
  );
}
