> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
# 剪輯引擎（assets/engine）

引擎是一個可以逐格渲染的 React 頁面：`window.__setFrame(n)` 畫出第 n 格，`scripts/render.cjs` 逐格截圖再交給 ffmpeg。所有動畫都是時間的純函數，任何一格都能單獨重算，結果完全一樣；`regress`（改片時證明其他地方沒變）和 golden test（改引擎時證明畫面沒變）都靠這一點。

## 專案資料夾（`scripts/init_project.sh` 會建好）

```
<workdir>/
  repo-copy/          產品 repo 的 scratch 副本（產品 dev server，例：:5181）
  cap/capture.cjs     擷取工具
  cap/playwright_launch.cjs  擷取工具開 Chromium 用的（SKILL.md「工具」）
  cap/takes/*.cjs     take 腳本
  cap/out/<take>/     f00000.jpg…（3 倍解析度的影格）和 meta.json（游標、marks、rects、config）
  cap/out/cutouts/    裁好的元件 PNG
  video/              剪輯引擎（Vite，預設 :5190；其他工具用 PORT 環境變數指定 port）
  narration.json      旁白和字幕的文字（唯一的文字來源）
  vo/                 <id>.wav（tts.py 錄好的旁白）
  out/                cues、配樂、混音、算圖結果、film.mp4、film.srt
  approved/           負責人認可的定格（regress 的基準）
  notes/              owner-feedback.md（回饋紀錄）；交付時 scripts/bundle_project.sh 加上 source.json（repo 的 commit）和 repo.patch（副本的修改）
```

## 換成新故事

1. 照 capture.md 寫 take 腳本並擷取；在關鍵時刻用 `c.mark()`，剪輯要對準的元件用 `c.rect()` 記下來。
2. 寫這支片的故事檔 `video/src/story/<片名>.story.ts`（照抄 `example.story.ts` 的形狀改，不改 `Film.tsx`）：
   - `style`：選定的風格（`src/style/<方向>.ts`，見下方「風格」）
   - `brand`、`output`、`capture`、`takes`、`cutouts`、`chapters`（章節名稱和 lucide 圖示名）
   - `shots`（每個鏡頭的 `mood` 用這支片風格裡定義的氛圍；矩形用 `meta.rects` 量到的值）
   - `cues.skipMarks`（不是聲音事件的 mark）、`cues.typing`（打字那段：從哪個 mark 到哪個 mark）
   - `sound`（見 sound.md）
3. 先放旁白的時間點（`vo`），再依旁白的長度調整 `keys` 的 `t`。沒有旁白時，依畫面上的字要停多久來排。
4. 跑 `node scripts/lint.cjs`，要 0 個 error。
5. 出定格檢查：`PORT=5190 node scripts/stills.cjs stills 1.0 5.3 …`，排成大圖逐張看。
6. 匯出 cue：`node scripts/cues.cjs out/cues.json`，會印出總格數。
7. 聲音：見 sound.md。
8. 算圖：`node scripts/render.cjs out/r`，然後跑 `bash scripts/mux.sh out/r out/mix.wav out/film.mp4 out/film.srt`。只想看某一段時，用 `bash scripts/clip.sh <開始秒> <結束秒> out/clip.mp4`。
9. 驗收：見 qc.md。

還沒有用另一種類型的產品從頭實跑過一支片。

## 目前的結構

