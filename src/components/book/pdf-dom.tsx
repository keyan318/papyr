'use dom';

import './book.css';

import type { DOMProps } from 'expo/dom';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useCallback, useEffect, useEffectEvent, useRef, useState, type CSSProperties, type MouseEvent } from 'react';

import { registerFonts } from '@/components/book/fonts';
import { useProgress, useSteady, useSteadyViewport } from '@/components/book/hooks';
import { Icon } from '@/components/book/icons';
import { startPdf, type Pdfjs } from '@/components/book/pdf-file';
import { PdfSheet } from '@/components/book/pdf-sheet';
import { ToolButton } from '@/components/book/toolbar';
import { usePageTurn } from '@/components/book/use-page-turn';

const MOST_ZOOM = 4;
const clampZoom = (z: number) => (z < 1.08 ? 1 : Math.min(z, MOST_ZOOM));

type Props = {
  title: string;
  /** Of the file, in bytes. */
  size: number;
  /** The page to open at, from 1. */
  openAt: number;
  /** Some of the file's bytes, as text. */
  read: (from: number, to: number) => Promise<string>;
  /** Told the page they're on whenever it changes. */
  turned: (page: number, pages: number) => Promise<void>;
  close: () => Promise<void>;
  /** Told how much has loaded, 0 to 1. */
  progress: (amount: number) => Promise<void>;
  dom?: DOMProps;
};
type Opened = { pdfjs: Pdfjs; pdf: PDFDocumentProxy; /** Width over height. */ ratio: number };

const whyNot = (e: unknown) => {
  const name = (e as Error | null)?.name;
  if (name === 'PasswordException') return 'This PDF is locked with a password, so Papyr can’t open it.';
  if (name === 'InvalidPDFException') return 'This file is damaged, or isn’t a PDF.';
  return 'This PDF couldn’t be read. If it has been moved or changed, open it again.';
};

/** A PDF as a book: its own pages, turned by hand. */
export default function PdfDom(props: Props) {
  const { size } = props;
  const read = useSteady(props.read);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [error, setError] = useState('');
  const [drawn, setDrawn] = useState(false);
  const onDrawn = useCallback(() => setDrawn(true), []);

  useEffect(registerFonts, []);
  useSteadyViewport();
  useProgress(props.progress, drawn || !!error);

  useEffect(() => {
    let live = true;
    let stop: (() => void) | undefined;
    const fail = (e: unknown) => {
      if (!live) return;
      console.warn('Could not read the PDF', e);
      setError(whyNot(e));
    };
    (async () => {
      const { pdfjs, task } = await startPdf(size, read, fail);
      stop = () => void task.destroy();
      if (!live) return stop();
      const pdf = await task.promise;
      // The first page is often a cover of another shape, so the second one sets the size of the book.
      const view = (await pdf.getPage(Math.min(2, pdf.numPages))).getViewport({ scale: 1 });
      if (live) setOpened({ pdfjs, pdf, ratio: view.width / view.height });
    })().catch(fail);
    return () => {
      live = false;
      stop?.();
    };
  }, [size, read]);

  return (
    <div className="bk-desk is-reading" style={{ '--cloth': '#1e2a56' } as CSSProperties}>
      <div className="bk-top">
        <button type="button" className="bk-close" onClick={() => props.close()}>
          <Icon name="back" size={18} />
          Back
        </button>
        <div className="bk-pdf-title">{props.title}</div>
      </div>
      {error ? (
        <div className="bk-stage">
          <p className="bk-pdf-error" role="alert">
            {error}
          </p>
        </div>
      ) : opened ? (
        <Pages {...opened} openAt={props.openAt} turned={props.turned} onDrawn={onDrawn} />
      ) : (
        <div className="bk-stage" />
      )}
    </div>
  );
}

