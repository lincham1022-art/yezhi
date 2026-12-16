/**
 * App 根版面（App 進入點）
 * 負責人：Claude Code。Codex 需要調整（例如加入主題 Provider、字型）請在 DEVELOPMENT.md「變更請求」提出。
 *
 * 路由規則：src/app/ 底下其他檔案（(tabs)/、announcement/[id].tsx 等）由 Codex 負責。
 */
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="auto" />
    </>
  );
}
