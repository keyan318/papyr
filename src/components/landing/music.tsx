import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { Cover, ROSES } from '@/components/landing/cover';
import { Leaf, Page } from '@/components/landing/opening';
import { over } from '@/components/landing/story';

/** Spotify's own player streams the song, so no copy of it is kept here. app.config.js lets this one site be shown in a frame. */
const SPOTIFY = 'https://open.spotify.com';
const PLAYER = `${SPOTIFY}/embed/track/6DH13QYXK7lKkYHSU88N48`;

/** Browsers refuse sound until someone has clicked, tapped or pressed a key. Scrolling doesn't count. */
const mayPlay = () => navigator.userActivation?.hasBeenActive ?? true;

const Hand = ({ lines }: { lines: string[] }) => (
  <p className="lp-hand">
    {lines.map((line) => (
      <span key={line} className="lp-line">
        {line}
      </span>
    ))}
  </p>
);

/**
 * Starts the song when its part of the page arrives, and stops it when that's gone. The player is told what to do in the messages
 * Spotify's own script for websites would send it, so that script needn't be let in.
 */
function useSpotify() {
  const [near, setNear] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const section = useRef<HTMLElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!section.current) return;
    let ready = false;
    let inView = false;
    let playing = false;
    // Once they've paused it, it stays paused.
    let refused = false;

    const here = () => inView && !document.hidden;
    const tell = (command: string) => frame.current?.contentWindow?.postMessage({ command }, SPOTIFY);
    const settle = () => {
      if (!here()) {
        if (playing) tell('pause');
        playing = false;
        return setWaiting(false);
      }
      if (!ready || playing || refused) return;
      setWaiting(!mayPlay());
      if (mayPlay()) tell('play');
    };
    const heard = ({ source, origin, data }: MessageEvent) => {
      if (origin !== SPOTIFY || !source || source !== frame.current?.contentWindow) return;
      if (data?.type === 'ready') {
        ready = true;
        tell('load_complete_ack');
        settle();
      } else if (data?.type === 'playback_update' && data.payload && !data.payload.isBuffering) {
        if (playing && data.payload.isPaused && here()) refused = true;
        if (!data.payload.isPaused) refused = false;
        playing = !data.payload.isPaused;
        if (playing) setWaiting(false);
        // It began just as they left.
        if (playing && !here()) settle();
      }
    };

    const arriving = new IntersectionObserver(([entry]) => {
      setNear(entry.isIntersecting);
      if (!entry.isIntersecting) ready = playing = false;
    });
    const arrived = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        settle();
      },
      { rootMargin: '-35% 0px' },
    );
    arriving.observe(section.current);
    arrived.observe(section.current);
    window.addEventListener('message', heard);
    window.addEventListener('click', settle);
    window.addEventListener('keydown', settle);
    document.addEventListener('visibilitychange', settle);
    return () => {
      arriving.disconnect();
      arrived.disconnect();
      window.removeEventListener('message', heard);
      window.removeEventListener('click', settle);
      window.removeEventListener('keydown', settle);
      document.removeEventListener('visibilitychange', settle);
    };
  }, []);

  return { section, frame, near, waiting };
}

/** The journal from the chat, opened by the person it was sent to, with a song that plays while it's on the screen. */
export function Music() {
  const { section, frame, near, waiting } = useSpotify();

  return (
    <section ref={section} className="lp-scene is-music" data-scene="music" style={{ '--hold': 260 } as CSSProperties}>
      <div className="lp-hold">
        <div className="lp-words">
          <h2>Send it with a song</h2>
          <p>Add a song from your own device before you share a journal. It starts when they open the cover, and plays for as long as they read.</p>
          <p>They can pause it whenever they like.</p>
        </div>
        <div className="lp-desk">
          <div className="lp-book lp-t" style={over(0.08, 0.32)} aria-hidden="true">
            <div className="lp-shadow" />
            <div className="lp-board" />
            <div className="lp-block" />
            <div className="lp-fore" />
            <div className="lp-under">
              <Page folio={3}>
                <Hand lines={['So listen first,', 'and then turn', 'the page.']} />
              </Page>
            </div>
            <Leaf
              from={0.6}
              to={0.78}
              lift={4}
              front={
                <Page folio={1}>
                  <span className="lp-date">2 March</span>
                  <Hand lines={['Mum, this song', 'came on today, and', 'I thought of you.']} />
                </Page>
              }
              back={
                <Page folio={2}>
                  <Hand lines={['I’m better at', 'writing things', 'than saying them.']} />
                </Page>
              }
            />
            <Leaf from={0.08} to={0.3} lift={8} front={<Cover wrap={ROSES} title="Things I never said, Mum" />} back={<div className="lp-end"><span className="lp-plate">This journal was made for<b className="lp-hand">Mum</b></span></div>} />
          </div>
          <div className="lp-player">
            <p className={waiting ? 'is-on' : undefined} aria-hidden={!waiting}>
              Tap anywhere to hear the song
            </p>
            {near && <iframe ref={frame} src={PLAYER} title="Spotify player: Who Knows by Daniel Caesar" allow="autoplay; encrypted-media" />}
          </div>
        </div>
      </div>
    </section>
  );
}
