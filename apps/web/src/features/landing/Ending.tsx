import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router';
import { cx } from '~/lib/cx';
import { alreadySeen, animate, motion, stride } from './motion';
import { Figure, type Member } from './team';
import { Wordmark } from './Wordmark';
import h from './home.module.css';
import s from './ending.module.css';

/** Each word of the closing line, and how far below its place it starts, in % of its height. */
const WORDS = [
  ['Find', 35],
  ['your', 136],
  ['people.', 66],
  ['Build', 185],
  ['your', 97],
  ['thing.', 154],
] as const;

/** Who walks in from each side, the outermost first. */
const LEFT: readonly Member[] = ['nisha', 'you'];
const RIGHT: readonly Member[] = ['meera', 'farhan'];

/**
 * The end of the page: the closing line levels out word by word, people walk in from both sides,
 * and a card opens with the big "begin", the way in and the last links.
 */
export function Ending() {
  const root = useRef<HTMLElement>(null);
  const motto = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  useLayoutEffect(
    () =>
      animate(root.current, () => {
        const { gsap, ScrollTrigger } = motion();
        const floor = stage.current;
        gsap.fromTo(
          '[data-word]',
          { yPercent: (i: number) => WORDS[i]?.[1] ?? 0 },
          {
            yPercent: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: motto.current,
              start: 'top bottom',
              // "clamp": where the page is too short to scroll that far, it still finishes.
              end: 'clamp(top 30%)',
              scrub: 0.3,
            },
          },
        );

        for (const [side, from] of [
          ['left', -1],
          ['right', 1],
        ] as const) {
          gsap.utils.toArray<HTMLElement>(`[data-from=${side}]`).forEach((who, i) => {
            const far = window.innerWidth * (0.22 + i * 0.07);
            const walk = { x: far };
            gsap.set(who, { x: from * far });
            gsap.to(walk, {
              x: 0,
              ease: 'none',
              onUpdate: () => {
                gsap.set(who, { x: from * walk.x });
                stride(who, walk.x);
              },
              scrollTrigger: {
                trigger: floor,
                start: 'top 95%',
                end: 'clamp(top 20%)',
                scrub: 0.4,
              },
            });
          });
        }

        const seen = alreadySeen(floor);
        const open = gsap
          .timeline({ paused: true })
          .from(
            '[data-card]',
            {
              clipPath: 'inset(0% 28% 88% 28% round 99px)',
              duration: 0.9,
              ease: 'power3.inOut',
            },
            0,
          )
          .from(
            '[data-rise]',
            { yPercent: 24, autoAlpha: 0, duration: 0.7, ease: 'expo.out', stagger: 0.06 },
            0.5,
          )
          .from(
            '[data-tile]',
            { y: 32, autoAlpha: 0, duration: 0.8, ease: 'expo.out', stagger: 0.07 },
            0.55,
          );
        if (seen) open.progress(1);
        ScrollTrigger.create({
          trigger: floor,
          start: 'clamp(top 55%)',
          onEnter: () => open.timeScale(1).play(),
          onLeaveBack: () => open.timeScale(1.5).reverse(),
        });
      }),
    [],
  );

  return (
    <footer ref={root} className={cx(h.home, s.ending)}>
      <h2 ref={motto} className={s.motto} aria-label="Find your people. Build your thing.">
        {WORDS.map(([word], i) => (
          <span key={i} data-word="" aria-hidden="true">
            {word}
          </span>
        ))}
      </h2>
      <div ref={stage} className={s.stage}>
        <div className={cx(s.crowd, s.left)} aria-hidden="true">
          {LEFT.map((who) => (
            <span key={who} data-from="left">
              <Figure who={who} />
            </span>
          ))}
        </div>
        <div className={cx(s.crowd, s.right)} aria-hidden="true">
          {RIGHT.map((who) => (
            <span key={who} data-from="right">
              <Figure who={who} />
            </span>
          ))}
        </div>
        <div className={s.card} data-card="">
          <div className={s.inner}>
            <div className={s.letters} data-rise="">
              <Wordmark />
            </div>
            <span data-rise="">
              <Link to="/signup" className={h.pill}>
                Find your people
              </Link>
            </span>
          </div>
          <nav className={s.tiles} aria-label="Footer">
            <a href="#steps" data-tile="">
              How it works
            </a>
            <Link to="/signup" data-tile="">
              Show your work
            </Link>
            <a href="#questions" data-tile="">
              Questions
            </a>
            <Link to="/login" data-tile="">
              Log in
            </Link>
          </nav>
        </div>
      </div>
      <p className={s.small}>
        <span>Begin is free while we are starting out.</span>
        <span>The people, startups and work on this page are examples.</span>
      </p>
    </footer>
  );
}
