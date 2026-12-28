import { describe, expect, it } from 'vitest';
import { suggestWords, wordIndex } from '~/features/search/suggest';

const index = wordIndex([
  'figma',
  'machine learning',
  'motion',
  'brand design',
  'design',
  'Meera Iyer',
  'Dev Patel',
  'José Álvarez',
  'c++',
]);
const words = (typed: string) => suggestWords(index, typed).map((s) => s.word);
const texts = (typed: string) => suggestWords(index, typed).map((s) => s.before + s.word);

describe('word suggestions', () => {
  it('finishes the word being typed, in the order of the terms', () => {
    expect(words('fi')).toEqual(['figma']);
    expect(words('m')).toEqual(['machine', 'motion', 'Meera']);
    expect(words('ME')).toEqual(['Meera']);
  });

  it('works on the last word and keeps the ones before it as typed', () => {
    expect(texts('figma m')).toEqual(['figma machine', 'figma motion', 'figma Meera']);
    expect(texts('PATEL  mot')).toEqual(['PATEL  motion']);
    expect(texts('figma/mot')).toEqual(['figma/motion']);
  });

  it('suggests what usually follows, right after a space and first while typing', () => {
    expect(texts('machine ')).toEqual(['machine learning']);
    expect(words('meera i')).toEqual(['Iyer']);
    expect(words('brand d')).toEqual(['design', 'Dev']);
    expect(words('figma ')).toEqual([]);
  });

  it('corrects a misspelt word only when nothing starts like it', () => {
    expect(words('fimg')).toEqual(['figma']);
    expect(words('fimga')).toEqual(['figma']);
    expect(words('desgi')).toEqual(['design']);
    expect(words('figma')).toEqual([]);
  });

  it('ignores accents and case, but shows words as they are written', () => {
    expect(words('JOS')).toEqual(['José']);
    expect(words('alv')).toEqual(['Álvarez']);
  });

  it('does not repeat a word that is already there', () => {
    expect(words('design d')).toEqual(['Dev']);
  });

  it('suggests nothing for nothing, or for marks and unknown words', () => {
    for (const typed of ['', '   ', '!', 'fig!', 'zzzz']) expect(words(typed)).toEqual([]);
  });

  it('shows at most six', () => {
    const many = wordIndex(Array.from({ length: 20 }, (_, i) => `word${String(i)}`));
    expect(suggestWords(many, 'wo')).toHaveLength(6);
  });
});
