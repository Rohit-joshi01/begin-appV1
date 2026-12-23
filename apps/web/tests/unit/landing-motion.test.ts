import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BLINK_MAX_MS,
  BLINK_MIN_MS,
  DUR,
  EASE,
  PUPIL_MAX_PX,
  STAGGER,
  WORD_REST_OPACITY,
  clamp01,
  cubicBezier,
  lerp,
  nextBlinkDelay,
  parallaxOffset,
  progress,
  pupilOffset,
  topProgress,
  travellerProgress,
  wordOpacity,
} from '~/features/landing/motion';

describe('motion tokens', () => {
  it('match the hand-off spec', () => {
    expect(DUR).toEqual({ fast: 200, base: 500, pop: 550, slow: 700, loop: 1600 });
    expect(STAGGER).toEqual({ char: 70, line: 120, item: 40, build: 80 });
  });

  it('are mirrored in the CSS tokens', () => {
    const css = readFileSync(resolve(__dirname, '../../src/styles/tokens.css'), 'utf8');
    expect(css).toContain('--m-ease-out: cubic-bezier(0.22, 1, 0.36, 1)');
    expect(css).toContain('--m-ease-inout: cubic-bezier(0.65, 0, 0.35, 1)');
    expect(css).toContain('--m-ease-pop: cubic-bezier(0.34, 1.56, 0.64, 1)');
    for (const [name, ms] of Object.entries(DUR)) expect(css).toContain(`--m-dur-${name}: ${ms}ms`);
    for (const [name, ms] of Object.entries(STAGGER))
      expect(css).toContain(`--m-stagger-${name}: ${ms}ms`);
  });
});

describe('cubicBezier', () => {
  it('starts at 0, ends at 1 and clamps outside the range', () => {
    for (const ease of [EASE.out, EASE.inOut, EASE.pop, EASE.linear]) {
      expect(ease(0)).toBe(0);
      expect(ease(1)).toBe(1);
      expect(ease(-1)).toBe(0);
      expect(ease(2)).toBe(1);
    }
  });

  it('is the identity for the linear control points', () => {
    const linear = cubicBezier(0, 0, 1, 1);
    for (const t of [0.1, 0.33, 0.5, 0.9]) expect(linear(t)).toBeCloseTo(t, 4);
  });

  it('gives the expected shapes', () => {
    expect(EASE.out(0.5)).toBeGreaterThan(0.85); // fast start, long settle
    expect(EASE.inOut(0.5)).toBeCloseTo(0.5, 3); // symmetric
    expect(EASE.inOut(0.2)).toBeLessThan(0.1);
    const peak = Math.max(...Array.from({ length: 99 }, (_, i) => EASE.pop((i + 1) / 100)));
    expect(peak).toBeGreaterThan(1); // the pop overshoots before settling
  });

  it('is monotonic for out and inOut', () => {
    for (const ease of [EASE.out, EASE.inOut]) {
      let last = 0;
      for (let i = 1; i <= 100; i += 1) {
        const v = ease(i / 100);
        expect(v).toBeGreaterThanOrEqual(last - 1e-9);
        last = v;
      }
    }
  });

  it('still resolves curves with a flat slope (bisection fallback)', () => {
    const flat = cubicBezier(0, 0, 0, 1);
    expect(flat(0.0001)).toBeGreaterThanOrEqual(0);
    expect(flat(0.5)).toBeGreaterThan(0.5);
  });
});

describe('progress helpers', () => {
  it('clamps and interpolates', () => {
    expect(clamp01(-2)).toBe(0);
    expect(clamp01(0.4)).toBe(0.4);
    expect(clamp01(3)).toBe(1);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(progress(5, 0, 10)).toBe(0.5);
    expect(progress(-5, 0, 10)).toBe(0);
    expect(progress(50, 0, 10)).toBe(1);
  });

  it('handles an empty range without dividing by zero', () => {
    expect(progress(9, 10, 10)).toBe(0);
    expect(progress(10, 10, 10)).toBe(1);
  });

  it('measures a top edge crossing 80% → 50% of the viewport', () => {
    expect(topProgress(900, 1000, 0.8, 0.5)).toBe(0);
    expect(topProgress(800, 1000, 0.8, 0.5)).toBe(0);
    expect(topProgress(650, 1000, 0.8, 0.5)).toBeCloseTo(0.5);
    expect(topProgress(500, 1000, 0.8, 0.5)).toBe(1);
    expect(topProgress(-100, 1000, 0.8, 0.5)).toBe(1);
  });
});

