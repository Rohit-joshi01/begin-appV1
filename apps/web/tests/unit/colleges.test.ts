import { describe, expect, it } from 'vitest';
import { COLLEGES, isListedCollege, searchColleges } from '~/lib/colleges';

describe('college list', () => {
  it('has each college once', () => {
    const lower = COLLEGES.map((c) => c.toLowerCase());
    expect(new Set(lower).size).toBe(COLLEGES.length);
  });

  it('finds a college by its short form or any words of its name, best match first', () => {
    expect(searchColleges('iit bombay')[0]).toBe(
      'Indian Institute of Technology Bombay (IIT Bombay)',
    );
    // A short form ranks the college it names above others that merely contain it.
    expect(searchColleges('DTU')).toEqual([
      'Delhi Technological University (DTU)',
      'Indira Gandhi Delhi Technical University for Women (IGDTUW)',
    ]);
    expect(searchColleges('galgotias')[0]).toBe('Galgotias University');
    expect(searchColleges('pilani goa')).toEqual(['BITS Pilani, Goa Campus (BITS Goa)']);
    expect(searchColleges('no such college anywhere')).toEqual([]);
    expect(searchColleges('')).toHaveLength(COLLEGES.length);
    expect(searchColleges('university', 5)).toHaveLength(5);
  });

  it('knows a listed college whatever its case', () => {
    expect(isListedCollege('galgotias university')).toBe(true);
    expect(isListedCollege('Galotias University')).toBe(false);
    expect(isListedCollege('  ')).toBe(false);
  });
});
