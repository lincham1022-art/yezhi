import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, TextInput, View } from 'react-native';
import {
  analyzeNeeds, clearAiFilters, DEFAULT_AI_MODEL, deleteApiKey, getAiSettings, hasApiKey,
  LABELS, previewAiPayload, saveAiSettings, setApiKey, useProfile,
} from '@/core';
import type { AiPayloadPreview, AiSettings } from '@/core/types';
import { BackTitle, SettingSwitch } from '@/components/Settings';
import { Button, Note, Page, T, s } from '@/components/Kit';
import { useColors } from '@/theme';

export default function AiSettingsScreen() {
  const c = useColors();
  const profile = useProfile();
  const filters = profile.data?.aiFilters;
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [model, setModel] = useState('');
  const [configured, setConfigured] = useState(false);
  const [secret, setSecret] = useState('');
  const [preview, setPreview] = useState<AiPayloadPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [failed, setFailed] = useState(false);
  const focused = useRef(false);
  const pending = useRef(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    focused.current = true;
    Promise.all([getAiSettings(), hasApiKey()]).then(([current, present]) => {
      if (!active) return;
      setSettings(current);
      setModel(current.model === DEFAULT_AI_MODEL ? '' : current.model);
      setConfigured(present);
      setFailed(false);
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      focused.current = false;
      setSecret('');
      setPreview(null);
    };
  }, []));

  async function run(action: () => Promise<void>, safeMessage?: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try { await action(); }
    catch (e) {
      if (focused.current) Alert.alert('操作失敗', safeMessage ?? (e instanceof Error ? e.message : '請稍後再試。'));
    } finally {
      pending.current = false;
      setProgress('');
      setBusy(false);
    }
  }

  async function save(next: AiSettings) {
    await saveAiSettings(next);
    const current = await getAiSettings();
    setSettings(current);
    setModel(current.model === DEFAULT_AI_MODEL ? '' : current.model);
  }

  const modelChanged = (model.trim() || DEFAULT_AI_MODEL) !== (settings?.model || DEFAULT_AI_MODEL);
  const ready = settings?.enabled && configured && !secret && !modelChanged;
  if (preview) {
    const blocked = preview.blocked_reasons.length > 0 || !preview.fields.length;
    async function confirm() {
      if (blocked || !ready || !focused.current) return;
      const current = await previewAiPayload();
      if (!focused.current) return;
      if (current.blocked_reasons.length || JSON.stringify(current) !== JSON.stringify(preview)) {
        setPreview(current);
        Alert.alert('需求已更新', '請重新核對送出內容。');
        return;
      }
      setProgress('正在分析需求…');
      await analyzeNeeds({ onProgress: ({ message }) => setProgress(message) });
      setPreview(null);
      if (focused.current) Alert.alert('分析完成', '篩選條件已儲存在這支手機。');
    }
    return <Page key="preview" detail>
      <T bold size={19}>確認送往 Gemini 的資料</T>
      {preview.fields.map(({ label, value }, index) => <View key={index}>
        <T color={c.muted} size={13}>{label}</T><T>{value}</T>
      </View>)}
      <Note>{preview.notice}</Note>
      {!preview.fields.length && <Note warning>請先在個人中心填寫一般條件。</Note>}
      {preview.blocked_reasons.map(reason => <Note warning key={reason}>{reason}</Note>)}
      {busy && <View style={s.row}>
        <ActivityIndicator />
        <T accessibilityLiveRegion="polite" style={s.fill}>{progress || '正在核對送出內容…'}</T>
      </View>}
      <Button primary label="確認送出並分析" disabled={blocked || busy || !ready} onPress={() => run(confirm)} />
      <Button label="取消，回到設定" disabled={busy} onPress={() => setPreview(null)} />
    </Page>;
  }

  const input = { color: c.ink, backgroundColor: c.subtle, minHeight: 46, padding: 10, borderRadius: 8 };
  return <Page key="settings" detail>
    <BackTitle title="AI 設定" />
    {failed ? <Note warning>無法讀取設定，請返回後重試。</Note> : !settings ? <ActivityIndicator /> : <>
      <SettingSwitch label="啟用 Gemini 需求分析" value={settings.enabled} disabled={busy}
        change={enabled => run(() => save({ ...settings, enabled }))} />
      <T color={c.muted}>只有確認送出後才會連線分析。免費方案的輸入可能用於模型改進或人工審查。</T>
      <T bold>Gemini API key · {configured ? '已設定' : '未設定'}</T>
      <TextInput secureTextEntry autoComplete="off" importantForAutofill="no" autoCorrect={false}
        autoCapitalize="none" editable={!busy} accessibilityLabel="新的 Gemini API key" value={secret}
        onChangeText={setSecret} style={input} placeholderTextColor={c.muted}
        placeholder={configured ? '貼上新 key 以更換' : '貼上 API key'} />
      <View style={s.wrap}>
        <Button disabled={busy || !secret.trim()} label={configured ? '更換 key' : '儲存 key'} onPress={() => run(async () => {
          setSecret('');
          await setApiKey(secret);
          setConfigured(await hasApiKey());
        }, '無法儲存 API key，請檢查格式後重試。')} />
        {configured && <Button disabled={busy} label="刪除 key" onPress={() => Alert.alert('刪除這支手機的 API key？', '已分析的篩選條件會保留。', [
          { text: '取消', style: 'cancel' },
          { text: '刪除', style: 'destructive', onPress: () => run(async () => {
            await deleteApiKey();
            setConfigured(false);
            setSecret('');
          }, '無法刪除 key，請稍後再試。') },
        ])} />}
      </View>
      <T bold>模型（留白使用預設值）</T>
      <TextInput accessibilityLabel="Gemini 模型" autoCapitalize="none" autoCorrect={false} editable={!busy}
        style={input} value={model} onChangeText={setModel} placeholder={DEFAULT_AI_MODEL} placeholderTextColor={c.muted} />
      {modelChanged && <Button label="儲存模型" disabled={busy}
        onPress={() => run(() => save({ ...settings, model }))} />}
      <T size={13} color={c.muted}>先啟用分析並儲存 key 和模型。下一步會列出一般條件，供你確認。</T>
      <Button primary disabled={busy || !ready} label="分析我的需求" onPress={() => run(async () => {
        const next = await previewAiPayload();
        if (focused.current) setPreview(next);
      })} />
      {profile.error && <Note warning>{profile.error}</Note>}
      {filters && <>
        <T bold size={16}>本機篩選條件</T>
        {filters.stale && <Note warning>一般條件已變更，建議重新分析。</Note>}
        <T>{filters.explanation}</T>
        <T color={c.muted}>{[...filters.interest_tags, ...filters.boost_categories.map(k => LABELS.category[k]), ...filters.keywords].join('、')}</T>
        <Button label="清除 AI 篩選條件" disabled={busy} onPress={() => run(clearAiFilters)} />
      </>}
    </>}
  </Page>;
}
