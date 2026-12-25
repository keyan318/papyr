/**
 * The onboarding's sounds, placed in the room around the reader. Each one comes from where it happens on the screen, and
 * moves when it moves, through the browser's model of how a head and two ears hear. Best on headphones.
 */
import { dust, drop, flick, hz, nib, page, RATE, sizzle, string, thud, wood } from '@/components/onboarding/voices';

type Point = { x: number; y: number };
/** -1 to 1 across, -1 to 1 up, and how far away in metres. */
type Spot = { across: number; up: number; far: number };
export type HoldKind = 'ink' | 'pen' | 'wax';
/** A sound that lasts as long as the finger does. */
export type Held = { to: (fill: number) => void; end: (full: boolean) => void };

const QUIET: Held = { to: () => {}, end: () => {} };
/** D, F, G, A, C and D again: the notes the lyre never argues with. One for each leaf. */
const LEAVES = [62, 65, 67, 69, 72, 74, 81];
/** Open fifths, for endings. */
const BLOOM = [50, 57, 62, 69, 74, 81];

const VOICES = { wood, page, flick, drop, dust, thud, nib, sizzle };
type Voice = keyof typeof VOICES;

const middle = (): Point => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
const spot = ({ x, y }: Point, far = 0.9): Spot => ({ across: Math.max(-1, Math.min(1, (x / window.innerWidth) * 2 - 1)), up: Math.max(-1, Math.min(1, 1 - (y / window.innerHeight) * 2)), far });

type Studio = { ctx: AudioContext; out: GainNode; room: GainNode; buffers: Map<string, AudioBuffer> };
let studio: Studio | undefined;
let muted = false;
/** Sits just over the lyre, so it's noticed rather than announced. */
const LEVEL = 0.34;

/** A small stone room with a wooden ceiling. */
function walls(ctx: AudioContext) {
  const long = 1.5;
  const buffer = ctx.createBuffer(2, long * ctx.sampleRate, ctx.sampleRate);
  for (const ear of [0, 1]) {
    const data = buffer.getChannelData(ear);
    let held = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      // Stone keeps the low notes going longest.
      held += (0.75 * Math.exp(-t / 0.35) + 0.06) * (Math.random() * 2 - 1 - held);
      data[i] = held * Math.exp(-t / 0.3) * Math.min(1, t / 0.006);
    }
    // The first few echoes tell the ear how far off the walls are.
    for (const [ms, side, level] of [[7, 0, 0.5], [11, 1, 0.45], [17, 1, 0.3], [23, 0, 0.28]]) if (side === ear) data[Math.round((ms / 1000) * ctx.sampleRate)] += level;
  }
  return buffer;
}

function open(): Studio | undefined {
  if (studio) return studio;
  if (typeof AudioContext === 'undefined') return;
  // Quiet in silent mode, and never stops someone's own music. Only Safari has this.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'ambient';
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const out = ctx.createGain();
  out.gain.value = muted ? 0 : LEVEL;
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -12;
  limit.ratio.value = 6;
  limit.attack.value = 0.002;
  limit.release.value = 0.16;
  out.connect(limit).connect(ctx.destination);
  const room = ctx.createGain();
  const echo = ctx.createConvolver();
  echo.buffer = walls(ctx);
  room.connect(echo).connect(out);
  studio = { ctx, out, room, buffers: new Map() };
  return studio;
}

function sample(s: Studio, name: string, make: () => Float32Array) {
  const had = s.buffers.get(name);
  if (had) return had;
  const data = make();
  const buffer = s.ctx.createBuffer(1, data.length, RATE);
  buffer.getChannelData(0).set(data);
  s.buffers.set(name, buffer);
  return buffer;
}
const voice = (s: Studio, name: Voice) => sample(s, name, VOICES[name]);
const note = (s: Studio, midi: number, soft = 0.6) => sample(s, `string${midi}/${soft}`, () => string(midi, 2.2, soft));

/** Straight ahead is 0, and the edges of the screen are well out to the sides. */
const toRoom = ({ across, up, far }: Spot) => {
  const turn = across * 1.25;
  return [Math.sin(turn) * far, up * 0.55, -Math.cos(turn) * far];
};

