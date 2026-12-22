---
component: TruncatedText
family: non-family
benchmark:
  - Ant Design Typography.Text ellipsis={{ tooltip }}: https://ant.design/components/typography
  - MUI 社群共識 useIsOverflow hook + 條件 Tooltip: https://github.com/mui/material-ui/issues/37211
  - Carbon Overflow content(truncate 樣式 + hover tooltip 同 pattern): https://carbondesignsystem.com/patterns/overflow-content/
---

# TruncatedText / useTruncated 設計原則(SSOT)

**Layout Family**:non-family(hosted inline element,無 own layout —— 嵌在宿主 row/cell/pill 內)。

**定位**:「單行文字**可能**溢出容器 → 溢出時 `text-ellipsis` 截斷 + **僅截斷時**顯示 tooltip 補全」的共用引擎與呈現層。收斂 Breadcrumb label / DataTable 純文字 cell / Tag 三處**先前逐字重複**的截斷偵測 + tooltip 邏輯為單一 SSOT(2026-07-19 commit `75a66819` 記為 user 拍板抽取、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導)。

## 兩層架構(對齊世界級聯集)

| 層 | 物件 | 職責 | 對標 |
|----|------|------|------|
| 底層量測引擎 | **`useTruncated(options?)` hook**(public,`hooks/use-truncated`)| 全 DS 共用單一 `ResizeObserver`(dispatch 到 per-element callback,`WeakMap`)+ `isTruncated` 狀態機 + 二次量測時序。回 `{ ref, isTruncated }` | DS 自建(跨元件共用一個 observer)([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/typography/index.en-US.md#L195)) |
| 上層組合 | **`<TruncatedText>` component**(public,root 出口,本檔)| 消費 hook + 封裝「永遠 wrap Tooltip、`open` 控制可見」的截斷 span 呈現 | Ant `Typography.Text ellipsis` 高階元件([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/typography/index.en-US.md#L195)) |

## 公開與用法(2026-12-05)

`TruncatedText` / `TruncatedTextProps` 是**公開**的組合 primitive,從 root 匯入:`import { TruncatedText } from '@qijenchen/design-system'`(子路徑 `@qijenchen/design-system/patterns/element-anatomy` 照舊可用)。2026-12-05 前標 `@internal`、只有子路徑,但 DS 規則已要消費端用它 —— `../../components/DataTable/data-table.spec.md`「十一、Cell 單行截斷原則」(自訂 cell 要截斷)與 `../action-bar/action-bar.spec.md`「搜尋框 / 標題」(產品自己的標題列,標題 = `TruncatedText`)—— 一邊說內部、一邊叫下游用,下游只能各自重寫一份「截斷才出提示」(2026-12-05 下游回報),所以改成公開。判準照 `../../../ds-canonical/rules/ui-development.md`「Public component vs Internal primitive」(b) 組合 primitive:有 standalone 的產品用法、consumer 把自己的字塞進去。

```tsx
// 產品自己的標題列:標題是會撐開的可壓縮項目(外層 flex-1 + 明確下限,下限值見 action-bar.spec.md 七「下限」列),截斷才出全文
<div className="flex-1 min-w-40">
  <TruncatedText display="block">{issue.title}</TruncatedText>
</div>
// DataTable 自訂 cell 的單行文字(預設 inline,跟同一行的字同一條基線)
cell: ({ row }) => <TruncatedText>{row.original.customerName}</TruncatedText>
```

選哪一層:**截斷的那段字本身就是提示的觸發點** → `<TruncatedText>`;觸發點 ≠ 量測元素(整個 tag 是觸發點、裡面的字才會截斷)、或要自訂 a11y → `useTruncated` 自組(同下方 Tag)。

**為何兩層**:Breadcrumb / DataTable 結構同構(截斷 span 即 tooltip trigger)→ 用 component;Tag 因 **trigger(整個 tag root)≠ 量測元素(內層 `[data-tag-text]` span)** + Canvas `measureText`(flex 內 `scrollWidth` 不可靠)+ 截斷才 `tabIndex=0`/focus-ring 的自訂 a11y → **只用 hook 自組**。缺任一層 = 假 SSOT(只抽 component 則 Tag 被迫留自己的 RO copy;只抽 hook 則兩個 component consumer 各自重寫 wrap JSX)。

## `open` 控制而非條件 wrap(canonical)

「**永遠** wrap Tooltip、`open={isTruncated ? undefined : false}`」而非「未截斷回裸 span、截斷才 wrap」:後者切換 JSX 樹 → span unmount/remount → ref 換到新 DOM、`useEffect([])` 不重跑 → 觀察的 DOM 與實際 DOM 對不上(Breadcrumb 2026-05-11 抓的 bug)。`open={false}` 時 `TooltipTrigger asChild` 只把 handler/`data-state` 合併到同一 span(無多餘 DOM、tooltip 靜默),與裸 span 視覺行為等價。對齊 `components/Tooltip/tooltip.principles.stories.tsx`「只有名稱顯示不全時才補全文」。「靜默」包含不碰別的提示【AI 推導:由本句「tooltip 靜默」與 `../../components/Tooltip/tooltip.spec.md`「出現時機」的時間參數推出,user 沒有逐字講過】:滑過、聚焦都不進 Radix 的打開流程 —— 不關掉別處開著的提示(包著它的 Tooltip 也一樣)、不改全站的開啟延遲(2026-11-29 BL-076 起由 `tooltip.tsx` 的 `TooltipSuppressedContext` 保證:`open === false` 且沒傳 `onOpenChange` 才算;機械閘 `scripts/tools/open-close-motion-invariant.mjs` N0「delayed-open・計時器晚到」)。

**指標進到那段字之前不量截斷、不掛提示的觸發層**(2026-12-22;`TruncatedText` 經 `useTruncated` 的 `enabled`):表格首次渲染、篩選、排序、捲動會一次掛上幾百段字,每段都在掛上時量三次、量到截斷再掛觸發層,等於整批多重畫一輪,而大多數字從來沒有人滑過。指標在那段字上動的那一下同步量完、掛好,之後照舊(字換了重量、寬度變了重量),所以提示的長相、出現時機(停 0.5 秒)、讀屏內容都不變,只動一下就停住也照樣出;指標不動、字從底下捲過去不算(捲動中不重畫)。裡面有元素(例:連結)的,第一次畫完就量 —— 鍵盤聚焦進來沒有指標可等。觸控走同一條路(提示本來就是手指在字上動了才開始計時)。閘 `scripts/gates/browser/data-table-scroll-cost.mjs` S6(數讀寬度的次數,與機器快慢無關)。【AI 推導 2026-12-22,依同機實測】

## 何時用 / 何時不用

- **用**:宿主 row/cell/pill 內「寬度受限的單行文字」,溢出時要保留可讀性(滑過見全文)。
- **不用**:(a) 多行文字(本 primitive 是 `truncate` 單行 `white-space:nowrap`,不處理多行——排除的是 **≥2 行** clamp;`line-clamp-1` 只顯示 1 行,屬單行 scope,item-anatomy 以自訂 measure 偵測,見下表);(b) compound content(icon+field/select/person 等自帶 layout)—— `truncate` 的 inline baseline 會 collapse Field/inline-flex 對齊(DataTable 於 `renderCellContent` 對 compound 欄位**bypass** `<TruncatedText>`,只 primitive string/number 才走);(c) 內容永遠放得下(不需 tooltip 補救)。

## 消費者變異點(hook options)

| option | 預設 | 用途 |
|--------|------|------|
| `measure` | `scrollWidth > clientWidth`(觀察元素自身;元素要有自己的寬 —— 純行內元素這兩個值恆為 0,永遠判成沒截斷)| Tag 傳 Canvas `measureText`(observe root、量測內層 span);item-anatomy(`ItemLabel` / `ItemContent`)傳單行截斷量法 `measureSingleLineClipped`(scrollWidth 溢出 ∨「可視高度 ≈ 1 行」+ scrollHeight 溢出)把 `line-clamp-1` 納入單行 scope、≥2 行 clamp 機械排除;回 `undefined` = 保留前狀態 |
| `deps` | `[]`(只訂閱一次)| 重新訂閱並重量的時機,Tag 傳 `[children]`。**換字不必靠它**:hook 每次重畫比一次元素裡的文字(不觸發版面計算),字換了才在下一幀重量,DOM 節點不換 |
| `recheckAfterPaint` | `true`(rAF + `setTimeout(100)` 二次量,抓字型 async 假陰性)| Tag 傳 `false`(原無二次量)|
| `timing` | `'effect'`(首次量測 = 共用 ResizeObserver 的首次回呼與 paint 後的 rAF,**不在掛載當下同步讀版面**:浮層開啟時同步讀會把一次整頁樣式重算拆成兩次,2000 列背景頁開 Dialog 點擊處理 114.8 → 70.5ms;`../../components/Dialog/dialog.spec.md`「效能」,2026-12-13 BL-481)| Tag 傳 `'layoutEffect'`(掛載當下同步量,paint 前定案、避免 paint flash)|
| `enabled` | `true` | `false` = 先不量、不訂閱,`isTruncated` 維持 `false`;轉成 `true` 的那一次提交才開始。`TruncatedText` 等指標進到那段字才開 |

`<TruncatedText>` props:`children` / `className`(align passthrough)/ `tooltip`(預設 = children;Breadcrumb 傳 `fullText`)/ `display`(`'inline'` 預設 / `'block'` 自己佔一整行寬,Breadcrumb 與浮層標題用)。

**放在哪裡都截得斷、量得到**(2026-12-22 BL-816):`'inline'` 是**行內方塊**(寬 = 字寬、最寬到父層,只裁左右所以基線不變),不是純行內。父層是 flex、一般區塊、或外層自己已經截斷都一樣:放得下時長相與純行內逐像素相同,放不下時由這段字自己出省略號、滑過看全文。修前是純行內,只有父層是 flex 才量得到;單行輸入框的純顯示(外層已截斷)滑過永遠沒有全文。閘 `scripts/gates/browser/overlay-header-title-area-invariant.mjs` 第 (3) 層。

**原生輸入框也算**(2026-12-22 BL-816):單行輸入框有值的唯讀與停用,畫的是 `<input>`(要保留選取、複製),沒有文字節點可以包 `<TruncatedText>` → 用 hook 自組:輸入框自己既是量測元素也是觸發點。可編輯時不出(點進去就能捲著看);密碼不出。

**觸發欄位裡的純文字值**(2026-12-22 BL-846):Select 的單選值、Combobox 只選「不限」(`../../components/SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」)在可編輯時,觸發點是整個欄位、量的是裡面那段字 → 用 hook 自組;清單開著時不出。欄位內有搜尋框時那段字不收滑鼠,觸發點更不能是字自己。唯讀、停用、檢視沒有這層,直接用 `<TruncatedText>`。

## A11y 預設

- 截斷才顯示 tooltip(補全被裁文字);未截斷不顯示(避免噪音)。
- Tooltip 經 Radix `TooltipTrigger`/`TooltipContent`:滑過時出現;宿主可聚焦時,聚焦也會出現(`TruncatedText` 自己不可聚焦,讀屏仍念全文;見 `item-anatomy.spec.md` 的 Hover-only 條)(對齊 W3C APG Tooltip pattern)([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/tooltip/tooltip-pattern.html#L27))。
- **程式搬來的焦點不開截斷提示**(2026-11-26):焦點不是 `:focus-visible` 時(例:用滑鼠關掉浮層後焦點由程式還給被截斷的觸發點)不顯示;規則與實作的唯一住處是 `../../components/Tooltip/tooltip.spec.md`「A11y 預設」(DS `Tooltip` 統一擋),所有截斷提示(本元件、item-anatomy、Tag、InlineEdit、Select / Combobox / DatePicker 觸發框、Calendar 事件方塊)照 `open={isTruncated ? undefined : false}` 的同一條寫法自動套用,**不得**在元件裡另寫一份「只在 :hover / :focus-visible 開」的受控判斷。
- Tag 變異:截斷時 root `tabIndex=0` + focus-visible ring(讓 Tab 到即見全文,APG 前提 trigger 可 focus);未截斷不入 tab 序。此 a11y 由 Tag 讀 `isTruncated` 自渲染,不進 hook(consumer 自控)。

## 禁止事項

- ❌ 把 Tag 的偵測改回 `scrollWidth`(flex 內不可靠 → 行為漂移)。
- ❌ 用條件 wrap(未截斷裸 span / 截斷才 wrap)—— 見上「`open` 控制」canonical。
- ❌ 對 compound content 套 `<TruncatedText>`(baseline collapse);走宿主 bypass。
- ❌ 多 consumer 各自 `new ResizeObserver` / 複製 shared RO 引擎 —— 一律消費 `useTruncated`(SSOT)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `breadcrumb.spec.md`
- `calendar.spec.md`
- `data-table.spec.md`
- `date-picker.spec.md`
- `dialog.spec.md`
- `inline-edit.spec.md`
- `input.spec.md`
- `item-anatomy.spec.md`
- `link-input.spec.md`
- `select-menu-unrestricted.spec.md`
- `steps.spec.md`
