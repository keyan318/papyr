import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';

import { useChime } from '@/components/onboarding/feel';
import { CREAM, LeafOpening, Mark, NAVY, OPENING } from '@/components/onboarding/leaf-opening';
import { Entry, GOLD, SignIn, SOFT } from '@/components/onboarding/sign-in';
import { useAccount } from '@/lib/account';
import { fonts } from '@/lib/colors';
import { finishWelcome, updateReader, useReader } from '@/lib/store';

/** How long the button is held. */
const HOLD = 1400;
/** Someone who can't keep a finger down gets there on the third try. */
const TRIES = 3;

const rise = (turn: number) => FadeInDown.duration(620).delay(90 * turn).easing(Easing.bezier(0.22, 0.8, 0.24, 1));

/** The first visit in a browser: an account, who you are, then the library. The app has welcome.tsx instead. */
export default function WelcomeScreen() {
  const { you } = useLocalSearchParams<{ you?: string }>();
  const account = useAccount();
  const [step, setStep] = useState<'account' | 'you' | 'opening'>(you ? 'you' : 'account');
  // Coming back from a confirmed email, they're signed in already.
  const at = step === 'account' && account ? 'you' : step;
  const next = () => setStep('you');
  const { welcomedAt } = useReader();
  // They've been here before, on another device, and their journals have just arrived.
  const known = !you && step !== 'opening' && !!welcomedAt;
  useEffect(() => {
    if (known) router.replace('/');
  }, [known]);
  return (
    <View style={styles.screen}>
      {at === 'account' && <SignIn screen="welcome" line="Sign up to start your first journal." onDone={next} />}
      {at === 'you' && <You name={account?.name ?? ''} changing={!!you} onDone={() => (you ? leave() : setStep('opening'))} />}
      {at === 'opening' && <Opening />}
    </View>
  );
}

const leave = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

const pad = (n: number) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function You({ name: known, changing, onDone }: { name: string; changing: boolean; onDone: () => void }) {
  const reader = useReader();
  const [name, setName] = useState(reader.name || known);
  const [birthday, setBirthday] = useState(reader.birthday ?? '');
  const [problem, setProblem] = useState('');
  const ready = () => {
    const missing = !name.trim() ? 'Tell us what to call you.' : !birthday || birthday > today() || birthday < '1900-01-01' ? 'Enter your birthday: the day, month and year.' : '';
    setProblem(missing);
    return !missing;
  };
  const commit = () => {
    updateReader({ name: name.trim(), birthday });
    onDone();
  };
  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Animated.View entering={rise(0)} style={styles.middle}>
        <Mark size={72} />
      </Animated.View>
      <Animated.View entering={rise(1)}>
        <Text accessibilityRole="header" style={styles.title}>
          {changing ? 'About you' : 'Nice to meet you'}
        </Text>
        <Text style={styles.text}>This is kept with your journals.</Text>
      </Animated.View>
      <Animated.View entering={rise(2)} style={styles.form}>
        <Entry label="What should we call you?" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="given-name" maxLength={40} />
        <label style={dateLabel}>
          When is your birthday?
          <input type="date" value={birthday} min="1900-01-01" max={today()} autoComplete="bday" onChange={(e) => setBirthday(e.target.value)} style={dateBox} />
        </label>
        {!!problem && (
          <Text accessibilityRole="alert" style={styles.problem}>
            {problem}
          </Text>
        )}
      </Animated.View>
      <Animated.View entering={rise(3)} style={styles.promise}>
        {!changing && <Text style={styles.vow}>I’ll make time for my own words, one page at a time.</Text>}
        <HoldButton label={changing ? 'Hold to save' : 'Hold to commit'} ready={ready} onFull={commit} />
      </Animated.View>
    </ScrollView>
  );
}

