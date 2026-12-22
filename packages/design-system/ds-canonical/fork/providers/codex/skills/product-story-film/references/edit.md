> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
# 剪輯引擎（assets/engine）

這是一個可以逐格渲染的 React 頁面：
- `window.__setFrame(n)` 會畫出第 n 格。
- `scripts/render.cjs` 用 headless Chromium 逐格截圖，再串流給 ffmpeg 編碼。
- 所有動畫都是時間的純函數，所以任何一格都能單獨重算，結果完全一樣。

這個特性有兩個好處：
- **golden test**：改引擎的程式之後，同一格算出來的圖必須完全相同，可以拿來證明重構沒有改變畫面。
- **regress**：修改影片之後，可以證明沒被要求改的地方，連一個像素都沒有變。

## 專案資料夾（`scripts/init_project.sh` 會建好）

```
<workdir>/
  repo-copy/          產品 repo 的 scratch 副本（產品 dev server，例：:5181）
  cap/capture.cjs     擷取工具
  cap/playwright_launch.cjs  擷取工具開 Chromium 用的（選瀏覽器裝好的那份 Playwright；SKILL.md「工具」）
  cap/takes/*.cjs     take 腳本
  cap/out/<take>/     f00000.jpg…（3 倍解析度的影格）和 meta.json（游標、marks、rects、config）
  cap/out/cutouts/    裁好的元件 PNG
  video/              剪輯引擎（Vite，預設 :5190；其他工具用 PORT 環境變數指定 port）
  narration.json      旁白和字幕的文字（唯一的文字來源）
  vo/                 <id>.wav（tts.py 錄好的旁白）
  out/                cues、配樂、混音、算圖結果、film.mp4、film.srt
  approved/           負責人認可的定格（regress 的基準）
  notes/              owner-feedback.md（回饋紀錄）、source.json（repo commit 和副本的修改）
```

## 目前的結構

- `src/core/camera.ts`：鏡頭、取景、take 時間重映射的數學，例如 monotone cubic、clampCam、planOf。這些是純函數，影片和 camlint 共用同一份程式。
- `src/core/camlint.ts`：鏡頭與播放速度的檢查。
- `src/core/style.ts`：風格要寫哪些欄位，以及開機時的檢查；這裡沒有任何值。`src/style/<名稱>.ts`：一支片的風格，見下方「風格」。
- `src/story/<名稱>.story.ts`：**一支片的故事**，純資料：品牌、風格、輸出尺寸、take、章節、鏡頭清單、cue 規則、聲音（欄位與型別在 `src/core/story.ts`，見下方「故事檔」）。換故事只換這個檔，加上 take 腳本、風格檔和旁白稿。
  - skill 出貨的版本內建一支**範例故事** `example.story.ts`（虛構的 Acme 團隊：上線倒數 21 天，群組裡的一句承諾被訊息淹沒 → 問 AI → 變成任務 → 排進行事曆），只用來示範每一種鏡頭；它的鏡頭數字和 `test/example-takes.json`、`scripts/tests/make_synthetic_takes.py` 是同一組。另有 `example-vertical.story.ts`：同一批 take 的 9:16 短版，示範輸出尺寸由故事決定。
  - 引擎播哪一支：網址的 `?story=<名稱>`（工具用 `STORY=<名稱>`）；沒指定時，播資料夾裡唯一一支名稱不是 `example` 開頭的故事，沒有就播 `example`。不是 `example` 開頭的故事不只一支時（例：這支片和它比風格用的短故事），沒指定就不播，畫面和工具都會說要指定哪一支，不會不小心播成範例。
  - 產品自己的片，故事檔跟著那支片的文字原始碼放在產品 repo 的 `docs/film/<片名>/video/src/story/`。
- `src/story/custom/<畫面>.tsx`：只屬於某一支片的畫面（例：範例故事的「被淹沒」`bury.tsx`），由故事裡的 `custom` 鏡頭指名。可以有，但要少。
- `src/core/cues.ts`：時間軸和 cue 清單，只看故事（純函數：node 也算得出同一份，`node_modules/@qijenchen/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_story_engine.mjs`）。
- `src/Film.tsx`：引擎，每一種鏡頭的畫法；不放任何一支片的內容。
- `src/lib/anim.ts`：easing、spring、keyframe 等工具。
- `src/ui/primitives.tsx`：只剩 Logo 和 GradientText。不要在這裡重畫產品的 UI。
- **產品 repo 的治理檢查**：產品 repo 的 `governance:check`（和 CI 的 Verify consumer）會掃 repo 裡的原始碼，包括收進 `docs/film/<片名>/` 的引擎原始碼，套用的是產品介面的規則（skill 自己的資料夾是設計系統鏡像過來的，另外整份比對雜湊，不在這個掃描範圍）。所以引擎裡影片專用的字級和圓角，每一行都加了一個標記，例如 `/* @token-registry-ok: 影片片尾：品牌字的字級來自這支片的風格檔，是影片標題字級… */`。
  - 原因：這些值用在 1080p 影片畫面上，或要跟著鏡頭縮放；設計系統的介面字級和圓角 token 都不涵蓋。
  - 新增一行有 `fontSize` 或 `borderRadius` 的樣式時，也要照做。每一行的理由要具體，至少 10 個字，而且不能跟其他行重複（`governance/consumer-governance.md`「Reasoned exemptions」）。
  - 不要把這些值改藏到別的副檔名或資料夾。治理刻意不允許用改名的方式躲過檢查。
