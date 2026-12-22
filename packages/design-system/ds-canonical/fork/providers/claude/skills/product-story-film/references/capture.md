> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
# 素材需求、布景與擷取

## 1. 素材需求表

在寫任何 take 腳本之前，先把段落表的每一段，對應到產品裡一個具體的狀態：

| 段落 | 需要的畫面狀態 | 來源 | 布景 | 要記下的 rect |
|---|---|---|---|---|
| 承諾 | 群組聊天室，我的回覆剛送出 | 既有的 demo 資料 | 藏掉 AI 浮動按鈕 | `REPLY_BUBBLE`、`COMPOSER` |
| 轉折 | AI 面板：提問、思考、找回承諾 | 副本裡補上「AI 建立任務」 | — | `AI_PANEL`、`AI_FOUND` |

「來源」欄只會是以下其中一種：
- 已經有
- 需要示範資料
- 需要在副本裡補上示範行為
- 需要補畫輔助素材

需要補的示範行為，要照 repo 既有的規格、pattern 和 SSOT 資料來接，並且只接在副本裡。不改 `node_modules`，也不改原 repo。

### 產品還沒接上的線

故事需要的某一步，在現在的產品裡走不通時，先判斷它屬於哪一種：

| 情況 | 怎麼判斷 | 怎麼做 | 要不要問負責人 |
|---|---|---|---|
| **本來就要做，只是還沒接上** | 規格寫了、程式註解寫了（例：AI 建任務的程式裡寫著「接上 Tasks 的是另一個 PR」），或介面上已經有入口 | 在副本裡照原本的設計接上 | **不用問**。他說過：「規格和示範和邏輯和 pattern 就是已經在那邊了，只差你做不做而已。」在提案裡用一句話列出來 |
| **刻意拿掉的** | 有負責人的決定紀錄（例：Chat 分頁沒有 AI 面板，是負責人 2026-10-23 要求拿掉的） | 不要接回來，故事改走別條路 | 不用問，照他的決定做 |
| **產品從來沒有，要新發明** | 規格、程式、介面都找不到 | 優先換一個不需要它的故事，評分表的「拍得出來」給 1 分。非用不可的話，併進第一關的那一個問題裡問 | **要問**。示範一個產品沒有的功能，是產品上的決定 |

**賣點靠的那一步，如果是在副本裡接上的，提案要明說。** 影片是給內部同仁看的，他們看完可能會去試，然後發現正式產品還沒有。要不要排進產品，由那個 app 的負責人決定（看 `.github/CODEOWNERS`）。skill 不去改產品。

## 2. 布景：讓真實畫面乾淨

可以做的事：
- **示範資料**：依照選定的故事，在副本裡補上人物、對話、任務。不要被 repo 現有的 demo 綁住。名字、時間、內容都要像真的工作，不要用 Option A／B／C 這種佔位資料。
  - 這些修改只放在副本裡。repo 的示範資料（依據的檔案寫在 `docs/film/product-facts.md`）通常是所有 app 共用的唯一依據，要改它是 repo 擁有者的決定。
- **`c.stage(css)`**：錄影前藏掉故事用不到的東西，例如未讀徽章、無關的面板、浮動按鈕。
- **語系與時間**：在 take 的 `config` 設好 `locale` 和 `timezone`，避免英文介面裡跳出中文的 placeholder，或畫面上出現 UTC 時間。

不可以做的事：
- 改變產品的外觀或行為，讓畫面看起來比真的好。布景只能拿掉雜訊，不能偽造介面。
- 讓已知的設計系統 bug 入鏡。照規格在副本修好（下一節）；不能照規格修的，換一個狀態、換一個取景來避開；都不行時，交付時說一聲。

### 產品的錯：找出來，在副本修好

**負責人要的是每個畫面看起來都合理、正常，看不出任何 bug 或破版。** 他的原話（2026-12-03）：「會主動發現產品本身可能有一些 bug 或是跑版或是爆版／然後主動自動在副本裡面修正並確保每個畫面看起來都合理且正常／且可以完全表達影片想傳達的畫面看不出有任何 bug 或是破版或是奇怪的地方」。

**什麼時候找**：產品研究時（story.md 第 0 節「畫面上看得到的錯」），以及每個 take 拍完之後（`filmcheck.py layout`，見第 5 節，加上逐張看定格）。要找的：功能錯、跑版、爆版（文字溢出或被截、元件重疊、被容器或取景裁切、空白或破圖、主控台錯誤）。

