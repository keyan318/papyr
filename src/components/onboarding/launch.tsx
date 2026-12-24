import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, Keyframe } from 'react-native-reanimated';

import { LeafOpening, MARK, NAVY, OPENING } from '@/components/onboarding/leaf-opening';
import { endLaunch } from '@/lib/launch';
import { useBooksLoaded, useFirstVisit } from '@/lib/store';

/** A new reader sees the name first, then the leaves open. */
const NAME = 1100;
const HOLD = 900;

const clear = new Keyframe({
  from: { opacity: 1, transform: [{ scale: 1 }] },
  to: { opacity: 0, transform: [{ scale: 1.06 }], easing: Easing.bezier(0.45, 0, 0.55, 1) },
}).duration(650);

/** Takes over from the splash screen: the logo, and its leaves opening, while the library loads. */
export function Launch() {
  const loaded = useBooksLoaded();
  const isNew = useFirstVisit();
  // Decided once, when the library has loaded; finishing the welcome mustn't change it halfway.
  const [first, setFirst] = useState<boolean>();
  if (loaded && first === undefined) setFirst(isNew);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (first === undefined) return;
    const t = setTimeout(
      () => {
        setOver(true);
        endLaunch();
      },
      first ? NAME + OPENING + HOLD : OPENING + 150,
    );
    return () => clearTimeout(t);
  }, [first]);

  if (over) return null;
  return (
    <Animated.View exiting={clear} onLayout={() => SplashScreen.hide()} style={styles.cover}>
      {first !== undefined && <LeafOpening delay={first ? NAME : 0} />}
      {first && (
        <View style={styles.name}>
          <Animated.View entering={FadeInDown.duration(900).delay(120).easing(Easing.bezier(0.22, 0.8, 0.24, 1))}>
            <Image source={require('@/assets/images/papyr-wordmark.png')} accessibilityLabel="Papyr" style={styles.wordmark} contentFit="contain" />
          </Animated.View>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, zIndex: 1000, backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center' },
  name: { position: 'absolute', top: '50%', left: 0, right: 0, marginTop: MARK / 2 + 6, alignItems: 'center' },
  wordmark: { width: 210, height: 84 },
});
