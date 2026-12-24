/**
 * Plays and records the music for Marcus's story: a lyre over a low drone, in the Dorian mode.
 * Everything is synthesised here, so there is nothing to license. Needs ffmpeg.
 * Run: node scripts/make-music.mjs
 *
 * The piece fades to silence before it ends, so it can loop on any phone without a click.
 */
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const BEAT = 0.82; // seconds; six to a bar
const BAR = BEAT * 6;
const BARS = 20;
const LENGTH = BAR * BARS + 7;
const N = Math.round(LENGTH * RATE);

let seed = 121; // the year Marcus was born
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const dry = [new Float32Array(N), new Float32Array(N)];
const room = [new Float32Array(N), new Float32Array(N)];
function add(sound, at, gain, pan, wet) {
  const from = Math.round(at * RATE);
  const sides = [Math.cos(((pan + 1) * Math.PI) / 4) * gain, Math.sin(((pan + 1) * Math.PI) / 4) * gain];
  for (let i = 0; i < sound.length && from + i < N; i++)
    for (const e of [0, 1]) {
      dry[e][from + i] += sound[i] * sides[e];
      room[e][from + i] += sound[i] * sides[e] * wet;
    }
}

/** A gut string, plucked with a fingertip: a burst of noise going round a loop that dulls it a little each time. */
function pluck(midi, seconds, soft = 0.5) {
  const f = hz(midi);
  const loop = RATE / f - 0.5;
  const size = Math.floor(loop);
  const part = loop - size;
  const line = new Float32Array(size + 1);
  let held = 0;
  for (let i = 0; i <= size; i++) line[i] = held += (1 - soft * 0.82) * (rnd() * 2 - 1 - held);
  // Where the string is touched decides its tone.
  const comb = Math.max(1, Math.round(size * 0.21));
  const start = line.map((x, i) => x - line[(i + size + 1 - comb) % (size + 1)]);
  const keep = Math.exp((-6.9 * loop) / RATE / seconds);
  const out = new Float32Array(Math.round(seconds * RATE));
  let at = 0;
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    const a = start[at];
    const b = start[(at + 1) % (size + 1)];
    const x = a + (b - a) * (1 - part);
    out[i] = x * Math.min(1, i / 90) * Math.min(1, (out.length - i) / 4000);
    start[at] = keep * (0.5 * x + 0.5 * last);
    last = x;
    at = (at + 1) % (size + 1);
  }
  const peak = out.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1;
  return out.map((x) => x / peak);
}

/** A reed pipe, far off. */
function pipe(midi, seconds) {
  const f = hz(midi);
  const out = new Float32Array(Math.round(seconds * RATE));
  let phase = 0;
  let air = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const swell = Math.min(1, t / 0.55) ** 1.6 * Math.min(1, (seconds - t) / 0.9) ** 1.4;
    phase += (2 * Math.PI * f * (1 + 0.0045 * Math.min(1, t / 1.4) * Math.sin(2 * Math.PI * 4.6 * t))) / RATE;
    air += 0.12 * (rnd() * 2 - 1 - air);
    out[i] = swell * (Math.sin(phase) + 0.16 * Math.sin(2 * phase) + 0.07 * Math.sin(3 * phase) + 0.22 * air);
  }
  return out;
}

/** The drone: a few voices, each slightly apart from the next, breathing in and out over a bar. */
function drone(midi, seconds) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (const [apart, level] of [[0.9985, 1], [1.0012, 0.9], [2.001, 0.28], [3.002, 0.08]]) {
    const w = (2 * Math.PI * hz(midi) * apart) / RATE;
    const start = rnd() * 6.28;
    for (let i = 0; i < out.length; i++) out[i] += level * Math.sin(start + w * i);
  }
  return out.map((x, i) => (x / 2.2) * Math.sin((Math.PI * i) / out.length) ** 0.8);
}

