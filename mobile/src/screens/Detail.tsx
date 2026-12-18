import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { View } from 'react-native';
import { LABELS, markChangesSeen, useRecommendation } from '@/core';
import { Button, Note, Page, T, s } from '@/components/Kit';
import { Avatar, Author, Info, openOriginal } from '@/components/Post';
import { BackTitle } from '@/components/Settings';
import { Failure, useDeadlineRefresh } from '@/components/Opportunity';
import { Tracking } from '@/components/Tracking';
import { Advice } from '@/components/Advice';
import { useColors } from '@/theme';

function timestamp(iso: string) {
  return iso.replace('T', ' ').replace(/:\d\d(?:\.\d+)?(?=Z|[+-])/, ' ');
}

function Section({ children }: PropsWithChildren) {
  const c = useColors();
  return <View style={[s.stack, { paddingTop: 16, borderTopColor: c.line, borderTopWidth: 1 }]}>{children}</View>;
}

export default function Detail() {
  const { id, ask } = useLocalSearchParams<{ id: string; ask?: string }>();
  const result = useRecommendation(id);
  useDeadlineRefresh(result.reload);
  const [expanded, setExpanded] = useState(false);
  const [seenError, setSeenError] = useState(false);
  const item = result.data;
  const c = useColors();
  const changed = !!item?.announcement.changes.length;
  useEffect(() => {
    if (changed) markChangesSeen(id).catch(() => setSeenError(true));
  }, [id, changed]);

  const bar = <BackTitle title="公告" />;
  if (result.error || !item) return <Page detail>{bar}
    {result.error ? <Failure message={result.error} retry={result.reload} /> :
      <Note>{result.loading ? '讀取公告中…' : '找不到這則公告。'}</Note>}
  </Page>;

  const { announcement: a, match: m } = item;
  const source = a.source;
  const name = source.publisher || source.site;
  const advice = (
    <Advice key={a.id + ':' + a.revision + ':' + a.starts_at} announcement={a}
      autoPreview={ask === '1'} bookmarked={item.saved} openSource={() => openOriginal(source.url)} />
  );
  return <Page detail>
    {bar}
    <View style={s.row}>
      <Avatar name={name} />
      <View style={s.fill}>
        <Author name={name} date={source.published_at} mock={a.is_mock} />
        <T size={13} color={c.muted}>{LABELS.category[a.category]} · {source.published_at?.slice(0, 10) || '發布日未提供'}</T>
      </View>
    </View>
    <T bold size={19}>{a.title.replace(/^\[模擬\]\s*/, '')}</T>
    <Info item={item} />
    {ask === '1' && advice}
    {changed && <Note warning>重要異動　{a.changes.join('、')}</Note>}
    {seenError && <T color={c.warm}>無法標記為已讀</T>}
    <T bold size={15}>AI 摘要{a.is_mock && '（模擬）'}</T>
    {(a.ai.confidence === 'low' || !!a.ai.issues.length) &&
      <Note warning>{['AI 解析可能有誤，請以原始公告為準', ...a.ai.issues].join('\n')}</Note>}
    <T selectable size={16}>{a.summary}</T>
    {a.highlights.map((h, i) => <T key={i} color={c.muted}>•  {h}</T>)}
    <T bold>{a.deadline_at ? timestamp(a.deadline_at) + ' 截止' : '公告未列明截止時間'}</T>
    {!!a.deadline_text && <T>{a.deadline_text}</T>}
    {!!a.benefit.text && <T>{a.benefit.text}</T>}
    <Button label={expanded ? '收合原文  −' : '展開公告全文及申請資格  ＋'} onPress={() => setExpanded(!expanded)} />
    {expanded && <>
      <T bold>申請資格原文</T>
      <T selectable>{a.eligibility.source_text || '未提供資格段落'}</T>
      <T bold>公告原文</T>
      <T selectable>{a.raw_text || '未提供公告原文'}</T>
    </>}
    {ask !== '1' && advice}
    {item.saved && <Tracking key={a.id} id={a.id} />}
    <Section>
      <T bold size={17}>資格比對 · {LABELS.verdict[m.verdict]}</T>
      <Note>{m.reason_summary}</Note>
      {!!m.reasons.length && <T>推薦原因　{m.reasons.map(r => r.text).join('、')}</T>}
      {!m.checks.length && <T>沒有可自動比對的限制，請核對原文。</T>}
      {m.checks.map((check, i) => <View key={i} style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 10, gap: 4 }}>
        <View style={[s.row, { flexWrap: 'wrap', justifyContent: 'space-between' }]}>
          <T bold>{check.label}</T>
          <T bold color={check.status === 'met' ? c.green : c.dim}>{LABELS.checkStatus[check.status]}</T>
        </View>
        <T color={c.muted}>{check.detail}</T>
        {check.sensitive && <T size={13} color={c.muted}>僅在本機比對</T>}
      </View>)}
      {m.warnings.map((w, i) => <Note key={i} warning>{w}</Note>)}
    </Section>
    <Section>
      <T bold size={17}>申請與來源</T>
      {!!a.requirements.documents.length && <T>應備文件　{a.requirements.documents.join('、')}</T>}
      {!!a.contact && <T>聯絡方式　{a.contact}</T>}
      <T size={13} color={c.muted}>{source.site} · 擷取於 {timestamp(source.fetched_at)}</T>
      {a.is_mock && <T size={14} color={c.muted}>模擬網址僅供展示，沒有實際申請頁面。</T>}
      <T selectable size={13} color={c.muted}>{source.url}</T>
      <Button primary label="查看原始公告  ↗" onPress={() => openOriginal(source.url)} />
    </Section>
  </Page>;
}
