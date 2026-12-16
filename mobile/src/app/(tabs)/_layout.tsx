import { Tabs } from 'expo-router';
import { Glyph } from '@/components/Glyph';
import { useColors } from '@/theme';

export default function Navigation() {
  const c = useColors();
  return <Tabs screenOptions={{ headerShown: false, tabBarHideOnKeyboard: true,
    tabBarActiveTintColor: c.green, tabBarInactiveTintColor: c.muted,
    tabBarStyle: { backgroundColor: c.paper, borderTopColor: c.line },
    tabBarLabelStyle: { fontWeight: '600', fontSize: 12 },
  }}>
    {([['index', '首頁'], ['explore', '探索'], ['saved', '追蹤'], ['profile', '個人中心']] as const)
      .map(([name, title]) => <Tabs.Screen key={name} name={name} options={{ title,
        tabBarIcon: ({ focused }) => <Glyph name={name} color={focused ? c.green : c.muted} filled={focused} />,
      }} />)}
  </Tabs>;
}
