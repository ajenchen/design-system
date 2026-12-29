---
component: NumberInput
family: 4
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isInputLike
benchmark:
  - Ant Design InputNumber: github.com/ant-design/ant-design/tree/master/components/input-number
  - MUI TextField (number): github.com/mui/material-ui/tree/master/packages/mui-material/src/TextField
---

# NumberInput 設計原則

## 定位

NumberInput 是**數值的**輸入與顯示元件。格式化邏輯：`toLocaleString()` + prefix/suffix + precision。

共用規則見 `../Field/field-controls.spec.md`。本文件只記錄 NumberInput 特有的原則。

## Controlled-only rationale(Dim 26)

本元件是 **controlled-only**:只收 `value` + `onChange`,不支援 `defaultValue`。打的字 ↔ 格式化值的解析以 `null` 為空值,再加一份非受控的值就得複製一份解析狀態。家族共同理由住 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

**Layout Family**：本元件是 `components/Field/field-controls.spec.md` 所擁有的 **Family 4（Field control layout）** 消費者,結構見該檔。

---

## 何時用

- **所有數值資料**：金額、數量、百分比、比率、測量值、年齡、計數
- **需要格式化的 value**：千分位（`1,234,567`）、貨幣前綴（`$2,490`）、百分比後綴（`85.5%`）、小數精度（`0.00`）
- **需要 locale-aware 顯示**（`toLocaleString()` 自動處理千分位分隔符、小數點形式）
- **DataTable 的數值欄位**（right-aligned + 自動格式化）

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 數字識別碼（電話、郵遞區號）| `Input` | 這些值不參與算術，不需要千分位或 step |
| 日期 / 時間戳 | `DatePicker` | 需要日期語意和 picker 互動 |
| 視覺調整數值（音量、亮度、滑動調整）| `Slider` | 使用者目標是「感受」而非「輸入精確值」 |
| 大量帶小數的科學計算 | `Input` + 自訂驗證 | 極端精度需求超出 NumberInput 格式化能力 |

---

## 格式化選項

以下格式只在 view / readonly / disabled 顯示;編輯中顯示原始數字(`2490`),幣別與單位寫在標籤。`precision` 只管顯示,不改變送出的值。

| 選項 | 說明 | 範例 |
|------|------|------|
| `prefix` | 前綴字串（如貨幣符號） | `$2,490` |
| `suffix` | 後綴字串（如百分比） | `85.5%` |
| `precision` | 小數位數 | `85.50` |
| `locale` | 數字格式 locale | 預設 `en-US` |

千分位**無獨立 prop**——由 `toLocaleString(locale)` 自動產生(含負號與超大數字分組)。

## 對齊

- **Edit 模式（input）**：靠左——input 內打字是左到右
- **Table cell（View）**：靠右——縱向比較位數需要右對齊（由 DataTable 的 column type `number` / `currency` 控制）

## View

`<NumberInput mode="view">` 在 table cell 和 Form readonly 共用 `formatNumber()` 格式化函式。

- 有值：格式化輸出（prefix + localized number + suffix）
- null / undefined：半形 `-`(規則與顏色住 `../Field/field-controls.spec.md`「null / undefined 值」)

## DataTable 整合

```tsx
// 自動格式化——不需要手寫 cell
col.accessor('price', {
  header: 'Price',
  meta: { type: 'currency', prefix: '$' },
})
```

`currency` 類型預設 `prefix: '$'`，其餘等同 `number`。

---

## Mode / Validation / a11y

詳見 `../Field/field-controls.spec.md`(Mode / Validation)+ `../Field/form-validation.spec.md`(驗證時機)。

**編輯態點外框 = 點輸入處**:同 `../Input/input.spec.md`「點外框 = 點輸入處」。

---

## 禁止事項

- ❌ 不要拿 NumberInput 顯示電話 / 郵遞區號 / 身分證號(非算術型數字)— 用 `Input`(電話千分位無意義 / step 不適用)
- ❌ 不要把 `precision` 設超過 6(浮點精度雜訊)— 極端精度需求超出格式化能力,改用 `Input` + 自驗證
- ❌ 不要在 DataTable cell 用左對齊 NumberInput(縱向比較位數需右對齊)— 走 DataTable column type `number` / `currency` 預設右對齊
- ❌ 不要把 `prefix='$'` 跟 `suffix='元'` 同時用 — 貨幣語意衝突,擇一即可
- ❌ 不要拿 NumberInput 做百分比但 value 存 0–1(`0.85` × 100 = 85%)— DS canonical 是 value 直接存百分比數值(85),`suffix='%'` 純顯示
- ❌ 不要自加 step ↑↓ button — NumberInput 是純值輸入(`type="text" inputMode="decimal"`),不提供 step；需要加減互動請走 `endSlot` 放自訂 stepper button group(slot 裡的框內小鈕用公開的 `ItemInlineAction` / `ItemInlineActionButton`、不傳 `size`,NumberInput 把 slot 包在 `RowSizeProvider` 裡;規則 `../../patterns/element-anatomy/inline-action.spec.md`「Escape hatch」)。一般框內小鈕(一顆或多顆並排)用 `endAction`,收一顆或陣列,單顆可 `disabled`,與 Input 同一套

---

## 邊界案例

