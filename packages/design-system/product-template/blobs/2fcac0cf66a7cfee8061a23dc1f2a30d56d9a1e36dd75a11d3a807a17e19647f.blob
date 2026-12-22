---
name: product-story-film
description: 用產品 repo 跑起來的真實介面，做出有故事、打中痛點、能和 Notion、Figma、Slack、ClickUp、Jira、Facebook、Instagram 的官方影片比肩的產品宣傳片（約 60 秒，含旁白、配樂、可開關字幕）。使用者說要做宣傳影片、產品影片、介紹片、形象片、launch／promo／teaser／trailer video、「把這個情境拍成影片」、「做一支像 Notion 那樣的片」時使用；修改這類影片（「30 秒那裡不順」「旁白聽起來像別的字」「換一個情境再做一支」）、或替成片做逐格驗收時也使用。不適用：調整介面元件本身的動畫或互動、為 bug 錄螢幕、PR 用的短 GIF、剪輯實拍影片。
---

<!-- _generated: canonical provider skill projection; source: skills/product-story-film/SKILL.md; provider: claude; do not edit this adapter view. -->

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**user 主動叫的服務**(`on-demand`,理由寫 `service`):做原型、拍片、交付包、指定的獨立審查……是 user 要的產出,不是防線,可以 user 叫才跑;但說明不得宣稱定期 / 自動」 sha:202847d1006e -->
<!-- @implements-reviewed 2026-12-15: 這段只改了「門檻出處」那一條的寫法(新增「行號可省」:待辦正本這類會長的檔必須省行號、錨點是檔加逐字那一句),其他段落與本處引文那一句字沒變、意思沒變,判定不用改 -->
<!-- @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);新的那條不靠這支技能執行,本技能宣告的觸發那一層沒變,判定不用改 -->

# 產品故事影片

**用真的產品，說一個打中痛點的故事；每一格停下來看都經得起檢查。**

負責人在意的順序：
1. 故事打中痛點，第一次看就懂。
2. 一氣呵成，沒有任何突兀的變化。
3. 每個素材都有質感，一看就知道是什麼。
4. 現代、克制的視覺語言。

這份標準來自一位要求很高的產品負責人一輪又一輪的逐格回饋。`references/quality-bar.md` 列出每一條規則和它要防止的失誤，標了 `[auto]` 的有工具會自動擋。

## 跟這位負責人合作的方式（先讀）

- **他給目標，不給步驟。** 自己判斷「世界級」需要什麼，然後直接做。只有真正的產品取捨才問他，例如故事方向、風格、要不要付費的服務。一次只問一件事，並附上你的建議。風格不是只給一個建議：給 2–3 個差異大的方向、各附定格，讓他用看的挑（story.md 第 3、6 節）。
- **你是品管，不是他。** 每次給他看之前，自動檢查都要先通過，你也要先逐格看過。他抓到的每一個問題，都代表自我檢查漏了一條，要補進 quality-bar。
- **誤會他的意思，代價很高。** 他指出一個時間點時，先用影格證據確認他看到的是什麼，再動手。只有在你真的分不出他指哪一個時，才拿一排標好時間的影格問他。流程見 `references/feedback.md`。
- **他說「其他都很好」，其他部分就鎖定。** 修改只能改到要改的地方，並用 `filmcheck.py regress` 證明其他地方沒變。
- **他看得很細，會逐格看。** 所以半截文字、hover 工具列、閃一下的選單，都算失誤。
- **不越權。** 只在 scratch 副本上工作，不改原 repo，不 commit。他說已經回報過的 bug，不要再回報。

## When to run

三種模式：

| 模式 | 什麼時候 | 從哪裡開始 |
|---|---|---|
| A. 新片 | 新產品、新情境 | 下方 Workflow「新片流程」第 0 步 |
| B. 依回饋修改 | 已經有片，負責人給了回饋 | `references/feedback.md` |
| C. 只做驗收 | 有一支片要檢查 | `references/qc.md` |

如果上一個 session 的檔案已經不在了（雲端容器會被回收），用 `docs/film/<片名>/` 重建。那裡放著這支片的 take 腳本、故事設定、旁白稿、回饋紀錄，以及 repo 的 commit 和副本的修改，全都是文字檔。擷取是確定性的，所以重跑就能得到同樣的影格。任何協作者都可以從那裡接手。重建時，`scripts/init_project.sh` 建好工作資料夾之後，把那支片的 `video/src/` 和 `cap/takes/` 覆蓋回去；不要從引擎內建的範例故事開始改。