**怎麼處理**（判準跟上面「本來就要做，只是還沒接上」同一條：照規格做是還原設計，不是讓畫面比真的好）：

| 情況 | 怎麼判斷 | 怎麼做 |
|---|---|---|
| 違反產品自己或設計系統的規格 | 規格（`*.spec.md`、元件文件、產品文件）寫了應該是什麼樣子，畫面不是 | 在副本照規格修到畫面正常 |
| 刻意的設計 | 有決定紀錄，或規格就是這樣寫（例：長標題用刪節號） | 不改；在 `notes/` 寫一句它是刻意的 |
| 規格沒寫的外觀或行為 | 找不到規格 | 不改（上面「不可以做的事」第 1 條）；換一個狀態或取景避開，都不行時交付時說一聲 |

每一處修正：
- 列進提案的「拍之前要先補的地方」和交付（副本的修改由 the installed immutable governance checker 收進 `notes/repo.patch`，每一處附一句說明）。
- 回報那個 app 的負責人（看 `.github/CODEOWNERS`）。設計系統的錯，回報給設計系統，由它的 `/consumer-feedback-triage` 分流。
- 負責人說已經回報過的，不要再回報（SKILL.md「不越權」）。

## 3. 擷取 API（`scripts/capture.cjs`）

```js
module.exports = {
  config: { base: 'http://localhost:5181/', locale: 'en-US', timezone: 'Asia/Taipei', time: '2026-11-29T09:20:00+08:00' },
  async run(c) {
    await c.goto('#/chat', 1500)                // 不錄影：讓產品在虛擬時間裡開機
    await c.stage('.ai-fab{display:none}')      // 布景
    await c.place(900, 600); c.showCursor(true)
    const btn = c.page.getByRole('button', { name: 'Send' })
    await c.rect('SEND', btn)                   // 存進 meta.rects，剪輯直接拿來用
    const b = await btn.boundingBox()
    await c.glide(b.x + b.width / 2, b.y + b.height / 2, 24)  // 畫出來的游標平滑移動，真的指標不經過任何東西
    c.mark('send')                              // cue：配樂、音效、剪輯都用得到
    await c.click(12)
    await c.hold(60)
  },
}
```

| 方法 | 用途 |
|---|---|
| `goto(hash, settleMs)` | 開啟頁面，在虛擬時間裡等產品開機（不錄影） |
| `settle(ms)` / `hold(n)` | 不錄影地讓時間往前走／錄 n 格 |
| `place(x, y)` | 游標和真的指標一起瞬移到某個位置，不錄影 |
| `glide(x, y, n)` | **預設的移動方式**：畫出來的游標平滑移動 n 格。真的指標先停到頁面外面，最後一格才落到目標上，所以路上的清單不會出現 hover 工具列 |
| `moveTo(x, y, n)` | 真的指標沿著路徑移動，經過的東西都會被 hover。只在 hover 本身就是重點時才用（例如停在頭像上叫出名片） |
| `down()` `up()` `click(holdFrames)` `type(text, framesPerChar)` `press(key)` | 操作 |
| `showCursor(bool)` | 只在角色真的在操作時顯示游標 |
| `mark(name)` | 在目前這一格做記號 |
| `rect(name, locator)` | 記下元件在目前這一格的矩形（CSS px）。比從像素量更準，而且每次重拍都會重新記 |
| `stage(css)` | 布景 |
| `cutout(name, box, radius)` | 把元件裁成 PNG，給拼貼和回顧畫面用 |

其他規則：
- 每次重拍都會清空那個 take 的資料夾，所以新舊影格不會混在一起。
- `PROBE=1` 會用 1 倍解析度快速試拍，用來確認腳本流程是對的。

## 4. 動畫要鎖在虛擬時間上

每一格截圖花的真實時間都不一樣，所以照真實時間跑的動畫，在片子裡會忽快忽慢、亂閃，看起來像壞掉（負責人 2026-12-01：「轉圈的動畫, focus 時會閃爍的游標，動畫在影片中就會變得非常奇怪,看起來很像是壞掉的樣子」）。`capture.cjs` 每一格都把產品自己會動的東西放到同一個虛擬時間上，iframe 和 shadow root 裡的也一樣：

