/**
 * Copy and example data for the landing page (DESIGN.md §5). Every person, place and venture here
 * is an example, and the page says so.
 */
import type { Who } from './cast';

// ---- Beat 2: the class group chat (drawn as a WhatsApp group, DESIGN.md §2.1.2).

export interface ChatMessage {
  from: string;
  /** Sender name colour, as WhatsApp colours each member. */
  tone: 'pink' | 'blue' | 'green' | 'violet' | 'orange';
  text: string;
  time: string;
  kind?: 'text' | 'pdf' | 'voice' | 'deleted';
  reaction?: string;
}

export const ASK_TEXT = 'Need a designer for a hostel laundry app. 4 hours a week. Anyone?';

export const BEFORE_ASK: ChatMessage[] = [
  { from: 'Rohit', tone: 'blue', text: 'Lab record due Friday, not Thursday', time: '9:02' },
  { from: 'Ananya', tone: 'pink', text: 'DBMS notes unit 3', time: '9:10', kind: 'pdf' },
];

/** The messages that arrive after your ask and bury it. */
export const AFTER_ASK: ChatMessage[] = [
  { from: 'Kiran', tone: 'green', text: 'anyone has the lab manual pdf?', time: '9:42' },
  {
    from: 'Priya',
    tone: 'violet',
    text: 'Canteen has paneer rolls today',
    time: '9:43',
    reaction: '🔥',
  },
  { from: 'Sam', tone: 'orange', text: '0:14', time: '9:43', kind: 'voice' },
  { from: 'Rohit', tone: 'blue', text: 'who took my umbrella from block C', time: '9:44' },
  { from: 'Ananya', tone: 'pink', text: '', time: '9:44', kind: 'deleted' },
  { from: 'Kiran', tone: 'green', text: 'is the 2pm class on??', time: '9:45' },
  { from: 'Priya', tone: 'violet', text: 'yes. room 204', time: '9:45', reaction: '👍' },
  { from: 'Sam', tone: 'orange', text: 'fest volunteers meet at 5', time: '9:46' },
  { from: 'Rohit', tone: 'blue', text: 'Previous year papers', time: '9:47', kind: 'pdf' },
  { from: 'Kiran', tone: 'green', text: 'thank youuu', time: '9:47', reaction: '❤️' },
  { from: 'Ananya', tone: 'pink', text: 'lost a blue bottle near the library', time: '9:48' },
  { from: 'Priya', tone: 'violet', text: 'cricket at 6, need two more', time: '9:49' },
  { from: 'Sam', tone: 'orange', text: 'ok who is ordering', time: '9:50', reaction: '😂' },
];

// ---- Beat 3: the campus board.

export interface BoardAsk {
  id: string;
  who: Who;
  text: string;
  hours: string;
  /** Two people who can help, with where they are and what they say. */
  helpers: [Helper, Helper];
}

export interface Helper {
  who: Who;
  place: string;
  away: string;
  reply: string;
}

export const TRAY: BoardAsk[] = [
  {
    id: 'laundry',
    who: 'you',
    text: 'Need a designer for a hostel laundry app',
    hours: '4 hrs a week',
    helpers: [
      {
        who: 'meera',
        place: 'Library',
        away: '3 min away',
        reply: 'I can sketch two layouts by Thursday.',
      },
      {
        who: 'sana',
        place: 'Hostel block C',
        away: '1 min away',
        reply: 'I can write the words on every screen.',
      },
    ],
  },
  {
    id: 'canteen',
    who: 'you',
    text: 'Looking for someone to test a canteen pre-order bot',
    hours: '2 hrs a week',
    helpers: [
      {
        who: 'isha',
        place: 'Canteen',
        away: '2 min away',
        reply: 'I eat there daily. I will test it at lunch.',
      },
      { who: 'dev', place: 'Lab', away: '5 min away', reply: 'Happy to look at the bot code too.' },
    ],
  },
  {
    id: 'notes',
    who: 'you',
    text: 'Want a partner for a notes-sharing club',
    hours: '3 hrs a week',
    helpers: [
      {
        who: 'nisha',
        place: 'Library',
        away: '4 min away',
        reply: 'I can bring the first twenty members.',
      },
      {
        who: 'kabir',
        place: 'Lab',
        away: '6 min away',
        reply: 'I will make the sign-up board for the lab.',
      },
    ],
  },
];

