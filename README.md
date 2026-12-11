# 張博喻的 Blog（獨立部署版）

> A personal software engineer blog, styled after Hexo's Butterfly theme (inspired by [Weilin's Blog](https://weilin1205.github.io/)).
> 個人軟體工程師技術部落格，風格參考 Hexo Butterfly 主題（靈感來自 Weilin's Blog），內容全部是張博喻自己的文章。

這是「張博喻的 Blog」可以獨立部署的版本：原本是 Muse 空間（Space）應用，這裡把 Muse 的後端層換成獨立的 Bun 伺服器，功能完整保留，可以部署到 Render 免費方案。

This is the standalone version of 張博喻's Blog. The original was a Muse Space app; here the Muse backend layer is replaced with a standalone Bun server, keeping all functionality, so it can deploy on Render's free tier.

## 功能 / Features

- 文章卡片列表：封面圖、發表／更新日期、分類、標籤，置頂文章優先顯示
- 個人側邊欄：頭像、簡介、文章／標籤／分類統計、GitHub 連結、最新文章、標籤雲、網站資訊（總字數、訪客數）
- 寫文章：Markdown 編輯、即時預覽、分類／標籤／置頂／草稿、新增／編輯／刪除
- Markdown 渲染：標題、清單、表格、引用、程式碼區塊與語法高亮、程式碼一鍵複製
- 自訂滑鼠游標＋點擊煙火特效
- 左下角全域音樂播放器（播放／暫停、切歌、進度條、可收合；使用 SoundHelix 範例音源）
- 右上角美化設置主控台：夜間模式、字體大小、繁簡切換、游標／煙火／側邊欄開關
- 右鍵自訂選單
- PJAX 無刷新切頁＋頂部載入進度條
- 圖片燈箱＋懶載入
- 文章留言區與右下角留言板
- GitHub 貢獻日曆熱力圖（讀取 GitHub 公開貢獻資料，可按「更新」重抓）
- 搜尋、分類與標籤篩選、頁尾即時 FPS

## 範例文章 / Starter Posts

內建 6 篇範例文章（`server/src/seed.ts`，第一次啟動時自動寫入空資料庫）：

1. 排序演算法總整理：從泡沫排序到快速排序
2. CPE 一星題解題技巧：先求穩，再求快
3. 動態網頁設計筆記：RWD、Flexbox 與一點 JavaScript
4. Python 資料處理入門：list、dict 與好用的內建函式
5. Docker 入門：把開發環境裝進容器裡
6. LeetCode 動態規劃入門：從爬樓梯到背包問題

## 技術棧 / Tech Stack

- React 19 + TypeScript + Tailwind CSS 4（前端，`client/`）
- Bun（套件管理、建置、伺服器 runtime）
- Bun 內建 HTTP 伺服器（`Bun.serve`，`server/src/server.ts`）：同時提供靜態前端與 JSON API
- Drizzle ORM + SQLite（`bun:sqlite`，文章、留言、網站統計、貢獻快取）
- Recharts（貢獻熱力圖等圖表）

## API

伺服器在 `POST /api/<action>` 提供 JSON API，方法名稱與回傳格式和原本的 Space actions 相同：

| 方法 | 說明 |
| --- | --- |
| `listBlog` | 全部文章（置頂優先）、統計、貢獻日曆 |
| `createPost` / `updatePost` / `deletePost` | 新增／編輯／刪除文章 |
| `listComments` / `addComment` / `deleteComment` | 文章留言 |
| `recordVisit` | 記錄瀏覽量與訪客數 |
| `refreshContributions` | 重抓 GitHub 貢獻日曆 |
| `seedBlog` | 空資料庫時寫入 6 篇範例文章 |
| `GET /api/health` | 健康檢查（Render 用） |

## 本機執行 / Run Locally

需求：Bun 1.x（`bun --version` 可確認）。

```bash
bun install
bun run build      # 建置 React 前端到 client/dist
bun run start      # 啟動伺服器，預設 http://localhost:3000
```

第一次啟動會自動建立 `./data/app.db` 並寫入 6 篇範例文章。換一個資料庫位置：

```bash
DATABASE_PATH=/tmp/my-blog.db bun run start
```

開發時也可以直接 `bun run dev`（不經建置、直接跑 TS 伺服器；前端仍需先 `bun run build` 一次）。

## 部署到 Render / Deploy to Render

專案根目錄已有 `render.yaml`（Blueprint）和 `Dockerfile`。

1. 把這個專案推到 GitHub（公開或私人 repo 都可以）。
2. 到 [Render Dashboard](https://dashboard.render.com/)，點 **New + → Blueprint**，選擇這個 repo。
3. Render 會照 `render.yaml` 建立一個免費 Web Service（Docker runtime），約幾分鐘後給你一個 `https://zhang-bo-yu-de-blog.onrender.com` 這類網址。

也可以手動建立：**New + → Web Service** → 選 repo → Runtime 選 **Docker** → Instance Type 選 **Free** → 環境變數 `DATABASE_PATH=/data/app.db` → Deploy。

### ⚠️ 免費方案的重要限制（部署前必讀）

Render **免費方案不能掛載永久磁碟**，檔案系統是暫存的（ephemeral）：

- 服務閒置約 15 分鐘會休眠，下次有人開頁面要等約 30–60 秒喚醒（cold start）。
- 每次重新部署或服務重啟，SQLite 資料庫都會被清空。伺服器會在空資料庫時**自動重新寫入 6 篇範例文章**，所以部落格永遠能正常打開；但**你之後寫的新文章、留言和瀏覽統計會在重啟後消失**。
- 免費方案每月共用 750 小時 instance 時數（一個服務一個月約 744 小時，剛好夠用一個）。
- 記憶體 512 MB、0.1 CPU，對個人部落格來說足夠。

要讓自己寫的文章永久保存，升級到 **Starter 方案**（約每月 $7），再把 `render.yaml` 裡被註解掉的 `disk:` 區塊打開：資料庫會放在永久磁碟 `/data/app.db`，重啟和重新部署都不會消失。

## 和原本 Muse 空間版的差別 / Differences from the Space Version

- 拿掉 `@hatch/space-sdk`：伺服器改用 `Bun.serve` + `drizzle-orm/bun-sqlite`；前端 `client/src/api.ts` 改用 `fetch` 呼叫 `/api/*`，方法名稱與回傳格式不變。
- 資料庫從空間代管改為 SQLite 檔案，位置由 `DATABASE_PATH` 環境變數決定（預設 `./data/app.db`）。
- 前端建置改用 `client/build.mjs`（`Bun.build` + `bun-plugin-tailwind`），不再經過 Space 的建置流程。
- 文章內容、圖片、功能邏輯全部保留。圖片資產（`client/src/assets/*.webp`）這次有包含在專案裡。

## 授權 / License

MIT
