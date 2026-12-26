import { useSyncExternalStore } from 'react';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { browserPreview, claimDrafts, closeUp, dropBrowserFile, holdDraft as hold, isHeld, keepBrowserBlob, keepBrowserFile, letGoOfDraft, loadDraft, loadLibrary, makeBackup, onSavedElsewhere, readBackup, saveLibrary, stash, stashDraft } from '@/lib/browser-store';
import { GUIDE_ART } from '@/lib/covers';
import { guideById, guidePages, guideTitle, questionNodes, type Guide } from '@/lib/guided';
import { migrate, newPage, uid, withBlankEnd } from '@/lib/migrate';
import { templateById } from '@/lib/templates';
import { isBlank, mediaIds, ratioOf, type Book, type DocNode, type Dressed, type Media, type Page, type Placed, type Reader, type Shelf, type Song, type Together } from '@/lib/model';
import type { Answers } from '@/lib/onboarding';
import { makePreview } from '@/lib/preview';
import { SONG_TYPES, type PickedSong } from '@/lib/song';
import { sessionStorage as storage } from '@/lib/session-storage';

export const COVERS = [
  { cloth: '#2F49A6', ink: '#FFFFFF' },
  { cloth: '#1D5B4C', ink: '#FFFFFF' },
  { cloth: '#7E2A4B', ink: '#FFFFFF' },
  { cloth: '#EDB02E', ink: '#1E2A56' },
  { cloth: '#F0A9B4', ink: '#1E2A56' },
  { cloth: '#8FC1DC', ink: '#1E2A56' },
] as const;

let books: Book[] = [];
/** Every book but a draft. This is what's written down. */
let shelved = books;
/** What the library shows: not the journals of someone else who has signed in here, or of someone who has logged out. */
let shown = books;
const OWNER = 'papyr-owner';
/** The account in use here. It stays so while the session lapses, until they log out or someone else signs in. */
let owner = storage?.getItem(OWNER) ?? null;
const isAway = (b: Book) => !!b.saved && b.saved !== owner;
const draftHere = () => books.find((b) => b.draft);
let shelves: Shelf[] = [];
let reader: Reader = { name: '', since: Date.now(), sounds: true };
let loaded = false;
const listeners = new Set<() => void>();

const web = Platform.OS === 'web';
const dataFile = () => new File(Paths.document, 'papyr-books.json');
const mediaDir = () => new Directory(Paths.document, 'media');
const previewFile = (id: string) => new File(mediaDir(), `${id}.preview.jpg`);

function emit() {
  shelved = draftHere() ? books.filter((b) => !b.draft) : books;
  shown = shelved.some(isAway) ? shelved.filter((b) => !isAway(b)) : shelved;
  listeners.forEach((l) => l());
}

let saving: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;
/** Set while the page is on its way out: there may not be time to wait for a pause in the typing. */
let leaving = false;
/** True while the last changes haven't been written. Only browsers run out of room in the ordinary way of things. */
let unsaved = false;
/** How many changes there have been, and how many of them had been made when it was last written down. */
let changes = 0;
let kept = 0;
/** Apart from the others, because being written down changes nothing in the library. */
const saveListeners = new Set<() => void>();
const tellSaved = () => saveListeners.forEach((l) => l());

/** Puts what isn't saved yet where the next page to open can find it. */
function stashAll() {
  stash({ books: shelved, shelves, reader });
  stashDraft(draftHere());
}

function saveToBrowser() {
  clearTimeout(timer);
  timer = undefined;
  stashDraft(draftHere());
  saving = saving
    .then(async () => {
      const upTo = changes;
      await saveLibrary({ books: shelved, shelves, reader });
      kept = upTo;
    })
    .then(
      () => false,
      (e) => {
        console.warn('Could not save books', e);
        return true;
      },
    )
    .then((failed) => {
      if (failed !== unsaved) {
        unsaved = failed;
        emit();
      }
      tellSaved();
    });
}

/** Debounced so typing doesn't rewrite the file on every keystroke. */
function persist() {
  changes++;
  tellSaved();
  clearTimeout(timer);
  if (web) {
    if (leaving) stashAll();
    timer = setTimeout(saveToBrowser, 400);
    return;
  }
  timer = setTimeout(saveToPhone, 400);
}

