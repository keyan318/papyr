import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PlaceCard } from '@/components/library/place-card';
import { Body, Button, Heading, Subhead } from '@/components/library/ui';
import { paper, rule } from '@/lib/colors';
import { PLACES } from '@/lib/places';
import { takeBook, updateReader, useBook, useReader } from '@/lib/store';

/** Chooses where an open journal is written. */
export default function WhereScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const reader = useReader();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const room = Math.min(width, 640) - 34;
  const across = room > 500 ? 3 : 2;
  const card = Math.floor((room - 8 * (across - 1)) / across);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const go = (place?: string) => {
    takeBook(id, place);
    leave();
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
        <Button kind="quiet" label="Cancel" onPress={leave} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.head}>
          <Heading>Where will you write?</Heading>
        </View>
        <View style={styles.grid}>
          {[undefined, ...PLACES].map((p) => (
            <PlaceCard key={p?.id ?? 'desk'} place={p} width={card} on={book?.place === p?.id} onPress={() => go(p?.id)} />
          ))}
        </View>
        <View style={styles.setting}>
          <View style={styles.settingText}>
            <Subhead>Sounds of the place</Subhead>
            <Body>Waves, rain or a fire while you write.</Body>
          </View>
          <Switch
            value={reader.ambience !== false}
            onValueChange={(ambience) => updateReader({ ambience })}
            accessibilityLabel="Sounds of the place"
            trackColor={{ true: '#2F49A6', false: '#8D9AB5' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { flexDirection: 'row' },
  content: { paddingHorizontal: 17, width: '100%', maxWidth: 640, alignSelf: 'center' },
  head: { paddingHorizontal: 3, paddingTop: 4, paddingBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 16 },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 28, marginHorizontal: 3, paddingVertical: 16, borderTopWidth: 1, borderColor: rule },
  settingText: { flex: 1 },
});
