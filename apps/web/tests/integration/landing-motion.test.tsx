/**
 * @vitest-environment jsdom
 */
import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EASE, IDLE_MS, lerp } from '~/features/landing/motion';
import { DESKTOP, motionAllowed, useLandingMotion } from '~/features/landing/useLandingMotion';

/*
 * The runtime behind the landing motion spec, driven in jsdom. jsdom has no layout, so the
 * geometry each moment reads (rects and offsets) is supplied per element, and the media query,
 * observers and animation frames are controllable fakes. Real browsers are covered by the
 * Playwright landing spec.
 */

interface Box {
  top: number;
  left?: number;
  width?: number;
  height: number;
}

const rects = new Map<string, Box>();
let reduced = false;
let desktop = true;
const mediaListeners = new Set<() => void>();
let visibility: DocumentVisibilityState = 'visible';

interface FakeIO {
  callback: IntersectionObserverCallback;
  options: IntersectionObserverInit | undefined;
  observed: Element[];
  unobserved: Element[];
  disconnected: boolean;
  instance: IntersectionObserver;
}
const ios: FakeIO[] = [];
let resizeCallback: (() => void) | null = null;

const originals = {
  rect: Object.getOwnPropertyDescriptor(Element.prototype, 'getBoundingClientRect'),
  matchMedia: Object.getOwnPropertyDescriptor(window, 'matchMedia'),
};

function restore(target: object, key: string, desc: PropertyDescriptor | undefined) {
  if (desc) Object.defineProperty(target, key, desc);
  else Reflect.deleteProperty(target, key);
}

/** jsdom has no layout: offsetParent is the travel container for elements given offsets. */
function travelParent(this: HTMLElement): Element | null {
  return this.dataset.ox === undefined ? null : this.closest('[data-travel]');
}

function boxFor(el: Element): DOMRect {
  const b = rects.get(el.getAttribute('data-testid') ?? '') ?? { top: 0, height: 0, width: 0 };
  const left = b.left ?? 0;
  const width = b.width ?? 100;
  return {
    top: b.top,
    left,
    width,
    height: b.height,
    bottom: b.top + b.height,
    right: left + width,
    x: left,
    y: b.top,
    toJSON: () => ({}),
  };
}

function offset(name: string) {
  return function (this: HTMLElement) {
    return Number(this.dataset[name] ?? 0);
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
    window.setTimeout(() => {
      cb(0);
    }, 16),
  );
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    window.clearTimeout(id);
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private io: FakeIO;
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        this.io = {
          callback,
          options,
          observed: [],
          unobserved: [],
          disconnected: false,
          instance: this as unknown as IntersectionObserver,
        };
        ios.push(this.io);
      }
      observe(el: Element) {
        this.io.observed.push(el);
      }
      unobserve(el: Element) {
        this.io.unobserved.push(el);
      }
      disconnect() {
        this.io.disconnected = true;
      }
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        resizeCallback = cb;
      }
      observe() {}
      disconnect() {
        resizeCallback = null;
      }
    },
  );
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      get matches() {
        return query === DESKTOP ? desktop : !reduced;
      },
      media: query,
      addEventListener: (_: string, fn: () => void) => mediaListeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => mediaListeners.delete(fn),
    }),
  });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
  Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 });
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  });
  Element.prototype.getBoundingClientRect = function (this: Element) {
    return boxFor(this);
  };
  for (const [prop, key] of [
    ['offsetLeft', 'ox'],
    ['offsetTop', 'oy'],
    ['offsetWidth', 'ow'],
    ['offsetHeight', 'oh'],
  ] as const) {
    Object.defineProperty(HTMLElement.prototype, prop, { configurable: true, get: offset(key) });
  }
  Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
    configurable: true,
    get: travelParent,
  });
  vi.spyOn(Math, 'random').mockReturnValue(0);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  restore(Element.prototype, 'getBoundingClientRect', originals.rect);
  restore(window, 'matchMedia', originals.matchMedia);
  for (const prop of ['offsetLeft', 'offsetTop', 'offsetWidth', 'offsetHeight', 'offsetParent']) {
    Reflect.deleteProperty(HTMLElement.prototype, prop);
  }
  rects.clear();
  mediaListeners.clear();
  ios.length = 0;
  resizeCallback = null;
  reduced = false;
  desktop = true;
  visibility = 'visible';
});