| 種類 | 怎麼鎖 | 依據 |
|---|---|---|
| CSS transition、keyframes、WAAPI | 每格暫停，設到虛擬時間；照產品自己的意思走：產品暫停的（`Animation.pause()`、`animation-play-state: paused`）停在原處，`reverse()`、改 `playbackRate`／`updatePlaybackRate()`、設 `currentTime` 都接著走，不會跳回或跳格。產品啟動或改動畫、開始平滑捲動，一律從正在準備的那一格算起，不從被呼叫的那一刻（`frameClock`），所以 `reverse()`、變速要到下一格才看得到，跟 CSS 的 play-state 一樣 | `document.getAnimations()` 看不到 shadow tree 裡的，所以另外記下每個 shadow root；iframe 各自同步。產品對動畫做的事，靠包住 `Animation` 的這幾個方法得知（`capture.cjs` 的 `hookAnimations`，自測 `scripts/tests/test_capture_selfclock.cjs`）。從那一格算起，是因為 `ResizeObserver`、`IntersectionObserver`、捲動事件、`animationend` 這些回呼由 Chromium 照真實時間派發，同一個 take 會落在那一格裡不同的時刻，以前重拍會差到一格（2026-12-22，同一個 take 拍 8 次，2 次不同）；瀏覽器自己也是下一格才開始播（[Web Animations：pending play task](https://www.w3.org/TR/web-animations-1/#playing-an-animation-section)） |
| 捲動驅動的動畫（`animation-timeline: scroll()`） | 不碰：它跟著捲動位置走，捲動已經在虛擬時間上 | 以前被當成時間動畫暫停，捲動時會卡住 |
| SVG 原生動畫（SMIL） | 每個 `<svg>` 暫停後逐格設時間 | 它走真實時間，也不在 `getAnimations()` 裡。以前漏了它，AI 的轉圈圖示看起來「瘋癲」 |
| `requestAnimationFrame`（canvas、Lottie、用 JS 推的動畫） | 每個輸出格剛好跑一次，時間戳就是那一格的時間 | Playwright 的 page.clock 以 16 ms 為一格，每 24 格會多跳一格 |
| 文字游標 | 關掉瀏覽器自己的閃爍（CSS `caret-animation: manual`），改用 Web Animation 照 Chromium 的節奏重播：亮 500 ms、暗 500 ms；聚焦、打字、選取改變時，從「亮」重新開始。打字時一直是亮的。重新開始的時刻是造成它的那個動作的虛擬時間（take 的點擊、按鍵送出後立刻查一次游標在哪；產品自己移動游標的，下一格查到），不看 Chromium 何時派發 `selectionchange`。`type="email"`、`type="number"` 的輸入框讀不到游標位置（`selectionStart` 是 null）：take 的按下與移動游標的鍵（方向鍵、Home、End、PageUp、PageDown）一律在那一刻重新開始，產品用程式改了值的下一格重新開始；產品自己在這兩種框裡移游標、值沒變的，看不到、不重新開始；有沒有選取一段字從文件的選取（`getSelection().type` 是 `Range`）讀，選取時沒有游標 | Chromium `layout_theme.h` 的 `caret_blink_interval_` 是 500 ms；`frame_selection.cc` 每次選取改變都先 `StopCaretBlinkTimer()` 再重新開始。`selectionchange` 是 Chromium 另外排進工作佇列、照真實時間派發的事件，以前跟著它重新開始，同一個 take 拍兩次游標可能差一格（CI run 50126798998：最後一個鍵之後剛好 500 ms 的那一格，四次拍攝兩亮兩暗；`scripts/tests/self_clocked.sh` 現在要求動作後剛好 30 格熄，文字框與 email 框裡按 ArrowLeft 也一樣）。HTML 規定 `selectionStart` 不適用於 email、number 兩種輸入框（[HTML input](https://html.spec.whatwg.org/multipage/input.html#concept-input-apply) 各型別的「do not apply」清單），不適用時讀出來是 null（[selectionStart getter](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#dom-textarea/input-selectionstart) 第 1 步）。`caret-animation` 要 Chrome 140 以上（[MDN](https://developer.mozilla.org/docs/Web/CSS/caret-animation)、[Chrome 140](https://developer.chrome.com/release-notes/140)）；Chromium 太舊時，capture 直接報錯停下，不會默默錄出亂閃的游標 |
| 平滑捲動：`scroll-behavior: smooth`、`scrollTo`／`scrollBy`／`scrollIntoView` 帶 `behavior: 'smooth'`、對 smooth 容器設 `scrollTop` | 先瞬間捲到終點量出位置，放回原處，再照 Chromium 程式捲動的曲線在虛擬時間上重播 | `cc/animation/scroll_offset_animation_curve.cc`：長度是 √(捲動距離 px) / 60 秒，最長 1.5 秒（`cc/base/features.cc`），曲線 cubic-bezier(0.4, 0, 0, 1) |
| 播放中的 `<video>`、`<audio>` | playbackRate 設成 0（產品看到的仍然是「播放中」），從開始播的位置起，每格 seek 到虛擬時間，等 seek 完成才截圖。開始播的位置 = 最後一次停著時的位置；播完再 `play()` 從頭（HTML 規格：播完時 `play()` 先 seek 回最早的位置） | 媒體照真實時間播。seek 要伺服器回應 range 請求：不回應的（例如 `python3 -m http.server`）影片的可 seek 範圍只有 `[0, 0]`，每次 seek 都落回 0，影片停在第一格，capture 不會報（2026-12-04，`scripts/tests/self_clocked/serve.py`） |

等待中的轉圈出不出現，照產品原本的行為，不要為了影片去改它；要顧的只是它的速度和連續性（負責人 2026-12-01：「還在等的轉圈我覺得完全沒問題沒毛病，那就是一個自然現象」）。

**鎖不住的**（照真實時間跑）：capture 會印 `SELF-CLOCKED`，也寫進 meta.json 的 `selfClocked`：
- 動態圖片：GIF、APNG、動態 WebP／AVIF，以及裡面有 SMIL 或 CSS 動畫的 SVG。從網路載入的，看回應的內容判斷；`data:` 網址的圖不會有回應事件（Playwright 1.59.1 `crNetworkManager.js` 的 `_onRequest` 直接略過 data: 網址），`blob:` 網址有沒有沒實測過，所以兩種都另外每 30 格、和拍完時，在頁面裡找 `<img>`（含 `<picture>` 選中的那張）、SVG `<image>`、`style` 屬性和讀得到的樣式表裡的 `url(...)`，抓下來判斷。
- 沒有值的 `<progress>`（瀏覽器自己畫的來回動畫）。

**鎖不住、也偵測不到的**，要靠下面的自動檢查和人工抽查：Web Worker 裡的動畫（OffscreenCanvas、worker 裡的計時器）、跟著 `AudioContext` 時鐘走的動畫、用滑鼠滾輪或鍵盤捲動時瀏覽器自己的平滑捲動、網址 `#片段` 導覽的平滑捲動、寫在別的網域樣式表裡（讀不到內容）的 `data:`／`blob:` 動態背景圖、先畫進 canvas 再顯示的動態圖、產品等網路回應或排進佇列的工作落在哪一格（同一格裡早到晚到拍出來一樣，跨到下一格就差一格；動作之後先在 take 裡等到看得見的結果，例如 `await p.locator(…).waitFor()`，再 `hold`）。take 裡要捲動，就用 `scrollTo`／`scrollIntoView`，或逐格設定位置；逐格設定時用 `scrollTo({ top, behavior: 'instant' })`，因為對 smooth 容器設 `scrollTop` 會跟瀏覽器一樣變成平滑捲動。

**擷取完一定要跑**：
```
python3 scripts/filmcheck.py cadence cap/out/<take>
```
它找「自己會動的東西動得不規律」：閃爍間隔忽長忽短、或快到像在閃（游標、閃爍的點、兩格的 GIF），轉圈每格的變化量忽大忽小，動一動停幾格再動。結果是 FAIL 時：
- 那個區域是 `selfClocked` 裡的東西：換一個取景避開它，或等它結束再拍；都不行，交付時說明。不要為了影片改產品的外觀。
- 不是：那是一種新的、自己有時鐘的動畫。找出它的時鐘，補進 `capture.cjs`，在 `scripts/tests/self_clocked.sh` 的測試頁加上同一種東西，然後重拍。

它看不出「速度穩定但不對」（例如每格固定轉太多）。這種情況靠上面的鎖定，以及剪輯時 camlint 的 live animation 規則（edit.md）。

meta.json 另外有兩個欄位給剪輯用：`t` 是每一格的虛擬時間（ms），`live` 是每一段「畫面上有一直在動的東西」（轉圈、影片、閃爍的游標）的原始格範圍和位置。camlint 用它們檢查剪輯有沒有讓這些東西停住、倒退或變速。

`SELF_CLOCK_FIX=0` 會關掉上面 2026-12 加的鎖定（rAF、游標、平滑捲動、媒體、iframe、shadow root），只給 `scripts/tests/self_clocked.sh` 當對照組用，正式擷取不要設。

**重拍是確定性的**：同一個 take 重拍，marks、游標、總格數都會完全一樣。所以修好擷取工具之後重拍，剪輯不必重做。

## 5. 擷取後：take 事件清單

```
python3 scripts/filmcheck.py events cap/out/<take>
```

這個指令會列出 take 裡每一段變化，分成以下幾類：
- 整個畫面的變化
- 局部的變化：附上區域，瞬間發生的會標 `instant`
- 捲動：附上距離
- 單格突跳（SNAP）
- 閃爍（FLICKER）和單格雜訊（GLITCH）
- capture 鎖不住的東西（SELF-CLOCKED，見第 4 節；有的話要跑 `cadence`）

看到下面這些，要先處理再進剪輯：

| 看到的 | 最好的處理方式 | 退而求其次 |
|---|---|---|
| 產品自己的捲動跳動（例：AI 回答一出現，面板瞬間往上捲 85px） | 剪輯時用 `scrollFx`，做成真的捲動，並跟鏡頭的下一段移動合成同一條曲線。底下的 take 照常播，轉圈圖示不會斷（第一支認可成片最後就是這樣做的，見 edit.md）。也可以在擷取時，就把那次捲動做成多格的緩動（參考 `story_flow.cjs` 捲動看板欄的寫法） | 沒有 `split` 的交叉淡化：會有殘影，不要用 |
| 選單、追蹤者清單在閃 | 找出原因（hover 進出、重新渲染、動畫重播），重拍時讓它保持穩定 | 換一個取景避開 |
| hover 工具列、半截的選單淡出 | 改用 `glide` 重拍 | 讓剪輯的取景避開 |
| 面板、對話框瞬間出現 | 這是正常的產品行為 | 剪輯時用 `jump` 加上原地淡入淡出 |

注意：如果一份清單每一列都長得很像，hover 高亮從一列移到下一列時，可能也會被判讀成「捲動」。要用 `區域` 和原始影格確認。

### 版面體檢

```
python3 scripts/filmcheck.py layout cap/out            # 全部的 take；也可以給單一個 take 資料夾
```

`capture.cjs` 在每個 `c.mark()` 和每段結尾，用 DOM 唯讀檢查一次畫面（只讀樣式和位置，不改畫面，所以影格跟沒檢查時一樣；設計系統 repo 的 CI 每個 PR 用 `scripts/tests/self_clocked.sh` 證明：同一個 take 體檢開、關各拍兩次，每一格都有一份開著拍的與一份關著拍的逐位元組相同；拍攝自己偶爾有一格重現不了，四份最多一格不全相同），寫進 take 的 `meta.json`（`layout`）。`layout` 子命令把它列出來，每一列寫出元素、文字、在哪幾個 mark 看到：

| 等級 | 種類 |
|---|---|
| ERROR | 文字跑出自己的框、被自己的框截掉（沒有刪節號）、被會裁切的容器截掉一部分；同一層的兩段文字疊在一起（只算看得到的部分：被格子裁切的刪節號文字、捲出捲動區的列，和旁邊的字不算疊）；破圖（載完卻沒有像素）；整個畫面空白；頁面沒攔截的錯誤 |
| note | 刪節號或多行截斷（多半是刻意的）、還在載入的圖、主控台錯誤 |

判準沿用設計系統自己的量具：超出會裁切的容器 0.5px 就算，被藏起來的溢出跟露出來的一樣是壞的（`perform the equivalent check described in the common product instruction (overflow-indicator-containment.mjs is DS-author-only)`）；破圖 = 載完、naturalWidth 為 0、不是 SVG（`scripts/lib/launch-browser.mjs`；這兩支量具是 DS repo 專用，使用端照本句的判準量）。捲動區裡捲不到的內容、整段在裁切框外的（輪播的下一張）、浮層蓋在頁面上，都不算。

跟 `events`、`cadence` 一樣：**能從源頭修的，照上一節在副本修好、重拍**；刻意的設計留著，在 `notes/` 寫一句為什麼。exit 2 表示有 take 或某個時刻沒檢查到（體檢加進來之前拍的，或當下跑不了）：重拍或逐張看那幾格，不能當成沒有問題。看不到的：iframe 和 closed shadow root 裡的字、CSS 背景圖、畫在 canvas 上的字，靠 qc.md 的逐張看定格。

## 6. 量座標

- 優先在擷取時用 `c.rect()` 記下來。
- DOM 量不到的東西（某一行文字裡的幾個字）用 `scripts/words.py` 量。
- UI 確切在哪一格變化，用 `filmcheck.py events` 找，不要手動去比對相鄰的影格。
