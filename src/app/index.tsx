import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, H2, Muted, ProgressBar } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { DATA_MODE, DECKS, PLANTS } from '@/lib/data';
import { CATEGORY_INFO } from '@/lib/categories';
import { familiesInDeck, planDaily } from '@/lib/families';
import { CATEGORY_LABEL, levelFor, visibleCategories } from '@/lib/progress';
import { useStore } from '@/lib/store';

export default function Home() {
  const store = useStore();
  const { loaded, settings, stats, streakDays, deck, study, achievements } = store;

  const [now, setNow] = useState(() => Date.now());
  // Recheck what is due whenever the home screen comes back into view.
  useFocusEffect(useCallback(() => setNow(Date.now()), []));
  const plan = useMemo(() => planDaily(deck, PLANTS, study.plants, now), [deck, study.plants, now]);
  const familyCount = useMemo(() => familiesInDeck(deck, PLANTS).length, [deck]);

  if (!loaded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.forest} />
      </View>
    );
  }
  if (!settings.regionId || !DECKS[settings.regionId]) return <Redirect href="/welcome" />;

  const level = levelFor(stats.known);
  const levelProgress = level.next ? (stats.known - level.min) / (level.next.min - level.min) : 1;
  const unseen = achievements.filter((a) => study.unseen.includes(a.id));
  const nothingToDo = plan.queue.length === 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.cream }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.wrap}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Botany Professor</Text>
            <Muted>
              {DECKS[settings.regionId].name} · {settings.zip}
            </Muted>
          </View>
          <Pressable
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            hitSlop={12}
          >
            <Text style={styles.gear}>⚙</Text>
          </Pressable>
        </View>

        {DATA_MODE === 'offline' ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              Preview build: plant photos and local sighting counts have not been downloaded yet, so cards show a written clue
              instead of a photo.
            </Text>
          </View>
        ) : null}

        {unseen.length ? (
          <Pressable onPress={() => router.push('/progress')} style={styles.achBanner} accessibilityRole="button">
            <Text style={styles.achTitle}>
              🏆 {unseen.length === 1 ? 'New achievement!' : `${unseen.length} new achievements!`}
            </Text>
            <Text style={styles.achText}>{unseen[unseen.length - 1].message}</Text>
          </Pressable>
        ) : null}

        <Card style={{ gap: S.sm }}>
          <Text style={styles.levelLabel}>Level {level.level}</Text>
          <Text style={styles.levelName}>{level.name}</Text>
          <ProgressBar value={levelProgress} color={C.gold} />
          <Muted>
            {level.next
              ? `${level.toNext} more ${level.toNext === 1 ? 'species' : 'species'} to Level ${level.next.level}: ${level.next.name}`
              : 'Top level reached!'}
          </Muted>
        </Card>

        <View style={styles.stats}>
          <Stat value={String(stats.known)} label="species you can ID" />
          <Stat value={`${stats.percent}%`} label="of your local plants" />
          <Stat value={String(streakDays)} label={streakDays === 1 ? 'day streak' : 'day streak'} />
        </View>

        <Card style={{ gap: S.md }}>
          <H2>Today</H2>
          {nothingToDo ? (
            <Muted>Pick a group below to start learning.</Muted>
          ) : plan.practice ? (
            <Muted>You have met every local plant. Practice them any time, or pick a group below.</Muted>
          ) : plan.extra ? (
            <Muted>You are caught up on reviews for today. Want more? Keep going with new plants, or pick a group below.</Muted>
          ) : (
            <Muted>
              {plan.dueCount ? `${plan.dueCount} to review` : 'No reviews due'}
              {plan.newCount ? ` · ${plan.newCount} new ${plan.newCount === 1 ? 'plant' : 'plants'}` : ''}
            </Muted>
          )}
          {nothingToDo ? null : (
            <Button
              label={plan.practice ? 'Practice' : plan.extra ? `Keep learning: ${plan.newCount} new plants` : 'Start'}
              onPress={() => router.push('/study')}
            />
          )}
        </Card>

        <Pressable
          onPress={() => router.push('/lessons')}
          style={({ pressed }) => [styles.lessons, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel="Lessons: how to read leaves, flowers and more"
        >
          <Text style={styles.lessonsIcon}>📚</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.lessonsTitle}>Lessons</Text>
            <Text style={styles.lessonsText}>Swipe through short lessons on reading leaves, flowers and more.</Text>
          </View>
          <Text style={styles.lessonsArrow}>→</Text>
        </Pressable>

        <View style={{ gap: S.sm }}>
          <H2>Learn by</H2>
          <View style={styles.grid}>
            <Tile
              icon="🧬"
              label="Plant family"
              detail={`${familyCount} local families`}
              onPress={() => router.push('/families')}
            />
            {visibleCategories(settings.kidMode).map((c) => (
              <Tile
                key={c}
                icon={CATEGORY_INFO[c].icon}
                label={CATEGORY_LABEL[c].label}
                detail={`${stats.byCategory[c].known} of ${stats.byCategory[c].total} known`}
                onPress={() => router.push(`/category/${c}`)}
              />
            ))}
          </View>
        </View>

        <View style={styles.links}>
          <Button kind="secondary" label="All my plants" onPress={() => router.push('/plants')} style={styles.link} />
          <Button kind="secondary" label="Goals" onPress={() => router.push('/progress')} style={styles.link} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Tile({ icon, label, detail, onPress }: { icon: string; label: string; detail: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      accessibilityLabel={`Learn by ${label}, ${detail}`}
    >
      <Text style={styles.tileIcon}>{icon}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileDetail}>{detail}</Text>
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  lessons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    backgroundColor: C.forest,
    borderRadius: R.lg,
    padding: S.lg,
  },
  lessonsIcon: { fontSize: 30 },
  lessonsTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  lessonsText: { color: '#E6EFE2', fontSize: 14, lineHeight: 20 },
  lessonsArrow: { color: '#fff', fontSize: 22, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cream },
  wrap: { padding: S.lg, gap: S.lg, maxWidth: 600, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: C.forest },
  gear: { fontSize: 28, color: C.forest },
  banner: { backgroundColor: C.warnBg, borderRadius: R.md, padding: S.md },
  bannerText: { color: C.warn, fontSize: 14, lineHeight: 20 },
  achBanner: { backgroundColor: '#FFF3CC', borderColor: C.gold, borderWidth: 1.5, borderRadius: R.md, padding: S.md, gap: 4 },
  achTitle: { fontWeight: '800', color: '#6B4E00', fontSize: 16 },
  achText: { color: '#6B4E00' },
  levelLabel: { color: C.muted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, fontSize: 13 },
  levelName: { fontSize: 24, fontWeight: '800', color: C.ink },
  stats: { flexDirection: 'row', gap: S.sm },
  stat: {
    flex: 1,
    backgroundColor: C.card,
    borderRadius: R.md,
    padding: S.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.line,
  },
  statValue: { fontSize: 26, fontWeight: '800', color: C.forest },
  statLabel: { fontSize: 12, color: C.muted, textAlign: 'center' },
  links: { flexDirection: 'row', gap: S.sm },
  link: { flex: 1, paddingHorizontal: S.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  tile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: C.card,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.line,
    padding: S.md,
    gap: 2,
  },
  tileIcon: { fontSize: 26 },
  tileLabel: { fontSize: 16, fontWeight: '800', color: C.ink },
  tileDetail: { fontSize: 13, color: C.muted },
});
