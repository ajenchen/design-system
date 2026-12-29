---
component: Textarea
family: 4
variants: {}
sizes:
  sm:
    when: "form field-height 28 / compact chrome / dialog / panel context"
  md:
    when: "default general UI"
  lg:
    when: "text-body-lg（16px）"
traits:
  - hasSizes
  - hasInteractiveStates
  - isInputLike
benchmark:
  - Carbon TextArea: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/TextArea
  - MUI TextField (multiline): github.com/mui/material-ui/tree/master/packages/mui-material/src/TextField
  - Ant Design Input.TextArea: github.com/ant-design/ant-design/tree/master/components/input
---

# Textarea 設計原則

## 定位

Textarea 是**多行文字**的輸入與顯示元件——Input 的多行版本。格式化邏輯為 identity（value → value）。

**Layout Family**：Family 4（Field control）— multi-line variant。**繼承** Family 4 的 token（字體 / padding / border / state 色彩），但**結構簡化為單一 native `<textarea>`**（edit 態裸 `<textarea>`、view 態裸 `<div>`）——無 fieldWrapper composite、無 startIcon / content / endAction 多 slot anatomy（見下方「與 Input 的差異」表與「禁止事項」）。高度可隨 rows / resize-y 擴展、不受 `--field-height-*` 約束。

