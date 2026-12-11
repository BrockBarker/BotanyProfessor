import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ToxicBadge } from '@/components/PlantDetails';
import { PlantPhoto } from '@/components/PlantPhoto';
import { Slideshow } from '@/components/Slideshow';
import { Body, Button, Card, H1, Muted } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { FAMILIES, photoUrl, PLANTS } from '@/lib/data';
import {
  categoryMembers,
  familiesInDeck,
  familyName,
  type FamilyGroup,
  parseFamily,
  planDaily,
  planGroupSession,
} from '@/lib/families';
import { buildQuestion, lookalikeTip, type Question } from '@/lib/quiz';
import { type Achievement, CATEGORY_LABEL, CATEGORY_ORDER } from '@/lib/progress';
import { buildSlides, type Slide } from '@/lib/slides';
import {
  chooseQuizKey,
  introPhotos,
  isKnown,
  requiredSteps,
  VIEW_LABEL,
  carryMissed,
  type QueueItem,
  type Round,
  type SessionPlan,
} from '@/lib/srs';
import { useStore } from '@/lib/store';
import type { Photo, Plant, PlantProgress, View as PlantView } from '@/lib/types';

type Phase = 'teach' | 'quiz';
type Current = QueueItem & { key: string; question?: Question };

/** A missed plant is re-taught and re-quizzed at most this many times per session. */
const MAX_RETRIES = 2;

function viewOfKey(plant: Plant, key: string): PlantView | null {
  if (key.startsWith('view:')) return key.slice(5) as PlantView;
  if (key.startsWith('photo:')) return plant.photos.find((p) => `photo:${p.id}` === key)?.view ?? null;
  return null;
}

type Session = {
  rounds: Round[];
  round: number;
  phase: Phase;
  /** Plants left in this phase; queue[0] is on screen. */
  queue: string[];
  /** Plants missed in this round's quiz. */
  missed: string[];
  /** Shown between phases: "quiz time" after teaching, "round done" after a quiz. */
  pause: 'toQuiz' | 'roundDone' | null;
  roundScore: { right: number; asked: number };
};

function startRound(rounds: Round[], round: number): Session {
  const r = rounds[round];
  const phase: Phase = r.teach.length ? 'teach' : 'quiz';
  return {
    rounds,
    round,
    phase,
    queue: phase === 'teach' ? r.teach : r.quiz,
    missed: [],
    pause: null,
    roundScore: { right: 0, asked: 0 },
  };
}

/** What to study: the whole local deck, or one family's plants. */
type Scope = {
  deck: string[];
  /** Set when studying one family or category; otherwise the daily session. */
  members?: string[];
  title: string;
  backLabel: string;
};

function planFor(scope: Scope, plants: Record<string, PlantProgress>): SessionPlan & { practice?: boolean } {
  const now = Date.now();
  return scope.members ? planGroupSession(scope.members, PLANTS, plants, now) : planDaily(scope.deck, PLANTS, plants, now);
}

function scopeFor(deck: string[], families: FamilyGroup[], family?: string, category?: string): Scope {
  const group = family ? families.find((g) => g.sci === family) : undefined;
  if (group) {
    const name = familyName(group);
    return { deck, members: group.members, title: name, backLabel: `Back to the ${name.toLowerCase()}` };
  }
  const cat = CATEGORY_ORDER.find((c) => c === category);
  if (cat) {
    const label = CATEGORY_LABEL[cat].label;
    return { deck, members: categoryMembers(deck, PLANTS, cat), title: label, backLabel: `Back to ${label.toLowerCase()}` };
  }
  return { deck, title: "Today's plants", backLabel: 'Back to home' };
}

function newSession(scope: Scope, plants: Record<string, PlantProgress>): Session | null {
  const { rounds } = planFor(scope, plants);
  return rounds.length ? startRound(rounds, 0) : null;
}

