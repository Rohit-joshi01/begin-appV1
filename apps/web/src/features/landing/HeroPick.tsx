import gate from '@assets/places/gate.svg';
import hostel from '@assets/places/hostel.svg';
import { ArrowDown } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { cx } from '~/lib/cx';
import { CAST, PICKABLE, type Who } from './cast';
import { useCompanion } from './companion';
import { startDotField } from './dotfield';
import { Folk, FolkFace, labelOf } from './folk';
import { animate, motion, reducedMotion, SCRUB, stride } from './motion';
import s from './landing.module.css';

const LINES = ['Find the people closest', 'to your next breakthrough.'];

function vars(v: Record<string, number>): CSSProperties {
  return v;
}

/** Beat 1: pick who you are (DESIGN.md §5.1). */
export function HeroPick() {
  const { who, picked, pick } = useCompanion();
  const [hover, setHover] = useState<Who | null>(null);
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const walker = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLDivElement>(null);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);

  // Dot field.
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    return startDotField(c, reducedMotion());
  }, []);

  // Scroll out: the copy lifts, the field sinks, the campus parts and your character walks.
  useEffect(
    () =>
      animate(root.current, () => {
        const { gsap } = motion();
        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: root.current,
            start: 'top top',
            end: 'bottom top',
            scrub: SCRUB,
            invalidateOnRefresh: true,
          },
        });
        tl.to('[data-hero-copy]', { y: -120, opacity: 0 }, 0)
          .to('[data-hero-field]', { y: 160, opacity: 0.2 }, 0)
          .to('[data-hero-hostel]', { x: -220 }, 0)
          .to('[data-hero-gate]', { x: 220 }, 0)
          .to(
            '[data-hero-walker]',
            {
              x: () => window.innerWidth * 0.36,
              onUpdate() {
                const el = walker.current;
                if (el) stride(el.querySelector('svg'), Number(gsap.getProperty(el, 'x')));
              },
            },
            0,
          );
      }),
    [],
  );

  // A newly picked character drops in and lands with a squash.
  const firstWho = useRef(who);
  useEffect(() => {
    if (who === firstWho.current) return;
    firstWho.current = who;
    return animate(drop.current, () => {
      const { gsap } = motion();
      gsap
        .timeline()
        .fromTo(drop.current, { y: -260 }, { y: 0, duration: 0.5, ease: 'power3.in' })
        .fromTo(
          drop.current,
          { scaleY: 0.84, scaleX: 1.12, transformOrigin: '50% 100%' },
          { scaleY: 1, scaleX: 1, duration: 0.55, ease: 'back.out(3)' },
        );
    });
  }, [who]);

  const current = picked ? PICKABLE.indexOf(who) : -1;
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + PICKABLE.length) % PICKABLE.length;
    const w = PICKABLE[next];
    if (w) pick(w);
    radios.current[next]?.focus();
  };

  return (
    <section ref={root} className={s.hero} aria-labelledby="hero-title">
      <div className={s.heroField} data-hero-field="">
        <canvas ref={canvas} className={s.fieldCanvas} aria-hidden="true" />
      </div>

      <div className={s.heroCopy} data-hero-copy="">
        <h1 id="hero-title" className={s.heroTitle}>
          <span className="visually-hidden">{LINES.join(' ')}</span>
          <span aria-hidden="true">
            {(() => {
              let n = 0;
              return LINES.map((line) => (
                <span key={line} className={s.line}>
                  {line.split(' ').map((w) => (
                    <span key={w} className={s.word} style={vars({ '--i': n++ })}>
                      {w}{' '}
                    </span>
                  ))}
                </span>
              ));
            })()}
          </span>
        </h1>
        <p className={s.heroSub} aria-live="polite">
          {picked
            ? `Good pick. Scroll, and ${CAST[who].name} walks the campus with you.`
            : 'Students on your campus, finding each other to build things.'}
        </p>

        <div className={s.picker}>
          <span className={s.pickerLabel} aria-hidden="true">
            {hover ? labelOf(hover) : 'Pick who you are'}
          </span>
          <div role="radiogroup" aria-label="Pick who you are" className={s.faces}>
            {PICKABLE.map((w, i) => {
              const on = picked && who === w;
              return (
                <button
                  key={w}
                  ref={(el) => {
                    radios.current[i] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={labelOf(w)}
                  tabIndex={(current < 0 ? i === 0 : on) ? 0 : -1}
                  className={cx(s.face, on && s.faceOn)}
                  style={vars({ '--i': i })}
                  onClick={() => {
                    pick(w);
                  }}
                  onKeyDown={(e) => {
                    onKey(e, i);
                  }}
                  onMouseEnter={() => {
                    setHover(w);
                  }}
                  onMouseLeave={() => {
                    setHover(null);
                  }}
                  onFocus={() => {
                    setHover(w);
                  }}
                  onBlur={() => {
                    setHover(null);
                  }}
                >
                  <FolkFace who={w} className={s.faceArt} />
                </button>
              );
            })}
          </div>
        </div>

        {picked && (
          <a
            href="#lost"
            className={s.startWalking}
            onClick={(e) => {
              e.preventDefault();
              document
                .getElementById('lost')
                ?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
            }}
          >
            Start walking
            <span className={s.nudge} aria-hidden="true">
              <ArrowDown size={16} strokeWidth={2.2} />
            </span>
          </a>
        )}
      </div>

      <div className={s.heroScene} aria-hidden="true">
        <div className={s.heroPlace} data-hero-hostel="">
          <img src={hostel} alt="" className={cx(s.placeArt, s.placeLeft)} />
        </div>
        <div className={s.heroWalker} ref={walker} data-hero-walker="">
          <div ref={drop}>
            <Folk key={who} who={who} className={s.heroFolk} />
          </div>
        </div>
        <div className={s.heroPlace} data-hero-gate="">
          <img src={gate} alt="" className={cx(s.placeArt, s.placeRight)} />
        </div>
        <span className={s.ground} />
      </div>
    </section>
  );
}
