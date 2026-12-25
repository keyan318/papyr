/** A journal's cover as a picture, for chats that show nothing of a link but its address. */
import { Asset } from 'expo-asset';

import { lookOf, titleSize } from './covers';
import type { Book } from './model';
import { loadPreview } from './store';

const WIDTH = 1080;
const HEIGHT = 1350;
const COVER = 780;
const NAVY = '#1E2A56';

/** Phones pass the picture straight to another app. Computers copy it, to be pasted. */
export function sendsCover(): 'share' | 'copy' | null {
  if (typeof navigator === 'undefined') return null;
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [new File([], 'cover.png', { type: 'image/png' })] })) return 'share';
  return typeof ClipboardItem !== 'undefined' && navigator.clipboard ? 'copy' : null;
}

/** Breaks words into lines no wider than `room`, and ends with dots what won't fit in `most` of them. */
function setLines(pen: CanvasRenderingContext2D, text: string, room: number, most: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (pen.measureText(longer).width <= room) {
      line = longer;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const letter of word) {
      if (line && pen.measureText(line + letter).width > room) {
        lines.push(line);
        line = '';
      }
      line += letter;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= most) return lines;
  let last = lines[most - 1];
  while (last && pen.measureText(`${last}…`).width > room) last = [...last].slice(0, -1).join('').trimEnd();
  return [...lines.slice(0, most - 1), `${last}…`];
}