export default function Study() {
  const { deck, study, meet, answer } = useStore();
  // Opened from a family page: study just that family's plants.
  const { family, category } = useLocalSearchParams<{ family?: string; category?: string }>();
  const families = useMemo(() => familiesInDeck(deck, PLANTS), [deck]);
  const scope = scopeFor(deck, families, family, category);
  const pool = scope.members && scope.members.length >= 4 ? scope.members : deck;
  const title = scope.title;
  const pick = (s: Session | null): Current | null => {
    const sci = s && !s.pause ? s.queue[0] : undefined;
    if (!s || !sci) return null;
    if (s.phase === 'teach') return { sci, mode: 'intro', key: 'intro' };
    const key = chooseQuizKey(PLANTS[sci], study.plants[sci]);
    const met = new Set([...Object.keys(study.plants), ...s.rounds.flatMap((r) => r.teach)]);
    const question = buildQuestion(PLANTS[sci], key, pool, PLANTS, { met });
    return { sci, mode: 'quiz', key, question };
  };
  const [session, setSession] = useState<Session | null>(() => newSession(scope, study.plants));
  const [current, setCurrent] = useState<Current | null>(() => pick(session));
  const [picked, setPicked] = useState<string | null>(null);
  const [retries, setRetries] = useState<Record<string, number>>({});
  const [tally, setTally] = useState({ right: 0, notYet: 0, met: 0 });
  const [earned, setEarned] = useState<Achievement[]>([]);
  const [toast, setToast] = useState<Achievement | null>(null);
  const [turn, setTurn] = useState(0);
  const [started, setStarted] = useState(() => !!session);

  const go = (next: Session | null) => {
    const c = pick(next);
    setSession(next);
    setCurrent(c);
    setPicked(null);
    setTurn((t) => t + 1);
  };

  // Record that a new plant has been met, and warm the image cache for the next cards.
  useEffect(() => {
    if (current?.mode === 'intro') meet(current.sci);
    const upcoming = (session?.queue ?? []).slice(1, 3).flatMap((sci) => PLANTS[sci]?.photos.slice(0, 3) ?? []);
    if (upcoming.length) Image.prefetch(upcoming.map((p) => photoUrl(p.url, 'large'))).catch(() => {});
  }, [current, session, meet]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  /** Move past the card on screen, rolling over into the quiz or the end of the round. */
  const advance = (s: Session, again = false) => {
    const sci = s.queue[0];
    const rest = again && sci ? [...s.queue.slice(1), sci] : s.queue.slice(1);
    let next: Session = { ...s, queue: rest };
    if (!rest.length) {
      if (s.phase === 'teach') {
        next = { ...next, phase: 'quiz', queue: s.rounds[s.round].quiz, pause: 'toQuiz' };
      } else {
        next = { ...next, rounds: carryMissed(s.rounds, s.round, s.missed), pause: 'roundDone' };
      }
    }
    go(next);
  };

  const onLearnDone = (again: boolean) => {
    if (!current || !session || current.mode !== 'intro') return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!again && !session.rounds[session.round].refresh.includes(current.sci)) {
      setTally((t) => ({ ...t, met: t.met + 1 }));
    }
    // "Again" shows the slides once more at the end of this teaching round.
    advance(session, again);
  };

  const onPick = (sci: string) => {
    if (!current || !session || picked) return;
    const correct = sci === current.sci;
    setPicked(sci);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(
        correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      ).catch(() => {});
    }
    const fresh = answer(current.sci, current.key, correct);
    setTally((t) => (correct ? { ...t, right: t.right + 1 } : { ...t, notYet: t.notYet + 1 }));
    if (fresh.length) {
      setEarned((e) => [...e, ...fresh]);
      setToast(fresh[fresh.length - 1]);
    }
    let missed = session.missed;
    const tries = retries[current.sci] ?? 0;
    if (!correct && tries < MAX_RETRIES) {
      setRetries((r) => ({ ...r, [current.sci]: tries + 1 }));
      missed = [...missed, current.sci];
    }
    const { right, asked } = session.roundScore;
    setSession({ ...session, missed, roundScore: { right: right + (correct ? 1 : 0), asked: asked + 1 } });
  };

  const continueSession = () => {
    if (!session) return;
    if (session.pause === 'toQuiz') return go({ ...session, pause: null });
    const nextRound = session.round + 1;
    go(nextRound < session.rounds.length ? startRound(session.rounds, nextRound) : null);
  };

  const keepGoing = () => {
    const next = newSession(scope, study.plants);
    if (next) setStarted(true);
    go(next);
  };

  const plant = current ? PLANTS[current.sci] : null;

  const header = <Stack.Screen options={{ title }} />;
  if (session?.pause) {
    return (
      <>
        {header}
        <Pause session={session} onContinue={continueSession} onStop={() => go(null)} />
      </>
    );
  }
  if (!current) {
    return (
      <>
        {header}
        <Summary tally={tally} earned={earned} started={started} onKeepGoing={keepGoing} scope={scope} />
      </>
    );
  }
  if (!plant || !session) return <View style={{ flex: 1, backgroundColor: C.cream }} />;

  const isIntro = current.mode === 'intro';
  const isRefresh = isIntro && session.rounds[session.round].refresh.includes(plant.sci);
  const p = study.plants[plant.sci];
  const steps = p?.earned.length ?? 0;
  const need = requiredSteps(plant);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      {header}
      {toast ? (
        <View style={styles.toast} accessibilityLiveRegion="polite">
          <Text style={styles.toastTitle}>🏆 {toast.title}</Text>
          <Text style={styles.toastText}>{toast.message}</Text>
        </View>
      ) : null}
      <View style={styles.topRow}>
        <Muted>
          Round {session.round + 1} of {session.rounds.length} · {isIntro ? 'Learn' : 'Quiz'} · {session.queue.length} left
        </Muted>
        {!isIntro && picked ? (
          <Muted>{isKnown(p, plant) ? 'Known ✓' : `Views mastered: ${Math.min(steps, need)} of ${need}`}</Muted>
        ) : null}
      </View>

      {isIntro ? (
        <Slideshow
          key={`${current.sci}-intro-${turn}`}
          plant={plant}
          slides={slidesFor(plant, families)}
          ribbon={isRefresh ? 'ONE MORE LOOK' : 'NEW PLANT'}
          ribbonColor={isRefresh ? C.forest : C.gold}
          onDone={onLearnDone}
        />
      ) : current.question ? (
        <QuizCard
          key={`${current.sci}-quiz-${turn}`}
          plant={plant}
          question={current.question}
          picked={picked}
          onPick={onPick}
          onNext={() => advance(session)}
        />
      ) : null}
    </SafeAreaView>
  );
}

