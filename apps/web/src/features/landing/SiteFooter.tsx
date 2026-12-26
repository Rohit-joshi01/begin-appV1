import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { cx } from '~/lib/cx';
import type { Who } from './cast';
import { useCompanion } from './companion';
import { Folk, rigFor } from './folk';
import { EASE_POP, motion, reducedMotion, stride } from './motion';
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

/**
 * Where your companion goes for each letter, in em: `x` is across from the letter's left edge,
 * heights are up from the baseline. Measured from the Bricolage Grotesque Bold glyphs.
 *
 * b, e and g have a hole, used as a window: your companion leans out of it. The body stays behind
 * the letter up to `cut` (where the hole is widest) and is drawn in front of the letter above it.
 * n is a seat: your companion sits on its arch with both legs over the front.
 */
interface Spot {
  ch: string;
  x: number;
  /** Eye height, unless seated. */
  eyes?: number;
  /** Height of the top of the letter, to sit on. */
  seat?: number;
  window?: { cut: number; sill: number; halfWidth: number; scale: number; tilt: number };
}
const LETTERS: Spot[] = [
  {
    ch: 'b',
    x: 0.329,
    eyes: 0.38,
    window: { cut: 0.27, sill: 0.08, halfWidth: 0.119, scale: 1.2, tilt: 9 },
  },
  {
    ch: 'e',
    x: 0.294,
    eyes: 0.46,
    window: { cut: 0.325, sill: 0.28, halfWidth: 0.114, scale: 1.18, tilt: -7 },
  },
  {
    ch: 'g',
    x: 0.287,
    eyes: 0.48,
    window: { cut: 0.355, sill: 0.24, halfWidth: 0.095, scale: 1.02, tilt: 6 },
  },
  { ch: 'i', x: 0.138, eyes: 0.785 }, // no hole, so over the dot
  { ch: 'n', x: 0.375, seat: 0.54 },
];
/** The baseline, in em below the top of a letter's box (line-height 0.78). */
const BASELINE = 0.72;

/** Everything needed to put the companion at one letter, in px inside the wordmark. */
function poseFor(mark: HTMLElement, peek: HTMLElement, who: Who, index: number) {
  const letter = mark.querySelectorAll<HTMLElement>('[data-letter]')[index];
  const spot = LETTERS[index];
  if (!letter || !spot) return null;
  const em = parseFloat(getComputedStyle(mark).fontSize);
  const { eyes, body, height } = rigFor(who);
  const unit = peek.offsetHeight / height;
  const baseline = letter.offsetTop + BASELINE * em;
  const centre = letter.offsetLeft + spot.x * em;
  const ground = baseline - peek.offsetHeight;
  const eyesAt = (h: number) => baseline - h * em - eyes.y * unit;
  const upright = {
    y: spot.eyes === undefined ? ground : eyesAt(spot.eyes),
    scale: 1,
    rotation: 0,
  };
  const origin = `${String(body.x * unit)}px ${String(eyes.y * unit)}px`;
  /** What shows behind the letters: down to a height and, at a window, only as wide as its hole. */
  const behind = (h: number, from = 0, to = mark.offsetWidth) => {
    const bottom = mark.offsetHeight - baseline + h * em;
    return `inset(0px ${String(mark.offsetWidth - to)}px ${String(bottom)}px ${String(from)}px)`;
  };

  const win = spot.window;
  if (!win || spot.eyes === undefined) {
    const seated = spot.seat !== undefined;
    const x = centre - (seated ? body.x : eyes.x) * unit;
    if (seated) upright.y = baseline - (spot.seat ?? 0) * em - body.bottom * unit;
    return {
      arrive: { x, y: upright.y },
      rest: { x, ...upright },
      ground,
      origin,
      street: behind(0),
      behind: behind(0),
      front: seated ? 'none' : undefined, // all of the front copy shows
      seated,
    };
  }
  // Tilt around the waist, not the head, so the body stays in the middle of the window.
  const lean = Math.sin((win.tilt * Math.PI) / 180) * (spot.eyes - win.cut) * em;
  const x = centre - body.x * unit;
  const cutY = baseline - win.cut * em;
  const half = win.halfWidth * em;
  const pts: [number, number][] = [
    [centre - half, cutY],
    [centre - half * 1.25, cutY - 0.1 * em],
    [centre - em, cutY - 0.12 * em],
    [centre - em, 0],
    [centre + em, 0],
    [centre + em, cutY - 0.12 * em],
    [centre + half * 1.25, cutY - 0.1 * em],
    [centre + half, cutY],
  ];
  return {
    // Ducked: the top of the head is just under the cut, so nothing shows in front yet.
    arrive: { x, y: eyesAt(win.cut - 0.15) },
    rest: { x: x + lean, y: upright.y, scale: win.scale, rotation: win.tilt },
    seated: false,
    ground,
    origin,
    street: behind(0),
    behind: behind(win.sill, centre - half + 0.012 * em, centre + half),
    front: `polygon(${pts.map(([px, py]) => `${String(px)}px ${String(py)}px`).join(',')})`,
  };
}

const legsOf = (copies: Element[]) =>
  copies.flatMap((c) => Array.from(c.querySelectorAll('[data-part^="leg"]')));

