import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { getImportantChanges, useProfile, useRecommendations, useUpcomingDeadlines } from '@/core';
import type { Recommendation } from '@/core/types';
import { Button, FeedLabel, Note, Page, T, s } from '@/components/Kit';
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

  const p = profile.data?.nonSensitive;
  const summary = [p?.department || p?.college, p?.grade && p.grade + ' 年級', p?.interests.slice(0, 2).join('、')].filter(Boolean).join(' · ');
  return <Page>
    <View style={s.row}>
      <View style={{ width: 24, height: 27, borderTopLeftRadius: 22, borderBottomRightRadius: 22, backgroundColor: c.green }} />
      <T bold size={26} style={s.fill}>葉知</T>
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/profile')} style={{ paddingVertical: 12 }}>
        <T color={c.green} bold>{profile.data?.updated_at ? '調整條件' : '設定條件'}  ›</T>
      </Pressable>
    </View>
    <View style={{ backgroundColor: c.hero, overflow: 'hidden', borderRadius: 24, padding: 21, gap: 7 }}>
      <View pointerEvents="none" style={{ position: 'absolute', right: -12, bottom: -15, width: 118, height: 150 }}>
        <View style={{ position: 'absolute', width: 34, height: 34, borderRadius: 20, backgroundColor: '#FFDA85', top: 16, left: 18 }} />
        {[0, 1, 2].map(i => <View key={i} style={{ position: 'absolute', backgroundColor: ['#328962','#79C98E','#C4E999'][i],
          width: 54, height: 94, borderTopLeftRadius: 54, borderBottomRightRadius: 54, right: [4,57,14][i],
          bottom: [48,-2,-22][i], transform: [{ rotate: ['5deg','-63deg','27deg'][i] }] }} />)}
      </View>
      <View style={s.wrap}>
        <T bold size={14} color="#CBF1D8">校園機會</T>
        <FeedLabel color="#CBF1D8" />
      </View>
      <T bold size={24} color="white" style={{ marginRight: 68 }}>{recommended.error ? '個人化推薦' : '為你推薦 ' + (recommended.loading && !recommended.data.length ? '…' : recommended.data.length) + ' 則'}</T>
      <T size={14} color="#E2F4E9" style={{ marginRight: 77 }}>{summary || '設定個人條件，查看資格比對結果'}</T>
    </View>
    {failed && <Failure message="重要異動讀取失敗" retry={refreshChanges} />}
    {changes.map(({ announcement: a }) => <Pressable key={a.id} accessibilityRole="button" onPress={() => openDetail(a.id)}>
      <Note warning><T size={14} bold color={c.warm}>重要異動  ›  {a.title}{'\n'}</T>{a.changes.join('、')}</Note>
    </Pressable>)}
    <View style={s.wrap}>
      <Button label="為你推薦" active={!soon} onPress={() => setSoon(false)} />
      <Button label={'近期截止 · ' + upcoming.data.length} active={soon} onPress={() => setSoon(true)} />
    </View>
    {soon && <T color={c.muted} size={14}>未來 14 天內，依截止時間排序</T>}
    {list.error ? <Failure message={list.error} retry={list.reload} /> :
      list.data.length ? list.data.map(item => <Opportunity key={item.announcement.id} item={item} />) :
      <Note>{list.loading ? '讀取中…' : soon ? '近期沒有即將截止的公告。' : '目前沒有推薦，試試調整條件或到探索查看所有公告。'}</Note>}
    <Button label="探索全部公告" onPress={() => router.navigate('/explore')} />
  </Page>;
}
