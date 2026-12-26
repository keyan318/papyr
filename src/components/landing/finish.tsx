import type { ReactNode } from 'react';

import { MAKER } from '@/components/landing/art';
import { Bust } from '@/components/landing/bust';
import { GUIDE_ART } from '@/lib/covers';
import { GUIDES, guideTitle } from '@/lib/guided';

const FIND = [
  ['LinkedIn', 'https://www.linkedin.com/in/keyan-jaoric-rima-b16a0828a/'],
  ['GitHub', 'https://github.com/keyan318'],
  ['Email', 'mailto:rimakeyanjaoric@gmail.com'],
];

const STEPS = [
  'Tap Download for Android on your phone, and wait for the whole file. It’s about 130 MB.',
  'Tap Open when your browser says it has finished.',
  'If Android asks, allow installs from your browser, then go back. It asks because Papyr isn’t on the Play Store.',
  'Tap Install.',
];
const STUCK = [
  'If you see “This file type is not supported”, the file is fine, but the wrong app opened it.',
  'Go to papyr.expo.app in Chrome, download it there, then tap Open. If your phone asks which app to use, choose Package installer.',
];

/** The end of the page: Marcus up close, the download, and help with it. */
export function Finish({ download }: { download: ReactNode }) {
  return (
    <footer className="lp-finish" data-scene="finish">
      <div className="lp-last">
        <Bust />
        <div>
          <h2>Your first page is waiting</h2>
          <p>One sentence is enough to begin.</p>
          {download}
        </div>
      </div>
      <div className="lp-help">
        <section>
          <h3>On Android</h3>
          <ol>
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {STUCK.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
        <section>
          <h3>On iPhone and iPad</h3>
          <p>Open this page in Safari, tap Share, then Add to Home Screen. Papyr opens from there like any other app.</p>
          <h3>On a computer</h3>
          <p>Write right here, in your browser. In Safari on a Mac, choose Add to Dock from the File menu first.</p>
          <h3>Did a friend share a journal with you?</h3>
          <p>Open the link they sent. You don’t need the app.</p>
        </section>
      </div>
      <div className="lp-maker">
        <img src={MAKER} alt="Keyan Jaoric Rima" width={60} height={60} />
        <div>
          <p>
            Designed and built by <strong>Keyan Jaoric Rima</strong>
          </p>
          {FIND.map(([name, href]) => (
            <a key={name} href={href} rel="noreferrer">
              {name}
            </a>
          ))}
        </div>
      </div>
      <div className="lp-small">
        <details>
          <summary>About the guided journals and pictures</summary>
          <p>Journals marked “Inspired by” were written for Papyr from ideas those people have shared in books, podcasts and videos. They didn’t write them, and naming them doesn’t mean they endorse Papyr.</p>
          <p>The exercises in the gym template come from Free Exercise DB, which is in the public domain. Papyr isn’t connected to Strava; you add your own screenshots.</p>
          <p>Cover paintings are public-domain works from The Met’s Open Access collection.</p>
          <ul>
            {GUIDES.filter((g) => GUIDE_ART[g.id].portrait).map((g) => (
              <li key={g.id}>
                {guideTitle(g)}: {GUIDE_ART[g.id].portrait}
              </li>
            ))}
          </ul>
        </details>
        <a href="/privacy">Privacy</a>
      </div>
    </footer>
  );
}
