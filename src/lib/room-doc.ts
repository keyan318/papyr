/**
 * How a journal written with others is laid out in a Yjs document, which is what lets everyone's changes be put together in any order.
 * Every page's writing and title has a place of its own by the page's id, so nothing has to be made before it can be written in.
 */
import * as Y from 'yjs';

import type { Mark } from './carrier';
import { cleanDoc, cleanEdition, cleanMark, cleanNodeAttrs, DEEPEST, isNode } from './clean';
import type { Edition } from './edition';
import { hasContent, type Book, type DocNode, type Dressed, type Media, type Page } from './model';

export const bodyOf = (doc: Y.Doc, pageId: string) => doc.getXmlFragment(`body:${pageId}`);
export const titleOf = (doc: Y.Doc, pageId: string) => doc.getText(`title:${pageId}`);
const pagesIn = (doc: Y.Doc) => doc.getArray<string>('pages');
const datesIn = (doc: Y.Doc) => doc.getMap<number>('dates');
const printedIn = (doc: Y.Doc) => doc.getMap<string>('printed');
const lookIn = (doc: Y.Doc) => doc.getMap<unknown>('book');
const filesIn = (doc: Y.Doc) => doc.getMap<unknown>('files');

type Marks = NonNullable<DocNode['marks']>;

/** The page's document as the editor's own Yjs binding would write it. */
function toY(nodes: DocNode[]): (Y.XmlElement | Y.XmlText)[] {
  const made: (Y.XmlElement | Y.XmlText)[] = [];
  let words: { insert: string; attributes: Record<string, unknown> }[] = [];
  const endWords = () => {
    if (!words.length) return;
    const text = new Y.XmlText();
    text.applyDelta(words);
    made.push(text);
    words = [];
  };
  for (const node of nodes) {
    if (node.type === 'text') {
      words.push({ insert: node.text ?? '', attributes: Object.fromEntries((node.marks ?? []).map((m) => [m.type, m.attrs ?? {}])) });
      continue;
    }
    endWords();
    const el = new Y.XmlElement(node.type);
    // Yjs keeps any value here, whatever its types say.
    for (const [k, v] of Object.entries(node.attrs ?? {})) if (v !== null && v !== undefined) el.setAttribute(k, v);
    el.insert(0, toY(node.content ?? []));
    made.push(el);
  }
  endWords();
  return made;
}

function fromY(parent: Y.XmlFragment, depth = 0): DocNode[] {
  if (depth > DEEPEST) return [];
  return parent.toArray().flatMap((child): DocNode[] => {
    if (child instanceof Y.XmlText) {
      return (child.toDelta() as { insert: unknown; attributes?: Record<string, any> }[]).flatMap(({ insert, attributes }) => {
        if (typeof insert !== 'string') return [];
        const marks: Marks = Object.entries(attributes ?? {}).map(([type, attrs]) => (attrs && Object.keys(attrs).length ? { type, attrs } : { type }));
        return [{ type: 'text', ...(marks.length && { marks }), text: insert }];
      });
    }
    if (!(child instanceof Y.XmlElement)) return [];
    const attrs = child.getAttributes() as Record<string, any>;
    const content = fromY(child, depth + 1);
    return [{ type: child.nodeName, ...(Object.keys(attrs).length && { attrs }), ...(content.length && { content }) }];
  });
}

const bodyIn = (doc: Y.Doc, pageId: string) => cleanDoc({ type: 'doc', content: fromY(bodyOf(doc, pageId)) });

function blankIn(doc: Y.Doc, pageId: string) {
  const title = titleOf(doc, pageId).toString();
  return (!title || title === printedIn(doc).get(pageId)) && !hasContent(bodyIn(doc, pageId));
}

const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,64}$/.test(v);

/**
 * The pages in order, with a blank one at the end. A new page is named after its number, so two people who
 * turn to the blank page at the same moment, even offline, are writing on the same one.
 */
