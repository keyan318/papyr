/** Keeps the library in the browser's own database. Only used on the website; the phone app keeps files instead. */
import { cleanBook, cleanFileType, cleanReader, cleanShelves } from '@/lib/clean';
import { migrate, uid } from '@/lib/migrate';
import { mediaIds, type Book, type Media, type Reader, type Shelf } from '@/lib/model';
import { makePreview } from '@/lib/preview';
import type { RoomKept } from '@/lib/room';

export type Library = { books: Book[]; shelves: Shelf[]; reader?: Reader };
type Kept = Omit<Library, 'books'>;
type StoreName = 'books' | 'kept' | 'files';

const DAY = 24 * 60 * 60 * 1000;
const previewKey = (id: string) => `${id}.preview`;

let opening: Promise<IDBDatabase> | undefined;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const ask = indexedDB.open('papyr', 1);
    ask.onupgradeneeded = () => (['books', 'kept', 'files'] as const).forEach((name) => ask.result.createObjectStore(name));
    ask.onsuccess = () => {
      ask.result.onclose = () => (opening = undefined);
      ask.result.onversionchange = () => {
        ask.result.close();
        opening = undefined;
      };
      resolve(ask.result);
    };
    ask.onerror = () => reject(ask.error);
  });
  opening.catch(() => (opening = undefined));
  return opening;
}

/**
 * Safari locks the database for good when a page is put away in the middle of using it, and every page after waits for ever.
 * So a page that's closing drops what it's doing at once, and starts nothing new.
 */
const underWay = new Set<IDBTransaction>();
let closed = false;
export function closeUp() {
  closed = true;
  underWay.forEach((tx) => {
    try {
      tx.abort();
    } catch {}
  });
  opening?.then((db) => db.close(), () => {});
}

/** Does some work in one step: all of it is kept, or none. Resolves once it's safely written. */
async function run<T>(names: StoreName[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest<T> | void, again = true): Promise<T> {
  try {
    if (closed) throw new Error('This page is closing');
    const db = await open();
    if (closed) throw new Error('This page is closing');
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(names, mode);
      underWay.add(tx);
      const ask = work(tx);
      tx.oncomplete = () => {
        underWay.delete(tx);
        resolve(ask?.result as T);
      };
      tx.onabort = () => {
        underWay.delete(tx);
        reject(tx.error ?? new Error('The browser stopped the save'));
      };
    });
  } catch (e) {
    // Safari drops the connection when a page has been in the background; a fresh one works.
    if (!again || closed || (e as Error).name === 'QuotaExceededError') throw e;
    opening = undefined;
    return run(names, mode, work, false);
  }
}

/** Some versions of Safari can't keep a file as it is, only its bytes. */
type Packed = Blob | { bytes: ArrayBuffer; type: string };
const unpack = (p: Packed) => (p instanceof Blob ? p : new Blob([p.bytes], { type: p.type }));
async function putFile(key: string, blob: Blob) {
  const put = (packed: Packed) => run(['files'], 'readwrite', (tx) => tx.objectStore('files').put(packed, key));
  try {
    await put(blob);
  } catch (e) {
    if ((e as Error).name === 'QuotaExceededError') throw e;
    await put({ bytes: await blob.arrayBuffer(), type: blob.type });
  }
}
const getFile = async (key: string) => {
  const packed = await run<Packed | undefined>(['files'], 'readonly', (tx) => tx.objectStore('files').get(key));
  return packed && unpack(packed);
};

/** Where each file can be shown from. These addresses only work in this tab, so every visit makes its own. */
const urls = new Map<string, string>();
async function urlOf(key: string) {
  if (!urls.has(key)) {
    const blob = await getFile(key);
    if (blob) urls.set(key, URL.createObjectURL(blob));
  }
  return urls.get(key) ?? '';
}

