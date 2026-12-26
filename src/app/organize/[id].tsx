import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookCover } from '@/components/library/book-cover';
import { Body, Button, Chip, Subhead } from '@/components/library/ui';
import { paper } from '@/lib/colors';
import { Alert } from '@/lib/device';
import { unpublishBook } from '@/lib/publish';
import { deleteBook, moveBook, useBook, useShelves } from '@/lib/store';
import { leaveTogether } from '@/lib/together';

/** Where one book stands, and the way to throw it out. */
export default function OrganizeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const shelves = useShelves();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const others = !book?.together ? '' : book.together.mine ? ' If others are writing in it, they can go on, and one of them becomes its owner. To take it offline for everyone, stop writing together first.' : ' The others can go on writing in it.';
  const confirmDelete = () =>
    Alert.alert(`Delete “${book?.title}”?`, `The journal and its photos and videos will be removed${book?.link ? ', and its link will stop working' : ''}.${others} This can’t be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete journal',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          // Once the journal is gone there's no way back to its link, so that comes down first.
          try {
            if (book?.link) await unpublishBook(id, book.link);
          } catch (e) {
            setBusy(false);
            return Alert.alert('The journal wasn’t deleted', `Its link couldn’t be taken down. ${e instanceof Error ? e.message : ''}`);
          }
          try {
            await leaveTogether(id);
          } catch (e) {
            setBusy(false);
            return Alert.alert('The journal wasn’t deleted', e instanceof Error ? e.message : String(e));
          }
          leave();
          deleteBook(id);
        },
      },
    ]);

  return (
    <View style={styles.screen}>
      <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
        <Button label="Done" onPress={leave} />
      </View>
      {book && (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          <BookCover book={book} width={150} />
          <View style={styles.actions}>
            <Button label="Design the cover" onPress={() => router.push({ pathname: '/cover/[id]', params: { id } })} />
            <Button label="Write together" onPress={() => router.push({ pathname: '/together/[id]', params: { id } })} />
            <Button label="Share" onPress={() => router.push({ pathname: '/share/[id]', params: { id } })} />
          </View>
          <View style={styles.group}>
            <Subhead>Which shelf does it belong on?</Subhead>
            {shelves.length === 0 && <Body>You don’t have any shelves yet.</Body>}
            <View style={styles.chips}>
              {shelves.length > 0 && <Chip label="None yet" on={!shelves.some((s) => s.id === book.shelfId)} onPress={() => moveBook(id, undefined)} />}
              {shelves.map((s) => (
                <Chip key={s.id} label={s.name} on={s.id === book.shelfId} onPress={() => moveBook(id, s.id)} />
              ))}
            </View>
            <View style={styles.start}>
              <Button kind="quiet" label="Make a new shelf" onPress={() => router.push({ pathname: '/shelves/[id]', params: { id: 'new' } })} />
            </View>
          </View>
          <Button kind="danger" label={busy ? 'Deleting…' : 'Delete journal'} disabled={busy} onPress={confirmDelete} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { alignItems: 'flex-end', paddingHorizontal: 20, paddingBottom: 8 },
  content: { alignItems: 'center', gap: 28, paddingHorizontal: 20, paddingTop: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  group: { alignSelf: 'stretch', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  start: { alignItems: 'flex-start', marginLeft: -20 },
});
