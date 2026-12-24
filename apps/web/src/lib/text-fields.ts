/**
 * The backend stores some design fields (hours a week, role, what you get, looking for...)
 * inside free-text columns until it grows dedicated ones. They are written as readable
 * `Key: value` lines at the end of the text, so any other client still shows sensible prose.
 * See docs/frontend-integration.md, "Fields carried in text".
 */

export type Fields<K extends string> = Partial<Record<K, string>>;

const LINE = /^([A-Za-z][A-Za-z ]{0,30}):\s?(.*)$/;

/** Appends `Key: value` lines (skipping empty values) after a blank line. */
export function writeFields<K extends string>(
  body: string,
  fields: Fields<K>,
  order: readonly K[],
): string {
  const lines = order
    .map((key) => [key, fields[key]?.replace(/\s*\n\s*/g, ' ').trim()] as const)
    .filter((entry): entry is readonly [K, string] => Boolean(entry[1]))
    .map(([key, value]) => `${key}: ${value}`);
  const text = body.trim();
  if (lines.length === 0) return text;
  return text ? `${text}\n\n${lines.join('\n')}` : lines.join('\n');
}

/** Reads trailing `Key: value` lines for the given keys; everything above them is the body. */
export function readFields<K extends string>(
  text: string | null | undefined,
  keys: readonly K[],
): { body: string; fields: Fields<K> } {
  const fields: Fields<K> = {};
  if (!text) return { body: '', fields };
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const known = new Map(keys.map((k) => [k.toLowerCase(), k]));
  let end = lines.length;
  while (end > 0) {
    const line = lines[end - 1]?.trim() ?? '';
    if (line === '' && end < lines.length) break;
    const match = LINE.exec(line);
    const key = match?.[1] ? known.get(match[1].toLowerCase()) : undefined;
    if (!match || !key) break;
    if (fields[key] === undefined) fields[key] = (match[2] ?? '').trim();
    end -= 1;
  }
  return { body: lines.slice(0, end).join('\n').trim(), fields };
}

export function splitList(value: string | undefined): string[] {
  if (!value) return [];
  return [
    ...new Set(
      value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  ];
}
