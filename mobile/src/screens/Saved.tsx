import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { getUnitFeed, getUnits, isSaved, useSaved } from '@/core';
import type { UnitFeedItem } from '@/core/types';
import { Tracking } from '@/components/Tracking';
import { Button, Heading, Page, T, s } from '@/components/Kit';
import { UnitPostRow } from './Timeline';
import { Failure, Opportunity, useDeadlineRefresh } from '@/components/Opportunity';
import { useColors } from '@/theme';

export default function Saved() {
  const c = useColors();
  const { data, error, loading, reload } = useSaved();
  const [general, setGeneral] = useState<UnitFeedItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  useDeadlineRefresh(reload);

  // useSaved 只回傳機會。一般公告按單位查詢，取消追蹤後仍可取回收藏。
  useFocusEffect(useCallback(() => {
    if (loading || error) return;
    let active = true;
    async function read() {
      const feeds = await Promise.all(getUnits().map(unit => getUnitFeed({ unit_id: unit.id })));
      const opportunities = new Set(data.map(row => row.announcement.id));
      const posts = new Map<string, UnitFeedItem>();
      for (const row of feeds.flat()) {
        if (!row.recommendation && !opportunities.has(row.post.id)) posts.set(row.post.id, row);
      }
      const rows = Array.from(posts.values());
      const saved = await Promise.all(rows.map(row => isSaved(row.post.id)));
      if (active) {
        setGeneral(rows.filter((_, i) => saved[i]).sort((a, b) => b.post.published_at.localeCompare(a.post.published_at)));
        setFailed(false);
      }
    }
    read().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [data, loading, error]));

  return <Page compact>
    <Heading>收藏</Heading>
    {error && <Failure message={error} retry={reload} />}
    {failed && <Failure message="無法讀取一般公告收藏" retry={reload} />}
    {!!data.length && <T size={13} color={c.muted}>機會 · 依截止時間排序</T>}
    {data.map(item => <Opportunity key={item.announcement.id} item={item}>
      <Tracking id={item.announcement.id} />
    </Opportunity>)}
    {!!general?.length && <T style={{ marginTop: 14 }} size={13} color={c.muted}>一般公告 · 依發布日期排序</T>}
    {general?.map(item => <UnitPostRow key={item.post.id} item={item} />)}
    {!error && !failed && !data.length && !general?.length &&
      (loading || !general ? <T>讀取收藏中…</T> : <View style={[s.stack, { paddingVertical: 24 }]}>
        <T bold size={17}>還沒有收藏</T>
        <T color={c.muted}>點貼文下方的書籤，就能在這裡找到公告。</T>
        <Button primary label="探索校園機會" onPress={() => router.navigate('/explore')} />
      </View>)}
  </Page>;
}
