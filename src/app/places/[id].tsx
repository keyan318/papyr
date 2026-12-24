import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookCover } from '@/components/library/book-cover';
import { PICTURES } from '@/components/library/place-card';
import { Body, Button, Heading } from '@/components/library/ui';
import { useAmbience } from '@/lib/ambience';
import { fonts, ink, paper } from '@/lib/colors';
import { placeById } from '@/lib/places';
import { takeBook, useBooks } from '@/lib/store';

const COVER = 96;

/** Somewhere to write: the view, and the journals you could bring. */
export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const place = placeById(id);
  const books = useBooks();
  const insets = useSafeAreaInsets();
  useAmbience(place?.id);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const bring = (bookId: string) => {
    takeBook(bookId, id);
    router.replace({ pathname: '/book/[id]', params: { id: bookId } });
  };

  if (!place) {
    return (
      <View style={[styles.screen, styles.missing]}>
        <Body>There’s nowhere here by that name.</Body>
        <Button label="Go back" onPress={leave} />
      </View>
    );
  }
  return (
    <View style={[styles.screen, { backgroundColor: place.sky }]}>
      <StatusBar style={place.dark ? 'light' : 'dark'} />
      <Image source={PICTURES[place.id]} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} accessible={false} />
      <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
        <View style={[styles.slip, { backgroundColor: place.sheet }]}>
          <Button kind="quiet" label="Back" onPress={leave} />
        </View>
      </View>
      <View style={[styles.panel, { backgroundColor: place.sheet, paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.words}>
          <Heading>{place.name}</Heading>
          <Body>{place.line}</Body>
          <Text style={styles.ask}>{books.length ? 'Which journal will you bring?' : 'Make a journal to bring here.'}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {books.map((b) => (
            <Pressable key={b.id} onPress={() => bring(b.id)} accessibilityRole="button" accessibilityLabel={`Write ${b.title} here`} style={({ pressed }) => pressed && styles.pressed}>
              <BookCover book={b} width={COVER} />
            </Pressable>
          ))}
          <Pressable onPress={() => router.replace({ pathname: '/new', params: { place: place.id } })} accessibilityRole="button" style={({ pressed }) => [styles.fresh, pressed && styles.pressed]}>
            <Text style={styles.freshText}>New journal</Text>
          </Pressable>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper, justifyContent: 'space-between' },
  missing: { alignItems: 'center', justifyContent: 'center', gap: 16 },
  bar: { flexDirection: 'row', paddingHorizontal: 12 },
  slip: { borderRadius: 24 },
  panel: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 24 },
  words: { paddingHorizontal: 20, gap: 4, width: '100%', maxWidth: 640, alignSelf: 'center' },
  ask: { fontFamily: fonts.sansBold, fontSize: 16, color: ink, marginTop: 16 },
  row: { paddingHorizontal: 20, paddingTop: 12, gap: 16, alignItems: 'flex-end' },
  pressed: { opacity: 0.8 },
  fresh: { width: COVER, height: COVER * 1.45, borderWidth: 2, borderStyle: 'dashed', borderColor: ink, borderRadius: 5, alignItems: 'center', justifyContent: 'center', padding: 8 },
  freshText: { fontFamily: fonts.sansBold, fontSize: 15, color: ink, textAlign: 'center' },
});
