import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { feel, useChime } from '@/components/onboarding/feel';
import { LeafOpening, NAVY, OPENING } from '@/components/onboarding/leaf-opening';
import { SignIn } from '@/components/onboarding/sign-in';
import WelcomeDom from '@/components/onboarding/welcome-dom';
import { useAccount } from '@/lib/account';
import { useLaunched } from '@/lib/launch';
import { playMusic, stopMusic } from '@/lib/music';
import type { Answers } from '@/lib/onboarding';
import { prepareSounds } from '@/lib/sounds';
import { finishWelcome, updateReader, useFirstVisit, useReader } from '@/lib/store';

/** A new reader's first visit: what Papyr does, Marcus's questions, an account, then the library. Browsers have welcome.web.tsx instead. */
export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const first = useFirstVisit();
  // Back from Google after the phone closed the app: carry on from signing in.
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [step, setStep] = useState<'questions' | 'welcome' | 'opening'>(code ? 'welcome' : 'questions');
  const [answers, setAnswers] = useState<Answers>({});
  /** Off while they're still looking round. */
  const [asking, setAsking] = useState(!!code);
  const [dark, setDark] = useState(true);
  const account = useAccount();
  const launched = useLaunched();
  const music = useReader().music !== false;

  // The lyre plays from the first question until the library opens.
  useEffect(() => {
    if (launched && music && asking) playMusic();
    else stopMusic(500);
  }, [launched, music, asking]);
  useEffect(() => () => stopMusic(), []);
  useEffect(prepareSounds, []);

  const [reader, setReader] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setReader, () => {});
    const listening = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => listening.remove();
  }, []);

  return (
    <View style={styles.screen}>
      <StatusBar style={!launched || dark || step !== 'questions' ? 'light' : 'dark'} />
      {step === 'questions' && (
        <WelcomeDom
          top={insets.top}
          bottom={insets.bottom}
          again={!first}
          ready={launched}
          music={music}
          setMusic={async (on) => updateReader({ music: on })}
          reader={reader}
          feel={feel}
          asking={async (on) => setAsking(on)}
          dark={async (on) => setDark(on)}
          close={async () => (router.canGoBack() ? router.back() : router.replace('/'))}
          done={async (given) => {
            setAnswers(given);
            // Someone seeing it again may be signed in already.
            setStep(account ? 'opening' : 'welcome');
          }}
          dom={{ style: asking ? styles.web : styles.look, scrollEnabled: false, bounces: false, contentInsetAdjustmentBehavior: 'never' }}
        />
      )}
      {step === 'welcome' && <SignIn screen="welcome" line="Sign in, or make an account." onDone={() => setStep('opening')} />}
      {step === 'opening' && <Opening answers={answers} />}
    </View>
  );
}

function Opening({ answers }: { answers: Answers }) {
  const chime = useChime();
  const opened = useEffectEvent(() => chime('open'));
  useEffect(() => opened(), []);
  useEffect(() => {
    const t = setTimeout(() => {
      finishWelcome(answers);
      router.dismissTo('/');
    }, OPENING + 500);
    return () => clearTimeout(t);
  }, [answers]);
  return (
    <View style={styles.opening}>
      <LeafOpening />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NAVY },
  web: { flex: 1, backgroundColor: '#0E1735' },
  look: { flex: 1, backgroundColor: '#D3DEE7' },
  opening: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
