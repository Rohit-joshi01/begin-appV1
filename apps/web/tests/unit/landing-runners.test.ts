/** @vitest-environment jsdom */
import folk from '@assets/folk/meera.svg?raw';
import { gsap } from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { grid, startDotField } from '~/features/landing/dotfield';
import {
  animate,
  BOB,
  followEyes,
  isWide,
  LEG_DEG,
  legPose,
  motion,
  reducedMotion,
  STRIDE_PX,
  stride,
} from '~/features/landing/motion';
import { rigFolk } from '~/features/landing/rig';

/** A rigged character in the document, laid out at a fixed box (jsdom has no layout). */
function character(still = false): SVGSVGElement {
  const rig = rigFolk(folk);
  const holder = document.createElement('div');
  holder.innerHTML = `<svg data-folk="" ${still ? 'data-still=""' : ''} viewBox="${rig.viewBox}">${rig.markup}</svg>`;
  document.body.append(holder);
  const svg = holder.querySelector('svg');
  if (!svg) throw new Error('no svg');
  svg.getBoundingClientRect = () => new DOMRect(100, 100, 80, 110);
  return svg;
}

const part = (el: Element, name: string) => {
  const found = el.querySelector(`[data-part="${name}"]`);
  if (!found) throw new Error(name);
  return found;
};

function setReducedMotion(reduce: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) =>
      ({
        matches: reduce && query.includes('reduce'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  });
}

function pointer(type: string, x: number, y: number, pointerType = 'mouse') {
  const e = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true });
  Object.defineProperty(e, 'pointerType', { value: pointerType });
  return e;
}

let frames: FrameRequestCallback[] = [];
const runFrames = (now: number) => {
  const due = frames;
  frames = [];
  for (const f of due) f(now);
};

beforeEach(() => {
  setReducedMotion(false);
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = [];
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  gsap.globalTimeline.clear();
  document.body.innerHTML = '';
});

describe('motion setup', () => {
  it('registers ScrollTrigger once and reports the media checks', () => {
    const first = motion();
    expect(first.ScrollTrigger).toBeDefined();
    expect(motion().gsap).toBe(first.gsap);
    expect(reducedMotion()).toBe(false);
    expect(isWide()).toBe(false);
    setReducedMotion(true);
    expect(reducedMotion()).toBe(true);
  });
});

describe('stride', () => {
  it('sets the legs and the body bob from distance, then settles', () => {
    vi.useFakeTimers();
    const svg = character();
    stride(svg, (Math.PI / 2) * STRIDE_PX);
    expect(legPose(part(svg, 'leg-l')).rotation).toBeCloseTo(LEG_DEG);
    expect(legPose(part(svg, 'leg-r')).rotation).toBeCloseTo(-LEG_DEG);
    // Turned with CSS about the hip in the drawing, not with a GSAP transform about the wrong point.
    for (const name of ['leg-l', 'leg-r']) {
      const leg = part(svg, name) as SVGElement;
      expect(leg.style.transform).toContain('rotate(');
      expect(leg.style.transformOrigin).toMatch(/^[\d.]+px [\d.]+px$/);
      expect(leg.hasAttribute('data-svg-origin')).toBe(false);
    }
    expect(Number(gsap.getProperty(part(svg, 'upper'), 'y'))).toBeCloseTo(-BOB);
    const settling = (name: string) =>
      gsap
        .getTweensOf(name.startsWith('leg') ? legPose(part(svg, name)) : part(svg, name))
        .filter((tw) => tw.duration() > 0);
    expect(settling('leg-l')).toHaveLength(0);

    vi.advanceTimersByTime(139);
    expect(settling('leg-l')).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(settling('leg-l')[0]?.vars.rotation).toBe(0);
    expect(settling('leg-l')[0]?.duration()).toBe(0.3);
    expect(settling('upper')[0]?.vars.y).toBe(0);
  });

  it('ignores a missing or unrigged element', () => {
    expect(() => {
      stride(null, 10);
      stride(document.createElement('div'), 10);
    }).not.toThrow();
  });
});

describe('eyes', () => {
  it('turns the pupils of moving characters toward a mouse, never still ones', () => {
    const live = character();
    const still = character(true);
    const stop = followEyes();
    window.dispatchEvent(pointer('pointermove', 900, 140));
    expect(frames).toHaveLength(1);
    runFrames(0);
    const tween = gsap.getTweensOf(live.querySelectorAll('[data-part="pupil"]'))[0];
    expect(Number(tween?.vars.x)).toBeGreaterThan(2);
    expect(gsap.getTweensOf(still.querySelectorAll('[data-part="pupil"]'))).toHaveLength(0);
    stop();
  });

  it('ignores touch and pen, and stops listening when the last user leaves', () => {
    character();
    const a = followEyes();
    const b = followEyes();
    window.dispatchEvent(pointer('pointermove', 900, 140, 'touch'));
    expect(frames).toHaveLength(0);
    a();
    window.dispatchEvent(pointer('pointermove', 900, 140));
    expect(frames).toHaveLength(1);
    b();
    frames = [];
    window.dispatchEvent(pointer('pointermove', 10, 10));
    expect(frames).toHaveLength(0);
  });

  it('does nothing under reduced motion', () => {
    setReducedMotion(true);
    character();
    const stop = followEyes();
    window.dispatchEvent(pointer('pointermove', 900, 140));
    expect(frames).toHaveLength(0);
    stop();
  });
});

