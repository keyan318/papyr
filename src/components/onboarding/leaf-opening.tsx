import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { LEAVES, STALK } from '@/lib/papyr-mark';

export const NAVY = '#1B2A5E';
export const CREAM = '#F4F1E8';
/** Matches `imageWidth` for the splash screen in app.json, so the stalk doesn't jump at launch. */
export const MARK = 200;
const OPEN = 1100;
const STAGGER = 70;
/** How far apart the leaves stand, in degrees. */
const SPREAD = 24;

/** How long the leaves take to open. */
export const OPENING = OPEN + STAGGER * 3;

export function Mark({ size, color = CREAM }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Path d={LEAVES.join('') + STALK} fill={color} />
    </Svg>
  );
}

type Look = { size: number; color: string };

/** One leaf. They start folded together above the stalk, then fan out from its tip. */
function Leaf({ d, place, open, size, color }: Look & { d: string; place: number; open: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const o = open.get();
    return { opacity: Math.min(1, o * 3), transform: [{ rotate: `${-place * SPREAD * (1 - o)}deg` }, { scale: 0.25 + 0.75 * o }] };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.leaf, style]}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Path d={d} fill={color} />
      </Svg>
    </Animated.View>
  );
}

function Stalk({ size, color }: Look) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Path d={STALK} fill={color} />
    </Svg>
  );
}

/** Opens by the clock, the middle leaf leading. */
function TimedLeaf({ delay, still, ...leaf }: Look & { d: string; place: number; delay: number; still: boolean }) {
  const { place } = leaf;
  const open = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    open.set(withDelay(delay + Math.abs(place) * STAGGER, withTiming(1, { duration: OPEN, easing: Easing.bezier(0.22, 1.12, 0.36, 1) })));
    return () => cancelAnimation(open);
  }, [open, place, delay, still]);
  return <Leaf {...leaf} open={open} />;
}

/** Papyr's opening picture: the stem opening once, leaf by leaf. */
export function LeafOpening({ delay = 0, size = MARK, color = CREAM, label = 'Opening Papyr' }: { delay?: number; size?: number; color?: string; label?: string }) {
  const still = useReducedMotion();
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <Stalk size={size} color={color} />
      {LEAVES.map((d, i) => (
        <TimedLeaf key={d} d={d} place={i - 3} delay={delay} still={still} size={size} color={color} />
      ))}
    </View>
  );
}

/** Each pair of leaves takes its own stretch of the loading: the middle from 0 to 40%, the outermost from 60 to 100%. */
const TURN = 0.2;
const STRETCH = 0.4;

function LoadedLeaf({ progress, ...leaf }: Look & { d: string; place: number; progress: SharedValue<number> }) {
  const { place } = leaf;
  const open = useDerivedValue(() => Math.min(1, Math.max(0, (progress.get() - Math.abs(place) * TURN) / STRETCH)));
  return <Leaf {...leaf} open={open} />;
}

/** The stem, open as far as `progress` (0 to 1) says. */
export function LeafProgress({ progress, size, color }: Look & { progress: SharedValue<number> }) {
  return (
    <View style={{ width: size, height: size }}>
      <Stalk size={size} color={color} />
      {LEAVES.map((d, i) => (
        <LoadedLeaf key={d} d={d} place={i - 3} progress={progress} size={size} color={color} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Where the leaves meet the stalk.
  leaf: { transformOrigin: '50% 56%' },
});