function Pages({ pdfjs, pdf, ratio, openAt, turned, onDrawn }: Opened & Pick<Props, 'openAt' | 'turned'> & { onDrawn: () => void }) {
  const total = pdf.numPages;
  // Leaf n is page n + 1.
  const { at, goTo, stage, hold } = usePageTurn(total, openAt - 1);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  /** The page under the slider while it's being dragged. */
  const [seeking, setSeeking] = useState<number | null>(null);
  const slider = useRef<HTMLInputElement>(null);

  const tell = useEffectEvent((page: number) => void turned(page, total));
  useEffect(() => tell(at + 1), [at]);

  useEffect(() => {
    const watch = new ResizeObserver(([{ contentRect: r }]) => setRoom({ width: r.width, height: r.height }));
    watch.observe(stage.current!);
    return () => watch.disconnect();
  }, [stage]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') goTo(at + 1);
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') goTo(at - 1);
  });
  // React's own change event comes while dragging; the browser's comes when the slider is let go.
  const onSeek = useEffectEvent(() => {
    goTo(Number(slider.current!.value) - 1);
    setSeeking(null);
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    const seek = () => onSeek();
    const input = slider.current;
    window.addEventListener('keydown', listen);
    input?.addEventListener('change', seek);
    return () => {
      window.removeEventListener('keydown', listen);
      input?.removeEventListener('change', seek);
    };
  }, []);

  // Two fingers make the page larger or smaller.
  const pinched = useRef(false);
  const zoomNow = useEffectEvent(() => zoom);
  useEffect(() => {
    const el = stage.current!;
    let from: { apart: number; zoom: number } | null = null;
    const apart = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const down = (e: TouchEvent) => {
      if (e.touches.length === 1) pinched.current = false;
      if (e.touches.length !== 2) return;
      pinched.current = true;
      from = { apart: apart(e), zoom: zoomNow() };
    };
    const move = (e: TouchEvent) => {
      if (!from || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      setZoom(clampZoom((from.zoom * apart(e)) / from.apart));
    };
    const up = () => (from = null);
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up);
    };
  }, [stage]);

  // A tap on the right half turns the page on, and one on the left half turns it back, on the book or beside it.
  // A mouse can also pull the page across. Up close, or when it was selecting text, it does neither.
  const pressed = useRef({ x: 0, selecting: false });
  const onPress = (e: MouseEvent) => {
    pressed.current = { x: e.clientX, selecting: !!window.getSelection()?.toString() };
  };
  const onTap = (e: MouseEvent) => {
    if (zoom > 1 || pinched.current || pressed.current.selecting || window.getSelection()?.toString()) return;
    const pulled = e.clientX - pressed.current.x;
    const r = stage.current!.getBoundingClientRect();
    const on = Math.abs(pulled) > 30 ? pulled < 0 : e.clientX > r.left + r.width / 2;
    goTo(on ? at + 1 : at - 1);
  };

  const shown = [];
  for (let k = Math.max(0, at - 1); k <= Math.min(total - 1, at + 1); k++) {
    shown.push(
      <div key={k} className="bk-leaf" style={{ zIndex: total - k }} inert={k !== at} ref={(el) => hold(k, el)}>
        <div className="bk-front">
          <div className="bk-sheet is-pdf">
            <PdfSheet pdfjs={pdfjs} pdf={pdf} number={k + 1} active={k === at} room={room} zoom={zoom} onDrawn={onDrawn} />
            <div className="bk-gutter" />
          </div>
          <div className="bk-shade" />
        </div>
        <div className="bk-back" />
      </div>,
    );
  }

  const page = seeking ?? at + 1;
  return (
    <>
      <div className="bk-actions bk-pdf-zoom">
        <ToolButton icon="minus" label="Smaller" disabled={zoom === 1} onPress={() => setZoom(clampZoom(zoom / 1.4))} />
        <ToolButton icon="plus" label="Larger" disabled={zoom === MOST_ZOOM} onPress={() => setZoom(clampZoom(zoom * 1.4))} />
      </div>
      <div className="bk-stage" onMouseDownCapture={onPress} onClick={onTap}>
        <div className="bk-book is-pdf" ref={stage} style={{ '--ratio': ratio } as CSSProperties}>
          <div className="bk-board" />
          <div className="bk-block" />
          {shown}
        </div>
      </div>
      <div className="bk-foot bk-pdf-foot">
        <ToolButton icon="back" label="Previous page" disabled={at === 0} onPress={() => goTo(at - 1)} />
        <input ref={slider} type="range" min={1} max={total} value={page} disabled={total === 1} onChange={(e) => setSeeking(Number(e.target.value))} aria-label="Page" aria-valuetext={`Page ${page} of ${total}`} />
        <div className="bk-pdf-count" aria-live="polite">
          {page} of {total}
        </div>
        <ToolButton icon="next" label="Next page" disabled={at === total - 1} onPress={() => goTo(at + 1)} />
      </div>
    </>
  );
}
