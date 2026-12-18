import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { markUnitPostsSeen, useUnitFeed } from '@/core';
import type { UnitFeedItem } from '@/core/types';
import { Button, Note, T, s } from '@/components/Kit';
import { Failure } from '@/components/Opportunity';
import { Post } from '@/components/Post';
import { useColors } from '@/theme';

export function UnitPostRow({ item }: { item: UnitFeedItem }) {
  const c = useColors();
  const { post, unit, recommendation } = item;
  return <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
    <Post name={unit.name} date={post.published_at} fresh={item.is_new} title={post.title}
      url={post.url} id={recommendation?.announcement.id ?? post.id} item={recommendation ?? undefined} />
  </View>;
}

export function Timeline({ id, header, manage, active = true }: { id?: string; active?: boolean; header?: ReactElement; manage?: () => void }) {
  const feed = useUnitFeed(id ? { unit_id: id } : undefined);
  const [seenError, setSeenError] = useState(false);
  const hasNew = feed.data.some(item => item.is_new);
  useFocusEffect(useCallback(() => {
    if (!active || !hasNew) return;
    // 短暫顯示「新」，快速離開時也記錄本次已讀。
    let started = false;
    function mark() {
      if (started) return;
      started = true;
      markUnitPostsSeen(id).then(() => setSeenError(false)).catch(() => setSeenError(true));
    }
    const timer = setTimeout(mark, 1800);
    return () => { clearTimeout(timer); mark(); };
  }, [id, hasNew, active]));

  return <FlatList data={feed.data} keyExtractor={item => item.post.id}
    renderItem={({ item }) => <UnitPostRow item={item} />}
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
