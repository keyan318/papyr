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
import { cardOf } from '@/lib/card';
import { fileUrl, pictureName, readShared, songName, videoName } from '@/lib/shared';
import { useSong } from '@/lib/use-song';

/** Written out, because chats only follow whole addresses, and the server knows itself by another name than the one people visit. */
const SITE = process.env.EXPO_PUBLIC_SITE_URL || 'https://papyr.expo.app';

/** What a chat shows under the link: the journal's cover, its title and who wrote it. Search engines are asked to stay out. */
export const generateMetadata: GenerateMetadataFunction = async (_request, params) => {
  const link = String(params.id);
  const edition = await readShared(link).catch(() => null);
  const robots = { index: false, follow: false };
  if (!edition) return { title: 'Papyr', robots };
  const { title, author } = edition;
  const description = author ? `A journal by ${author}. Tap to open it.` : 'A journal made with Papyr. Tap to open it.';
  const own = edition.cover?.photo;
  const picture = cardOf(edition, SITE, own && fileUrl(link, pictureName(own.id)));
  return { title, description, robots, openGraph: { title, description, siteName: 'Papyr', type: 'article', url: `${SITE}/j/${link}`, images: [picture] }, twitter: { card: 'summary_large_image', title, description, images: [picture.url] } };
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

  const music = edition?.song;
  const song = useSong(music && fileUrl(id, songName(music.id)), open?.kind === 'video');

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
          song={music && { name: music.name, playing: song.playing }}
          playSong={async (on) => song.play(on)}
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
