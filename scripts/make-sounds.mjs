/**
 * Synthesises Papyr's tab sounds, and those of the welcome after the story, and places each one in space. Run: node scripts/make-sounds.mjs
 *
 * expo-audio can't pan, so position is baked into stereo files with the cues ears actually use:
 *  - the far ear hears a sound later (Woodworth's spherical-head formula, up to ~0.65 ms),
 *  - quieter, and duller, because the head is in the way,
 *  - followed by a few faint reflections from the sides and back of a small wooden room.
 */
import { writeFileSync } from 'node:fs';

import { flick, string, wood } from '../src/components/onboarding/voices.ts';

const RATE = 44100;
const HEAD = 0.0875; // metres
const SPEED = 343; // metres per second
const rad = (deg) => (deg * Math.PI) / 180;

let seed = 7;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};
const silence = (s) => new Float64Array(Math.round(s * RATE));
const render = (s, fn) => silence(s).map((_, i) => fn(i / RATE));
function mix(into, sound, at = 0, gain = 1) {
  const from = Math.round(at * RATE);
  for (let i = 0; i < sound.length && from + i < into.length; i++) into[from + i] += sound[i] * gain;
  return into;
}

/** Band-pass; `freq` may change over time. */
function band(sound, freq, q) {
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
const struck = (modes, click = 0.25) =>
  render(0.3, (t) => {
    const ring = modes.reduce((sum, [f, gain, decay]) => sum + gain * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / decay), 0);
    return Math.min(1, t / 0.0008) * (ring + click * noise() * Math.exp(-t / 0.0025));
  });

const sounds = {
  // Home: a reading-room door settling on its latch.
  home: {
    azimuth: () => -55,
    make() {
      const out = silence(0.42);
      mix(out, struck([[196, 1, 0.05], [331, 0.55, 0.035], [587, 0.25, 0.02]]), 0);
      return mix(out, struck([[262, 1, 0.045], [415, 0.4, 0.03], [840, 0.18, 0.012]], 0.35), 0.075, 0.6);
    },
  },
  // New journal: a leaf turning over, travelling out to the right, and landing.
  create: {
    azimuth: (t) => 10 + 52 * Math.min(1, t / 0.24),
    make() {
      const out = silence(0.55);
      const leaf = render(0.24, (t) => noise() * Math.sin((Math.PI * t) / 0.24) ** 1.5 * (0.65 + 0.35 * Math.sin(2 * Math.PI * 34 * t)));
      mix(out, band(leaf, (t) => 1500 + 11000 * t, 1.1), 0, 1.5);
      return mix(out, struck([[150, 1, 0.045], [236, 0.4, 0.03]], 0.3), 0.215, 0.75);
    },
  },
  // Shelf: a book sliding home between its neighbours.
  shelf: {
    azimuth: () => -18,
    make() {
      const out = silence(0.46);
      const slide = render(0.15, (t) => noise() * (t / 0.15) ** 1.2 * Math.min(1, (0.15 - t) / 0.008));
      mix(out, band(slide, (t) => 700 + 3200 * t, 1.4), 0, 0.9);
      return mix(out, struck([[174, 1, 0.055], [287, 0.6, 0.035], [498, 0.22, 0.02]], 0.3), 0.148);
    },
  },
  // Profile: a date stamp.
  profile: {
    azimuth: () => 20,
    make() {
      const out = silence(0.4);
      mix(out, struck([[1870, 0.5, 0.012], [2790, 0.35, 0.009]], 0.3), 0, 0.5);
      return mix(out, struck([[118, 1, 0.05], [205, 0.6, 0.03], [390, 0.25, 0.015]], 0.5), 0.05);
    },
  },
  // Welcome: any button.
  press: { azimuth: () => 0, level: 0.24, make: wood },
  // Welcome: a journal set down on the left, in the middle and on the right, each with its own string.
  ...Object.fromEntries(
    [[-60, 62], [0, 65], [60, 69]].map(([side, midi], i) => [
      `journal${i + 1}`,
      {
        azimuth: () => side,
        length: 1.3,
        level: 0.3,
        make: () => mix(mix(mix(silence(1.2), flick(), 0, 0.5), struck([[182, 1, 0.045], [301, 0.5, 0.03]], 0.2), 0.02, 0.6), string(midi, 1.1), 0.03, 0.6),
      },
    ]),
  ),
  // Welcome: the library opening, a string for every pair of leaves, spreading to both sides.
  open: {
    length: 3.2,
    level: 0.4,
    parts: [[50, 0], [57, -35], [62, 35], [69, -65], [74, 65], [81, 0]].map(([midi, side], i) => ({
      azimuth: () => side,
      make: () => mix(silence(3), string(midi, 2.4), i * 0.13, 1 - i * 0.08),
    })),
  },
};

/** Positive azimuth is to the right. Adds one arrival of `mono` to both ears. */
function place(ears, mono, azimuth, delay, gain, dull = 0) {
  for (const [ear, side] of [[0, -1], [1, 1]]) {
    let held = 0;
    for (let i = 0; i < ears[ear].length; i++) {
      const toward = side * Math.sin(rad(azimuth(i / RATE))); // 1 facing this ear, -1 behind the head
      const angle = Math.asin(Math.abs(toward));
      const lag = toward < 0 ? (HEAD / SPEED) * (angle + Math.sin(angle)) : 0;
      const at = i - (delay + lag) * RATE;
      const n = Math.floor(at);
      const x = n < 0 ? 0 : (mono[n] ?? 0) + ((mono[n + 1] ?? 0) - (mono[n] ?? 0)) * (at - n);
      const shadow = Math.max(0, -toward);
      const cutoff = (18000 - 15500 * shadow) * (1 - dull);
      held += (1 - Math.exp((-2 * Math.PI * cutoff) / RATE)) * (x - held);
      ears[ear][i] += held * gain * (1 - 0.5 * shadow);
    }
  }
}

for (const [name, { make, azimuth, parts = [{ make, azimuth }], length = 0.62, level = 0.4 }] of Object.entries(sounds)) {
  const ears = [silence(length), silence(length)];
  const mono = silence(length);
  for (const part of parts) {
    const own = part.make();
    place(ears, own, part.azimuth, 0, 1);
    mix(mono, own);
  }
  place(ears, mono, () => -75, 0.011, 0.16, 0.6);
  place(ears, mono, () => 70, 0.017, 0.14, 0.65);
  place(ears, mono, () => 160, 0.029, 0.1, 0.8);

  const frames = ears[0].length;
  const peak = Math.max(...ears.map((ear) => ear.reduce((most, x) => Math.max(most, Math.abs(x)), 0)));
  const wav = Buffer.alloc(44 + frames * 4);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + frames * 4, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) {
    const fade = Math.min(1, (frames - i) / (0.05 * RATE));
    for (const ear of [0, 1]) wav.writeInt16LE(Math.round((ears[ear][i] / peak) * fade * level * 32767), 44 + i * 4 + ear * 2);
  }
  writeFileSync(new URL(`../assets/sounds/${name}.wav`, import.meta.url), wav);
}