export interface PinnedNote {
  id: string;
  text: string;
  meta: string;
  /** Position on the board, as a percentage of its width and height. */
  x: number;
  y: number;
  /** Position on a phone, where the notes take up more of the board. Defaults to x and y. */
  phone?: { x: number; y: number };
  tilt: number;
  mine?: boolean;
}

export const BOARD_START: PinnedNote[] = [
  {
    id: 'start-1',
    text: 'Looking for someone who knows Arduino',
    meta: 'Lab · 2 hrs/week',
    x: 8,
    y: 15,
    phone: { x: 4, y: 10 },
    tilt: -3,
  },
  {
    id: 'start-2',
    text: 'Need a co-founder for a campus food app',
    meta: 'Canteen · 3 hrs/week',
    x: 38,
    y: 23,
    phone: { x: 52, y: 12 },
    tilt: 4,
  },
];

/** Free spots for the notes you pin, in the order they are offered. */
export const BOARD_SLOTS: Pick<PinnedNote, 'x' | 'y' | 'phone' | 'tilt'>[] = [
  { x: 69, y: 48, phone: { x: 51, y: 40 }, tilt: 3 },
  { x: 7, y: 57, phone: { x: 4, y: 40 }, tilt: -3 },
  { x: 69, y: 5, phone: { x: 27, y: 69 }, tilt: -2 },
];

// ---- Beat 4: walk the campus.

export type Ring = 'campus' | 'nearby' | 'city';

export const RINGS: { id: Ring; label: string }[] = [
  { id: 'campus', label: 'Your campus' },
  { id: 'nearby', label: 'Nearby campuses' },
  { id: 'city', label: 'Your city' },
];

export interface Stop {
  place: string;
  /** Drawing in assest/places (or a sign drawn in code for the city). */
  drawing: 'hostel' | 'library' | 'canteen' | 'lab' | 'gate' | 'city';
  who: Who;
  ask: string;
  ring: Ring;
}

export const STOPS: Stop[] = [
  {
    place: 'Hostel',
    drawing: 'hostel',
    who: 'meera',
    ask: 'Need a designer for the laundry app',
    ring: 'campus',
  },
  {
    place: 'Library',
    drawing: 'library',
    who: 'isha',
    ask: 'Looking for two people to interview first-years',
    ring: 'campus',
  },
  {
    place: 'Canteen',
    drawing: 'canteen',
    who: 'sana',
    ask: 'Need someone to write the menu bot replies',
    ring: 'campus',
  },
  {
    place: 'Lab',
    drawing: 'lab',
    who: 'kabir',
    ask: 'Building a soil sensor. Need a coder',
    ring: 'campus',
  },
  {
    place: 'Nearby campus',
    drawing: 'gate',
    who: 'nisha',
    ask: 'Two colleges, one fest. Need a growth person',
    ring: 'nearby',
  },
  {
    place: 'Your city',
    drawing: 'city',
    who: 'farhan',
    ask: 'Pitching to a city incubator. Need a deck',
    ring: 'city',
  },
];

// ---- Beat 5: what can you give?

export const GIVE_SKILLS = ['Design', 'Code', 'Write', 'Film', 'Hardware', 'Research'] as const;
export type GiveSkill = (typeof GIVE_SKILLS)[number];
export const GIVE_HOURS = [2, 4, 8] as const;
export type GiveHours = (typeof GIVE_HOURS)[number];

/** How the skill reads inside a sentence: "I can design for 4 hours a week." */
export const SKILL_VERB: Record<GiveSkill, string> = {
  Design: 'design',
  Code: 'code',
  Write: 'write',
  Film: 'film',
  Hardware: 'build hardware',
  Research: 'research',
};

export interface GiveAsk {
  who: Who;
  place: string;
  ask: string;
  hours: number;
}

