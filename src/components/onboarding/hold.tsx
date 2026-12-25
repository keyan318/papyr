import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from 'react';

import { MARCUS } from '@/components/onboarding/marcus';
import { sound, type HoldKind } from '@/components/onboarding/sound';
import { LEAVES, STALK } from '@/lib/papyr-mark';

/** What the phone's motor does: a tick on the way, a knock when an answer lands, and a heavier one for the seal. */
export type Feel = 'tick' | 'land' | 'seal';
export type Point = { x: number; y: number };

const clock = () => performance.now();
const isStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type HoldOptions = {
  /** What it sounds like while the finger is down. */
  kind: HoldKind;
  /** How long a full hold takes. */
  ms: number;
  /** Amounts from 0 to 1 worth telling about on the way. */
  stops: number[];
  onStop: (index: number, at: Point) => void;
  onFull?: (at: Point) => void;
  /** Let go before the end. `quick` is a tap rather than a hold. */
  onLetGo: (stopsPassed: number, quick: boolean, at: Point) => void;
  /** Carry on from what's still filled, instead of from nothing. */
  resume?: boolean;
};

/**
 * A press that fills up while the finger stays down. The amount is written to `--fill` on the element, never to React,
 * so nothing renders while it moves; questions.css drains it again when the finger lifts.
 */
function useHold({ kind, ms, stops, onStop, onFull, onLetGo, resume }: HoldOptions) {
  const now = useRef<{ el: HTMLElement; pointer: number; end: (lifted: boolean) => void }>(undefined);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    now.current?.end(false);
    const el = e.currentTarget;
    const at = { x: e.clientX, y: e.clientY };
    const box = el.getBoundingClientRect();
    el.style.setProperty('--x', `${at.x - box.left}px`);
    el.style.setProperty('--y', `${at.y - box.top}px`);
    const from = resume ? Number(getComputedStyle(el).getPropertyValue('--fill')) || 0 : 0;
    const began = clock();
    let passed = stops.filter((s) => s <= from).length;
    let frame = 0;
    const heard = sound.hold(kind, at, box);
    const stop = (full = false) => {
      cancelAnimationFrame(frame);
      heard.end(full);
      delete el.dataset.holding;
      now.current = undefined;
    };
    /** Catches up with the clock. True once the hold has gone all the way. */
    const advance = () => {
      const fill = Math.min(1, from + (clock() - began) / ms);
      el.style.setProperty('--fill', String(fill));
      heard.to(fill);
      while (passed < stops.length && fill >= stops[passed]) onStop(passed++, at);
      if (fill >= 1 && onFull) {
        stop(true);
        el.style.removeProperty('--fill');
        onFull(at);
        return true;
      }
      return false;
    };
    const step = () => {
      if (!el.isConnected) return stop();
      if (!advance()) frame = requestAnimationFrame(step);
    };
    now.current = {
      el,
      pointer: e.pointerId,
      end: (lifted) => {
        // A slow phone can skip the last frames; the time held is what counts.
        if (lifted && advance()) return;
        stop();
        el.style.removeProperty('--fill');
        onLetGo(passed, lifted && clock() - began < 220, at);
      },
    };
    el.dataset.holding = '';
    el.setPointerCapture(e.pointerId);
    frame = requestAnimationFrame(step);
  };
  return {
    onPointerDown,
    /** A finger that slides well off has changed its mind. */
    onPointerMove: (e: PointerEvent) => {
      if (now.current?.pointer !== e.pointerId) return;
      const { left, right, top, bottom } = now.current.el.getBoundingClientRect();
      if (e.clientX < left - 24 || e.clientX > right + 24 || e.clientY < top - 24 || e.clientY > bottom + 24) now.current.end(false);
    },
    onPointerUp: (e: PointerEvent) => {
      if (now.current?.pointer === e.pointerId) now.current.end(true);
    },
    onPointerCancel: (e: PointerEvent) => {
      if (now.current?.pointer === e.pointerId) now.current.end(false);
    },
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  };
}

