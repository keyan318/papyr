/**
 * Synthesises what you hear in each place you can write in, so there is nothing to license. Needs ffmpeg.
 * Run: node scripts/make-ambience.mjs
 *
 * Every sound's tail is folded back under its start, so it loops without a seam.
 */
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const LENGTH = 36; // seconds, once folded
const FOLD = 4;
const N = LENGTH * RATE;
const ALL = (LENGTH + FOLD) * RATE;
const TAU = 2 * Math.PI;

let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => a + (b - a) * rnd();

/** Noise kept between two pitches, and swelling as `level` says over time. */
function noise(low, high, level = () => 1) {
  const out = new Float32Array(ALL);
  const a = 1 - Math.exp((-TAU * high) / RATE);
  const b = 1 - Math.exp((-TAU * low) / RATE);
  let x1 = 0;
  let x2 = 0;
  let under = 0;
  for (let i = 0; i < ALL; i++) {
    x1 += a * (rnd() * 2 - 1 - x1);
    x2 += a * (x1 - x2);
    under += b * (x2 - under);
    out[i] = (x2 - under) * level(i / RATE);
  }
  // Brought to the same loudness whatever was filtered away.
  const loud = Math.sqrt(out.reduce((s, x) => s + x * x, 0) / ALL) || 1;
  return out.map((x) => (x / loud) * 0.1);
}

const scene = () => [new Float32Array(ALL), new Float32Array(ALL)];
/** Lays a sound in at a moment and a side: -1 is left, 1 is right. */
function lay(ears, sound, at = 0, gain = 1, pan = 0) {
  const from = Math.round(at * RATE);
  const sides = [Math.cos(((pan + 1) * Math.PI) / 4) * gain, Math.sin(((pan + 1) * Math.PI) / 4) * gain];
  for (let i = 0; i < sound.length && from + i < ALL; i++) for (const e of [0, 1]) ears[e][from + i] += sound[i] * sides[e];
}
/** The same kind of noise, different in each ear, which is what makes it feel wide. */
const wide = (ears, gain, ...of) => [-0.8, 0.8].forEach((pan) => lay(ears, noise(...of), 0, gain, pan));
const short = (seconds, fn) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => fn(i / RATE));
/** Slow changes that come round again exactly once per loop, so the fold can't be heard. */
const drift = (times, phase = 0) => (t) => 0.5 + 0.5 * Math.sin((TAU * times * t) / LENGTH + phase);

function chirp(from, to, seconds, wobble = 0) {
  let phase = 0;
  return short(seconds, (t) => {
    const k = t / seconds;
    phase += (TAU * (from + (to - from) * k + wobble * Math.sin(TAU * 28 * t))) / RATE;
    return Math.sin(phase) * Math.sin(Math.PI * k) ** 1.5;
  });
}
function birds(ears, how, gain, low = 2400, high = 4200) {
  for (let k = 0; k < how; k++) {
    const at = between(0, LENGTH - 2);
    const pan = between(-0.9, 0.9);
    const base = between(low, high);
    const far = gain * between(0.35, 1);
    const notes = 2 + Math.floor(rnd() * 4);
    for (let n = 0, t = at; n < notes; n++, t += between(0.12, 0.26)) lay(ears, chirp(base * between(0.9, 1.15), base * between(0.85, 1.25), between(0.06, 0.14), 60), t, far, pan);
  }
}
/** A bubble or drop: a short note that slides up as it closes. */
function drops(ears, how, gain, low, high) {
  for (let k = 0; k < how; k++) {
    const f = between(low, high);
    const len = between(0.02, 0.07);
    let phase = 0;
    lay(ears, short(len, (t) => { phase += (TAU * f * (1 + (0.35 * t) / len)) / RATE; return Math.sin(phase) * Math.exp((-4 * t) / len) * Math.min(1, t / 0.002); }), between(0, LENGTH), gain * between(0.2, 1), between(-0.9, 0.9));
  }
}
function fire(ears, gain) {
  wide(ears, 0.55 * gain, 40, 260, (t) => 0.7 + 0.3 * drift(17)(t) * drift(29, 1)(t));
  for (let k = 0; k < 260; k++) {
    const f = between(900, 4200);
    const len = between(0.004, 0.022);
    lay(ears, short(len * 3, (t) => (rnd() * 2 - 1) * 0.6 * Math.exp(-t / len) + 0.4 * Math.sin(TAU * f * t) * Math.exp(-t / len)), between(0, LENGTH), gain * 0.32 * rnd() ** 3, between(-0.5, 0.5));
  }
}

