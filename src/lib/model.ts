import type { Answers } from './onboarding';
import { isLogged } from './trackers';

/** Types and pure helpers shared by the native app and the book's web view. No native imports here. */

export type Align = 'left' | 'center' | 'right';

/**
 * A photo or video file kept in app storage. Where it sits on the page is recorded in the page's document.
 * In a journal written with others, `uri` is empty until the file has arrived, and `theirs` marks one that someone else sent.
 */
export type Media = { id: string; kind: 'photo' | 'video'; uri: string; width: number; height: number; theirs?: true };

/** A song of the writer's own, heard by whoever reads the copy they share. `uri` is empty on a device that hasn't got the file. */
export type Song = { id: string; name: string; ext: 'mp3' | 'm4a' | 'aac' | 'wav'; uri: string };

/** A node of the page's document, in the editor's own JSON format. */
export type DocNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, any>;
  marks?: { type: string; attrs?: Record<string, any> }[];
  content?: DocNode[];
};

export type Page = {
  id: string;
  createdAt: number;
  title: string;
  doc: DocNode | null;
  media: Media[];
  /** The title a guided book was printed with. On its own it doesn't count as writing. */
  printed?: string;
  /** Printed by a template at the end of its journal, for writing on next. Every device adds its own. */
  spare?: true;
};

/**
 * A journal written with others: its id online, which account of the reader's writes in it, and whether that account owns it.
 * `look` is how everyone's copy was dressed when this one last followed it.
 */
export type Together = { id: string; me: string; mine: boolean; look?: string };

export type CoverLayout = 'band' | 'plate' | 'over';

/** How the reader has dressed a book. `cloth` and `ink` on the book colour the binding whatever is printed on it. */
export type Cover = {
  /** A painting's id, if it wears one. */
  art?: string;
  /** Or a picture of the reader's own. */
  photo?: Media;
  layout: CoverLayout;
  face: string;
  byline: string;
};

/** A guided book without a `cover` keeps the one it was printed with. */
export type Book = {
  id: string;
  title: string;
  cloth: string;
  ink: string;
  createdAt: number;
  pages: Page[];
  shelfId?: string;
  guideId?: string;
  cover?: Cover;
  /** When the reader declared it done, if they have. */
  finishedAt?: number;
  song?: Song;
  /** The link its shared copy is read at, while there is one. */
  link?: string;
  /** Where it is written, if not at a plain desk; see places.ts. */
  place?: string;
  together?: Together;
  /** Opened from a link and not kept yet: it lives only in its tab until they sign in. See keepDraft in store.ts. */
  draft?: boolean;
  /** The account it's saved to, once it has been. Shown only while that account is the one in use here. */
  saved?: string;
};
export type Dressed = Pick<Book, 'title' | 'cloth' | 'ink' | 'guideId' | 'cover'>;

/** A shelf gathers books on one subject. A book stands on one shelf at a time. */
export type Shelf = { id: string; name: string; createdAt: number };

/** How far they've read in a PDF. The PDF itself is never kept. `uri` is where Android can find it again. */
export type Reading = { name: string; size: number; uri?: string; page: number; pages: number };

/** Who is writing here. The name, birthday and answers are saved to their account; the rest belongs to this device. */
export type Reader = {
  name: string;
  /** As YYYY-MM-DD. The website asks on the first visit; the app has it in the profile. */
  birthday?: string;
  since: number;
  sounds: boolean;
  /** When they finished the welcome, and what they told Marcus. */
  welcomedAt?: number;
  answers?: Answers;
  /** Off once they've silenced the welcome's music. */
  music?: boolean;
  /** Off once they've silenced the places they write in. */
  ambience?: boolean;
  /** Whether they've folded the menu on a wide screen down to its icons. */
  slimMenu?: boolean;
  /** Whether journals here are saved to the account. Unset until they've signed in or been asked. */
  online?: boolean;
  /** The account the name and shelves are saved to, once they have been. */
  saved?: string;
  /** When they wrote here: one time for each day, oldest first. A page only knows the day it was begun. */
  wrote?: number[];
  /** Their place in each PDF they've read, latest first. */
  reading?: Reading[];
};

/** What the editor needs to know to set a newly picked file into the page. */
export type Placed = { id: string; kind: Media['kind']; ratio: number };

const LISTS = ['bulletList', 'orderedList', 'taskList'];

/** Printed questions don't count: only what the reader has added does. */
export function hasContent(node: DocNode | null | undefined): boolean {
  if (!node) return false;
  if (node.text || node.type === 'picture' || LISTS.includes(node.type ?? '') || isLogged(node)) return true;
  return (node.content ?? []).some(hasContent);
}

export const isBlank = (p: Page) => (!p.title || p.title === p.printed) && !hasContent(p.doc);

export function pageCount(book: Book) {
  const n = book.pages.filter((p) => !isBlank(p)).length;
  return n === 0 ? 'Nothing written yet' : n === 1 ? '1 page' : `${n} pages`;
}

export const ratioOf = (m: { width: number; height: number }) => (m.width > 0 && m.height > 0 ? m.width / m.height : 1);

/** A printed question with blank lines under it to answer on. */
export function questionNodes(text: string, lines: number, by?: string): DocNode[] {
  return [{ type: 'prompt', attrs: { text, by: by ?? null } }, ...Array.from({ length: lines }, () => ({ type: 'paragraph' }))];
}

/** Wide pictures start across the page; tall ones start at the side with writing next to them. */
export const pictureNode = ({ id, kind, ratio }: Placed): DocNode => ({
  type: 'picture',
  attrs: { mediaId: id, kind, ratio, size: ratio < 1 ? 0.5 : 1, align: 'left' },
});

export function mediaIds(node: DocNode | null, found = new Set<string>()) {
  if (node?.type === 'picture') found.add(node.attrs?.mediaId);
  node?.content?.forEach((n) => mediaIds(n, found));
  return found;
}
