---
component: RadioGroup
family: self-contained
variants: {}
sizes:
  sm:
    when: "form field-height 28 / compact chrome / dialog / panel context"
  md:
    when: "default general UI"
  lg:
    when: "prominent CTA / stakeholder-facing surface;不以觸控當理由(hit-area-canonical「本 DS 不採納觸控尺寸建議」)"
traits:
  - hasSizes
  - hasInteractiveStates
  - isSelectionSingle
benchmark:
  - Radix RadioGroup primitive: github.com/radix-ui/primitives/tree/main/packages/react/radio-group
  - Ant Design Radio: github.com/ant-design/ant-design/tree/master/components/radio
  - MUI Radio: github.com/mui/material-ui/tree/master/packages/mui-material/src/Radio
  - Polaris RadioButton: github.com/Shopify/polaris/tree/main/polaris-react/src/components/RadioButton
---

# RadioGroup 設計原則

## 定位

RadioGroup 是**互斥單選且全選項可見**的表單控件——從 2-5 個選項中挑恰好一個，每個選項一行獨立呈現（支援 label + description + 完整閱讀）。

**Layout Family**：非上述 family — self-contained primitive（獨立視覺，無 slot 結構）。

**實作基礎**：基於 Radix RadioGroup（shadcn 包裝,https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/radio-group.tsx#L6）+ 橋接 DS token。

尺寸、標籤、停用、唯讀、錯誤的共用規則 → `../SelectionControl/selection-item.spec.md`「三個元件共用」;色彩表 → `../Checkbox/checkbox.spec.md`「Radio」。本檔只寫 RadioGroup 的差異。

**排列方向**:`orientation` 只決定版面,不影響方向鍵(「A11y 預設」);版面照 `../Checkbox/checkbox.spec.md`「Orientation」(與 CheckboxGroup 同一張表),不要在 `className` 另寫 `flex` / `gap-*`。

---

## 何時用

- **要對比評估的互斥單選**:付款方式、訂閱方案、票種
- **選項需要說明文字**:方案價格、功能比較(說明完整顯示、不截斷)
- **2-5 個選項且全部可見**,而且有空間往下展開(表單、對話框、設定區塊)

## 何時不用

**與 Select 的分界** → `../Select/select.spec.md`「與 RadioGroup 的分界」(唯一住所)。簡言:RadioGroup 用於「使用者需對比評估的決策節點」,Select 用於「label 自帶語意、空間受限、使用者熟悉選項」。

**與 SegmentedControl 的分界**(唯一住處;【AI 推導】,兩邊原本的例子都成立):選項要讀描述、價格或互相比較才選得下去 → RadioGroup;選項只有短標籤、選了只是換下方欄位或檢視 → SegmentedControl。例:付款方式只有「信用卡 / 銀行轉帳 / 現金」三個名稱 → SegmentedControl;每個付款方式帶手續費與入帳時間說明 → RadioGroup。

其他情境照 `../Checkbox/checkbox.spec.md`「該用哪一個」:超過 5 個或空間不夠 → `Select`,要逐項比較也一樣(說明放進選項的第二行)【AI 推導】;選項多到要搜尋 → `Select` + `searchable`(RadioGroup 不支援搜尋);可以選好幾個 → `Checkbox`;一件事的是 / 否 → `Switch`(立刻生效)或單個 `Checkbox`(隨送出)。

---

## 與 Checkbox 的差異

- **形狀與指示器**:圓 + 實心圓點(Checkbox 是方框 + 勾 / 橫槓)
- **語意**:互斥單選(Checkbox 可多選)
- **`fieldLayout`**:`'block'`,放進 `<Field>` 時 Field 自動切 block 模式;單個 Checkbox 沒有這個屬性,它是行內零件

---

## 尺寸

圓 sm / md / lg = 16 / 16 / 20,內圓點 = 8 / 8 / 10(`radio-group.tsx` `dotSize`)。規則與理由 → `../SelectionControl/selection-item.spec.md`「三個元件共用」的「尺寸」。

---

## StateBehavior(RadioGroup 層級特有)

單一選項的色彩由 `ColorMatrix` story 展示;`StateBehavior` story 展示群組才有的行為:互斥、個別停用、整組停用。

---

## Mode / disabled / readonly / 驗證 / a11y

繼承 Field family:`../Field/field-controls.spec.md` + `../Field/form-validation.spec.md`。

**view**:不畫 radio 圈,只畫選中項的 label 純文字(沒有值時顯示 Field 的空值符號)。字級走家族「(e) View typography canonical」,與 edit 選項 label 同字級;**禁**裸 span,會吃到瀏覽器預設 16px(閘 `scripts/gates/browser/field-view-font-size-invariant.mjs`)。

**readonly**:放在 Field 裡 → 唯讀灰框 + 選中項 label,放不下截成一行、滑過或鍵盤停上去看全文(同 Select 唯讀)【AI 推導,BL-269】;單獨用 → 長相不變、鎖互動。規則 → `../SelectionControl/selection-item.spec.md`「唯讀」。

