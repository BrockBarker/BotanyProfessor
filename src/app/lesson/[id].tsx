import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { LessonArt } from '@/components/LessonArt';
import { Button, Muted, ProgressBar } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { PLANTS } from '@/lib/data';
import { useLessonResults } from '@/lib/lessonProgress';
import { LESSONS, localExamples, scoreMessage, type Lesson, type LessonSlide } from '@/lib/lessons';
import { useStore } from '@/lib/store';

type Phase = 'learn' | 'quiz' | 'done';

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lesson = LESSONS[id ?? ''];
  const [phase, setPhase] = useState<Phase>('learn');
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  const { save } = useLessonResults();

  if (!lesson) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Lesson' }} />
        <Muted>This lesson is not ready yet.</Muted>
      </View>
    );
  }

  const title = `${lesson.icon} ${lesson.title}`;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title }} />
      {phase === 'learn' ? (
        <LearnPager key={round} lesson={lesson} onFinish={() => setPhase('quiz')} />
      ) : phase === 'quiz' ? (
        <Quiz
          key={round}
          lesson={lesson}
          onFinish={(s) => {
            setScore(s);
            save(lesson.id, s, lesson.questions.length);
            setPhase('done');
          }}
        />
      ) : (
        <Done
          lesson={lesson}
          score={score}
          onReview={() => {
            setRound((r) => r + 1);
            setPhase('learn');
          }}
          onRetry={() => {
            setRound((r) => r + 1);
            setPhase('quiz');
          }}
        />
      )}
    </View>
  );
}

