import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '@/theme';

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fill: { flex: 1 },
  stack: { gap: 10 },
  panel: { padding: 14, borderRadius: 10, borderWidth: 1, gap: 12 },
});

export function T({ size = 14, color, bold, style, ...props }: TextProps & {
  size?: number; color?: string; bold?: boolean;
}) {
  const c = useColors();
  return <Text {...props} style={[{ color: color ?? c.ink, fontSize: size, lineHeight: Math.ceil(size * 1.4),
    fontWeight: bold ? '700' : '400' }, style]} />;
}

export function Page({ children, detail = false, compact = false }: { children: ReactNode; detail?: boolean; compact?: boolean }) {
  const c = useColors();
  return (
    <SafeAreaView edges={detail ? undefined : ['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: compact ? 6 : 16, paddingBottom: 28, gap: compact ? 0 : 12, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return <T accessibilityRole="header" size={20} bold style={{ paddingVertical: 8 }}>{children}</T>;
}

export function Panel({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={[s.panel, { backgroundColor: c.paper, borderColor: c.line }]}>{children}</View>;
}

export function Button({ label, onPress, active, primary, disabled }: {
  label: string; onPress: () => void; active?: boolean; primary?: boolean; disabled?: boolean;
}) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active, disabled }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => ({
      minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 9,
      paddingHorizontal: 14, paddingVertical: 8, opacity: pressed || disabled ? 0.65 : 1,
      backgroundColor: primary ? c.green : active ? c.mint : c.paper,
      borderWidth: 1, borderColor: primary || active ? c.green : c.line,
    })}>
    <T bold size={14} color={primary ? c.bg : active ? c.green : c.ink}>{label}</T>
  </Pressable>;
}

export function Note({ children, warning }: { children: ReactNode; warning?: boolean }) {
  const c = useColors();
  return <T size={14} color={warning ? c.warm : c.muted}
    style={{ backgroundColor: warning ? c.peach : c.subtle, borderRadius: 8, padding: 12 }}>{children}</T>;
}
