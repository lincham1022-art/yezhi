import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, Share, View } from 'react-native';
import { LABELS, toggleSaved, useCountdown, useTracking } from '@/core';
import type { Recommendation } from '@/core/types';
import { useColors } from '@/theme';
import { Glyph } from './Glyph';
import { T, s } from './Kit';

export function Avatar({ name }: { name: string }) {
  const hue = Array.from(name).reduce((value, ch) => (value * 56 + ch.charCodeAt(0)) % 360, 0);
  return <View accessible={false} style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center',
    justifyContent: 'center', backgroundColor: 'hsl(' + hue + ', 52%, 89%)' }}>
    <T accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.3} size={18} bold
      color={'hsl(' + hue + ', 48%, 28%)'}>{Array.from(name)[0]}</T>
  </View>;
}

function relativeDate(date: string | null, now = Date.now()) {
  if (!date) return '日期未提供';
  const day = 86400000;
  const published = Date.parse(date);
  if (!Number.isFinite(published)) return date;
  const timed = date.includes('T');
  const hours = Math.floor((now - published) / 3600000);
  if (timed && hours >= 0 && hours < 24) return hours ? hours + ' 小時' : '剛剛';
  // 校園公告常只有日期，依台灣日曆換日，不推算發布時刻。
  const offset = 8 * 3600000;
  const days = Math.floor((now + offset) / day) - Math.floor((published + offset) / day);
  if (!days) return '今天';
  if (days === 1) return '昨天';
  if (days > 1 && days < 7) return days + ' 天';
  const stamp = new Date(published + offset).toISOString().slice(0, 10);
  return stamp.slice(new Date(now + offset).getUTCFullYear() === Number(stamp.slice(0, 4)) ? 5 : 0).replaceAll('-', '/');
}

export function Author({ name, date, fresh, mock }: {
  name: string; date: string | null; fresh?: boolean; mock?: boolean;
}) {
  const c = useColors();
  return <View style={[s.wrap, { alignItems: 'center', rowGap: 2 }]}>
    <T size={15} bold>{name}</T>
    <T size={13} color={c.muted} accessibilityLabel={date ?? undefined}>· {relativeDate(date)}</T>
    {fresh && <T bold size={12} color={c.green}>新</T>}
    {mock && <T size={12} color={c.muted}>模擬</T>}
  </View>;
}

export function Info({ item }: { item: Recommendation }) {
  const c = useColors();
  const { announcement: a, match: m } = item;
  const countdown = useCountdown(a.deadline_at);
  const urgent = countdown.urgency === 'urgent' || countdown.urgency === 'soon';
  const amount = a.benefit.amount_twd;
  const eligible = m.verdict === 'eligible';
  return <View style={[s.wrap, { backgroundColor: c.subtle, borderRadius: 10, paddingVertical: 9,
    paddingHorizontal: 11, alignItems: 'center', columnGap: 12, rowGap: 4 }]}>
    <T size={13} bold color={eligible ? c.green : c.dim}>
      {eligible ? LABELS.checkStatus.met : LABELS.verdict[m.verdict]}
    </T>
    <T size={13} color={urgent ? c.warm : c.muted} bold={urgent}>{countdown.label}</T>
    <T size={13} bold={!!amount} color={amount ? c.ink : c.muted}>
      {amount && amount > 0 ? (a.benefit.text?.includes('每月') ? '每月最高 ' : '最高 ') +
        amount.toLocaleString('zh-TW') + ' 元' : LABELS.category[a.category]}
    </T>
  </View>;
}

export function openOriginal(url: string) {
  if (!/^https?:\/\//i.test(url)) return Alert.alert('公告網址格式錯誤');
  Linking.openURL(url).catch(() => Alert.alert('無法開啟原始公告，請稍後再試。'));
}

function Action({ icon, label, press, selected, disabled }: {
  icon: 'saved' | 'ask' | 'external' | 'share'; label: string; press: () => void;
  selected?: boolean; disabled?: boolean;
}) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }}
    disabled={disabled} onPress={press} style={({ pressed }) => ({
      width: 44, height: 44, justifyContent: 'center', alignItems: 'center', opacity: pressed || disabled ? 0.45 : 1,
    })}>
    <View style={{ transform: [{ scale: 0.84 }] }}>
      <Glyph name={icon} color={selected ? c.green : c.muted} filled={selected} />
    </View>
  </Pressable>;
}

function Bookmark({ id, saved, opportunity, loading }: { id: string; saved: boolean; opportunity?: boolean; loading?: boolean }) {
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    try { await toggleSaved(id); }
    catch { Alert.alert('無法更新收藏', '請稍後再試。'); }
    finally { setBusy(false); }
  }
  return <Action icon="saved" label={saved ? '取消收藏' : '收藏'} selected={saved} disabled={busy || loading} press={() => {
    if (!saved || !opportunity) return void toggle();
    Alert.alert('取消收藏？', '這則公告的申請進度與備註也會刪除。', [
      { text: '保留', style: 'cancel' }, { text: '取消收藏', style: 'destructive', onPress: toggle },
    ]);
  }} />;
}

function GeneralBookmark({ id }: { id: string }) {
  const tracking = useTracking(id);
  if (tracking.error) return <Action icon="saved" label="重試讀取收藏" press={tracking.reload} />;
  return <Bookmark id={id} saved={!!tracking.data} loading={tracking.loading} />;
}

export function PostActions({ id, title, url, saved, ask, busy }: {
  id: string; title: string; url: string; saved?: boolean; ask?: () => void; busy?: boolean;
}) {
  return <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
    {saved !== undefined ? <Bookmark id={id} saved={saved} opportunity /> : <GeneralBookmark id={id} />}
    {saved !== undefined && <Action disabled={busy} icon="ask" label="問 AI：這個適合我嗎？" press={ask ?? (() =>
      router.push({ pathname: '/announcement/[id]', params: { id, ask: '1' } }))} />}
    <Action icon="external" label="開啟原始公告" press={() => openOriginal(url)} />
    <Action icon="share" label="分享公開公告" press={() => {
      Share.share({ message: title + '\n' + url }).catch(() => Alert.alert('無法開啟分享選單'));
    }} />
  </View>;
}

export function Post({ name, date, fresh, title, url, id, item }: {
  name: string; date: string | null; fresh?: boolean; title: string; url: string; id: string; item?: Recommendation;
}) {
  const c = useColors();
  return <View style={{ flexDirection: 'row', gap: 11, paddingTop: 14, paddingBottom: 2 }}>
    <Avatar name={name} />
    <View style={s.fill}>
      <Pressable accessibilityRole={item ? 'button' : 'link'}
        onPress={() => item ? router.push({ pathname: '/announcement/[id]', params: { id } }) : openOriginal(url)}
        style={({ pressed }) => ({ gap: 5, opacity: pressed ? 0.6 : 1 })}>
        <Author name={name} date={date} fresh={fresh} mock={item?.announcement.is_mock} />
        <T size={16}>{title.replace(/^\[模擬\]\s*/, '')}</T>
        {item && <>
          <T size={13} color={c.muted} numberOfLines={1}>{item.match.reason_summary}</T>
          <View style={{ marginTop: 4 }}><Info item={item} /></View>
        </>}
      </Pressable>
      <PostActions id={id} title={title} url={url} saved={item?.saved} />
    </View>
  </View>;
}
