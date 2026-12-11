import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Muted } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLessonResults } from '@/lib/lessonProgress';
import { COURSE } from '@/lib/lessons';

export default function Lessons() {
  const { results } = useLessonResults();

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Muted>Short lessons you swipe through, each ending with a few quick questions. More are on the way.</Muted>
      {COURSE.map((l) => {
        const r = results[l.id];
        return (
          <Pressable
            key={l.id}
            disabled={!l.ready}
            onPress={() => router.push(`/lesson/${l.id}`)}
            style={({ pressed }) => [styles.row, !l.ready && styles.locked, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !l.ready }}
            accessibilityLabel={`Lesson ${l.number}: ${l.title}${l.ready ? '' : ', coming soon'}`}
          >
            <Text style={styles.icon}>{l.icon}</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.num}>LESSON {l.number}</Text>
              <Text style={styles.title}>{l.title}</Text>
              <Text style={styles.blurb}>{l.blurb}</Text>
              {l.ready ? (
                r ? (
                  <Text style={styles.done}>
                    ✓ Best score {r.best} of {r.total}
                  </Text>
                ) : (
                  <Text style={styles.start}>Start →</Text>
                )
              ) : (
                <Text style={styles.soon}>Coming soon</Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: S.lg, gap: S.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  row: {
    flexDirection: 'row',
    gap: S.md,
    backgroundColor: C.card,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.line,
    padding: S.md,
    alignItems: 'flex-start',
  },
  locked: { opacity: 0.55 },
  icon: { fontSize: 32, marginTop: 4 },
  num: { color: C.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 18, fontWeight: '800', color: C.ink },
  blurb: { fontSize: 14, lineHeight: 20, color: C.muted },
  start: { color: C.forest, fontWeight: '800', marginTop: 2 },
  done: { color: C.know, fontWeight: '800', marginTop: 2 },
  soon: { color: C.muted, fontStyle: 'italic', marginTop: 2 },
});
