import { router } from 'expo-router';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Backup } from '@/components/library/backup';
import { SaveOnline } from '@/components/library/save-online';
import { Setting, Toggle } from '@/components/library/setting';
import { Button, Heading } from '@/components/library/ui';
import { paper, sheet } from '@/lib/colors';
import { tapFeedback } from '@/lib/sounds';
import { updateReader, useReader } from '@/lib/store';
import { useWide } from '@/lib/wide';

/** How Papyr behaves on this device. Who you are is in the profile. */
export default function SettingsScreen() {
  const reader = useReader();
  const { wide, edge } = useWide();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={wide ? [styles.wide, { paddingHorizontal: edge }] : styles.content}>
      {/* On a phone this opens from the profile; wide screens have it in the menu. */}
      {!wide && (
        <View style={styles.back}>
          <Button kind="quiet" label="Back to profile" onPress={() => router.navigate('/profile')} />
        </View>
      )}
      <Heading>Settings</Heading>
      <View style={wide && styles.card}>
        <Setting first name="Tab sounds" about="A soft sound when you change tabs.">
          <Toggle
            label="Tab sounds"
            value={reader.sounds}
            onChange={(sounds) => {
              updateReader({ sounds });
              if (sounds) tapFeedback('profile');
            }}
          />
        </Setting>
        <Setting name="Place sounds" about="Waves, rain or a fire while you write.">
          <Toggle label="Place sounds" value={reader.ambience !== false} onChange={(ambience) => updateReader({ ambience })} />
        </Setting>
        <SaveOnline />
        <Backup />
        {Platform.OS !== 'web' && (
          <Setting name="Welcome tour" about="See what Papyr can do, and answer Marcus’s questions again.">
            <Button kind="quiet" label="Open" onPress={() => router.push('/welcome')} />
          </Setting>
        )}
        <Setting name="Privacy" about="What Papyr keeps, and where.">
          <Button kind="quiet" label="Read" onPress={() => router.push('/privacy')} />
        </Setting>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48, gap: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  wide: { paddingTop: 26, paddingBottom: 36, gap: 14, width: '100%', maxWidth: 760, alignSelf: 'center' },
  // Lines the words of the button up with the text.
  back: { alignSelf: 'flex-start', marginLeft: -20 },
  // Each setting brings its own space.
  card: { borderRadius: 24, paddingHorizontal: 22, paddingVertical: 8, backgroundColor: sheet },
});