function slidesFor(plant: Plant, families: FamilyGroup[]): Slide[] {
  const fam = parseFamily(plant.family);
  const group = fam ? families.find((g) => g.sci === fam.sci) : undefined;
  return buildSlides(plant, {
    family: fam ? FAMILIES[fam.sci] : undefined,
    siblings: group?.members.filter((s) => s !== plant.sci).map((s) => PLANTS[s].common),
    intro: introPhotos(plant)[0],
  });
}

function QuizCard({
  plant,
  question,
  picked,
  onPick,
  onNext,
}: {
  plant: Plant;
  question: Question;
  picked: string | null;
  onPick: (sci: string) => void;
  onNext: () => void;
}) {
  const view = viewOfKey(plant, question.key);
  const answered = picked !== null;
  const correct = picked === plant.sci;
  const tip = answered && !correct && picked ? lookalikeTip(plant, picked, PLANTS) : null;
  const choiceStyle = (sci: string) => {
    if (!answered) return null;
    if (sci === plant.sci) return styles.choiceRight;
    if (sci === picked) return styles.choiceWrong;
    return styles.choiceDim;
  };

  return (
    <View style={styles.quiz}>
      {question.kind === 'name' ? (
        <>
          <View style={styles.quizMedia}>
            {question.photos.length ? (
              <PhotoPair photos={question.photos} plant={plant} fill />
            ) : (
              <View style={styles.clueBox}>
                <Text style={styles.clueLabel}>Clue</Text>
                <Text style={styles.clueText}>{plant.spotIt}</Text>
                {plant.desc.leaves ? <Text style={styles.clueMore}>Leaves: {plant.desc.leaves}</Text> : null}
              </View>
            )}
            {view ? <Text style={[styles.viewChip, styles.viewChipFloat]}>{VIEW_LABEL[view]}</Text> : null}
          </View>
          {!answered ? <Text style={styles.promptText}>What plant is this?</Text> : null}
          <View style={styles.choices}>
            {question.choices.map((c) => (
              <Pressable
                key={c.sci}
                onPress={() => onPick(c.sci)}
                disabled={answered}
                testID="quiz-choice"
                style={({ pressed }) => [styles.choice, pressed && { opacity: 0.8 }, choiceStyle(c.sci)]}
                accessibilityRole="button"
                accessibilityLabel={PLANTS[c.sci]?.common ?? c.sci}
              >
                <Text style={styles.choiceText}>{PLANTS[c.sci]?.common ?? c.sci}</Text>
                {answered && c.sci === plant.sci ? <Text style={styles.choiceMark}>✓</Text> : null}
                {answered && c.sci === picked && !correct ? <Text style={styles.choiceMark}>✗</Text> : null}
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <>
          {!answered ? (
            <Text style={styles.promptText}>
              Which one is {plant.common}
              {view ? ` (${VIEW_LABEL[view].toLowerCase()})` : ''}?
            </Text>
          ) : null}
          <View style={styles.grid}>
            {question.choices.map((c) => (
              <Pressable
                key={c.sci}
                onPress={() => onPick(c.sci)}
                disabled={answered}
                testID="quiz-choice"
                style={({ pressed }) => [styles.gridCell, pressed && { opacity: 0.8 }, choiceStyle(c.sci)]}
                accessibilityRole="button"
                accessibilityLabel={answered ? (PLANTS[c.sci]?.common ?? c.sci) : 'Photo choice'}
              >
                <PlantPhoto photo={c.photo} size="medium" style={styles.gridPhoto} label="Photo choice" doubleTapZoom={false} />
                {answered ? (
                  <Text style={styles.gridName} numberOfLines={1}>
                    {c.sci === plant.sci ? '✓ ' : c.sci === picked ? '✗ ' : ''}
                    {PLANTS[c.sci]?.common ?? c.sci}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        </>
      )}

      {answered ? (
        <View style={[styles.feedback, { borderColor: correct ? C.know : C.notYet }]} accessibilityLiveRegion="polite">
          <View style={styles.promptRow}>
            <Text style={[styles.feedbackTitle, { color: correct ? C.know : C.notYet }]}>
              {correct
                ? `Yes! ${plant.common}.`
                : question.kind === 'picture'
                  ? `Not quite. You picked ${PLANTS[picked ?? '']?.common ?? 'another plant'}.`
                  : `Not quite. It's ${plant.common}.`}
            </Text>
            <ToxicBadge plant={plant} />
          </View>
          <Body>{tip ?? `How to spot it: ${plant.spotIt}`}</Body>
          <View style={styles.feedbackButtons}>
            <Button
              kind="secondary"
              label="More about it"
              onPress={() => router.push(`/plant/${plant.id}`)}
              style={{ flex: 1 }}
            />
            <Button label="Next →" onPress={onNext} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function PhotoPair({ photos, plant, fill, height }: { photos: Photo[]; plant: Plant; fill?: boolean; height?: number }) {
  if (!photos.length) return <PlantPhoto photo={undefined} style={{ height: height ?? 200 }} />;
  const label = (p: Photo) => (p.view ? `${VIEW_LABEL[p.view]} photo` : 'Plant photo');
  const box = fill ? { flex: 1 } : { height };
  if (photos.length === 1) return <PlantPhoto photo={photos[0]} style={[box, styles.photo]} label={label(photos[0])} />;
  return (
    <View style={[box, { gap: 4 }]}>
      <PlantPhoto photo={photos[0]} style={[{ flex: 3 }, styles.photo]} label={label(photos[0])} />
      <PlantPhoto photo={photos[1]} style={[{ flex: 2 }, styles.photo]} label={label(photos[1])} />
    </View>
  );
}

function Pause({ session, onContinue, onStop }: { session: Session; onContinue: () => void; onStop: () => void }) {
  const round = session.rounds[session.round];
  const nextRound = session.rounds[session.round + 1];
  if (session.pause === 'toQuiz') {
    const older = round.quiz.length - round.teach.length;
    return (
      <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
        <View style={styles.pause}>
          <Text style={styles.pauseEmoji}>🧠</Text>
          <H1 style={{ textAlign: 'center' }}>Quiz time</H1>
          <Body style={{ textAlign: 'center' }}>
            You just looked at {round.teach.length} {round.teach.length === 1 ? 'plant' : 'plants'}. Now see if you can pick{' '}
            {round.teach.length === 1 ? 'it' : 'them'} out.
            {older > 0 ? ` ${older} older ${older === 1 ? 'plant is' : 'plants are'} mixed in too.` : ''}
          </Body>
          <Button label="Start the quiz" onPress={onContinue} style={{ alignSelf: 'stretch' }} />
        </View>
      </SafeAreaView>
    );
  }
  const { right, asked } = session.roundScore;
  const missed = [...new Set(session.missed)];
  const newInNext = nextRound ? nextRound.teach.filter((s) => !nextRound.refresh.includes(s)).length : 0;
  let nextLine = '';
  if (nextRound) {
    const parts: string[] = [];
    if (nextRound.refresh.length)
      parts.push(`one more look at the ${nextRound.refresh.length === 1 ? 'one' : nextRound.refresh.length} you missed`);
    if (newInNext) parts.push(`${newInNext} new ${newInNext === 1 ? 'plant' : 'plants'}`);
    nextLine = parts.length ? `Next round: ${parts.join(' and ')}, then a quiz.` : 'Next round: a quiz on plants you met before.';
  }
  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.pause}>
        <Text style={styles.pauseEmoji}>{asked && right === asked ? '🌟' : '🌱'}</Text>
        <H1 style={{ textAlign: 'center' }}>Round {session.round + 1} done</H1>
        <Body style={{ textAlign: 'center' }}>
          You named {right} of {asked}.
        </Body>
        {missed.length ? (
          <Card style={{ gap: S.xs, alignSelf: 'stretch' }}>
            <Muted>Still learning:</Muted>
            {missed.map((sci) => (
              <Body key={sci}>{PLANTS[sci]?.common ?? sci}</Body>
            ))}
          </Card>
        ) : null}
        {nextLine ? <Muted style={{ textAlign: 'center' }}>{nextLine}</Muted> : null}
        {nextRound ? (
          <>
            <Button label="Next round" onPress={onContinue} style={{ alignSelf: 'stretch' }} />
            <Button kind="ghost" label="Stop for now" onPress={onStop} />
          </>
        ) : (
          <Button label="See how you did" onPress={onContinue} style={{ alignSelf: 'stretch' }} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Summary({
  tally,
  earned,
  started,
  onKeepGoing,
  scope,
}: {
  tally: { right: number; notYet: number; met: number };
  earned: Achievement[];
  started: boolean;
  onKeepGoing: () => void;
  scope: Scope;
}) {
  const { stats, study } = useStore();
  // Plan once when the summary opens, to know whether to offer more.
  const [more] = useState(() => planFor(scope, study.plants));
  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ padding: S.lg, gap: S.lg }}>
        <Text style={{ fontSize: 56, textAlign: 'center' }}>🌳</Text>
        <H1 style={{ textAlign: 'center' }}>{started ? 'Session done!' : 'Nothing due right now'}</H1>
        {started ? (
          <Card style={{ gap: S.sm }}>
            {tally.met ? <Body>New plants met: {tally.met}</Body> : null}
            <Body>Right answers: {tally.right}</Body>
            <Body>Missed: {tally.notYet} (they will come back soon)</Body>
            <Muted>
              You can now identify {stats.known} of {stats.total} local plants ({stats.percent}%).
            </Muted>
          </Card>
        ) : (
          <Muted style={{ textAlign: 'center' }}>Come back tomorrow for your next review.</Muted>
        )}
        {earned.map((a) => (
          <View key={a.id} style={styles.achCard}>
            <Text style={styles.toastTitle}>🏆 {a.title}</Text>
            <Text style={styles.toastText}>{a.message}</Text>
          </View>
        ))}
        {more.rounds.length ? (
          <Button
            label={more.practice ? 'Practice again' : more.newCount ? `Learn ${more.newCount} more` : 'Keep reviewing'}
            onPress={onKeepGoing}
          />
        ) : null}
        <Button kind={more.rounds.length ? 'secondary' : 'primary'} label={scope.backLabel} onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.cream },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: S.lg, paddingTop: S.sm },
  photo: { borderRadius: 0 },
  promptRow: { flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' },
  viewChip: {
    backgroundColor: '#E6EFE2',
    color: C.forest,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 13,
  },
  promptText: { fontSize: 22, fontWeight: '800', color: C.ink },
  clueBox: { flex: 1, backgroundColor: '#E6EFE2', padding: S.xl, justifyContent: 'center', gap: S.md },
  clueLabel: { color: C.forest, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' },
  clueText: { fontSize: 22, lineHeight: 30, color: C.ink, fontWeight: '600' },
  clueMore: { fontSize: 16, lineHeight: 22, color: C.muted },
  toast: {
    position: 'absolute',
    top: S.sm,
    left: S.lg,
    right: S.lg,
    zIndex: 10,
    backgroundColor: '#FFF3CC',
    borderColor: C.gold,
    borderWidth: 1.5,
    borderRadius: R.md,
    padding: S.md,
    elevation: 6,
  },
  toastTitle: { fontWeight: '800', color: '#6B4E00', fontSize: 16 },
  toastText: { color: '#6B4E00' },
  quiz: { flex: 1, paddingHorizontal: S.lg, paddingBottom: S.lg, gap: S.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  quizMedia: { flex: 1, minHeight: 180, borderRadius: R.lg, overflow: 'hidden', backgroundColor: C.card },
  viewChipFloat: { position: 'absolute', top: S.sm, left: S.sm },
  choices: { gap: S.xs },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.card,
    borderWidth: 1.5,
    borderColor: '#D9E2D3',
    borderRadius: R.md,
    paddingVertical: 12,
    paddingHorizontal: S.md,
  },
  choiceText: { fontSize: 17, fontWeight: '700', color: C.ink, flexShrink: 1 },
  choiceMark: { fontSize: 18, fontWeight: '900', color: C.ink },
  choiceRight: { backgroundColor: '#DCEFD9', borderColor: C.know },
  choiceWrong: { backgroundColor: '#F7DEDA', borderColor: C.notYet },
  choiceDim: { opacity: 0.55 },
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  gridCell: {
    width: '48%',
    flexGrow: 1,
    height: '48%',
    borderRadius: R.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: C.card,
  },
  gridPhoto: { flex: 1 },
  gridName: { fontWeight: '800', color: C.ink, paddingHorizontal: S.xs, paddingVertical: 4, textAlign: 'center' },
  feedback: { backgroundColor: C.card, borderWidth: 1.5, borderRadius: R.md, padding: S.md, gap: S.sm },
  feedbackTitle: { fontSize: 18, fontWeight: '900', flexShrink: 1 },
  feedbackButtons: { flexDirection: 'row', gap: S.sm },
  pause: {
    flexGrow: 1,
    padding: S.xl,
    gap: S.lg,
    justifyContent: 'center',
    alignItems: 'center',
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  pauseEmoji: { fontSize: 56, textAlign: 'center' },
  achCard: { backgroundColor: '#FFF3CC', borderColor: C.gold, borderWidth: 1.5, borderRadius: R.md, padding: S.md, gap: 4 },
});
