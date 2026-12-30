---
component: SelectionItem
family: 2
variants: {}
sizes:
  sm: {}
  md: {}
  lg: {}
traits:
  - hasSizes
  - isStructural
  - isInternal
benchmark:
  - Radix Checkbox primitive: github.com/radix-ui/primitives/tree/main/packages/react/checkbox
  - Radix RadioGroup primitive: github.com/radix-ui/primitives/tree/main/packages/react/radio-group
  - Polaris Checkbox: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Checkbox
---

# SelectionItem 設計原則

## 定位

SelectionItem 是 **Checkbox 和 RadioGroup 共用的選項列**:控件 + 可選的圖示或頭像 + 標籤與說明,單行高度對齊同尺寸的 Input。它是內部零件,沒有公開匯出,也不依賴外部 primitive。

**勾選框 / 單選 / 開關共用的規則(尺寸、標籤、停用、唯讀、錯誤)唯一住所 = 本檔「三個元件共用」**;`../Checkbox/checkbox.spec.md`、`../RadioGroup/radio-group.spec.md`、`../Switch/switch.spec.md` 只寫自己的差異。該用哪一個 → `../Checkbox/checkbox.spec.md`「該用哪一個」。

**Layout Family**:`../../patterns/element-anatomy/item-anatomy.spec.md` 的 **Family 2（List item layout）**。`control` 槽放 Checkbox / Radio 的方框或圓,`prefix` 槽專供圖示 / 頭像,兩者是獨立的槽、可以並存(`<Checkbox icon>` 同時有方框與圖示)。

> **關於資料夾命名**:`SelectionControl/` 是概念群組名(同 `Menu/` 包 `menu-item.tsx`),裡面是 `selection-item.tsx` 與 `boolean-value.tsx`(檢視 / 唯讀的勾、叉、橫槓的唯一住所)。

---

## 何時用 / 何時不用

**SelectionItem 是 internal primitive**——不直接使用，透過 Checkbox / RadioGroup 消費。**裸用禁止；內部由 Checkbox / RadioGroup 組合消費允許**——consumer 與展示範例一律走公開 `<Checkbox label>` / `<RadioGroupItem label>` 路徑（自動 wire id/htmlFor）；primitive 自家 stories 展示自身 API 為唯一裸用豁免,裸用時仍要把 `htmlFor` 接到控件的 id(點文字會觸發控件,見「A11y 預設」;閘 `scripts/gates/static/field-label-binding-invariant.mjs` 保證(七))。

**DS 自己還有兩個地方也算「內部組合消費」、可以直接用**:元件把選項放進自己的外框、由外框管上下內距(`../AgentPanel/agent-panel.tsx` 的選項卡,列自己的上下內距歸零);列解剖頁把每一種列並排比較(`../../patterns/element-anatomy/item-anatomy.stories.tsx`)。條件兩個都要:`control` 放真的 `<Checkbox>` / `<RadioGroupItem>`,`htmlFor` 接到那顆控件的 `id` —— 讀屏狀態、鍵盤與表單整合由控件帶著【AI 推導】。產品與其他展示範例照走公開元件。

選項前面要圖示或頭像 → `<Checkbox icon={...}>` / `<RadioGroupItem avatar={...}>`,它們轉發本檔「結構」的 `prefix` 槽。裸用 `<SelectionItem>`、`control` 不放真的控件,會失去 Checkbox / Radio 的 ARIA 狀態、鍵盤與表單整合。

---

## 為什麼要獨立 primitive

Checkbox 和 Radio 只差形狀與指示器;對齊、上下內距、截行、停用完全相同。各寫一份的話,改了一邊的間距或截行,另一邊會忘記同步。

---

## 結構

```
[control]  [optional prefix (icon | avatar)]  [content: label + description]
```

- `flex items-start gap-2`:控件與內容對齊第一行。控件包在一行高的格子裡、跟第一行文字置中;標籤有好幾行時仍停在第一行,不跳到中間。
- 標籤與說明隔 2px(`../../patterns/element-anatomy/item-anatomy.spec.md`「兩種閱讀模式」)。
- **例外:頭像 + 說明**:
  - 頭像用大的,控件與頭像一起對「標籤 + 說明」的中間 —— 兩者是同一個視覺單元(`selection-item.tsx` `useBlock`;設計規格「尺寸對照表」的「圖示和頭像對齊哪一行」)。
  - 大頭像多大,照 `../../patterns/element-anatomy/item-anatomy.spec.md`「Avatar 尺寸選擇」依 `readingMode` 查:預設閱讀(選項的說明多半是要讀的句子);說明是辨認用的短資料時傳 `readingMode="scanning"`。
  - 同一個 CheckboxGroup / RadioGroup 裡任一列有頭像 + 說明 → 整組都用大頭像;沒有說明的那幾列,控件與名字對頭像中間、列跟著頭像長高(同一節「同一份選單 / 名單只用一種頭像」)。

