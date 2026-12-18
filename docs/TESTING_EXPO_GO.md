# 用 Expo Go 在 Android 手機上測試葉知

> 負責人：Claude Code。適用 Expo SDK 58。最後更新 2026-12-16。

## 一次性準備

1. **手機安裝 Expo Go**：Google Play 搜尋「Expo Go」安裝（開發者為 Expo）。
   已安裝過的請更新到最新版：舊版 Expo Go 不支援 SDK 58，開啟時會顯示「Project is incompatible」。
2. **手機與電腦連同一個 Wi-Fi**。學校 Wi-Fi 常封鎖裝置互連，建議用家裡 Wi-Fi 或手機熱點（電腦連手機熱點）。
3. 電腦已安裝 Node.js（已確認 v24.12）。

## 每次測試

1. 開啟 PowerShell，進入 App 資料夾並啟動開發伺服器：

   ```powershell
   cd D:\Programer\APP_Games\mobile
   npx expo start
   ```

   - 第一次執行時 Windows 可能跳出「Windows 安全性警訊／防火牆」詢問 Node.js 是否可以存取網路：
     勾選「私人網路」並按「允許存取」。不允許的話手機會連不上。
   - 畫面出現 QR code 與 `Metro waiting on exp://192.168.x.x:8081` 代表啟動成功。

2. 手機開啟 Expo Go → 點「Scan QR code」→ 掃描電腦畫面上的 QR code。
   第一次載入約需 10–60 秒（電腦在打包 JavaScript），之後會快很多。

3. 改了程式碼存檔後，手機會自動重新載入；若沒有，在電腦的 PowerShell 視窗按 `r`。

4. 測試完在 PowerShell 按 `Ctrl + C` 停止伺服器。

## 連不上時

| 症狀 | 處理方式 |
|---|---|
| 掃描後一直轉圈或「Could not connect to development server」 | 確認同一個 Wi-Fi；改用 `npx expo start --tunnel`（第一次會詢問是否安裝 `@expo/ngrok`，輸入 `y`） |
| 「Project is incompatible with this version of Expo Go」 | 到 Google Play 更新 Expo Go |
| 畫面紅色錯誤 | 截圖給 Claude Code；或在 PowerShell 按 `r` 重新載入 |
| 改了 `app.json`、裝了新套件後怪怪的 | `Ctrl + C` 後執行 `npx expo start --clear` |

## 建議測試清單（Demo 主線）

1. 個人中心 → 載入示範條件（資工系大三、想讀研究所、對 AI 有興趣；示範用，非真人資料）→ 回首頁。
2. 首頁應出現 3 則符合條件的真實機會與推薦原因（本競賽、SITCON 2027、原住民族文化事業基金會說明會）；已沒有模擬公告。
3. 點進公告詳情：AI 摘要、資格比對、推薦原因、原始公告連結（點了要能開啟瀏覽器）。
4. 收藏一則 → 到追蹤頁看截止倒數 → **把 Expo Go 完全關掉再開**，收藏應該還在（驗證本機儲存）。
5. 個人中心 → 清除全部資料 → 收藏與個人條件應清空。
6. 手機切換深色模式，檢查文字是否看得清楚。
7. 系統字體調大，檢查文字是否重疊。

把結果（正常／異常＋截圖）告訴 Claude Code 或寫在 DEVELOPMENT.md「已知問題」。

## 注意

- Expo Go 只用於開發測試；繳件用的 APK 之後用 EAS Build 產生（需要 Expo 帳號）。
- Expo Go 可以測試本機通知，但不支援遠端推播（本專案只用本機通知，不受影響）。