const mediaOf = (b: Book): Media[] => [...(b.cover?.photo ? [b.cover.photo] : []), ...b.pages.flatMap((p) => p.media)];
/** Every file a journal has, its song among them. */
const filesOf = (b: Book): { id: string }[] => [...mediaOf(b), ...(b.song ? [b.song] : [])];
async function addressed(b: Book): Promise<Book> {
  const files = filesOf(b);
  if (!files.length) return b;
  const at = new Map(await Promise.all(files.map(async (m) => [m.id, await urlOf(m.id)] as const)));
  const show = (m: Media) => ({ ...m, uri: at.get(m.id) ?? '' });
  return { ...b, ...(b.song && { song: { ...b.song, uri: at.get(b.song.id) ?? '' } }), cover: b.cover?.photo ? { ...b.cover, photo: show(b.cover.photo) } : b.cover, pages: b.pages.map((p) => (p.media.length ? { ...p, media: p.media.map(show) } : p)) };
}

/** What the database holds, as far as this tab knows. Compared by identity to find what has changed. */
let known = new Map<string, Book>();
let knownKept: Kept = { shelves: [] };

const readBooks = () => run<Book[]>(['books'], 'readonly', (tx) => tx.objectStore('books').getAll());
const readKept = () => run<Kept | undefined>(['kept'], 'readonly', (tx) => tx.objectStore('kept').get('library'));

type Changes = { changed: Book[]; gone: string[]; kept?: Kept };
/** What's different here from what the database holds, if anything. */
function changesIn({ books, shelves, reader }: Library): Changes | undefined {
  const ids = new Set(books.map((b) => b.id));
  const changed = books.filter((b) => known.get(b.id) !== b);
  const gone = [...known.keys()].filter((id) => !ids.has(id));
  const kept = knownKept.shelves !== shelves || knownKept.reader !== reader ? { shelves, reader } : undefined;
  return changed.length || gone.length || kept ? { changed, gone, kept } : undefined;
}
const write = ({ changed, gone, kept }: Changes) =>
  run(['books', 'kept'], 'readwrite', (tx) => {
    changed.forEach((b) => tx.objectStore('books').put(b, b.id));
    gone.forEach((id) => tx.objectStore('books').delete(id));
    if (kept) tx.objectStore('kept').put(kept, 'library');
  });

/**
 * A page that's closing has no time for the database, so what isn't saved yet goes here, which happens at once.
 * The next page to open, or another that's open already, files it properly.
 */
const LAST = 'papyr-last';
let stashed: string | undefined;
export function stash(library: Library) {
  const changes = changesIn(library);
  if (!changes) return;
  try {
    stashed = JSON.stringify(changes);
    localStorage.setItem(LAST, stashed);
  } catch {}
}
const dropStash = (text: string | undefined) => {
  if (text && localStorage.getItem(LAST) === text) localStorage.removeItem(LAST);
};
async function fileStash() {
  const last = localStorage.getItem(LAST);
  if (!last) return;
  await write(JSON.parse(last));
  dropStash(last);
}

export async function loadLibrary(): Promise<Library> {
  await fileStash().catch((e) => console.warn('Could not bring back the last words', e));
  const [raw, kept] = await Promise.all([readBooks(), readKept()]);
  const list = await Promise.all(migrate(raw).sort((a, b) => b.createdAt - a.createdAt).map(addressed));
  known = new Map(list.map((b) => [b.id, b]));
  knownKept = { shelves: kept?.shelves ?? [], reader: kept?.reader };
  sweep(list).catch(() => {});
  return { books: list, ...knownKept };
}

/*
 * A journal opened from a link, before its writer has signed in. It stays in the tab, so a reload doesn't lose it and closing the tab does.
 * Someone on their way to sign in may come back in another tab, from Google or an email, so for that it's also held where every tab can find it.
 */
const DRAFT = 'papyr-draft';
const heldAt = (id: string) => `${DRAFT}-${id}`;
let held = false;

export function stashDraft(book: Book | undefined) {
  try {
    if (!book) return sessionStorage.removeItem(DRAFT);
    const text = JSON.stringify({ book, held, at: Date.now() });
    sessionStorage.setItem(DRAFT, text);
    // Once it's gone from there, another tab has taken it.
    if (held && localStorage.getItem(heldAt(book.id))) localStorage.setItem(heldAt(book.id), text);
  } catch {}
}

