import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Muted } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { COURSE } from '@/lib/course';
import { useLessonResults } from '@/lib/lessonProgress';
import { type Lesson, type LessonResult, topicLessons } from '@/lib/lessons';

/** One topic: a short intro up top, then the optional deep dives. */
export default function TopicScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const topic = COURSE.course.topics.find((t) => t.id === id);
  const { results } = useLessonResults();
  if (!topic) {
    return (
      <View style={{ padding: S.xl }}>
        <Stack.Screen options={{ title: 'Topic' }} />
        <Muted>This topic is not ready yet.</Muted>
      </View>
    );
  }
  const lessons = topicLessons(COURSE, topic.id);
  const intro = lessons.filter((l) => l.depth === 'intro');
  const deep = lessons.filter((l) => l.depth === 'deep');

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Stack.Screen options={{ title: topic.title }} />
      <Muted>{topic.blurb}</Muted>
      {intro.map((l) => (
        <Pressable
          key={l.id}
          onPress={() => router.push(`/lesson/${l.id}`)}
          style={({ pressed }) => [styles.intro, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
        >
          <Text style={styles.introKicker}>Intro · {l.minutes} min</Text>
          <Text style={styles.introTitle}>{l.title}</Text>
          <Text style={styles.introSub}>{l.subtitle}</Text>
          <Text style={styles.introCta}>{results[l.id] ? `✓ Done · best ${score(results[l.id])}` : 'Start →'}</Text>
        </Pressable>
      ))}
      {deep.length ? (
        <>
          <Text style={styles.section}>Deep dives · optional</Text>
          <View style={styles.list}>
            {deep.map((l, i) => (
              <Row key={l.id} lesson={l} result={results[l.id]} last={i === deep.length - 1} />
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

function score(r: LessonResult) {
  return `${r.best}/${r.total}`;
}

function Row({ lesson, result, last }: { lesson: Lesson; result?: LessonResult; last: boolean }) {
  return (
    <Pressable
      onPress={() => router.push(`/lesson/${lesson.id}`)}
      style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle}>{lesson.title}</Text>
        <Text style={styles.rowSub}>
          {lesson.subtitle} · {lesson.minutes} min
        </Text>
      </View>
      <Text style={result ? styles.rowDone : styles.chevron}>{result ? `✓ ${score(result)}` : '›'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: S.lg, gap: S.md, maxWidth: 560, width: '100%', alignSelf: 'center' },
  intro: { backgroundColor: C.forest, borderRadius: R.lg, padding: S.xl, gap: 4 },
  introKicker: { color: '#CFE3C8', fontWeight: '700', fontSize: 13 },
  introTitle: { color: '#fff', fontSize: 26, fontWeight: '800' },
  introSub: { color: '#E6EFE2', fontSize: 15 },
  introCta: { color: '#fff', fontWeight: '800', marginTop: S.sm, fontSize: 15 },
  section: { fontSize: 13, fontWeight: '700', color: C.muted, marginTop: S.md },
  list: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, paddingHorizontal: S.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.lg },
  rowLine: { borderBottomWidth: 1, borderBottomColor: C.line },
  rowTitle: { fontSize: 17, fontWeight: '800', color: C.ink },
  rowSub: { fontSize: 13, color: C.muted },
  rowDone: { color: C.know, fontWeight: '800' },
  chevron: { fontSize: 26, color: C.muted },
});
