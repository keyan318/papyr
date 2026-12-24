import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { BookCover } from '@/components/library/book-cover';
import { feel, useChime } from '@/components/onboarding/feel';
import { CREAM, LeafOpening, NAVY, OPENING } from '@/components/onboarding/leaf-opening';
import { MARCUS } from '@/components/onboarding/marcus';
import { GOLD, Press, SignIn, SOFT } from '@/components/onboarding/sign-in';
import StoryDom from '@/components/onboarding/story-dom';
import { fonts } from '@/lib/colors';
import { creditOf, guideTitle, type Guide } from '@/lib/guided';
import { useLaunched } from '@/lib/launch';
import { playMusic, stopMusic } from '@/lib/music';
import { promise, suggestGuides, type Answers } from '@/lib/onboarding';
import { prepareSounds } from '@/lib/sounds';
import { finishWelcome, updateReader, useFirstVisit, useReader } from '@/lib/store';

const rise = (turn: number) => FadeInDown.duration(620).delay(90 * turn).easing(Easing.bezier(0.22, 0.8, 0.24, 1));
/** The journals are dealt onto the page, one after another. */
const deal = (turn: number) =>
  FadeInDown.springify()
    .duration(700)
    .dampingRatio(0.7)
    .delay(260 + 110 * turn)
    .withInitialValues({ transform: [{ translateY: 90 }] });

/** A new reader's first visit: Marcus's story, what Papyr is for, his questions, a teacher to write with, an account, then the library. */
export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const first = useFirstVisit();
  // Back from Google after the phone closed the app: carry on from signing in.
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [step, setStep] = useState<'story' | 'teacher' | 'welcome' | 'opening'>(code ? 'welcome' : 'story');
  const [answers, setAnswers] = useState<Answers>({});
  const [guideId, setGuideId] = useState<string>();
  const launched = useLaunched();
  const music = useReader().music !== false;

  // The lyre plays from the first scene until the library opens.
  useEffect(() => {
    if (launched && music) playMusic();
    else stopMusic(500);
  }, [launched, music]);
  useEffect(() => () => stopMusic(), []);
  useEffect(prepareSounds, []);

  const [reader, setReader] = useState(false);
  useEffect(() => {
    // A browser can't tell, and always answers yes.
    if (Platform.OS === 'web') return;
    AccessibilityInfo.isScreenReaderEnabled().then(setReader, () => {});
    const listening = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => listening.remove();
  }, []);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      {step === 'story' && (
        <StoryDom
          top={insets.top}
          bottom={insets.bottom}
          again={!first}
          ready={launched}
          music={music}
          setMusic={async (on) => updateReader({ music: on })}
          reader={reader}
          feel={feel}
          close={async () => (router.canGoBack() ? router.back() : router.replace('/'))}
          done={async (given) => {
            setAnswers(given);
            setStep('teacher');
          }}
          dom={{ style: styles.web, scrollEnabled: false, bounces: false, contentInsetAdjustmentBehavior: 'never' }}
        />
      )}
      {step === 'teacher' && (
        <Teacher
          guides={suggestGuides(answers)}
          onPick={(id) => {
            setGuideId(id);
            setStep('welcome');
          }}
        />
      )}
      {step === 'welcome' && <SignIn screen="welcome" line={promise(answers)} onDone={() => setStep('opening')} onSkip={() => setStep('opening')} />}
      {step === 'opening' && <Opening answers={answers} guideId={guideId} />}
    </View>
  );
}

const JOURNALS = ['journal1', 'journal2', 'journal3'] as const;

