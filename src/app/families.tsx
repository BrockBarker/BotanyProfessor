import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { PlantPhoto } from '@/components/PlantPhoto';
import { Muted, ProgressBar } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { PLANTS } from '@/lib/data';
import { familiesInDeck, familyName, familyProgress } from '@/lib/families';
import { introPhotos } from '@/lib/srs';
import { useStore } from '@/lib/store';

export default function Families() {
  const { deck, study } = useStore();
  const families = useMemo(() => familiesInDeck(deck, PLANTS), [deck]);

  return (
    <FlatList
      style={{ backgroundColor: C.cream }}
      contentContainerStyle={{ padding: S.lg, gap: S.sm, maxWidth: 640, width: '100%', alignSelf: 'center' }}
      data={families}
      keyExtractor={(f) => f.sci}
      ListHeaderComponent={
        <Muted style={{ marginBottom: S.sm }}>
          Plants in the same family share family traits. Learn a family together and you can often place a plant you have never
          seen before. Biggest local families first.
        </Muted>
      }
      renderItem={({ item: f }) => {
        const prog = familyProgress(f, PLANTS, study.plants);
        const first = PLANTS[f.members[0]];
        return (
          <Pressable
            onPress={() => router.push(`/family/${encodeURIComponent(f.sci)}`)}
            style={styles.row}
            accessibilityRole="button"
            accessibilityLabel={`${familyName(f)}, ${prog.total} local plants, ${prog.known} known`}
          >
            <PlantPhoto photo={introPhotos(first)[0]} size="small" showCredit={false} style={styles.thumb} label={first.common} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.name}>{familyName(f)}</Text>
              <Text style={styles.sci}>{f.sci}</Text>
              <Text style={styles.meta}>
                {prog.total} local {prog.total === 1 ? 'plant' : 'plants'} · {prog.known} known
              </Text>
              <ProgressBar value={prog.total ? prog.known / prog.total : 0} height={6} />
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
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
  meta: { fontSize: 13, color: C.forest },
});
