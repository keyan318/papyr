import { isBlank, type Book } from '@/lib/model';

const DAY = 24 * 60 * 60 * 1000;

/** What Marcus says at the door: the time of day, then one line that depends on how the writing is going. */
export function greeting(books: Book[], { name, welcomedAt }: { name: string; welcomedAt?: number }, now: number): { hello: string; line: string } {
  const hour = new Date(now).getHours();
  const time = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening';
  const hello = name.trim() ? `${time}, ${name.trim()}` : time;
  const pages = books.flatMap((b) => b.pages).filter((p) => !isBlank(p));
  const last = pages.reduce((t, p) => Math.max(t, p.createdAt), 0);

  if (!books.length) return { hello, line: 'There is room here for your first journal.' };
  if (!pages.length) {
    const justCame = welcomedAt !== undefined && now - welcomedAt < DAY;
    return { hello: justCame ? 'Welcome to Papyr' : hello, line: 'Your first page is ready. One sentence is enough.' };
  }
  if (new Date(last).toDateString() === new Date(now).toDateString()) return { hello, line: 'You started a page today. Come back to it whenever you like.' };
  if (now - last > 7 * DAY) return { hello, line: 'It has been a while. That happens. Begin with one sentence.' };
  if (hour >= 5 && hour < 12) return { hello, line: 'What do you want to do well today?' };
  if (hour >= 12 && hour < 18) return { hello, line: 'Take a minute for yourself before the rest of the day.' };
  return { hello, line: 'What stayed with you today? Put it down here, then rest.' };
}

/** What he says when he's tapped, in turn: things worth a sentence on the page. */
export const ASIDES: { look: 'calm' | 'glad' | 'think'; text: string }[] = [
  { look: 'think', text: 'What took up most of your mind today?' },
  { look: 'glad', text: 'Who was kind to you this week? Write down their name.' },
  { look: 'calm', text: 'What part of it is up to you, and what part isn’t?' },
  { look: 'think', text: 'What are you putting off? Write down why.' },
  { look: 'glad', text: 'What went better than you feared?' },
  { look: 'think', text: 'What would you tell a friend in your place?' },
  { look: 'calm', text: 'Slow down. One sentence, then the next.' },
  { look: 'glad', text: 'You can tap me all day. I would rather you wrote.' },
];
