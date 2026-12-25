import { router } from 'expo-router';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ink, rule } from '@/lib/colors';
import { tapFeedback } from '@/lib/sounds';

const SPRING = { stiffness: 420, damping: 22, mass: 0.7 };

/** A small blank journal with a plus on it, for making a new one. Its cover lifts under the finger, and a little under the mouse. */
export function NewJournal({ width = 54, style }: { width?: number; style?: StyleProp<ViewStyle> }) {
  const lift = useSharedValue(0);
  const to = (amount: number) => () => lift.set(withSpring(amount, SPRING));
  const lifted = useAnimatedStyle(() => ({
    transform: [{ perspective: 400 }, { translateY: lift.get() * -5 }, { rotateY: `${lift.get() * -22}deg` }],
  }));
  const plus = width * 0.48;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New journal"
      onHoverIn={to(0.5)}
      onHoverOut={to(0)}
      onPressIn={to(1)}
      onPressOut={to(0)}
      onPress={() => {
        tapFeedback('create');
        router.push('/new');
      }}
      style={style}>
      <Animated.View style={[styles.journal, { width, height: (width * 4) / 3 }, lifted]}>
        <View style={styles.pages} />
        <View style={styles.board}>
          <View style={styles.hinge} />
          <Svg width={plus} height={plus} viewBox="0 0 26 26" stroke={ink} strokeWidth={2.8} strokeLinecap="round">
            <Path d="M13 5v16M5 13h16" />
          </Svg>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  journal: { transformOrigin: 'left' },
  pages: { position: 'absolute', left: 3, right: -3, top: 2, bottom: -1, backgroundColor: '#E9EDF2', borderRadius: 3, borderWidth: 1, borderColor: rule },
  board: { flex: 1, backgroundColor: '#EDB02E', borderRadius: 4, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, alignItems: 'center', justifyContent: 'center', paddingLeft: 7, overflow: 'hidden' },
  hinge: { position: 'absolute', left: 6, top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(30,42,86,0.28)' },
});
