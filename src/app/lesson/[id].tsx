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

import { PlantPhoto } from '@/components/PlantPhoto';
import { Button, Muted, ProgressBar } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { COURSE, lessonById, lessonPhoto } from '@/lib/course';
import { PLANTS } from '@/lib/data';
import { useLessonResults } from '@/lib/lessonProgress';
import { type CheckPage, findTerm, type Lesson, localExamples, scoreMessage, type TeachPage } from '@/lib/lessons';
import { useStore } from '@/lib/store';

type Phase = 'learn' | 'quiz' | 'done';

function haptic(ok: boolean) {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(
    () => {},
  );
}

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lesson = lessonById(String(id));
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

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: lesson.title }} />
      {phase === 'learn' ? (
        <Pager key={round} lesson={lesson} onFinish={() => setPhase('quiz')} />
      ) : phase === 'quiz' ? (
        <Quiz
          key={round}
          lesson={lesson}
          onFinish={(s) => {
            setScore(s);
            save(lesson.id, s, lesson.quiz.length);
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

/** Swipe through the teaching pages. A check page holds the swipe until it is answered. */
function Pager({ lesson, onFinish }: { lesson: Lesson; onFinish: () => void }) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const scroller = useRef<ScrollViewInstance>(null);
  const pages = lesson.pages;
  const last = pages.length - 1;
  const current = pages[index];
  const blocked = current.kind === 'check' && answers[current.key] === undefined;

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
      <View style={styles.progressRow}>
        <View style={{ flex: 1 }}>
          <ProgressBar value={(index + 1) / pages.length} height={4} color={C.forest} />
        </View>
        <Text style={styles.count}>
          {index + 1}/{pages.length}
        </Text>
      </View>
      <View style={styles.card} onLayout={onLayout}>
        {width ? (
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            // Hold the swipe on an unanswered question. Going back stays possible with the button.
            scrollEnabled={!blocked}
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={32}
            style={{ flex: 1 }}
          >
            {pages.map((p, i) =>
              p.kind === 'page' ? (
                <TeachView key={p.key} page={p} width={width} lesson={lesson} first={i === 0} />
              ) : (
                <ScrollView key={p.key} style={{ width }} contentContainerStyle={styles.page}>
                  <View style={styles.body}>
                    <Text style={styles.kicker}>Quick check</Text>
                    <Question
                      q={p}
                      picked={answers[p.key] ?? null}
                      onPick={(c) => {
                        setAnswers((a) => ({ ...a, [p.key]: c }));
                        haptic(c === p.answer);
                      }}
                    />
                  </View>
                </ScrollView>
              ),
            )}
          </ScrollView>
        ) : null}
      </View>
      <View style={styles.buttons}>
        <Button kind="secondary" label="Back" onPress={() => goTo(index - 1)} disabled={index === 0} style={styles.btn} />
        {index < last ? (
          <Button label={blocked ? 'Pick an answer' : 'Next'} onPress={() => goTo(index + 1)} disabled={blocked} style={styles.btn} />
        ) : (
          <Button label="Quiz me" onPress={onFinish} style={[styles.btn, { backgroundColor: C.know }]} />
        )}
      </View>
    </View>
  );
}

function TeachView({ page, width, lesson, first }: { page: TeachPage; width: number; lesson: Lesson; first: boolean }) {
  const { deck } = useStore();
  const examples = useMemo(() => {
    const inDeck = new Set(deck);
    return localExamples(page, (sci) => inDeck.has(sci) && Boolean(PLANTS[sci]));
  }, [deck, page]);
  const term = page.term ? findTerm(COURSE.glossary, page.term) : undefined;
  const image = page.photo?.image;

  return (
    <ScrollView style={{ width }} contentContainerStyle={styles.page}>
      {image ? (
        <PlantPhoto photo={lessonPhoto(page.key, image)} style={styles.photo} label={page.photo?.show ?? page.title} />
      ) : null}
      <View style={styles.body}>
        <View style={styles.kickerRow}>
          <Text style={styles.kicker}>{first ? lesson.subtitle || lesson.title : lesson.title}</Text>
          {first && lesson.status === 'draft' ? <Text style={styles.draft}>Draft</Text> : null}
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {page.title}
        </Text>
        {term ? (
          <View style={styles.term} accessibilityLabel={`${term.term}${term.say ? `, said ${term.say}` : ''}: ${term.meaning}`}>
            <Text style={styles.termWord}>{term.term}</Text>
            {term.say ? <Text style={styles.termSay}>{term.say}</Text> : null}
            {term.root ? <Text style={styles.termRoot}>From {term.root}</Text> : null}
          </View>
        ) : null}
        {page.lines.map((line) => (
          <Text key={line} style={styles.line}>
            {line}
          </Text>
        ))}
        {page.tip ? (
          <View style={styles.tip}>
            <Text style={styles.tipText}>{page.tip}</Text>
          </View>
        ) : null}
        {page.warn ? (
          <View style={styles.warn}>
            <Text style={styles.warnText}>{page.warn}</Text>
          </View>
        ) : null}
        {examples.map((g) => (
          <View key={g.label || g.sci.join()} style={{ gap: S.xs }}>
            <Text style={styles.exLabel}>{g.label || 'Near you'}</Text>
            <View style={styles.chips}>
              {g.sci.map((sci) => (
                <Pressable
                  key={sci}
                  onPress={() => router.push(`/plant/${PLANTS[sci].id}`)}
                  style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}
                  accessibilityRole="link"
                  accessibilityHint="Opens this plant's card"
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

function Question({ q, picked, onPick }: { q: CheckPage; picked: number | null; onPick: (i: number) => void }) {
  const answered = picked !== null;
  const right = picked === q.answer;
  return (
    <View style={{ gap: S.sm }}>
      <Text style={styles.title}>{q.prompt}</Text>
      <View style={{ gap: S.xs }}>
        {q.choices.map((c, i) => {
          const look = !answered ? null : i === q.answer ? styles.choiceRight : i === picked ? styles.choiceWrong : styles.choiceDim;
          return (
            <Pressable
              key={c}
              onPress={() => onPick(i)}
              disabled={answered}
              style={({ pressed }) => [styles.choice, pressed && { opacity: 0.8 }, look]}
              accessibilityRole="button"
              accessibilityState={{ selected: picked === i }}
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
          <Text style={[styles.feedbackHead, { color: right ? C.know : C.notYet }]}>{right ? 'Right' : 'Not quite'}</Text>
          <Text style={styles.feedbackText}>{q.why}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Quiz({ lesson, onFinish }: { lesson: Lesson; onFinish: (score: number) => void }) {
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const q = lesson.quiz[qi];
  const lastQ = qi === lesson.quiz.length - 1;

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const ok = i === q.answer;
    if (ok) setScore((s) => s + 1);
    haptic(ok);
  };
  const next = () => {
    if (lastQ) return onFinish(score);
    setQi(qi + 1);
    setPicked(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollWrap}>
      <View style={styles.progressRow}>
        <View style={{ flex: 1 }}>
          <ProgressBar value={qi / lesson.quiz.length} height={4} color={C.know} />
        </View>
        <Text style={styles.count}>
          {qi + 1}/{lesson.quiz.length}
        </Text>
      </View>
      <View style={styles.quizCard}>
        <Text style={styles.kicker}>Quiz</Text>
        <Question key={q.key} q={q} picked={picked} onPick={pick} />
      </View>
      {picked !== null ? <Button label={lastQ ? 'See my score' : 'Next question'} onPress={next} /> : null}
    </ScrollView>
  );
}

function Done({ lesson, score, onReview, onRetry }: { lesson: Lesson; score: number; onReview: () => void; onRetry: () => void }) {
  const total = lesson.quiz.length;
  return (
    <ScrollView contentContainerStyle={[styles.scrollWrap, styles.doneWrap]}>
      <Text style={styles.doneScore}>
        {score}/{total}
      </Text>
      <Text style={styles.title}>{lesson.title} complete</Text>
      <Text style={[styles.line, { textAlign: 'center' }]}>{scoreMessage(score, total)}</Text>
      <View style={{ gap: S.sm, alignSelf: 'stretch', marginTop: S.lg }}>
        <Button label="Done" onPress={() => router.back()} />
        {score < total ? <Button kind="secondary" label="Retry the questions" onPress={onRetry} /> : null}
        <Button kind="ghost" label="Go through the pages again" onPress={onReview} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: S.lg },
  wrap: { flex: 1, padding: S.lg, paddingTop: S.sm, gap: S.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  scrollWrap: { flexGrow: 1, padding: S.lg, paddingTop: S.sm, gap: S.md, maxWidth: 560, width: '100%', alignSelf: 'center' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  count: { color: C.muted, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  card: { flex: 1, backgroundColor: C.card, borderRadius: R.lg, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  quizCard: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, padding: S.lg, gap: S.sm },
  page: { flexGrow: 1 },
  photo: { height: 280, borderRadius: 0 },
  body: { padding: S.lg, paddingTop: S.xl, gap: S.md },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  kicker: { color: C.muted, fontWeight: '700', fontSize: 13 },
  draft: {
    color: C.warn,
    backgroundColor: C.warnBg,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: 'hidden',
  },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: C.ink },
  term: { borderLeftWidth: 3, borderLeftColor: C.leaf, paddingLeft: S.md, paddingVertical: 2, gap: 2 },
  termWord: { fontSize: 20, fontWeight: '800', color: C.forest },
  termSay: { fontSize: 13, color: C.muted, letterSpacing: 0.5 },
  termRoot: { fontSize: 13, lineHeight: 18, color: C.muted, fontStyle: 'italic', marginTop: 2 },
  line: { fontSize: 17, lineHeight: 26, color: C.ink },
  tip: { backgroundColor: '#F3EFE2', borderRadius: R.sm, padding: S.md },
  tipText: { fontSize: 15, lineHeight: 22, color: C.ink },
  warn: { backgroundColor: C.dangerBg, borderRadius: R.sm, padding: S.md },
  warnText: { fontSize: 15, lineHeight: 22, color: C.danger, fontWeight: '600' },
  exLabel: { color: C.muted, fontWeight: '700', fontSize: 13, marginTop: S.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.xs },
  chip: { backgroundColor: '#E9F0E5', borderRadius: 999, paddingHorizontal: S.md, paddingVertical: 7 },
  chipText: { color: C.forest, fontWeight: '700', fontSize: 14 },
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
  choiceText: { fontSize: 16, fontWeight: '700', color: C.ink, flexShrink: 1 },
  mark: { fontSize: 18, fontWeight: '900', color: C.ink },
  choiceRight: { backgroundColor: '#DCEFD9', borderColor: C.know },
  choiceWrong: { backgroundColor: '#F7DEDA', borderColor: C.notYet },
  choiceDim: { opacity: 0.5 },
  feedback: { borderRadius: R.sm, padding: S.md, gap: 2 },
  feedbackHead: { fontWeight: '800', fontSize: 15 },
  feedbackText: { fontSize: 15, lineHeight: 22, color: C.ink },
  doneWrap: { alignItems: 'center', justifyContent: 'center', gap: S.sm },
  doneScore: { fontSize: 64, fontWeight: '800', color: C.forest, fontVariant: ['tabular-nums'] },
});
