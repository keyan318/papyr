import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, FadeOut, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { LeafProgress } from '@/components/onboarding/leaf-opening';
import { ink, paper } from '@/lib/colors';
import type { Place } from '@/lib/places';

/** How far along loading is once the journal's words are in hand and only its page is still to start. */
export const FOUND = 0.15;
/** Nobody is kept waiting behind the leaves if the page never reports back. */
const MOST = 10000;
/** How long the leaves would take from shut to open, so a quick journal still opens them smoothly. */
const FULL = 1100;

/** Covers a journal while it loads: Papyr's leaves, open as far as the journal has loaded (0 to 1), over its name. */
export function JournalLoader({ progress, place, label = 'Opening your journal' }: { progress: number; place?: Place; label?: string }) {
  const tint = place?.dark ? '#FFFFFF' : ink;
  const [late, setLate] = useState(false);
  const [open, setOpen] = useState(false);
  const shown = useSharedValue(0);
  const target = late ? 1 : progress;

  useEffect(() => {
    const most = setTimeout(() => setLate(true), MOST);
    return () => clearTimeout(most);
  }, []);

  useEffect(() => {
    const duration = Math.max(200, FULL * (target - shown.get()));
    shown.set(
      withTiming(target, { duration, easing: Easing.out(Easing.quad) }, (finished) => {
        // Only cleared once the leaves are seen fully open.
        if (finished && target >= 1) scheduleOnRN(setOpen, true);
      }),
    );
  }, [shown, target]);

  if (open) return null;
  return (
    <Animated.View
      exiting={FadeOut.duration(320)}
      style={[styles.cover, place && { backgroundColor: place.sky }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}>
      <LeafProgress progress={shown} size={128} color={tint} />
      <Image source={require('@/assets/images/papyr-wordmark.png')} tintColor={tint} contentFit="contain" style={styles.name} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // On the web the journal's stacked leaves share this layer, one z-index each.
  cover: { ...StyleSheet.absoluteFill, zIndex: 10000, backgroundColor: paper, alignItems: 'center', justifyContent: 'center' },
  name: { width: 135, height: 54, marginTop: 4 },
});
