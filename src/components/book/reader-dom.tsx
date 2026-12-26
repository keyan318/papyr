'use dom';

import './book.css';

import type { DOMProps } from 'expo/dom';
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';

import { CoverFace } from '@/components/book/cover-face';
import { registerFonts } from '@/components/book/fonts';
import { useProgress, useSteady, useSteadyViewport } from '@/components/book/hooks';
import { Icon } from '@/components/book/icons';
import { layOut, type Sheet } from '@/components/book/lay-out';
import { forgetMetrics, rulePage } from '@/components/book/rules';
import { usePageTurn } from '@/components/book/use-page-turn';
import { lookOf } from '@/lib/covers';
import type { Edition } from '@/lib/edition';
import { LEAVES, STALK } from '@/lib/papyr-mark';
import { creditsOf, longDate } from '@/lib/print';

type Props = {
  edition: Edition;
  loadPreview: (mediaId: string) => Promise<string>;
  openMedia: (mediaId: string) => Promise<void>;
  /** Shown only when there's somewhere to go back to. */
  close?: () => Promise<void>;
  /** Takes the reader to Papyr, to start a journal of their own. */
  begin: () => Promise<void>;
  /** The music it was sent with, and the way to start and stop it. */
  song?: { name: string; playing: boolean };
  playSong: (on: boolean) => Promise<void>;
  /** Told how much of the journal has loaded, 0 to 1. */
  progress: (amount: number) => Promise<void>;
  dom?: DOMProps;
};

function ReadSheet({ sheet, number, active, loadPreview, openMedia }: { sheet: Sheet; number: number; active: boolean } & Pick<Props, 'loadPreview' | 'openMedia'>) {
  const prose = useRef<HTMLDivElement>(null);
  const path = useRef<SVGPathElement>(null);

  useEffect(() => {
    const rule = () => prose.current && path.current && rulePage(prose.current, path.current);
    rule();
    // Coming to the top, the sheet is measured again once it lies flat.
    const settled = active ? setTimeout(rule, 700) : undefined;
    return () => clearTimeout(settled);
  }, [active, sheet]);

  useEffect(() => {
    let wanted = true;
    prose.current?.querySelectorAll<HTMLElement>('[data-media]').forEach((frame) => {
      const img = frame.querySelector('img');
      loadPreview(frame.dataset.media!).then((src) => {
        if (wanted && src && img) img.src = src;
      });
    });
    return () => {
      wanted = false;
    };
  }, [sheet, loadPreview]);

  const onClick = (e: MouseEvent) => {
    const id = (e.target as Element).closest<HTMLElement>('[data-media]')?.dataset.media;
    if (!id) return;
    e.stopPropagation();
    openMedia(id);
  };

  return (
    <div className="bk-sheet">
      <div className="bk-gutter" />
      {sheet.date && <div className="bk-date">{sheet.date}</div>}
      {sheet.title && <h2 className="bk-heading">{sheet.title}</h2>}
      <div className="bk-body is-read">
        <div className="bk-flow">
          <svg className="bk-rules" aria-hidden="true">
            <path ref={path} />
          </svg>
          <div className="bk-prose" ref={prose} onClick={onClick} dangerouslySetInnerHTML={{ __html: sheet.html }} />
        </div>
      </div>
      <div className="bk-folio">{number}</div>
    </div>
  );
}