## Preconditions

- **這個 skill 是設計系統擁有、鏡像到每個產品 repo 的。** 產品 repo 裡的 skill 資料夾在升級時整份覆蓋，`governance:check` 也會整份比對雜湊：不要在裡面改檔、裝套件或放產出。skill 本身要改，回報給設計系統。
- **產品專屬的事只住在產品 repo 的 `docs/film/`**，鏡像不會碰：
  - `docs/film/product-facts.md`：名稱、logo、tagline 的預設，觀眾、旁白、已經認可的成片等已定案的事。還沒有這份檔案，就照 `references/product-facts-template.md` 建一份，交給 repo 擁有者確認。
  - `docs/film/<片名>/`：每支片的文字原始碼（旁白稿、回饋紀錄、take 腳本、故事檔）。
- **工具**：Node（跟產品 repo 同一版）、Playwright 的 Chromium、ffmpeg 和 ffprobe、python3 加上 numpy 和 Pillow；旁白要 `edge-tts==7.4.1`。會開瀏覽器的工具（capture、lint、stills、cues、render）都經 `scripts/playwright_launch.cjs` 開 Chromium：依序找工作資料夾（從目前目錄往上）、全域模組資料夾（`NODE_PATH`）、skill 所在的 repo，用第一份瀏覽器真的裝好的 Playwright；都沒裝時，錯誤訊息列出每一份試過的。剪輯引擎的套件依 `assets/engine/package-lock.json` 鎖定的版本，**只在工作資料夾裡安裝**，而且只在第 0 步明確執行 `scripts/init_project.sh` 時才裝；`setup:all`、`sync-all` 都不會替這個 skill 裝任何東西。
- 下文的 `scripts/…`、`assets/…`、`references/…` 都是這個 skill 資料夾裡的路徑。

## 原則（以及為什麼）

1. **主體是真實介面，可以「布景」，不可以重畫。**
   - 重畫的 UI 一眼就會被看穿，負責人也會直接否決。
   - 可以在副本裡布景：準備示範資料、補上缺的示範行為、用 `c.stage(css)` 藏掉故事用不到的東西。畫面仍然是真的，只是比較乾淨。
   - 產品自己的錯（跑版、爆版、破圖、功能錯）在副本照規格修好，每個畫面都要看起來正常（capture.md「產品的錯」）。
   - 真實介面說不清楚的地方，可以補畫輔助素材：每一段先問「觀眾要懂什麼、什麼畫面最能表達」，真實介面優先但不是唯一；補畫的界線（同一套視覺語言、不冒充真實的品牌／裝置／人、不暗示產品沒有的功能、不放跟故事無關的氣氛圖）和各家的依據，見 story.md「補畫素材的評估」。
2. **說故事，不是功能導覽。**
   - 目的：觀眾在開頭幾秒認出自己的處境，看到只有這個產品做得到的那一步，最後在畫面上看到開頭的問題被解決；一支片只講一件事。每一點的出處（Google 的 ABCD、Google Play、Google Ads、Apple 的 App Store 預覽影片、Wistia、Duarte）和原文、網址見 story.md 第 2 節。
   - 預設的寫法：一位主角、一個具體情境，走「痛點 → 代價 → 轉折 → 解脫」；賣點放在轉折。不同類型的產品（單一產品的一個任務、多個相連的產品、創作工具的之前與之後、能力或規模）各有例子，見 story.md 第 2 節。
   - 故事用到的部分串成同一件事，不是逐一介紹功能或產品。
   - 每個段落都要答得出「這跟痛點有什麼關係」。為了展示功能才放的段落，觀眾會覺得「硬要」。
3. **看得懂，優先於快。**
   - 「節奏快」是指沒有空轉，不是硬切、也不是快轉。
   - 動作的播放速度，瞬間最多約 1.4 倍。關鍵資訊要停留到旁白唸完。
   - 畫面上有轉圈圖示、光掃文字這類持續動畫時，不要快轉，要精確 1 倍速。快轉會讓動畫看起來「瘋癲、急躁」。
   - 字小不如不要；要放字就放大，例如整頁的章節字卡。