- `src/story/<名稱>.story.ts`：**一支片的故事**，純資料。換故事只換這個檔，加上 take 腳本、風格檔和旁白稿。欄位見下方「故事檔」。
- `src/style/<名稱>.ts`：一支片的風格，見下方「風格」。
- `src/story/custom/<畫面>.tsx`：只屬於某一支片的畫面，由故事裡的 `custom` 鏡頭指名。可以有，但要少。
- 引擎，做片時不改：`src/Film.tsx`（每一種鏡頭的畫法）、`src/core/camera.ts`（鏡頭與播放進度的數學，影片和 camlint 共用）、`src/core/camlint.ts`、`src/core/cues.ts`（時間軸和 cue 清單）、`src/lib/anim.ts`、`src/ui/primitives.tsx`（只有 Logo 和 GradientText，不要在這裡重畫產品的 UI）。
- 內建的**範例故事** `example.story.ts`（虛構的 Acme 團隊）示範每一種鏡頭；`example-vertical.story.ts` 是同一批 take 的 9:16 短版。

**引擎播哪一支**：網址的 `?story=<名稱>`（工具用 `STORY=<名稱>`）。沒指定時，播唯一一支名稱不是 `example` 開頭的故事，沒有就播 `example`；這樣的故事有兩支以上（例：這支片和它比風格用的短故事）就一定要指定，否則不播。

**畫面尺寸**：`output: { w, h, fps }` 由故事決定（例：16:9 的 1920×1080、9:16 的 1080×1920）。`fps` 只支援 60。所有鏡頭的座標都以輸出的像素計算；取景的縮放依 `capture`（擷取時的視窗，CSS px）換算。字卡、開場大字、回顧在直式畫面會改成上下排列。

## 故事檔：引擎和故事分開

換故事只換資料檔，引擎的修改才能一律用 golden test 證明畫面沒有變。欄位與型別以 `src/core/story.ts` 為準，範例見 `example.story.ts`（16:9）和 `example-vertical.story.ts`（9:16）。

- 量身打造的畫面放在 `src/story/custom/`，用 `custom` 鏡頭指名它，它要的資料放在 `data`；不放進 `Film.tsx`。
- 旁白的文字只放在 `narration.json`，故事檔只引用 id 和時間點。
- 引擎用 `@qijenchen/design-system` 只是為了 tokens 的 CSS。`scripts/init_project.sh` 會裝產品 repo 鎖的那一版，字和顏色才跟擷取的畫面一致。產品不用這套設計系統時，它不裝、印出提醒；這時把 `src/styles.css` 的 tokens import 換成那個產品自己的 tokens 和字型。

**`brand`**：片尾的品牌設定，預設值照產品 repo 的 `docs/film/product-facts.md`。範例故事的值是佔位（Acme），正式的片一定要換成產品自己的。
- `name`：片尾的品牌名稱。
- `wordWidth`：品牌名稱在 1080 短邊下的寬度。設成 `null` 會自動量，換名稱或改了風格的 `brandWord` 時就這樣設。
- `tagline`：片尾的副標，分成前半句和強調的字。
- `logo`：產品 logo 圖檔在 `cap/out` 底下的路徑，例如 `'brand/logo.svg'`；`null` 是佔位標誌。
- `accent`：tagline 強調字的漸層，加上 logo 底下的光暈顏色。換 logo 時要一起換。

### 鏡頭種類（故事檔的 `shots`）

| 種類 | 用途 | 故事給的內容 |
|---|---|---|
| `type` | 開場大字（例：「上線倒數 21 天」） | `title: { eyebrow, big, unit? }` |
| `flood` | 真實元件的裁圖湧入；最後主角元件滑到下一張章節字卡的位置，其他元件散開 | `items`（裁圖、時間、位置）、`size`、`heroRect` |
| `take` | 一段連續的真實操作；可以帶 `card`（章節字卡）和 `transIn`（`zoom`：換場，或 `bloom`：轉折） | 見下方 `take` 的欄位 |
| `custom` | 這支片專屬的畫面。範例故事的 `bury`：承諾被通知蓋過，整個畫面失焦、變暗 | `view`、`frames`（要先載入的影格）、`cues`（給聲音的時間點）、`data`（畫面自己的資料） |
| `recap` | 每一章一格（那段 take 的一格裁圖），用連接線依序串成流程，最後收成 Logo；`landing` 那一格從它指名的鏡頭結尾縮回來 | `tiles`、`landing`、`fold` |
| `logo` | Logo、品牌名和 tagline | 品牌在故事的 `brand` |

