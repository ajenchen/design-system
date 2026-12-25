---
component: Alert
family: 2
traits:
  - hasVariants
  - hasInteractiveStates
variants:
  neutral:
    when: "中性提示(系統公告、非緊急說明);無情緒色"
    world-class: ["Ant Alert type=info(neutral)", "Polaris Banner default"]
  info:
    when: "資訊性提示(版本更新、流程說明);藍色 hue"
    world-class: ["Ant Alert type=info", "Material Alert severity=info", "Carbon InlineNotification kind=info"]
  success:
    when: "成功狀態的持久性宣告(綁定生效、付款完成需保留確認)"
    world-class: ["Ant Alert type=success", "Polaris Banner status=success"]
  warning:
    when: "警告但非阻斷(方案即將到期、需更新付款方式);最高頻使用"
    world-class: ["Ant Alert type=warning", "Polaris Banner status=warning", "Material Alert severity=warning"]
  error:
    when: "錯誤但非阻斷(系統錯誤但可重試、API 失敗摘要);搭配 aria-live=assertive"
    world-class: ["Ant Alert type=error", "Polaris Banner status=critical", "Carbon InlineNotification kind=error"]
sizes: {}
benchmark:
  - Ant Design Alert: github.com/ant-design/ant-design/tree/master/components/alert
  - MUI Alert: github.com/mui/material-ui/tree/master/packages/mui-material/src/Alert
  - Carbon Notification: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Notification
  - Polaris Banner: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Banner
---


# Alert 設計原則

## 定位

Alert 是**持久性通知**，嵌入在頁面中,用於系統狀態提示、警告、錯誤訊息;使用者主動 dismiss、處理完,或一直留著。該不該用 Alert(而不是 Toast、Empty、欄位錯誤文字或 Dialog)→「與 Toast / Notice 的分界」。

**實作基礎**:消費 Notice(`../Notice/notice.spec.md`:排版、圖示、內距、關閉鈕);底色、圓角、邊框、播報由 Alert 給。

**Layout Family**:經 Notice 間接屬於 `patterns/element-anatomy/item-anatomy.spec.md` 的 **Family 2（List item layout）** reading-mode,不直接消費 item-anatomy。

---

## 何時用

- **頁面內需要持續存在的狀態通知**：方案即將到期、帳戶驗證未完成、需要更新付款方式
- **頂部全域警告**（`placement="fixed"`）：系統維護中、服務降級、重要公告
- **表單 / Dialog 內的 inline 提示**：送出失敗、說不出是哪一欄（刪除前的後果寫在確認框的內文，不另放 Alert）
- **需要使用者處理才會消失的訊息**：有 CTA 可以解決問題、或需明確按下 dismiss

## 何時不用

哪一種情況該用哪一種,只寫在下方「與 Toast / Notice 的分界」的判準表。最容易誤用 Alert 的兩種:

| 場景 | 改用 | 原因 |
|------|------|------|
| 剛做完一個動作的回饋(儲存成功、刪除失敗) | `Toast` | Alert 的持久成本對這類訊息太高;要一直留在頁上的成功狀態才用 Alert success |
| 錯在某一個欄位 | 欄位下方的錯誤文字 | 錯誤要貼近發生的地方,使用者才找得到 |

---

## 與 Toast / Notice 的分界

**本節是 SSOT**:要告訴使用者一件事時用哪一種,只寫在這裡;Toast、Notice、Empty 的規格都指回本節。由上往下問,第一個「是」就用那一種(順序是 AI 排的,每一列的答案照各元件原有的規則)【AI 推導】:

| 由上往下問 | 用 | 例 |
|---|---|---|
| 使用者不回答就不能往下走?(確認、二選一) | `Dialog` | 刪除前確認、離開時有還沒存的內容 |
| 錯在某一個欄位? | 欄位下方的錯誤文字(`<Field invalid>` 裡的 `<FieldError>`) | 代碼已被使用、日期格式不對 |
| 這一塊本來要放內容,現在確定一筆都沒有(不是出錯);或整頁都打不開? | `Empty` | 還沒有附件、篩選後沒有結果、整頁 404 / 403 / 載入失敗 |
| 這件事在處理之前一直成立,或錯過就會漏掉要處理的事? | `Alert` | 方案即將到期、帳戶未驗證、送出失敗說不出是哪一欄、清單載入失敗(附重試)、系統維護中(全域:`placement="fixed"`) |
| 其餘:剛做完或背景做完的結果,沒看到也不影響 | `Toast` | 已儲存、已複製、上傳完成 |

