import { CAST, type Who } from './cast';
import { GIVE_ASKS, SKILL_VERB, type GiveAsk, type GiveHours, type GiveSkill } from './content';

/** Example asks for a skill, closest to the visitor's hours first (ties keep their order). */
export function closestAsks(skill: GiveSkill, hours: GiveHours, count = 3): GiveAsk[] {
  return GIVE_ASKS[skill]
    .map((ask, i) => ({ ask, i, gap: Math.abs(ask.hours - hours) }))
    .sort((a, b) => a.gap - b.gap || a.i - b.i)
    .slice(0, count)
    .map((x) => x.ask);
}

/** "I can design for 4 hours a week." */
export function giveSentence(skill: GiveSkill, hours: GiveHours): string {
  return `I can ${SKILL_VERB[skill]} for ${String(hours)} hours a week.`;
}

/** The companion's short form of the choice: "Design, 4 hrs". */
export function giveShort(skill: GiveSkill, hours: GiveHours): string {
  return `${skill}, ${String(hours)} hrs`;
}

/** The skill shown on the visitor's tag in the team beat: their choice, else their character's. */
export function skillFor(who: Who, chosen: GiveSkill | null): string {
  return chosen ?? CAST[who].role;
}
