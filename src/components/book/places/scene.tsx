import './places.css';

import { SCENERY, type Layer } from '@/components/book/places/scenery';

const WIDE = 390;
const TALL = 844;
const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;

function Drawing({ art, move = '', clip }: Layer) {
  const svg = <svg className={`pl-layer ${move}`} viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />;
  if (!clip) return svg;
  // The window stays put while the falling water, snow or rain moves behind it.
  const [x, y, w, h] = clip;
  return (
    <div className="pl-window" style={{ left: percent(x, WIDE), top: percent(y, TALL), width: percent(w, WIDE), height: percent(h, TALL) }}>
      <div className="pl-layer" style={{ left: percent(-x, w), top: percent(-y, h), width: percent(WIDE, w), height: percent(TALL, h) }}>
        {svg}
      </div>
    </div>
  );
}

/** The scenery around the journal. It is sized to the whole screen, so it holds still when the keyboard takes part of it. */
export function Scene({ place, screen }: { place: string; screen: { width: number; height: number } }) {
  const width = Math.max(screen.width, (screen.height * WIDE) / TALL);
  const height = (width * TALL) / WIDE;
  return (
    <div className="pl-scene" aria-hidden="true">
      <div className="pl-box" style={{ width, height, left: (screen.width - width) / 2, top: (screen.height - height) * 0.28 }}>
        {SCENERY[place]?.map((layer, i) => (
          <Drawing key={i} {...layer} />
        ))}
      </div>
    </div>
  );
}
