import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';

import { useChime } from '@/components/onboarding/feel';
import { CREAM } from '@/components/onboarding/leaf-opening';
import { fonts } from '@/lib/colors';

const FROM = 'Paper';
const TO = 'Papyr';
const REST = ['has', 'more', 'patience', 'than', 'people.”'];
/** Long enough to read the line as it was written before the word turns. */
const READ = 2200;
const TURN = 1100;
/** The part of the turn one letter takes. The letters share out the rest as a stagger. */
const PART = 0.56;
const GOLD = '#EDB63C';

/** One letter with another on its back, turning over like a page. */
function Letter({ from, to, place, turn, still }: { from: string; to: string; place: number; turn: SharedValue<number>; still: boolean }) {
  const start = (place / (FROM.length - 1)) * (1 - PART);
  const over = (t: number) => {
    'worklet';
    const p = Math.min(1, Math.max(0, (t - start) / PART));
    return p * p * (3 - 2 * p);
  };
  const front = useAnimatedStyle(() => {
    if (still) return { opacity: 1 - turn.get() };
    const p = over(turn.get());
    return { opacity: p < 0.5 ? 1 : 0, transform: [{ perspective: 220 }, { rotateX: `${interpolate(p, [0, 0.5, 1], [0, -90, -90])}deg` }] };
  });
  const back = useAnimatedStyle(() => {
    if (still) return { opacity: turn.get() };
    const p = over(turn.get());
    return { opacity: p < 0.5 ? 0 : 1, transform: [{ perspective: 220 }, { rotateX: `${interpolate(p, [0, 0.5, 1], [90, 90, 0])}deg` }] };
  });
  return (
    <View>
      <Animated.Text style={[styles.type, front]}>{from}</Animated.Text>
      {/* Wider than the letter in front, so a wide one isn't cut off. */}
      <Animated.Text style={[styles.type, styles.back, back]}>{to}</Animated.Text>
    </View>
  );
}

/** The line on the first screen. Its first word turns into the app's name, and turns again when tapped. */
export function PaperQuote() {
  const still = useReducedMotion();
  const chime = useChime();
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withDelay(READ, withTiming(1, { duration: TURN, easing: Easing.linear })));
    return () => cancelAnimation(turn);
  }, [turn]);
  const again = () => {
    chime('press');
    turn.set(withTiming(turn.get() > 0.5 ? 0 : 1, { duration: TURN, easing: Easing.linear }));
  };
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="“Paper has more patience than people.”" style={styles.line}>
      <Pressable onPress={again} hitSlop={10} tabIndex={-1} style={styles.word}>
        <Text style={styles.type}>“</Text>
        {[...FROM].map((from, i) => (
          <Letter key={i} from={from} to={TO[i]} place={i} turn={turn} still={still} />
        ))}
      </Pressable>
      {REST.map((word) => (
        <Text key={word} style={styles.type}>
          {word}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 6, maxWidth: 290, alignSelf: 'center', marginBottom: 6 },
  word: { flexDirection: 'row' },
  type: { fontFamily: fonts.serifDisplay, fontSize: 24, lineHeight: 30, color: CREAM },
  back: { position: 'absolute', top: 0, left: -8, right: -8, textAlign: 'center', color: GOLD },
});
