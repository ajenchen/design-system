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

Alert 是**持久性通知**，嵌入在頁面中。用於系統狀態提示、警告、錯誤訊息。使用者需要主動 dismiss 或處理。

**實作基礎**：消費 Notice primitive（共享 Toast 的 layout + icon + theme 策略）。

**Layout Family**：本元件透過 Notice 間接繼承 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 2（List item layout）** reading-mode 規格,不直接消費 item-anatomy。

---

## 何時用

- **頁面內需要持續存在的狀態通知**：方案即將到期、帳戶驗證未完成、需要更新付款方式
- **頂部全域警告**（`placement="fixed"`）：系統維護中、服務降級、重要公告
- **表單 / Dialog 內的 inline 提示**：複雜動作的前置警告（刪除前的資料影響說明）
- **需要使用者處理才會消失的訊息**：有 CTA 可以解決問題、或需明確按下 dismiss

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 操作結果短暫回饋（儲存成功、刪除失敗）| `Toast` | Toast 自動消失，不佔頁面空間 |
| 需要阻斷背景互動 | `Dialog` | Alert 是 inline，不阻斷 |
| 欄位級驗證錯誤 | Field error message | Alert 是頁面級，欄位錯誤靠在欄位下方 |
| 剛完成一個動作的成功回饋 | `Toast`（非阻斷）/ `Dialog`（需確認）| Alert 的持久成本對成功訊息太高；要一直留在頁上的成功狀態才用 Alert success |

---

## 與 Toast / Notice 的分界

**本節是 SSOT**——Toast spec 反向引用此節，避免兩側漂移。

- **Alert**：持續顯示的 on-page 通知，使用者需主動 dismiss 或永不關閉（如頂部全域警告）
- **Toast**：短暫浮動通知，自動消失（秒數見 `../Toast/toast.spec.md`「API」的 `duration`）
- **Notice**：兩者共用的內部 layout primitive，consumer **不直接使用**（由 Alert / Toast 消費）

**判斷法**：問「這個訊息重要到需要使用者 acknowledge 嗎？」

- 是（方案到期、帳戶未驗證、系統維護中、錯誤需要處理）→ **Alert**
- 否（儲存成功、已複製、上傳完成）→ **Toast**

頂部全域警告同理走 Alert（`placement="fixed"`）：fixed 是**頁面流內**的持久 bar（非 position fixed 浮層），與 Toast 浮層分屬不同層，不互相取代、不衝突。

---

## 禁止事項

- ❌ **不在 Alert 內放長篇內容**：Alert 是摘要 + CTA,超過 2–3 行的內容改用 Dialog 或導向獨立頁面
- ❌ **不把 error form validation 做成 Alert**：欄位級錯誤必須貼近發生位置（FieldError）,使用者才能快速定位；頁面級 Alert 只放非欄位的整體錯誤（如提交失敗、權限不足）
- ❌ **Alert 不疊 Alert**：同區出現多個 Alert 視覺雜訊重,整理成一組 messages 或合併為單一 Alert with list
- ❌ **destructive 操作確認不用 Alert**：刪除 / 離開等需要明確確認的動作用 Dialog,Alert 無法承載 confirm / cancel 雙按鈕的阻斷流程
- ❌ **右側操作區(endContent + close X)內不混不同分量的 action**:endContent(CTA / refresh 等)與 close X 同渲染進單一右上 suffix(對齊第一行、靠右);close X 必用 `<Button iconOnly dismiss size="xs" />`(不是 Inline Action、不是自刻 `<button><X /></button>`,見下方 Chrome corner close X canonical);同一 suffix 內所有 action 必同分量(一律 Button xs:CTA 文字鈕,關閉與重新整理圖示鈕),不可混 Inline Action + Button iconOnly,否則違反 same-row consistency(box size 與視覺分量不同,造成 gap / 對齊錯亂),完整規則見 `patterns/element-anatomy/inline-action.spec.md`「Same-row consistency rule(防混用)」節

---

## A11y 預設

- **一般提示（neutral / info / success）**：`role="status"` + `aria-live="polite"`——screen reader 在空閒時讀出 Alert 內容，不中斷使用者目前動作
- **緊急提示（warning / error）**：`role="alert"` + `aria-live="assertive"`——立即中斷 screen reader 目前朗讀讀出內容。「緊急與否」的界線即 variant 選擇本身：選 warning / error 即 assertive,依 variant 自動套用，無 per-instance 切換 API
- **Close X 按鈕**：必須有 `aria-label`(如「關閉通知」),實作見下方「Chrome corner close X canonical」
- **CTA 按鈕**：透過 `endContent` 放進右側操作區(與 close X 同列,靠右上)size 固定為 `xs` tertiary,文字描述動作(「前往設定」「立即更新」);動作本身是句子的一部分時改放 `title` 句中(見「句中連結 vs 右側動作」),句中連結是原生 `<button>`,Tab 停得到、Enter / 空白觸發

