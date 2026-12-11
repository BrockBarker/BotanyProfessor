import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { StatusBadge, ToxicBadge } from '@/components/PlantDetails';
import { PlantPhoto } from '@/components/PlantPhoto';
import { Button } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import type { Slide } from '@/lib/slides';
import type { Plant } from '@/lib/types';

type Props = {
  plant: Plant;
  slides: Slide[];
  /** "NEW PLANT" or "ONE MORE LOOK". */
  ribbon: string;
  ribbonColor: string;
  onDone: (again: boolean) => void;
};

/**
 * A plant's Learn slides. Swipe sideways or use the buttons to move through them; the
 * last slide offers "Again" (see these slides once more later in the round) or "Got it".
 */
export function Slideshow({ plant, slides, ribbon, ribbonColor, onDone }: Props) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const last = slides.length - 1;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(Math.max(0, Math.min(last, i)));
  };
  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(last, i));
    setIndex(next);
    scroller.current?.scrollTo({ x: next * width, animated: true });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.card} onLayout={onLayout}>
        {width ? (
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={32}
            style={{ flex: 1 }}
          >
            {slides.map((s, i) => (
              <ScrollView key={s.kind} style={{ width }} contentContainerStyle={styles.page}>
                {s.photo ? (
                  <PlantPhoto photo={s.photo} style={styles.photo} label={`${plant.common}: ${s.title}`} />
                ) : (
                  <View style={[styles.iconBox, s.warn && { backgroundColor: C.warnBg }]}>
                    <Text style={styles.icon}>{s.icon}</Text>
                  </View>
                )}
                <View style={styles.body}>
                  {i === 0 ? (
                    <Text style={[styles.ribbon, { backgroundColor: ribbonColor }]} accessibilityRole="text">
                      {ribbon}
                    </Text>
                  ) : (
                    <Text style={styles.kicker}>{plant.common}</Text>
                  )}
                  <Text style={[styles.title, s.warn && { color: C.danger }]}>{s.title}</Text>
                  {i === 0 ? (
                    <>
                      <Text style={styles.sci}>{plant.sci}</Text>
                      <View style={styles.badges}>
                        <StatusBadge status={plant.status} />
                        <ToxicBadge plant={plant} />
                      </View>
                    </>
                  ) : null}
                  {s.chips?.length ? (
                    <View style={{ gap: S.xs }}>
                      {s.chips.map((c) => (
                        <View key={c.label} style={styles.chip}>
                          <Text style={styles.chipLabel}>{c.label}</Text>
                          <Text style={styles.chipExplain}>{c.explain}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {s.lines.map((line) => (
                    <Text key={line} style={styles.line}>
                      {line}
                    </Text>
                  ))}
                  {i === last ? (
                    <Pressable onPress={() => router.push(`/plant/${plant.id}`)} accessibilityRole="link">
                      <Text style={styles.more}>See everything about {plant.common} →</Text>
                    </Pressable>
                  ) : null}
                </View>
              </ScrollView>
            ))}
          </ScrollView>
        ) : null}
      </View>

      <View style={styles.dots} accessibilityLabel={`Slide ${index + 1} of ${slides.length}`}>
        {slides.map((s, i) => (
          <View key={s.kind} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>

      <View style={styles.buttons}>
        {index < last ? (
          <>
            <Button kind="secondary" label="← Back" onPress={() => goTo(index - 1)} disabled={index === 0} style={styles.btn} />
            <Button label="Next →" onPress={() => goTo(index + 1)} style={styles.btn} />
          </>
        ) : (
          <>
            <Button
              kind="secondary"
              label="↺ Again"
              onPress={() => onDone(true)}
              style={[styles.btn, { borderColor: C.notYet }]}
              accessibilityHint="Shows this plant once more before the quiz"
            />
            <Button label="Got it →" onPress={() => onDone(false)} style={[styles.btn, { backgroundColor: C.know }]} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: S.lg, paddingBottom: S.lg, gap: S.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  card: {
    flex: 1,
    backgroundColor: C.card,
    borderRadius: R.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.line,
  },
  page: { flexGrow: 1 },
  photo: { height: 300, borderRadius: 0 },
  iconBox: { height: 160, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E6EFE2' },
  icon: { fontSize: 64 },
  body: { padding: S.lg, gap: S.sm },
  ribbon: {
    alignSelf: 'flex-start',
    color: '#fff',
    fontWeight: '900',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    letterSpacing: 1,
    overflow: 'hidden',
  },
  kicker: { color: C.muted, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
  title: { fontSize: 26, fontWeight: '800', color: C.ink },
  sci: { fontStyle: 'italic', color: C.forest, fontSize: 16 },
  badges: { flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' },
  chip: { backgroundColor: '#E6EFE2', borderRadius: R.sm, paddingHorizontal: S.md, paddingVertical: S.sm },
  chipLabel: { color: C.forest, fontWeight: '800', fontSize: 15 },
  chipExplain: { color: C.ink, fontSize: 14 },
  line: { fontSize: 17, lineHeight: 25, color: C.ink },
  more: { color: C.forest, fontWeight: '700', marginTop: S.sm },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#CBD5C5' },
  dotOn: { backgroundColor: C.forest, width: 18 },
  buttons: { flexDirection: 'row', gap: S.sm },
  btn: { flex: 1, paddingHorizontal: S.sm },
});
