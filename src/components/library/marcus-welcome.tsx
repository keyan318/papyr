import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import { MARCUS } from '@/components/onboarding/marcus';
import { fonts, ink, muted } from '@/lib/colors';
import { ASIDES, greeting } from '@/lib/greeting';
import { questionsIn } from '@/lib/guided';
import { useLaunched } from '@/lib/launch';
import { MEDITATIONS } from '@/lib/meditations';
import { isBlank, type Book, type Reader } from '@/lib/model';
import { tapHaptic } from '@/lib/sounds';
import { askMarcus } from '@/lib/store';

const FACE = 60;
const WIDTH = 66;
const HEIGHT = (WIDTH * 270) / 240;
const HOUR = 60 * 60 * 1000;
/** How long he says hello, or anything else, before he goes back to his question. */
const SPEAKS = 6000;

/** When they came in. Coming back after an hour or more counts as coming in again. */
function useArrived() {
  const [arrived, setArrived] = useState(() => Date.now());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setArrived((was) => (Date.now() - was > HOUR ? Date.now() : was));
    });
    return () => sub.remove();
  }, []);
  return arrived;
}

/** One question a day from the Meditations, leaving out those already answered. */
function useQuestion(books: Book[], arrived: number) {
  const [skipped, setSkipped] = useState(0);
  const answered = new Set(books.filter((b) => b.guideId === 'marcus').flatMap((b) => b.pages.filter((p) => !isBlank(p)).flatMap((p) => questionsIn(p.doc))));
  const left = MEDITATIONS.filter((q) => !answered.has(q.text));
  const from = left.length ? left : MEDITATIONS;
  return { question: from[(Math.floor(arrived / (24 * HOUR)) + skipped) % from.length], another: () => setSkipped(skipped + 1) };
}