4. **一氣呵成。**
   - 同一段操作是一個連續長鏡頭，鏡頭平滑移動。
   - 同一方向的兩段移動之間不能停頓（負責人會覺得「卡頓」）。兩段不同的文字也不能交叉淡化疊在一起（會有「殘影」）。
   - 產品自己會跳的地方（例如自動捲動、面板瞬間出現），先在擷取時從源頭修掉；修不掉，才在剪輯時補救。
   - 鏡頭路徑交給 `camlint` 檢查，成片交給 `filmcheck` 檢查。
5. **每個素材都要「包裝過」才上場。**
   - 素材要選完整、一看就懂的元件。像「一個色塊裡放一段話」這種東西，本身不構成產品意象。
   - 每個素材都要用實際播放的大小放在審查表上看過。
6. **現代、克制。**
   - 每個效果都要說得出它服務哪個敘事目的。上一支片 v2 的效果加得比 v1 多，反而顯得「硬要」。
   - 用細邊框加短而淡的陰影；不用厚重投影、霓虹框、3D 傾斜、花俏的擦除轉場。
7. **風格每支片重新決定；品質底線不變。**
   - 品質底線就是上面這些原則和 quality-bar。具體的樣子，例如色彩、明暗、字型、要不要章節字卡、轉場的手法、配樂的類型，要依產品的視覺調性和故事的情緒來決定，不必跟上一支片一樣。
   - 理由：負責人要的是「品質達到目標」，不是複製一支片。不同的產品、不同的故事，適合的樣子也不同。
8. **修改只動該動的地方。** 負責人說好的部分要鎖定，每次改完都用 regress 證明它們沒變。
9. **不越權。** 理由同上方「合作方式」的最後一條。
10. **品質第一，其次是速度。**
    - 在品質、完整、準時的前提下，盡量省時間、省運算、省 tokens。
    - 省的方法是減少重做和等待，不是跳過檢查：方向用最便宜的方式先定、只重做變了的部分、能同時做的就同時做。
    - 做法見 `references/efficiency.md`。

## Workflow

### 新片流程

每一步都有關卡，關卡沒過不要往下走。只有標了「負責人」的關卡要給他看，其他關卡都由你自己檢查。

0. **準備**
   - 把 repo 複製到 scratch，依 lockfile 安裝，把產品跑起來。
   - `bash scripts/init_project.sh <workdir> <repo副本>`：建立專案資料夾，把剪輯引擎複製進 `<workdir>/video/`，並在那裡依 lockfile 安裝套件；設計系統用產品 repo 鎖的那一版（引擎自己不帶版本）。這是唯一安裝引擎套件的步驟。
1. **研究與選題**：先把產品弄懂，再決定要講什麼故事。任何產品都一樣（一個 app、一組相連的產品、一個工具或一項能力）：產品檔案寫完才選故事。
   - **先讀產品 repo 的 `docs/film/product-facts.md`**（沒有就照 `references/product-facts-template.md` 建一份）：
     - 觀眾、旁白、已經認可的成片，是已經定案的事。
     - 產品名稱、logo、tagline 是預設值，拍片的人可以換。
     - repo 跟它不一樣時，以它為準。
   - **產品研究**：依 `references/story.md` 第 0 節，實際把產品跑起來點過一遍，整理一份產品檔案（`notes/product.md`，每一點附依據的檔案路徑）：
     - 每個產品和功能（從程式、規格、stories、docs、README 整理）
     - 功能之間（多個產品時，產品之間）怎麼串起來
     - 互動方式（hover 卡片、快捷鍵、AI 流程）
     - 只有這個產品做得到的事
     - 誰在用它
     - 畫面上看得到的錯（功能錯、跑版、爆版、破圖、主控台錯誤），第 3 步在副本修好
     你對產品的了解要比負責人更深。他提過「hover 頭像會出現名片」、「AI 也算一個產品」這類你原本漏掉的事。
   - **痛點研究**：使用者是誰、每天卡在哪裡、不解決會付出什麼代價。
   - **選題**：先想出 3–5 個候選故事，再用 story.md 的評分表比較，選一個。
     - **repo 自己的示範情境只是素材，不是劇本。** 它常常是為了展示功能而寫的，不一定是好故事。
     - 故事需要的人物、對話、任務，之後可以在副本裡補資料。