### 字體

`text-body`(sm / md)/ `text-body-lg`(lg),建立 `1lh`,控件的格子高度跟著字走。

### Padding 公式

`py = (field-height - 1lh) / 2`(式子唯一住所 `../Field/field-wrapper.tsx` `fieldRowPaddingY`,MenuItem / Switch 設定列同一份)。這條 padding 公式讓單行選項跟同尺寸的 Input 一樣高:

- 單行:總高 = 同尺寸 Input 的欄位高(sm / md / lg 各消費自己的 `--field-height-*`)。
- 多行:內距不變,自然撐高。
- 切換密度:欄位高變,內距跟著算。

### Clamp 政策

標籤與說明預設完整顯示、不截行(`labelMaxLines` / `descMaxLines` = `'none'`):選項常承載條款、隱私聲明、條件描述,訴求是「**完整閱讀後同意**」,使用者必須完整看到他正在同意什麼。選單項才截成一行(`../Menu/menu-item.spec.md`):那裡是短的選項名稱,看不完可以重開選單。

公開的 `<Checkbox>` / `<RadioGroupItem>` 沒有改截行的參數,一律完整顯示;這兩個參數只在 SelectionItem 上。

---

## 三個元件共用

Checkbox、RadioGroup、Switch 都照這一段;各自的色彩表與開關軌道的尺寸在自己的規格。

### 尺寸

| Size | 方框 / 圓 | 框裡的勾、橫槓 | 圓裡的點 |
|---|---|---|---|
| sm / md(預設) | 16 | 12 | 8 |
| lg | 20 | 16 | 10 |

- sm 和 md 長相相同,留兩個名字是讓使用端直接傳跟欄位同一個尺寸。沒寫 `size` 時跟著 `<Field>`(`../Field/field-controls.spec.md`「Field context cascade」),群組裡的每一個選項也是。
- **控件比欄位矮**(欄位 28 / 32 / 36):方框、圓、開關是指示器,不是裝內容的容器;列高靠「Padding 公式」或 `<Field>` 的置中對到欄位高。

### 標籤

文字是**整個欄位**的名字 → 歸 `<Field>`;是**這一個選項**的名字 → 留在選項上:

| | 排法 | 放進 `<Field>` 時,自帶的 `label` / `description` |
|---|---|---|
| 單一 Checkbox | 控件在左、文字在右 | 不顯示,由 FieldLabel / FieldDescription 給 |
| CheckboxGroup 裡的 Checkbox、RadioGroupItem | 控件在左、文字在右 | 照樣顯示;FieldLabel 是整組的名字 |
| Switch | 文字在左、開關在列尾 | 不顯示,由 FieldLabel / FieldDescription 給 |

三者點文字都等於點控件(`<label htmlFor>`)。不要在外面手刻 `<label>` 排版。

### 停用

- **文字**:標籤、說明、前面的圖示都變 `text-fg-disabled`。
- **控件**:方框與圓 = `bg-disabled` + 透明框 + `fg-disabled` 的勾 / 橫槓 / 點;開關改用整體降透明度,因為它的開與關主要靠顏色分辨,換成灰階會看不出來(`../../tokens/color/color.spec.md`「兩種 disabled 策略:何時用哪個」)。
- **行為**:不可點、不可聚焦、滑過不變色。
- **照控件的狀態**:控件停用了,同一列的文字與圖示就跟著變、游標是禁止符號,不用在列上再寫一次 `disabled`(整組停用只傳到控件)。說明裡再放一列勾選框或單選時,內外兩列各看自己的控件,一列停用或唯讀不影響另一列。
- **整組停用**:`<RadioGroup disabled>` 一個參數;CheckboxGroup 沒有這個參數,用 `<Field disabled>` 或逐個傳。`<Field disabled>` 與自己傳 `disabled` 同效,不用兩處都傳。

### 唯讀

