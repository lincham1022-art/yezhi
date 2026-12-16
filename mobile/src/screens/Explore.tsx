import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { LABELS, searchAnnouncements, useSaved } from '@/core';
import type { Category, Recommendation } from '@/core/types';
import { Heading, Page, T, s } from '@/components/Kit';
import { Failure, Opportunity } from '@/components/Opportunity';
import { useColors } from '@/theme';

export default function Explore() {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [hideExpired, hide] = useState(false);
  const [items, setItems] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  const saved = useSaved();

  useFocusEffect(useCallback(() => {
    let active = true;
    async function search() {
      try {
        const results = await searchAnnouncements(query, {
          categories: category ? [category] : undefined, hide_expired: hideExpired,
        });
        if (active) { setItems(results); setError(''); }
      } catch { if (active) setError('搜尋失敗，請再試一次。'); }
      finally { if (active) setLoading(false); }
    }
    setLoading(true);
    const timeout = setTimeout(search, attempt > 0 || !query ? 0 : 180);
    const timer = setInterval(search, 60000);
    return () => { active = false; clearTimeout(timeout); clearInterval(timer); };
  }, [query, category, hideExpired, attempt]));

  function reset() {
    setQuery('');
    setCategory(null);
    hide(false);
    retry(0);
  }
  const ids = new Set(saved.data.map(r => r.announcement.id));
  return <Page compact>
    <View style={[s.row, { flexWrap: 'wrap', justifyContent: 'space-between' }]}>
      <Heading>探索公告</Heading>
      {!!(query || category || hideExpired) && <Pressable accessibilityRole="button" onPress={reset}
        style={{ minHeight: 44, justifyContent: 'center' }}>
        <T size={13} color={c.muted}>清除篩選</T>
      </Pressable>}
    </View>
    <TextInput value={query} onChangeText={text => { setQuery(text); retry(0); }}
      accessibilityLabel="搜尋公告" placeholder="搜尋標題、摘要或標籤" returnKeyType="search"
      placeholderTextColor={c.muted} style={{ fontSize: 14, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8,
        backgroundColor: c.subtle, color: c.ink, borderRadius: 10 }} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginTop: 4 }} contentContainerStyle={{ gap: 6 }}>
      {[null, ...Object.keys(LABELS.category) as Category[]].map(key => {
        const selected = category === key;
        return <Pressable key={key ?? 'all'} accessibilityRole="button" accessibilityState={{ selected }}
          onPress={() => setCategory(key)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <View style={{ backgroundColor: selected ? c.mint : c.subtle, borderRadius: 24,
            paddingHorizontal: 12, paddingVertical: 5 }}>
            <T size={13} bold={selected} color={selected ? c.green : c.muted}>{key ? LABELS.category[key] : '全部'}</T>
          </View>
        </Pressable>;
      })}
    </ScrollView>
    <View style={[s.row, { flexWrap: 'wrap', justifyContent: 'space-between', minHeight: 44,
      borderBottomWidth: 1, borderColor: c.line }]}>
      <T size={13} color={c.muted}>{loading ? '搜尋中…' : error ? '搜尋失敗' : items.length + ' 則公告'}</T>
      <View style={[s.row, { maxWidth: '100%' }]}>
        <T size={13} color={c.muted} style={{ flexShrink: 1 }}>隱藏已截止</T>
        <Switch accessibilityLabel="隱藏已截止" value={hideExpired} onValueChange={hide}
          trackColor={{ true: c.green }} />
      </View>
    </View>
    {saved.error && <Failure message={saved.error} retry={saved.reload} />}
    {!loading && (error ? <Failure message={error} retry={() => retry(n => n + 1)} /> :
      items.length ? items.map(item => <Opportunity key={item.announcement.id}
        item={saved.loading || saved.error ? item : { ...item, saved: ids.has(item.announcement.id) }} />) :
      <T color={c.muted}>沒有符合的公告，請試試其他關鍵字或分類。</T>)}
  </Page>;
}
