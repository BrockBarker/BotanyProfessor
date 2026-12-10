import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { C, R, S } from '@/constants/theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

export function Button({ label, onPress, kind = 'primary', disabled, style, accessibilityHint }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, styles[kind], pressed && { opacity: 0.8 }, disabled && { opacity: 0.4 }, style]}
    >
      <Text style={[styles.btnText, kind === 'secondary' || kind === 'ghost' ? { color: C.forest } : null]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, color, bg, style }: { label: string; color: string; bg?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg ?? `${color}1A`, borderColor: color }, style]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, color = C.leaf, height = 10 }: { value: number; color?: string; height?: number }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2 }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
    >
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={[styles.h1, style]} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={[styles.h2, style]} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

const styles = StyleSheet.create({
  btn: { paddingVertical: 14, paddingHorizontal: S.xl, borderRadius: R.md, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: C.forest },
  secondary: { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.forest },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: C.danger },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontSize: 13, fontWeight: '700' },
  track: { backgroundColor: C.line, overflow: 'hidden', width: '100%' },
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, borderWidth: 1, borderColor: C.line },
  h1: { fontSize: 28, fontWeight: '800', color: C.ink },
  h2: { fontSize: 20, fontWeight: '700', color: C.ink },
  body: { fontSize: 16, lineHeight: 23, color: C.ink },
  muted: { fontSize: 14, lineHeight: 20, color: C.muted },
});
