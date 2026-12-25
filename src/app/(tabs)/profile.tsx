import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Birthday } from '@/components/library/birthday';
import { Setting } from '@/components/library/setting';
import { Button, Field } from '@/components/library/ui';
import { WrittenDays } from '@/components/library/written-days';
import { logOut, useAccount } from '@/lib/account';
import { fonts, ink, muted, paper, sheet } from '@/lib/colors';
import { Alert, device } from '@/lib/device';
import { isBlank } from '@/lib/model';
import { deleteAccount } from '@/lib/publish';
import { updateReader, useBooks, useReader } from '@/lib/store';
import { useWide } from '@/lib/wide';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Their name, and the way to change it. */
function Name() {
  const { name } = useReader();
  // What they've typed so far, while they're changing it.
  const [draft, setDraft] = useState<string>();
  if (draft === undefined) {
    return (
      <View style={styles.line}>
        <Text accessibilityRole="header" style={[styles.name, styles.fill]}>
          {name.trim() || 'No name yet'}
        </Text>
        <Button kind="quiet" label={name.trim() ? 'Change name' : 'Add name'} onPress={() => setDraft(name)} />
      </View>
    );
  }
  const next = draft.trim();
  const save = () => {
    if (!next) return;
    updateReader({ name: next });
    setDraft(undefined);
  };
  return (
    <View style={styles.editing}>
      <Field value={draft} onChangeText={setDraft} onSubmitEditing={save} placeholder="Your name" accessibilityLabel="Your name" autoFocus autoCapitalize="words" autoComplete="name" returnKeyType="done" maxLength={40} />
      <View style={styles.line}>
        <Button label="Save name" disabled={!next} onPress={save} />
        <Button kind="quiet" label="Cancel" onPress={() => setDraft(undefined)} />
      </View>
    </View>
  );
}

/** Who you are here: your name, the days you wrote, and your account. */
export default function ProfileScreen() {
  const reader = useReader();
  const books = useBooks();
  const account = useAccount();
  const [deleting, setDeleting] = useState(false);
  const { wide, beside, edge } = useWide();

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
      Alert.alert('Your account was deleted', `The journals on this ${device} are still here.`);
    } catch (e) {
      Alert.alert('Your account wasn’t deleted', e instanceof Error ? e.message : 'Try again in a moment.');
    }
    setDeleting(false);
  };
  const askToRemove = () =>
    Alert.alert('Delete your account?', `Your account will be removed, and every journal you shared by link will stop opening. Journals on this ${device} are kept. This can’t be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete account', style: 'destructive', onPress: remove },
    ]);

  const pages = books.flatMap((b) => b.pages).filter((p) => !isBlank(p));
  const pictures = pages.reduce((n, p) => n + p.media.length, 0);
  const made = [count(books.length, 'journal', 'journals'), count(pages.length, 'page', 'pages'), pictures > 0 && count(pictures, 'photo or video', 'photos and videos')].filter(Boolean).join(', ');

  return (
    <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled" contentContainerStyle={wide ? [styles.wide, beside && styles.beside, { paddingHorizontal: edge }] : styles.content}>
      <View style={wide ? [styles.column, beside && styles.half] : styles.phone}>
        <View style={wide && styles.card}>
          <Name />
          <Text style={styles.made}>{made}</Text>
          <Text style={styles.made}>With Papyr since {new Date(reader.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
        </View>

        <View style={wide && styles.card}>
          <WrittenDays times={pages.map((p) => p.createdAt)} />
        </View>
      </View>

      <View style={wide && [styles.card, styles.settings, beside && styles.half]}>
        {!wide && (
          <Setting name="Settings" about={Platform.OS === 'web' ? 'Sounds, saved copies and privacy.' : 'Sounds and privacy.'}>
            <Button kind="quiet" label="Open" onPress={() => router.navigate('/settings')} />
          </Setting>
        )}
        <Birthday first={wide} />
        <Setting name="Account" about={account ? (account.email ?? 'Signed in') : 'You’re using Papyr without an account.'}>
          {account ? <Button kind="quiet" label="Log out" onPress={() => logOut().catch(() => {})} /> : <Button kind="quiet" label="Sign in" onPress={() => router.push('/sign-in')} />}
        </Setting>
        {(account || deleting) && (
          <Setting name="Delete account" about="Removes your account and the journals you shared by link.">
            <Button kind="danger" label={deleting ? 'Deleting' : 'Delete'} disabled={deleting} onPress={askToRemove} />
          </Setting>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48, gap: 28, width: '100%', maxWidth: 560, alignSelf: 'center' },
  phone: { gap: 28 },
  wide: { paddingTop: 26, paddingBottom: 36, gap: 14, width: '100%', maxWidth: 1312, alignSelf: 'center' },
  beside: { flexDirection: 'row', alignItems: 'flex-start' },
  half: { flex: 1, minWidth: 0 },
  column: { gap: 14 },
  card: { borderRadius: 24, padding: 22, backgroundColor: sheet },
  // Each setting brings its own space.
  settings: { paddingVertical: 8 },
  name: { fontFamily: fonts.serifDisplay, fontSize: 30, lineHeight: 38, color: ink },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  fill: { flex: 1, minWidth: 0 },
  editing: { gap: 10, marginBottom: 10 },
  made: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: muted },
});
