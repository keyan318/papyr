import { Extension } from '@tiptap/core';
import { yCursorPlugin } from '@tiptap/y-tiptap';
import { useEffect, useEffectEvent, useState } from 'react';
import * as Y from 'yjs';

import { HUES, type Caret, type Peer } from '@/lib/company';

type State = { user: { name: string; color: string; key: string }; cursor: Caret | null };

/** Whether what a place refers to has reached this copy of the document. The caret can arrive before the words it's in. */
function known(room: Y.Doc, place: object) {
  try {
    return Y.createAbsolutePositionFromRelativePosition(Y.createRelativePositionFromJSON(place), room) !== null;
  } catch {
    return false;
  }
}

/** Turns a caret's name to whichever side has room for it, as the page cuts off what runs past its edges. */
function turn(flag: HTMLElement) {
  requestAnimationFrame(() => {
    const page = flag.closest('.bk-body')?.getBoundingClientRect();
    if (!page) return;
    const { left, top } = flag.getBoundingClientRect();
    flag.classList.toggle('is-low', top - page.top < 16);
    flag.classList.toggle('is-late', page.right - left < 100);
  });
}

/** Everyone's carets, in the shape the editor's caret plugin asks for. */
export class Others {
  mine: Caret | null = null;

  private room: Y.Doc;
  private peers: Peer[] = [];
  private states = new Map<string, State>();
  private flags = new Map<string, HTMLElement>();
  private ears = new Set<() => void>();
  private moved: () => void = () => {};

  constructor(room: Y.Doc) {
    this.room = room;
  }

  /** Calls back whenever the caret on this page moves. */
  listen(moved: () => void) {
    this.moved = moved;
    return () => {
      this.moved = () => {};
    };
  }
  see(peers: Peer[]) {
    this.peers = peers;
    this.place();
  }
  /** Puts each caret where its owner says it is. One whose words haven't come yet waits where it was. */
  place = () => {
    let changed = false;
    const here = new Set(this.peers.map((p) => p.key));
    for (const key of [...this.states.keys()]) {
      if (here.has(key)) continue;
      this.states.delete(key);
      this.flags.delete(key);
      changed = true;
    }
    for (const { key, name, hue, caret } of this.peers) {
      const was = this.states.get(key);
      const cursor = !caret || (known(this.room, caret.anchor) && known(this.room, caret.head)) ? caret : (was?.cursor ?? null);
      const next = { user: { name, color: HUES[hue], key }, cursor };
      if (JSON.stringify(was) === JSON.stringify(next)) continue;
      this.states.set(key, next);
      changed = true;
      // The name shows again each time its caret moves.
      this.flags.get(key)?.getAnimations({ subtree: true }).forEach((a) => {
        a.cancel();
        a.play();
      });
    }
    if (!changed) return;
    this.ears.forEach((ear) => ear());
    this.flags.forEach(turn);
  };

  drawCaret = (user: State['user']) => {
    const el = document.createElement('span');
    el.className = 'bk-caret';
    el.style.setProperty('--hue', user.color);
    // Not real text, so it can't be copied or read out as part of the writing.
    el.dataset.name = user.name.split(/\s/)[0];
    el.setAttribute('aria-hidden', 'true');
    this.flags.set(user.key, el);
    turn(el);
    return el;
  };

  // What the caret plugin calls.
  getStates = () => this.states;
  getLocalState = () => ({ cursor: this.mine });
  setLocalStateField = (_: string, cursor: Caret | null) => {
    this.mine = cursor;
    this.moved();
  };
  on = (_: string, ear: () => void) => void this.ears.add(ear);
  off = (_: string, ear: () => void) => void this.ears.delete(ear);
}

export const Carets = Extension.create<{ others: Others | null }>({
  name: 'carets',
  addOptions: () => ({ others: null }),
  addProseMirrorPlugins() {
    const { others } = this.options;
    if (!others) return [];
    return [
      yCursorPlugin(others as any, {
        awarenessStateFilter: () => true,
        cursorBuilder: others.drawCaret as any,
        selectionBuilder: (user: any) => ({ class: 'bk-others', style: `--hue: ${user.color}` }),
      }),
    ];
  },
});

/** Says where this person is, and shows where the others are. */
export function useOthers(room: Y.Doc | null, peers: Peer[] | null, page: string | null, here: (page: string | null, caret: Caret | null) => Promise<void>) {
  const [others] = useState(() => (room ? new Others(room) : null));
  const say = useEffectEvent(() => {
    const mine = others?.mine;
    here(page, mine ? JSON.parse(JSON.stringify(mine)) : null).catch(() => {});
  });

  useEffect(() => {
    if (!others || !room) return;
    const { place } = others;
    room.on('update', place);
    const stop = others.listen(() => say());
    return () => {
      room.off('update', place);
      stop();
    };
  }, [others, room]);
  useEffect(() => {
    others?.see(peers ?? []);
  }, [others, peers]);
  useEffect(() => {
    if (others) say();
  }, [others, page]);

  return others;
}
