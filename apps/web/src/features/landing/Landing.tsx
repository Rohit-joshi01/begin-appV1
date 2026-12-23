import {
  ArrowDown,
  ArrowRight,
  Compass,
  FilePlus2,
  Megaphone,
  MessageCircle,
  Plus,
  Rocket,
  UserRound,
  X,
} from 'lucide-react';
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
} from 'react';
import { Form, Link } from 'react-router';
import { Canteen, Gate, Hostel, Lab, Library, Tree } from '~/components/illustrations/Buildings';
import { Character, CharacterAvatar } from '~/components/illustrations/Character';
import {
  HeadlineUnderline,
  LongTable,
  PlanArcs,
  TableChair,
} from '~/components/illustrations/LandingArt';
import { Logo } from '~/components/navigation/Logo';
import { Button, ButtonLink } from '~/components/ui/Button';
import { cx } from '~/lib/cx';
import { STAGES } from '~/lib/venture-format';
import {
  ASK,
  BOARD_START,
  CHAT,
  EXAMPLE_ASKS,
  FAQ,
  GIVE_ASKS,
  GIVE_HOURS,
  GIVE_SKILLS,
  NEXT_STEPS,
  REPLY,
  ROLES,
  SLASH_MENU,
  SLASH_PROMPT,
  STEPS,
  STREET,
  VENTURES,
  WALKERS,
  type Area,
  type BoardNote,
  type FaqTopic,
  type GiveSkill,
  type StreetStop,
} from './content';
import { DUR, STAGGER, TYPE_DELAY_MS, TYPE_MS_PER_CHAR } from './motion';
import { motionAllowed, useLandingMotion } from './useLandingMotion';
import styles from './Landing.module.css';

/** CSS custom properties used by the motion stylesheet for per-item delays. */
function vars(v: Record<string, string | number>): CSSProperties {
  return v;
}

/** #19: a heading whose words turn from grey to ink as it scrolls up the screen. */
function Words({ lines }: { lines: readonly string[] }) {
  return (
    <>
      {lines.map((line, li) => (
        <Fragment key={line}>
          {li > 0 && <br />}
          {line.split(' ').map((word, wi) => (
            <Fragment key={wi}>
              {wi > 0 && ' '}
              <span data-word="">{word}</span>
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  );
}

type Role = (typeof ROLES)[number];

/** Adds `inView` once an element scrolls into view; used for the gentle reveal animations. */
function useInView<T extends Element>(threshold = 0.3) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setInView(true);
      },
      { threshold },
    );
    io.observe(el);
    return () => {
      io.disconnect();
    };
  }, [threshold]);
  return [ref, inView] as const;
}

export function Landing({ signedIn }: { signedIn: boolean }) {
  const [walker, setWalker] = useState(3);
  const [role, setRole] = useState<Role>('Builder');
  const [companion, setCompanion] = useState<string | null>(null);
  const me = WALKERS[walker] ?? WALKERS[0];
  const pageRef = useRef<HTMLDivElement>(null);
  useLandingMotion(pageRef);

  // The companion's speech follows whichever section is in the middle of the screen.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-companion]'));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) setCompanion(e.target.getAttribute('data-companion') || null);
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    sections.forEach((s) => {
      io.observe(s);
    });
    return () => {
      io.disconnect();
    };
  }, []);

  const companionText =
    companion?.replace('{role}', role.toLowerCase()).replace('{skill}', me.skill.toLowerCase()) ??
    null;

  return (
    <div className={styles.page} id="top" ref={pageRef}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className={styles.header}>
        <nav className={styles.nav} aria-label="Main">
          <Logo />
          <ul className={styles.links}>
            <li>
              <a href="#how-it-works">How it works</a>
            </li>
            <li>
              <a href="#campus">Campus</a>
            </li>
            <li>
              <a href="#ventures">Ventures</a>
            </li>
            <li>
              <a href="#questions">Questions</a>
            </li>
          </ul>
          <div className={styles.navActions}>
            {signedIn ? (
              <ButtonLink to="/app" size="sm">
                Open Begin
              </ButtonLink>
            ) : (
              <>
                <ButtonLink to="/login" variant="secondary" size="sm">
                  Log in
                </ButtonLink>
                <ButtonLink to="/signup" size="sm">
                  Join begin
                </ButtonLink>
              </>
            )}
          </div>
        </nav>
      </header>

      <main id="main">
        {/* Hero and group chat share one box so the scroll tab can travel between them. */}
        <div className={styles.travel} data-travel="">
          <Hero walker={walker} onWalker={setWalker} signedIn={signedIn} />
          <Chat me={me} />
        </div>
        <Steps />
        <Board />
        <Walk />
        <Give />
        <Slash />
        <Plan me={me} />
        <Ventures />
        <Questions />
        <Join role={role} onRole={setRole} me={me} />
        <p className={styles.end}>That&apos;s the end of the campus. Go say hello.</p>
      </main>

      <Footer />

      <div className={styles.companion} aria-live="polite">
        <CharacterAvatar look={me.look} size={44} ring="ink" title={`${me.name}, your companion`} />
        {companionText && <span className={styles.bubble}>{companionText}</span>}
      </div>
    </div>
  );
}