function Page({ travel = true }: { travel?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLandingMotion(ref);
  return (
    <div ref={ref} data-testid="root">
      <div data-travel="">
        <section data-hero="" data-testid="hero" data-oh="1000">
          <div data-parallax="0.75" data-testid="parallax" />
          {travel ? (
            <div data-travel-home="" data-ox="100" data-oy="500" data-ow="380" data-oh="112">
              <div data-travel-mover="" data-testid="mover">
                <div data-travel-pill="" data-testid="pill">
                  <div data-travel-content="" data-testid="content" />
                </div>
                <div data-travel-ring="" data-testid="ring" />
              </div>
            </div>
          ) : null}
          <svg data-character="" data-testid="char" />
          <svg data-character="" data-testid="offscreen" />
        </section>
        <div data-chat="" data-testid="chat">
          <div data-travel-target="" data-ox="300" data-oy="1200" data-ow="520" data-oh="112" />
        </div>
      </div>
      <h2 data-words="" data-testid="heading">
        <span data-word="" data-testid="w0">
          One
        </span>{' '}
        <span data-word="" data-testid="w1">
          two
        </span>
      </h2>
      <div data-reveal="" data-at="0.8" data-testid="reveal-a" />
      <div data-reveal="" data-at="0.8" data-testid="reveal-b" />
      <div data-reveal="" data-testid="reveal-c" />
      <div data-rail="" data-testid="rail">
        <div data-rail-fill="" data-testid="fill" />
        <span data-rail-dot="" data-testid="dot1" />
        <span data-rail-dot="" data-testid="dot2" />
      </div>
      <div data-grow="" data-testid="grow">
        <div data-grow-target="" data-testid="card" />
      </div>
      <div data-grow="" />
    </div>
  );
}

const el = (id: string) => screen.getByTestId(id);

/** Lay the page out as if scrolled 600 px into a 1000 px viewport. */
function layout() {
  window.scrollY = 600;
  rects.set('hero', { top: -600, height: 1000 });
  rects.set('chat', { top: 900, height: 400 }); // document top 1500
  rects.set('heading', { top: 650, height: 80 });
  rects.set('rail', { top: 0, height: 1000 });
  rects.set('dot1', { top: 200, height: 20 });
  rects.set('dot2', { top: 800, height: 20 });
  rects.set('grow', { top: 800, height: 600 });
  rects.set('char', { top: 400, left: 500, width: 120, height: 120 });
  rects.set('offscreen', { top: 3000, left: 0, width: 120, height: 120 });
}

function scroll() {
  act(() => {
    window.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(16);
  });
}

function pointer(type: string, target: EventTarget, x: number, y: number, kind = 'mouse') {
  const e = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true });
  Object.defineProperty(e, 'pointerType', { value: kind });
  act(() => {
    target.dispatchEvent(e);
    vi.advanceTimersByTime(16);
  });
}

