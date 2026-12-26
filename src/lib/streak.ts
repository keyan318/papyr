import type { Book, DocNode, Reader } from './model';
import { isBlank } from './model';
import { loggedAmount } from './trackers';

/** How much of the reader's own is on a page: its letters, and its pictures. Printed questions don't count. */
export const amount = (n: DocNode | null | undefined): number => (n ? (n.text?.length ?? 0) + (n.type === 'picture' ? 1 : loggedAmount(n)) + (n.content ?? []).reduce((sum, c) => sum + amount(c), 0) : 0);

/**
 * When the reader has written: the days they were seen to, and the days their pages were begun.
 * Pages in a journal written with others may be someone else's, so only what was seen here counts for those.
 */
export const writtenTimes = (books: Book[], { wrote }: Pick<Reader, 'wrote'>): number[] => [...(wrote ?? []), ...books.filter((b) => !b.together).flatMap((b) => b.pages.filter((p) => !isBlank(p)).map((p) => p.createdAt))];

/** How many days in a row they've written, up to today. Until today is over, a day not written yet doesn't end it. */
export function streakOf(times: number[], now: Date): { days: number; today: boolean } {
  const written = new Set(times.map((t) => new Date(t).toDateString()));
  const today = written.has(now.toDateString());
  // By the calendar, not by adding hours: some days have 23 or 25.
  const before = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n).toDateString();
  const from = today ? 0 : 1;
  let days = 0;
  while (written.has(before(from + days))) days++;
  return { days, today };
}
