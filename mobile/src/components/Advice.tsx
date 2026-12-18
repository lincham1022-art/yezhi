import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';
import {
  ADVICE_REMINDER, askAboutAnnouncement, getAiStatus, getProfile, LABELS, previewAdvicePayload, useAnnouncementAdvice,
} from '@/core';
import type { AiPayloadPreview, Announcement, AnnouncementAdvice } from '@/core/types';
import { useColors } from '@/theme';
import { Button, Heading, Note, Page, T, s } from './Kit';
import { PostActions } from './Post';
import { Failure } from './Opportunity';

function editNeeds() {
  router.push({ pathname: '/profile', params: { editNeeds: '1' } });
}

function Answer({ advice, openSource }: { advice: AnnouncementAdvice; openSource: () => void }) {
  const c = useColors();
  const { documents, steps, deadline_note } = advice.preparation;
  return <View style={[s.stack, { paddingTop: 12, borderTopWidth: 1, borderColor: c.line }]}>
    <T bold size={17}>AI 適合度建議 · {LABELS.adviceFit[advice.fit]}</T>
    <T color={c.muted} size={12}>本機回答 · {advice.generated_at.slice(0, 10)} · {advice.model}</T>
    {advice.stale && <Note warning>過期 · 資料已更新，建議重新詢問</Note>}
    <T>{advice.fit_reason}</T>
    <T bold>跟你目標的關聯</T>
    <T>{advice.goal_relevance || '未提供目標關聯說明'}</T>
    <T bold>要準備的文件</T>
    <T>{documents.length ? documents.map(doc => '•  ' + doc).join('\n') : '公告未列明文件，請核對原文。'}</T>
    <T bold>申請步驟</T>
    <T>{steps.length ? steps.map((step, i) => (i + 1) + '.  ' + step).join('\n') : '公告未列明步驟，請核對原文。'}</T>
    <T bold>截止提醒</T>
    <T>{deadline_note || '公告未列明截止時間，請核對原文。'}</T>
    <Note>{ADVICE_REMINDER}</Note>
    <Button label="查看原始公告  ↗" onPress={openSource} />
  </View>;
}

export function Advice({ announcement, openSource, autoPreview, bookmarked }: {
  announcement: Announcement; openSource: () => void; autoPreview: boolean;
  bookmarked: boolean;
}) {
  const { id, starts_at } = announcement;
  const c = useColors();
  const saved = useAnnouncementAdvice(id);
  const [preview, setPreview] = useState<AiPayloadPreview | null>(null);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  const focused = useRef(false);
  const blocked = !!preview?.blocked_reasons.length;

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      setPreview(null);
    };
  }, []));

  async function request(confirm: boolean) {
    if (lock.current || !focused.current || (confirm && (!preview || blocked))) return;
    lock.current = true;
    setError('');
    setProgress('正在檢查設定與送出內容…');
    try {
      const status = await getAiStatus();
      if (!focused.current) return;
      if (!status.ready) {
        setPreview(null);
        router.push('/ai');
        return;
      }
      const next = await previewAdvicePayload(id);
      if (!focused.current) return;
      if (!confirm && next.blocked_reasons.length) {
        const { interests, goals, preferences } = (await getProfile()).nonSensitive;
        if (!focused.current) return;
        if (!interests.length && !goals.length && !preferences.avoid_interview &&
            !preferences.prefer_online && preferences.team === 'any') {
          editNeeds();
          return;
        }
      }
      // 送出前再次核對，資料改變時必須重新確認。
      if (!confirm || next.blocked_reasons.length || JSON.stringify(next) !== JSON.stringify(preview)) {
        setPreview(next);
        if (confirm) setError('內容已變更，請再次核對。');
        return;
      }
      setPreview(null);
      setProgress('正在詢問 Gemini…');
      await askAboutAnnouncement(id, {
        refresh: !!saved.data,
        onProgress: ({ message }) => setProgress(message),
      });
      saved.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法取得 AI 建議，請稍後再試。');
    } finally {
      lock.current = false;
      setProgress('');
    }
  }

  // 貼文上的詢問圖示只開預覽，已存的答案直接顯示，永不自動送出。
  const handled = useRef(false);
  const startPreview = useEffectEvent(() => {
    if (handled.current || !focused.current) return;
    handled.current = true;
    if (!saved.data) void request(false);
  });
  useEffect(() => {
    if (!autoPreview || saved.loading || saved.error) return;
    const frame = requestAnimationFrame(() => startPreview());
    return () => cancelAnimationFrame(frame);
  }, [autoPreview, saved.loading, saved.error]);

  function cancel() {
    if (lock.current) return;
    setPreview(null);
    setError('');
  }

  return <View style={s.stack}>
    <PostActions id={id} title={announcement.title} url={announcement.source.url} saved={bookmarked}
      busy={saved.loading || !!saved.error || !!progress} ask={() => request(false)} />
    {saved.error && <Failure message={saved.error} retry={saved.reload} />}
    {saved.loading && !saved.data && !progress && <T color={c.muted}>讀取本機 AI 回答中…</T>}
    {saved.data && <Answer advice={saved.data} openSource={openSource} />}
    {!!error && !preview && <Note warning>{error}</Note>}
    {!!progress && !preview && <View style={s.row}>
      <ActivityIndicator />
      <T accessibilityLiveRegion="polite" style={s.fill}>{progress}</T>
    </View>}
    {saved.data && <Button disabled={!!progress || saved.loading} label="重新詢問" onPress={() => request(false)} />}
    {preview && <Modal visible animationType="slide" onRequestClose={cancel}>
      <Page detail>
        <View style={[s.row, { flexWrap: 'wrap', justifyContent: 'space-between' }]}>
          <Heading>確認送往 Gemini 的資料</Heading>
          <Button label="取消" onPress={cancel} disabled={!!progress} />
        </View>
        {blocked && <>
          {preview.blocked_reasons.map((reason, i) => <Note warning key={i}>{reason}</Note>)}
          <Button label="前往個人中心填寫興趣、目標或偏好" disabled={!!progress} onPress={() => {
            cancel();
            editNeeds();
          }} />
        </>}
        {preview.fields.map(({ label, value }, i) => <View key={i} style={{ gap: 3 }}>
          <T size={13} color={c.muted}>{label}</T>
          <T>{value}</T>
        </View>)}
        {starts_at && !preview.fields.some(field => field.value === starts_at) &&
          <View><T size={13} color={c.muted}>公告開始時間</T><T>{starts_at}</T></View>}
        <Note>{preview.notice}</Note>
        {!!error && <Note warning>{error}</Note>}
        <Button primary label={progress ? '重新核對中…' : '確認送出並詢問'} disabled={blocked || !!progress}
          onPress={() => request(true)} />
        <Button label="取消" disabled={!!progress} onPress={cancel} />
      </Page>
    </Modal>}
  </View>;
}
