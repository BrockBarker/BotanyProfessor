import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlantDetails, ToxicBadge } from '@/components/PlantDetails';
import { PlantPhoto } from '@/components/PlantPhoto';
import { SwipeCard, type SwipeCardHandle, type SwipeDir } from '@/components/SwipeCard';
import { Body, Button, Card, H1, Muted } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { photoUrl, PLANTS, sightings } from '@/lib/data';
import type { Achievement } from '@/lib/progress';
import {
  chooseQuizKey,
  introPhotos,
  isKnown,
  photosForKey,
  planSession,
  requeue,
  requiredSteps,
  VIEW_LABEL,
  type QueueItem,
} from '@/lib/srs';
import { useStore } from '@/lib/store';
import type { Photo, Plant, View as PlantView } from '@/lib/types';

type Current = QueueItem & { key: string };

const MAX_RETRIES = 2;

function viewOfKey(plant: Plant, key: string): PlantView | null {
  if (key.startsWith('view:')) return key.slice(5) as PlantView;
  if (key.startsWith('photo:')) return plant.photos.find((p) => `photo:${p.id}` === key)?.view ?? null;
  return null;
}

export default function Study() {
  const { deck, study, settings, meet, answer } = useStore();
  const pick = (item: QueueItem | undefined): Current | null => {
    if (!item) return null;
    const key = item.mode === 'quiz' ? chooseQuizKey(PLANTS[item.sci], study.plants[item.sci]) : 'intro';
    return { ...item, key };
  };
  // queue[0] is the card on screen.
  const [queue, setQueue] = useState<QueueItem[]>(() => planSession(deck, PLANTS, study.plants, Date.now()).queue);
  const [current, setCurrent] = useState<Current | null>(() => pick(queue[0]));
  const [revealed, setRevealed] = useState(current?.mode === 'intro');
  const [retries, setRetries] = useState<Record<string, number>>({});
  const [tally, setTally] = useState({ right: 0, notYet: 0, met: 0 });
  const [earned, setEarned] = useState<Achievement[]>([]);
  const [toast, setToast] = useState<Achievement | null>(null);
  const [total] = useState(() => queue.length);
  const cardRef = useRef<SwipeCardHandle>(null);

  // Record that a new plant has been met, and warm the image cache for the next cards.
  useEffect(() => {
    if (current?.mode === 'intro') meet(current.sci);
    const upcoming = queue.slice(1, 3).flatMap((q) => PLANTS[q.sci]?.photos.slice(0, 3) ?? []);
    if (upcoming.length) Image.prefetch(upcoming.map((p) => photoUrl(p.url, 'large'))).catch(() => {});
  }, [current, queue, meet]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const onSwiped = (dir: SwipeDir) => {
    if (!current) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    let rest = queue.slice(1);
    if (current.mode === 'intro') {
      setTally((t) => ({ ...t, met: t.met + 1 }));
      // Meet it now, get quizzed on it a few cards later.
      rest = requeue(
        rest,
        dir === 'right' ? { sci: current.sci, mode: 'quiz' } : { sci: current.sci, mode: 'intro' },
        dir === 'right' ? 3 : 2,
      );
    } else {
      const correct = dir === 'right';
      const fresh = answer(current.sci, current.key, correct);
      setTally((t) => (correct ? { ...t, right: t.right + 1 } : { ...t, notYet: t.notYet + 1 }));
      if (fresh.length) {
        setEarned((e) => [...e, ...fresh]);
        setToast(fresh[fresh.length - 1]);
      }
      const tries = retries[current.sci] ?? 0;
      if (!correct && tries < MAX_RETRIES) {
        setRetries((r) => ({ ...r, [current.sci]: tries + 1 }));
        rest = requeue(rest, { sci: current.sci, mode: 'quiz' }, 3);
      }
    }
    const next = pick(rest[0]);
    setQueue(rest);
    setCurrent(next);
    setRevealed(next?.mode === 'intro');
  };

  const plant = current ? PLANTS[current.sci] : null;
  const photos: Photo[] = useMemo(() => {
    if (!plant || !current) return [];
    if (current.mode === 'intro') return introPhotos(plant);
    return photosForKey(plant, current.key).slice(0, 2);
  }, [plant, current]);

  if (!current) {
    return <Summary tally={tally} earned={earned} total={total} />;
  }
  if (!plant || !current) return <View style={{ flex: 1, backgroundColor: C.cream }} />;

  const isIntro = current.mode === 'intro';
  const view = viewOfKey(plant, current.key);
  const p = study.plants[plant.sci];
  const steps = p?.earned.length ?? 0;
  const need = requiredSteps(plant);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      {toast ? (
        <View style={styles.toast} accessibilityLiveRegion="polite">
          <Text style={styles.toastTitle}>🏆 {toast.title}</Text>
          <Text style={styles.toastText}>{toast.message}</Text>
        </View>
      ) : null}
      <View style={styles.topRow}>
        <Muted>{queue.length} left</Muted>
        {!isIntro ? <Muted>{isKnown(p, plant) ? 'Known ✓' : `Views mastered: ${Math.min(steps, need)} of ${need}`}</Muted> : null}
      </View>

      <View style={styles.cardArea}>
        <SwipeCard
          key={`${current.sci}-${current.mode}-${queue.length}`}
          ref={cardRef}
          onSwiped={onSwiped}
          rightLabel={isIntro ? 'GOT IT' : 'KNOW IT'}
          leftLabel={isIntro ? 'AGAIN' : 'NOT YET'}
        >
          {isIntro || revealed ? (
            <ScrollView contentContainerStyle={styles.backContent}>
              {isIntro ? <Text style={styles.newRibbon}>NEW PLANT</Text> : null}
              <PhotoPair photos={photos} plant={plant} height={260} />
              <PlantDetails
                plant={plant}
                kidMode={settings.kidMode}
                showGallery={!isIntro}
                sightings={sightings(settings.regionId, plant.sci)}
              />
            </ScrollView>
          ) : (
            <Pressable
              style={{ flex: 1 }}
              onPress={() => setRevealed(true)}
              accessibilityRole="button"
              accessibilityLabel="Show the answer"
            >
              {photos.length ? (
                <PhotoPair photos={photos} plant={plant} fill />
              ) : (
                <View style={styles.clueBox}>
                  <Text style={styles.clueLabel}>Clue</Text>
                  <Text style={styles.clueText}>{plant.spotIt}</Text>
                  {plant.desc.leaves ? <Text style={styles.clueMore}>Leaves: {plant.desc.leaves}</Text> : null}
                </View>
              )}
              <View style={styles.prompt}>
                <View style={styles.promptRow}>
                  {view ? <Text style={styles.viewChip}>{VIEW_LABEL[view]}</Text> : null}
                  <ToxicBadge plant={plant} />
                </View>
                <Text style={styles.promptText}>Do you know this one?</Text>
                <Muted>Tap to see the answer, then swipe.</Muted>
              </View>
            </Pressable>
          )}
        </SwipeCard>
      </View>

      <View style={styles.buttons}>
        <Button
          kind="secondary"
          label={isIntro ? '↺ Again' : '← Not yet'}
          onPress={() => cardRef.current?.swipe('left')}
          style={[styles.answerBtn, { borderColor: C.notYet }]}
        />
        {!isIntro && !revealed ? (
          <Button kind="ghost" label="Show" onPress={() => setRevealed(true)} style={{ paddingHorizontal: S.md }} />
        ) : null}
        <Button
          label={isIntro ? 'Got it →' : 'I know it →'}
          onPress={() => cardRef.current?.swipe('right')}
          style={[styles.answerBtn, { backgroundColor: C.know }]}
        />
      </View>
    </SafeAreaView>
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

function Summary({
  tally,
  earned,
  total,
}: {
  tally: { right: number; notYet: number; met: number };
  earned: Achievement[];
  total: number;
}) {
  const { stats } = useStore();
  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ padding: S.lg, gap: S.lg }}>
        <Text style={{ fontSize: 56, textAlign: 'center' }}>🌳</Text>
        <H1 style={{ textAlign: 'center' }}>{total ? 'Session done!' : 'Nothing due right now'}</H1>
        {total ? (
          <Card style={{ gap: S.sm }}>
            {tally.met ? <Body>New plants met: {tally.met}</Body> : null}
            <Body>Knew it: {tally.right}</Body>
            <Body>Not yet: {tally.notYet} (they will come back soon)</Body>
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
        <Button label="Back to home" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.cream },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: S.lg, paddingTop: S.sm },
  cardArea: { flex: 1, padding: S.lg, paddingBottom: S.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  backContent: { padding: S.lg, gap: S.md },
  photo: { borderRadius: 0 },
  newRibbon: {
    alignSelf: 'flex-start',
    backgroundColor: C.gold,
    color: '#fff',
    fontWeight: '900',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    letterSpacing: 1,
  },
  prompt: { padding: S.lg, gap: S.xs, backgroundColor: C.card },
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
  buttons: {
    flexDirection: 'row',
    gap: S.sm,
    paddingHorizontal: S.lg,
    paddingBottom: S.lg,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    alignItems: 'center',
  },
  answerBtn: { flex: 1, paddingHorizontal: S.sm },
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
  achCard: { backgroundColor: '#FFF3CC', borderColor: C.gold, borderWidth: 1.5, borderRadius: R.md, padding: S.md, gap: 4 },
});