/** Fills from the left for as long as it's held, by a finger, a mouse or a key, and drains when it's let go. */
function HoldButton({ label, ready, onFull }: { label: string; ready: () => boolean; onFull: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tries = useRef(0);
  const held = useRef(false);
  const chime = useChime();
  useEffect(() => () => clearTimeout(timer.current), []);

  const full = () => {
    chime('open');
    onFull();
  };
  const begin = () => {
    if (held.current) return;
    held.current = true;
    if (!ready()) return;
    chime('press');
    setHolding(true);
    timer.current = setTimeout(full, HOLD);
  };
  const end = () => {
    if (!held.current) return;
    held.current = false;
    if (!holding) return;
    clearTimeout(timer.current);
    setHolding(false);
    if (++tries.current >= TRIES) full();
  };
  const words = holding ? 'Keep holding' : label;
  const isKey = (key: string) => key === 'Enter' || key === ' ';
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        begin();
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onBlur={end}
      onKeyDown={(e) => {
        if (!isKey(e.key)) return;
        e.preventDefault();
        begin();
      }}
      onKeyUp={(e) => {
        if (!isKey(e.key)) return;
        e.preventDefault();
        end();
      }}
      // A screen reader can only press, so its press counts.
      onClick={(e) => e.detail === 0 && ready() && full()}
      onContextMenu={(e) => e.preventDefault()}
      style={holdBox}>
      {words}
      {/* The same words again in dark, on the gold, so they can be read on both sides of its edge. */}
      <span aria-hidden style={{ ...holdFill, clipPath: `inset(0 ${holding ? 0 : 100}% 0 0)`, transition: `clip-path ${holding ? HOLD : 260}ms ${holding ? 'linear' : 'ease-out'}` }}>
        {words}
      </span>
    </button>
  );
}

function Opening() {
  const chime = useChime();
  const opened = useEffectEvent(() => chime('open'));
  useEffect(() => opened(), []);
  useEffect(() => {
    const t = setTimeout(() => {
      finishWelcome({});
      router.dismissTo('/');
    }, OPENING + 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={styles.opening}>
      <LeafOpening />
    </View>
  );
}

const dateLabel: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 7, fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: '18px', color: SOFT };
const dateBox: CSSProperties = {
  boxSizing: 'border-box',
  width: '100%',
  minHeight: 52,
  padding: '0 16px',
  borderRadius: 10,
  border: '1px solid #6F80B4',
  backgroundColor: '#24366F',
  color: CREAM,
  colorScheme: 'dark',
  fontFamily: fonts.sans,
  fontSize: 16,
  textAlign: 'left',
  appearance: 'none',
  WebkitAppearance: 'none',
  outlineColor: GOLD,
};
const holdBox: CSSProperties = {
  position: 'relative',
  overflow: 'hidden',
  width: '100%',
  minHeight: 60,
  borderRadius: 30,
  border: `2px solid ${GOLD}`,
  backgroundColor: 'transparent',
  color: CREAM,
  fontFamily: fonts.sansBold,
  fontSize: 17,
  cursor: 'pointer',
  touchAction: 'none',
  userSelect: 'none',
  WebkitUserSelect: 'none',
  WebkitTouchCallout: 'none',
  outlineOffset: 4,
};
const holdFill: CSSProperties = { position: 'absolute', inset: -1, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: GOLD, color: '#1A1A33' };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NAVY },
  page: { flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 28, paddingVertical: 28, gap: 22 },
  middle: { alignItems: 'center' },
  title: { fontFamily: fonts.serifDisplay, fontSize: 28, lineHeight: 34, color: CREAM, textAlign: 'center', marginBottom: 6 },
  text: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: SOFT, textAlign: 'center' },
  form: { gap: 18 },
  problem: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 21, color: '#FFC9BD' },
  promise: { gap: 16, marginTop: 8 },
  vow: { fontFamily: fonts.serifDisplay, fontSize: 18, lineHeight: 25, color: CREAM, textAlign: 'center' },
  opening: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