/** Someone who can't keep a finger down gets there on the third try, and a screen reader's tap counts at once. */
const TRIES = 3;

type HoldRowProps = {
  label: string;
  chosen: boolean;
  /** Whether a tap takes the answer back. */
  many: boolean;
  /** Its place in the list, for arriving in turn. */
  turn: number;
  reader: boolean;
  onChoose: (at: Point) => void;
  onRemove: (at: Point) => void;
  onShort: () => void;
  feel: (kind: Feel) => void;
};

/** An answer you hold until ink has spread across it from under your finger. */
export function HoldRow({ label, chosen, many, turn, reader, onChoose, onRemove, onShort, feel }: HoldRowProps) {
  const tries = useRef(0);
  /** The finger that filled the row still has to lift, and that isn't a tap. */
  const landed = useRef(false);
  const land = (at: Point) => {
    tries.current = 0;
    landed.current = true;
    onChoose(at);
  };
  const { onPointerDown, ...hold } = useHold({
    kind: 'ink',
    ms: 750,
    stops: [0.35, 0.7],
    resume: true,
    onStop: () => feel('tick'),
    onFull: land,
    onLetGo: (_, quick, at) => {
      if (reader && quick) return land(at);
      if (++tries.current >= TRIES) return land(at);
      sound.short(at);
      onShort();
    },
  });
  const words = (
    <span className="onb-row">
      {label}
      <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 10.5L8.2 14.5L16 6" pathLength={1} />
      </svg>
    </span>
  );
  return (
    <button
      type="button"
      className="onb-hold"
      aria-pressed={chosen}
      style={{ animationDelay: `${0.3 + turn * 0.07}s` }}
      {...hold}
      onPointerDown={(e) => {
        landed.current = false;
        if (!chosen) onPointerDown(e);
      }}
      onClick={(e) => {
        if (chosen && many && (!landed.current || e.detail === 0)) return onRemove({ x: e.clientX, y: e.clientY });
        // Pressing the answer they gave before keeps it.
        if (chosen && !many) return onChoose({ x: e.clientX, y: e.clientY });
        // The keyboard has no finger to hold down.
        const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
        if (e.detail === 0 && !chosen) onChoose({ x: left + width / 2, y: top + height / 2 });
      }}>
      {words}
      <span aria-hidden className="onb-ink">
        {words}
      </span>
    </button>
  );
}

/** How much of the page is written at each answer, and so how long the hold takes to reach it. */
const WRITTEN = [0.12, 0.38, 0.68, 1];
const LINES = 9;
/** A line of handwriting across the page. */
const scrawl = (row: number) => {
  let d = '';
  const end = row === LINES - 1 ? 108 : 176 - ((row * 37) % 23);
  for (let x = 24; x <= end; x += 2) d += `${d ? 'L' : 'M'}${x} ${(30 + row * 20 + 4.2 * Math.sin(x * 0.55 + row * 2) * (0.55 + 0.45 * Math.sin(x * 0.19 + row * 3))).toFixed(1)}`;
  return d;
};
const SCRAWLS = Array.from({ length: LINES }, (_, i) => scrawl(i));

type HoldPageProps = { labels: string[]; chosen: number; onChoose: (index: number, at: Point) => void; feel: (kind: Feel) => void };

