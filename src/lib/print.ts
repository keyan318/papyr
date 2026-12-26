/** Sets a book as a web page ready to be made into a PDF. Pure: files arrive already read, as data URIs. */
import { GUIDE_ART, lookOf, PAINTINGS, titleSize } from './covers';
import { guideById } from './guided';
import { isBlank, type Book, type DocNode, type Dressed, type Page } from './model';
import { paint } from './paint-code';
import { calendarCounts, classOf, draw, isTracker, settled, trackerText, type Drawn } from './trackers';

/** A page is 460 by 667, the shape of the covers. */
export const SHEET = { width: 460, height: 667 };
/** The same limit the book uses for letting words run beside a picture. */
const WRAP_LIMIT = 0.62;

type Files = { cover?: string; pictures: Map<string, string>; fonts: string };
type Edition = { book: Book; pages: Page[]; author: string };

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const longDate = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function plainText(node: DocNode | null | undefined): string {
  if (!node || node.type === 'prompt') return '';
  if (isTracker(node.type)) return trackerText(node);
  return node.text ?? (node.content ?? []).map(plainText).filter(Boolean).join(node.type === 'paragraph' ? '' : ' ');
}

const isEmptyLine = (n: DocNode) => n.type === 'paragraph' && !(n.content ?? []).length;

/** What was written, without the questions and trackers left unanswered or the empty lines waiting under them. `pages` are all those in the copy, for a calendar to count. */
export function written(doc: DocNode | null, pages: Page[] = []): DocNode[] {
  const parts: { question?: DocNode; answer: DocNode[] }[] = [{ answer: [] }];
  for (const n of settled(doc?.content ?? [], pages)) {
    if (n.type === 'prompt') parts.push({ question: n, answer: [] });
    else parts[parts.length - 1].answer.push(n);
  }
  return parts.flatMap(({ question, answer }) => {
    const end = answer.findLastIndex((n) => !isEmptyLine(n)) + 1;
    const start = answer.findIndex((n) => !isEmptyLine(n));
    if (end === 0) return [];
    return question ? [question, ...answer.slice(start, end)] : answer.slice(start, end);
  });
}

function inline(n: DocNode): string {
  if (n.type === 'hardBreak') return '<br>';
  let html = esc(n.text);
  for (const { type, attrs } of n.marks ?? []) {
    if (type === 'bold') html = `<b>${html}</b>`;
    else if (type === 'italic') html = `<i>${html}</i>`;
    else if (type === 'underline') html = `<u>${html}</u>`;
    else if (type === 'strike') html = `<s>${html}</s>`;
    else if (type === 'textStyle') {
      const style = [attrs?.fontFamily && `font-family:${attrs.fontFamily}`, attrs?.fontSize && `font-size:${attrs.fontSize}`, attrs?.color && `color:${attrs.color}`].filter(Boolean).join(';');
      html = `<span style="${esc(style)}">${html}</span>`;
    }
  }
  return html;
}

const html = (d: Drawn): string => (typeof d === 'string' ? esc(d) : `<${d[0]} class="${esc(d[1].class)}">${d.slice(2).map((x) => html(x as Drawn)).join('')}</${d[0]}>`);

function block(n: DocNode, pictures: Files['pictures']): string {
  const inside = () => (n.content ?? []).map((c) => block(c, pictures)).join('');
  const a = n.attrs ?? {};
  if (isTracker(n.type)) return `<div class="${classOf(n.type)}">${draw(n, paint).map(html).join('')}</div>`;
  switch (n.type) {
    case 'paragraph': {
      const style = `${a.textAlign ? `text-align:${a.textAlign};` : ''}${a.spacing ? `line-height:${a.spacing}` : ''}`;
      return `<p style="${esc(style)}">${(n.content ?? []).map(inline).join('') || '<br>'}</p>`;
    }
    case 'prompt':
      return `<h3>${esc(a.text)}${a.by ? `<small>${esc(a.by)}</small>` : ''}</h3>`;
    case 'bulletList':
      return `<ul>${inside()}</ul>`;
    case 'orderedList':
      return `<ol start="${Number(a.start) || 1}">${inside()}</ol>`;
    case 'taskList':
      return `<ul class="tasks">${inside()}</ul>`;
    case 'listItem':
      return `<li>${inside()}</li>`;
    case 'taskItem':
      return `<li class="${a.checked ? 'done' : ''}"><span class="box">${a.checked ? '✓' : ''}</span><div>${inside()}</div></li>`;
    case 'picture': {
      const src = pictures.get(a.mediaId);
      if (!src) return '';
      const wraps = a.align !== 'center' && a.size <= WRAP_LIMIT;
      const video = a.kind === 'video' ? '<figcaption>A still from a video</figcaption>' : '';
      return `<figure class="${esc(a.align)}${wraps ? ' wraps' : ''}" style="width:${Number(a.size) * 100}%"><img src="${src}">${video}</figure>`;
    }
    default:
      return inside();
  }
}

