import { useEffect, useState, type CSSProperties } from 'react';

import { over, type Story } from '@/components/landing/story';

/** Marcus's own book stands in for the PDF, from George Long's translation, which is in the public domain. */
const PASSAGES = [
  ['Book two', 'Begin the morning by saying to thyself, I shall meet with the busy-body, the ungrateful, arrogant, deceitful, envious, unsocial.'],
  ['Book four', 'Men seek retreats for themselves, houses in the country, sea-shores, and mountains; and thou too art wont to desire such things very much.'],
  ['Book five', 'In the morning when thou risest unwillingly, let this thought be present: I am rising to the work of a human being.'],
  ['Book five', 'Such as are thy habitual thoughts, such also will be the character of thy mind; for the soul is dyed by the thoughts.'],
];
/** Where each sheet lies before they're bound: across and down in page widths, then its tilt. */
const LOOSE = [
  [-0.2, 0.05, -9],
  [0.3, -0.07, 8],
  [-0.32, -0.08, -15],
  [0.4, 0.08, 17],
  [0.04, -0.14, 3],
];
const PAGES = LOOSE.length;
/** When each page but the last begins to turn, and how long it takes. */
const TURNS = [0.3, 0.47, 0.64, 0.81];
const TURN = 0.12;

const Printed = ({ page }: { page: number }) => (
  <div className="lp-print">
    {page ? (
      <>
        <b>{PASSAGES[page - 1][0]}</b>
        <p>{PASSAGES[page - 1][1]}</p>
        <span className="lp-folio">{page + 1}</span>
      </>
    ) : (
      <div className="lp-titled">
        <strong>Meditations</strong>
        <span>Marcus Aurelius</span>
      </div>
    )}
  </div>
);

/** The loose sheets of a PDF gather into a book, which is then read a page at a time, as it is in the app. */
export function Reading({ story }: { story: Story }) {
  const [at, setAt] = useState(0);
  useEffect(() => story.on('reading', (p) => setAt(TURNS.filter((from) => p > from + TURN / 2).length)), [story]);

  return (
    <section className="lp-scene is-reading" data-scene="reading" style={{ '--hold': 340 } as CSSProperties}>
      <div className="lp-hold">
        <div className="lp-words">
          <h2>Read your PDFs like real books</h2>
          <p>Open a PDF from your phone or computer and turn its pages by hand. Open it again later, and you’re back on the page you left.</p>
          <p>The file stays on your device. Papyr never uploads it.</p>
        </div>
        <div className="lp-desk" aria-hidden="true">
          <div className="lp-pdf lp-t" style={over(0.03, 0.22)}>
            <div className="lp-bound" />
            {LOOSE.map(([x, y, tilt], i) => (
              <div key={i} className="lp-loose" style={{ '--x': x, '--y': y, '--tilt': `${tilt}deg`, '--lift': `${(PAGES - i) * 1.5}px` } as CSSProperties}>
                {i < TURNS.length ? (
                  <div className="lp-leaf lp-t" style={over(TURNS[i], TURNS[i] + TURN)}>
                    <div className="lp-face">
                      <Printed page={i} />
                    </div>
                    <div className="lp-face is-back">
                      <div className="lp-print" />
                    </div>
                  </div>
                ) : (
                  <Printed page={i} />
                )}
              </div>
            ))}
          </div>
          <div className="lp-place">
            <span>Meditations.pdf</span>
            <span>
              {at + 1} of {PAGES}
            </span>
            <i style={{ '--read': (at + 1) / PAGES } as CSSProperties} />
          </div>
        </div>
      </div>
    </section>
  );
}
