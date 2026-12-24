import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { cx } from '~/lib/cx';
import { nameOf } from './cast';
import { SAY, STAGES, VENTURES } from './content';
import { Folk } from './folk';
import { animate, motion, reducedMotion, stride } from './motion';
import { RevealTitle } from './RevealTitle';
import l from './landing.module.css';
import s from './showcase.module.css';

const TOP = 104; // first card's sticky offset; each next card sits 12 px lower

const slug = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, '-');

/** Beat 7: ventures taking shape on Begin, as a deck of stacking cards (DESIGN.md §5.7). */
export function Showcase() {
  const root = useRef<HTMLElement>(null);
  const [live, setLive] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const media = window.matchMedia(
      '(prefers-reduced-motion: no-preference) and (min-width: 768px)',
    );
    const sync = () => {
      setLive(media.matches);
    };
    sync();
    media.addEventListener('change', sync);
    return () => {
      media.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (!live) return;
    return animate(root.current, () => {
      const { gsap } = motion();
      const cards = gsap.utils.toArray<HTMLElement>('[data-card]');
      cards.forEach((card, i) => {
        const next = cards[i + 1];
        // The card underneath sinks back as the next one slides over it.
        if (next) {
          gsap.fromTo(
            card.querySelector('[data-sheet]'),
            { scale: 1, yPercent: 0, filter: 'brightness(1)' },
            {
              scale: 0.9,
              yPercent: -4,
              filter: 'brightness(0.93)',
              ease: 'none',
              scrollTrigger: {
                trigger: next,
                start: 'top bottom',
                end: `top ${String(TOP + (i + 1) * 12)}px`,
                scrub: 0.5,
              },
            },
          );
        }
        // The ghost name drifts at its own speed.
        gsap.fromTo(
          card.querySelector('[data-ghost]'),
          { xPercent: 8 },
          {
            xPercent: -14,
            ease: 'none',
            scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: 0.5 },
          },
        );
        // The team walks in from the right as the card arrives.
        card.querySelectorAll<HTMLElement>('[data-walker]').forEach((w, k) => {
          const svg = w.querySelector('svg');
          gsap.fromTo(
            w,
            { x: 260 + k * 60 },
            {
              x: 0,
              ease: 'none',
              scrollTrigger: { trigger: card, start: 'top bottom', end: 'top 25%', scrub: 0.5 },
              onUpdate() {
                stride(svg, Number(gsap.getProperty(w, 'x')));
              },
            },
          );
        });
        motion().ScrollTrigger.create({
          trigger: card,
          start: 'top 60%',
          end: 'bottom 60%',
          onToggle(self) {
            if (self.isActive) setActive(i);
          },
        });
      });
    });
  }, [live]);

  return (
    <section
      id="showcase"
      ref={root}
      className={cx(s.showcase, live && s.live)}
      data-say={SAY.showcase}
      aria-labelledby="showcase-title"
    >
      <div className={cx(l.wrap, s.grid)}>
        <div className={s.side}>
          <RevealTitle
            id="showcase-title"
            className={l.title}
            lines={['Ventures taking shape on Begin.']}
          />
          <p className={l.lede}>
            Examples of the pages teams keep here: what they are building, where they are, and the
            seat they still need to fill.
          </p>
          <ol className={s.index}>
            {VENTURES.map((v, i) => (
              <li key={v.name}>
                <a
                  href={`#venture-${slug(v.name)}`}
                  className={cx(s.indexItem, live && i === active && s.indexOn)}
                  aria-current={live && i === active ? 'true' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    document
                      .getElementById(`venture-${slug(v.name)}`)
                      ?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
                  }}
                >
                  <span className={s.indexDot} aria-hidden="true" />
                  <strong>{v.name}</strong>
                  <span>{v.kind}</span>
                </a>
              </li>
            ))}
          </ol>
        </div>

        <ol className={s.stack}>
          {VENTURES.map((v, i) => (
            <li
              key={v.name}
              id={`venture-${slug(v.name)}`}
              data-card=""
              className={s.card}
              style={{ '--top': `${String(TOP + i * 12)}px` } as CSSProperties}
            >
              <article
                data-sheet=""
                className={cx(s.sheet, i % 2 === 1 && s.ink)}
                aria-labelledby={`venture-${slug(v.name)}-name`}
              >
                <span data-ghost="" className={s.ghost} aria-hidden="true">
                  {v.name}
                </span>
                <header className={s.head}>
                  <span className={s.mark} aria-hidden="true">
                    {v.name[0]}
                  </span>
                  <span className={s.headText}>
                    <strong id={`venture-${slug(v.name)}-name`}>{v.name}</strong>
                    <span>
                      {v.kind}, {v.place}
                    </span>
                  </span>
                  <span className={s.example}>Example</span>
                </header>
                <p className={s.pitch}>{v.pitch}</p>
                <ol className={s.stages} aria-label={`Stage: ${STAGES[v.stage]}`}>
                  {STAGES.map((stage, k) => (
                    <li
                      key={stage}
                      className={cx(
                        s.stageStep,
                        k < v.stage && s.done,
                        k === v.stage && s.now,
                        (!live || i <= active) && s.filled,
                      )}
                    >
                      <span className={s.stageBar} />
                      {stage}
                    </li>
                  ))}
                </ol>
                <footer className={s.foot}>
                  <div
                    className={s.team}
                    role="group"
                    aria-label={`Team so far: ${v.team.map(nameOf).join(', ')}`}
                  >
                    {v.team.map((w) => (
                      <span key={w} data-walker="">
                        <Folk who={w} className={s.teamFolk} />
                      </span>
                    ))}
                    <span className={s.seat}>
                      <span className={s.seatCircle} aria-hidden="true" />
                      Your seat?
                    </span>
                  </div>
                  <div className={s.looking}>
                    <span>Looking for</span>
                    <strong>{v.lookingFor}</strong>
                    <span>{v.hours}</span>
                    <Link to="/signup" className={s.hello}>
                      Say hello
                    </Link>
                  </div>
                </footer>
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