describe('parallax', () => {
  it('lags by (1 − speed) of the distance scrolled through the hero', () => {
    expect(parallaxOffset(0, 800, 0.75)).toBe(0);
    expect(parallaxOffset(400, 800, 0.75)).toBe(100);
    expect(parallaxOffset(400, 800, 0.45)).toBeCloseTo(220);
  });

  it('stops once the hero bottom reaches the viewport top', () => {
    expect(parallaxOffset(5000, 800, 0.75)).toBe(200);
    expect(parallaxOffset(-50, 800, 0.75)).toBe(0);
  });
});

describe('traveller', () => {
  const base = { viewport: 900, heroTop: 0, heroHeight: 1000, chatTop: 1500 };

  it('runs from hero 40% scrolled to the chat 30% in view', () => {
    // start = 400, end = 1500 − 630 = 870
    expect(travellerProgress({ ...base, scrollY: 0 })).toBe(0);
    expect(travellerProgress({ ...base, scrollY: 400 })).toBe(0);
    expect(travellerProgress({ ...base, scrollY: 635 })).toBeCloseTo(0.5);
    expect(travellerProgress({ ...base, scrollY: 870 })).toBe(1);
    expect(travellerProgress({ ...base, scrollY: 3000 })).toBe(1);
  });

  it('never produces an inverted range when the chat is close to the hero', () => {
    const p = travellerProgress({ ...base, chatTop: 600, scrollY: 400.5 });
    expect(p).toBeGreaterThanOrEqual(0);
    expect(p).toBeLessThanOrEqual(1);
  });
});

describe('word reveal', () => {
  it('turns each word from grey to ink in order', () => {
    expect(wordOpacity(0, 0, 4)).toBe(WORD_REST_OPACITY);
    expect(wordOpacity(1, 3, 4)).toBe(1);
    expect(wordOpacity(0.5, 1, 4)).toBe(1); // words 0–1 done halfway
    expect(wordOpacity(0.5, 2, 4)).toBe(WORD_REST_OPACITY); // word 2 not started
    expect(wordOpacity(0.625, 2, 4)).toBeCloseTo(lerp(WORD_REST_OPACITY, 1, 0.5));
  });

  it('reads as #CCCCC7 grey over white', () => {
    // ink #141414 (20) over white (255) at the rest opacity
    const channel = Math.round(255 - (255 - 20) * WORD_REST_OPACITY);
    expect(Math.abs(channel - 0xcc)).toBeLessThanOrEqual(3);
  });
});

describe('blink and eyes', () => {
  it('waits 4–7 s between blinks', () => {
    expect(nextBlinkDelay(() => 0)).toBe(BLINK_MIN_MS);
    expect(nextBlinkDelay(() => 0.999999)).toBe(BLINK_MAX_MS);
    for (let i = 0; i < 50; i += 1) {
      const d = nextBlinkDelay();
      expect(d).toBeGreaterThanOrEqual(BLINK_MIN_MS);
      expect(d).toBeLessThanOrEqual(BLINK_MAX_MS);
    }
  });

  it('moves pupils up to ±2 px toward the cursor', () => {
    expect(pupilOffset(0, 0)).toEqual({ x: 0, y: 0 });
    const far = pupilOffset(1000, 0);
    expect(far.x).toBeCloseTo(PUPIL_MAX_PX);
    expect(far.y).toBeCloseTo(0);
    const diag = pupilOffset(-500, -500);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(PUPIL_MAX_PX);
    expect(diag.x).toBeLessThan(0);
    expect(diag.y).toBeLessThan(0);
    const near = pupilOffset(60, 0);
    expect(near.x).toBeCloseTo(PUPIL_MAX_PX / 2);
  });
});