/** Draws the cover standing on the desk. The measures are those of book-cover.tsx: `u` is a hundredth of its width. */
export async function drawCover(book: Book): Promise<Blob> {
  const look = lookOf(book);
  const u = COVER / 100;
  const tall = COVER * 1.45;
  const file = look.printed ?? look.painting;
  const source = file ? Asset.fromModule(file).uri : look.photo && (await loadPreview(book.id, look.photo.id));
  let art: HTMLImageElement | undefined;
  if (source) {
    art = new Image();
    art.src = source;
    await art.decode();
  }
  const face = (size: number) => `${size}px ${look.face.native}, sans-serif`;
  const small = (size: number) => `${size}px HankenGrotesk_500Medium, sans-serif`;
  await Promise.all([document.fonts.load(face(20)), document.fonts.load(small(20))]);

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#D3DEE7';
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  pen.translate((WIDTH - COVER) / 2, (HEIGHT - tall) / 2);

  const round = (x: number, y: number, w: number, h: number, left: number, right: number) => {
    pen.beginPath();
    pen.roundRect(x, y, w, h, [left, right, right, left]);
  };
  pen.save();
  pen.shadowColor = 'rgba(30,42,86,0.35)';
  pen.shadowBlur = 36;
  pen.shadowOffsetY = 14;
  pen.fillStyle = '#E9EDF2';
  round(4, 1.5 * u, COVER + 2 * u - 4, tall - u, 0, 2 * u);
  pen.fill();
  pen.restore();
  round(0, 0, COVER, tall, 3, 3 * u);
  pen.clip();
  pen.fillStyle = look.cloth;
  pen.fillRect(0, 0, COVER, tall);

  if (art) {
    const high = !look.printed && look.layout === 'band' ? 94 * u : tall;
    const scale = Math.max(COVER / art.naturalWidth, high / art.naturalHeight);
    const [w, h] = [COVER / scale, high / scale];
    pen.drawImage(art, (art.naturalWidth - w) / 2, (art.naturalHeight - h) / 2, w, h, 0, 0, COVER, high);
  }

  type Block = { lines: string[]; font: string; size: number; leading: number; high: number };
  const block = (text: string, font: string, size: number, leading: number, room: number, most: number): Block => {
    pen.font = font;
    const lines = text.trim() ? setLines(pen, text, room, most) : [];
    return { lines, font, size, leading, high: lines.length * leading };
  };
  const write = ({ lines, font, size, leading }: Block, x: number, y: number, ink: string, centred = false) => {
    pen.font = font;
    pen.fillStyle = ink;
    pen.textAlign = centred ? 'center' : 'left';
    lines.forEach((line, i) => pen.fillText(line, x, y + i * leading + leading / 2 + size * 0.34));
  };
  const size = titleSize(look.title) * u;
  const title = (room: number, most: number) => block(look.title, face(size), size, size * 1.18, room, most);
  const byline = (room: number) => block(look.byline, small(5.2 * u), 5.2 * u, 7 * u, room, 2);

  if (look.year) {
    pen.letterSpacing = `${2.4 * u}px`;
    write(block(look.year, small(8 * u), 8 * u, 10 * u, COVER, 1), COVER / 2 + 1.2 * u, 8 * u, '#FFFFFF', true);
    pen.letterSpacing = '0px';
  }
  if (look.printed) {
    // The artwork carries its own words.
  } else if (!art) {
    pen.globalAlpha = 0.45;
    pen.strokeStyle = look.ink;
    pen.lineWidth = 2;
    pen.strokeRect(11 * u, 4.5 * u, COVER - 15.5 * u, tall - 9 * u);
    pen.globalAlpha = 1;
    const by = byline(73 * u);
    write(title(73 * u, 5), 17 * u, 14 * u, look.ink);
    write(by, 17 * u, tall - 14 * u - by.high, look.ink);
  } else if (look.layout === 'band') {
    const by = byline(80 * u);
    write(title(80 * u, 3), 13 * u, 99.5 * u, look.ink);
    write(by, 13 * u, tall - 5.5 * u - by.high, look.ink);
  } else if (look.layout === 'plate') {
    const name = title(57 * u, 4);
    const by = byline(57 * u);
    const high = name.high + (by.high && by.high + 4 * u) + 18 * u;
    pen.fillStyle = '#FBFCFC';
    pen.fillRect(19 * u, 20 * u, 69 * u, high);
    pen.strokeStyle = NAVY;
    pen.lineWidth = 2;
    pen.strokeRect(21 * u, 22 * u, 65 * u, high - 4 * u);
    write(name, 53.5 * u, 29 * u, NAVY, true);
    write(by, 53.5 * u, 33 * u + name.high, NAVY, true);
  } else {
    const name = title(80 * u, 4);
    const by = byline(80 * u);
    const high = 38 * u + name.high + (by.high && by.high + 3 * u);
    const dusk = pen.createLinearGradient(0, tall - high, 0, tall);
    dusk.addColorStop(0, 'rgba(10,14,32,0)');
    dusk.addColorStop(0.45, 'rgba(10,14,32,0.62)');
    dusk.addColorStop(1, 'rgba(10,14,32,0.86)');
    pen.fillStyle = dusk;
    pen.fillRect(0, tall - high, COVER, high);
    write(name, 13 * u, tall - high + 30 * u, '#FFFFFF');
    write(by, 13 * u, tall - 8 * u - by.high, '#FFFFFF');
  }

  // Light from the corner, then the groove the cover opens along.
  const light = pen.createLinearGradient(0, 0, COVER, tall);
  light.addColorStop(0, 'rgba(255,255,255,0.14)');
  light.addColorStop(0.5, 'rgba(255,255,255,0)');
  light.addColorStop(0.5, 'rgba(0,0,0,0)');
  light.addColorStop(1, 'rgba(0,0,0,0.12)');
  pen.fillStyle = light;
  pen.fillRect(0, 0, COVER, tall);
  const groove = pen.createLinearGradient(0, 0, 8 * u, 0);
  for (const [at, colour] of [[0, 'rgba(0,0,0,0.22)'], [0.5, 'rgba(0,0,0,0.04)'], [0.78, 'rgba(0,0,0,0.3)'], [0.86, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0)']] as const) groove.addColorStop(at, colour);
  pen.globalAlpha = art ? 0.7 : 1;
  pen.fillStyle = groove;
  pen.fillRect(0, 0, 8 * u, tall);

  const picture = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!picture) throw new Error('The cover could not be drawn. Try again.');
  return picture;
}

/** Sends the picture on, and answers whether it was copied. Called straight from a tap, or browsers refuse. */
export async function sendCover(picture: Promise<Blob>, title: string): Promise<boolean> {
  if (sendsCover() === 'copy') {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })]);
    return true;
  }
  const name = title.replace(/[^\p{L}\p{N} '’,-]/gu, '').trim().slice(0, 60) || 'Journal';
  try {
    await navigator.share({ files: [new File([await picture], `${name}.png`, { type: 'image/png' })] });
  } catch (e) {
    // They closed the list of apps without choosing one.
    if (!(e instanceof Error && e.name === 'AbortError')) throw e;
  }
  return false;
}