---

## Chrome corner close X canonical

Alert 右上角的 close X **必須用 `<Button iconOnly dismiss size="xs" />`**,不是 Inline Action、不是自刻 button。

**為什麼是 Button(Cat 3 Action group region)而非 Inline Action**:
- Alert 的 chrome corner 屬 **action group region**(toolbar / chrome corner / standalone 類),實務上 close 左側可並排 refresh / share / minimize 等額外 action + `<ButtonDivider />`——一旦成為 action group,所有成員必同類(same-row consistency),統一 Button iconOnly
- Inline Action 是「embedded 在 host 內部的 tap target」(Cat 1,如 Input clear X / Tag dismiss X),不參與 action group 規則,兩者不可混用
- 用 Button `dismiss`:外觀(variant、顏色、hover)照 `../Button/button.spec.md`「`dismiss` prop 規則(X close 專用)」,這裡不轉述;視覺輕量不壓過內容

**只有 X close(dismiss 語意「關閉 surface」)才套 `dismiss` prop**——Trash / Delete / Clear / Remove 不屬 dismiss,不套此 prop。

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
- 同一 action group 所有 Button 同 `size="xs"`(跟 close X 對齊)
- **分隔線由 DS 自動放,consumer 零自刻**(2026-08-06):Notice 基座在 `endContent` 與 close X 之間自動渲染 `<ButtonDivider />`(`notice.tsx`),Alert 與 Toast 共用此基座因此行為一致。Consumer 只需傳 `endContent`
- 加不加的**語意 SSOT 在 `patterns/action-bar/action-bar.spec.md` 第五節**(理由 3 誤觸保護):關閉鈕左邊緊鄰其他操作按鈕才加;只有 close X 時不加(沒有東西需要被隔開)。本檔不重複定義

