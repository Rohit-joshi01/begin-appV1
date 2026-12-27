import { readFields, splitList, writeFields } from './text-fields';

export const ROLE_KINDS = ['co-founder', 'teammate', 'one-off help'] as const;
export type RoleKind = (typeof ROLE_KINDS)[number];

export interface AskDetails {
  description: string;
  skills: string[];
  hours: number | null;
  role: string;
  gets: string;
}

const KEYS = ['Skills', 'Hours a week', 'Role', 'What you get'] as const;

const HOURS = /^(\d+)\s*(?:h|hrs?|hours?)?(?:\s*(?:a|per|each|\/)\s*week)?$/i;

/** Hours typed by hand ("3", "3 hrs"): null when left empty, undefined when it isn't 1 to 60. */
export function readHours(text: string): number | null | undefined {
  const typed = text.trim();
  if (!typed) return null;
  const hours = Number(HOURS.exec(typed)?.[1]);
  return hours >= 1 && hours <= 60 ? hours : undefined;
}

/** An open call is a venture task; its extra details live in the task description. */
export function composeAskDescription(a: AskDetails): string | null {
  const text = writeFields(
    a.description,
    {
      Skills: a.skills.join(', '),
      'Hours a week': a.hours ? String(a.hours) : '',
      Role: a.role,
      'What you get': a.gets,
    },
    KEYS,
  );
  return text ? text.slice(0, 10_000) : null;
}

export function parseAskDescription(text: string | null | undefined): AskDetails {
  const { body, fields } = readFields(text, KEYS);
  const hours = Number.parseInt(fields['Hours a week'] ?? '', 10);
  return {
    description: body,
    skills: splitList(fields.Skills),
    hours: Number.isFinite(hours) && hours > 0 ? hours : null,
    role: fields.Role ?? '',
    gets: fields['What you get'] ?? '',
  };
}
