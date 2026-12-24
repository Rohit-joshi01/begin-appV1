import mark from '@assets/brand/mark.svg';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ButtonLink } from '~/components/ui/Button';
import { cx } from '~/lib/cx';
import { createDroplet, type Droplet } from './droplet';
import { lensMap, lightAngle } from './glass';
import { reducedMotion } from './motion';
import s from './glass.module.css';

const LINKS = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'trust', label: 'Campus' },
  { id: 'showcase', label: 'Ventures' },
  { id: 'questions', label: 'Questions' },
] as const;

type Section = (typeof LINKS)[number]['id'];

const FILTER_ID = 'begin-nav-lens';
const LENS_BAND = 18; // px of rim that bends the backdrop
const LENS_SHIFT = 64; // feDisplacementMap scale: the rim pulls from up to 32 px further in
const DROP_INSET = 8; // the droplet sits this far inside each 104 px link

const CHANNELS = [
  { key: 'red', scale: 1, matrix: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
  { key: 'green', scale: 0.9, matrix: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0' },
  { key: 'blue', scale: 0.8, matrix: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' },
] as const;

interface Lens {
  url: string;
  w: number;
  h: number;
}

/**
 * The floating nav as a pane of liquid glass: it frosts and, in Chromium, bends what scrolls under
 * it at the rim; a light on its edge follows the cursor; a droplet flows to the link you point at or
 * the section you are reading, sliding along under the cursor; and it swells a little when
 * pressed. With reduced motion it is the same glass, standing still.
 */
export function GlassNav({ signedIn }: { signedIn: boolean }) {
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLSpanElement>(null);
  const droplet = useRef<Droplet | null>(null);
  const following = useRef(false); // the mouse is moving over the links: the droplet tracks it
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

  // The droplet slides to the link you point at or tab to, else to the section you are reading.
  // While the mouse glides over the links, it follows the mouse instead.
  useEffect(() => {
    const el = drop.current;
    const area = list.current;
    if (!el || !area) return;
    const d = createDroplet(el, area, DROP_INSET);
    droplet.current = d;
    return () => {
      d.stop();
      droplet.current = null;
    };
  }, []);

  useEffect(() => {
    if (!following.current) droplet.current?.slideTo(target);
  }, [target]);

  /** Glide to a section instead of jumping, keeping the address and focus where a jump would. */
  const go = (e: React.MouseEvent<HTMLAnchorElement>, id: Section) => {
    const section = document.getElementById(id);
    if (!section || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    section.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    window.history.pushState(window.history.state, '', `#${id}`);
    if (!section.hasAttribute('tabindex')) section.setAttribute('tabindex', '-1');
    section.focus({ preventScroll: true });
  };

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

  return (
    <header className={s.header}>
      <nav ref={nav} className={cx(s.nav, lens && s.lens)} aria-label="Main">
        <span className={s.shine} aria-hidden="true" />
        <Link to="/" className={s.brand} aria-label="Begin home">
          <img src={mark} alt="" width={24} height={24} />
          begin
        </Link>
        <div
          ref={list}
          className={s.links}
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse') return;
            following.current = droplet.current?.follow(e.clientX) ?? false;
          }}
          onPointerLeave={() => {
            following.current = false;
            droplet.current?.press(false);
            setHover(null);
            // Back to the section you are reading (or fade out), sliding from where it is.
            droplet.current?.slideTo(active);
          }}
          onPointerDown={() => {
            droplet.current?.press(true);
          }}
          onPointerUp={() => {
            droplet.current?.press(false);
          }}
          onPointerCancel={() => {
            droplet.current?.press(false);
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
                  onClick={(e) => {
                    go(e, id);
                  }}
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
              stdDeviation="1.4"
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
            {/* Red, green and blue bend by slightly different amounts, so the rim splits light
                into a thin rainbow, as thick glass does. */}
            {CHANNELS.map(({ key, scale, matrix }) => [
              <feDisplacementMap
                key={`${key}-bend`}
                in="soft"
                in2="map"
                scale={LENS_SHIFT * scale}
                xChannelSelector="R"
                yChannelSelector="G"
                result={`${key}-bent`}
              />,
              <feColorMatrix
                key={`${key}-only`}
                in={`${key}-bent`}
                type="matrix"
                values={matrix}
                result={key}
              />,
            ])}
            <feBlend in="red" in2="green" mode="screen" result="rg" />
            <feBlend in="rg" in2="blue" mode="screen" result="rgb" />
            <feColorMatrix in="rgb" type="saturate" values="1.6" />
          </filter>
        </svg>
      )}
    </header>
  );
}