**世界級對照**:
- **Material Banner**(關閉不是右上角的 X,而是一至兩顆文字動作鈕之一(primary / secondary action),放在訊息旁、手機版疊到訊息下方;banner 要使用者按動作才會消失,https://github.com/material-components/material-components-web/blob/6ceadb81df508ac08ab007c52c4d3dc1d811cc15/packages/mdc-banner/README.md#L25)
- 本節規則的依據是上面「規則」三條與 `patterns/action-bar/action-bar.spec.md` 第五節

### Multi corner action 場景

多顆角落動作走上一節:其他動作放 `endContent`,close X 由 `dismissible` + `onDismiss` 渲染(X 僅在傳 `onDismiss` 時渲染——controlled-only,無 handler 的 X 是死按鈕;對齊 Polaris Banner `onDismiss`-driven(`dismissButton: onDismiss ? (<Button … onClick={onDismiss} />) : null`,https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Banner/Banner.tsx#L149-L164),2026-07-05 D4,詳 `../Notice/notice.spec.md`「邊界案例」),兩者之間的分隔線由 Notice 基座自動放。Alert 不另開內建 corner action API,要加時走 Checkpoint 3 決策(M8 benchmark + consumer survey),不預先投機擴 API。

---

## Appearance

### Subtle(預設)

淺底色 + 四邊 1px border(邊框採 `--{hue}-text` = icon 同色;neutral 用 `--border`,2026-06-15 原記 user 拍板〔UD-J16〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)。99% 場景用 subtle——視覺重量適中,使用者注意但可繼續主要任務。不設 `data-theme`,元素跟隨頁面 theme。

### Solid

飽和底色(critical severity 場景:info / success / error 走 dark theme 白字,warning 走 light theme 深字以保對比)。info / warning / error 與 Toast 相同;success 不同:Alert 綠底白字、Toast 反色底(`../Toast/toast.spec.md`「Variant × Theme 策略」)。一個頁面最多一個 solid Alert。

Subtle vs Solid 的完整 variant × theme class 對照見 anatomy `ColorMatrix` story。

## Placement

- **`inline`(預設)**:頁面內嵌,圓角 + 邊框,像一張 card 嵌在內容區塊裡
- **`fixed`**:頂部全域警告,無圓角無邊框,橫跨頁面寬度

**為什麼兩種 placement 的圓角不同**:inline 是 content-level card(rounded-md = 4px,對齊 Alert 的 inline 容器身份,與 Card 同 tier — 見 `tokens/radius/radius.spec.md`「一般元件」;Dialog 屬浮層走 rounded-lg);fixed 是 page-level bar(無 radius,橫跨畫面形成整條)。Toast 是浮層用 `rounded-lg`(8px,浮層慣例),跟 Alert 區分。

完整 placement 對照見 anatomy `PlacementMatrix` story。

## 前綴圖示(`icon`)

`icon?: LucideIcon` 原樣交給 Notice,換掉 variant 給的圖示(neutral 預設沒有圖示,傳了就有);顏色仍照 variant。規則、何時不用與世界級對照只住 `../Notice/notice.spec.md`「前綴圖示」,本檔不重述。目前用例:擴選提示列 `variant="neutral" icon={Info}`(`../BulkActionBar/bulk-action-bar.spec.md`「擴選提示列」)。

## 句中連結 vs 右側動作

| 動作和句子的關係 | 寫法 | 例 |
|---|---|---|
| 動作是句子的一部分(讀完那句話就讀到動作) | 放在 `title` 的句子裡:`<Button variant="link" inline>`(字跟著句子,見 `../Button/button.spec.md`「連結的三種樣子」) | 擴選提示列「已選取本頁全部 50 個。點此選取全部 5,370 個項目」 |
| 動作是另一個獨立的解法,跟句子分開讀 | `endContent`:`<Button variant="tertiary" size="xs">`(右側操作區,見「Chrome corner close X canonical」) | 「前往設定」「立即更新」 |

句中連結的 title 仍是單行截斷(`ItemContent` 預設,見「邊界案例」極長字串):整句要短到 Alert 的寬度放得下,否則連結會被截掉。

## 為何無 SizeMatrix

- **無 SizeMatrix**:Alert 無 `size` prop,其視覺尺寸繼承自 Notice primitive(14px body / 16px icon / 固定 py),字級與垂直 padding 不隨 density 變動;僅 `placement="fixed"` 的水平 px 走 `--layout-space-loose`(density-aware,跟周圍 loose-padding 佈局對齊,見 alert.tsx)。尺寸規格由 `Notice` spec own。改 Notice 時 Alert 自動跟進,不需要 Alert 有獨立 SizeMatrix。

對應 anatomy story:`Overview` + `Inspector` + `ColorMatrix` + `PlacementMatrix` + `StateBehavior` + `Accessibility`(6-canonical;Alert 的 `Inspector` 互動切換 variant × appearance × placement × dismissible,SizeMatrix N/A 見上)。

---

## API

```tsx
<Alert variant="warning" title="即將到期" description="您的方案將在 3 天後到期" />
<Alert variant="error" appearance="solid" title="系統錯誤" />
<Alert variant="info" placement="fixed" title="系統維護中，部分功能暫停" />
```

擴選提示列(neutral + `icon={Info}` + 句中連結)的寫法只住 `../BulkActionBar/bulk-action-bar.spec.md`「擴選提示列(唯一住處)」,這裡不重寫。

`icon?: LucideIcon`(前綴圖示,見「前綴圖示」)。

---

## 邊界案例

- **Disabled(dismiss button)**:Alert **不提供 dismiss 停用 API**——banner dismiss 恆可用(關閉是使用者對通知的最後控制權;停用的 X 是看得到卻按不動的假 affordance)。「恆可用」指**已渲染的 X 永遠可按**;X 本身僅在傳 `onDismiss` 時渲染(否則是死按鈕假 affordance,2026-07-05 D4,見「Multi corner action 場景」段 + `../Notice/notice.spec.md`「邊界案例」)。Alert 本身亦無 `disabled` prop(持久通知不該被禁用)。若需防止 close action(API in-flight)被雙擊,consumer 在 `onDismiss` 內自行 debounce / 加上層鎖,不在 UI 層加 disable(Alert 不提供 dismiss 停用 API、也不把 disabled 轉傳給內部 dismiss Button;Button primitive 本身支援 disabled,但 Alert 刻意不開洞)。
- **Loading**:Alert 本身不需 loading state(非 async surface);若 `endContent` 內的 CTA 在 async 動作中,該 Button 自己處理 `loading` prop。
- **Empty / icon-only**:Alert 必有 `title`(API contract),無 empty 場景;若無 description 則僅顯示 title + icon,layout 自動收斂。
- **極長字串**:title 單行 truncate、description 自由換行不截斷(皆繼承 ItemContent 預設);description 超過 2–3 行屬誤用,改 Dialog(見禁止事項)。

## 相關

- `../Notice/notice.spec.md` — Alert 消費的 layout primitive（與 Toast 共用）
- `../Toast/toast.spec.md` — 非阻斷短暫通知（同一套視覺策略）
- `../Dialog/dialog.spec.md` — 需要阻斷背景的警告改用 Dialog
- 本檔修訂沿革(2026-06-15 前的邊框 token、2026-11-16 撤回的三家對照)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `dialog.spec.md`
- `empty.spec.md`
- `notice.spec.md`
- `skeleton.spec.md`
- `toast.spec.md`