/** A place in the room that sounds can come from. */
function stand(s: Studio, at: Spot, wet: number) {
  const { ctx } = s;
  const head = ctx.createPanner();
  head.panningModel = 'HRTF';
  head.distanceModel = 'inverse';
  head.refDistance = 0.9;
  // Loudspeakers blur the cues an ear needs, so a plain lean to one side goes on top.
  const lean = ctx.createStereoPanner();
  const send = ctx.createGain();
  send.gain.value = wet;
  head.connect(lean).connect(s.out);
  lean.connect(send).connect(s.room);
  const put = (to: Spot, when: number, how: 'now' | 'line' | 'soft') => {
    const values: [AudioParam, number][] = [...toRoom(to).map((v, i): [AudioParam, number] => [[head.positionX, head.positionY, head.positionZ][i], v]), [lean.pan, Math.sin(to.across * 1.25) * 0.37]];
    for (const [param, value] of values) {
      if (how === 'now') param.setValueAtTime(value, when);
      if (how === 'line') param.linearRampToValueAtTime(value, when);
      if (how === 'soft') param.setTargetAtTime(value, when, 0.03);
    }
  };
  put(at, ctx.currentTime, 'now');
  return { in: head, put, close: () => [head, lean, send].forEach((n) => n.disconnect()) };
}

type Play = {
  at: Spot;
  gain: number;
  /** Seconds from now. */
  after?: number;
  /** Places it passes through, evenly spread over `lasts` seconds. */
  path?: Spot[];
  lasts?: number;
  /** How much of the room it stirs. */
  wet?: number;
  /** Speed and pitch. */
  rate?: number;
};
function play(s: Studio, buffer: AudioBuffer, { at, gain, after = 0, path, lasts = 0, wet = 0.22, rate = 1 }: Play) {
  const { ctx } = s;
  const from = ctx.currentTime + after;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const level = ctx.createGain();
  level.gain.value = gain;
  const place = stand(s, at, wet);
  place.put(at, from, 'now');
  path?.forEach((p, i) => place.put(p, from + (lasts * (i + 1)) / path.length, 'line'));
  source.connect(level).connect(place.in);
  source.start(from);
  source.onended = () => {
    level.disconnect();
    place.close();
  };
}
/** No two taps on the same thing sound quite alike. */
const about = (rate: number, by = 0.05) => rate * (1 + (Math.random() * 2 - 1) * by);

/** Runs once sound is allowed. One that would come late isn't played at all. */
function now(fn: (s: Studio) => void) {
  if (muted) return;
  const s = open();
  if (!s) return;
  if (s.ctx.state === 'running') return fn(s);
  const asked = performance.now();
  s.ctx.resume().then(
    () => performance.now() - asked < 250 && fn(s),
    () => {},
  );
}

/** The low string that tightens while a finger stays down. */
function strain(s: Studio, into: AudioNode, midi: number) {
  const { ctx } = s;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.Q.value = 1.5;
  tone.frequency.value = 260;
  const level = ctx.createGain();
  level.gain.value = 0;
  tone.connect(level).connect(into);
  const strings = [[0, 'sawtooth', 0.5], [0.07, 'sawtooth', 0.35], [7, 'triangle', 0.5]].map(([up, type, gain]) => {
    const o = ctx.createOscillator();
    o.type = type as OscillatorType;
    o.frequency.value = hz(midi + (up as number));
    const g = ctx.createGain();
    g.gain.value = gain as number;
    o.connect(g).connect(tone);
    o.start();
    return o;
  });
  return { tone, level, strings };
}

