import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { extensions, sharedExtensions } from '@/components/book/extensions';
import { onLastWords } from '@/components/book/hooks';
import type { Others } from '@/components/book/others';
import { PictureContext } from '@/components/book/picture';
import { restingPlace } from '@/components/book/prompt';
import { useSharedTitle } from '@/components/book/room-copy';
import { forgetMetrics, rulePage } from '@/components/book/rules';
import { isBlank, type DocNode, type Page } from '@/lib/model';
import { bodyOf } from '@/lib/room-doc';
import type { Doc } from 'yjs';

type Props = {
  page: Page;
  /** The document it's in, when it's written with others. */
  room: Doc | null;
  /** The others' carets in it. */
  others: Others | null;
  number: number;
  active: boolean;
  onEditor: (editor: Editor | null) => void;
  savePage: (pageId: string, change: { title?: string; doc?: DocNode }) => void;
  loadPreview: (mediaId: string) => Promise<string>;
  openMedia: (mediaId: string) => void;
};

/** Blank pages carry today's date until something is written on them. */
function pageDate(page: Page) {
  const d = isBlank(page) ? new Date() : new Date(page.createdAt);
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function PageSheet({ page, room, others, number, active, onEditor, savePage, loadPreview, openMedia }: Props) {
  const path = useRef<SVGPathElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [ownTitle, setTitle] = useState(page.title);
  const { title: sharedTitle, write: writeTitle, input: titleInput } = useSharedTitle(room, page.id);
  const title = room ? sharedTitle : ownTitle;

  // Changes go out in small batches, and at once when the page is put away.
  const pending = useRef<{ title?: string; doc?: DocNode }>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (Object.keys(pending.current).length === 0) return;
    savePage(page.id, pending.current);
    pending.current = {};
  }, [page.id, savePage]);
  const queue = useCallback(
    (change: { title?: string; doc?: DocNode }) => {
      Object.assign(pending.current, change);
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 150);
    },
    [flush],
  );
  useEffect(() => {
    const stop = onLastWords(flush);
    return () => {
      stop();
      flush();
    };
  }, [flush]);

  const [writing] = useState(() => (room ? { extensions: sharedExtensions(bodyOf(room, page.id), others) } : { extensions, content: page.doc ?? '' }));
  const editor = useEditor({
    ...writing,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: { attributes: { class: 'bk-prose', 'aria-label': 'Page text', autocapitalize: 'sentences' } },
    // The caret starts on the first open question, or after the writing; by default a picture at the top would open already selected.
    onCreate: ({ editor: e }) => e.view.dispatch(e.state.tr.setSelection(restingPlace(e.state.doc)).setMeta('addToHistory', false)),
    // Written with others, it's kept by the document it's in.
    onUpdate: ({ editor: e }) => !room && queue({ doc: e.getJSON() as DocNode }),
  });

  const rule = useCallback(() => {
    requestAnimationFrame(() => {
      const prose = body.current?.querySelector<HTMLElement>('.bk-prose');
      if (prose && path.current) rulePage(prose, path.current);
    });
  }, []);

  useEffect(() => {
    if (!editor) return;
    const onFonts = () => {
      forgetMetrics();
      rule();
    };
    const watch = new ResizeObserver(rule);
    if (body.current) watch.observe(body.current);
    watch.observe(editor.view.dom);
    editor.on('transaction', rule);
    document.fonts.addEventListener('loadingdone', onFonts);
    rule();
    return () => {
      watch.disconnect();
      editor.off('transaction', rule);
      document.fonts.removeEventListener('loadingdone', onFonts);
    };
  }, [editor, rule]);

  useLayoutEffect(() => {
    if (!editor || !active) return;
    onEditor(editor);
    return () => onEditor(null);
  }, [editor, active, onEditor]);

  const arrived = page.media.filter((m) => m.uri).map((m) => m.id).join();
  const tools = useMemo(() => ({ loadPreview, openMedia, here: arrived.split(','), rule }), [loadPreview, openMedia, arrived, rule]);

  return (
    <div className="bk-sheet">
      <div className="bk-gutter" />
      <div className="bk-date">{pageDate(page)}</div>
      <input
        className="bk-title"
        ref={titleInput}
        value={title}
        placeholder="Title"
        aria-label="Page title"
        enterKeyHint="next"
        onChange={(e) => {
          if (room) return writeTitle(e.target.value);
          setTitle(e.target.value);
          queue({ title: e.target.value });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') editor?.commands.focus('start');
        }}
      />
      <div className="bk-body" ref={body}>
        <div className="bk-flow">
          <svg className="bk-rules" aria-hidden="true">
            <path ref={path} />
          </svg>
          <PictureContext value={tools}>
            <EditorContent editor={editor} className="bk-editor" />
          </PictureContext>
        </div>
      </div>
      <div className="bk-folio">{number}</div>
    </div>
  );
}