2. **創意簡報、段落表、旁白稿、風格方向**（關卡：負責人）
   - 這一關只問負責人一件事：故事方向。風格附在提案裡，寫出你建議哪一個；他沒說要換，就用你建議的。
   - **風格方向**：引擎不帶任何預設的外觀，所以風格在這裡先定。做 2–3 個差異大的方向，其中一個以產品本身的風格、調性與配色為出發（人看產品決定，不從 token 自動帶）；每個方向用同一組畫面出定格（`STORY=<片名>-style STYLE=<方向> node scripts/stills.cjs …`）。做法見 story.md 第 6 節。
   - 交給負責人的，是**一頁提案**：故事、另外兩個方向、怎麼拍（時間、畫面、旁白）、2–3 個風格方向（各附定格），有需要時再加上「拍之前要先補的地方」。格式和寫法見 story.md 第 3 節。
   - **段落表的每一段**（`notes/beats.md`）先寫「觀眾這段要懂什麼」，再寫「什麼畫面最能表達」；列出哪幾段補畫、哪些考慮過但不補，各附理由（story.md「補畫素材的評估」）。
   - 提案要具體人話、沒有術語、不重複，兩分鐘看得完。
   - 研究、評分、完整段落表、自檢結果都放在 `notes/`，不放進提案。
   - 在這裡改方向，比片子做完才改便宜幾十倍。
3. **素材需求表，以及讓產品演得出來**
   - 產品還沒接上的線：本來就要做的，在副本裡直接接上；刻意拿掉的，不接；產品從來沒有的，要問負責人。判斷方法見 capture.md。
   - 產品的錯：違反產品自己或設計系統規格的，在副本照規格修好；刻意的設計不改；每一處列進提案和交付，並回報那個 app 的負責人（設計系統的錯走設計系統的 `/consumer-feedback-triage`）。見 capture.md「產品的錯」。
   - 每一段需要哪個畫面、哪個狀態、哪筆示範資料、要布景什麼，見 `references/capture.md`。
   - 缺的示範行為，只在副本裡依照既有的規格和 pattern 接上。
4. **擷取**
   - 用 `scripts/capture.cjs`：虛擬時間、3 倍解析度、逐格擷取。
   - 游標預設用 `c.glide()` 移動；要讓剪輯對準的元件，用 `c.rect()` 記下它的位置。
   - 產品自己會閃、會轉、會動的東西（CSS／WAAPI、SVG 的 SMIL、rAF 驅動的 canvas 和 Lottie、文字游標、平滑捲動、影片，包括 iframe 和 shadow root 裡的）由 capture.cjs 鎖在虛擬時間上；鎖不住的（動態 GIF 等）會印 `SELF-CLOCKED`。見 `references/capture.md` 第 4 節。
   - 正式拍之前，先用 `PROBE=1` 以 1 倍解析度試跑一次流程；擷取放在背景跑，等的時候先寫旁白稿、產生 TTS。
   - 每個 take 都跑一次 `filmcheck.py events <take>` 和 `filmcheck.py cadence <take>`，列出所有瞬變、捲動跳動、閃爍，以及動得不規律的游標、轉圈、影片，能從源頭修的就重拍。
   - 再跑 `filmcheck.py layout cap/out`：拍攝時每個 mark 都做過一次唯讀的版面體檢（文字溢出或被截、疊字、破圖、空白、頁面錯誤）。照第 3 步在副本修好、重拍；刻意的設計在 `notes/` 寫一句。
   - 只重拍有改動的 take。
5. **剪輯**
   - 用 `assets/engine/`（已經由第 0 步複製到 `<workdir>/video/`）。引擎和故事分開：這支片的故事寫成一個故事檔 `video/src/story/<片名>.story.ts`（鏡頭清單、品牌、風格、輸出尺寸、cue 規則、聲音），不改引擎；只屬於這支片的畫面放 `src/story/custom/`。引擎內建的範例故事只用來示範每一種鏡頭。寫法見 `references/edit.md`「換成新故事」。
   - 風格用第 2 步選定的那一個，寫在故事檔的 `style`。引擎本身沒有任何預設的外觀，範例故事的風格只屬於範例故事；這支片沒指定自己的風格，引擎開不起來，`lint.cjs` 會直接說要先定風格。
   - 每次改完鏡頭都跑 `node scripts/lint.cjs`，0 個 error 才往下走。它會抓太快、縮放閃一下、卡頓、殘影，以及「該是 1 倍速卻跳格或重複」。
   - 要看動作時，用 `scripts/clip.sh` 只算那一段（2 秒大約 10 秒），不要每改一次就算全片。
