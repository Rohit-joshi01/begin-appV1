/**
 * Search that forgives typos, shared by the server (people, ventures) and the web app (your own
 * ventures and asks). It knows no words of its own: everything is worked out by comparing the
 * search with the words that are in the searched items.
 */

/** A text to search in. A match in a field with more weight ranks higher. */
export interface SearchField {
  text: string | null | undefined;
  weight: number;
}

const MAX_SEARCH_WORDS = 10;
/** Results less than half as good as the best one are left out. */
const CUTOFF = 0.5;

/** The words of a text as they are written. `+` and `#` stay, for "c++" and "c#". */
export function splitWords(text: string): string[] {
  return text.split(/[^\p{L}\p{M}\p{N}+#]+/u).filter(Boolean);
}

/**
 * Lower-case words without accents. Other marks stay: in Hindi, for one, they are the vowels.
 */
export function wordsOf(text: string): string[] {
  const plain = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase();
  return splitWords(plain);
}

/**
 * How many letters to add, drop, change or swap with their neighbour to turn `a` into `b`, and
 * into the closest beginning of `b` (for a word that is misspelt and not finished).
 */
function typosBetween(a: string, b: string): { whole: number; start: number } {
  const at = (row: readonly number[], i: number) => row[i] ?? Infinity;
  let beforeLast: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      row.push(
        Math.min(
          at(last, j) + 1,
          at(row, j - 1) + 1,
          at(last, j - 1) + change,
          swapped ? at(beforeLast, j - 2) + 1 : Infinity,
        ),
      );
    }
    beforeLast = last;
    last = row;
  }
  return { whole: at(last, b.length), start: Math.min(...last) };
}

function sharedStart(a: string, b: string): number {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i;
}

/**
 * How well a word in a text answers a searched word: 1 is the same word, 0 is no match. With
 * `typing`, `wanted` is still being typed, so a typo in its beginning counts from 4 letters.
 */
export function similarity(wanted: string, word: string, typing = false): number {
  if (word === wanted) return 1;
  // The beginning of a word: "fig" for "figma". The more of it, the better.
  if (word.startsWith(wanted)) return 0.6 + 0.35 * (wanted.length / word.length);
  // Another form of the word: "designers" or "designing" for "design".
  const shared = sharedStart(wanted, word);
  const longest = Math.max(wanted.length, word.length);
  const enough = shared === word.length ? longest / 2 : (longest * 2) / 3;
  if (shared >= 4 && shared >= enough) return 0.8;
  if (wanted.length >= 3 && word.includes(wanted)) return 0.6;
  // Longer words leave room for more typos. In short ones a letter makes a different word.
  const allowed = Math.min(2, Math.floor(wanted.length / 4));
  if (allowed === 0 || word.length < wanted.length - allowed) return 0;
  const typos = typosBetween(wanted, word.slice(0, wanted.length + allowed + 1));
  if (typos.whole <= allowed) return typos.whole === 1 ? 0.55 : 0.4;
  if ((typing || wanted.length >= 5) && typos.start <= allowed)
    return typos.start === 1 ? 0.5 : 0.35;
  return 0;
}

interface Indexed {
  words: ReadonlySet<string>;
  /** Neighbouring words written as one, for a forgotten space. */
  joined: ReadonlySet<string>;
  weight: number;
}

/**
 * The items that answer `query`, best first; equally good ones keep their order. Words may be in
 * any order and in different fields. A word that is nowhere in the items is ignored. One that is
 * in many of them, or only in fields with little weight, counts for less: that is how "someone who
 * can design" is about design, without a list of words to skip.
 * An item that contains the query exactly as typed is always included.
 */
export function searchByText<T>(
  query: string,
  items: readonly T[],
  fieldsOf: (item: T) => readonly SearchField[],
): T[] {
  const typed = query.trim().toLowerCase();
  if (!typed) return [];
  const wanted = [...new Set(wordsOf(query))].slice(0, MAX_SEARCH_WORDS);

  const candidates = items.map((item) => {
    const fields = fieldsOf(item);
    return {
      item,
      literal: fields.some((f) => f.text?.toLowerCase().includes(typed)),
      fields: fields.map(({ text, weight }): Indexed => {
        const words = wordsOf(text ?? '');
        const joined = words.slice(1).map((word, i) => `${words[i] ?? ''}${word}`);
        return { words: new Set(words), joined: new Set(joined), weight };
      }),
    };
  });

  // For each searched word: how well each item answers it, and in how important a field.
  const answers = wanted.map((word) => {
    const known = new Map<string, number>();
    const compare = (other: string) => {
      let value = known.get(other);
      if (value === undefined) known.set(other, (value = similarity(word, other)));
      return value;
    };
    const perItem = candidates.map(({ fields }) => {
      let quality = 0;
      let weighted = 0;
      for (const field of fields) {
        let best = field.joined.has(word) ? 1 : 0;
        for (const other of field.words) best = Math.max(best, compare(other));
        quality = Math.max(quality, best);
        weighted = Math.max(weighted, best * field.weight);
      }
      return { quality, weighted };
    });
    const found = perItem.filter((a) => a.quality > 0).length;
    const rarity = found === 0 ? 0 : Math.log(1 + items.length / found);
    const highest = perItem.reduce((max, a) => Math.max(max, a.weighted), 0);
    return { perItem, importance: rarity * highest };
  });
  const total = answers.reduce((sum, a) => sum + a.importance, 0);

  const scored = candidates.map(({ item, literal }, i) => {
    let quality = 0;
    let weighted = 0;
    for (const { perItem, importance } of answers) {
      quality += (importance * (perItem[i]?.quality ?? 0)) / (total || 1);
      weighted += importance * (perItem[i]?.weighted ?? 0);
    }
    return { item, literal, quality, score: quality * weighted };
  });
  const best = Math.max(0, ...scored.map((s) => s.quality));
  return scored
    .filter((s) => s.literal || (s.quality > 0 && s.quality >= best * CUTOFF))
    .sort((a, b) => b.score - a.score)
    .map((s) => s.item);
}
