# AGENTS.md（給 Codex）

開工前請依序閱讀：

1. `CLAUDE.md` — 需求來源（產品、隱私規則、分工）。
2. `API_CONTRACT.md` — 資料格式、函式介面、**每個資料夾的負責人**。
3. `DEVELOPMENT.md` — 目前進度、已知問題、變更請求區。
4. `mobile/AGENTS.md` — Expo SDK 58 開發守則（不要憑記憶寫 Expo API）。

重點：

- Codex 負責：`mobile/src/screens/`、`mobile/src/components/`、`mobile/src/theme/`、
  `mobile/assets/ui/`、`mobile/src/app/` 中 `_layout.tsx`（根）以外的路由檔。
- UI 只能從 `@/core` 匯入函式與 hooks、從 `@/core/types` 匯入型別（唯讀函式已可用，資料為真實公告，已沒有模擬公告）。
  示範條件（非真人資料）用 `loadDemoProfile()` 載入，畫面上叫「載入示範條件」；各函式實作狀態見 API_CONTRACT.md §5。
- 不修改 `mobile/src/core/`、`mobile/src/mock/`、`pipeline/`、`feed/`、`package.json`、`app.json`、`tsconfig.json`。
  需要新套件或改共用檔，寫在 DEVELOPMENT.md「變更請求」。
- `design/` 是舊版參考（v0.1），不屬於正式專案。
- 模擬資料必須在畫面上標示「模擬」；不得把未完成的功能做成看似已完成。
- 完成畫面後執行 `cd mobile && npx tsc --noEmit`，並在 DEVELOPMENT.md「Codex 進度」記錄。