- **Disabled**:長相照 `Field/field-controls.spec.md`「Mode — 表單三態」;顯示的仍是格式化後的值,只換字色(`text-fg-disabled`)。
- **Loading**:NumberInput 不提供 loading state(`NumberInputProps` 無 `loading` prop、無 `CircularProgress` / `aria-busy` 邏輯)。數值輸入為同步操作,無 async fetch 語意;若需 async 場景(如遠端校驗)請走外層 Field validation + `endSlot` 自訂 spinner。
- **Empty(null / undefined / 空字串)**:view / readonly / disabled 畫半形 `-`(同「View」);edit 顯示 placeholder。
- **Invalid input**(non-numeric):input 為 `type="text" inputMode="decimal"`,onChange 先去掉前後空白、再以 `Number(raw)` parse,讀不懂時去掉小數點前面這個 `locale` 的千分位符號再讀一次(`1,234` → 1234;出處見下方「千分位」),仍不是有限的數(NaN、`Infinity`、`1e999`)時忽略不觸發 `onChange`(value 維持原值);搭配 Field validation 渲 error variant(`aria-invalid="true"` + wrapper `border-error`(hover 時 `border-error-hover`)+ 下方 error message)。「維持原值」= 停在打這個字之前的值:直接蓋打 = 原本的數字;先刪光才打 = 刪光時已經送出的 `null`。
- **千分位**:符號取自 `Intl.NumberFormat(locale).formatToParts`(預設 en-US 的 `,`;千分位是空白的語系,打一般空白也算),不寫死。編輯中的小數點一律是 `.`,所以千分位是 `.` 的語系(de-DE)不去,`1.5` 就是 1.5;小數點後面的千分位符號(`1.234,5`)、貨幣符號(`$1,200`)照 Invalid input 忽略。對照三家,都是去掉千分位再讀:
  - rc input-number 1.8.1 `parsedStr.replace(/[^\w.-]+/g, '')`(https://unpkg.com/@rc-component/input-number@1.8.1/es/InputNumber.js 第 152 行)
  - React Aria 3.6.10 `fullySanitizedValue.replaceAll(this.symbols.group!, '')`(https://github.com/adobe/react-spectrum/blob/main/packages/%40internationalized/number/src/NumberParser.ts 第 177 行;套件 https://unpkg.com/@internationalized/number@3.6.10/src/NumberParser.ts)
  - Base UI 1.10.0「a group can't follow the decimal」(https://unpkg.com/@base-ui/react@1.10.0/number-field/utils/parse.js 第 238 行)
- **全形**:打「１２３」「－１．５」當成半形讀,「。」當小數點;離開後框裡換成半形【AI 推導 2026-12-28】。DS 裡讓人直接打數字、日期的框同一條、同一支(`../../lib/half-width.ts`,別家的做法也在那裡)。
- **輸入中間態**(`-`、`1.`、`0.0` 這類 parse 後會掉字的原字串):編輯中畫面顯示打的原字串(負號、尾點不會被回寫吃掉),parse 成功就即時 `onChange(parsed)`。
  - blur / Enter:清掉原字串、顯示回目前的 value,不合法的殘字自然還原。
  - Escape:丟掉還沒 parse 成功的字、顯示回目前的 value —— 每次合法輸入都已經 `onChange` 過,所以**不是**回到編輯前的原值(要回到編輯前得另存一份,屬 API 擴充)。
  - value 面語意不變:`''` / `'-'` 視為 `null`;只有空白也是沒填 = `null`(同 `../Field/form-validation.spec.md` 對「沒有值」的定義),不是 0。這幾種打字當下就送 `onChange(null)`,不算上面 Invalid input 的「忽略」;離開欄位後框是空的。
- **放不下**:view / readonly / disabled 的格式化數字單行截斷(省略號),滑過看全文(`../Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容。」);DataTable 的數字與金額欄同一條(`../DataTable/data-table.spec.md` 十一「截斷必顯 `...`」)。沒有省略號的話,被切過的金額看起來像另一個完整的數字。
- **科學記號輸入**(`1e5`):`Number(raw)` parse 為 `100000`,非 NaN 即觸發 `onChange`(`number-input.tsx#NumberInput` 的 `Number(raw)`)。
- **RTL**:不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。edit/table alignment 不在本檔另立支援決策。
- **Dark mode / density**:走 Field SSOT,不獨立 own。

---

## 相關

- `../Input/input.spec.md` — 純文字與數字識別碼（電話 / 郵遞區號等）
- `../DatePicker/date-picker.spec.md` — 日期
- `../Slider/slider.spec.md` — 視覺調整數值（音量、亮度）
- `../Field/field-controls.spec.md` — Field Control 共用規則（mode / size / endAction / error）

## A11y 預設

**ARIA / Pattern**:

- **edit**:原生 `<input>`,consumer 的 `aria-*` 與其他屬性轉到它身上;`aria-invalid` / `aria-required` / `aria-describedby` / `aria-errormessage` 由它自己從 Field 接(`../Field/field.spec.md`「驗證與 aria 屬性」)。
- **view / readonly / disabled**:畫的是格式化後的文字,沒有原生 input,三者讀屏語意不同:
  - `view` = 純展示文字,不宣告角色。
  - `readonly` = **可 Tab、不可編輯**:外框 `tabIndex=0` + `role="textbox"` + `aria-readonly`,名字依序取 consumer 的 `aria-label`、`aria-labelledby`,都沒傳就接 Field 標籤(規則住 `../Field/field-controls.spec.md`「Focus 行為」readonly 那段)。
  - `disabled` = 不可聚焦,外框帶 `aria-disabled`。
  - 除了 readonly 的 `aria-label` / `aria-labelledby` 外,不轉發 consumer 其他 `aria-*`。

**Keyboard 行為**:

- Tab — focus
- 數字鍵 — 輸入數值
- `endAction` 按下後那顆消失(例:有值才顯示的清除 ×)— 焦點回輸入框,不掉到 `body`(規則與實作同 `../Input/input.spec.md`「A11y 預設」)

**Focus**:同 `../Input/input.spec.md`「A11y 預設」—— 藍框由 Field wrapper 提供。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `date-picker.spec.md`
- `input.spec.md`
- `slider.spec.md`
