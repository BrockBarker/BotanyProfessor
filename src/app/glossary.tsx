import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Muted } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { COURSE } from '@/lib/course';
import type { Term } from '@/lib/lessons';

const TIERS: { id: Term['tier']; label: string; note: string }[] = [
  { id: 'core', label: 'Core', note: 'The words every plant lover uses.' },
  { id: 'advanced', label: 'Advanced', note: 'Optional botanist vocabulary from the deep dives.' },
];

export default function GlossaryScreen() {
  const [tier, setTier] = useState<Term['tier']>('core');
  const terms = useMemo(
    () => COURSE.glossary.filter((t) => t.tier === tier).sort((a, b) => a.term.localeCompare(b.term)),
    [tier],
  );
  const info = TIERS.find((t) => t.id === tier)!;

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {TIERS.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setTier(t.id)}
            style={[styles.tab, tier === t.id && styles.tabOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: tier === t.id }}
          >
            <Text style={[styles.tabText, tier === t.id && styles.tabTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      <Muted>{info.note}</Muted>
      <View style={styles.list}>
        {terms.map((t, i) => (
          <View key={t.term} style={[styles.item, i < terms.length - 1 && styles.itemLine]}>
            <View style={styles.head}>
              <Text style={styles.term}>{t.term}</Text>
              {t.say ? <Text style={styles.say}>{t.say}</Text> : null}
            </View>
            <Text style={styles.meaning}>{t.meaning}</Text>
            {t.root ? <Text style={styles.root}>From {t.root}</Text> : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: S.lg, gap: S.md, maxWidth: 560, width: '100%', alignSelf: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: '#EEF0E8', borderRadius: R.md, padding: 3 },
  tab: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: R.sm },
  tabOn: { backgroundColor: C.card },
  tabText: { fontWeight: '700', color: C.muted },
  tabTextOn: { color: C.ink },
  list: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, paddingHorizontal: S.lg },
  item: { paddingVertical: S.md, gap: 3 },
  itemLine: { borderBottomWidth: 1, borderBottomColor: C.line },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: S.sm, flexWrap: 'wrap' },
  term: { fontSize: 17, fontWeight: '800', color: C.forest },
  say: { fontSize: 13, color: C.muted, letterSpacing: 0.5 },
  meaning: { fontSize: 15, lineHeight: 22, color: C.ink },
  root: { fontSize: 13, color: C.muted, fontStyle: 'italic' },
});
