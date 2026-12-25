import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookCover } from '@/components/library/book-cover';
import { Body, Button, Chip, Field, Heading, Subhead } from '@/components/library/ui';
import { fonts, ink, muted, paper, rule } from '@/lib/colors';
import { Alert } from '@/lib/device';
import { TOPICS } from '@/lib/guided';
import { deleteShelf, saveShelf, useBooks, useShelves } from '@/lib/store';

const IDEAS = [...TOPICS, 'Travel', 'Family', 'Recipes', 'Ideas', 'Dreams', 'Study', 'Garden', 'Faith'];

/** Makes a shelf (`/shelves/new`) or edits one: its name, and which books stand on it. */
export default function EditShelfScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const shelves = useShelves();
  const books = useBooks();
  const insets = useSafeAreaInsets();
  const shelf = shelves.find((s) => s.id === id);
  const [name, setName] = useState(shelf?.name ?? '');
  const [picked, setPicked] = useState(() => (shelf ? books.filter((b) => b.shelfId === shelf.id).map((b) => b.id) : []));

  const toggle = (bookId: string) => setPicked((p) => (p.includes(bookId) ? p.filter((x) => x !== bookId) : [...p, bookId]));
  const save = () => {
    saveShelf(shelf?.id ?? null, name.trim(), picked);
    router.back();
  };
  const takeDown = () =>
    Alert.alert(`Take down “${shelf?.name}”?`, 'Its journals are kept. You’ll find them under “Not on a shelf yet”.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Take down shelf',
        style: 'destructive',
        onPress: () => {
          deleteShelf(id);
          router.back();
        },
      },
    ]);
  const unused = IDEAS.filter((i) => !shelves.some((s) => s.name.toLowerCase() === i.toLowerCase()));

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
        <Button kind="quiet" label="Cancel" onPress={() => router.back()} />
        <Button label={shelf ? 'Save shelf' : 'Create shelf'} disabled={!name.trim()} onPress={save} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Heading>{shelf ? 'Edit shelf' : 'New shelf'}</Heading>
        <Field value={name} onChangeText={setName} placeholder="What is this shelf about?" accessibilityLabel="Shelf name" maxLength={40} returnKeyType="done" autoCapitalize="sentences" />
        {!shelf && (
          <View style={styles.chips}>
            {unused.map((i) => (
              <Chip key={i} label={i} on={name === i} onPress={() => setName(i)} />
            ))}
          </View>
        )}
        <Subhead>Journals on this shelf</Subhead>
        {books.length === 0 && <Body>You haven’t made any journals yet. You can add them to this shelf later.</Body>}
        <View>
          {books.map((b) => {
            const on = picked.includes(b.id);
            const elsewhere = shelves.find((s) => s.id === b.shelfId && s.id !== shelf?.id);
            return (
              <Pressable key={b.id} onPress={() => toggle(b.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={b.title} style={styles.book}>
                <BookCover book={b} width={34} />
                <View style={styles.about}>
                  <Text style={styles.title} numberOfLines={1}>
                    {b.title}
                  </Text>
                  {elsewhere && <Text style={styles.where}>{on ? `Moves here from ${elsewhere.name}` : `On ${elsewhere.name}`}</Text>}
                </View>
                <View style={[styles.box, on && styles.boxOn]}>{on && <Text style={styles.tick}>✓</Text>}</View>
              </Pressable>
            );
          })}
        </View>
        {shelf && <Button kind="danger" label="Take down shelf" onPress={takeDown} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 20, paddingBottom: 8 },
  content: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  book: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: rule },
  about: { flex: 1 },
  title: { fontFamily: fonts.serifDisplay, fontSize: 17, lineHeight: 24, color: ink },
  where: { fontFamily: fonts.sans, fontSize: 14, color: muted },
  box: { width: 26, height: 26, borderRadius: 4, borderWidth: 2, borderColor: ink, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: ink },
  tick: { color: '#fff', fontSize: 15, lineHeight: 20, fontWeight: '700' },
});