/** The one this tab had before it was reloaded. */
export async function loadDraft(): Promise<Book | undefined> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null');
    if (!kept) return undefined;
    held = kept.held;
    return await addressed(kept.book);
  } catch {
    return undefined;
  }
}

export const isHeld = () => held;
export function holdDraft(book: Book) {
  if (held) return;
  try {
    localStorage.setItem(heldAt(book.id), JSON.stringify({ book, at: Date.now() }));
    held = true;
    stashDraft(book);
  } catch {}
}
/** They turned back from signing in, or threw it away. */
export function letGoOfDraft(id: string) {
  if (!held || !localStorage.getItem(heldAt(id))) return;
  localStorage.removeItem(heldAt(id));
  held = false;
}

/** Takes the draft to be kept: this tab's own, or else any left waiting by another tab in the last day. Each can only be taken once. */
export async function claimDrafts(mine: Book | undefined): Promise<Book[]> {
  if (mine) {
    const taken = held && !localStorage.getItem(heldAt(mine.id));
    letGoOfDraft(mine.id);
    held = false;
    return taken ? [] : [mine];
  }
  const found: Book[] = [];
  for (const key of Object.keys(localStorage).filter((k) => k.startsWith(`${DRAFT}-`))) {
    try {
      const { book, at } = JSON.parse(localStorage.getItem(key)!);
      if (Date.now() - at < DAY) found.push(book);
    } catch {}
    localStorage.removeItem(key);
  }
  return Promise.all(found.map(addressed));
}

/**
 * Clears away files no page shows any more. Not at once, so undo can still bring them back,
 * and not new ones, because another tab may be about to use them.
 */
async function sweep(books: Book[]) {
  const wanted = new Set(books.flatMap((b) => [b.cover?.photo?.id, b.song?.id, ...b.pages.flatMap((p) => [...mediaIds(p.doc)])]));
  const keys = await run<IDBValidKey[]>(['files'], 'readonly', (tx) => tx.objectStore('files').getAllKeys());
  const spare = keys.map(String).filter((key) => {
    const id = key.split('.')[0];
    // An id starts with the time it was made.
    return !wanted.has(id) && Date.now() - parseInt(id.slice(0, 8), 36) > DAY;
  });
  if (spare.length) await run(['files'], 'readwrite', (tx) => spare.forEach((key) => tx.objectStore('files').delete(key)));
}

/** What a journal written with others holds. Two tabs may have it open, so what's kept is put together with what's there, never replaced. */
export const keepRoom = (id: string, mine: RoomKept, merge: (a: RoomKept, b: RoomKept) => RoomKept) =>
  run(['kept'], 'readwrite', (tx) => {
    const store = tx.objectStore('kept');
    const ask = store.get(`room-${id}`);
    ask.onsuccess = () => store.put(ask.result ? merge(ask.result, mine) : mine, `room-${id}`);
  });
/** What this browser and an account last agreed on; see saver.ts. */
export const keepSaved = (me: string, state: object) => run(['kept'], 'readwrite', (tx) => void tx.objectStore('kept').put(state, `saved-${me}`));
export const loadSaved = <T>(me: string) => run<T | undefined>(['kept'], 'readonly', (tx) => tx.objectStore('kept').get(`saved-${me}`));
export const loadRoom = (id: string) => run<RoomKept | undefined>(['kept'], 'readonly', (tx) => tx.objectStore('kept').get(`room-${id}`));
export const dropRoom = (id: string) => run(['kept'], 'readwrite', (tx) => void tx.objectStore('kept').delete(`room-${id}`));

const channel = typeof window !== 'undefined' && 'BroadcastChannel' in window ? new BroadcastChannel('papyr') : undefined;

/** Writes only what changed, so two tabs with different journals open don't undo each other's work. */
export async function saveLibrary(library: Library) {
  const { books } = library;
  const changes = changesIn(library);
  if (!changes) return;
  const { kept } = changes;
  await write(changes);
  known = new Map(books.map((b) => [b.id, b]));
  if (kept) knownKept = kept;
  dropStash(stashed);
  channel?.postMessage('saved');
  // Asks the browser not to clear this away when it's short of room.
  if (books.length) navigator.storage?.persist?.().catch(() => {});
}

