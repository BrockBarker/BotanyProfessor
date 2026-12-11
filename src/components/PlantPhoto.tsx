import { Image } from 'expo-image';
import { Linking, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { ZoomableImage } from '@/components/ZoomableImage';

import { C, R } from '@/constants/theme';
import { creditLine } from '@/lib/credit';
import { photoUrl } from '@/lib/data';
import type { Photo } from '@/lib/types';

type Props = {
  photo: Photo | undefined;
  size?: 'small' | 'medium' | 'large';
  style?: StyleProp<ViewStyle>;
  showCredit?: boolean;
  label?: string;
  /** Pinch to zoom in place. Defaults to on for everything but small thumbnails. */
  zoomable?: boolean;
  /** Double-tap to zoom. Turn off where a tap on the photo does something else. */
  doubleTapZoom?: boolean;
};

export { creditLine };

export function PlantPhoto({ photo, size = 'large', style, showCredit = true, label, zoomable, doubleTapZoom = true }: Props) {
  const canZoom = zoomable ?? size !== 'small';
  if (!photo) {
    const compact = size === 'small';
    return (
      <View style={[styles.placeholder, style]} accessibilityLabel="No photo yet">
        <Text style={compact ? styles.placeholderIconSmall : styles.placeholderIcon}>🌿</Text>
        {compact ? null : <Text style={styles.placeholderText}>Photo coming soon</Text>}
      </View>
    );
  }
  return (
    <View style={[styles.wrap, style]}>
      {canZoom ? (
        <ZoomableImage photo={photo} size={size} label={label ?? 'Plant photo'} doubleTap={doubleTapZoom} />
      ) : (
        <Image
          source={{ uri: photoUrl(photo.url, size) }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
          accessibilityLabel={label ?? 'Plant photo'}
        />
      )}
      {showCredit ? (
        <Pressable
          style={styles.credit}
          onPress={() => Linking.openURL(photo.link)}
          accessibilityRole="link"
          accessibilityLabel={`Photo credit: ${creditLine(photo)}. Opens the photo page.`}
        >
          <Text style={styles.creditText} numberOfLines={1}>
            {creditLine(photo)}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: C.moss, borderRadius: R.md },
  placeholder: { backgroundColor: '#DDE8D6', alignItems: 'center', justifyContent: 'center', borderRadius: R.md },
  placeholderIcon: { fontSize: 56 },
  placeholderIconSmall: { fontSize: 28 },
  placeholderText: { color: C.muted, marginTop: 6, fontSize: 14 },
  credit: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    maxWidth: '90%',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  creditText: { color: '#fff', fontSize: 11 },
});
