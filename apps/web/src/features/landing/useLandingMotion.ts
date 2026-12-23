import { useEffect, type RefObject } from 'react';
import {
  BLINK_MS,
  EASE,
  IDLE_MS,
  clamp01,
  lerp,
  nextBlinkDelay,
  parallaxOffset,
  progress,
  pupilOffset,
  topProgress,
  travellerProgress,
  wordOpacity,
} from './motion';

const NO_PREFERENCE = '(prefers-reduced-motion: no-preference)';
/** Parallax and cursor effects run only with a mouse on a wide screen, never on phones. */
export const DESKTOP = '(hover: hover) and (pointer: fine) and (min-width: 768px)';

/** True when the visitor has not asked for reduced motion (and we are in a browser). */
export function motionAllowed(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(NO_PREFERENCE).matches;
}

/**
 * Runs the landing page's motion spec. Motion is an enhancement: the server-rendered page is in
 * its end state, and nothing here hides content unless motion is allowed. The root element gets:
 * - `data-motion="on"`: scroll-revealed elements may start in their entry state;
 * - `data-scrolled`: after the first scroll (the scroll cue fades out);
 * - `data-paused`: after 5 s without interaction or while the tab is hidden (loops stop).
 * Elements opt in with data attributes, documented next to each handler below.
 */
export function useLandingMotion(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const media = window.matchMedia(NO_PREFERENCE);
    let stop: (() => void) | null = null;
    const apply = () => {
      stop?.();
      stop = media.matches ? start(root) : null;
    };
    apply();
    media.addEventListener('change', apply);
    return () => {
      media.removeEventListener('change', apply);
      stop?.();
    };
  }, [rootRef]);
}