不另發明鏡頭種類：新的片用既有的種類組合，量身打造的畫面用 `custom`。真的缺一種，在那支片實跑時補進引擎，並照「改引擎：golden test」證明範例故事的畫面不變。

### `take` 的欄位

- **`keys`**：`{ t, src, cam?: [cx, cy, zoom], jump? }`
  - `t` 是本體的秒數，`src` 是影格編號。鏡頭和播放進度都用 monotone cubic 插值：可以有停頓，也不會衝過頭。
  - 省略 `cam` 的關鍵影格只調整播放進度，不改變鏡頭路徑。例：要讓某段維持精確 1 倍速時，在減速之前放一個。
  - `jump: { to, fade }`：播放進度跳到 `to`，並在同一個取景下淡入淡出 `fade` 格。
  - `jump.scroll` 是舊片的做法，新片用 `scrollFx`。改到舊片時一律帶 `split`，沒有 `split` 會有殘影。
- **`scrollFx`**：`{ at, dur, before, after, region, dy, split }`，產品自己捲動清單時用這個。
  - `region` 內改畫 `before`、`after` 兩張固定的格子：`split` 以上是共同的部分，只平移 `dy`；以下的舊內容先滑出淡出，新內容再滑入淡入，兩者不重疊，所以沒有殘影。底下的 take 照常往前播，轉圈等持續動畫保持連續。
  - 移動曲線跟只有兩個關鍵影格的鏡頭移動相同。把鏡頭的下一段移動排在同一段時間內，兩者就會合成一次連續的移動，不會「動→停→再動」。
  - `chrome`：捲動區外、仍在畫面上的固定介面，例如面板標題列和轉圈標誌，會從 `before` 起照 1 倍速播放。底下的播放進度明顯變慢時就要設定它，持續動畫才不會變成慢動作。
- **`card`**：`{ text, app, hold, unfold, hero, radius, enter }`。字卡上是 `keys[0].src` 那一格裡 `hero` 區域的真實元件，它會展開，最後剛好落在 `keys[0].cam` 的取景。
- **`lifts`**：讓元件浮起，用細邊框加淡陰影，並淡化背景。`flat` 用在固定在畫面上的面板，`scrim` 控制淡化的深淺。
- **`emphs`**：文字淡化，只留 `rects` 是深色。`within` 限制淡化的範圍；`brk` 讓配樂在這段留白。
- **`cursor`**：游標顯示的時間窗。camlint 也用它判斷「角色正在操作」。
- **`vo`**：`{ id, at }`，`at` 是相對於這個鏡頭開始的秒數；沒有旁白就不寫。

### 強調與轉場的用詞（用這些，不要自己發明新的）

| 要做的事 | 用 | 不要用 |
|---|---|---|
| 讓一個元件成為焦點 | 鏡頭推近，加上 `lifts` | 外框、霓虹發光、箭頭、圈起來 |
| 讓一句話被讀到 | `emphs` 文字淡化 | 螢光筆、底線動畫 |
| UI 在同一個取景裡瞬間改變 | `jump`，原地淡入淡出（長度見 quality-bar「鏡頭與連續性」） | 硬切 |
| 進入下一章 | 字卡上的真實元件展開成即時畫面 | 字卡和畫面之間硬切 |
| 從暗轉亮 | `bloom`：從中心柔和亮起 | 硬邊的圓形擦除、六角形擦除 |
| 沉下去 | 整個畫面失焦、變暗，上層的元素下沉 | 整塊背景往下拉（會露出邊緣） |
| 回顧 | 縮成一格，用連接線串起來 | 四張圖並排；或接在一個點擊後面，讓人以為「點下去就變出來」 |

## 風格

