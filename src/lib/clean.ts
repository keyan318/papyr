/**
 * Checks journals that came from somewhere else: a shared link, or a backup file. Anyone can send the server, or put in a file,
 * whatever they like, so only what Papyr itself could have written is let through. Honest journals come out exactly as they went in.
 * Nothing native is imported, so scripts/security.test.mjs can run this on its own.
 */
import type { Edition, EditionPage } from './edition';
import type { Book, Cover, DocNode, Media, Page, Reader, Shelf, Song } from './model';
import { EFFORTS, isAmount, isDay, isLifts, isPlan, isTally, LANGUAGES, LONGEST_CODE } from './trackers';

type Loose = Record<string, unknown>;
type Check = (v: unknown) => boolean;

const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isTime = (v: unknown): v is number => isNumber(v) && Math.abs(v) <= 8.64e15;
const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,64}$/.test(v);
const matches = (shape: RegExp): Check => (v) => typeof v === 'string' && shape.test(v);
const within = (low: number, high: number): Check => (v) => isNumber(v) && v >= low && v <= high;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const words = (v: unknown, most = 500) => (typeof v === 'string' ? v.slice(0, most) : '');

/** Colours of cloth and ink are always written this way, and go straight into styles. */
const hex = (v: unknown, otherwise: string) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v) ? v : otherwise);