function LearnPager({ lesson, onFinish }: { lesson: Lesson; onFinish: () => void }) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const last = lesson.slides.length - 1;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const i = Math.max(0, Math.min(last, Math.round(e.nativeEvent.contentOffset.x / width)));
    if (i !== index) setIndex(i);
  };
  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(last, i));
    setIndex(next);
    scroller.current?.scrollTo({ x: next * width, animated: true });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.card} onLayout={onLayout}>
        {width ? (
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={32}
            style={{ flex: 1 }}
          >
            {lesson.slides.map((s, i) => (
              <SlidePage key={s.key} slide={s} width={width} first={i === 0} lesson={lesson} />
            ))}
          </ScrollView>
        ) : null}
      </View>

      <View style={styles.dots} accessibilityLabel={`Slide ${index + 1} of ${lesson.slides.length}`}>
        {lesson.slides.map((s, i) => (
          <View key={s.key} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
      <View style={styles.buttons}>
        <Button kind="secondary" label="← Back" onPress={() => goTo(index - 1)} disabled={index === 0} style={styles.btn} />
        {index < last ? (
          <Button label="Next →" onPress={() => goTo(index + 1)} style={styles.btn} />
        ) : (
          <Button label="Check yourself →" onPress={onFinish} style={[styles.btn, { backgroundColor: C.know }]} />
        )}
      </View>
    </View>
  );
}

function SlidePage({ slide, width, first, lesson }: { slide: LessonSlide; width: number; first: boolean; lesson: Lesson }) {
  const { deck } = useStore();
  const examples = useMemo(() => {
    const inDeck = new Set(deck);
    return localExamples(slide, (sci) => inDeck.has(sci) && Boolean(PLANTS[sci]));
  }, [deck, slide]);

  return (
    <ScrollView style={{ width }} contentContainerStyle={styles.page}>
      <LessonArt art={slide.art} />
      <View style={styles.body}>
        <Text style={styles.kicker}>{first ? `Lesson ${lesson.number} · swipe to go on` : lesson.title}</Text>
        <Text style={styles.title} accessibilityRole="header">
          {slide.title}
        </Text>
        {slide.lines.map((line) => (
          <Text key={line} style={styles.line}>
            {line}
          </Text>
        ))}
        {slide.tip ? (
          <View style={styles.tip}>
            <Text style={styles.tipText}>💡 {slide.tip}</Text>
          </View>
        ) : null}
        {slide.warn ? (
          <View style={styles.warn}>
            <Text style={styles.warnText}>⚠️ {slide.warn}</Text>
          </View>
        ) : null}
        {examples.map((g) => (
          <View key={g.label} style={{ gap: S.xs }}>
            <Text style={styles.exLabel}>{g.label}</Text>
            <View style={styles.chips}>
              {g.sci.map((sci) => (
                <Pressable
                  key={sci}
                  onPress={() => router.push(`/plant/${PLANTS[sci].id}`)}
                  style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}
                  accessibilityRole="link"
                  accessibilityHint="Opens this plant's page"
                >
                  <Text style={styles.chipText}>{PLANTS[sci].common}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function Quiz({ lesson, onFinish }: { lesson: Lesson; onFinish: (score: number) => void }) {
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const q = lesson.questions[qi];
  const answered = picked !== null;
  const right = picked === q.answer;
  const lastQ = qi === lesson.questions.length - 1;

  const pick = (i: number) => {
    if (answered) return;
    setPicked(i);
    const ok = i === q.answer;
    if (ok) setScore((s) => s + 1);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
    }
  };
  const next = () => {
    if (lastQ) return onFinish(score);
    setQi(qi + 1);
    setPicked(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollWrap}>
      <View style={{ gap: S.xs }}>
        <Muted>
          Question {qi + 1} of {lesson.questions.length}
        </Muted>
        <ProgressBar value={qi / lesson.questions.length} height={6} />
      </View>
      <View style={styles.quizCard}>
        {q.art ? <LessonArt art={q.art} bare /> : null}
        <View style={styles.body}>
          <Text style={styles.title}>{q.prompt}</Text>
          <View style={{ gap: S.xs }}>
            {q.choices.map((c, i) => {
              const style = !answered
                ? null
                : i === q.answer
                  ? styles.choiceRight
                  : i === picked
                    ? styles.choiceWrong
                    : styles.choiceDim;
              return (
                <Pressable
                  key={c}
                  onPress={() => pick(i)}
                  disabled={answered}
                  style={({ pressed }) => [styles.choice, pressed && { opacity: 0.8 }, style]}
                  accessibilityRole="button"
                >
                  <Text style={styles.choiceText}>{c}</Text>
                  {answered && i === q.answer ? <Text style={styles.mark}>✓</Text> : null}
                  {answered && i === picked && !right ? <Text style={styles.mark}>✗</Text> : null}
                </Pressable>
              );
            })}
          </View>
          {answered ? (
            <View style={[styles.feedback, { backgroundColor: right ? '#DCEFD9' : '#FFF1E3' }]}>
              <Text style={[styles.feedbackHead, { color: right ? C.know : C.notYet }]}>{right ? 'Right!' : 'Not quite.'}</Text>
              <Text style={styles.line}>{q.explain}</Text>
            </View>
          ) : null}
        </View>
      </View>
      {answered ? <Button label={lastQ ? 'See my score' : 'Next question →'} onPress={next} /> : null}
    </ScrollView>
  );
}

function Done({ lesson, score, onReview, onRetry }: { lesson: Lesson; score: number; onReview: () => void; onRetry: () => void }) {
  const total = lesson.questions.length;
  return (
    <ScrollView contentContainerStyle={[styles.scrollWrap, styles.doneWrap]}>
      <Text style={styles.bigIcon}>{score === total ? '🏆' : lesson.icon}</Text>
      <Text style={styles.title}>
        {score} of {total} right
      </Text>
      <Text style={[styles.line, { textAlign: 'center' }]}>{scoreMessage(score, total)}</Text>
      <View style={{ gap: S.sm, alignSelf: 'stretch', marginTop: S.lg }}>
        <Button label="Back to lessons" onPress={() => router.back()} />
        <Button kind="secondary" label="Swipe through again" onPress={onReview} />
        {score < total ? <Button kind="secondary" label="Retry the questions" onPress={onRetry} /> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: S.lg },
  wrap: { flex: 1, padding: S.lg, gap: S.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  scrollWrap: { flexGrow: 1, padding: S.lg, gap: S.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  quizCard: { backgroundColor: C.card, borderRadius: R.lg, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  card: { flex: 1, backgroundColor: C.card, borderRadius: R.lg, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  page: { flexGrow: 1 },
  body: { padding: S.lg, gap: S.sm },
  kicker: { color: C.muted, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
  title: { fontSize: 24, fontWeight: '800', color: C.ink },
  line: { fontSize: 17, lineHeight: 25, color: C.ink },
  tip: { backgroundColor: '#FFF4D6', borderRadius: R.sm, padding: S.md },
  tipText: { fontSize: 15, lineHeight: 22, color: C.ink, fontWeight: '600' },
  warn: { backgroundColor: C.dangerBg, borderRadius: R.sm, padding: S.md },
  warnText: { fontSize: 15, lineHeight: 22, color: C.danger, fontWeight: '600' },
  exLabel: { color: C.forest, fontWeight: '800', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: S.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.xs },
  chip: { backgroundColor: '#E6EFE2', borderRadius: 999, paddingHorizontal: S.md, paddingVertical: 6 },
  chipText: { color: C.forest, fontWeight: '700', fontSize: 14 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#CBD5C5' },
  dotOn: { backgroundColor: C.forest, width: 18 },
  buttons: { flexDirection: 'row', gap: S.sm },
  btn: { flex: 1, paddingHorizontal: S.sm },
  choice: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: R.md,
    paddingVertical: 14,
    paddingHorizontal: S.md,
    backgroundColor: C.card,
  },
  choiceText: { fontSize: 17, fontWeight: '700', color: C.ink, flexShrink: 1 },
  mark: { fontSize: 18, fontWeight: '900', color: C.ink },
  choiceRight: { backgroundColor: '#DCEFD9', borderColor: C.know },
  choiceWrong: { backgroundColor: '#F7DEDA', borderColor: C.notYet },
  choiceDim: { opacity: 0.55 },
  feedback: { borderRadius: R.sm, padding: S.md, gap: 2 },
  feedbackHead: { fontWeight: '900', fontSize: 16 },
  doneWrap: { alignItems: 'center', justifyContent: 'center', gap: S.md },
  bigIcon: { fontSize: 72 },
});