/** The length of the hold is the answer: the page fills with writing, and letting go settles on how far it got. A tap moves one answer along. */
export function HoldPage({ labels, chosen, onChoose, feel }: HoldPageProps) {
  const [reached, setReached] = useState<number>();
  const shown = reached ?? chosen;
  const next = () => (chosen + 1) % labels.length;
  const settle = (el: HTMLElement | null, index: number, at: Point) => {
    // Written here too: React leaves the style alone when the answer hasn't changed.
    if (index >= 0) el?.style.setProperty('--fill', String(WRITTEN[index]));
    setReached(undefined);
    if (index >= 0) onChoose(index, at);
  };
  const page = useRef<HTMLButtonElement>(null);
  const hold = useHold({
    kind: 'pen',
    ms: 3400,
    stops: WRITTEN,
    onStop: (i, at) => {
      feel('tick');
      sound.step(i + 1, at);
      setReached(i);
    },
    onLetGo: (passed, quick, at) => settle(page.current, quick ? next() : passed ? passed - 1 : chosen, at),
  });
  return (
    <div className="onb-much">
      <button
        ref={page}
        type="button"
        className="onb-paper"
        aria-label={`${chosen < 0 ? 'Nothing chosen' : labels[chosen]}. Tap for the next answer.`}
        style={{ '--fill': chosen < 0 ? 0 : WRITTEN[chosen] } as CSSProperties}
        {...hold}
        onClick={(e) => {
          if (e.detail !== 0) return;
          const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
          settle(page.current, next(), { x: left + width / 2, y: top + height / 2 });
        }}>
        <svg aria-hidden viewBox="0 0 200 220">
          <rect width="200" height="220" rx="8" fill="#F4F1E8" />
          {SCRAWLS.map((d, i) => (
            <g key={i}>
              <path d={`M24 ${37 + i * 20}H176`} stroke="#D8CFB8" strokeWidth="1" />
              <path d={d} className="onb-scrawl" style={{ '--line': i } as CSSProperties} pathLength={1} fill="none" stroke="#1B2A5E" strokeWidth="2.2" strokeLinecap="round" />
            </g>
          ))}
        </svg>
      </button>
      <p className="onb-reached" aria-live="polite" key={shown}>
        {shown < 0 ? ' ' : labels[shown]}
      </p>
      <div aria-hidden className="onb-marks">
        {labels.map((l, i) => (
          <i key={l} className={i <= shown ? 'on' : undefined} />
        ))}
      </div>
    </div>
  );
}

