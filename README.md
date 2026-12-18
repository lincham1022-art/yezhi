最新 APK（EAS 雲端建置，2026-12-18 建置，連結 2027-01-01 前有效）：https://expo.dev/artifacts/eas/mWAOnUtjk9Gp4FiYzvxKkyMU5Aa0sKamM8cl07TdhrU.apk

# 葉知（暫定）— AI 校園機會媒合 App

大葉大學 D∞學院「我的 AI 智慧校園」創新應用競賽參賽作品。將分散在各處的獎學金、競賽、實習等公告，由 AI 集中解析成結構化資料，再於手機本機依使用者條件比對與推薦；敏感個人條件只留在手機，不送給任何 AI 或伺服器。

## 目錄
- `mobile/`：Expo（React Native + TypeScript）App
- `pipeline/`：Python 擷取與 AI 解析程式、解析 Prompt（`pipeline/prompts/`）、人工修正檔
- `feed/`：發布用的靜態 JSON（公告 `announcements.json`、追蹤單位 `units.json`）
- `.github/workflows/`：定期更新公告資料的自動流程
- `CLAUDE.md`：需求；`API_CONTRACT.md`：資料格式與函式介面；`DEVELOPMENT.md`：開發進度、完成程度與已知限制

## 完成程度與限制
各功能的「已完成／已實機驗證／未驗證／規劃中」狀態與資料品質的已知限制，以 `DEVELOPMENT.md` 為準。AI 解析結果未全數人工審核。