- **在 Field 裡、沒有自己的標籤**(單一 Checkbox、Switch,以及整個 RadioGroup):改畫唯讀灰框 + 值,跟 Input 唯讀同一種樣子。值 = 勾 / 叉 / 橫槓;單選 = 選中那一項的名稱(選項包在產品自己的元件裡也一樣)。可以 Tab 到。唯讀時它是一筆資料,所以不畫成一顆鎖住的控件(正本與出處 → `../Field/field-controls.spec.md`「Mode — 表單三態」)。
- **單獨用、或帶自己的標籤**(含 CheckboxGroup 的選項):顏色照平常,只鎖互動 —— 點控件、點文字都不變,不在 Tab 順序(單選群組例外,見下)。滑過也不變色:指標停在文字上時,`<label for>` 會讓控件一起進入 `:hover`,所以每個狀態另外釘回自己的靜止值。游標在控件與文字上都是一般箭頭,不是手形。
- **單選群組例外,單獨用的唯讀也走得到**:Tab 停在選中的那一個、方向鍵走得過去,選取不變(閘 `scripts/gates/browser/radio-group-tab-stop-invariant.mjs` 的方向鍵那一段)。理由:唯讀的內容使用者要讀得到,WAI-ARIA 1.2 `aria-readonly`(適用角色有 `radiogroup`)寫「Readonly elements are relevant to the user, and application authors SHOULD NOT restrict navigation to the element or its focusable descendants.」(<https://www.w3.org/TR/wai-aria-1.2/#aria-readonly>)【AI 推導】。
- 只傳 `checked` 不傳 `onCheckedChange` 不是唯讀:值鎖住了,仍可聚焦、可點。唯讀一律傳 `readOnly`。

### 錯誤與載入

- **錯誤**:三者都不變色、沒有紅框;由 `<FieldError>` 那行紅字呈現,控件只帶 `aria-invalid` 等屬性(`../Field/field.spec.md`「驗證與 aria 屬性」)。
- **載入**:三者都沒有載入狀態,點了立刻換值。送出中的進度由送出鈕的 `loading` 呈現,要鎖住選項就設 `disabled`;選項清單還沒讀到時,由使用端照筆數畫 Skeleton。

---

## 禁止事項

- ❌ 產品與展示範例直接用 `<SelectionItem>` —— 用 `<Checkbox label>` / `<RadioGroupItem label>`。DS 自己哪裡可以、條件是什麼,見「何時用 / 何時不用」。
- ❌ 在 Checkbox / Radio 之外複製這份排版,或只替其中一個改上下內距 —— 兩者必須同步。

---

## 為何無 ColorMatrix / StateBehavior

SelectionItem 只處理排版與上下內距,自己沒有底色、框線、滑過與選中;有回應的是傳進來的控件,色彩與狀態展示在 Checkbox / RadioGroup 的設計規格頁。它唯一的狀態是 `disabled`(見「停用」),`Inspector` 已足夠展示。規格頁留 `Overview`、`Inspector`、`SizeMatrix`、`Accessibility`;形狀(對齊)的對照是 `SizeMatrix` 的其中一段「圖示和頭像對齊哪一行」,取代 ColorMatrix。

---

## 邊界案例

- **沒有說明**:收成單行。
- **空標籤**:`label` 必填;傳空字串不防呆,會畫出點不到的空 `<label>`,使用端必須給有效文字。

---

## 相關

- `../Checkbox/checkbox.spec.md`、`../RadioGroup/radio-group.spec.md` — 兩個使用者;該用哪一個在 Checkbox 規格
- `../Switch/switch.spec.md` — 共用尺寸、標籤、停用、唯讀、錯誤的規則,排版是自己的設定列
- `../../patterns/element-anatomy/item-anatomy.spec.md` — 列結構的來源
- `../../tokens/uiSize/uiSize.spec.md` — `--field-height-*` token

## A11y 預設

SelectionItem 只渲染外層容器與指向控件的 `<label htmlFor>`(點文字會觸發控件)。鍵盤(Space 切換)、焦點框、勾選與讀屏狀態都由傳入的控件負責;焦點框是全域 `:focus-visible` 外描邊(`ds-canonical/references/focus-canonical.md`「框怎麼畫」),對齊 [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/) 的 checkbox / radio 模式。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `checkbox.spec.md`
- `menu-item.spec.md`
- `radio-group.spec.md`
- `switch.spec.md`
