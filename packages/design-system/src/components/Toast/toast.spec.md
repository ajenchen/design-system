---
component: Toast
family: 2
traits:
  - hasVariants
variants:
  neutral:
    when: "預設(不傳 variant 就是它)· 無圖示;一般操作回饋與通知(『已複製到剪貼簿』『偏好已儲存』『檔案已開始下載』)。儲存、送出、建立這類『做完了』的回饋,用它或用 success 由消費者決定"
    world-class: ["Spectrum Toast 預設(灰底、無圖示)", "Polaris Toast 預設(無圖示,消費者可自帶 icon)", "Sonner default"]  # ([來源](https://github.com/adobe/spectrum-web-components/blob/5c83d1c53c1c40be5176dc99e84bf62105fd5254/1st-gen/packages/toast/README.md#L84)、[來源](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/utilities/frame/types.ts#L68-L69)、[來源](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Frame/components/Toast/Toast.tsx#L99-L113))
  info:
    when: "資訊性提示(『新版本可用』『同步完成』);非錯誤、非成功"
    world-class: ["Carbon toast notification Informational", "Spectrum Toast variant=info", "Ant notification.info"]  # ([來源](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/notification/usage.mdx#L166-L171)、[來源](https://opensource.adobe.com/spectrum-web-components/components/toast/)、[來源](https://github.com/ant-design/ant-design/blob/5a102fe28abc8624eb27c5e1365cdbb0a4dead73/components/notification/index.en-US.md#L43-L46))
  success:
    when: "選用 —— 消費者想用綠勾強調『做完了』時傳 variant: 'success'(『訂單已寄送』『付款完成』『5 筆資料已匯入』『專案已儲存』);不傳就是 neutral"
    world-class: ["Carbon toast notification Success", "Spectrum Toast variant=positive", "Atlassian Flag success"]  # ([來源](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/notification/usage.mdx#L166-L171)、[來源](https://opensource.adobe.com/spectrum-web-components/components/toast/)、[來源](https://atlassian.design/components/flag/usage))
  warning:
    when: "可恢復警告(『有未儲存變更』『連線不穩』『token 將過期』)"
    world-class: ["Ant notification warning", "Carbon Notification warning"]
  error:
    when: "錯誤(『匯入失敗』『權限不足』『網路斷線』);action prop 可加重試"
    world-class: ["Polaris Toast error", "Carbon toast notification Error", "Spectrum Toast variant=negative"]  # ([來源](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/utilities/frame/types.ts#L64-L67)、[來源](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/notification/usage.mdx#L166-L171)、[來源](https://opensource.adobe.com/spectrum-web-components/components/toast/))
  # 2026-11-26 出處更正:舊表寫的「Polaris Toast success」「Material Snackbar info / error」都查無此物 ——
  # Polaris Toast 的外觀參數是 error?: boolean、tone?: 'magic' 與前置圖示 icon?: IconSource(https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/utilities/frame/types.ts#L64-L69;前一版漏列 icon),沒有 success;
  # Material Snackbar 只有一個容器色(預設 colorSurfaceInverse,https://github.com/material-components/material-components-android/blob/60ff09436d5d477a4b9d02940f31eb01e1250620/docs/components/Snackbar.md#L59),沒有狀態變體。
sizes: {}
benchmark:
  - Radix Toast primitive: github.com/radix-ui/primitives/tree/main/packages/react/toast
  - Polaris Toast: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Toast
  - MUI Snackbar: github.com/mui/material-ui/tree/master/packages/mui-material/src/Snackbar
  - Carbon Notification: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Notification
  - Ant Design notification: github.com/ant-design/ant-design/tree/master/components/notification
---

# Toast 設計原則

## 定位

Toast 是**短暫的浮動通知，自動消失**,用於操作結果回饋(成功 / 失敗 / 警告),不阻斷使用者操作。該用 Toast 還是 Alert、Empty、欄位錯誤文字或 Dialog → `../Alert/alert.spec.md`「與 Toast / Notice 的分界」的判準表。

