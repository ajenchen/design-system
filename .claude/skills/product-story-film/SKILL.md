---
name: product-story-film
description: 用產品 repo 跑起來的真實介面，做出有故事、打中痛點、能和 Notion、Figma、Slack、ClickUp、Jira、Facebook、Instagram 的官方影片比肩的產品宣傳片（約 60 秒，含旁白、配樂、可開關字幕）。使用者說要做宣傳影片、產品影片、介紹片、形象片、launch／promo／teaser／trailer video、「把這個情境拍成影片」、「做一支像 Notion 那樣的片」時使用；修改這類影片（「30 秒那裡不順」「旁白聽起來像別的字」「換一個情境再做一支」）、或替成片做逐格驗收時也使用。不適用：調整介面元件本身的動畫或互動、為 bug 錄螢幕、PR 用的短 GIF、剪輯實拍影片。
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/product-story-film/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**user 主動叫的服務**(`on-demand`,理由寫 `service`):做原型、拍片、交付包、指定的獨立審查……是 user 要的產出,不是防線,可以 user 叫才跑;但說明不得宣稱定期 / 自動」 -->

# 產品故事影片

**用真的產品，說一個打中痛點的故事；每一格停下來看都經得起檢查。**

負責人在意的順序：
1. 故事打中痛點，第一次看就懂。
2. 一氣呵成，沒有任何突兀的變化。
3. 每個素材都有質感，一看就知道是什麼。
4. 現代、克制的視覺語言。

## 跟這位負責人合作的方式（先讀）

- **負責人給目標，不給步驟。** 自己判斷「世界級」需要什麼，然後直接做。只有真正的產品取捨才問，例如故事方向、要不要付費的服務。一次只問一件事，並附上你的建議。
- **你是品管，不是負責人。** 每次給負責人看之前，自動檢查都要通過，你也要先逐格看過。負責人看得很細，半截文字、hover 工具列、閃一下的選單都算失誤。負責人抓到的每一個問題，都代表 [quality-bar](references/quality-bar.md) 漏了一條。
- **誤會負責人的意思，代價很高。** 負責人指出一個時間點時，先用影格證據確認負責人看到的是什麼，再動手（[feedback](references/feedback.md)）。
- **負責人說「其他都很好」，其他部分就鎖定。** 只改該改的，並用 `filmcheck.py regress` 證明其他地方沒變。
- **不越權。** 只在 scratch 副本上工作，不改原 repo，不 commit。只有交付時例外：文字原始碼收進 `docs/film/<片名>/` 並開 PR。負責人說已經回報過的 bug，不要再回報。

## When to run

| 模式 | 什麼時候 | 從哪裡開始 |
|---|---|---|
| A. 新片 | 新產品、新情境 | 下方「新片流程」第 0 步 |
| B. 依回饋修改 | 已經有片，負責人給了回饋 | [feedback](references/feedback.md) |
| C. 只做驗收 | 有一支片要檢查 | [qc](references/qc.md) |

上次的工作資料夾已經不在時（雲端容器會被回收），用 `docs/film/<片名>/` 重建，同樣的 take 腳本會拍出同樣的影格：

1. 把產品 repo 的副本放到 `notes/source.json` 記的 commit，在副本裡 `git apply` 那支片的 `notes/repo.patch`。
2. 跑 `scripts/init_project.sh` 建好工作資料夾，再把那支片的 `video/src/`、`cap/takes/`、`notes/`、`narration.json` 覆蓋回去，`owner-feedback.md` 放回 `notes/`。不要從引擎內建的範例故事開始改。

## Preconditions

