import { useEffect, useState, type CSSProperties } from 'react';

import { Cover, WRAPS } from '@/components/landing/cover';
import type { Story } from '@/components/landing/story';
import { FACES } from '@/lib/covers';

/** What the journal is called until someone names it. */
const UNNAMED = '2026 Reflections and Lessons';

/** A cover to design right here. Scrolling tries on the paintings until someone picks one. */
export function Covers({ story }: { story: Story }) {
  const [passing, setPassing] = useState(0);
  const [picked, setPicked] = useState<number>();
  const [title, setTitle] = useState('');
  const [face, setFace] = useState(FACES[0]);
  useEffect(() => story.on('covers', (p) => setPassing(Math.min(WRAPS.length - 1, Math.floor(p * WRAPS.length)))), [story]);
  const at = picked ?? passing;

  return (
    <section className="lp-scene is-covers" data-scene="covers" style={{ '--hold': 180 } as CSSProperties}>
      <div className="lp-hold">
        <div className="lp-words">
          <h2>Design a cover you’ll be proud of</h2>
          <p>Choose from 20 famous paintings, or use your own photo. Try one now.</p>
          <label className="lp-name">
            Name your journal
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={36} placeholder={UNNAMED} autoComplete="off" />
          </label>
          <div className="lp-faces" role="group" aria-label="Lettering">
            {FACES.map((f) => (
              <button key={f.id} type="button" aria-label={f.label} aria-pressed={f === face} onClick={() => setFace(f)} style={{ fontFamily: f.native }}>
                Aa
              </button>
            ))}
          </div>
          <div className="lp-paintings" role="group" aria-label="Painting">
            {WRAPS.map((w, i) => (
              <button key={w.id} type="button" aria-label={w.name} aria-pressed={i === at} onClick={() => setPicked(i)}>
                <img src={w.art} alt="" />
              </button>
            ))}
          </div>
        </div>
        <div className="lp-desk">
          <div className="lp-solid" role="img" aria-label={`A journal called ${title || UNNAMED}`}>
            <div className="lp-shadow" />
            <div className="lp-side" style={{ background: WRAPS[at].cloth }} />
            <div className="lp-fore" />
            <Cover wrap={WRAPS[at]} title={title || UNNAMED} font={face.native} />
          </div>
        </div>
      </div>
    </section>
  );
}
