/** Journals set up for one purpose, with trackers or questions printed on every new page. No native imports here: the book's web view uses this file too. */
import type { Guide } from './guided';
import { questionNodes, type DocNode, type Page } from './model';
import { BLANK, type Tracker } from './trackers';

type Printed = { title: string; doc: DocNode };
export type Template = Guide & {
  /** What's on its pages, for someone deciding. */
  inside: string[];
  /** What the button that adds another one is called. */
  add?: { type: Tracker; label: string };
  /** Pages it opens with, before the first that's written on. */
  first: Printed[];
  next: Printed;
};

const track = (type: Tracker, more: Record<string, unknown> = {}): DocNode => ({ type, attrs: { ...BLANK[type], ...more } });
const line = (): DocNode => ({ type: 'paragraph' });
const page = (title: string, ...content: DocNode[]): Printed => ({ title, doc: { type: 'doc', content } });
const MINE = { author: '', template: true as const, sections: [] };

export const TEMPLATES: Template[] = [
  {
    ...MINE,
    id: 'gym-progress',
    title: 'Gym Progress',
    topic: 'Health',
    about: 'Choose a program for home or the gym, change anything you like, and start. Log every set in kilograms or pounds, see what you did last time, and watch a calendar mark the days you trained.',
    source: 'The exercise list is Free Exercise DB, which is in the public domain.',
    inside: ['Bodyweight programs for training at home', 'Push pull legs, bro split, upper lower, and anterior posterior for the gym', 'A calendar of your workouts, and how your lifts have grown', 'Almost 900 exercises to pick from, or add your own', 'Weight and reps for every set, in kg or lb', 'A place for progress photos'],
    add: { type: 'workout', label: 'Add a workout' },
    first: [page('Training calendar', track('calendar', { sport: 'gym' }), line())],
    next: page('Workout', track('workout'), track('slot', { text: 'Add a progress photo' }), ...questionNodes('How did it feel?', 4)),
    more: ['What felt stronger than last time?', 'What will you change next session?', 'How did you sleep, and could you feel it?', 'Which lift needs the most work?', 'What nearly stopped you coming today?'],
  },
  {
    ...MINE,
    id: 'running-progress',
    title: 'Running Progress',
    topic: 'Health',
    about: 'Write down how far and how long, and Papyr works out your pace. Add a Strava screenshot or a photo from the route, and watch the weeks add up.',
    source: 'Papyr doesn’t connect to Strava. You add your own screenshots.',
    inside: ['A calendar of your runs, and the distance you cover each week', 'Distance, time and pace, in kilometres or miles', 'A place for a Strava screenshot or a photo', 'Your longest run and fastest pace'],
    add: { type: 'run', label: 'Add a run' },
    first: [page('Running calendar', track('calendar', { sport: 'run' }), line())],
    next: page('Run', track('run'), track('slot', { text: 'Add a Strava screenshot or photo' }), ...questionNodes('How did it go?', 5)),
    more: ['What did you notice along the way?', 'Where did it get hard, and what did you do?', 'What were your legs telling you?', 'What would you like to run next?'],
  },
  {
    ...MINE,
    id: 'coding-notes',
    title: 'Coding Documentation',
    topic: 'Learning',
    about: 'Paste your code and it’s set out in colour, ready to read. Under it, write what it does and what it taught you.',
    source: 'Papyr shows your code. It doesn’t run it.',
    inside: ['Your code, in colour, in 18 languages', 'What it does, in your own words', 'What you learned from it'],
    add: { type: 'codeCard', label: 'Add code' },
    first: [],
    next: page('Code', track('codeCard'), ...questionNodes('What does it do?', 3), ...questionNodes('What did I learn?', 3)),
    more: ['What went wrong before it worked?', 'What would I do differently next time?', 'Which line took me longest to understand?', 'Where else could I use this?', 'How would I explain this to someone just starting?'],
  },
  {
    ...MINE,
    id: 'brain-dump',
    title: 'Brain Dump',
    topic: 'Mental health',
    about: 'Empty your head onto the page. No order, no tidying. When it’s all out, pick what matters.',
    source: 'Written for Papyr.',
    inside: ['A long open space for everything on your mind', 'What needs you this week', 'What you can let go of'],
    first: [],
    next: page('Brain dump', ...questionNodes('What’s on your mind? Write all of it, in any order.', 9), ...questionNodes('Which of these needs you this week?', 3), ...questionNodes('What can you let go of?', 2)),
    more: ['What keeps coming back?', 'What are you putting off?', 'What’s taking up more room than it deserves?', 'Who do you need to talk to?', 'What would make tomorrow lighter?'],
  },
  {
    ...MINE,
    id: 'learning-log',
    title: 'Learning Journal',
    topic: 'Learning',
    about: 'One page for each thing you learn: what it is, how you’d explain it, and where you’ll use it.',
    source: 'Written for Papyr.',
    inside: ['What you learned', 'How you’d explain it to a friend', 'What’s still unclear', 'Where you’ll use it'],
    first: [],
    next: page('Today I learned', ...questionNodes('What did I learn?', 4), ...questionNodes('How would I explain it to a friend?', 3), ...questionNodes('What’s still unclear?', 2), ...questionNodes('Where will I use it?', 2)),
    more: ['What surprised me?', 'What did I believe before that I don’t now?', 'What question should I ask next?', 'What does this remind me of?', 'What can I still remember from last week?'],
  },
];

export const templateById = (id?: string) => TEMPLATES.find((t) => t.id === id);

/** The next page of a template's journal. It keeps to the units, or the language, that were used last. */
export function nextPrinted(id: string | undefined, pages: Page[]): Printed | undefined {
  const template = templateById(id);
  if (!template) return undefined;
  const { next, add } = template;
  const key = add?.type === 'codeCard' ? 'language' : 'unit';
  const last = add && pages.flatMap((p) => p.doc?.content ?? []).findLast((n) => n.type === add.type)?.attrs?.[key];
  return last ? { ...next, doc: { ...next.doc, content: next.doc.content?.map((n) => (n.type === add.type ? { ...n, attrs: { ...n.attrs, [key]: last } } : n)) } } : next;
}
