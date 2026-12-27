import { describe, expect, it } from 'vitest';
import { composeAskDescription, parseAskDescription, readHours } from '~/lib/ask-format';
import {
  academicLine,
  composeBio,
  composeHeadline,
  hoursLabel,
  parseBio,
  parseHeadline,
} from '~/lib/profile-format';
import { readFields, splitList, writeFields } from '~/lib/text-fields';
import {
  composeVentureDescription,
  currentStageIndex,
  parseVentureDescription,
  STAGES,
} from '~/lib/venture-format';

describe('text fields', () => {
  const keys = ['Skills', 'Role'] as const;

  it('writes trailing Key: value lines after the body and reads them back', () => {
    const text = writeFields('Build the app.', { Skills: 'figma, react', Role: 'teammate' }, keys);
    expect(text).toBe('Build the app.\n\nSkills: figma, react\nRole: teammate');
    expect(readFields(text, keys)).toEqual({
      body: 'Build the app.',
      fields: { Skills: 'figma, react', Role: 'teammate' },
    });
  });

  it('skips empty values, flattens newlines and handles an empty body', () => {
    expect(writeFields('  ', { Skills: 'a\n b', Role: '' }, keys)).toBe('Skills: a b');
    expect(writeFields('Only body', {}, keys)).toBe('Only body');
  });

  it('leaves unknown trailing lines in the body and tolerates null text', () => {
    expect(readFields('Hello\nDeadline: Friday', keys)).toEqual({
      body: 'Hello\nDeadline: Friday',
      fields: {},
    });
    expect(readFields(null, keys)).toEqual({ body: '', fields: {} });
    expect(readFields('a\r\n\r\nrole: x', keys).fields).toEqual({ Role: 'x' });
  });

  it('splits comma lists without blanks or duplicates', () => {
    expect(splitList(' a, b,, a ,c ')).toEqual(['a', 'b', 'c']);
    expect(splitList(undefined)).toEqual([]);
  });
});

describe('profile format', () => {
  it('composes and parses the public headline', () => {
    const headline = composeHeadline({
      branch: 'CSE',
      year: '2nd year',
      hours: 3,
      availability: 'Open to join',
    });
    expect(headline).toBe('CSE · 2nd year · 3 h a week · Open to join');
    expect(parseHeadline(headline)).toEqual({
      branch: 'CSE',
      year: '2nd',
      hours: 3,
      availability: 'Open to join',
    });
  });

  it('really leaves hidden year and branch out of the headline', () => {
    const parts = { branch: 'CSE', year: '2nd', hours: null, availability: null };
    expect(composeHeadline(parts, { hideYear: true, hideBranch: true })).toBeNull();
    expect(composeHeadline(parts, { hideYear: true, hideBranch: false })).toBe('CSE');
  });

  it('parses free-form headlines without losing text', () => {
    expect(parseHeadline('Design · Product')).toMatchObject({
      branch: 'Design, Product',
      hours: null,
    });
    expect(parseHeadline(null)).toEqual({ branch: '', year: '', hours: null, availability: null });
  });

  it('keeps what someone is looking for inside the bio', () => {
    const bio = composeBio('I like tools.', ['designer', 'co-founder']);
    expect(parseBio(bio)).toEqual({
      about: 'I like tools.',
      lookingFor: ['designer', 'co-founder'],
    });
    expect(composeBio('', [])).toBeNull();
  });

  it('formats academic lines and hours', () => {
    expect(academicLine({ branch: 'CSE', year: '2nd' }, 'Galotias')).toBe(
      'CSE, 2nd year, Galotias',
    );
    expect(academicLine({ branch: '', year: '' })).toBe('');
    expect(hoursLabel(3)).toBe('3 h a week');
    expect(hoursLabel(1, 'long')).toBe('1 hour a week');
    expect(hoursLabel(8, 'long')).toBe('8 hours a week');
    expect(hoursLabel(0)).toBeNull();
    expect(hoursLabel(null)).toBeNull();
  });
});

describe('ask format', () => {
  it('reads hours typed by hand', () => {
    for (const text of ['3', ' 3 ', '3h', '3 hrs', '3 Hours', '3 hrs a week', '3 hours/week']) {
      expect(readHours(text)).toBe(3);
    }
    expect(readHours('1 hr')).toBe(1);
    expect(readHours('60')).toBe(60);
    expect(readHours('  ')).toBeNull();
    for (const text of ['0', '61', '-3', '2.5', '2-3', 'lots', 'hrs']) {
      expect(readHours(text)).toBeUndefined();
    }
  });

  it('round-trips the details stored in the task description', () => {
    const details = {
      description: 'Design the booking screen.',
      skills: ['figma'],
      hours: 4,
      role: 'teammate',
      gets: 'Credit',
    };
    expect(parseAskDescription(composeAskDescription(details))).toEqual(details);
  });

  it('treats missing or invalid hours as unknown', () => {
    expect(parseAskDescription('Help\n\nHours a week: lots').hours).toBeNull();
    expect(
      composeAskDescription({ description: '', skills: [], hours: null, role: '', gets: '' }),
    ).toBeNull();
  });
});

describe('venture format', () => {
  it('round-trips the page text kept in the project description', () => {
    const v = {
      oneLine: 'Laundry slots for hostels.',
      problem: 'Queues.',
      idea: 'Book a slot.',
      topics: ['hostel', 'tools'],
    };
    const text = composeVentureDescription(v);
    expect(text).toContain('## The problem');
    expect(parseVentureDescription(text)).toEqual(v);
  });

  it('reads an idea written before the problem and plain one-liners', () => {
    expect(parseVentureDescription('One\n\n## The idea\nI\n\n## The problem\nP')).toEqual({
      oneLine: 'One',
      problem: 'P',
      idea: 'I',
      topics: [],
    });
    expect(parseVentureDescription(null)).toEqual({
      oneLine: '',
      problem: '',
      idea: '',
      topics: [],
    });
  });

  it('finds the current stage from the milestones', () => {
    const ms = (done: number) =>
      STAGES.map((title, i) => ({ title, status: i < done ? 'completed' : 'open' }));
    expect(currentStageIndex(ms(0))).toBe(0);
    expect(currentStageIndex(ms(2))).toBe(2);
    expect(currentStageIndex(ms(4))).toBe(3);
    expect(currentStageIndex([])).toBe(0);
  });
});
