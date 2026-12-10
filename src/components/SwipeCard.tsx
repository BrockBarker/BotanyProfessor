import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { C, R } from '@/constants/theme';

export type SwipeDir = 'left' | 'right';
export type SwipeCardHandle = { swipe: (dir: SwipeDir) => void };

type Props = {
  children: ReactNode;
  onSwiped: (dir: SwipeDir) => void;
  leftLabel: string;
  rightLabel: string;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<SwipeCardHandle>;
};

/**
 * A card you can fling left or right. Only clearly sideways drags move the card, so
 * scrolling the card's text up and down still works. Built on React Native's own
 * PanResponder and Animated, which run in Expo Go and on the web.
 */
export function SwipeCard({ children, onSwiped, leftLabel, rightLabel, style, ref }: Props) {
  const { width } = useWindowDimensions();
  const [pos] = useState(() => new Animated.ValueXY());
  const busy = useRef(false);
  const threshold = Math.min(120, width * 0.28);

  const flyOut = (dir: SwipeDir) => {
    if (busy.current) return;
    busy.current = true;
    Animated.timing(pos, {
      toValue: { x: (dir === 'right' ? 1 : -1) * width * 1.3, y: 40 },
      duration: 220,
      useNativeDriver: false,
    }).start(() => {
      pos.setValue({ x: 0, y: 0 });
      busy.current = false;
      onSwiped(dir);
    });
  };

  useImperativeHandle(ref, () => ({ swipe: flyOut }));

  // The responder is created once; it reaches the latest handlers through a ref.
  const latest = useRef({ flyOut, threshold });
  useEffect(() => {
    latest.current = { flyOut, threshold };
  });

  // The handlers below only read the ref when a touch happens, not during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: g.dy * 0.2 }),
      onPanResponderRelease: (_, g) => {
        const { flyOut: fly, threshold: t } = latest.current;
        if (g.dx > t || g.vx > 0.8) fly('right');
        else if (g.dx < -t || g.vx < -0.8) fly('left');
        else Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: false, friction: 6 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start(),
    }),
  );

  const rotate = pos.x.interpolate({ inputRange: [-width, 0, width], outputRange: ['-12deg', '0deg', '12deg'] });
  const rightOpacity = pos.x.interpolate({ inputRange: [0, threshold], outputRange: [0, 1], extrapolate: 'clamp' });
  const leftOpacity = pos.x.interpolate({ inputRange: [-threshold, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <Animated.View
      {...responder.panHandlers}
      style={[styles.card, style, { transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}
    >
      {children}
      <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampRight, { opacity: rightOpacity }]}>
        <Text style={[styles.stampText, { color: C.know }]}>{rightLabel}</Text>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampLeft, { opacity: leftOpacity }]}>
        <Text style={[styles.stampText, { color: C.notYet }]}>{leftLabel}</Text>
      </Animated.View>
    </Animated.View>
  );
}

export function CardShadow({ children }: { children: ReactNode }) {
  return <View style={styles.shadow}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: C.card,
    borderRadius: R.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.line,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  shadow: { flex: 1 },
  stamp: {
    position: 'absolute',
    top: 28,
    borderWidth: 4,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  stampRight: { left: 20, borderColor: C.know, transform: [{ rotate: '-12deg' }] },
  stampLeft: { right: 20, borderColor: C.notYet, transform: [{ rotate: '12deg' }] },
  stampText: { fontSize: 26, fontWeight: '900', letterSpacing: 1 },
});
