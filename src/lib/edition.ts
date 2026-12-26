/** A copy of a book made for other people: only the chosen pages, and only what was written on them. */
import { mediaIds, type Book, type DocNode, type Dressed, type Media, type Page, type Song } from './model';
import { written } from './print';

export type EditionPage = { id: string; title: string; createdAt: number; doc: DocNode };
export type Edition = Dressed & { author: string; finishedAt?: number; pages: EditionPage[]; media: Media[]; song?: Song };

export function makeEdition(book: Book, pages: Page[], author: string): Edition {
  const { title, cloth, ink, guideId, cover, finishedAt, song } = book;
  return {
    title,
    cloth,
    ink,
    guideId,
    cover,
    finishedAt,
    author,
    song,
    pages: pages.map((p) => ({ id: p.id, title: p.title, createdAt: p.createdAt, doc: { type: 'doc', content: written(p.doc, pages) } })),
    // Files taken off a page stay in the book until the next launch, so they have to be left out by hand.
    media: pages.flatMap((p) => p.media.filter((m) => mediaIds(p.doc).has(m.id))),
  };
}

let shown: { bookId: string; edition: Edition } | null = null;
/** The copy being looked over before it's shared. */
export const previewEdition = (bookId: string, edition: Edition) => {
  shown = { bookId, edition };
};
export const editionInPreview = () => shown;
