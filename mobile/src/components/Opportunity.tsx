import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { LABELS, toggleSaved } from '@/core';
import type { Recommendation } from '@/core/types';
import { useColors } from '@/theme';
import { Glyph } from './Glyph';
import { Button, Note, T, s } from './Kit';

export function useDeadlineRefresh(reload: () => void) {
  useFocusEffect(useCallback(() => {
    reload();
    const timer = setInterval(reload, 60000);
    return () => clearInterval(timer);
  }, [reload]));
}

export function Failure({ message, retry }: { message: string; retry: () => void }) {
  return <View style={s.stack}><Note warning>{message}</Note><Button label="重新載入" onPress={retry} /></View>;
}

export function openDetail(id: string) {
  router.push({ pathname: '/announcement/[id]', params: { id } });
}

export function Save({ item, showText }: { item: Recommendation; showText?: boolean }) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const label = item.saved ? '取消收藏' : '收藏';
  return <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={label + item.announcement.title}
    accessibilityState={{ selected: item.saved }} onPress={async () => {
      setBusy(true);
      try { await toggleSaved(item.announcement.id); }
      catch { Alert.alert('無法更新收藏', '請稍後再試。'); }
      finally { setBusy(false); }
    }} style={({ pressed }) => [s.row, { justifyContent: 'center', minWidth: 44, height: 44, paddingHorizontal: 8,
      backgroundColor: item.saved ? c.mint : c.bg, borderRadius: 14, opacity: pressed || busy ? 0.5 : 1 }]}>
    <Glyph name="saved" color={item.saved ? c.green : c.muted} filled={item.saved} />
    {showText && <T bold color={c.green}>{item.saved ? '已收藏' : label}</T>}
  </Pressable>;
}

export function Meta({ item }: { item: Recommendation }) {
  const c = useColors();
  const { announcement: a, match: { countdown } } = item;
  return <View style={s.wrap}>
    <T bold size={13} color={c.green}>{LABELS.category[a.category]}{a.is_mock && ' · 模擬'}</T>
    <T bold size={13} color={countdown.urgency === 'urgent' ? c.warm : c.muted}>{countdown.label}</T>
  </View>;
}

export function Opportunity({ item }: { item: Recommendation }) {
  const c = useColors();
  const { announcement: a, match: m } = item;
  return <View style={[s.panel, { backgroundColor: c.paper, borderColor: c.line, padding: 0 }]}>
    <Pressable accessibilityRole="button" onPress={() => openDetail(a.id)}
      style={({ pressed }) => ({ padding: 17, gap: 9, opacity: pressed ? 0.65 : 1 })}>
      <View style={{ paddingRight: 50, gap: 8 }}>
        <Meta item={item} />
        <T bold size={18}>{a.title.replace(/^\[模擬\]\s*/, '')}</T>
      </View>
      {!!a.benefit.text && <T bold color={c.green}>{a.benefit.text}</T>}
      <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 10, gap: 5 }}>
        <View style={s.row}>
          <T bold size={13} color={m.verdict === 'ineligible' ? c.warm : c.green}>{LABELS.verdict[m.verdict]}</T>
          <T size={13} color={c.muted} style={s.fill}>{a.deadline_at ? a.deadline_at.slice(0,10).replaceAll('-', '/') + ' 截止' : '截止日未定'}</T>
        </View>
        <T size={14} color={c.muted}>{m.reason_summary}</T>
      </View>
    </Pressable>
    <View style={{ position: 'absolute', top: 10, right: 10 }}><Save item={item} /></View>
  </View>;
}
