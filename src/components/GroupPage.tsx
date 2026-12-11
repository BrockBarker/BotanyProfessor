import { router, Stack } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { StatusBadge } from '@/components/PlantDetails';
import { PlantPhoto } from '@/components/PlantPhoto';
import { Body, Button, Card, H2, Muted, ProgressBar } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { FAMILIES, PLANTS } from '@/lib/data';
import { familyProgress, planGroupSession } from '@/lib/families';
import { introPhotos, isKnown, nextDueLabel } from '@/lib/srs';
import { useStore } from '@/lib/store';

type Props = {
  title: string;
  subtitle?: string;
  /** Shown above the progress card: family traits, or a category blurb. */
  intro?: ReactNode;
  members: string[];
  /** Route params that open the study screen on just this group. */
  studyParams: Record<string, string>;
  /** "this family", "this group". */
  noun: string;
};

/** A family or category: what it is, your progress, a Start button, and its local members. */
export function GroupPage({ title, subtitle, intro, members, studyParams, noun }: Props) {
  const { study } = useStore();
  const [now] = useState(() => Date.now());
  const plan = useMemo(() => planGroupSession(members, PLANTS, study.plants, now), [members, study.plants, now]);
  const prog = familyProgress({ sci: '', common: '', members }, PLANTS, study.plants);
  let start = 'Nothing to study here right now';
  if (plan.practice) start = `Practice all ${plan.queue.length}`;
  else if (plan.newCount && plan.dueCount) start = `Learn ${plan.newCount} new + review ${plan.dueCount}`;
  else if (plan.newCount) start = `Learn ${plan.newCount} ${plan.newCount === 1 ? 'plant' : 'plants'}`;
  else if (plan.dueCount) start = `Review ${plan.dueCount}`;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: S.lg, gap: S.md, maxWidth: 640, width: '100%', alignSelf: 'center' }}
    >
      <Stack.Screen options={{ title }} />
      <View style={{ gap: 2 }}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.sci}>{subtitle}</Text> : null}
      </View>
      {intro}

      <Card style={{ gap: S.sm }}>
        <Text style={styles.label}>Your progress</Text>
        <Body>
          You know {prog.known} of {prog.total} local {prog.total === 1 ? 'plant' : 'plants'} in {noun}.
        </Body>
        <ProgressBar value={prog.total ? prog.known / prog.total : 0} />
        <Button
          label={start}
          disabled={!plan.rounds.length}
          onPress={() => router.push({ pathname: '/study', params: studyParams })}
        />
        {plan.practice ? <Muted>Nothing new or due here, so this is a practice quiz on the ones you have met.</Muted> : null}
      </Card>

      <H2>Local members</H2>
      {members.map((sci) => {
        const plant = PLANTS[sci];
        const p = study.plants[sci];
        return (
          <Pressable key={sci} onPress={() => router.push(`/plant/${plant.id}`)} style={styles.row} accessibilityRole="button">
            <PlantPhoto photo={introPhotos(plant)[0]} size="small" showCredit={false} style={styles.thumb} label={plant.common} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name}>{plant.common}</Text>
              <Text style={styles.plantSci}>{plant.sci}</Text>
              <View style={styles.meta}>
                <StatusBadge status={plant.status} />
                <Text style={styles.metaText}>{isKnown(p, plant) ? '✓ Known' : p ? nextDueLabel(p, now) : 'Not met yet'}</Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '800', color: C.ink },
  sci: { fontSize: 17, fontStyle: 'italic', color: C.forest },
  label: { color: C.muted, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
  spot: { fontSize: 19, fontWeight: '700', color: C.ink, lineHeight: 26 },
  bulletRow: { flexDirection: 'row', gap: S.sm },
  bullet: { fontSize: 16, color: C.forest, lineHeight: 24 },
  row: {
    flexDirection: 'row',
    gap: S.md,
    backgroundColor: C.card,
    borderRadius: R.md,
    padding: S.sm,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
  },
  thumb: { width: 56, height: 56 },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  plantSci: { fontSize: 13, fontStyle: 'italic', color: C.muted },
  meta: { flexDirection: 'row', alignItems: 'center', gap: S.sm, flexWrap: 'wrap' },
  metaText: { fontSize: 13, color: C.forest },
});

export function FamilyTraits({ sci }: { sci: string }) {
  const info = FAMILIES[sci];
  const formerly = info?.formerly ?? [];
  const formerCard = formerly.length ? (
    <Card style={{ gap: S.xs }}>
      <Text style={styles.label}>Names in older field guides</Text>
      {formerly.map((f) => (
        <Body key={f.name + (f.genera ?? []).join()}>
          {f.genera?.length
            ? `${f.name} (${f.common}): ${f.genera.join(', ')} used to be placed there.`
            : `${f.name}: ${f.common}.`}
        </Body>
      ))}
      <Muted>Families here follow APG IV, the current system based on DNA studies.</Muted>
    </Card>
  ) : null;
  if (!info?.spotIt) return formerCard;
  return (
    <>
      <Card style={{ gap: S.sm }}>
        <Text style={styles.label}>How to spot this family</Text>
        <Text style={styles.spot}>{info.spotIt}</Text>
        {info.traits.map((t) => (
          <View key={t} style={styles.bulletRow}>
            <Text style={styles.bullet}>•</Text>
            <Body style={{ flex: 1 }}>{t}</Body>
          </View>
        ))}
        {info.funFact ? <Muted>✨ {info.funFact}</Muted> : null}
      </Card>
      {formerCard}
    </>
  );
}