- **風格**（`src/style/<名稱>.ts`，欄位在 `src/core/style.ts`）：真實介面以外，所有畫上去的東西的樣子：顏色和氛圍、字型和字級、章節字卡的版面和形式、轉場的手法和長度、動態的節奏。**引擎本身不帶任何一套外觀，也沒有備用值。** 一支片先定風格（story.md 第 6 節：2–3 個方向附定格，負責人選定），再把故事檔的 `style` 寫成選定的名稱。
  - 沒指定、找不到那個檔、缺欄位（含下面每一個欄位），或鏡頭用到風格裡沒定義的氛圍時，引擎開機就停下，畫面和 console 都寫出缺哪一欄；`lint.cjs`、`stills.cjs`、`cues.cjs`、`render.cjs` 也會印出原因並結束（exit 1）。2026-12 以前寫的風格檔只有顏色：照 `src/style/example.ts` 的形狀補上新欄位，原本的 `cjkDisplay` 搬到 `fonts.display`（開機檢查會提示）。
  - 內建範例故事用它自己的風格 `src/style/example.ts`（沿用第一支認可成片的值）。它只屬於範例故事：裡面的 `onlyFor` 寫了範例的 take，take 不同的片拿它來用會被擋下。新片不從這些值改起。
  - **氛圍（`moods`）**：故事每一種情緒的樣子，包括背景、文字和強調色、章節字卡的背光、元件放在背景上的陰影、浮起時淡化其他地方的顏色和濃度。每個鏡頭用 `mood` 指定它屬於哪一種，例如範例故事的 `tension`（轉折前，深色）和 `relief`（轉折後，米白）。轉折怎麼在畫面上看出來由風格決定：明暗、色溫、留白、密度都可以，不限深 / 淺，數量也不限兩種。
  - **字型（`fonts`、`type`）**：`fonts.text` 是畫上去的字用的字型（例：產品自己的字型），`fonts.display` 是顯示字型（例：中文的標題字）；兩個都是 CSS 的 font-family，字型檔由這支片自己載入（`video/src/styles.css` 的 `@import`）。`type` 是引擎畫的每一種字：章節字卡的章節名和大字、開場大字的小標、大字和單位、回顧的章節名、片尾的品牌字和 tagline。每一種寫 `face`（用 `text` 還是 `display`）、`size`（1080 短邊下的 px，引擎照輸出的短邊等比縮放）、`weight`、`tracking`（字距，em；0 = 字型原本的字距）；大字另寫 `leading`（行高，也是大字升起的那一格的高度）。
  - **章節字卡（`card`）**：`layout` 是 `side`（字在左、元件在右；直式畫面沒有並排的空間，改成上下）或 `stack`（字在上、元件在下置中）；`label`、`word`、`dot` 決定字卡上有沒有章節的圖示和名稱、大字、大字後的句點（都關掉 = 只有真實元件在底色上展開）；`hero` 是元件可以佔的空間（1 = 第一支認可成片的大小）。哪幾個鏡頭有章節字卡、字卡上寫什麼，寫在故事的 `card`；風格決定字卡長什麼樣子。不論哪一種，字卡上的真實元件都直接展開成下一段的即時畫面（quality-bar「章節字卡上的真實元件」）。
  - **轉場（`transitions`）**：故事的 `transIn` 說轉場在哪裡、做什麼用（`zoom`：換場；`bloom`：轉折那一刻，配樂的轉折也從這裡開始），風格決定它實際的樣子和長度：`kind` 是 `zoom`（上一段放大、模糊、淡出）或 `bloom`（從中心柔和亮起），`dur` 是秒數。只有這兩種，因為品質底線只允許「模糊加淡化，或從中心柔和亮起的遮罩」（quality-bar「鏡頭與連續性」）。
  - **動態（`motion`）**：引擎畫的東西彈進來的節奏（章節字卡的字和元件、開場大字、湧入的元件、回顧的小圖和 Logo、浮起）。`tempo` 1 = 第一支認可成片的速度，2 = 同樣的動態用一半的時間；`damping` 1 = 它收尾的穩定度，小於 1 會多一點回彈，大於 1 更穩。故事定的時間（字卡停多久、旁白、關鍵影格）不跟著變，片子的節奏仍由旁白決定（quality-bar「看得懂」）。
  - 其他欄位：浮起陰影的顏色、章節字卡句點的漸層（`card.dot` 開著才需要）、開場大字的小標顏色、沉下去那段的暗角、回顧的連接線。
  - 這些都是「樣子」，品質底線不受影響：不論風格怎麼寫，細邊框加短淡陰影、不發光、不做 3D、一氣呵成、字要大，都照 quality-bar 驗收。
  - 要配合產品介面本身的顏色（例：`emphs` 的 `bg`、聊天室後面的淡化底色），跟著各個鏡頭的資料寫，不放在風格裡。
  - 比較方向：網址加 `?style=<名稱>`（`stills.cjs` 用 `STYLE=<名稱>`）會用另一個風格檔畫同一個故事，不必改故事檔。幾個方向要在字型、字卡、轉場或動態上看得出不同，不只是配色（story.md 第 6 節）。
  - 驗證（最早把顏色抽成 `STYLE` 的那一次）：畫面跟抽出前逐像素相同（golden test：28 張定格，涵蓋每一種鏡頭）。
  - 驗證（2026-12 把字型、字卡、轉場、動態也放進風格的那一次，BL-216）：範例風格照原本寫死的值補齊；不開瀏覽器的逐格比對（React 伺服器端算出的畫面結構與每一個 inline style）範例故事 3676 格、9:16 範例 654 格跟改之前 0 格不同；每一個新欄位改一個值，畫面都會變（`node_modules/@qijenchen/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_story_engine.mjs`）。真瀏覽器逐像素的 golden test 由設計系統 repo 的 CI 跑（the installed immutable governance checker）。
