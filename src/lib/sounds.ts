import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { soundsOn } from '@/lib/store';

/** Each file already carries its place in space; see scripts/make-sounds.mjs. */
const files = {
  home: require('@/assets/sounds/home.wav'),
  create: require('@/assets/sounds/create.wav'),
  shelf: require('@/assets/sounds/shelf.wav'),
  profile: require('@/assets/sounds/profile.wav'),
  press: require('@/assets/sounds/press.wav'),
  journal1: require('@/assets/sounds/journal1.wav'),
  journal2: require('@/assets/sounds/journal2.wav'),
  journal3: require('@/assets/sounds/journal3.wav'),
  open: require('@/assets/sounds/open.wav'),
};
export type SoundName = keyof typeof files;

const players = new Map<SoundName, AudioPlayer>();

/** Loads the sounds ahead of the first tap. They stay quiet in silent mode and never pause music. */
export function prepareSounds() {
  if (players.size) return;
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  for (const name of Object.keys(files) as SoundName[]) players.set(name, createAudioPlayer(files[name]));
}

export function tapHaptic() {
  if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  if (Platform.OS === 'android') Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key).catch(() => {});
}

export function tapFeedback(name: SoundName) {
  tapHaptic();
  if (soundsOn()) playSound(name);
}

export function playSound(name: SoundName) {
  const player = players.get(name);
  if (!player) return;
  try {
    player.seekTo(0);
    player.play();
  } catch {
    // A missing tap sound is never worth interrupting anyone for.
  }
}