/** Marcus greets the reader, then asks the day's question in the same place. Writing about it opens his journal there. Tapped, he blinks, changes his look, and says something else for a moment. */
export function MarcusWelcome({ books, reader, large }: { books: Book[]; reader: Reader; /** The heading of a wide page. */ large?: boolean }) {
  const arrived = useArrived();
  const { hello, line } = greeting(books, reader, arrived);
  const { question, another } = useQuestion(books, arrived);
  const [taps, setTaps] = useState(0);
  // Each hello and each aside is said once. After that it's the question's turn.
  const saying = `${arrived}-${taps}`;
  const [said, setSaid] = useState('');
  const asking = said === saying;
  const aside = taps && !asking ? ASIDES[(taps - 1) % ASIDES.length] : undefined;
  const launched = useLaunched();
  useEffect(() => {
    // Papyr's own opening covers him at first, so he waits for it.
    if (!launched) return;
    const t = setTimeout(() => setSaid(saying), SPEAKS);
    return () => clearTimeout(t);
  }, [saying, launched]);
  const still = useReducedMotion();
  const idle = useSharedValue(0);
  const wink = useSharedValue(0);
  const hop = useSharedValue(0);
  const tilt = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    idle.set(withRepeat(withSequence(withDelay(4200, withTiming(1, { duration: 1 })), withDelay(130, withTiming(0, { duration: 1 }))), -1));
    return () => cancelAnimation(idle);
  }, [still, idle]);

  const poke = () => {
    tapHaptic();
    setTaps(taps + 1);
    if (still) return;
    const side = taps % 2 ? -1 : 1;
    // The blink hides the change of face.
    wink.set(withSequence(withTiming(1, { duration: 1 }), withDelay(140, withTiming(0, { duration: 1 }))));
    hop.set(withSequence(withTiming(-5, { duration: 120, easing: Easing.bezier(0.2, 0.8, 0.4, 1) }), withSpring(0, { stiffness: 380, damping: 11, mass: 0.6 })));
    tilt.set(withSequence(withTiming(7 * side, { duration: 130 }), withSpring(0, { stiffness: 220, damping: 8, mass: 0.6 })));
  };

  const write = () => {
    const { id, page } = askMarcus(question);
    router.push({ pathname: '/book/[id]', params: { id, page: String(page) } });
  };

  const lids = useAnimatedStyle(() => ({ opacity: Math.max(idle.get(), wink.get()) }));
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: hop.get() }, { rotate: `${tilt.get()}deg` }] }));

  return (
    <View style={[styles.row, large && styles.rowLarge]}>
      <Pressable onPress={poke} accessibilityRole="button" accessibilityLabel="Marcus" accessibilityHint="Says something to write about" style={styles.face}>
        <Animated.View style={[styles.marcus, body]}>
          <SvgXml xml={MARCUS[aside?.look ?? (asking ? 'think' : 'glad')]} width={WIDTH} height={HEIGHT} />
          <Animated.View style={[StyleSheet.absoluteFill, lids]}>
            <SvgXml xml={MARCUS.shut} width={WIDTH} height={HEIGHT} />
          </Animated.View>
        </Animated.View>
      </Pressable>
      <View style={styles.words}>
        {/* Here from the start, unseen, so nothing below moves when its turn comes. */}
        <Animated.View key={asking ? 'asking' : 'waiting'} entering={asking ? FadeIn.duration(420) : undefined} aria-hidden={!asking} pointerEvents={asking ? 'auto' : 'none'} style={!asking && styles.waiting}>
          <Animated.View key={question.text} entering={asking ? FadeIn.duration(260) : undefined} accessibilityLiveRegion="polite">
            <Text style={[styles.question, large && styles.questionLarge]}>{question.text}</Text>
            <Text style={styles.from}>{question.by}</Text>
          </Animated.View>
          <View style={styles.ways}>
            <Pressable onPress={write} disabled={!asking} accessibilityRole="button" style={({ pressed }) => [styles.way, pressed && styles.pressed]}>
              <Text style={styles.write}>Write about it</Text>
            </Pressable>
            <Pressable onPress={another} disabled={!asking} accessibilityRole="button" style={({ pressed }) => [styles.way, pressed && styles.pressed]}>
              <Text style={styles.another}>Ask me another</Text>
            </Pressable>
          </View>
        </Animated.View>
        {!asking && (
          <Animated.View key={saying} entering={FadeIn.duration(260)} exiting={FadeOut.duration(200)} accessibilityLiveRegion="polite" pointerEvents="none" style={styles.speech}>
            {!aside && (
              <Text accessibilityRole="header" style={[styles.hello, large && styles.helloLarge]}>
                {hello}
              </Text>
            )}
            <Text style={aside ? styles.aside : styles.line}>{aside?.text ?? line}</Text>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 640, minHeight: 72, alignSelf: 'center', paddingHorizontal: 20, gap: 14 },
  face: { width: FACE, height: FACE, borderRadius: FACE / 2, overflow: 'hidden', backgroundColor: '#1B2A5E' },
  marcus: { position: 'absolute', left: (FACE - WIDTH) / 2, top: 1, width: WIDTH, height: HEIGHT, transformOrigin: '50% 90%' },
  rowLarge: { maxWidth: '100%', alignSelf: 'stretch', paddingHorizontal: 0, gap: 16 },
  words: { flex: 1, minWidth: 0 },
  waiting: { opacity: 0 },
  speech: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  question: { fontFamily: fonts.serifDisplay, fontSize: 17, lineHeight: 23, color: ink },
  questionLarge: { fontSize: 22, lineHeight: 29 },
  from: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: muted },
  ways: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  way: { minHeight: 44, justifyContent: 'center' },
  write: { fontFamily: fonts.sansBold, fontSize: 15, color: ink, textDecorationLine: 'underline' },
  another: { fontFamily: fonts.sansMedium, fontSize: 15, color: muted },
  pressed: { opacity: 0.6 },
  helloLarge: { fontSize: 32, lineHeight: 39 },
  hello: { fontFamily: fonts.serifDisplay, fontSize: 19, lineHeight: 25, color: ink },
  line: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: muted },
  aside: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 22, color: ink },
});