const D2 = 38, F2 = 41, G2 = 43, A2 = 45, C3 = 48;
/** Lowest string, then the notes the hand rolls through. */
const CHORDS = {
  Dm: [D2, [50, 57, 62, 65, 64, 57]],
  G: [G2, [50, 55, 62, 67, 64, 59]],
  Am: [A2, [52, 57, 60, 64, 62, 57]],
  C: [C3, [52, 55, 60, 67, 64, 55]],
  F: [F2, [53, 57, 60, 65, 67, 60]],
  Dsus: [D2, [50, 57, 62, 64, 62, 57]],
};
const TUNE = ['Dm', 'Dsus', 'C', 'G', 'Dm', 'F', 'Am', 'Dm', 'F', 'C', 'G', 'Dm', 'Am', 'F', 'G', 'Dsus', 'Dm', 'C', 'G', 'Dm'];
/** The song above it: bar, beat, note, how long in beats. Mostly rests. */
const SONG = [
  [4, 0, 74, 2.5], [4, 3, 72, 1], [4, 4, 69, 3], [5, 3, 72, 1.5], [5, 4.5, 74, 1.5], [6, 0, 76, 3], [6, 4, 72, 1], [6, 5, 71, 1], [7, 0, 69, 5],
  [9, 0, 79, 2], [9, 2, 76, 1], [9, 3, 74, 3], [10, 1, 71, 2], [10, 3, 74, 3], [11, 0, 69, 5],
  [13, 0, 77, 2], [13, 2, 76, 1], [13, 3, 72, 3], [14, 0, 74, 2], [14, 3, 71, 2], [15, 0, 69, 5],
];
const PIPES = [[8, 0, 69, 11], [10, 0, 67, 5.5], [11, 0, 65, 6], [12, 0, 64, 6], [13, 0, 65, 5.5], [14, 0, 67, 6], [15, 0, 69, 7], [17, 0, 67, 6], [18, 0, 62, 10]];

const human = () => (rnd() - 0.5) * 0.035;
TUNE.forEach((name, bar) => {
  const [root, hand] = CHORDS[name];
  const at = 0.6 + bar * BAR;
  // Quiet at first, fullest two thirds of the way, then going home.
  const shape = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, (bar + 2) / 18)) ** 0.8;
  add(drone(root, BAR * 1.5), at - 0.5, 0.085 * shape, 0, 0.5);
  add(drone(root + 7, BAR * 1.4), at - 0.2, 0.035 * shape, 0.25, 0.6);
  add(pluck(root + (root < 41 ? 12 : 0), 5, 0.75), at, 0.3 * shape, -0.15, 0.35);
  hand.forEach((note, i) => {
    if (bar === 0 && i % 2) return;
    if (bar === BARS - 1 && i > 3) return;
    add(pluck(note, 4.2, 0.62), at + i * BEAT + human() + (bar === BARS - 1 ? i * i * 0.05 : 0), (0.17 + 0.05 * rnd()) * shape * (i ? 0.85 : 1), -0.35 + i * 0.12, 0.45);
  });
});
for (const [bar, beat, note, beats] of SONG) {
  const at = 0.6 + bar * BAR + beat * BEAT + human();
  add(pluck(note, 2.4 + beats * 0.6, 0.45), at, 0.24, 0.3, 0.7);
}
for (const [bar, beat, note, beats] of PIPES) add(pipe(note, beats * BEAT), 0.6 + bar * BAR + beat * BEAT, 0.032, -0.45, 1.6);

/** A stone room: eight echoes feeding themselves, then two passes that blur them. */
function reverb(input, spread) {
  const out = new Float32Array(N);
  for (const ms of [35.3, 36.7, 33.8, 32.2, 28.9, 30.7, 27.0, 25.3]) {
    const buffer = new Float32Array(Math.round((ms * 1.55 * RATE) / 1000) + spread);
    let low = 0;
    for (let i = 0, k = 0; i < N; i++, k = (k + 1) % buffer.length) {
      const x = buffer[k];
      low = x * 0.62 + low * 0.38;
      buffer[k] = input[i] + low * 0.86;
      out[i] += x / 8;
    }
  }
  for (const ms of [12.6, 10, 7.7, 5.1]) {
    const buffer = new Float32Array(Math.round((ms * RATE) / 1000) + spread);
    for (let i = 0, k = 0; i < N; i++, k = (k + 1) % buffer.length) {
      const x = buffer[k];
      buffer[k] = out[i] + x * 0.5;
      out[i] = x - out[i];
    }
  }
  return out;
}
const wet = [reverb(room[0], 0), reverb(room[1], 23)];
const mix = [0, 1].map((e) => dry[e].map((x, i) => x + wet[e][i] * 0.55));

const peak = mix.reduce((m, s) => s.reduce((a, x) => Math.max(a, Math.abs(x)), m), 0);
const wav = Buffer.alloc(44 + N * 4);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + N * 4, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(RATE, 24);
wav.writeUInt32LE(RATE * 4, 28);
wav.writeUInt16LE(4, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const t = i / RATE;
  const fade = Math.min(1, t / 0.4) * Math.min(1, (LENGTH - 0.3 - t) / 5 > 0 ? (LENGTH - 0.3 - t) / 5 : 0);
  for (const e of [0, 1]) wav.writeInt16LE(Math.round((mix[e][i] / peak) * 0.8 * fade * 32767), 44 + i * 4 + e * 2);
}
const raw = join(tmpdir(), `papyr-lyre-${process.pid}.wav`);
writeFileSync(raw, wav);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', fileURLToPath(new URL('../assets/sounds/lyre.m4a', import.meta.url))]);
rmSync(raw);