export function pageIds(doc: Y.Doc): string[] {
  const ids = [...new Set(pagesIn(doc).toArray().filter(isId))];
  while (!ids.length || !blankIn(doc, ids[ids.length - 1])) ids.push(`n${ids.length}`);
  return ids;
}

/** Writes down which pages have been begun, and when. Done by whoever wrote on them. */
export function settle(doc: Y.Doc) {
  const have = new Set(pagesIn(doc).toArray());
  const begun = pageIds(doc).filter((id) => (!have.has(id) || !datesIn(doc).has(id)) && !blankIn(doc, id));
  if (!begun.length) return;
  doc.transact(() => {
    const fresh = begun.filter((id) => !have.has(id));
    if (fresh.length) pagesIn(doc).push(fresh);
    for (const id of begun) if (!datesIn(doc).has(id)) datesIn(doc).set(id, Date.now());
  });
}

/** Lays a journal out to be written with others. Its files are sent afterwards; see carrier.ts. */
export function fill(doc: Y.Doc, book: Book) {
  const last = book.pages[book.pages.length - 1];
  const pages = last && !last.title && !last.printed && !last.doc?.content?.some((n) => n.type === 'prompt') && !hasContent(last.doc) ? book.pages.slice(0, -1) : book.pages;
  doc.transact(() => {
    pagesIn(doc).push(pages.map((p) => p.id));
    for (const p of pages) {
      if (p.title) titleOf(doc, p.id).insert(0, p.title);
      if (p.printed) printedIn(doc).set(p.id, p.printed);
      const written = !((!p.title || p.title === p.printed) && !hasContent(p.doc));
      if (written) datesIn(doc).set(p.id, p.createdAt);
      const body = cleanDoc(p.doc)?.content;
      if (body?.length) bodyOf(doc, p.id).insert(0, toY(body));
    }
    dress(doc, book);
  });
}

/** Only the photo the cover shows is anyone else's business: not one hidden under a painting, or where the file is kept. */
function plainLook({ title, cloth, ink, guideId, cover }: Dressed): Record<string, unknown> {
  const photo = cover?.photo && !cover.art ? { id: cover.photo.id, kind: cover.photo.kind, width: cover.photo.width, height: cover.photo.height } : undefined;
  return JSON.parse(JSON.stringify({ title, cloth, ink, guideId, cover: cover && { ...cover, photo } }));
}
/** Gives everyone's copy this title and cover. Only what's different is changed, so a new title and a new cover can meet. */
export function dress(doc: Y.Doc, look: Dressed) {
  const next = plainLook(look);
  const now = lookIn(doc);
  doc.transact(() => {
    for (const k of ['title', 'cloth', 'ink', 'guideId', 'cover']) {
      if (JSON.stringify(now.get(k)) === JSON.stringify(next[k])) continue;
      if (next[k] === undefined) now.delete(k);
      else now.set(k, next[k]);
    }
  });
}

/** How the journal is dressed, or null if that hasn't arrived yet. */
export function lookOfRoom(doc: Y.Doc): Dressed | null {
  if (!lookIn(doc).size) return null;
  const { title, cloth, ink, guideId, cover } = cleanEdition({ ...lookIn(doc).toJSON(), pages: [] }) as Edition;
  return { title, cloth, ink, guideId, cover };
}

const KINDS = ['jpg', 'mp4', 'webm', '3gp', 'big'];
/** What the journal says about a picture's file, once someone has sent it. */
export function markOf(doc: Y.Doc, mediaId: string): Mark | undefined {
  const mark = filesIn(doc).get(mediaId);
  return KINDS.includes(mark as string) ? (mark as Mark) : undefined;
}
export const setMark = (doc: Y.Doc, mediaId: string, mark: Mark) => void filesIn(doc).set(mediaId, mark);