6. **風格定格和素材審查表**（關卡：負責人）
   - 用剪好的實際畫面，確認第 2 步選定的風格套在整支片上的樣子。顏色、陰影、字型和每一段的氛圍都在這支片自己的風格檔，品牌在故事檔的 `brand`（edit.md）。
   - 素材審查表旁邊附上第 2 步的補畫清單：補畫了哪幾段、考慮過但不補的，各附理由。
   - 送 8–12 張關鍵畫面，加上一張把每個英雄元件以實際播放大小排在一起的審查表。
   - 這比整支算完才被推翻便宜很多。
7. **聲音**
   - 旁白、字幕、配樂、混音，見 `references/sound.md`。配樂的段落、調性和每個 mark 的音效寫在故事檔的 `sound`，`cues.cjs` 匯出 cue 時一起寫成 `sound.json` 給 `score.py`。
   - 旁白和字幕只有一份文字來源：`narration.json`。`tts.py` 只重錄有改過的句子；字幕用 `srt.py` 產生，跟混音用同一組時間點。
8. **正式算圖和驗收**
   - 全片只在一輪修改都完成時算一次（worker 數和總格數都會自動決定）。
   - 先存 approved 定格。
   - `python3 scripts/filmcheck.py video film.mp4 --cues out/cues.json` 必須是 PASS（故事的輸出不是 1920×1080 時加 `--size`，例：`--size 1080x1920`）。
   - 移動較多的段落，跑 `python3 scripts/motioncheck.py film.mp4 <開始秒> <長度>`，結果不能出現 STOP-AND-GO。
   - 再依 `references/qc.md` 做人工自審：每個鏡頭的開頭、中間、結尾，加上每個轉場的連續畫面。
9. **交付**
   - MP4（字幕是可開關的軌道），加上 .srt。
   - 文字原始碼：`bash scripts/bundle_project.sh <workdir> docs/film/<片名>` 會把它們收齊到這個資料夾，再照 `docs/film/product-facts.md`「開 PR 的流程」開 PR（沒寫就照 repo 一般的 PR 流程）。影片檔不放進 git。
   - 用負責人的語言精簡說明三件事：這版做了什麼、驗收數字、還有哪些已知的限制。

## 預設值（不必問）

- 1920×1080、60fps；長度由旁白決定，一般 45–75 秒；只做一個版本。
- 旁白用負責人的語言（中文預設 zh-TW），**用免費的 edge-tts**（repo 擁有者 2026-11-30：「旁白先用免費的就好」；影片都只在內部觀看，所以交付時不必註明）。要對外公開，或換成付費服務，由他另外決定。產品 repo 的 `docs/film/product-facts.md` 另有決定時，以它為準。字幕做成可開關的軌道，只有社群靜音版才燒進畫面。
- 風格沒有固定的預設，引擎也不帶任何一套外觀：每支片依產品的視覺調性和故事，從 2–3 個方向裡選定（story.md 第 6 節）；內建範例故事和上一支片的風格都只是例子。配樂由程式生成，不需要授權。
- 只出 16:9。要出 9:16 或 1:1 時，負責人會說；畫面尺寸由故事檔的 `output` 決定，引擎內建一支 9:16 的範例（edit.md「畫面尺寸」）。

## 環境

雲端容器的細節（dev server 會停、proxy、Chromium 參數、算圖時間、port、金鑰）見 `references/environment.md`。最重要的三件事：
- scratch 會被回收，交付時一定要把文字原始碼放進 `docs/film/<片名>/`。
- 金鑰只能透過環境的 credential 設定提供，絕不請負責人貼在對話裡。
- 負責人拒絕過的金鑰，同一個 session 不要再要。

## References

