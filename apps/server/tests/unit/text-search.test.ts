import { searchByText } from '@begin/validators';
import { describe, expect, it } from 'vitest';

interface Person {
  name: string;
  skills?: string;
  bio?: string;
}
const find = (q: string, people: Person[]) =>
  searchByText(q, people, (p) => [
    { text: p.name, weight: 5 },
    { text: p.skills, weight: 4 },
    { text: p.bio, weight: 1 },
  ]).map((p) => p.name);

/** Every way to get one letter of `word` wrong, after an `x`, `q` or `e` found its way in. */
function oneTypo(word: string): string[] {
  const out = new Set<string>();
  for (let i = 0; i <= word.length; i++) {
    const [before, after] = [word.slice(0, i), word.slice(i)];
    for (const letter of 'xqe') {
      out.add(before + letter + after);
      if (after) out.add(before + letter + after.slice(1));
    }
    if (after) out.add(before + after.slice(1));
    if (after.length > 1) out.add(before + after[1]! + after[0]! + after.slice(2));
  }
  out.delete(word);
  return [...out].filter((t) => t.length >= 4);
}

describe('search with typos', () => {
  // The second row is made up: the search cannot know any of these words beforehand.
  const words = [
    ...['figma', 'python', 'design', 'marketing', 'photography', 'electronics', 'meera', 'laundry'],
    ...[
      'blorvex',
      'quandril',
      'zimtakel',
      'wuthorpe',
      'nexogriff',
      'तकनीकी',
      'музыка',
      'joséphine',
    ],
  ];
  const people = words.map((word) => ({ name: `Has ${word}`, skills: word }));

  it.each(words)('finds "%s" with any one letter wrong', (word) => {
    const missed = oneTypo(word).filter((typo) => find(typo, people)[0] !== `Has ${word}`);
    expect(missed).toEqual([]);
  });

  it('allows two typos in long words, none in very short ones', () => {
    const list = [
      { name: 'A', skills: 'photography' },
      { name: 'B', skills: 'art' },
    ];
    expect(find('fotografy', list)).toEqual([]);
    expect(find('photografy', list)).toEqual(['A']);
    expect(find('phtograpy', list)).toEqual(['A']);
    expect(find('ark', list)).toEqual([]);
  });

  it('finds a word that is misspelt and unfinished, or missing its space', () => {
    expect(find('fotogr', [{ name: 'A', skills: 'photography' }])).toEqual([]);
    expect(find('pohtogr', [{ name: 'A', skills: 'photography' }])).toEqual(['A']);
    expect(find('machinelearning', [{ name: 'A', skills: 'machine learning' }])).toEqual(['A']);
  });

  it('puts the word as typed before a word one letter away', () => {
    const list = [{ name: 'Meena' }, { name: 'Meera' }];
    expect(find('meera', list)).toEqual(['Meera', 'Meena']);
    expect(find('meena', list)).toEqual(['Meena', 'Meera']);
  });
});

describe('search', () => {
  const people: Person[] = [
    { name: 'Meera Iyer', skills: 'figma, brand design', bio: 'I like chai.' },
    { name: 'Aarav Menon', skills: 'react, machine learning', bio: 'Once tried figma.' },
    { name: 'Dev Patel', skills: 'motion', bio: 'I can edit films for someone.' },
    { name: 'José Álvarez', skills: 'c++, video editing' },
  ];

  it('finds beginnings, other forms and parts of words', () => {
    expect(find('fig', people)[0]).toBe('Meera Iyer');
    expect(find('designers', people)).toEqual(['Meera Iyer']);
    expect(find('editing', people)).toEqual(['José Álvarez', 'Dev Patel']);
    expect(find('atel', people)).toEqual(['Dev Patel']);
  });

  it('takes words in any order and from different fields', () => {
    expect(find('design iyer', people)).toEqual(['Meera Iyer']);
    expect(find('figma aarav', people)).toEqual(['Aarav Menon']);
  });

  it('ranks a skill before a mention in a long text', () => {
    expect(find('figma', people)).toEqual(['Meera Iyer', 'Aarav Menon']);
  });

  it('looks past words that say little', () => {
    expect(find('looking for a designer please', people)[0]).toBe('Meera Iyer');
    const chatty = [
      { name: 'Ishaan Rao', skills: 'testing', bio: 'Someone who can break anything.' },
      { name: 'Sana Qureshi', skills: 'pitching', bio: 'I know people who can help.' },
      { name: 'Dev Patel', skills: 'motion, design', bio: 'Logos.' },
    ];
    expect(find('someone who can design', chatty)[0]).toBe('Dev Patel');
    expect(find('someone who can desgin', chatty)[0]).toBe('Dev Patel');
  });

  it('ignores accents and case, and keeps c++', () => {
    expect(find('JOSE alvarez', people)).toEqual(['José Álvarez']);
    expect(find('c++', people)).toEqual(['José Álvarez']);
  });

  it('always includes what contains the search exactly as typed', () => {
    expect(find('tried fig', people)).toContain('Aarav Menon');
    expect(find('%', [{ name: '100%' }, { name: 'Zed' }])).toEqual(['100%']);
  });

  it('finds nothing for nothing, or for words that are nowhere', () => {
    expect(find('   ', people)).toEqual([]);
    expect(find('zebra', people)).toEqual([]);
    expect(find('figma', [])).toEqual([]);
  });

  it('stays fast with thousands of long profiles', () => {
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    let seed = 1;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const word = () => Array.from({ length: 3 + random(8) }, () => letters[random(26)]).join('');
    const vocabulary = Array.from({ length: 8000 }, word);
    const text = (n: number) =>
      Array.from({ length: n }, () => vocabulary[random(vocabulary.length)]).join(' ');
    const many = Array.from({ length: 2000 }, () => ({
      name: text(2),
      skills: text(5),
      bio: text(60),
    }));
    const start = performance.now();
    find('someone who knows photograpy and electronics', many);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