/** A finished book in someone else's hands: it opens, its pages turn, and nothing in it can be changed. */
export default function ReaderDom(props: Props) {
  const { edition, song } = props;
  const loadPreview = useSteady(props.loadPreview);
  const openMedia = useSteady(props.openMedia);
  const [sheets, setSheets] = useState<Sheet[] | null>(null);
  const measure = useRef<HTMLDivElement>(null);
  const look = lookOf(edition);
  const photo = edition.cover?.photo?.id;
  const loadCover = useSteady(async () => (photo ? props.loadPreview(photo) : ''));

  // The cover, a title page, the writing, then the back board.
  const total = sheets ? sheets.length + 3 : 1;
  const { at, goTo, stage, hold } = usePageTurn(total);

  useSteadyViewport();
  useProgress(props.progress, sheets !== null);

  const keepPlace = useEffectEvent((next: Sheet[]) => {
    const page = sheets?.[at - 2]?.pageId;
    const now = next.findIndex((s) => s.pageId === page);
    if (page && now >= 0 && next[at - 2]?.pageId !== page) goTo(now + 2, 0);
  });

  useEffect(() => {
    registerFonts();
    const host = measure.current;
    if (!host) return;
    let size = '';
    let live = true;
    const set = () => {
      const next = layOut(host, edition.pages);
      keepPlace(next);
      setSheets(next);
    };
    const onSize = async () => {
      const now = `${host.clientWidth}x${host.clientHeight}`;
      if (!host.clientWidth || now === size) return;
      size = now;
      // Setting the type once asks for its fonts; the lines can only be trusted when they've come.
      layOut(host, edition.pages);
      await document.fonts.ready;
      if (!live) return;
      forgetMetrics();
      set();
    };
    const onFonts = () => {
      forgetMetrics();
      set();
    };
    const watch = new ResizeObserver(onSize);
    watch.observe(host);
    document.fonts.addEventListener('loadingdone', onFonts);
    return () => {
      live = false;
      watch.disconnect();
      document.fonts.removeEventListener('loadingdone', onFonts);
    };
  }, [edition]);

  // The music starts as the cover opens, and stops when the journal is closed. Once they've paused it, it stays paused.
  const paused = useRef(false);
  const opened = at > 0;
  const onOpened = useEffectEvent((open: boolean) => {
    if (song && !paused.current) props.playSong(open);
  });
  useEffect(() => onOpened(opened), [opened]);
  const toggleSong = () => {
    paused.current = !!song?.playing;
    props.playSong(!song?.playing);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') goTo(at + 1);
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') goTo(at - 1);
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  // Tapping the outer half of a page turns it on; the inner third turns back.
  const onTap = (e: MouseEvent<HTMLElement>) => {
    if (window.getSelection()?.toString()) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (x > 0.5) goTo(at + 1);
    else if (x < 0.33) goTo(at - 1);
  };

  const face = (k: number): ReactNode => {
    if (k === 0) {
      return (
        <button type="button" className="bk-cover" aria-label={`Open ${edition.title}`} disabled={!sheets} onClick={() => goTo(1, 900)}>
          <CoverFace look={look} loadCover={loadCover} />
        </button>
      );
    }
    if (k === 1) {
      return (
        <div className="bk-sheet bk-titlepage" onClick={onTap}>
          <div className="bk-gutter" />
          <div>
            <h1>{edition.title}</h1>
            {edition.author && <p className="bk-author">{edition.author}</p>}
          </div>
          <div className="bk-credits">
            {creditsOf(edition).map((c) => (
              <p key={c}>{c}</p>
            ))}
          </div>
        </div>
      );
    }
    if (k === total - 1) {
      return (
        <div className="bk-cover bk-backboard">
          <div className="bk-end">
            <p className="bk-end-title">{edition.title}</p>
            {edition.author && <p>{edition.author}</p>}
            {edition.finishedAt && <p>Finished {longDate(edition.finishedAt)}</p>}
            <div className="bk-invite">
              <svg viewBox="0 0 200 200" aria-hidden="true">
                <path d={LEAVES.join('') + STALK} fill="currentColor" />
              </svg>
              <button type="button" className="bk-begin" onClick={() => props.begin()}>
                Write your own
              </button>
              <button type="button" className="bk-again" onClick={() => goTo(0, 900)}>
                Close the journal
              </button>
            </div>
          </div>
          <span className="bk-sheen" />
        </div>
      );
    }
    return (
      <div onClick={onTap}>
        <ReadSheet sheet={sheets![k - 2]} number={k - 1} active={k === at} loadPreview={loadPreview} openMedia={openMedia} />
      </div>
    );
  };

  const shown = [];
  for (let k = Math.max(0, at - 1); k <= Math.min(total - 1, at + 1); k++) {
    shown.push(
      <div key={k} className="bk-leaf" style={{ zIndex: total - k }} inert={k !== at} ref={(el) => hold(k, el)}>
        <div className="bk-front">
          {face(k)}
          <div className="bk-shade" />
        </div>
        <div className={k === 0 || k === total - 1 ? 'bk-back is-board' : 'bk-back'} />
      </div>,
    );
  }

  const count = sheets?.length ?? 0;
  return (
    <div className="bk-desk is-reading" style={{ '--cloth': look.cloth, '--stamp': look.ink } as CSSProperties}>
      <div className="bk-top">
        {props.close && (
          <button type="button" className="bk-close" onClick={() => props.close?.()}>
            <Icon name="back" size={18} />
            Back
          </button>
        )}
        {song && (
          <button type="button" className="bk-song" aria-label={`${song.playing ? 'Pause' : 'Play'} the music, ${song.name}`} onClick={toggleSong}>
            <Icon name={song.playing ? 'pause' : 'play'} size={16} />
            <span>{song.name}</span>
          </button>
        )}
      </div>
      <div className="bk-stage">
        <div className="bk-book" ref={stage}>
          <div className="bk-board" />
          <div className="bk-block" />
          {shown}
          <div className="bk-sheet bk-measure" ref={measure} aria-hidden="true">
            <div className="bk-date" />
            <h2 className="bk-heading" />
            <div className="bk-body is-read">
              <div className="bk-prose" />
            </div>
            <div className="bk-folio">1</div>
          </div>
        </div>
      </div>
      <div className="bk-foot">
        <div className="bk-count" aria-live="polite">
          {at === 0 ? `${edition.author ? `A journal by ${edition.author}. ` : ''}${song ? 'Tap to open, with music.' : 'Tap to open.'}` : at > 1 && at < total - 1 ? `${at - 1} of ${count}` : ''}
        </div>
      </div>
    </div>
  );
}
