import { router, useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ReaderDom from '@/components/book/reader-dom';
import { FOUND, JournalLoader } from '@/components/library/journal-loader';
import { Body, Button, Subhead } from '@/components/library/ui';
import { MediaViewer } from '@/components/media-viewer';
import { paper } from '@/lib/colors';
import type { Edition } from '@/lib/edition';
import type { Media } from '@/lib/model';
import { fileUrl, pictureName, readShared, videoName } from '@/lib/shared';

/** What a chat shows under the link. Search engines are asked to stay out. */
export const generateMetadata: GenerateMetadataFunction = async (_request, params) => {
  const link = String(params.id);
  const edition = await readShared(link).catch(() => null);
  const robots = { index: false, follow: false };
  if (!edition) return { title: 'Papyr', robots };
  const description = edition.author ? `A journal by ${edition.author}. Tap to open it.` : 'A journal made with Papyr. Tap to open it.';
  const photo = edition.cover?.photo && fileUrl(link, pictureName(edition.cover.photo.id));
  return { title: edition.title, description, robots, openGraph: { title: edition.title, description, siteName: 'Papyr', ...(photo && { images: photo }) } };
};

/** To the front page, by a full load: the root layout decides once, on arrival, whether someone is only visiting. */
const begin = async () => (Platform.OS === 'web' ? window.location.assign('/') : router.replace('/'));

/** A journal someone shared, opened from its link by anyone, in any browser. */
export default function SharedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [edition, setEdition] = useState<Edition | null>();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Media | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (failed) return;
    let wanted = true;
    readShared(id).then(
      (e) => wanted && setEdition(e),
      () => wanted && setFailed(true),
    );
    return () => {
      wanted = false;
    };
  }, [id, failed]);

  const show = async (mediaId: string) => {
    const m = edition?.media.find((x) => x.id === mediaId);
    if (m) setOpen({ ...m, uri: fileUrl(id, m.kind === 'video' ? videoName(m.id) : pictureName(m.id)) });
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="dark" />
      {edition && (
        <ReaderDom
          edition={edition}
          loadPreview={async (mediaId) => fileUrl(id, pictureName(mediaId))}
          openMedia={show}
          begin={begin}
          progress={async (amount) => setProgress((p) => Math.max(p, amount))}
          dom={{ style: styles.web, scrollEnabled: false, bounces: false, contentInsetAdjustmentBehavior: 'never' }}
        />
      )}
      {failed ? (
        <View style={styles.note}>
          <Subhead centered>The journal didn’t open</Subhead>
          <Body centered>Check your internet and try again.</Body>
          <Button label="Try again" onPress={() => setFailed(false)} />
        </View>
      ) : edition === null ? (
        <View style={styles.note}>
          <Subhead centered>This journal isn’t shared any more</Subhead>
          <Body centered>Ask the person who sent it for a new link.</Body>
        </View>
      ) : (
        <JournalLoader progress={edition ? Math.max(FOUND, progress) : 0} />
      )}
      <MediaViewer media={open} onClose={() => setOpen(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  web: { flex: 1, backgroundColor: paper },
  note: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
});
