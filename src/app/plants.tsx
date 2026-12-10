import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { StatusBadge } from '@/components/PlantDetails';
import { PlantPhoto } from '@/components/PlantPhoto';
import { Muted } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { PLANTS } from '@/lib/data';
import { CATEGORY_LABEL, visibleCategories } from '@/lib/progress';
import { introPhotos, isKnown, nextDueLabel, requiredSteps } from '@/lib/srs';
import { useStore } from '@/lib/store';
import type { CategoryKey } from '@/lib/types';

export default function Plants() {
  const { deck, study, settings } = useStore();
  const [now] = useState(() => Date.now());
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<CategoryKey | null>(null);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return deck
      .map((sci, i) => ({ plant: PLANTS[sci], order: i + 1 }))
      .filter(({ plant }) => plant)
      .filter(({ plant }) => !cat || plant.categories[cat])
      .filter(({ plant }) => !term || [plant.common, plant.sci, ...plant.otherNames].some((n) => n.toLowerCase().includes(term)));
  }, [deck, q, cat]);

  return (
    <FlatList
      style={{ backgroundColor: C.cream }}
      contentContainerStyle={{ padding: S.lg, gap: S.sm, maxWidth: 640, width: '100%', alignSelf: 'center' }}
      data={rows}
      keyExtractor={(r) => r.plant.sci}
      ListHeaderComponent={
        <View style={{ gap: S.sm, marginBottom: S.sm }}>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search plants"
            style={styles.search}
            accessibilityLabel="Search plants"
          />
          <View style={styles.chips}>
            {[null, ...visibleCategories(settings.kidMode)].map((c) => (
              <Pressable
                key={c ?? 'all'}
                onPress={() => setCat(c)}
                style={[styles.chip, cat === c && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: cat === c }}
              >
                <Text style={[styles.chipText, cat === c && { color: '#fff' }]}>{c ? CATEGORY_LABEL[c].label : 'All'}</Text>
              </Pressable>
            ))}
          </View>
          <Muted>Plants are listed in the order you will learn them: common and easy first.</Muted>
        </View>
      }
      renderItem={({ item: { plant, order } }) => {
        const p = study.plants[plant.sci];
        const known = isKnown(p, plant);
        const need = requiredSteps(plant);
        const have = Math.min(p?.earned.length ?? 0, need);
        return (
          <Pressable onPress={() => router.push(`/plant/${plant.id}`)} style={styles.row} accessibilityRole="button">
            <PlantPhoto photo={introPhotos(plant)[0]} size="small" showCredit={false} style={styles.thumb} label={plant.common} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name}>{p ? plant.common : `#${order} · ${plant.common}`}</Text>
              <Text style={styles.sci}>{plant.sci}</Text>
              <View style={styles.meta}>
                <StatusBadge status={plant.status} />
                <Text style={styles.metaText}>
                  {known
                    ? '✓ Known'
                    : p
                      ? `${'●'.repeat(have)}${'○'.repeat(need - have)} · ${nextDueLabel(p, now)}`
                      : 'Not met yet'}
                </Text>
              </View>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  search: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.md, padding: S.md, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.xs },
  chip: { borderWidth: 1, borderColor: C.forest, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipOn: { backgroundColor: C.forest },
  chipText: { color: C.forest, fontWeight: '600', fontSize: 13 },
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
  thumb: { width: 64, height: 64 },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  sci: { fontSize: 13, fontStyle: 'italic', color: C.muted },
  meta: { flexDirection: 'row', alignItems: 'center', gap: S.sm, flexWrap: 'wrap' },
  metaText: { fontSize: 13, color: C.forest },
});
