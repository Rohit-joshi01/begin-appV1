import { similarity, splitWords, wordsOf } from '@begin/validators';
import type { Suggestion } from '~/components/ui/SuggestInput';

const MAX_SUGGESTIONS = 6;

interface KnownWord {
  /** As it is written in the first term it came from. */
  shown: string;
  /** The words that come right after it in a term ("machine" → "learning"). */
  next: Set<string>;
}

/** The different words of `terms`, by their plain form, in the order they first appear. */
export function wordIndex(terms: readonly string[]): ReadonlyMap<string, KnownWord> {
  const index = new Map<string, KnownWord>();
  for (const term of terms) {
    let previous: KnownWord | undefined;
    for (const shown of splitWords(term)) {
      const plain = wordsOf(shown)[0];
      if (!plain) continue;
      previous?.next.add(plain);
      let word = index.get(plain);
      if (!word) index.set(plain, (word = { shown, next: new Set() }));
      previous = word;
    }
  }
  return index;
}

/**
 * Ways to finish the last word of `typed`, best first; after a space, words that usually follow.
 * Words that start like it come first. Only if there are none, words it may be a typo of.
 */
export function suggestWords(index: ReadonlyMap<string, KnownWord>, typed: string): Suggestion[] {
  const [, before = '', last = ''] = /^(.*\s)?(\S*)$/su.exec(typed.trimStart()) ?? [];
  const done = wordsOf(before);
  const follows = index.get(done.at(-1) ?? '')?.next ?? new Set<string>();
  // "ui/ux": what is before the slash is done, the rest is the word being typed.
  const parts = splitWords(last);
  const current = parts.at(-1) ?? '';
  const wanted = wordsOf(current)[0];
  if (last && (!wanted || !last.endsWith(current))) return [];
  const kept = before + last.slice(0, last.length - current.length);

  const open = [...index].filter(
    ([plain]) => plain.length > 1 && plain !== wanted && !done.includes(plain),
  );
  let found: [string, KnownWord][];
  if (!wanted) {
    found = open.filter(([plain]) => follows.has(plain));
  } else {
    found = open.filter(([plain]) => plain.startsWith(wanted));
    if (found.length === 0 && !index.has(wanted)) {
      found = open
        .map((entry) => ({ entry, value: similarity(wanted, entry[0], true) }))
        .filter(({ value }) => value > 0)
        .sort((a, b) => b.value - a.value)
        .map(({ entry }) => entry);
    }
  }
  return found
    .sort(([a], [b]) => Number(follows.has(b)) - Number(follows.has(a)))
    .slice(0, MAX_SUGGESTIONS)
    .map(([, { shown }]) => ({ before: kept, word: shown }));
}