/** Tells when another tab has saved, with the library brought up to date. What this tab has changed and not yet saved stays as it is. Answers with a way to look at once. */
export function onSavedElsewhere(current: () => Library, take: (library: Library, replaced: string[]) => void) {
  const catchUp = async () => {
    try {
      const [raw, kept] = await Promise.all([readBooks(), readKept()]);
      const fresh = await Promise.all(migrate(raw).map(addressed));
      const mine = current();
      const here = new Map(mine.books.map((b) => [b.id, b]));
      const replaced: string[] = [];
      const books: Book[] = [];
      const next = new Map<string, Book>();
      for (const b of fresh) {
        const have = here.get(b.id);
        const untouched = have && known.get(b.id) === have;
        // Deleted here a moment ago, and not saved yet.
        if (!have && known.has(b.id)) {
          next.set(b.id, b);
          continue;
        }
        // A draft of this tab's that another has kept is no longer a draft.
        if (have && !have.draft && (!untouched || JSON.stringify(have) === JSON.stringify(b))) {
          books.push(have);
          next.set(b.id, untouched ? have : b);
          continue;
        }
        if (have) replaced.push(b.id);
        books.push(b);
        next.set(b.id, b);
      }
      // Made here and not saved yet.
      const there = new Set(fresh.map((b) => b.id));
      books.push(...mine.books.filter((b) => !there.has(b.id) && known.get(b.id) !== b));
      const shelves = mine.shelves === knownKept.shelves ? (kept?.shelves ?? []) : mine.shelves;
      const reader = mine.reader === knownKept.reader ? (kept?.reader ?? mine.reader) : mine.reader;
      if (mine.shelves === knownKept.shelves && mine.reader === knownKept.reader) knownKept = { shelves, reader };
      known = next;
      take({ books: books.sort((a, b) => b.createdAt - a.createdAt), shelves, reader }, replaced);
    } catch (e) {
      console.warn('Could not read what another tab saved', e);
    }
  };
  channel?.addEventListener('message', catchUp);
  // Sent to every tab but the one that wrote it.
  window.addEventListener('storage', (e) => {
    if (e.key === LAST && e.newValue) fileStash().then(catchUp, () => {});
  });
  return catchUp;
}

/** Keeps a picked file, and returns the address it can be shown from. */
export async function keepBrowserFile(id: string, from: string): Promise<string> {
  const blob = await (await fetch(from)).blob();
  await putFile(id, blob);
  urls.set(id, URL.createObjectURL(blob));
  return urls.get(id)!;
}

/** Keeps a file that was fetched, and returns the address it can be shown from. */
export async function keepBrowserBlob(key: string, blob: Blob): Promise<string> {
  await putFile(key, blob);
  urls.set(key, URL.createObjectURL(blob));
  return urls.get(key)!;
}

export function dropBrowserFile(id: string) {
  run(['files'], 'readwrite', (tx) => {
    tx.objectStore('files').delete(id);
    tx.objectStore('files').delete(previewKey(id));
  }).catch(() => {});
}

/** A page-sized copy, made the first time it's asked for. */
export async function browserPreview(m: Media): Promise<string> {
  const key = previewKey(m.id);
  const have = await urlOf(key);
  if (have) return have;
  const url = await makePreview(m);
  urls.set(key, url);
  // It can always be made again, so failing to keep it is no loss.
  await putFile(key, await (await fetch(url)).blob()).catch(() => {});
  return url;
}

/*
 * A backup is one file: these letters, the length of the list, the list itself, then every photo, video and song end to end.
 * Videos are never read into memory, so a large library still fits.
 */
const MARK = 'PAPYR001';
type Contents = Library & { files: { id: string; type: string; size: number }[] };

