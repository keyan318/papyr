import { useSyncExternalStore } from 'react';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { browserPreview, closeUp, dropBrowserFile, keepBrowserFile, loadLibrary, makeBackup, onSavedElsewhere, readBackup, saveLibrary, stash } from '@/lib/browser-store';
import { GUIDE_ART } from '@/lib/covers';
import { guideById, guidePages, guideTitle, questionNodes } from '@/lib/guided';
import { migrate, newPage, uid, withBlankEnd } from '@/lib/migrate';
import { isBlank, mediaIds, ratioOf, type Book, type DocNode, type Dressed, type Media, type Page, type Placed, type Reader, type Shelf } from '@/lib/model';
import type { Answers } from '@/lib/onboarding';
import { makePreview } from '@/lib/preview';

export const COVERS = [
  { cloth: '#2F49A6', ink: '#FFFFFF' },
  { cloth: '#1D5B4C', ink: '#FFFFFF' },
  { cloth: '#7E2A4B', ink: '#FFFFFF' },
  { cloth: '#EDB02E', ink: '#1E2A56' },
  { cloth: '#F0A9B4', ink: '#1E2A56' },
  { cloth: '#8FC1DC', ink: '#1E2A56' },
] as const;

let books: Book[] = [];
let shelves: Shelf[] = [];
let reader: Reader = { name: '', since: Date.now(), sounds: true };
let loaded = false;
const listeners = new Set<() => void>();

const web = Platform.OS === 'web';
const dataFile = () => new File(Paths.document, 'papyr-books.json');
const mediaDir = () => new Directory(Paths.document, 'media');
const previewFile = (id: string) => new File(mediaDir(), `${id}.preview.jpg`);

function emit() {
  listeners.forEach((l) => l());
}

let saving: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;
/** Set while the page is on its way out: there may not be time to wait for a pause in the typing. */
let leaving = false;
/** True while the last changes haven't been written. Only browsers run out of room in the ordinary way of things. */
let unsaved = false;

function saveToBrowser() {
  clearTimeout(timer);
  timer = undefined;
  saving = saving
    .then(() => saveLibrary({ books, shelves, reader }))
    .then(
      () => false,
      (e) => {
        console.warn('Could not save books', e);
        return true;
      },
    )
    .then((failed) => {
      if (failed === unsaved) return;
      unsaved = failed;
      emit();
    });
}

/** Debounced so typing doesn't rewrite the file on every keystroke. */
function persist() {
  clearTimeout(timer);
  if (web) {
    if (leaving) stash({ books, shelves, reader });
    timer = setTimeout(saveToBrowser, 400);
    return;
  }
  timer = setTimeout(() => {
    const json = JSON.stringify({ books, shelves, reader });
    saving = saving.then(async () => {
      try {
        const f = dataFile();
        if (!f.exists) f.create();
        await f.write(json);
      } catch (e) {
        console.warn('Could not save books', e);
      }
    });
  }, 400);
}

function commit(next: Book[]) {
  books = next;
  emit();
  persist();
}

/**
 * iOS can move the app's container between updates, so media paths are rebuilt from the file name.
 * Files taken off a page are only deleted here, at launch, so that undo can still bring them back.
 */
function tidyMedia(list: Book[]): Book[] {
  const dir = mediaDir();
  return list.map((b) => ({
    ...b,
    cover: b.cover?.photo ? { ...b.cover, photo: { ...b.cover.photo, uri: new File(dir, b.cover.photo.uri.split('/').pop() ?? '').uri } } : b.cover,
    pages: b.pages.map((p) => {
      const used = mediaIds(p.doc);
      const media = p.media.map((m) => ({ ...m, uri: new File(dir, m.uri.split('/').pop() ?? '').uri }));
      media.filter((m) => !used.has(m.id)).forEach(deleteMedia);
      return { ...p, media: media.filter((m) => used.has(m.id)) };
    }),
  }));
}

/** Books another tab has changed, counted, so an open one knows to be drawn afresh. */
const replacements = new Map<string, number>();

let watching = false;
function watchBrowser() {
  if (watching) return;
  watching = true;
  const stashNow = () => stash({ books, shelves, reader });
  // The journal sends its last words on `pagehide` too, so this is listening first. Papyr also sends that event itself when a journal is closed.
  window.addEventListener(
    'pagehide',
    (e) => {
      if (!e.isTrusted) return;
      leaving = true;
      stashNow();
      closeUp();
    },
    true,
  );
  // Brought back by the Back button just as it was left, with an old library in hand.
  window.addEventListener('pageshow', (e) => e.persisted && window.location.reload());
  // A phone may close a hidden page without another word.
  document.addEventListener('visibilitychange', () => {
    leaving = document.visibilityState === 'hidden';
    if (leaving) stashNow();
  });
  onSavedElsewhere(
    () => ({ books, shelves, reader }),
    (library, replaced) => {
      books = library.books;
      shelves = library.shelves;
      if (library.reader) reader = library.reader;
      replaced.forEach((id) => replacements.set(id, (replacements.get(id) ?? 0) + 1));
      emit();
    },
  );
}