- **這個 skill 是設計系統擁有、鏡像到每個產品 repo 的。** 產品 repo 裡的 skill 資料夾在升級時整份覆蓋，`governance:check` 也會整份比對雜湊：不要在裡面改檔、裝套件或放產出。skill 本身要改，回報給設計系統。
- **產品專屬的事只住在產品 repo 的 `docs/film/`**，鏡像不會碰：
  - `docs/film/product-facts.md`：名稱、logo、tagline 的預設（可以換），以及觀眾、旁白、已經認可的成片等已定案的事。還沒有這份檔案，就照 [product-facts-template](references/product-facts-template.md) 建一份，交給 repo 擁有者確認。
  - `docs/film/<片名>/`：每支片的文字原始碼（旁白稿、回饋紀錄、take 腳本、故事檔）。
- **工具**：Node（跟產品 repo 同一版）、Playwright 的 Chromium、ffmpeg 和 ffprobe、python3 加上 numpy 和 Pillow；旁白要 `edge-tts==7.4.1`。會開瀏覽器的工具（capture、lint、stills、cues、render）都經 `scripts/playwright_launch.cjs` 開 Chromium：依序找工作資料夾（從目前目錄往上）、全域模組資料夾（`NODE_PATH`）、skill 所在的 repo，用第一份瀏覽器真的裝好的 Playwright；都沒裝時，錯誤訊息列出每一份試過的。
- 下文的 `scripts/…`、`assets/…`、`references/…` 都是這個 skill 資料夾裡的路徑。雲端容器的注意事項見 [environment](references/environment.md)。

## 原則（以及為什麼）

1. **主體是真實介面，可以布景，不可以重畫。** 重畫的介面一眼就會被看穿。真實介面說不清楚的地方才補畫（story.md「補畫素材的評估」）。
2. **說故事，不是功能導覽。** 每個段落都要答得出「這跟痛點有什麼關係」，答不出就刪。
3. **看得懂，優先於快。** 「節奏快」是沒有空轉，不是硬切或快轉。動作的播放速度，瞬間最多約 1.4 倍；畫面上有轉圈、影片、閃爍的游標時，維持 1 倍速。
4. **一氣呵成。** 同一段操作是一個連續長鏡頭。產品自己會跳的地方，先在擷取時從源頭修，修不掉才在剪輯補救。
5. **每個素材都要包裝過才上場。** 選完整、一看就懂的元件，用實際播放的大小看過。
6. **現代、克制。** 每個效果都說得出它服務哪個敘事目的。
7. **風格每支片重新決定，品質底線不變。** 負責人要的是品質達到目標，不是複製上一支片。
8. **修改只動該動的地方。**
9. **品質第一，其次是速度。** 省的方法是減少重做和等待，不是跳過檢查（[efficiency](references/efficiency.md)）。

每一條怎麼驗收、防止哪一種失誤，見 quality-bar。

## Workflow

### 新片流程

開工前先讀一次 [quality-bar](references/quality-bar.md)、[efficiency](references/efficiency.md) 和 [environment](references/environment.md)，之後每一步只讀那一步列的檔。每一步都有關卡，沒過不要往下走。只有標了「負責人」的關卡要給負責人看，其他由你自己檢查。