export async function makeBackup({ books, shelves, reader }: Library): Promise<File> {
  const files: Contents['files'] = [];
  const blobs: Blob[] = [];
  for (const id of new Set(books.flatMap(filesOf).map((m) => m.id))) {
    const blob = await getFile(id);
    if (!blob) continue;
    files.push({ id, type: blob.type, size: blob.size });
    blobs.push(blob);
  }
  const list = new TextEncoder().encode(JSON.stringify({ books, shelves, reader, files } satisfies Contents));
  const length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, list.byteLength);
  const day = new Date().toLocaleDateString('en-CA');
  return new File([MARK, length.buffer, list, ...blobs], `Papyr journals ${day}.papyr`, { type: 'application/octet-stream' });
}

const NOT_A_BACKUP = 'That file isn’t a Papyr copy, or part of it is missing. Choose the one whose name ends in .papyr.';

/** Brings the journals in a backup back beside the ones already here. Nothing here is replaced. */
export async function readBackup(file: File, here: Library): Promise<{ library: Library; added: number }> {
  const head = await file.slice(0, 12).arrayBuffer();
  if (head.byteLength < 12 || new TextDecoder().decode(head.slice(0, 8)) !== MARK) throw new Error(NOT_A_BACKUP);
  const end = 12 + new DataView(head).getUint32(8);
  let saved: Contents;
  try {
    saved = JSON.parse(await file.slice(12, end).text());
  } catch {
    throw new Error(NOT_A_BACKUP);
  }
  if (!Array.isArray(saved?.books) || !Array.isArray(saved.files) || !saved.files.every((f) => Number.isSafeInteger(f?.size) && f.size >= 0 && /^[\w-]{1,64}$/.test(f.id))) throw new Error(NOT_A_BACKUP);
  if (file.size !== end + saved.files.reduce((n, f) => n + f.size, 0)) throw new Error(NOT_A_BACKUP);

  const bare = (b: Book) => JSON.stringify(b, (k, v) => (k === 'uri' || k === 'together' || k === 'link' || k === 'saved' || k === 'shelfId' ? undefined : v));
  const have = new Map(here.books.map((b) => [b.id, b]));
  const seen = new Set(here.books.map(bare));
  let coming: (Book | null)[];
  try {
    coming = migrate(saved.books).filter((b) => !seen.has(bare(b))).map(cleanBook);
  } catch {
    throw new Error(NOT_A_BACKUP);
  }
  const sound = coming.filter((b) => b !== null);
  if (sound.length < coming.length) throw new Error(NOT_A_BACKUP);
  const wanted = new Set(sound.flatMap(filesOf).map((m) => m.id));

  // A journal that's here too, with different writing, comes in as a second one. Its files get names of their own, so deleting one leaves the other whole.
  const renamed = new Map<string, string>();
  const twice = new Set(sound.filter((b) => have.has(b.id)).flatMap(filesOf).map((m) => m.id));
  let at = end;
  for (const f of saved.files) {
    if (wanted.has(f.id)) {
      const id = twice.has(f.id) ? uid() : f.id;
      if (id !== f.id) renamed.set(f.id, id);
      await putFile(id, file.slice(at, at + f.size, cleanFileType(f.type)));
    }
    at += f.size;
  }
  const rename = (json: string) => [...renamed].reduce((s, [from, to]) => s.replaceAll(`"${from}"`, `"${to}"`), json);
  const books = await Promise.all(
    sound.map((b) => {
      const again: Book = JSON.parse(rename(JSON.stringify(b)));
      return addressed(have.has(b.id) ? { ...again, id: uid(), title: `${b.title} (from copy)`, link: undefined } : again);
    }),
  );
  const shelves = [...here.shelves, ...cleanShelves(saved.shelves).filter((s) => !here.shelves.some((x) => x.id === s.id))];
  // A place that's never been used takes on the name and answers too.
  const theirs = cleanReader(saved.reader);
  const reader = here.books.length || !theirs ? here.reader : { ...theirs, name: here.reader?.name || theirs.name };
  return { library: { books: [...here.books, ...books].sort((a, b) => b.createdAt - a.createdAt), shelves, reader }, added: books.length };
}
