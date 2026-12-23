/**
 * Landing motion spec (developer hand-off): tokens and the maths for scroll-scrubbed moments.
 * Everything here is pure so it can be tested without a browser. CSS mirrors the same tokens
 * in styles/tokens.css (`--m-*`).
 */

export const DUR = { fast: 200, base: 500, pop: 550, slow: 700, loop: 1600 } as const;
export const STAGGER = { char: 70, line: 120, item: 40, build: 80 } as const;

/** Prompt typing speed in the slash editor (S3 #25). */
export const TYPE_MS_PER_CHAR = 28;
export const TYPE_DELAY_MS = 200;

/** Loops stop after this long without any interaction. */
export const IDLE_MS = 5000;

/** Blinks happen at random every 4–7 s, one character at a time (#11). */
export const BLINK_MIN_MS = 4000;
export const BLINK_MAX_MS = 7000;
export const BLINK_MS = 120;

/** Pupils move up to ±2 px toward the cursor (#12). */
export const PUPIL_MAX_PX = 2;

/** Cubic-bezier easing, same curve as CSS `cubic-bezier(x1, y1, x2, y2)`. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // Newton–Raphson, falling back to bisection where the slope is flat.
    let t = x;
    for (let i = 0; i < 8; i += 1) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return sampleY(t);
      const d = slopeX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 30; i += 1) {
      const v = sampleX(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sampleY(t);
  };
}

export const EASE = {
  out: cubicBezier(0.22, 1, 0.36, 1),
  inOut: cubicBezier(0.65, 0, 0.35, 1),
  pop: cubicBezier(0.34, 1.56, 0.64, 1),
  linear: (t: number) => Math.min(1, Math.max(0, t)),
} as const;

export function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Linear progress of `value` from `start` to `end`, clamped to 0–1. */
export function progress(value: number, start: number, end: number): number {
  if (end === start) return value >= end ? 1 : 0;
  return clamp01((value - start) / (end - start));
}

/**
 * Progress while an element's top edge moves between two viewport positions, given as
 * fractions of the viewport height (e.g. 0.8 → 0.5 is "top crosses 80% → 50% of viewport").
 */
export function topProgress(top: number, viewport: number, from: number, to: number): number {
  return progress(-top, -from * viewport, -to * viewport);
}

/**
 * S1 #14/#15 parallax: while the hero scrolls from its top at 0 to its bottom at the viewport
 * top, content moving at `speed` × scroll speed lags by (1 − speed) × the distance scrolled.
 */
export function parallaxOffset(scrolled: number, heroHeight: number, speed: number): number {
  const s = Math.min(Math.max(scrolled, 0), heroHeight);
  return s * (1 - speed);
}

/**
 * S1 #16 traveller: from "hero 40% scrolled" to "group-chat section 30% in view", in document
 * coordinates. Returns 0–1 before easing.
 */
export function travellerProgress(opts: {
  scrollY: number;
  viewport: number;
  heroTop: number;
  heroHeight: number;
  chatTop: number;
}): number {
  const start = opts.heroTop + 0.4 * opts.heroHeight;
  const end = Math.max(start + 1, opts.chatTop - 0.7 * opts.viewport);
  return progress(opts.scrollY, start, end);
}

/** Ink #141414 over white at this opacity reads as the spec's grey #CCCCC7. */
export const WORD_REST_OPACITY = 0.22;

/** #19 word reveal: each word turns from grey to ink in turn as `p` goes 0 → 1. */
export function wordOpacity(p: number, index: number, count: number): number {
  const local = clamp01(p * count - index);
  return lerp(WORD_REST_OPACITY, 1, local);
}

/** Random delay before the next blink. `random` is injectable for tests. */
export function nextBlinkDelay(random: () => number = Math.random): number {
  return Math.round(lerp(BLINK_MIN_MS, BLINK_MAX_MS, random()));
}

/** Pupil offset (±PUPIL_MAX_PX) pointing from the eyes toward the cursor. */
export function pupilOffset(dx: number, dy: number): { x: number; y: number } {
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { x: 0, y: 0 };
  const reach = Math.min(1, dist / 120);
  return { x: (dx / dist) * PUPIL_MAX_PX * reach, y: (dy / dist) * PUPIL_MAX_PX * reach };
}
