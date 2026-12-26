import { Asset } from 'expo-asset';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ReaderDom from '@/components/book/reader-dom';
import { FOUND, JournalLoader } from '@/components/library/journal-loader';
import { Body, Button } from '@/components/library/ui';
import { MediaViewer } from '@/components/media-viewer';
import { paper } from '@/lib/colors';
import { PAINTINGS } from '@/lib/covers';
import { Alert } from '@/lib/device';
import { editionInPreview } from '@/lib/edition';
import type { Media } from '@/lib/model';
import { SAMPLE } from '@/lib/sample-edition';
import { loadPreview } from '@/lib/store';
import { useSong } from '@/lib/use-song';

/** A shared book as its reader sees it. `preview` is the copy being looked over; `sample` is for development. */
export default function ReadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<Media | null>(null);
  const [progress, setProgress] = useState(0);
  const [preview] = useState(editionInPreview);
  const sample = __DEV__ && id === 'sample';
  const edition = sample ? SAMPLE : id === 'preview' ? preview?.edition : undefined;

  const music = edition?.song?.uri ? edition.song : undefined;
  const song = useSong(music?.uri, open?.kind === 'video');

  // The made-up book has no files of its own, so its photo is borrowed from the covers.
  const load = async (mediaId: string) => (sample ? Asset.fromModule(PAINTINGS[1].image).uri : loadPreview(preview?.bookId ?? '', mediaId));
  const show = async (mediaId: string) => {
    const m = edition?.media.find((x) => x.id === mediaId);
    if (m) setOpen(sample ? { ...m, uri: await load(mediaId) } : m);
  };
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {edition ? (
        <ReaderDom
          edition={edition}
          loadPreview={load}
          openMedia={show}
          begin={async () => Alert.alert('This is for your friend', 'On their copy, this button opens Papyr so they can start a journal of their own.')}
          song={music && { name: music.name, playing: song.playing }}
          playSong={async (on) => song.play(on)}
          progress={async (amount) => setProgress((p) => Math.max(p, amount))}
          close={sample ? undefined : async () => leave()}
          dom={{ style: styles.web, scrollEnabled: false, bounces: false, contentInsetAdjustmentBehavior: 'never' }}
        />
      ) : (
        <View style={styles.missing}>
          <Body>This journal isn’t here any more.</Body>
          <Button label="Go to Papyr" onPress={() => router.replace('/')} />
        </View>
      )}
      {edition && <JournalLoader progress={Math.max(FOUND, progress)} />}
      <MediaViewer media={open} onClose={() => setOpen(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  web: { flex: 1, backgroundColor: paper },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
});
