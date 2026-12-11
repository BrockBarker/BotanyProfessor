import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { GroupPage } from '@/components/GroupPage';
import { Body, Card, Muted } from '@/components/ui';
import { S } from '@/constants/theme';
import { CATEGORY_INFO } from '@/lib/categories';
import { PLANTS } from '@/lib/data';
import { categoryMembers } from '@/lib/families';
import { CATEGORY_LABEL, visibleCategories } from '@/lib/progress';
import { useStore } from '@/lib/store';
import type { CategoryKey } from '@/lib/types';

export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { deck, settings } = useStore();
  const cat = visibleCategories(settings.kidMode).find((c) => c === id) as CategoryKey | undefined;
  const members = useMemo(() => (cat ? categoryMembers(deck, PLANTS, cat) : []), [deck, cat]);
  if (!cat) {
    return (
      <View style={{ padding: S.xl }}>
        <Muted>That group is not available.</Muted>
      </View>
    );
  }
  const info = CATEGORY_INFO[cat];
  return (
    <GroupPage
      title={`${info.icon} ${CATEGORY_LABEL[cat].label}`}
      intro={
        <Card>
          <Body>{info.blurb}</Body>
        </Card>
      }
      members={members}
      studyParams={{ category: cat }}
      noun="this group"
    />
  );
}