function front(book: Book, cover?: string) {
  const look = lookOf(book);
  const layout = cover ? look.layout : 'plain';
  const words = `<div class="face ${layout}"><div style="font:${esc(look.face.css)};font-size:${titleSize(look.title)}cqw;line-height:1.18">${esc(look.title)}</div>${look.byline ? `<div class="by">${esc(look.byline)}</div>` : ''}</div>`;
  return `<section class="cover" style="background:${esc(look.cloth)};color:${esc(look.ink)};--cloth:${esc(look.cloth)}">
${cover ? `<img class="${!look.printed && layout === 'band' ? 'part' : ''}" src="${cover}">` : ''}
${look.year ? `<div class="year">${esc(look.year)}</div>` : ''}${look.printed ? '' : words}</section>`;
}

/** Who is owed credit for the cover and the questions. */
export function creditsOf(book: Dressed): string[] {
  const guide = guideById(book.guideId);
  const painting = PAINTINGS.find((p) => p.id === book.cover?.art);
  return [
    guide?.original && `Questions from ${guide.source}`,
    guide?.id === 'marcus' && 'The questions were written by Papyr from the Meditations of Marcus Aurelius.',
    guide && guide.id !== 'marcus' && !guide.original && !guide.template && `The questions were written by Papyr from ideas shared by ${guide.author}, who hasn’t written or endorsed this journal.`,
    guide && !book.cover && GUIDE_ART[guide.id].portrait && `${GUIDE_ART[guide.id].portrait}.`,
    painting && `Cover: ${painting.title}, ${painting.artist}, ${painting.year}. The Met, public domain.`,
    'Made with Papyr.',
  ].filter((n): n is string => !!n);
}

function titlePage({ book, author }: Edition) {
  const notes = creditsOf(book);
  return `<section class="title"><div><h1>${esc(book.title)}</h1>${author ? `<p class="author">${esc(author)}</p>` : ''}${book.finishedAt ? `<p>Finished ${longDate(book.finishedAt)}</p>` : ''}</div><div class="notes">${notes.map((n) => `<p>${esc(n)}</p>`).join('')}</div></section>`;
}

