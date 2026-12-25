import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps, ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NewJournal } from '@/components/library/new-journal';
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
        <NewJournal style={styles.create} />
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
});
