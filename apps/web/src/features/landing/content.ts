import type { CharacterLook } from '~/lib/character';

/**
 * Example content for the marketing page only. None of it is real data: the page says
 * "Example people, places and ventures on this page" in the footer and tags each venture card
 * "Example". The signed-in app never reads from this file.
 */

export interface Walker {
  name: string;
  skill: string;
  look: Partial<CharacterLook>;
}

export const WALKERS: [Walker, ...Walker[]] = [
  { name: 'Aarav', skill: 'Code', look: { hair: 'spiky', prop: 'laptop' } },
  { name: 'Meera', skill: 'Design', look: { hair: 'bun', prop: 'sketchpad' } },
  { name: 'Dev', skill: 'Film', look: { hair: 'fringe', prop: 'camera' } },
  { name: 'Kabir', skill: 'Hardware', look: { hair: 'beanie', prop: 'circuit' } },
  { name: 'Isha', skill: 'Research', look: { hair: 'ponytail', prop: 'clipboard' } },
  { name: 'Nisha', skill: 'Growth', look: { hair: 'headband', prop: 'megaphone' } },
];

/** S1: the class group chat. Row 1 is your ask; the five after it bury it. */
export const ASK = {
  text: 'Need a designer for a hostel laundry app. 4 hours a week. Anyone?',
  short: 'Need a designer for a hostel laundry app',
  meta: '4 hours a week · Hostel block C',
  time: '10:04',
};

export const CHAT = [
  { who: 'Ananya', text: 'lost a blue bottle near block C', time: '10:05' },
  { who: 'Sam', text: 'fest passes are open, link in bio', time: '10:05' },
  { who: 'Priya', text: 'who has the lab timetable', time: '10:06' },
  { who: 'Rohit', text: 'bump', time: '10:07' },
  { who: 'Kiran', text: 'notes?????', time: '10:08' },
];

export const REPLY = {
  who: 'Meera',
  text: 'Saw your ask on Begin. I design, and 4 hours a week works for me.',
  look: { hair: 'bun', prop: 'sketchpad' } as const,
};

/** S2: three steps, each a pair of characters meeting in the middle. */
export const STEPS = [
  {
    title: 'Pin what you need.',
    body: 'Say what you are making, who you need and for how many hours. Your ask stays up until the right person sees it.',
    tag: 'Your ask, pinned',
    pair: [
      { hair: 'spiky', prop: 'laptop' },
      { hair: 'bun', prop: 'sketchpad' },
    ],
  },
  {
    title: 'Walk your campus.',
    body: 'Your campus comes first, then nearby campuses, then your city. Everyone you pass is asking or offering something.',
    tag: 'Same campus, two blocks apart',
    pair: [
      { hair: 'beanie', prop: 'circuit' },
      { hair: 'ponytail', prop: 'clipboard' },
    ],
  },
  {
    title: 'Say hello, then start.',
    body: 'Send one short note. If it clicks, pull up a chair on their venture page and get going.',
    tag: 'A team of two by Friday',
    pair: [
      { hair: 'fringe', prop: 'camera' },
      { hair: 'headband', prop: 'megaphone' },
    ],
  },
] as const;

/** S3: the slash menu inside Begin, with what each command opens. */
export const SLASH_PROMPT = '/ What do you want to do?';
export const SLASH_MENU = [
  {
    key: 'discovery',
    label: 'Discovery',
    hint: 'Find people for what you need',
    preview: "Today's five: people on your campus who match your ask, with why you two would work.",
  },
  {
    key: 'ask',
    label: 'Post an ask',
    hint: 'Pin what you need on the board',
    preview: 'Say who you need and for how many hours. It shows up for your campus first.',
  },
  {
    key: 'venture',
    label: 'Start a venture',
    hint: 'Give your idea a page',
    preview: 'A page with the problem, your idea, how far it is and the seats still open.',
  },
  {
    key: 'calls',
    label: 'Open calls',
    hint: 'Help someone else build',
    preview: 'Asks from teams near you, with the hours and skills each one needs.',
  },
  {
    key: 'messages',
    label: 'Messages',
    hint: 'Talk about an ask',
    preview: 'One conversation per ask, so the details stay next to the work.',
  },
  {
    key: 'page',
    label: 'My page',
    hint: 'What you can give',
    preview: 'Your skills, your hours and what you are looking for, in one place.',
  },
] as const;

