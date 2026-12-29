# 補習記錄（Tutorial Data）

一個俾補習老師用嘅手機網頁 app：記錄學生資料、每堂做咗啲乜，同埋「要 print 啲乜」嘅待印清單。

- **零成本**：純靜態網頁 ＋ GitHub 免費雲端同步，資料會自動備份去你個**私人** repo。
- **加到主畫面**：喺 iPhone Safari 開一次，「分享」→「加到主畫面」，之後就似 app 咁一撳即開。
- **同步**：每次儲存自動上傳，開 app 自動攞返最新；換機／洗機都唔怕。

## 檔案一覽

| 檔案 | 用途 |
|---|---|
| `index.html` | 頁面骨架 |
| `style.css` | 介面樣式（手機優先） |
| `app.js` | 全部邏輯（資料、記堂、待印、備份、舊 Notes 匯入） |
| `manifest.webmanifest` | PWA 設定（加到主畫面用） |
| `sw.js` | Service worker（離線都開到） |
| `icons/` | App icon（180 / 512） |
| `dev-tests/` | 開發用自動測試（部署嗰陣可以唔理） |
| `舊資料轉圖/` | 由舊 Notes PDF 轉出嚟嘅中間圖片（僅作參考，唔影響 app） |

## 功能

1. **首頁＝學生名單**：名、年級、卷別（中文卷／英文卷）、科目、地點、時薪。
2. **記堂**：揀日期（預設今日）→ 打「今堂教咗／做咗啲乜」（可加多行）→ 打「要 print 啲乜」（自動入待印清單）。
3. **待印清單**：分「未印／已印」兩個 tab。print 咗就剔一下，item 會搬去「已印」留底；可以手動加嘢、設期限（過期會標紅）。
4. **設定**：雲端同步（GitHub）設定、貼舊 Notes 資料（自動拆返做學生＋堂紀錄）、清空資料。
5. **初始數據**：第一次開會自動載入舊 Notes 嗰 6 個學生同堂紀錄做示範，唔要可以喺設定度「清空全部資料」。

## 自己部機試

喺呢個資料夾開 terminal 行：

```bash
python3 -m http.server 8000
```

然後瀏覽器開 `http://localhost:8000`。

想 iPhone 都開到（同一 Wi-Fi）：先搵你部電腦嘅 IP（Mac：系統設定 → 網絡），再喺 iPhone Safari 開 `http://電腦IP:8000`。
注意：呢種臨時測試網址開唔到 service worker（離線快取），正式用請睇下面部署。

## 部署（免費，正式用）

任揀一個免費 hosting，成個資料夾（唔使理 `舊資料轉圖`）拖上去就得，之後用 **https** 網址喺 iPhone 加到主畫面。

### 方法 A：Netlify Drop（最簡單）

1. 開 [app.netlify.com/drop](https://app.netlify.com/drop)（免費註冊）。
2. 將成個 `Tutorial Data` 資料夾拖入去。
3. 佢會俾一個網址你（例如 `xxx.netlify.app`）。
4. iPhone Safari 開嗰個網址 → 分享 → 「加到主畫面」。

### 方法 B：GitHub Pages

1. 開一個新 GitHub repo（免費），將呢啲檔案 upload 上去。
2. Repo 設定 → Pages → 揀 `main` 分支 root → Save。
3. 網址會係 `你個名.github.io/repo名/`。

### 方法 C：Cloudflare Pages

1. 開 [pages.cloudflare.com](https://pages.cloudflare.com)（免費註冊）。
2. Direct Upload → 拖成個資料夾上去 → 佢俾個 `xxx.pages.dev` 網址你。

## iPhone 加到主畫面

1. Safari 開你個 https 網址。
2. 撳「分享」掣（方框＋向上箭嘴）。
3. 揀「加到主畫面」（Add to Home Screen）→ 右上角「加入」。
4. 主畫面會出現藍底「補」字 icon，一撳即開，全螢幕似 app。

## 雲端同步設定（GitHub）

同步用你個 GitHub 帳戶，做一次就以後全自動：

1. **開兩個 repo**（可以用 GitHub 網頁開）：
   - `tutor-app`（**公開**）→ 放呢個 app，開 GitHub Pages 出網址
   - `tutor-data`（**私人**）→ 淨係放 `data.json`，你啲學生資料存喺度
2. **開一條 token**：GitHub 網頁右上角頭像 → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token。
   - Repository access：揀 **Only select repositories** → 揀 `tutor-data`
   - Permissions → Repository permissions → **Contents** → 揀 **Read and write**
   - Generate 之後**即刻複製**（佢只顯示一次）
3. **喺 app 貼 token**：設定 → 填 GitHub 用戶名、repo 名（`tutor-data`）、貼 token → 「測試連線」→「立即同步」。
4. 以後唔使再理：每次儲存自動上傳，開 app 自動攞返；第二部機貼返同一條 token 就見到晒啲資料。

> 同步要上網先得；冇網嗰陣照用本機份資料，有返網會自動補推。
> 誤刪嘢想救返：GitHub 網頁開 `tutor-data` repo → `data.json` → History，可以攞返任何一個舊版本。

## 舊 Notes 匯入格式

```
名(F6) 中 Maths 屯門 250/hour
16/11 Paper 2 Level Set 1
23/11 Year Mock 24 Set2
```

- 第一行＝標題：名、年級、卷別（中／英）、科目（Maths 或 Maths&M1）、地點、時薪。
- 下面每堂一行：`DD/MM 內容`；一行入面用逗號隔開嘅嘢會自動拆做多個項目。
- 幾個學生之間用空行隔開，可以一次過貼晒。

## 技術說明（想改嘢嗰陣）

- 冇 build step、冇框架、冇外部依賴，改完 `app.js`／`style.css` 再重新部署就得。
- 資料結構：`{ students: [], lessons: [], prints: [], savedAt }`，本機存喺 `localStorage["tutordata.v1"]`。
- 堂紀錄 `{ id, studentId, date: "YYYY-MM-DD", items: [字串] }`。
- 待印 `{ id, studentId, name, due: "YYYY-MM-DD" 或空, status: "todo"|"done", doneAt, createdAt }`。
- 同步設定存喺 `localStorage["tutordata.sync"]`（`owner`／`repo`／`token`／`lastSha`）。
- 同步係成個 `data.json` 上傳去私人 repo（GitHub Contents API），每部機開 app 會攞最新版本；有衝突（兩部機一齊改）就按 id 合併，同 id 以雲端為準。