`src/style/<名稱>.ts` 決定真實介面以外，所有畫上去的東西的樣子：顏色和氛圍、字型和字級、章節字卡的版面和形式、轉場的手法和長度、動態的節奏。怎麼選方向見 story.md 第 6 節，選定後把故事檔的 `style` 寫成它的名稱。

**引擎本身不帶任何一套外觀，也沒有備用值。** 沒指定、缺欄位，或鏡頭用到沒定義的氛圍時，引擎和工具都會停下來，寫出缺哪一欄。欄位以 `src/core/style.ts` 為準，形狀照 `src/style/example.ts`；`example.ts` 的值只屬於範例故事，新片不從這些值改起。

- **氛圍（`moods`）**：故事每一種情緒的樣子，包括背景、文字和強調色、章節字卡的背光、元件的陰影、浮起時淡化其他地方的顏色和濃度。每個鏡頭用 `mood` 指定它屬於哪一種。轉折怎麼在畫面上看出來由風格決定，不限深 / 淺，數量也不限兩種。
- **字型（`fonts`、`type`）**：`fonts.text` 是畫上去的字，`fonts.display` 是標題字；字型檔由這支片自己在 `video/src/styles.css` 用 `@import` 載入。`type` 裡每一種字寫 `face`（`text` 或 `display`）、`size`（1080 短邊下的 px，照輸出的短邊等比縮放）、`weight`、`tracking`（em），大字另寫 `leading`。
- **章節字卡（`card`）**：`layout` 是 `side`（字在左、元件在右；直式畫面改成上下）或 `stack`（字在上、元件在下置中）；`label`、`word`、`dot` 決定有沒有章節名稱、大字、句點；`hero` 是元件可以佔的空間。
- **轉場（`transitions`）**：故事的 `transIn` 說轉場在哪裡、做什麼用（`zoom` 換場、`bloom` 轉折），風格決定它實際的樣子和長度：`kind` 是 `zoom`（上一段放大、模糊，下一段淡入蓋上去）或 `bloom`（從中心柔和亮起），`dur` 是秒數。只有這兩種，因為品質底線只允許這兩種。
- **動態（`motion`）**：引擎畫的東西彈進來的節奏。`tempo` 2 = 同樣的動態用一半的時間；`damping` 小於 1 會多一點回彈，大於 1 更穩。故事定的時間（字卡停多久、旁白、關鍵影格）不跟著變，片子的節奏仍由旁白決定。
- 要配合產品介面本身的顏色（例：`emphs` 的 `bg`），跟著各個鏡頭的資料寫，不放在風格裡。
- 不論風格怎麼寫，細邊框加短淡陰影、不發光、不做 3D、一氣呵成、字要大，都照 quality-bar 驗收。
- 比較方向：網址加 `?style=<名稱>`（`stills.cjs` 用 `STYLE=<名稱>`）會用另一個風格檔畫同一個故事，不必改故事檔。幾個方向要在字型、字卡、轉場或動態上看得出不同，不只是配色。

## camlint：算圖之前先檢查鏡頭

```
node scripts/lint.cjs                       # 引擎在跑的時候，檢查目前的故事
node video/src/core/camlint.ts takes.json   # 或直接檢查一份鏡頭表（格式見 test/example-takes.json）
```

error 一定要修好；警告逐條看，標了「當成錯誤」的也要修。

