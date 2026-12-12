import { Image } from 'expo-image';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { C, R, S } from '@/constants/theme';
import { DECKS } from '@/lib/data';
import { useStore } from '@/lib/store';

// Passiflora incarnata (maypop), macro by Helen Lowe Metzman, USGS Bee Inventory and Monitoring Lab.
const HERO = require('../../assets/images/home-maypop.jpg');

const LILAC = '#D9CCF7';
const SOFT = '#C9C4D6';

export default function Home() {
  const { loaded, settings, stats, deck, study } = useStore();
  const { height } = useWindowDimensions();

  // The home screen sits on a black photo, so it wants light status bar text.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, []),
  );

  if (!loaded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.forest} />
      </View>
    );
  }
  if (!settings.regionId || !DECKS[settings.regionId]) return <Redirect href="/welcome" />;

  const met = Object.keys(study.plants).length;
  const heroHeight = Math.round(height * 0.62);

  return (
    <View style={styles.screen}>
      <View style={[styles.hero, { height: heroHeight }]} accessible accessibilityRole="image" accessibilityLabel="Maypop, a purple passionflower, close up">
        <Image source={HERO} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" />
        <Fade height={heroHeight} />
      </View>

      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right', 'bottom']}>
        <ScrollView contentContainerStyle={styles.wrap} bounces={false}>
          <View style={styles.header}>
            <Text style={styles.brand}>Botany Professor</Text>
            <Pressable
              onPress={() => router.push('/settings')}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              hitSlop={12}
              style={styles.gear}
            >
              <GearIcon />
            </Pressable>
          </View>

          <View style={{ flex: 1, minHeight: heroHeight * 0.55 }} />

          <Text style={styles.prompt} accessibilityRole="header">
            Would you like to…
          </Text>

          <View style={{ gap: S.md }}>
            <Tile
              icon={<LeafIcon />}
              title="Learn your local plants"
              detail={`${stats.known} of ${deck.length} local plants known`}
              onPress={() => router.push('/local')}
            />
            <Tile
              icon={<BookIcon />}
              title="Course modules"
              detail="Short lessons, from plant families to flower parts"
              onPress={() => router.push('/lessons')}
            />
            <Tile
              icon={<HerbariumIcon />}
              title="View your herbarium"
              detail={met ? `${met} ${met === 1 ? 'plant' : 'plants'} you have met` : 'Your collection of plants you have met'}
              onPress={() => router.push('/herbarium')}
            />
          </View>

          <Text style={styles.credit}>Photo: Helen Lowe Metzman, USGS</Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function Tile({ icon, title, detail, onPress }: { icon: React.ReactNode; title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && { backgroundColor: 'rgba(255,255,255,0.14)' }]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
    >
      <View style={styles.tileIcon}>{icon}</View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.tileTitle}>{title}</Text>
        <Text style={styles.tileDetail}>{detail}</Text>
      </View>
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={SOFT} strokeWidth={2.4} strokeLinecap="round">
        <Path d="M9 6l6 6-6 6" />
      </Svg>
    </Pressable>
  );
}

/** Dark wash at the top (for the status bar) and a fade to black at the bottom of the photo. */
function Fade({ height }: { height: number }) {
  return (
    <Svg width="100%" height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000" stopOpacity={0.55} />
          <Stop offset="0.18" stopColor="#000" stopOpacity={0} />
          <Stop offset="0.6" stopColor="#000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000" stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#fade)" />
    </Svg>
  );
}

const iconProps = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: LILAC, strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function LeafIcon() {
  return (
    <Svg {...iconProps}>
      <Path d="M5 19c8 0 14-6 14-14C11 5 5 11 5 19z" />
      <Path d="M5 19l7-7" />
    </Svg>
  );
}

function BookIcon() {
  return (
    <Svg {...iconProps}>
      <Path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4z" />
      <Path d="M20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z" />
    </Svg>
  );
}

function HerbariumIcon() {
  return (
    <Svg {...iconProps}>
      <Rect x={5} y={3} width={14} height={18} rx={1.5} />
      <Path d="M12 17V8M12 11c-2 0-3-1.5-3-3M12 13c2 0 3-1.5 3-3" />
    </Svg>
  );
}

function GearIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round">
      <Circle cx={12} cy={12} r={3} />
      <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cream },
  hero: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  wrap: { flexGrow: 1, paddingHorizontal: S.lg + 4, paddingBottom: S.lg, maxWidth: 600, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: S.sm },
  brand: { flex: 1, color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: 0.2 },
  gear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  prompt: { color: '#fff', fontSize: 32, lineHeight: 38, fontWeight: '800', marginBottom: S.lg },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md + 2,
    minHeight: 76,
    paddingVertical: S.md + 2,
    paddingHorizontal: S.lg,
    borderRadius: R.md + 4,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  tileIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(201,185,240,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  tileDetail: { color: SOFT, fontSize: 13, lineHeight: 18 },
  credit: { color: '#A39CB3', fontSize: 11, textAlign: 'right', marginTop: S.lg },
});
