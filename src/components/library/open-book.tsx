import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import BookDom from '@/components/book/book-dom';
import { FOUND, JournalLoader } from '@/components/library/journal-loader';
import { MediaViewer } from '@/components/media-viewer';
import { useAccount } from '@/lib/account';
import { useAmbience } from '@/lib/ambience';
import { fonts, ink, paper } from '@/lib/colors';
import { Alert } from '@/lib/device';
import type { Media, Placed } from '@/lib/model';
import { placeById } from '@/lib/places';
import { addMedia, findMedia, LARGEST, loadPreview, noteWriting, savePage, settleHere, useBook, useBooksLoaded, useReplaced, useSaveState, useShelves } from '@/lib/store';
import { exchange, here, useCompany, useNoRoom, useTogether } from '@/lib/together';

const web = Platform.OS === 'web';

const KEPT = 'Your writing is saved here, and will be sent once you’re back.';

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

type Props = {
  id: string;
  page?: string;
  /** What Back does, if not go back to the library. */
  onClose?: () => void;
};

/** A journal, open to be written in. */
export function OpenBook({ id, page, onClose }: Props) {
  const book = useBook(id);
  const loaded = useBooksLoaded();
  const topic = useShelves().find((s) => s.id === book?.shelfId)?.name;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // In a browser the window itself gets shorter.
  const typing = useKeyboardUp();
  const keyboardUp = web ? height < window.innerHeight - 100 : typing;
  const replaced = useReplaced(id);
  const saveState = useSaveState();
  /** Where they are in it, to go back to if it's drawn afresh. */
  const [spot, setSpot] = useState<{ page: string | null; writing: boolean }>();
  const place = placeById(book?.place);
  const together = book?.together;
  const room = useTogether(book);
  const peers = useCompany(book);
  const noRoom = useNoRoom(book);
  const signedIn = !!useAccount();
  const note = room?.state === 'full' ? 'This journal has grown too long to send. New writing stays only here.' : room?.state !== 'offline' ? (noRoom ? 'There’s no more room online for this journal’s photos and videos. New ones stay only here.' : '') : signedIn ? `You’re offline. ${KEPT}` : `Sign in to keep writing together. ${KEPT}`;
  const [open, setOpen] = useState<Media | null>(null);
  const [progress, setProgress] = useState(0);
  // A video opened from the page is heard on its own.
  useAmbience(open ? undefined : place?.id);

  const close = onClose ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));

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
    if (together && res.assets.some((a) => a.type === 'video' && (a.fileSize ?? 0) > LARGEST)) {
      Alert.alert('That video is too big', 'In a journal you write with others, each video can be up to 50 MB. Choose a shorter one.');
      return [];
    }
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
          // A journal written with others follows what another tab does by itself.
          key={together ? `${book.id}-${together.id}` : `${book.id}-${replaced}`}
          book={book}
          topic={topic}
          openAt={spot ? book.pages.findIndex((p) => p.id === spot.page) + 1 : Number(page) || undefined}
          reading={spot && !spot.writing}
          savePage={async (pageId, change) => savePage(book.id, pageId, change, replaced)}
          turned={async (pageId, writing) => setSpot({ page: pageId, writing })}
          saveState={saveState}
          // If it can't be saved, the check says so.
          saveNow={async () => settleHere().catch(() => {})}
          wrote={async () => noteWriting()}
          pickMedia={pickMedia}
          loadPreview={(mediaId) => loadPreview(book.id, mediaId)}
          openMedia={async (mediaId) => {
            // One that hasn't arrived yet can't be opened.
            const m = findMedia(book.id, mediaId);
            if (m?.uri) setOpen(m);
          }}
          loadCover={async () => (book.cover?.photo ? loadPreview(book.id, book.cover.photo.id) : '')}
          designCover={async () => router.push({ pathname: '/cover/[id]', params: { id: book.id } })}
          shareBook={async () => router.push({ pathname: '/share/[id]', params: { id: book.id } })}
          writeTogether={async () => router.push({ pathname: '/together/[id]', params: { id: book.id } })}
          signIn={book.draft && !signedIn ? async () => router.push('/sign-in') : undefined}
          together={together && { version: room?.version ?? 0, note, peers }}
          here={async (pageId, caret) => here(book.id, { page: pageId, caret })}
          exchange={async (seen, written) => exchange(book.id, seen, written)}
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
