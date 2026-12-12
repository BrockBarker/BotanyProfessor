import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { COURSE } from '@/lib/course';
import { useLessonResults } from '@/lib/lessonProgress';
import { nextLesson, spineLessons, topicLessons } from '@/lib/lessons';

/** Course modules: the ID spine first, then a few topics to go deeper, then the glossary. */
export default function CourseScreen() {
  const { results } = useLessonResults();
  const [showSteps, setShowSteps] = useState(false);
  const spine = spineLessons(COURSE);
  const done = spine.filter((l) => results[l.id]).length;
  const next = nextLesson(spine, results);
  const stepOf = (id: string) => spine.findIndex((l) => l.id === id) + 1;

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.hero}>
        <Text style={styles.heroKicker}>Start here</Text>
        <Text style={styles.heroTitle}>{COURSE.course.spine.title}</Text>
        <Text style={styles.heroBlurb}>{COURSE.course.spine.blurb}</Text>
        <View style={styles.segments} accessibilityLabel={`${done} of ${spine.length} steps done`}>
          {spine.map((l) => (
            <View key={l.id} style={[styles.segment, results[l.id] && styles.segmentOn]} />
          ))}
        </View>
        <Pressable
          onPress={() => router.push(`/lesson/${(next ?? spine[0]).id}`)}
          style={({ pressed }) => [styles.heroButton, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
        >
          <Text style={styles.heroButtonText}>
            {next ? `${done ? 'Continue' : 'Start'}: Step ${stepOf(next.id)} · ${next.title}` : 'Review the spine'}
          </Text>
        </Pressable>
        <Pressable onPress={() => setShowSteps((s) => !s)} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.heroLink}>{showSteps ? 'Hide the steps' : `See all ${spine.length} steps`}</Text>
        </Pressable>
        {showSteps ? (
          <View style={styles.steps}>
            {spine.map((l, i) => (
              <Pressable
                key={l.id}
                onPress={() => router.push(`/lesson/${l.id}`)}
                style={({ pressed }) => [styles.step, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
              >
                <Text style={styles.stepNum}>{results[l.id] ? '✓' : i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepTitle}>{l.title}</Text>
                  <Text style={styles.stepSub}>{l.subtitle}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      <Text style={styles.section}>Go deeper</Text>
      {COURSE.course.topics.map((t) => {
        const lessons = topicLessons(COURSE, t.id);
        const finished = lessons.filter((l) => results[l.id]).length;
        const deep = lessons.filter((l) => l.depth === 'deep').length;
        return (
          <Pressable
            key={t.id}
            onPress={() => router.push(`/topic/${t.id}`)}
            style={({ pressed }) => [styles.topic, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.topicTitle}>{t.title}</Text>
              <Text style={styles.topicBlurb}>{t.blurb}</Text>
              <Text style={styles.topicMeta}>
                Intro{deep ? ` + ${deep} deep ${deep === 1 ? 'dive' : 'dives'}` : ''}
                {finished ? ` · ${finished} of ${lessons.length} done` : ''}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        );
      })}
      {COURSE.course.comingSoon.length ? (
        <Text style={styles.soon}>Coming next: {COURSE.course.comingSoon.join(' · ')}</Text>
      ) : null}

      <Pressable
        onPress={() => router.push('/glossary')}
        style={({ pressed }) => [styles.glossary, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
      >
        <Text style={styles.glossaryText}>Glossary</Text>
        <Text style={styles.glossaryMeta}>{COURSE.glossary.length} terms ›</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: S.lg, gap: S.md, maxWidth: 560, width: '100%', alignSelf: 'center' },
  hero: { backgroundColor: C.forest, borderRadius: R.lg, padding: S.xl, gap: S.sm },
  heroKicker: { color: '#CFE3C8', fontWeight: '700', fontSize: 13 },
  heroTitle: { color: '#fff', fontSize: 28, fontWeight: '800' },
  heroBlurb: { color: '#E6EFE2', fontSize: 15, lineHeight: 22 },
  segments: { flexDirection: 'row', gap: 4, marginVertical: S.sm },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
  segmentOn: { backgroundColor: '#fff' },
  heroButton: { backgroundColor: '#fff', borderRadius: R.md, paddingVertical: 14, paddingHorizontal: S.lg, alignItems: 'center' },
  heroButtonText: { color: C.forest, fontWeight: '800', fontSize: 16, textAlign: 'center' },
  heroLink: { color: '#E6EFE2', fontWeight: '700', textAlign: 'center', marginTop: S.xs, fontSize: 14 },
  steps: { gap: 2, marginTop: S.xs },
  step: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.sm },
  stepNum: { color: '#fff', fontWeight: '800', width: 22, textAlign: 'center', fontSize: 15 },
  stepTitle: { color: '#fff', fontWeight: '700', fontSize: 15 },
  stepSub: { color: '#CFE3C8', fontSize: 13 },
  section: { fontSize: 13, fontWeight: '700', color: C.muted, marginTop: S.md },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    backgroundColor: C.card,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.line,
    padding: S.lg,
  },
  topicTitle: { fontSize: 20, fontWeight: '800', color: C.ink },
  topicBlurb: { fontSize: 14, lineHeight: 20, color: C.muted },
  topicMeta: { fontSize: 13, color: C.forest, fontWeight: '700', marginTop: 2 },
  chevron: { fontSize: 28, color: C.muted },
  soon: { fontSize: 13, lineHeight: 19, color: C.muted },
  glossary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
    borderRadius: R.md,
    backgroundColor: '#EEF0E8',
    marginTop: S.sm,
  },
  glossaryText: { fontSize: 16, fontWeight: '800', color: C.ink },
  glossaryMeta: { fontSize: 14, color: C.muted, fontWeight: '600' },
});
