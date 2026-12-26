import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useChime } from '@/components/onboarding/feel';
import { CREAM, Mark } from '@/components/onboarding/leaf-opening';
import { continueWithGoogle, finishLink, forgotPassword, logIn, signUp } from '@/lib/account';
import { fonts } from '@/lib/colors';
import { device } from '@/lib/device';
import { useWide } from '@/lib/wide';

export const GOLD = '#EDB63C';
export const SOFT = '#D5DBEE';
const LINE = '#6F80B4';

type Step = 'choose' | 'sign-up' | 'log-in' | 'forgot' | 'sent';
type Props = {
  /** The screen Google returns to. */
  screen: 'welcome' | 'sign-in';
  /** A line of welcome under the title. */
  line: string;
  onDone: () => void;
  /** What the button to go on says while they wait for an email, if it doesn't lead to the library. */
  next?: string;
  /** Leaves without signing in. Left out on the first visit, which needs an account. */
  onBack?: () => void;
};

/** Things arrive one after another, from the top down. */
const rise = (turn: number) => FadeInDown.duration(620).delay(90 * turn).easing(Easing.bezier(0.22, 0.8, 0.24, 1));

/** The logo, a welcome, and the ways in: Google or email. */
export function SignIn({ screen, line, onDone, next, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const { wide } = useWide();
  const together = wide && { justifyContent: 'center' as const };
  const [step, setStep] = useState<Step>('choose');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'google' | 'email'>();
  const [problem, setProblem] = useState('');
  const [sentFor, setSentFor] = useState<'sign-up' | 'forgot'>('sign-up');

  // Google can also come back by opening this screen afresh, when the phone closed the app meanwhile.
  const { code } = useLocalSearchParams<{ code?: string }>();
  const left = useRef(false);
  const leave = () => {
    if (left.current) return;
    left.current = true;
    onDone();
  };
  useEffect(() => {
    if (!code) return;
    finishLink(code).then(leave, (e: Error) => setProblem(e.message));
    // Only the code matters; the rest is the same screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const go = (to: Step) => {
    setProblem('');
    setStep(to);
  };
  const attempt = async (kind: 'google' | 'email', work: () => Promise<void>) => {
    if (busy) return;
    setProblem('');
    setBusy(kind);
    try {
      await work();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(undefined);
    }
  };
  const google = () =>
    attempt('google', async () => {
      if (await continueWithGoogle(screen)) leave();
    });
  const submit = () => {
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) return setProblem('Enter your full email address, like name@example.com.');
    if (step !== 'forgot' && !password) return setProblem('Enter your password.');
    if (step === 'sign-up' && password.length < 8) return setProblem('Use at least 8 characters for your password.');
    return attempt('email', async () => {
      if (step === 'log-in') {
        await logIn(address, password);
        return leave();
      }
      if (step === 'sign-up' && (await signUp(address, password))) return leave();
      if (step === 'forgot') await forgotPassword(address);
      setSentFor(step === 'forgot' ? 'forgot' : 'sign-up');
      go('sent');
    });
  };

  const edges = { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 };
  const note = problem ? (
    <Text accessibilityRole="alert" style={styles.problem}>
      {problem}
    </Text>
  ) : null;

  if (step === 'choose') {
    return (
      <ScrollView contentContainerStyle={[styles.page, edges, together]} bounces={false}>
        {onBack && <Back onPress={onBack} />}
        <View style={[styles.top, wide && styles.close]}>
          <Animated.View entering={FadeIn.duration(900)}>
            <Mark size={132} />
          </Animated.View>
          <Animated.View entering={rise(1)}>
            <Image source={require('@/assets/images/papyr-wordmark.png')} accessibilityLabel="Papyr" style={styles.wordmark} contentFit="contain" />
          </Animated.View>
          <Animated.View entering={rise(3)}>
            <Text accessibilityRole="header" style={[styles.title, styles.centred]}>
              “Paper has more patience than people.”
            </Text>
            <Text style={[styles.text, styles.centred, styles.by]}>Anne Frank</Text>
            <Text style={[styles.text, styles.centred]}>{line}</Text>
          </Animated.View>
        </View>
        <Animated.View entering={rise(5)} style={styles.ways}>
          {note}
          <Press label="Continue with Google" kind="cream" busy={busy === 'google'} onPress={google} icon={<GoogleG />} />
          <Press label="Sign up with email" kind="line" onPress={() => go('sign-up')} />
          <View style={styles.row}>
            <Link label="Log in" onPress={() => go('log-in')} />
          </View>
        </Animated.View>
      </ScrollView>
    );
  }

  if (step === 'sent') {
    return (
      <View style={[styles.page, edges]}>
        <Animated.View entering={rise(0)} style={styles.top}>
          <Mark size={96} />
          <Text accessibilityRole="header" style={[styles.title, styles.centred, styles.spaced]}>
            Check your email
          </Text>
          <Text style={[styles.text, styles.centred]}>
            {sentFor === 'forgot'
              ? `If ${email.trim()} has an account, a link to choose a new password is on its way. Open it on this ${device}.`
              : `We sent a link to ${email.trim()}. Open it on this ${device} to finish signing up.`}
          </Text>
        </Animated.View>
        <View style={styles.ways}>
          {sentFor === 'forgot' ? <Press label="Back to log in" kind="gold" onPress={() => go('log-in')} /> : <Press label={next ?? (screen === 'welcome' && Platform.OS === 'web' ? 'Continue' : 'Open my library')} kind="gold" onPress={onDone} />}
        </View>
      </View>
    );
  }

  const words = {
    'sign-up': { title: 'Create your account', text: 'Your journals will be saved to your account, so you can open them on any device.', action: 'Create account' },
    'log-in': { title: 'Welcome back', text: 'Log in with the email you signed up with.', action: 'Log in' },
    forgot: { title: 'Choose a new password', text: 'We’ll email you a link to set one.', action: 'Send the link' },
  }[step];
  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.page, edges, together]} keyboardShouldPersistTaps="handled" bounces={false}>
        <Back onPress={() => go(step === 'forgot' ? 'log-in' : 'choose')} />
        <Animated.View key={step} entering={rise(0)} style={styles.form}>
          <View>
            <Text accessibilityRole="header" style={styles.title}>
              {words.title}
            </Text>
            <Text style={styles.text}>{words.text}</Text>
          </View>
          <Entry label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType={step === 'forgot' ? 'go' : 'next'} onSubmitEditing={step === 'forgot' ? submit : undefined} />
          {step !== 'forgot' && <PasswordEntry isNew={step === 'sign-up'} value={password} onChangeText={setPassword} onSubmitEditing={submit} />}
          {note}
          <Press label={words.action} kind="gold" busy={busy === 'email'} onPress={submit} />
          {step === 'log-in' && <Link label="Forgot your password?" onPress={() => go('forgot')} />}
          {step !== 'forgot' && <Link label={step === 'sign-up' ? 'I already have an account' : 'Create an account'} onPress={() => go(step === 'sign-up' ? 'log-in' : 'sign-up')} />}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Entry({ label, end, ...input }: TextInputProps & { label: string; end?: React.ReactNode }) {
  const [on, setOn] = useState(false);
  return (
    <View style={styles.entry}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, on && styles.boxOn]}>
        <TextInput {...input} accessibilityLabel={label} onFocus={() => setOn(true)} onBlur={() => setOn(false)} selectionColor={GOLD} style={styles.input} />
        {end}
      </View>
    </View>
  );
}