/** Every picture in some writing, known by what's on the page alone. */
function picturesIn(node: DocNode | null): Media[] {
  if (!node) return [];
  const { mediaId, kind, ratio } = node.attrs ?? {};
  const own: Media[] = node.type === 'picture' ? [{ id: mediaId, kind: kind === 'video' ? 'video' : 'photo', uri: '', width: Math.round((ratio || 1) * 1000), height: 1000 }] : [];
  return [...own, ...(node.content ?? []).flatMap(picturesIn)];
}

/** The pages as the rest of Papyr keeps them. Pages that haven't changed stay the very same objects. */
export function readPages(doc: Y.Doc, before: Page[]): Page[] {
  const old = new Map(before.map((p) => [p.id, p]));
  const files = new Map(before.flatMap((p) => p.media).map((m) => [m.id, m]));
  const next = pageIds(doc).map((id): Page => {
    const was = old.get(id);
    const body = bodyIn(doc, id);
    const date = datesIn(doc).get(id);
    const printed = printedIn(doc).get(id);
    // Files taken off the page stay with it, so undo can bring them back.
    const have = new Set(was?.media.map((m) => m.id));
    const media = [...(was?.media ?? [])];
    for (const m of picturesIn(body)) {
      if (have.has(m.id)) continue;
      have.add(m.id);
      media.push(files.get(m.id) ?? m);
    }
    const page: Page = {
      id,
      createdAt: typeof date === 'number' && Number.isFinite(date) && Math.abs(date) <= 8.64e15 ? date : (was?.createdAt ?? Date.now()),
      title: titleOf(doc, id).toString().slice(0, 500),
      doc: body?.content?.length ? body : null,
      media,
      ...(typeof printed === 'string' && { printed }),
    };
    return was && JSON.stringify(was) === JSON.stringify(page) ? was : page;
  });
  return next.length === before.length && next.every((p, i) => p === before[i]) ? before : next;
}

/**
 * Takes out anything Papyr itself couldn't have written, before it reaches the editor: the others' apps can send whatever they like.
 * See clean.ts, which does the same for shared copies.
 */
export function tidy(doc: Y.Doc, touched: Iterable<unknown>) {
  const bodies = [...touched].filter((t): t is Y.XmlFragment => t instanceof Y.XmlFragment && !(t instanceof Y.XmlElement));
  if (bodies.length) doc.transact(() => bodies.forEach((b) => tidyIn(b, 0)));
}

function tidyIn(parent: Y.XmlFragment, depth: number) {
  const children = parent.toArray();
  for (let i = children.length - 1; i >= 0; i--) {
    const child = children[i];
    if (child instanceof Y.XmlText) {
      let at = 0;
      for (const { insert, attributes } of child.toDelta() as { insert: unknown; attributes?: Record<string, unknown> }[]) {
        const length = typeof insert === 'string' ? insert.length : 1;
        if (typeof insert !== 'string') {
          child.delete(at, 1);
          continue;
        }
        const wrong = Object.entries(attributes ?? {}).flatMap(([type, attrs]) => {
          const right = cleanMark(type, attrs);
          return JSON.stringify(right) === JSON.stringify(attrs) ? [] : [[type, right]];
        });
        if (wrong.length) child.format(at, length, Object.fromEntries(wrong));
        at += length;
      }
      continue;
    }
    const attrs = child instanceof Y.XmlElement ? (child.getAttributes() as Record<string, unknown>) : {};
    if (!(child instanceof Y.XmlElement) || !isNode(child.nodeName) || child.nodeName === 'doc' || depth >= DEEPEST) {
      parent.delete(i, 1);
      continue;
    }
    const right = cleanNodeAttrs(child.nodeName, attrs);
    if ((child.nodeName === 'picture' && !right.mediaId) || (child.nodeName === 'prompt' && typeof right.text !== 'string')) {
      parent.delete(i, 1);
      continue;
    }
    for (const k of Object.keys(attrs)) if (!(k in right)) child.removeAttribute(k);
    tidyIn(child, depth + 1);
  }
}
