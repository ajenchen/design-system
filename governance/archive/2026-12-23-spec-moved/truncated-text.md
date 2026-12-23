# truncated-text.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 抽成共用元件與公開的經過

規則留在 `truncated-text.spec.md`「公開與用法(2026-12-05)」。

**定位**:「單行文字**可能**溢出容器 → 溢出時 `text-ellipsis` 截斷 + **僅截斷時**顯示 tooltip 補全」的共用引擎與呈現層。收斂 Breadcrumb label / DataTable 純文字 cell / Tag 三處**先前逐字重複**的截斷偵測 + tooltip 邏輯為單一 SSOT(2026-07-19 commit `75a66819` 記為 user 拍板抽取、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導)。

| 底層量測引擎 | **`useTruncated(options?)` hook**(public,`hooks/use-truncated`)| 全 DS 共用單一 `ResizeObserver`(dispatch 到 per-element callback,`WeakMap`)+ `isTruncated` 狀態機 + 二次量測時序。回 `{ ref, isTruncated }` | DS 自建(跨元件共用一個 observer)([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/typography/index.en-US.md#L195)) |

`TruncatedText` / `TruncatedTextProps` 是**公開**的組合 primitive,從 root 匯入:`import { TruncatedText } from '@qijenchen/design-system'`(子路徑 `@qijenchen/design-system/patterns/element-anatomy` 照舊可用)。2026-12-05 前標 `@internal`、只有子路徑,但 DS 規則已要消費端用它 —— `packages/design-system/src/components/DataTable/data-table.spec.md`「十一、Cell 單行截斷原則」(自訂 cell 要截斷)與 `packages/design-system/src/patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」(產品自己的標題列,標題 = `TruncatedText`)—— 一邊說內部、一邊叫下游用,下游只能各自重寫一份「截斷才出提示」(2026-12-05 下游回報),所以改成公開。判準照 `packages/design-system/ds-canonical/rules/ui-development.md`「Public component vs Internal primitive」(b) 組合 primitive:有 standalone 的產品用法、consumer 把自己的字塞進去。

選哪一層:**截斷的那段字本身就是提示的觸發點** → `<TruncatedText>`;觸發點 ≠ 量測元素(整個 tag 是觸發點、裡面的字才會截斷)、或要自訂 a11y → `useTruncated` 自組(同下方 Tag)。

**為何兩層**:Breadcrumb / DataTable 結構同構(截斷 span 即 tooltip trigger)→ 用 component;Tag 因 **trigger(整個 tag root)≠ 量測元素(內層 `[data-tag-text]` span)** + Canvas `measureText`(flex 內 `scrollWidth` 不可靠)+ 截斷才 `tabIndex=0`/focus-ring 的自訂 a11y → **只用 hook 自組**。缺任一層 = 假 SSOT(只抽 component 則 Tag 被迫留自己的 RO copy;只抽 hook 則兩個 component consumer 各自重寫 wrap JSX)。

## `open` 控制與延後量測的原句

規則留在 `truncated-text.spec.md`「`open` 控制而非條件 wrap(canonical)」。

「**永遠** wrap Tooltip、`open={isTruncated ? undefined : false}`」而非「未截斷回裸 span、截斷才 wrap」:後者切換 JSX 樹 → span unmount/remount → ref 換到新 DOM、`useEffect([])` 不重跑 → 觀察的 DOM 與實際 DOM 對不上(Breadcrumb 2026-05-11 抓的 bug)。`open={false}` 時 `TooltipTrigger asChild` 只把 handler/`data-state` 合併到同一 span(無多餘 DOM、tooltip 靜默),與裸 span 視覺行為等價。對齊 `components/Tooltip/tooltip.principles.stories.tsx`「只有名稱顯示不全時才補全文」。「靜默」包含不碰別的提示【AI 推導:由本句「tooltip 靜默」與 `packages/design-system/src/components/Tooltip/tooltip.spec.md`「出現時機」的時間參數推出,user 沒有逐字講過】:滑過、聚焦都不進 Radix 的打開流程 —— 不關掉別處開著的提示(包著它的 Tooltip 也一樣)、不改全站的開啟延遲(2026-11-29 BL-076 起由 `tooltip.tsx` 的 `TooltipSuppressedContext` 保證:`open === false` 且沒傳 `onOpenChange` 才算;機械閘 `scripts/tools/open-close-motion-invariant.mjs` N0「delayed-open・計時器晚到」)。

**指標進到那段字之前不量截斷、不掛提示的觸發層**(2026-12-22;`TruncatedText` 經 `useTruncated` 的 `enabled`):表格首次渲染、篩選、排序、捲動會一次掛上幾百段字,每段都在掛上時量三次、量到截斷再掛觸發層,等於整批多重畫一輪,而大多數字從來沒有人滑過。指標在那段字上動的那一下同步量完、掛好,之後照舊(字換了重量、寬度變了重量),所以提示的長相、出現時機(停 0.5 秒)、讀屏內容都不變,只動一下就停住也照樣出;指標不動、字從底下捲過去不算(捲動中不重畫)。裡面有元素(例:連結)的,第一次畫完就量 —— 鍵盤聚焦進來沒有指標可等。觸控走同一條路(提示本來就是手指在字上動了才開始計時)。閘 `scripts/gates/browser/data-table-scroll-cost.mjs` S6(數讀寬度的次數,與機器快慢無關)。【AI 推導 2026-12-22,依同機實測】

## 行內方塊之前的寫法

規則留在 `truncated-text.spec.md`「消費者變異點(hook options)」。

| `timing` | `'effect'`(首次量測 = 共用 ResizeObserver 的首次回呼與 paint 後的 rAF,**不在掛載當下同步讀版面**:浮層開啟時同步讀會把一次整頁樣式重算拆成兩次,2000 列背景頁開 Dialog 點擊處理 114.8 → 70.5ms;`packages/design-system/src/components/Dialog/dialog.spec.md`「效能」,2026-12-13 BL-481)| Tag 傳 `'layoutEffect'`(掛載當下同步量,paint 前定案、避免 paint flash)|

**放在哪裡都截得斷、量得到**(2026-12-22 BL-816):`'inline'` 是**行內方塊**(寬 = 字寬、最寬到父層,只裁左右所以基線不變),不是純行內。父層是 flex、一般區塊、或外層自己已經截斷都一樣:放得下時長相與純行內逐像素相同,放不下時由這段字自己出省略號、滑過看全文。修前是純行內,只有父層是 flex 才量得到;單行輸入框的純顯示(外層已截斷)滑過永遠沒有全文。閘 `scripts/gates/browser/overlay-header-title-area-invariant.mjs` 第 (3) 層。