**實作基礎**：native `<textarea>` + 橋接 DS token，無 external primitive base。shadcn 同類做法(只 import React 與 cn,直接渲染 `<textarea>`,https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/textarea.tsx#L1-L6)。

共用規則見 `../Field/field-controls.spec.md`。本文件只記錄 Textarea 特有的原則。

---

## 何時用

- **多行 / 長文字輸入**：評論、描述、備註、文章草稿、bio、issue content
- **使用者需要看到已輸入的全部內容**：邊寫邊 review，要開 `autoSize`（沒開時固定 `rows` 行，多的在框內捲）
- **內容可能包含換行**：段落、列表、程式碼片段
- **沒有字符數強限制的自由輸入**：content editor、markdown 編輯器 body

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 單行文字（姓名、標題、URL、search）| `Input` | 單行用 Input，鍵盤 Enter 應該 submit 而非換行 |
| 數字 | `NumberInput` | 數字不該是自由多行文字 |
| 富文本 / WYSIWYG 編輯 | 專用 rich-text editor | Textarea 是純文字 |
| 搜尋輸入（即使可能長）| `Input`（前面放搜尋圖示）| 搜尋慣例是單行 + instant feedback |
| Code 編輯 | 專用 code editor（Monaco / CodeMirror）| Textarea 無語法 highlight / auto-complete |

---

## 與 Input 的差異

| | Input | Textarea |
|---|---|---|
| 行數 | 單行 | 多行（`rows` prop 控制預設）|
| 高度 | 固定 `h-field-*` | 由 rows / min-h 決定，支援 `resize-y`;`height="fill"` 撐滿所在 flex 直欄(下方「Rows / 高度控制」)|
| Padding | `items-center`（單行垂直置中）| `py = var(--field-control-py-{size})`（上下固定內距，多行需閱讀空間;單行時與同 size Input 等高,見下「垂直 padding 公式」）|
| startIcon / endAction | 支援 | ❌ 不支援（textarea 慣例無 icon 框內）|
| Enter 鍵 | 觸發 form submit | 換行 |
| Readonly 呈現 | 同高度、灰底 | 保留 padding，用底色標示閱讀區（讓多行文字有閱讀區）|

---

## Rows / 高度控制

- **`rows` prop**：預設 `3`，控制初始可見行數
- **`autoSize` prop**：預設關；`true` = 依內容長高；`{ maxRows }` = 超過幾行改在框內捲動；同時寫 `rows` = 最少幾行(空的也有這麼高,沒寫就從一行開始)；`height="fill"` 時不作用
- **`resize-y`**：使用者可手動拖拉下邊緣垂直 resize
- **`variant="naked"` 例外**：cell-as-input substrate（DataTable cell）naked 僅 edit/view 兩 mode（readonly/disabled×naked 死格 2026-07-16 移除），一律 `!resize-none` 覆蓋 `resize-y`，並以 `!h-full` 撐滿 cell——cell 內手動 resize 會破壞表格佈局（`textarea.tsx` naked compoundVariants，intentional divergence）
- **`min-h-*` className**：消費者可透過 Tailwind utility 覆寫最小高度
- **`height="fill"`(撐滿;2026-12-01 BL-154 甲)**:放在 flex 直欄裡時,框長到撐滿那一欄剩下的高度。預設(不寫)不撐。**只限多行輸入框**(單行的 Input、下拉不撐高);純顯示(`mode="view"`)照內容高,表格格(naked)不作用。
  - **典型寫法**:`height="fill"` 對話框(預設)的主體寫 `className="flex flex-col"`(欄位間距照表單 `gap-[var(--layout-space-loose)]`),名單 / 貼上文字的大框寫 `<Textarea height="fill">` —— 框從標籤下方長到底部按鈕列上緣、留主體底部內距(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4);開了計數時框撐到計數那一行上緣。
  - **視窗變矮**:框縮到 `rows` 行(框最矮 = rows 行 + 上下內距 + 上下框,同 `autoSize` 上限的公式)就不再縮,再矮由主體捲(`../Dialog/dialog.spec.md`「高度軸」);框裡字多了在框內捲(同「極長文字」)。
  - **沒有右下角拖拉手把**(`resize-none`:撐滿了再拖沒有意義),`autoSize` 不作用。
  - 包在 Field 裡時控件經公開的 `useFieldFillHeight` 宣告撐滿(產品自己做的控件同一份,2026-12-20 BL-775),Field 的根與控件那一層一起長高(`../Field/field.spec.md`「FieldContext」表;水平排時右欄撐高、標籤仍靠上),根帶撐滿欄位的記號 —— 它是主體最後一個東西時,框(含計數 / 錯誤那一行)到主體底給 `loose`(16 / 24),不給收尾的 48(`../../tokens/layoutSpace/layoutSpace.spec.md` 總原則 ④;0.1.0-beta.168 起,修前 48);Field 包在 FieldGroup 裡時 FieldGroup 也跟著長高。單獨用(不在 Field 裡)時框自己在所在的 flex 直欄裡長高。
  - **出處**:user 2026-12-01 回第二份決策頁「…然後決策頁其他的部分照你建議」,這一題的建議是甲「Textarea 加 `height="fill"`」(選項與建議是 AI 擬的);名字照 `../../../ds-canonical/references/props-naming.md`「尺寸參數」。查過的七家世界級都沒有這個參數、高度一律是行數或跟著字長高;DS 加它,是因為控件包在 Field 的控件那一層裡,使用端自己撐不滿【AI 推導】。
  - 範例:`textarea.stories.tsx`「撐滿對話框的高度」(批次匯入成員);閘:`scripts/gates/browser/textarea-fill-height-invariant.mjs`。
- **區塊層級(2026-11-27)**:Textarea 一律 `display: block`【AI 推導】。`<textarea>` 的瀏覽器預設是 inline-block,放在一般區塊容器裡(例:InlineEdit 多行的編輯容器)會坐在行框的基線上、下方多一段空白(CSS 2.1 行框,<https://www.w3.org/TR/CSS21/visudet.html#line-height>);放在 Field 控件槽(flex)裡本來就沒有這段。修前實測與 user 回報原話 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」。閘 `scripts/gates/static/inline-edit-view-geometry-invariant.mjs` (6)
- **禁止 `resize: horizontal` 或 `both`**：水平 resize 破壞 form 佈局

---

## Size

| Size | 字體 | 使用場景 |
|------|------|---------|
| sm / md | `text-body`（14px） | 一般 form / comment |
| lg | `text-body-lg`（16px） | 長篇閱讀（bio editor、article body）|

sm 與 md 字級相同(都是 `text-body`),**上下內距不同**:各自讀同尺寸的 `--field-control-py-{size}`(下方「垂直 padding 公式」),單行時總高分別等於 sm / md Input 的 28 / 32px。

### 為什麼不完全對齊 `--field-height-*`

多行輸入的高度本來就由內容決定,綁死 `--field-height-*` 只剩一行高。所以總高 = `rows`(或 `autoSize` 的內容)+ 使用者拖拉;`height="fill"` 時由所在 flex 直欄剩下的高度決定(`rows` 是下限)。從 Field 家族繼承的是字體、內距與邊框 token:`size` 控字體(sm/md = text-body 14px / lg = text-body-lg 16px)**與垂直 padding**,並排的單行 Input 節奏才一致。

### 垂直 padding 公式(2026-07-28 SSOT)

`py = var(--field-control-py-{size})` = `calc((var(--field-height-{size}) − 1lh) / 2 − var(--field-border-width))`(token 住 `tokens/uiSize/uiSize.css`)。

- **目的**:單行內容時,Textarea 總高 **精確等於**同 size 的 Input(sm/md/lg = 28/32/36px),並排不再高低差(舊的固定 `py-2` 實測 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。
- **為何要扣框寬**(`--field-border-width`,現值 1px;不寫死 1px,見 `../../tokens/uiSize/uiSize.spec.md`):Textarea 兩態都在 border-box 內帶這條邊框(edit `border-border` / view `border-transparent`),少了這一項三個 size 都會**各高 2px**。同一常數對三 size 與 lg density 皆成立,無 per-size 特例。
- **換了密度的區塊裡也等高**(2026-11-11):公式住 `uiSize.css`「衍生值」段,在每個帶 `data-density` / `data-ui-size` / `data-layout-space` 的元素上用該處的 `--field-height-*` 重算(只寫在 `:root` 時的修前實測 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。閘 `scripts/tests/test-density-subtree-token-parity.mjs`(`../../tokens/density/density.spec.md`「局部覆蓋」的保證)。
- **表格格的內距同樣要扣這條框**:格裡的內容(Field / Textarea 的 `view × naked`)自帶 1px 透明上下框,實際內容高是 `1lh + 2px`;列高由內容反推,不扣就直接進總高。`--table-cell-py` 的算式還要算列底線與第一行高,跟本式不同型,只住 `data-table.css`「格子的上下內距」段,不可互抄。
- **機械鎖**:`scripts/gates/static/inline-edit-view-geometry-invariant.mjs` 逐 size 驗「Textarea edit py == fieldViewGeometry 多行 view py == 該 token」,並驗 token 公式本身未漂移。

---

## Mode / Validation / a11y

詳見 `../Field/field-controls.spec.md`(Mode / Validation)+ `../Field/form-validation.spec.md`(驗證時機)。三 mode 的色彩 / 互動 / aria 規則 Textarea 全部對齊。

### Controlled / Uncontrolled(M26)

值經 `useControllable` 管,三種用法:uncontrolled(只給 `defaultValue`;表單 `reset()` 後回到它)/ controlled(`value` + `onChange`)/ read-only(`readOnly`)。

### Readonly 特例

不同於 Input 的 readonly（同高度、緊湊底色），`variant="default"` 的 Textarea readonly **保留 padding，並填上 `bg-readonly` 底色標示閱讀區**——多行內容需要明確的閱讀區域邊界訊號,沒有這塊填色區會無法與周圍純文字內容區分。`variant="naked"`(cell-as-input substrate)view 態透明且 `!px-0 !py-0`——邊界訊號由 host context(table cell)提供(`textarea.tsx` compoundVariants,intentional divergence;readonly/disabled×naked 死格 2026-07-16 移除;`bare` variant 2026-07-09 退役)。

### 邊界案例

- **空值**:edit 態顯示 placeholder;view / readonly / 停用時畫半形 `-`(規則與顏色住 `../Field/field-controls.spec.md`「null / undefined 值」)
- **極長文字**:edit 態高度固定於 rows / resize 結果,內容超出時在框內捲動(開了 `autoSize` 先跟著長高、到 `maxRows` 才捲;`height="fill"` 在撐滿的框裡捲);view 態 `<div>` 隨內容增高(`whitespace-pre-wrap break-words`),無截斷
- **resize 上限**:`resize-y` 預設無上限;需限制時 consumer 傳 `max-h-*` className(native resize 受 max-height 約束)
- **產品換底色**:class 用 `bg-*`,`style` 寫 `background` 或 `backgroundColor` 都可以;CSS 檔寫 `background`,不要只寫 `background-color`(深色主題、唯讀與停用的框會再疊一層底,顏色差幾階)。為什麼 → `../ScrollArea/scroll-area.spec.md`「邊界案例」。

### 字數上限與計數(`maxLength` / `showCount`;2026-11-26)

`maxLength` / `allowOverLimit` / `showCount` 與 Input 同一套,規則只住 `../Field/field-controls.spec.md`「字數計數」;純顯示與表格格(naked)不畫計數。範例:`textarea.stories.tsx`「多行輸入與字數限制」(「分享摘要」= `allowOverLimit` 先貼再刪)。

---

## 禁止事項

- ❌ 把 Input 強制換行使用（撐高、ignore Enter 為 submit）——多行用 Textarea
- ❌ Textarea 裡放 startIcon / endAction——textarea 慣例無 icon 框內
- ❌ Textarea 啟用水平 resize（`resize-x` / `resize: both`）——破壞 form 佈局
- ❌ 把 Textarea 當 code editor 用（無 syntax highlight / auto-complete）
- ❌ `variant="default"` readonly 移除底色填充 + padding——多行內容需要閱讀區域邊界訊號(naked 變體本就透明、邊界由 host context 提供,不在此限)

---

## 為何無 StateBehavior

Textarea 是 **Field Controls family 的多行變體**,共用規則由 `../Field/field-controls.spec.md` own:

- **無 StateBehavior**:Textarea 的互動狀態(focus ring / invalid / disabled / readonly)完全繼承 Field Controls SSOT(`field-controls.spec.md`「Mode — 表單三態 (view 見下方 View 段)」),無 Textarea 特有的 state 行為。重寫 StateBehavior = 與 Field family 漂移風險——狀態看 Field 規格 `StateBehavior`、四種模式看 Field 展示 `ValueInsteadOfControl`、各狀態用色看 Field 規格 `ColorMatrix`;要自己切用本元件 `Inspector` 的 mode / error。

對應 anatomy story:`Overview` + `Inspector` + `SizeMatrix`(只列上下內距,並排證明一行時跟 Input 等高) + 元件特有 `RowsResizeMatrix` + `Accessibility`;`ModeMatrix` 是只給檢查用的底稿(test-only)。

---

## 相關

- `../Input/input.spec.md` — 單行文字的對應元件
- `../Field/field-controls.spec.md` — Field Control 共用規則（mode / size / error / focus）
- `../Field/form-validation.spec.md` — blur 驗證標準（多行輸入的驗證時機）
- `../LinkInput/link-input.spec.md` — URL 特殊處理
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/textarea.md`

## A11y 預設

**ARIA / Pattern**:native `<textarea>` element 預設 a11y;label 關聯走 native `<label htmlFor>`(FieldLabel 渲染 `<label htmlFor={ctx.id}>`,textarea `id` 對應)。搭配 Field 時 textarea 自身補 `aria-invalid`(error 態)/ `aria-errormessage`(錯誤)/ `aria-describedby`(說明、字數計數與超過上限那行);規則見 `../Field/field.spec.md`「驗證與 aria 屬性」。

**Keyboard 行為**:

- Tab — focus
- 字母鍵 — 輸入
- Enter — 換行（不觸發 form submit，與 Input 不同）

**Focus**:邊框由 `<textarea>` 自己畫(裸 native textarea,沒有 fieldWrapper,見「定位」)。滑鼠點與鍵盤聚焦都亮主色邊框 1px,`default` 與 `naked` 結果相同,只是寫法不同(`focus-within:` / `focus-visible:`)。readonly 有值時長相一樣,但**只在鍵盤聚焦時畫、滑鼠點不變**。規則與原因住 `../Field/field-controls.spec.md`「Focus 行為」。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `field-controls.spec.md`
- `input.spec.md`