export function bookHtml(edition: Edition, files: Files) {
  const pages = edition.pages
    .filter((p) => !isBlank(p) || calendarCounts(p, edition.pages))
    // The table repeats its empty head and foot on every sheet, which gives long pages their margins.
    .map((p) => `<table><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td><div class="date">${longDate(p.createdAt)}</div>${p.title ? `<h2>${esc(p.title)}</h2>` : ''}<div class="text">${written(p.doc, edition.pages).map((n) => block(n, files.pictures)).join('')}</div></td></tr></tbody></table>`)
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=${SHEET.width}"><title>${esc(edition.book.title)}</title><style>${files.fonts}
@page{size:${SHEET.width}px ${SHEET.height}px;margin:0}
*{box-sizing:border-box;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{color:#1e2a56;font:15px/1.6 'Literata',Georgia,serif;overflow-wrap:anywhere}
section{width:100%;aspect-ratio:${SHEET.width}/${SHEET.height - 2};overflow:hidden;position:relative;break-after:page;page-break-after:always}
.cover{container-type:inline-size}
.cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cover img.part{height:65%}
.year{position:absolute;top:8cqw;left:0;right:0;padding-left:2.4cqw;text-align:center;color:#fff;font:500 8cqw/10cqw 'Hanken Grotesk',sans-serif;letter-spacing:2.4cqw}
.face{position:absolute;display:flex;flex-direction:column}
.by{font:600 5.2cqw/7cqw 'Hanken Grotesk',sans-serif}
.plain{inset:0;padding:14cqw 10cqw 14cqw 14cqw;justify-content:space-between}
.band{inset:65% 0 0;padding:5.5cqw 7cqw 5.5cqw 10cqw;justify-content:space-between;background:var(--cloth)}
.over{inset:auto 0 0;padding:30cqw 7cqw 8cqw 10cqw;gap:3cqw;color:#fff;background:linear-gradient(to bottom,rgb(10 14 32/0),rgb(10 14 32/.62) 45%,rgb(10 14 32/.86))}
.plate{top:20cqw;left:15cqw;right:15cqw;padding:9cqw 6cqw;gap:4cqw;text-align:center;color:#1e2a56;background:#fbfcfc;outline:1px solid #1e2a56;outline-offset:-2cqw}
.title{display:flex;flex-direction:column;justify-content:space-between;padding:150px 52px 48px;text-align:center}
h1{font:400 32px/1.2 'Young Serif',Georgia,serif;margin-bottom:16px}.author{font-size:18px}
.notes{font:11px/1.5 'Hanken Grotesk',sans-serif;color:#4a5580}.notes p{margin-top:6px}
table{width:100%;border-collapse:collapse;break-after:page;page-break-after:always}table:last-child{break-after:auto;page-break-after:auto}
td{padding:0 48px}thead td{height:44px}tfoot td{height:44px}
.date{font:12px/1.5 'Hanken Grotesk',sans-serif;color:#4a5580}
h2{font:400 22px/1.3 'Young Serif',Georgia,serif;margin:2px 0 10px}
h3{clear:both;padding:16px 0 4px;font:600 15px/1.35 'Hanken Grotesk',sans-serif;break-after:avoid;page-break-after:avoid}h3:first-child{padding-top:0}
h3 small{display:block;font-weight:400;font-size:12px;color:#4a5580}
.text{display:flow-root}ul,ol{display:flow-root;padding-left:1.35em}
.tasks{list-style:none;padding:0}.tasks li{display:flex;gap:8px}.done p{text-decoration:line-through;color:#6a7390}
.box{flex:none;width:14px;height:14px;margin-top:5px;border:1.5px solid #4a5580;border-radius:3px;font:700 11px/11px sans-serif;text-align:center}
figure{clear:both;padding:6px 0;break-inside:avoid;page-break-inside:avoid}figure img{display:block;width:100%;max-height:540px;object-fit:contain;border-radius:2px}
figure.center{margin:0 auto}figure.right{margin-left:auto}
figure.wraps{clear:none;float:left;margin-right:12px}figure.wraps.right{float:right;margin:0 0 0 12px}
figcaption{font:12px/1.5 'Hanken Grotesk',sans-serif;color:#4a5580}
.bk-log{clear:both;margin:0 0 12px;font:14px/1.45 'Hanken Grotesk',sans-serif}.bk-log-day{color:#4a5580;font-size:12px}
.bk-done{padding:7px 0;border-bottom:1px solid #b9c4da;break-inside:avoid}.bk-done strong,.bk-done span,.bk-stat strong,.bk-stat span{display:block}
.bk-stats{display:flex;flex-wrap:wrap;gap:6px 26px;margin-top:4px}.bk-stat strong{font:400 26px/1.2 'Young Serif',Georgia,serif}.bk-stat span{font-size:12px;color:#4a5580}
.bk-months{display:grid;grid-template-columns:1fr 1fr;gap:16px 28px;margin-bottom:12px}.bk-month{break-inside:avoid}.bk-month-name{font-weight:600;margin-bottom:4px}
.bk-days{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;font-size:10px}.bk-days span{aspect-ratio:1;display:grid;place-items:center;border-radius:50%}.bk-days .is-logged{background:#1d5b4c;color:#fff}
.bk-code{clear:both;margin:0 0 12px;border-radius:12px;background:#464646;color:#f2f2f2;font:11.5px/1.65 'Courier Prime',monospace}.bk-code-top{padding:9px 14px 0;font:600 12px/1.5 'Hanken Grotesk',sans-serif}.bk-code-mark{margin-right:8px}
.bk-code pre{padding:7px 14px 12px;font:inherit;white-space:pre-wrap}.t-k{color:#f7a8c4}.t-n{color:#c9b0ff}.t-s{color:#86d99f}.t-v{color:#f5ad7c}.t-c{color:#bdbdbd}
</style></head><body>${front(edition.book, files.cover)}${titlePage(edition)}${pages}</body></html>`;
}
