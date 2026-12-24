import { Fragment, type ElementType } from 'react';

/**
 * A section title whose words fill from grey to ink as it rises through the viewport
 * (DESIGN.md §4.2, rule 5). The whole sentence is read once by screen readers; the animated
 * words are hidden from them. Rendered in ink, so it reads fine if the animation never runs.
 */
export function RevealTitle({
  lines,
  as: Tag = 'h2',
  id,
  className,
}: {
  lines: readonly string[];
  as?: ElementType;
  id?: string;
  className?: string;
}) {
  return (
    <Tag id={id} className={className} data-reveal="">
      <span className="visually-hidden">{lines.join(' ')}</span>
      <span aria-hidden="true">
        {lines.map((line, li) => (
          <Fragment key={li}>
            {li > 0 && <br />}
            {line.split(' ').map((w, wi) => (
              <Fragment key={wi}>
                {wi > 0 && ' '}
                <span data-word="" style={{ display: 'inline-block' }}>
                  {w}
                </span>
              </Fragment>
            ))}
          </Fragment>
        ))}
      </span>
    </Tag>
  );
}
