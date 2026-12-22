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

Toast 是**短暫的浮動通知，自動消失**。用於操作結果回饋（成功 / 失敗 / 警告）。不阻斷使用者操作。

**實作基礎**：基於 sonner（浮動管理）+ 消費 Notice primitive（layout + icon + theme 策略，與 Alert 共用）。

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 2（List item layout）** 消費者。結構繼承其「List item layout」章節的 reading-mode 規格；Toast 透過 Notice 繼承 Family 2 結構。

---

## 何時用

- **操作結果短暫回饋**：儲存成功、訊息已送出、已複製到剪貼簿、刪除失敗
- **背景非同步動作完成**：檔案上傳完成、資料同步完成、通知已寄出
- **需要「復原」按鈕的操作**：刪除後 10 秒內可 Undo（sonner action 模式；含 `action` 的 toast 預設 `duration` = 10000ms，見「API」段）
- **非關鍵資訊**：訊息即使使用者沒看到也不影響流程
- **需要處理的通知(核准 / 回覆)的入口**:Toast 只當入口 —— 標題寫誰請你做什麼,唯一的 `action` 用「查看」帶到處理的地方(核准頁、對話串);待處理的項目本身由產品放在常駐位置(通知清單 + 鈴鐺數字,`../Badge/badge.spec.md`「具體場景對照（從 low 起跳順序）」表「通知中心 bell icon 的數字」那一列)。不在 Toast 上直接放「核准」「回覆」,也不把 `duration` 拉長讓它留著等人處理(理由見「禁止事項」下的「為什麼 Toast 不能是唯一的路」)。由來:user 2026-11-26 第六輪決策卡 C17 選「A:用現有 Toast 當入口,待處理項目放常駐位置(不改元件)」(選項文字由 AI 撰寫,user 沒有另附意見)。

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 關鍵錯誤或警告（使用者必須看到）| `Alert` + `Dialog` | Toast 不能是使用者看到它的唯一途徑:沒看到就錯過,後面再來 3 則也會把它藏起來(見「禁止事項」下的「為什麼 Toast 不能是唯一的路」);要一直看得到用 Alert,要擋下來確認用 Dialog |
| 欄位級驗證錯誤 | Field error message | Toast 是頁面級，欄位錯誤靠在欄位下方 |
| 需要使用者確認的訊息（「是否繼續？」）| `Dialog` | 確認要擋下流程、等使用者回答,Toast 不阻斷;確認也不能只放在一則 Toast 上(見「禁止事項」下的「為什麼 Toast 不能是唯一的路」) |
| 持久性系統狀態（方案過期、帳戶未驗證）| `Alert` | Toast 短暫，狀態需要 persistent |

---

## 與 Alert 的分界

**Alert 是 canonical owner**——完整多維度比較詳見 `../Alert/alert.spec.md`「與 Toast / Notice 的分界」。

簡述：**Toast** = 短暫浮動自動消失（操作回饋）；**Alert** = 持續顯示需 acknowledge（系統狀態）。判斷法「訊息重要到需要 acknowledge 嗎」在 Alert spec。

---

## 禁止事項

- ❌ **不用 Toast 做 critical confirmation**:確認要擋下流程、等使用者回答,Toast 不阻斷,也不能是唯一的路(見下方「為什麼 Toast 不能是唯一的路」)——關鍵訊息改用 Alert 或 Dialog
- ❌ **不用 Toast 取代 error validation**：欄位錯誤訊息要貼近發生位置（FieldError），Toast 定位遠離錯誤欄位,使用者難對應到錯誤來源
- ❌ **不同時彈 > 3 個 Toast**：同時多則 Toast 視覺雜訊重且無法閱讀，sonner 預設只顯示最近 3 則（`visibleToasts=3`），超出的仍在 DOM 內但以 `data-visible=false` 隱藏堆疊（非 queue 到 DOM 外或延後建立）；應用層若批量觸發 toast,整理成單一 Toast with list 或改用 Alert
- ❌ **Toast 的按鈕不能是唯一的路**:action 按鈕只放非必要後手(不按也不影響流程、Toast 消失後頁面上或產品的常駐位置找得到同一條路):復原、重試、查看;字要短、一個動詞——強制 CTA（付款、確認刪除）用 Dialog;需要處理的通知(核准 / 回覆)只用「查看」當入口(見「何時用」)

