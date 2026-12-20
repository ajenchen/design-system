# FieldGroup 設計原則(field 的分節)

> **本檔是 FieldGroup(多 Field 垂直堆疊)的規格**(2026-11-27 從 `field.spec.md` 整段抽出「FieldGroup — 多 Field 垂直堆疊」一節,含它底下的「FieldGroup `labelWidth` cascade」,因為 `field.spec.md` 扣掉自動維護段後 509 行,超過 `packages/design-system/ds-canonical/hooks/lib/_size_budget.sh` 一般規格的上限 500;內容逐字不改,只加本檔頭)。Field 本身的結構、Orientation(含「硬規則」:同一表單的多個 horizontal Field 必經 `FieldGroup labelWidth` 統一 label 寬)與閱讀情境(範圍 = 最外層 FieldGroup)仍住 `./field.spec.md`;程式碼對應 `field.tsx` 的 `FieldGroup`。內文「退役紀錄」那句的「本檔其餘 user 決定」指的是抽出前的 `field.spec.md`。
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

**同一組欄位預設同一種方向(建議,不強制、不加閘)**:一組裡的欄位都用同一種 `orientation`,有合理理由才混搭。出處(user 2026-11-27,逐字):「因爲那是你沒經過我同意自己生的啊，我還是建議預設應該同一種方向，有合理理由才混搭」;同日前一輪「不要強制，我們這邊就是建議且預設如此，然後我們也不該生成非建議的範例吧？這是範例產生的規範吧？ds有說吧？」(問句;兩句都是 2026-11-27 留白草案頁第 2、3 輪的對話)。上方範例 2026-11-27 前是「上下排的輸入框 + 左右排的開關」混在同一組,是 AI 自己生的、沒有理由,改成同一方向。「合理理由」目前沒有定義成清單(不替 user 列舉)。

**欄位垂直間距 = `--layout-space-loose`,不開放 per-instance 選檔。** 出處更正(2026-11-27,R87):修前寫「2026-09-12 user 拍板〔UD-F19〕」;user 當天原話是「照你建議並確保整個 ds 都有 ssot,不要有任何偏移」(`governance/planning/2026-09-06-focus-and-drag-remediation.md` AD105),採納的是 AI 的建議(拿掉三檔、改吃 loose)—— 「不開放 per-instance 選檔」這句是 AI 建議的內容 = **AI 建議、user 採納**。**閱讀情境(組裡有就地編輯)也是 `loose`**,與一般表單同一個值、沒有例外。出處更正(2026-11-28):0.1.0-beta.153 在這裡加了「閱讀情境 = `--layout-space-tight`(2026-11-27 user 定 T2 甲)」並寫進 `./field.spec.md`「閱讀情境」效果 ④ —— 實際經過:留白草案頁 T2(閱讀型欄位組列距改 tight,通則)是 AI 建議,user 在頁上沒留言(當時紀錄為未表態、不是同意),之後 user 說「我沒回應的就是沒有意見」被當成採納 = AI 建議、沒有 user 同意。user 2026-11-28 否定(逐字):「「欄位群組的列距：群組裡有就地編輯時，列距從 16(大密度 24)改成 12(大密度 16)。這是我的建議，你當時說「我沒回應的就是沒有意見」，所以照建議做。」⏎這個是 field 欸，我哪有說要動這個原則？這個按照我們SSOT不是本來就是 loose嗎？為何這裡有特例？」→ 0.1.0-beta.154 撤回,回到一律 `loose`、不開放 per-instance 選檔(效果 ④ 與 `field.css` 的 `--scope-row-gap` 一併拿掉)。行事曆事件詳情的欄與欄 `tight` 不是本條的例外,是 Calendar 自己的客製(`../Calendar/calendar.spec.md`「事件詳情浮層」外殼;那裡另開版面間距大檔),不套回 FieldGroup:user 2026-11-28(逐字節錄)「…目前這樣的設計是針對行事曆詳情內容去設計的，且該內容還有套上客製化的layout space 模式，因此不是一個通用的範例，行事曆詳情確實是我確認也覺得沒問題的…」。

