import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Pdfjs } from '@/components/book/pdf-file';

/** More than this and an iPhone draws nothing at all. */
const MOST_PIXELS = 12_000_000;
/** The pages either side wait for the one in view to finish turning. */
const TURNING = 700;

type Size = { width: number; height: number };
type Props = {
  pdfjs: Pdfjs;
  pdf: PDFDocumentProxy;
  number: number;
  active: boolean;
  /** The room on the page. */
  room: Size;
  zoom: number;
  onDrawn: () => void;
};

/** One page of the PDF, drawn to fit the leaf, with its words laid invisibly on top so they can be selected and read aloud. */
export function PdfSheet({ pdfjs, pdf, number, active, room, zoom, onDrawn }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<Size | null>(null);
  const [failed, setFailed] = useState(false);
  const fit = page ? Math.min(room.width / page.width, room.height / page.height) : 0;
  const scale = fit * zoom;

  useEffect(() => {
    let live = true;
    let layer: InstanceType<Pdfjs['TextLayer']> | undefined;
    const host = words.current!;
    pdf.getPage(number).then(
      async (p) => {
        if (!live) return;
        const viewport = p.getViewport({ scale: 1 });
        setPage({ width: viewport.width, height: viewport.height });
        const textContentSource = await p.getTextContent();
        if (!live) return;
        layer = new pdfjs.TextLayer({ textContentSource, container: host, viewport });
        await layer.render();
      },
    ).catch(() => {});
    return () => {
      live = false;
      layer?.cancel();
      host.replaceChildren();
    };
  }, [pdfjs, pdf, number]);

  // Drawn on a fresh canvas each time, so the last drawing stays up until the sharper one is ready.
  useEffect(() => {
    if (!scale || !page) return;
    let live = true;
    let task: RenderTask | undefined;
    const draw = async () => {
      const p = await pdf.getPage(number);
      if (!live) return;
      const sharp = Math.min(scale * window.devicePixelRatio, Math.sqrt(MOST_PIXELS / (page.width * page.height)));
      const viewport = p.getViewport({ scale: sharp });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      task = p.render({ canvasContext: canvas.getContext('2d')!, viewport });
      await task.promise;
      if (!live) return;
      paper.current?.querySelector('canvas')?.remove();
      paper.current?.prepend(canvas);
      setFailed(false);
      onDrawn();
    };
    const drawn = paper.current?.querySelector('canvas');
    const timer = setTimeout(
      () =>
        draw().catch((e) => {
          if (!live || e?.name === 'RenderingCancelledException') return;
          setFailed(true);
          onDrawn();
        }),
      drawn ? 200 : active ? 0 : TURNING,
    );
    return () => {
      live = false;
      clearTimeout(timer);
      task?.cancel();
    };
  }, [pdf, number, page, scale, active, onDrawn]);

  // Zooming keeps the middle of the view where it is.
  const was = useRef(zoom);
  useLayoutEffect(() => {
    const el = scroller.current!;
    const by = zoom / was.current;
    was.current = zoom;
    if (by === 1) return;
    el.scrollLeft = (el.scrollLeft + el.clientWidth / 2) * by - el.clientWidth / 2;
    el.scrollTop = (el.scrollTop + el.clientHeight / 2) * by - el.clientHeight / 2;
  }, [zoom]);

  return (
    <div className={zoom > 1 ? 'bk-pdf is-zoomed' : 'bk-pdf'} ref={scroller} data-no-turn={zoom > 1 ? '' : undefined}>
      <div className="bk-pdf-page" ref={paper} style={page ? { width: page.width * scale, height: page.height * scale } : undefined}>
        <div className="bk-pdf-words" ref={words} style={{ ['--scale-factor' as string]: scale }} />
      </div>
      {failed && <p className="bk-pdf-failed">This page can’t be shown.</p>}
    </div>
  );
}
