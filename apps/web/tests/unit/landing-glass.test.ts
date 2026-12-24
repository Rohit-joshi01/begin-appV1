import { describe, expect, it } from 'vitest';
import { lensMap, lightAngle, NEUTRAL, squash } from '~/features/landing/glass';

/** Displacement at (x, y) as signed -1…1 values, as feDisplacementMap reads the map. */
function at(map: Uint8ClampedArray, w: number, x: number, y: number) {
  const i = (y * w + x) * 4;
  return {
    dx: ((map[i] ?? NEUTRAL) - NEUTRAL) / 127,
    dy: ((map[i + 1] ?? NEUTRAL) - NEUTRAL) / 127,
    b: map[i + 2],
    a: map[i + 3],
  };
}

describe('glass lens map', () => {
  const w = 200;
  const h = 48;
  const map = lensMap(w, h, 24, 14);

  it('is one opaque RGBA pixel per point, blue neutral', () => {
    expect(map).toHaveLength(w * h * 4);
    for (let i = 0; i < map.length; i += 4) {
      expect(map[i + 2]).toBe(NEUTRAL);
      expect(map[i + 3]).toBe(255);
    }
  });

  it('leaves the middle of the glass alone', () => {
    expect(at(map, w, 100, 24)).toMatchObject({ dx: 0, dy: 0 });
  });

  it('pulls from further inside along the top and bottom rims, strongest at the edge', () => {
    const top = at(map, w, 100, 0);
    const nearTop = at(map, w, 100, 8);
    expect(top.dx).toBe(0);
    expect(top.dy).toBeGreaterThan(0.8); // sample below: toward the middle
    expect(nearTop.dy).toBeGreaterThan(0);
    expect(nearTop.dy).toBeLessThan(top.dy);
    expect(at(map, w, 100, h - 1).dy).toBeLessThan(-0.8); // sample above
  });

  it('pulls inward and diagonally around the rounded ends, and mirrors left to right', () => {
    const left = at(map, w, 1, 24);
    expect(left.dx).toBeGreaterThan(0.6);
    expect(Math.abs(left.dy)).toBeLessThan(0.1);
    const right = at(map, w, w - 2, 24);
    expect(right.dx).toBeCloseTo(-left.dx, 1);
    const corner = at(map, w, 8, 6);
    expect(corner.dx).toBeGreaterThan(0);
    expect(corner.dy).toBeGreaterThan(0);
  });

  it('leaves the area outside the rounded corners alone', () => {
    expect(at(map, w, 0, 0)).toMatchObject({ dx: 0, dy: 0 });
    expect(at(map, w, w - 1, h - 1)).toMatchObject({ dx: 0, dy: 0 });
  });

  it('clamps a corner radius larger than the shape', () => {
    const square = lensMap(10, 10, 99, 3);
    expect(at(square, 10, 5, 5)).toMatchObject({ dx: 0, dy: 0 });
    expect(at(square, 10, 0, 0)).toMatchObject({ dx: 0, dy: 0 });
  });
});

describe('droplet squash', () => {
  it('stays round at rest or while forming', () => {
    expect(squash(88, 88)).toBe(1);
    expect(squash(10, 88)).toBe(1);
    expect(squash(50, 0)).toBe(1);
  });

  it('thins as it stretches, but never past 0.72', () => {
    expect(squash(150, 88)).toBeCloseTo(Math.sqrt(88 / 150));
    expect(squash(120, 88)).toBeGreaterThan(squash(150, 88));
    expect(squash(10_000, 88)).toBe(0.72);
  });
});

describe('rim light', () => {
  it('turns the bright edge toward the cursor', () => {
    expect(lightAngle(0, -100)).toBeCloseTo(180); // above: gradient runs down from the top
    expect(lightAngle(0, 100)).toBeCloseTo(0); // below: runs up from the bottom
    expect(lightAngle(100, 0)).toBeCloseTo(270); // right: runs left from the right
    expect(lightAngle(-100, 0)).toBeCloseTo(90); // left: runs right from the left
    expect(lightAngle(0, 0)).toBe(180);
  });
});