- **`brand`**（故事檔的欄位）：片尾的品牌設定。拍片的人決定要不要換；產品的預設值寫在產品 repo 的 `docs/film/product-facts.md`。範例故事的值是佔位（Acme），正式的片一定要換成產品自己的。
  - `name`：片尾的品牌名稱。
  - `wordWidth`：品牌名稱用風格的 `type.brandWord`（字型、字級、字重、字距）、在 1080 短邊下的寬度；引擎照輸出的短邊等比縮放。設成 `null` 會在瀏覽器裡自動量，換名稱或改了風格的 `brandWord` 時就這樣設。
  - `tagline`：片尾的副標，分成前半句和強調的字。
  - `logo`：`null` 是範例故事的佔位標誌（`ui/primitives.tsx`，不是任何產品的 logo）；正式的片填 `cap/out` 底下的產品 logo 圖檔路徑，例如 `'brand/logo.svg'`。
  - `accent`：tagline 強調字的漸層，加上 logo 底下的光暈顏色。換 logo 時要一起換。
  - 驗證（抽出 `BRAND` 的那一次）：用當時的值，畫面跟之前逐像素相同（golden test：recap 和片尾，共 14 張定格）。換成測試用的品牌（另一個名稱、綠色 logo）時，片尾會自動重新置中。

### 鏡頭種類（故事檔的 `shots`）

| 種類 | 用途 | 故事給的內容 |
|---|---|---|
| `type` | 開場大字（例：「上線倒數 21 天」） | `title: { eyebrow, big, unit? }` |
| `flood` | 真實元件的裁圖湧入；最後主角元件滑到下一張章節字卡的位置，其他元件散開 | `items`（裁圖、時間、位置）、`size`、`heroRect` |
| `take` | 一段連續的真實操作；可以帶 `card`（章節字卡）和 `transIn`（`zoom`：換場，或 `bloom`：轉折；樣子和長度由風格的 `transitions` 決定） | 見下方 `take` 的欄位 |
| `custom` | 這支片專屬的畫面（`src/story/custom/<view>.tsx`）。範例故事的 `bury`：承諾被通知蓋過，整個畫面失焦、變暗，不移動任何整塊畫面，所以不會露出邊緣 | `view`、`frames`（要先載入的影格）、`cues`（給聲音的時間點）、`data`（畫面自己的資料） |
| `recap` | 每一章一格（那段 take 的一格裁圖），用連接線依序串成流程，最後收成 Logo；`landing` 那一格從它指名的鏡頭結尾縮回來 | `tiles`、`landing`、`fold` |
| `logo` | Logo、品牌名和 tagline | 品牌在故事的 `brand` |

不另發明鏡頭種類：新的片用既有的種類組合；真的缺一種，在那支片實跑時補，並用 golden test 證明範例故事的畫面不變。

**畫面尺寸**：`output: { w, h, fps }` 由故事決定（例：16:9 的 1920×1080、9:16 的 1080×1920）。所有鏡頭的座標都以輸出的像素計算；取景的縮放依 `capture`（擷取時的視窗，CSS px）換算。字卡、開場大字、回顧在直式畫面會改成上下排列。工具會把頁面調成故事的尺寸（`scripts/engine_ready.cjs`），定格和算圖的每一張就是一格輸出。

