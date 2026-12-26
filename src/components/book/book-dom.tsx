'use dom';

import './book.css';

import { useEditorState, type Editor } from '@tiptap/react';
import type { DOMProps } from 'expo/dom';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

import { insertPictures } from '@/components/book/extensions';
import { CoverFace } from '@/components/book/cover-face';
import { registerFonts } from '@/components/book/fonts';
import { Icon } from '@/components/book/icons';
import { askQuestion } from '@/components/book/prompt';
import { Scene } from '@/components/book/places/scene';
import { PageSheet } from '@/components/book/page-sheet';
import { addTracker } from '@/components/book/trackers';
import { askForLastWords, useProgress, useSteady, useSteadyViewport } from '@/components/book/hooks';
import { useOthers } from '@/components/book/others';
import { useRoomCopy } from '@/components/book/room-copy';
import { SavedCheck } from '@/components/book/saved-check';
import { usePageTurn } from '@/components/book/use-page-turn';
import { Toolbar, ToolButton } from '@/components/book/toolbar';
import { HUES, type Caret, type Peer } from '@/lib/company';
import { lookOf } from '@/lib/covers';
import { nextQuestion, questionsIn } from '@/lib/guided';
import { placeById } from '@/lib/places';
import { pageCount, type Book, type DocNode, type Media, type Placed } from '@/lib/model';
import type { SaveState } from '@/lib/store';
import { templateById } from '@/lib/templates';

