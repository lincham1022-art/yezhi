import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { getImportantChanges, isProfileEmpty, useProfile, useRecommendations, useUpcomingDeadlines } from '@/core';
import type { Recommendation } from '@/core/types';
import { Heading, Note, Page, T, s } from '@/components/Kit';
import { Failure, Opportunity, openDetail, useDeadlineRefresh } from '@/components/Opportunity';
import { useColors } from '@/theme';

export default function Home() {
  const c = useColors();
  const profile = useProfile();
  const recommended = useRecommendations();
  const upcoming = useUpcomingDeadlines();
  const [soon, setSoon] = useState(false);
  const [changes, setChanges] = useState<Recommendation[]>([]);
  const [failed, setFailed] = useState(false);
  const list = soon ? upcoming : recommended;
  const refreshRecommendations = recommended.reload;
  const refreshDeadlines = upcoming.reload;
  useDeadlineRefresh(useCallback(() => {
    refreshRecommendations();
    refreshDeadlines();
  }, [refreshRecommendations, refreshDeadlines]));

  const refreshChanges = useCallback(() => {
    let active = true;
    getImportantChanges().then(value => {
      if (active) { setChanges(value); setFailed(false); }
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  useFocusEffect(refreshChanges);

  const eligible = recommended.data.filter(item => item.match.verdict === 'eligible').length;
  const count = profile.data?.updated_at ? eligible + ' 則符合你的條件' : recommended.data.length + ' 則推薦';
  return <Page compact>
    <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
      <Heading>葉知</Heading>
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/profile')}
        style={{ minHeight: 44, justifyContent: 'center' }}>
        <T size={13} color={c.muted}>{profile.data?.updated_at ? '調整條件' : '設定條件'}  ›</T>
      </Pressable>
    </View>
    {profile.data && isProfileEmpty(profile.data) && <Pressable accessibilityRole="button" onPress={() => router.navigate('/profile')}
      style={{ minHeight: 44, justifyContent: 'center' }}>
      <T size={14} bold color={c.green}>設定你的條件，才能看到適合你的機會  ›</T>
    </Pressable>}
    <T size={13} color={c.muted} style={{ marginBottom: 4 }}>
      {recommended.error || upcoming.error ? '部分公告讀取失敗' :
        recommended.loading && !recommended.data.length ? '讀取中…' :
          count + ' · ' + upcoming.data.length + ' 則於 14 天內截止'}
    </T>
    {failed && <Failure message="重要異動讀取失敗" retry={refreshChanges} />}
    {changes.map(({ announcement: a }) => <Pressable key={a.id} accessibilityRole="button"
      onPress={() => openDetail(a.id)} style={{ minHeight: 44, justifyContent: 'center' }}>
      <T size={13} color={c.muted} numberOfLines={2}>
        <T size={13} bold>重要異動　</T>{a.title.replace(/^\[模擬\]\s*/, '')}{a.is_mock && ' · 模擬'} ›
      </T>
    </Pressable>)}
    <View style={{ flexDirection: 'row', borderBottomColor: c.line, borderBottomWidth: 1 }}>
      {[false, true].map(deadlines => {
        const selected = deadlines === soon;
        const label = deadlines ? '近期截止' : '為你推薦';
        return <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected }}
          onPress={() => setSoon(deadlines)} style={{ flex: 1, minHeight: 44, paddingVertical: 8,
            justifyContent: 'center', alignItems: 'center', borderBottomWidth: 2,
            borderBottomColor: selected ? c.green : 'transparent' }}>
          <T size={14} bold={selected} color={selected ? c.green : c.muted}>{label}</T>
        </Pressable>;
      })}
    </View>
    {list.error ? <Failure message={list.error} retry={list.reload} /> :
      list.data.length ? list.data.map(item => <Opportunity key={item.announcement.id} item={item} />) :
      <Note>{list.loading ? '讀取中…' : soon ? '近期沒有即將截止的公告。' : profile.data?.updated_at ? '目前沒有符合條件且尚未截止的機會，到探索可以查看所有公告，或追蹤處室與系所，有新公告時才不會錯過。' : '還沒有設定條件，到個人中心填寫後會列出適合你的機會；也可以先到探索查看所有公告。'}</Note>}
    <Pressable accessibilityRole="button" onPress={() => router.navigate('/explore')} style={{ paddingVertical: 14 }}>
      <T color={c.muted} style={{ textAlign: 'center' }}>探索全部公告  ›</T>
    </Pressable>
  </Page>;
}