### 為什麼 Toast 不能是唯一的路

**規則**:Toast 上的訊息與按鈕都不能是使用者做到那件事的唯一途徑 —— 錯過這則 Toast,頁面上或產品的常駐位置(通知清單)仍找得到同一條路。上方「何時用」的「需要處理的通知(核准 / 回覆)的入口」、「何時不用」的「關鍵錯誤或警告」與「需要使用者確認的訊息」兩列、「禁止事項」第 1 條與第 4 條都以本段為依據。

**理由**:

1. **三家原文都這樣規定**(2026-11-26 查證,一手原文):
   - Polaris:「Only include an action in toast if the same action is available elsewhere on the page.」(「Toast with action」段,https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/internal-only/toast.mdx#L108)
   - Carbon:「Because toast notifications can dismiss automatically, users should be able to access them elsewhere after the toast notification disappears if they need more time to read the notification or who want to refer to it later.」(「Dismissal」段,https://github.com/carbon-design-system/carbon-website/blob/39aa62021577d066eb45a19da08548b8a2f701f0/src/pages/components/notification/usage.mdx#L340-L348);可操作的通知只准一個動作,而且「this action frequently takes users to a flow or page related to the message where they can resolve the notification」,並建議「Consider using a notification center where a user can revisit and act on past notifications.」(「Actionable」段,同檔 https://github.com/carbon-design-system/carbon-website/blob/39aa62021577d066eb45a19da08548b8a2f701f0/src/pages/components/notification/usage.mdx#L350-L360)
   - Material 第一版指引:「Snackbars automatically time out from the screen. For usability reasons, snackbars should not contain the only way to access a core use case. They should not be persistent or be stacked, as they are above other elements on screen.」;確認類:「If the action described in the snackbar is important enough to block the use of the screen, it should be a dialog.」(https://m1.material.io/components/snackbars-toasts.html)
2. **疊放上限會把等人處理的那則藏起來**:sonner 只顯示最近 3 則 —— sonner 2.0.7 `const VISIBLE_TOASTS_AMOUNT = 3;`、`const isVisible = index + 1 <= visibleToasts;`,看不到的那幾則樣式是 `[data-sonner-toast][data-visible=false]{opacity:0;pointer-events:none}`,跟清單有沒有展開無關,滑鼠移上去展開也看不到、點不到(https://cdn.jsdelivr.net/npm/sonner@2.0.7/dist/index.mjs)。DS 的 `<Toaster>` 沒傳 `visibleToasts`,`ToasterProps` 也不開放這個參數(`toast.tsx` `ToasterProps`)。所以就算把一則 Toast 開成不消失,後面再來 3 則「已儲存」,它就從畫面上不見了(同一個上限見「禁止事項」第 3 條)。
3. **一直停著會削弱「不避讓」那個決定的一條理由**:user 定 Toast 不為任何東西避讓〔UD-H31〕。user 自己的理由「而且又不是關不掉toast」(「落點」由來的 user 原話)不受影響 —— 不消失的 Toast 一樣有 × 可以關。受影響的只有本檔「落點」理由 1(AI 撰寫)「Toast 本來就讓得開:可關、會自己消失、滑過暫停」裡的「會自己消失」這一項,以及跟著它的「被蓋住的東西只會被擋一下(4 / 10 秒)」:一則不消失、等人處理的 Toast 不會自己讓開,會一直蓋在代理面板的輸入框這類東西上,直到使用者按 × 關掉。「可關」仍然成立,所以是削弱那條理由,不是推翻「不避讓」這個決定。等人處理的事因此不靠拉長 `duration` 讓 Toast 留著,而是放進產品的常駐位置。

**規則來源(2026-11-26 更正)**:

- 「禁止事項」第 4 條的原句「不把需要 user action 的內容放 Toast」由 21e26c4e(2026-04-18)寫入,原句沒有寫理由,只限定 `action 按鈕僅限「復原 / Undo」這類非必要後手`;設計原則頁「持續時間選擇」禁止 `duration=Infinity` 那條由 01a775ff(2026-04-18)寫入,當時的理由是「Toast 長時間停留會堆積,而且使用者注意力已轉移」。兩者都是 AI 推導(兩個 commit 都有 AI 共同作者註記),沒有 user 原話;現在兩條的依據改為上面三條。
- 「Toast 會自動消失」這個理由原本寫在:「何時不用」的「關鍵錯誤或警告」與「需要使用者確認的訊息」兩列(d32f806c,2026-04-18)、「禁止事項」第 1 條(21e26c4e)、設計原則頁「使用指引」的兩張「何時不用」卡片(「關鍵錯誤 / 警告」「需要使用者確認的動作」,01a775ff),同樣是 AI 撰寫。它是循環論證:`duration` 型別上收得下 `Infinity`,sonner 遇到 `Infinity` 就不倒數(同上 sonner 2.0.7 `toast.duration === Infinity`),把倒數關掉這個理由就不存在了。2026-11-26 這幾處的理由都改成本段的「不能是唯一的路」。
- user 相關的原話是 D10 乙「d10我就是要可以查看，為何不能查看？？有不合規？？」(8eb473c7,2026-11-06 寫入),它把「查看」加進允許清單;「禁止事項」第 4 條括號裡的判準(8eb473c7 的原句「不按也不影響流程、Toast 消失後頁面上找得到同一條路」)是 AI 寫的字,現在由理由 1 的三家原文支持,2026-11-26 依 C17 補上「或產品的常駐位置」。
- Toast 規則裡由 user 決定的:有 `action` 預設 10 秒(「API」`duration`,2026-07-05 D4)、落點不避讓(「落點」〔UD-H31〕),以及 2026-11-26 C17 的「需要處理的通知(核准 / 回覆)的入口」(見「何時用」)。

---

## A11y 預設

- **預設**（success / info / neutral）：`Toaster` 的 stable sibling `role="status"` + `aria-live="polite"` 在 screen reader 空閒時讀出，不中斷使用者。
- **error / warning 升級**：另一個 stable sibling `role="alert"` + `aria-live="assertive"` 立即播報。severity 完全由 `variant` 路由，沒有 per-instance 降級開關。
- **DS 自帶完整 announcer**：consumer 只需在 app root 掛一次 `<Toaster />`，不必、也不應另建 live region。`Toaster` 就地渲染三個 DOM siblings：Sonner 視覺 `<section aria-live="polite">`、DS polite region、DS assertive region；後兩者不在 Sonner section 內。
- **視覺 Toast 不是 live region**：Sonner 2.0.7 在 `dist/index.mjs` 寫死 viewport `<section aria-live="polite" aria-relevant="additions text" aria-atomic="false">`，`Toaster` props 沒有對應 override；每則 visual toast 則是 `tabIndex=0` 的 `<li data-sonner-toast>`，custom JSX 放在其內。DS 因此把 custom visual root 設為 `role="group" aria-live="off"`，將其從 Sonner 父層 polite 變更播報中切出，避免重複播報或 warning / error 被父層降成 polite。`aria-live` 是 inherited ARIA state，明確 `off` 是對父層的局部 override，且不會從 accessibility tree 隱藏內容。
- **不用 `aria-hidden` 隱藏視覺 Toast**：Sonner `<li>` 仍可由 ⌥T / Alt+T hotkey 聚焦，group 內的標題、描述、action 和 dismiss 仍可被閱讀與操作。含互動子元素的 toast 不可包在 `aria-hidden` 中。
- **標題與描述接成一句播報**:有描述時,朗讀區的字 = 標題 + 接字 + 描述;接字預設全形句號「。」,可經 I18nProvider `toast.announcementSeparator` 換(英文產品例:句點加空白;`<Toaster>` 要在 I18nProvider 裡)。
- **連續相同訊息仍會播報**：`toast()` 每次呼叫都產生單調遞增 sequence，announcer 會 replace live region 的 text node；即使文案完全相同也有可觀察的 child-list mutation，不會因 React 相同 string 而被略過。
- **SSR-safe**：module scope 只保留 listener / sequence，render 期間不讀 `window` / `document`；DOM text-node 更新只在 client `useEffect` 訂閱後執行。`Toaster` 尚未 mount 前呼叫 `toast()` 不會製造 server-side DOM side effect，app-level 合約仍是先在 root 安裝單一 `Toaster`。
- **焦點交接:離開 Toast 時,焦點去使用者要去的地方**(2026-12-22,產品端回報;DS 其他浮層早有的規則「焦點已經被別的東西接走就不搶」`../../lib/overlay-focus-return.ts`,Toast 補齊):sonner 2.0.8 的清單在焦點離開時一律搬回進清單之前的元素(`dist/index.mjs` 清單的 `onBlur`,沒有參數可關),所以 DS 在別人要拿焦點之前先請它還回去(`../../lib/toast-focus.ts` `handBackToastFocus`)——(1) 按 `action` 或 ×:先把焦點還給進 Toast 之前的元素,再執行動作。動作開對話框 → 焦點留在對話框裡、關閉後回到觸發 Toast 的地方;動作把焦點交給某一欄 → 停在那一欄;收掉其中一則而還有別則 → 焦點在頁面上,不掉到 `body`。(2) 點過 Toast 再點頁面別處 → 第一下就到位。(3) 焦點在 Toast 裡時用快捷鍵開對話框 → 同 (1)。改動前三種都被搬回去:並存對話框當場關掉、一般對話框的焦點停在遮罩底下。閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-action / -leave / -shortcut
- **modal 開著時鍵盤也到得了 Toast**(2026-12-22 修正;「層級」段「畫在上面就操作得到」原本只做到指標):modal(Dialog、Sheet、FileViewer)開著時按 ⌥T / Alt+T,焦點進 Toast、`Tab` 走到 `action` 與 ×,離開後回對話框裡原本那一格。改動前對話框的焦點鎖當場把焦點搬回去,對話框裡跳出的「復原」鍵盤按不到。這時按 `Esc` 只離開 Toast(同一下 sonner 收合展開的清單),對話框留著,再按一下才關;不擋背景的對話框(並存、`modal={false}`)也一樣(user 2026-12-22 拍板)—— `Esc` 一次只關最內層(`ds-canonical/references/keyboard-model-canonical.md`)。指標點 Toast 不變:焦點留在對話框。世界級同 React Aria 的 Toast 區「allows focus even outside a containing focus scope」([useToastRegion.ts#L208-L214](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/toast/useToastRegion.ts#L208-L214))。實作 `../../lib/toast-focus.ts` `letKeyboardReachToastOverModal`;閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-modal-key / F-toast-modal-esc
- **action 與關閉鈕之間的分隔線**（2026-08-06 補；原本未定義）：由 Notice 基座自動放，與 Alert 完全一致——兩者共用同一個 suffix 容器與同一顆 X（`notice.tsx`）。語意 SSOT → `patterns/action-bar/action-bar.spec.md` 第五節理由 3（誤觸保護）：有 `action` 時加，只有 X 時不加。**不因 action 的 variant（tertiary 有框 / text 無框）而改變**——結構相同就該行為相同
- **通知清單的名稱**:sonner 的 `<section>` 地標名稱由 `<Toaster containerAriaLabel>` 決定,DS 預設「通知」(sonner 在後面接跳進清單的快捷鍵,讀成「通知 alt+T」);DS 預設文案 = 中文(`../../lib/i18n/README.md`「Fallback chain」3),consumer 要別的語言就傳這個 prop,或經 I18nProvider `toast.containerAriaLabel`(0.1.0-beta.158 起;prop 勝過 I18nProvider)。(本條與上條的修前狀態 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
- **關閉按鈕**：畫面上可見的 X 關閉鈕由 Notice 渲染（`<Button dismiss aria-label="關閉通知">`，見 `../Notice/notice.tsx`），已自帶 `aria-label`，不是 sonner 內建 close 鈕（本 DS 用 `sonner.custom` + `unstyled`，未開 `closeButton`）。若 consumer 自訂 `action`，務必為自訂互動元素提供 `aria-label`。
- **自動關閉計時器與鍵盤暫停路徑**（2026-07-05 D4）：sonner 計時器只在滑鼠 hover / pointer 按住 / 分頁切離時暫停——**Tab 鍵盤焦點進入 toast 不暫停倒數**（sonner 2.x 行為，`expanded / interacting` 只由 mouse / pointer 事件設定）。鍵盤替代路徑是 sonner 內建 hotkey **⌥T（Option+T / Alt+T）**：焦點跳入 toast 區域並展開 stack（`expanded=true`）→ 倒數暫停，焦點離開後恢復。為給鍵盤使用者足夠反應時間，含 `action` 的 toast 預設 `duration` 加長為 10000ms（見「API」段；WCAG 2.2.1 Timing Adjustable）。

---

## Container 架構

三層結構（所有 variant 統一）：

1. **Shadow wrapper**：`rounded-lg`（8px）+ `elevation-200`（浮層陰影）。永遠在頁面 theme 解析。
2. **Bg layer**：`bg-{color}`。有色相 variant 在頁面 theme 解析。
3. **Theme layer**：`data-theme` + `text-foreground`。content token 在此 re-resolve。

### 為什麼分三層

陰影 token（`--elevation-200`）在 dark mode = 25% black（`--black-a25`），light mode = 4% black（`--black-a04`）。如果陰影跟 `data-theme="dark"` 在同一層，light 頁面上的 dark toast 會有過重的 dark 陰影。分開讓陰影永遠用頁面 theme 的輕陰影。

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

Toast 由系統從視窗角落冒出(預設右下,見「落點」),不在使用者正在看的地方,位置解決不了「注意到」,只能靠顏色 → 跟頁面反差最大 = 反色:淺色頁是內層深色主題的 `--surface-raised`(≈ #1F1F1F,對白 16.5:1),深色頁換成淺色主題的白底(對深色 canvas #0A0A0A 19.8:1)。Tooltip 是使用者自己滑過或聚焦叫出來、就在眼前,位置已經負責「注意到」,顏色只要跟背後內容分得開、不刺眼,所以兩種主題都固定深色。兩邊的分工、數字與世界級對照只寫在 `../Tooltip/tooltip.spec.md`「底色:兩種主題都固定深色」(AI 建議、user 採納,原話「照你建議」,2026-12-15;BL-577),本段不重述。info / warning / error 三個有色變體不在這條分工裡,照上表。

## API

```tsx
toast({
  variant: 'success',
  title: '操作成功',
  description: '變更已儲存至伺服器',
  action: { label: '復原', onClick: handleUndo },
})
```

- `variant`（選填）：預設 `neutral`（無圖示）；`success` 加綠勾，`info` / `warning` / `error` 換底色和圖示，各自什麼時候用見檔頭 `variants`。「做完了」的回饋（儲存、送出、建立）要不要加綠勾由消費者決定 —— user 2026-11-26 提案原話「我覺得目前可以由消費者決定？預設無圖示，若要加可由消費者自行加？如何？」，同日畫面確認第一批選『A:規格寫明「預設無圖示，要綠勾由消費者自己加」，範例不動』。DS 範例裡儲存類用 `success` 的，就是「自己選擇加綠勾」的示範。
- `title`（必填）：主要訊息
- `description`（選填）：補充說明，自然換行
- `action`（選填）：tertiary xs 按鈕
- `duration`（選填）：自動關閉時間；預設依 `action` 而定——有 `action` → **10000ms**（鍵盤焦點不暫停 sonner 倒數，10 秒給鍵盤使用者足夠時間按到「復原 / 重試」，見「A11y 預設」段；2026-07-05 deep-audit D4 拍板題記為定案、查無 user 原話 —— 2026-12-06 knowledge-prune 改標 AI 推導，對齊 Polaris toast with action ≥10s(https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Frame/components/Toast/Toast.tsx#L17-L19、#L72-L76)/ Carbon actionable notification 預設 persistent(`ActionableNotification` 沒有 timeout,https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Notification/Notification.tsx#L929)），無 `action` → **4000ms**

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
3. **世界級的做法就是不避讓**(2026-10-13 查證):
   - VS Code:Toast 以整個工作台為準(`.monaco-workbench > .notifications-toasts { position: absolute; right: 3px; bottom: 25px }`,https://github.com/microsoft/vscode/blob/7e092ca6c3cdaccb5e6bcabd0def62a8a84b6b37/src/vs/workbench/browser/parts/notifications/media/notificationsToasts.css#L6-L10),計算空間只扣狀態列與標題列(`notificationsToasts.ts#L645`、`#L649`),不扣側欄 —— Chat 在右側欄時,Toast 疊在 Chat 上。
   - Atlassian Flag:「Flags appear at the bottom left of the screen and overlay any content.」(https://atlassian.design/components/flag/usage)
   - Carbon:「Toast notifications cover content on the screen so they should always be easily dismissed.」(https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/notification/usage.mdx,Dismissal 段)
   - Ant Design notification:`bottom` 是「Distance from the bottom of the viewport」、`top` 是「Distance from the top of the viewport」,預設都是 24(https://github.com/ant-design/ant-design/blob/5a102fe28abc8624eb27c5e1365cdbb0a4dead73/components/notification/index.en-US.md)
   - Fluent 2:「Toasts should always appear in a consistent location within your app, where they are least likely to block the main content.」(https://fluent2.microsoft.design/components/web/react/core/toast/usage)
   - Sonner(本 DS 用的套件):`[data-sonner-toaster] { position: fixed }`,邊距固定(https://github.com/emilkowalski/sonner/blob/8e4662b39255120b62138312058f5d77c0139a5e/src/styles.css#L27-L28)。
   - 實測(一手原始碼):會讓位的只有三家,讓的都是畫面框架的一部分,用的是固定的高度或距離:Material(Android / Compose)把 Snackbar 墊到 FAB / 底部導覽上方(`setAnchorView`,https://github.com/material-components/material-components-android/blob/60ff09436d5d477a4b9d02940f31eb01e1250620/docs/components/Snackbar.md);Polaris 墊到自家底部全域橫條上方(`.ToastManager { position: fixed; … bottom: var(--pc-frame-global-ribbon-height) }`,https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Frame/components/ToastManager/ToastManager.module.css#L15-L26);Atlassian 預設仍為舊版左側導覽列固定留 80px,原始碼自己寫「The 80px left offset was a legacy artefact from the old left-rail nav sidebar.」,正以功能旗標改成與下緣相同的 48px(https://cdn.jsdelivr.net/npm/@atlaskit/flag@19.0.1/dist/es2019/flag-group.js)。查到的系統裡,沒有一家讓 Toast 跟著可開關、可拖寬的側邊面板或聊天窗挪動。user 的選擇見上方「規則」那一句(入口鈕也包含在內)。

**不採用**:讓 Toast 跟著代理面板或入口鈕挪位(2026-10-13 曾合入、同日撤回 —— 依據出自已作廢的代理面板草案,不是現行規格,元件建好後 user 也從未確認過)。要讓 Toast 為任何東西讓位,先改本節並經 user 決定。

**Storybook docs 頁**:每則 story 的外框有 transform,`position: fixed` 的包含塊變成那個外框,Toast 落在外框的角落。這是 Storybook 展示框造成的,不是 DS 行為;一般 app 的包含塊就是視窗。

閘:`scripts/gates/browser/toast-viewport-placement-invariant.mjs`(真建置:沒有代理 / 代理並排 / 代理浮層 / 入口鈕在家 / 貼邊 / 頁面捲動 / docs 頁,Toast 離包含塊右、下兩邊都 = sonner 預設邊距;靜態:DS 原始碼沒有任何地方傳 Toast 落點參數、改寫 sonner 落點或量元件位置來推 Toast;`--selftest` 注入「跟著面板與入口鈕挪位」的舊做法,必紅)。

## 層級

Toast 在所有 modal 與浮層(Dialog、Sheet、FileViewer、Popover、DropdownMenu、HoverCard,`z-50`)與 AI agent 浮層之上,在 Tooltip 之下;拖曳影像也在它上面(2026-12-20 起經 `../../lib/drag-overlay-portal.tsx` portal 到 `body`,拖曳元件放在 modal / 浮層裡也成立;BL-023 修前就地渲染,放進 modal / 浮層裡就被那一層封頂、在 Toast 之下):`<Toaster>` 以 `!z-[60]` 蓋掉 sonner 內建的 `999999999`(sonner 的樣式不在 cascade layer 裡,要 important 才蓋得過)。層級表、逐對裁示(含「所有提示都蓋在 Toast 上面」= AI 建議、user 2026-10-13 採納,原話「確保符合世界級的設計且符合我們一致的設計語言與規範就照你建議做並自行驗證到完美無瑕」)與世界級對照 → `../../tokens/elevation/elevation.spec.md`「疊放順序」。

層級只管「誰畫在上面」,不動落點:入口鈕在家時 Toast 照上方「落點」疊在入口鈕上(不避讓);入口鈕的提示「問我或推走我」(鍵盤聚焦入口鈕,或指標指到入口鈕露在 Toast 外的那一小塊時打開)與 Toast 重疊時,提示在上、整塊看得到。閘:`scripts/gates/browser/layer-order-invariant.mjs`(A 入口鈕的提示、B Dialog 裡的提示蓋在 Toast 上;C Toast 蓋在一般 Dialog 與 AI agent 浮層上)。

**畫在上面就操作得到**(2026-12-16 修正,BL-481):modal(Dialog、Sheet、FileViewer)開著時 Toast 照常可點(action、右上 ×)、指標滑過暫停倒數,點它不算點外面、不關 modal;遮罩底下的照舊點不到。改動前 Radix 把整頁設成點不到,Toast 畫在最上層卻跟著點不到、點它還穿到遮罩把 modal 關掉 = 程式與本節「Toast 在所有 modal 與浮層之上」的意思不一致。出處 user 2026-12-16 原話「那 toast 不是應該要可以正常被點擊嗎？？」;規則、世界級與 `portalContainer` 舞台的例外 → `../../tokens/elevation/elevation.spec.md`「疊放順序」的「畫在遮罩上面的就能操作」。閘:`scripts/gates/browser/layer-order-invariant.mjs` C3。 鍵盤那一半(⌥T 進得了 Toast)→ 上方「A11y 預設」。

**沒有遮罩的那幾種同一條**(2026-12-22 補,產品端回報;同一條規則的漏網之處,不是新規則):並存的 Dialog / FileViewer(`persistentElements`)與 `modal={false}` 的 Dialog / Sheet 開著時,點 Toast、焦點進到 Toast 都不算點外面、不關它們。改動前只有 modal 那半做到:Radix 的非 modal 內容把「按在外面」與「焦點在外面」都當成關閉訊號,點一下 Toast 的 × 詳情就關了。點外面就收起的輕量浮層(Popover、選單、下拉)不在這條裡,點 Toast 照舊收起。實作 `../../lib/toast-focus.ts` `withToastInteraction`;閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-outside。

## 寬度（元件級常數）

Toast 使用單一元件級寬度，以維持穩定的訊息行長與頁面遮蔽上限；canonical 數值與 utility 由 `toast.tsx` 擁有，調整時連同對應 story baseline 驗證。

對照世界級：Material Snackbar 最小 344px、最大 672px(https://github.com/material-components/material-components-web/blob/6ceadb81df508ac08ab007c52c4d3dc1d811cc15/packages/mdc-snackbar/_snackbar-theme.scss#L60-L61)、Sonner default toast 固定寬度——**單一元件的 canonical 寬度屬於該元件自己的 design spec，不抽為跨元件 token**。Token 系統只管共享值（如 `--field-height-*`、`--layout-space-*`）；單一元件獨有的結構常數留在 component code + 本 spec。

## Inspector 形態特例 / 為何無 SizeMatrix

- **Inspector(函式觸發形態)**:Toast 透過 `toast()` **函式觸發**,不是 JSX 元件——anatomy `Inspector` story 以 Controls 編 ToastOptions + 觸發按鈕即時跳出對應通知,取代典型 JSX prop 面板;ToastOptions schema 另完整列於 `Overview` 表格。
- **無 SizeMatrix**:Toast 固定寬度 **360px**(見本 spec「寬度(元件級常數)」段),單一 canonical width 跨 variant 不變——參考 Sonner default(Material Snackbar 是 344–672px 的彈性寬,https://github.com/material-components/material-components-web/blob/6ceadb81df508ac08ab007c52c4d3dc1d811cc15/packages/mdc-snackbar/_snackbar-theme.scss#L60-L61,本 DS 不跟)。無 sm/md/lg size prop,也不隨 density 變(浮層是獨立視覺語境)。

對應 anatomy story:`Overview` + `Inspector` + 元件特有 `ContainerArchitecture`(三層結構解 shadow 陰影 bug) + `ColorMatrix`(Variant × Theme 策略) + `StateBehavior`(dismiss / stacking / pause / swipe) + `Accessibility`。

---

## 元件封裝慣例例外說明(稽核第 9 維)

Toast 的 public API 是 `toast()` 函式(imperative 觸發)+ `<Toaster />` Provider(app-level,置於 main.tsx 一次)。**兩者皆非 DS 元件結構慣例(「forwardRef + ...props + asChild」,`ds-canonical/rules/ui-development.md`「結構」/ 稽核第 9 維)的形狀**([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/%28root%29/tailwind-v4.mdx#L13)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sonner.tsx#L13)):

- `toast(...)` 是 imperative API(sonner 負責 queue / stack / animation / auto-dismiss),consumer 不需持有 DOM ref
- `<Toaster />` 是 Provider(sonner 內部管理 viewport container),consumer 在 app root 放一次,無 consumer-facing DOM operation

**sonner 已實作 stack / viewport 內部**(Toaster 就地渲染外層 `<section aria-live="polite">` viewport region,以 CSS `position: fixed` 覆蓋 viewport——非 portal,sonner 不用 `createPortal`)。多則同時觸發時 sonner 不是 queue 到 DOM 外,而是全部渲染進 DOM、預設只顯示最近 3 則(`visibleToasts=3`)、超出項以 `data-visible=false` 隱藏堆疊。DS 另渲染的 polite / assertive announcer 是 Sonner section 的 siblings，不加視覺 wrapper、不影響 geometry。

**app-level-one 是強制合約**：每個 application root 只能 mount 一個 `<Toaster />`。Sonner 使用 module-global toast store，DS announcer 也是 module-global event stream；同一 app 掛多個 Toaster 會讓每個 instance 都渲染同一批視覺 toast、也同時訂閱同一訊息，導致重複視覺與重複播報。DS 不假裝支援 multi-Toaster；各頁 / feature 不另掛，共用 app-shell 那一個。Storybook 每個獨立 story root 各掛一個不違反此合約。

若 consumer 需要程式化控制(`toast.dismiss(id)` / `toast.promise(...)`),使用 sonner 原生 API,Toast 元件層不重新暴露。

---

## 邊界案例

- **Disabled(action button)**:Toast 本身為 ephemeral notification 無 disabled state(自動消失,不需禁用);若 `toast()` 傳入 `action` button(sonner ToastOptions),該 button 在 async 動作中 consumer 可 disable,視覺繼承 Button SSOT(`text-fg-disabled` + `cursor-not-allowed`)。
- **Loading**:Sonner 提供 `toast.promise(promise, { loading, success, error })` API — loading 階段渲 spinner + `loadingText`,promise 成功 / 失敗自動切 success / error variant;本元件不需 wrap。
- **Empty**:`toast()` 必傳 title(API contract);無 title-empty 場景。
- **Icon-only**:`neutral`(預設)variant 不渲 status icon,layout 收斂為 `[title + description?]  [action?]  [dismiss X?]`。
- **Dark mode / density**:走 Notice / Sonner 內部策略(見「Variant × Theme 策略」段),固定寬度 360px 跨 density 不變。

---

## 相關

- `../Notice/notice.spec.md` — Toast 消費的 layout primitive（與 Alert 共用）
- `../Alert/alert.spec.md` — 持久性通知（同一套視覺策略）
- `../Dialog/dialog.spec.md` — 需要阻斷或確認的通知改用 Dialog
- `../AgentPanel/agent-panel.spec.md` — Toast 不為代理面板讓位(見「落點」)
- `../AgentPanel/agent-panel-fab.spec.md` — Toast 不為入口鈕讓位(見「落點」)
- `../../tokens/elevation/elevation.spec.md` — 疊放順序(層級表;見「層級」)
- [sonner](https://sonner.emilkowal.ski/) — 浮動管理 library

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel-fab.spec.md`
- `alert.spec.md`
- `coachmark.spec.md`
- `dialog.spec.md`
- `elevation.spec.md`
- `form-validation.spec.md`
- `notice.spec.md`
- `sheet.spec.md`
