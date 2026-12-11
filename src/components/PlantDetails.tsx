import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { PLANTS } from '@/lib/data';
import { VIEW_LABEL } from '@/lib/srs';
import type { Plant, SafetyText, Status } from '@/lib/types';

import { PlantPhoto } from './PlantPhoto';
import { Pill } from './ui';

export const SAFETY_NOTICE = 'Never eat or use a wild plant based on this app. Check with a local expert first.';
export const POISON_CONTROL = '1-800-222-1222';

const STATUS: Record<Status, { label: string; color: string; help: string }> = {
  native: { label: 'Native', color: C.native, help: 'Grew in Louisiana before European settlement.' },
  'non-native': { label: 'Non-native', color: C.nonNative, help: 'Brought here by people from somewhere else.' },
  invasive: { label: 'Invasive', color: C.invasive, help: 'Not from here, and spreads fast, crowding out native plants.' },
  unknown: { label: 'Status unknown', color: C.muted, help: 'We do not know yet whether this plant is native here.' },
};

export function StatusBadge({ status }: { status: Status }) {
  const s = STATUS[status];
  return <Pill label={s.label} color={s.color} />;
}

export function ToxicBadge({ plant }: { plant: Plant }) {
  if (!plant.toxic) return null;
  const label =
    plant.toxic.level === 'deadly'
      ? '☠ Deadly poisonous'
      : plant.toxic.level === 'skin-irritant'
        ? '⚠ Skin irritant'
        : '☠ Poisonous';
  return <Pill label={label} color="#fff" bg={C.danger} style={{ borderColor: C.danger }} />;
}

/** Plain-language meaning of a coefficient of conservatism. */
export function cMeaning(c: number): string {
  if (c <= 2) return 'thrives in disturbed places like lawns and roadsides';
  if (c <= 4) return 'found in somewhat disturbed places';
  if (c <= 6) return 'usually in fairly natural places';
  if (c <= 8) return 'needs good-quality, undisturbed habitat';
  return 'found only in the best, rarest natural areas';
}

function CValue({ plant }: { plant: Plant }) {
  const [open, setOpen] = useState(false);
  let line: string;
  if (plant.cNote === 'rated' && plant.cValue !== null) line = `C-value ${plant.cValue} of 10: ${cMeaning(plant.cValue)}`;
  else if (plant.cNote === 'not-native') line = 'C-value: none (only native plants get one)';
  else line = 'C-value: not rated here yet';
  return (
    <View style={styles.cBox}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityHint="Explains what a C-value is">
        <Text style={styles.cLine}>
          {line} <Text style={styles.link}>{open ? 'Hide' : 'What is this?'}</Text>
        </Text>
      </Pressable>
      {open ? (
        <Text style={styles.small}>
          The coefficient of conservatism (C-value) is a score from 0 to 10 that botanists give native plants. Low numbers mean
          the plant grows almost anywhere, even in messy, disturbed ground. High numbers mean it only grows in healthy,
          undisturbed natural areas, so finding it is a sign of a high-quality place.
        </Text>
      ) : null}
    </View>
  );
}

