'use dom';

import './book.css';

import { useEditorState, type Editor } from '@tiptap/react';
import type { DOMProps } from 'expo/dom';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { insertPictures } from '@/components/book/extensions';
import { CoverFace } from '@/components/book/cover-face';
import { registerFonts } from '@/components/book/fonts';
import { Icon } from '@/components/book/icons';
import { askQuestion } from '@/components/book/prompt';
import { Scene } from '@/components/book/places/scene';
import { PageSheet } from '@/components/book/page-sheet';
import { useProgress, useSteady, useSteadyViewport } from '@/components/book/hooks';
import { usePageTurn } from '@/components/book/use-page-turn';
import { Toolbar, ToolButton } from '@/components/book/toolbar';
import { lookOf } from '@/lib/covers';
import { nextQuestion, questionsIn } from '@/lib/guided';
import { placeById } from '@/lib/places';
import { pageCount, type Book, type DocNode, type Media, type Placed } from '@/lib/model';

type Props = {
  book: Book;
  /** The name of the shelf it stands on, which steers the questions it offers. */
  topic?: string;
  /** The page to open at, instead of the cover. */
  openAt?: number;
  savePage: (pageId: string, change: { title?: string; doc?: DocNode }) => Promise<void>;
  pickMedia: (pageId: string, kind: Media['kind']) => Promise<Placed[]>;
  loadPreview: (mediaId: string) => Promise<string>;
  openMedia: (mediaId: string) => Promise<void>;
  loadCover: () => Promise<string>;
  designCover: () => Promise<void>;
  shareBook: () => Promise<void>;
  choosePlace: () => Promise<void>;
  close: () => Promise<void>;
  /** The whole screen, keyboard or not, and how much of its top and bottom to keep clear. */
  screen: { width: number; height: number; top: number; bottom: number };
  /** Told how much of the journal has loaded, 0 to 1. */
  progress: (amount: number) => Promise<void>;
  dom?: DOMProps;
};

function UndoButtons({ editor }: { editor: Editor }) {
  const can = useEditorState({ editor, selector: ({ editor: e }) => ({ undo: e.can().undo(), redo: e.can().redo() }) });
  return (
    <>
      <ToolButton icon="undo" label="Undo" disabled={!can.undo} onPress={() => editor.commands.undo()} />
      <ToolButton icon="redo" label="Redo" disabled={!can.redo} onPress={() => editor.commands.redo()} />
    </>
  );
}

export default function BookDom(props: Props) {
  const { book, screen } = props;
  const place = placeById(book.place);
  const savePage = useSteady(props.savePage);
  const loadPreview = useSteady(props.loadPreview);
  const openMedia = useSteady(props.openMedia);
  const loadCover = useSteady(props.loadCover);

  // Leaf 0 is the cover, leaf n is page n.
  const total = book.pages.length + 1;
  const { at, goTo, stage, hold } = usePageTurn(total, props.openAt);
  const [editor, setEditor] = useState<Editor | null>(null);

  useEffect(registerFonts, []);
  useSteadyViewport();
  useProgress(props.progress);

  // Someone sent straight to a question can start typing at once.
  const waiting = useRef(!!props.openAt);
  useEffect(() => {
    if (!editor || !waiting.current) return;
    waiting.current = false;
    editor.view.focus();
  }, [editor]);

  const attach = async (kind: Media['kind']) => {
    const page = book.pages[at - 1];
    if (!page || !editor) return;
    const items = await props.pickMedia(page.id, kind);
    if (!editor.isDestroyed) insertPictures(editor, items);
  };

  const ask = () => {
    if (!editor) return;
    // The open page may hold a question that hasn't been saved yet.
    const asked = new Set([...book.pages.flatMap((p) => questionsIn(p.doc)), ...questionsIn(editor.getJSON() as DocNode)]);
    const question = nextQuestion(book, props.topic, asked);
    if (question) askQuestion(editor, question);
  };

  const look = lookOf(book);
  const shown = [];
  for (let k = Math.max(0, at - 1); k <= Math.min(total - 1, at + 1); k++) {
    const page = book.pages[k - 1];
    shown.push(
      <div
        key={k === 0 ? 'cover' : page.id}
        className="bk-leaf"
        style={{ zIndex: total - k }}
        inert={k !== at}
        ref={(el) => hold(k, el)}>
        <div className="bk-front">
          {k === 0 ? (
            <button type="button" className="bk-cover" aria-label={`Open ${book.title}`} onClick={() => goTo(1, 900)}>
              <CoverFace look={look} loadCover={loadCover} />
            </button>
          ) : (
            <>
              <PageSheet page={page} number={k} active={k === at} onEditor={setEditor} savePage={savePage} loadPreview={loadPreview} openMedia={openMedia} />
              <button type="button" className="bk-edge is-left" aria-label="Previous page" onClick={() => goTo(k - 1)} />
              {k < total - 1 && <button type="button" className="bk-edge is-right" aria-label="Next page" onClick={() => goTo(k + 1)} />}
            </>
          )}
          <div className="bk-shade" />
        </div>
        <div className={k === 0 ? 'bk-back is-board' : 'bk-back'} />
      </div>,
    );
  }

  return (
    <div
      className={place ? 'bk-desk is-placed' : 'bk-desk'}
      style={
        {
          '--cloth': look.cloth,
          '--stamp': look.ink,
          '--top': `${screen.top}px`,
          '--bottom': `${screen.bottom}px`,
          ...(place && { '--desk': place.sky, '--sheet': place.sheet, '--rule': place.rule }),
        } as CSSProperties
      }>
      {place && <Scene key={place.id} place={place.id} screen={screen} />}
      <div className="bk-top">
        <button type="button" className="bk-close" onClick={() => {
          // Leaving the field first lets the last few words be saved.
          window.dispatchEvent(new Event('pagehide'));
          props.close();
        }}>
          <Icon name="back" size={18} />
          Shelf
        </button>
        {at === 0 && (
          <div className="bk-actions">
            <ToolButton icon="place" label="Choose where to write" onPress={() => props.choosePlace()} />
            <button type="button" className="bk-design" onClick={() => props.designCover()}>
              Design cover
            </button>
            <button type="button" className="bk-design" onClick={() => props.shareBook()}>
              Share
            </button>
          </div>
        )}
        {editor && (
          <div className="bk-actions">
            <UndoButtons key={`undo-${editor.instanceId}`} editor={editor} />
            <ToolButton icon="place" label="Choose where to write" onPress={() => props.choosePlace()} />
            <ToolButton icon="ask" label="Ask me a question" onPress={ask} />
            <ToolButton icon="image" label="Add photo" onPress={() => attach('photo')} />
            <ToolButton icon="video" label="Add video" onPress={() => attach('video')} />
          </div>
        )}
      </div>
      <div className="bk-stage">
        <div className="bk-book" ref={stage}>
          <div className="bk-board" />
          <div className="bk-block" />
          {shown}
        </div>
      </div>
      <div className="bk-foot">
        {at === 0 && (
          <div className="bk-count">
            {pageCount(book)}
            {book.finishedAt && `. Finished ${new Date(book.finishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`}
          </div>
        )}
        {editor && <Toolbar key={editor.instanceId} editor={editor} openMedia={openMedia} />}
      </div>
    </div>
  );
}
