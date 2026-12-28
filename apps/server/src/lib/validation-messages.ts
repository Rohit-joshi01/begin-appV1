import { z } from '@hono/zod-openapi';

/** The part of a zod issue the messages below need. */
interface IssueLike {
  code?: string;
  input?: unknown;
  origin?: unknown;
  minimum?: unknown;
  maximum?: unknown;
  inclusive?: unknown;
  format?: unknown;
}

const plural = (n: unknown, one: string) => `${String(n)} ${n === 1 ? one : `${one}s`}`;

function tooSmall({ origin, minimum, inclusive }: IssueLike): string {
  if (origin === 'string') {
    return minimum === 1 ? 'This is required' : `Use at least ${plural(minimum, 'character')}`;
  }
  if (origin === 'array' || origin === 'set') return `Choose at least ${String(minimum)}`;
  if (origin === 'date') return 'This date is too early';
  return `Must be ${inclusive === false ? 'more than' : 'at least'} ${String(minimum)}`;
}

function tooBig({ origin, maximum, inclusive }: IssueLike): string {
  if (origin === 'string') return `Use at most ${plural(maximum, 'character')}`;
  if (origin === 'array' || origin === 'set') return `Choose at most ${String(maximum)}`;
  if (origin === 'date') return 'This date is too late';
  return `Must be ${inclusive === false ? 'less than' : 'at most'} ${String(maximum)}`;
}

/**
 * Wording for checks whose schema has no message of its own. The web app shows these to
 * people, so they say what to do, and never name types, patterns or accepted internal values.
 */
export function validationMessage(issue: IssueLike): string {
  switch (issue.code) {
    case 'too_small':
      return tooSmall(issue);
    case 'too_big':
      return tooBig(issue);
    case 'invalid_type':
      return issue.input === undefined || issue.input === null
        ? 'This is required'
        : "This isn't valid";
    case 'invalid_format':
      if (issue.format === 'email') return 'Enter a valid email address';
      if (issue.format === 'url') return 'Enter a valid link';
      return "This isn't valid";
    case 'invalid_value':
      return 'Choose one of the options';
    case 'unrecognized_keys':
      return "This has fields we don't know";
    default:
      return "This isn't valid";
  }
}

/** Messages written in a schema always win over these defaults. */
z.config({ customError: (issue) => validationMessage(issue) });
