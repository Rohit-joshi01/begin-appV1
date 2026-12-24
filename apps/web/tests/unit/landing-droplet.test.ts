/** @vitest-environment jsdom */
import { gsap } from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDroplet, nearestLink } from '~/features/landing/droplet';

/** Four 104 px links side by side, as in the nav (jsdom has no layout, so offsets are set here). */
function nav() {
  const area = document.createElement('div');
  const el = document.createElement('span');
  area.append(el);
  ['a', 'b', 'c', 'd'].forEach((id, i) => {
    const link = document.createElement('a');
    link.dataset.section = id;
    Object.defineProperty(link, 'offsetLeft', { value: i * 104 });
    Object.defineProperty(link, 'offsetWidth', { value: 104 });
    area.append(link);
  });
  Object.defineProperty(area, 'offsetWidth', { value: 416 });
  area.getBoundingClientRect = () => new DOMRect(500, 0, 416, 48);
  document.body.append(area);
  return { area, el, drop: createDroplet(el, area, 8) };
}

/** Jump every running tween to its end, as if the animation had played out. */
function finish() {
  for (const t of gsap.globalTimeline.getChildren()) t.progress(1);
}

/** The droplet's left edge and width as painted. */
function painted(el: HTMLElement) {
  return {
    left: Number(/translateX\(([-\d.]+)px\)/.exec(el.style.transform)?.[1]),
    width: Number.parseFloat(el.style.width),
  };
}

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

beforeEach(() => {
  setReducedMotion(false);
});

afterEach(() => {
  vi.useRealTimers();
  gsap.globalTimeline.clear();
  document.body.innerHTML = '';
});

describe('nearest link', () => {
  it('picks the link whose centre is closest', () => {
    const links = [{ cx: 52 }, { cx: 156 }, { cx: 260 }];
    expect(nearestLink(links, 140)).toBe(links[1]);
    expect(nearestLink(links, -50)).toBe(links[0]);
    expect(nearestLink([], 10)).toBeNull();
  });
});

describe('droplet', () => {
  it('forms under the first link it is sent to, sitting inside it', () => {
    const { el, drop } = nav();
    drop.slideTo('b');
    expect(el.dataset.on).toBe('true');
    finish();
    expect(painted(el)).toEqual({ left: 112, width: 88 });
  });

  it('slides from where it is to the next link, stretching on the way', () => {
    const { el, drop } = nav();
    drop.slideTo('a');
    finish();
    drop.slideTo('d');
    // Shortly into the slide it is wider than at rest and between the two links.
    for (const tw of gsap.globalTimeline.getChildren()) tw.progress(0.25);
    const mid = painted(el);
    expect(mid.width).toBeGreaterThan(88);
    expect(mid.left).toBeGreaterThan(8);
    expect(mid.left).toBeLessThan(320);
    finish();
    expect(painted(el)).toEqual({ left: 320, width: 88 });
  });

  it('fades out in place for no link, then slides back from there', () => {
    const { el, drop } = nav();
    drop.slideTo('c');
    finish();
    drop.slideTo(null);
    expect(el.dataset.on).toBe('false');
    expect(painted(el).left).toBe(216);
    drop.slideTo('missing');
    expect(el.dataset.on).toBe('false');
  });

  it('follows the mouse, then settles on the nearest link when it rests', () => {
    vi.useFakeTimers();
    const { el, drop } = nav();
    // First contact forms the droplet under the link nearest the mouse.
    expect(drop.follow(500 + 300)).toBe(true);
    finish();
    expect(painted(el).left).toBe(216);

    // Gliding: it tracks the mouse between links, stretched.
    expect(drop.follow(500 + 250)).toBe(true);
    finish();
    const gliding = painted(el);
    expect(gliding.left + gliding.width / 2).toBe(250);
    expect(gliding.width).toBeGreaterThan(88);

    // The mouse rests: it settles onto the nearest link.
    vi.advanceTimersByTime(140);
    finish();
    expect(painted(el)).toEqual({ left: 216, width: 88 });
  });

  it('stays inside the links when the mouse runs past the ends', () => {
    const { el, drop } = nav();
    drop.slideTo('a');
    finish();
    drop.follow(0);
    finish();
    const p = painted(el);
    expect(p.left + p.width / 2).toBe(52);
  });

  it('swells while pressed and springs back', () => {
    const { el, drop } = nav();
    drop.press(true); // nothing to press before it exists
    expect(el.style.transform).toBe('');
    drop.slideTo('a');
    finish();
    drop.press(true);
    finish();
    expect(el.style.transform).toContain('scale(1.08, 1.16)');
    drop.press(false);
    finish();
    expect(el.style.transform).toMatch(/scale\(1(, 1)?\)$/);
  });

  it('jumps straight there and does not track the mouse under reduced motion', () => {
    setReducedMotion(true);
    const { el, drop } = nav();
    drop.slideTo('c');
    expect(painted(el)).toEqual({ left: 216, width: 88 });
    expect(drop.follow(600)).toBe(false);
    drop.press(true);
    expect(el.style.transform).toMatch(/scale\(1(, 1)?\)$/);
  });

  it('stops its settle timer and tweens', () => {
    vi.useFakeTimers();
    const { el, drop } = nav();
    drop.slideTo('a');
    finish();
    drop.follow(500 + 200);
    drop.stop();
    vi.advanceTimersByTime(500);
    expect(gsap.globalTimeline.getChildren()).toHaveLength(0);
    expect(painted(el).left).toBe(8);
  });
});