function saveToPhone() {
  clearTimeout(timer);
  const json = JSON.stringify({ books, shelves, reader });
  const upTo = changes;
  saving = saving.then(async () => {
    try {
      const f = dataFile();
      if (!f.exists) f.create();
      await f.write(json);
      unsaved = false;
      kept = upTo;
    } catch (e) {
      unsaved = true;
      console.warn('Could not save books', e);
    }
    tellSaved();
  });
}

/** Writes down everything here at once, and rejects if it can't be. */
export async function settleHere() {
  if (web) saveToBrowser();
  else saveToPhone();
  await saving;
  if (unsaved) throw new Error('This device isn’t saving');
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
  // One that hasn't arrived from someone else has no file to look for.
  const placed = (m: Media): Media => (m.uri ? { ...m, uri: new File(dir, m.uri.split('/').pop() ?? '').uri } : m);
  return list.map((b) => ({
    ...b,
    ...(b.song?.uri && { song: { ...b.song, uri: new File(dir, b.song.uri.split('/').pop() ?? '').uri } }),
    cover: b.cover?.photo ? { ...b.cover, photo: placed(b.cover.photo) } : b.cover,
    pages: b.pages.map((p) => {
      const used = mediaIds(p.doc);
      const media = p.media.map(placed);
      media.filter((m) => !used.has(m.id) && !usedElsewhere(m.id, b.id, list)).forEach(deleteMedia);
      return { ...p, media: media.filter((m) => used.has(m.id)) };
    }),
  }));
}

/** Books another tab has changed, counted, so an open one knows to be drawn afresh. */
const replacements = new Map<string, number>();

let watching = false;
/** Takes in what other tabs have saved. */
export let refreshHere = async () => {};
function watchBrowser() {
  if (watching) return;
  watching = true;
  // The journal sends its last words on `pagehide` too, so this is listening first.
  window.addEventListener(
    'pagehide',
    () => {
      leaving = true;
      stashAll();
      closeUp();
    },
    true,
  );
  // Brought back by the Back button just as it was left, with an old library in hand.
  window.addEventListener('pageshow', (e) => e.persisted && window.location.reload());
  // A phone may close a hidden page without another word.
  document.addEventListener('visibilitychange', () => {
    leaving = document.visibilityState === 'hidden';
    if (leaving) stashAll();
  });
  // Someone has logged in or out in another tab.
  window.addEventListener('storage', (e) => {
    if (e.key !== OWNER) return;
    owner = e.newValue;
    emit();
  });
  refreshHere = onSavedElsewhere(
    () => ({ books, shelves, reader }),
    (library, replaced) => {
      replaced.forEach(redraw);
      books = library.books;
      shelves = library.shelves;
      if (library.reader) reader = library.reader;
      emit();
    },
  );
}

let arrived: () => void;
export const ready = new Promise<void>((resolve) => (arrived = resolve));

export const loadBooks = () => readLibrary().then(arrived);

