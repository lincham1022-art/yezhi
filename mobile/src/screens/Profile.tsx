import { useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { clearAllData, getOptions, LABELS, loadDemoProfile, saveNonSensitiveProfile, saveSensitiveProfile, useProfile } from '@/core';
import type { NonSensitiveProfile, SensitiveProfile } from '@/core/types';
import { Button, Note, Page, Panel, T, s } from '@/components/Kit';
import { Failure } from '@/components/Opportunity';
import { useColors } from '@/theme';

function keys<K extends string>(labels: Record<K, string>) {
  return Object.keys(labels) as K[];
}

function toggle<K>(values: K[], value: K) {
  return values.includes(value) ? values.filter(v => v !== value) : [...values, value];
}

function Field({ label, value, change, numeric }: {
  label: string; value: string; change: (value: string) => void; numeric?: boolean;
}) {
  const c = useColors();
  return <View style={{ gap: 6 }}>
    <T bold>{label}</T>
    <TextInput accessibilityLabel={label} value={value} onChangeText={change} autoCorrect={false}
      keyboardType={numeric ? 'decimal-pad' : 'default'} placeholder="選填" placeholderTextColor={c.muted}
      style={{ color: c.ink, backgroundColor: c.bg, padding: 12, borderRadius: 12, minHeight: 48, fontSize: 16 }} />
  </View>;
}

function General({ initial, save, needsOnly = false }: {
  initial: NonSensitiveProfile; save: (p: NonSensitiveProfile) => void; needsOnly?: boolean;
}) {
  const [p, set] = useState(initial);
  const [grade, setGrade] = useState(initial.grade?.toString() ?? '');
  const opts = getOptions();
  const prefs = p.preferences;
  const invalid = needsOnly
    ? !p.interests.length && !p.goals.length && !prefs.avoid_interview && !prefs.prefer_online && prefs.team === 'any'
    : grade !== '' && !/^[1-9]\d?$/.test(grade);
  return <Panel>
    {!needsOnly && <>
    <Field label="學院" value={p.college ?? ''} change={college => set({ ...p, college })} />
    <View style={s.wrap}>{opts.colleges.map(college =>
      <Button key={college} label={college} active={college === p.college} onPress={() => set({ ...p, college })} />)}</View>
    <Field label="科系全名" value={p.department ?? ''} change={department => set({ ...p, department })} />
    <View style={s.wrap}>{opts.departments.filter(d => !d.college || !p.college || d.college === p.college).map(d =>
      <Button key={d.name} label={d.name} active={d.name === p.department}
        onPress={() => set({ ...p, department: d.name, college: d.college ?? p.college })} />)}</View>
    <T bold>學制</T>
    <View style={s.wrap}>{keys(LABELS.degree).map(degree =>
      <Button key={degree} label={LABELS.degree[degree]} active={p.degree === degree}
        onPress={() => set({ ...p, degree: p.degree === degree ? null : degree })} />)}</View>
    <Field label="年級" numeric value={grade} change={setGrade} />
    {invalid && <Note warning>請輸入一至兩位正整數或留空。</Note>}
    </>}
    <T bold>興趣（可複選）</T>
    <View style={s.wrap}>{[...new Set([...opts.interests, ...p.interests])].map(tag =>
      <Button key={tag} label={tag} active={p.interests.includes(tag)}
        onPress={() => set({ ...p, interests: toggle(p.interests, tag) })} />)}</View>
    <T bold>目標（可複選）</T>
    <View style={s.wrap}>{keys(LABELS.goal).map(goal =>
      <Button key={goal} label={LABELS.goal[goal]} active={p.goals.includes(goal)}
        onPress={() => set({ ...p, goals: toggle(p.goals, goal) })} />)}</View>
    <T bold>活動偏好</T>
    <View style={s.wrap}>
      <Button label="不想面試" active={prefs.avoid_interview}
        onPress={() => set({ ...p, preferences: { ...prefs, avoid_interview: !prefs.avoid_interview } })} />
      <Button label="偏好線上" active={prefs.prefer_online}
        onPress={() => set({ ...p, preferences: { ...prefs, prefer_online: !prefs.prefer_online } })} />
    </View>
    <View style={s.wrap}>{([['any', '不限'], ['solo', '個人'], ['team', '組隊']] as const).map(([team, label]) =>
      <Button key={team} label={label} active={prefs.team === team}
        onPress={() => set({ ...p, preferences: { ...prefs, team } })} />)}</View>
    {!needsOnly && <>
      <Field label="AI 需求描述（選填）" value={p.free_text} change={free_text => set({ ...p, free_text })} />
      <T size={13}>只填興趣與目標。請勿填寫姓名、學號、成績、身分、家庭狀況或申請紀錄。</T>
    </>}
    <Button primary disabled={invalid} label={needsOnly ? '儲存需求' : '儲存一般條件'} onPress={() => save(needsOnly ? p : {
      ...p, college: p.college?.trim() || null, department: p.department?.trim() || null, grade: grade ? Number(grade) : null,
    })} />
  </Panel>;
}

function Conditions<K extends string>({ title, labels, values, change }: {
  title: string; labels: Record<K, string>; values: K[] | null; change: (v: K[] | null) => void;
}) {
  return <>
    <T bold>{title}（可複選）</T>
    <View style={s.wrap}>
      <Button label="未填寫" active={values === null} onPress={() => change(null)} />
      <Button label="皆不具備" active={values?.length === 0} onPress={() => change([])} />
      {keys(labels).map(k => <Button key={k} label={labels[k]} active={!!values?.includes(k)}
        onPress={() => change(toggle(values ?? [], k))} />)}
    </View>
  </>;
}

function Sensitive({ initial, save }: { initial: SensitiveProfile; save: (p: SensitiveProfile) => void }) {
  const [p, set] = useState(initial);
  const [score, setScore] = useState(initial.avg_score?.toString() ?? '');
  const invalid = !!score && (!/^\d+(\.\d+)?$/.test(score) || Number(score) > 100);
  return <Panel>
    <Note>只存在本機、不會送出。所有欄位都可留空。</Note>
    <Field numeric label="上學期平均成績（0–100）" value={score} change={setScore} />
    {invalid && <Note warning>請輸入 0 至 100 的分數或留空。</Note>}
    <Conditions title="家庭經濟狀況" labels={LABELS.economicStatus} values={p.economic_status}
      change={economic_status => set({ ...p, economic_status })} />
    <Conditions title="特殊身分" labels={LABELS.identity} values={p.identities}
      change={identities => set({ ...p, identities })} />
    <Field label="姓名" value={p.name ?? ''} change={name => set({ ...p, name })} />
    <Field label="學號" value={p.student_id ?? ''} change={student_id => set({ ...p, student_id })} />
    <Button primary disabled={invalid} label="只儲存在本機" onPress={() => save({
      ...p, name: p.name?.trim() || null, student_id: p.student_id?.trim() || null, avg_score: score ? Number(score) : null,
    })} />
  </Panel>;
}

export default function ProfileScreen() {
  const c = useColors();
  const { data, error, reload } = useProfile();
  const { editNeeds } = useLocalSearchParams<{ editNeeds?: string }>();
  const [selected, edit] = useState<'general' | 'sensitive' | null>(null);
  const editor = editNeeds === '1' ? 'general' : selected;
  function closeEditor() {
    if (editNeeds === '1') {
      router.setParams({ editNeeds: undefined });
      if (router.canGoBack()) router.back();
    } else edit(null);
  }
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  if (error) return <Page><Failure message={error} retry={reload} /></Page>;
  if (!data) return <Page><T>讀取中…</T></Page>;
  const p = data.nonSensitive;
  async function apply(action: () => Promise<void>, message: string) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      closeEditor();
      setNotice(message);
    } catch { Alert.alert('操作失敗', '請稍後再試。'); }
    finally { setBusy(false); }
  }
  if (editor) return <Page key={editor}>
    <T bold size={20}>{editor === 'general' ? '一般條件' : '敏感條件'}</T>
    {editNeeds === '1' && <Note>請至少選一項興趣、目標或活動偏好。儲存後回到公告，再按「問 AI」確認送出內容。</Note>}
    {editor === 'general'
      ? <General initial={p} needsOnly={editNeeds === '1'} save={v => apply(() => saveNonSensitiveProfile(v), '已儲存一般條件。')} />
      : <Sensitive initial={data.sensitive} save={v => apply(() => saveSensitiveProfile(v), '敏感條件已儲存在本機。')} />}
    <Button disabled={busy} label="取消編輯" onPress={closeEditor} />
  </Page>;
  return <Page key="overview">
    <T bold size={20}>個人中心</T>
    {!!notice && <Note>{notice}</Note>}
    <Panel>
      <T bold size={17}>一般條件</T>
      <T>{[p.college, p.department, p.degree && LABELS.degree[p.degree], p.grade && p.grade + ' 年級'].filter(Boolean).join(' · ') || '尚未填寫學籍'}</T>
      <T color={c.muted}>{[...p.interests, ...p.goals.map(g => LABELS.goal[g])].join('、') || '選擇興趣與目標，讓推薦更貼近你的需求。'}</T>
      <Button primary label="編輯一般條件" onPress={() => edit('general')} />
      <Button label="回首頁看推薦" onPress={() => router.navigate('/')} />
    </Panel>
    <Panel>
      <T bold size={17}>敏感條件</T>
      <T color={c.muted}>只存在本機、不會送出</T>
      <T color={c.muted}>成績、經濟狀況、特殊身分、姓名與學號</T>
      <Button label="編輯敏感條件" onPress={() => edit('sensitive')} />
    </Panel>
    <Panel>
      <T bold size={17}>AI 設定</T>
      <T color={c.muted}>選用自己的 Gemini API key 分析一般條件。送出前可逐項確認。</T>
      <Button label="AI 設定與需求分析" onPress={() => router.push('/ai')} />
    </Panel>
    <Panel>
      <T bold size={17}>示範與隱私管理</T>
      <T>示範條件：資工系大三、對 AI 有興趣、目標是升學、平均 85 分。這是示範用的條件，不是真人資料，用來快速看到推薦效果（例如錄製展示）。</T>
      <Button disabled={busy} label="載入示範條件" onPress={() => Alert.alert('載入示範條件？',
        '這是示範用的條件，不是真人資料。將覆寫本機的一般與敏感條件（包含示範成績 85 分）。', [
          { text: '取消', style: 'cancel' }, { text: '確認覆寫', onPress: () => apply(loadDemoProfile, '已載入示範條件，可回首頁查看推薦。') },
        ])} />
      <Button disabled={busy} label="清除全部本機資料" onPress={() => Alert.alert('確定清除全部本機資料？',
        '個人條件、收藏、設定與快取將被移除，無法復原。', [
          { text: '取消', style: 'cancel' }, { text: '清除', style: 'destructive', onPress: () => apply(clearAllData, '已清除本機資料。') },
        ])} />
    </Panel>
  </Page>;
}
