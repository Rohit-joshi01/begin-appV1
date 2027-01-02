import table from '@assets/places/round-table.svg?raw';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Form } from 'react-router';
import { Button } from '~/components/ui/Button';
import { cx } from '~/lib/cx';
import { CAST, SEATED, seatLabel, type Who } from './cast';
import { useCompanion } from './companion';
import { ROLES, SAY, type Role } from './content';
import { Folk, rigFor } from './folk';
import { animate, EASE_POP, motion, SCRUB, stride } from './motion';
import { boxOf, layerScene } from './rig';
import { RisingTitle } from './RisingTitle';
import l from './Landing.module.css';
import s from './chair.module.css';

const SCENE = layerScene(table, 'Round table');

/**
 * The table drawing for a visitor: the seated "you", the drawn seat tag and the chair are taken
 * out (they are animated separately). If the visitor's own character is one of the five seated,
 * Isha takes that place instead (DESIGN.md §5.9).
 */
export function tableMarkup(who: Who): { back: string; chair: string } {
  const back: string[] = [];
  let chair = '';
  for (const layer of SCENE.layers) {
    if (layer.id === 'folk-you' || layer.id === 'seat-tag') continue;
    if (layer.id === 'empty-chair') {
      chair = layer.markup;
      continue;
    }
    if (layer.id === `folk-${who}` && SEATED.includes(who)) {
      const box = boxOf(layer.markup);
      const isha = rigFor('isha');
      back.push(
        `<svg x="${String(box.x)}" y="${String(box.y)}" width="${String(box.width)}" height="${String(box.height)}" viewBox="${isha.viewBox}" preserveAspectRatio="xMidYMax meet" overflow="visible">${isha.markup}</svg>`,
      );
      continue;
    }
    back.push(layer.markup);
  }
  return { back: back.join(''), chair };
}

/** Beat 9: pull up a chair, and the join form (DESIGN.md §5.9). */
export function PullUpChair() {
  const { who } = useCompanion();
  const [role, setRole] = useState<Role>('Builder');
  const scene = useRef<HTMLDivElement>(null);
  const walker = useRef<HTMLDivElement>(null);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  const { back, chair } = tableMarkup(who);

  useEffect(
    () =>
      animate(scene.current, () => {
        const { gsap } = motion();
        const svg = walker.current?.querySelector('svg') ?? null;
        gsap
          .timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: scene.current,
              start: 'top 95%',
              end: 'top 30%',
              scrub: SCRUB,
            },
          })
          .fromTo(
            walker.current,
            { x: 300 },
            {
              x: 0,
              duration: 0.6,
              ease: 'power1.out',
              onUpdate() {
                if (walker.current) stride(svg, Number(gsap.getProperty(walker.current, 'x')));
              },
            },
            0,
          )
          .fromTo(
            '[data-layer="empty-chair"]',
            { x: 70, rotation: -9, svgOrigin: '380 290' },
            { x: 0, rotation: 0, duration: 0.3, ease: 'power2.inOut' },
            0.55,
          )
          .fromTo(
            '[data-seat-tag]',
            { scale: 0.5, opacity: 0, y: 10 },
            { scale: 1, opacity: 1, y: 0, duration: 0.15, ease: EASE_POP },
            0.85,
          );
      }),
    [who],
  );

  const onKey = (e: KeyboardEvent, i: number) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + ROLES.length) % ROLES.length;
    const r = ROLES[next];
    if (r) setRole(r);
    radios.current[next]?.focus();
  };

  const skill = CAST[who].role.toLowerCase();

  return (
    <section
      id="join"
      className={s.section}
      data-say={SAY.join.replace('{skill}', skill)}
      aria-labelledby="join-title"
    >
      <div className={cx(l.wrap, s.grid)}>
        <div className={s.copy}>
          <RisingTitle
            id="join-title"
            size="own"
            className={s.title}
            lines={['Pull up', 'a chair.']}
          />
          <p className={l.lede}>
            Find your people and build your thing, starting inside your own campus gate.
          </p>
          <div className={s.roleLine}>
            <span id="join-as">I am joining as a</span>
            <span role="radiogroup" aria-labelledby="join-as" className={s.roles}>
              {ROLES.map((r, i) => (
                <button
                  key={r}
                  ref={(el) => {
                    radios.current[i] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={role === r}
                  tabIndex={role === r ? 0 : -1}
                  className={cx(s.role, role === r && s.roleOn)}
                  onClick={() => {
                    setRole(r);
                  }}
                  onKeyDown={(e) => {
                    onKey(e, i);
                  }}
                >
                  {r}
                </button>
              ))}
            </span>
          </div>
          {/* A plain GET form: works before hydration and carries the email into sign-up. */}
          <Form method="get" action="/signup" className={s.form}>
            <label htmlFor="join-email" className="visually-hidden">
              Your email address
            </label>
            <input
              id="join-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="Your email address"
              className={s.input}
            />
            <Button type="submit">Join begin</Button>
          </Form>
          <p className={s.hint}>Use your college email so people know where you study.</p>
        </div>

        <div ref={scene} className={s.scene} aria-hidden="true">
          <svg viewBox={SCENE.viewBox} className={s.table} fill="none">
            <g dangerouslySetInnerHTML={{ __html: back }} />
            <g dangerouslySetInnerHTML={{ __html: chair }} />
          </svg>
          <span className={s.tag} data-seat-tag="">
            {seatLabel(who)}
          </span>
          <div ref={walker} className={s.walker}>
            <Folk key={who} who={who} className={s.walkerFolk} />
          </div>
        </div>
      </div>
      <p className={l.end}>That&apos;s the end of the campus. Go say hello.</p>
    </section>
  );
}
