import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { PlantPhoto } from '@/components/PlantPhoto';
import { Button, Card, H2, Muted } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { PLANTS } from '@/lib/data';
import { introPhotos, isKnown } from '@/lib/srs';
import { useStore } from '@/lib/store';

/**
 * The person's herbarium: every plant they have met, newest first, laid out like specimen sheets.
 * First version uses the app's own photos; adding your own photos comes next.
 */
export default function Herbarium() {
  const { study } = useStore();

  const sheets = useMemo(
    () =>
      Object.values(study.plants)
        .filter((p) => PLANTS[p.sci])
        .sort((a, b) => (a.introducedOn < b.introducedOn ? 1 : a.introducedOn > b.introducedOn ? -1 : 0))
        .map((p) => ({ progress: p, plant: PLANTS[p.sci] })),
    [study.plants],
  );

  return (
    <FlatList
      style={{ backgroundColor: C.cream }}
      contentContainerStyle={styles.wrap}
      data={sheets}
      numColumns={2}
      columnWrapperStyle={{ gap: S.md }}
      keyExtractor={(s) => s.plant.sci}
      ListHeaderComponent={
        <View style={{ gap: S.sm, marginBottom: S.sm }}>
          <Muted>
            Every plant you meet is pressed into your herbarium. Soon you will be able to add your own photos of each one.
          </Muted>
        </View>
      }
      ListEmptyComponent={
        <Card style={{ gap: S.md, alignItems: 'flex-start' }}>
          <H2>Your herbarium is empty</H2>
          <Muted>Learn your first local plants and they will show up here.</Muted>
          <Button label="Learn your local plants" onPress={() => router.replace('/local')} />
        </Card>
      }
      renderItem={({ item: { plant, progress } }) => (
        <Pressable
          onPress={() => router.push(`/plant/${plant.id}`)}
          style={({ pressed }) => [styles.sheet, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel={`${plant.common}, ${plant.sci}`}
        >
          <PlantPhoto photo={introPhotos(plant)[0]} size="small" showCredit={false} style={styles.photo} label={plant.common} />
          <View style={styles.label}>
            <Text style={styles.name} numberOfLines={2}>
              {plant.common}
            </Text>
            <Text style={styles.sci} numberOfLines={1}>
              {plant.sci}
            </Text>
            <Text style={styles.meta}>
              {isKnown(progress, plant) ? 'Known · ' : ''}Met {formatDay(progress.introducedOn)}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

function formatDay(day: string): string {
  const d = new Date(`${day}T12:00:00`);
  return Number.isNaN(d.getTime()) ? day : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const styles = StyleSheet.create({
  wrap: { padding: S.lg, gap: S.md, maxWidth: 640, width: '100%', alignSelf: 'center' },
  sheet: {
    flex: 1,
    maxWidth: '50%',
    backgroundColor: C.card,
    borderRadius: R.sm,
    borderWidth: 1,
    borderColor: C.line,
    padding: S.sm,
    gap: S.sm,
  },
  photo: { width: '100%', aspectRatio: 3 / 4 },
  label: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: S.sm, gap: 2 },
  name: { fontSize: 15, fontWeight: '700', color: C.ink },
  sci: { fontSize: 13, fontStyle: 'italic', color: C.muted },
  meta: { fontSize: 12, color: C.forest, marginTop: 2 },
});
