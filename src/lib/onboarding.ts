/** What Marcus asks a new reader, and what the answers lead to. No native imports: the welcome's web view uses this too. */
import { GUIDES, guideById, type Guide } from './guided';

export type QuestionId = 'mind' | 'past' | 'stop' | 'when' | 'much' | 'sure';
/** The ids of the chosen options, by question. Only `mind` can hold more than one. */
export type Answers = Partial<Record<QuestionId, string[]>>;
type Option = { id: string; label: string };
type Question = { id: QuestionId; ask: string; many?: boolean; /** Marcus, before and after you answer. */ before: string; after: string; options: Option[] };

export const QUESTIONS: Question[] = [
  {
    id: 'mind',
    ask: 'What fills your mind most at night?',
    many: true,
    before: 'Mine was usually the war. And people.',
    after: 'Then we know where to begin.',
    options: [
      { id: 'work', label: 'Work and decisions' },
      { id: 'people', label: 'People I love' },
      { id: 'regret', label: 'Things I regret' },
      { id: 'next', label: 'What comes next' },
      { id: 'unnamed', label: 'I can’t name it yet' },
    ],
  },
  {
    id: 'past',
    ask: 'Have you kept a journal before?',
    before: 'I wrote on campaign, in a cold tent.',
    after: 'Good to know. We start from there.',
    options: [
      { id: 'still', label: 'Yes, I still do' },
      { id: 'stopped', label: 'I started and stopped' },
      { id: 'never', label: 'Never' },
      { id: 'hard-times', label: 'Only in hard times' },
    ],
  },
  {
    id: 'stop',
    ask: 'What usually gets in the way of writing?',
    before: 'Even I argued with myself in the morning.',
    after: 'That is common. We can work with it.',
    options: [
      { id: 'blank', label: 'I don’t know what to write' },
      { id: 'forget', label: 'I forget' },
      { id: 'time', label: 'I have no time' },
      { id: 'private', label: 'I worry someone will read it' },
      { id: 'nothing', label: 'Nothing really' },
    ],
  },
  {
    id: 'when',
    ask: 'When could you be alone with a page?',
    before: 'I like the hour before anyone needs me.',
    after: 'Guard that hour.',
    options: [
      { id: 'morning', label: 'When I wake up' },
      { id: 'midday', label: 'In the middle of the day' },
      { id: 'night', label: 'Before I sleep' },
      { id: 'loud', label: 'Whenever it gets loud' },
    ],
  },
  {
    id: 'much',
    ask: 'How long can you honestly give it?',
    before: 'Honestly. Not the answer you wish were true.',
    after: 'Small and kept beats grand and dropped.',
    options: [
      { id: 'sentence', label: 'One sentence' },
      { id: 'two', label: 'Two minutes' },
      { id: 'five', label: 'Five minutes' },
      { id: 'ten', label: 'Ten minutes or more' },
    ],
  },
  {
    id: 'sure',
    ask: 'Will you write here tomorrow?',
    before: 'I won’t be offended.',
    after: 'Thank you for telling me the truth.',
    options: [
      { id: 'yes', label: 'Yes, I need this' },
      { id: 'probably', label: 'Probably' },
      { id: 'maybe', label: 'Maybe, if something reminds me' },
      { id: 'no', label: 'Probably not' },
    ],
  },
];

const FOR_MIND: Record<string, string[]> = {
  work: ['five-buckets', 'own-the-day', 'like-play'],
  people: ['reading-people', 'annual-review', 'past-present-future'],
  regret: ['past-present-future', 'four-corners', 'quiet-mind'],
  next: ['lifes-task', 'anti-vision', 'feels-good'],
  unnamed: ['quiet-mind', 'daily-experiment', 'lifes-task'],
};

/** Three journals that suit what's on the reader's mind, taking turns between the things they named. */
export function suggestGuides(answers: Answers = {}, count = 3): Guide[] {
  const lists = (answers.mind?.length ? answers.mind : ['unnamed']).map((m) => FOR_MIND[m] ?? []);
  const ids = [0, 1, 2].flatMap((i) => lists.map((l) => l[i]));
  const picked = [...new Set(ids)].map(guideById).filter((g) => g !== undefined);
  return [...picked, ...GUIDES.filter((g) => !picked.includes(g))].slice(0, count);
}

/** The promise a reader made, in one line. Someone unsure is asked for less. */
export function promise({ when, much, sure }: Answers): string {
  const time = { morning: 'when you wake up', midday: 'in the middle of the day', night: 'before you sleep', loud: 'whenever it gets loud' }[when?.[0] ?? ''];
  const unsure = sure?.[0] === 'maybe' || sure?.[0] === 'no';
  const amount = unsure ? 'One sentence' : { sentence: 'One sentence', two: 'Two minutes', five: 'Five minutes', ten: 'Ten minutes' }[much?.[0] ?? ''];
  if (!time || !amount) return 'One sentence is enough to begin.';
  return `${amount}, ${time}. That is enough to begin.`;
}