/** S4: what happens after you join. */
export const NEXT_STEPS = [
  { title: 'Make your page', body: 'Two minutes, from your phone.' },
  { title: 'Pin your first ask', body: 'Or say what you can give.' },
  { title: 'Say hello to one person', body: 'This week, on your own campus.' },
] as const;

export interface BoardNote {
  id: string;
  title: string;
  meta: string;
}

export const EXAMPLE_ASKS: BoardNote[] = [
  {
    id: 'laundry',
    title: 'Need a designer for a hostel laundry app',
    meta: '4 hrs a week · Hostel block C',
  },
  { id: 'hackathon', title: 'Want a teammate for the hackathon', meta: 'This weekend · Lab' },
  { id: 'demo', title: 'Looking for someone to film a demo', meta: 'One evening · Canteen' },
];

export const BOARD_START: BoardNote[] = [
  { id: 'arduino', title: 'Looking for someone who knows Arduino', meta: 'Lab · 2 hrs a week' },
  { id: 'food', title: 'Need a co-founder for a campus food app', meta: 'Canteen · 6 hrs a week' },
];

export type Area = 'campus' | 'nearby' | 'city';

export interface StreetStop {
  key: string;
  label: string;
  area: Area;
  building: 'hostel' | 'library' | 'canteen' | 'lab' | 'gate' | 'city';
  ask: { who: string; text: string };
  look: Partial<CharacterLook>;
}

export const STREET: StreetStop[] = [
  {
    key: 'hostel',
    label: 'Hostel',
    area: 'campus',
    building: 'hostel',
    ask: { who: 'Hostel · Meera', text: 'Need a designer for the laundry app' },
    look: { hair: 'bun', prop: 'sketchpad' },
  },
  {
    key: 'library',
    label: 'Library',
    area: 'campus',
    building: 'library',
    ask: { who: 'Library · Isha', text: 'Study group for the ML elective' },
    look: { hair: 'ponytail', prop: 'clipboard' },
  },
  {
    key: 'canteen',
    label: 'Canteen',
    area: 'campus',
    building: 'canteen',
    ask: { who: 'Canteen · Sana', text: 'Co-founder for a pre-order app' },
    look: { hair: 'bob', prop: 'notebook' },
  },
  {
    key: 'lab',
    label: 'Lab',
    area: 'campus',
    building: 'lab',
    ask: { who: 'Lab · Kabir', text: 'Someone who knows Arduino' },
    look: { hair: 'beanie', prop: 'circuit' },
  },
  {
    key: 'nearby',
    label: 'Nearby campus',
    area: 'nearby',
    building: 'gate',
    ask: { who: 'Nearby campus · Nisha', text: 'Film a 60 second demo for our startup' },
    look: { hair: 'headband', prop: 'camera' },
  },
  {
    key: 'city',
    label: 'Your city',
    area: 'city',
    building: 'city',
    ask: { who: 'Your city · Farhan', text: 'A finance student for our fintech idea' },
    look: { hair: 'curly', prop: 'laptop' },
  },
];

export const GIVE_SKILLS = ['Design', 'Code', 'Write', 'Film', 'Hardware', 'Research'] as const;
export const GIVE_HOURS = [2, 4, 8] as const;
export type GiveSkill = (typeof GIVE_SKILLS)[number];

export const GIVE_ASKS: Record<
  GiveSkill,
  { who: string; title: string; hours: number; look: Partial<CharacterLook> }[]
