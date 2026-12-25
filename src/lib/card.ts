/**
 * Draws the picture a chat shows for a shared journal: its cover, standing on the desk. Runs on the web server, which has nothing
 * to draw with, so the shapes and letters are filled in here. The measures are those of the cover in book-cover.tsx.
 */
import jpeg from 'jpeg-js';
import { parse, type Font } from 'opentype.js';

import packed from './card-art.json';
import { CARD } from './card-info';
import { lookOf, titleSize } from './covers';
import type { Dressed } from './model';

const COVER = 404;

type Colour = [number, number, number];
type Point = [number, number];
type Picture = { width: number; height: number; data: Uint8Array };

const colour = (hex: string): Colour => {
  const h = hex.slice(1);
  const at = (i: number) => (h.length < 6 ? parseInt(h[i] + h[i], 16) : parseInt(h.slice(i * 2, i * 2 + 2), 16));
  return [at(0), at(1), at(2)];
};
const NAVY = colour('#1E2A56');
const SHEET = colour('#FBFCFC');
const WHITE: Colour = [255, 255, 255];
const BLACK: Colour = [0, 0, 0];

/** The strength of a gradient at `t`, between the stops around it. */
const between = (stops: Point[], t: number) => {
  const i = stops.findIndex(([at]) => at >= t);
  if (i <= 0) return stops[i === 0 ? 0 : stops.length - 1][1];
  const [[a, from], [b, to]] = [stops[i - 1], stops[i]];
  return from + ((to - from) * (t - a)) / (b - a);
};

const unpack = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

class Canvas {
  data: Float32Array;
  constructor(
    public width: number,
    public height: number,
    ground: Colour,
  ) {
    this.data = new Float32Array(width * height * 3);
    for (let i = 0; i < this.data.length; i++) this.data[i] = ground[i % 3];
  }

  mix(x: number, y: number, [r, g, b]: Colour, strength: number) {
    if (strength <= 0 || x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 3;
    const s = Math.min(strength, 1);
    this.data[i] += (r - this.data[i]) * s;
    this.data[i + 1] += (g - this.data[i + 1]) * s;
    this.data[i + 2] += (b - this.data[i + 2]) * s;
  }

  /** Colours a whole area, as strongly as `strength` says at each spot. */
  wash(x: number, y: number, w: number, h: number, c: Colour, strength: (x: number, y: number) => number) {
    for (let j = Math.floor(y); j < y + h; j++) for (let i = Math.floor(x); i < x + w; i++) this.mix(i, j, c, strength((i + 0.5 - x) / w, (j + 0.5 - y) / h));
  }

  /** How much of each spot lies inside the outlines, with smooth edges: every edge adds the area to its right, summed along each row. */
  inside(outlines: Point[][], paint: (x: number, y: number, amount: number) => void) {
    const points = outlines.flat();
    if (!points.length) return;
    const left = Math.max(0, Math.floor(Math.min(...points.map((p) => p[0]))));
    const right = Math.min(this.width, Math.ceil(Math.max(...points.map((p) => p[0]))) + 1);
    const top = Math.max(0, Math.floor(Math.min(...points.map((p) => p[1]))));
    const bottom = Math.min(this.height, Math.ceil(Math.max(...points.map((p) => p[1]))));
    const w = right - left;
    const h = bottom - top;
    if (w <= 0 || h <= 0) return;
    const sums = new Float32Array((w + 2) * h);
    for (const outline of outlines) {
      outline.forEach((from, n) => {
        const to = outline[(n + 1) % outline.length];
        if (from[1] === to[1]) return;
        const down = from[1] < to[1];
        const [a, b] = down ? [from, to] : [to, from];
        const slope = (b[0] - a[0]) / (b[1] - a[1]);
        for (let y = Math.max(top, Math.floor(a[1])); y < Math.min(bottom, b[1]); y++) {
          const y0 = Math.max(y, a[1]);
          const y1 = Math.min(y + 1, b[1]);
          if (y1 <= y0) continue;
          const tall = (down ? 1 : -1) * (y1 - y0);
          // Cut where the edge crosses from one spot to the next.
          const xa = a[0] + slope * (y0 - a[1]);
          const xb = a[0] + slope * (y1 - a[1]);
          const [lo, hi] = [Math.min(xa, xb), Math.max(xa, xb)];
          const row = (y - top) * (w + 2);
          const add = (x: number, amount: number) => {
            const at = Math.min(Math.max(x - left, 0), w);
            const cell = Math.floor(at);
            sums[row + cell] += amount * (1 - (at - cell));
            sums[row + cell + 1] += amount * (at - cell);
          };
          if (hi - lo < 1e-6) add(lo, tall);
          else {
            for (let x = lo; x < hi; ) {
              const next = Math.min(Math.floor(x) + 1, hi);
              add((x + next) / 2, (tall * (next - x)) / (hi - lo));
              x = next;
            }
          }
        }
      });
    }
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = 0; x < w; x++) {
        sum += sums[y * (w + 2) + x];
        const amount = Math.min(Math.abs(sum), 1);
        if (amount > 0.002) paint(x + left, y + top, amount);
      }
    }
  }

  fill(outlines: Point[][], c: Colour, strength = 1) {
    this.inside(outlines, (x, y, amount) => this.mix(x, y, c, amount * strength));
  }

  /** Fills an area with a picture, cropping what doesn't fit. Every spot is the average of what it covers. */
  picture(p: Picture, w: number, h: number) {
    const scale = Math.min(p.width / w, p.height / h);
    const x0 = (p.width - w * scale) / 2;
    const y0 = (p.height - h * scale) / 2;
    for (let y = 0; y < Math.min(Math.ceil(h), this.height); y++) {
      for (let x = 0; x < w; x++) {
        const sum = [0, 0, 0];
        let n = 0;
        const [ya, xa] = [Math.floor(y0 + y * scale), Math.floor(x0 + x * scale)];
        for (let v = ya; v < Math.max(y0 + (y + 1) * scale, ya + 1); v++) {
          for (let u = xa; u < Math.max(x0 + (x + 1) * scale, xa + 1); u++) {
            const i = (Math.min(v, p.height - 1) * p.width + Math.min(u, p.width - 1)) * 4;
            for (let k = 0; k < 3; k++) sum[k] += p.data[i + k];
            n += 1;
          }
        }
        this.mix(x, y, [sum[0] / n, sum[1] / n, sum[2] / n], 1);
      }
    }
  }
}

