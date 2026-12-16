import { router } from 'expo-router';
import { useSaved } from '@/core';
import { Button, Heading, Page, Panel, T } from '@/components/Kit';
import { Failure, Opportunity, useDeadlineRefresh } from '@/components/Opportunity';
import { useColors } from '@/theme';

export default function Saved() {
  const c = useColors();
  const { data, error, loading, reload } = useSaved();
  useDeadlineRefresh(reload);
  return <Page>
    <Heading>我的追蹤</Heading>
    {error ? <Failure message={error} retry={reload} /> : data.length ? <>
      <T color={c.muted}>已收藏 {data.length} 則 · 依截止時間排序</T>
      {data.map(item => <Opportunity key={item.announcement.id} item={item} />)}
    </> : loading ? <T>讀取收藏中…</T> : <Panel>
      <T bold size={19}>還沒有收藏</T>
      <T color={c.muted}>點一下公告右上角的書籤，就能在這裡查看截止倒數。</T>
      <Button primary label="探索校園機會" onPress={() => router.navigate('/explore')} />
    </Panel>}
  </Page>;
}
