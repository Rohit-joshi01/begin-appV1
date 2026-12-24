import { Check } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cx } from '~/lib/cx';
import { CAST, teammatesFor, type Who } from './cast';
import { useCompanion } from './companion';
import { SAY } from './content';
import { Folk } from './folk';
import { skillFor } from './match';
import { animate, EASE_POP, motion, SCRUB, stride } from './motion';
import l from './landing.module.css';
import s from './team.module.css';

/** Where each person stands, as a share of the scene width: teammate 1, you, teammates 2 and 3. */
const SPOTS = [0.12, 0.34, 0.62, 0.86] as const;
const HEAD_Y = 150; // arcs run between heads, in the 1000 × 420 scene drawing

/** Who stands where, in arrival order: teammate 1 (left of you), you, then teammates 2 and 3. */
export function lineup(who: Who): { who: Who; spot: number; you?: boolean }[] {
  const mates = teammatesFor(who);
  return [
    { who: mates[0], spot: SPOTS[0] },
    { who, spot: SPOTS[1], you: true },
    { who: mates[1], spot: SPOTS[2] },
    { who: mates[2], spot: SPOTS[3] },
  ];
}

function arcLift(x1: number, x2: number): number {
  return Math.min(120, Math.abs(x2 - x1) * 0.45);
}

/** A curved arc from one head to another, in scene units. */
export function arcPath(from: number, to: number): string {
  const x1 = from * 1000;
  const x2 = to * 1000;
  const cy = HEAD_Y - arcLift(x1, x2);
  return `M ${String(x1)} ${String(HEAD_Y)} Q ${String((x1 + x2) / 2)} ${String(cy)} ${String(x2)} ${String(HEAD_Y)}`;
}

const HEAD_LEN = 12;
const HEAD_SPREAD = (28 * Math.PI) / 180;

/** Arrowhead at the end of `arcPath(from, to)`: two barbs folded back along the arc's last tangent. */
export function arrowHead(from: number, to: number): string {
  const x1 = from * 1000;
  const x2 = to * 1000;
  // The tangent at the end of a quadratic points from its control point to its end point.
  const dx = x2 - (x1 + x2) / 2;
  const dy = arcLift(x1, x2);
  const back = Math.atan2(-dy, -dx);
  const barb = (turn: number) => {
    const a = back + turn;
    return `${(x2 + HEAD_LEN * Math.cos(a)).toFixed(1)} ${(HEAD_Y + HEAD_LEN * Math.sin(a)).toFixed(1)}`;
  };
  return `M ${barb(HEAD_SPREAD)} L ${String(x2)} ${String(HEAD_Y)} L ${barb(-HEAD_SPREAD)}`;
}

/** Beat 6: one person is a plan; four people are a team (DESIGN.md §5.6). */
export function TeamAssembles() {
  const { who, give } = useCompanion();
  const root = useRef<HTMLElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const people = lineup(who);
  // Neighbouring heads only, so no two arcs cross: you to the first arrival on your left,
  // then outward to the right as the other two arrive.
  const arcs = [
    [SPOTS[1], SPOTS[0]],
    [SPOTS[1], SPOTS[2]],
    [SPOTS[2], SPOTS[3]],
  ] as const;
  const yourSkill = skillFor(who, give?.skill ?? null);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: no-preference)');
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
      const width = () => scene.current?.offsetWidth ?? 1000;
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: SCRUB,
          invalidateOnRefresh: true,
        },
      });
      const order = lineup(who);
      const arrivals = [0, 2, 3];
      arrivals.forEach((p, k) => {
        const base = k * 0.24;
        const spot = order[p]?.spot ?? 0.5;
        const el = scene.current?.querySelector<HTMLElement>(`[data-person="${String(p)}"]`);
        const svg = el?.querySelector('svg') ?? null;
        const offscreen = () => (p === 0 ? -(spot + 0.14) * width() : (1.14 - spot) * width());
        tl.fromTo(
          `[data-person="${String(p)}"]`,
          { x: offscreen },
          {
            x: 0,
            duration: 0.16,
            ease: 'power1.inOut',
            onUpdate() {
              if (el) stride(svg, Number(gsap.getProperty(el, 'x')));
            },
          },
          base,
        )
          .fromTo(
            `[data-arc="${String(k)}"]`,
            { strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 0.08 },
            base + 0.12,
          )
          .fromTo(
            `[data-dot="${String(k)}"]`,
            { scale: 0 },
            { scale: 1, duration: 0.02, transformOrigin: '50% 50%' },
            base + 0.12,
          )
          .fromTo(
            `[data-head="${String(k)}"]`,
            { scale: 0, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.03, ease: EASE_POP, transformOrigin: '50% 50%' },
            base + 0.2,
          )
          .fromTo(
            `[data-tag="${String(p)}"]`,
            { y: 12, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.05 },
            base + 0.16,
          );
      });
      tl.fromTo(
        '[data-copy="plan"]',
        { opacity: 1, y: 0 },
        { opacity: 0, y: -30, duration: 0.06 },
        0.7,
      )
        .fromTo(
          '[data-copy="team"]',
          { opacity: 0, y: 30 },
          { opacity: 1, y: 0, duration: 0.08 },
          0.72,
        )
        .fromTo(
          '[data-formed]',
          { scale: 0.6, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.08, ease: EASE_POP },
          0.8,
        )
        .to({}, { duration: 0.12 });
    });
  }, [live, who]);

  return (
    <section
      id="team"
      ref={root}
      className={cx(s.team, live && s.live)}
      data-say={SAY.team}
      aria-labelledby="team-title"
    >
      <div className={s.stage}>
        <div className={cx(l.wrap, s.inner)}>
          <div className={s.copy}>
            <div className={s.copyBlock} data-copy="plan">
              <h2 id="team-title" className={l.title}>
                One person is a plan.
              </h2>
            </div>
            <div className={s.copyBlock} data-copy="team">
              <h3 className={l.title}>Four people are a team.</h3>
              <p className={l.lede}>
                Accept a request and you get a chat and a shared page for the work. No forms to
                fill, no group to hunt for.
              </p>
            </div>
          </div>

          <div ref={scene} className={s.scene}>
            <svg className={s.arcs} viewBox="0 0 1000 420" aria-hidden="true">
              {arcs.map(([a, b], k) => (
                <g key={k}>
                  <circle data-dot={k} cx={a * 1000} cy={HEAD_Y} r={5} className={s.dot} />
                  <path data-arc={k} d={arcPath(a, b)} pathLength={1} className={s.arc} />
                  <path data-head={k} d={arrowHead(a, b)} className={s.arrow} />
                </g>
              ))}
            </svg>
            {people.map((p, i) => (
              <div
                key={`${p.who}-${String(i)}`}
                className={s.person}
                style={{ '--x': `${String(p.spot * 100)}%` } as CSSProperties}
              >
                <span data-tag={i} className={cx(s.tag, p.you && s.tagYou)}>
                  {p.you ? `You · ${yourSkill}` : `${CAST[p.who].name} · ${CAST[p.who].role}`}
                </span>
                <div data-person={i}>
                  <Folk who={p.who} className={s.folk} />
                </div>
              </div>
            ))}
            <span className={s.ground} aria-hidden="true" />
            <div className={s.formed} data-formed="">
              <span className={s.formedIcon} aria-hidden="true">
                <Check size={16} strokeWidth={3} />
              </span>
              <span>
                <strong>Team formed</strong>
                Hostel laundry slots · chat and shared page ready
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