### `take` 的欄位

- **`keys`**：`{ t, src, cam?: [cx, cy, zoom], jump? }`
  - `cam` 可以省略：只帶 `src` 的關鍵影格只調整播放進度，不改變鏡頭路徑。常見用法：要讓某段維持精確 1 倍速時，在減速之前放一個。
  - `t`：本體的秒數。`src`：影格編號。
  - 鏡頭和播放進度都用 monotone cubic 插值：可以有停頓，也不會衝過頭。
  - `jump: { to, fade }`：播放進度跳到 `to`，並在同一個取景下淡入淡出 `fade` 格。
  - `jump.scroll: { region, dy, split? }`：舊的做法，保留是為了相容；新的片子用 `scrollFx`。兩者的差別在於：用 `jump.scroll` 時，播放進度會跳到 `to`。
    - **有 `split`（一律這樣用）**：`split` 以上是兩張畫面共同的部分，只從舊畫面取，然後平移 `dy`。以下的部分，舊內容先滑出淡出，新內容再滑入淡入，兩者不重疊，所以沒有殘影。
    - 沒有 `split`：兩層一起移動，並且交叉淡化。內容不同時會有殘影，camlint 會提出警告。
    - 捲動用 smoothstep 曲線，跟只有兩個關鍵影格的鏡頭移動形狀一樣。把鏡頭的下一段移動排在同一段時間內（例：`fade: 78`，下一個鏡頭 key 在 1.3 秒後），兩者就會合成一次連續的移動，不會「動→停→再動」。
- **`scrollFx`**：`{ at, dur, before, after, region, dy, split }`。**產品自己捲動清單時，優先用這個。**
  - 底下的 take 照常往前播，所以轉圈圖示等持續動畫保持連續。
  - `region` 內改畫兩張固定的畫面（`before`、`after` 兩張原始格）：`split` 以上是共同的部分，只平移 `dy`；以下的舊內容先滑出淡出，新內容再滑入淡入，兩者不重疊，所以沒有殘影。
  - 移動曲線是 smoothstep，跟只有兩個關鍵影格的鏡頭移動形狀相同。把鏡頭的下一段移動排在同一段時間內，兩者就會合成一次連續的移動。
  - `chrome`：捲動區外、仍在畫面上的固定介面，例如面板標題列和轉圈標誌。這一塊會從 `before` 起照 1 倍速播放，持續動畫才不會被拉成慢動作。底下的播放進度明顯變慢時，就要設定它。
  - camlint 會把 scrollFx 和鏡頭合起來，檢查有沒有「動→停→動」；scrollFx 期間底下的播放低於 0.9 倍、又沒有設定 `chrome` 時，也會提出警告。
- **`card`**：`{ text, app, hold, unfold, hero, radius, enter }`
  - 字卡上顯示的，是 `keys[0].src` 那一格裡 `hero` 區域的真實元件。
  - 它會沿著幾何路徑展開，最後剛好落在 `keys[0].cam` 的取景。
- **`lifts`**：讓元件浮起，用細邊框加淡陰影，並淡化背景。`flat` 用在固定在畫面上的面板，`scrim` 控制淡化的深淺。
- **`emphs`**：文字淡化，只留 `rects` 是深色。`within` 限制淡化的範圍；`brk` 讓配樂在這段留白。
- **`cursor`**：游標顯示的時間窗。camlint 也用它判斷「角色正在操作」。
- **`vo`**：`{ id, at }`，`at` 是相對於這個鏡頭開始的秒數。

### 強調與轉場的用詞（用這些，不要自己發明新的）

| 要做的事 | 用 | 不要用 |
|---|---|---|
| 讓一個元件成為焦點 | 鏡頭推近，加上 `lifts`（細邊框、淡陰影、背景淡化 0.1–0.3） | 外框、霓虹發光、箭頭、圈起來 |
| 讓一句話被讀到 | `emphs` 文字淡化 | 螢光筆、底線動畫 |
| UI 在同一個取景裡瞬間改變 | `jump`，原地淡入淡出：局部變化 0.15–0.2 秒，大範圍變化 0.2–0.35 秒 | 硬切 |
| 進入下一章 | 字卡上的真實元件展開成即時畫面 | 字卡和畫面之間硬切 |
| 從暗轉亮 | `bloom`：從中心柔和亮起 | 硬邊的圓形擦除、六角形擦除 |
| 沉下去 | 整個畫面失焦、變暗，上層的元素下沉 | 整塊背景往下拉（會露出邊緣） |
| 回顧 | 縮成一格，用連接線串起來 | 四張圖並排；或接在一個點擊後面，讓人以為「點下去就變出來」 |

## camlint：算圖之前先檢查鏡頭

```
node scripts/lint.cjs                       # 引擎在跑的時候，檢查目前的故事
node video/src/core/camlint.ts takes.json   # 或直接檢查一份鏡頭表（格式見 test/example-takes.json）
```

