import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/library/book-cover';
import { Ledge } from '@/components/library/ledge';
import type { Book } from '@/lib/model';

/** The journals someone made themselves, not the guided ones or Marcus's, newest first. */
export const ownBooks = (books: Book[]) => books.filter((b) => !b.guideId).sort((a, b) => b.createdAt - a.createdAt);

/** All of them along one ledge, sliding sideways when there are more than fit. */
export function OwnRow({ books, width, pad = 20, last }: { books: Book[]; width: number; pad?: number; /** On a card of its own. */ last?: boolean }) {
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: pad }]}>
        {books.map((b) => (
          <Pressable
            key={b.id}
            onPress={() => router.push({ pathname: '/book/[id]', params: { id: b.id } })}
            onLongPress={() => router.push({ pathname: '/organize/[id]', params: { id: b.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Open ${b.title}`}
            accessibilityHint="Hold to move or delete">
            <BookCover book={b} width={width} />
          </Pressable>
        ))}
      </ScrollView>
      <Ledge last={last} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingTop: 14, gap: 16, alignItems: 'flex-end' },
});
