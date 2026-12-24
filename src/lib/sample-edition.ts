/** A made-up book for trying the reader at /read/sample while developing. */
import type { Edition } from './edition';
import type { DocNode } from './model';

const p = (text: string): DocNode => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : undefined });
const q = (text: string): DocNode => ({ type: 'prompt', attrs: { text, by: null } });
const doc = (...content: DocNode[]): DocNode => ({ type: 'doc', content });
const day = (d: number) => new Date(2026, 10, d).getTime();

export const SAMPLE_PHOTO = 'sample-photo';
export const SAMPLE: Edition = {
  title: 'The Year We Moved North',
  cloth: '#24363F',
  ink: '#FFFFFF',
  cover: { art: 'northeaster', layout: 'band', face: 'garamond', byline: 'Sample Author' },
  author: 'Sample Author',
  finishedAt: day(30),
  media: [{ id: SAMPLE_PHOTO, kind: 'photo', uri: '', width: 800, height: 1160 }],
  pages: [
    {
      id: 'a',
      title: 'The house on the hill',
      createdAt: day(2),
      doc: doc(
        p('We arrived in the rain with everything we owned in a borrowed van. The key stuck. The kitchen light did not work. Nobody said what we were all thinking, which was that we had made a mistake.'),
        p(''),
        p('By the second week the rooms had started to sound like us. There was a chair everyone wanted, a stair that complained, a window where the first person awake would stand with a cup of tea and report on the weather as if the rest of us were at sea.'),
        p(''),
        p('I had imagined that a new place would make me a new person. It did not. What it did was take away the excuses I had been leaning on, one at a time, until I could see what was left. I was slower than I thought, and kinder, and much more afraid of the telephone.'),
        p(''),
        p('The neighbours came with bread, then advice, then a ladder. We learned which of them to ask about the boiler and which to ask about everything else. By the first frost we were lending the ladder to somebody newer than we were.'),
      ),
    },
    {
      id: 'b',
      title: 'Memories',
      createdAt: day(14),
      doc: doc(
        q('Favourite day:'),
        { type: 'picture', attrs: { mediaId: SAMPLE_PHOTO, kind: 'photo', ratio: 0.69, size: 0.45, align: 'left' } },
        p('The walk to the lighthouse, with the wind so loud we gave up talking and just pointed at things.'),
        q('Best meal:'),
        p('Soup from the pan, on the floor, before the table came.'),
        q('What do I want to keep doing?'),
        {
          type: 'taskList',
          content: ['Walk before breakfast', 'Write letters by hand', 'Ask for help sooner'].map((t, i) => ({ type: 'taskItem', attrs: { checked: i < 2 }, content: [p(t)] })),
        },
      ),
    },
    { id: 'c', title: 'Last page', createdAt: day(30), doc: doc(p('If you are reading this, you have probably sat in the chair by the window. Come back soon. The kettle is always nearly on.')) },
  ],
};
