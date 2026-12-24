import { describe, expect, it } from 'vitest';
import { LEAD_RATE, settled, step, travelling, TRAIL_RATE } from '~/components/navigation/pill';

const today = { l: 0, r: 110 };
const people = { l: 220, r: 330 };

describe('floating nav pill', () => {
  it('moves the leading edge faster than the trailing one, so it stretches on the way', () => {
    const next = step(today, people);
    expect(next.r - today.r).toBeCloseTo((people.r - today.r) * LEAD_RATE);
    expect(next.l - today.l).toBeCloseTo((people.l - today.l) * TRAIL_RATE);
    expect(next.r - next.l).toBeGreaterThan(110);

    const back = step(people, today);
    expect(people.l - back.l).toBeCloseTo((people.l - today.l) * LEAD_RATE);
    expect(people.r - back.r).toBeCloseTo((people.r - today.r) * TRAIL_RATE);
  });

  it('arrives and closes up to the target width', () => {
    let s = today;
    let frames = 0;
    while (!settled(s, people) && frames < 200) {
      s = step(s, people);
      frames += 1;
    }
    expect(frames).toBeGreaterThan(10);
    expect(frames).toBeLessThan(60); // under a second at 60 fps
    expect(s.r - s.l).toBeCloseTo(110, 0);
  });

  it('covers the same ground in the same time at any refresh rate', () => {
    let at60 = today;
    for (let i = 0; i < 12; i += 1) at60 = step(at60, people, 1000 / 60);
    let at120 = today;
    for (let i = 0; i < 24; i += 1) at120 = step(at120, people, 1000 / 120);
    expect(at120.l).toBeCloseTo(at60.l, 6);
    expect(at120.r).toBeCloseTo(at60.r, 6);
  });

  it('says when it is travelling and when it is home', () => {
    expect(travelling(today, people)).toBe(true);
    expect(travelling({ l: 214, r: 326 }, people)).toBe(false);
    expect(settled({ l: 219.8, r: 330.3 }, people)).toBe(true);
    expect(settled({ l: 219, r: 330 }, people)).toBe(false);
  });
});
