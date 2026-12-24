import { readFields, splitList, writeFields } from './text-fields';

/** The four stages shown in the recording, stored as the venture project's milestones. */
export const STAGES = ['Idea', 'Building MVP', 'Launched', 'Has users'] as const;
export type Stage = (typeof STAGES)[number];

export interface VentureText {
  oneLine: string;
  problem: string;
  idea: string;
  topics: string[];
}

const PROBLEM = '## The problem';
const IDEA = '## The idea';
const KEYS = ['Topics'] as const;

/** Writes the venture page text kept in the project description (max 2000 characters). */
export function composeVentureDescription(v: VentureText): string {
  const blocks = [v.oneLine.trim()];
  if (v.problem.trim()) blocks.push(`${PROBLEM}\n${v.problem.trim()}`);
  if (v.idea.trim()) blocks.push(`${IDEA}\n${v.idea.trim()}`);
  return writeFields(blocks.join('\n\n'), { Topics: v.topics.join(', ') }, KEYS).slice(0, 2000);
}

export function parseVentureDescription(text: string | null | undefined): VentureText {
  const { body, fields } = readFields(text, KEYS);
  const problemAt = body.indexOf(PROBLEM);
  const ideaAt = body.indexOf(IDEA);
  const firstHeading = [problemAt, ideaAt].filter((i) => i >= 0).sort((a, b) => a - b)[0];
  const oneLine = (firstHeading === undefined ? body : body.slice(0, firstHeading)).trim();
  const section = (start: number, other: number) => {
    if (start < 0) return '';
    const from = start + (start === problemAt ? PROBLEM.length : IDEA.length);
    const to = other > start ? other : body.length;
    return body.slice(from, to).trim();
  };
  return {
    oneLine,
    problem: section(problemAt, ideaAt),
    idea: section(ideaAt, problemAt),
    topics: splitList(fields.Topics),
  };
}

/** Index of the current stage: the first milestone that is still open. */
export function currentStageIndex(milestones: { title: string; status: string }[]): number {
  const ordered = STAGES.map((stage) => milestones.find((m) => m.title === stage));
  const open = ordered.findIndex((m) => !m || m.status !== 'completed');
  return open === -1 ? STAGES.length - 1 : open;
}