/** Melted wax, never quite round. */
const WAX = (() => {
  let d = '';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 2 * Math.PI;
    const r = 52 + 2.6 * Math.sin(a * 5 + 1) + 2 * Math.sin(a * 3) + 1.3 * Math.cos(a * 8);
    d += `${i ? 'L' : 'M'}${(60 + r * Math.cos(a)).toFixed(1)} ${(60 + r * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
})();

type SealProps = { promise: string; sealed: boolean; reader: boolean; onSeal: (at: Point) => void; onShort: () => void; feel: (kind: Feel) => void };

/** The promise on a slip of papyrus, closed by pressing your thumb into the wax. */
export function Seal({ promise, sealed, reader, onSeal, onShort, feel }: SealProps) {
  const tries = useRef(0);
  const { onPointerDown, ...hold } = useHold({
    kind: 'wax',
    ms: 1700,
    stops: [0.25, 0.5, 0.75],
    onStop: (i, at) => {
      feel('tick');
      sound.step(i, at);
    },
    onFull: onSeal,
    onLetGo: (_, quick, at) => {
      if ((reader && quick) || ++tries.current >= TRIES) return onSeal(at);
      sound.short(at);
      onShort();
    },
  });
  return (
    <div className={`onb-slip${sealed ? ' sealed' : ''}`}>
      <p>{promise}</p>
      <button
        type="button"
        className="onb-wax"
        aria-label={sealed ? 'Sealed' : 'Seal your promise'}
        disabled={sealed}
        {...hold}
        onPointerDown={onPointerDown}
        onClick={(e) => {
          const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
          if (e.detail === 0) onSeal({ x: left + width / 2, y: top + height / 2 });
        }}>
        <svg aria-hidden viewBox="0 0 120 120">
          <path d={WAX} fill="#7E2320" className="onb-melt" />
          <circle cx="60" cy="60" r="40" fill="#A23A32" />
          <circle cx="60" cy="60" r="40" fill="none" stroke="#7E2320" strokeWidth="2.5" />
          <g transform="translate(28 28) scale(.32)">
            <path d={LEAVES.join('') + STALK} fill="#7E2320" />
            <path d={LEAVES.join('') + STALK} fill="#F2C4A8" className="onb-stamp" />
          </g>
          <circle cx="60" cy="60" r="56" fill="none" stroke="#EDB63C" strokeWidth="3.5" strokeLinecap="round" pathLength={1} className="onb-wait" transform="rotate(-90 60 60)" />
        </svg>
      </button>
    </div>
  );
}

/** The leaves in the order they open: the middle one, then outwards. */
const TURNS = [5, 3, 1, 0, 2, 4, 6];

/** Papyr's stem, one leaf open for each answer given. */
export function Stem({ open, ref }: { open: number; ref: RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={ref} className={`onb-stem${open === LEAVES.length ? ' full' : ''}`} role="img" aria-label={`${open} of ${LEAVES.length} leaves open`}>
      <svg viewBox="0 0 200 200">
        <path d={STALK} fill="#F4F1E8" />
        {LEAVES.map((d, i) => (
          <g key={d}>
            <path d={d} fill="#F4F1E8" opacity=".16" />
            <path d={d} fill="#EDB63C" className={`onb-leaf${TURNS[i] < open ? ' open' : ''}`} />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Marcus, who hops when he hears an answer. */
export const Face = ({ look, heard }: { look: keyof typeof MARCUS; heard: string }) => (
  <div className="onb-face">
    <div key={heard} aria-hidden className={heard ? 'hop' : undefined} dangerouslySetInnerHTML={{ __html: MARCUS[look] }} />
  </div>
);

/** Something loose in the air above the page. It takes itself away. */
function mote(air: HTMLElement, at: Point, size: number, frames: Keyframe[], timing: KeyframeAnimationOptions) {
  const el = document.createElement('i');
  Object.assign(el.style, { left: `${at.x - size / 2}px`, top: `${at.y - size / 2}px`, width: `${size}px`, height: `${size}px` });
  air.append(el);
  const gone = () => el.remove();
  el.animate(frames, { fill: 'both', ...timing }).finished.then(gone, gone);
}

/** Gold flecks thrown out from a point. */
export function burst(air: HTMLElement | null, at: Point, count: number) {
  if (!air || isStill()) return;
  for (let i = 0; i < count; i++) {
    const a = ((i + Math.random() * 0.7) / count) * 2 * Math.PI;
    const far = 34 + Math.random() * 26 + count * 1.6;
    const x = Math.cos(a) * far;
    const y = Math.sin(a) * far;
    mote(
      air,
      at,
      4 + Math.random() * 5,
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${x}px, ${y}px) scale(.9)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x * 1.12}px, ${y * 1.12 + 26}px) scale(.3)`, opacity: 0 },
      ],
      { duration: 620 + Math.random() * 280, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
  }
}

/** The answer flies down to the stem, where it opens a leaf. */
export function fly(air: HTMLElement | null, at: Point, to: HTMLElement | null) {
  if (!air || !to || isStill()) return;
  const box = to.getBoundingClientRect();
  const x = box.left + box.width / 2 - at.x;
  const y = box.top + box.height / 2 - at.y;
  const bend = (t: number) => `translate(${x * t + Math.sin(t * Math.PI) * (x > 0 ? -46 : 46)}px, ${y * t - Math.sin(t * Math.PI) * 30}px) scale(${1.1 - t * 0.6})`;
  for (let tail = 0; tail < 4; tail++) {
    mote(
      air,
      at,
      13 - tail * 2.5,
      Array.from({ length: 13 }, (_, i) => ({ transform: bend(i / 12), opacity: i === 12 ? 0 : 1 - tail * 0.22 })),
      { duration: 560, delay: tail * 32, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' },
    );
  }
}

export const Air = ({ ref }: { ref: RefObject<HTMLDivElement | null> }): ReactNode => <div ref={ref} aria-hidden className="onb-air" />;
