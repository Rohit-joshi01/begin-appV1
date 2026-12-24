import mark from '@assets/brand/mark.svg';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ButtonLink } from '~/components/ui/Button';
import { cx } from '~/lib/cx';
import { lensMap, lightAngle, squash } from './glass';
import { motion, reducedMotion } from './motion';
import s from './glass.module.css';

const LINKS = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'trust', label: 'Campus' },
  { id: 'showcase', label: 'Ventures' },
  { id: 'questions', label: 'Questions' },
] as const;

type Section = (typeof LINKS)[number]['id'];

const FILTER_ID = 'begin-nav-lens';
const LENS_BAND = 14; // px of rim that bends the backdrop
const LENS_SHIFT = 36; // feDisplacementMap scale: the rim pulls from up to 18 px further in
const DROP_INSET = 8; // the droplet sits this far inside each 104 px link

interface Lens {
  url: string;
  w: number;
  h: number;
}

/**
 * The floating nav as a pane of liquid glass: it frosts and, in Chromium, bends what scrolls under
 * it at the rim; a light on its edge follows the cursor; a droplet flows to the link you point at or
 * the section you are reading; and it gives a little when pressed. With reduced motion it is the
 * same glass, standing still.
 */
export function GlassNav({ signedIn }: { signedIn: boolean }) {
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLSpanElement>(null);
  const geo = useRef({ l: 0, r: 0, rest: 0, shown: false });
  const [lens, setLens] = useState<Lens | null>(null);
  const [active, setActive] = useState<Section | null>(null);
  const [hover, setHover] = useState<Section | null>(null);
  const target = hover ?? active;

  // Refraction. Only Chromium renders SVG filters in backdrop-filter; `userAgentData` is a
  // Chromium-only API, so it is the feature check. Elsewhere the glass is frosted only.
  useEffect(() => {
    const el = nav.current;
    if (!el || !('userAgentData' in navigator)) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const build = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      canvas.width = w;
      canvas.height = h;
      ctx.putImageData(new ImageData(lensMap(w, h, h / 2, LENS_BAND), w, h), 0, 0);
      setLens({ url: canvas.toDataURL(), w, h });
    };
    build();
    const ro = new ResizeObserver(build);
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, []);

  // The section you are reading: the one crossing a thin band just above the middle of the screen.
  useEffect(() => {
    const seen = new Set<Section>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = e.target.id as Section;
          if (e.isIntersecting) seen.add(id);
          else seen.delete(id);
        }
        setActive(LINKS.map((l) => l.id).find((id) => seen.has(id)) ?? null);
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    for (const { id } of LINKS) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => {
      io.disconnect();
    };
  }, []);

  // The droplet: the leading edge darts to the new link, the trailing edge follows with a little
  // overshoot, and while stretched it thins, so it moves like a drop of liquid.
  useEffect(() => {
    const el = drop.current;
    const ul = list.current;
    if (!el || !ul) return;
    const g = geo.current;
    const { gsap } = motion();
    gsap.killTweensOf(g);
    const link = target ? ul.querySelector<HTMLElement>(`[data-section="${target}"]`) : null;
    if (!link) {
      el.dataset.on = 'false';
      g.shown = false;
      return;
    }
    const toL = link.offsetLeft + DROP_INSET;
    const toR = link.offsetLeft + link.offsetWidth - DROP_INSET;
    g.rest = toR - toL;
    const paint = () => {
      const w = Math.max(0, g.r - g.l);
      el.style.width = `${String(w)}px`;
      el.style.transform = `translateX(${String(g.l)}px) scaleY(${String(squash(w, g.rest))})`;
    };
    el.dataset.on = 'true';
    if (reducedMotion()) {
      g.l = toL;
      g.r = toR;
      g.shown = true;
      paint();
      return;
    }
    if (!g.shown) {
      // Condense out of nothing at the link's centre.
      g.l = g.r = (toL + toR) / 2;
      g.shown = true;
      gsap.to(g, { l: toL, r: toR, duration: 0.5, ease: 'back.out(2.2)', onUpdate: paint });
      return;
    }
    const right = toL > g.l;
    gsap.to(g, {
      ...(right ? { r: toR } : { l: toL }),
      duration: 0.3,
      ease: 'power3.out',
      onUpdate: paint,
    });
    gsap.to(g, {
      ...(right ? { l: toL } : { r: toR }),
      duration: 0.62,
      delay: 0.05,
      ease: 'back.out(1.5)',
      onUpdate: paint,
    });
  }, [target]);

  // Light and depth: the rim's bright edge turns toward the cursor, a soft glint sits under it,
  // and the glass frosts a little more once the page scrolls under it.
  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    let frame = 0;
    let pointer: { x: number; y: number } | null = null;
    const paint = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--lift', String(Math.min(1, window.scrollY / 160)));
      if (!pointer) return;
      el.style.setProperty('--mx', `${String(pointer.x - r.left)}px`);
      el.style.setProperty('--my', `${String(pointer.y - r.top)}px`);
      const angle = lightAngle(
        pointer.x - (r.left + r.width / 2),
        pointer.y - (r.top + r.height / 2),
      );
      el.style.setProperty('--light', `${angle.toFixed(1)}deg`);
    };
    const ask = () => {
      frame ||= requestAnimationFrame(paint);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer = { x: e.clientX, y: e.clientY };
      ask();
    };
    paint();
    window.addEventListener('scroll', ask, { passive: true });
    if (!reducedMotion()) window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  // Pressing the glass squeezes it; letting go, it springs back.
  const press = (down: boolean) => {
    if (reducedMotion() || !nav.current) return;
    const { gsap } = motion();
    gsap.to(
      nav.current,
      down
        ? { scaleX: 1.015, scaleY: 0.94, duration: 0.16, ease: 'power2.out' }
        : { scaleX: 1, scaleY: 1, duration: 0.9, ease: 'elastic.out(1, 0.32)' },
    );
  };

  return (
    <header className={s.header}>
      <nav
        ref={nav}
        className={cx(s.nav, lens && s.lens)}
        aria-label="Main"
        onPointerDown={() => {
          press(true);
        }}
        onPointerUp={() => {
          press(false);
        }}
        onPointerCancel={() => {
          press(false);
        }}
        onPointerLeave={() => {
          press(false);
        }}
      >
        <Link to="/" className={s.brand} aria-label="Begin home">
          <img src={mark} alt="" width={24} height={24} />
          begin
        </Link>
        <div
          ref={list}
          className={s.links}
          onPointerLeave={() => {
            setHover(null);
          }}
        >
          <span ref={drop} className={s.drop} data-on="false" aria-hidden="true" />
          <ul className={s.list}>
            {LINKS.map(({ id, label }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  data-section={id}
                  className={cx(id === target && s.here)}
                  aria-current={id === active ? 'location' : undefined}
                  onPointerEnter={() => {
                    setHover(id);
                  }}
                  onFocus={() => {
                    setHover(id);
                  }}
                  onBlur={() => {
                    setHover(null);
                  }}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className={s.actions}>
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
      {lens && (
        <svg className={s.defs} aria-hidden="true" focusable="false">
          <filter
            id={FILTER_ID}
            x="0"
            y="0"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur
              in="SourceGraphic"
              stdDeviation="2.2"
              edgeMode="duplicate"
              result="soft"
            />
            <feImage
              href={lens.url}
              x="0"
              y="0"
              width={lens.w}
              height={lens.h}
              preserveAspectRatio="none"
              result="map"
            />
            <feDisplacementMap
              in="soft"
              in2="map"
              scale={LENS_SHIFT}
              xChannelSelector="R"
              yChannelSelector="G"
              result="bent"
            />
            <feColorMatrix in="bent" type="saturate" values="1.9" />
          </filter>
        </svg>
      )}
    </header>
  );
}
