import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Ledge } from '@/components/library/ledge';
import { Spine, TALLEST } from '@/components/library/spine';
import { Body, Button, Heading } from '@/components/library/ui';
import { fonts, ink, muted, paper, sheet } from '@/lib/colors';
import type { Book } from '@/lib/model';
import { useBooks, useBooksLoaded, useShelves } from '@/lib/store';

const count = (n: number) => (n === 1 ? '1 journal' : `${n} journals`);

/** One bay of the bookcase: books on a ledge, with a name card slotted into its front edge. */
function Bay({ name, books, level, onEdit }: { name: string; books: Book[]; level: number; onEdit?: () => void }) {
  const [out, setOut] = useState<string | null>(null);
  // Higher bays are drawn over lower ones, so each ledge shades the bay beneath it.
  return (
    <View style={{ zIndex: 100 - level }}>
      <LinearGradient colors={['#B7C7D5', '#C6D4DF']} style={styles.back}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.books}>
          {books.map((b) => (
            <Spine
              key={b.id}
              book={b}
              out={out === b.id}
              onPull={() => setOut(b.id)}
              onOpen={() => router.push({ pathname: '/book/[id]', params: { id: b.id } })}
              onOrganize={() => router.push({ pathname: '/organize/[id]', params: { id: b.id } })}
            />
          ))}
          {books.length === 0 && (
            <Pressable onPress={onEdit} accessibilityRole="button" style={styles.empty}>
              <Text style={styles.emptyText}>Nothing on this shelf yet.</Text>
              <Text style={styles.emptyLink}>Choose journals</Text>
            </Pressable>
          )}
        </ScrollView>
      </LinearGradient>
      <Ledge>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.count}>{count(books.length)}</Text>
        </View>
        {onEdit && (
          <Pressable onPress={onEdit} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Edit ${name}`} style={styles.edit}>
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        )}
      </Ledge>
    </View>
  );
}

export default function ShelfScreen() {
  const books = useBooks();
  const shelves = useShelves();
  const loaded = useBooksLoaded();
  const loose = books.filter((b) => !shelves.some((s) => s.id === b.shelfId));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: 8, paddingBottom: 48 }}>
      <View style={styles.head}>
        <Heading>Shelves</Heading>
        <Button label="New shelf" onPress={() => router.push({ pathname: '/shelves/[id]', params: { id: 'new' } })} />
      </View>
      {loaded && shelves.length === 0 && (
        <View style={styles.intro}>
          <Body>Give each subject its own shelf, like travel, family or recipes, and stand the journals that belong there on it.</Body>
        </View>
      )}
      <View style={styles.case}>
        {shelves.map((s, i) => (
          <Bay key={s.id} level={i} name={s.name} books={books.filter((b) => b.shelfId === s.id)} onEdit={() => router.push({ pathname: '/shelves/[id]', params: { id: s.id } })} />
        ))}
        {loose.length > 0 && <Bay name={shelves.length ? 'Not on a shelf yet' : 'All journals'} books={loose} level={shelves.length} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  head: { paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  intro: { paddingHorizontal: 20, paddingTop: 10 },
  case: { marginTop: 36 },
  back: { marginTop: -18 },
  books: { height: TALLEST + 40, minWidth: '100%', paddingHorizontal: 20, alignItems: 'flex-end', gap: 3 },
  empty: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 4 },
  emptyText: { fontFamily: fonts.sans, fontSize: 16, color: muted },
  emptyLink: { fontFamily: fonts.sansBold, fontSize: 16, color: ink, textDecorationLine: 'underline' },
  card: { flexShrink: 1, flexDirection: 'row', alignItems: 'baseline', gap: 10, backgroundColor: sheet, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 2 },
  name: { flexShrink: 1, fontFamily: fonts.serifDisplay, fontSize: 16, lineHeight: 22, color: ink },
  count: { fontFamily: fonts.sans, fontSize: 13, color: muted },
  edit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  editText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#FFFFFF' },
});