最容易判錯的幾種:

- **成功**:剛做完 → Toast;之後每次打開這一頁都要看得到(例:付款帳號已綁定)→ Alert success。
- **失敗**:使用者一定要看到的(例:送出失敗、說不出是哪一欄)→ Alert;在 Dialog 裡失敗,Alert 放在對話框內容裡(`../Dialog/dialog.spec.md`「狀態處理的職責邊界」)。沒看到也不影響的(例:刪除失敗,那一筆還在原處)→ Toast `variant: "error"`。同一種失敗兩邊都可能(例:匯入失敗、權限不足)時,看訊息消失後頁面上還看不看得出哪裡沒成功:看得出(例:那個檔案或那幾筆還列在頁面上、在那裡能重試)→ Toast;只有這則訊息講得出來 → Alert【AI 推導】。
- **整頁暫時不能編輯**(例:被別人鎖定、送出後等人審核):Alert 用 `info`(藍;沒有東西出錯)寫誰鎖的、何時能改,欄位用唯讀(`mode="readonly"` = 鎖定;停用 = 不可用,`../Field/field-controls.spec.md`「架構」)【AI 推導】。
- **還沒有資料**:正在載入 → `Skeleton` / `CircularProgress`;頁面裡的一區載入失敗 → Alert + 重試,整頁都載入不出來 → Empty + 重新載入(`../Empty/empty.spec.md`「整頁狀態」);確定沒有 → Empty。下拉選單裡 0 筆 → 選單的訊息列(`../Empty/empty.spec.md`「何時不用」),選項載入失敗也是(`../SelectMenu/select-menu-load-error.spec.md`)。
- **要別人處理的通知**(核准 / 回覆):Toast 只當入口,`action` 用「查看」;要處理的事另外放在一直找得到的地方(`../Toast/toast.spec.md`「何時用」)。

Alert 和 Toast 不互相取代:`placement="fixed"` 的 Alert 是頁面流內的一條 bar(不是 position fixed 浮層),Toast 是浮在頁面上、會自動消失的浮層(秒數見 `../Toast/toast.spec.md`「API」的 `duration`)。Notice 是兩者共用的內部排版元件,使用端**不直接用**(`../Notice/notice.spec.md`「何時用 / 何時不用」)。

---

## 禁止事項

- ❌ **不在 Alert 內放長篇內容**：Alert 是摘要 + CTA,超過 2–3 行的內容改用 Dialog 或導向獨立頁面
- ❌ **不把欄位錯誤做成 Alert**:錯在某一欄就放欄位下方;頁面級 Alert 只放非欄位的整體錯誤（如提交失敗、權限不足）
- ❌ **Alert 不疊 Alert**：同區出現多個 Alert 視覺雜訊重,整理成一組 messages 或合併為單一 Alert with list
- ❌ **破壞性操作的確認不用 Alert**:刪除 / 離開等需要明確確認的動作用 Dialog,Alert 承載不了「確認 / 取消」的阻斷流程
- ❌ **右側操作區(`endContent` + ×)不混不同分量的動作**:一律 `<Button size="xs">`(文字鈕 tertiary;圖示鈕 `iconOnly` + `variant="text"`),不放 Inline Action、不自刻 `<button>` —— 見「Chrome corner close X canonical」與 `patterns/element-anatomy/inline-action.spec.md`「Same-row consistency rule(防混用)」

---

## A11y 預設