**實作基礎**:sonner(浮動管理)+ Notice(`../Notice/notice.spec.md`:排版、圖示、關閉鈕,與 Alert 共用);經 Notice 屬於 `patterns/element-anatomy/item-anatomy.spec.md` 的 **Family 2（List item layout）** reading-mode。

---

## 何時用

- **操作結果短暫回饋**：儲存成功、訊息已送出、已複製到剪貼簿、刪除失敗
- **背景非同步動作完成**：檔案上傳完成、資料同步完成、通知已寄出
- **需要「復原」按鈕的操作**：刪除後 10 秒內可 Undo（有 `action` 的 Toast 預設 10 秒，見「API」`duration`）
- **非關鍵資訊**：訊息即使使用者沒看到也不影響流程
- **需要處理的通知(核准 / 回覆)的入口**:Toast 只當入口 —— 標題寫誰請你做什麼,唯一的 `action` 用「查看」帶到處理的地方(核准頁、對話串);待處理的項目本身由產品放在常駐位置(通知清單 + 鈴鐺數字,`../Badge/badge.spec.md`「具體場景對照（從 low 起跳順序）」表「通知中心 bell icon 的數字」那一列)。不在 Toast 上直接放「核准」「回覆」,也不把 `duration` 拉長讓它留著等人處理。由來:user 2026-11-26 第六輪決策卡 C17 選「A:用現有 Toast 當入口,待處理項目放常駐位置(不改元件)」(選項文字由 AI 撰寫,user 沒有另附意見)。

## 何時不用

判準表在 `../Alert/alert.spec.md`「與 Toast / Notice 的分界」(匯入失敗、權限不足這種兩邊都可能的失敗,分法也在那裡)。最容易誤用 Toast 的兩種:

| 場景 | 改用 | 原因 |
|------|------|------|
| 使用者一定要看到的錯誤、警告、確認 | 要一直看得到 → `Alert`;要擋下來確認 → `Dialog` | 沒看到就錯過,後面再來 3 則也會把它藏起來(「為什麼 Toast 不能是唯一的路」) |
| 錯在某一個欄位 | 欄位下方的錯誤文字 | Toast 離出錯的欄位很遠,使用者對應不到是哪一欄 |

---

## 與 Alert 的分界

判準只寫在 `../Alert/alert.spec.md`「與 Toast / Notice 的分界」。一句話:剛做完、沒看到也不影響 → Toast;在處理之前一直成立、或錯過就會漏掉要處理的事 → Alert。

---

## 禁止事項

- ❌ **不用 Toast 做重要確認**:確認要擋下流程、等使用者回答 —— 用 Dialog;一定要看到的訊息用 Alert
- ❌ **不用 Toast 取代欄位錯誤**：欄位錯誤要貼近發生的那一欄（`<FieldError>`）
- ❌ **不同時彈 > 3 個 Toast**：第 4 則起會被藏起來（見「sonner 已實作 stack / viewport 內部」段）；批量觸發時合成一則寫總數（「已匯入 12 筆，3 筆失敗」），細節放頁面或 `Alert`;其中幾筆失敗就放一顆「查看」帶到那幾筆、在那裡重試(Toast 上的「重試」只給整件事重做一次的)【AI 推導】
- ❌ **Toast 的按鈕不能是唯一的路**:`action` 只放不按也不影響流程、Toast 消失後頁面上或產品的常駐位置找得到同一條路的動作:復原、重試、查看(user D10 乙原話「d10我就是要可以查看，為何不能查看？？有不合規？？」);字要短、一個動詞。強制的 CTA（付款、確認刪除）用 Dialog;需要處理的通知只用「查看」當入口(見「何時用」)

### 為什麼 Toast 不能是唯一的路

**規則**:Toast 上的訊息與按鈕都不能是使用者做到那件事的唯一途徑 —— 錯過這則 Toast,頁面上或產品的常駐位置(通知清單)仍找得到同一條路。「何時用」的入口做法、「何時不用」的第一列、「禁止事項」第 1 條與第 4 條都以本段為依據。

**理由**:

1. **三家原文都這樣規定**(2026-11-26 查證):Polaris「Only include an action in toast if the same action is available elsewhere on the page.」([Toast with action](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/internal-only/toast.mdx#L108));Carbon「users should be able to access them elsewhere after the toast notification disappears」([Dismissal](https://github.com/carbon-design-system/carbon-website/blob/39aa62021577d066eb45a19da08548b8a2f701f0/src/pages/components/notification/usage.mdx#L340-L348)),可操作的通知只准一個動作、帶使用者去能處理的地方([Actionable](https://github.com/carbon-design-system/carbon-website/blob/39aa62021577d066eb45a19da08548b8a2f701f0/src/pages/components/notification/usage.mdx#L350-L360));Material 第一版指引「snackbars should not contain the only way to access a core use case」、要擋下來的「it should be a dialog」([Snackbars](https://m1.material.io/components/snackbars-toasts.html))。
2. **疊放上限會把等人處理的那則藏起來**:sonner 只顯示最近 3 則(預設 `visibleToasts` 3,DS 的 `ToasterProps` 不開放改),其餘 `opacity:0; pointer-events:none`,滑鼠移上去展開也看不到、點不到(https://cdn.jsdelivr.net/npm/sonner@2.0.8/dist/index.mjs)。所以就算把一則開成不消失,後面再來 3 則「已儲存」,它就從畫面上不見了。
3. **不消失的 Toast 會一直蓋著東西**:「落點」不避讓〔UD-H31〕的一條理由是 Toast 會自己消失;等人處理、不消失的那則會一直蓋在代理面板的輸入框這類東西上,直到使用者按 × 關掉。「可關」仍然成立,所以這是削弱那條理由,不是推翻不避讓。

這一段的規則裡,由 user 決定的只有:落點不避讓(「落點」〔UD-H31〕)、需要處理的通知只當入口(「何時用」C17)、「查看」可以放在 Toast 上(「禁止事項」第 4 條)。其餘是 AI 推導,依據就是上面三點。

---

## A11y 預設

- **預設**（success / info / neutral）：`Toaster` 的 stable sibling `role="status"` + `aria-live="polite"` 在 screen reader 空閒時讀出，不中斷使用者。
- **error / warning 升級**：另一個 stable sibling `role="alert"` + `aria-live="assertive"` 立即播報。severity 完全由 `variant` 路由，沒有 per-instance 降級開關。
- **DS 自帶完整 announcer**：consumer 只需在 app root 掛一次 `<Toaster />`，不必、也不應另建 live region。`Toaster` 就地渲染三個 DOM siblings：Sonner 視覺 `<section aria-live="polite">`、DS polite region、DS assertive region；後兩者不在 Sonner section 內。
- **視覺 Toast 不是 live region**:Sonner 2.0.8 把 viewport 寫死 `aria-live="polite"`、沒有參數可改,所以 DS 把每則 Toast 的根設成 `role="group" aria-live="off"` —— 不設就會重複播報,warning / error 也會被父層降成 polite。`off` 只關播報,內容仍在無障礙樹裡。
- **不用 `aria-hidden` 隱藏視覺 Toast**:Toast 仍可由 ⌥T / Alt+T 聚焦,標題、描述、`action` 與 × 都要能被閱讀與操作。
- **標題與描述接成一句播報**:有描述時,朗讀區的字 = 標題 + 接字 + 描述;接字預設全形句號「。」,可經 I18nProvider `toast.announcementSeparator` 換(英文產品例:句點加空白;`<Toaster>` 要在 I18nProvider 裡)。
- **連續相同訊息仍會播報**:每次 `toast()` 都換掉朗讀區的文字節點,文案完全相同也讀得到。
- **SSR-safe**:render 期間不讀 `window` / `document`,朗讀區只在 client 掛上之後更新;`Toaster` 還沒掛上前呼叫 `toast()` 不會動到頁面,但仍要先在 root 掛一個。
- **頁面一打開就發的通知也念得到**【AI 推導】:朗讀區還沒開始聽時發的(例:寫在 `<Toaster>` 前面的元件一掛上就發),開始聽時補念還開著的,同一級有好幾則就接成一句 —— 畫面上的那幾則 sonner 本來就會補。朗讀區放進頁面 100ms 後才寫字:一放進去就有字,Safari 不念([react-aria `LiveAnnouncer.tsx#L32-L50`](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/live-announcer/LiveAnnouncer.tsx#L32-L50))。閘 `scripts/gates/browser/form-validation-contract-invariant.mjs` T-early。
- **焦點交接:離開 Toast 時,焦點去使用者要去的地方**(同 `../../lib/overlay-focus-return.ts`「焦點已經被別的東西接走就不搶」):sonner 的清單在焦點離開時一律搬回進清單之前的元素、沒有參數可關,所以 DS 在別人要拿焦點之前先請它還回去(`../../lib/toast-focus.ts` `handBackToastFocus`):
  - 按 `action` 或 ×:先把焦點還給進 Toast 之前的元素,再執行動作。動作開對話框 → 焦點留在對話框裡、關閉後回到觸發 Toast 的地方;動作把焦點交給某一欄 → 停在那一欄;收掉其中一則而還有別則 → 焦點在頁面上,不掉到 `body`。
  - 點過 Toast 再點頁面別處 → 第一下就到位;焦點在 Toast 裡時用快捷鍵開對話框 → 同上一點。
  - 進 Toast 之前焦點在小面板、選單或下拉清單裡 → 那一層跟著收掉就還給打開它的觸發鈕,還開著(產品設成點外面不收)就回裡面那一顆;那一顆這時不見了、停用了 → 它原來位置的下一站;握著焦點的那一則時間到自己消失 → 同樣還回去,不掉到 `body`(2026-12-28;同 `ds-canonical/references/keyboard-model-canonical.md`「不是浮層、但自己會消失的區塊」)。
  - 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-action / -leave / -shortcut / -layer
- **modal 開著時鍵盤也到得了 Toast**:modal(Dialog、Sheet、FileViewer)開著時按 ⌥T / Alt+T,焦點進 Toast、`Tab` 走到 `action` 與 ×,離開後回對話框裡原本那一格。這時按 `Esc` 只離開 Toast(同一下 sonner 收合展開的清單),對話框留著,再按一下才關;不擋背景的對話框(並存、`modal={false}`)也一樣(user 2026-12-22,答「焦點在通知裡時按 Esc 先關哪一個」,建議 = 先離開通知:「要我決定的兩題照你建議」)—— `Esc` 一次只關最內層(`ds-canonical/references/keyboard-model-canonical.md`)。指標點 Toast 不變:焦點留在對話框。世界級同 React Aria 的 Toast 區「allows focus even outside a containing focus scope」([useToastRegion.ts#L208-L214](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/toast/useToastRegion.ts#L208-L214))。實作 `../../lib/toast-focus.ts` `letKeyboardReachToastOverModal`;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-modal-key / F-toast-modal-esc
- **Tab 只停按鈕**:動作鈕與 ×。整則通知不是停點 —— sonner 給它 `tabIndex` 0,但停上去什麼都不能做(`ds-canonical/references/focus-canonical.md`「Tab 得到但其實不能操作」),每一則又都有 ×,不會有哪一則走不到【AI 推導】。閘同上,F-toast-tab-stop。
- **`action` 與 × 之間的分隔線**由 Notice 自動放,只有 × 時不放(規則 `patterns/action-bar/action-bar.spec.md` 第五節理由 3)。
- **通知清單的名稱**:sonner 的 `<section>` 地標名稱由 `<Toaster containerAriaLabel>` 決定,預設「通知」(sonner 在後面接快捷鍵,讀成「通知 alt+T」);換語言傳這個 prop,或經 I18nProvider `toast.containerAriaLabel`(prop 優先)。
- **關閉按鈕**:畫面上可見的 X 關閉鈕由 Notice 渲染、自帶名稱「關閉通知」,不是 sonner 內建的 close 鈕(DS 用 `sonner.custom` + `unstyled`)。
- **自動關閉計時器與鍵盤暫停**:sonner 只在滑鼠滑過 / 按住 / 分頁切走時暫停倒數,**鍵盤焦點進到 Toast 不會暫停**;鍵盤改用 sonner 內建的 **⌥T（Option+T / Alt+T）**跳進 Toast 並展開,倒數暫停,離開(Tab、點別處、按 ×)就恢復,切到別的視窗不算離開;離開時滑鼠還停在上面,就等滑鼠移開(sonner 自己只在 `Esc` 與滑鼠移開時收合,其餘由 `../../lib/toast-focus.ts` 補;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-resume)。有 `action` 時預設 10 秒,就是讓鍵盤使用者來得及按(WCAG 2.2.1 Timing Adjustable)。

---

## Container 架構

三層結構（所有 variant 統一）：

1. **Shadow wrapper**：`rounded-lg`（8px）+ `elevation-200`（浮層陰影）。永遠在頁面 theme 解析。
2. **Bg layer**：`bg-{color}`。有色相 variant 在頁面 theme 解析。
3. **Theme layer**：`data-theme` + `text-foreground`。content token 在此 re-resolve。

### 為什麼分三層

同一顆陰影 token 在深色主題濃很多(`--elevation-200` 淺色 4%、深色 25%,`../../tokens/elevation/elevation.spec.md`「層級」)。陰影跟 `data-theme="dark"` 放在同一層,淺色頁面上的深底 Toast 陰影就會過重;分開後陰影永遠用頁面主題那一組。

## Variant × Theme 策略

| Variant | Bg | data-theme | 視覺 |
|---|---|---|---|
| neutral | `bg-surface-raised`（同層翻轉） | `{inverse}` | light 頁→暗底, dark 頁→亮底 |
| success | `bg-surface-raised`（同層翻轉） | `{inverse}` | 同上 + 綠色 icon |
| info | `bg-info`（outer） | `"dark"`（inner） | 藍底白字 |
| warning | `bg-warning`（outer） | `"light"`（inner） | 黃底深字 |
| error | `bg-error`（outer） | `"dark"`（inner） | 橘底白字 |

neutral/success 的 bg + data-theme 在同一層，因為 `bg-surface-raised` 需要跟 data-theme 一起翻轉。

### 為什麼 neutral / success 反色(Tooltip 卻兩種主題都固定深色)

Toast 由系統從視窗角落冒出(預設右下,見「落點」),不在使用者正在看的地方,位置解決不了「注意到」,只能靠顏色 → 跟頁面反差最大 = 反色:淺色頁是內層深色主題的 `--surface-raised`(≈ #1F1F1F,對白 16.5:1),深色頁換成淺色主題的白底(對深色 canvas #0A0A0A 19.8:1)。Tooltip 是使用者自己滑過或聚焦叫出來、就在眼前,所以兩種主題都固定深色。分工與世界級對照只寫在 `../Tooltip/tooltip.spec.md`「底色:兩種主題都固定深色」(AI 建議、user 採納,原話「照你建議」,2026-12-15;BL-577)。info / warning / error 三個有色變體不在這條分工裡,照上表。

## API

```tsx
toast({
  variant: 'success',
  title: '操作成功',
  description: '變更已儲存至伺服器',
  action: { label: '復原', onClick: handleUndo },
})
```

- `variant`（選填）：預設 `neutral`（無圖示）；`success` 加綠勾，`info` / `warning` / `error` 換底色和圖示，各自什麼時候用見檔頭 `variants`。一次做好幾筆、有成功也有幾筆略過或沒做成（「已匯入 117 筆，略過 3 筆」）用 `warning`:其餘照常，那幾筆補齊後可以再送；整批失敗才用 `error`【AI 推導:照檔頭 `variants`，跟設計原則「使用指引」、展示「點擊觸發通知」同一個說法】。「做完了」的回饋（儲存、送出、建立）要不要加綠勾由消費者決定 —— user 2026-11-26 提案原話「我覺得目前可以由消費者決定？預設無圖示，若要加可由消費者自行加？如何？」，同日畫面確認第一批選『A:規格寫明「預設無圖示，要綠勾由消費者自己加」，範例不動』。DS 範例裡儲存類用 `success` 的，就是「自己選擇加綠勾」的示範。
- `title`（必填）：主要訊息
- `description`（選填）：補充說明，自然換行
- `action`（選填）：tertiary xs 按鈕
- `duration`（選填）：自動關閉時間；預設依 `action` 而定——有 `action` → **10000ms**(鍵盤焦點不暫停倒數,10 秒讓鍵盤使用者按得到「復原 / 重試」,見「A11y 預設」;AI 推導,對齊 Polaris 有動作的 toast ≥ 10 秒(https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Frame/components/Toast/Toast.tsx#L17-L19)、Carbon 有動作的通知預設不自動關(https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Notification/Notification.tsx#L929)),無 `action` → **4000ms**。不為了等人處理而拉長(見「何時用」)。

## 落點(以整個視窗為準,不避讓)

**規則**:Toast 一律以整個視窗為準(套件預設角落),不為側欄、面板、入口鈕或輸入框避讓〔UD-H31〕。

- 角落 = `<Toaster position>`(app 層設定一次,預設右下);邊距 = sonner 預設:桌機離視窗邊 24px,寬度 600px 以下(手機)16px 且整列滿寬(sonner `src/index.tsx` `VIEWPORT_OFFSET = '24px'` / `MOBILE_VIEWPORT_OFFSET = '16px'`,https://github.com/emilkowalski/sonner/blob/8e4662b39255120b62138312058f5d77c0139a5e/src/index.tsx#L25-L28)。
- `<Toaster />` 不傳 `offset` / `mobileOffset` / `style`,DS 也不量任何元件的位置來推 Toast。代理面板並排或浮層、入口鈕在家或貼邊、頁面捲動,Toast 都在同一個位置,可能疊在它們上面 —— 刻意如此,不是 bug(`../AgentPanel/agent-panel.spec.md`、`../AgentPanel/agent-panel-fab.spec.md` 各有一行指回本節)。
- 疊在東西上面時,讓開的方法是 Toast 自己:(1) 畫面上可見的 × 隨時關掉(見「A11y 預設」關閉按鈕);(2) 自動消失,無 `action` 4 秒、有 `action` 10 秒(見「API」`duration`);(3) 滑鼠移上去暫停倒數,鍵盤 ⌥T 跳進 Toast 也暫停(見「A11y 預設」自動關閉計時器)。

**由來 —— user 2026-10-13 決定(甲)〔UD-H31〕**。user 先問:

> 我想知道世界級的設計有沒有做甲的？因為就算這樣客製化了這些冰山一角還是有千千萬萬個情況可能會蓋到重要的東西啊，難道每個情況都要定義？而且又不是關不掉toast,仔細研究一下

AI 查證後建議甲(「Toast 一律以整個視窗為準,不做任何避讓」),user 原話:

> 確保符合世界級的設計和我們一致的設計語言就甲

(兩句原話與查證經過記在 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` 待辦總帳 P6 列。)

**理由**:

1. **Toast 本來就讓得開**:可關、會自己消失、滑過暫停(上面三點)。被蓋住的東西只會被擋一下(4 / 10 秒),使用者也隨時能按 × 移開它。
2. **要避讓的東西列不完**:畫面上可能被蓋住的重要元素沒有上限(user 在上面那段問:難道每個情況都要定義)。只讓開其中幾個,其餘照樣被蓋,還多出一套要跟著每個元件維護的幾何。
3. **世界級的做法就是不避讓**(2026-10-13 查證):VS Code 的 Toast 以整個工作台為準,Chat 在右側欄時疊在 Chat 上(https://github.com/microsoft/vscode/blob/7e092ca6c3cdaccb5e6bcabd0def62a8a84b6b37/src/vs/workbench/browser/parts/notifications/media/notificationsToasts.css#L6-L10);Carbon「Toast notifications cover content on the screen so they should always be easily dismissed.」(https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/notification/usage.mdx);Fluent 2「Toasts should always appear in a consistent location within your app」(https://fluent2.microsoft.design/components/web/react/core/toast/usage)。會讓位的只有三家,讓的都是固定高度或距離的畫面框架;查到的系統裡,沒有一家讓 Toast 跟著可開關、可拖寬的側邊面板或聊天窗挪動。

**不採用**:讓 Toast 跟著代理面板或入口鈕挪位(2026-10-13 曾合入、同日撤回 —— 依據出自已作廢的代理面板草案,不是現行規格,元件建好後 user 也從未確認過)。要讓 Toast 為任何東西讓位,先改本節並經 user 決定。

**Storybook docs 頁**:每則 story 的外框有 transform,`position: fixed` 的包含塊變成那個外框,Toast 落在外框的角落。這是 Storybook 展示框造成的,不是 DS 行為;一般 app 的包含塊就是視窗。

閘:`scripts/gates/browser/toast-viewport-placement-invariant.mjs`(真建置:代理並排 / 浮層、入口鈕在家 / 貼邊、頁面捲動、docs 頁,Toast 離包含塊右、下兩邊都 = sonner 預設邊距;靜態:DS 原始碼沒有任何地方傳 Toast 落點參數或量元件位置來推 Toast)。

## 層級

Toast 在層級表第 8 列(`!z-[60]`):在所有 modal 與浮層(Dialog、Sheet、FileViewer、Popover、DropdownMenu、HoverCard,`z-50`)與 AI agent 浮層之上,在 Tooltip 與拖曳影像之下。層級表、逐對裁示與世界級對照 → `../../tokens/elevation/elevation.spec.md`「疊放順序」。

層級只管「誰畫在上面」,不動落點:入口鈕在家時 Toast 照「落點」疊在入口鈕上;入口鈕的提示「問我或推走我」(鍵盤聚焦入口鈕,或指標指到入口鈕露在 Toast 外的那一小塊時打開)與 Toast 重疊時,提示在上、整塊看得到。閘:`scripts/gates/browser/layer-order-invariant.mjs`(A、B 提示蓋在 Toast 上;C Toast 蓋在一般 Dialog 與 AI agent 浮層上)。

**畫在上面就操作得到**(2026-12-16 修正,BL-481):modal(Dialog、Sheet、FileViewer)開著時 Toast 照常可點(action、右上 ×)、指標滑過暫停倒數,點它不算點外面、不關 modal;遮罩底下的照舊點不到。出處與 `portalContainer` 舞台的例外 → `../../tokens/elevation/elevation.spec.md`「疊放順序」的「畫在遮罩上面的就能操作」。閘:`scripts/gates/browser/layer-order-invariant.mjs` C3。鍵盤那一半(⌥T 進得了 Toast)→ 上方「A11y 預設」。

**沒有遮罩的那幾種也一樣**:並存的 Dialog / FileViewer(`persistentElements`)與 `modal={false}` 的 Dialog / Sheet 開著時,點 Toast、焦點進到 Toast 都不算點外面、不關它們。點外面就收起的輕量浮層(Popover、選單、下拉)不在這條裡,點 Toast 照舊收起。實作 `../../lib/toast-focus.ts` `withToastInteraction`;閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-outside。

## 寬度（元件級常數）

Toast 固定 **360px**(視窗 600px 以下改整列滿寬),值住 `toast.tsx`,不隨 variant、密度改變 —— 行長與遮住頁面的範圍固定。不跟 Material Snackbar 的 344–672px 彈性寬(https://github.com/material-components/material-components-web/blob/6ceadb81df508ac08ab007c52c4d3dc1d811cc15/packages/mdc-snackbar/_snackbar-theme.scss#L60-L61)。

這個寬度是 Toast 自己的值,不開成 token(拿掉 Toast 它就沒有意義;判準 → `../../tokens/token-system.spec.md`「判斷流程(新增或檢查一個值時,照順序問三題)」)。

## Inspector 形態特例 / 為何無 SizeMatrix

- **Inspector(函式觸發形態)**:Toast 透過 `toast()` **函式觸發**,不是 JSX 元件——anatomy `Inspector` story 以 Controls 編 ToastOptions + 觸發按鈕即時跳出對應通知,取代典型 JSX prop 面板;ToastOptions schema 另完整列於 `Overview` 表格。
- **無 SizeMatrix**:沒有 `size`;寬度見「寬度(元件級常數)」,字級與內距固定(`../Notice/notice.spec.md`)。

對應 anatomy story:`Overview`(含三層容器,解 shadow 陰影 bug) + `Inspector` + `ColorMatrix`(Variant × Theme 策略) + `StateBehavior`(dismiss / stacking / pause / swipe) + `Accessibility`。

---

## 元件封裝慣例例外說明(稽核第 9 維)

Toast 的 public API 是 `toast()` 函式(imperative 觸發)+ `<Toaster />` Provider(app-level,置於 main.tsx 一次)。**兩者皆非 DS 元件結構慣例(「forwardRef + ...props + asChild」,`ds-canonical/rules/ui-development.md`「結構」/ 稽核第 9 維)的形狀**([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/%28root%29/tailwind-v4.mdx#L13)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sonner.tsx#L13)):

- `toast(...)` 是 imperative API(sonner 負責 queue / stack / animation / auto-dismiss),consumer 不需持有 DOM ref
- `<Toaster />` 是 Provider(sonner 內部管理 viewport container),consumer 在 app root 放一次,無 consumer-facing DOM operation

**sonner 已實作 stack / viewport 內部**(Toaster 就地渲染外層 `<section aria-live="polite">` viewport region,以 CSS `position: fixed` 覆蓋 viewport——非 portal,sonner 不用 `createPortal`)。多則同時觸發時 sonner 不是 queue 到 DOM 外,而是全部渲染進 DOM、預設只顯示最近 3 則(`visibleToasts=3`)、超出項以 `data-visible=false` 隱藏堆疊。DS 另渲染的 polite / assertive announcer 是 Sonner section 的 siblings，不加視覺 wrapper、不影響 geometry。

**app-level-one 是強制合約**：每個 application root 只能 mount 一個 `<Toaster />`。Sonner 使用 module-global toast store，DS announcer 也是 module-global event stream；同一 app 掛多個 Toaster 會讓每個 instance 都渲染同一批視覺 toast、也同時訂閱同一訊息，導致重複視覺與重複播報。DS 不假裝支援 multi-Toaster；各頁 / feature 不另掛，共用 app-shell 那一個。Storybook 每個獨立 story root 各掛一個不違反此合約。

需要用程式收掉某一則時:`toast()` 回傳 id,用 sonner 的 `toast.dismiss(id)`。**不用 `toast.promise`**:它不經 DS 的外觀與播報(`Toaster` 開了 `unstyled`),出來沒有樣式、讀屏也不分級。

---

## 邊界案例

- **Disabled(action button)**:Toast 本身為 ephemeral notification 無 disabled state(自動消失,不需禁用);操作鈕(`action`)只收文字與點擊,不能停用、不能換成別的元素;按下就關。
- **Loading**:沒有載入型 Toast。進行中放在觸發的那顆鈕(`loading`)或那一塊,完成 / 失敗後再 `toast()`。
- **Empty**:`toast()` 必傳 title(API contract);無 title-empty 場景。
- **長標題**:標題單行、放不下就截斷(`../Notice/notice.spec.md`);360 寬扣掉操作鈕後很短,長內容放說明。
- **長的被短的蓋住**:疊著的時候,後面那幾則不高過最前面那則,只露上面那一點階梯;滑鼠移上去或 ⌥T 展開後整則看得到。閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-stack(字型跟頁面同一套也在這一列)。
- **Icon-only**:`neutral`(預設)variant 不渲 status icon,layout 收斂為 `[title + description?]  [action?]  [dismiss X?]`。
- **Dark mode / density**:走 Notice / Sonner 內部策略(見「Variant × Theme 策略」段),寬度不隨 density 變。

---

## 相關

- `../Notice/notice.spec.md` — Toast 消費的 layout primitive（與 Alert 共用）
- `../Alert/alert.spec.md` — 持久性通知（同一套視覺策略）
- `../Dialog/dialog.spec.md` — 需要阻斷或確認的通知改用 Dialog
- `../AgentPanel/agent-panel.spec.md` — Toast 不為代理面板讓位(見「落點」)
- `../AgentPanel/agent-panel-fab.spec.md` — Toast 不為入口鈕讓位(見「落點」)
- `../../tokens/elevation/elevation.spec.md` — 疊放順序(層級表;見「層級」)
- [sonner](https://sonner.emilkowal.ski/) — 浮動管理 library
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/toast.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `alert.spec.md`
- `coachmark.spec.md`
- `dialog.spec.md`
- `notice.spec.md`
- `sheet.spec.md`
