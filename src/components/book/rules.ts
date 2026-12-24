const CLEARANCE = 12; // gap between a picture and the rules beside it
const SHORTEST = 36; // no point ruling a sliver narrower than this

type Line = { top: number; bottom: number; first: number; baseline: number; size: number };

let pen: CanvasRenderingContext2D | null = null;
const descents = new Map<string, number>();
/** How far a font's text box reaches below its baseline. */
function descentOf(s: CSSStyleDeclaration) {
  const font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  let d = descents.get(font);
  if (d === undefined) {
    pen ??= document.createElement('canvas').getContext('2d');
    if (!pen) return 0;
    pen.font = font;
    d = pen.measureText('x').fontBoundingBoxDescent;
    descents.set(font, d);
  }
  return d;
}
/** Font metrics are only right once the real face has arrived. */
export const forgetMetrics = () => descents.clear();

const pitchOf = (s: CSSStyleDeclaration) => parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.6;
const dropFor = (size: number) => Math.max(3, size * 0.32);

/**
 * Rules the page under the writing as it is actually laid out: one rule below each line of text,
 * then blank rules at the last line's spacing down to the foot of the page, broken by pictures.
 */
export function rulePage(prose: HTMLElement, path: SVGPathElement) {
  const origin = prose.getBoundingClientRect();
  // A page mid-turn is foreshortened, so its measurements would be wrong.
  if (!prose.clientWidth || Math.abs(origin.width - prose.offsetWidth) > 0.5) return;
  const width = prose.clientWidth;
  const height = prose.offsetHeight;

  const pictures = [...prose.querySelectorAll<HTMLElement>('[data-picture]')].map((el) => {
    const r = el.getBoundingClientRect();
    return { side: el.dataset.picture, top: r.top - origin.top, bottom: r.bottom - origin.top, left: r.left - origin.left, right: r.right - origin.left };
  });

  const ys: number[] = [];
  let pitch = 24;
  for (const block of prose.querySelectorAll<HTMLElement>('p')) {
    const blockStyle = getComputedStyle(block);
    const lines: Line[] = [];
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      const s = getComputedStyle(text.parentElement!);
      const size = parseFloat(s.fontSize);
      const descent = descentOf(s);
      range.selectNodeContents(text);
      for (const r of range.getClientRects()) {
        if (!r.height) continue;
        const bottom = r.bottom - origin.top;
        const baseline = bottom - descent;
        const line = lines[lines.length - 1];
        if (line && baseline - line.first < 0.6 * Math.min(size, line.size)) {
          line.baseline = Math.max(line.baseline, baseline);
          line.size = Math.max(line.size, size);
        } else {
          lines.push({ top: r.top - origin.top, bottom, first: baseline, baseline, size });
        }
      }
    }
    pitch = pitchOf(blockStyle);
    if (lines.length === 0) {
      const size = parseFloat(blockStyle.fontSize);
      const foot = block.getBoundingClientRect().bottom - origin.top;
      ys.push(foot - (pitch - size) / 2 + size * 0.12);
    } else {
      for (const l of lines) ys.push(l.baseline + dropFor(l.size));
      if (lines.length > 1) pitch = lines[lines.length - 1].baseline - lines[lines.length - 2].baseline;
    }
  }

  pitch = Math.max(pitch, 10);
  let last = ys.length ? Math.max(...ys) : 0;
  while (last + pitch < height) ys.push((last += pitch));

  let d = '';
  for (const y of ys) {
    let from = 0;
    let to = width;
    for (const p of pictures) {
      if (y < p.top - 2 || y > p.bottom + 4) continue;
      if (p.side === 'left') from = Math.max(from, p.right + CLEARANCE);
      else if (p.side === 'right') to = Math.min(to, p.left - CLEARANCE);
      else to = from;
    }
    if (to - from >= SHORTEST) d += `M${from.toFixed(1)} ${y.toFixed(1)}H${to.toFixed(1)}`;
  }
  path.setAttribute('d', d);
}
