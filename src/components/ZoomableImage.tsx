import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { photoUrl } from '@/lib/data';
import type { Photo } from '@/lib/types';
import { clampScale, clampTranslate, doubleTapTarget, pinchTranslate, type Pt } from '@/lib/zoom';

/** Zoom past this and the sharpest size of the photo is loaded. */
const SHARP_AT = 1.6;
const BACK = { duration: 220, easing: Easing.out(Easing.cubic) };

type Props = {
  photo: Photo;
  size: 'small' | 'medium' | 'large';
  label: string;
  /** Double-tap to zoom in and out. Off where a single tap does something else. */
  doubleTap?: boolean;
};

/**
 * A photo you can pinch to zoom right where it sits, inside its own frame. Let go and
 * it springs back. Double-tap zooms in and holds, so you can drag with one finger to
 * look around; double-tap again to go back.
 * The rest of the screen does not move. Loads a sharper size of the same photo
 * (same license and credit) once you zoom in.
 */
export function ZoomableImage({ photo, size, label, doubleTap = true }: Props) {
  const [box, setBox] = useState({ w: 1, h: 1 });
  const [sharp, setSharp] = useState(false);
  const { w, h } = box;

  const scale = useSharedValue(1);
  const t = useSharedValue<Pt>({ x: 0, y: 0 });
  const zoomed = useSharedValue(false);
  const start = useSharedValue({ scale: 1, t: { x: 0, y: 0 } as Pt, focal: { x: 0, y: 0 } as Pt });

  const goSharp = () => setSharp(true);

  const sharpAsked = useSharedValue(false);
  const askSharp = () => {
    'worklet';
    if (sharpAsked.value) return;
    sharpAsked.value = true;
    scheduleOnRN(goSharp);
  };

  /** Spring back to the whole photo. */
  const reset = () => {
    'worklet';
    scale.value = withTiming(1, BACK);
    t.value = withTiming({ x: 0, y: 0 }, BACK);
    zoomed.value = false;
  };

  /** After a one-finger drag, keep the photo inside its frame. */
  const settle = () => {
    'worklet';
    t.value = withTiming(clampTranslate(t.value, scale.value, w, h));
  };

  const pinch = usePinchGesture({
    onActivate: (e) => {
      start.value = { scale: scale.value, t: t.value, focal: { x: e.focalX - w / 2, y: e.focalY - h / 2 } };
    },
    onUpdate: (e) => {
      const s = clampScale(start.value.scale * e.scale);
      scale.value = s;
      t.value = pinchTranslate(
        start.value.focal,
        start.value.t,
        start.value.scale,
        { x: e.focalX - w / 2, y: e.focalY - h / 2 },
        s,
      );
      if (s >= SHARP_AT) askSharp();
    },
    // Let go and the photo springs back into place.
    onDeactivate: () => reset(),
  });

  // One-finger drag only while zoomed, so normal scrolling and swiping still work.
  const pan = usePanGesture({
    maxPointers: 1,
    enabled: zoomed,
    onUpdate: (e) => {
      t.value = clampTranslate({ x: t.value.x + e.changeX, y: t.value.y + e.changeY }, scale.value, w, h);
    },
    onDeactivate: () => settle(),
  });

  const tap = useTapGesture({
    numberOfTaps: 2,
    enabled: doubleTap,
    onActivate: (e) => {
      const target = doubleTapTarget({ x: e.x - w / 2, y: e.y - h / 2 }, scale.value, w, h);
      if (target.scale <= 1) {
        reset();
        return;
      }
      scale.value = withTiming(target.scale);
      t.value = withTiming(target.t);
      zoomed.value = true;
      askSharp();
    },
  });

  const gesture = useSimultaneousGestures(pinch, pan, tap);

  const animated = useAnimatedStyle(() => ({
    transform: [{ translateX: t.value.x }, { translateY: t.value.y }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={StyleSheet.absoluteFill}
        collapsable={false}
        onLayout={(e) => setBox({ w: e.nativeEvent.layout.width || 1, h: e.nativeEvent.layout.height || 1 })}
      >
        {/* The photo itself takes no touches, so web browsers don't start an image drag. */}
        <Animated.View style={[StyleSheet.absoluteFill, animated]} pointerEvents="none">
          <Image
            source={{ uri: photoUrl(photo.url, sharp ? 'original' : size) }}
            placeholder={sharp ? { uri: photoUrl(photo.url, size) } : undefined}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={sharp ? 0 : 150}
            cachePolicy="memory-disk"
            accessibilityLabel={`${label}. Pinch to zoom.`}
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
