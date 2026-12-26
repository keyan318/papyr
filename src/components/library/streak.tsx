import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { fonts, ink, muted, sheet } from '@/lib/colors';
import { useBooks, useBooksLoaded, useReader } from '@/lib/store';
import { streakOf, writtenTimes } from '@/lib/streak';

// Lucide's flame (https://lucide.dev), ISC License.
const FLAME = 'M12 3q1 4 4 6.500t3 5.500a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.500-3-1.500-5q0-2 2.500-4';

/** Lit for a day that was written on, and only an outline otherwise. `plain` leaves the outline off, so a number can be read on it. */
export function Flame({ size, lit, plain }: { size: number; lit: boolean; plain?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={lit ? '#EDB02E' : 'none'} stroke={plain ? 'none' : lit ? '#A85A0A' : muted} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d={FLAME} />
    </Svg>
  );
}

/** What day it is, noticed when it changes with the app left open. */
function useToday() {
  const [today, setToday] = useState(() => new Date().toDateString());
  useEffect(() => {
    const timer = setInterval(() => setToday(new Date().toDateString()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return new Date(today);
}

/** How many days in a row they've written. The flame is lit once they've written today. */
export function Streak({ small }: { small?: boolean }) {
  const books = useBooks();
  const loaded = useBooksLoaded();
  const reader = useReader();
  const now = useToday();
  if (!loaded) return null;
  const { days, today } = streakOf(writtenTimes(books, reader), now);
  const length = `${days} ${days === 1 ? 'day' : 'days'}`;
  const next = today ? 'You wrote today.' : days ? 'Write today to keep it going.' : 'Write today to start one.';
  return (
    <Pressable onPress={() => router.navigate('/profile')} hitSlop={small ? 6 : 0} accessibilityRole="button" accessibilityLabel={`Writing streak: ${length}. ${next}`} accessibilityHint="Shows the days you wrote" style={({ pressed }) => [styles.streak, small && styles.small, pressed && styles.pressed]}>
      <Flame size={small ? 18 : 22} lit={today} />
      <Text style={[styles.days, small && styles.daysSmall]}>{small ? days : length}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  streak: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, borderRadius: 25, paddingLeft: 16, paddingRight: 20, backgroundColor: sheet },
  small: { gap: 4, minHeight: 32, borderRadius: 16, paddingLeft: 9, paddingRight: 12 },
  days: { fontFamily: fonts.sansBold, fontSize: 16, color: ink, fontVariant: ['tabular-nums'] },
  daysSmall: { fontSize: 15 },
  pressed: { opacity: 0.7 },
});
