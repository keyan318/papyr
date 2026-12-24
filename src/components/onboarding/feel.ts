import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import type { Feel } from '@/components/onboarding/hold';
import { playSound, prepareSounds, type SoundName } from '@/lib/sounds';
import { useReader } from '@/lib/store';

const { ImpactFeedbackStyle: Impact, NotificationFeedbackType: Notice, AndroidHaptics: Android } = Haptics;

/** Plays a sound on the screens around the welcome, unless the reader has turned its music off. */
export function useChime() {
  const on = useReader().music !== false;
  return (name: SoundName) => {
    if (!on) return;
    prepareSounds();
    playSound(name);
  };
}

/** What a hold feels like in the hand. The web view can't reach the motor itself. */
export async function feel(kind: Feel) {
  try {
    if (Platform.OS === 'ios') {
      if (kind === 'tick') await Haptics.selectionAsync();
      if (kind === 'land') await Haptics.impactAsync(Impact.Medium);
      if (kind === 'seal') await Haptics.notificationAsync(Notice.Success);
    }
    if (Platform.OS === 'android') await Haptics.performAndroidHapticsAsync({ tick: Android.Segment_Tick, land: Android.Long_Press, seal: Android.Confirm }[kind]);
  } catch {
    // The page shows the same thing, so a phone without a motor misses nothing.
  }
}