/** Marcus had Rusticus. The reader can have one of the guided journals. */
function Teacher({ guides, onPick }: { guides: Guide[]; onPick: (guideId?: string) => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [picked, setPicked] = useState(guides[0]);
  const still = useReducedMotion();
  const chime = useChime();
  // Heard as each one lands: left, middle, right.
  const dealt = useEffectEvent((i: number) => chime(JOURNALS[i]));
  useEffect(() => {
    const timers = JOURNALS.map((_, i) => setTimeout(() => dealt(i), 420 + 110 * i));
    return () => timers.forEach(clearTimeout);
  }, []);
  const pick = (g: Guide) => {
    if (g.id === picked.id) return;
    void feel('tick');
    chime(JOURNALS[guides.indexOf(g)] ?? 'journal2');
    setPicked(g);
  };
  const cover = (Math.min(width, 440) - 56 - 32) / 3;

  return (
    <View style={[styles.page, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 8 }]}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrolled}>
        <Animated.View entering={rise(0)} style={styles.says}>
          <SvgXml xml={MARCUS.calm} width={80} height={90} />
          <Text style={styles.said}>Rusticus kept me on track. Everyone needs someone who asks the hard questions.</Text>
        </Animated.View>
        <Animated.View entering={rise(1)}>
        <Text accessibilityRole="header" style={styles.title}>
          Who will keep you on track?
        </Text>
        <Text style={styles.text}>Each of these journals asks you questions inspired by a teacher of today. They suit what you told me.</Text>
        </Animated.View>
        <View accessibilityRole="radiogroup" style={styles.covers}>
          {guides.map((g, i) => {
            const on = g.id === picked.id;
            return (
              <Animated.View key={g.id} entering={deal(i)}>
              <Pressable onPress={() => pick(g)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${guideTitle(g)}. ${creditOf(g)}`} style={styles.pick}>
                <Animated.View style={[styles.cover, still && styles.still, on ? styles.lifted : styles.resting]}>
                  <BookCover book={{ title: guideTitle(g), cloth: '', ink: '', guideId: g.id }} width={cover} />
                </Animated.View>
                <Animated.View style={[styles.mark, still && styles.still, on && styles.marked]} />
              </Pressable>
              </Animated.View>
            );
          })}
        </View>
        <Animated.View key={picked.id} entering={FadeInDown.duration(380)} accessibilityLiveRegion="polite" style={styles.about}>
          <Text style={styles.name}>{guideTitle(picked)}</Text>
          <Text style={styles.credit}>{creditOf(picked)}</Text>
          <Text style={styles.text}>{picked.about}</Text>
          {!picked.original && <Text style={styles.fine}>{`Papyr wrote the questions. ${picked.author} hasn’t written or endorsed this journal.`}</Text>}
        </Animated.View>
      </ScrollView>
      <Press label="Start with this journal" kind="gold" onPress={() => onPick(picked.id)} />
      <Pressable onPress={() => onPick()} accessibilityRole="button" style={styles.quiet}>
        <Text style={styles.quietText}>I’ll make my own journal</Text>
      </Pressable>
    </View>
  );
}

function Opening({ answers, guideId }: { answers: Answers; guideId?: string }) {
  const chime = useChime();
  const opened = useEffectEvent(() => chime('open'));
  useEffect(() => opened(), []);
  useEffect(() => {
    const t = setTimeout(() => {
      finishWelcome(answers, guideId);
      router.dismissTo('/');
    }, OPENING + 500);
    return () => clearTimeout(t);
  }, [answers, guideId]);
  return (
    <View style={styles.opening}>
      <LeafOpening />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NAVY },
  web: { flex: 1, backgroundColor: '#0E1735' },
  page: { flex: 1, paddingHorizontal: 28, width: '100%', maxWidth: 440, alignSelf: 'center' },
  scroll: { flex: 1 },
  scrolled: { paddingBottom: 20 },
  says: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, borderBottomWidth: 1, borderColor: '#4A5D99', marginBottom: 20 },
  said: { flex: 1, fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: SOFT, paddingBottom: 14 },
  title: { fontFamily: fonts.serifDisplay, fontSize: 23, lineHeight: 29, color: CREAM, marginBottom: 6 },
  text: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: SOFT },
  covers: { flexDirection: 'row', gap: 16, marginTop: 22 },
  pick: { gap: 14 },
  cover: { transitionProperty: ['transform', 'opacity'], transitionDuration: 260, transitionTimingFunction: 'ease-out' },
  lifted: { transform: [{ translateY: -8 }, { scale: 1.06 }], opacity: 1 },
  resting: { transform: [{ translateY: 0 }, { scale: 0.96 }], opacity: 0.65 },
  still: { transitionDuration: 0 },
  mark: { height: 3, borderRadius: 2, backgroundColor: GOLD, opacity: 0, transform: [{ scaleX: 0.3 }], transitionProperty: ['transform', 'opacity'], transitionDuration: 260, transitionTimingFunction: 'ease-out' },
  marked: { opacity: 1, transform: [{ scaleX: 1 }] },
  about: { marginTop: 14, gap: 4 },
  name: { fontFamily: fonts.serifDisplay, fontSize: 18, lineHeight: 24, color: CREAM },
  credit: { fontFamily: fonts.sansBold, fontSize: 14, lineHeight: 20, color: GOLD, marginBottom: 4 },
  fine: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: '#B9C3E2', marginTop: 6 },
  quiet: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  quietText: { fontFamily: fonts.sansBold, fontSize: 15, color: CREAM },
  opening: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