describe('landing motion runtime', () => {
  it('reports whether motion is allowed', () => {
    expect(motionAllowed()).toBe(true);
    reduced = true;
    expect(motionAllowed()).toBe(false);
  });

  it('does nothing under reduced motion: the page stays in its end state', () => {
    reduced = true;
    layout();
    render(<Page />);
    scroll();
    expect(el('root').dataset.motion).toBeUndefined();
    expect(el('parallax').getAttribute('style')).toBeNull();
    expect(el('w1').getAttribute('style')).toBeNull();
    expect(el('mover').getAttribute('style')).toBeNull();
    expect(ios).toHaveLength(0);
  });

  it('reveals elements once their top passes data-at, sharing one observer per threshold', () => {
    render(<Page />);
    expect(el('root').dataset.motion).toBe('on');
    expect(ios).toHaveLength(2);
    const [at80, atDefault] = ios;
    expect(at80?.options?.rootMargin).toBe('0px 0px -20% 0px');
    expect(atDefault?.options?.rootMargin).toBe('0px 0px -15% 0px');
    expect(at80?.observed).toEqual([el('reveal-a'), el('reveal-b')]);

    const entry = (target: Element, isIntersecting: boolean, top: number) =>
      ({
        target,
        isIntersecting,
        boundingClientRect: { top },
      }) as unknown as IntersectionObserverEntry;
    act(() => {
      at80?.callback(
        [entry(el('reveal-a'), true, 700), entry(el('reveal-b'), false, 1200)],
        at80.instance,
      );
      // Already above the viewport (a jump link or a restored scroll): shown, never left hidden.
      atDefault?.callback([entry(el('reveal-c'), false, -400)], atDefault.instance);
    });
    expect(el('reveal-a').dataset.in).toBe('');
    expect(el('reveal-b').dataset.in).toBeUndefined();
    expect(el('reveal-c').dataset.in).toBe('');
    expect(at80?.unobserved).toEqual([el('reveal-a')]);
  });

  it('scrubs parallax, words, rail, card growth and the traveller from scroll position', () => {
    render(<Page />);
    layout();
    scroll();

    // #14 hero copy at 0.75× scroll speed: 600 px scrolled → 150 px behind.
    expect(el('parallax').style.transform).toBe('translate3d(0px, 150px, 0px)');

    // #19 heading halfway between 80% and 50%: first word ink, second still grey.
    expect(Number(el('w0').style.opacity)).toBe(1);
    expect(Number(el('w1').style.opacity)).toBe(0.22);

    // #20/#21 rail: 60% line has crossed 600 of 1000 px; only the first dot is reached.
    expect(el('fill').style.transform).toBe('scaleY(0.6)');
    expect(el('dot1').dataset.on).toBe('');
    expect(el('dot2').dataset.on).toBeUndefined();

    // #28 card top halfway from 100% to 60%.
    const p = EASE.out(0.5);
    expect(el('card').style.transform).toBe(
      `translate3d(0px, ${Number(lerp(40, 0, p).toFixed(1))}px, 0px) scale(${Number(lerp(1040 / 1120, 1, p).toFixed(4))})`,
    );

    // #16 traveller: range 400 → 800, scrolled 600 → halfway; centres 270, 700 apart.
    expect(el('mover').style.transform).toBe('translate3d(135px, 350px, 0px)');
    expect(Number(el('pill').style.opacity)).toBe(1);
    expect(Number(el('content').style.opacity)).toBe(0);
    expect(Number(el('ring').style.opacity)).toBe(0.125);
    expect(el('ring').style.width).toBe('520px');
    expect(el('ring').style.marginLeft).toBe('-260px');
    expect(el('root').querySelector('[data-travel]')?.getAttribute('data-travelled')).toBe('no');

    // Past the end: the ring is fully drawn around the ask and the pill is gone.
    window.scrollY = 900;
    rects.set('hero', { top: -900, height: 1000 });
    rects.set('chat', { top: 600, height: 400 });
    scroll();
    expect(el('mover').style.transform).toBe('translate3d(270px, 700px, 0px)');
    expect(Number(el('pill').style.opacity)).toBe(0);
    expect(Number(el('ring').style.opacity)).toBe(1);
    expect(el('ring').style.transform).toBe('scale(1)');
    expect(el('root').querySelector('[data-travel]')?.getAttribute('data-travelled')).toBe('yes');
    expect(el('root').dataset.scrolled).toBe('');
  });

  it('re-measures on resize and when the page settles', () => {
    render(<Page />);
    layout();
    const target = el('chat').firstElementChild as HTMLElement;
    target.dataset.ow = '600';
    act(() => {
      window.dispatchEvent(new Event('resize'));
      vi.advanceTimersByTime(16);
    });
    expect(el('ring').style.width).toBe('600px');
    target.dataset.ow = '640';
    act(() => {
      resizeCallback?.();
      vi.advanceTimersByTime(16);
    });
    expect(el('ring').style.width).toBe('640px');
  });

  it('skips the traveller when its parts are missing', () => {
    render(<Page travel={false} />);
    layout();
    scroll();
    expect(el('root').querySelector('[data-travel]')?.hasAttribute('data-travelled')).toBe(false);
    expect(el('parallax').style.transform).toBe('translate3d(0px, 150px, 0px)');
  });

  it('pauses loops after 5 s without interaction and while the tab is hidden', () => {
    render(<Page />);
    const root = el('root');
    act(() => {
      vi.advanceTimersByTime(IDLE_MS - 1);
    });
    expect(root.dataset.paused).toBeUndefined();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(root.dataset.paused).toBe('idle');

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown'));
    });
    expect(root.dataset.paused).toBeUndefined();

    visibility = 'hidden';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('touchstart')); // interaction does not resume a hidden tab
    });
    expect(root.dataset.paused).toBe('hidden');

    visibility = 'visible';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(root.dataset.paused).toBeUndefined();
  });

  it('blinks one on-screen character at a time, and not while paused', () => {
    render(<Page />);
    layout();
    // Math.random → 0: the first blink comes after 4 s and picks the first visible character.
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(el('char').dataset.blink).toBe('');
    expect(el('offscreen').dataset.blink).toBeUndefined();
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(el('char').dataset.blink).toBeUndefined();

    // Idle at 5 s: the 8 s blink is skipped.
    act(() => {
      vi.advanceTimersByTime(3850);
    });
    expect(el('root').dataset.paused).toBe('idle');
    expect(el('char').dataset.blink).toBeUndefined();
  });

  it('turns pupils toward a mouse cursor and leans a hovered character toward it', () => {
    render(<Page />);
    layout();
    const char = el('char');

    pointer('pointermove', window, 0, 0, 'touch');
    expect(char.style.getPropertyValue('--px')).toBe('');

    pointer('pointermove', window, 0, 0);
    const px = Number.parseFloat(char.style.getPropertyValue('--px'));
    const py = Number.parseFloat(char.style.getPropertyValue('--py'));
    expect(px).toBeLessThan(0);
    expect(py).toBeLessThan(0);
    expect(Math.hypot(px, py)).toBeLessThanOrEqual(2.01);
    expect(el('offscreen').style.getPropertyValue('--px')).toBe('');

    pointer('pointerover', char, 510, 450);
    expect(char.style.getPropertyValue('--tilt')).toBe('-3deg');
    pointer('pointerover', char, 610, 450);
    expect(char.style.getPropertyValue('--tilt')).toBe('3deg');
    pointer('pointerover', el('heading'), 0, 0);
    expect(char.style.getPropertyValue('--tilt')).toBe('3deg');
  });

  it('turns parallax and cursor effects off on phones and touch screens', () => {
    desktop = false;
    render(<Page />);
    layout();
    scroll();
    // The hero scrolls as one piece; the traveller and other scrubbed moments still run.
    expect(el('parallax').style.transform).toBe('');
    expect(el('mover').style.transform).toBe('translate3d(135px, 350px, 0px)');
    pointer('pointermove', window, 0, 0);
    expect(el('char').style.getPropertyValue('--px')).toBe('');
    pointer('pointerover', el('char'), 510, 450);
    expect(el('char').style.getPropertyValue('--tilt')).toBe('');
    pointer('pointerover', el('char'), 510, 450, 'touch');
    expect(el('char').style.getPropertyValue('--tilt')).toBe('');
  });

  it('plays reveals once: scrolling back up does not hide or replay them', () => {
    render(<Page />);
    const [at80] = ios;
    const entry = (isIntersecting: boolean, top: number) =>
      ({
        target: el('reveal-a'),
        isIntersecting,
        boundingClientRect: { top },
      }) as unknown as IntersectionObserverEntry;
    act(() => {
      at80?.callback([entry(true, 700)], at80.instance);
    });
    expect(el('reveal-a').dataset.in).toBe('');
    expect(at80?.unobserved).toContain(el('reveal-a'));
    act(() => {
      at80?.callback([entry(false, 1400)], at80.instance);
    });
    expect(el('reveal-a').dataset.in).toBe('');
  });

  it('returns everything to the end state when reduced motion is switched on', () => {
    render(<Page />);
    layout();
    scroll();
    expect(el('mover').getAttribute('style')).not.toBeNull();

    reduced = true;
    act(() => {
      mediaListeners.forEach((fn) => {
        fn();
      });
    });
    const root = el('root');
    expect(root.dataset.motion).toBeUndefined();
    expect(root.dataset.paused).toBeUndefined();
    for (const id of ['parallax', 'w0', 'w1', 'fill', 'card', 'mover', 'pill', 'content', 'ring']) {
      expect(el(id).getAttribute('style')).toBeNull();
    }
    expect(ios.every((io) => io.disconnected)).toBe(true);

    // Nothing keeps running afterwards.
    window.scrollY = 50;
    scroll();
    expect(el('parallax').getAttribute('style')).toBeNull();
  });

  it('cleans up on unmount', () => {
    const { unmount } = render(<Page />);
    expect(mediaListeners.size).toBe(2); // reduced motion + desktop
    unmount();
    expect(mediaListeners.size).toBe(0);
    expect(resizeCallback).toBeNull();
  });
});
