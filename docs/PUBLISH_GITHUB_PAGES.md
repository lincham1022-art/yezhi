# 用 GitHub Pages 發布公告資料（待辦 #7）

> 負責人：Claude Code。目的：讓 App 啟動時下載最新的 `announcements.json`、`units.json`，並由 GitHub Actions 定時擷取、解析、發布。
> 發布的都是公開公告的整理結果，**不含任何個人資料或 API key**。

## 一次性設定（約 10 分鐘，由你操作）

1. **建立 repo**：登入 GitHub → 右上角 `+` → New repository。
   - 名稱例如 `yezhi`；**選 Public**（免費帳號的 GitHub Pages 需要公開 repo）；不要勾選 README、.gitignore、license（本機已有）。
   - 公開後，所有已 commit 的檔案任何人都看得到（程式碼、`CLAUDE.md`、公告資料）。`.env` 已被 `.gitignore` 排除、從未 commit，API key 不會外洩；`design/` 也被排除。
2. **推上去**（PowerShell，在專案根目錄；`<帳號>` 換成你的 GitHub 帳號）：

   ```powershell
   cd D:\Programer\APP_Games
   ```
   ```powershell
   git remote add origin https://github.com/<帳號>/yezhi.git
   ```
   ```powershell
   git push -u origin main
   ```
   第一次推送會跳出瀏覽器登入視窗，登入並允許即可。注意：commit 紀錄裡有你設定的 git 作者名稱與 email，推上公開 repo 後別人看得到；
   不想公開 email，可到 GitHub Settings → Emails 勾選「Keep my email addresses private」。
3. **放 Gemini key（只放在 GitHub，不寫進程式碼）**：repo → Settings → Secrets and variables → Actions → New repository secret，
   Name 填 `GEMINI_API_KEY`，Secret 貼上你 `.env` 裡的 key。
4. **開啟 Pages**：repo → Settings → Pages → Build and deployment → Source 選 **GitHub Actions**。
5. **第一次執行**：repo → Actions → 左邊選 `update-feed` → Run workflow。約 5–15 分鐘（取決於有沒有新公告要解析）。
   成功後 Pages 網址是 `https://<帳號>.github.io/yezhi/`，打開 `.../announcements.json` 應該看到 JSON。
6. **把網址告訴我**（或自己填）：改 `mobile/app.json` 的 `expo.extra.feedBaseUrl`：

   ```json
   "extra": { "feedBaseUrl": "https://<帳號>.github.io/yezhi" }
   ```
   填好後**要重新打包 APK**，App 才會連到這個網址（沒填 = 只用內建資料，不連網）。

## 之後的運作

- GitHub Actions 每 6 小時（UTC 0、6、12、18 點）自動跑一次：擷取（含 3 秒請求間隔）→ AI 解析新的機會類公告 → 產生 feed → 把資料變動 commit 回 repo → 發布 Pages。
  也可以隨時在 Actions 頁面手動執行。
- 在 App 裡：啟動時背景下載；成功就存本機快取、失敗就用內建版本；有新公告且追蹤單位開了通知時，發本機通知。
- 學期換了：改 `.github/workflows/update-feed.yml` 的 `FEED_SINCE`。

## 隱私與限制（簡報請照實說）

- 下載資料時，GitHub 伺服器會看到手機的 IP 等連線紀錄，**不是「完全匿名」**；但不會傳送任何個人條件。
- 自動解析的公告**沒有經過人工逐則核對**；App 會對低信心或有疑慮的解析結果顯示「AI 解析可能有誤」，並附原文與原始連結。
- GitHub Actions 的排程可能延遲幾分鐘到幾十分鐘；repo 60 天沒有活動，GitHub 會自動停用排程（手動重新啟用即可）。
- Gemini 免費額度偶爾 503，這時只發布已解析的公告，下次排程再補。