type Props = {
  book: Book;
  /** The name of the shelf it stands on, which steers the questions it offers. */
  topic?: string;
  /** The page to open at, instead of the cover. */
  openAt?: number;
  /** Whether to open there without starting to type. */
  reading?: boolean;
  /** Told which page is open, null for the cover, and whether they're writing on it. */
  turned: (page: string | null, writing: boolean) => Promise<void>;
  savePage: (pageId: string, change: { title?: string; doc?: DocNode }) => Promise<void>;
  /** Whether everything written is kept on this device, and the way to see to it at once. */
  saveState: SaveState;
  saveNow: () => Promise<void>;
  /** Told when they write something, once a day. */
  wrote: () => Promise<void>;
  pickMedia: (pageId: string, kind: Media['kind']) => Promise<Placed[]>;
  loadPreview: (mediaId: string) => Promise<string>;
  openMedia: (mediaId: string) => Promise<void>;
  loadCover: () => Promise<string>;
  designCover: () => Promise<void>;
  shareBook: () => Promise<void>;
  writeTogether: () => Promise<void>;
  /** For a journal written with others: goes up whenever there's something new, with anything they should know about the connection. */
  together?: { version: number; note: string; peers: Peer[] | null };
  /** For a journal that won't be kept unless they sign in. */
  signIn?: () => Promise<void>;
  exchange: (seen: string, written: string | null) => Promise<string>;
  /** Tells the others which page they're on, and where in it. */
  here: (page: string | null, caret: Caret | null) => Promise<void>;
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

/** Who else is here and where they are. Its room is always kept, so the book doesn't jump when someone comes or goes. */
function Company({ peers, book, at, goTo }: { peers: Peer[] | null; book: Book; at: number; goTo: (leaf: number) => void }) {
  if (!peers) return null;
  if (!peers.length) return <span className="bk-alone">No one else is here right now</span>;
  return peers.map(({ key, name, hue, page }) => {
    const leaf = page === null ? 0 : book.pages.findIndex((p) => p.id === page) + 1;
    // A page that hasn't reached this device yet has no number to give.
    const nowhere = page !== null && !leaf;
    const where = nowhere ? '' : leaf === at ? (leaf ? 'this page' : 'here') : leaf ? `page ${leaf}` : 'the cover';
    return (
      <button key={key} type="button" className="bk-peer" style={{ '--hue': HUES[hue] } as CSSProperties} disabled={nowhere || leaf === at} aria-label={`${name}${where && `, ${where}`}`} onClick={() => goTo(leaf)}>
        <span className="bk-peer-name">{name}</span>
        {where && <span className="bk-peer-where">{where}</span>}
      </button>
    );
  });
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
  const { together } = props;
  const { room, ready } = useRoomCopy(together?.version, useSteady(props.exchange));
  const others = useOthers(room, together?.peers ?? null, book.pages[at - 1]?.id ?? null, useSteady(props.here));
  useProgress(props.progress, ready);

  // Someone sent straight to a question can start typing at once.
  const waiting = useRef(!!props.openAt && !props.reading);
  useEffect(() => {
    if (!editor || !waiting.current) return;
    waiting.current = false;
    editor.view.focus();
  }, [editor]);

  const turned = useSteady(props.turned);
  const openPage = book.pages[at - 1]?.id ?? null;
  useEffect(() => {
    const tell = () => void turned(openPage, !!editor && !editor.isDestroyed && editor.isFocused);
    tell();
    editor?.on('focus', tell).on('blur', tell);
    return () => void editor?.off('focus', tell).off('blur', tell);
  }, [editor, openPage, turned]);

  const tellWrote = useSteady(props.wrote);
  const toldOn = useRef('');
  /** `isWriting` is only asked on the first change of the day, since it may have a whole page to read. */
  const noteWriting = useCallback(
    (isWriting: () => boolean) => {
      const today = new Date().toDateString();
      if (toldOn.current === today || !isWriting()) return;
      toldOn.current = today;
      void tellWrote();
    },
    [tellWrote],
  );

  const pickMedia = useSteady(props.pickMedia);
  const goToPage = useSteady((id: string) => goTo(book.pages.findIndex((p) => p.id === id) + 1));
  const { add } = templateById(book.guideId) ?? {};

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
  for (let k = Math.max(0, at - 1); ready && k <= Math.min(total - 1, at + 1); k++) {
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
              <PageSheet page={page} pages={book.pages} pickMedia={pickMedia} goToPage={goToPage} room={room} others={others} number={k} active={k === at} onEditor={setEditor} savePage={savePage} noteWriting={noteWriting} loadPreview={loadPreview} openMedia={openMedia} />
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
          askForLastWords();
          props.close();
        }}>
          <Icon name="back" size={18} />
          {book.draft ? 'Leave' : 'Shelf'}
        </button>
        {at === 0 && (
          <div className="bk-actions">
            <ToolButton icon="people" label="Write together" onPress={() => props.writeTogether()} />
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
            {add && <ToolButton icon={add.type === 'codeCard' ? 'code' : 'log'} label={add.label} onPress={() => addTracker(editor, add.type)} />}
            <ToolButton icon="ask" label="Ask me a question" onPress={ask} />
            <ToolButton icon="image" label="Add photo" onPress={() => attach('photo')} />
            <ToolButton icon="video" label="Add video" onPress={() => attach('video')} />
            <SavedCheck state={props.saveState} save={() => props.saveNow()} signIn={props.signIn && (() => props.signIn?.())} />
          </div>
        )}
      </div>
      {together &&
        (together.note ? (
          <div className="bk-note" role="status">
            {together.note}
          </div>
        ) : (
          <div className="bk-company">
            <Company peers={together.peers} book={book} at={at} goTo={goTo} />
          </div>
        ))}
      <div className="bk-stage">
        <div className="bk-book" ref={stage}>
          <div className="bk-board" />
          <div className="bk-block" />
          {shown}
        </div>
      </div>
      <div className={props.signIn ? 'bk-foot is-unkept' : 'bk-foot'}>
        {at === 0 && (
          <div className="bk-count">
            {pageCount(book)}
            {book.finishedAt && `. Finished ${new Date(book.finishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`}
          </div>
        )}
        {editor && <Toolbar key={editor.instanceId} editor={editor} openMedia={openMedia} />}
        {props.signIn && (
          <button type="button" className="bk-keep" data-no-turn onClick={() => {
            askForLastWords();
            props.signIn?.();
          }}>
            Sign in to save
          </button>
        )}
      </div>
    </div>
  );
}
