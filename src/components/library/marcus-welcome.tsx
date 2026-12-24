import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import { MARCUS } from '@/components/onboarding/marcus';
import { fonts, ink, muted } from '@/lib/colors';
import { ASIDES, greeting } from '@/lib/greeting';
import type { Book, Reader } from '@/lib/model';
import { tapHaptic } from '@/lib/sounds';

const FACE = 60;
const WIDTH = 66;
const HEIGHT = (WIDTH * 270) / 240;

/** The time, read again whenever the app comes back to the front. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => sub.remove();
  }, []);
  return now;
}

/** Marcus greeting the reader. Tapped, he blinks, changes his look, and asks something worth writing about. */
export function MarcusWelcome({ books, reader }: { books: Book[]; reader: Reader }) {
  const { hello, line } = greeting(books, reader, useNow());
  const [taps, setTaps] = useState(0);
  const aside = taps ? ASIDES[(taps - 1) % ASIDES.length] : undefined;
  const still = useReducedMotion();
  const idle = useSharedValue(0);
  const wink = useSharedValue(0);
  const hop = useSharedValue(0);
  const tilt = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    idle.set(withRepeat(withSequence(withDelay(4200, withTiming(1, { duration: 1 })), withDelay(130, withTiming(0, { duration: 1 }))), -1));
    return () => cancelAnimation(idle);
  }, [still, idle]);

  const poke = () => {
    tapHaptic();
    setTaps(taps + 1);
    if (still) return;
    const side = taps % 2 ? -1 : 1;
    // The blink hides the change of face.
    wink.set(withSequence(withTiming(1, { duration: 1 }), withDelay(140, withTiming(0, { duration: 1 }))));
    hop.set(withSequence(withTiming(-5, { duration: 120, easing: Easing.bezier(0.2, 0.8, 0.4, 1) }), withSpring(0, { stiffness: 380, damping: 11, mass: 0.6 })));
    tilt.set(withSequence(withTiming(7 * side, { duration: 130 }), withSpring(0, { stiffness: 220, damping: 8, mass: 0.6 })));
  };

  const lids = useAnimatedStyle(() => ({ opacity: Math.max(idle.get(), wink.get()) }));
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: hop.get() }, { rotate: `${tilt.get()}deg` }] }));

  return (
    <Pressable onPress={poke} accessibilityRole="button" accessibilityLabel="Marcus" accessibilityHint="Asks you something to write about" style={styles.row}>
      <View style={styles.face}>
        <Animated.View style={[styles.marcus, body]}>
          <SvgXml xml={MARCUS[aside?.look ?? 'glad']} width={WIDTH} height={HEIGHT} />
          <Animated.View style={[StyleSheet.absoluteFill, lids]}>
            <SvgXml xml={MARCUS.shut} width={WIDTH} height={HEIGHT} />
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.View key={taps} entering={FadeIn.duration(260)} accessibilityLiveRegion="polite" style={styles.words}>
        {!aside && (
          <Text accessibilityRole="header" style={styles.hello}>
            {hello}
          </Text>
        )}
        <Text style={aside ? styles.aside : styles.line}>{aside?.text ?? line}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Tall enough for two lines, so nothing below moves when he speaks.
  row: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 640, minHeight: 72, alignSelf: 'center', paddingHorizontal: 20, gap: 14 },
  face: { width: FACE, height: FACE, borderRadius: FACE / 2, overflow: 'hidden', backgroundColor: '#1B2A5E' },
  marcus: { position: 'absolute', left: (FACE - WIDTH) / 2, top: 1, width: WIDTH, height: HEIGHT, transformOrigin: '50% 90%' },
  words: { flex: 1 },
  hello: { fontFamily: fonts.serifDisplay, fontSize: 19, lineHeight: 25, color: ink },
  line: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: muted },
  aside: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 22, color: ink },
});
