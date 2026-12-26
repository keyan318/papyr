import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Setting, Toggle } from '@/components/library/setting';
import { Body, Button, Subhead } from '@/components/library/ui';
import { useAccount } from '@/lib/account';
import { sheet } from '@/lib/colors';
import { device } from '@/lib/device';
import { setOnline, useSaving, type Saving } from '@/lib/saved';

const SAY: Record<Saving, string> = {
  off: `Off. New writing stays on this ${device}.`,
  ask: 'Keep your journals in your account, and open them on any device.',
  saving: 'Saving your journals to your account.',
  saved: `Your journals are saved to your account. Videos over 50 MB stay on this ${device}.`,
  waiting: `Not everything is saved online yet. Papyr will keep trying, and your writing is safe on this ${device}.`,
  full: `Your account is full, or a journal is too long to save online. Anything that didn’t fit is still on this ${device}.`,
};

/** Whether journals are saved to the account, and how that's going. */
export function SaveOnline() {
  const account = useAccount();
  const saving = useSaving();
  if (!account) return null;
  return (
    <Setting name="Save journals online" about={SAY[saving]}>
      <Toggle label="Save journals online" value={saving !== 'off' && saving !== 'ask'} onChange={setOnline} />
    </Setting>
  );
}

/** Asks someone who was here before journals were saved online, when they were told that nothing left their device. */
export function AskToSave({ style }: { style?: StyleProp<ViewStyle> }) {
  if (useSaving() !== 'ask') return null;
  return (
    <View style={[styles.card, style]}>
      <Subhead>Save your journals online?</Subhead>
      <Body>They’re only on this {device} now. Save them to your account to open them on your other devices, and to keep them if you lose this one. Nobody else’s account can open them.</Body>
      <View style={styles.row}>
        <Button label="Save online" onPress={() => setOnline(true)} />
        <Button kind="quiet" label="Not now" onPress={() => setOnline(false)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 22, gap: 8, backgroundColor: sheet },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 },
});