| 規則 | 量的是什麼 | 上限 | 對應的負責人回饋 |
|---|---|---|---|
| pan too fast | 內容在畫面上的移動速度（px/s，已換算縮放） | 2200 | 「捲一下就跳到下面」 |
| zoom too fast | 縮放速度（每秒的 ln(zoom) 變化） | 1.5 | 「縮放閃了一下」 |
| pop | 移動速度在一格之內的變化（px/s） | 280 | 「前後突兀地縮放了一下」 |
| playback too fast while acting | 畫面上有滑鼠游標時，每輸出一格前進幾格原始影格 | 1.4 | 「建立任務……都超快」「看不懂要幹嘛」 |
| scroll too fast | 捲動時內容的移動速度 | 2200 px/s | 「捲一下就跳到下面」 |
| stop-and-go | 同一方向的兩段移動之間，停了 1–12 格（鏡頭本身，以及「產品的捲動 + 鏡頭」合起來的移動） | 0 | 「為什麼看起來有點卡頓」 |
| camera leaves the capture mid-move（超過 1 px 是警告，超過 2 px 是 error） | 插值途中鏡頭被推出擷取範圍，會在邊界突然停住。關鍵影格本身超出邊界不算，例如 `[1140, 0, 2.4]` 代表「貼齊頂端」 | 1 CSS px | 縮放閃一下、露出邊緣。拉到全景時讓鏡頭停一下，靠邊的目標往內留幾 px |
| scroll without split（警告） | 捲動式交叉淡化沒有用 `split` | — | 「有殘影不順暢」 |
| scrollFx slow underneath（警告） | scrollFx 期間，底下的播放太慢，又沒有設定 `chrome` | 0.9 倍 | 轉圈標誌被拉成慢動作 |
| uneven 1x（警告） | 平均 0.95–1.05 倍速的地方，有原始格被跳過或重複 | 步進 +1 | 「思考時的動畫瘋癲」：有轉圈圖示、光掃文字的段落，這個警告要當成錯誤 |
| playback fast（警告） | 沒有滑鼠游標時的快轉，例如等 AI 回答；畫面上有轉圈或光掃文字時不快轉 | 3 倍 | — |
| dissolve shorter than 0.15 s／longer than 0.35 s（警告） | 原地淡入淡出的長度 | 9–21 格 | 太短像硬切，太長會變成殘影。局部變化和大範圍變化各要多長，見 quality-bar.md「鏡頭與連續性」；`filmcheck.py jumps` 會量每一處是哪一種 |
| live animation stops／runs backwards／jumps ahead／plays too fast（error） | 畫面上有轉圈、影片或閃爍的游標時，它顯示的原始時間：停住（轉圈、影片 3 格以上，游標 30 格以上）、倒退、一格跳過 6 格以上、6 格平均超過 1.4 倍 | 見左 | 2026-12-01「轉圈的動畫, focus 時會閃爍的游標，動畫在影片中就會變得非常奇怪,看起來很像是壞掉的樣子」 |
| live animation does not play at 1x（警告，只看轉圈和影片） | 6 格平均不在 0.95–1.05 倍 | 1 倍 | 同上 |
| caret blink phase is not 30 frames（差 4 格以上是警告；短於 15 格或長於 60 格是 error） | 閃爍的游標每一段亮或暗持續幾格 | 30 格 | 同上 |
| live animation inside scrollFx.region（error） | 轉圈或游標在 scrollFx 的捲動區裡：那一區是固定的格子，它會停住 | 0 | 同上 |
| dissolve over a live animation／chapter card holds a still（警告） | 淡出的那一層，或字卡展開前的英雄元件，停在一張固定的格子上 | — | 同上 |

**畫面上有轉圈時，這兩個地方最容易出錯**：
- 每一段播放進度的頭和尾速度都是 0，`jump` 也會把進度切成新的一段，轉圈會在這些地方慢下來、停住。讓它在減速之前離開取景，或等它停住（例如回答出現、轉圈消失）之後才收尾或跳。
- scrollFx 結束時，`chrome` 那一條會換回底下的播放進度，底下放慢過，轉圈就會倒退一截。讓底下的進度在 scrollFx 結束時剛好追上，或那時 `chrome` 已經不在取景裡。

**校準**：上限是用負責人認可的第一支成片量出來的，那支片最快的地方是平移 2050 px/s、縮放 1.30、pop 245、操作時播放 1.33 倍。live animation 規則的門檻還沒用實片校準，依據寫在 `camlint.ts` 的 `LIMITS` 旁邊。數字通過不等於看起來順，最後還是要看一排 10fps 的畫面。

