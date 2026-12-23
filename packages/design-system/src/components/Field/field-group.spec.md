# FieldGroup 設計原則(field 的分節)

> **本檔是 FieldGroup(多 Field 垂直堆疊)的規格**。Field 本身的結構、Orientation(含「硬規則」:同一表單的多個 horizontal Field 必經 `FieldGroup labelWidth` 統一 label 寬)與閱讀情境(範圍 = 最外層 FieldGroup)住 `./field.spec.md`;程式碼對應 `field.tsx` 的 `FieldGroup`。
>
> **Layout Family**:同 `field.spec.md`(不屬於 4-Family Model 的 element layout families,是 form composition pattern);本檔不另立 family。

## FieldGroup — 多 Field 垂直堆疊

```tsx
<FieldGroup labelWidth={120}>
  <Field orientation="horizontal"><FieldLabel>姓名</FieldLabel><Input /></Field>
  <Field orientation="horizontal"><FieldLabel>Email</FieldLabel><Input /></Field>
  <Field orientation="horizontal">
    <FieldLabel>訂閱通知</FieldLabel>
    <Switch />
  </Field>
  <Field orientation="horizontal">
    <FieldLabel>小字體</FieldLabel>
    <Switch />
  </Field>
</FieldGroup>
```

**同一組欄位預設同一種方向(建議,不強制、不加閘)**:一組裡的欄位都用同一種 `orientation`,有合理理由才混搭(什麼算合理理由沒有清單);DS 自己的範例一律同一方向。user 2026-11-27 原話:「因爲那是你沒經過我同意自己生的啊，我還是建議預設應該同一種方向，有合理理由才混搭」、「不要強制，我們這邊就是建議且預設如此，然後我們也不該生成非建議的範例吧？這是範例產生的規範吧？ds有說吧？」。

**欄位垂直間距 = `--layout-space-loose`,不開放 per-instance 選檔。** 標準密度 16、寬鬆密度 24;`FieldGroup` 直接吃這個 token,**沒有 `gap` prop**。

- **為什麼是 loose**:`tokens/layoutSpace/layoutSpace.spec.md`「親疏 3 級」表把「**form fields stack(parallel inputs)**」列為「跨範疇 + parallel / independent」的例子 → 規則 3。
- **想鬆一點或緊一點** → 整塊區域的密度一起調。表單間距是系統級設定,不是每個表單各自挑一檔(AI 建議,user 2026-09-12 採納:「照你建議並確保整個 ds 都有 ssot,不要有任何偏移」)。
- **閱讀情境(組裡有就地編輯)也是 `loose`**,沒有例外。user 2026-11-28 否定過「就地編輯改 tight」:「這個是 field 欸，我哪有說要動這個原則？這個按照我們SSOT不是本來就是 loose嗎？為何這裡有特例？」。
- **行事曆事件詳情的欄與欄是 `tight`,但不是本條的例外**:那是 Calendar 自己的客製(`../Calendar/calendar.spec.md`「事件詳情浮層」外殼;那裡另開版面間距大檔),不套回 FieldGroup。user 2026-11-28(逐字節錄):「…目前這樣的設計是針對行事曆詳情內容去設計的，且該內容還有套上客製化的layout space 模式，因此不是一個通用的範例，行事曆詳情確實是我確認也覺得沒問題的…」。

**退役紀錄**:`gap?: 'compact' | 'normal' | 'loose'` 已在 2026-09-12 拿掉,不要加回來 —— 三檔是寫死的數字、不跟著密度變,全庫 33 個用法只有 2 個傳過;shadcn 的 `FieldGroup` 也沒有這個參數,間距由元件固定([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/field.tsx#L44))。盤點、出處更正與撤回 tight 的經過逐字住 `governance/archive/2026-12-23-spec-moved/field-group.md`。

### FieldGroup `labelWidth` cascade(2026-04-20;2026-11-15 前叫 `horizontalLabelWidth`)

同一畫面 / 同一 FieldGroup 內多個 horizontal Field **必須共用 label 欄寬度**,由 `FieldGroup labelWidth`(數字 = px)一次給:每一列的控件從同一條線開始,列與列才排成掃得過去的格網。每個 Field 各自傳(或省略 → 內容撐開)的話,label 一長一短,Switch / Input 的左緣就參差不齊。

- `FieldGroup labelWidth` 經 React Context 傳給所有子 Field;`vertical` 的 Field 沒有 label 欄,不受影響。
- 單一 Field 自己寫 `labelWidth` 會蓋過群組的(罕見,通常照群組的就對)。
- 群組與單一 Field 用同一個名字,因為管的是同一個值【AI 推導 2026-11-15】;舊名 `horizontalLabelWidth` 已移除(`ds-canonical/references/props-naming.md`「相容政策」)。

## 表單寬度不歸 FieldGroup(2026-12-16,BL-586)

FieldGroup 只管欄位之間的間距與水平排版的 label 欄寬,**不管整個表單多寬**:表單放在頁面主區、右側面板這類內容區、要最大寬時,外面包 `WidthContainer`(`../WidthContainer/width-container.spec.md`;最大寬由使用端給數字、區塊夠寬時置中、窄了兩側固定 loose),不在 FieldGroup 的 `className` 或外層 div 寫 `max-w-*` / `w-*`。浮層(Dialog / Sheet / Popover)裡的表單照舊填滿浮層 body。決策出處(user 2026-12-16 採納決策頁「一:掛在內容區那一層,不加在 FieldGroup」)與完整規則只住該檔。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `field-control-group.spec.md`
- `field.spec.md`
- `layoutSpace.spec.md`
- `width-container.spec.md`