| 檔案 | 用途 |
|---|---|
| `docs/film/product-facts.md`（產品 repo） | 這個 repo 已經定案的事：名稱、觀眾、旁白、已經認可的成片。產品擁有，鏡像不會覆蓋；每個 repo 只有這一份是自己的 |
| `references/product-facts-template.md` | 上面那份檔案的範本，以及從舊的複製版搬過來的步驟 |
| `references/story.md` | 研究、選題評分、簡報、段落表、旁白、tagline 的寫法和自檢題 |
| `references/capture.md` | 素材需求表、布景、產品的錯（找出來、在副本修好、回報）、擷取 API、take 事件清單、版面體檢、從源頭修正 |
| `references/edit.md` | 剪輯引擎、故事檔、鏡頭類型、畫面尺寸、camlint 與校準、遷移步驟與 golden test |
| `references/sound.md` | 旁白服務、試音、寫稿規則、字幕、配樂、混音 |
| `references/qc.md` | 自動驗收和人工自審清單；哪些可以自動擋、哪些一定要人看 |
| `references/feedback.md` | 修改模式：定位、根因、鎖定、證明 |
| `references/quality-bar.md` | 驗收清單：每條規則和它要防止的失誤 |
| `references/efficiency.md` | 品質第一、其次是速度：先用便宜的方式確認、只重做變了的部分、不要等、不浪費 tokens、準時 |
| `references/environment.md` | 雲端容器的注意事項 |
| `scripts/init_project.sh` `scripts/bundle_project.sh` | 建立專案資料夾；把可重建的文字原始碼收齊到 `docs/film/<片名>/` |
| `scripts/capture.cjs` | 真實介面擷取（glide、rect、stage、mark、cutout） |
| `scripts/filmcheck.py` | `video` 成片驗收、`events` 找出變化、`cadence` 找自己會動的東西動得不規律、`layout` 列出拍攝時的版面體檢、`regress` 證明只改了該改的 |
| `scripts/motioncheck.py` | 逐格量測移動，抓「動→停→再動」造成的卡頓，以及太快的移動 |
| `scripts/jumpcheck.py` | 保留舊名稱；跟 filmcheck 的 snaps 用同一個偵測器 |
| `scripts/lint.cjs` | 在剪輯引擎頁面裡跑 camlint |
| `scripts/render.cjs` `stills.cjs` `cues.cjs` | 逐格算圖（worker 數、總格數自動決定）、出定格、匯出 cue（用 `PORT` 指定引擎的 port） |
| `scripts/clip.sh` | 只算某一段時間（2 秒大約 10 秒），用來看動作、跑檢查 |
| `scripts/tts.py` `srt.py` `mix_vo.py` `scripts/mux.sh` | 旁白（只重錄改過的句子）、字幕、混音與響度、封裝 |
| `docs/film/<片名>/`（產品 repo） | 這個 repo 已經認可的成片：旁白和字幕文字（`narration.json`）、回饋紀錄、故事檔、take 腳本。清單在 `docs/film/product-facts.md` |
| `scripts/score.py` `audio.py` `audio_cut2.py` | 配樂和音效，依故事檔的 `sound` 編排（sound.md） |
| `scripts/words.py` | 沒有 DOM 可量時，量文字片段的座標 |
| `scripts/tests/` | 工具自測、引擎的 golden test（the installed immutable governance checker the installed immutable governance checker，要 Chromium；設計系統 repo 裡 the installed immutable governance checker 一行做完）、合成 take；`test_story_engine` 不開瀏覽器比範例故事的 cue 清單和 camlint 報告；`test_layout_check.cjs` 驗版面體檢的判準；the installed immutable governance checker 用真的 Chromium 驗擷取工具的鎖定和版面體檢（含體檢只讀不寫）。設計系統 repo 的 CI 每個 PR 跑：`verify-browser-film` 跑 the installed immutable governance checker、the installed immutable governance checker、`test_story_engine` 與 `test_filmcheck` `test_jumps` `test_motioncheck` `test_srt` `test_cadence` `test_self_clocked_judge`，不需要瀏覽器的自測（含 `test_layout_check`）在 verify-static |
| `assets/engine/` | 剪輯引擎；故事在 `src/story/`（內建一支中性的範例故事：虛構的 Acme 團隊上線前的一句承諾，只示範每一種鏡頭，品牌和 logo 都是佔位，風格只屬於範例故事；另有它的 9:16 短版） |
| `assets/takes-examples/` | 範例故事的 take 腳本（示範擷取 API；網址、標籤和示範資料只是示意） |
