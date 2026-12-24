/**
 * What the things in the onboarding are made of, as sound: wood, paper, gut string, ink and wax. Everything is worked out
 * here, so there is nothing to license. No imports: scripts/make-sounds.mjs runs this file in Node as it is.
 */
export const RATE = 44100;

let seed = 161; // the year Marcus became emperor
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noise = () => rnd() * 2 - 1;
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const render = (seconds: number, fn: (t: number) => number) => {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i++) out[i] = fn(i / RATE);
  return out;
};
/** Brought to the same loudness, with the ends rounded off so nothing clicks. */
const finish = (sound: Float32Array) => {
  let peak = 0;
  for (const x of sound) peak = Math.max(peak, Math.abs(x));
  return sound.map((x, i) => (x / (peak || 1)) * Math.min(1, i / 20) * Math.min(1, (sound.length - 1 - i) / 900));
};
function mix(into: Float32Array, sound: Float32Array, at = 0, gain = 1) {
  const from = Math.round(at * RATE);
  for (let i = 0; i < sound.length && from + i < into.length; i++) into[from + i] += sound[i] * gain;
  return into;
}
/** Band-pass; `freq` may change over time. */
function band(sound: Float32Array, freq: (t: number) => number, q: number) {
  let low = 0;
  let mid = 0;
  return sound.map((x, i) => {
    const f = 2 * Math.sin((Math.PI * Math.min(freq(i / RATE), RATE / 7)) / RATE);
    low += f * mid;
    mid += f * (x - low - mid / q);
    return mid / q;
  });
}
/** Something struck: a few ringing modes under a tiny contact click. */
const struck = (seconds: number, modes: [freq: number, gain: number, decay: number][], click: number) =>
  render(seconds, (t) => {
    let ring = 0;
    for (const [f, gain, decay] of modes) ring += gain * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / decay);
    return Math.min(1, t / 0.0006) * (ring + click * noise() * Math.exp(-t / 0.002));
  });

/** A fingertip on a small wooden box. */
export const wood = () => finish(struck(0.2, [[236, 0.8, 0.032], [512, 1, 0.022], [1130, 0.4, 0.011], [2240, 0.18, 0.006]], 0.3));

/** A gut string, plucked: noise going round a loop that dulls it a little each time. */
export function string(midi: number, seconds = 1.8, soft = 0.6) {
  const loop = RATE / hz(midi) - 0.5;
  const size = Math.floor(loop);
  const part = loop - size;
  const line = new Float32Array(size + 1);
  let held = 0;
  for (let i = 0; i <= size; i++) line[i] = held += (1 - soft * 0.82) * (noise() - held);
  // Where the string is touched decides its tone.
  const comb = Math.max(1, Math.round(size * 0.21));
  const ring = line.map((x, i) => x - line[(i + size + 1 - comb) % (size + 1)]);
  const keep = Math.exp((-6.9 * loop) / RATE / seconds);
  let at = 0;
  let last = 0;
  return finish(
    render(seconds, () => {
      const next = (at + 1) % (size + 1);
      const x = ring[at] + (ring[next] - ring[at]) * (1 - part);
      ring[at] = keep * 0.5 * (x + last);
      last = x;
      at = next;
      return x;
    }),
  );
}

/** Crackle: tiny snaps, `rate` a second, as fibres or wax give way. */
const crackle = (seconds: number, rate: (t: number) => number, decay: number) => {
  let snap = 0;
  const fall = Math.exp(-1 / (decay * RATE));
  return render(seconds, (t) => {
    if (rnd() < rate(t) / RATE) snap = 0.4 + 0.6 * rnd();
    snap *= fall;
    return snap * noise();
  });
};

/** A papyrus sheet turning over and settling. */
export function page() {
  const long = 0.5;
  const rush = (t: number) => Math.sin(Math.PI * Math.min(1, t / 0.4)) ** 1.4;
  const out = band(render(long, (t) => noise() * rush(t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 27 * t))), (t) => 900 + 5200 * (t / long), 0.9);
  mix(out, band(crackle(long, (t) => 420 * rush(t), 0.0016), () => 3600, 0.8), 0, 0.9);
  return finish(mix(out, struck(0.12, [[168, 1, 0.03], [310, 0.5, 0.018]], 0.5), 0.35, 0.22));
}

/** The edge of a card let go. */
export const flick = () => finish(band(render(0.11, (t) => noise() * Math.min(1, t / 0.004) * Math.exp(-t / 0.022)), (t) => 5200 - 26000 * t, 1.1));

/** A drop of ink landing in the well. */
export function drop() {
  let phase = 0;
  const bubble = render(0.32, (t) => {
    phase += (2 * Math.PI * (330 + 620 * (1 - Math.exp(-t / 0.035)))) / RATE;
    return Math.sin(phase) * Math.min(1, t / 0.004) * Math.exp(-t / 0.055);
  });
  return finish(mix(bubble, struck(0.1, [[1480, 0.5, 0.008], [2300, 0.3, 0.005]], 0.4), 0, 0.35));
}

/** Gold dust going by. */
export function dust() {
  const out = band(render(0.7, (t) => noise() * Math.sin(Math.PI * Math.min(1, t / 0.7)) ** 1.6), (t) => 3400 + 3200 * t, 1.6);
  for (let i = 0; i < 9; i++) {
    const f = hz([86, 89, 91, 93, 96, 98][Math.floor(rnd() * 6)]);
    mix(out, struck(0.22, [[f, 1, 0.045], [f * 2.01, 0.2, 0.02]], 0), 0.04 + i * 0.055 + rnd() * 0.02, 0.1 + rnd() * 0.1);
  }
  return finish(out);
}

/** A ring pressed into wax: a weight coming down, then the wax giving round it. */
export function thud() {
  let phase = 0;
  const out = render(0.75, (t) => {
    phase += (2 * Math.PI * (62 + 90 * Math.exp(-t / 0.03))) / RATE;
    // The overtones carry it on a phone, whose speaker can't reach the bottom.
    return (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.28 * Math.sin(3 * phase)) * Math.min(1, t / 0.002) * Math.exp(-t / 0.13);
  });
  mix(out, struck(0.2, [[205, 1, 0.04], [388, 0.6, 0.025], [760, 0.3, 0.012]], 0.5), 0, 0.6);
  return finish(mix(out, band(crackle(0.4, (t) => 260 * Math.exp(-t / 0.12), 0.003), () => 1500, 0.9), 0.03, 0.9));
}

/** Joins a sound's end to its beginning, so it can go round for as long as a finger stays down. */
function round(sound: Float32Array, over = 0.2) {
  const n = Math.round(over * RATE);
  const out = sound.slice(0, sound.length - n);
  for (let i = 0; i < n; i++) out[i] = sound[i] * Math.sqrt(i / n) + sound[out.length + i] * Math.sqrt(1 - i / n);
  let peak = 0;
  for (const x of out) peak = Math.max(peak, Math.abs(x));
  return out.map((x) => x / peak);
}
/** A reed pen crossing papyrus. */
export const nib = () => {
  const out = band(render(1.6, () => noise()), () => 2700, 1.2);
  return round(mix(out, band(crackle(1.6, () => 700, 0.0012), () => 4200, 1), 0, 1.4));
};
/** Wax softening over a flame. */
export const sizzle = () => round(band(crackle(1.6, () => 130, 0.004), () => 1900, 0.8));
