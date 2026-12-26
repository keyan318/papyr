import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Streak } from '@/components/library/streak';
import { Mark } from '@/components/onboarding/leaf-opening';
import { ink, paper } from '@/lib/colors';

/** Papyr's name above every tab. */
export function TopBar() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
      <View style={styles.logo} accessible accessibilityRole="image" accessibilityLabel="Papyr">
        <Mark size={28} color={ink} />
        <Image source={require('@/assets/images/papyr-wordmark.png')} tintColor={ink} contentFit="contain" style={styles.name} />
      </View>
      <View style={styles.streak}>
        <Streak small />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: paper, alignItems: 'center', paddingBottom: 8 },
  logo: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 4 },
  streak: { position: 'absolute', right: 20, bottom: 8 },
  // The picture has empty room above the letters.
  name: { width: 80, height: 32, marginTop: -6 },
});
