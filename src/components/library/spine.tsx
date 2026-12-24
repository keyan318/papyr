import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { BookCover } from '@/components/library/book-cover';
import { fonts } from '@/lib/colors';
import { lookOf } from '@/lib/covers';
import { isBlank, pageCount, type Book } from '@/lib/model';

export const TALLEST = 216;

/** The same book always gets the same height; more written pages make it thicker.
 * Books with long names are taller, so the name fits down the spine. */
export function spineSize(book: Book) {
  let h = 0;
  for (const c of book.id) h = (h * 31 + c.charCodeAt(0)) % 997;
  const pages = book.pages.filter((p) => !isBlank(p)).length;
  return { width: 42 + Math.min(pages * 2, 34), height: Math.min(Math.max(172 + (h % 5) * 9, book.title.length * (book.title.length > 16 ? 8.4 : 9.6) + 50), TALLEST) };
}

type Props = { book: Book; out: boolean; onPull: () => void; onOpen: () => void; onOrganize: () => void };

/** A book standing on a shelf. The first tap turns it to face you; the next one opens it. */
export function Spine({ book, out, onPull, onOpen, onOrganize }: Props) {
  const { width, height } = spineSize(book);
  const { cloth, ink } = lookOf(book);
  if (out) {
    return (
      <Animated.View key="out" layout={LinearTransition.duration(260)} entering={FadeIn.duration(180)} style={styles.out}>
        <Pressable onPress={onOpen} onLongPress={onOrganize} accessibilityRole="button" accessibilityLabel={`Open ${book.title}`} accessibilityHint="Hold to move or delete">
          <BookCover book={book} width={TALLEST / 1.45} note={pageCount(book)} />
        </Pressable>
        <Pressable onPress={onOrganize} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Organise ${book.title}`} style={styles.more}>
          <View style={[styles.tab, { backgroundColor: cloth }]} />
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.dot, { backgroundColor: ink }]} />
          ))}
        </Pressable>
      </Animated.View>
    );
  }
  return (
    <Animated.View key="in" layout={LinearTransition.duration(260)}>
      <Pressable onPress={onPull} onLongPress={onOrganize} accessibilityRole="button" accessibilityLabel={book.title} accessibilityHint="Turns the journal to face you" style={({ pressed }) => [styles.spine, { width, height, backgroundColor: cloth }, pressed && styles.pressed]}>
        <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.04)', 'rgba(0,0,0,0.2)']} locations={[0, 0.35, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.band, { borderColor: ink, top: 10 }]} />
        <View style={[styles.turned, { width: height - 50, left: (width - (height - 50)) / 2 }]}>
          <Text style={[styles.title, { color: ink }, book.title.length > 16 && styles.long]} numberOfLines={1}>
            {book.title}
          </Text>
        </View>
        <View style={[styles.band, { borderColor: ink, bottom: 10 }]} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  out: { marginHorizontal: 10 },
  more: { position: 'absolute', right: 6, bottom: 8, width: 40, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  tab: { position: 'absolute', width: 32, height: 20, borderRadius: 10 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  spine: { borderTopLeftRadius: 4, borderTopRightRadius: 4, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, overflow: 'hidden', justifyContent: 'center' },
  pressed: { transform: [{ translateY: -6 }] },
  band: { position: 'absolute', left: 0, right: 0, height: 9, borderTopWidth: 1.5, borderBottomWidth: 1.5, opacity: 0.65 },
  turned: { position: 'absolute', transform: [{ rotate: '90deg' }] },
  title: { fontFamily: fonts.serifDisplay, fontSize: 16, lineHeight: 22 },
  long: { fontSize: 13.5 },
});
