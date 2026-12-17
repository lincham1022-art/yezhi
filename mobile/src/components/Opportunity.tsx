import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LABELS, toggleSaved, useCountdown } from '@/core';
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

export function Save({ item }: { item: Recommendation }) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const label = item.saved ? '取消收藏' : '收藏';
  async function toggle() {
    setBusy(true);
    try { await toggleSaved(item.announcement.id); }
    catch { Alert.alert('無法更新收藏', '請稍後再試。'); }
    finally { setBusy(false); }
  }
  return <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={label + item.announcement.title}
    accessibilityState={{ selected: item.saved }} onPress={() => {
      if (!item.saved) return void toggle();
      Alert.alert('取消收藏？', '這則公告的申請進度與備註也會刪除。', [
        { text: '保留', style: 'cancel' },
        { text: '取消收藏', style: 'destructive', onPress: toggle },
      ]);
    }} style={({ pressed }) => ({ alignItems: 'center', justifyContent: 'center', width: 44, height: 44,
      opacity: pressed || busy ? 0.5 : 1 })}>
    <Glyph name="saved" color={item.saved ? c.green : c.muted} filled={item.saved} />
  </Pressable>;
}

export function Meta({ item }: { item: Recommendation }) {
  const c = useColors();
  const a = item.announcement;
  const countdown = useCountdown(a.deadline_at);
  return <View style={s.wrap}>
    <T size={13} color={c.muted}>{LABELS.category[a.category]}{a.is_mock && ' · 模擬'}</T>
    <T bold size={13} color={countdown.urgency === 'urgent' || countdown.urgency === 'soon' ? c.warm : c.muted}>{countdown.label}</T>
  </View>;
}

export function Opportunity({ item, children }: { item: Recommendation; children?: React.ReactNode }) {
  const c = useColors();
  const { announcement: a, match: m } = item;
  const { fontScale } = useWindowDimensions();
  const { verdict } = m;
  const countdown = useCountdown(a.deadline_at);
  const status = verdict === 'eligible' ? c.green : verdict === 'ineligible' ? c.dim : c.muted;
  const expiring = countdown.urgency === 'urgent' || countdown.urgency === 'soon';
  const amount = a.benefit.amount_twd;
  const monthly = a.benefit.text?.includes('每月');
  const title = a.title.replace(/^\[模擬\]\s*/, '');

  return <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
    <Pressable accessibilityRole="button" onPress={() => openDetail(a.id)}
      style={({ pressed }) => ({ paddingVertical: 10, gap: 2, opacity: pressed ? 0.55 : 1 })}>
      <View style={{ paddingRight: 44, gap: 2 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ backgroundColor: status, width: 6, height: 6, borderRadius: 3 }} />
            <T size={12} color={status}>{verdict === 'eligible' ? LABELS.checkStatus.met : LABELS.verdict[verdict]}</T>
          </View>
          <T size={12} bold={expiring} color={expiring ? c.warm : c.muted}>{countdown.label}</T>
        </View>
        <T size={16} bold numberOfLines={fontScale > 1.2 ? 2 : 1}>{title}</T>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }}>
        {amount != null && amount > 0 && <T size={13} bold>
          {monthly ? '每月最高' : '最高'} {amount.toLocaleString('zh-TW')} 元
        </T>}
        <T size={12} color={c.muted}>{LABELS.category[a.category]}{a.is_mock && ' · 模擬'}</T>
      </View>
      {!!m.reason_summary && m.reason_summary !== countdown.label &&
        <T size={12} color={c.muted} numberOfLines={2} ellipsizeMode="tail">{m.reason_summary}</T>}
    </Pressable>
    <View style={{ position: 'absolute', top: 4, right: 0 }}><Save item={item} /></View>
    {children}
  </View>;
}
