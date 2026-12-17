import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSaved } from '@/core';
import { Tracking } from '@/components/Tracking';
import { Button, Heading, Panel, T } from '@/components/Kit';
import { Timeline } from './Timeline';
import { Units } from './Units';
import { Failure, Opportunity, useDeadlineRefresh } from '@/components/Opportunity';
import { useColors } from '@/theme';

export default function Saved() {
  const c = useColors();
  const [tab, select] = useState('收藏');
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
    <View style={{ maxWidth: 680, width: '100%', alignSelf: 'center', paddingHorizontal: 16 }}>
      <Heading>我的追蹤</Heading>
      <View style={{ flexDirection: 'row', borderBottomColor: c.line, borderBottomWidth: 1 }}>
        {['收藏', '動態牆', '單位'].map(label => <Pressable key={label} accessibilityRole="tab"
          accessibilityState={{ selected: label === tab }} onPress={() => select(label)}
          style={{ flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 2,
            borderBottomColor: label === tab ? c.green : 'transparent' }}>
          <T bold={label === tab} color={label === tab ? c.green : c.muted}>{label}</T>
        </Pressable>)}
      </View>
    </View>
    {tab === '收藏' ? <Bookmarks /> : tab === '動態牆' ? <Timeline manage={() => select('單位')} /> : <Units />}
  </SafeAreaView>;
}

function Bookmarks() {
  const c = useColors();
  const { data, error, loading, reload } = useSaved();
  useDeadlineRefresh(reload);
  return <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
    contentContainerStyle={{ padding: 16, paddingBottom: 32, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
    {error ? <Failure message={error} retry={reload} /> : data.length ? <>
      <T size={13} style={{ paddingBottom: 8 }} color={c.muted}>已收藏 {data.length} 則 · 依截止時間排序</T>
      {data.map(item => <Opportunity key={item.announcement.id} item={item}>
        <Tracking id={item.announcement.id} />
      </Opportunity>)}
    </> : loading ? <T>讀取收藏中…</T> : <Panel>
      <T bold size={17}>還沒有收藏</T>
      <T color={c.muted}>點一下公告右上角的書籤，就能在這裡查看截止倒數。</T>
      <Button primary label="探索校園機會" onPress={() => router.navigate('/explore')} />
    </Panel>}
  </ScrollView>;
}