> = {
  Design: [
    {
      who: 'Dev · Hostel block C',
      title: 'Laundry slots app needs a booking screen',
      hours: 4,
      look: { hair: 'fringe' },
    },
    {
      who: 'Sana · Canteen',
      title: 'Menu redesign for a pre-order app',
      hours: 3,
      look: { hair: 'bob' },
    },
    {
      who: 'Nisha · Nearby campus',
      title: 'Pitch deck for a student startup',
      hours: 6,
      look: { hair: 'headband' },
    },
  ],
  Code: [
    {
      who: 'Meera · Hostel',
      title: 'Backend for a laundry queue',
      hours: 4,
      look: { hair: 'bun' },
    },
    {
      who: 'Isha · Library',
      title: 'Scraper for old question papers',
      hours: 2,
      look: { hair: 'ponytail' },
    },
    {
      who: 'Farhan · Your city',
      title: 'Prototype for a split-the-bill app',
      hours: 8,
      look: { hair: 'curly' },
    },
  ],
  Write: [
    {
      who: 'Dev · Lab',
      title: 'Help text for a student budgeting app',
      hours: 3,
      look: { hair: 'fringe' },
    },
    {
      who: 'Riya · Canteen',
      title: 'Script for a 60 second demo',
      hours: 2,
      look: { hair: 'bob' },
    },
    {
      who: 'Nisha · Nearby campus',
      title: 'Launch post for our fest app',
      hours: 2,
      look: { hair: 'headband' },
    },
  ],
  Film: [
    { who: 'Sana · Canteen', title: 'Shoot the queue at lunch', hours: 2, look: { hair: 'bob' } },
    {
      who: 'Kabir · Lab',
      title: 'Demo video for a sensor kit',
      hours: 4,
      look: { hair: 'beanie' },
    },
    {
      who: 'Farhan · Your city',
      title: 'Interviews for a startup reel',
      hours: 8,
      look: { hair: 'curly' },
    },
  ],
  Hardware: [
    {
      who: 'Dev · Lab',
      title: '3D print a case for our prototype',
      hours: 2,
      look: { hair: 'fringe' },
    },
    {
      who: 'Isha · Hostel block A',
      title: 'Wire a door sensor for the laundry room',
      hours: 4,
      look: { hair: 'ponytail' },
    },
    {
      who: 'Farhan · Your city',
      title: 'Build a small weather station',
      hours: 8,
      look: { hair: 'curly' },
    },
  ],
  Research: [
    { who: 'Meera · Hostel', title: 'Survey 30 hostel students', hours: 2, look: { hair: 'bun' } },
    {
      who: 'Kabir · Library',
      title: 'Find papers on low-cost sensors',
      hours: 4,
      look: { hair: 'beanie' },
    },
    {
      who: 'Nisha · Nearby campus',
      title: 'Size the market for campus food',
      hours: 6,
      look: { hair: 'headband' },
    },
  ],
};

export interface ExampleVenture {
  key: string;
  name: string;
  type: string;
  place: string;
  line: string;
  stage: number;
  lookingFor: string;
  hours: string;
  dark?: boolean;
}

export const VENTURES: [ExampleVenture, ...ExampleVenture[]] = [
  {
    key: 'washr',
    name: 'Washr',
    type: 'App',
    place: 'Hostel block C',
    line: 'See which washing machine is free before you carry the bucket down three floors.',
    stage: 2,
    lookingFor: 'Backend help',
    hours: '4 hrs a week',
  },
  {
    key: 'tiffin',
    name: 'Tiffin Run',
    type: 'App',
    place: 'Main canteen',
    line: 'Order before the bell and pick it up without standing in the queue.',
    stage: 1,
    lookingFor: 'A designer',
    hours: '3 hrs a week',
    dark: true,
  },
  {
    key: 'bench',
    name: 'Bench',
    type: 'Hardware',
    place: 'Electronics lab',
    line: 'A booking sheet for every oscilloscope, with a light on the bench when it is taken.',
    stage: 1,
    lookingFor: 'A tester',
    hours: '2 hrs a week',
  },
  {
    key: 'seniors',
    name: 'Seniors Say',
    type: 'Media',
    place: 'Whole campus',
    line: 'Two-minute videos where seniors explain the subject they wish someone had explained to them.',
    stage: 0,
    lookingFor: 'An editor',
    hours: '5 hrs a week',
    dark: true,
  },
  {
    key: 'fest',
    name: 'Fest Desk',
    type: 'Service',
    place: 'Student council',
    line: 'One desk for passes, volunteers and the schedule, so nobody asks the same question forty times.',
    stage: 2,
    lookingFor: 'Someone for outreach',
    hours: '6 hrs a week',
  },
];

export type FaqTopic = 'Starting out' | 'Ideas and privacy' | 'Teams and time';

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

export const ROLES = ['Founder', 'Builder', 'Curious'] as const;
