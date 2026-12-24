import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts } from '@/lib/colors';
import type { Media } from '@/lib/model';

function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => p.play());
  return <VideoView player={player} nativeControls contentFit="contain" style={StyleSheet.absoluteFill} />;
}

export function MediaViewer({ media, onClose }: { media: Media | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={!!media} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        {media?.kind === 'photo' && <Image source={{ uri: media.uri }} contentFit="contain" style={StyleSheet.absoluteFill} />}
        {media?.kind === 'video' && <Video uri={media.uri} />}
        <View style={[styles.bar, { top: insets.top + 8 }]}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button"><Text style={styles.btn}>Close</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  bar: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between' },
  btn: { color: '#fff', fontFamily: fonts.sansBold, fontSize: 16 },
});