function hold(kind: HoldKind, at: Point, box: DOMRect): Held {
  const s = !muted && open();
  // A first touch can come before the browser allows sound. The touch after it will be heard.
  if (!s || s.ctx.state !== 'running') return QUIET;
  const { ctx } = s;
  const place = stand(s, spot(at, 0.7), kind === 'wax' ? 0.3 : 0.16);
  const level = ctx.createGain();
  level.gain.value = 0;
  level.connect(place.in);

  const grain = ctx.createBufferSource();
  grain.buffer = voice(s, kind === 'wax' ? 'sizzle' : 'nib');
  grain.loop = true;
  const rough = ctx.createGain();
  rough.gain.value = 0;
  const colour = ctx.createBiquadFilter();
  colour.type = 'bandpass';
  colour.Q.value = 0.7;
  colour.frequency.value = 1400;
  grain.connect(colour).connect(rough).connect(level);
  grain.start(0, Math.random());
  const pull = kind === 'pen' ? undefined : strain(s, level, kind === 'wax' ? 38 : 50);
  level.gain.setTargetAtTime(1, ctx.currentTime, 0.02);

  const ease = (param: AudioParam, value: number, over = 0.03) => param.setTargetAtTime(value, ctx.currentTime, over);
  let ended = false;
  return {
    to(fill) {
      if (ended) return;
      if (kind === 'pen') {
        // Follows the nib: across the page with each line, down it line by line, and up off the paper between.
        const line = fill * 9;
        const along = line % 1;
        place.put(spot({ x: box.left + box.width * (0.1 + 0.8 * along), y: box.top + box.height * (0.12 + 0.8 * fill) }, 0.65), ctx.currentTime, 'soft');
        const lifted = fill >= 1 || along > 0.93 || along < 0.04;
        ease(rough.gain, lifted ? 0 : 0.14 + 0.16 * Math.abs(Math.sin(line * 34)), 0.012);
        ease(colour.frequency, 2300 + 900 * Math.sin(line * 47), 0.015);
        return;
      }
      ease(rough.gain, kind === 'wax' ? 0.1 + 0.4 * fill : 0.05 + 0.13 * fill);
      ease(colour.frequency, (kind === 'wax' ? 900 : 1300) + 2600 * fill);
      if (!pull) return;
      ease(pull.level.gain, (kind === 'wax' ? 0.2 : 0.11) * (0.15 + 0.85 * fill));
      ease(pull.tone.frequency, 260 + (kind === 'wax' ? 1100 : 1900) * fill * fill);
      pull.strings.forEach((o) => ease(o.detune, 500 * fill * fill));
      // It comes closer the nearer it gets.
      place.put(spot(at, 0.95 - 0.55 * fill), ctx.currentTime, 'soft');
    },
    end(full) {
      if (ended) return;
      ended = true;
      const t = ctx.currentTime;
      // Finished, it makes way for the landing. Let go, it sinks back.
      const over = full || kind === 'pen' ? 0.03 : 0.1;
      if (!full) pull?.strings.forEach((o) => o.detune.setTargetAtTime(-300, t, 0.12));
      if (!full) pull?.tone.frequency.setTargetAtTime(180, t, 0.08);
      level.gain.cancelScheduledValues(t);
      level.gain.setTargetAtTime(0, t, over);
      const last = t + over * 7;
      pull?.strings.forEach((o) => o.stop(last));
      grain.stop(last);
      grain.onended = () => {
        for (const n of [level, rough, colour, pull?.tone, pull?.level]) n?.disconnect();
        place.close();
      };
    },
  };
}

