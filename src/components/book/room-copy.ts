import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import * as Y from 'yjs';

import { onLastWords } from '@/components/book/hooks';
import { titleOf } from '@/lib/room-doc';
import { toBytes, toText } from '@/lib/room';

const APP = 'app';
/** Long enough to send a word's letters together. */
const PAUSE = 40;

/**
 * The page's own copy of a journal written with others. The app holds the one that's saved and sent; the two trade what they're missing,
 * so it doesn't matter if a trade is late or happens twice. Without a `version` there's no copy, and it's always ready.
 */
export function useRoomCopy(version: number | undefined, exchange: (seen: string, written: string | null) => Promise<string>) {
  const [room] = useState(() => (version === undefined ? null : new Y.Doc()));
  const [filled, setFilled] = useState(false);
  const written = useRef<Uint8Array[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const trade = useEffectEvent(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (!room) return;
    const sending = written.current;
    written.current = [];
    try {
      const fresh = await exchange(toText(Y.encodeStateVector(room)), sending.length ? toText(Y.mergeUpdates(sending)) : null);
      if (fresh) Y.applyUpdate(room, toBytes(fresh), APP);
    } catch (e) {
      // It goes with the next trade instead.
      written.current = [...sending, ...written.current];
      console.warn('Could not reach the app', e);
    }
  });

  useEffect(() => {
    if (version) trade();
  }, [version]);
  useEffect(() => {
    if (!room) return;
    const note = (update: Uint8Array, origin: unknown) => {
      if (origin === APP) return setFilled(true);
      written.current.push(update);
      timer.current ??= setTimeout(() => trade(), PAUSE);
    };
    const flush = () => {
      if (written.current.length) trade();
    };
    room.on('update', note);
    const stop = onLastWords(flush);
    return () => {
      room.off('update', note);
      stop();
      flush();
    };
  }, [room]);

  return { room, ready: !room || filled };
}

/** A page's title that others may be changing too. The caret stays by the letters it was beside. */
export function useSharedTitle(room: Y.Doc | null, pageId: string) {
  const [text] = useState(() => (room ? titleOf(room, pageId) : null));
  const [title, setTitle] = useState(() => text?.toString() ?? '');
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<[number, number] | null>(null);

  useEffect(() => {
    if (!text) return;
    const changed = (e: Y.YTextEvent) => {
      const el = input.current;
      if (el && document.activeElement === el && e.transaction.origin === APP) {
        const moved = (at: number) => {
          let i = 0;
          let to = at;
          for (const d of e.delta) {
            if (d.retain) i += d.retain;
            else if (typeof d.insert === 'string') {
              if (i < to) to += d.insert.length;
              i += d.insert.length;
            } else if (d.delete && i < to) to -= Math.min(d.delete, to - i);
          }
          return to;
        };
        caret.current = [moved(el.selectionStart ?? 0), moved(el.selectionEnd ?? 0)];
      }
      setTitle(text.toString());
    };
    text.observe(changed);
    return () => text.unobserve(changed);
  }, [text]);
  useLayoutEffect(() => {
    if (caret.current) input.current?.setSelectionRange(...caret.current);
    caret.current = null;
  }, [title]);

  const write = (next: string) => {
    if (!text) return;
    // Only the letters that differ are changed, so two people can edit different words.
    const was = text.toString();
    let start = 0;
    while (start < was.length && start < next.length && was[start] === next[start]) start++;
    let end = 0;
    while (end < was.length - start && end < next.length - start && was[was.length - 1 - end] === next[next.length - 1 - end]) end++;
    room!.transact(() => {
      if (was.length - end > start) text.delete(start, was.length - end - start);
      if (next.length - end > start) text.insert(start, next.slice(start, next.length - end));
    });
  };
  return { title, write, input };
}
