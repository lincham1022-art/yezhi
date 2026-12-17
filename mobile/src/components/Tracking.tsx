import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { LABELS, updateTracking, useTracking } from '@/core';
import type { TrackingItem, TrackingStatus } from '@/core/types';
import { useColors } from '@/theme';
import { Button, Note, T, s } from './Kit';
import { Failure } from './Opportunity';

export function Tracking({ id }: { id: string }) {
  const { data, loading, error, reload } = useTracking(id);
  const [editing, setEditing] = useState(false);
  const c = useColors();
  if (error) return <Failure message={error} retry={reload} />;
  if (data && data.announcement_id !== id) return null;
  if (editing) return <Editor id={id} item={data} close={() => setEditing(false)} />;
  if (!data && loading) return null;
  return <Pressable accessibilityRole="button" onPress={() => setEditing(true)}
    style={[s.row, { minHeight: 44, flexWrap: 'wrap', justifyContent: 'space-between' }]}>
    <T size={13}>申請進度 · {LABELS.trackingStatus[data?.status ?? 'saved']}</T>
    <T size={13} color={c.muted}>{data?.note ? '編輯備註' : '新增備註'}  ›</T>
  </Pressable>;
}

function Editor({ id, item, close }: { id: string; item: TrackingItem | null; close: () => void }) {
  const c = useColors();
  const [status, select] = useState<TrackingStatus>(item?.status ?? 'saved');
  const [note, change] = useState(item?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await updateTracking(id, { status, note });
      close();
    } catch {
      setError(true);
      setBusy(false);
    }
  }
  return <View style={[s.stack, { paddingVertical: 10 }]}>
    <T bold>申請進度與備註</T>
    <View style={s.wrap}>
      {(Object.keys(LABELS.trackingStatus) as TrackingStatus[]).map(key =>
        <Button key={key} disabled={busy} label={LABELS.trackingStatus[key]} active={key === status} onPress={() => select(key)} />)}
    </View>
    <TextInput multiline accessibilityLabel="申請備註" autoCorrect={false} editable={!busy}
      value={note} onChangeText={change} placeholder="例如：週五前向系辦申請成績單" placeholderTextColor={c.muted}
      style={{ padding: 10, minHeight: 84, textAlignVertical: 'top', color: c.ink, backgroundColor: c.subtle, borderRadius: 8 }} />
    <T size={12} color={c.muted}>只存在這支手機。取消收藏會刪除進度和備註。</T>
    {error && <Note warning>儲存失敗，請確認仍在收藏中後重試。</Note>}
    <View style={s.wrap}>
      <Button primary disabled={busy} label={busy ? '儲存中…' : '儲存進度與備註'} onPress={save} />
      <Button disabled={busy} label="取消" onPress={close} />
    </View>
  </View>;
}