| 規則 | 量的是什麼 | 上限 | 對應的負責人回饋 |
|---|---|---|---|
| pan too fast | 內容在畫面上的移動速度（px/s，已換算縮放） | 2200 | 「捲一下就跳到下面」 |
| zoom too fast | 縮放速度（每秒的 ln(zoom) 變化） | 1.5 | 「縮放閃了一下」 |
| pop | 移動速度在一格之內的變化（px/s） | 280 | 「前後突兀地縮放了一下」 |
| playback too fast while acting | 顯示游標時，每輸出一格前進幾格原始影格 | 1.4 | 「建立任務……都超快」「看不懂要幹嘛」 |
| scrollFx slow underneath（警告） | scrollFx 期間，底下的播放低於 0.9 倍，又沒有設定 `chrome` | 0.9 倍 | 轉圈標誌被拉成慢動作（pbf-v9 修正前是 0.18 倍） |
| uneven 1x（警告） | 平均 0.95–1.05 倍速的地方，有原始格被跳過或重複 | 步進 +1 | 「思考時的動畫瘋癲」：有轉圈圖示、光掃文字的段落，這個警告要當成錯誤 |
| playback fast（警告） | 沒有游標時的快轉，例如等 AI 回答 | 3 | — |
| camera leaves the capture mid-move（超過 2 px 是 error，以下是警告） | 插值途中鏡頭被推出擷取範圍，會在邊界突然停住。關鍵影格本身超出邊界不算，例如 `[1140, 0, 2.4]` 代表「貼齊頂端」，會在插值前就先被 clamp | 1 CSS px | 縮放閃一下、露出邊緣 |
| stop-and-go | 同一方向的兩段移動之間，停了 1–12 格（鏡頭本身；以及捲動時「產品的捲動 + 鏡頭」合起來的移動） | 0 | 「為什麼看起來有點卡頓」 |
| scroll without split（警告） | 捲動式交叉淡化沒有用 `split` | — | 「有殘影不順暢」 |
| dissolve shorter than 0.15 s／longer than 0.35 s（警告） | 原地淡入淡出的長度 | 9–21 格 | 太短像硬切，太長會變成殘影。哪一級才對，要看畫面變了多少：`node scripts/lint.cjs --jumps out/jumps.json`，再跑 `python3 scripts/filmcheck.py jumps out/jumps.json cap/out`（局部 9–12 格，大範圍 12–21 格） |
| scroll too fast | 捲動時內容的移動速度 | 2200 px/s | 「捲一下就跳到下面」 |
| live animation stops／runs backwards／jumps ahead／plays too fast（error） | take 的 meta.json `live` 說畫面上有轉圈、影片或閃爍的游標時，它顯示的原始時間：同一張原始格連續停在畫面上（轉圈、影片 3 格以上；游標照它的閃爍週期，停滿一整段 30 格以上，因為游標本來就會亮或暗半秒）、倒退、一格跳過 6 格（100 ms）以上、6 格平均超過 1.4 倍。一次停住只報一筆，長度寫在數值 | 見左 | 2026-12-01「轉圈的動畫, focus 時會閃爍的游標，動畫在影片中就會變得非常奇怪,看起來很像是壞掉的樣子」 |
| live animation does not play at 1x（警告，只看轉圈和影片） | 同上，6 格平均不在 0.95–1.05 倍；游標改看下一列 | 1 倍 | 同上 |
| caret blink phase is not 30 frames（差 4 格以上是警告；短於 15 格或長於 60 格是 error） | 閃爍的游標在畫面上每一段亮或暗持續幾格 | 30 格（Chromium 500 ms） | 同上 |
| live animation inside scrollFx.region（error） | 轉圈或游標在 scrollFx 的捲動區裡：那一區是用兩張固定的格子畫的，它會停住 | 0 | 同上 |
| dissolve over a live animation／chapter card holds a still（警告） | 原地淡入淡出期間，淡出的那一層停在一張固定的格子上；章節字卡展開前，英雄元件也是一張固定的格子 | — | 同上 |

**live animation 規則要知道的兩個地方**（`test/live-takes.json` 的 `BAD_SPINNER_AT_SHOT_END`、`BAD_SCROLLFX_CHROME_HANDBACK` 就是這兩種）：
- 每一段播放進度的頭和尾，速度都是 0：monotone cubic 兩端是平的，而 `jump` 會把進度切成新的一段。畫面上有轉圈時，它會在這兩個地方慢下來、停住。做法：讓它在減速之前離開取景，或改在它停住（例如回答出現、轉圈消失）之後才收尾或跳。
- scrollFx 結束時，`chrome` 那一條會從「before 加上經過的格數」換回底下的播放進度。底下放慢過，轉圈就會倒退一截。做法：讓底下的進度在 scrollFx 結束時剛好追上，或那時 chrome 已經不在取景裡。