/** The big "begin": your companion runs behind it and peeks out of the letter you point at. */
function Wordmark() {
  const { who } = useCompanion();
  const mark = useRef<HTMLDivElement>(null);
  // Two copies of the companion, always moved together: one behind the letters, one in front.
  const back = useRef<HTMLSpanElement>(null);
  const front = useRef<HTMLSpanElement>(null);
  const at = useRef(LETTERS.length - 1);
  const out = useRef(false); // the front copy is showing: leaning out of a window, or seated
  const dash = useRef<{ kill: () => void } | null>(null);

  /** Opens or closes the window: what is hidden behind the letter and what shows in front. */
  const openWindow = (pose: { behind: string; front?: string }) => {
    const { gsap } = motion();
    out.current = pose.front !== undefined;
    gsap.set(back.current?.parentElement ?? null, { clipPath: pose.behind });
    gsap.set(front.current?.parentElement ?? null, {
      clipPath: pose.front ?? 'none',
      visibility: pose.front ? 'visible' : 'hidden',
    });
  };

  // Settle at the current letter; again when the character, the font or the size changes.
  useEffect(() => {
    const m = mark.current;
    if (!m || !back.current || !front.current) return;
    const both = [back.current, front.current];
    const [el] = both;
    const place = () => {
      const pose = el && poseFor(m, el, who, at.current);
      if (!pose) return;
      dash.current?.kill();
      const { gsap } = motion();
      gsap.set(both, { ...pose.rest, transformOrigin: pose.origin });
      const { hips } = rigFor(who);
      gsap.set(legsOf([front.current as Element]), {
        rotation: 0,
        scaleY: 1,
        svgOrigin: (i: number) => (hips[i] ?? hips[0]).join(' '),
      });
      openWindow(pose);
      m.dataset.ready = '';
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(m);
    m.querySelectorAll('[data-letter]').forEach((letter) => {
      ro.observe(letter);
    });
    return () => {
      ro.disconnect();
      dash.current?.kill();
    };
  }, [who]);

  const goTo = (index: number) => {
    const m = mark.current;
    const el = back.current;
    if (!m || !el || !front.current || index === at.current) return;
    const both = [el, front.current];
    const from = poseFor(m, el, who, at.current);
    const to = poseFor(m, el, who, index);
    if (!from || !to) return;
    const steps = Math.abs(index - at.current);
    at.current = index;
    const { gsap } = motion();
    dash.current?.kill();
    if (reducedMotion()) {
      gsap.set(both, to.rest);
      openWindow(to);
      return;
    }
    const tl = gsap.timeline();
    dash.current = tl;
    const frontLegs = legsOf([front.current]);
    // Duck back in through the window, or just drop out of sight.
    if (out.current && from.seated) {
      tl.to(frontLegs, { rotation: 0, scaleY: 0, duration: 0.1, ease: 'power2.in' });
    } else if (out.current) {
      tl.to(both, { ...from.arrive, scale: 1, rotation: 0, duration: 0.18, ease: 'power2.in' });
    }
    tl.call(openWindow, [{ behind: to.street }]);
    // Run behind the letters.
    const run = 0.28 + steps * 0.08;
    tl.addLabel('run')
      .to(both, { y: to.ground, scale: 1, rotation: 0, duration: 0.16, ease: 'power2.out' }, 'run')
      .to(
        both,
        {
          x: to.arrive.x,
          duration: run,
          ease: 'power2.inOut',
          onUpdate() {
            const x = Number(gsap.getProperty(el, 'x'));
            both.forEach((copy) => {
              stride(copy.querySelector('svg'), x);
            });
          },
        },
        'run',
      );
    tl.set(frontLegs, { scaleY: to.seated ? 0 : 1 }, `run+=${String(run)}`);
    if (to.seated) {
      // Climb up behind the letter, swing both legs over the front, then let them dangle.
      tl.to(
        both,
        { ...to.rest, duration: 0.45, ease: 'back.out(1.3)' },
        `run+=${String(run * 0.85)}`,
      )
        .call(openWindow, [to])
        .to(frontLegs, { scaleY: 1, duration: 0.25, ease: EASE_POP })
        .to(frontLegs, { rotation: 9, duration: 0.6, ease: 'sine.inOut', stagger: 0.35 })
        .to(frontLegs, {
          rotation: -9,
          duration: 1.1,
          ease: 'sine.inOut',
          stagger: { each: 0.35, repeat: -1, yoyo: true },
        });
    } else if (to.front) {
      // Duck under the window first, then lean out.
      tl.to(
        both,
        { y: to.arrive.y, duration: 0.14, ease: 'power2.in' },
        `run+=${String(run - 0.1)}`,
      )
        .call(openWindow, [to])
        .to(both, { ...to.rest, duration: 0.55, ease: 'back.out(1.4)' });
    } else {
      tl.to(both, { ...to.rest, duration: 0.4, ease: EASE_POP }, `run+=${String(run * 0.8)}`);
    }
  };

  return (
    <div ref={mark} className={s.wordmark} aria-hidden="true">
      <span className={s.behind}>
        <span ref={back} className={s.peek} data-peek="">
          <Folk who={who} className={s.peekFolk} />
        </span>
      </span>
      {LETTERS.map(({ ch }, i) => (
        <span
          key={ch}
          data-letter=""
          className={s.letter}
          onPointerEnter={() => {
            goTo(i);
          }}
        >
          {ch}
        </span>
      ))}
      <span className={s.inFront}>
        <span ref={front} className={s.peek}>
          <Folk who={who} className={s.peekFolk} />
        </span>
      </span>
    </div>
  );
}

/** Footer: closing line, links, and the big wordmark your companion peeks over (§5.10). */
export function SiteFooter() {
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
      <Wordmark />
    </footer>
  );
}