describe('animate', () => {
  it('builds inside a context and reverts everything on cleanup', () => {
    const scope = document.createElement('div');
    scope.innerHTML = '<span class="t"></span>';
    document.body.append(scope);
    const target = scope.querySelector('.t') as HTMLElement;
    const stop = animate(scope, () => {
      gsap.set('.t', { x: 40 });
    });
    expect(Number(gsap.getProperty(target, 'x'))).toBe(40);
    stop();
    expect(target.style.transform).toBe('');
  });

  it('skips the build with no scope or under reduced motion', () => {
    const build = vi.fn();
    animate(null, build)();
    setReducedMotion(true);
    animate(document.body, build)();
    expect(build).not.toHaveBeenCalled();
  });
});

describe('dot field', () => {
  type Call = { op: string; fill?: string; alpha?: number };

  function fakeCanvas(width = 200, height = 100) {
    const calls: Call[] = [];
    const ctx = {
      globalAlpha: 1,
      fillStyle: '',
      setTransform: () => undefined,
      clearRect: () => calls.push({ op: 'clear' }),
      beginPath: () => undefined,
      arc: () => calls.push({ op: 'arc' }),
      fill() {
        calls.push({ op: 'fill', fill: this.fillStyle, alpha: this.globalAlpha });
      },
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ctx,
      getBoundingClientRect: () => new DOMRect(0, 0, width, height),
    };
    return { canvas: canvas as unknown as HTMLCanvasElement, calls };
  }

  const observers: { kind: string; cb: (e: unknown[]) => void; disconnected: boolean }[] = [];
  beforeEach(() => {
    observers.length = 0;
    for (const kind of ['ResizeObserver', 'IntersectionObserver']) {
      vi.stubGlobal(
        kind,
        class {
          entry = { kind, cb: (() => undefined) as (e: unknown[]) => void, disconnected: false };
          constructor(cb: (e: unknown[]) => void) {
            this.entry.cb = cb;
            observers.push(this.entry);
          }
          observe() {
            return undefined;
          }
          disconnect() {
            this.entry.disconnected = true;
          }
        },
      );
    }
  });

  const dots = grid(200, 100).length;
  const arcs = (calls: Call[]) => calls.filter((c) => c.op === 'arc').length;
  const observer = (kind: string) => {
    const found = observers.find((o) => o.kind === kind);
    if (!found) throw new Error(kind);
    return found;
  };

  it('draws every dot once, settled, when motion is reduced', () => {
    const { canvas, calls } = fakeCanvas();
    const stop = startDotField(canvas, true);
    expect(arcs(calls)).toBe(dots);
    expect(frames).toHaveLength(0);
    expect(calls.filter((c) => c.op === 'fill').every((c) => c.alpha === 1)).toBe(true);

    calls.length = 0;
    observer('ResizeObserver').cb([]);
    expect(arcs(calls)).toBe(dots);
    stop();
    expect(observer('ResizeObserver').disconnected).toBe(true);
  });

  it('ripples in, then lights the dot nearest the pointer in tomato', () => {
    const { canvas, calls } = fakeCanvas();
    const stop = startDotField(canvas, false);
    expect(frames).toHaveLength(1);

    // Mid-ripple: fewer than all dots are visible and it keeps animating.
    runFrames(performance.now() + 200);
    expect(arcs(calls)).toBeLessThan(dots);
    expect(frames).toHaveLength(1);

    // After the ripple, with no pointer, every dot is drawn and the loop stops.
    calls.length = 0;
    runFrames(performance.now() + 5000);
    expect(arcs(calls)).toBe(dots);
    expect(frames).toHaveLength(0);

    window.dispatchEvent(pointer('pointermove', 100, 50));
    expect(frames).toHaveLength(1);
    calls.length = 0;
    runFrames(performance.now() + 5000);
    expect(arcs(calls)).toBe(dots + 1);
    expect(calls.at(-1)?.fill).toBe('rgb(242, 92, 59)');
    expect(frames).toHaveLength(1); // dots are still easing toward the pointer

    // Leaving the page lets them ease back.
    document.documentElement.dispatchEvent(new MouseEvent('pointerleave'));
    for (let i = 0; i < 80 && frames.length; i += 1) runFrames(performance.now() + 5000);
    expect(frames).toHaveLength(0);

    // Off screen: no frames are asked for.
    observer('IntersectionObserver').cb([{ isIntersecting: false }]);
    window.dispatchEvent(pointer('pointermove', 100, 50));
    expect(frames).toHaveLength(0);

    stop();
    expect(observer('IntersectionObserver').disconnected).toBe(true);
    observer('IntersectionObserver').cb([{ isIntersecting: true }]);
    frames = [];
    window.dispatchEvent(pointer('pointermove', 100, 50));
    expect(frames).toHaveLength(0);
  });

  it('ignores a pointer far outside the field', () => {
    const { canvas, calls } = fakeCanvas();
    const stop = startDotField(canvas, false);
    runFrames(performance.now() + 5000);
    window.dispatchEvent(pointer('pointermove', 5000, 5000));
    calls.length = 0;
    runFrames(performance.now() + 5000);
    expect(calls.some((c) => c.fill === 'rgb(242, 92, 59)')).toBe(false);
    stop();
  });

  it('gives up quietly without a 2D context', () => {
    const canvas = { getContext: () => null } as unknown as HTMLCanvasElement;
    expect(() => {
      startDotField(canvas, false)();
    }).not.toThrow();
  });
});
