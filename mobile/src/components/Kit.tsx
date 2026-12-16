import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFeedInfo } from '@/core';
import { useColors } from '@/theme';

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fill: { flex: 1 },
  stack: { gap: 10 },
  panel: { padding: 17, borderRadius: 20, borderWidth: 1, gap: 12 },
});

export function T({ size = 15, color, bold, style, ...props }: TextProps & {
  size?: number; color?: string; bold?: boolean;
}) {
  const c = useColors();
  return <Text {...props} style={[{ color: color ?? c.ink, fontSize: size, lineHeight: Math.ceil(size * 1.45),
    fontWeight: bold ? '700' : '400' }, style]} />;
}

export function Page({ children, detail = false }: { children: ReactNode; detail?: boolean }) {
  const c = useColors();
  return (
    <SafeAreaView edges={detail ? undefined : ['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: 18, paddingBottom: 38, gap: 16, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function FeedLabel({ color }: { color?: string }) {
  const { data } = useFeedInfo();
  if (!data?.mock_count) return null;
  return <T size={13} bold color={color}>{data.mock_count === data.total ? '模擬公告' : '含模擬公告'}</T>;
}

export function Heading({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={s.row}>
    <T bold size={26} style={s.fill}>{children}</T>
    <FeedLabel color={c.green} />
  </View>;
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
      minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 14,
      paddingHorizontal: 14, paddingVertical: 8, opacity: pressed || disabled ? 0.65 : 1,
      backgroundColor: primary ? c.green : active ? c.mint : c.paper,
      borderWidth: 1, borderColor: primary || active ? c.green : c.line,
    })}>
    <T bold size={14} color={primary ? c.bg : active ? c.green : c.ink}>{label}</T>
  </Pressable>;
}

export function Note({ children, warning }: { children: ReactNode; warning?: boolean }) {
  const c = useColors();
  return <T size={14} color={warning ? c.warm : c.green}
    style={{ backgroundColor: warning ? c.peach : c.mint, borderRadius: 12, padding: 12 }}>{children}</T>;
}