0. **準備**　把 repo 複製到 scratch，依 lockfile 安裝，把產品跑起來。再跑 `bash scripts/init_project.sh <workdir> <repo副本>`：它建立工作資料夾，把剪輯引擎放進 `<workdir>/video/` 並安裝引擎的套件。只有這一步會裝引擎套件，而且只裝在工作資料夾裡。
1. **研究與選題**（讀 [story](references/story.md) 第 0 節）　先把產品弄懂，再決定要講什麼故事。讀 `docs/film/product-facts.md`，實際點過產品寫成 `notes/product.md`，再從 3–5 個候選故事評分選一個。
2. **提案**（關卡：負責人；讀 story 第 1–7 節）　寫簡報、段落表和旁白稿，做 2–3 個差異大的風格方向，各附同一組畫面的定格。交給負責人的是一頁提案，只問一件事：故事方向。風格寫出你建議哪一個，負責人沒說要換就用它。在這裡改方向，比片子做完才改便宜幾十倍。
3. **素材需求表**（讀 [capture](references/capture.md) 第 1–2 節）　每一段需要哪個畫面、哪筆資料、要布景什麼。產品還沒接上的線和產品的錯，依那兩節判斷要不要在副本裡補。
4. **擷取**（讀 capture 第 3–6 節）　先用 `PROBE=1` 試跑流程，再正式拍。每個 take 拍完跑 `filmcheck.py events`、`cadence`、`layout`，能從源頭修的就重拍。產品自己會閃、會轉、會動的東西由 `capture.cjs` 鎖在虛擬時間上。鎖不住的分兩種：偵測得到的會印 `SELF-CLOCKED`，偵測不到的靠 `cadence` 和人工抽查（capture 第 4 節）。
5. **剪輯**（讀 [edit](references/edit.md)）　引擎和故事分開：這支片的故事寫成一個故事檔 `video/src/story/<片名>.story.ts`，不改引擎。每次改完鏡頭都跑 `node scripts/lint.cjs`，0 個 error 才往下走。要看動作時用 `scripts/clip.sh` 只算那一段。
6. **風格定格和素材審查表**（關卡：負責人）　送 8–12 張剪好的關鍵畫面，加上一張把每個主角元件以實際播放大小排在一起的審查表，旁邊附補畫清單（補畫了哪幾段、考慮過但不補的，各一句理由）。這比整支算完才被推翻便宜很多。
7. **聲音**（讀 [sound](references/sound.md)；`product-facts.md` 還沒定聲音時，試音是負責人的關卡）　旁白、字幕、配樂、混音。旁白和字幕只有一份文字來源：`narration.json`。
8. **算圖和驗收**（讀 [qc](references/qc.md) 與 quality-bar）　這一輪修改都完成才算全片。`filmcheck.py video` 要 PASS，再做人工自審。
9. **交付**　MP4；有旁白的片另附 .srt。跑 `bash scripts/bundle_project.sh <workdir> docs/film/<片名>` 收齊文字原始碼，再照 `docs/film/product-facts.md`「開 PR 的流程」開 PR（沒寫就照 repo 一般的流程）；影片檔不放進 git。用負責人的語言精簡說明三件事：這版做了什麼、驗收數字、已知的限制。

## 預設值（不必問）

負責人這次有說的，照負責人說的。沒說就用下面的預設：

- **尺寸**：1920×1080、60fps，只做一個版本。負責人要 9:16 或 1:1 時，改故事檔的 `output`（edit.md「畫面尺寸」）。
- **長度**：由旁白決定，一般 45–75 秒。負責人指定了長度，或這支片沒有旁白時，先定長度，再決定放得下幾個段落；放不下就刪段落，不加快播放【AI 推導】。
- **旁白**：用負責人的語言（中文預設 zh-TW），服務照 sound.md「旁白服務」目前的決定。負責人說不要旁白時，做法見 sound.md「沒有旁白的片」。
- **字幕**：做成可開關的軌道，預設不顯示。只有負責人要社群靜音版時，才另外燒一份（sound.md「字幕」）。
- **風格**：沒有固定的預設，每支片從 2–3 個方向選定（story.md 第 6 節）。
- **配樂**：由程式生成，不需要授權。

## References

| 檔案 | 什麼時候讀 |
|---|---|
| `references/story.md` | 第 1–2 步。`references/story-sources.md` 是它的出處，有人問依據時才讀 |
| `references/capture.md` | 第 3–4 步 |
| `references/edit.md` | 第 5 步 |
| `references/sound.md` | 第 7 步 |
| `references/quality-bar.md`、`references/qc.md` | quality-bar 開工前讀一次；第 8 步照兩份逐條驗 |
| `references/feedback.md` | 模式 B |
| `references/efficiency.md`、`references/environment.md` | 開工前讀一次 |
| `references/product-facts-template.md` | 產品 repo 還沒有 `docs/film/product-facts.md` 時 |
| `scripts/tests/` | 只有改這個 skill 的工具或引擎時才跑（edit.md「改引擎：golden test」） |

每支工具怎麼用，寫在用到它的那份 reference 和它自己的檔頭。