const PLACES = {
  // Waves that draw in, break and hiss back down the sand.
  beach(ears) {
    wide(ears, 0.35, 60, 420);
    const waves = 4;
    for (let k = 0; k < waves; k++) {
      const at = (k * LENGTH) / waves;
      const side = k % 2 ? 0.35 : -0.35;
      const swell = (rise, fall) => (t) => {
        const d = (((t - at) % LENGTH) + LENGTH) % LENGTH;
        return d < rise ? (d / rise) ** 2.2 : Math.exp(-(d - rise) / fall);
      };
      lay(ears, noise(90, 900, swell(3.4, 1.5)), 0, 0.55, side);
      lay(ears, noise(900, 6500, swell(3.9, 2.1)), 0, 0.34, -side);
    }
  },
  // A broad fall of water with a low thunder under it.
  waterfall(ears) {
    wide(ears, 0.9, 50, 380, (t) => 0.85 + 0.15 * drift(5)(t));
    wide(ears, 0.75, 350, 2600, (t) => 0.9 + 0.1 * drift(8, 2)(t));
    wide(ears, 0.22, 2600, 9000);
    birds(ears, 9, 0.05);
  },
  // Torches, wind over the wall, and an owl.
  castle(ears) {
    fire(ears, 0.7);
    wide(ears, 0.5, 180, 620, (t) => 0.25 + 0.75 * drift(3)(t) * drift(5, 1)(t));
    for (const [at, pan] of [[7, 0.7], [23, -0.6]])
      for (const [t, len] of [[0, 0.32], [0.62, 0.16], [0.86, 0.6]]) lay(ears, chirp(392, 372, len, 4), at + t, 0.045, pan);
  },
  // A courtyard fountain, and swallows at the end of the day.
  rome(ears) {
    wide(ears, 0.24, 500, 3800, (t) => 0.8 + 0.2 * drift(7)(t));
    drops(ears, 900, 0.05, 500, 1900);
    wide(ears, 0.16, 120, 500, drift(3));
    birds(ears, 24, 0.05, 3000, 5200);
  },
  // The stove, with the wind kept outside.
  cabin(ears) {
    fire(ears, 1);
    wide(ears, 0.3, 120, 420, (t) => 0.2 + 0.8 * drift(4)(t) * drift(7, 2)(t));
  },
  // Rain on a pond and dripping from the eaves.
  garden(ears) {
    wide(ears, 0.42, 900, 7500, (t) => 0.8 + 0.2 * drift(4)(t));
    wide(ears, 0.25, 200, 900);
    drops(ears, 1500, 0.045, 900, 3200);
    drops(ears, 34, 0.12, 420, 900);
  },
};

const only = process.argv.slice(2);
for (const [name, make] of Object.entries(PLACES)) {
  if (only.length && !only.includes(name)) continue;
  seed = 1000 + name.length * 37 + name.charCodeAt(0);
  const ears = scene();
  make(ears);
  const out = ears.map((ear) => {
    const loop = ear.slice(0, N);
    for (let i = 0; i < FOLD * RATE; i++) {
      const k = (i / (FOLD * RATE)) * (Math.PI / 2);
      loop[i] = loop[i] * Math.sin(k) + ear[N + i] * Math.cos(k);
    }
    return loop;
  });
  // All are set to one loudness, with a gentle ceiling for the odd crackle.
  const loud = Math.sqrt((out[0].reduce((s, x) => s + x * x, 0) + out[1].reduce((s, x) => s + x * x, 0)) / (2 * N));
  const pcm = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) for (const e of [0, 1]) pcm.writeInt16LE(Math.round(Math.tanh((out[e][i] / loud) * 0.09) * 32000), i * 4 + e * 2);
  const raw = join(tmpdir(), `papyr-${name}-${process.pid}.pcm`);
  writeFileSync(raw, pcm);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', String(RATE), '-ac', '2', '-i', raw, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', fileURLToPath(new URL(`../assets/sounds/places/${name}.m4a`, import.meta.url))]);
  rmSync(raw);
}