live animation 規則的門檻（1.4 倍、3 格、6 格、30 ± 4 格）還沒用實片校準，依據寫在 `camlint.ts` 的 `LIMITS` 旁邊；2026-12 之前拍的 take 沒有 `live`，要重拍才會檢查。自測：`node node_modules/@qijenchen/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_camlint_live.mjs`（在 repo 根目錄跑；CI 的 verify-static 也跑。`test/live-takes.json` 每一支都寫了預期，拿掉 `live` 的對照組必須什麼都不報）。

**校準**：上限是用負責人最後認可的第一支成片校準的（pbf-v9；pbf-vN 是那支片的版本號，它的鏡頭名稱 Talk／AI／Task／Time 和內建範例故事相同）。
- 那支片的最大值：平移 2050 px/s（AI 段 27.7 秒附近）、縮放 1.30、pop 245、操作時的播放速度瞬間 1.33。
- 檢查結果：0 個 error、1 個 warning。原本 Talk 7.82 秒那個「0.17 秒的原地淡入淡出」不再算警告：那是局部變化，依 pbf-v11 的規則，10 格是對的。
  - AI 0.12 秒：跳過一格（這時還沒有轉圈圖示）。
  - （pbf-v8 時還有 AI 4.15 秒：t=4.01–4.31 之間跳過 408、417 兩格。camlint 抓到之後，「最佳實務」查出轉圈標誌其實轉到原始格 459，所以在 pbf-v9 修正：加了一個只帶 `src` 的關鍵影格，並設定 `scrollFx.chrome`。這個舊版本存成 `known-bad.json` 的 `AI_V8_NO_CHROME`，camlint 會報出「0.18 倍」和跳格）
  - （pbf-v7 時還有 Task 2.85–3.65 秒、6.13–6.37 秒「插值途中被推出邊界」。camlint 抓到後，「最佳實務」在 pbf-v8 修正：縮到全景 1.0 倍的地方讓鏡頭停 0.08 秒，靠邊的目標往內移 3–5px。現在推擠是 0。這條保留在 `known-bad.json` 的 `TASK_BEFORE_V8`）
- 已知有問題的鏡頭（`test/known-bad.json`）全部都會被擋下，包括：
  - `AI_BEFORE_24`：卡頓加上殘影。
  - `AI_V25_SPED_UP`：思考時快轉 5.5 倍，以警告的形式出現。
  - `SCROLLFX_THEN_STOP`：捲動結束，停了 7 格，鏡頭才接著動。
- 反過來，第 24 條之前的 AI 段（`test/known-bad.json` 的 `AI_BEFORE_24`）會被抓到兩件事，正好是負責人在第 24、25 條指出的問題：
  - stop-and-go：捲動結束、停 2 格，鏡頭才往下移。
  - scroll without split：殘影。

**數字通過，不等於看起來順**：第 24 條之前，那段捲動式交叉淡化（85px、0.5 秒）的速度並沒有超過任何上限，但負責人還是看出了「卡頓」和「殘影」。所以 camlint 現在直接檢查這兩種形狀。不過看起來順不順，最後還是要看一排 10fps 的畫面來確認。

**舊驗收清單裡有一條可能是錯的**：「0.9 秒內鏡頭往下移了 300px」那條例子，很可能來自被負責人否定的那次修改（「你改的地方原本是沒問題的」）。新的上限改用成片校準，不再引用那個例子。

## 換成新故事

1. 照 capture.md 寫 take 腳本並擷取；在關鍵時刻用 `c.mark()`，剪輯要對準的元件用 `c.rect()` 記下來。
2. 寫這支片的故事檔 `video/src/story/<片名>.story.ts`（照抄 `example.story.ts` 的形狀改，不改 `Film.tsx`）：
   - `style`：第一關選定的風格（`src/style/<方向>.ts`，見上方「風格」）
   - `brand`、`output`、`capture`、`takes`、`cutouts`、`chapters`（章節名稱和 lucide 圖示名）
   - `shots`（每個鏡頭的 `mood` 用這支片風格裡定義的氛圍；矩形用 `meta.rects` 量到的值）
   - `cues.skipMarks`（不是聲音事件的 mark）、`cues.typing`（打字那段：從哪個 mark 到哪個 mark）
   - `sound`（見 sound.md）
   - 這支片專屬的畫面放 `src/story/custom/`，不放進 `Film.tsx`