/** A box with its corners rounded: `l` those on the left, `r` those on the right. */
function box(x: number, y: number, w: number, h: number, l = 0, r = 0): Point[] {
  const corner = (cx: number, cy: number, radius: number, from: number): Point[] =>
    radius ? Array.from({ length: 9 }, (_, i) => [cx + radius * Math.cos(from + (i * Math.PI) / 16), cy + radius * Math.sin(from + (i * Math.PI) / 16)]) : [[cx, cy]];
  return [...corner(x + l, y + l, l, Math.PI), ...corner(x + w - r, y + r, r, -Math.PI / 2), ...corner(x + w - r, y + h - r, r, 0), ...corner(x + l, y + h - l, l, Math.PI / 2)];
}

function rule(c: Canvas, x: number, y: number, w: number, h: number, thick: number, ink: Colour, strength = 1) {
  c.fill([box(x, y, w, h), box(x + thick, y + thick, w - 2 * thick, h - 2 * thick).reverse()], ink, strength);
}

type FaceId = keyof typeof packed.fonts;
const fonts = new Map<FaceId, Font>();
function font(id: FaceId) {
  let f = fonts.get(id);
  if (!f) {
    f = parse(unpack(packed.fonts[id]).buffer);
    fonts.set(id, f);
  }
  return f;
}

type Letter = { char: string; face: Font; wide: number };
type Words = { lines: Letter[][]; size: number; leading: number; height: number };

