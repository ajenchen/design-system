---
component: Field
family: self-contained
traits:
  - hasInteractiveStates
  - isStructural
variants: {}
sizes: {}
---

# Field 設計原則

> **Foundational SSOT rationale**(2026-04-25 approved;行數上限 → `ds-canonical/references/spec-rules.md`「Foundational SSOT rationale 與行數上限」):
> 表單 layout container canonical。Input / NumberInput / Checkbox / RadioGroup / Switch / Select / Combobox / DatePicker 等 field controls 皆消費本 spec 的 `orientation` / `controlLayout` / context API(mode / disabled / required / invalid / id)/ 水平對齊公式。跨元件 pattern canonical,scope 本質 > 單一元件。

## 定位

Field 是**表單欄位的佈局容器**。只負責排版（label / control / description / error 的空間關係）與**狀態 context**（把 mode / disabled / required / invalid / id 傳給子元件），**不擁有任何資料型別邏輯**。

與資料相關的一切（格式化、驗證、readonly 呈現、DataTable cell 顯示）住在各個資料型別的 Control 元件本身（Input、NumberInput、Checkbox、Switch 等）。Field 不 wrap、不代理、不轉換它們的行為。

**實作基礎**：自建。Field 只做 layout + context，**不綁任何表單引擎**：它同時是 DataTable cell（naked variant）與 view / readonly 純展示的載體，綁引擎會把這些非表單場景一起拖進去。同向：MUI FormControl 只提供 context（[FormControl.js](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/FormControl/FormControl.js)）；反例：shadcn 的 `FormField` 直接包 react-hook-form 的 `<Controller>`、脫離它就不能用（[form.tsx#L32-L42](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/form.tsx#L32-L42)），本 DS 不採。需要引擎時用 form 層的 `useFormValidation`（基於 react-hook-form，不外露；見 `form-validation.spec.md`「可執行層」段），Field 只經 `invalid` context 一行接入。

**Layout Family**：Field **不屬於** 4-Family Model 的 element layout families——它是 form composition pattern（包 Family 4 control + label + description）。見 taxonomy owner `patterns/element-anatomy/element-anatomy.spec.md`「Field Composition(不在 family 但相關)」段。

## 與 Field Controls 的職責切分

Field 和 Field Controls（名單見 `./field-controls.spec.md`「哪些元件吃 `<Field disabled>` cascade」）是兩件事：

- **Field**（本元件）：只管佈局 + 狀態 context
- **Field Controls / Checkbox / Switch / RadioGroup**：管自己的資料型別 + edit/readonly/disabled 三態 + 格式化(`mode="view"` 渲染供 DataTable cell 共用)

這麼拆的理由：**Checkbox 在 table cell、form field、settings row 應該是同一個 primitive**，不該為了進到 form 就被包一層 CheckboxField；form 的高度對齊由 Field 的 control area 負責，不由 primitive 本身負責。Field Controls 的詳細共用規則見 `Field/field-controls.spec.md`。

## 結構

```tsx
<Field orientation="vertical | horizontal" labelWidth="120px">
  <FieldLabel>姓名</FieldLabel>
  <Input value={name} onChange={setName} />
  <FieldDescription>會顯示在專案列表標題</FieldDescription>
  <FieldError>{errors.name}</FieldError>
</Field>
```

子元件有五種 slot：

| Slot | 元件 | 職責 |
|---|---|---|
| label | `<FieldLabel>` | 欄位名稱，handles required 星號、disabled 灰化、htmlFor 連結 |
| label action | `<FieldLabelAction>` | 欄位的次要動作(重設 / 全選 / 從範本帶入),畫在標籤行右端(見下方「Field 次要 action 的預留位置」;0.1.0-beta.158) |
| control | 任何非 label/desc/error 的 child | 輸入元件本體（Input、Checkbox、Switch...） |
| description | `<FieldDescription>` | 次要說明文字，fg-secondary;控件(Input / Textarea `showCount`)的字數計數畫在**這一行的右端**,沒有說明時這一行只有計數(`./field-controls.spec.md`「字數計數」) |
| error | `<FieldError>` | 錯誤訊息，error-text 色，`role="alert"`，無內容時不渲染 |

子元件寫法採**扁平結構**（直接作為 Field children），Field 內部用 `displayName` 判別 slot 類型並自動組合。consumer 不需要包 wrapper。

### Field 次要 action 的預留位置(`<FieldLabelAction>`)

(0.1.0-beta.158 前本段標題是「Field 次要 action 的預留位置（canonical,尚未實作）」—— 只有規則、沒有元件;0.1.0-beta.151 帳本條目以那個標題指到這裡。)

Field 若需要次要 action（如「重設」「全選」「從範本帶入」），**唯一預留位置 = label 行最右端**（label 與 action 兩端對齊；整個面板的「重設」不在這裡:面板有底部按鈕列 → 放底部左側(`../../patterns/overlay-surface/overlay-surface.spec.md`「底部區域:按鈕列 vs 列式」),沒有 → 放標題列右側(例:表格篩選面板的「恢復預設」、設定對話框右欄的「全部重設」)）：

- 形式：超連結樣文字（link-like text），**字級與行高皆同 FieldLabel**（`text-body` 14px、同 label 的 leading）——同字級同行高即天然等高,標籤行「不增高」靠的就是這一條。「不增高」是 user 2026-08-05 原話「且該文字不能影響到 field label 那行的高度,避免 field 被稱高」;用同字級同行高達成 = AI 推導(BL-269)。
- 硬約束：**不得增加 label 行高度**（避免 field 被撐高）。等高機制之外還需三個盒模型條件缺一不可：(1) **零垂直 padding、無固定高度盒**——禁用 DS `Button`（xs 也自帶 `h-field-xs` 固定盒 + 自身 leading，`button.tsx` xs variant），必須是純文字元素；(2) **單行 `whitespace-nowrap`**（換行即行盒 ×2）；(3) **不得用 padding 把盒子撐大**（padding 直接長高 label 行）；也**不得在文字外加一圈看不見的邊**——命中區恆等於可視／懸停回饋的形狀，超連結樣文字的目標就是那行文字本身（owner = `ds-canonical/references/hit-area-canonical.md`）。underline／focus ring 不佔佈局，無礙。經過(2026-09-24 撤回原文的「a11y 觸控目標」依據與外擴處方)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
- 此位置是 field 次要 action 的**專屬 slot**——禁止把次要 action 放在 control 下方、error 位置或 field 外圍（那些位置屬 description/error/表單層動作）。
- 對齊世界級：Polaris TextField `labelAction`（https://polaris.shopify.com/components/selection-and-input/text-field 的「With label action」example；2026-08-05 WebFetch 驗證 prop 存在）。
- 狀態：0.1.0-beta.158 實作為 `<FieldLabelAction>`(BL-016);上面幾條是 2026-08-05 記下的,查無逐字原話。**不得**把次要 action 放到別的位置(錯例:PeoplePicker 多人 story 曾把「重設協作者」按鈕放在 control 下方,2026-08-05 移除)。

**用法**:寫成 Field 的直接子元素(扁平結構,同其他 slot;Field 依 `displayName` 認出它),Field 把它交給 `FieldLabel` 畫在標籤行右端:

```tsx
<Field>
  <FieldLabel>描述</FieldLabel>
  <FieldLabelAction onClick={applyTemplate}>從範本帶入</FieldLabelAction>
  <Textarea … />
</Field>
```

**實作的落地**(`field.tsx` `FieldLabelAction` / `FieldLabel`;上面規則以外的細節是【AI 推導】,依據逐條附上):

| 項目 | 做法 | 依據 |
|---|---|---|
| 元素 | 原生 `<button type="button">`,字級行高 = `FIELD_TEXT_CLASS`(同 FieldLabel)、`whitespace-nowrap`、沒有任何內距 / 高度 class | 上面「形式」「硬約束」(1)(2)(3) |
| 顏色與字重 | 主色字、滑過 `primary-hover`、按下 `primary-active`、`font-medium`,同 Button `link` variant(`../Button/button.tsx` `link:` 那一組);滑過瞬間換色 | 「超連結樣文字」= DS 既有的連結樣按鈕長相(M23);`../../tokens/motion/motion.spec.md`「hover 回饋不做過渡」 |
| 標籤行 | `[標籤(可換行)][動作(貼右端、不縮)]`,兩者 `items-start`、間距 `gap-x-3` | 兩端對齊;同「說明在左、計數在右端」那一行(`./field-controls.spec.md`「字數計數」,`field-count.tsx` `FieldDescriptionRow`)。長標籤換行時動作停在第一行右端,不另起一行(Polaris `LabelWrapper` 是 `flex-wrap: wrap`([Labelled.module.css](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Labelled/Labelled.module.css#L19-L23)),動作會掉到下一行 = 標籤行變高,違反上面的硬約束,不跟) |
| 水平排 | 動作在標籤欄的右端(標籤欄 = 水平排的「label 行」);對齊公式(第一行中線對控件中線)照舊作用在整行上 | 「label 行最右端」逐字落地;標籤欄的寬看內容時,這一列要的寬 = 標籤 + 12 + 動作 |
| 不在 `<label>` 裡 | 有動作時 FieldLabel 拆成「外層 span + 內層 `<label>` 只包星號與文字」,動作是它的兄弟;點標籤行其他空白處照舊交給控件 | 同 `info` ⓘ 那一條(HTML 不准 `<label>` 含按鈕,`FieldLabel` 註解;2026-11-26 C8 (b)) |
| 停用 | Field `disabled`(或 `mode="disabled"`)→ 動作跟著停用(停用色、不能按);也收自己的 `disabled`。**按了之後自己變停用**(「重設」把值改回預設)或握著焦點時 Field 被停用:焦點留在動作上(`aria-disabled` + 擋觸發,焦點離開後才換回原生停用;與 Button 同一份 `lib/focusable-disabled.ts`) | M24 停用優先;`../../../ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」 |
| 讀屏 | 名稱 = 按鈕上的字;`aria-describedby` 預設指向這個欄位的標籤,同一頁好幾個「重設」時聽得出是哪一欄 | WCAG 2.4.4「Link Purpose (In Context)」的「programmatically determined link context」 |
| 沒有 FieldLabel | 不畫(開發模式 console 警告) | 沒有標籤行 = 沒有這個位置;Polaris `Labelled` 同樣只在有 `label` 時才畫 action:`const labelMarkup = label ? (`(`actionMarkup` 在它裡面,[來源](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Labelled/Labelled.tsx)) |
| 唯讀 / 純顯示 | 照畫,不自動藏 —— 給不給由產品決定(它通常會改值,唯讀時通常不給) | Field 只管版面與狀態,不替產品決定要不要有動作(本檔「定位」) |

**閘**:`scripts/gates/static/field-label-binding-invariant.mjs` 保證(三)(打包 DS 原始碼、渲染後比對:動作不在 `<label>` 裡、標籤文字不含動作的字、for / id 照舊、`aria-describedby` 指向標籤、停用跟著 Field、沒有 FieldLabel 不畫、動作沒有內距 / 高度 class 且單行;`--selftest` 把動作塞回 `<label>` 裡、拿掉 nowrap、加內距各自必紅)。標籤行高不變的像素量測在展示「標籤行次要動作(量測用)」那一則(本機與審查用)。

## 樣式規範（全部 codify 在 field.tsx 與同資料夾的 field.css〔只放閱讀情境的判斷〕，不依賴 consumer）

| 元素 | Token / 值 |
|---|---|
| FieldLabel（一般） | `text-body`（14px）/ `text-foreground`（neutral-9）;閱讀情境 `text-fg-secondary`(見「閱讀情境」) |
| FieldLabel 的長字 | 沒有空白的長字在字中間斷,不撐開表單、不蓋到控件;標籤在上、在左、在不在 `FieldGroup` 裡都一樣。一般的字不斷開。換行與軟連字號見 `./field-group.spec.md`「標籤欄寬」 |
| FieldLabel（disabled） | `text-body` / `text-fg-disabled`（neutral-6） |
| FieldLabel 的 required `*` | `text-fg-muted`（neutral-7），**貼齊 label 文字無 gap**，disabled 時 `text-fg-disabled` |
| FieldDescription（一般） | `text-body`（14px）/ `text-fg-secondary`（neutral-8）;字數計數（同一行的右端）同字級同色 + `tabular-nums`、說明 ↔ 計數 `gap-x-3`（`./field-controls.spec.md`「字數計數」） |
| FieldDescription（disabled） | `text-body` / `text-fg-disabled` |
| FieldError | `text-body`（14px）/ `text-error-text` / `role="alert"` |
| Field 內部 gap（vertical） | `gap-1`（4px） |
| Field 內部 gap（horizontal，content 欄） | `gap-1`（4px） |
| Horizontal 模式 label 與 control 的 gap | `gap-x-3`（12px）;**固定 12、是 Field 自己的值,不隨密度與 size 變**(user 2026-11-25 在決策卡選「固定 12 (Recommended)」;選項與建議是 AI 擬的)。不借 `--field-px`(控件框裡的左右內距,`../../tokens/uiSize/uiSize.spec.md`「Field Horizontal Padding」;剛好也是 12,改它不該連帶改欄距),也不借 `--layout-space-tight`(版面間距管元件與元件之間,這裡是 Field 一個元件裡面怎麼排,`../../tokens/layoutSpace/layoutSpace.spec.md`「親疏 3 級」)。Fluent UI React v9 的 `Field` 水平排標籤也是一個固定的 12(`spacingHorizontalM`,<https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-field/library/src/components/Field/useFieldStyles.styles.ts>、<https://raw.githubusercontent.com/microsoft/fluentui/master/packages/tokens/src/global/spacings.ts>) |
| Control area | inline:`min-h-field-{size}` + `flex items-center`;block:沒有 min-h(見「Control area:Inline vs Block」) |

**Label / Description / Error 字體固定 `text-body`（14px），不隨 field size 變**——Field size 只影響 input 高度，不影響表單佈局元素的 typography。**為什麼固定**：label / helper 是跨 Field family 的結構文字；若跟 control size 一起縮放，同一表單會失去一致的 label hierarchy。

## Orientation

### vertical（預設）

Label 在上、control 在下、description 和 error 往下堆疊。垂直節奏 `gap-1`（4px）。

```
[Label]
[Control]       ← min-h-field-md，control 垂直置中於此 box
[Description]
[Error]
```

適用：表單預設用這個。設定頁也是（user 2026-12-24 看「專案設定」的圖逐字「這張圖就是label要在上面，誰說設定頁面常放左邊？」）；對話框、面板裡的表單照預設【AI 推導】。

### horizontal

Label 在左、control + description + error 在右欄垂直堆疊。Label 與 control **垂直對齊於第一行中線**（見下一段）。原則正本(含兩個例外、程式兩層寫法)= `../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」;本元件的錨線 = 控件高 `--field-height-*`。

```
[Label]   [Control       ]
          [Description]
          [Error]
```

適用：要逐欄左右對照、那一區又固定夠寬時【AI 推導】。行事曆事件詳情放左邊是它自己的決定(`../Calendar/calendar.spec.md`「事件詳情浮層」)。一列一個開關的設定列不用 Field,用自帶標題的 Switch(`../Switch/switch.spec.md`「設定列 vs 水平 Field」)。標籤欄的寬由 `labelWidth` 控制(數字 = px;也收 CSS 寬度字串,例 `"30%"`、`"fit-content(120px)"`);不寫 = 自己的標籤多寬就多寬,在 `FieldGroup` 裡改照整組。數字 = px 是全 DS 長度參數的同一條規則(`ds-canonical/references/props-naming.md`「尺寸參數」)。

**同一張表單有好幾個水平 Field → 放進同一個 `FieldGroup`**,標籤欄才等寬。為什麼、寬怎麼來、怎麼設上限、太長怎麼換行,都只寫在 `./field-group.spec.md`「標籤欄寬」。

## Horizontal 模式 label 垂直對齊

依 `controlLayout`(Field 自動偵測)分兩套對齊語意:

**A. Inline control**(Input/Button/Switch/SegmentedControl)— control 有固定 `--field-height-{size}`,可談中線。
- label ≤ field-height → 第一行中線對齊 control 中線(視覺置中)
- label > field-height → 看標籤欄的寬怎麼來(`./field-group.spec.md`「標籤欄寬」表):看內容(前兩列)= 第一行對值的第一行,上下各補 `calc((field-height - 1lh)/2)`(一行的標籤位置不變)【AI 推導,BL-1056】;寫死(第三列)= 齊頂對齊 control top(2026-12-24 照舊,既有畫面不動)
- 實作:`min-h-field-{size} flex flex-col justify-center`(內容 < min-h → justify-center 置中;內容 > min-h → 容器被撐大,top 對齊)
- `{size}` 是 **Field 的尺寸**(Field 寫的 → 同組偏好 → 控件型別的偏好 → 所在區域 → md;`field.tsx` 解析順序),不是控件上單獨寫的 `size`:控件寫的尺寸跟 Field 不同時,標籤列照 Field、中線會差(例:區域給 sm、只在 Input 寫 md → 差 2px)—— 要標籤列與控件同一個尺寸,寫在 Field 上(`../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」;2026-12-20 BL-684)

**B. Block control**(RadioGroup/CheckboxGroup)— 多行群組無整體中線,錨點 = 第一個 item 第一行中線在 `field-height/2`(SelectionItem `py = calc((field-height - 1lh)/2)` 維持)。
- label 第一行永遠對齊第一個 item 第一行
- 實作:`padding-top: calc((field-height - 1lh)/2)`

**為什麼分兩套**:inline / block 是不同的對齊語意模型(固定高度可談整體中線 vs 多行群組只有第一行錨點),必分兩套。純 CSS 跨 size/density/字體自動連動,無 JS 測量。(附註・技術陷阱:曾試 `min-h + flex-center` 統一,出 block + 長 label regression——justify-center 失效 + 跟 SelectionItem 公式錯位,勿再嘗試)

## Control area:Inline vs Block

Field 的 control area 有兩種佈局模型,涵蓋所有 control 類型。**核心原則:無論哪一種,「control 第一行內容的中線」都錨在 `field-height/2`**——這是維持 FieldGroup 垂直韻律的關鍵錨點,也讓 horizontal 模式的 label 公式對 inline / block 都成立。

| Layout | Control area 樣式 | 適用 control |
|---|---|---|
| **inline**(預設) | `min-h-field-{size}` + `flex items-center` | Input / NumberInput / DatePicker / TimePicker / Select / Combobox / PeoplePicker / LinkInput / Textarea、Checkbox / Switch / 單一 Button(如 upload picker) |
| **block** | `flex flex-col items-start`,**不設 min-h、不加 padding-top**(第一行對齊由 block primitive 自帶 py 保證,見「如何宣告 block primitive」) | RadioGroup / CheckboxGroup / FileUpload `variant="dropzone"` / DataTable、產品自己的多行或高度不固定的區塊(例:富文字編輯器) |

- **block 對齊第一行,不整組垂直置中**:整組置中會讓第一個選項往下掉、跟標籤第一行錯開,FieldGroup 裡 inline / block 並排時節奏也斷掉;後續選項從第一行往下流,標籤的錨點就不隨選項數量改變。
- **primitive 不為了表單自己變高**:Checkbox / Switch / RadioGroupItem 保持原生尺寸(16–20px),高度節奏由 Field 容器的 min-h 提供 —— 同一顆 primitive 在 table cell、toolbar、menu 裡才不受表單高度影響,也在任何 size / density 自動對齊。

### 水平排列 Field 時的垂直對齊

多個 Field 並排時,不論 inline 還是 block,**「控件第一行中線」都落在同一條線上**(同上方核心原則)。

## 如何宣告 block primitive(程式化機制)

block / inline 是**元件固有性質**(RadioGroup 永遠 block,Input 永遠 inline),由 primitive 自我宣告:

```tsx
const RadioGroup = /* @__PURE__ */ withStatics({ fieldLayout: 'block' }, /* @__PURE__ */ named('RadioGroup', …))
```

包起來寫、不另外寫一行指派:那一行打包工具當成有副作用,用不到的元件也會整支留在產品的包裡(`lib/named-component.ts`)。偏好尺寸 `fieldPreferredSize` 同一種寫法。

Field render 時迭代**全部** control child 的 `type.fieldLayout`,**任一**宣告為 `'block'` 即整個 area 切 block(first-block-wins);全部缺宣告則 `'inline'`。同一個元件依 variant 排法不同時,`fieldLayout` 寫成函式 `(props) => 'block' | 'inline'`,Field 拿該 child 的 props 求值(FileUpload:拖放區 block、按鈕 inline)。Consumer 完全無感(`<Field><RadioGroup>...</RadioGroup></Field>` 自動切 block)。

**為什麼這機制**:Consumer 傳 prop 易忘 → 歪;Field 內寫死白名單 → 跟 primitive 名稱耦合。Primitive 自宣告 = Field 0 耦合,新增 block primitive 只在自己檔案加 1 行。**逃生艙**:`Field controlLayout="inline"|"block"` prop 覆寫(consumer 手寫 JSX 當 control 無法偵測時用)。

**第一行對齊責任**:Field 的 block control area **不加 paddingTop**(避免跟 RadioGroup 自帶的 `py = calc((field-height - 1lh) / 2)` 加兩次);需要標籤對齊的 block primitive 自己保證第一行位置(RadioGroup / CheckboxGroup 自帶;FileUpload 拖放區、產品自己的區塊自管)。**已宣告 block**:`RadioGroup`、`CheckboxGroup`、`DataTable`(各自宣告處的 `fieldLayout: 'block'`);`FileUpload` 的 `variant="dropzone"`(預設;以函式依 variant 宣告,`variant="button"` 是行內觸發鈕、維持 inline)。新增區塊類控件照同一種寫法。

## FieldContext — 子元件如何讀 Field 狀態

Field 透過 Context 暴露下表的狀態;DS 控件用 `useFieldContext()` 讀(內部用,套件不匯出)。

**公開給產品的值**(2026-11-26,ws-upstream C29 / WS5-2):產品自己做的控件(DS 沒有的,例:接第三方富文字編輯器)放進 `<Field>` 時,用根出口的 **`useFieldState()`**(不在 Field 裡回 `null`)。它只公開九個值:下表的 `id`、`descriptionId`、`errorId`、`mode`、`disabled`、`required`、`invalid`、`size`,加上 `labelId`(`<FieldLabel>` 的 id);下表其他欄位與 `variant`、`surface` 不公開。

- 怎麼接 `aria-*` → 下方「產品自己寫的控件怎麼接 aria-*」;完整寫法 = 範例 `./field.anatomy.stories.tsx`「自訂控件接上 Field」。
- 外框與「浮層開著」的記號 → 根出口的 `fieldChromeVariants`、`fieldOpenProps`(下方「Field state machine SSOT」記號那一條)。
- 要撐滿剩下的高度時呼叫根出口的 `useFieldFillHeight()`(唯讀的九個值之外唯一公開的動作,2026-12-20 BL-775;下方「產品自己寫的控件怎麼撐滿剩下的高度」)。

| 欄位 | 用途 |
|---|---|
| `id` | FieldLabel 自動 `htmlFor`、Input 自動 `id`;一格放一組控件時只給第一個(見「一個 Field 放一組控件」) |
| `descriptionId` | FieldDescription 的 id，Input 自動 `aria-describedby` |
| `errorId` | FieldError 的 id，Input 自動 `aria-errormessage` |
| `mode` | `edit` / `view` / `readonly` / `disabled`，Control 決定自己的視覺形態 |
| `disabled` | Control 顯示 disabled 樣式 |
| `required` | FieldLabel 自動渲染 `*`；Input 自動 `aria-required` |
| `invalid` | Control 顯示 error 邊框；Input 自動 `aria-invalid` |
| `size` | Control 自動同步尺寸（sm / md / lg） |
| `orientation` | FieldLabel 的垂直對齊策略(horizontal 模式依 `controlLayout` 分兩套:inline = `min-h-field` + `justify-center`、block = padding-top 公式;見「Horizontal 模式 label 垂直對齊」) |
| `hasFieldWrapper` | Primitive 讀到此旗標時應忽略自己的 label / description prop，由 FieldLabel / FieldDescription 接管 |
| `registerControlError` | Control 把**自己驗出來的**錯誤說明交給 Field 的錯誤區畫(畫法同 `<FieldError>`);使用端的 `<FieldError>` 有字時以使用端為準、只出一行。2026-11-22 起 LinkInput 用(`../LinkInput/link-input.spec.md`「錯誤說明」),2026-12-01 起 Input / Textarea 的「超過上限 N 字」也用(`./field-controls.spec.md`「字數計數」超過上限,BL-139);沒有 control 宣告時 Field 畫面不變。`registerControlCount` / `countId` 同一種做法:Input / Textarea 開 `showCount` 時把字數交給 Field 畫在說明那一行的右端,`countId` = 計數那一格的 id(2026-11-26,`./field-controls.spec.md`「字數計數」) |
| `registerControlHeight` | 控件宣告撐滿(`'fill'`;2026-12-01 起 Textarea `height="fill"`,`../Textarea/textarea.spec.md`「Rows / 高度控制」,BL-154;2026-12-20 起登記一律經公開的 `useFieldFillHeight`,產品自己做的控件同一份,BL-775 —— 見「產品自己寫的控件怎麼撐滿剩下的高度」):Field 的根在所在的 flex 直欄裡長高(`grow`),控件那一層也長高、改成直欄讓控件撐滿;水平排時右欄撐高、標籤仍靠上。Field 包在 FieldGroup 裡時向那一組登記,那一組(與外層的組)跟著長高。根同時帶 `data-field-fill`:它是容器主體最後一個東西時主體底給 `loose`、不收尾(`../../tokens/layoutSpace/layoutSpace.spec.md` 總原則 ④)。同 `registerControlCount` 的做法;沒有 control 宣告時 Field 畫面不變 |

### 一個 Field 放一組控件

國碼 + 電話、證號 + 上傳按鈕、開店 + 打烊時間這類「同一個欄位、好幾個控件」(接合成一框 = `../FieldControlGroup/field-control-group.spec.md`)。DS 控件自動處理,規則如下【AI 推導 2026-12-22:依本檔「FieldContext」表的 `id` 列與 `./field-controls.spec.md`「Focus 行為」的「`id` 照帶」】。做法:DS 控件一律走 `field-context.ts` `useFieldControlIdentity`。閘:`scripts/gates/browser/form-validation-contract-invariant.mjs`(G- 各列)、`scripts/gates/static/field-label-binding-invariant.mjs` 保證(六)。

- Field 的 `id` 只給第一個控件;其餘用自己的 id,名字由 `aria-labelledby` 接欄位標籤。點標籤、錯誤摘要連結都到第一個。第一個 = 畫面上排最前面的,後來才出現、重掛、換位置都照這條;它卸載時由下一個接手。
- **點標籤,焦點到第一個控件,不分它是不是原生元素**:瀏覽器只替原生的輸入框與按鈕交焦點,Select / Combobox / PeoplePicker / DatePicker / TimePicker 的觸發欄位、日期區間由 `FieldLabel` 代交 —— 只給焦點,不打開選單、不切換;停用的不給;算滑鼠點(`../../../ds-canonical/references/focus-canonical.md`「什麼時候畫(真焦點)」)。`id` 掛的元素自己不收焦點(日期區間的外框)→ 給裡面第一個按鈕或輸入框。產品自己寫的控件同一條;產品給標籤的 `onClick` 先跑,擋了預設就不交【AI 推導 2026-12-23;使用者 2026-12-23 授權照建議】。
- 使用端自己給 `id` 的控件不領 Field 的 `id`:它是第一個控件時,標籤指它的 `id`,點標籤一樣到它;`id` 換掉、控件重掛都跟著。`FieldLabel` 自己寫了 `htmlFor` 照寫的。這時錯誤摘要的連結要寫控件的那個 `id`,寫 Field 的到不了它【AI 推導 2026-12-27:依上面「點標籤,焦點到第一個控件」】。
- 使用端自己給的 `id`、`aria-label`、`aria-labelledby` 一律優先;原生控件(輸入框、勾選框、開關)有自己的原生 `<label>`(`htmlFor` 指到它或包住它)時也以那個標籤為準。例外:Select、Combobox、Slider 與編輯中的 PeoplePicker 不收 `aria-labelledby`,要自己命名就給 `aria-label`;FileUpload 的 `variant="button"` 收到的 `id` 與 `aria-label` 都落在包著按鈕的那一層,那一層沒有角色,讀屏不保證念得到、不要靠它命名;按鈕的名稱固定是欄位標籤 + 按鈕上的字(`../FileUpload/file-upload.spec.md`「放進 Field」)。同一格的控件只接欄位標籤會同名(兩個都念「營業時段」)→ 每個給自己的 `aria-label`(「開店時間」「打烊時間」)。
- 表格放在 Field 裡時,格子裡的控件不算這個 Field 的控件(自己寫的 `cell`、表頭、列操作同一條):不拿它的 `id`,點標籤不會跳進格子;內建型別的格子由表格給名稱。
- 從 Field 裡打開的浮層(Popover、Dialog、Sheet、HoverCard、選單)、放在 Field 裡的排序清單(SortableList)的列,裡面的控件也不算;Field 自己沒有控件時,裡面第一個仍拿它的 `id`。
- 這幾處自己放的控件由產品給 `aria-label`。沒給時:下拉、日期、時間、勾選群組、單選群組、滑桿、評分念欄位標籤;其餘只念自己的字(輸入框的提示字、上傳鈕上的字),沒有字就沒有名稱。
- 產品自己寫的控件讀 `useFieldState()` 時拿到的是 Field 的 `id`:它是第一個控件才掛;不是第一個就用自己的 id、`aria-labelledby` 接 `labelId`。

### Control 偏好尺寸（`fieldPreferredSize`）SSOT

Field 的 `size` 依序取 **Field 自己寫的 → 範圍的同組偏好 → 自己控件宣告的 `fieldPreferredSize` → 所在區域的預設尺寸 → md**(`field.tsx`;Field 裡外的控件自己怎麼解析 → `field-controls.spec.md`「Field context cascade」表 size 列)。寫在 Field 或控件上的 `size` 永遠優先,不會被下面的註冊覆寫。

- **控件的偏好**:控件在自己的檔案用 static `fieldPreferredSize` 宣告(唯一現行宣告者 = InlineEdit `'sm'`，owner 句 `InlineEdit/inline-edit.spec.md`）。
- **解析時序**：控件是 Field 的直接子元件時，Field 同步讀 static。wrapper 元件、`React.memo` 或 HOC 會遮蔽 static，控件改在掛載時用 `useRegisterFieldPreferredSize` 補註冊：控件自己先同步解析成偏好尺寸，Field 的控件槽高度在註冊後跟上;註冊用 layout effect,在瀏覽器第一次畫之前完成(不會先畫一格 md 再跳)。
- **同組同高**:在 FieldGroup 裡、自己沒寫 `size` 的 Field 再把控件偏好登記給範圍(最外層 FieldGroup),整組沒寫 `size` 的列共用。規則與理由住下方「閱讀情境」效果第 3 條;所在區域(2026-12-18;收了也算明確指定、控件跟著;哪幾種區域、各給哪一檔)住 `../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」,不登記給範圍(它是容器給的預設,不是哪一列控件的偏好)。

### Primitive 的 Field-aware 行為

**Checkbox / Switch / RadioItem** 等 primitive 自己有 `label` / `description` props 可用於**獨立使用場景**（不在 Field 內），但在 Field context 內時：

- 讀到 `hasFieldWrapper === true` 就**忽略自己的 `label` / `description` props**（若 consumer 誤傳，開發環境可 warn）。CheckboxGroup / RadioGroup 裡的選項例外：`label` 是選項名稱，必須寫
- 改由 `<FieldLabel>` 和 `<FieldDescription>` 接管這兩個 slot,避免「雙層 label」

這個機制讓**同一個 primitive 可以在兩種情境下正確呈現**,一份樣式規範：

```tsx
// 情境 A：獨立使用（toolbar / settings row / dashboard widget）
<Checkbox label="訂閱電子報" description="每週一封" />

// 情境 B：form 內（Field 接管 label）
<Field>
  <FieldLabel>訂閱電子報</FieldLabel>
  <Checkbox />
  <FieldDescription>每週一封</FieldDescription>
</Field>
```

## Required 星號

- Field 的 `required` prop 透過 context 傳給 FieldLabel 自動渲染 `*`
- 星號 `text-fg-muted`（neutral-7），**緊貼 label 文字無 gap**（不用 `margin-right`）
- Disabled 時星號改為 `text-fg-disabled`（neutral-6），與 label 同步降色
- 個別 FieldLabel 可用 `required` prop 覆寫 context 值

**為什麼貼齊無 gap**:星號是 label 語意的一部分,不是獨立視覺元素,所以不需要間距(星號本身 `aria-hidden`,SR 的 required 資訊由控件 `aria-required` 承擔——見「A11y 預設」段)。

## FieldLabel `info` icon(2026-06-10 文件化,對齊 field.tsx 既有實作)

label 文字後可帶 info icon(ℹ)hover 出 tooltip 補充說明:`<FieldLabel info="說明文字">`。

- **ⓘ = 公開元件 `InfoTooltip`**(`../InfoTooltip/info-tooltip.spec.md`,長相、游標、讀屏名稱、尺寸的規則與出處住那裡,本處不重述)。與 label 間距 `gap-1`(4px);標籤裡固定 16(`size="md"`:標籤字級固定 text-body,不隨欄位尺寸變)
- **結構:ⓘ 不住在 `<label>` 裡**:ⓘ 是 `<button>`,HTML 規定 `<label>` 不得含其他可被標籤的元素(WHATWG HTML「The label element」內容模型:https://html.spec.whatwg.org/multipage/forms.html#the-label-element);住在裡面時控件的讀屏名稱會把說明文字一起念進去。所以有 ⓘ 時外層是 `<span>`(帶同一組版面 class 與 `data-field-slot="label"`),`<label>`(id / for)只包星號 + 標籤文字,ⓘ 是它的兄弟;沒有 ⓘ 時是單一 `<label>`。**點擊範圍兩種一樣**:點標籤列的空白處 = 點 `<label>`(控件只收到一次,勾選類控件不會一下切兩次);點 ⓘ 是看說明,不轉給控件(`field.tsx` `FieldLabel` 的 `forwardBlankClick`)
- **disabled 時整顆不渲染**(`field.tsx` `FieldLabel` 的 `showInfo`)— info 是滑過／聚焦才浮出的補充說明,非類型身份 indicator,non-editable 隱藏。就地編輯的 `editable={false}` 不是停用,ⓘ 照常出現 —— 這正是說明「為什麼不能改」的建議位置(`../InlineEdit/inline-edit.spec.md`「editable 閘」;2026-12-08)
- **FieldLabel 以外要放 ⓘ**(設定列標題、區塊標題旁):用 `InfoTooltip`(user 2026-11-27 選「甲 公開說明圖示元件」;設計定位與原話住 `../InfoTooltip/info-tooltip.spec.md`「定位」)
- 範例:`field.stories.tsx`「標籤旁的說明圖示」

## 驗證與 aria 屬性

- `invalid` 透過 context 讓 Control 顯示 error 邊框、自動 `aria-invalid`
- `errorId` 讓 Control 自動 `aria-errormessage`;`<FieldError>` 自帶 `role="alert"` 並有 id = `errorId`,無 children 時不渲染、不佔位
- `descriptionId` 讓 Control 自動 `aria-describedby`;開了字數計數時再接 `countId`(說明在前、計數在後;`./field-controls.spec.md`「字數計數」),「超過上限」那一行出現時再接 `errorId`
- 控件自己驗出來的錯誤(LinkInput 的網址格式、Input / Textarea 的超過字數上限)經 `registerControlError` 由 Field 畫在同一個錯誤區、同一個 `errorId`;使用端的 `<FieldError>` 有字時只畫使用端那行(一個欄位只有一行錯誤)
- 唯讀時換成一塊文字的控件,外殼接同一組說明、錯誤、必填(Select、Combobox、DatePicker、DatePickerRange、TimePicker、NumberInput、PeoplePicker);PeoplePicker 的外殼是群組,不准用必填,靠標籤的 `*`

### 產品自己寫的控件怎麼接 aria-*(2026-11-26)

上面的「自動」只發生在 DS 控件身上。產品放進 Field 的自訂控件(自己畫的滑桿、評分條、色票格)二選一:用根出口的 `useFieldState()` 拿值(上方「公開給產品的值」),或給 `<Field id="…">`、照固定規則自己拼 id。兩種寫法接出來一樣:

| 控件掛什麼 | 用 hook | 自己拼 | 什麼時候掛 |
|---|---|---|---|
| `id` | `id` | `${id}` | 它是這一格的第一個控件時(見「一個 Field 放一組控件」) |
| `aria-labelledby` | `labelId` | `${id}-label` | 不是原生表單元素時(例 `role="slider"`、`role="textbox"` 的 div:`<label for>` 給不了它名字) |
| `aria-describedby` | `descriptionId` | `${id}-description` | 有放 `<FieldDescription>` 才掛(hook 一律回 id,不代表說明存在) |
| `aria-invalid`、`aria-errormessage` | `invalid`、`errorId` | `${id}-error` | `invalid` 為 true 時兩個一起掛;`<FieldError>` 該不該出現看同一個 `invalid`,兩者不會各說各話 |
| `aria-required` | `required` | `"true"` | 必填、而且角色准用時(`slider`、`button`、`group` 不准用,必填只靠標籤的 `*`) |

`<FieldDescription>` / `<FieldError>` 自己傳了 `id` 時以傳入的為準。說明包在自己的小元件或 `div` 裡,控件一樣接得到。不要掛指向不存在元素的 id。

**產品自己寫的控件怎麼撐滿剩下的高度**(2026-12-20,BL-775):控件(例:名單匯入的標籤框、接第三方編輯器)要像 Textarea `height="fill"` 一樣長到所在 flex 直欄剩下的高度時,在控件裡呼叫根出口的 **`useFieldFillHeight(active = true)`**,不要自己量高度、在 Field 上寫 `grow`,或手寫 `pb-*` 去頂主體的底。

- ① 呼叫一次;只在某些狀態撐滿時傳布林值(例 `useFieldFillHeight(expanded)`),`false` 或卸載時收回,不在 Field 裡什麼都不做;登記入口只有這一個,Textarea `height="fill"` 也呼叫它(`../Textarea/textarea.tsx`),兩者不會分岔。
- ② Field 做上表 `registerControlHeight` 那一列的事(根與控件那一層長高、水平排右欄撐高、FieldGroup 跟著長高),根帶 `data-field-fill`:它是容器主體最後一個東西時,框(含框下的說明 / 錯誤 / 字數)到主體底給 `loose`(標準密度 16、寬鬆 24),不給收尾的 48,頂部不變。
- ③ 控件的根在直欄裡接住高度(`grow` 或 `flex-1`)並給最矮高度(同 Textarea 的 `rows` 行),內容多了在控件內捲。
- ④ 一翻兩瞪眼:DS 的 Textarea `height="fill"` 自己登記;自訂控件呼叫 `useFieldFillHeight()` → 同一個結果;沒呼叫的(包括自己用 `grow` / `h-full` 撐高的)照一般欄位,整頁尺度的容器底 48;Field 以外自己撐滿的大區塊不在這一條(`../../tokens/layoutSpace/layoutSpace.spec.md`「元件角色」最後一段)。
- 範例 `../Textarea/textarea.stories.tsx`「撐滿對話框的高度」;自訂控件的量測夾具 `scripts/test-fixtures/textarea-fill-height/fixture.tsx`(`?custom=1`,閘 `scripts/gates/browser/textarea-fill-height-invariant.mjs`)。
- **命名**(3 重 test):① 既有詞彙 —— 值沿用 `height="fill"` 的 `fill`(`../../../ds-canonical/references/props-naming.md`「尺寸參數」,該列已有世界級依據),前綴沿用同檔 `useField…` 家族(`useFieldState`),動作只有一個所以不叫 `register…`(登記函式本身不外露);② 世界級 —— 五家欄位外殼都沒有撐滿的公開參數(2026-12-20 讀 main 原始碼,待辦 BL-775 evidence[4]):shadcn Field <https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/field.tsx>、Radix FormField <https://raw.githubusercontent.com/radix-ui/primitives/main/packages/react/form/src/form.tsx>、MUI FormControl <https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/FormControl/FormControl.js>、Ant Form.Item <https://raw.githubusercontent.com/ant-design/ant-design/master/components/form/style/index.ts>、Polaris Labelled <https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/Labelled/Labelled.tsx>,所以這一題沿用 `fill` 這個值已有的依據、不另找名字;③ 同字別義 —— `data-layout-body="fill"`(容器撐滿)與它同一個意思(撐滿可用的高度),DS 裡沒有別的 `useFieldFill…`。

## FieldGroup → `field-group.spec.md`(2026-11-27 抽出)

「FieldGroup — 多 Field 垂直堆疊」(欄位垂直間距 = `--layout-space-loose`、`gap` 檔位退役紀錄)、標籤欄寬、方向往下帶,整段住在 `./field-group.spec.md`;本檔只留這個指標。

## 閱讀情境(2026-11-25;本段是唯一住所,其他規格只指過來)

**什麼時候算**:一個**範圍**裡有就地編輯(`InlineEdit`,含 `editable={false}` 鎖定的值)或 Field 層純顯示(`<Field mode="view">`)= 閱讀情境 —— 這組值大部分時間是被讀的(`../InlineEdit/inline-edit.spec.md`「何時用」);兩種都沒有 = 一般表單。範圍 = 最外層 `FieldGroup`,不在組裡的 `Field` 就是它自己(巢狀的組不另算範圍;標籤欄寬不看範圍,照 `./field-group.spec.md`「標籤欄寬」)。

| 範圍裡有 | 標籤色(效果 ①) | 沒有框的值內縮(效果 ②) | 同組同高(效果 ③) |
|---|---|---|---|
| 就地編輯 | `fg-secondary` | 內縮 | 跟 |
| 只有 Field 層純顯示 | `fg-secondary` | 不內縮:純顯示的值本來就齊控件欄左緣 | 不跟:純顯示不宣告偏好尺寸 |
| 都沒有(一般表單,含整組按「編輯」變成表單之後) | `foreground` | 不內縮 | 不跟 |

**對齊線**:水平排 = 標籤欄(同組等寬,`./field-group.spec.md`「標籤欄寬」)+ 12(「樣式規範」表)+ 控件框。看得見的值都落在同一條線:水平排 = 框內字線(`--field-bleed` = 框寬 + `--field-px` = 13,`../../tokens/uiSize/uiSize.spec.md`「Field 外框寬與框內字線」),垂直排 = 標籤左緣。

| 東西 | 水平排(標籤在左) | 垂直排(標籤在上) |
|---|---|---|
| 就地編輯的框(靜止透明框 / 滑過底色 / 編輯中的輸入框) | 跟一般輸入框同位置、同寬,不外伸;離標籤欄 12 | 左右各外伸 `--field-bleed`;標籤下緣 ↔ 框上緣 4(`gap-1`) |
| 框裡的字 / Tag / 頭像 | 框內 13 = 框內字線 | 標籤左緣 |
| 沒有框的值(開關、單一勾選框;CheckboxGroup 選項不算) | 往右內縮 `--field-bleed` 到框內字線 | 不動(本來就在標籤左緣) |

- **效果**:
  - ① **標籤色 = `fg-secondary`,同一個範圍只用一個標籤色**:範圍裡混放一般輸入框時,那一列的標籤也一起變,不逐列換。理由:次要色看的是這一塊在做什麼(大部分時間被閱讀),標籤是結構不是資訊本體(同 `../DataTable/data-table.spec.md`「Header 文字弱化」;同色清單住 `../../tokens/color/color.spec.md` `text-fg-secondary` 用途列)。世界級同一塊的標籤也只有一種顏色:Atlassian InlineEdit(<https://raw.githubusercontent.com/pioug/atlassian-frontend-mirror/master/design-system/inline-edit/src/inline-edit.tsx>、<https://raw.githubusercontent.com/pioug/atlassian-frontend-mirror/master/design-system/form/src/label.tsx>)、Salesforce(<https://raw.githubusercontent.com/salesforce-ux/design-system/master/ui/components/form-element/base/_index.scss>)、Ant ProDescriptions(<https://raw.githubusercontent.com/ant-design/pro-components/master/src/descriptions/schemaToDescriptionsItem.tsx>、<https://raw.githubusercontent.com/ant-design/ant-design/master/components/descriptions/style/index.ts>)。
  - ② **沒有框的值對齊框內字線**(上表;只看就地編輯)。RadioGroup / CheckboxGroup / Rating 等其他沒有框的值目前全 DS 0 用法;出現時照「看得見的值都落在同一條線」在上表加一列、不另立對齊規則,加列前先核對該元件怎麼套(整組內縮或逐項對齊)【AI 推導 2026-11-26】。
  - ③ **同組同高**:範圍裡有控件宣告偏好尺寸(目前只有 InlineEdit 的 `sm`)→ 整組沒寫 `size` 的列都用它(開關那列 32 → 28),自己寫了 `size` 永遠優先;偏好不同取最小【AI 推導 2026-11-25:同組只能一個高度,結果不能看掛載先後】。理由:Field 的預設 `md` 是「沒人決定過」的值,不得壓過控件宣告的偏好(`../InlineEdit/inline-edit.spec.md`「在 `<Field>` 內也是 `sm`」)。繪製前登記(上方「Control 偏好尺寸」),伺服器端渲染第一格仍可能是 md;FieldGroup **不新增**公開 `size`。
  - 列距不是閱讀情境的效果:照一般表單 `loose`(`./field-group.spec.md`「欄位垂直間距」)。
- **不變與邊界**:
  - 進編輯後,同範圍的標籤色、開關位置、列高都不變。
  - **容器左右內距 ≥ `--field-bleed`**:垂直排的框會外伸進容器內距(16 夠;12 的表格格子會凸 1px,規格本來就不在格子裡放 InlineEdit)。
  - 有就地編輯的範圍裡不能改的值一律 `editable={false}`(不放停用的列、不直接寫 `mode="view"`;readonly 可用、有代價;滑過不出鎖頭,要說明原因用標籤旁 ⓘ)—— 規則與出處住 `../InlineEdit/inline-edit.spec.md`「editable 閘」。
  - 閱讀情境的 FieldDescription 與標籤同色同字級:已知行為,目前 0 用法、未定義。
  - **Field 層純顯示 `<Field mode="view">` 只有一種用途** = 整組按「編輯」才變表單的區塊平常的樣子(唯讀清單仍用 DescriptionList,下方「何時不用」)。切成表單後每一列都是 `mode="edit"`,標籤回到 `foreground`;表單裡不能改的欄位用 `readonly`、不用 `view`(`./field-controls.spec.md` 開頭「每個元件統一以 `mode` prop 切換樣態」第 1 點),所以整張表單不會變成閱讀情境。
- **檢視態的按鈕**(Field 層純顯示裡當控件的按鈕,下方「Button 作為 control 的判斷標準」):照「值的第一個可見元素齊控件左緣 = 標籤左緣」(`./field-controls.spec.md`「軸一 view mode」),不另立規則;看得見的邊界 = 有框看框、沒框看字。

  | 按鈕 | 怎麼齊左 |
  |---|---|
  | 有框(`primary` / `secondary` / `tertiary`) | 框齊控件欄左緣,本來就成立、不動 |
  | 沒有框(`text` / `link`) | 收掉左右內距、左右框寬、最小寬與標籤字兩端的 `px-1`,字 / 圖示齊控件欄左緣。按鈕盒 = 內容那一塊(高仍是欄位高),滑過的底色與命中區也是這一塊(`ds-canonical/references/hit-area-canonical.md` 一-1、一-4),不往外伸 —— 標籤在左時外伸會壓進標籤欄距 12。焦點框照全站預設畫在盒外、不跟著收 |
  | 只有圖示 | 不在這一條:正方形盒裡圖示置中,收內距移不動圖示【AI 推導;目前 0 用法,出現時照上方對齊線在這張表加一列、先核對怎麼套】 |

  導覽類(打開網址、前往另一頁)優先不放按鈕,改用 `<LinkInput mode="view">` 的文字連結(`./field-controls.spec.md`「LinkInput / PeoplePicker 預設 view 路徑不包 wrapper」)。只看這一個 Field 自己(同組裡一般表單那一列的按鈕不收),只認控件槽的直接子元素(控件自帶的按鈕,例 LinkInput 的編輯鉛筆,不算)。出處:user 2026-11-26 第五輪決策卡 C9 留言(逐字)「為何不是直接像 link input 一樣放文字連結？如果真的要放按鈕才去確保視覺對齊，但是按鈕又分有框和沒框，所以我不確定邏輯是否複雜，但視覺的原則就是很一致吧？反正就是可見元素的邊界要看起來對齊」;「有框看框、沒框看字」與收法 = AI 依這句推導。
- **機制**:React 只掛記號,判斷與變數只住 `./field.css`(為什麼變數設在讀它的元素上、不支援 `:has()` 時的退路,看該檔檔頭)。記號四個:`data-field-scope`(範圍的根)、`data-field-reading`(InlineEdit 兩個根)、`data-field-frameless-value`(開關、單一勾選框)、`data-field-frameless-action`(沒有框且不是只有圖示的按鈕);Field 層純顯示不另掛,認 Field 根本來就有的 `data-field-mode="view"` + `data-field-orientation`(控件外框也有前一個,兩個都有才是 Field 層)。包 wrapper / memo / HOC 照樣成立。
- **閘**:`scripts/gates/browser/reading-context-invariant.mjs`(CI;量哪些列、對照組看檔頭);夾具 = `field.stories.tsx` 三則 test-only「閱讀情境:標籤在左與標籤在上」「閱讀情境驗證」「純顯示齊標籤驗證」。一般表單另有像素基準圖:精選場景 `field-mixed-control-alignment`(`scripts/data/visual-assertions.json`,視覺回歸 workflow,不是 PR 必過檢查)。
- **出處**(M36;決策卡問句與逐題經過 → `governance/archive/2026-12-23-spec-moved/field.md`):
  - 值齊左、標籤與框不交錯:user 2026-11-25 「你先不要關我說了什麼，但我要的結果就是水平排的時候，可見的視覺元素的值應該要按規格齊左，合理吧？然後要確保標籤跟輸入框至少有一定的間距不會交錯在一起，然後上述合理的話，再基於此去想最SSOT乾淨且好維護好擴充的解法吧？」
  - 開關對齊不論方向都要成立、寫進 SSOT:user 2026-11-25 「我覺得可以改成垂直，但是開關對齊的問題無論什麼排列方式都要解決根本問題吧？都要確保是能夠對齊的吧？要確保 ssot 吧？」
  - 閱讀情境的標籤 = `fg-secondary`:AI 建議,user 2026-11-25 附條件採納「確保可以確保SSOT且不違背世界級的設計就照你建議」。
  - 混放一般輸入框也只用一個標籤色:user 2026-11-26 點選「甲:同一組只用一個顏色(維持現況,把「未定義」寫成正式規則)」。
  - Field 層純顯示的用途:user 2026-11-25 點選「甲：欄位純顯示 (Recommended)」;它的標籤也變淡:user 2026-11-26 看過說明後點選「了解,照這樣做」。
  - 其餘(範圍 = 最外層組、②③ 只看就地編輯、偏好的解析與衝突、記號機制)= AI 推導 / 工程判斷;標籤欄 + 12 + 控件框、垂直排字齊標籤是 DS 既有規則。

## Button 作為 control 的判斷標準

Field 的 control 是「**承載這個欄位 value 的輸入介面**」。Button 在某些場景就是這個介面——例如 upload button(點擊開檔案選擇器,結果寫回 field)、picker opener(連結 OAuth、開選人對話框)。這類 Button **可以**作為 control:

```tsx
<Field orientation="horizontal" labelWidth="120px">
  <FieldLabel>合約附件</FieldLabel>
  <Button startIcon={Upload} variant="tertiary">上傳檔案</Button>
  <FieldDescription>PDF / DOCX,最大 10 MB</FieldDescription>
</Field>
```

Button 的 height 與 `field-height` 共用同一組 token,放進 inline control area 自然對齊 Input 中線,horizontal 模式的 label 公式也自然對到——不需要任何特例。**判斷標準**:點擊這顆 Button 是否產生 / 修改此欄位的 value?

| 是 | 否 |
|---|---|
| ✅ Upload(產生 file value) | ❌ 表單 submit / cancel(form action:跟在欄位後面,或放進浮層 / 面板的 footer) |
| ✅ Picker opener(開對話框選 value) | ❌ 「重設此欄位」(欄位的次要 action:放到標籤行右端,見上方「Field 次要 action 的預留位置」;不是 control。寫法 = `<FieldLabelAction>`(0.1.0-beta.158),見該段) |
| ✅ Connect OAuth(產生 token value) | ❌ 頁面導覽、刪除整筆資料(page action) |

**規則**:Button 是 control 時通常 inline(高度 = field-height);若是 block 類的「上傳區塊」(FileUpload `variant="dropzone"`),則該元件本身宣告為 block primitive。

**錯誤與「開著」**:Button 只從 Field 拿尺寸,沒有錯誤外觀,也不掛 `data-field-open`(那是欄位外框的記號)—— 欄位驗證失敗時 Button 照自己的狀態畫,錯誤由 `<FieldError>` 說明【照程式讀:`../Button/button.tsx` `useResolvedFieldSize`】。

## 邊界案例

- **用 Fragment 包起來或條件渲染的子項**:標籤、控件、說明各自回到自己的位置,跟直接寫一樣(`lib/flatten-children.ts`)。
- **空 Field(無 control children)**:code 不擋——control area 渲染成空容器。Field 是佈局容器,無 control 即無意義,屬 consumer 誤用
- **RTL**:不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。horizontal label / suffix alignment 不在本檔另立支援決策。

## 禁止事項

- ❌ 不得在 Field 內再包 Field——Field 不支援巢狀
- ❌ 不得在 Field 內同時放 `<FieldLabel>` 和給 primitive 傳 `label` prop——Field context 會讓 primitive 忽略自己的 label,但語意上仍是重複宣告,避免誤導(CheckboxGroup / RadioGroup 裡的選項例外,同上)
- ❌ 不得跳過 `<FieldLabel>` 直接寫 `<label>`——失去 required 星號、停用處理、水平排時與輸入框對齊
- ❌ 不得為了「讓 Checkbox 與 Input 同高」而修改 Checkbox primitive——高度對齊由 Field control area 負責
- ❌ Horizontal 模式下不得對 FieldLabel 自訂 `padding-top`——會打破公式對齊
- ❌ 不得把**與此欄位 value 無關的 action**(form submit/cancel、頁面導覽、刪除整筆資料)放進 control area——Field 是資料輸入容器,不是 action container。Button 是否能當 control,看上一節的判斷標準
- ❌ 不得在 block control area 自訂 `min-height` 或改 `items-start`——會打破第一行對齊公式
- ❌ 不得在 block primitive 的 `.tsx` 漏掉 `fieldLayout: 'block'` 宣告——Field 會誤判成 inline 導致 layout 歪掉

## Field Controls 共用設計原則

Field 內的資料輸入控件共用的三 mode、size、focus、endAction、view 規則，詳見 `Field/field-controls.spec.md`。

## 何時用

- **表單欄位的 label + control + description + error 標準佈局**：登入表單、設定頁、建立對話框
- **需要 required 星號、disabled 狀態、invalid 驗證的統一行為**
- **要換標籤位置**（`orientation`）：預設在上，什麼時候放左邊見「Orientation」
- **多欄位垂直堆疊**：搭配 `FieldGroup` 統一管理欄位垂直間距（單一值 `--layout-space-loose`，隨 density 縮放；無 per-instance 選檔，見 `./field-group.spec.md`「欄位垂直間距」段）

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 唯讀資訊展示 | `DescriptionList` | Field 是表單容器，純展示用 `dl/dt/dd` 語義 |
| 表單送出審核後整張鎖住 | 看之後會不會再改:可能退回再改 → 照用 Field,每一欄改 `readonly`;已經核准結案 → `DescriptionList`【AI 推導】 | 退回時同一組欄位原地恢復成可以編輯;結案後就是唯讀資訊 |
| 單一 Checkbox（勾選同意）without label 結構 | 直接 Checkbox + label prop | 單個 Checkbox 是 inline primitive，不需要 Field 佈局 |
| DataTable cell 編輯（inline editable）| 直接放 Field Control | Field 是頁面表單佈局，table cell 空間受限 |
| 把 Field 當輸入元件本身（常見誤解：「Field = form 輸入框」）| `Input` 等 Field Control | Field 只管佈局 + context，輸入行為住在 control（見「與 Field Controls 的職責切分」）|
| 純 action 按鈕（submit / cancel / 頁面導覽）| 跟在欄位後面的按鈕 / 浮層·面板的 footer / toolbar | Field 是資料輸入容器，不放頁面級 action |
| 巢狀 Field | ❌ 不支援 | Field 不支援巢狀，多欄位用 FieldGroup |

## Anatomy stories

對應 anatomy story:`Overview` + `Inspector`(元件檢閱器——切 orientation / size / mode / required / invalid 即時 render)+ `OrientationMatrix` + `SizeMatrix` + `StateBehavior` + `ColorMatrix` + 元件特有 `CustomControlWiring`(自訂控件接上 Field,見「FieldContext」段「公開給產品的值」)+ `Accessibility`。

## Field state machine SSOT(v13.3)

**Canonical**(2026-07-04;查無 user 原話,AI 推導,BL-269):**聚焦壓過其他一切,除了 error**。無 error 時聚焦 = 藍;有 error 時聚焦維持紅,焦點怎麼表示見下方「Error × focus 疊加 canonical」。開始編輯 → 清掉 error(`useFormValidation`)→ 自然回到聚焦的藍。唯一實作 = `field-wrapper.tsx` 的 compoundVariants,`error` 也是其中一個變體:控件只傳 `error` flag,不自己寫框色。

| State | Token | CSS |
|---|---|---|
| rest | `--border` | `border-border` |
| hover(無 focus、自己的浮層沒開)| `--border-hover` | `hover:border-border-hover` |
| **focus(無 error)** | `--primary` | **`focus-within:!border-primary`**(error:false compound)|
| focus + hover | `--primary` | `focus-within:hover:!border-primary`(M11 AND case)|
| **自己的浮層開著(無 error)**:焦點留在欄位裡或已搬進浮層都算;滑過也不變 | `--primary`(= 聚焦的框)| `data-[field-open]:!border-primary`(error:false compound,default 與 naked 各一條)|
| **error(edit 全程,含聚焦)** | `--error`;滑過且沒聚焦時 `--error-hover` | `border-error hover:border-error-hover focus-within:!border-error focus-within:hover:!border-error`(error:true compound)|
| error × 自己的浮層開著(滑過也不變)| `--error`(不是 `--error-hover`)| `data-[field-open]:!border-error`(error:true compound,default 與 naked 共用)|
| error × 鍵盤停在欄位外框上(看不到游標的欄位)| 框色照上兩列;外面多一圈 `--ring` | 全域 `:focus-visible`(error:true compound 只在宿主自己可以打字時關掉:`[&:read-write]:focus-visible:outline-none`)|

**欄位自己的浮層開著 = 維持聚焦的框**(本節是這條規則的唯一出處;其他規格與程式註解只指過來,不重述):
- **規則與優先序**:欄位 + 它自己打開的浮層(選單 / 月曆 / 時間面板)= 同一個欄位,所以浮層開著時外框維持聚焦的樣子,不看焦點留在欄位裡還是已搬進浮層,也不分欄位種類。優先序:錯誤 > 自己的浮層開著 = 聚焦 > 滑過 > 預設 —— 錯誤欄位開著仍是 `--error` 紅框;開著又滑過仍是聚焦的框。只有 wrapper 型宿主在編輯模式有這條(`<textarea>` 自己是宿主,沒有浮層)。來源:AI 建議、user 2026-11-12 採納。「離開欄位才算 blur」是同一個想法(`../../lib/composite-field-focus.ts` 檔頭)。
- **記號**:外框只認欄位自己掛的 `data-field-open`(屬性存在 = 開著),**不認 Radix 通用的 `data-state="open"`** —— 那個屬性任何一層 Trigger 都會寫,外面的浮層把欄位當觸發點時會蓋到欄位外框上(量測數字住 `../../lib/composite-field-focus.ts` 檔頭)。唯一寫入者 = 該檔的 `fieldOpenProps`;每個欄位的外框宿主自己展開 `{...fieldOpenProps(open)}`,寫在 consumer 傳進來的 props **之後**,外面傳同名屬性蓋不掉。讀它的只有 `field-wrapper.tsx` 的外框與 `../FieldControlGroup/field-control-group.tsx` 的疊放。這個做法是【AI 推導 2026-11-13】。
  - **產品自己做的欄位控件**(DS 沒有的,例:接第三方富文字編輯器):外框用根出口的 **`fieldChromeVariants({ mode, error })`**(靜止 / 滑過 / 聚焦 / 開著 / 錯誤 / 唯讀 / 停用,與 DS 欄位同一份),產品不寫任何框色,尺寸與內距由控件自己給;自己的主浮層開著時,同樣在外框宿主上、consumer 的 props 之後展開根出口的 `{...fieldOpenProps(open)}` —— 唯一公開的寫法,手寫屬性由 hook 擋;外框宿主也要掛 `aria-invalid`(「產品自己寫的控件怎麼接 aria-*」),錯誤時的焦點圈靠它。範例「自訂控件接上 Field」。
  - **關掉之後**:記號消失,框色回到純聚焦機制 —— 選完選項焦點還給欄位 → 藍;點外面離開 → 灰。
- **邊界:只認欄位自己的主浮層**(這幾條的寫法是 AI 推導):
  1. 欄位裡的小按鈕開的選單不算 —— 那是按鈕的浮層(例:檔案檢視器縮放那顆,`../FileViewer/file-viewer.tsx`)。
  2. 包在欄位外面、把欄位當觸發點的浮層不算(Tooltip / Popover / DropdownMenu / Coachmark)—— 它們寫不到記號。這樣包不影響框色,但有別的副作用:Popover / Coachmark / Dialog / DropdownMenu 包純輸入欄時,裡面的 `<input>` 會變成 `type=button` 並多出 `aria-haspopup` / `aria-expanded`;DatePicker / TimePicker 外框的 `aria-expanded` 會被外面的值蓋掉(2026-11-13 實測;DS 內沒有這種用法)。
  3. 欄位另外掛出去的小浮層不算(Combobox「+N」浮出清單:滑過或聚焦就打開的預覽,外框照一般滑過 / 聚焦畫)。「離開欄位才算 blur」那一半卻把這張卡算成同一個欄位(`../../lib/composite-field-focus.ts` 的 `extra`),為的是按卡裡 Tag 的 × 那一下不誤跑驗證 —— 兩半認的範圍不同是刻意的。
  - 按鈕類觸發不歸本表,照舊「開著 = 自己的 hover」:`../../patterns/element-anatomy/inline-action.spec.md`「Overlay trigger canonical」、`../Button/button.spec.md`「狀態疊加(開啟中 / pressed / aria-disabled)」。
- **世界級對照**(2026-11-12 讀原始碼):MUI X 日期 / 時間選擇器面板開著時直接把欄位設成聚焦(`focused: pickerContext.open ? true : undefined`,[useFieldInternalPropsWithDefaults.ts#L63](https://github.com/mui/mui-x/blob/e6febb3da510f52bffe6c742c3c8bc692b381f79/packages/x-date-pickers/src/internals/hooks/useField/useFieldInternalPropsWithDefaults.ts#L63));MUI Select 選單開著時不清掉 `focused`([SelectInput.js#L642-L643](https://github.com/mui/material-ui/blob/e2683473c5d0e1982ba90a7f093373a18859031a/packages/mui-material/src/Select/SelectInput.js#L642-L643))。其他幾家的下拉選單開著時,聚焦樣子也都在。相反的一處:Fluent 的 DatePicker 打開時把焦點送進月曆,欄位的聚焦樣子消失([useDatePicker.tsx#L449-L455](https://github.com/microsoft/fluentui/blob/d2375b2452d9b8882ed63d4f4e91d8f537379e27/packages/react-components/react-datepicker-compat/library/src/components/DatePicker/useDatePicker.tsx#L449-L455)),本規則不跟。逐家連結與讀法 → `governance/archive/2026-12-23-spec-moved/field.md`。
- **併排欄位組**:聚焦或自己的浮層開著的那一格,框永遠四邊完整,滑到鄰居也不變。規則、來源與世界級對照住 `../FieldControlGroup/field-control-group.spec.md`「States」。

**Error × focus 疊加 canonical**:紅框永遠不變(1px、同色,不加深、不加粗);**看不到游標的欄位,鍵盤停上來時在紅框外面多一圈全域焦點框**。多這一圈的來源:2026-12-24 使用者問「用另一種是不是比較ssot?比較符合我們一致的ds設計語言？」,查證後照另一種(BL-966;另一種 = 紅框不動、外面加焦點框,原本的建議是紅框加粗)。

- **哪些欄位**:欄位外框自己拿到焦點的,也就是關著的下拉類 —— Select、Combobox、PeoplePicker、TimePicker、不能打字的 DatePicker。沒有錯誤時,邊框轉主色就看得出停在哪;有錯誤時邊框維持紅、欄位裡又沒有閃動的插入點,少了這一圈畫面跟沒聚焦時一樣。**焦點在打字處的不畫**(Input、Textarea、NumberInput、可打字的 DatePicker、打開後在欄位裡打字搜尋的 Select / Combobox / PeoplePicker、產品把外框直接掛在編輯器上的):插入點就是指示,再畫就有兩個。日期區間的起、迄兩顆本來就各自畫。
- **怎麼畫**:就是全域焦點框,不另寫粗細、顏色與距離(`ds-canonical/references/focus-canonical.md`「框怎麼畫」);滑鼠點不出現。四周沒有空間的兩處照同檔「問題二」往內畫,畫在紅框裡面、紅框留著:表格格子裡的欄位(`field-wrapper.tsx` naked × error;格子自己的錯誤只有下方紅字、不畫紅框,`../DataTable/data-table.spec.md`「Cell errors」)、併排欄位組(`../FieldControlGroup/field-control-group.tsx`)。
- **自己的浮層開著時**【AI 推導】:照上面「維持聚焦的框」同一個道理,維持打開前的樣子 —— 用鍵盤打開的,那一圈留著;用滑鼠點開的,沒有(點之前就有的照留)。「焦點在打字處的不畫」那幾種,打開後也不畫(例:打開後游標在欄位裡的搜尋框)。焦點搬進浮層後瀏覽器不再當外框是聚焦的,所以由 `../../lib/composite-field-focus.ts` 掛記號 `data-field-keyboard-open`(元件不用接線;外框宿主要有 `aria-invalid`)。
- **紅框為什麼不變**(2026-07-05,查無 user 原話,AI 推導,BL-269):修錯時不能失去錯誤訊號。輸入框的聚焦只有「邊框換色」一個訊號,同款機制的 Mantine 也讓錯誤框維持不變([Input.module.css#L208-L215](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/packages/@mantine/core/src/components/Input/Input.module.css#L208-L215))。別家有把紅框加粗或加光暈的,用的是自己輸入框平常聚焦就有的第二個訊號,DS 的輸入框沒有,所以不為錯誤另造一種,用全 DS 本來就有的那一圈;也有聚焦時改成藍框、靠框內紅圖示補償的,DS 沒有那個圖示,不採。逐家連結 → `governance/archive/2026-12-23-spec-moved/field.md`「錯誤欄位聚焦維持紅框的對照」。

**反模式 ❌**:各元件自己寫 `open && 'border-primary'` / 在欄位外框上認 `data-[state=open]` 來換框色 / 在 `field-wrapper.tsx` 以外用 `data-[field-open]` 換框色 / 在 `../../lib/composite-field-focus.ts` 以外手寫這個記號。hook `check_field_family_invariants.sh` A.3 寫入當下擋,擋哪幾種寫法以 hook 本身為準。

## Naked variant — Cell-as-input(M19 SSOT,v15)

`naked` = cell-as-input(表格格子本身就是外框:host cell 提供 box,Field 融入)。**核心**:完全繼承 Field default state machine,只改**物理尺寸 + 位置**;唯一例外:檢視態滑過才出現的動作(網址格的「編輯連結」)改畫成 Button text xs(24、無框),見 `../../patterns/element-anatomy/inline-action.spec.md` 實例表「DataTable body cell internal — 檢視態滑過才出現的動作」(user 2026-10-28「Q4用乙'」)。Combobox/Select 加新 stacking 子元件必檢查 cell context;cell 內元件不要自寫 `position:absolute/fixed` 對抗(必要時加 `// @field-state-ring-allow:` 通過 hook)。

### Layer 分配

| Layer | Home | 內容 |
|---|---|---|
| **L1 Slot** | `patterns/element-anatomy/item-anatomy.tsx` | `<ItemPrefix>` / `<ItemSuffix>`(永遠 `h-[1lh]` 對齊第 1 行) |
| **L2 Align** | `field-wrapper.tsx` `nakedCellRowModeAlign` | host cell `data-row-mode` propagate(autoRow→items-start / fixed→items-center)|
| **L3 State machine** | **繼承 Field default v13.3**(↑ 上方 SSOT)| 不重定義 |
| **L4 Display hover** | `field-wrapper.tsx` `nakedCellEditableDisplayHover` | **意思 = 「這格可以編輯」**:跟著能不能編輯走,不跟點下去做什麼走 —— 有連結的可編輯網址格點了開連結,照樣出;不能編輯的格不出(同編輯態 Field 外框滑過變深;user 2026-11-10 原話全文住 `../LinkInput/link-input.spec.md`「Link 狀態」)。例外:值本身就是控件的格(boolean 勾選框)不出框,由勾選框自己表達【AI 補記現行行為:`../DataTable/data-table.tsx` `cellShowsEditableHover` 排除 `boolean`】。<br>**畫法**:`outline-1 outline-offset:-1 outline-[var(--table-cell-hover-outline-color,var(--border-hover))]`,由 cell wrapper 畫(編輯態由 Field 畫、格線歸 DataTable);變數是 DataTable 的,試算表浮層啟用時設成透明、讓浮層接手(`../DataTable/data-table.spec.md`「儲存格滑過外框色」)。<br>**四邊看起來不對稱**:只有右邊跟自己的格線疊成 1 條,上 / 左 / 下三邊在格子內 1px、與外側格線並排。已知、刻意不改(user 2026-12-22「15-006照你建議」= 維持現狀) |
| **L5 Position** | naked compoundVariant flow | Field 留在 layout flow,**不**用 `!absolute`(列高跟內容長,絕對定位的控件撐不高列)。視覺接受 cell `border-r` 格線 + Field 邊框 = 2px 雙線;格線照樣留著(格線歸 DataTable、編輯框歸 Field)|
| **L6 Cell trigger indicator**(2026-07-08;查無 user 原話,AI 推導,BL-269)| naked-view branch + `showDisplayEndIcon?: boolean` opt-in(**default off**)| **view 態零恆顯型別 icon** — 可編輯的表達統一 = L4 滑過外框。世界級同向(Ant editable-cells [table/demo/edit-cell.tsx#L11-L23](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/demo/edit-cell.tsx#L11-L23) / MUI X singleSelect https://mui.com/x/react-data-grid/editing/ / AG Grid https://www.ag-grid.com/react-data-grid/cell-editing/ / Atlaskit 移除 hover-pencil https://github.com/pioug/atlassian-frontend-mirror/tree/main/design-system/inline-edit ),唯一反例 Google Sheets 的 Chip / Arrow 是可選檔位([Google 說明](https://support.google.com/docs/answer/186103?hl=en));六家實查住 `governance/planning/cell-indicator-ssot-rfc.md`。<br>**`showDisplayEndIcon`** = 給試算表式消費端的 opt-in,傳 true 才渲型別 icon(Select / Combobox / PeoplePicker → ChevronDown;DatePicker → Calendar;TimePicker → Clock)。**LinkInput 例外**:這個 prop 只給外殼、沒有型別 icon,可編輯時另有 `viewEditAction` 畫的編輯入口(Button text xs 鉛筆,是 action 不是型別 icon;inline-action 實例表「檢視態滑過才出現的動作」)。DataTable:選單 / 人員 / 日期 / 時間格不傳;網址格與標題格傳 `isEditable === true` + `viewEditAction`。編輯態的箭頭不受這個 prop 管。<br>**值內容不算 affordance**(2026-07-08 user Q2 拍板):`selectedItemRenderer` 輸出 / 頭像 / 值的圖示歸值,view 態照常畫;本條只管 chevron / pencil / outline |

**反模式 ❌**:naked 自寫 `outline-*` / `box-shadow inset` state ring(用 L3) / hardcode `<span h-[1lh]>` slot(用 L1)/ hardcode `items-center`(用 L2)/ per-control `open && 'border-primary'` 或自己認 `data-[state=open]` 換框色(用 L3 SSOT;開著的框見上方「欄位自己的浮層開著」)。

**機械防漂移**:hooks `check_field_family_invariants.sh`(A.1 naked row-mode propagation / A.3 Field state ring SSOT,原 standalone hooks 已 folded)+ `check_pattern_invariants.sh`(C.2 inline-action canonical gap / C.4 row slot handcraft)write-time 攔 + `/design-system-audit` 對應 audit dim;「開著的框」另有瀏覽器閘 `field-open-border-invariant.mjs`(`npm run test:field-open-border`,量畫出來的四邊框色,已接進 CI)。

## 相關

- `./field-controls.spec.md` — Field Controls（Input/Select/etc.）共用規則：三 mode、size、focus、endAction、view
- `./form-validation.spec.md` — 表單驗證標準（blur 驗證、`useFormValidation`、error 顯示）
- `../DescriptionList/description-list.spec.md` — 唯讀資訊展示（非表單）
- `../../patterns/element-anatomy/item-anatomy.spec.md` — SelectionItem 佈局（Checkbox / Radio 放進 Field 時 block 模式的參照）

## A11y 預設

**Keyboard 行為**:Field 是純排版容器,不擁有任何鍵盤 handler,鍵盤行為全由內部 control 接管。

- Tab — focus 移進內部 control(Input / Select / DatePicker 等)
- Esc 取消編輯等行為由 control 本身或放置它的 host(如 DataTable cell)實作,**不在 Field**

**Focus**:Field 家族的焦點指示 = **欄位邊框轉主色**(1px),**不畫**全域 2px 外描邊(唯一例外:error 態,見「Error × focus 疊加 canonical」);編輯態不分滑鼠鍵盤,唯讀態只在鍵盤聚焦時畫,欄位自己的浮層開著時維持同一個指示(上方「Field state machine SSOT」)。規則住 `field-controls.spec.md`「Focus 行為」;全 DS 的 owner = `ds-canonical/references/focus-canonical.md` 規則二。Field 不搶焦點,focus 由內部 control 自管。

**SR 識別路徑**(由既有 aria 接線達成,見「FieldContext」與「驗證與 aria 屬性」段):focus 進 control 時 SR 可得完整資訊——label(`htmlFor`/`id` 連結)、required(control 的 `aria-required`)、invalid(`aria-invalid`)、description(`aria-describedby`)、error(`aria-errormessage`;`<FieldError role="alert">` 另在錯誤出現時即時播報)。required 星號本身 `aria-hidden`,SR 資訊來自 `aria-required` 非 `*` 字元。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-decision-ledger.spec.md`
- `calendar.spec.md`
- `combobox.spec.md`
- `data-table.spec.md`
- `date-picker.spec.md`
- `description-list.spec.md`
- `element-anatomy.spec.md`
- `field-control-group.spec.md`
- `field-controls.spec.md`
- `form-validation.spec.md`
- `info-tooltip.spec.md`
- `inline-action.spec.md`
- `inline-edit.spec.md`
- `link-input.spec.md`
- `people-picker.spec.md`
- `radio-group.spec.md`
- `select-menu.spec.md`
- `switch.spec.md`
- `textarea.spec.md`
- `time-picker.spec.md`
- `uiSize.spec.md`
