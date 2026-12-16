/**
 * 暫時的功能驗證畫面（驗證 @/core 在手機上可運作）。
 * 負責人：Codex 可直接取代此檔（例如改成 (tabs) 首頁），不需提出變更請求。
 */
import { Button, ScrollView, Text, View } from 'react-native';
import { LABELS, clearAllData, loadDemoProfile, toggleSaved, useFeedInfo, useProfile, useRecommendations } from '@/core';

export default function Index() {
  const feed = useFeedInfo();
  const profile = useProfile();
  const recs = useRecommendations({ includeIneligible: true, includeExpired: true });
  const ns = profile.data?.nonSensitive;

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 60, gap: 10 }}>
      <Text style={{ fontSize: 22, fontWeight: '700' }}>葉知（功能驗證畫面）</Text>
      <Text>
        公告 {feed.data?.total ?? '…'} 則（其中模擬 {feed.data?.mock_count ?? '…'} 則）｜來源 {feed.data?.source}
      </Text>
      <Text>
        目前條件：{profile.data?.updated_at ? `${ns?.department ?? '未填科系'} ${ns?.grade ?? '?'} 年級` : '尚未設定'}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button title="載入 Demo 人物（模擬）" onPress={() => loadDemoProfile()} />
        <Button title="清除全部資料" color="#b00" onPress={() => clearAllData()} />
      </View>
      {recs.data.map(({ announcement: a, match: m, saved }) => (
        <View key={a.id} style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, gap: 4 }}>
          <Text style={{ fontWeight: '600' }}>
            {a.is_mock ? '【模擬】' : ''}
            {a.title}
          </Text>
          <Text>
            {LABELS.verdict[m.verdict]}｜{m.score} 分｜{m.countdown.label}
          </Text>
          <Text>{m.reason_summary}</Text>
          {m.warnings.map((w) => (
            <Text key={w} style={{ color: '#a60' }}>
              ⚠ {w}
            </Text>
          ))}
          <Button title={saved ? '★ 已收藏' : '☆ 收藏'} onPress={() => toggleSaved(a.id)} />
        </View>
      ))}
    </ScrollView>
  );
}
