import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { dropPosition } from '~/features/landing/CampusBoard';
import {
  CAST,
  EVERYONE,
  nameOf,
  PICKABLE,
  SEATED,
  seatLabel,
  teammatesFor,
} from '~/features/landing/cast';
import { GIVE_ASKS, GIVE_HOURS, GIVE_SKILLS } from '~/features/landing/content';
import { GAP, grid, influence, REACH, RIPPLE_S, rippleAlpha } from '~/features/landing/dotfield';
import { closestAsks, giveSentence, giveShort, skillFor } from '~/features/landing/match';
import { BOB, gait, LEG_DEG, PUPIL_REACH, pupilToward, STRIDE_PX } from '~/features/landing/motion';
import { tableMarkup } from '~/features/landing/PullUpChair';
import { boxOf, children, innerOf, layerScene, rigFolk, stripIds } from '~/features/landing/rig';
import { arcPath, arrowHead, lineup } from '~/features/landing/TeamAssembles';
import { nearestStop } from '~/features/landing/WalkCampus';

const assets = fileURLToPath(new URL('../../../../assest/', import.meta.url));
const read = (path: string) => readFileSync(assets + path, 'utf8');
const count = (markup: string, needle: string) => markup.split(needle).length - 1;

describe('character rig', () => {
  const files = readdirSync(assets + 'folk').filter((f) => f.endsWith('.svg'));

  it('finds a drawing for every cast member', () => {
    expect(files.map((f) => f.replace('.svg', '')).sort()).toEqual([...EVERYONE].sort());
  });

  it.each(files)('rigs %s into legs, upper body, eyes and pupils with no ids left', (file) => {
    const rig = rigFolk(read(`folk/${file}`));
    expect(count(rig.markup, 'data-part="leg-l"')).toBe(1);
    expect(count(rig.markup, 'data-part="leg-r"')).toBe(1);
    expect(count(rig.markup, 'data-part="upper"')).toBe(1);
    expect(count(rig.markup, 'data-part="eye"')).toBe(2);
    expect(count(rig.markup, 'data-part="pupil"')).toBe(2);
    expect(rig.markup).not.toMatch(/\sid="/);
    expect(rig.width).toBeGreaterThan(0);
    expect(rig.height).toBeGreaterThan(0);

    // Legs rotate from the hip: the first point of each leg path.
    expect(rig.markup).toMatch(
      /data-part="leg-l" style="transform-box:view-box;transform-origin:[\d.]+px [\d.]+px"/,
    );

    // The face crop is a square that sits inside the drawing.
    const [x, y, w, h] = rig.faceBox.split(' ').map(Number) as [number, number, number, number];
    expect(w).toBe(h);
    expect(w).toBeGreaterThanOrEqual(64);
    expect(x + w / 2).toBeGreaterThan(0);
    expect(x + w / 2).toBeLessThan(rig.width);
    expect(y + h / 2).toBeLessThan(rig.height);
  });

  it('refuses drawings without the expected layers', () => {
    expect(() =>
      rigFolk('<svg viewBox="0 0 10 10"><g id="x"><path id="Vector_2" d="M0 0"/></g></svg>'),
    ).toThrow('Missing layer Vector');
    expect(() => rigFolk('<svg width="10"></svg>')).toThrow('No viewBox');
    expect(() => rigFolk('<svg viewBox="0 0 1 1"></svg>')).toThrow('Empty drawing');
    expect(() =>
      rigFolk('<svg viewBox="0 0 1 1"><g><path id="Vector" d="M0 0 L1 1"/></g></svg>'),
    ).toThrow('Legs are not two subpaths');
  });

  it('splits markup into direct children, keeping nested groups whole', () => {
    const parts = children('<path id="a" d="M0 0"/><g id="b"><g><circle r="1"/></g></g><rect/>');
    expect(parts.map((p) => p.id)).toEqual(['a', 'b', null]);
    expect(parts[1]?.markup).toBe('<g id="b"><g><circle r="1"/></g></g>');
  });

  it('reads the inside of a group by id and strips ids', () => {
    const svg = '<svg viewBox="0 0 1 1"><g id="outer"><g id="inner"><path/></g></g></svg>';
    expect(innerOf(svg, 'outer')).toBe('<g id="inner"><path/></g>');
    expect(innerOf(svg)).toBe('<g id="outer"><g id="inner"><path/></g></g>');
    expect(() => innerOf(svg, 'missing')).toThrow('No element missing');
    expect(() => innerOf('<svg><g id="x"><path/>', 'x')).toThrow('Unclosed g');
    expect(stripIds('<g id="a"><path id="b"/></g>')).toBe('<g><path/></g>');
  });
});

describe('scene boxes', () => {
  it('measures absolute paths, circles, ellipses and rects', () => {
    expect(boxOf('<path d="M10 20 H30 V40 L5 25 C 0 0 1 1 2 2 Z"/>')).toEqual({
      x: 0,
      y: 0,
      width: 30,
      height: 40,
    });
    expect(
      boxOf('<circle cx="10" cy="10" r="5"/><ellipse cx="30" cy="10" rx="2" ry="4"/>'),
    ).toEqual({ x: 5, y: 5, width: 27, height: 10 });
    expect(boxOf('<rect x="1" y="2" width="3" height="4"/>')).toEqual({
      x: 1,
      y: 2,
      width: 3,
      height: 4,
    });
  });

  it('rejects relative paths and empty markup', () => {
    expect(() => boxOf('<path d="m0 0 l1 1"/>')).toThrow('Relative path command m');
    expect(() => boxOf('<g></g>')).toThrow('Nothing to measure');
  });

  it('turns the round table layers into data-layer slugs', () => {
    const scene = layerScene(read('places/round-table.svg'), 'Round table');
    expect(scene.viewBox).toBe('0 0 431 300');
    expect(scene.layers.map((l) => l.id)).toEqual([
      'folk-meera',
      'folk-dev',
      'folk-sana',
      'folk-kabir',
      'folk-nisha',
      'table',
      'empty-chair',
      'seat-tag',
      'folk-you',
    ]);
    for (const layer of scene.layers) expect(layer.markup).not.toMatch(/\sid="/);
    const chair = boxOf(scene.layers.find((l) => l.id === 'empty-chair')?.markup ?? '');
    expect(chair.x).toBeCloseTo(342, 0);
    expect(chair.width).toBeCloseTo(76, 0);
  });

  it('keeps the empty chair apart and seats Isha in place of a picked seated character', () => {
    const plain = tableMarkup('you');
    expect(plain.chair).toContain('data-layer="empty-chair"');
    expect(plain.back).not.toContain('data-layer="empty-chair"');
    expect(plain.back).not.toContain('data-layer="folk-you"');
    expect(plain.back).not.toContain('data-layer="seat-tag"');
    expect(plain.back).toContain('data-layer="folk-kabir"');

    const kabir = tableMarkup('kabir');
    expect(kabir.back).not.toContain('data-layer="folk-kabir"');
    expect(kabir.back).toMatch(/<svg x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+"/);
    expect(kabir.back).toContain('data-part="leg-l"');

    // Someone who is not at the table changes nothing.
    expect(tableMarkup('farhan').back).toBe(plain.back);
  });
});

describe('cast', () => {
  it('names people and seats', () => {
    expect(nameOf('meera')).toBe('Meera');
    expect(seatLabel('you')).toBe('Your seat');
    expect(seatLabel('dev')).toBe("Dev's seat");
  });

  it('offers six pickable faces, all real cast members', () => {
    expect(PICKABLE).toHaveLength(6);
    for (const who of [...PICKABLE, ...SEATED]) expect(CAST[who]).toBeDefined();
  });

  it.each(EVERYONE)('gives %s three distinct teammates who are never themselves', (who) => {
    const mates = teammatesFor(who);
    expect(new Set(mates).size).toBe(3);
    expect(mates).not.toContain(who);
  });

  it('puts you second in the team lineup, teammates around you', () => {
    const line = lineup('kabir');
    expect(line.map((p) => p.who)).toEqual(['meera', 'kabir', 'sana', 'dev']);
    expect(line[1]?.you).toBe(true);
    expect(line.map((p) => p.spot)).toEqual([...line.map((p) => p.spot)].sort());
  });
});

describe('matchmaker', () => {
  it.each(GIVE_SKILLS)('returns up to three %s asks, closest hours first', (skill) => {
    for (const hours of GIVE_HOURS) {
      const asks = closestAsks(skill, hours);
      expect(asks.length).toBeGreaterThan(0);
      expect(asks.length).toBeLessThanOrEqual(3);
      const gaps = asks.map((a) => Math.abs(a.hours - hours));
      expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
      for (const ask of asks) expect(GIVE_ASKS[skill]).toContain(ask);
    }
  });

  it('keeps the original order between asks the same distance away', () => {
    const all = closestAsks('Code', 4, 99);
    const ties = all.filter((a) => Math.abs(a.hours - 4) === Math.abs((all[0]?.hours ?? 0) - 4));
    const original = GIVE_ASKS.Code.filter((a) => ties.includes(a));
    expect(ties).toEqual(original);
  });

  it('writes the sentence and the short form', () => {
    expect(giveSentence('Design', 4)).toBe('I can design for 4 hours a week.');
    expect(giveShort('Film', 8)).toBe('Film, 8 hrs');
    expect(skillFor('meera', null)).toBe('Design');
    expect(skillFor('meera', 'Code')).toBe('Code');
  });
});

describe('walking and eyes', () => {
  it('swings the legs ±24° once per 22 px·2π and bobs up to 3 px', () => {
    expect(gait(0)).toEqual({ leg: 0, bob: -0 });
    const quarter = gait((Math.PI / 2) * STRIDE_PX);
    expect(quarter.leg).toBeCloseTo(LEG_DEG);
    expect(quarter.bob).toBeCloseTo(-BOB);
    for (let d = 0; d < 500; d += 7) {
      const g = gait(d);
      expect(Math.abs(g.leg)).toBeLessThanOrEqual(LEG_DEG);
      expect(g.bob).toBeLessThanOrEqual(0);
      expect(g.bob).toBeGreaterThanOrEqual(-BOB);
    }
  });

  it('turns pupils toward the pointer, up to 2.4 units, less vertically', () => {
    expect(pupilToward(0, 0)).toEqual({ x: 0, y: 0 });
    expect(pupilToward(1000, 0).x).toBeCloseTo(PUPIL_REACH);
    expect(pupilToward(0, 1000).y).toBeCloseTo(PUPIL_REACH * 0.8);
    expect(pupilToward(-80, 0).x).toBeCloseTo(-PUPIL_REACH / 2);
  });
});

describe('dot field', () => {
  it('pulls hardest at the pointer and not at all past its reach', () => {
    expect(influence(0)).toBe(1);
    expect(influence(REACH / 2)).toBeCloseTo(0.25);
    expect(influence(REACH)).toBe(0);
    expect(influence(REACH * 2)).toBe(0);
  });

  it('ripples outward from the origin and settles fully visible', () => {
    expect(rippleAlpha(0, 500, 0)).toBe(0);
    expect(rippleAlpha(0, 500, RIPPLE_S / 2)).toBe(1);
    expect(rippleAlpha(480, 500, RIPPLE_S / 4)).toBe(0);
    expect(rippleAlpha(400, 500, RIPPLE_S)).toBe(1);
  });

  it('fills a box with an evenly spaced, centred grid', () => {
    const dots = grid(100, 60);
    expect(dots.length).toBeGreaterThan(0);
    for (const d of dots) {
      expect(d.x).toBeGreaterThan(0);
      expect(d.x).toBeLessThan(100);
      expect(d.y).toBeLessThan(60);
    }
    const xs = [...new Set(dots.map((d) => d.x))];
    expect((xs[1] ?? 0) - (xs[0] ?? 0)).toBe(GAP);
  });
});

describe('layout helpers', () => {
  it('keeps a dropped note inside the board', () => {
    const board = { left: 100, top: 100, width: 500, height: 400 };
    expect(dropPosition(350, 300, board)).toEqual({ x: 33, y: 38 });
    expect(dropPosition(0, 0, board)).toEqual({ x: 2, y: 4 });
    expect(dropPosition(10_000, 10_000, board)).toEqual({ x: 64, y: 62 });
  });

  it('finds the stop nearest the walker', () => {
    expect(nearestStop([0, 100, 200], 140)).toBe(1);
    expect(nearestStop([0, 100, 200], 999)).toBe(2);
    expect(nearestStop([], 5)).toBe(0);
  });

  it('draws arcs between heads with arrowheads that point along the arc', () => {
    expect(arcPath(0.1, 0.3)).toBe('M 100 150 Q 200 60 300 150');
    expect(arcPath(0.1, 0.9)).toBe('M 100 150 Q 500 30 900 150');

    const barbs = (path: string) => {
      const n = (path.match(/-?[\d.]+/g) ?? []).map(Number);
      const at = (i: number) => n[i] ?? Number.NaN;
      return {
        a: [at(0), at(1)] as const,
        tip: [at(2), at(3)] as const,
        b: [at(4), at(5)] as const,
      };
    };
    // Arriving from the left: both barbs trail back to the left of the tip, and above it.
    const right = barbs(arrowHead(0.1, 0.3));
    expect([...right.tip]).toEqual([300, 150]);
    expect(right.a[0]).toBeLessThan(300);
    expect(right.b[0]).toBeLessThan(300);
    expect(Math.min(right.a[1], right.b[1])).toBeLessThan(150);
    // Arriving from the right: mirrored.
    const left = barbs(arrowHead(0.3, 0.1));
    expect(left.a[0]).toBeGreaterThan(100);
    expect(left.b[0]).toBeGreaterThan(100);
  });
});
