import { useState } from 'react';
import { Link } from 'react-router';
import { cx } from '~/lib/cx';
import { useCompanion } from './companion';
import { Folk } from './folk';
import l from './landing.module.css';
import s from './footer.module.css';

const COLUMNS: { title: string; links: [string, string][] }[] = [
  {
    title: 'Explore',
    links: [
      ['How it works', '#how-it-works'],
      ['Walk the campus', '#trust'],
      ['Ventures', '#showcase'],
      ['Questions', '#questions'],
    ],
  },
  {
    title: 'Account',
    links: [
      ['Join Begin', '/signup'],
      ['Log in', '/login'],
      ['Pick your character', '#top'],
    ],
  },
  { title: 'Legal', links: [['Privacy', '#questions']] },
];

/** Footer: closing line, links, and the big wordmark your companion peeks over (§5.10). */
export function SiteFooter() {
  const { who } = useCompanion();
  const [ducked, setDucked] = useState(false);
  return (
    <footer className={s.footer}>
      <div className={cx(l.wrap, s.top)}>
        <div className={s.intro}>
          <h2 className={s.closing}>
            Your campus has the team.
            <br />
            Go say hello.
          </h2>
          <p>
            Begin helps students find teammates on their own campus first, then nearby campuses,
            then their city. Post what you need, say what you can give, and start.
          </p>
          <div className={s.ctas}>
            <Link to="/signup" className={l.pillButton}>
              Start on Begin
            </Link>
            <a href="#questions" className={s.textLink}>
              Read the questions
            </a>
          </div>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <p className={s.colTitle}>{c.title}</p>
            <ul className={s.col}>
              {c.links.map(([label, href]) => (
                <li key={label}>
                  {href.startsWith('#') ? (
                    <a href={href}>{label}</a>
                  ) : (
                    <Link to={href}>{label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className={cx(l.wrap, s.legal)}>
        <span>© 2026 Begin</span>
        <span>Example people, places and ventures on this page</span>
        <a href="#top">Back to top</a>
      </div>
      <div className={s.wordmark} aria-hidden="true">
        <span
          className={cx(s.peek, ducked && s.ducked)}
          onMouseEnter={() => {
            setDucked(true);
          }}
          onMouseLeave={() => {
            setDucked(false);
          }}
          onPointerDown={() => {
            setDucked((d) => !d);
          }}
        >
          <Folk who={who} className={s.peekFolk} />
        </span>
        {'begin'.split('').map((ch, i) => (
          <span key={i} className={s.letter}>
            {ch}
          </span>
        ))}
      </div>
    </footer>
  );
}
