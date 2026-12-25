import { Image } from 'expo-image';
import { router, usePathname, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ComponentType, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NewJournal } from '@/components/library/new-journal';
import { GuideIcon, HomeIcon, MenuIcon, ProfileIcon, SettingsIcon, ShelfIcon, type IconProps } from '@/components/library/tab-icons';
import { CREAM, Mark, NAVY } from '@/components/onboarding/leaf-opening';
import { fonts, ink, paper } from '@/lib/colors';
import { tapFeedback, type SoundName } from '@/lib/sounds';
import { updateReader, useBooks, useFirstVisit } from '@/lib/store';
import { FRAME, useWide } from '@/lib/wide';

const GOLD = '#EDB02E';
type State = { pressed: boolean; hovered?: boolean };

/** In a browser, resting the mouse on something without words says what it is. */
const hint = (words: string) => (el: unknown) => {
  if (Platform.OS === 'web' && el) (el as HTMLElement).title = words;
};

type ItemProps = { label: string; to: Href & string; icon: ComponentType<IconProps>; sound: SoundName; count?: number; /** Only the icon. */ slim: boolean };

function Item({ label, to, icon: Icon, sound, count, slim }: ItemProps) {
  const at = usePathname();
  const on = to === '/' ? at === '/' : at.startsWith(to);
  const go = () => {
    tapFeedback(sound);
    if (at === to) return;
    // The guided journals stand on top of the tabs, so leaving them is going back down.
    if (at.startsWith('/guided')) router.dismissTo(to);
    else router.navigate(to);
  };
  return (
    <Pressable ref={hint(slim ? label : '')} onPress={go} accessibilityRole="link" accessibilityLabel={count ? `${label}, ${count}` : label} aria-current={on ? 'page' : undefined} style={({ pressed, hovered }: State) => [styles.item, slim && styles.itemSlim, (hovered || pressed) && styles.near, on && styles.on]}>
      <Icon on={on} color={on ? ink : '#D5DBEE'} />
      {!slim && (
        <Text numberOfLines={1} style={[styles.label, on && styles.labelOn]}>
          {label}
        </Text>
      )}
      {!!count && (
        <View style={[styles.badge, slim && styles.badgeSlim]}>
          <Text style={[styles.count, slim && styles.countSlim]}>{count}</Text>
        </View>
      )}
    </Pressable>
  );
}

function Menu({ width, slim }: { width: number; slim: boolean }) {
  const insets = useSafeAreaInsets();
  const made = useBooks().length;
  const across = useSharedValue(width);
  useEffect(() => across.set(withTiming(width, { duration: 220, easing: Easing.out(Easing.cubic) })), [across, width]);
  const sliding = useAnimatedStyle(() => ({ width: across.get() }));
  const fold = slim ? 'Open menu' : 'Close menu';
  return (
    <Animated.View style={[styles.clip, sliding]}>
      <ScrollView role="navigation" style={[styles.menu, { width }]} contentContainerStyle={[styles.column, { paddingTop: insets.top + 26, paddingBottom: insets.bottom + 18 }]}>
        <StatusBar style="light" />
        <View style={[styles.head, slim && styles.headSlim]}>
          <View style={styles.logo} accessible accessibilityRole="image" accessibilityLabel="Papyr">
            <Mark size={36} />
            {!slim && <Image source={require('@/assets/images/papyr-wordmark.png')} contentFit="contain" style={styles.name} />}
          </View>
          <Pressable
            ref={hint(fold)}
            onPress={() => {
              tapFeedback('home');
              updateReader({ slimMenu: !slim });
            }}
            accessibilityRole="button"
            accessibilityLabel={fold}
            aria-expanded={!slim}
            style={({ pressed, hovered }: State) => [styles.fold, (hovered || pressed) && styles.near]}>
            <MenuIcon color="#D5DBEE" />
          </Pressable>
        </View>
        <Item label="Home" to="/" icon={HomeIcon} sound="home" slim={slim} />
        <Item label="Shelf" to="/shelf" icon={ShelfIcon} sound="shelf" count={made} slim={slim} />
        <Item label="Guided journals" to="/guided" icon={GuideIcon} sound="shelf" slim={slim} />
        <Item label="Profile" to="/profile" icon={ProfileIcon} sound="profile" slim={slim} />
        <Item label="Settings" to="/settings" icon={SettingsIcon} sound="profile" slim={slim} />
        <View style={styles.space} />
        <NewJournal width={slim ? 44 : 84} style={styles.create} />
      </ScrollView>
    </Animated.View>
  );
}

/** The library's own pages. Everything else, like an open book, has the whole window. */
const hasMenu = (path: string) => ['/', '/shelf', '/profile', '/settings'].includes(path) || path.startsWith('/guided');

/** On anything larger than a phone, the menu down the left with the page set into it. The tree stays the same at every size, so nothing is lost when a window is resized. */
export function Frame({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { wide, slim, side } = useWide();
  const first = useFirstVisit();
  const path = usePathname();
  const framed = wide && hasMenu(path) && !first;
  return (
    <View style={styles.frame}>
      {framed && <Menu width={side} slim={slim} />}
      <View key="page" style={[styles.page, framed && { marginTop: insets.top + FRAME, marginRight: FRAME, marginBottom: FRAME, borderRadius: 26 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, flexDirection: 'row', backgroundColor: NAVY },
  page: { flex: 1, minWidth: 0, overflow: 'hidden', backgroundColor: paper },
  clip: { overflow: 'hidden', flexShrink: 0 },
  menu: { flexGrow: 1, flexShrink: 1 },
  column: { flexGrow: 1, paddingHorizontal: 14, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 10, marginBottom: 26 },
  headSlim: { flexDirection: 'column', paddingLeft: 0, gap: 14, marginBottom: 10 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fold: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  // The picture has empty room above the letters.
  name: { width: 96, height: 38, marginTop: -7 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingLeft: 14, paddingRight: 12, borderRadius: 25 },
  itemSlim: { paddingLeft: 0, paddingRight: 0, justifyContent: 'center' },
  near: { backgroundColor: '#2A3B77' },
  on: { backgroundColor: '#FBFCFC' },
  label: { flex: 1, fontFamily: fonts.sansMedium, fontSize: 16, color: CREAM },
  labelOn: { fontFamily: fonts.sansBold, color: ink },
  badge: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: GOLD },
  badgeSlim: { position: 'absolute', top: 0, right: 0, minWidth: 20, height: 20, paddingHorizontal: 5 },
  countSlim: { fontSize: 11 },
  count: { fontFamily: fonts.sansBold, fontSize: 13, color: ink },
  space: { flexGrow: 1, minHeight: 24 },
  create: { alignSelf: 'center', marginBottom: 12 },
});
