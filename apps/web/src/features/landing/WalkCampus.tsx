import canteen from '@assets/places/canteen.svg';
import gate from '@assets/places/gate.svg';
import hostel from '@assets/places/hostel.svg';
import lab from '@assets/places/lab.svg';
import library from '@assets/places/library.svg';
import { useEffect, useRef, useState } from 'react';
import { cx } from '~/lib/cx';
import { CAST } from './cast';
import { useCompanion } from './companion';
import { RINGS, SAY, STOPS, type Stop } from './content';
import { Folk } from './folk';
import { animate, motion, SCRUB, stride } from './motion';
import { RevealTitle } from './RevealTitle';
import l from './landing.module.css';
import s from './walk.module.css';

const DRAWINGS: Record<Exclude<Stop['drawing'], 'city'>, string> = {
  hostel,
  library,
  canteen,
  lab,
  gate,
};

/** Your character walks this far right of centre; the active stop sits as far left. */
const LEAD = 115;

/** Index of the stop whose centre is nearest `x` (all in the same coordinates). */
export function nearestStop(centres: readonly number[], x: number): number {
  let best = 0;
  centres.forEach((c, i) => {
    if (Math.abs(c - x) < Math.abs((centres[best] ?? Infinity) - x)) best = i;
  });
  return best;
}

/** Beat 4: walk your campus, then nearby campuses, then your city (DESIGN.md §5.4). */
export function WalkCampus() {
  const { who } = useCompanion();
  const root = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const walker = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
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
    const section = root.current;
    const track = strip.current;
    const view = viewport.current;
    if (!section || !track || !view) return;
    const overflow = () => Math.max(0, track.scrollWidth - view.clientWidth);
    const size = () => {
      section.style.height = `${String(window.innerHeight + overflow())}px`;
    };
    size();
    window.addEventListener('resize', size);
    const stop = animate(section, () => {
      const { gsap } = motion();
      gsap.to(track, {
        x: () => -overflow(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom bottom',
          scrub: SCRUB,
          invalidateOnRefresh: true,
          onUpdate(self) {
            if (bar.current) gsap.set(bar.current, { scaleX: self.progress });
          },
        },
        onUpdate() {
          const x = Number(gsap.getProperty(track, 'x'));
          stride(walker.current?.querySelector('svg') ?? null, -x);
          // The stop nearest your character lights up.
          const mid = view.clientWidth / 2 - LEAD - x;
          const centres = Array.from(
            track.querySelectorAll<HTMLElement>('[data-stop]'),
            (el) => el.offsetLeft + el.offsetWidth / 2,
          );
          setActive(nearestStop(centres, mid));
        },
      });
    });
    return () => {
      stop();
      window.removeEventListener('resize', size);
      section.style.height = '';
    };
  }, [live]);

  const ring = STOPS[active]?.ring ?? 'campus';

  return (
    <section
      id="trust"
      ref={root}
      className={cx(s.walk, live && s.live)}
      data-say={SAY.walk}
      aria-labelledby="walk-title"
    >
      <div className={s.stage}>
        <div className={cx(l.wrap, s.head)}>
          <div>
            <RevealTitle id="walk-title" className={l.title} lines={['Walk your campus.']} />
            <p className={l.lede}>
              Every building has someone asking for help. Your campus comes first, then nearby
              campuses, then your city.
            </p>
          </div>
          <ul className={s.rings} aria-label="How far asks reach">
            {RINGS.map((r) => (
              <li
                key={r.id}
                className={cx(s.ring, live && r.id === ring && s.ringOn)}
                aria-current={live && r.id === ring ? 'step' : undefined}
              >
                {r.label}
              </li>
            ))}
          </ul>
        </div>

        <div ref={viewport} className={s.viewport}>
          <div ref={strip} className={s.strip}>
            {STOPS.map((stop, i) => (
              <article
                key={stop.place}
                data-stop=""
                className={cx(s.stop, live && i === active && s.stopOn)}
                aria-label={`${stop.place}: ${CAST[stop.who].name} asks, ${stop.ask}`}
              >
                <div className={s.card}>
                  <span className={s.cardMeta}>
                    {stop.place} · {CAST[stop.who].name}
                  </span>
                  <span className={s.cardAsk}>{stop.ask}</span>
                </div>
                <div className={s.scene} aria-hidden="true">
                  {stop.drawing === 'city' ? (
                    <span className={s.sign}>
                      <span className={s.signBoard}>To the city</span>
                      <span className={s.signPole} />
                    </span>
                  ) : (
                    <img src={DRAWINGS[stop.drawing]} alt="" className={s.building} />
                  )}
                  <span className={s.person}>
                    <Folk who={stop.who} className={s.personFolk} />
                  </span>
                </div>
                <span className={s.place}>{stop.place}</span>
              </article>
            ))}
            <span className={s.ground} aria-hidden="true" />
          </div>
          {live && (
            <div ref={walker} className={s.walker} aria-hidden="true">
              <Folk who={who} className={s.walkerFolk} />
            </div>
          )}
        </div>

        {live && (
          <div className={cx(l.wrap, s.progressWrap)} aria-hidden="true">
            <span className={s.progress}>
              <span ref={bar} className={s.progressFill} />
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