3. 先放旁白的時間點（`vo`），再依旁白的長度調整 `keys` 的 `t`。
4. 跑 `node scripts/lint.cjs`，要 0 個 error。
5. 出定格檢查：`PORT=5190 node scripts/stills.cjs stills 1.0 5.3 …`，排成大圖逐張看。
6. 匯出 cue：`node scripts/cues.cjs out/cues.json`，會印出總格數。
7. 聲音：見 sound.md。
8. 算圖：`node scripts/render.cjs out/r`。worker 數和總格數都會自動決定。然後跑 `bash scripts/mux.sh out/r out/mix.wav out/film.mp4 out/film.srt`。只想看某一段時，用 `bash scripts/clip.sh <開始秒> <結束秒> out/clip.mp4`。
9. 驗收：見 qc.md。移動較多的段落，另外跑 `python3 scripts/motioncheck.py out/film.mp4 <開始秒> <長度>`。

## 故事檔：引擎和故事分開

**為什麼要分**：以前換一個故事，要改 `Film.tsx` 裡的幾百行程式，很容易改壞鏡頭的數學，也沒辦法證明沒改壞。分開之後，換故事只要換一個資料檔；引擎的修改一律用 golden test 證明畫面沒有變。

**為什麼用 TypeScript 模組，不用 JSON**：每支世界級的片都會有一兩個量身打造的畫面，例如範例故事的「被淹沒」。那種畫面放在 `src/story/custom/`，故事檔用 `custom` 鏡頭指名它、把它要的資料放在 `data`；TypeScript 還有型別檢查。

故事檔的欄位與型別以 `src/core/story.ts` 為準，範例見 `src/story/example.story.ts`。下面是 2026-11 寫下的**原始構想**，保留作為設計紀錄；實作時的差異：鏡頭用資料物件（`{ kind: 'take', … }`）不用函式、`vo` 是 `{ id, at }`、`sound.music.sections` 的寫法見 sound.md、`bury` 成了 `custom` 鏡頭。

```ts
// video/src/story/<name>.story.ts  —— 換故事只換這個檔案（加上 cap/takes 和 narration.json）
import { defineStory, take, title, montage, sink, recap, logo, rect } from '../core'
import { Bury } from './custom/Bury'                  // 這支片專屬的畫面，可以有，但要少

export default defineStory({
  brand: { name: 'Acme', logo: '/brand/logo.svg', tagline: 'Nothing slips.', accent: '#2563eb' },
  style: 'example',                                   // src/style/example.ts：這支片選定的風格（引擎沒有預設）
  output: { w: 1920, h: 1080, fps: 60 },
  chapters: { chat: { label: 'Chat', icon: 'MessageCircle' }, ai: { label: 'AI agent', icon: 'Sparkles' } /* … */ },
  shots: [
    title({ dur: 2.0, lines: ['上線倒數', '21 天'], vo: [['H1', 0.2]] }),
    montage({ dur: 3.4, cutouts: ['b_dm', 'b_mention', 'b_approvals', 'b_forward'], hero: 'b_all', vo: [['H2', 0.15]] }),
    take({ name: 'Talk', take: 'story_chat2', mood: 'tension', dur: 9.3,
      card: { text: 'Talk', chapter: 'chat', hold: 1.4, unfold: 0.8, hero: rect('story_chat2', 'BANNER') },
      keys: [/* 同目前的寫法 */], emphs: [/* … */], cursor: [{ from: 0.02, to: 0.75 }], vo: [['S1', 1.6], ['S2', 7.7]] }),
    Bury({ dur: 6.4, take: 'story_chat2', src: 378, vo: [['P1', 0.9], ['P2', 3.3]] }),
    /* … */
    recap({ dur: 5.2, tiles: ['Talk', 'AI', 'Task', 'Time'], connector: 'chain', vo: [['E1', 0.3]] }),
    logo({ dur: 5.0, vo: [['E2', 0.35]] }),
  ],
  sound: {
    sfx: { send: 'pop', ask: 'whoosh-up', answered: 'chime', dueSet: 'tick' },        // mark → 音效
    music: { key: 'D', sections: [{ at: 'start', mood: 'tension' }, { at: 'cue:reveal', mood: 'bright' }, { at: 'cue:recap', mood: 'swell' }] },
  },
})
```

- `rect(take, name)` 從 `meta.rects` 讀取，重拍之後會自動更新，不必再手動量。
- 旁白的文字只放在 `narration.json`：TTS、字幕和混音都讀它。故事檔只引用 id 和時間點。
- 引擎用 `@qijenchen/design-system` 只是為了 tokens 的 CSS。`package.json` 不寫它的版本：the installed immutable governance checker 裝產品 repo 鎖的那一版，字和顏色才跟擷取的畫面一致，也不會每次發版就過期。在設計系統自己的 repo 裡（鎖檔記的是 workspace 連結），改裝本地打包的那一份（`video/vendor/`），開發中還沒發布的版本也裝得起來。產品不用這套設計系統時，the installed immutable governance checker 不裝它、印出提醒；把 `src/styles.css` 的 tokens import 換成那個產品自己的 tokens 和字型。

## 遷移步驟（每一步都要通過 golden test）