async function readLibrary() {
  if (web) {
    try {
      const saved = await loadLibrary();
      books = saved.books;
      shelves = saved.shelves;
      if (saved.reader) reader = saved.reader;
      const draft = await loadDraft();
      if (draft && !books.some((b) => b.id === draft.id)) books = [draft, ...books];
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

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** What a page prepared on a server was drawn from: nothing loaded yet. The browser has to start from the same. */
const BEFORE = { books, shelves, reader };

export const useBooks = () => useSyncExternalStore(subscribe, () => shown, () => BEFORE.books);
export const useBooksLoaded = () => useSyncExternalStore(subscribe, () => loaded, () => false);
export const useBook = (id: string) => useSyncExternalStore(subscribe, () => books, () => BEFORE.books).find((b) => b.id === id);
export const useDraft = () => useSyncExternalStore(subscribe, draftHere, () => undefined);
/** Changes whenever another tab or device has written in this book. */
export const useReplaced = (id: string) => useSyncExternalStore(subscribe, () => replacements.get(id) ?? 0, () => 0);
export type SaveState = 'saving' | 'saved' | 'failed';
/** Whether everything written so far is kept on this device. */
export const useSaveState = () =>
  useSyncExternalStore(
    (l) => {
      saveListeners.add(l);
      return () => saveListeners.delete(l);
    },
    (): SaveState => (unsaved ? 'failed' : kept < changes ? 'saving' : 'saved'),
    (): SaveState => 'saved',
  );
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

/** Remembers that they wrote today. */
export function noteWriting() {
  const today = new Date().toDateString();
  const wrote = reader.wrote ?? [];
  if (!wrote.some((t) => new Date(t).toDateString() === today)) updateReader({ wrote: [...wrote, Date.now()] });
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
  if (old && old.id !== settled.cover?.photo?.id && !usedElsewhere(old.id, id)) deleteMedia(old);
}

/** Dresses a journal as the others have it. `text` is that look written out, to know the next change by. */
export function followLook(id: string, look: Dressed, text: string) {
  const old = findBook(id)?.cover?.photo;
  let { cover } = look;
  // The others aren't told of a photo under a painting, but it's kept here in case it's wanted again.
  if (cover && old && (cover.photo?.id === old.id || cover.art)) cover = { ...cover, photo: old };
  commit(books.map((b) => (b.id === id && b.together ? { ...b, ...look, cover, together: { ...b.together, look: text } } : b)));
  if (old && old.id !== cover?.photo?.id && !usedElsewhere(old.id, id)) deleteMedia(old);
}

/** The shelf for a guide's subject, put up if need be. */
function shelfFor(guide: Guide): string {
  let shelf = shelves.find((s) => s.name.trim().toLowerCase() === guide.topic.toLowerCase());
  if (!shelf) {
    shelf = { id: uid(), name: guide.topic, createdAt: Date.now() };
    shelves = [...shelves, shelf];
  }
  return shelf.id;
}

/** A template's journal opens with its own pages and grows by itself. A guided one is printed whole. */
function startingPages(guide: Guide): Page[] {
  const template = templateById(guide.id);
  const pages = (template?.first ?? guidePages(guide)).map((p) => ({ ...newPage(), ...p, printed: p.title }));
  return template ? withBlankEnd(pages, guide.id) : pages;
}

const guidedBook = (guide: Guide): Book => ({
  id: uid(),
  title: guideTitle(guide),
  cloth: GUIDE_ART[guide.id].cloth,
  ink: GUIDE_ART[guide.id].ink,
  createdAt: Date.now(),
  pages: startingPages(guide),
  guideId: guide.id,
});

/** Starts a guided journal and stands it on the shelf for its subject. */
export function createGuidedBook(guideId: string): string | null {
  const guide = guideById(guideId);
  if (!guide) return null;
  const book = { ...guidedBook(guide), shelfId: shelfFor(guide) };
  commit([book, ...books]);
  return book.id;
}

/** For someone sent a guided journal: the copy they're still writing, if they have one here, or else a draft of a new one. */
export async function openGuided(guideId: string): Promise<string | null> {
  await ready;
  const guide = guideById(guideId);
  if (!guide?.sections.length && !guide?.template) return null;
  // Last year's review isn't this year's, unfinished or not.
  const have = [...shown, ...books.filter((b) => b.draft)].find((b) => b.guideId === guideId && !b.finishedAt && guideTitle(guide, new Date(b.createdAt)) === guideTitle(guide));
  if (have) return have.id;
  const book = { ...guidedBook(guide), draft: true };
  commit([book, ...shelved]);
  return book.id;
}

/** Holds the draft while they go to sign in, which may bring them back in another tab. */
export function holdDraft() {
  const draft = draftHere();
  if (draft) hold(draft);
}
/** They came back without signing in. */
export function releaseDraft() {
  const draft = draftHere();
  if (draft) letGoOfDraft(draft.id);
}
export function discardDraft() {
  releaseDraft();
  commit(shelved);
  if (web) stashDraft(undefined);
}
export const isWritten = (b: Book | undefined) => !!b?.pages.some((p) => !isBlank(p));
/** Whether closing the tab now would lose writing. */
export const draftAtRisk = () => isWritten(draftHere()) && !isHeld();

/** Stands the draft on the shelf, once they've signed in, and returns its id. If there was none to keep, returns null. */
export async function keepDraft(): Promise<string | null> {
  if (!web) return null;
  await ready;
  const mine = draftHere();
  const drafts = await claimDrafts(mine);
  if (!mine && !drafts.length) return null;
  const kept = drafts.map(({ draft, ...b }): Book => {
    const guide = guideById(b.guideId);
    return { ...b, shelfId: guide && shelfFor(guide) };
  });
  // If another tab has kept this one's already, it arrives from there.
  commit([...kept, ...shelved.filter((b) => !kept.some((k) => k.id === b.id))]);
  return (mine ?? kept[0]).id;
}

/**
 * Turns Marcus's journal to a page with this question on it, starting the journal the first time.
 * A question that was left unanswered gives up its page to the next one, so none are left lying empty.
 */
export function askMarcus(question: { text: string; by: string }): { id: string; page: number } {
  // One that's written with others keeps its pages in step with theirs, so he asks in another.
  const book: Book = shown.find((b) => b.guideId === 'marcus' && !b.together) ?? { id: uid(), title: 'Marcus’s journal', cloth: GUIDE_ART.marcus.cloth, ink: GUIDE_ART.marcus.ink, createdAt: Date.now(), pages: [], guideId: 'marcus' };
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
      b.id === bookId ? { ...b, pages: withBlankEnd(b.pages.map((p) => (p.id === pageId ? fn(p) : p)), b.guideId) } : b,
    ),
  );
}

/** Each journal as it was before writing from elsewhere last came into it. */
const earlier = new Map<string, Book>();
/** Has a journal drawn afresh, if it's open. Called before what's new in it is put in place. */
function redraw(id: string) {
  const book = findBook(id);
  if (book) earlier.set(id, book);
  replacements.set(id, (replacements.get(id) ?? 0) + 1);
}
const alike = (a: Page, b: Page) => a.title === b.title && JSON.stringify(a.doc) === JSON.stringify(b.doc);

/** `drawn` says which drawing of the journal the words were typed into; see useReplaced. */
export function savePage(bookId: string, pageId: string, change: { title?: string; doc?: DocNode }, drawn?: number) {
  const book = findBook(bookId);
  const was = earlier.get(bookId)?.pages.find((p) => p.id === pageId);
  if (book && was && drawn !== undefined && drawn !== (replacements.get(bookId) ?? 0)) {
    // The last few words from a drawing that has just been replaced. They mustn't go over what came in.
    const late = { ...was, ...change };
    const now = book.pages.find((p) => p.id === pageId);
    if (now ? alike(now, late) : isBlank(late)) return;
    const extra = { ...late, id: uid(), title: `${late.title || 'Page'} (from this device)` };
    const pages = now && alike(now, was) ? book.pages.map((p) => (p === now ? { ...p, ...change } : p)) : now ? book.pages.flatMap((p) => (p === now ? [p, extra] : [p])) : [...book.pages, extra];
    redraw(bookId);
    commit(books.map((b) => (b.id === bookId ? { ...b, pages: withBlankEnd(pages, b.guideId) } : b)));
    return;
  }
  mapPage(bookId, pageId, (p) => {
    const next = { ...p, ...change };
    // A page is dated from the moment something is first put on it.
    return isBlank(p) && !isBlank(next) ? { ...next, createdAt: Date.now() } : next;
  });
}

export const findBook = (id: string) => books.find((b) => b.id === id);
export const booksTogether = () => books.filter((b) => b.together);

/** Everything here, whoever it belongs to. For keeping it level with the account; see saved.ts. */
export const everything = () => ({ books, shelves, reader, owner, whole: loaded && !unsaved });
/** Puts right several things at once. Journals in `redrawn` have new writing in them, so an open one is drawn afresh. */
export function amend(change: { books?: Book[]; shelves?: Shelf[]; reader?: Reader }, redrawn: string[] = []) {
  if (change.shelves) shelves = change.shelves;
  if (change.reader) reader = change.reader;
  redrawn.forEach(redraw);
  commit(change.books ?? books);
}
export function setOwner(me: string | null) {
  if (owner === me) return;
  owner = me;
  try {
    if (me) storage?.setItem(OWNER, me);
    else storage?.removeItem(OWNER);
  } catch {}
  emit();
}

/** What has been thrown away and the account hasn't heard of yet, with the files that were in it. It's written down at once, whichever tab it happens in. */
type Thrown = Record<string, string[]>;
const thrownAt = (me: string) => `papyr-thrown-${me}`;
export function thrownOut(me: string): Thrown {
  try {
    return JSON.parse(storage?.getItem(thrownAt(me)) ?? '{}');
  } catch {
    return {};
  }
}
export function setThrown(me: string, id: string, files: string[] | null) {
  const { [id]: _, ...rest } = thrownOut(me);
  try {
    storage?.setItem(thrownAt(me), JSON.stringify(files ? { ...rest, [id]: files } : rest));
  } catch {}
}

/** Brings a journal's pages up to date with what everyone writing in it has written. */
export function setPages(bookId: string, pages: Page[]) {
  if (findBook(bookId)?.pages !== pages) commit(books.map((b) => (b.id === bookId ? { ...b, pages } : b)));
}
/** Marks a journal as written with others, or as the reader's own again, with everything in it. */
export function setTogether(bookId: string, together: Together | undefined) {
  const own = ({ theirs: _, ...m }: Media): Media => m;
  commit(
    books.map((b) => {
      if (b.id !== bookId) return b;
      return together ? { ...b, together } : { ...withMedia(b, own), together };
    }),
  );
}

/** The book with something done to each of its files. */
const withMedia = (b: Book, change: (m: Media) => Media): Book => ({
  ...b,
  cover: b.cover?.photo ? { ...b.cover, photo: change(b.cover.photo) } : b.cover,
  pages: b.pages.map((p) => (p.media.length ? { ...p, media: p.media.map(change) } : p)),
});

/** Whether another journal here has the same file, as happens when someone leaves one and is invited back. */
function usedElsewhere(mediaId: string, bookId: string, list = books) {
  return list.some((b) => b.id !== bookId && (b.cover?.photo?.id === mediaId || b.pages.some((p) => p.media.some((m) => m.id === mediaId))));
}

/** Keeps a file someone else sent, or with `theirs` off, one of the reader's own from another device. `read` answers with the file itself in a browser, and where to fetch it from on a phone. */
export async function keepFetched(bookId: string, { id, kind, ext }: { id: string; kind: Media['kind']; ext: string }, read: (part: 'picture' | 'video') => Promise<Blob | string>, theirs = true) {
  // Another journal here may already have it, perhaps as the original.
  let uri = books.filter((b) => b.id !== bookId).map((b) => findMedia(b.id, id)?.uri).find(Boolean);
  if (!uri && web) {
    // What kind of file it is gets decided here, never by what was sent.
    const kept = async (key: string, part: 'picture' | 'video', type: string) => {
      const blob = new Blob([(await read(part)) as Blob], { type });
      return { blob, url: await keepBrowserBlob(key, blob) };
    };
    const picture = await kept(`${id}.preview`, 'picture', 'image/jpeg');
    uri = kind === 'video' ? (await kept(id, 'video', ext === '3gp' ? 'video/3gpp' : `video/${ext}`)).url : await keepBrowserBlob(id, picture.blob);
  } else if (!uri) {
    const dir = mediaDir();
    if (!dir.exists) dir.create();
    // A download that's cut short may leave part of a file, so each one only takes its place once it's whole.
    const kept = async (part: 'picture' | 'video', dest: File) => {
      const half = await File.downloadFileAsync((await read(part)) as string, new File(Paths.cache, `${id}.${part}`), { idempotent: true });
      if (dest.exists) dest.delete();
      await half.move(dest);
      return new File(dir, dest.name).uri;
    };
    uri = await kept('picture', previewFile(id));
    if (kind === 'video') uri = await kept('video', new File(dir, `${id}.${ext}`));
  }
  const have = findMedia(bookId, id);
  // The journal was thrown out in the meantime.
  if (!have && !usedElsewhere(id, bookId)) return deleteMedia({ id, uri });
  commit(books.map((b) => (b.id === bookId ? withMedia(b, (m) => (m.id === id && !m.uri ? { ...m, uri: uri!, ...(theirs && { theirs }) } : m)) : b)));
}
/** Stands a journal someone invited them to on the shelf. */
export function addJoined(book: Omit<Book, 'id' | 'createdAt'>): string {
  const id = uid();
  commit([{ ...book, id, createdAt: Date.now() }, ...books]);
  return id;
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

/** The largest file the server takes. */
export const LARGEST = 50 * 1024 * 1024;
export const TOO_BIG = 'A video in this journal is over 50 MB, which is too big for a link. Untick its page, or use a shorter video.';
const VIDEO_TYPES: Record<string, string> = { webm: 'video/webm', '3gp': 'video/3gpp' };

/** The page-sized copy of a picture, which carries none of the original's hidden details, such as where it was taken. */
export async function pictureToShare(bookId: string, mediaId: string) {
  const m = findMedia(bookId, mediaId);
  if (!m?.uri) throw new Error('A picture in this journal isn’t on this device. Untick its page, or try again later.');
  const body = web ? await (await fetch(await browserPreview(m))).arrayBuffer() : await (await preparePreview(m)).arrayBuffer();
  return { body, type: 'image/jpeg' };
}

/** Checks a video can be shared, and returns the way to read it. */
export function videoToShare(bookId: string, mediaId: string) {
  const m = findMedia(bookId, mediaId);
  if (!m?.uri) throw new Error('A video in this journal isn’t on this device. Untick its page, or try again later.');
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

/** Keeps a copy of a picked song with a journal, in place of any it had. With none, the journal goes without. */
export async function setSong(bookId: string, picked?: PickedSong) {
  let song: Song | undefined;
  if (picked) {
    const { name, ext, from } = picked;
    const id = uid();
    let uri;
    if (typeof from === 'string') {
      const dir = mediaDir();
      if (!dir.exists) dir.create();
      const dest = new File(dir, `${id}.${ext}`);
      await new File(from).copy(dest);
      uri = dest.uri;
    } else uri = await keepBrowserBlob(id, from);
    song = { id, name, ext, uri };
  }
  const old = findBook(bookId)?.song;
  commit(books.map((b) => (b.id === bookId ? { ...b, song } : b)));
  if (old) deleteMedia(old);
}

/** Reads a journal's song, to go online with a shared copy. */
export async function songToShare({ uri, ext }: Song) {
  if (!uri) throw new Error('This journal’s music isn’t on this device. Choose the song again, or take it off.');
  const body = await (web ? await fetch(uri) : new File(uri)).arrayBuffer();
  return { body, type: SONG_TYPES[ext] };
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
  if (!m?.uri) return '';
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

/** With `everywhere` off it only goes from this device, because it's already gone from the account. */
export function deleteBook(bookId: string, everywhere = true) {
  const book = books.find((b) => b.id === bookId);
  const files = [...(book?.pages.flatMap((p) => p.media) ?? []), ...(book?.cover?.photo ? [book.cover.photo] : [])];
  if (everywhere && book?.saved) setThrown(book.saved, bookId, files.filter((m) => !usedElsewhere(m.id, bookId)).map((m) => m.id));
  files.filter((m) => !usedElsewhere(m.id, bookId)).forEach(deleteMedia);
  if (book?.song) deleteMedia(book.song);
  commit(books.filter((b) => b.id !== bookId));
}

function deleteMedia(m: Pick<Media, 'id' | 'uri'>) {
  if (!m.uri) return;
  if (web) return dropBrowserFile(m.id);
  for (const f of [new File(m.uri), previewFile(m.id)]) {
    try {
      if (f.exists) f.delete();
    } catch {}
  }
}

/** Everything in one file, to keep somewhere safe or to carry to another device. Browsers only. */
export const backUp = () => makeBackup({ books: shown, shelves, reader });

/** Brings a backup in beside what's here, and says how many journals came. */
export async function restore(file: globalThis.File): Promise<number> {
  const { library, added } = await readBackup(file, { books, shelves, reader });
  shelves = library.shelves;
  if (library.reader) reader = library.reader;
  commit(library.books);
  return added;
}
