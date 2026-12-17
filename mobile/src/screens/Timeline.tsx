import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { Alert, FlatList, Linking, Pressable, StyleSheet, View } from 'react-native';
import { LABELS, markUnitPostsSeen, useCountdown, useUnitFeed } from '@/core';
import type { Recommendation, UnitFeedItem } from '@/core/types';
import { Button, Note, T, s } from '@/components/Kit';
import { Failure, openDetail, Save } from '@/components/Opportunity';
import { useColors } from '@/theme';

function Match({ item }: { item: Recommendation }) {
  const c = useColors();
  const { match, announcement } = item;
  const countdown = useCountdown(announcement.deadline_at);
  const soon = countdown.urgency === 'soon' || countdown.urgency === 'urgent';
  return <>
    <View style={s.wrap}>
      <T size={13} color={match.verdict === 'eligible' ? c.green : c.dim}>
        {match.verdict === 'eligible' ? LABELS.checkStatus.met : LABELS.verdict[match.verdict]}
      </T>
      <T size={13} color={soon ? c.warm : c.muted}>{countdown.label}</T>
    </View>
    <T size={13} color={c.muted} numberOfLines={1}>{match.reason_summary}</T>
  </>;
}

function Post({ item }: { item: UnitFeedItem }) {
  const c = useColors();
  const { unit, post, recommendation, is_new } = item;
  function open() {
    if (recommendation) return openDetail(recommendation.announcement.id);
    if (!/^https?:\/\//i.test(post.url)) return Alert.alert('無法開啟公告網址');
    Linking.openURL(post.url).catch(() => Alert.alert('無法開啟公告，請稍後再試。'));
  }
  return <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
    <Pressable accessibilityRole={recommendation ? 'button' : 'link'} onPress={open}
      style={({ pressed }) => ({ paddingVertical: 13, gap: 4, opacity: pressed ? 0.55 : 1 })}>
      <View style={[s.wrap, { paddingRight: recommendation ? 44 : 0 }]}>
        <T size={13} bold>{unit.short_name}</T>
        <T size={13} color={c.muted}>{post.published_at}</T>
        {is_new && <T bold size={13} color={c.warm}>新</T>}
        {recommendation?.announcement.is_mock && <T size={13} color={c.muted}>模擬</T>}
      </View>
      <T size={15} bold style={{ paddingRight: recommendation ? 44 : 0 }}>{post.title}{!recommendation && ' ↗'}</T>
      {recommendation && <Match item={recommendation} />}
    </Pressable>
    {recommendation && <View style={{ position: 'absolute', top: 6, right: 0 }}><Save item={recommendation} /></View>}
  </View>;
}

export function Timeline({ id, header, manage }: { id?: string; header?: ReactElement; manage?: () => void }) {
  const feed = useUnitFeed(id ? { unit_id: id } : undefined);
  const [seenError, setSeenError] = useState(false);
  const hasNew = feed.data.some(item => item.is_new);
  useFocusEffect(useCallback(() => {
    if (!hasNew) return;
    // 短暫顯示「新」，快速離開時也記錄本次已讀。
    let started = false;
    function mark() {
      if (started) return;
      started = true;
      markUnitPostsSeen(id).then(() => setSeenError(false)).catch(() => setSeenError(true));
    }
    const timer = setTimeout(mark, 1800);
    return () => { clearTimeout(timer); mark(); };
  }, [id, hasNew]));

  return <FlatList data={feed.data} keyExtractor={item => item.post.id}
    renderItem={({ item }) => <Post item={item} />}
    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, maxWidth: 680, width: '100%', alignSelf: 'center' }}
    ListHeaderComponent={<>
      {header}
      {seenError && <Note warning>已讀狀態尚未更新。</Note>}
      {feed.error && <Failure message={feed.error} retry={feed.reload} />}
    </>}
    ListEmptyComponent={feed.error ? undefined : <View style={[s.stack, { paddingVertical: 18 }]}>
      <T>{feed.loading ? '讀取公告中…' : id ? '這個單位還沒有公告。' : '目前沒有動態。追蹤處室或系所後，公告會依日期顯示在這裡。'}</T>
      {!feed.loading && manage && <Button label="選擇追蹤單位" onPress={manage} />}
    </View>} />;
}