## 改引擎：golden test

做片時不改引擎，不用讀這一節（寫了 `custom` 畫面的，只看最後一段）。改了引擎，就要證明範例故事的畫面、cue 和聲音沒有被改到：

- **在設計系統 repo**（根目錄，先 `npm ci`）：`bash node_modules/@qijenchen/design-system/ds-canonical/skills/product-story-film/scripts/tests/golden_check.sh <空資料夾> [改之前的 commit]`。它比定格和 cue，再用移動 1px 的對照組確認比對有效，最後檢查深色介面的捲動；CI 每個 PR 都跑。
- **手上只有兩份引擎資料夾時**：
  ```
  bash scripts/tests/golden_prepare.sh <舊引擎資料夾> <新引擎資料夾> <out>   # 兩個工作夾，同一份合成的 take
  (cd <out>/old/video && npm ci --ignore-scripts); (cd <out>/new/video && npm ci --ignore-scripts)   # 引擎沒寫設計系統版本的那一邊，再各裝同一版：npm install --ignore-scripts @qijenchen/design-system@<版本>
  bash scripts/tests/golden_engine.sh <out>/old <out>/new             # 定格、cue 都要完全相同；其他故事照自己的尺寸出定格
  ```
- **刻意改畫面（設計系統 repo）**：在 the installed immutable governance checker 的 `INTENDED` 加一筆，把同樣的修改套到基準引擎；31 張定格照樣逐像素比。
- **刻意改畫面（手上只有兩份引擎）**：用 `GOLDEN_ACCEPT=<檔>` 列出允許變的定格（一行一張：`<定格檔名> <理由>`），其他定格仍要完全相同。
- **不開瀏覽器的部分**（總格數、cue 清單、camlint 報告）：在 repo 根目錄跑 `node node_modules/@qijenchen/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_story_engine.mjs <空資料夾>`。改了 camlint 規則，另外跑 `node node_modules/@qijenchen/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_camlint_live.mjs`，它逐支驗 `test/known-bad.json` 和 `test/live-takes.json` 該報什麼。
- **擷取工具**：改 `capture.cjs` 後跑 `bash scripts/tests/self_clocked.sh <暫存資料夾>`（要 Chromium、numpy、Pillow；影片部分要 ffmpeg）。它抓「自己有時鐘的動畫沒鎖住」和版面體檢誤判。
- **聲音**：改 `scripts/audio.py`、`audio_cut2.py`、`score.py` 時，用同一份 cue 清單和 `sound.json` 前後各算一次，WAV 要逐位元組相同（刻意改聲音時除外）。

**影片專用的字級和圓角要標記。** 產品 repo 的 `governance:check` 會掃收進 `docs/film/<片名>/` 的引擎原始碼，套用產品介面的規則；影片的字級和圓角用在 1080p 畫面上，介面 token 不涵蓋。所以每一行有 `fontSize` 或 `borderRadius` 的樣式（含 `custom` 畫面裡新增的）都要加 `/* @token-registry-ok: <理由> */`，理由至少 10 個字，要具體，不能跟其他行重複（`governance/consumer-governance.md`「Reasoned exemptions」）。間距不用標記。不要把這些值改藏到別的副檔名或資料夾。

## 效能與穩定

- 每格是 4320×2430 的 JPEG，解碼之後很大，所以引擎的快取只保留最近用到的 14 格。同一個鏡頭同時用到的固定畫面太多時，被擠掉的那幾格會畫成空白、閃一下。
- Chromium 記憶體不夠時，減少算圖的 worker 數（`node scripts/render.cjs out/r <數量>`）。預設是 CPU 核心數減一，並受記憶體限制（每個 worker 約 1.5 GB）。
