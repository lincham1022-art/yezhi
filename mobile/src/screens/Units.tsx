import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  followUnit, saveNotificationSettings, sendTestNotification, setUnitNotify, unfollowUnit,
  useNotificationSettings, useUnitStates,
} from '@/core';
import type { UnitState } from '@/core/types';
import { Button, T, s } from '@/components/Kit';
import { BackTitle, SettingSwitch } from '@/components/Settings';
import { Failure } from '@/components/Opportunity';
import { useColors } from '@/theme';
import { Avatar } from '@/components/Post';
import { Timeline } from './Timeline';

function useActions() {
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  async function run(action: () => Promise<void | { permissionGranted: boolean }>, test = false) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const result = await action();
      if (result && !result.permissionGranted) {
        Alert.alert('未取得通知權限', '請到手機系統設定開啟葉知的通知');
      } else if (test) {
        Alert.alert('測試通知已排程', '預計 5 秒後顯示，請查看手機通知。');
      }
    } catch {
      Alert.alert('操作失敗', '請稍後再試。');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, run };
}

function UnitRow({ state, actions, detail = false }: {
  state: UnitState; actions: ReturnType<typeof useActions>; detail?: boolean;
}) {
  const c = useColors();
  const { unit, post_count, latest_post_at, followed, notify } = state;
  const { busy, run } = actions;
  function toggle() {
    if (!followed) return void run(() => followUnit(unit.id));
    if (!notify) return void run(() => unfollowUnit(unit.id));
    Alert.alert('取消追蹤' + unit.short_name + '？', '這個單位的新公告通知也會關閉。', [
      { text: '保留', style: 'cancel' },
      { text: '取消追蹤', onPress: () => run(() => unfollowUnit(unit.id)) },
    ]);
  }
  return <View style={{ paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
    <View style={s.row}>
      <Avatar name={unit.name} />
      <Pressable disabled={detail} accessibilityRole={detail ? 'text' : 'button'}
        style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}
        onPress={() => router.push({ pathname: '/unit/[id]', params: { id: unit.id } })}>
        <T size={15} bold>{unit.name}</T>
        <T size={12} numberOfLines={1} color={c.muted}>{post_count} 則公告{latest_post_at ? ' · 最新 ' + latest_post_at : ''}</T>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={(followed ? '取消追蹤' : '追蹤') + unit.name}
        accessibilityState={{ selected: followed, disabled: busy }} disabled={busy} onPress={toggle}
        style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed || busy ? 0.5 : 1 })}>
        <View style={{ paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1,
          borderColor: followed ? c.line : c.green, backgroundColor: followed ? 'transparent' : c.green }}>
          <T size={13} bold color={followed ? c.ink : c.bg}>{followed ? '追蹤中' : '追蹤'}</T>
        </View>
      </Pressable>
    </View>
    {followed && <SettingSwitch label={unit.short_name + '新公告通知'} value={notify} disabled={busy}
      change={on => run(() => setUnitNotify(unit.id, on))} />}
  </View>;
}

function Privacy() {
  const c = useColors();
  return <T size={13} color={c.muted} style={{ paddingVertical: 10 }}>
    追蹤清單、已讀紀錄和通知設定只存在這支手機。公告資料更新後才會檢查新貼文，沒有即時推播。開啟單位通知也會啟用通知總開關及收藏截止提醒。
  </T>;
}

export function Units() {
  const c = useColors();
  const units = useUnitStates();
  const settings = useNotificationSettings();
  const actions = useActions();
  const { busy, run } = actions;
  const current = settings.data;
  const days = current?.remind_days_before ?? [];
  return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
    <View style={{ paddingHorizontal: 16 }}><BackTitle title="追蹤單位" /></View>
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
      <T size={13} color={c.muted}>點單位名稱查看公告。追蹤清單只存在這支手機。</T>
      {units.error ? <Failure message={units.error} retry={units.reload} /> :
        units.loading && !units.data.length ? <T>讀取單位中…</T> :
          (['office', 'department'] as const).map(kind => <View key={kind}>
            <T size={13} color={c.muted} bold style={{ marginTop: 20 }}>{kind === 'office' ? '行政處室' : '系所'}</T>
            {units.data.filter(state => state.unit.kind === kind).map(state =>
              <UnitRow key={state.unit.id} state={state} actions={actions} />)}
          </View>)}
      <T bold size={17} style={{ marginTop: 22 }}>通知設定</T>
      <Privacy />
      {settings.error && <Failure message={settings.error} retry={settings.reload} />}
      {current && <>
        <SettingSwitch label="通知總開關" value={current.enabled} disabled={busy}
          change={enabled => run(() => saveNotificationSettings({ ...current, enabled }))} />
        {!current.enabled && <T size={13} color={c.muted}>總開關已關閉，所有提醒暫停。各單位的選擇會保留。</T>}
        <T bold style={{ paddingVertical: 8 }}>收藏截止提醒 · 上午 9 點</T>
        <View style={s.wrap}>
          {[...new Set([7, 3, 1, ...days])].sort((a, b) => b - a).map(day => {
            const selected = days.includes(day);
            const next = selected ? days.filter(n => n !== day) : [...days, day];
            return <Button key={day} label={'提前 ' + day + ' 天'} active={selected} disabled={busy || !next.length}
              onPress={() => run(() => saveNotificationSettings({ ...current, remind_days_before: next }))} />;
          })}
        </View>
        <T size={12} style={{ paddingVertical: 9 }} color={c.muted}>至少選一天。若提醒時間都已過，會嘗試在截止前 3 小時提醒。</T>
      </>}
      <Button label="傳送測試通知" disabled={busy} onPress={() => run(sendTestNotification, true)} />
    </ScrollView>
  </SafeAreaView>;
}

export function UnitDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const units = useUnitStates();
  const actions = useActions();
  const state = units.data.find(row => row.unit.id === id);
  return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
    <View style={{ paddingHorizontal: 16 }}><BackTitle title={state?.unit.short_name ?? '單位公告'} /></View>
    {units.error ? <Failure message={units.error} retry={units.reload} /> : state ?
      <Timeline key={id} id={id} header={<><UnitRow state={state} actions={actions} detail /><Privacy /></>} /> :
      <T>{units.loading ? '讀取中…' : '找不到這個單位。'}</T>}
  </SafeAreaView>;
}