---

## 禁止事項

- ❌ 單選卻用 Checkbox 群組模擬 —— 選取模型、鍵盤導覽與 a11y 角色都不對
- ❌ RadioGroup 沒有 group label(`<Field>` 的 label 或 `aria-labelledby`)—— 螢幕閱讀器念不出這是哪組選項
- ❌ 巢狀 RadioGroup(radio 內包 radio)—— 互斥模型只適用單層,需要階層選擇改用 `TreeView`(單選)
- ❌ 選項超過 5 個或空間受限時硬用 RadioGroup(「何時不用」)

---

## 邊界案例

- **停用**:整組 `disabled` 或單一選項 `disabled`;方向鍵跳過停用的選項;正停在上面的那一個被停用 → 焦點留著,方向鍵從它往兩邊走(`../../../ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」)。長相 → `../SelectionControl/selection-item.spec.md`「停用」。
- **選項還沒讀到**:使用端照筆數畫 `<Skeleton>`(常見 3-5 行),不畫空的 RadioGroup;RadioGroup 沒有 loading 參數。
- **沒有選項**:使用端改畫 `<Empty>`(「無可選項目」),不畫 0 個選項的群組(讀屏會念「empty group」)。
- **還沒選**:`value=null` 是合法的初始狀態,全部未選;必填時由 Field 驗證報錯。
- **用 Fragment 包起來或條件渲染的選項**:跟直接寫一樣,檢視 / 唯讀模式照樣顯示選中那一項的名稱(`lib/flatten-children.ts`)。
- **RTL**:不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。

---

## 相關

- `../SelectionControl/selection-item.spec.md` — 勾選框 / 單選 / 開關共用的尺寸、標籤、停用、唯讀、錯誤,以及選項列的排版
- `../Checkbox/checkbox.spec.md` — 該用哪一個、色彩表、排列方向
- `../Select/select.spec.md` — 「與 RadioGroup 的分界」SSOT（Select vs RadioGroup 決策的 owner）
- `../SegmentedControl/segmented-control.spec.md` — compact 互斥切換的替代
- `../Switch/switch.spec.md` — 布林開關
- `../Field/field.spec.md` — RadioGroup 作為 Field control 時的 block layout 整合
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/radio-group.md`

## A11y 預設

**ARIA / Pattern**:繼承 Radix `radio-group` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/radio-group#accessibility)。

**Field 內**:名稱、`aria-describedby`、`aria-invalid`、`aria-errormessage`、`aria-required` 自動接在 `radiogroup` 上。唯讀灰框與 `view` 是 `role="group"`(裡面沒有 radio),`aria-errormessage` / `aria-required` 不在它的適用角色,不接;名稱照樣是欄位標籤。

**Keyboard 行為**:

- Tab — 進入 group
- ↑/↓ 與 ←/→ — 四個方向鍵都切 option,直排橫排都一樣;到頭繞回(Radix roving focus,焦點移動即選取)。同瀏覽器原生單選鈕,以及 [W3C APG Radio Group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) 對一般單選組的寫法;APG 對工具列裡的單選組另訂「方向鍵只移焦點、不切選項」,本元件沒有分這兩種
  - **移到就選到,不管放開得多快**(BL-1450,AI 推導):頁面忙的時候,放開可能比焦點先處理到,照樣選、只回報一次 `onValueChange`。Radix 1.5.6 只認「還按著」,放開先到就只移焦點不選;1.5.8 起自己會選。兩種使用端都裝得到,所以看這一下有沒有選過、沒有才補,不會重複。焦點還沒移就用滑鼠點了同組另一個,以滑鼠點的為準。唯讀、停用、產品在 `onFocus` 呼叫 `preventDefault()` 的照舊不選。DataTable 單選列同一條(`lib/radio-arrow-press.ts`)。
- Space — 選擇

**Focus**:Radix primitive 以 roving tabindex 管理群組內焦點(整組只佔一個 Tab 停留點,方向鍵在選項間移動);**非** focus trap,Tab 仍會離開群組、跳到下一個表單欄位。焦點框 = 全域 `:focus-visible` 外描邊(往外,`ds-canonical/references/focus-canonical.md`「框怎麼畫」;radio-group.tsx 不寫任何焦點 class)。`RadioGroupItem` 不可明寫 `tabIndex={undefined}`:會蓋掉 Radix 的 roving,每個圓各佔一個停留點。

**驗證**:`scripts/gates/browser/radio-group-tab-stop-invariant.mjs` 真按 Tab / Shift+Tab 量「整組只佔一個停留點、停在已選 / 第一個可用的圓」,真按四個方向鍵量「直排橫排都換選項」,並量橫排在同一列、間距同 Checkbox「水平排列」、直排列距 0。「放開比焦點先到」由 `scripts/gates/browser/modifier-keys-invariant.mjs` 量。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `checkbox.spec.md`
- `field-control-group.spec.md`
- `segmented-control.spec.md`
- `select.spec.md`
- `selection-item.spec.md`
- `steps.spec.md`
