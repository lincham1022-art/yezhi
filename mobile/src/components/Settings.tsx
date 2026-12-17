import { router } from 'expo-router';
import { Pressable, Switch, View } from 'react-native';
import { useColors } from '@/theme';
import { T, s } from './Kit';

export function BackTitle({ title }: { title: string }) {
  const c = useColors();
  return <View style={s.row}>
    <Pressable accessibilityRole="button" onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
      style={{ minHeight: 44, justifyContent: 'center', paddingRight: 6 }}>
      <T color={c.muted}>‹ 返回</T>
    </Pressable>
    <T accessibilityRole="header" bold size={19} style={s.fill}>{title}</T>
  </View>;
}

export function SettingSwitch({ label, value, change, disabled }: {
  label: string; value: boolean; change: (on: boolean) => void; disabled?: boolean;
}) {
  const c = useColors();
  return <View style={[s.row, { minHeight: 46 }]}>
    <T style={s.fill}>{label}</T>
    <Switch accessibilityLabel={label} value={value} onValueChange={change} disabled={disabled}
      trackColor={{ true: c.green }} />
  </View>;
}