export function PasswordEntry({ isNew, ...input }: TextInputProps & { isNew: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <Entry
      {...input}
      label={isNew ? 'Password, at least 8 characters' : 'Password'}
      secureTextEntry={!shown}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={isNew ? 'new-password' : 'current-password'}
      textContentType={isNew ? 'newPassword' : 'password'}
      returnKeyType="go"
      end={
        <Pressable onPress={() => setShown(!shown)} accessibilityRole="button" accessibilityLabel={shown ? 'Hide password' : 'Show password'} style={styles.show}>
          <Text style={styles.showText}>{shown ? 'Hide' : 'Show'}</Text>
        </Pressable>
      }
    />
  );
}

type PressProps = { label: string; onPress: () => void; kind: 'gold' | 'cream' | 'line'; busy?: boolean; icon?: React.ReactNode };
export function Press({ label, onPress, kind, busy, icon }: PressProps) {
  const dark = kind !== 'line';
  const [down, setDown] = useState(false);
  const chime = useChime();
  return (
    <Animated.View style={[styles.sink, down && styles.sunk]}>
    <Pressable onPressIn={() => {
        setDown(true);
        chime('press');
      }} onPressOut={() => setDown(false)} onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityState={{ busy: !!busy }} style={[styles.press, styles[kind]]}>
      {busy ? <ActivityIndicator color={dark ? '#1A1A33' : CREAM} /> : icon}
      <Text style={[styles.pressText, !dark && { color: CREAM }]}>{label}</Text>
    </Pressable>
    </Animated.View>
  );
}

const Link = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
    <Text style={styles.linkText}>{label}</Text>
  </Pressable>
);

const Back = ({ onPress }: { onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
    <Svg width={20} height={20} viewBox="0 0 20 20">
      <Path d="M12 4L6 10L12 16" stroke={CREAM} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  </Pressable>
);

/** Google's own mark, in the colours its guidelines ask for. */
const GoogleG = () => (
  <Svg width={20} height={20} viewBox="0 0 48 48">
    <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </Svg>
);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 28 },
  top: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  close: { flexGrow: 0 },
  wordmark: { width: 170, height: 68, marginBottom: 28 },
  title: { fontFamily: fonts.serifDisplay, fontSize: 24, lineHeight: 30, color: CREAM, marginBottom: 6 },
  text: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: SOFT },
  centred: { textAlign: 'center', maxWidth: 290, alignSelf: 'center' },
  by: { fontFamily: fonts.sansMedium, color: CREAM, marginBottom: 16 },
  spaced: { marginTop: 24 },
  ways: { gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 24 },
  back: { width: 44, height: 44, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  form: { gap: 18, paddingTop: 20 },
  entry: { gap: 7 },
  label: { fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 18, color: SOFT },
  box: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderRadius: 10, borderWidth: 1, borderColor: LINE, backgroundColor: '#24366F' },
  boxOn: { borderColor: GOLD },
  input: { flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: 16, fontFamily: fonts.sans, fontSize: 16, color: CREAM, ...Platform.select({ web: { outlineStyle: 'none' } as object }) },
  show: { minHeight: 50, paddingHorizontal: 16, justifyContent: 'center' },
  showText: { fontFamily: fonts.sansBold, fontSize: 14, color: CREAM },
  problem: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 21, color: '#FFC9BD' },
  press: { minHeight: 52, borderRadius: 26, paddingHorizontal: 20, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  gold: { backgroundColor: GOLD },
  cream: { backgroundColor: '#FFFFFF' },
  line: { borderColor: LINE },
  sink: { transform: [{ scale: 1 }], transitionProperty: 'transform', transitionDuration: 140, transitionTimingFunction: 'ease-out' },
  sunk: { transform: [{ scale: 0.96 }] },
  pressText: { fontFamily: fonts.sansBold, fontSize: 16, color: '#1A1A33' },
  link: { minHeight: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: fonts.sansBold, fontSize: 15, color: SOFT },
});
