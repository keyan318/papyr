import { isBlank, pictureNode, ratioOf, type Book, type DocNode, type Media, type Page } from './model';
import { nextPrinted } from './templates';
import { hasCalendar } from './trackers';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const newPage = (): Page => ({ id: uid(), createdAt: Date.now(), title: '', doc: null, media: [] });

/** A book always has one blank page after the last written one, so there is a page to turn to. */
export const withBlankEnd = (pages: Page[], guideId?: string): Page[] => (hasBlankEnd(pages) ? pages : [...pages, spare(guideId, pages)]);
/** A calendar has nothing written on it, but it isn't for writing on either. */
export function hasBlankEnd(pages: Page[]) {
  const last = pages[pages.length - 1];
  return !!last && isBlank(last) && !hasCalendar(last);
}
function spare(guideId: string | undefined, pages: Page[]): Page {
  const printed = nextPrinted(guideId, pages);
  return printed ? { ...newPage(), ...printed, printed: printed.title, spare: true } : newPage();
}

const paragraphs = (text: string): DocNode[] =>
  text.split('\n').map((t) => (t ? { type: 'paragraph', content: [{ type: 'text', text: t }] } : { type: 'paragraph' }));

/** Turns pages saved by earlier builds (plain text plus pictures) into documents. */
function toPage(p: any): Page {
  if ('doc' in p) return p as Page;
  const content: DocNode[] = p.text ? paragraphs(p.text) : [];
  const media: Media[] = [];
  for (const m of p.media ?? []) {
    media.push({ id: m.id, kind: m.kind, uri: m.uri, width: m.width, height: m.height });
    const node = pictureNode({ id: m.id, kind: m.kind, ratio: ratioOf(m) });
    if (m.size) node.attrs = { ...node.attrs, size: m.size, align: m.align ?? 'left' };
    content.push(node, ...(m.after ? paragraphs(m.after) : []));
  }
  return {
    id: p.id,
    createdAt: p.createdAt,
    title: p.title ?? '',
    doc: content.length ? { type: 'doc', content } : null,
    media,
  };
}

export function migrate(raw: any[]): Book[] {
  return raw.map((b) => {
    const { blocks, ...rest } = b;
    let pages = b.pages;
    if (!pages) {
      const old = (blocks ?? []) as any[];
      pages = [
        {
          id: uid(),
          createdAt: b.createdAt,
          text: old.filter((x) => x.type === 'text').map((x) => x.text).join('\n'),
          media: old.filter((x) => x.type !== 'text').map((x) => ({ ...x, kind: x.type })),
        },
      ];
    }
    return { ...rest, pages: withBlankEnd(pages.map(toPage), b.guideId) } as Book;
  });
}

