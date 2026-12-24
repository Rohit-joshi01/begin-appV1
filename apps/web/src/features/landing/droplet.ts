/**
 * The nav's droplet: a glass bubble that slides between links. It never jumps: every move starts
 * from wherever it is, stretches with the distance (thinning while stretched), and settles with a
 * small elastic wobble. Browser-only; the nav creates one in an effect.
 */
import { squash } from './glass';
import { motion, reducedMotion } from './motion';

export interface Droplet {
  /** Slide to the link for `id`, or fade out in place when `id` is null or unknown. */
  slideTo(id: string | null): void;
  /**
   * Glide after the mouse at `clientX`; when it rests, settle onto the nearest link. Returns false
   * when it does not track (reduced motion), so the caller slides it link to link instead.
   */
  follow(clientX: number): boolean;
  /** Swell like a lens while pressed; spring back on release. */
  press(down: boolean): void;
  stop(): void;
}

interface LinkBox {
  id: string;
  cx: number;
  rest: number;
}

const SETTLE_MS = 140;

/** The link whose centre is nearest `x`. */
export function nearestLink<T extends { cx: number }>(links: readonly T[], x: number): T | null {
  let best: T | null = null;
  for (const l of links) if (!best || Math.abs(l.cx - x) < Math.abs(best.cx - x)) best = l;
  return best;
}

/**
 * `el` is the droplet, positioned at the left of `area`, which holds links marked
 * `data-section="<id>"`. The droplet sits `inset` px inside each link.
 */
export function createDroplet(el: HTMLElement, area: HTMLElement, inset: number): Droplet {
  const g = { cx: 0, w: 0, rest: 0, wx: 1, wy: 1, placed: false };
  let settle = 0;

  const links = (): LinkBox[] =>
    [...area.querySelectorAll<HTMLElement>('[data-section]')].map((a) => ({
      id: a.dataset.section ?? '',
      cx: a.offsetLeft + a.offsetWidth / 2,
      rest: a.offsetWidth - inset * 2,
    }));

  const paint = () => {
    el.style.width = `${String(g.w)}px`;
    const sy = squash(g.w, g.rest) * g.wy;
    el.style.transform = `translateX(${String(g.cx - g.w / 2)}px) scale(${String(g.wx)}, ${String(sy)})`;
  };

  const slideTo = (id: string | null) => {
    const { gsap } = motion();
    const box = links().find((l) => l.id === id);
    if (!box) {
      el.dataset.on = 'false';
      return;
    }
    el.dataset.on = 'true';
    g.rest = box.rest;
    gsap.killTweensOf(g);
    if (reducedMotion()) {
      Object.assign(g, { cx: box.cx, w: box.rest, wx: 1, wy: 1, placed: true });
      paint();
      return;
    }
    if (!g.placed) {
      // The very first time, it condenses out of nothing at the link's centre.
      Object.assign(g, { cx: box.cx, w: 0, wx: 1, wy: 1, placed: true });
      gsap.to(g, { w: box.rest, duration: 0.5, ease: 'back.out(2.2)', onUpdate: paint });
      return;
    }
    const travel = Math.abs(box.cx - g.cx);
    gsap
      .timeline({ onUpdate: paint })
      .to(g, { cx: box.cx, duration: 0.65, ease: 'power3.out' }, 0)
      .to(
        g,
        {
          w: box.rest + Math.min(travel * 0.45, 96),
          wx: 1,
          wy: 1,
          duration: 0.2,
          ease: 'power2.out',
        },
        0,
      )
      .to(g, { w: box.rest, duration: 0.8, ease: 'elastic.out(1, 0.5)' }, 0.2);
  };

  const follow = (clientX: number) => {
    if (reducedMotion()) return false;
    const local = clientX - area.getBoundingClientRect().left;
    if (!g.placed || g.rest <= 0) {
      // First contact: form under the nearest link, then follow from there.
      slideTo(nearestLink(links(), local)?.id ?? null);
      return true;
    }
    const { gsap } = motion();
    const half = g.rest / 2 + inset;
    const x = Math.min(area.offsetWidth - half, Math.max(half, local));
    el.dataset.on = 'true';
    gsap.killTweensOf(g);
    gsap.to(g, {
      cx: x,
      w: g.rest + Math.min(Math.abs(x - g.cx) * 0.6, 48),
      wx: 1,
      wy: 1,
      duration: 0.4,
      ease: 'power3.out',
      onUpdate: paint,
    });
    window.clearTimeout(settle);
    settle = window.setTimeout(() => {
      slideTo(nearestLink(links(), x)?.id ?? null);
    }, SETTLE_MS);
    return true;
  };

  const press = (down: boolean) => {
    if (reducedMotion() || !g.placed) return;
    const { gsap } = motion();
    gsap.to(
      g,
      down
        ? { wx: 1.08, wy: 1.16, duration: 0.18, ease: 'power2.out', onUpdate: paint }
        : { wx: 1, wy: 1, duration: 0.8, ease: 'elastic.out(1, 0.4)', onUpdate: paint },
    );
  };

  const stop = () => {
    window.clearTimeout(settle);
    motion().gsap.killTweensOf(g);
  };

  return { slideTo, follow, press, stop };
}