export async function loadBooks() {
  if (web) {
    try {
      const saved = await loadLibrary();
      books = saved.books;
      shelves = saved.shelves;
      if (saved.reader) reader = saved.reader;
      watchBrowser();
    } catch (e) {
      console.warn('Could not load books', e);
      unsaved = true;
    }
    loaded = true;
    emit();
    return;
  }
  try {
    const f = dataFile();
    if (f.exists) {
      const saved = JSON.parse(await f.text());
      // Earlier builds saved a bare list of books.
      const list = Array.isArray(saved) ? saved : saved.books;
      books = tidyMedia(migrate(list));
      shelves = saved.shelves ?? [];
      const first = books.reduce((t, b) => Math.min(t, b.createdAt || t), Date.now());
      reader = { ...reader, since: first, ...saved.reader };
    }
  } catch (e) {
    console.warn('Could not load books', e);
    // Set the unreadable file aside, so the next save can't overwrite what's in it.
    try {
      await dataFile().copy(new File(Paths.document, `papyr-books-unreadable-${Date.now()}.json`));
    } catch {}
  }
  loaded = true;
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** What a page prepared on a server was drawn from: nothing loaded yet. The browser has to start from the same. */
const BEFORE = { books, shelves, reader };

export const useBooks = () => useSyncExternalStore(subscribe, () => books, () => BEFORE.books);
export const useBooksLoaded = () => useSyncExternalStore(subscribe, () => loaded, () => false);
export const useBook = (id: string) => useBooks().find((b) => b.id === id);
/** Changes whenever another tab has written in this book. */
export const useReplaced = (id: string) => useSyncExternalStore(subscribe, () => replacements.get(id) ?? 0, () => 0);
export const useUnsaved = () => useSyncExternalStore(subscribe, () => unsaved, () => false);

export const useShelves = () => useSyncExternalStore(subscribe, () => shelves, () => BEFORE.shelves);
export const useReader = () => useSyncExternalStore(subscribe, () => reader, () => BEFORE.reader);
export const currentReader = () => reader;
export const soundsOn = () => reader.sounds;
/** Nobody has been welcomed here and nothing has been made, so this is someone new. */
export const useFirstVisit = () => {
  const { welcomedAt } = useReader();
  const made = useBooks().length;
  return useBooksLoaded() && !welcomedAt && made === 0;
};

export function updateReader(change: Partial<Reader>) {
  reader = { ...reader, ...change };
  commit(books);
}

/** Creates a shelf, or renames it, and stands exactly these books on it. */
export function saveShelf(id: string | null, name: string, bookIds: string[]): string {
  const shelf = shelves.find((s) => s.id === id) ?? { id: uid(), name, createdAt: Date.now() };
  shelves = id ? shelves.map((s) => (s.id === id ? { ...s, name } : s)) : [...shelves, shelf];
  commit(
    books.map((b) => {
      if (bookIds.includes(b.id)) return { ...b, shelfId: shelf.id };
      return b.shelfId === shelf.id ? { ...b, shelfId: undefined } : b;
    }),
  );
  return shelf.id;
}

/** Takes a shelf down. Its books are kept, and go back to the unsorted pile. */
export function deleteShelf(id: string) {
  shelves = shelves.filter((s) => s.id !== id);
  commit(books.map((b) => (b.shelfId === id ? { ...b, shelfId: undefined } : b)));
}

export function moveBook(bookId: string, shelfId: string | undefined) {
  commit(books.map((b) => (b.id === bookId ? { ...b, shelfId } : b)));
}

/** Copies a picked file into app storage, because picker URIs are temporary. */
async function keepFile(a: PickedMedia): Promise<Media> {
  const kind = a.type === 'video' ? 'video' : 'photo';
  const id = uid();
  let uri = a.uri;
  if (web) {
    // A picture the browser can't draw would be an empty frame for ever.
    if (!a.width || !a.height) throw new Error(kind === 'video' ? 'This browser can’t play that video. Try an MP4.' : 'This browser can’t show that photo. Try a JPEG or PNG.');
    uri = await keepBrowserFile(id, a.uri);
  } else {
    const dir = mediaDir();
    if (!dir.exists) dir.create();
    const src = new File(a.uri);
    const ext = (src.name.split('.').pop() || (kind === 'video' ? 'mp4' : 'jpg')).toLowerCase();
    const dest = new File(dir, `${id}.${ext}`);
    await src.copy(dest);
    uri = dest.uri;
  }
  return { id, kind, uri, width: a.width, height: a.height };
}

/** A cover design with its photo, if newly picked, moved into app storage. */
async function settle(look: Dressed): Promise<Dressed> {
  const title = look.title.trim() || 'Untitled';
  const photo = look.cover?.photo;
  if (!look.cover || !photo || photo.id) return { ...look, title };
  return { ...look, title, cover: { ...look.cover, photo: await keepFile(photo) } };
}

export async function createBook(look: Dressed, shelfId?: string, place?: string): Promise<string> {
  const id = uid();
  const settled = await settle(look);
  commit([{ ...settled, id, createdAt: Date.now(), pages: [newPage()], shelfId, place }, ...books]);
  return id;
}

export async function redesignBook(id: string, look: Dressed) {
  const settled = await settle(look);
  const old = books.find((b) => b.id === id)?.cover?.photo;
  commit(books.map((b) => (b.id === id ? { ...b, ...settled, cover: settled.cover } : b)));
  if (old && old.id !== settled.cover?.photo?.id) deleteMedia(old);
}

/** Starts a guided journal and stands it on the shelf for its subject, putting that shelf up if need be. */
export function createGuidedBook(guideId: string): string | null {
  const guide = guideById(guideId);
  if (!guide) return null;
  let shelf = shelves.find((s) => s.name.trim().toLowerCase() === guide.topic.toLowerCase());
  if (!shelf) {
    shelf = { id: uid(), name: guide.topic, createdAt: Date.now() };
    shelves = [...shelves, shelf];
  }
  const id = uid();
  const pages = guidePages(guide).map((p) => ({ ...newPage(), ...p, printed: p.title }));
  commit([{ id, title: guideTitle(guide), cloth: GUIDE_ART[guideId].cloth, ink: GUIDE_ART[guideId].ink, createdAt: Date.now(), pages, shelfId: shelf.id, guideId }, ...books]);
  return id;
}

/**
 * Turns Marcus's journal to a page with this question on it, starting the journal the first time.
 * A question that was left unanswered gives up its page to the next one, so none are left lying empty.
 */
export function askMarcus(question: { text: string; by: string }): { id: string; page: number } {
  const book: Book = books.find((b) => b.guideId === 'marcus') ?? { id: uid(), title: 'Marcus’s journal', cloth: GUIDE_ART.marcus.cloth, ink: GUIDE_ART.marcus.ink, createdAt: Date.now(), pages: [], guideId: 'marcus' };
  const last = book.pages.at(-1);
  const written = last && isBlank(last) ? book.pages.slice(0, -1) : book.pages;
  const page: Page = { ...newPage(), doc: { type: 'doc', content: questionNodes(question.text, 6, question.by) } };
  const next = { ...book, pages: [...written, page] };
  commit(books.includes(book) ? books.map((b) => (b === book ? next : b)) : [next, ...books]);
  return { id: book.id, page: next.pages.length };
}

/** Ends the first visit, and keeps what they told Marcus. */
export const finishWelcome = (answers: Answers) => updateReader({ welcomedAt: Date.now(), answers });

function mapPage(bookId: string, pageId: string, fn: (p: Page) => Page) {
  commit(
    books.map((b) =>
      b.id === bookId ? { ...b, pages: withBlankEnd(b.pages.map((p) => (p.id === pageId ? fn(p) : p))) } : b,
    ),
  );
}

export function savePage(bookId: string, pageId: string, change: { title?: string; doc?: DocNode }) {
  mapPage(bookId, pageId, (p) => {
    const next = { ...p, ...change };
    // A page is dated from the moment something is first put on it.
    return isBlank(p) && !isBlank(next) ? { ...next, createdAt: Date.now() } : next;
  });
}

export type PickedMedia = { uri: string; type?: string | null; width: number; height: number };

/** Keeps picked files with a page. The editor then sets them into the writing. */
export async function addMedia(bookId: string, pageId: string, assets: PickedMedia[]): Promise<Placed[]> {
  const items: Media[] = [];
  for (const a of assets) items.push(await keepFile(a));
  mapPage(bookId, pageId, (p) => ({ ...p, media: [...p.media, ...items] }));
  return items.map((m) => ({ id: m.id, kind: m.kind, ratio: ratioOf(m) }));
}

export function findMedia(bookId: string, mediaId: string): Media | undefined {
  const book = books.find((b) => b.id === bookId);
  if (book?.cover?.photo?.id === mediaId) return book.cover.photo;
  return book?.pages.flatMap((p) => p.media).find((m) => m.id === mediaId);
}

/** A media file's page-sized picture, made the first time it's asked for. */
async function preparePreview(m: Media): Promise<File> {
  const file = previewFile(m.id);
  if (!file.exists) await new File(await makePreview(m)).copy(file);
  return file;
}

const LARGEST = 50 * 1024 * 1024;
const TOO_BIG = 'A video in this journal is over 50 MB, which is too big for a link. Untick its page, or use a shorter video.';
const VIDEO_TYPES: Record<string, string> = { webm: 'video/webm', '3gp': 'video/3gpp' };

/** The page-sized copy of a picture, which carries none of the original's hidden details, such as where it was taken. */
export async function pictureToShare(bookId: string, mediaId: string) {
  const m = findMedia(bookId, mediaId);
  if (!m) throw new Error('A picture in this journal is missing. Take it off its page and try again.');
  const body = web ? await (await fetch(await browserPreview(m))).arrayBuffer() : await (await preparePreview(m)).arrayBuffer();
  return { body, type: 'image/jpeg' };
}

/** Checks a video can be shared, and returns the way to read it. */
export function videoToShare(bookId: string, mediaId: string) {
  const m = findMedia(bookId, mediaId);
  if (!m) throw new Error('A video in this journal is missing. Take it off its page and try again.');
  const file = web ? null : new File(m.uri);
  if (file && file.size > LARGEST) throw new Error(TOO_BIG);
  const type = VIDEO_TYPES[m.uri.split('.').pop()?.toLowerCase() ?? ''] ?? 'video/mp4';
  return async () => {
    if (file) return { body: await file.arrayBuffer(), type };
    const blob = await (await fetch(m.uri)).blob();
    if (blob.size > LARGEST) throw new Error(TOO_BIG);
    return { body: await blob.arrayBuffer(), type: Object.values(VIDEO_TYPES).find((t) => blob.type.startsWith(t)) ?? 'video/mp4' };
  };
}

/** Remembers the link a book is shared at, or forgets it. */
export function linkBook(id: string, link: string | undefined) {
  commit(books.map((b) => (b.id === id ? { ...b, link } : b)));
}

/** Forgets a link that has been taken down, on whichever book had it. */
export function forgetLink(link: string) {
  commit(books.map((b) => (b.link === link ? { ...b, link: undefined } : b)));
}

/** A page-sized picture the book's web view can show: it can't read files from app storage itself. */
export async function loadPreview(bookId: string, mediaId: string): Promise<string> {
  const m = findMedia(bookId, mediaId);
  if (!m) return '';
  try {
    if (web) return await browserPreview(m);
    return `data:image/jpeg;base64,${await (await preparePreview(m)).base64()}`;
  } catch (e) {
    console.warn('Could not prepare a picture', e);
    return web && m.kind === 'photo' ? m.uri : '';
  }
}

/** Takes a journal somewhere to be written, or back to a plain desk. */
export function takeBook(id: string, place: string | undefined) {
  commit(books.map((b) => (b.id === id ? { ...b, place } : b)));
}

export function finishBook(id: string, done: boolean) {
  commit(books.map((b) => (b.id === id ? { ...b, finishedAt: done ? Date.now() : undefined } : b)));
}

export function deleteBook(bookId: string) {
  const book = books.find((b) => b.id === bookId);
  book?.pages.forEach((p) => p.media.forEach(deleteMedia));
  if (book?.cover?.photo) deleteMedia(book.cover.photo);
  commit(books.filter((b) => b.id !== bookId));
}

function deleteMedia(m: Media) {
  if (web) return dropBrowserFile(m.id);
  for (const f of [new File(m.uri), previewFile(m.id)]) {
    try {
      if (f.exists) f.delete();
    } catch {}
  }
}

/** Everything in one file, to keep somewhere safe or to carry to another device. Browsers only. */
export const backUp = () => makeBackup({ books, shelves, reader });

/** Brings a backup in beside what's here, and says how many journals came. */
export async function restore(file: globalThis.File): Promise<number> {
  const { library, added } = await readBackup(file, { books, shelves, reader });
  shelves = library.shelves;
  if (library.reader) reader = library.reader;
  commit(library.books);
  return added;
}
