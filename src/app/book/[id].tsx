import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import BookDom from '@/components/book/book-dom';
import { FOUND, JournalLoader } from '@/components/library/journal-loader';
import { MediaViewer } from '@/components/media-viewer';
import { useAmbience } from '@/lib/ambience';
import { fonts, ink, paper } from '@/lib/colors';
import { Alert } from '@/lib/device';
import type { Media, Placed } from '@/lib/model';
import { placeById } from '@/lib/places';
import { addMedia, findMedia, loadPreview, savePage, useBook, useBooksLoaded, useReplaced, useShelves } from '@/lib/store';

const web = Platform.OS === 'web';

/** Whether the keyboard is up, from the moment it starts to move where the phone says so. */
function useKeyboardUp() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const when = Platform.OS === 'ios' ? 'Will' : 'Did';
    const subs = [Keyboard.addListener(`keyboard${when}Show`, () => setUp(true)), Keyboard.addListener(`keyboard${when}Hide`, () => setUp(false))];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return up;
}

export default function BookScreen() {
  const { id, page } = useLocalSearchParams<{ id: string; page?: string }>();
  const book = useBook(id);
  const loaded = useBooksLoaded();
  const topic = useShelves().find((s) => s.id === book?.shelfId)?.name;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // In a browser the window itself gets shorter.
  const typing = useKeyboardUp();
  const keyboardUp = web ? height < window.innerHeight - 100 : typing;
  const replaced = useReplaced(id);
  const place = placeById(book?.place);
  const [open, setOpen] = useState<Media | null>(null);
  const [progress, setProgress] = useState(0);
  // A video opened from the page is heard on its own.
  useAmbience(open ? undefined : place?.id);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const pickMedia = async (pageId: string, kind: Media['kind']): Promise<Placed[]> => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Photos access needed', 'Allow access to your photos in Settings to add them.');
      return [];
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === 'photo' ? ['images'] : ['videos'],
      allowsMultipleSelection: true,
      selectionLimit: 0,
      quality: 1,
    });
    if (res.canceled) return [];
    try {
      return await addMedia(id, pageId, res.assets);
    } catch (e) {
      Alert.alert('Could not add that', e instanceof Error ? e.message : String(e));
      return [];
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, web && { flex: undefined, height }, place && { backgroundColor: place.sky }]}>
      {place && <StatusBar style={place.dark ? 'light' : 'dark'} />}
      {book ? (
        <BookDom
          key={`${book.id}-${replaced}`}
          book={book}
          topic={topic}
          openAt={Number(page) || undefined}
          savePage={async (pageId, change) => savePage(book.id, pageId, change)}
          pickMedia={pickMedia}
          loadPreview={(mediaId) => loadPreview(book.id, mediaId)}
          openMedia={async (mediaId) => setOpen(findMedia(book.id, mediaId) ?? null)}
          loadCover={async () => (book.cover?.photo ? loadPreview(book.id, book.cover.photo.id) : '')}
          designCover={async () => router.push({ pathname: '/cover/[id]', params: { id: book.id } })}
          shareBook={async () => router.push({ pathname: '/share/[id]', params: { id: book.id } })}
          choosePlace={async () => router.push({ pathname: '/where/[id]', params: { id: book.id } })}
          screen={{ width, height, top: insets.top, bottom: keyboardUp ? 0 : insets.bottom }}
          close={async () => close()}
          progress={async (amount) => setProgress((p) => Math.max(p, amount))}
          dom={{
            style: [styles.web, place && { backgroundColor: place.sky }],
            scrollEnabled: false,
            bounces: false,
            contentInsetAdjustmentBehavior: 'never',
            hideKeyboardAccessoryView: true,
          }}
        />
      ) : (
        loaded && (
          <View style={styles.missing}>
            <Text style={styles.text}>This journal is no longer on your shelf.</Text>
            <Pressable onPress={close} hitSlop={12}>
              <Text style={styles.link}>Back to your shelf</Text>
            </Pressable>
          </View>
        )
      )}
      {(book || !loaded) && <JournalLoader progress={book ? Math.max(FOUND, progress) : 0} place={place} />}
      <MediaViewer media={open} onClose={() => setOpen(null)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  web: { flex: 1, backgroundColor: paper },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  text: { fontFamily: fonts.sans, color: ink, fontSize: 16 },
  link: { fontFamily: fonts.sansBold, color: ink, fontSize: 16 },
});
