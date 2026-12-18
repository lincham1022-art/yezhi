import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Timeline } from './Timeline';
import { getImportantChanges, isProfileEmpty, useProfile, useRecommendations, useUpcomingDeadlines } from '@/core';
import type { Recommendation } from '@/core/types';
import { Heading, Note, T, s } from '@/components/Kit';
import { Failure, Opportunity, openDetail, useDeadlineRefresh } from '@/components/Opportunity';
import { useColors } from '@/theme';

function manage() {
  router.push('/units');
}

export default function Home() {
  const c = useColors();
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
    <View style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <View style={[s.row, { paddingHorizontal: 16, justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Heading>葉知</Heading>
        <Pressable accessibilityRole="button" onPress={manage} style={{ minHeight: 44, justifyContent: 'center' }}>
          <T size={14} bold color={c.green}>追蹤單位  ›</T>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: c.line }}>
        {['為你推薦', '追蹤中'].map((label, index) => {
          const active = page === index;
          return <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: active }}
            onPress={() => {
              setPage(index);
              pager.current?.scrollTo({ x: width * index, animated: true });
            }} style={{ flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingVertical: 10 }}>
            <T size={15} bold={active} color={active ? c.ink : c.muted}>{label}</T>
            {active && <View style={{ position: 'absolute', bottom: 0, width: 50, height: 3,
              borderRadius: 2, backgroundColor: c.green }} />}
          </Pressable>;
        })}
      </View>
      {width > 0 && <ScrollView key={width} horizontal pagingEnabled ref={pager} showsHorizontalScrollIndicator={false}
        directionalLockEnabled bounces={false} style={s.fill}
        onContentSizeChange={() => pager.current?.scrollTo({ x: width * page, animated: false })}
        onMomentumScrollEnd={({ nativeEvent }) => setPage(nativeEvent.contentOffset.x >= width / 2 ? 1 : 0)}>
        <View style={{ width }} accessibilityElementsHidden={page !== 0} importantForAccessibility={page ? 'no-hide-descendants' : 'auto'}>
          <Recommended />
        </View>
        <View style={{ width }} accessibilityElementsHidden={page !== 1} importantForAccessibility={page ? 'auto' : 'no-hide-descendants'}>
          <Timeline active={page === 1} manage={manage} />
        </View>
      </ScrollView>}
    </View>
  </SafeAreaView>;
}

function Recommended() {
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

  // 「符合」與「可能符合」都算適合；不要出現 0 則但下方仍有推薦的矛盾
  const fits = recommended.data.filter(item => item.match.verdict === 'eligible' || item.match.verdict === 'likely').length;
  const count = !profile.data?.updated_at ? recommended.data.length + ' 則推薦'
    : fits > 0 ? fits + ' 則可能適合你'
    : recommended.data.length > 0 ? recommended.data.length + ' 則待你確認' : '0 則適合你';
  return <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}>
    {profile.data && isProfileEmpty(profile.data) && <Pressable accessibilityRole="button" onPress={() => router.navigate('/profile')}
      style={{ minHeight: 44, justifyContent: 'center' }}>
      <T size={14} bold color={c.green}>設定你的條件，才能看到適合你的機會  ›</T>
    </Pressable>}
    <Pressable accessibilityRole="button" accessibilityState={{ selected: soon }} onPress={() => setSoon(!soon)}
      style={[s.row, { minHeight: 44, borderBottomWidth: 1, borderColor: c.line }]}>
      <T size={13} color={c.muted} style={s.fill}>
        {recommended.error || upcoming.error ? '部分公告讀取失敗' :
          recommended.loading && !recommended.data.length ? '讀取中…' :
            count + ' · ' + upcoming.data.length + ' 則於 14 天內截止'}
      </T>
      <T size={13} color={soon ? c.green : c.muted}>{soon ? '顯示全部' : '近期截止'}</T>
    </Pressable>
    {failed && <Failure message="重要異動讀取失敗" retry={refreshChanges} />}
    {changes.map(({ announcement: a }) => <Pressable key={a.id} accessibilityRole="button"
      onPress={() => openDetail(a.id)} style={{ minHeight: 44, justifyContent: 'center' }}>
      <T size={13} color={c.muted} numberOfLines={2}>
        <T size={13} bold>重要異動　</T>{a.title.replace(/^\[模擬\]\s*/, '')}{a.is_mock && ' · 模擬'} ›
      </T>
    </Pressable>)}
    {list.error ? <Failure message={list.error} retry={list.reload} /> :
      list.data.length ? list.data.map(item => <Opportunity key={item.announcement.id} item={item} />) :
      <Note>{list.loading ? '讀取中…' : soon ? '近期沒有即將截止的公告。' : profile.data?.updated_at ? '目前沒有符合條件且尚未截止的機會，到探索可以查看所有公告，或追蹤處室與系所，有新公告時才不會錯過。' : '還沒有設定條件，到個人中心填寫後會列出適合你的機會；也可以先到探索查看所有公告。'}</Note>}
    <Pressable accessibilityRole="button" onPress={() => router.navigate('/explore')} style={{ paddingVertical: 14 }}>
      <T color={c.muted} style={{ textAlign: 'center' }}>探索全部公告  ›</T>
    </Pressable>
  </ScrollView>;
}