/** Every value here ends up in a style or an attribute, so none may hold more than it says. */
const PARAGRAPH: Record<string, Check> = { textAlign: matches(/^(left|center|right|justify)$/), spacing: within(0.1, 10) };
const NODES: Record<string, Record<string, Check>> = {
  doc: {},
  paragraph: PARAGRAPH,
  hardBreak: {},
  bulletList: {},
  orderedList: { start: within(-1e6, 1e6), type: matches(/^[1aAiI]$/) },
  listItem: {},
  taskList: {},
  taskItem: { checked: (v) => typeof v === 'boolean' },
  picture: { mediaId: isId, kind: matches(/^(photo|video)$/), ratio: within(0.001, 1000), size: within(0.01, 1), align: matches(/^(left|center|right)$/) },
  prompt: { text: (v) => typeof v === 'string', by: (v) => typeof v === 'string' },
  workout: { day: isDay, unit: matches(/^(kg|lb)$/), lifts: isLifts, part: (v) => typeof v === 'string' && v.length <= 40 },
  run: { day: isDay, unit: matches(/^(km|mi)$/), distance: isAmount, seconds: within(0, 1e6), effort: (v) => EFFORTS.includes(v as string) },
  calendar: { sport: matches(/^(gym|run)$/), tally: isTally, plan: isPlan },
  codeCard: { code: (v) => typeof v === 'string' && v.length <= LONGEST_CODE, language: (v) => LANGUAGES.some(([id]) => id === v) },
  slot: { text: (v) => typeof v === 'string' && v.length <= 100 },
};
const MARKS: Record<string, Record<string, Check>> = {
  bold: {},
  italic: {},
  underline: {},
  strike: {},
  textStyle: {
    color: matches(/^(#[0-9a-f]{3,8}|[a-z]{3,30}|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([\w\s.,%/+-]{1,80}\))$/i),
    fontSize: matches(/^([\d.]{1,8}(px|pt|em|rem|%)|[a-z-]{2,10})$/),
    fontFamily: matches(/^[\p{L}\p{N}\s"',._-]{1,300}$/u),
  },
};
/** Deeper than anyone nests a list, and shallow enough that drawing it can't exhaust the browser. */
export const DEEPEST = 200;

export const isNode = (type: unknown): type is string => typeof type === 'string' && Object.hasOwn(NODES, type);
export const cleanNodeAttrs = (type: string, attrs: Loose) => cleanAttrs(attrs, NODES[type]);
/** What a style on some words may keep, or null if there's no such style. */
export const cleanMark = (type: string, attrs: unknown) => (Object.hasOwn(MARKS, type) ? cleanAttrs(isObject(attrs) ? attrs : {}, MARKS[type]) : null);

const cleanAttrs = (attrs: Loose, allowed: Record<string, Check>) =>
  Object.fromEntries(Object.entries(attrs).filter(([k, v]) => Object.hasOwn(allowed, k) && (v === null || allowed[k](v))));

function cleanNode(raw: unknown, depth: number): DocNode | null {
  if (!isObject(raw) || typeof raw.type !== 'string' || depth > DEEPEST) return null;
  const text = raw.type === 'text';
  if (text ? typeof raw.text !== 'string' || !raw.text : !Object.hasOwn(NODES, raw.type)) return null;
  // Keys keep their order: a backup is compared with what's here by how it's spelled.
  const node: DocNode = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key === 'type') node.type = raw.type;
    else if (key === 'text' && text) node.text = raw.text as string;
    else if (key === 'attrs' && !text && isObject(value)) node.attrs = cleanAttrs(value, NODES[raw.type]);
    else if (key === 'content' && !text && Array.isArray(value)) node.content = value.map((n) => cleanNode(n, depth + 1)).filter((n) => n !== null);
    else if (key === 'marks' && Array.isArray(value)) {
      node.marks = value.flatMap((m) => {
        if (!isObject(m) || typeof m.type !== 'string' || !Object.hasOwn(MARKS, m.type)) return [];
        return [isObject(m.attrs) ? { type: m.type, attrs: cleanAttrs(m.attrs, MARKS[m.type]) } : { type: m.type }];
      });
    }
  }
  // A picture or a question without its main part can't be drawn.
  if (raw.type === 'picture' && !node.attrs?.mediaId) return null;
  if (raw.type === 'prompt' && typeof node.attrs?.text !== 'string') return null;
  return node;
}

export function cleanDoc(raw: unknown): DocNode | null {
  const doc = cleanNode(raw, 0);
  return doc?.type === 'doc' ? doc : null;
}

function cleanMedia(raw: unknown): Media[] {
  if (!isObject(raw) || !isId(raw.id) || (raw.kind !== 'photo' && raw.kind !== 'video')) return [];
  // Where a file is kept is worked out here, never taken from what was sent.
  return [{ id: raw.id, kind: raw.kind, uri: '', width: isNumber(raw.width) ? raw.width : 0, height: isNumber(raw.height) ? raw.height : 0 }];
}

function cleanSong(raw: unknown): Song | undefined {
  if (!isObject(raw) || !isId(raw.id) || !['mp3', 'm4a', 'aac', 'wav'].includes(raw.ext as string)) return undefined;
  return { id: raw.id, name: words(raw.name, 100) || 'Music', ext: raw.ext as Song['ext'], uri: '' };
}

function cleanCover(raw: unknown): Cover | undefined {
  if (!isObject(raw)) return undefined;
  const cover = { ...raw } as Loose;
  if ('art' in cover && typeof cover.art !== 'string') delete cover.art;
  if ('photo' in cover) {
    const [photo] = cleanMedia(cover.photo);
    if (photo) cover.photo = photo;
    else delete cover.photo;
  }
  cover.layout = ['band', 'plate', 'over'].includes(cover.layout as string) ? cover.layout : 'band';
  cover.face = words(cover.face, 40);
  cover.byline = words(cover.byline);
  return cover as Cover;
}

/** A journal read from a link, or null if what's there isn't one. */
export function cleanEdition(raw: unknown): Edition | null {
  if (!isObject(raw) || !Array.isArray(raw.pages)) return null;
  const pages = raw.pages.flatMap((p): EditionPage[] => {
    if (!isObject(p) || !isId(p.id)) return [];
    const doc = cleanDoc(p.doc);
    return doc ? [{ id: p.id, title: words(p.title), createdAt: isTime(p.createdAt) ? p.createdAt : 0, doc }] : [];
  });
  return {
    title: words(raw.title) || 'Untitled',
    cloth: hex(raw.cloth, '#2F49A6'),
    ink: hex(raw.ink, '#FFFFFF'),
    guideId: isId(raw.guideId) ? raw.guideId : undefined,
    cover: cleanCover(raw.cover),
    finishedAt: isTime(raw.finishedAt) ? raw.finishedAt : undefined,
    author: words(raw.author),
    pages,
    media: list(raw.media).flatMap(cleanMedia),
    song: cleanSong(raw.song),
  };
}

/** A journal from a backup, or null if Papyr can't have written it. Its files' addresses are filled in afterwards. */
export function cleanBook(raw: unknown): Book | null {
  if (!isObject(raw) || !isId(raw.id) || typeof raw.title !== 'string' || !isTime(raw.createdAt) || !Array.isArray(raw.pages)) return null;
  const pages: Page[] = [];
  for (const p of raw.pages) {
    if (!isObject(p) || !isId(p.id) || !isTime(p.createdAt)) return null;
    const page = { ...p, title: typeof p.title === 'string' ? p.title : '', doc: cleanDoc(p.doc), media: list(p.media).flatMap(cleanMedia) } as unknown as Page;
    if (typeof page.printed !== 'string') delete page.printed;
    pages.push(page);
  }
  const book = { ...raw, cloth: hex(raw.cloth, '#2F49A6'), ink: hex(raw.ink, '#FFFFFF'), pages } as unknown as Book;
  if ('cover' in raw) book.cover = cleanCover(raw.cover);
  if ('song' in raw) book.song = cleanSong(raw.song);
  for (const key of ['shelfId', 'guideId', 'place'] as const) if (!isId(book[key])) delete book[key];
  if (!isTime(book.finishedAt)) delete book.finishedAt;
  // A copy brought back is the reader's own. The one written with others is reached by its invitation.
  delete book.together;
  delete book.saved;
  delete book.draft;
  if (typeof book.link !== 'string' || !/^[0-9a-f]{32}$/.test(book.link)) delete book.link;
  return book;
}

export const cleanShelves = (raw: unknown): Shelf[] =>
  list(raw).flatMap((s) => (isObject(s) && isId(s.id) && typeof s.name === 'string' ? [{ id: s.id, name: s.name, createdAt: isTime(s.createdAt) ? s.createdAt : 0 }] : []));

export function cleanReader(raw: unknown): Reader | undefined {
  if (!isObject(raw)) return undefined;
  const reader: Loose = { name: words(raw.name), since: isTime(raw.since) ? raw.since : Date.now(), sounds: raw.sounds !== false };
  if (typeof raw.birthday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.birthday)) reader.birthday = raw.birthday;
  if (isTime(raw.welcomedAt)) reader.welcomedAt = raw.welcomedAt;
  for (const key of ['music', 'ambience', 'slimMenu']) if (typeof raw[key] === 'boolean') reader[key] = raw[key];
  if (isObject(raw.answers)) reader.answers = Object.fromEntries(Object.entries(raw.answers).filter(([k, v]) => isId(k) && Array.isArray(v) && v.every((x) => typeof x === 'string')));
  if (Array.isArray(raw.wrote)) reader.wrote = raw.wrote.filter(isTime);
  // Places in PDFs. Where the files were belongs to the other device.
  if (Array.isArray(raw.reading)) {
    reader.reading = raw.reading.slice(0, 20).flatMap((r) => (isObject(r) && typeof r.name === 'string' && isNumber(r.size) && isNumber(r.page) && isNumber(r.pages) ? [{ name: r.name, size: r.size, page: r.page, pages: r.pages }] : []));
  }
  return reader as Reader;
}

/** Only pictures, videos and songs come out of a backup. A web page hidden among them could otherwise be opened as part of Papyr. */
export const cleanFileType = (type: unknown) => (typeof type === 'string' && /^(image|video|audio)\/[\w.+-]{1,60}$/.test(type) ? type : 'application/octet-stream');
