import { router } from 'expo-router';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps, ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { HomeIcon, ProfileIcon, ShelfIcon } from '@/components/library/tab-icons';
import { fonts, ink, muted, rule, sheet } from '@/lib/colors';
import { tapFeedback, type SoundName } from '@/lib/sounds';

const SPRING = { stiffness: 420, damping: 22, mass: 0.7 };

/** Gives a little under the finger. */
function usePress(depth: number) {
  const pressed = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.get() * depth }] }));
  return { style, onPressIn: () => pressed.set(withSpring(1, SPRING)), onPressOut: () => pressed.set(withSpring(0, SPRING)) };
}

type TabProps = Omit<TabTriggerSlotProps, 'ref'> & { ref?: ComponentProps<typeof Pressable>['ref']; label: string; icon: ComponentType<{ on: boolean }>; sound: SoundName };

function Tab({ label, icon: Icon, sound, isFocused = false, onPress, ref, ...props }: TabProps) {
  const { style, ...press } = usePress(0.12);
  return (
    <Pressable
      {...props}
      {...press}
      ref={ref}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      onPress={(e) => {
        tapFeedback(sound);
        onPress?.(e);
      }}
      style={styles.tab}>
      <Animated.View style={style}>
        <Icon on={isFocused} />
      </Animated.View>
      <Text style={[styles.label, isFocused && styles.labelOn]}>{label}</Text>
    </Pressable>
  );
}

/** A small blank journal standing on the bar; its cover lifts under the finger. */
function NewJournal() {
  const pressed = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ perspective: 400 }, { translateY: pressed.get() * -5 }, { rotateY: `${pressed.get() * -22}deg` }],
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New journal"
      onPressIn={() => pressed.set(withSpring(1, SPRING))}
      onPressOut={() => pressed.set(withSpring(0, SPRING))}
      onPress={() => {
        tapFeedback('create');
        router.push('/new');
      }}
      style={styles.create}>
      <Animated.View style={[styles.journal, style]}>
        <View style={styles.pages} />
        <View style={styles.board}>
          <View style={styles.hinge} />
          <Svg width={26} height={26} viewBox="0 0 26 26" stroke={ink} strokeWidth={2.8} strokeLinecap="round">
            <Path d="M13 5v16M5 13h16" />
          </Svg>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Home on the left, a new journal in the middle, then the shelf, with the profile last on the right. */
export function TabBar() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom - 8, 6) }]}>
      <View style={styles.row}>
        <View style={styles.side}>
          <TabTrigger name="home" asChild>
            <Tab label="Home" icon={HomeIcon} sound="home" />
          </TabTrigger>
        </View>
        <NewJournal />
        <View style={styles.side}>
          <TabTrigger name="shelf" asChild>
            <Tab label="Shelf" icon={ShelfIcon} sound="shelf" />
          </TabTrigger>
          <TabTrigger name="profile" asChild>
            <Tab label="Profile" icon={ProfileIcon} sound="profile" />
          </TabTrigger>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: sheet, borderTopWidth: StyleSheet.hairlineWidth, borderColor: rule, paddingTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 560, alignSelf: 'center' },
  // Equal sides keep the journal in the exact middle.
  side: { flex: 1, flexDirection: 'row' },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontFamily: fonts.sansMedium, fontSize: 12, color: muted },
  labelOn: { fontFamily: fonts.sansBold, color: ink },
  create: { width: 76, alignItems: 'center', marginTop: -30, paddingBottom: 6 },
  journal: { width: 54, height: 72, transformOrigin: 'left' },
  pages: { position: 'absolute', left: 3, right: -3, top: 2, bottom: -1, backgroundColor: '#E9EDF2', borderRadius: 3, borderWidth: 1, borderColor: rule },
  board: { flex: 1, backgroundColor: '#EDB02E', borderRadius: 4, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, alignItems: 'center', justifyContent: 'center', paddingLeft: 7, overflow: 'hidden' },
  hinge: { position: 'absolute', left: 6, top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(30,42,86,0.28)' },
});
