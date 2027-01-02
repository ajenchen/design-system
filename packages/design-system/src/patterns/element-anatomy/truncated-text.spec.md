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

**定位**:「單行文字**可能**溢出容器 → 溢出時 `text-ellipsis` 截斷 + **僅截斷時**顯示 tooltip 補全」的共用引擎與呈現層;截斷偵測與補全提示全 DS 只有這一份,各元件不自己重寫【AI 推導】。

## 兩層架構(對齊世界級聯集)

| 層 | 物件 | 職責 | 對標 |
|----|------|------|------|
| 底層量測引擎 | **`useTruncated(options?)` hook**(public,`hooks/use-truncated`)| 全 DS 共用單一 `ResizeObserver`(dispatch 到 per-element callback,`WeakMap`)+ `isTruncated` 狀態機 + 二次量測時序。回 `{ ref, isTruncated }` | DS 自建(跨元件共用一個 observer) |
| 上層組合 | **`<TruncatedText>` component**(public,root 出口,本檔)| 消費 hook + 封裝「永遠 wrap Tooltip、`open` 控制可見」的截斷 span 呈現 | Ant `Typography.Text ellipsis` 高階元件([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/typography/index.en-US.md#L195)) |

## 公開與用法(2026-12-05)

`TruncatedText` / `TruncatedTextProps` 是**公開**的組合 primitive,從 root 匯入:`import { TruncatedText } from '@qijenchen/design-system'`(子路徑 `@qijenchen/design-system/patterns/element-anatomy` 照舊可用)。產品自己的單行截斷字一律用它 —— DataTable 自訂 cell(`../../components/DataTable/data-table.spec.md`「十一、Cell 單行截斷原則」)、產品自己的標題列(`../action-bar/action-bar.spec.md`「搜尋框 / 標題」)—— 不自己重寫「截斷才出提示」。公開的判準照 `../../../ds-canonical/rules/ui-development.md`「Public component vs Internal primitive」(b) 組合 primitive。

```tsx
// 產品自己的標題列:標題是會撐開的可壓縮項目(外層 flex-1 + 明確下限,下限值見 action-bar.spec.md 七「下限」列),截斷才出全文
<div className="flex-1 min-w-40">
  <TruncatedText display="block">{issue.title}</TruncatedText>
</div>
// DataTable 自訂 cell 的單行文字(預設 inline,跟同一行的字同一條基線)
cell: ({ row }) => <TruncatedText>{row.original.customerName}</TruncatedText>
```

選哪一層:

- **截斷的那段字本身就是提示的觸發點** → `<TruncatedText>`(例:Breadcrumb、DataTable 純文字 cell)。
- **觸發點 ≠ 量測元素、量法不同、或要自訂 a11y** → `useTruncated` 自組。外面整顆(含圖示)是觸發點、被截的是裡面那段字,就屬這一條【AI 推導,依現有兩處用法】。例:Tag —— 觸發點是整個 tag root、量的是內層 `[data-tag-text]` span、用 Canvas `measureText`(flex 內 `scrollWidth` 不可靠)、截斷才 `tabIndex=0` + focus ring。**`ref` 掛在放字的那一格**,不掛外面整顆:外面的寬由容器決定時,後來才多了移除鈕或圖示,只有放字的那一格變窄,掛在外面就不會重量(2026-12-26)。字由別人畫、掛不到它身上的(InlineEdit 的 `renderRead`),改看裡面每一段截斷的字,節點換了也跟著改看新的。

**為何兩層**:缺任一層就會有人自己留一份 —— 只有元件,Tag 得自己留量測;只有 hook,每個用元件的地方得各自重寫包法。

## `open` 控制而非條件 wrap(canonical)

「**永遠** wrap Tooltip、`open={isTruncated ? undefined : false}`」而非「未截斷回裸 span、截斷才 wrap」:後者切換 JSX 樹 → span unmount/remount → ref 換到新 DOM、`useEffect([])` 不重跑 → 觀察的 DOM 與實際 DOM 對不上(Breadcrumb 2026-05-11 抓的 bug)。`open={false}` 時 `TooltipTrigger asChild` 只把 handler/`data-state` 合併到同一 span(無多餘 DOM、tooltip 靜默),與裸 span 視覺行為等價。

**例外:Input 的唯讀與停用、Select、Combobox、TimePicker 與 DatePicker(含區間)的編輯、日期區間的唯讀與停用、值由別人畫的欄位**(BL-1407、BL-1423、BL-1432、BL-1433、BL-1450)→ `../../components/Field/field-value-tip.tsx` 的 `ValueTip`:觸發點不包,提示掛在旁邊、放不下過才掛,觸發點因此也不會重掛。一頁幾百個欄位時,每個都包會讓打開與改值變慢;數字住該檔。

**「靜默」包含不碰別的提示**【AI 推導:由上一句與 `../../components/Tooltip/tooltip.spec.md`「出現時機」的時間參數推出,user 沒有逐字講過】:滑過、聚焦都不進 Radix 的打開流程 —— 不關掉別處開著的提示(包著它的 Tooltip 也一樣)、不改全站的開啟延遲。由 `tooltip.tsx` 的 `suppressed` 保證(`open === false` 且沒傳 `onOpenChange` 才算);機械閘 `scripts/tools/open-close-motion-invariant.mjs` N0。

**指標進到那段字之前不量截斷、不掛提示的觸發層**(2026-12-22;`TruncatedText` 經 `useTruncated` 的 `enabled`)【AI 推導,依同機實測】:表格首次渲染、篩選、排序、捲動會一次掛上幾百段字,而大多數字從來沒有人滑過。
- 指標在那段字上動的那一下同步量完、掛好,之後照舊(字換了、寬度變了都重量),所以提示的長相、出現時機、讀屏內容都不變;觸控走同一條路。
- 指標不動、字從底下捲過去不算(捲動中不重畫)。
- 裡面有元素(例:連結)的,第一次畫完就量 —— 鍵盤聚焦進來沒有指標可等。掛上時還沒有、之後才換出連結的(交給它的內容換了,或裡面的元件自己換的),焦點第一次進到裡面的那一下當場量完、掛好;程式放的焦點不強制同步重畫(可能還在 React 的 effect 裡),緊接著的那次重畫才量,放不下就由 `Tooltip` 補開。
- 閘 `scripts/gates/browser/data-table-scroll-cost.mjs` S6(數讀寬度的次數)。

## 何時用 / 何時不用

- **用**:宿主 row/cell/pill 內「寬度受限的單行文字」,溢出時要保留可讀性(滑過見全文)。
- **不用**:(a) 多行文字(本 primitive 是 `truncate` 單行 `white-space:nowrap`,不處理多行——排除的是 **≥2 行** clamp;`line-clamp-1` 只顯示 1 行,屬單行 scope,item-anatomy 以自訂 measure 偵測,見下表);(b) compound content(icon+field/select/person 等自帶 layout)—— `truncate` 的 inline baseline 會 collapse Field/inline-flex 對齊(DataTable 於 `renderCellContent` 對 compound 欄位**bypass** `<TruncatedText>`,只 primitive string/number 才走);(c) 內容永遠放得下(不需 tooltip 補救)。

## 消費者變異點(hook options)

| option | 預設 | 用途 |
|--------|------|------|
| `measure` | `scrollWidth > clientWidth`(觀察元素自身;元素要有自己的寬 —— 純行內元素這兩個值恆為 0,永遠判成沒截斷)| Tag 傳 Canvas `measureText`;item-anatomy(`ItemLabel` / `ItemContent`)傳單行截斷量法 `measureSingleLineClipped`(scrollWidth 溢出 ∨「可視高度 ≈ 1 行」+ scrollHeight 溢出)把 `line-clamp-1` 納入單行 scope、≥2 行 clamp 機械排除;回 `undefined` = 保留前狀態 |
| `deps` | `[]`(只訂閱一次)| 重新訂閱並重量的時機,Tag 傳 `[children]`。**換字不必靠它**:hook 每次重畫比一次元素裡的文字(不觸發版面計算),字換了才在下一幀重量,DOM 節點不換。**放字的那一格換成另一個也不必**:hook 自己認得,改看新的(欄位從停用變成可編輯) |
| `recheckAfterPaint` | `true`(rAF + `setTimeout(100)` 二次量,抓字型 async 假陰性)| Tag 傳 `false`(原無二次量)|
| `timing` | `'effect'`(首次量測在 paint 後,**不在掛載當下同步讀版面** —— 浮層開啟時同步讀會把一次整頁樣式重算拆成兩次;`../../components/Dialog/dialog.spec.md`「效能」,2026-12-13 BL-481)| 傳 `'layoutEffect'` = 當下同步量、paint 前定案,避免 paint flash:Tag(掛載時)、`<TruncatedText>`(指標進到那段字的那一下)|
| `enabled` | `true` | `false` = 先不量、不訂閱,`isTruncated` 維持 `false`;轉成 `true` 的那一次提交才開始。`TruncatedText` 等指標進到那段字才開 |

`<TruncatedText>` props:`children` / `className`(align passthrough)/ `tooltip`(預設 = children;Breadcrumb 傳 `fullText`)/ `display`(`'inline'` 預設 / `'block'` 自己佔一整行寬,Breadcrumb 與浮層標題用)。

**放在哪裡都截得斷、量得到**(2026-12-22 BL-816):`'inline'` 是**行內方塊**(寬 = 字寬、最寬到父層,只裁左右所以基線不變),不是純行內。父層是 flex、一般區塊、或外層自己已經截斷都一樣:放得下時長相與純行內逐像素相同,放不下時由這段字自己出省略號、滑過看全文。閘 `scripts/gates/browser/overlay-header-title-area-invariant.mjs` 第 (3) 層。

**原生輸入框也算**(2026-12-22 BL-816):單行輸入框有值的唯讀與停用,畫的是 `<input>`(要保留選取、複製),沒有文字節點可以包 `<TruncatedText>` → 用 hook 自組:量的是輸入框自己(停用時改畫的提示字不算在輸入框的 `scrollWidth` 裡,另外排一份看不見的字比寬);滑過時觸發點是整個外框(內距、圖示上也出,同下一條的唯讀、停用),焦點停上來時是輸入框。可編輯時不出(點進去就能捲著看);密碼不出。

**觸發欄位裡的純文字值**(2026-12-22 BL-846):Select 的單選值、Combobox 只選「不限」(`../../components/SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」)在可編輯時,觸發點是整個欄位、量的是裡面那段字(都用 `useRenderedValueTip`);清單開著時不出。欄位內有搜尋框時那段字不收滑鼠,觸發點更不能是字自己。唯讀、停用由外框當觸發點(`<TruncatedText>` 的 `host`,見「A11y 預設」);檢視時 NumberInput 同唯讀,其他直接用 `<TruncatedText>`、提示掛在字上。

**有框的欄位,值的全文一律由整個欄位出、離外框 8px**(`../../tokens/elevation/elevation.spec.md`「浮層間距」)【AI 判斷,2026-12-27】:編輯、唯讀、停用都一樣,滑過框裡任何一處或鍵盤停上去,出的是同一個。
- 值由別人畫的也算(人員的頭像 + 名字、單選的標籤與 `selectedItemRenderer`、連結)→ `../../components/Field/field-value-tip.tsx` 的 `useRenderedValueTip`;裡面放了 `<TruncatedText>`、`Tag` 也不另外出,標籤不多一個 Tab 停點,產品包不包都一樣。出的是被截斷的那段字,不是選項名稱(畫全名、名稱是代號時才看得到全名)。
- 日期區間編輯是兩顆按鈕,各出各的那一端;距離照樣從外框算。
- 裡面自己另有浮層的零件(頭像的名片、清除 ×、鉛筆、複選的標籤、「+N」),滑到它那裡由它出,欄位的收起來。
- 清單、日曆、時間面板打開的那一刻,已經出來的提示收掉;滑鼠停著不動、用鍵盤打開也一樣。複選的清單會一直開著,之後再滑過標籤照樣出【AI 推導 2026-12-27】。
- 沒有框的(檢視、表格的靜止格)照舊離字 8px。
- 為什麼單選從欄位算、複選從標籤算:提示跟著使用者操作的那個東西。單選操作的是整個欄位,裡面只有一個值;複選每個標籤各是一個值,要看得出在說哪一個。單選的值畫成標籤時怎麼算,沒查到別家有專門的規定【AI 推導 2026-12-28】。
- 為什麼不掛在字上:字比框矮,離字 8px 時離框只剩 2px;同一格滑過與鍵盤也會差 6px。別家同樣掛在整個控件:[Carbon Dropdown](https://github.com/carbon-design-system/carbon/blob/ea5518fc152ca5574fcbcf456fe51b35eb337faa/packages/react/src/components/Dropdown/Dropdown.tsx#L689)(`title` 在整顆按鈕)、[VS Code SelectBox](https://github.com/microsoft/vscode/blob/8234b3c8f7582ecdf78bc817d85df5e9ff373cab/src/vs/base/browser/ui/selectBox/selectBoxCustom.ts#L185)(掛在 `selectElement`)、[Fluent UI Tooltip](https://github.com/microsoft/fluentui/blob/2a7b620d972da33efc97f8f19030cb7d6e41910b/packages/react/src/components/Tooltip/TooltipHost.types.ts#L104)(截斷看外層時,外層也是定位對象);掛在字上的有 [rc-select](https://github.com/react-component/select/blob/1d6f921bfb18a0877333b1bbf6820195cf4eb945/src/SelectInput/Content/SingleContent.tsx#L104)。

## A11y 預設

- 截斷才顯示 tooltip(補全被裁文字);未截斷不顯示(避免噪音)。
- Tooltip 經 Radix `TooltipTrigger`/`TooltipContent`:滑過時出現;宿主可聚焦時,聚焦也會出現(`TruncatedText` 自己不可聚焦,讀屏仍念全文;裡面的連結、按鈕拿到鍵盤焦點時也出現(先是短字、之後才換成連結也一樣:交給它的內容換了、裡面的元件自己換的都算),那一個自己有提示就由它出;**反過來,這段字放在連結、按鈕裡,焦點停在那個連結、按鈕上時也出現**,見下一條;選單列、清單列照 `item-anatomy.spec.md` 的 Hover-only 條)(對齊 W3C APG Tooltip pattern)([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/tooltip/tooltip-pattern.html#L27))。
- **焦點停在外面那一個上時,由它當觸發點**(2026-12-26,BL-1336):焦點不會經過裡面的字,提示只掛在字上就變成滑過看得到、鍵盤停上去看不到。
  - 連結的檢視、麵包屑、表格的網址格與標題格 → `<TruncatedText>` 的內部參數 `host`(DS 內部用):觸發點換成連結或按鈕,量的照舊是字。滑過連結的任何一處都出,跟滑過字相同。
  - 人員欄位(頭像 + 名字)與單選的標籤、自己畫的值、有框的連結 → 整個欄位(「觸發欄位裡的純文字值」下一段);頭像出名片,兩個不一起開。
  - 表格這類在按鍵處理裡自己搬焦點的地方、產品自己 `focus()`,第一次停上去也要出 → 焦點到的那一下只量那一段,放不下就趕在同一格畫面補開(`tooltip.tsx` `opensOnFocus`)。
    - 列剛出現、程式就把焦點放上去也算(用鍵盤換下一頁或在搜尋框打完字後焦點跳到第一筆、一打開頁面焦點就在第一筆):出不出只看那個焦點是不是鍵盤給的,跟其他提示同一條(`tooltip.spec.md`「程式搬來的焦點不顯示」);用滑鼠換頁的照舊不出【AI 推導】。
    - 量完之後,補開要在這一下跑完就畫好,不排到之後的工作;排了的話,機器忙時下一格畫面還沒有全文。有框的欄位同一條(`lib/flush-soon.ts` `flushSoon`)【AI 推導】。
    - 按鍵本身一段字都不量:先量就得猜焦點會去哪,猜不準就整頁一起量(0.1.0-beta.168 起按任何功能鍵都這樣,Esc 關選單、PageDown 跟著變慢;BL-1617、BL-1627)【AI 推導】。
    - AG Grid 37.0.0 也是焦點到了那一格才判([baseTooltipStateManager.ts#L232-L242](https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-stack/src/tooltip/baseTooltipStateManager.ts#L232-L242)),要顯示前才讀那一格的寬([tooltipFeature.ts#L48-L64](https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/tooltip/tooltipFeature.ts#L48-L64))。
  - 唯讀的 Select、Combobox「不限」、DatePicker、NumberInput、Field 裡的單選(焦點停在外框)→ `host`。
  - 表格的可編輯格與可排序表頭:停點是格子、排序區自己 → 整張表一個 `FocusedTextTip`(BL-1366),停上去的下一格才量、才出;不一格掛一個,捲動不多花時間。表頭平常放得下、焦點到了才被 ⌄ 擠窄的也算;開著時資料換了,提示跟著換(BL-1371)。格裡自己是停點的(標籤、連結、頭像)由它自己出。試算表模式停的是整張表、格上只有游標,不出;進編輯看得到全文。
  - 日期區間的唯讀、停用:一個停點、兩段字 → `useFieldFocusTruncated`,鍵盤停上去、滑過外框任何一處都出起到訖整段,兩段字不各掛一個(BL-1432)。
  - AgentPanel 的標題鈕:觸發點同時打開浮層 → 觸發欄位包 `TooltipTrigger`、`useTruncated` 量裡面的字;浮層開著時不出。TimePicker、DatePicker 的編輯量法與時機相同,提示改用 `ValueTip`(「`open` 控制而非條件 wrap」的例外)。
  - 人員欄位只有一個人的唯讀、停用:滑過外框任何一處由外框出全名(BL-1433,`ValueTip`);唯讀的頭像有自己的名片,滑到它那裡不出、開著的收掉。鍵盤不加:欄位自己不是停點,停的是頭像,名片上已有全名,再加會兩層一起開。
- **程式搬來的焦點不開截斷提示**(2026-11-26):焦點不是 `:focus-visible` 時(例:用滑鼠關掉浮層後焦點由程式還給被截斷的觸發點)不顯示;規則與實作的唯一住處是 `../../components/Tooltip/tooltip.spec.md`「A11y 預設」(DS `Tooltip` 統一擋),所有截斷提示(本元件、item-anatomy、Tag、InlineEdit、Select / Combobox / DatePicker 觸發框、Calendar 事件方塊)照 `open={isTruncated ? undefined : false}` 的同一條寫法自動套用,**不得**在元件裡另寫一份「只在 :hover / :focus-visible 開」的受控判斷。
- Tag 變異:截斷時 root `tabIndex=0` + focus-visible ring(讓 Tab 到即見全文,APG 前提 trigger 可 focus);未截斷、或放在單選欄位的值裡(由整個欄位出)不入 tab 序。此 a11y 由 Tag 讀 `isTruncated` 自渲染,不進 hook(consumer 自控)。

## 禁止事項

- ❌ 把 Tag 的偵測改回 `scrollWidth`(flex 內不可靠 → 行為漂移)。
- ❌ 用條件 wrap(未截斷裸 span / 截斷才 wrap)—— 見上「`open` 控制」canonical。
- ❌ 對 compound content 套 `<TruncatedText>`(baseline collapse);走宿主 bypass。
- ❌ 多 consumer 各自 `new ResizeObserver` / 複製 shared RO 引擎 —— 一律消費 `useTruncated`(SSOT)。

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/truncated-text.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `breadcrumb.spec.md`
- `calendar.spec.md`
- `date-picker.spec.md`
- `dialog.spec.md`
- `field-controls.spec.md`
- `inline-edit.spec.md`
- `input.spec.md`
- `link-input.spec.md`
- `people-picker.spec.md`
- `select-menu-unrestricted.spec.md`
- `select.spec.md`
- `steps.spec.md`
