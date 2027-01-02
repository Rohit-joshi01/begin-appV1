import '@fontsource-variable/caveat';
import { useEffect, useRef, useState } from 'react';
import { cx } from '~/lib/cx';
import { AppPreview } from './AppPreview';
import { Asking } from './Asking';
import { Bar } from './Bar';
import { CompanionProvider, useCompanion } from './companion';
import { Curtain } from './Curtain';
import { Faq } from './Faq';
import { FolkFace } from './folk';
import { glide } from './glide';
import { Highlights } from './Highlights';
import s from './Landing.module.css';
import { animate, followEyes, motion, reducedMotion } from './motion';
import { Opening } from './Opening';
import { PullUpChair } from './PullUpChair';
import { Showcase } from './Showcase';
import { SiteFooter } from './SiteFooter';
import { SixPlaces } from './SixPlaces';
import { TeamAssembles } from './TeamAssembles';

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

  // Settled: the fonts are in and every scene has its final height.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let over = false;
    void document.fonts.ready.then(() => {
      if (!over) setSettled(true);
    });
    return () => {
      over = true;
    };
  }, []);

  // Then the scenes measure themselves again, and a page opened at a section (/#questions) goes back
  // to it, because the scenes above it have grown. A reload keeps its own scroll position.
  useEffect(() => {
    if (!settled) return;
    if (!reducedMotion()) motion().ScrollTrigger.refresh();
    const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (visit?.type !== 'navigate' || !window.location.hash) return;
    document
      .getElementById(window.location.hash.slice(1))
      ?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }, [settled]);

  // The wheel and the links to a section glide.
  useEffect(() => glide(), []);

  // Every walking character's eyes follow the cursor.
  useEffect(() => followEyes(), []);

  return (
    <div ref={page} className={s.page} id="top">
      {/* The page does its own gliding (glide.ts), so here the browser's is off. */}
      <style>{'html { scroll-behavior: auto; }'}</style>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Curtain />
      <Bar signedIn={signedIn} />

      <main id="main">
        <Opening />
        <Asking />
        <AppPreview />
        <SixPlaces />
        <Highlights />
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
 * After the new sections, your character sits in the corner and says one line as each section
 * arrives (DESIGN.md §5.11). Clicking it goes back to the top.
 */
function CompanionBadge() {
  const { who } = useCompanion();
  const [shown, setShown] = useState(false);
  const [line, setLine] = useState<string | null>(null);

  useEffect(() => {
    const last = document.getElementById('highlights');
    if (!last) return;
    // The area reaches far below the screen, so the section leaves it only by going off the top,
    // even when a link glides past the whole section between two frames.
    const io = new IntersectionObserver(
      ([entry]) => {
        setShown(Boolean(entry && !entry.isIntersecting));
      },
      { rootMargin: '0px 0px 1000000px 0px' },
    );
    io.observe(last);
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
        aria-label="Back to the top"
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
