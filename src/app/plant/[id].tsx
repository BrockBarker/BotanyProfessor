import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { PlantDetails } from '@/components/PlantDetails';
import { PlantPhoto } from '@/components/PlantPhoto';
import { Muted } from '@/components/ui';
import { S } from '@/constants/theme';
import { plantById, sightings } from '@/lib/data';
import { introPhotos } from '@/lib/srs';
import { useStore } from '@/lib/store';

export default function PlantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { settings } = useStore();
  const plant = plantById(String(id));
  if (!plant) {
    return (
      <View style={{ padding: S.xl }}>
        <Muted>We could not find that plant.</Muted>
      </View>
    );
  }
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: S.lg, gap: S.md, maxWidth: 640, width: '100%', alignSelf: 'center' }}
    >
      <Stack.Screen options={{ title: plant.common }} />
      <PlantPhoto photo={introPhotos(plant)[0]} style={{ height: 300 }} label={plant.common} />
      <PlantDetails plant={plant} kidMode={settings.kidMode} sightings={sightings(settings.regionId, plant.sci)} />
    </ScrollView>
  );
}
