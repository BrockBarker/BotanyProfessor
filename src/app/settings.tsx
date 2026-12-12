import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { POISON_CONTROL, SAFETY_NOTICE } from '@/components/PlantDetails';
import { Body, Button, Card, H2, Muted } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { DATA_BUILT_AT, DATA_MODE, DECKS } from '@/lib/data';
import { useStore } from '@/lib/store';

export default function Settings() {
  const { settings, resetProgress, stats } = useStore();
  const [confirm, setConfirm] = useState(false);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.wrap}>
      <Card style={{ gap: S.sm }}>
        <H2>Your area</H2>
        <Body>
          {settings.zip} · {settings.regionId ? DECKS[settings.regionId]?.name : ''}
        </Body>
        <Button kind="secondary" label="Change zip code" onPress={() => router.push('/welcome')} />
        <Muted>Your progress is kept when you change areas. Plants you know count anywhere they grow.</Muted>
      </Card>

      <Card style={{ gap: S.sm }}>
        <H2>Safety</H2>
        <Body>{SAFETY_NOTICE}</Body>
        <Pressable onPress={() => Linking.openURL('tel:18002221222')} accessibilityRole="link">
          <Text style={styles.link}>Poison Control: {POISON_CONTROL}</Text>
        </Pressable>
        <Muted>Plant descriptions, food and medicine notes are drafts and have not yet been reviewed by a botanist.</Muted>
      </Card>

      <Card style={{ gap: S.sm }}>
        <H2>Photos and data</H2>
        <Muted>
          Photos come from iNaturalist contributors and are used only under licenses that allow it (public domain, CC0, CC BY or
          CC BY-SA). Each photo shows its credit; tap the credit to see the original. Sighting counts come from research-grade
          iNaturalist observations. Plant descriptions are written for this app.
        </Muted>
        <Muted>
          Plant data built {new Date(DATA_BUILT_AT).toLocaleDateString()} (
          {DATA_MODE === 'offline' ? 'preview, no photos yet' : 'with photos'}).
        </Muted>
      </Card>

      <Card style={{ gap: S.sm }}>
        <H2>Start over</H2>
        <Muted>Erase all progress ({stats.known} known plants, streak and achievements). This cannot be undone.</Muted>
        {confirm ? (
          <View style={{ gap: S.sm }}>
            <Button
              kind="danger"
              label="Yes, erase my progress"
              onPress={() => {
                resetProgress();
                setConfirm(false);
                router.back();
              }}
            />
            <Button kind="ghost" label="Cancel" onPress={() => setConfirm(false)} />
          </View>
        ) : (
          <Button kind="secondary" label="Reset progress" onPress={() => setConfirm(true)} />
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: S.lg, gap: S.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  link: { color: C.forest, fontWeight: '700', textDecorationLine: 'underline', fontSize: 16 },
});
