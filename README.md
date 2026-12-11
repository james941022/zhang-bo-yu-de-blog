# 張博喻的 Blog

> A personal software engineer blog, styled after Hexo's Butterfly theme (inspired by [Weilin's Blog](https://weilin1205.github.io/)).
> 個人軟體工程師技術部落格，風格參考 Hexo Butterfly 主題（靈感來自 Weilin's Blog），內容全部是張博喻自己的文章。

## 簡介 / About

這是張博喻的個人技術部落格，寫技術與程式學習筆記：演算法、程式解題、CPE、LeetCode、Linux、Docker、Python、動態網頁設計。

This is a personal tech blog for 張博喻 (Bo-Yu Chang), a software engineering student, covering algorithms, competitive programming (CPE / UVa), LeetCode, Linux, Docker, Python and web development — written in Traditional Chinese.

## 範例文章 / Starter Posts

內建 6 篇範例文章（`server/src/seed.ts`）：

1. 排序演算法總整理：從泡沫排序到快速排序
2. CPE 一星題解題技巧：先求穩，再求快
3. 動態網頁設計筆記：RWD、Flexbox 與一點 JavaScript
4. Python 資料處理入門：list、dict 與好用的內建函式
5. Docker 入門：把開發環境裝進容器裡
6. LeetCode 動態規劃入門：從爬樓梯到背包問題

## 功能 / Features

- 文章卡片列表：封面圖、發表／更新日期、分類、標籤，置頂文章優先顯示
- 個人側邊欄：頭像、簡介、文章／標籤／分類統計、GitHub 連結、最新文章、標籤雲、網站資訊（總字數、訪客數）
- Markdown 寫作：支援標題、清單、程式碼區塊與語法高亮，程式碼可一鍵複製
- 自訂滑鼠游標＋點擊煙火特效
- 左下角全域音樂播放器（播放／暫停、切歌、進度條、可收合；使用 SoundHelix 範例音源）
- 右上角美化設置主控台：夜間模式、字體大小、繁簡切換、游標／煙火／側邊欄開關
- 右鍵自訂選單
- PJAX 無刷新切頁＋頂部載入進度條
- 圖片燈箱＋懶載入
- 文章留言區與右下角留言板
- GitHub 貢獻日曆熱力圖（讀取 GitHub 公開貢獻資料）
- 搜尋、分類與標籤篩選

## 技術棧 / Tech Stack

- React 19 + TypeScript
- Bun（套件管理與建置）
- Tailwind CSS 4
- Drizzle ORM + SQLite（文章、留言、網站統計）
- Recharts（貢獻熱力圖等圖表）

## 如何執行 / How to Run

```bash
bun install
bun run build
```

> ⚠️ 注意：這個專案是為 **Muse 空間（Space）** 撰寫的應用，使用 `@hatch/space-sdk`，伺服器端 actions（`server/src/actions.ts`）在 Muse 空間的 runtime 上執行，資料庫由空間代管。因此它**無法直接在 GitHub Pages 上獨立運行**——GitHub Pages 只能託管靜態網站，沒有後端 runtime 與資料庫。若要在別處部署，需要自行提供等效的後端與資料庫。
>
> ⚠️ Note: this app was built as a **Muse Space** app using `@hatch/space-sdk`; its server actions run on the Muse space runtime with a managed database. It will **not run standalone on GitHub Pages** (static hosting only, no backend runtime or database). To deploy elsewhere, you need to provide an equivalent backend and database.

## 圖片資產 / Image Assets

本倉庫**不包含**產生的圖片資產，因為 GitHub 連接器只接受 UTF-8 純文字檔案，無法上傳二進位檔。以下圖片在原始專案中有使用，推送後需自行補回 `client/src/assets/`（或改用其他圖片／連結）：

- `avatar.webp`（頭像）
- `hero-skyline.webp`（首頁主視覺）
- `cover-sorting.webp`、`cover-cpe.webp`、`cover-web.webp`、`cover-python.webp`、`cover-docker.webp`、`cover-dp.webp`（6 篇文章封面）

建置輸出（`client/dist`、`server/dist`）與資料庫（`app.db`）也不包含在本倉庫中。

This repo does **not** include generated image assets (`client/src/assets/*.webp`), build output (`client/dist`, `server/dist`) or the database (`app.db`), because the GitHub connector only accepts UTF-8 text files. Restore the 8 images listed above into `client/src/assets/` (or replace them) before building.

## 授權 / License

MIT
