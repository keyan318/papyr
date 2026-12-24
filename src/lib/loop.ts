import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState, Platform } from 'react-native';

const STEP = 40;

/** A sound that goes round and round, faded in and out. It stays quiet in silent mode and never stops someone's own music. */
export function makeLoop(source: number, level: number) {
  let player: AudioPlayer | undefined;
  let fading: ReturnType<typeof setInterval> | undefined;
  let wanted = false;

  function fade(to: number, ms: number, then?: () => void) {
    clearInterval(fading);
    if (!player) return;
    const p = player;
    const from = p.volume;
    let t = 0;
    fading = setInterval(() => {
      t = Math.min(1, t + STEP / ms);
      p.volume = from + (to - from) * t;
      if (t < 1) return;
      clearInterval(fading);
      then?.();
    }, STEP);
  }

  function begin() {
    if (!wanted) return;
    if (!player) {
      player = createAudioPlayer(source);
      player.loop = true;
      player.volume = 0;
    }
    player.play();
    fade(level, 2600);
  }

  AppState.addEventListener('change', (state) => {
    if (!player || !wanted) return;
    if (state === 'active') player.play();
    else if (state === 'background') player.pause();
  });

  return {
    play() {
      if (wanted) return;
      wanted = true;
      // Browsers only allow sound once someone has touched the page.
      if (Platform.OS === 'web' && !navigator.userActivation?.hasBeenActive) {
        window.addEventListener('pointerup', begin, { once: true });
        return;
      }
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
      begin();
    },
    stop(ms = 1600) {
      wanted = false;
      if (Platform.OS === 'web') window.removeEventListener('pointerup', begin);
      const p = player;
      fade(0, ms, () => {
        p?.remove();
        if (player === p) player = undefined;
      });
    },
  };
}