export const sound = {
  /** Gets everything ready before the first touch, a little at a time so nothing on the screen catches. */
  prepare() {
    const s = open();
    if (!s) return () => {};
    const wake = () => {
      if (s.ctx.state !== 'running') s.ctx.resume().catch(() => {});
    };
    const seen = () => (document.hidden ? s.ctx.suspend().catch(() => {}) : wake());
    const touches = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    for (const t of touches) window.addEventListener(t, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', seen);
    const jobs = [...(Object.keys(VOICES) as Voice[]).map((v) => () => voice(s, v)), ...new Set([...LEAVES, ...BLOOM])].map((j) => (typeof j === 'number' ? () => note(s, j) : j));
    let timer = setTimeout(function work() {
      jobs.shift()?.();
      if (jobs.length) timer = setTimeout(work, 30);
    }, 200);
    return () => {
      clearTimeout(timer);
      for (const t of touches) window.removeEventListener(t, wake, { capture: true });
      document.removeEventListener('visibilitychange', seen);
      s.ctx.suspend().catch(() => {});
    };
  },
  mute(on: boolean) {
    muted = on;
    if (studio) studio.out.gain.setTargetAtTime(on ? 0 : LEVEL, studio.ctx.currentTime, 0.03);
  },
  hold,

  /** Any plain button. */
  tap: (at: Point) => now((s) => play(s, voice(s, 'wood'), { at: spot(at, 0.7), gain: 0.4, rate: about(1) })),

  /** A page turning over, from the side it's lifted to the side it lands on. */
  turn: (forward: boolean) =>
    now((s) => {
      const way = forward ? 1 : -1;
      play(s, voice(s, 'page'), {
        at: { across: way, up: 0, far: 0.9 },
        path: [{ across: 0.2 * way, up: 0.7, far: 0.5 }, { across: -way, up: -0.1, far: 1 }],
        lasts: 0.42,
        gain: 0.36,
        rate: about(1, 0.07),
      });
    }),

  /** Answers dealt onto the page, one below the other, in time with questions.css. */
  deal: (count: number) =>
    now((s) => {
      for (let i = 0; i < count; i++) play(s, voice(s, 'flick'), { at: { across: i % 2 ? 0.6 : -0.6, up: 0.4 - i * 0.28, far: 0.9 }, gain: 0.28, after: 0.34 + i * 0.07, rate: about(1 - i * 0.05) });
    }),

  /** A mark passed on the way: `step` climbs the strings. */
  step: (step: number, at: Point) => now((s) => play(s, note(s, LEAVES[Math.min(step, LEAVES.length - 1)]), { at: spot(at, 0.9), gain: 0.15, wet: 0.35 })),

  /** An answer: a drop of ink, gold dust going down to the stem, and a leaf opening there with a note of its own. */
  land: (at: Point, to: Point, leaf: number) =>
    now((s) => {
      const midi = LEAVES[Math.max(0, Math.min(leaf, 5))];
      play(s, voice(s, 'drop'), { at: spot(at, 0.5), gain: 0.42, rate: about(1, 0.04) });
      play(s, note(s, midi - 12, 0.75) , { at: spot(at, 0.7), gain: 0.26, wet: 0.3 });
      const [a, b] = [spot(at, 0.5), spot(to, 0.9)];
      play(s, voice(s, 'dust'), { at: a, path: [{ across: a.across > 0 ? 1 : -1, up: (a.up + b.up) / 2, far: 0.6 }, b], lasts: 0.56, gain: 0.2, wet: 0.3 });
      play(s, note(s, midi), { at: b, gain: 0.34, after: 0.5, wet: 0.5 });
    }),

  /** Let go too soon: two damped strings, going down. */
  short: (at: Point) =>
    now((s) => {
      play(s, note(s, 57, 0.95), { at: spot(at), gain: 0.2, wet: 0.12 });
      play(s, note(s, 53, 0.95), { at: spot(at), gain: 0.2, after: 0.1, wet: 0.12 });
    }),

  /** An answer taken back. */
  takeBack: (at: Point) =>
    now((s) => {
      play(s, voice(s, 'flick'), { at: spot(at), gain: 0.3, rate: 0.7 });
      play(s, voice(s, 'drop'), { at: spot(at), gain: 0.16, rate: 0.62 });
    }),

  /** Notes opening all the way round the reader: for the thread, once it's written. */
  bloom: (gain = 0.24) =>
    now((s) =>
      BLOOM.forEach((midi, i) => {
        const turn = [0, -0.9, 0.9, -1.7, 1.7, 2.5][i];
        // Past 1 the sound is beside and then behind the head, which only the panner's own angle can say.
        play(s, note(s, midi), { at: { across: turn, up: i * 0.18 - 0.4, far: 1 }, gain: gain * (1 - i * 0.07), after: i * 0.085, wet: 0.6 });
      }),
    ),

  /** The seal: the ring coming down, then the room answering. */
  seal: (at: Point, to: Point) => {
    now((s) => {
      play(s, voice(s, 'thud'), { at: spot(at, 0.45), gain: 0.5, wet: 0.4 });
      play(s, voice(s, 'dust'), { at: spot(at, 0.5), path: [{ across: -1, up: 0.3, far: 0.7 }, { across: 1, up: 0, far: 0.7 }, spot(to)], lasts: 0.65, gain: 0.2, after: 0.05, wet: 0.4 });
    });
    setTimeout(() => sound.bloom(0.3), 170);
  },

  middle,
};
