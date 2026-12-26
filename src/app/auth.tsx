import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CREAM, LeafOpening, NAVY } from '@/components/onboarding/leaf-opening';
import { PasswordEntry, Press, SOFT } from '@/components/onboarding/sign-in';
import { finishLink, setPassword } from '@/lib/account';
import { fonts } from '@/lib/colors';
import { keepDraft } from '@/lib/store';
import { heldInvite } from '@/lib/together';

/** On to the library, or to the journal they were writing or the invitation they were answering when they made their account. */
const enter = async () => {
  const kept = await keepDraft();
  if (kept) return router.replace({ pathname: '/book/[id]', params: { id: kept } });
  const invite = heldInvite();
  if (invite) router.replace({ pathname: '/w/[id]', params: { id: invite } });
  else router.replace('/');
};

/** Where the links in Papyr's emails land: one confirms an address, the other sets a new password. */
export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { code, reset } = useLocalSearchParams<{ code?: string; reset?: string }>();
  const [state, setState] = useState<'working' | 'password' | 'failed'>('working');
  const [password, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  // A code works once, so it must never be sent twice.
  const used = useRef<string>(undefined);

  useEffect(() => {
    if (used.current === (code ?? '')) return;
    used.current = code ?? '';
    (code ? finishLink(code) : Promise.reject(new Error('No code'))).then(
      () => (reset ? setState('password') : enter()),
      () => setState('failed'),
    );
  }, [code, reset]);

  const save = async () => {
    if (password.length < 8) return setProblem('Use at least 8 characters for your password.');
    setBusy(true);
    setProblem('');
    try {
      await setPassword(password);
      enter();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 20 }]}>
      <StatusBar style="light" />
      {state === 'working' && (
        <View style={styles.middle}>
          <LeafOpening />
        </View>
      )}
      {state === 'password' && (
        <View style={styles.form}>
          <Text accessibilityRole="header" style={styles.title}>
            Choose a new password
          </Text>
          <PasswordEntry isNew value={password} onChangeText={setText} onSubmitEditing={save} />
          {!!problem && (
            <Text accessibilityRole="alert" style={styles.problem}>
              {problem}
            </Text>
          )}
          <Press label="Save password" kind="gold" busy={busy} onPress={save} />
        </View>
      )}
      {state === 'failed' && (
        <View style={styles.form}>
          <Text accessibilityRole="header" style={styles.title}>
            This link didn’t work
          </Text>
          <Text style={styles.text}>{reset ? 'It may have expired, or been opened on another device. Ask for a new one from the log in screen.' : 'Your email may already be confirmed. Try logging in.'}</Text>
          <Press label="Go to log in" kind="gold" onPress={() => router.replace('/sign-in')} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NAVY, paddingHorizontal: 28 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  form: { gap: 18, width: '100%', maxWidth: 384, alignSelf: 'center' },
  title: { fontFamily: fonts.serifDisplay, fontSize: 24, lineHeight: 30, color: CREAM },
  text: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: SOFT },
  problem: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 21, color: '#FFC9BD' },
});