/** Sets words in lines no wider than `room`. Signs none of the fonts have, such as emoji, are left out. */
function setWords(text: string, id: FaceId, size: number, leading: number, room: number, most: number): Words {
  const faces = [font(id), font('hanken'), font('garamond')];
  const letters = [...text.normalize('NFC').replace(/\s+/g, ' ')].flatMap((char): Letter[] => {
    const face = faces.find((f) => f.charToGlyphIndex(char) > 0);
    return face ? [{ char, face, wide: ((face.charToGlyph(char).advanceWidth ?? 0) * size) / face.unitsPerEm }] : [];
  });
  const width = (l: Letter[]) => l.reduce((sum, { wide }) => sum + wide, 0);
  const trim = (l: Letter[]) => {
    const from = l.findIndex(({ char }) => char !== ' ');
    return from < 0 ? [] : l.slice(from, l.findLastIndex(({ char }) => char !== ' ') + 1);
  };
  const lines: Letter[][] = [];
  let rest = trim(letters);
  while (rest.length) {
    let end = 0;
    for (let sum = 0; end < rest.length && (end === 0 || sum + rest[end].wide <= room || rest[end].char === ' '); end++) sum += rest[end].wide;
    if (end < rest.length) {
      const space = rest.slice(0, end).findLastIndex(({ char }) => char === ' ');
      if (space > 0) end = space;
    }
    lines.push(trim(rest.slice(0, end)));
    rest = trim(rest.slice(end));
    if (lines.length === most && rest.length) {
      const last = lines[most - 1];
      const dots = setDots(faces, size);
      while (last.length && width(last) + dots.wide > room) last.pop();
      last.push(dots);
      break;
    }
  }
  return { lines, size, leading, height: lines.length * leading };
}
const setDots = (faces: Font[], size: number): Letter => {
  const face = faces.find((f) => f.charToGlyphIndex('…') > 0) ?? faces[0];
  return { char: '…', face, wide: ((face.charToGlyph('…').advanceWidth ?? 0) * size) / face.unitsPerEm };
};

function letter({ char, face }: Letter, x: number, y: number, size: number): Point[][] {
  const outlines: Point[][] = [];
  let at: Point = [0, 0];
  const curve = (point: (t: number) => Point) => {
    for (let i = 1; i <= 8; i++) outlines.at(-1)!.push(point(i / 8));
  };
  for (const c of face.charToGlyph(char).getPath(x, y, size).commands) {
    if (c.type === 'Z') continue;
    const [a, to]: Point[] = [at, [c.x, c.y]];
    if (c.type === 'M') outlines.push([to]);
    else if (c.type === 'L') outlines.at(-1)!.push(to);
    else if (c.type === 'Q') curve((t) => [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * [c.x1, c.y1][k] + t * t * to[k]) as Point);
    else curve((t) => [0, 1].map((k) => (1 - t) ** 3 * a[k] + 3 * t * (1 - t) ** 2 * [c.x1, c.y1][k] + 3 * t * t * (1 - t) * [c.x2, c.y2][k] + t ** 3 * to[k]) as Point);
    at = to;
  }
  return outlines;
}

/** Writes set words with their top at `y`. Given a `room`, they're centred in it. */
function write(c: Canvas, { lines, size, leading }: Words, x: number, y: number, ink: Colour, room = 0, gap = 0) {
  lines.forEach((line, n) => {
    const wide = line.reduce((sum, l) => sum + l.wide + gap, 0);
    let pen = room ? x + (room - wide) / 2 : x;
    for (const l of line) {
      const { ascender, descender, unitsPerEm } = l.face;
      const base = y + n * leading + leading / 2 + ((ascender + descender) / 2 / unitsPerEm) * size;
      c.fill(letter(l, pen, base, size), ink);
      pen += l.wide + gap;
    }
  });
}

/** Unpacks a photo. Anything too large to be one of Papyr's own previews is refused, so nobody can tie up the server with it. */
const open = (bytes: Uint8Array): Picture => jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 12, maxMemoryUsageInMB: 96 });

