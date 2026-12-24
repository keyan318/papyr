import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Body } from '@/components/library/ui';
import { ink, paper } from '@/lib/colors';

/** The website's front door. Journals are written on a phone; only shared ones are read here. */
export function PhoneOnly() {
  return (
    <View style={styles.screen}>
      <Image source={require('@/assets/images/papyr-wordmark.png')} accessibilityLabel="Papyr" tintColor={ink} contentFit="contain" style={styles.name} />
      <Body centered>Papyr is an app for keeping journals on your phone.</Body>
      <Body centered>If a friend shared one with you, open the link they sent.</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  name: { width: 190, height: 76, marginBottom: 12 },
});