export const GIVE_ASKS: Record<GiveSkill, GiveAsk[]> = {
  Design: [
    { who: 'dev', place: 'Hostel block C', ask: 'Screens for a laundry slot app', hours: 4 },
    { who: 'ishaan', place: 'Library', ask: 'A logo and poster for a quiz club', hours: 2 },
    { who: 'kabir', place: 'Lab', ask: 'The look of a soil sensor dashboard', hours: 6 },
    { who: 'nisha', place: 'Canteen', ask: 'Stickers for the fest launch', hours: 3 },
  ],
  Code: [
    { who: 'meera', place: 'Library', ask: 'Build the sign-up page for a notes club', hours: 4 },
    { who: 'farhan', place: 'Hostel block A', ask: 'A split-the-bill bot for the mess', hours: 3 },
    { who: 'isha', place: 'Library', ask: 'A form that books interview slots', hours: 2 },
    { who: 'riya', place: 'Canteen', ask: 'Upload page for the film society', hours: 8 },
  ],
  Write: [
    { who: 'dev', place: 'Lab', ask: 'Words for a hackathon landing page', hours: 2 },
    { who: 'nisha', place: 'Canteen', ask: 'Posts for the first two weeks of a club', hours: 4 },
    { who: 'kabir', place: 'Lab', ask: 'A clear guide for a soldering workshop', hours: 3 },
  ],
  Film: [
    { who: 'ishaan', place: 'Library', ask: 'A 60-second demo for a study app', hours: 4 },
    { who: 'sana', place: 'Hostel block C', ask: 'Short interviews with first-years', hours: 6 },
    { who: 'meera', place: 'Canteen', ask: 'A teaser for the design club show', hours: 2 },
  ],
  Hardware: [
    { who: 'dev', place: 'Lab', ask: 'Wire a door sensor for the laundry room', hours: 4 },
    { who: 'farhan', place: 'Hostel block A', ask: 'A coin counter for the canteen box', hours: 8 },
    { who: 'isha', place: 'Library', ask: 'A noise meter for the reading room', hours: 3 },
  ],
  Research: [
    { who: 'meera', place: 'Library', ask: 'Talk to ten students about laundry slots', hours: 4 },
    { who: 'riya', place: 'Canteen', ask: 'Find out what first-years want from clubs', hours: 2 },
    { who: 'ishaan', place: 'Lab', ask: 'Compare three campus marketplace apps', hours: 6 },
  ],
};

// ---- Beat 7: ventures (all examples).

export interface Venture {
  name: string;
  kind: string;
  place: string;
  pitch: string;
  /** Index into STAGES of where the team is now. */
  stage: 0 | 1 | 2;
  team: Who[];
  lookingFor: string;
  hours: string;
}

export const STAGES = ['Idea', 'Building', 'Testing'] as const;

export const VENTURES: Venture[] = [
  {
    name: 'Washr',
    kind: 'App',
    place: 'Hostel block C',
    pitch: 'Book a washing machine slot from your room, and get a ping when it is free.',
    stage: 1,
    team: ['dev', 'sana'],
    lookingFor: 'A designer',
    hours: '3 hrs a week',
  },
  {
    name: 'Tiffin Run',
    kind: 'Service',
    place: 'Canteen',
    pitch: 'Order lunch before class ends and pick it up without the queue.',
    stage: 2,
    team: ['farhan', 'nisha', 'riya'],
    lookingFor: 'A coder',
    hours: '4 hrs a week',
  },
  {
    name: 'Bench',
    kind: 'Club',
    place: 'Library',
    pitch: 'Find a study partner for the same subject, at the same table, tonight.',
    stage: 0,
    team: ['isha'],
    lookingFor: 'A researcher',
    hours: '2 hrs a week',
  },
  {
    name: 'Seniors Say',
    kind: 'Media',
    place: 'Hostel block A',
    pitch: 'Short videos where seniors answer the questions first-years are shy to ask.',
    stage: 1,
    team: ['riya', 'ishaan'],
    lookingFor: 'A writer',
    hours: '3 hrs a week',
  },
  {
    name: 'Fest Desk',
    kind: 'Tool',
    place: 'Lab',
    pitch: 'One sheet for every fest volunteer: who is where, and what still needs doing.',
    stage: 0,
    team: ['kabir', 'meera'],
    lookingFor: 'A growth person',
    hours: '4 hrs a week',
  },
];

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
  lost: 'Oh no. Your ask is getting buried.',
  board: 'Pin it! People nearby will see it.',
  walk: 'Everyone here is asking for something.',
  give: 'What are you good at?',
  team: 'Look who showed up.',
  showcase: 'These all started with one ask.',
  faq: 'Ask away. Nothing is a silly question.',
  join: 'Saving you a seat, {skill} person.',
} as const;
