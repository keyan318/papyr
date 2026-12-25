import { useRef } from 'react';

import { enter, useVisitor, type Visitor } from '@/lib/arrival';
import { APK, inChrome, needsChrome } from '@/lib/site';

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Share">
    <path d="M12 15V3M8 6.500 12 2.800l4 3.700M8 10H5v11h14V10h-3" />
  </svg>
);

/** Android's robot, in its own green. */
const Robot = () => (
  <svg className="lp-robot" viewBox="0 4.500 24 14" fill="#3ddc84" aria-hidden="true">
    <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85a.637.637 0 0 0-.83.22l-1.88 3.24a11.463 11.463 0 0 0-8.94 0L5.65 5.67a.643.643 0 0 0-.87-.2c-.28.18-.37.54-.22.83L6.4 9.48A10.78 10.78 0 0 0 1 18h22a10.78 10.78 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z" />
  </svg>
);

/** Where Safari would clear a journal away, people are shown how to keep Papyr before they write in it. */
const HOW = {
  iphone: {
    title: 'Put Papyr on your Home Screen',
    steps: [
      <>
        Tap Share <ShareIcon /> in your browser. If you can’t see it, tap the three dots first.
      </>,
      'Choose Add to Home Screen, then Add.',
      'Open Papyr from your Home Screen, and write there.',
    ],
    why: 'Your journals are kept on your iPhone. In a Safari tab, they can be cleared if you don’t visit for a week. On your Home Screen, they stay.',
    anyway: 'Write here for now',
  },
  chat: {
    title: 'Open this page in Safari first',
    steps: ['Tap the three dots, or the Share button.', 'Choose Open in Safari, or Open in browser.', 'Tap Start writing again there.'],
    why: 'You’re inside another app’s browser, which may not keep what you write.',
    anyway: undefined,
  },
  mac: {
    title: 'Put Papyr in your Dock',
    steps: ['In Safari’s menu bar, open File.', 'Choose Add to Dock, then Add.', 'Open Papyr from your Dock, and write there.'],
    why: 'Your journals are kept on your Mac. In a Safari tab, they can be cleared if you don’t visit for a week. In your Dock, they stay. In Chrome, you can start right away.',
    anyway: 'Write here for now',
  },
};
const howFor = (v: Visitor) => (v === 'android' || v === 'other' ? undefined : HOW[v]);

/** Begins straight away where that's safe, and otherwise opens the steps. */
export function useStart() {
  const v = useVisitor();
  return () => {
    const steps = document.querySelector<HTMLDialogElement>('.lp-steps');
    if (howFor(v) && steps) steps.showModal();
    else enter();
  };
}

/** The way in: the app on Android, the website everywhere else. */
export function Start() {
  const v = useVisitor();
  const start = useStart();
  if (v !== 'android') {
    return (
      <div className="lp-get">
        <div className="lp-ways">
          <button type="button" className="lp-button" onClick={start}>
            Start writing
          </button>
          <a className="lp-button is-android" href={APK} aria-label="Get the Android app">
            <Robot />
            Android
          </a>
        </div>
        <p>Free, on iPhone, iPad, Android and computers.</p>
      </div>
    );
  }
  const elsewhere = needsChrome(navigator.userAgent);
  return (
    <div className="lp-get">
      <a className="lp-button" href={elsewhere ? inChrome(window.location.host) : APK}>
        {!elsewhere && <Robot />}
        {elsewhere ? 'Open in Chrome to install' : 'Download for Android'}
      </a>
      {elsewhere ? (
        <p className="lp-other">
          This browser may not be able to install apps. You can also <a href={APK}>download it here</a>.
        </p>
      ) : (
        <p>
          Free. Or{' '}
          <button type="button" onClick={start}>
            write in your browser
          </button>
          .
        </p>
      )}
    </div>
  );
}

/** The same way in, small, for the top of the page. */
export function StartShort() {
  const v = useVisitor();
  const start = useStart();
  if (v !== 'android') {
    return (
      <button type="button" className="lp-button" onClick={start}>
        Start writing
      </button>
    );
  }
  return (
    <a className="lp-button" href={needsChrome(navigator.userAgent) ? inChrome(window.location.host) : APK}>
      Download
    </a>
  );
}

export function Steps() {
  const dialog = useRef<HTMLDialogElement>(null);
  const how = howFor(useVisitor());
  if (!how) return null;
  return (
    <dialog ref={dialog} className="lp-steps" aria-labelledby="lp-steps-title" onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
      <div>
        <h2 id="lp-steps-title">{how.title}</h2>
        <ol>
          {how.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
        <p>{how.why}</p>
        <div className="lp-choices">
          <button type="button" className="lp-button" onClick={() => dialog.current?.close()}>
            Got it
          </button>
          {how.anyway && (
            <button type="button" className="lp-plain" onClick={enter}>
              {how.anyway}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
