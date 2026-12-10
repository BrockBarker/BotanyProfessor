import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, H1, Muted } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { DECKS, regionForZip } from '@/lib/data';
import { useStore } from '@/lib/store';

export default function Welcome() {
  const { settings, setRegion, setKidMode } = useStore();
  const [zip, setZip] = useState(settings.zip ?? '');
  const [error, setError] = useState<string | null>(null);

  const check = regionForZip(zip);
  const preview = check.ok ? `${check.region.name}: ${DECKS[check.region.id].species.length} plants to learn` : null;

  const start = () => {
    const res = regionForZip(zip);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setRegion(zip.trim(), res.region.id);
    router.replace('/');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.cream }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <Text style={styles.logo}>🌿</Text>
          <H1 style={{ textAlign: 'center' }}>Botany Professor</H1>
          <Body style={{ textAlign: 'center' }}>
            Learn the plants around you, one card at a time. We start with the common, easy ones and work up to the tricky ones.
          </Body>

          <View style={styles.box}>
            <Text style={styles.label}>Your zip code</Text>
            <TextInput
              value={zip}
              onChangeText={(t) => {
                setZip(t.replace(/\D/g, '').slice(0, 5));
                setError(null);
              }}
              placeholder="70503"
              placeholderTextColor="#B5BDB3"
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={5}
              returnKeyType="done"
              onSubmitEditing={start}
              style={styles.input}
              accessibilityLabel="Zip code"
              autoFocus={!settings.zip}
            />
            {error ? (
              <Text style={styles.error}>{error}</Text>
            ) : preview ? (
              <Muted>{preview}</Muted>
            ) : (
              <Muted>This first version covers Louisiana.</Muted>
            )}
          </View>

          <View style={[styles.box, styles.kidRow]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.label}>Kid mode</Text>
              <Muted>Hides the food and medicine sections. You can change this later in Settings.</Muted>
            </View>
            <Switch
              value={settings.kidMode}
              onValueChange={setKidMode}
              trackColor={{ true: C.leaf, false: C.line }}
              accessibilityLabel="Kid mode"
            />
          </View>

          <Button label={settings.regionId ? 'Save' : 'Start learning'} onPress={start} disabled={zip.length !== 5} />
          <Muted style={{ textAlign: 'center' }}>
            This app teaches plant identification. It is not a foraging guide: never eat or use a wild plant based on this app.
          </Muted>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: S.xl, gap: S.lg, maxWidth: 520, width: '100%', alignSelf: 'center', paddingTop: S.xxl },
  logo: { fontSize: 64, textAlign: 'center' },
  box: { backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, gap: S.sm, borderWidth: 1, borderColor: C.line },
  label: { fontSize: 16, fontWeight: '700', color: C.ink },
  input: {
    fontSize: 28,
    letterSpacing: 6,
    fontWeight: '700',
    borderWidth: 1.5,
    borderColor: C.moss,
    borderRadius: R.md,
    paddingVertical: 10,
    paddingHorizontal: S.lg,
    color: C.ink,
    textAlign: 'center',
    backgroundColor: '#FBFCF8',
  },
  error: { color: C.danger, fontSize: 14 },
  kidRow: { flexDirection: 'row', alignItems: 'center', gap: S.md },
});
