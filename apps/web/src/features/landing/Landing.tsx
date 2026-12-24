import mark from '@assets/brand/mark.svg';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ButtonLink } from '~/components/ui/Button';
import { cx } from '~/lib/cx';
import { CampusBoard } from './CampusBoard';
import { CAST } from './cast';
import { CompanionProvider, useCompanion } from './companion';
import { Faq } from './Faq';
import { FolkFace } from './folk';
import { HeroPick } from './HeroPick';
import s from './landing.module.css';
import { LostAsk } from './LostAsk';
import { Matchmaker } from './Matchmaker';
import { animate, followEyes, motion, reducedMotion } from './motion';
import { PullUpChair } from './PullUpChair';
import { Showcase } from './Showcase';
import { SiteFooter } from './SiteFooter';
import { TeamAssembles } from './TeamAssembles';
import { WalkCampus } from './WalkCampus';

/** The public landing page: a scroll story in beats (DESIGN.md §5). */
export function Landing({ signedIn }: { signedIn: boolean }) {
  return (
    <CompanionProvider>
      <Page signedIn={signedIn} />
    </CompanionProvider>
  );
}

function Page({ signedIn }: { signedIn: boolean }) {
  const page = useRef<HTMLDivElement>(null);

  // Section titles fill from grey to ink, word by word, as they rise (§4.2 rule 5).
  useEffect(
    () =>
      animate(page.current, () => {
        const { gsap } = motion();
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((title) => {
          gsap.fromTo(
            title.querySelectorAll('[data-word]'),
            { color: '#d6d6d2', y: 10 },
            {
              color: '#141414',
              y: 0,
              ease: 'none',
              stagger: 0.12,
              scrollTrigger: { trigger: title, start: 'top 88%', end: 'top 52%', scrub: 0.5 },
            },
          );
        });
      }),
    [],
  );

  // Every walking character's eyes follow the cursor.
  useEffect(() => followEyes(), []);

  return (
    <div ref={page} className={s.page} id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className={s.header}>
        <nav className={s.nav} aria-label="Main">
          <Link to="/" className={s.brand} aria-label="Begin home">
            <img src={mark} alt="" width={24} height={24} />
            begin
          </Link>
          <ul className={s.links}>
            <li>
              <a href="#how-it-works">How it works</a>
            </li>
            <li>
              <a href="#trust">Campus</a>
            </li>
            <li>
              <a href="#showcase">Ventures</a>
            </li>
            <li>
              <a href="#questions">Questions</a>
            </li>
          </ul>
          <div className={s.navActions}>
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
        <HeroPick />
        <LostAsk />
        <CampusBoard />
        <WalkCampus />
        <Matchmaker />
        <TeamAssembles />
        <Showcase />
        <Faq />
        <PullUpChair />
      </main>
      <SiteFooter />
      <CompanionBadge />
    </div>
  );
}

const SAY_MS = 3200;

/**
 * After the hero, your character sits in the corner and says one line as each section
 * arrives (DESIGN.md §5.11). Clicking it goes back to the top to change character.
 */
function CompanionBadge() {
  const { who } = useCompanion();
  const [shown, setShown] = useState(false);
  const [line, setLine] = useState<string | null>(null);

  useEffect(() => {
    const hero = document.querySelector('[aria-labelledby="hero-title"]');
    if (!hero) return;
    const io = new IntersectionObserver(([entry]) => {
      setShown(Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.top < 0));
    });
    io.observe(hero);
    return () => {
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    let timer = 0;
    let last: Element | null = null;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.target === last) continue;
          last = entry.target;
          setLine(entry.target.getAttribute('data-say'));
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            setLine(null);
          }, SAY_MS);
        }
      },
      // A section arrives when its top passes 55% of the viewport height.
      { rootMargin: '0px 0px -45% 0px' },
    );
    document.querySelectorAll('[data-say]').forEach((el) => {
      io.observe(el);
    });
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className={cx(s.badge, shown && s.badgeOn)}>
      <button
        type="button"
        className={s.badgeFace}
        aria-label={`${CAST[who].name}, back to the top to change character`}
        tabIndex={shown ? 0 : -1}
        onClick={() => {
          document
            .getElementById('top')
            ?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
        }}
      >
        <FolkFace who={who} />
      </button>
      <span className={cx(s.bubble, shown && line && s.bubbleOn)} role="status">
        {shown ? line : null}
      </span>
    </div>
  );
}
