import { useEffect, useState, type CSSProperties } from 'react';

import { Cover, file, WRAPS } from '@/components/landing/cover';
import { over, type Story } from '@/components/landing/story';
import { PLACES } from '@/lib/places';

const VIEWS: Record<string, string> = {
  beach: file(require('@/assets/places/beach.jpg')),
  waterfall: file(require('@/assets/places/waterfall.jpg')),
  castle: file(require('@/assets/places/castle.jpg')),
  rome: file(require('@/assets/places/rome.jpg')),
  cabin: file(require('@/assets/places/cabin.jpg')),
  garden: file(require('@/assets/places/garden.jpg')),
};
const EACH = 1 / PLACES.length;

/** One window, six views. The next rises over the last, and the journal stays where it is. */
export function Places({ story, still }: { story: Story; still: boolean }) {
  const [at, setAt] = useState(0);
  useEffect(() => story.on('places', (p) => setAt(Math.min(PLACES.length - 1, Math.floor(p * PLACES.length + 0.25)))), [story]);
  const place = PLACES[at];

  return (
    <section className="lp-scene is-places" data-scene="places" style={{ '--hold': 420 } as CSSProperties}>
      <div className="lp-hold">
        <div className="lp-words">
          <h2>Take your journal somewhere quieter</h2>
          <p>Write by the sea, under a waterfall or beside a fire, with the sounds of the place around you.</p>
          <ul className="lp-list">
            {PLACES.map((p, i) => (
              <li key={p.id}>
                <button type="button" aria-pressed={i === at} onClick={() => (still ? setAt(i) : story.go('places', i * EACH))}>
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="lp-desk">
          <div className="lp-window">
            {PLACES.map((p, i) => (
              <img key={p.id} className={i ? `lp-t ${i === at ? 'is-on' : ''}` : undefined} style={i ? over(i * EACH - 0.09, i * EACH) : undefined} src={VIEWS[p.id]} alt={i === at ? p.line : ''} draggable={false} />
            ))}
            <div className="lp-carried" aria-hidden="true">
              <Cover wrap={WRAPS[0]} title="A year by the sea" />
            </div>
          </div>
          <p className="lp-line-of" key={place.id}>
            {place.line}
          </p>
        </div>
      </div>
    </section>
  );
}
