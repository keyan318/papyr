import { generateHTML } from '@tiptap/core';

import { extensions } from '@/components/book/extensions';
import type { EditionPage } from '@/lib/edition';
import { longDate } from '@/lib/print';

/** One side of paper. A long page of writing runs over several; only the first carries its date and title. */
export type Sheet = { pageId: string; date?: string; title?: string; html: string };

const WRAP_LIMIT = 0.62;
const PLAY = '<span class="bk-play"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg></span>';

/** Draws saved pictures the way the editor does. Their files are fetched once the sheet is on show. */
function setPictures(prose: HTMLElement, room: number) {
  for (const el of prose.querySelectorAll<HTMLElement>('div[mediaId]')) {
    const get = (name: string) => el.getAttribute(name) ?? '';
    const size = Math.min(Number(get('size')) || 1, 1);
    const ratio = Number(get('ratio')) || 1;
    const align = ['left', 'center', 'right'].find((a) => a === get('align')) ?? 'left';
    const wraps = align !== 'center' && size <= WRAP_LIMIT;
    const video = get('kind') === 'video';
    const made = document.createElement('div');
    made.className = `bk-picture is-${align}${wraps ? ' wraps' : ''}`;
    made.dataset.picture = wraps ? align : 'block';
    if (wraps) made.style.width = `${size * 100}%`;
    const frame = document.createElement('button');
    frame.type = 'button';
    frame.className = 'bk-frame';
    frame.dataset.media = get('mediaId');
    frame.setAttribute('aria-label', video ? 'Play video' : 'View photo');
    // A picture is never taller than the sheet it's on.
    frame.style.cssText = `width:${wraps ? 100 : size * 100}%;max-width:${Math.floor((room - 12) * ratio)}px;aspect-ratio:${ratio}`;
    frame.innerHTML = `<span class="bk-shot"><img alt="" draggable="false"></span>${video ? PLAY : ''}`;
    made.append(frame);
    el.replaceWith(made);
  }
}

/** As in the editor, a paragraph set all in one size takes that size, so its lines sit as close as they should. */
function sizeParagraphs(prose: HTMLElement) {
  for (const p of prose.querySelectorAll<HTMLElement>('p')) {
    const sizes = new Set([...p.childNodes].map((n) => (n instanceof HTMLElement ? n.style.fontSize || n.querySelector<HTMLElement>('[style*=font-size]')?.style.fontSize || '' : '')));
    const [size] = sizes;
    if (sizes.size !== 1 || !size) continue;
    p.style.fontSize = size;
    const item = p.closest('li');
    if (item?.querySelector('p') === p) item.style.fontSize = size;
  }
}

/** The first character set below `limit`, as a place to cut. Falling between lines, it always starts one. */
function firstBelow(block: Element, limit: number): [Text, number] | null {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let text = walker.nextNode() as Text | null; text; text = walker.nextNode() as Text | null) {
    const below = (i: number) => {
      range.setStart(text!, i);
      range.setEnd(text!, i + 1);
      return range.getBoundingClientRect().bottom > limit;
    };
    if (!text.length || !below(text.length - 1)) continue;
    let lo = 0;
    let hi = text.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (below(mid)) hi = mid;
      else lo = mid + 1;
    }
    return [text, lo];
  }
  return null;
}

/** Takes one sheet's worth off the top of the writing. */
function takeSheet(prose: HTMLElement, room: number): string {
  const limit = prose.getBoundingClientRect().top + room + 1;
  const blocks = [...prose.children];
  let n = blocks.findIndex((b) => b.getBoundingClientRect().bottom > limit);
  if (n === -1) {
    const all = prose.innerHTML;
    prose.replaceChildren();
    return all;
  }
  const range = document.createRange();
  range.setStart(prose, 0);
  const spot = blocks[n].matches('.bk-picture, .bk-prompt, .is-calendar, .is-run') ? null : firstBelow(blocks[n], limit);
  // Nothing of this block fits above the cut when its very first letter is already below.
  const opening = spot && document.createTreeWalker(blocks[n], NodeFilter.SHOW_TEXT).nextNode();
  const item = spot?.[0].parentElement?.closest('li');
  if (spot && !(spot[0] === opening && spot[1] === 0)) {
    const starts = item && spot[1] === 0 && document.createTreeWalker(item, NodeFilter.SHOW_TEXT).nextNode() === spot[0];
    if (starts) range.setEndBefore(item);
    else range.setEnd(spot[0], spot[1]);
    const list = blocks[n].matches('ol') ? (blocks[n] as HTMLOListElement) : null;
    const top = item && [...blocks[n].children].findIndex((c) => c.contains(item));
    const next = list && top != null ? list.start + top : null;
    const html = lift(range);
    const rest = prose.firstElementChild;
    if (next !== null && rest instanceof HTMLOListElement) rest.start = next;
    if (item && !starts) rest?.querySelector('li')?.classList.add('is-continued');
    return html;
  }
  // A question isn't left at the foot of one sheet with its answer on the next.
  while (n > 0 && blocks[n - 1].matches('.bk-prompt')) n -= 1;
  range.setEndBefore(blocks[n] ?? null);
  if (n === 0) range.setEndAfter(blocks[Math.min(blocks[0].matches('.bk-prompt') ? 1 : 0, blocks.length - 1)]);
  return lift(range);
}

function lift(range: Range) {
  const box = document.createElement('div');
  box.append(range.extractContents());
  return box.innerHTML;
}

/** Sets the pages of a book onto sheets the size of `host`, a hidden sheet lying where the real ones will. */
export function layOut(host: HTMLElement, pages: EditionPage[]): Sheet[] {
  const [date, title, body, prose] = ['.bk-date', '.bk-heading', '.bk-body', '.bk-prose'].map((s) => host.querySelector<HTMLElement>(s)!);
  const sheets: Sheet[] = [];
  for (const page of pages) {
    date.textContent = longDate(page.createdAt);
    title.textContent = page.title;
    title.hidden = !page.title;
    date.hidden = false;
    prose.innerHTML = generateHTML(page.doc, extensions);
    setPictures(prose, body.clientHeight);
    sizeParagraphs(prose);
    let first = true;
    do {
      const html = takeSheet(prose, body.clientHeight);
      sheets.push(first ? { pageId: page.id, date: date.textContent, title: page.title, html } : { pageId: page.id, html });
      first = false;
      date.hidden = true;
      title.hidden = true;
    } while (prose.childElementCount > 0 && sheets.length < 2000);
  }
  prose.replaceChildren();
  return sheets;
}