function start(root: HTMLElement): () => void {
  const cleanups: (() => void)[] = [];
  const on = <K extends keyof WindowEventMap>(
    type: K,
    fn: (e: WindowEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ) => {
    window.addEventListener(type, fn, opts);
    cleanups.push(() => {
      window.removeEventListener(type, fn, opts);
    });
  };
  const all = <T extends Element = HTMLElement>(sel: string) =>
    Array.from(root.querySelectorAll<T & Element>(sel)) as T[];

  root.dataset.motion = 'on';
  const desktop = window.matchMedia(DESKTOP);

  // ---- Reveals: [data-reveal] gets data-in when its top passes data-at (fraction of viewport).
  const observers = new Map<string, IntersectionObserver>();
  for (const el of all('[data-reveal]')) {
    const at = el.dataset.at ?? '0.85';
    let io = observers.get(at);
    if (!io) {
      io = new IntersectionObserver(
        (entries, obs) => {
          for (const e of entries) {
            if (e.isIntersecting || e.boundingClientRect.top < 0) {
              (e.target as HTMLElement).dataset.in = '';
              obs.unobserve(e.target);
            }
          }
        },
        { rootMargin: `0px 0px -${Math.round((1 - Number(at)) * 100)}% 0px` },
      );
      observers.set(at, io);
    }
    io.observe(el);
  }
  cleanups.push(() => {
    observers.forEach((io) => {
      io.disconnect();
    });
  });

  // ---- Geometry for the traveller, measured on resize (offsets ignore transforms).
  interface Travel {
    container: HTMLElement;
    mover: HTMLElement;
    pill: HTMLElement;
    content: HTMLElement;
    ring: HTMLElement;
    hero: HTMLElement;
    chat: HTMLElement;
    dx: number;
    dy: number;
    sx: number;
    sy: number;
  }
  let travel: Travel | null = null;
  const offsetIn = (el: HTMLElement, container: HTMLElement) => {
    let x = 0;
    let y = 0;
    let node: HTMLElement | null = el;
    while (node && node !== container) {
      x += node.offsetLeft;
      y += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    return { x, y };
  };
  const measure = () => {
    const container = root.querySelector<HTMLElement>('[data-travel]');
    const home = root.querySelector<HTMLElement>('[data-travel-home]');
    const target = root.querySelector<HTMLElement>('[data-travel-target]');
    const mover = root.querySelector<HTMLElement>('[data-travel-mover]');
    const pill = root.querySelector<HTMLElement>('[data-travel-pill]');
    const content = root.querySelector<HTMLElement>('[data-travel-content]');
    const ring = root.querySelector<HTMLElement>('[data-travel-ring]');
    const hero = root.querySelector<HTMLElement>('[data-hero]');
    const chat = root.querySelector<HTMLElement>('[data-chat]');
    if (!container || !home || !target || !mover || !pill || !content || !ring || !hero || !chat) {
      travel = null;
      return;
    }
    const a = offsetIn(home, container);
    const b = offsetIn(target, container);
    const hw = home.offsetWidth || 1;
    const hh = home.offsetHeight || 1;
    const tw = target.offsetWidth || 1;
    const th = target.offsetHeight || 1;
    ring.style.width = `${tw}px`;
    ring.style.height = `${th}px`;
    ring.style.marginLeft = `${-tw / 2}px`;
    ring.style.marginTop = `${-th / 2}px`;
    travel = {
      container,
      mover,
      pill,
      content,
      ring,
      hero,
      chat,
      dx: b.x + tw / 2 - (a.x + hw / 2),
      dy: b.y + th / 2 - (a.y + hh / 2),
      sx: tw / hw,
      sy: th / hh,
    };
  };
  measure();

  // ---- Scrubbed moments, all written in one animation frame per scroll.
  let frame = 0;
  const render = () => {
    frame = 0;
    const vh = window.innerHeight;

    // #14/#15 parallax: [data-parallax="0.75"] inside [data-hero].
    const hero = root.querySelector<HTMLElement>('[data-hero]');
    // Off on phones and touch screens: the hero then scrolls as one piece.
    if (hero) {
      const r = hero.getBoundingClientRect();
      for (const el of all('[data-parallax]')) {
        const speed = Number(el.dataset.parallax);
        el.style.transform = desktop.matches
          ? `translate3d(0, ${parallaxOffset(-r.top, r.height, speed).toFixed(1)}px, 0)`
          : '';
      }
    }

    // #19 word reveal: [data-words] headings with [data-word] spans.
    for (const h of all('[data-words]')) {
      const words = Array.from(h.querySelectorAll<HTMLElement>('[data-word]'));
      const p = topProgress(h.getBoundingClientRect().top, vh, 0.8, 0.5);
      words.forEach((w, i) => {
        w.style.opacity = wordOpacity(p, i, words.length).toFixed(3);
      });
    }

    // #20/#21 rail: [data-rail] story, [data-rail-fill] line, [data-rail-dot] dots.
    for (const story of all('[data-rail]')) {
      const r = story.getBoundingClientRect();
      const p = progress(0.6 * vh - r.top, 0, r.height);
      const fill = story.querySelector<HTMLElement>('[data-rail-fill]');
      if (fill) fill.style.transform = `scaleY(${p.toFixed(4)})`;
      for (const dot of Array.from(story.querySelectorAll<HTMLElement>('[data-rail-dot]'))) {
        const d = dot.getBoundingClientRect();
        const reached = p >= (d.top + d.height / 2 - r.top) / r.height;
        if (reached) dot.dataset.on = '';
        else delete dot.dataset.on;
      }
    }

    // #28 closing card: [data-grow] wrapper, [data-grow-target] card; top 100% → 60%.
    for (const wrap of all('[data-grow]')) {
      const card = wrap.querySelector<HTMLElement>('[data-grow-target]');
      if (!card) continue;
      const p = EASE.out(topProgress(wrap.getBoundingClientRect().top, vh, 1, 0.6));
      card.style.transform = `translate3d(0, ${lerp(40, 0, p).toFixed(1)}px, 0) scale(${lerp(1040 / 1120, 1, p).toFixed(4)})`;
    }

    // #16 traveller: the hero's scroll tab becomes a ring around the ask in the group chat.
    if (travel) {
      const t = travel;
      const heroTop = t.hero.getBoundingClientRect().top + window.scrollY;
      const chatTop = t.chat.getBoundingClientRect().top + window.scrollY;
      const raw = travellerProgress({
        scrollY: window.scrollY,
        viewport: vh,
        heroTop,
        heroHeight: t.hero.offsetHeight,
        chatTop,
      });
      const p = EASE.inOut(raw);
      t.mover.style.transform = `translate3d(${(t.dx * p).toFixed(1)}px, ${(t.dy * p).toFixed(1)}px, 0)`;
      t.pill.style.transform = `scale(${lerp(1, t.sx, p).toFixed(4)}, ${lerp(1, t.sy, p).toFixed(4)})`;
      t.pill.style.opacity = (1 - clamp01((p - 0.55) / 0.45)).toFixed(3);
      t.content.style.opacity = (1 - clamp01(p / 0.4)).toFixed(3);
      t.ring.style.transform = `scale(${lerp(1 / t.sx, 1, p).toFixed(4)}, ${lerp(1 / t.sy, 1, p).toFixed(4)})`;
      t.ring.style.opacity = clamp01((p - 0.45) / 0.4).toFixed(3);
      t.container.dataset.travelled = raw >= 1 ? 'yes' : 'no';
    }
  };
  const schedule = () => {
    frame ||= requestAnimationFrame(render);
  };
  render();

  // ---- First scroll, idle and hidden-tab pausing.
  let idleTimer = 0;
  const pausedByIdle = () => root.dataset.paused !== undefined;
  const wake = () => {
    if (document.visibilityState === 'visible') delete root.dataset.paused;
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
      root.dataset.paused = 'idle';
    }, IDLE_MS);
  };
  wake();
  on(
    'scroll',
    () => {
      if (window.scrollY > 4) root.dataset.scrolled = '';
      schedule();
      wake();
    },
    { passive: true },
  );
  on('resize', () => {
    measure();
    schedule();
  });
  desktop.addEventListener('change', schedule);
  cleanups.push(() => {
    desktop.removeEventListener('change', schedule);
  });
  on('keydown', wake);
  on('touchstart', wake, { passive: true });
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') root.dataset.paused = 'hidden';
    else wake();
  };
  document.addEventListener('visibilitychange', onVisibility);
  cleanups.push(() => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.clearTimeout(idleTimer);
  });

  // Fonts and images change layout after first paint; measure again when the page settles.
  const ro = new ResizeObserver(() => {
    measure();
    schedule();
  });
  ro.observe(root);
  cleanups.push(() => {
    ro.disconnect();
  });

  // ---- #11 blink: one random on-screen character every 4–7 s, never two at once.
  let blinkTimer = 0;
  const blink = () => {
    blinkTimer = window.setTimeout(() => {
      if (!pausedByIdle()) {
        const visible = all<SVGSVGElement>('svg[data-character]').filter((c) => {
          const r = c.getBoundingClientRect();
          return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
        });
        const pick = visible[Math.floor(Math.random() * visible.length)];
        if (pick) {
          pick.dataset.blink = '';
          window.setTimeout(() => {
            delete pick.dataset.blink;
          }, BLINK_MS + 30);
        }
      }
      blink();
    }, nextBlinkDelay());
  };
  blink();
  cleanups.push(() => {
    window.clearTimeout(blinkTimer);
  });

  // ---- #12 eyes follow the cursor; #13 hover leans toward the cursor.
  let pointer: { x: number; y: number } | null = null;
  let eyeFrame = 0;
  const renderEyes = () => {
    eyeFrame = 0;
    if (!pointer) return;
    for (const c of all<SVGSVGElement>('svg[data-character]')) {
      const r = c.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight || r.width === 0) continue;
      const unit = 120 / r.width; // screen px → drawing units
      const o = pupilOffset(
        pointer.x - (r.left + r.width / 2),
        pointer.y - (r.top + r.height * 0.35),
      );
      c.style.setProperty('--px', `${Math.max(-2.4, Math.min(2.4, o.x * unit)).toFixed(2)}px`);
      c.style.setProperty('--py', `${Math.max(-2.4, Math.min(2.4, o.y * unit)).toFixed(2)}px`);
    }
  };
  on(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || !desktop.matches) return;
      pointer = { x: e.clientX, y: e.clientY };
      eyeFrame ||= requestAnimationFrame(renderEyes);
      wake();
    },
    { passive: true },
  );
  const onOver = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || !desktop.matches) return;
    const c = (e.target as Element | null)?.closest<SVGSVGElement>('svg[data-character]');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--tilt', e.clientX < r.left + r.width / 2 ? '-3deg' : '3deg');
  };
  root.addEventListener('pointerover', onOver);
  cleanups.push(() => {
    root.removeEventListener('pointerover', onOver);
  });

  return () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(eyeFrame);
    cleanups.forEach((fn) => {
      fn();
    });
    // Back to the static end state (e.g. the visitor switched reduced motion on).
    delete root.dataset.motion;
    delete root.dataset.paused;
    for (const el of all('[style]')) {
      if (
        el.matches(
          '[data-parallax],[data-word],[data-rail-fill],[data-grow-target],[data-travel-mover],[data-travel-pill],[data-travel-content],[data-travel-ring]',
        )
      ) {
        el.removeAttribute('style');
      }
    }
  };
}
