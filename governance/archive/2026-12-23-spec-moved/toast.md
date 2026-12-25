# toast.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Toast/toast.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 「Toast 不能是唯一的路」的三家原文與規則來源(2026-11-26)

規則留在 `toast.spec.md`「為什麼 Toast 不能是唯一的路」。

   - Polaris:「Only include an action in toast if the same action is available elsewhere on the page.」(「Toast with action」段,https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/internal-only/toast.mdx#L108)

   - Carbon:「Because toast notifications can dismiss automatically, users should be able to access them elsewhere after the toast notification disappears if they need more time to read the notification or who want to refer to it later.」(「Dismissal」段,https://github.com/carbon-design-system/carbon-website/blob/39aa62021577d066eb45a19da08548b8a2f701f0/src/pages/components/notification/usage.mdx#L340-L348);可操作的通知只准一個動作,而且「this action frequently takes users to a flow or page related to the message where they can resolve the notification」,並建議「Consider using a notification center where a user can revisit and act on past notifications.」(「Actionable」段,同檔 https://github.com/carbon-design-system/carbon-website/blob/39aa62021577d066eb45a19da08548b8a2f701f0/src/pages/components/notification/usage.mdx#L350-L360)

   - Material 第一版指引:「Snackbars automatically time out from the screen. For usability reasons, snackbars should not contain the only way to access a core use case. They should not be persistent or be stacked, as they are above other elements on screen.」;確認類:「If the action described in the snackbar is important enough to block the use of the screen, it should be a dialog.」(https://m1.material.io/components/snackbars-toasts.html)

3. **一直停著會削弱「不避讓」那個決定的一條理由**:user 定 Toast 不為任何東西避讓〔UD-H31〕。user 自己的理由「而且又不是關不掉toast」(「落點」由來的 user 原話)不受影響 —— 不消失的 Toast 一樣有 × 可以關。受影響的只有toast.spec.md「落點」理由 1(AI 撰寫)「Toast 本來就讓得開:可關、會自己消失、滑過暫停」裡的「會自己消失」這一項,以及跟著它的「被蓋住的東西只會被擋一下(4 / 10 秒)」:一則不消失、等人處理的 Toast 不會自己讓開,會一直蓋在代理面板的輸入框這類東西上,直到使用者按 × 關掉。「可關」仍然成立,所以是削弱那條理由,不是推翻「不避讓」這個決定。等人處理的事因此不靠拉長 `duration` 讓 Toast 留著,而是放進產品的常駐位置。

**規則來源(2026-11-26 更正)**:

- 「禁止事項」第 4 條的原句「不把需要 user action 的內容放 Toast」由 21e26c4e(2026-04-18)寫入,原句沒有寫理由,只限定 `action 按鈕僅限「復原 / Undo」這類非必要後手`;設計原則頁當時的「持續時間選擇」禁止 `duration=Infinity` 那條由 01a775ff(2026-04-18)寫入,當時的理由是「Toast 長時間停留會堆積,而且使用者注意力已轉移」。兩者都是 AI 推導(兩個 commit 都有 AI 共同作者註記),沒有 user 原話;現在兩條的依據改為上面三條。
- 「Toast 會自動消失」這個理由原本寫在:「何時不用」的「關鍵錯誤或警告」與「需要使用者確認的訊息」兩列(d32f806c,2026-04-18)、「禁止事項」第 1 條(21e26c4e)、設計原則頁「使用指引」的兩張「何時不用」卡片(「關鍵錯誤 / 警告」「需要使用者確認的動作」,01a775ff),同樣是 AI 撰寫。它是循環論證:`duration` 型別上收得下 `Infinity`,sonner 遇到 `Infinity` 就不倒數(同上 sonner 2.0.7 `toast.duration === Infinity`),把倒數關掉這個理由就不存在了。2026-11-26 這幾處的理由都改成本段的「不能是唯一的路」。
- user 相關的原話是 D10 乙「d10我就是要可以查看，為何不能查看？？有不合規？？」(8eb473c7,2026-11-06 寫入),它把「查看」加進允許清單;「禁止事項」第 4 條括號裡的判準(8eb473c7 的原句「不按也不影響流程、Toast 消失後頁面上找得到同一條路」)是 AI 寫的字,現在由理由 1 的三家原文支持,2026-11-26 依 C17 補上「或產品的常駐位置」。
- Toast 規則裡由 user 決定的:落點不避讓(「落點」〔UD-H31〕),以及 2026-11-26 C17 的「需要處理的通知(核准 / 回覆)的入口」(見「何時用」)。

## 離開 Toast 的焦點、對話框裡鍵盤到不了 Toast(2026-12-22 修前)

規則留在 `toast.spec.md`「A11y 預設」。

(2026-12-22,產品端回報;DS 其他浮層早有的規則「焦點已經被別的東西接走就不搶」`packages/design-system/src/lib/overlay-focus-return.ts`,Toast 補齊)

改動前三種都被搬回去:並存對話框當場關掉、一般對話框的焦點停在遮罩底下。

(2026-12-22 修正;「層級」段「畫在上面就操作得到」原本只做到指標)

改動前對話框的焦點鎖當場把焦點搬回去,對話框裡跳出的「復原」鍵盤按不到。

## `duration` 10 秒的出處

規則留在 `toast.spec.md`「API」。

2026-07-05 deep-audit D4 拍板題記為定案、查無 user 原話 —— 2026-12-06 knowledge-prune 改標 AI 推導

## 不避讓:各家做法的完整對照(2026-10-13)

規則留在 `toast.spec.md`「落點(以整個視窗為準,不避讓)」。

3. **世界級的做法就是不避讓**(2026-10-13 查證):
   - VS Code:Toast 以整個工作台為準(`.monaco-workbench > .notifications-toasts { position: absolute; right: 3px; bottom: 25px }`,https://github.com/microsoft/vscode/blob/7e092ca6c3cdaccb5e6bcabd0def62a8a84b6b37/src/vs/workbench/browser/parts/notifications/media/notificationsToasts.css#L6-L10),計算空間只扣狀態列與標題列(`notificationsToasts.ts#L645`、`#L649`),不扣側欄 —— Chat 在右側欄時,Toast 疊在 Chat 上。
   - Atlassian Flag:「Flags appear at the bottom left of the screen and overlay any content.」(https://atlassian.design/components/flag/usage)
   - Carbon:「Toast notifications cover content on the screen so they should always be easily dismissed.」(https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/notification/usage.mdx,Dismissal 段)
   - Ant Design notification:`bottom` 是「Distance from the bottom of the viewport」、`top` 是「Distance from the top of the viewport」,預設都是 24(https://github.com/ant-design/ant-design/blob/5a102fe28abc8624eb27c5e1365cdbb0a4dead73/components/notification/index.en-US.md)
   - Fluent 2:「Toasts should always appear in a consistent location within your app, where they are least likely to block the main content.」(https://fluent2.microsoft.design/components/web/react/core/toast/usage)
   - Sonner(本 DS 用的套件):`[data-sonner-toaster] { position: fixed }`,邊距固定(https://github.com/emilkowalski/sonner/blob/8e4662b39255120b62138312058f5d77c0139a5e/src/styles.css#L27-L28)。
   - 實測(一手原始碼):會讓位的只有三家,讓的都是畫面框架的一部分,用的是固定的高度或距離:Material(Android / Compose)把 Snackbar 墊到 FAB / 底部導覽上方(`setAnchorView`,https://github.com/material-components/material-components-android/blob/60ff09436d5d477a4b9d02940f31eb01e1250620/docs/components/Snackbar.md);Polaris 墊到自家底部全域橫條上方(`.ToastManager { position: fixed; … bottom: var(--pc-frame-global-ribbon-height) }`,https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Frame/components/ToastManager/ToastManager.module.css#L15-L26);Atlassian 預設仍為舊版左側導覽列固定留 80px,原始碼自己寫「The 80px left offset was a legacy artefact from the old left-rail nav sidebar.」,正以功能旗標改成與下緣相同的 48px(https://cdn.jsdelivr.net/npm/@atlaskit/flag@19.0.1/dist/es2019/flag-group.js)。查到的系統裡,沒有一家讓 Toast 跟著可開關、可拖寬的側邊面板或聊天窗挪動。user 的選擇見上方「規則」那一句(入口鈕也包含在內)。

## 層級:拖影與 modal 開著時點不到 Toast(修前)

規則留在 `toast.spec.md`「層級」。

Toast 在所有 modal 與浮層(Dialog、Sheet、FileViewer、Popover、DropdownMenu、HoverCard,`z-50`)與 AI agent 浮層之上,在 Tooltip 之下;拖曳影像也在它上面(2026-12-20 起經 `packages/design-system/src/lib/drag-overlay-portal.tsx` portal 到 `body`,拖曳元件放在 modal / 浮層裡也成立;BL-023 修前就地渲染,放進 modal / 浮層裡就被那一層封頂、在 Toast 之下):`<Toaster>` 以 `!z-[60]` 蓋掉 sonner 內建的 `999999999`(sonner 的樣式不在 cascade layer 裡,要 important 才蓋得過)。層級表、逐對裁示(含「所有提示都蓋在 Toast 上面」= AI 建議、user 2026-10-13 採納,原話「確保符合世界級的設計且符合我們一致的設計語言與規範就照你建議做並自行驗證到完美無瑕」)與世界級對照 → `packages/design-system/src/tokens/elevation/elevation.spec.md`「疊放順序」。

改動前 Radix 把整頁設成點不到,Toast 畫在最上層卻跟著點不到、點它還穿到遮罩把 modal 關掉 = 程式與本節「Toast 在所有 modal 與浮層之上」的意思不一致。出處 user 2026-12-16 原話「那 toast 不是應該要可以正常被點擊嗎？？」

(2026-12-22 補,產品端回報;同一條規則的漏網之處,不是新規則)

改動前只有 modal 那半做到:Radix 的非 modal 內容把「按在外面」與「焦點在外面」都當成關閉訊號,點一下 Toast 的 × 詳情就關了。
