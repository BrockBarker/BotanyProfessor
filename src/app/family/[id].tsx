import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { FamilyTraits, GroupPage } from '@/components/GroupPage';
import { Muted } from '@/components/ui';
import { S } from '@/constants/theme';
import { PLANTS } from '@/lib/data';
import { familiesInDeck, familyName } from '@/lib/families';
import { useStore } from '@/lib/store';

export default function FamilyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { deck } = useStore();
  const group = useMemo(() => familiesInDeck(deck, PLANTS).find((g) => g.sci === String(id)), [deck, id]);
  if (!group) {
    return (
      <View style={{ padding: S.xl }}>
        <Muted>We could not find that family in your area.</Muted>
      </View>
    );
  }
  return (
    <GroupPage
      title={familyName(group)}
      subtitle={group.sci}
      intro={<FamilyTraits sci={group.sci} />}
      members={group.members}
      studyParams={{ family: group.sci }}
      noun="this family"
    />
  );
}
