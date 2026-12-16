/**
 * 暫時的啟動測試畫面（驗證專案能在 Expo Go 開啟）。
 * 負責人：Codex 可直接取代此檔（例如改成 (tabs) 首頁），不需提出變更請求。
 */
import { ScrollView, Text, View } from 'react-native';
import { MOCK_FEED, MOCK_MATCHES } from '@/mock/demo.mock';

export default function Index() {
  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 64, gap: 12 }}>
      <Text style={{ fontSize: 24, fontWeight: '700' }}>葉知（開發測試畫面）</Text>
      <Text>模擬公告 {MOCK_FEED.announcements.length} 則（全部為模擬資料）</Text>
      {MOCK_MATCHES.map((m) => {
        const a = MOCK_FEED.announcements.find((x) => x.id === m.announcement_id);
        return (
          <View key={m.announcement_id} style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12 }}>
            <Text style={{ fontWeight: '600' }}>{a?.title}</Text>
            <Text>
              {m.verdict}｜{m.countdown.label}
            </Text>
            <Text>{m.reason_summary}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}
