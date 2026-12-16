import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { TextInput, View } from 'react-native';
import { LABELS, searchAnnouncements, useSaved } from '@/core';
import type { Category, Recommendation } from '@/core/types';
import { Button, Heading, Page, T, s } from '@/components/Kit';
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
  return <Page>
    <Heading>探索公告</Heading>
    <TextInput value={query} onChangeText={text => { setQuery(text); retry(0); }}
      accessibilityLabel="搜尋公告" placeholder="搜尋標題、摘要或標籤" returnKeyType="search"
      placeholderTextColor={c.muted} style={{ fontSize: 16, minHeight: 52, paddingHorizontal: 16,
        backgroundColor: c.paper, color: c.ink, borderWidth: 1, borderColor: c.line, borderRadius: 16 }} />
    <View style={s.wrap}>
      <Button label="全部" active={!category} onPress={() => setCategory(null)} />
      {(Object.keys(LABELS.category) as Category[]).map(key =>
        <Button key={key} label={LABELS.category[key]} active={category === key} onPress={() => setCategory(key)} />)}
    </View>
    <View style={s.row}>
      <T bold style={s.fill}>{loading ? '搜尋中…' : error ? '搜尋失敗' : items.length + ' 則公告'}</T>
      <Button label="隱藏已截止" active={hideExpired} onPress={() => hide(!hideExpired)} />
    </View>
    {!!(query || category || hideExpired) && <Button label="清除搜尋與篩選" onPress={reset} />}
    {saved.error && <Failure message={saved.error} retry={saved.reload} />}
    {!loading && (error ? <Failure message={error} retry={() => retry(n => n + 1)} /> :
      items.length ? items.map(item => <Opportunity key={item.announcement.id}
        item={saved.loading || saved.error ? item : { ...item, saved: ids.has(item.announcement.id) }} />) :
      <T color={c.muted}>沒有符合的公告，請試試其他關鍵字或分類。</T>)}
  </Page>;
}
