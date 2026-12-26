import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** Plays the music a journal came with, round and round while it's read. It waits while `quiet`, when a video has the floor. */
export function useSong(uri: string | undefined, quiet: boolean) {
  const [playing, setPlaying] = useState(false);
  const player = useRef<AudioPlayer | null>(null);

  const play = (on: boolean) => {
    if (!uri) return;
    setPlaying(on);
    if (!on) return player.current?.pause();
    // They've been told there's music, and opened the journal to it, so it's heard like a video would be.
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).catch(() => {});
    if (!player.current) {
      // Made here, straight after a tap, because browsers only allow sound then.
      const made = createAudioPlayer(uri);
      made.loop = true;
      made.addListener('playbackStatusUpdate', (status) => {
        if (!status.error || player.current !== made) return;
        // Pressing play again starts afresh.
        console.warn('Could not play the music', status.error);
        player.current = null;
        made.remove();
        setPlaying(false);
      });
      player.current = made;
    }
    player.current.play();
  };

  useEffect(() => {
    if (!playing) return;
    if (quiet) player.current?.pause();
    else player.current?.play();
    const seen = AppState.addEventListener('change', (state) => {
      if (state === 'background') player.current?.pause();
      else if (state === 'active' && !quiet) player.current?.play();
    });
    return () => seen.remove();
  }, [playing, quiet]);

  useEffect(
    () => () => {
      player.current?.remove();
      player.current = null;
    },
    [uri],
  );

  return { playing, play };
}