`FieldGroup` 直接消費 `gap-[var(--layout-space-loose)]`(md 16px / lg 24px),**沒有 `gap` prop**。
表單間距是**系統級**設定:要調就整個 density 一起調,不是每個表單各自挑一檔。
依據是 DS 自己早就寫下的規則 —— `tokens/layoutSpace/layoutSpace.spec.md`「親疏 3 級」表逐字把
「跨範疇 + parallel / independent」的例子列為「**form fields stack(parallel inputs)**」→ 規則 3 = **loose**。

**退役紀錄**:原本有 `gap?: 'compact' | 'normal' | 'loose'`(硬寫 `gap-3/4/6`、凍結不隨 density)。
它來自 2026-04-10 的 `9917993e`,commit 訊息宣稱「rename to shadcn conventions」(`git show 9917993e`:「refactor(fields): restructure field architecture + rename to shadcn conventions」)([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/field.tsx#L44)),
但 shadcn 的 `FieldGroup` **根本沒有 gap prop**(props 只有 `className`,間距由元件固定)——
那三檔是重構時自己長出來的,沒有任何 user 決定背書(本檔其餘 user 決定都有 user 拍板 / user 確認標記,
唯獨那張表沒有)。實際使用也證實它不帶資訊:全 repo 33 個 `<FieldGroup>` 只有 2 個傳過 `gap`
(1 個 `compact` 沒寫理由、1 個傳的就是預設值),`loose` 一次都沒用過。
對照 shadcn:`FieldGroup` 的間距由元件固定,沒有 per-instance 檔位(上段來源)。
**影響**:md 下新舊值都是 16px(33 個用法裡 32 個視覺零變化),lg 下從凍結的 16px 變成 24px。

### FieldGroup `labelWidth` cascade(2026-04-20;2026-11-15 前叫 `horizontalLabelWidth`)

同一畫面 / 同一 FieldGroup 內多個 horizontal Field **必須共用 label 欄寬度**。若每個 Field 各自傳 `labelWidth`(或省略 → 內容撐開),label 寬度會參差不齊,Switch / Input 的左邊緣不對齊,視覺上每一行「歪七扭八」。

表單的 label 欄固定寬，讓每列 control 從同一條線開始，使列與列形成可掃描的欄位格網；label 長度不得逐列改變 control 起點。

`FieldGroup labelWidth` 透過 React Context cascade 到所有子 Field(含 `vertical` 模式的 Field 不受影響——vertical 無 label 欄概念)。單一 Field 仍可用自己的 `labelWidth` prop 覆寫 group 預設(罕見 — 通常 group 預設就是 canonical)。

**同一個值只有一個名字**(2026-11-15,user 2026-11-11 決策頁「尺寸:甲」):群組層與單一 Field 層管的是同一個值(水平排版時的 label 欄寬),
原本群組層叫 `horizontalLabelWidth`、單一 Field 叫 `labelWidth` = 一個值兩個名字。群組層改名 `labelWidth`,型別一併收數字(px);
舊名 `horizontalLabelWidth` 已移除、不留舊名(user 2026-11-15 原話「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分」;0.x 相容政策 = `ds-canonical/references/props-naming.md`「相容政策」)。【AI 推導 2026-11-15:把這一對收成同名是「尺寸:甲」的落地,
user 原話沒有點名這個參數;依據是盤點 audit-r7 INV-14 列在甲案遷移清單裡】

## 表單寬度不歸 FieldGroup(2026-12-16,BL-586)

FieldGroup 只管欄位之間的間距與水平排版的 label 欄寬,**不管整個表單多寬**:表單放在頁面主區、右側面板這類內容區、要最大寬時,外面包 `WidthContainer`(`../WidthContainer/width-container.spec.md`;最大寬由使用端給數字、區塊夠寬時置中、窄了兩側固定 loose),不在 FieldGroup 的 `className` 或外層 div 寫 `max-w-*` / `w-*`。浮層(Dialog / Sheet / Popover)裡的表單照舊填滿浮層 body。決策出處(user 2026-12-16 採納決策頁「一:掛在內容區那一層,不加在 FieldGroup」)與完整規則只住該檔。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `field-control-group.spec.md`
- `field.spec.md`
- `layoutSpace.spec.md`
- `width-container.spec.md`
