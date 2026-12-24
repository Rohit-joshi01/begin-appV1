import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { cx } from '~/lib/cx';
import { CAST } from './cast';
import { useCompanion } from './companion';
import { GIVE_HOURS, GIVE_SKILLS, SAY, type GiveHours, type GiveSkill } from './content';
import { Folk, FolkFace } from './folk';
import { closestAsks, giveSentence } from './match';
import { animate, motion } from './motion';
import { RevealTitle } from './RevealTitle';
import l from './landing.module.css';
import s from './give.module.css';

function Chips<T extends string | number>({
  label,
  options,
  value,
  onChange,
  show,
}: {
  label: string;
  options: readonly T[];
  value: T | null;
  onChange: (v: T) => void;
  show: (v: T) => string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = value === null ? -1 : options.indexOf(value);
  const onKey = (e: KeyboardEvent, i: number) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + options.length) % options.length;
    const v = options[next];
    if (v !== undefined) onChange(v);
    refs.current[next]?.focus();
  };
  return (
    <span role="radiogroup" aria-label={label} className={s.chips}>
      {options.map((o, i) => (
        <button
          key={String(o)}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={value === o}
          tabIndex={(current < 0 ? i === 0 : i === current) ? 0 : -1}
          className={cx(s.chip, value === o && s.chipOn)}
          onClick={() => {
            onChange(o);
          }}
          onKeyDown={(e) => {
            onKey(e, i);
          }}
        >
          {show(o)}
        </button>
      ))}
    </span>
  );
}

/** Beat 5: what can you give? (DESIGN.md §5.5). */
export function Matchmaker() {
  const { give, setGive } = useCompanion();
  const list = useRef<HTMLUListElement>(null);
  const skill = give?.skill ?? null;
  const hours: GiveHours = give?.hours ?? 4;
  const choose = (next: { skill?: GiveSkill; hours?: GiveHours }) => {
    const sk = next.skill ?? skill;
    if (!sk) return;
    setGive({ skill: sk, hours: next.hours ?? hours });
  };

  // Rows rise in whenever the choice changes.
  useEffect(() => {
    if (!skill) return;
    return animate(list.current, () => {
      motion().gsap.from('[data-row]', {
        y: 26,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: 'power3.out',
      });
    });
  }, [skill, hours]);

  const asks = skill ? closestAsks(skill, hours) : [];

  return (
    <section id="give" className={s.section} data-say={SAY.give} aria-labelledby="give-title">
      <div className={cx(l.wrap, s.grid)}>
        <div>
          <RevealTitle id="give-title" className={l.title} lines={['What can you give?']} />
          <p className={l.lede}>
            Teams need more than code. Say what you are good at and how much time you have.
          </p>
          <p className={s.sentence}>
            I can{' '}
            <Chips
              label="What I can do"
              options={GIVE_SKILLS}
              value={skill}
              onChange={(v) => {
                choose({ skill: v });
              }}
              show={(v) => v}
            />{' '}
            for{' '}
            <Chips
              label="Hours a week"
              options={GIVE_HOURS}
              value={skill ? hours : null}
              onChange={(v) => {
                choose({ hours: v, skill: skill ?? 'Design' });
              }}
              show={(v) => `${String(v)} hours`}
            />{' '}
            a week.
          </p>
          <p className={s.finished} aria-live="polite">
            {skill ? giveSentence(skill, hours) : ''}
          </p>
        </div>

        <div className={s.results}>
          {skill ? (
            <>
              <p className={s.resultsLabel}>
                Example asks that need {skill.toLowerCase()} for about {hours} hours a week
              </p>
              <ul ref={list} className={s.rows}>
                {asks.map((a) => (
                  <li key={`${a.who}-${a.ask}`} className={s.row} data-row="">
                    <FolkFace who={a.who} className={s.avatar} />
                    <span className={s.rowText}>
                      <span className={s.rowMeta}>
                        {CAST[a.who].name} · {a.place}
                      </span>
                      <strong>{a.ask}</strong>
                      <span className={s.rowMeta}>{a.hours} hrs a week</span>
                    </span>
                    <Link to="/signup" className={s.hello}>
                      Say hello
                    </Link>
                  </li>
                ))}
              </ul>
              <Link to="/signup" className={s.more}>
                Join to see asks from your campus
              </Link>
            </>
          ) : (
            <div className={s.empty}>
              <p>Pick a skill to see who needs it</p>
              <div className={s.emptyFolk} aria-hidden="true">
                <Folk who="meera" className={s.emptyArt} />
                <Folk who="kabir" className={s.emptyArt} />
              </div>
              <span className={s.emptyGround} aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