- **一般提示（neutral / info / success）**：`role="status"` + `aria-live="polite"`——screen reader 在空閒時讀出 Alert 內容，不中斷使用者目前動作
- **緊急提示（warning / error）**：`role="alert"` + `aria-live="assertive"`——立即中斷目前的朗讀。急不急就看 variant:選 warning / error 就是 assertive,沒有逐個切換的參數
- **自己消失時還焦點**:焦點正停在 Alert 裡(×、`endContent` 的按鈕、句中連結)而它不見了 → 焦點回進來之前的那一顆,滑鼠按的不畫鍵盤框;產品不用接。那一顆停用了、或不見了 → 它原來位置的下一站。放在對話框 / Popover 裡,而一打開焦點就落在它的按鈕上 → 給那個浮層裡第一個接得住的控件;兩種都不會跑到底下的頁面。同一下關掉 Alert 又開對話框也一樣:對話框關閉後,焦點回進 Alert 之前的那一顆。規則 `ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-alert-return、F-opener-gone
- **關閉鈕**的名稱預設「關閉通知」,換語言走 I18nProvider 的 `notice.dismissAriaLabel`(Alert 不另開參數);實作見「Chrome corner close X canonical」
- **CTA 按鈕**放 `endContent`(右側操作區,與 × 同列),`size="xs"` tertiary,文字描述動作(「前往設定」「立即更新」);動作是句子的一部分時改放 `title` 句中(見「句中連結 vs 右側動作」),句中連結是原生 `<button>`,Tab 停得到、Enter / 空白觸發

---

## Chrome corner close X canonical

Alert 右上角的 × **必須用 `<Button iconOnly dismiss size="xs" />`**,不是 Inline Action、不是自刻 button。為什麼用 Button、什麼才套 `dismiss`,見下方兩份正本。

SSOT 詳見 `patterns/element-anatomy/inline-action.spec.md`「Predicate:Inline Action vs Button iconOnly(canonical)」+「Dismiss canonical — X close only」章節;Button 端詳見 `components/Button/button.spec.md`「Dismiss 視覺類」段。

### Corner action group 佈局 canonical

Alert 右側操作區(單一 suffix,對齊第一行靠右)可承載多個 action —— endContent 內容 + close X 並排:

```
┌─ Alert ────────────────────────────────┐
│ [icon] Title                 [⟲] │ [X] │   ← 右側操作區 action group(endContent 與 close X 皆 Button xs;兩者之間的 ButtonDivider 由 Notice 自動放)
│        Description                     │     endContent = CTA / refresh / share 等;icon 與右側操作區都對齊第一行(Title 那一行),
└────────────────────────────────────────┘     有 Description 時仍留在第一行,不隨整塊置中
```

**規則**:
- 右側操作區裡每一顆都是 `size="xs"`(跟 × 對齊)。
- **分隔線由 DS 自動放,使用端零自刻**:`endContent` 與 × 之間由 Notice 自動畫 `<ButtonDivider />`,左邊那顆有框(tertiary)或無框(text)都畫;只有 × 時不畫(沒有東西要隔開)。加不加的規則住 `patterns/action-bar/action-bar.spec.md` 第五節(理由 3 誤觸保護)。`endContent` 裡自己放兩顆時 DS 不畫,要不要加照同一節判:有框的文字鈕配無框的圖示鈕,邊界看得見(理由 2 不成立),沒有別的理由就不加【AI 推導】。
- 與 Material Banner 不同:它的關閉是訊息旁的文字動作鈕,不是右上角的 ×(https://github.com/material-components/material-components-web/blob/6ceadb81df508ac08ab007c52c4d3dc1d811cc15/packages/mdc-banner/README.md#L25)。

### Multi corner action 場景

多顆角落動作一律放 `endContent`;× 由 `dismissible` + `onDismiss` 畫(只有傳 `onDismiss` 才出現:無 handler 的 X 是死按鈕;對照 → `../Notice/notice.spec.md`「邊界案例」)。Alert 不另開內建的角落動作參數:`endContent` 已經放得下;真的不夠用時先看世界級做法與使用端的實際需求再決定,不預先加。

---

## Appearance

### Subtle(預設)

淺底色 + 四邊 1px 邊框(`--{hue}-text`,跟圖示同色;neutral 用 `--border`)【AI 推導〔UD-J16〕,BL-269】。99% 的場景用 subtle:視覺重量適中,使用者注意得到、但可以繼續主要任務。不設 `data-theme`,跟隨頁面主題。

### Solid

飽和底色(critical severity 場景:info / success / error 走 dark theme 白字,warning 走 light theme 深字以保對比)。info / warning / error 與 Toast 相同;success 不同:Alert 綠底白字、Toast 反色底(`../Toast/toast.spec.md`「Variant × Theme 策略」)。一個頁面最多一個 solid Alert。

Subtle vs Solid 的完整 variant × theme class 對照見 anatomy `ColorMatrix` story。

## Placement

- **`inline`(預設)**:頁面內嵌,圓角;淺底另有 1px 邊框,實色底沒有。像一張 card 嵌在內容區塊裡
- **`fixed`**:頂部全域警告,無圓角無邊框,橫跨頁面寬度

**為什麼兩種 placement 的圓角不同**:inline 是 content-level card(rounded-md = 4px,對齊 Alert 的 inline 容器身份,與 Card 同 tier — 見 `tokens/radius/radius.spec.md`「一般元件」;Dialog 屬浮層走 rounded-lg);fixed 是 page-level bar(無 radius,橫跨畫面形成整條)。Toast 是浮層用 `rounded-lg`(8px,浮層慣例),跟 Alert 區分。

完整 placement 對照見 anatomy `Overview` 的 `placement` 那一列。

## 前綴圖示(`icon`)

`icon?: LucideIcon` 原樣交給 Notice,換掉 variant 給的圖示(neutral 預設沒有圖示,傳了就有);顏色仍照 variant。規則、何時不用與世界級對照只住 `../Notice/notice.spec.md`「前綴圖示」,本檔不重述。目前用例:擴選提示列 `variant="neutral" icon={StatusInfoIcon}`(`../BulkActionBar/bulk-action-bar.spec.md`「擴選提示列」)。

## 句中連結 vs 右側動作

| 動作和句子的關係 | 寫法 | 例 |
|---|---|---|
| 動作是句子的一部分(讀完那句話就讀到動作) | 放在 `title` 的句子裡:`<Button variant="link" inline>`(字跟著句子,見 `../Button/button.spec.md`「連結的三種樣子」) | 擴選提示列「已選取本頁全部 50 個。點此選取全部 5,370 個項目」 |
| 動作是另一個獨立的解法,跟句子分開讀 | `endContent`:`<Button variant="tertiary" size="xs">`(右側操作區,見「Chrome corner close X canonical」) | 「前往設定」「立即更新」 |

句中連結的 title 仍是單行截斷(`ItemContent` 預設,見「邊界案例」極長字串):整句要短到 Alert 的寬度放得下,否則連結會被截掉。

## 為何無 SizeMatrix

- **無 SizeMatrix**:Alert 沒有 `size`,尺寸全部來自 Notice(14px 字、16px 圖示、`py-3`,不隨密度變);只有 `placement="fixed"` 的左右內距走 `--layout-space-loose`,跟周圍 loose 內距的內容對齊。

對應 anatomy story:`Overview` + `Inspector` + `ColorMatrix` + `StateBehavior` + `Accessibility`(6-canonical;Alert 的 `Inspector` 互動切換 variant × appearance × placement × dismissible,SizeMatrix N/A 見上)。

---

## API

```tsx
<Alert variant="warning" title="即將到期" description="您的方案將在 3 天後到期" />
<Alert variant="error" appearance="solid" title="系統錯誤" />
<Alert variant="info" placement="fixed" title="系統維護中，部分功能暫停" />
```

擴選提示列(neutral + `icon={StatusInfoIcon}` + 句中連結)的寫法只住 `../BulkActionBar/bulk-action-bar.spec.md`「擴選提示列(唯一住處)」,這裡不重寫。

`icon?: LucideIcon`(前綴圖示,見「前綴圖示」)。

---

## 邊界案例

- **Disabled(dismiss button)**:關閉鈕不能停用(規則與理由 → `../Notice/notice.spec.md`「邊界案例」);要擋重複送出,在 `onDismiss` 裡自己擋。Alert 本身也沒有 `disabled`:持久通知不該被禁用。
- **Loading**:Alert 本身不需 loading state(非 async surface);若 `endContent` 內的 CTA 在 async 動作中,該 Button 自己處理 `loading` prop。
- **Empty / icon-only**:Alert 必有 `title`(API contract),無 empty 場景;若無 description 則僅顯示 title + icon,layout 自動收斂。
- **極長字串**:title 單行 truncate、description 自由換行不截斷(皆繼承 ItemContent 預設);description 超過 2–3 行屬誤用,改 Dialog(見禁止事項)。

## 相關

- `../Notice/notice.spec.md` — Alert 消費的 layout primitive（與 Toast 共用）
- `../Toast/toast.spec.md` — 非阻斷短暫通知（同一套視覺策略）
- `../Dialog/dialog.spec.md` — 需要阻斷背景的警告改用 Dialog
- 本檔修訂沿革(2026-06-15 前的邊框 token、2026-11-16 撤回的三家對照)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/alert.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `coachmark.spec.md`
- `dialog.spec.md`
- `empty.spec.md`
- `notice.spec.md`
- `skeleton.spec.md`
- `toast.spec.md`