const PILLS = [WALKERS.slice(0, 2), WALKERS.slice(2, 4), WALKERS.slice(4, 6)];
const SANA = { hair: 'bob', prop: 'notebook' } as const;

function Hero({
  walker,
  onWalker,
  signedIn,
}: {
  walker: number;
  onWalker: (i: number) => void;
  signedIn: boolean;
}) {
  const me = WALKERS[walker] ?? WALKERS[0];
  return (
    <section className={cx(styles.hero, styles.dots)} aria-labelledby="hero-title" data-hero="">
      <div className={styles.heroCopy} data-parallax="0.75">
        <h1 id="hero-title" className={styles.heroTitle}>
          {['Find the people closest', 'to your next'].map((line, i) => (
            <span key={line} className={styles.line} style={vars({ '--i': i })}>
              <span className={styles.lineInner}>{line}</span>
            </span>
          ))}
          <span className={styles.line} style={vars({ '--i': 2 })}>
            <span className={styles.lineInner}>
              <span className={styles.breakthrough}>
                breakthrough.
                <HeadlineUnderline className={styles.underline} />
              </span>
            </span>
          </span>
        </h1>
        <p className={styles.heroSub}>
          Pick who walks with you. Scroll, and {me.name} walks the campus with you.
        </p>
        <div role="radiogroup" aria-label="Pick your character" className={styles.pills}>
          {PILLS.map((pair, pi) => (
            <div key={pi} className={styles.pill} style={vars({ '--i': pi })}>
              {pair.map((w, ci) => {
                const i = pi * 2 + ci;
                return (
                  <button
                    key={w.name}
                    type="button"
                    role="radio"
                    aria-checked={i === walker}
                    aria-label={`${w.name}, ${w.skill}`}
                    className={cx(styles.pillPick, i === walker && styles.pillPicked)}
                    onClick={() => {
                      onWalker(i);
                    }}
                  >
                    <span className={styles.pillChar} style={vars({ '--c': i })}>
                      <Character {...w.look} className={styles.pillArt} />
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className={styles.pickerName} aria-live="polite">
          {me.name} · {me.skill}
        </p>
        <div className={styles.heroButtons}>
          <ButtonLink to={signedIn ? '/app' : '/signup'}>
            {signedIn ? 'Open Begin' : 'Join begin'}
          </ButtonLink>
          <a href="#how-it-works" className={styles.walkButton}>
            Start walking <ArrowDown size={16} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className={styles.heroGround}>
        <div className={styles.groundSide} data-parallax="0.45">
          <span className={styles.building} style={vars({ '--b': 0 })}>
            <Hostel className={styles.buildingArt} />
          </span>
          <span className={cx(styles.building, styles.buildingWide)} style={vars({ '--b': 1 })}>
            <Library className={styles.buildingArt} />
          </span>
        </div>
        <div className={styles.groundMiddle}>
          <div className={styles.heroWalker} data-parallax="0.45">
            <Character key={me.name} {...me.look} className={styles.heroWalkerArt} />
          </div>
          {/* #8 scroll tab, which becomes the traveller (#16) on scroll. */}
          <div className={styles.tabHome} data-travel-home="">
            <div className={styles.tabMover} data-travel-mover="">
              <div className={styles.tabClip} data-travel-pill="">
                <div className={styles.tabRise}>
                  <div className={styles.tabContent} data-travel-content="">
                    <small>Your ask</small>
                    <strong>{ASK.short}</strong>
                  </div>
                </div>
              </div>
              <span className={styles.tabRing} data-travel-ring="" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.cue} aria-hidden="true">
            <span className={styles.cueSana}>
              <Character {...SANA} className={styles.cueArt} />
            </span>
            <span className={styles.cueArrow}>
              <ArrowDown size={18} />
            </span>
          </div>
        </div>
        <div className={styles.groundSide} data-parallax="0.45">
          <span className={cx(styles.building, styles.buildingWide)} style={vars({ '--b': 2 })}>
            <Canteen className={styles.buildingArt} />
          </span>
          <span className={styles.building} style={vars({ '--b': 3 })}>
            <Lab className={styles.buildingArt} />
          </span>
        </div>
        <div className={styles.groundLineWrap} data-parallax="0.45" aria-hidden="true">
          <span className={styles.groundLine} />
        </div>
      </div>
    </section>
  );
}

function Chat({ me }: { me: (typeof WALKERS)[number] }) {
  return (
    <section
      id="how-it-works"
      className={styles.chatSection}
      data-reveal=""
      data-at="0.8"
      data-companion="Oh no. Your ask is getting buried."
      aria-labelledby="chat-title"
    >
      {/* Second trigger for the reply: the section top at 50% of the viewport. */}
      <span className={styles.marker} data-reveal="" data-at="0.5" aria-hidden="true" />
      <div className={styles.chatCopy}>
        <h2 id="chat-title" className={styles.h2} data-words="">
          <Words lines={['You have the idea.', 'Not the team.']} />
        </h2>
        <p className={styles.lead}>
          So you post in the class group, and five messages later it is gone. On Begin your ask
          keeps its place until the right person sees it.
        </p>
      </div>
      <div
        className={styles.chatPanel}
        role="group"
        aria-label="Example class group chat"
        data-chat=""
      >
        <div className={styles.chatTop}>
          <strong>CSE 2nd year</strong>
          <span>Kiran is typing…</span>
        </div>
        <ol className={styles.rows}>
          <li className={cx(styles.row, styles.rowAsk)} style={vars({ '--r': 0 })}>
            <div className={styles.askCard} data-travel-target="">
              <b>You</b>
              <span>{ASK.text}</span>
              <small>{ASK.time}</small>
            </div>
          </li>
          {CHAT.map((m, i) => (
            <li key={m.text} className={styles.row} style={vars({ '--r': i + 1 })}>
              <b>{m.who}</b>
              <span>{m.text}</span>
              <small>{m.time}</small>
            </li>
          ))}
        </ol>
      </div>
      <div className={styles.replyScene}>
        <p className={styles.reply}>
          <b>{REPLY.who}</b> {REPLY.text}
        </p>
        <div className={styles.meet}>
          <figure className={styles.meetYou}>
            <Character {...me.look} className={styles.meetArt} />
            <figcaption>You</figcaption>
          </figure>
          <figure className={styles.meetMeera}>
            <Character {...REPLY.look} className={styles.meetArt} />
            <figcaption>{REPLY.who}</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

function Steps() {
  return (
    <section
      className={styles.section}
      data-companion="One ask, one hello, one team."
      aria-labelledby="steps-title"
    >
      <h2 id="steps-title" className={styles.h2} data-words="">
        <Words lines={['From one ask', 'to a team of two.']} />
      </h2>
      <p className={styles.lead}>Three steps. Most teams on Begin start with the first one.</p>
      <div className={styles.story} data-rail="">
        <span className={styles.railTrack} aria-hidden="true">
          <span className={styles.railFill} data-rail-fill="" />
        </span>
        <ol className={styles.steps}>
          {STEPS.map((step, i) => (
            <li key={step.title} className={styles.step} data-reveal="" data-at="0.85">
              <span className={styles.railDot} data-rail-dot="" aria-hidden="true" />
              <div className={styles.stepText}>
                <span className={styles.stepNum}>0{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
              <div className={styles.stepVisual}>
                <div className={styles.pair} data-reveal="" data-at="0.6">
                  <span className={styles.pairLeft}>
                    <Character {...step.pair[0]} className={styles.pairArt} />
                  </span>
                  <span className={styles.pairTag}>{step.tag}</span>
                  <span className={styles.pairRight}>
                    <Character {...step.pair[1]} className={styles.pairArt} />
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Board() {
  const [pinned, setPinned] = useState<BoardNote[]>(BOARD_START);
  const isPinned = (id: string) => pinned.some((n) => n.id === id);
  const pin = (note: BoardNote) => {
    if (!isPinned(note.id)) setPinned((p) => [...p, note]);
  };

  function onDrop(e: DragEvent) {
    e.preventDefault();
    const note = EXAMPLE_ASKS.find((a) => a.id === e.dataTransfer.getData('text/plain'));
    if (note) pin(note);
  }

  return (
    <section
      className={styles.section}
      data-companion="Pin it! People nearby will see it."
      aria-labelledby="board-title"
    >
      <h2 id="board-title" className={styles.h2} data-words="">
        <Words lines={['Pin your ask on the campus board.']} />
      </h2>
      <p className={styles.lead}>
        Drag a note onto the board. People on your campus see it first, then nearby campuses.
      </p>
      <div className={styles.boardGrid}>
        <div>
          <p className={styles.caption}>Example asks · drag one, or tap it</p>
          <ul className={styles.askList}>
            {EXAMPLE_ASKS.map((a, i) => {
              const on = isPinned(a.id);
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    draggable={!on}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', a.id);
                    }}
                    onClick={() => {
                      pin(a);
                    }}
                    aria-pressed={on}
                    className={cx(
                      styles.askNote,
                      i === 0 && !on && styles.askHot,
                      on && styles.askPinned,
                    )}
                  >
                    <strong>{a.title}</strong>
                    <small>{on ? 'Pinned' : a.meta}</small>
                  </button>
                </li>
              );
            })}
          </ul>
          {pinned.length > BOARD_START.length && (
            <button
              type="button"
              className={styles.textButton}
              onClick={() => {
                setPinned(BOARD_START);
              }}
            >
              Clear the board
            </button>
          )}
        </div>
        <div
          className={styles.board}
          onDragOver={(e) => {
            e.preventDefault();
          }}
          onDrop={onDrop}
          aria-label="Noticeboard, Hostel block C"
        >
          <span className={styles.boardTag}>Noticeboard · Hostel block C</span>
          <ul className={styles.boardNotes}>
            {pinned.map((n, i) => (
              <li
                key={n.id}
                className={styles.sticky}
                style={{ rotate: `${[-2, 3, -3, 2, -1][i % 5]}deg` }}
              >
                <span className={styles.pin} aria-hidden="true" />
                <strong>{n.title}</strong>
                <small>{n.meta}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function StopBuilding({ stop }: { stop: StreetStop }) {
  switch (stop.building) {
    case 'hostel':
      return <Hostel className={styles.stopBuilding} />;
    case 'library':
      return <Library className={styles.stopBuilding} />;
    case 'canteen':
      return <Canteen className={styles.stopBuilding} />;
    case 'lab':
      return <Lab className={styles.stopBuilding} />;
    case 'gate':
      return <Gate className={styles.stopBuilding} />;
    default:
      return (
        <span className={styles.city}>
          <Library className={styles.stopBuilding} />
          <Tree className={styles.stopTree} />
          <Hostel className={styles.stopBuilding} />
        </span>
      );
  }
}

function Walk() {
  const streetRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const area: Area = STREET[active]?.area ?? 'campus';

  function onScroll() {
    const el = streetRef.current;
    if (!el) return;
    const stops = Array.from(el.querySelectorAll<HTMLElement>('[data-stop]'));
    const left = el.scrollLeft + el.clientWidth * 0.35;
    let index = 0;
    stops.forEach((s, i) => {
      if (s.offsetLeft <= left) index = i;
    });
    setActive(index);
  }

  function goTo(index: number) {
    const el = streetRef.current;
    const stop = el?.querySelectorAll<HTMLElement>('[data-stop]')[index];
    if (el && stop) el.scrollTo({ left: stop.offsetLeft - 24, behavior: 'smooth' });
    setActive(index);
  }

  const tabs: { value: Area; label: string }[] = [
    { value: 'campus', label: 'Your campus' },
    { value: 'nearby', label: 'Nearby campuses' },
    { value: 'city', label: 'Your city' },
  ];

  return (
    <section
      id="campus"
      className={styles.section}
      data-companion="Walking… everyone here is asking for something."
      aria-labelledby="walk-title"
    >
      <div className={styles.walkHead}>
        <div>
          <h2 id="walk-title" className={styles.h2} data-words="">
            <Words lines={['Walk your campus.']} />
          </h2>
          <p className={styles.lead}>
            Every building has someone asking for help. Your campus comes first, then nearby
            campuses, then your city.
          </p>
        </div>
        <div className={styles.tabs} role="tablist" aria-label="How far to walk">
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={area === t.value}
              className={cx(styles.tab, area === t.value && styles.tabOn)}
              onClick={() => {
                goTo(STREET.findIndex((s) => s.area === t.value));
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div
        ref={streetRef}
        className={styles.street}
        onScroll={onScroll}
        tabIndex={0}
        aria-label="Campus street, scroll sideways"
      >
        {STREET.map((stop, i) => (
          <div key={stop.key} data-stop className={styles.stop}>
            <button
              type="button"
              className={cx(styles.floatAsk, i === active && styles.floatAskOn)}
              onClick={() => {
                goTo(i);
              }}
            >
              <small>{stop.ask.who}</small>
              {stop.ask.text}
            </button>
            <div className={styles.stopScene}>
              <StopBuilding stop={stop} />
              <Character {...stop.look} className={styles.stopCharacter} />
            </div>
            <span className={cx(styles.stopLabel, i <= active && styles.stopLabelOn)}>
              {stop.label}
            </span>
          </div>
        ))}
        <div className={styles.stop}>
          <Link to="/signup" className={styles.toCity}>
            To the city <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div className={styles.rail} aria-hidden="true">
        <span style={{ width: `${((active + 1) / STREET.length) * 100}%` }} />
      </div>
    </section>
  );
}

function Chips<T extends string | number>({
  label,
  options,
  value,
  onChange,
  format,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  format: (v: T) => string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={styles.chips}>
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          role="radio"
          aria-checked={o === value}
          className={cx(styles.chip, o === value && styles.chipOn)}
          onClick={() => {
            onChange(o);
          }}
        >
          {format(o)}
        </button>
      ))}
    </div>
  );
}

function Give() {
  const [skill, setSkill] = useState<GiveSkill | null>(null);
  const [hours, setHours] = useState<number>(4);
  return (
    <section
      className={styles.section}
      data-companion="So, what can you give?"
      aria-labelledby="give-title"
    >
      <div className={styles.giveGrid}>
        <div>
          <h2 id="give-title" className={styles.h2} data-words="">
            <Words lines={['What can you give?']} />
          </h2>
          <p className={styles.lead}>
            Pick a skill and the hours you have. You will see the kind of asks that need you.
          </p>
          <p className={styles.giveWord}>I can</p>
          <Chips
            label="Skill"
            options={GIVE_SKILLS}
            value={skill ?? ('' as GiveSkill)}
            onChange={setSkill}
            format={(s) => s}
          />
          <p className={styles.giveWord}>for</p>
          <Chips
            label="Hours"
            options={GIVE_HOURS}
            value={hours as (typeof GIVE_HOURS)[number]}
            onChange={setHours}
            format={(h) => `${h} hours`}
          />
          <p className={styles.giveWord}>a week.</p>
          {skill && (
            <p className={styles.giveSentence} aria-live="polite">
              I can {skill.toLowerCase()} for {hours} hours a week.
            </p>
          )}
        </div>
        <div className={styles.giveCard}>
          {skill ? (
            <>
              <p className={styles.caption}>
                Example asks that need {skill.toLowerCase()} for about {hours} hours a week
              </p>
              <ul className={styles.giveList}>
                {GIVE_ASKS[skill].map((a) => (
                  <li key={a.title}>
                    <CharacterAvatar look={a.look} size={44} />
                    <span>
                      <small>{a.who}</small>
                      <strong>{a.title}</strong>
                      <small>{a.hours} hrs a week</small>
                    </span>
                    <Link to="/signup" className={styles.helloPill}>
                      Say hello
                    </Link>
                  </li>
                ))}
              </ul>
              <Link to="/signup" className={styles.coralLink}>
                Join to see real asks from your campus
              </Link>
            </>
          ) : (
            <>
              <p className={styles.caption}>Pick a skill to see who needs it</p>
              <div className={styles.giveEmpty}>
                <Character hair="bun" prop="sketchpad" className={styles.giveEmptyArt} />
                <Character hair="beanie" prop="circuit" className={styles.giveEmptyArt} />
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

const SLASH_ICONS = {
  discovery: Compass,
  ask: Megaphone,
  venture: Rocket,
  calls: FilePlus2,
  messages: MessageCircle,
  page: UserRound,
} as const;

type SlashKey = (typeof SLASH_MENU)[number]['key'];
type SlashPhase = 'wait' | 'typing' | 'menu' | 'done';

/** S3: a slash typed in the editor opens every Begin action; it lands on Discovery. */
function Slash() {
  const editorRef = useRef<HTMLDivElement>(null);
  // The server renders the end state; the browser rewinds it only when motion is allowed and
  // the editor has not been reached yet, so nothing waits hidden for a visitor who scrolled past.
  const [phase, setPhase] = useState<SlashPhase>('done');
  const [typed, setTyped] = useState(SLASH_PROMPT.length);
  const [selected, setSelected] = useState<SlashKey>('discovery');

  useEffect(() => {
    const el = editorRef.current;
    if (!el || !motionAllowed() || typeof IntersectionObserver === 'undefined') return;
    const r = el.getBoundingClientRect();
    if (r.top + r.height / 2 < window.innerHeight / 2) return;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };
    const rewind = requestAnimationFrame(() => {
      setPhase('wait');
      setTyped(1);
    });
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        setPhase('typing');
        for (let n = 2; n <= SLASH_PROMPT.length; n += 1) {
          later(
            () => {
              setTyped(n);
            },
            TYPE_DELAY_MS + (n - 1) * TYPE_MS_PER_CHAR,
          );
        }
        const typed = TYPE_DELAY_MS + (SLASH_PROMPT.length - 1) * TYPE_MS_PER_CHAR;
        later(() => {
          setPhase('menu');
        }, typed);
        later(
          () => {
            setPhase('done');
          },
          typed + DUR.base + (SLASH_MENU.length - 1) * STAGGER.item,
        );
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    io.observe(el);
    return () => {
      cancelAnimationFrame(rewind);
      io.disconnect();
      timers.forEach((t) => {
        window.clearTimeout(t);
      });
    };
  }, []);

  const current = SLASH_MENU.find((m) => m.key === selected) ?? SLASH_MENU[0];
  return (
    <section
      className={styles.section}
      data-companion="Type a slash. Begin does the rest."
      aria-labelledby="slash-title"
    >
      <div className={styles.slashGrid}>
        <div>
          <h2 id="slash-title" className={styles.h2} data-words="">
            <Words lines={['Type a slash.', 'Do the next thing.']} />
          </h2>
          <p className={styles.lead}>
            Everything in Begin is one slash away: find people, post an ask, start a venture. Pick a
            command to see what it opens.
          </p>
        </div>
        <div
          ref={editorRef}
          className={styles.editor}
          data-reveal=""
          data-at="0.9"
          data-phase={phase}
        >
          <div className={styles.editorBar} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className={styles.prompt}>
            <span aria-hidden="true">{SLASH_PROMPT.slice(0, typed)}</span>
            <span className="visually-hidden">{SLASH_PROMPT}</span>
            <span className={styles.caret} aria-hidden="true" />
          </p>
          <div className={styles.slashBody}>
            <div role="radiogroup" aria-label="Slash commands (example)" className={styles.menu}>
              {SLASH_MENU.map((m, i) => {
                const Icon = SLASH_ICONS[m.key];
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="radio"
                    aria-checked={m.key === selected}
                    className={cx(styles.menuRow, m.key === selected && styles.menuRowOn)}
                    style={vars({ '--r': i })}
                    onClick={() => {
                      setSelected(m.key);
                      setPhase('done');
                    }}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>
                      <strong>{m.label}</strong>
                      <small>{m.hint}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className={styles.preview} aria-live="polite">
              <p className={styles.caption}>{current.label}</p>
              <p className={styles.previewText}>{current.preview}</p>
              {current.key === 'discovery' && (
                <div className={styles.previewPeople}>
                  {WALKERS.slice(0, 3).map((w) => (
                    <span key={w.name}>
                      <CharacterAvatar look={w.look} size={36} />
                      <small>
                        {w.name} · {w.skill}
                      </small>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Plan({ me }: { me: (typeof WALKERS)[number] }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.5);
  const crew = [
    { label: 'Meera · Design', look: { hair: 'bun', prop: 'sketchpad' } as const },
    { label: `You · ${me.skill}`, look: me.look, you: true },
    { label: 'Sana · Writing', look: { hair: 'bob', prop: 'notebook' } as const },
  ];
  return (
    <section
      className={cx(styles.section, styles.center)}
      data-companion="People are joining. Keep going."
      aria-labelledby="plan-title"
    >
      <h2 id="plan-title" className={styles.h2} data-words="">
        <Words lines={['One person is a plan.']} />
      </h2>
      <p className={styles.lead}>Keep scrolling. Watch who joins.</p>
      <div ref={ref} className={cx(styles.plan, inView && styles.planOn)}>
        <PlanArcs className={styles.arcs} />
        {crew.map((c, i) => (
          <div key={c.label} className={styles.member} style={{ transitionDelay: `${i * 250}ms` }}>
            <span className={cx(styles.memberTag, c.you && styles.memberYou)}>{c.label}</span>
            <Character {...c.look} className={styles.memberArt} />
          </div>
        ))}
      </div>
    </section>
  );
}

function Ventures() {
  const [active, setActive] = useState(0);
  const v = VENTURES[active] ?? VENTURES[0];
  const prev = active > 0 ? VENTURES[active - 1] : undefined;
  return (
    <section
      id="ventures"
      className={styles.section}
      data-companion="These started with one ask."
      aria-labelledby="ventures-title"
    >
      <div className={styles.venturesGrid}>
        <div>
          <h2 id="ventures-title" className={styles.h2} data-words="">
            <Words lines={['Ventures taking shape on Begin.']} />
          </h2>
          <p className={styles.lead}>
            Examples of the pages teams keep here: what they make, how far they have got, and the
            one seat they still need to fill.
          </p>
          <ul className={styles.ventureList}>
            {VENTURES.map((x, i) => (
              <li key={x.key}>
                <button
                  type="button"
                  aria-pressed={i === active}
                  className={cx(styles.ventureItem, i === active && styles.ventureItemOn)}
                  onClick={() => {
                    setActive(i);
                  }}
                >
                  <span>{x.name}</span>
                  <small>{x.type}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.stack}>
          {prev && <VentureCard v={prev} behind />}
          <VentureCard key={v.key} v={v} />
        </div>
      </div>
    </section>
  );
}

function VentureCard({ v, behind }: { v: (typeof VENTURES)[number]; behind?: boolean }) {
  return (
    <article
      className={cx(styles.vCard, v.dark && styles.vDark, behind && styles.vBehind)}
      aria-hidden={behind || undefined}
    >
      <header className={styles.vHead}>
        <span className={styles.vLogo}>{v.name[0]}</span>
        <div>
          <h3>{v.name}</h3>
          <small>
            {v.type}, {v.place}
          </small>
        </div>
        <span className={styles.vExample}>Example</span>
      </header>
      <p className={styles.vLine}>{v.line}</p>
      <ol className={styles.vStages}>
        {STAGES.slice(0, 3).map((s, i) => (
          <li key={s} className={cx(i < v.stage && styles.vDone, i === v.stage && styles.vNow)}>
            {s === 'Launched' ? 'Testing' : s === 'Building MVP' ? 'Building' : s}
          </li>
        ))}
      </ol>
      {!behind && (
        <footer className={styles.vFoot}>
          <span className={styles.vWatermark} aria-hidden="true">
            {v.name}
          </span>
          <div className={styles.vTeam}>
            <Character hair="beanie" prop="camera" className={styles.vChar} />
            <Character hair="spiky" prop="laptop" className={styles.vChar} />
            <span className={styles.vSeat}>
              <span>Your seat?</span>
            </span>
          </div>
          <div className={styles.vNeed}>
            <small>Looking for</small>
            <strong>{v.lookingFor}</strong>
            <small>{v.hours}</small>
            <Link to="/signup" className={styles.helloPop}>
              Say hello
            </Link>
          </div>
        </footer>
      )}
    </article>
  );
}

function Questions() {
  const [topic, setTopic] = useState<FaqTopic | 'All'>('All');
  const [open, setOpen] = useState<string | null>(FAQ[0]?.q ?? null);
  const list = FAQ.filter((f) => topic === 'All' || f.topic === topic);
  const topics: (FaqTopic | 'All')[] = [
    'All',
    'Starting out',
    'Ideas and privacy',
    'Teams and time',
  ];
  return (
    <section
      id="questions"
      className={styles.section}
      data-companion="Ask away. Nothing is a silly question."
      aria-labelledby="faq-title"
    >
      <div className={styles.faqGrid}>
        <div className={styles.faqIntro}>
          <h2 id="faq-title" className={styles.h2} data-words="">
            <Words lines={['Questions people ask first.']} />
          </h2>
          <p className={styles.lead}>
            The short answers. If yours is not here, ask the first person who says hello. They asked
            it too.
          </p>
          <div className={styles.faqArt}>
            <Character hair="ponytail" prop="clipboard" className={styles.faqChar} />
            <Character hair="fringe" prop="circuit" mouth="o" className={styles.faqChar} />
          </div>
        </div>
        <div>
          <Chips
            label="Filter questions"
            options={topics}
            value={topic}
            onChange={setTopic}
            format={(t) => t}
          />
          <ul className={styles.faq}>
            {list.map((f) => {
              const isOpen = open === f.q;
              const id = `faq-${FAQ.indexOf(f)}`;
              return (
                <li key={f.q} className={styles.faqRow}>
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={id}
                      className={styles.faqQ}
                      onClick={() => {
                        setOpen(isOpen ? null : f.q);
                      }}
                    >
                      {f.q}
                      <span
                        className={cx(styles.faqIcon, isOpen && styles.faqIconOpen)}
                        aria-hidden="true"
                      >
                        {isOpen ? <X size={14} /> : <Plus size={14} />}
                      </span>
                    </button>
                  </h3>
                  <div id={id} hidden={!isOpen} className={styles.faqA}>
                    <p>{f.a}</p>
                    <small>{f.topic}</small>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** S4: the long table, the chair that tucks in, and "You" walking up to it. */
function JoinScene({ me }: { me: (typeof WALKERS)[number] }) {
  return (
    <div className={styles.table}>
      <LongTable className={styles.tableArt} />
      <span className={styles.chair} aria-hidden="true">
        <TableChair className={styles.chairArt} />
      </span>
      <span className={styles.you}>
        <span className={styles.youStep}>
          <Character {...me.look} className={styles.youArt} title={`${me.name}, you`} />
        </span>
      </span>
      <span className={styles.seatTag}>{me.name}&apos;s seat</span>
    </div>
  );
}

function Join({
  role,
  onRole,
  me,
}: {
  role: Role;
  onRole: (r: Role) => void;
  me: (typeof WALKERS)[number];
}) {
  return (
    <section
      className={styles.section}
      data-companion="Saving you a seat, {skill} person."
      aria-labelledby="join-title"
      data-grow=""
    >
      <div className={styles.join} data-grow-target="" data-reveal="" data-at="0.5">
        <div className={styles.joinCopy}>
          <h2 id="join-title" className={styles.joinTitle}>
            Pull up
            <br /> a chair.
          </h2>
          <p>Find your people and build your thing, starting inside your own campus gate.</p>
          <p className={styles.joinLabel}>I am joining as a</p>
          <div role="radiogroup" aria-label="I am joining as a" className={styles.joinRoles}>
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={r === role}
                className={cx(styles.joinRole, r === role && styles.joinRoleOn)}
                onClick={() => {
                  onRole(r);
                }}
              >
                {r}
              </button>
            ))}
          </div>
          {/* A plain GET form: it works before hydration and carries the email into sign-up. */}
          <Form method="get" action="/signup" className={styles.joinForm}>
            <label htmlFor="join-email" className="visually-hidden">
              Your email address
            </label>
            <input
              id="join-email"
              name="email"
              type="email"
              required
              placeholder="Your email address"
              autoComplete="email"
              className={styles.joinInput}
            />
            <Button type="submit">Join begin</Button>
          </Form>
          <p className={styles.joinNote}>Use your college email so people know where you study.</p>
        </div>
        <div className={styles.joinArt}>
          <JoinScene me={me} />
        </div>
      </div>
      <ol className={styles.nextSteps} data-reveal="" data-at="0.85" aria-label="After you join">
        {NEXT_STEPS.map((n, i) => (
          <li key={n.title} style={vars({ '--r': i })}>
            <span className={styles.nextNum}>{i + 1}</span>
            <span>
              <strong>{n.title}</strong>
              <small>{n.body}</small>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Footer() {
  const word = 'begin'.split('');
  const col = (title: string, items: [string, string][]): ReactNode => (
    <div>
      <p className={styles.footHead}>{title}</p>
      <ul>
        {items.map(([label, href]) => (
          <li key={label}>
            {href.startsWith('#') ? <a href={href}>{label}</a> : <Link to={href}>{label}</Link>}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer className={styles.footer}>
      <div className={styles.footTop}>
        <div className={styles.footIntro}>
          <h2 className={styles.footTitle}>
            Your campus has the team.
            <br />
            Go say hello.
          </h2>
          <p>
            Begin helps students find teammates on their own campus first, then nearby campuses,
            then their city. Post what you need, say what you can give, and start.
          </p>
          <div className={styles.footCtas}>
            <ButtonLink to="/signup" size="sm">
              Start on Begin
            </ButtonLink>
            <a href="#questions" className={styles.textButton}>
              Read the questions
            </a>
          </div>
        </div>
        {col('Explore', [
          ['How it works', '#how-it-works'],
          ['Walk the campus', '#campus'],
          ['Ventures', '#ventures'],
          ['Questions', '#questions'],
        ])}
        {col('Account', [
          ['Join Begin', '/signup'],
          ['Log in', '/login'],
          ['Pick your character', '#top'],
        ])}
        {col('Legal', [['Privacy', '#questions']])}
      </div>
      <div className={styles.footBar}>
        <span>© 2026 Begin</span>
        <span>Example people, places and ventures on this page</span>
        <a href="#top">Back to top</a>
      </div>
      <div className={styles.wordmark} aria-hidden="true">
        {word.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
        <Character hair="headband" prop="megaphone" className={styles.peek} />
      </div>
    </footer>
  );
}
