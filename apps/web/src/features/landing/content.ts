/**
 * Copy and example data for the landing page (DESIGN.md §5). Every person, place and venture here
 * is an example, and the page says so.
 */

// ---- FAQ.

export type FaqTopic = 'Starting out' | 'Ideas and privacy' | 'Teams and time';

export const FAQ_TABS: ('All' | FaqTopic)[] = [
  'All',
  'Starting out',
  'Ideas and privacy',
  'Teams and time',
];

export const FAQ: { q: string; a: string; topic: FaqTopic }[] = [
  {
    q: 'I have no idea yet. Is this for me?',
    a: "Yes. Most people join someone else's idea first. You see what teams on your campus are building and say hello to the one you like.",
    topic: 'Starting out',
  },
  {
    q: 'I do not code. Will anyone want me?',
    a: 'Yes. Teams ask for design, writing, film, research, outreach and plain testing far more often than you would think.',
    topic: 'Starting out',
  },
  {
    q: 'Do I need a registered startup?',
    a: 'No. A venture here can be a class project, a hackathon idea, a club tool or something you want to sell. You can call it a startup later.',
    topic: 'Starting out',
  },
  {
    q: 'What if someone takes my idea?',
    a: 'Share the problem and what you need, not every detail. Ideas move because of the people working on them.',
    topic: 'Ideas and privacy',
  },
  {
    q: 'Who sees my ask?',
    a: 'People on your campus first, then nearby campuses. You can hide your page from campus search in Settings.',
    topic: 'Ideas and privacy',
  },
  {
    q: 'Can people see where I am?',
    a: 'No. The campus map groups people by what they do, not by where they are standing.',
    topic: 'Ideas and privacy',
  },
  {
    q: 'How much time does it take?',
    a: 'You choose. Every ask says the hours a week, and most are between two and six.',
    topic: 'Teams and time',
  },
  {
    q: 'What happens after someone says hello?',
    a: 'They see your page and the note. If they accept, a conversation opens and you take it from there.',
    topic: 'Teams and time',
  },
];

// ---- Beat 8: pull up a chair.

export const ROLES = ['Founder', 'Builder', 'Curious'] as const;
export type Role = (typeof ROLES)[number];

// ---- What the companion says when each section arrives (DESIGN.md §5.11).

export const SAY = {
  faq: 'Ask away. Nothing is a silly question.',
  join: 'Saving you a seat, {skill} person.',
} as const;