function drawCover(book: Dressed, photo?: Uint8Array): Canvas {
  const look = lookOf(book);
  const u = COVER / 100;
  const tall = Math.round(COVER * 1.45);
  const cloth = colour(look.cloth);
  const ink = colour(look.ink);
  const c = new Canvas(COVER, tall, cloth);

  const stored = look.printed ? (packed.guides as Record<string, string>)[book.guideId!] : look.painting ? (packed.paintings as Record<string, string>)[book.cover!.art!] : undefined;
  let art: Picture | undefined;
  try {
    const bytes = stored ? unpack(stored) : photo;
    if (bytes) art = open(bytes);
  } catch (e) {
    // A photo that can't be read leaves a plain cover.
    console.warn('The cover’s picture could not be drawn', e);
  }
  if (art) c.picture(art, COVER, !look.printed && look.layout === 'band' ? 94 * u : tall);

  const size = titleSize(look.title) * u;
  const title = (room: number, most: number) => setWords(look.title, look.face.id as FaceId, size, size * 1.18, room, most);
  const byline = (room: number) => setWords(look.byline, 'hanken', 5.2 * u, 7 * u, room, 2);

  if (look.year) write(c, setWords(look.year, 'hanken', 8 * u, 10 * u, COVER, 1), 2.4 * u, 8 * u, WHITE, COVER, 2.4 * u);
  if (look.printed) {
    // The artwork carries its own words.
  } else if (!art) {
    rule(c, 11 * u, 4.5 * u, COVER - 15.5 * u, tall - 9 * u, 2, ink, 0.45);
    const by = byline(73 * u);
    write(c, title(73 * u, 5), 17 * u, 14 * u, ink);
    write(c, by, 17 * u, tall - 14 * u - by.height, ink);
  } else if (look.layout === 'band') {
    const by = byline(80 * u);
    write(c, title(80 * u, 3), 13 * u, 99.5 * u, ink);
    write(c, by, 13 * u, tall - 5.5 * u - by.height, ink);
  } else if (look.layout === 'plate') {
    const room = 57 * u;
    const name = title(room, 4);
    const by = byline(room);
    const high = name.height + (by.height && by.height + 4 * u) + 18 * u;
    c.fill([box(19 * u, 20 * u, 69 * u, high)], SHEET);
    rule(c, 21 * u, 22 * u, 65 * u, high - 4 * u, 2, NAVY);
    write(c, name, 25 * u, 29 * u, NAVY, room);
    write(c, by, 25 * u, 33 * u + name.height, NAVY, room);
  } else {
    const name = title(80 * u, 4);
    const by = byline(80 * u);
    const high = 38 * u + name.height + (by.height && by.height + 3 * u);
    const dusk: Point[] = [[0, 0], [0.45, 0.62], [1, 0.86]];
    c.wash(0, tall - high, COVER, high, [10, 14, 32], (_, y) => between(dusk, y));
    write(c, name, 13 * u, tall - high + 30 * u, WHITE);
    write(c, by, 13 * u, tall - 8 * u - by.height, WHITE);
  }

  // Light from the corner, then the groove the cover opens along.
  c.wash(0, 0, COVER, tall, WHITE, (x, y) => 0.14 * (1 - (x + y)));
  c.wash(0, 0, COVER, tall, BLACK, (x, y) => 0.12 * (x + y - 1));
  const soft = art ? 0.7 : 1;
  const groove: Point[] = [[0, 0.22], [0.5, 0.04], [0.78, 0.3], [0.82, 0], [1, 0]];
  const ridge: Point[] = [[0, 0], [0.8, 0], [0.86, 0.2], [1, 0]];
  c.wash(0, 0, 8 * u, tall, BLACK, (x) => between(groove, x) * soft);
  c.wash(0, 0, 8 * u, tall, WHITE, (x) => between(ridge, x) * soft);
  return c;
}

/** The finished picture, as a JPEG. `photo` is the reader's own, when the cover has one. */
export function drawCard(book: Dressed, photo?: Uint8Array): Uint8Array {
  const cover = drawCover(book, photo);
  const { width, height } = CARD;
  const x = Math.round((width - cover.width) / 2);
  const y = Math.round((height - cover.height) / 2);
  const u = COVER / 100;
  const card = new Canvas(width, height, colour('#D3DEE7'));
  for (let i = 12; i > 0; i--) card.fill([box(x - i + 5, y - i + 8, cover.width + 2 * i, cover.height + 2 * i - 4, 4 + i, 12 + i)], NAVY, 0.028);
  // The pages, a little past the cover's edge.
  card.fill([box(x + 4, y + 1.5 * u, cover.width + 1.6 * u - 4, cover.height - 1 * u, 0, 2 * u)], colour('#B9C4DA'));
  card.fill([box(x + 4, y + 1.5 * u + 1, cover.width + 1.6 * u - 5, cover.height - 1 * u - 2, 0, 2 * u)], colour('#E9EDF2'));
  card.inside([box(x, y, cover.width, cover.height, 3, 3 * u)], (cx, cy, amount) => {
    const i = (Math.min(cy - y, cover.height - 1) * cover.width + Math.min(cx - x, cover.width - 1)) * 3;
    card.mix(cx, cy, [cover.data[i], cover.data[i + 1], cover.data[i + 2]], amount);
  });
  const data = new Uint8Array(width * height * 4).fill(255);
  for (let i = 0, j = 0; i < card.data.length; i += 3, j += 4) for (let k = 0; k < 3; k++) data[j + k] = Math.round(card.data[i + k]);
  return jpeg.encode({ width, height, data }, 88).data;
}
