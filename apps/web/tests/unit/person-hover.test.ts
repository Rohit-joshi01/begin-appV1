import { describe, expect, it } from 'vitest';
import { CARD_WIDTH, personHover, placeCard } from '~/lib/person-hover';

const view = { width: 1280, height: 800 };

describe('personHover', () => {
  it('marks a person, and nothing when there is no one', () => {
    expect(personHover('u1')).toEqual({ 'data-person-hover': 'u1' });
    expect(personHover(null)).toEqual({});
    expect(personHover(undefined)).toEqual({});
  });
});

describe('placeCard', () => {
  it('opens under the name', () => {
    expect(placeCard({ left: 200, top: 100, bottom: 120 }, view)).toEqual({
      left: 200,
      top: 128,
      maxHeight: 660,
    });
  });

  it('opens above a name near the bottom', () => {
    expect(placeCard({ left: 200, top: 700, bottom: 720 }, view)).toEqual({
      left: 200,
      bottom: 108,
      maxHeight: 680,
    });
  });

  it('stays inside the window sideways', () => {
    const at = (left: number) => placeCard({ left, top: 100, bottom: 120 }, view).left;
    expect(at(1250)).toBe(1280 - CARD_WIDTH - 12);
    expect(at(-40)).toBe(12);
  });
});