```
bash scripts/tests/golden_prepare.sh <舊引擎資料夾> <新引擎資料夾> <out>   # 兩個工作夾，同一份合成的 take
(cd <out>/old/video && npm ci --ignore-scripts); (cd <out>/new/video && npm ci --ignore-scripts)   # 引擎沒寫設計系統版本的那一邊，再各裝同一版：npm install --ignore-scripts @qijenchen/design-system@<版本>
bash scripts/tests/golden_engine.sh <out>/old <out>/new             # 定格、cue 都要完全相同；其他故事照自己的尺寸出定格
```

舊引擎資料夾可以從 git 取：`git archive <改之前的 commit> -- <skill>/assets/engine | tar -x -C <dir>`。在設計系統 repo 裡可以一行做完，不另裝套件：`bash node_modules/@qijenchen/design-system/ds-canonical/skills/product-story-film/scripts/tests/golden_check.sh <空資料夾> [改之前的 commit]`（在 repo 根目錄跑，要先 `npm ci`；預設基準是引擎和故事分開之前的 f7f55380a）。它讓兩邊都用 repo 根的 node_modules（the installed immutable governance checker 的 `GOLDEN_DEPS`；字型的 `@import` 兩邊一樣拿掉），比完再跑一次對照組：引擎整個畫面移 1px，必須被判成定格不同。兩邊用的是同一套相依（repo 的 React 18、沒有 `@fontsource`），所以它證明的是「引擎的修改沒改到畫面」，不是片子用引擎自己的鎖檔時的長相；設計系統 repo 的 CI 每個 PR 都跑。刻意改畫面的引擎修改，用 `GOLDEN_ACCEPT=<檔>` 列出允許變的定格和理由（一行一張：`<定格檔名> <理由>`），其他定格仍要完全相同。不開瀏覽器的部分（總格數、cue 清單、camlint 報告、原地淡入淡出清單）由 `node node_modules/@qijenchen/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_story_engine.mjs <空資料夾>`（在 repo 根目錄跑）對照 `assets/engine/test/example-story.golden.json`，設計系統 repo 的 CI 每個 PR 都跑。

1. **已完成**：把鏡頭數學抽到 `core/camera.ts`，加上 camlint、`BRAND`、`STYLE`。每收到一版「最佳實務」的更新，都重新做 golden test；最近一次是在 pbf-v9 上，結果完全相同：27 張定格（包含思考段、scrollFx 和 chrome）、112 個 cue、3676 格。
2. **已完成（2026-12-04）**：故事、鏡頭清單、矩形、`TAKES`、`CUTOUTS`、回顧的影格搬進 `story/example.story.ts`；開場大字、湧入、回顧、片尾寫死的內容改成故事給的參數；「被淹沒」搬到 `story/custom/bury.tsx`。驗證：範例故事 3676 格逐格比對（不開瀏覽器，React 伺服器端算出的畫面結構加上每一個 canvas 繪圖指令）跟分開之前完全相同；對照組：回顧的一格移 1px，312 格被抓到不同。真瀏覽器的逐像素 golden test 由設計系統 repo 的 CI 每個 PR 跑（the installed immutable governance checker，基準是分開之前的引擎）；要在別的地方跑，用上面的指令。
3. **已完成（2026-12-04）**：`cutCues` 只看故事（`core/cues.ts`）；被排除的 mark、打字的範圍都寫在故事的 `cues`。各個 mark 配什麼音效交給 `sound.sfx`，配樂讀 `sound.music`（sound.md）。驗證：範例故事的總格數、112 個 cue、camlint 報告、4 個原地淡入淡出，跟分開之前逐字相同；配樂與音效重算，WAV 跟分開之前逐位元組相同。
4. 用一個新情境（另一種類型的產品），只做到風格定格和素材審查表為止，確認換故事只需要動 story 檔、風格檔、take 腳本和旁白稿（2026-12 起風格檔也管字型、字卡、轉場和動態，幾個風格方向不必改引擎就能在這些地方不同）。還沒做：等第一支用這個引擎的新片實跑（workspace 的 某產品 片，設計系統發版後讀回）。

## 效能與穩定

- 每格是 4320×2430 的 JPEG，解碼之後很大，所以快取最多只保留 14 格，而且用 LRU：每次用到就刷新。這樣，特效整段都要用到的固定畫面，才不會被一路經過的影格擠掉；被擠掉的話，那幾格會畫成空白、閃一下（pbf-v9）。
- Chromium 要加 `--disable-gpu --disable-accelerated-2d-canvas`；放大取景時，用 canvas 直接畫出裁切區域。
- 算圖的 worker 數預設是自動的：CPU 核心數減一，並受記憶體限制（每個 worker 約 1.5 GB）。60 秒的片，2 個 worker 大約 6 分鐘，3 個大約 4 分鐘。
- 同時跑兩個引擎時，各用一個 port（`PORT=5191 …`）。golden test 就曾經因為舊伺服器佔著 port，結果拿舊引擎跟舊引擎比。
