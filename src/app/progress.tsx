import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, H2, Muted, ProgressBar } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { CATEGORY_LABEL, LEVELS, levelFor, percentLine, visibleCategories } from '@/lib/progress';
import { useStore } from '@/lib/store';

export default function ProgressScreen() {
  const { stats, achievements, streakDays, settings, study, markSeen } = useStore();
  const level = levelFor(stats.known);

  // Opening this screen counts as seeing new achievements.
  useEffect(() => {
    const t = setTimeout(markSeen, 1500);
    return () => clearTimeout(t);
  }, [markSeen]);

  const earned = achievements
    .filter((a) => a.earned)
    .sort((a, b) => (study.achievements[b.id] ?? 0) - (study.achievements[a.id] ?? 0));
  const next = achievements
    .filter((a) => !a.earned)
    .sort((a, b) => b.progress - a.progress)
    .slice(0, 6);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.wrap}>
      <Card style={{ gap: S.sm }}>
        <Text style={styles.big}>{stats.known}</Text>
        <Muted>species you can reliably identify</Muted>
        <Text style={styles.line}>{percentLine(stats)}</Text>
        <Muted>
          A plant counts once you have named it correctly from several different views (like the whole plant, leaves, bark, flower
          or fruit) on different days.
        </Muted>
        <Muted>
          Streak: {streakDays} {streakDays === 1 ? 'day' : 'days'}
        </Muted>
      </Card>

      <Card style={{ gap: S.sm }}>
        <H2>Levels</H2>
        {LEVELS.map((l) => (
          <View key={l.level} style={styles.levelRow}>
            <Text style={[styles.levelText, stats.known >= l.min ? { color: C.forest } : { color: C.muted }]}>
              {stats.known >= l.min ? '★' : '☆'} Level {l.level}: {l.name}
            </Text>
            <Muted>{l.min} species</Muted>
          </View>
        ))}
        {level.next ? (
          <Muted>
            {level.toNext} more to go for {level.next.name}.
          </Muted>
        ) : null}
      </Card>

      <Card style={{ gap: S.md }}>
        <H2>Your local plants by group</H2>
        {visibleCategories(settings.kidMode).map((c) => {
          const s = stats.byCategory[c];
          if (!s.total) return null;
          return (
            <View key={c} style={{ gap: 4 }}>
              <View style={styles.catHead}>
                <Text style={styles.catName}>{CATEGORY_LABEL[c].label}</Text>
                <Muted>
                  {s.known} of {s.total} · {s.percent}%
                </Muted>
              </View>
              <ProgressBar value={s.percent / 100} />
            </View>
          );
        })}
      </Card>

      <Card style={{ gap: S.sm }}>
        <H2>Achievements</H2>
        {earned.length ? (
          earned.map((a) => (
            <View key={a.id} style={[styles.ach, study.unseen.includes(a.id) && styles.achNew]}>
              <Text style={styles.achTitle}>🏆 {a.title}</Text>
              <Text style={styles.achText}>{a.message}</Text>
            </View>
          ))
        ) : (
          <Muted>None yet. Your first one comes when you can reliably identify your first plant.</Muted>
        )}
      </Card>

      <Card style={{ gap: S.sm }}>
        <H2>Up next</H2>
        {next.map((a) => (
          <View key={a.id} style={{ gap: 4 }}>
            <Text style={styles.catName}>{a.title}</Text>
            <ProgressBar value={a.progress} color={C.gold} height={8} />
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: S.lg, gap: S.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  big: { fontSize: 48, fontWeight: '900', color: C.forest },
  line: { fontSize: 17, fontWeight: '700', color: C.ink },
  levelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  levelText: { fontSize: 16, fontWeight: '700' },
  catHead: { flexDirection: 'row', justifyContent: 'space-between' },
  catName: { fontSize: 15, fontWeight: '700', color: C.ink },
  ach: { backgroundColor: '#FFF8E1', borderRadius: R.sm, padding: S.md, gap: 2 },
  achNew: { borderWidth: 2, borderColor: C.gold },
  achTitle: { fontWeight: '800', color: '#6B4E00' },
  achText: { color: '#6B4E00' },
});