function Collapsible({
  title,
  icon,
  data,
  kind,
}: {
  title: string;
  icon: string;
  data: SafetyText;
  kind: 'edible' | 'medicinal';
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.collapse}>
      <Pressable
        onPress={() => setOpen(!open)}
        style={styles.collapseHead}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={styles.collapseTitle}>
          {icon} {title}
        </Text>
        <Text style={styles.collapseChevron}>{open ? '▲' : '▼'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.collapseBody}>
          <View style={styles.notice}>
            <Text style={styles.noticeText}>⚠ {SAFETY_NOTICE}</Text>
          </View>
          <Text style={styles.body}>{data.summary}</Text>
          {data.caution ? <Text style={[styles.body, styles.caution]}>Caution: {data.caution}</Text> : null}
          {data.hazards ? <Text style={[styles.body, styles.caution]}>Hazards: {data.hazards}</Text> : null}
          {kind === 'medicinal' ? (
            <Text style={styles.small}>We describe traditional uses only, never doses or recipes.</Text>
          ) : null}
          {!data.reviewed ? <Text style={styles.small}>Not yet reviewed by an expert.</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const DESC_ROWS: [keyof Plant['desc'], string][] = [
  ['leaves', 'Leaves'],
  ['bark', 'Bark and stems'],
  ['flowers', 'Flowers'],
  ['fruit', 'Fruit and seeds'],
  ['size', 'Size'],
  ['habitat', 'Where it grows'],
  ['season', 'When to look'],
];

type Props = {
  plant: Plant;
  kidMode: boolean;
  showName?: boolean;
  showGallery?: boolean;
  sightings?: number;
};

export const HOSTS_CREDIT = 'Caterpillar host records: HOSTS, Natural History Museum, London (CC0)';

export function PlantDetails({ plant, kidMode, showName = true, showGallery = true, sightings }: Props) {
  return (
    <View style={{ gap: S.md }}>
      {showName ? (
        <View>
          <Text style={styles.common} accessibilityRole="header">
            {plant.common}
          </Text>
          <Text style={styles.sci}>{plant.sci}</Text>
          <Text style={styles.small}>{plant.family}</Text>
          {plant.otherNames.length ? <Text style={styles.small}>Also called: {plant.otherNames.join(', ')}</Text> : null}
        </View>
      ) : null}

      <View style={styles.badges}>
        <StatusBadge status={plant.status} />
        <ToxicBadge plant={plant} />
      </View>
      <Text style={styles.small}>{STATUS[plant.status].help}</Text>
      <CValue plant={plant} />

      {plant.toxic ? (
        <View style={styles.danger}>
          <Text style={styles.dangerTitle}>
            {plant.toxic.level === 'skin-irritant'
              ? plant.sci.startsWith('Toxicodendron')
                ? 'Do not touch'
                : 'Can irritate skin'
              : plant.toxic.level === 'deadly'
                ? 'Deadly poisonous'
                : 'Poisonous'}
          </Text>
          <Text style={styles.dangerText}>{plant.toxic.note}</Text>
          <Pressable onPress={() => Linking.openURL('tel:18002221222')} accessibilityRole="link">
            <Text style={[styles.dangerText, styles.bold]}>Poison Control: {POISON_CONTROL} (call or tap)</Text>
          </Pressable>
        </View>
      ) : null}

      {plant.spotIt ? (
        <View style={styles.spot}>
          <Text style={styles.spotLabel}>How to spot it</Text>
          <Text style={styles.body}>{plant.spotIt}</Text>
        </View>
      ) : null}

      <View style={{ gap: S.sm }}>
        {DESC_ROWS.filter(([k]) => plant.desc[k]).map(([k, label]) => (
          <View key={k} style={styles.row}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text style={styles.rowText}>{plant.desc[k]}</Text>
          </View>
        ))}
      </View>

      {plant.funFact ? (
        <View style={styles.fun}>
          <Text style={styles.body}>💡 {plant.funFact}</Text>
        </View>
      ) : null}

      {plant.lookalikes.length ? (
        <View style={{ gap: S.sm }}>
          <Text style={styles.sectionTitle}>Look-alikes</Text>
          {plant.lookalikes.map((l) => {
            const inApp = PLANTS[l.sci];
            return (
              <View key={l.sci + l.name} style={[styles.look, l.dangerous && styles.lookDanger]}>
                {l.dangerous ? <Text style={styles.lookWarn}>⚠ Look-alike warning</Text> : null}
                <View style={styles.lookRow}>
                  <View style={styles.lookSide}>
                    <PlantPhoto
                      photo={plant.photos[0]}
                      size="small"
                      showCredit={false}
                      style={styles.lookImg}
                      label={plant.common}
                    />
                    <Text style={styles.lookName}>{plant.common}</Text>
                  </View>
                  <Text style={styles.vs}>vs</Text>
                  <Pressable
                    style={styles.lookSide}
                    disabled={!inApp}
                    onPress={() => inApp && router.push(`/plant/${inApp.id}`)}
                    accessibilityRole={inApp ? 'link' : undefined}
                  >
                    <PlantPhoto photo={inApp?.photos[0]} size="small" showCredit={false} style={styles.lookImg} label={l.name} />
                    <Text style={[styles.lookName, l.dangerous && { color: C.danger }]}>{l.name}</Text>
                  </Pressable>
                </View>
                <Text style={styles.body}>{l.tell}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {plant.hosts?.length ? (
        <View style={{ gap: S.sm }}>
          <Text style={styles.sectionTitle}>Food for caterpillars</Text>
          <Text style={styles.body}>Caterpillars of these butterflies and moths feed on {plant.common}:</Text>
          {plant.hosts.map((h) => (
            <Text key={h.sci} style={styles.body}>
              {h.kind === 'butterfly' ? '🦋' : '🐛'} {h.common ?? h.sci}{' '}
              <Text style={styles.small}>
                ({h.common ? `${h.sci}, ` : ''}
                {h.kind})
              </Text>
            </Text>
          ))}
          <Text style={styles.small}>{HOSTS_CREDIT}. Only species seen in Louisiana on iNaturalist are listed.</Text>
        </View>
      ) : null}

      {!kidMode && plant.edible ? <Collapsible title="Food uses" icon="🍽" data={plant.edible} kind="edible" /> : null}
      {!kidMode && plant.medicinal ? (
        <Collapsible title="Traditional medicine" icon="🌱" data={plant.medicinal} kind="medicinal" />
      ) : null}

      {typeof sightings === 'number' && sightings > 0 ? (
        <Text style={styles.small}>Seen {sightings.toLocaleString()} times near you on iNaturalist.</Text>
      ) : null}

      {showGallery && plant.photos.length ? (
        <View style={{ gap: S.sm }}>
          <Text style={styles.sectionTitle}>Photos</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
            {plant.photos.map((p) => (
              <View key={p.id} style={{ width: 220 }}>
                <PlantPhoto
                  photo={p}
                  size="medium"
                  style={{ width: 220, height: 220 }}
                  label={`${plant.common}${p.view ? `, ${VIEW_LABEL[p.view]}` : ''}`}
                />
                {p.view ? <Text style={styles.small}>{VIEW_LABEL[p.view]}</Text> : null}
              </View>
            ))}
          </ScrollView>
          <Text style={styles.small}>Tap a credit to see the original photo and its license.</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  common: { fontSize: 28, fontWeight: '800', color: C.ink },
  sci: { fontSize: 17, fontStyle: 'italic', color: C.forest, marginTop: 2 },
  small: { fontSize: 13, lineHeight: 18, color: C.muted },
  body: { fontSize: 16, lineHeight: 23, color: C.ink },
  bold: { fontWeight: '700' },
  link: { color: C.forest, textDecorationLine: 'underline', fontWeight: '600' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  cBox: { backgroundColor: '#EEF4EA', borderRadius: R.sm, padding: S.md, gap: S.xs },
  cLine: { fontSize: 15, color: C.ink, fontWeight: '600' },
  danger: { backgroundColor: C.dangerBg, borderColor: C.danger, borderWidth: 1.5, borderRadius: R.sm, padding: S.md, gap: S.xs },
  dangerTitle: { color: C.danger, fontWeight: '800', fontSize: 16 },
  dangerText: { color: '#5F1410', fontSize: 15, lineHeight: 21 },
  spot: { backgroundColor: '#F1EBDA', borderRadius: R.sm, padding: S.md, gap: 4 },
  spotLabel: { fontWeight: '800', color: C.forest, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { gap: 2 },
  rowLabel: { fontWeight: '700', color: C.forest, fontSize: 14 },
  rowText: { fontSize: 16, lineHeight: 22, color: C.ink },
  fun: { backgroundColor: '#FFF8E1', borderRadius: R.sm, padding: S.md },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: C.ink, marginTop: S.sm },
  look: { borderWidth: 1, borderColor: C.line, borderRadius: R.sm, padding: S.md, gap: S.sm, backgroundColor: C.card },
  lookDanger: { borderColor: C.danger, borderWidth: 2, backgroundColor: '#FFF5F4' },
  lookWarn: { color: C.danger, fontWeight: '800', fontSize: 15 },
  lookRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  lookSide: { flex: 1, alignItems: 'center', gap: 4 },
  lookImg: { width: '100%', aspectRatio: 1 },
  lookName: { fontWeight: '700', textAlign: 'center', color: C.ink },
  vs: { fontWeight: '800', color: C.muted },
  collapse: { borderWidth: 1, borderColor: C.line, borderRadius: R.sm, backgroundColor: C.card, overflow: 'hidden' },
  collapseHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: S.md },
  collapseTitle: { fontSize: 17, fontWeight: '700', color: C.ink },
  collapseChevron: { color: C.muted },
  collapseBody: { padding: S.md, paddingTop: 0, gap: S.sm },
  notice: { backgroundColor: C.warnBg, borderRadius: R.sm, padding: S.sm },
  noticeText: { color: C.warn, fontWeight: '700', fontSize: 14, lineHeight: 20 },
  caution: { color: '#7A2E0B' },
});
