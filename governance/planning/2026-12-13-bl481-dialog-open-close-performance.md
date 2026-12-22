<!-- Authority/status: governance/planning/registry.json -->
# 對話框(Dialog)開關效能稽核:第一輪(2026-12-13)

> **協調者註(2026-12-13,0.1.0-beta.163)**:本檔是 BL-481 效能稽核子代理的報告原文,搬進 repo 留存(原檔與量測工具在會被清的 `/private/tmp`;工具與對標原始碼存檔另抄到 session 備份資料夾 `tmp/work-2026-11-25-backup/notes/b163/dialog-perf/`,trace 原檔 96MB 不抄)。數字都是 headless 量測(trace 時長、Event Timing 處理時間、LoAF),**不是每幀時間**;真瀏覽器 INP 驗收見待辦 BL-481。

- 範圍:Dialog 整條開關鏈,包括 overlay-surface、Portal、focus trap、scroll lock、aria-hidden / inert、動畫,以及共用同一條路的 Sheet / FileViewer。repo 裡**沒有 AlertDialog 元件**(沒有 `@radix-ui/react-alert-dialog`)。
- 依據:`packages/design-system/ds-canonical/skills/performance-audit/SKILL.md` 的 Phase 0–1–2–F。Phase 3(bundle)這一輪沒做,因為題目是開關成本;bundle 已有 `npm run check:bundle-size` 閘。
- 程式版本:repo `pkg/b163` 工作樹(`/private/tmp/claude-501/ds163`)。實裝套件版本:
  - `@radix-ui/react-dialog` 1.3.2(package.json 寫 `^1.1.15`)
  - react-remove-scroll 2.7.2、react-remove-scroll-bar 2.3.8
  - tw-animate-css 1.4.0、React 18.3.1
  - Chrome for Testing 147.0.7727.15(headless shell)
- repo 沒有改任何追蹤中的檔,也沒有 commit。量測工具放在 `/private/tmp/claude-501/ds163-work/dialog-perf/`。

---

## 結論

1. 在 2000 列(約 2.2 萬個元素)的重頁面上,DS Dialog 開啟時,點擊處理裡會做 **2 次整頁樣式重算**(每次約 48ms),裸 Radix 只做 1 次。點擊處理時間中位數:DS 117ms,裸 Radix 62ms;CPU 降速 4 倍時是 460ms 對 239ms。多出來的那一次,是 DS 在兩次「整頁失效」之間先讀了一次版面:讀的地方是 DialogTitle 的 TruncatedText 截斷量測,以及 DialogBody 的 ScrollArea 溢位量測。消融實驗已經證實這一點。
2. 那兩次整頁失效本身都是 Radix 內建的:一是 body `pointer-events:none`,二是寫在 body 上、會繼承的 CSS 變數。React Aria、MUI、Fluent 都不用這兩種寫法。
3. 所有用 tw-animate-css `animate-in/out` 的浮層,進出場動畫都**沒有交給 compositor 跑**。原因是 keyframes 裡有 `filter: blur(...)`,Chromium 因此回報 compositeFailed=4096,也就是「filter 可能移動像素」。拿掉 filter 之後變成 0。repo 裡沒有任何地方用 blur-in / blur-out。
4. 關閉時,DS 把一次整頁重算提前到 Esc 處理裡做(51ms 對 2ms),但整體樣式成本和裸 Radix 一樣(98ms 對 98ms)。另外,如果背景元件跟著 open state 一起重渲,開啟會再多 +29ms、關閉再多 +47ms。
5. 輕頁面上 DS 只比 Radix 多約 5ms,不構成問題。以上都是 headless 量測(量的是 trace 時長和事件處理時間,不是每幀時間)。**真瀏覽器的 INP 驗收還沒跑。**

---

## 我們的開關流程(file:line)

路徑前綴:`packages/design-system/src/` 簡寫為 `ds/`,`node_modules/` 簡寫為 `nm/`。「整頁」表示會讓整份文件都要重算樣式;「讀」表示會強制瀏覽器當下算好樣式或版面。

### 開啟(click 到第一次 paint)

下面的順序取自 trace 實際觀察到的順序。React 18 的 discrete event(click / keydown)裡,passive effect 會在同一個 task 內同步跑完,所以下面每一步都算在 INP 的處理時間裡。

| # | 做什麼 | 位置 | 成本性質(2000 列頁面實測) |
|---|---|---|---|
| 1 | Root 換成 open,Portal 掛到 body;Presence 決定掛載 | `ds/components/Dialog/dialog.tsx:55-61`(Root + 2 個 Context)、`:384-397`(DialogPortal);`nm/@radix-ui/react-dialog/dist/index.mjs:118`(Portal 由 Presence 控制,`forceMount \|\| open`)、`:171` | Portal 插入 60 個節點約 0.1ms(微量測) |
| 2 | Render DialogContent:class 字串、inline style 物件(每次 render 都是新物件) | `dialog.tsx:318-377`,inline style 在 `:358-364` | 小 |
| 3 | RemoveScrollBar 在 render 階段用 useMemo 量捲軸寬度 | `nm/react-remove-scroll-bar/dist/es2015/component.js:51` → `utils.js`(`getComputedStyle(body)`、`clientWidth`) | 讀;強制重算 0.5ms,範圍 4 個元素 |
| 4 | ref callback / layout effect:`setContentEl` 觸發再 render;description 登記用 useLayoutEffect 做 setState,再 render 一次 | `dialog.tsx:184`、`:310-315`;`ds/lib/overlay-description.ts:23-42` | 多 1–2 次 commit;輕頁面 DS 的 JS 總計 26ms,Radix 20ms |
| 5 | Presence 讀 `getComputedStyle` 取 animation-name | radix `presence.tsx` L175(見對標表) | 讀;1–4ms,範圍約 60 個元素 |
| 6 | 記下「開之前已經有 aria-hidden 的節點」:對**整份文件**做 querySelectorAll | `ds/lib/overlay-focus-return.ts:354` | 0.6ms(2000 個 `[aria-hidden]`;微量測) |
| 7 | **整頁失效 ①**:react-style-singleton 在 useEffect 插入 `<style>`,把 `--removed-body-scroll-bar-size` 寫在 `body[data-scroll-locked]`(會繼承給所有子孫),並在 body 加 lock attribute | `nm/react-style-singleton/dist/es2015/hook.js:15`;`nm/react-remove-scroll-bar/dist/es2015/component.js:20`、`:27-28`;掛載點 `nm/@radix-ui/react-dialog/dist/index.mjs:143-165`(DialogOverlayImpl 一律掛 RemoveScroll) | 整頁;單獨做一次約 47ms(微量測) |
| 8 | hideOthers:只對 body 底下、和 Content 同層的兄弟節點設 `aria-hidden` + `data-aria-hidden`;另外對 body 做一次 `[aria-live]` 查詢 | `nm/@radix-ui/react-dialog/dist/index.mjs:180-185`;`nm/@radix-ui/primitive/dist/index.mjs:100-187` | 實測 4 個節點,0ms;`[aria-live]` 查詢 0.2ms |
| 9 | **讀 ①(DS 加的)**:ScrollArea 在 useLayoutEffect 量 scrollHeight / clientHeight;TruncatedText 的 useTruncated 在 effect 裡同步 `check()`(讀 scrollWidth / clientWidth) | `dialog.tsx:483`(DialogBody = ScrollArea)、`ds/components/ScrollArea/scroll-area.tsx:104-121`;`dialog.tsx:510`(DialogTitle 包 TruncatedText)、`ds/patterns/element-anatomy/truncated-text.tsx:49-61`、`ds/hooks/use-truncated.ts:86-92` | **強制整頁重算約 48ms**(26,082 個元素;trace 堆疊 `defaultMeasure < check` 或 `measure`) |
| 10 | **整頁失效 ②**:DismissableLayer 設 `body.style.pointerEvents = 'none'`(會繼承);content 另設 `pointer-events:auto` | `nm/@radix-ui/react-dismissable-layer/dist/index.mjs:112-127`、`:150` | 整頁;單獨做一次約 44ms(微量測) |
| 11 | FocusScope 掛 document focusin / focusout 監聽,加上一個看 container 子樹的 MutationObserver;focus guards 在 body 頭尾各插一個 span | `nm/@radix-ui/react-focus-scope/dist/index.mjs:78-81`;`nm/@radix-ui/react-dialog/dist/index.mjs:267` | 小 |
| 12 | **讀 ②**:FocusScope mount autofocus 呼叫 DS 的 `handleOpenAutoFocus`,逐一檢查 `isTabbableElement`(`closest` / `getClientRects` / `getComputedStyle`),然後 `focus({preventScroll:true})` | `nm/@radix-ui/react-focus-scope/dist/index.mjs:91-103`;`dialog.tsx:278-290`;`ds/lib/focus-after-trigger.ts:61-76`、`:161-171` | **強制整頁重算約 48ms**(26,027 個元素;堆疊 `isTabbableElement < firstOpenFocusTarget < handleOpenAutoFocus`)。裸 Radix 在這裡也有一次(`focus < focusFirst`,49ms) |
| 13 | 進場動畫:overlay 150ms、surface 250ms(CSS animation,tw-animate-css 的 `enter` keyframes) | `ds/tokens/motion/overlay-motion.ts:44-53`;`ds/styles/tokens.css:29`(`@import "tw-animate-css"`);`nm/tw-animate-css/dist/tw-animate.css`(單行檔,`@keyframes enter` 內含 `filter: blur(var(--tw-enter-blur,0))`) | **沒有在 compositor 跑**(trace Animation 事件 `compositeFailed: 4096`) |
| 14 | paint 之後:useTruncated 再量一次,用 rAF + `setTimeout(100)`;共用 ResizeObserver;Tooltip 的全域 scroll listener 只裝一次 | `use-truncated.ts:95-98`;`ds/components/Tooltip/tooltip.tsx:53-67` | 小(這時已經沒有失效,重算範圍只有個位數元素) |

### 關閉(Esc)

| # | 做什麼 | 位置 | 成本性質 |
|---|---|---|---|
| 1 | DismissableLayer 在 document 用 capture 收 keydown,呼叫 `onOpenChange(false)`,`data-state` 改成 closed | `nm/@radix-ui/react-dismissable-layer/dist/index.mjs:108` | 小 |
| 2 | **整頁失效**:DismissableLayer 的 cleanup 把 body pointer-events 還原 | 同檔 `:112-127` | 整頁 |
| 3 | DS 的 MutationObserver 看到 `data-state=closed`:<br>• 淡出中的內容設 `inert`<br>• 對整份文件查 `[data-aria-hidden][aria-hidden="true"]` 並移除 aria-hidden<br>• 派發自訂事件 | `ds/lib/overlay-focus-return.ts:362-389`(`:367`、`:369-371`、`:360`) | 內容子樹小;查詢小 |
| 4 | **讀(DS 加的)**:退場一開始就還焦點給開啟者,呼叫 `target.focus(...)` | `dialog.tsx:292-306`;`overlay-focus-return.ts:240-281`(`:280`) | **強制整頁重算約 48ms**,算在 keydown 處理裡。裸 Radix 的同一份重算是到下一幀才發生(總量相同,見結論第 4 點) |
| 5 | 退場動畫 250ms(`fill-mode-forwards`),一樣沒在 compositor 跑 | `ds/tokens/motion/closed-end-state.ts:25`;`overlay-motion.ts:53` | 主執行緒逐幀 |
| 6 | animationend 之後 Presence 卸載,RemoveScroll 卸載:移除 `<style>` 與 lock attribute,也就是**整頁失效**;hideOthers 還原;FocusScope 用 `setTimeout(0)` 收尾 | radix `presence.tsx` L157;`nm/@radix-ui/react-focus-scope/dist/index.mjs:106-117` | 一次未強制的整頁重算,約 50ms,發生在某一幀裡 |

### React re-render 範圍

- 開關狀態放在 DialogTrigger 那一層(DS 範例的寫法)時,背景不會重渲。harness 的 `bgRenders` 從 1 到 1。
- 開關狀態放在頁面層、背景又沒有 memo 時,開一次、關一次各讓背景重渲一次(`bgRenders` 1 → 2)。2000 列頁面上,點擊處理 +29ms(146 對 117),Esc 處理 +47ms(98 對 51)。
- 這是 consumer 怎麼放 state 的問題,不是 DS 內部的問題。但 `dialog.spec.md` 目前沒有效能段,沒有告訴 consumer 這件事。
- DS 內部多出的 commit:
  - `setContentEl`(`dialog.tsx:310-315`)
  - description 登記(`overlay-description.ts:23-42`)
  - `scrollShards`:只有傳 `persistentElements` 時才有(`dialog.tsx:213-217`)
- 上面這些合起來,在輕頁面上 JS 約 +6ms。依 skill 的 Non-goals(10ms 以下不報),不列為缺口。

---

## 對標表

每一格都附第一手原始碼(GitHub 固定 commit 或 tag,含行號)。原始碼存檔在 `/private/tmp/claude-501/ds163-work/dialog-perf/src/`。這一輪沒有任何一項只靠搜尋。

| 系統 | 掛載 / 卸載 | 捲動鎖 | 背景隱藏 | focus trap | 動畫 | 值得注意的效能處理 |
|---|---|---|---|---|---|---|
| **Radix Primitives**(我們的底層)<br>radix-ui/primitives@a45c1dfa | 關閉時由 Presence 卸載 | react-remove-scroll:body 上的繼承變數 + lock attribute + 非 passive 的 wheel / touch 監聽。[dialog.tsx L257-259](https://github.com/radix-ui/primitives/blob/a45c1dfac45c50e0ccfb0a1f6c3b7dae16e82ef1/packages/react/dialog/src/dialog.tsx#L257-L259)。另外有 body `pointer-events:none`:[dismissable-layer.tsx L200](https://github.com/radix-ui/primitives/blob/a45c1dfac45c50e0ccfb0a1f6c3b7dae16e82ef1/packages/react/dismissable-layer/src/dismissable-layer.tsx#L200) | `hideOthers`,用的是 aria-hidden:[dialog.tsx L332](https://github.com/radix-ui/primitives/blob/a45c1dfac45c50e0ccfb0a1f6c3b7dae16e82ef1/packages/react/dialog/src/dialog.tsx#L332) | FocusScope:document 監聽 + MutationObserver | 交給 CSS;Presence 讀 `getComputedStyle` 的 animation-name 等 animationend 再卸載:[presence.tsx L175](https://github.com/radix-ui/primitives/blob/a45c1dfac45c50e0ccfb0a1f6c3b7dae16e82ef1/packages/react/presence/src/presence.tsx#L175) | 無特別處理;兩個整頁失效是內建的 |
| **React Aria**(Adobe)<br>adobe/react-spectrum@956ecbcb | 退場動畫結束後才卸載:用 `getAnimations()` + `Promise.allSettled(a.finished)` + `flushSync`,[animation.ts L83-105](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/utils/animation.ts#L83-L105) | 只在根元素設 `overflow:hidden`,有捲軸時加 `scrollbar-gutter:stable`;沒有 wheel 監聽(iOS 另走一條),[usePreventScroll.ts L66-78](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/usePreventScroll.ts#L66-L78) | `ariaHideOutside(..., {shouldUseInert: true})`,也就是用 **inert**:[useModalOverlay.ts L65-73](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/useModalOverlay.ts#L65-L73)。用 TreeWalker 走,跳過已隱藏的子樹:[ariaHideOutside.ts L95-144](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/ariaHideOutside.ts#L95-L144)。開著的期間對 root 掛 `{childList, subtree}` 的 MutationObserver:[L172](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/ariaHideOutside.ts#L172) | FocusScope:document 的 keydown / focusin 監聽,[FocusScope.tsx L455-458](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/focus/FocusScope.tsx#L455-L458) | CSS 由 app 自己寫;進場時取消 CSS transition:[animation.ts L17-46](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/utils/animation.ts#L17-L46) | 捲動鎖不寫會繼承的東西。**但 inert 在我們的微量測裡和 pointer-events 一樣是整頁重算(43ms)**,見缺口假設 H7 |
| **MUI Material UI** v9.6.0 | 預設 `keepMounted=false`,有 transition 時等 exited 才卸載:[Modal.js L91](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/Modal.js#L91)、[L185](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/Modal.js#L185) | 先讀 `getComputedStyle(parent).overflowY` 和捲軸寬度,再寫 paddingRight(含 `.mui-fixed`)和 `overflow:hidden`:[ModalManager.ts L129-201](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/ModalManager.ts#L129-L201) | aria-hidden,只沿著 container 的 children 走一層:[ModalManager.ts L74-123](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/ModalManager.ts#L74-L123) | document focusin / keydown,**另外開著時每 50ms 用 setInterval 輪詢 activeElement**:[FocusTrap.tsx L372-386](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Unstable_TrapFocus/FocusTrap.tsx#L372-L386) | Fade 用 JS 寫 CSS transition(opacity),進場前**故意 `reflow(node)` 強制版面**:[Fade.js L62](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Fade/Fade.js#L62)、[L76](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Fade/Fade.js#L76) | 先讀再寫,避免讀寫交錯。setInterval 輪詢是反例,DS / Radix 沒有這樣做 |
| **Fluent UI v9**(Microsoft)<br>microsoft/fluentui@7f3f5ea2 | 預設 `unmountOnClose=true`:[Dialog.types.ts L118](https://github.com/microsoft/fluentui/blob/7f3f5ea258edc85bc2181dd27f47c24def198c8a/packages/react-components/react-dialog/library/src/components/Dialog/Dialog.types.ts#L118)、[useDialog.ts L24](https://github.com/microsoft/fluentui/blob/7f3f5ea258edc85bc2181dd27f47c24def198c8a/packages/react-components/react-dialog/library/src/components/Dialog/useDialog.ts#L24) | 先讀 `body.getBoundingClientRect().height` 和 innerHeight,再對 html / body 加 class:[useDisableBodyScroll.ts L21-42](https://github.com/microsoft/fluentui/blob/7f3f5ea258edc85bc2181dd27f47c24def198c8a/packages/react-components/react-dialog/library/src/utils/useDisableBodyScroll.ts#L21-L42)。class 的內容是 html `overflowY: hidden/clip` + `scrollbarGutter: stable`,body `overflowY: hidden`:[styles L6-13](https://github.com/microsoft/fluentui/blob/7f3f5ea258edc85bc2181dd27f47c24def198c8a/packages/react-components/react-dialog/library/src/utils/useDisableBodyScroll.styles.ts#L6-L13) | tabster `useModalAttributes`;`inertTrapFocus` 預設 false:[useDialog.ts L48-51](https://github.com/microsoft/fluentui/blob/7f3f5ea258edc85bc2181dd27f47c24def198c8a/packages/react-components/react-dialog/library/src/components/Dialog/useDialog.ts#L48-L51)、[Dialog.types.ts L110](https://github.com/microsoft/fluentui/blob/7f3f5ea258edc85bc2181dd27f47c24def198c8a/packages/react-components/react-dialog/library/src/components/Dialog/Dialog.types.ts#L110) | tabster(全域 focus 管理) | **WAAPI `element.animate()`**,只動 opacity / scale:[useAnimateAtoms.ts L127-132](https://github.com/microsoft/fluentui/blob/7f3f5ea258edc85bc2181dd27f47c24def198c8a/packages/react-components/react-motion/library/src/hooks/useAnimateAtoms.ts#L127-L132)、[DialogSurfaceMotion.ts](https://github.com/microsoft/fluentui/blob/7f3f5ea258edc85bc2181dd27f47c24def198c8a/packages/react-components/react-dialog/library/src/components/DialogSurfaceMotion.ts) | 捲動鎖不寫會繼承的東西;動畫只動 compositor 可跑的屬性 |

**對標小結**(這是觀察,不是結論):

- 四家都在關閉時卸載內容。
- 只有 Radix 在開啟時寫**會繼承的整頁屬性**(body pointer-events、body 上的 CSS 變數)。另外三家的捲動鎖只動根元素的 overflow。在我們的微量測裡,這種寫法約 0.3ms;但注意 headless 隱藏了捲軸,見 H8。
- 「讀版面」大家都有,但 MUI 和 Fluent 都是先讀、後寫。

---

## 缺口假設表

「第一輪消融」那一欄只代表 headless 下的支持程度,不代表已定案。真瀏覽器的驗收方式見下一節。

| # | 假設 | 證據(file:line) | 預期影響 | 怎麼量 | 第一輪消融 |
|---|---|---|---|---|---|
| H1 | DS 在開啟過程中**太早讀版面**(讀 ①),把 Radix 原本只需要 1 次的整頁重算拆成 2 次 | 讀:`dialog.tsx:510` + `use-truncated.ts:86-92`;`dialog.tsx:483` + `scroll-area.tsx:104-121`。<br>夾在中間的兩次失效:`react-remove-scroll-bar component.js:20,27-28`、`dismissable-layer dist:112-127` | 重頁面開啟少一次整頁重算:CPU 1 倍約 −48ms,4 倍約 −200ms。輕頁面無感 | harness 開啟時,看 elementCount > 1 萬、且帶 stackTrace 的 UpdateLayoutTree 次數(2 → 1);Event Timing click 的處理時間;真瀏覽器 INP | **支持**:<br>• 只拿掉 Title 量測(`dsnotrunc`):仍是 2 次,改由 ScrollArea 的 `measure` 觸發<br>• 兩個量測都拿掉(`dsnoscroll`):剩 1 次,處理時間 63ms,和裸 Radix 的 62ms 相當<br>• 讓變數不繼承(`regprop`):第一次重算 48 → 5.5ms |
| H2 | Radix 內建的兩個整頁失效:body `pointer-events:none`,和 body 上會繼承的 `--removed-body-scroll-bar-size`。三家對標都沒有這種寫法 | `dismissable-layer dist:112-127`;`react-remove-scroll-bar component.js:20`;`react-dialog dist:143-165`(DialogOverlayImpl 一律掛 RemoveScroll) | 修完 H1 後,重頁面每次開關仍各剩約 50ms(和裸 Radix 一樣) | 微量測:單獨套一次各 44ms / 47ms;改成不繼承的寫法 3.6ms | **部分支持,有未解釋的反向**:`regprop` 讓開啟 −46ms,但關閉時強制重算**多了 29ms**(48.9 → 77.6ms)。invalidation 追蹤顯示失效來源完全相同,元素數也一樣(26,087 對 26,084),只是單次變慢。原因未歸因,不得據此採用 |
| H3 | 所有用 tw-animate-css `animate-in/out` 的浮層,進出場動畫都在主執行緒跑。原因是 keyframes 含 `filter: blur(var(...,0))` | `tw-animate-css/dist/tw-animate.css`(`@keyframes enter` / `exit`);`ds/styles/tokens.css:29`。<br>Chromium 147.0.7727.15:[`compositor_animations.h` L100](https://chromium.googlesource.com/chromium/src/+/refs/tags/147.0.7727.15/third_party/blink/renderer/core/animation/compositor_animations.h#100) 定義 `kFilterRelatedPropertyMayMovePixels = 1 << 12`(= 4096);[`compositor_animations.cc` L383-389](https://chromium.googlesource.com/chromium/src/+/refs/tags/147.0.7727.15/third_party/blink/renderer/core/animation/compositor_animations.cc#383) 只要 filter keyframe 含會移動像素的 filter 就設這個值。<br>repo 內 `blur-in` / `blur-out` 用了 0 處 | 主執行緒一忙,動畫就會卡。例如開啟第一個 task 有 100ms 以上的重算,或 app 在 250ms 動畫期間有工作。拿掉 filter 後畫面應不變,因為 `blur(0)` 等於沒有 filter。設了減少動態(reduced motion)的使用者不受影響,因為動畫只在 `motion-safe` 下宣告(`overlay-motion.ts:47`) | trace 的 Animation 事件 `compositeFailed`;真瀏覽器上故意在動畫期間塞一個 100ms 主執行緒 task,看 compositor frame 有沒有斷 | **支持**:`nofilter`(只把 keyframes 的 filter 那一行拿掉)後 compositeFailed 4096 → 0。開啟期間主執行緒幀數 21 → 11,樣式重算次數 32 → 19。幀數受 headless 限制,只能當相對值 |
| H4 | 關閉時 DS 在 Esc 處理裡用 `focus()` 強制了一次整頁重算,但這一次本來就會在下一幀發生 | `overlay-focus-return.ts:280`、`:360`;`dialog.tsx:292-306` | 對 INP 預期約 0,因為總量不變 | 真瀏覽器量 Esc 關閉的 INP,DS 對裸 Radix,同網域 | 部分支持:樣式總量 97.7 對 98.3ms;第一筆樣本的 Event Timing `duration` 兩邊都是 72ms。headless 的 presentation 時間不可信 |
| H5 | 頁面層 open state 讓背景重渲 | harness `state=page`;`ds/components/Dialog/dialog.spec.md` 沒有效能段 | 依頁面而定;2000 列時開 +29ms、關 +47ms | React Profiler 或 bgRenders 計數 + Event Timing | 已量到(見上) |
| H6 | react-remove-scroll 掛了非 passive 的 wheel / touchmove / touchstart 監聽,每次 wheel 都對每一層祖先做 `getComputedStyle`。對話框內捲動時,compositor 要等主執行緒 | `nm/react-remove-scroll/dist/es2015/SideEffect.js:139-141`、`handleScroll.js`。對照:React Aria 只在 iOS 那條路掛監聽(`usePreventScroll.ts` L100 起);Fluent 和 MUI 不掛 | 主執行緒忙時,對話框內捲動會延遲 | trace 的 `EventDispatch wheel` 時長,以及 input 到捲動的延遲(`latencyInfo`) | **未量** |
| H7 | 反向假設:「改用 inert(React Aria 的做法)會比較快」 | React Aria [useModalOverlay.ts L73](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/useModalOverlay.ts#L73) | 預期反而**更慢** | 微量測 | **否定**:`#root.inert = true` 43ms;`aria-hidden` 0ms。不建議換 |
| H8 | headless 預設 `--hide-scrollbars`(M32(e)),所以「拿掉捲軸」的版面成本沒有量到。Windows 傳統捲軸下,`getGapWidth` 會得到 17px,body margin 會改變,可能引發整頁 layout | `react-remove-scroll-bar component.js:13-20`(gap 寫進 margin-right)、`utils.js` | 未知 | `launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'] })` + `::-webkit-scrollbar{width:17px}` 造出 Windows 捲軸幾何後重跑 | **未量** |

**查過、不是缺口**(都在 10ms 以下,依 skill 的 Non-goals 不列):

- `querySelectorAll('[aria-hidden]')` 整份文件快照:0.6ms
- hideOthers 的 `[aria-live]` 查詢:0.2ms
- Portal 插入:0.1ms
- Presence 讀 animation-name:1–4ms
- `getGapWidth`:0.5ms
- 輕頁面上 DS hook 的 JS 總加成:約 6ms
- MUI 的 50ms setInterval 輪詢:DS 沒有
- 卸載策略:四家一致

---

## 量測計畫

1. **同網域 A/B(M32(h))**:所有變體都是**同一個建置、同一個 origin**(`127.0.0.1:<port>`),只用 query 參數切換。不跨網域,不拿 netlify 和 github.io 比。真瀏覽器輪也照這樣做:用同一個 Storybook 部署,或同一個本機 harness。
2. **不量每幀時間(M32(g))**:headless 的 rAF 釘在 16.7ms。只用下面這些:
   - CDP `Tracing`:UpdateLayoutTree / Layout 的時長與 elementCount;帶 `beginData.stackTrace` 的算「強制」;RunTask 聯集算主執行緒忙碌時間
   - Event Timing 的處理時間(processingEnd − processingStart),不用 `duration`
   - LoAF 的 `scripts[].forcedStyleAndLayoutDuration`
   - Animation 事件的 `compositeFailed`
   - `BeginMainThreadFrame` 數只當同條件下的相對值
3. **情境**:1280×800 視窗;背景是 2000 列 × 8 格的表格(約 2.2 萬元素,每列一個 lucide icon,帶 aria-hidden);對照用 0 列。
   - 一次的流程:點 trigger → 等 `[role=dialog]` → 等動畫結束 + 300ms → Esc → 等卸載 + 300ms。
   - 變體:`plain`(不用 Radix)/ `radix`(裸 Radix,class 與表單同 DS)/ `ds`(DS 元件),外加消融:`dsnotrunc`、`dsnoscroll`、`regprop`、`nofilter`,以及 `state=page`。
4. **對照組:證明量具會紅(M32)**
   - `thrash=20`:在 `onOpenAutoFocus` 裡故意寫讀 20 次。強制 S/L 次數 10/3 → **31/23**,layout 次數 4 → 24。**紅了。**
   - `nofilter`:compositeFailed 4096 → **0**。這證明量具分得出「有在 compositor 跑」和「沒在跑」。
   - `regprop`:第一次強制重算 48 → **5.5ms**。這證明歸因到「body 繼承變數」是對的。
   - 微量測的底噪(在空 div 上設 `data-x`):0ms,對 pointer-events 的 44ms。
5. **真瀏覽器輪(這一輪沒跑)**
   - 內容:可見分頁的 Chrome、CPU 1 倍與 4 倍、Windows 捲軸幾何(H8);每變體 10 次;用 web-vitals 的 INP attribution 拆成 inputDelay / processing / presentation。
   - 沒跑的原因:這個沙箱只能開 `--single-process` 的 headless(`scripts/lib/launch-browser.mjs` 第 8-20 行的註解),而且 `open` / Launch Services 被擋。這一輪沒有嘗試開 headed 視窗。
   - 需要在 user 機器上或有 GPU 的 CI 上跑。

---

## 已跑的量測與結果

工具全部在 `/private/tmp/claude-501/ds163-work/dialog-perf/`(repo 外,沒有追蹤):

- `harness/`:Vite 建置,alias 與 repo 的 `vite.config.ts` 相同,`node_modules` 用 symlink 指向 repo
- `measure.mjs`:用 `scripts/lib/launch-browser.mjs` 開瀏覽器,CDP Tracing,每次 run 都重開瀏覽器
- `micro.mjs`:單一 DOM 改動的成本
- `out/`:原始輸出(`matrix1-3.txt`、`results-*.json`、`trace-*.json`)

建置指令:

```
cd /private/tmp/claude-501/ds163-work/dialog-perf/harness && node node_modules/vite/bin/vite.js build --config vite.config.mjs
```

### A. 主矩陣(N=7 取中位數;CPU 1 倍;2000 列)

```
cd /private/tmp/claude-501/ds163-work/dialog-perf && node measure.mjs '[{"key":"plain-r2000","variant":"plain","rows":2000},{"key":"radix-r2000","variant":"radix","rows":2000},{"key":"ds-r2000","variant":"ds","rows":2000},{"key":"dsnotrunc-r2000","variant":"dsnotrunc","rows":2000},{"key":"ds-r0","variant":"ds","rows":0},{"key":"radix-r0","variant":"radix","rows":0}]' 7
```

第二批(消融與對照組)把 configs 換成 `dsnoscroll`、`regprop`、`thrash:20`、`nofilter:true`、`state:"page"`;第三批換成 `cpu:4`(N=5)。

| 變體 | 開:點擊處理 ms | 開:強制重算 ms(S/L 次數) | 開:樣式總 ms(次) | 關:Esc 處理 ms | 關:強制重算 ms | 關:樣式總 ms | compositeFailed |
|---|---|---|---|---|---|---|---|
| plain r2000 | 2.9 | 0.3(2/0) | 3.2(21) | 1.6 | 0 | 0.4 | 4096 |
| **radix r2000** | **62.4** | 52.9(7/1) | 53.4(25) | **2.0** | 2.0 | 98.3 | 4096 |
| **ds r2000** | **116.8** | **104.1(10/3)** | 104.2(32) | **51.3** | 48.9 | 97.7 | 4096 |
| ds 拿掉 Title 量測(dsnotrunc) | 115.5 | 103.1(8/2) | 103.7 | 50.6 | 48.0 | 96.7 | 4096 |
| ds 拿掉 Title + ScrollArea 量測(dsnoscroll) | 63.1 | 52.5(6/2) | 53.2 | 83.1 | 77.6 | 128.2 | 4096 |
| ds + 變數不繼承(regprop) | 70.0 | 57.8(11/4) | 57.8 | 83.0 | 77.6 | 83.7 | 4096 |
| radix + 變數不繼承 | 62.9 | 53.8 | 54.6 | 2.5 | 1.8 | 58.2 | 4096 |
| ds + 拿掉 keyframes filter(nofilter) | 117.5 | 104.2 | 102.5(**19**) | 50.9 | 48.5 | 95.9 | **0** |
| ds 頁面層 state(page) | **146.4** | 102.3 | 103.3 | **98.5** | 57.8 | 108.6 | 4096 |
| ds + thrash20(對照組) | 123.5 | 109.1(**31/23**) | 104.3(51) | 51.4 | 48.6 | 97.4 | 4096 |
| ds r0(26 個元素) | 19.4 | 7.0 | 7.0 | <16* | 2.1 | 4.6 | 4096 |
| radix r0 | 14.4 | 5.5 | 5.1 | <16* | 1.9 | 3.9 | 4096 |
| radix r2000 CPU 4 倍(N=5) | 239.4 | 205.5 | 203.8 | 7.9 | 6.6 | 380.5 | 4096 |
| ds r2000 CPU 4 倍(N=5) | **460.2** | **411.4** | 407.8 | **205.3** | 198.7 | 389.9 | 4096 |

\* Event Timing 的 observer 門檻是 16ms,沒有記錄代表低於 16ms。這是「沒觀察到」,不是 0(M37 第八種形狀)。

**強制重算的堆疊**(第一次 run,只列 elementCount > 1000 的):

- radix,開:`focus < focusFirst` 49.5ms(26,075 個元素)。關:沒有大的強制重算;兩次整頁重算都發生在幀裡。
- ds,開:
  - `defaultMeasure < check` 48.0ms(26,082)
  - `isTabbableElement < firstOpenFocusTarget < handleOpenAutoFocus` 48.9ms(26,027)
- ds,關:`returnFocusToOpener < onCloseAutoFocus < handleCloseAutoFocus` 48.1ms(26,084)
- dsnotrunc,開:`measure` 48.4ms 與 `isTabbableElement…` 48.0ms
- dsnoscroll,開:只剩 `isTabbableElement…` 55.2ms
- regprop,開:`defaultMeasure < check` 降到 5.5ms(8 個元素),`isTabbableElement…` 49.5ms
- LoAF,ds 開:frame 136ms,script `DIV#root.onclick` 117ms,其中 forced 104ms。裸 Radix:84ms,script 64ms,forced 52ms。

**失效來源**(`inval:true`,也就是加上 `disabled-by-default-devtools.timeline.invalidationTracking`):

- 關閉那一次大重算之前,依序是:
  1. trigger、overlay、content 的 `data-state` / `aria-expanded`
  2. **`Inline CSS style declaration was mutated` on BODY**(pointer-events 還原)
  3. content `inert`
  4. `ds.closeAutoFocusAtExitStart` 事件
  5. 26,084 個元素的重算
- regprop、dsnoscroll、ds 三種變體,關閉時的失效清單完全相同。但時長分別是 87、58、58ms(加了 tracking 後數字會變大)。regprop 在關閉時變慢的原因**沒有歸因**。

### B. 微量測(單一 DOM 改動 + 立刻讀 `offsetWidth`;每項 7 次取中位數)

```
cd /private/tmp/claude-501/ds163-work/dialog-perf && node micro.mjs 2000 && node micro.mjs 0
```

| 改動(2000 列,22,027 個元素) | 套用 ms | 還原 ms | 0 列時 |
|---|---|---|---|
| 底噪:空 div 設 `data-x` | 0 | 0 | 0 |
| `body.style.pointerEvents='none'`(DismissableLayer) | **44.7** | **44.8** | 0.2 |
| `documentElement.style.overflow='hidden'`(React Aria 的根元素寫法;headless 沒有捲軸寬度,見 H8) | 0.3 | 0.2 | 0.7 |
| 插入 RemoveScrollBar 的 `<style>` + `body[data-scroll-locked]`(逐字照 component.js 的規則,gap 0) | **48.6** | **48.5** | 0.2 |
| 同上,但規則裡拿掉 `--removed-body-scroll-bar-size` | 3.5 | 3.6 | 0.1 |
| 同上,但先用 `@property` 把該變數登記為 `inherits:false` | 3.6 | 3.7 | – |
| `#root` 設 aria-hidden + data-aria-hidden(hideOthers) | 0 | 0 | 0 |
| `#root.inert = true`(React Aria shouldUseInert) | **43.2** | **42.9** | 0.1 |
| Portal:body 插入 60 個節點的 fixed div | 0.1 | 0 | 0.3 |
| focus trigger | 0.1 | 0 | 0.1 |
| `new Set(querySelectorAll('[aria-hidden]'))`(DS,`overlay-focus-return.ts:354`) | 0.6 | – | – |
| `body.querySelectorAll('[aria-live]')`(Radix hideOthers) | 0.2 | – | – |

### C. compositeFailed 解碼

- trace 的 `Animation` 'n' 事件 `{compositeFailed: 4096}`:overlay 與 content 的 enter 和 exit 共 4 筆。
- 4096 = `1 << 12`,也就是 `kFilterRelatedPropertyMayMovePixels`(Chromium 147.0.7727.15 原始碼,見 H3 連結)。
- 環境位元 `kAcceleratedAnimationsDisabled`(`1 << 0`)沒有設。所以這次回退不是 headless 環境造成的,是 keyframes 內容造成的。

---

## 建議的待辦內容

依影響排序。全部屬於 P2E(工程修實作,畫面不變)。只有第 4 項的規格文字需要 coordinator 判斷放在哪裡。

1. **Dialog / Sheet / FileViewer 開啟時,把兩次整頁樣式重算併成一次(H1)**
   - 做法:不要在掛載 effect 裡同步讀版面。
     - `use-truncated.ts:92` 的首次同步 `check()`,改成靠既有的共用 ResizeObserver 的首次回呼。
     - `scroll-area.tsx:104-121` 的首次 `measure` 也一樣改。
     - 先用兩面對照證明 RO 首次回呼發生在 paint 之前、畫面不會閃;如果做不到,改成延到 FocusScope autofocus 之後再量。
   - 同族呼叫點都要逐一判定:`sheet.tsx:282`、`file-viewer.tsx:402` 的 TruncatedText,以及 Sheet / FileViewer 的 body。
   - 驗收:
     - harness `ds-r2000` 開啟時「elementCount > 1 萬、帶堆疊」的重算 2 → 1 次
     - 點擊處理中位數 ≤ `radix-r2000` + 10ms;CPU 4 倍同比例下降
     - 首幀截圖裡,標題截斷 tooltip 的狀態和捲動分隔線沒有閃
     - `thrash=20` 對照組仍然紅
2. **浮層進出場動畫改成能在 compositor 跑(H3)**
   - 做法:在 `styles/tokens.css:29` 引入 tw-animate-css 之後,覆寫 `@keyframes enter` / `exit`,不含 `filter`。repo 內 0 處用 blur-in / blur-out,`blur(0)` 在畫面上等於沒有 filter。也可以順便向 tw-animate-css 回報。
   - motion spec(`tokens/motion/motion.spec.md`)要補一句「浮層動畫只動 opacity / transform」,並附上依據。
   - **2026-12-13 更正(做法換了)**:上面「repo 內 0 處用 blur-in / blur-out」只查了 repo,漏了消費端 —— 同名覆寫 `enter` / `exit` 會讓消費端自己寫的 `animate-in blur-in` 失去模糊(規格核對抓到 343c3763 那版)。改成 DS 自己的 `overlay-enter` / `overlay-exit`(motion.css,= 外掛 enter / exit 去掉 filter),7 個浮層與 AgentPanel 改播這兩個,外掛那兩個原封不動。規格:`tokens/motion/motion.spec.md`「進出場只動不透明度與位移,不動 filter」。
   - **2026-12-13 驗收結果**(同一個 Storybook 建置、同一個 origin、同一次載入,修前 = 注入外掛那份帶 filter 的影格):Dialog、Sheet、FileViewer、Popover、DropdownMenu、ContextMenu、Tooltip、HoverCard、AgentPanel 九個範例,`compositeFailed` 修後全部 0、修前全部 4096;進出場停在 0 / 25% / 50% / 75% 四格截圖逐像素比,36 組最大差 2(滿分 255,合成器與主執行緒疊半透明的四捨五入),眼睛看不出。第一輪 AgentPanel 有差到 214 的像素,查出是頭像光環(SVG 動畫)與「思考中」流光字兩個一直在跑的動畫被拍在不同時間點;把它們也停在 0 之後差異消失。探針與原始輸出存在交接資料夾 `notes/b163/bl481-composite-probe/`(一次性量測,不是閘;閘是 `scripts/tools/motion-ssot-invariant.mjs` M3 / M3b 與 `scripts/tools/open-close-motion-invariant.mjs`)。
   - 驗收:
     - Dialog、Sheet、Popover、DropdownMenu、HoverCard、Tooltip、ContextMenu 的 trace,`compositeFailed` 全部是 0
     - 進出場逐幀截圖和改之前像素相同
     - 如果要加閘,先答 M32 四問:弄壞會紅嗎、誰呼叫、時序、慢機器
3. **真瀏覽器 INP 驗收輪(H4 / H6 / H8,以及第 1、2 項的真實效果)**
   - 做法:同一個 harness 或 Storybook 部署,同網域;可見分頁的 Chrome;CPU 1 倍 / 4 倍;Windows 捲軸幾何;每變體 10 次;用 web-vitals 的 INP attribution。
   - 驗收:有一張 DS 對裸 Radix 的 INP 表(開與關各一列),附原始 JSON;H4 / H6 / H8 每一條都判定成立或不成立。
4. **Dialog 規格補「效能」段(H5)**
   - 做法:`dialog.spec.md` 補三件事:
     - open state 放在哪一層(頁面層會讓背景重渲,2000 列時 +29 / +47ms)
     - 重頁面上 Radix 內建的成本(H2)
     - 已經知道不要做的事:不要改成 inert(H7)
   - 驗收:spec 引用本報告的數字和出處;`dialog.spec.md` 的 lint / 治理檢查通過。
5. **(低)Radix 內建的整頁失效(H2)**
   - 做法:先找出 `regprop` 關閉時 +29ms 的原因,才能決定要不要在 DS 層登記 `@property --removed-body-scroll-bar-size { inherits:false }`。`pointer-events` 這一項是 Radix 擋外部點擊的設計,改它要換掉 DismissableLayer 的行為,先列追蹤就好。
   - 驗收:開和關的強制重算都不比現在差,兩面中位數 N=7。

### 共用同一條路的其他浮層(只列,不展開)

| 元件 | 共用的部分 | 位置 |
|---|---|---|
| Sheet | **整條同 Dialog**(Radix Dialog modal、`firstOpenFocusTarget`、`useTriggerlessFocusReturn`、`useExitStartFocusReturn` modal、TruncatedText 標題、surfaceMotion) | `components/Sheet/sheet.tsx:51-52, 74, 142-143, 157, 173-177, 282` |
| FileViewer | 同上,但在 `persistentElements` 時改成非 modal 並自己掛 RemoveScroll | `components/FileViewer/file-viewer.tsx:402, 910, 933, 1100, 1133, 1153, 1172` |
| Popover | 預設非 modal:沒有 hideOthers / RemoveScroll / pointer-events,所以**沒有 H1 / H2**;共用 `firstOpenFocusTarget`、焦點歸還、TruncatedText、overlayMotion(H3) | `components/Popover/popover.tsx:250-252, 314, 333, 338, 637`;Radix 的 modal 路徑在 `@radix-ui/react-popover` dist 148(hideOthers)、152(RemoveScroll) |
| DropdownMenu / ContextMenu | 預設 `modal=false`;共用 `useExitStartFocusReturn`、overlayMotion(H3) | `components/DropdownMenu/dropdown-menu.tsx:72, 130-145`;`dropdown-menu-keyboard.ts:364`;ContextMenu `:168` 包 DropdownMenu;Radix Menu 的 modal 路徑在 `@radix-ui/react-menu` dist 148、230 |
| HoverCard | 只共用 overlayMotion(H3) | `components/HoverCard/hover-card.tsx:139` |
| Tooltip | 只共用 overlayMotion(H3) | `components/Tooltip/tooltip.tsx:430` |
| AgentPanel | 共用 `useOverlayCoexistence` | `components/AgentPanel/agent-panel.tsx:467` |

附帶的文件漂移(不影響效能,只順手記下):`packages/design-system/package.json:91` 宣告 `@radix-ui/react-dialog ^1.1.15`,實裝 1.3.2;多份 spec 還寫著「本 repo 裝的 1.1.15」,但那指的是 popover,和本題無關。

---

## 修後量測(2026-12-13,同一份 harness)

第 1、2 項已做(commit 343c3763 動畫;下一個 commit 首次量測)。headless,量法同上(trace 事件處理時間與整頁重算次數,不是每幀時間)。

| 變體(2000 列) | 點擊處理中位數 | 強制整頁重算(>1 萬元素、帶堆疊) | compositeFailed |
|---|---|---|---|
| DS 修前(343c3763:動畫已修、首次量測未修,N=5) | 114.8ms | 3 次 | 0 |
| DS 修後(N=5) | 70.5ms | 2 次 | 0 |
| 裸 Radix(N=5) | 63.0ms | 1 次 | 0 |
| DS 修後,`thrash=20` 對照組(N=5) | 79.3ms | 2 次;強制 S/L 28/22(修後 8/2) | 0 |
| DS 修後,CPU 4 倍(N=3) | 287.0ms | — | — |
| 裸 Radix,CPU 4 倍(N=3) | 254.6ms | — | — |

- 修後剩下比裸 Radix 多的那一次強制重算,堆疊是 `returnFocusToOpener < onCloseAutoFocus < handleCloseAutoFocus`:Esc 那一刻就還焦點(`ds-canonical/references/keyboard-model-canonical.md` 定的時機),裸 Radix 等動畫播完才還,那次重算落在之後的影格。開啟這一邊兩者都只剩 Radix / DS 開啟落點的 `focus()` 那一次。
- 驗收第 1 項「≤ 裸 Radix + 10ms」:70.5 對 63.0,達成。首幀:`isTruncated` 只決定 Tooltip 給不給、捲動區的 `overflows` 只決定 Tab 停點(開啟落點 `firstOpenFocusTarget` 不認它),兩者晚一幀都看不出來。
- 看得見的瀏覽器(第 3 項)這一輪儀器失效:內建瀏覽器分頁 `visibilityState=visible`、rAF 16.7ms,但 session 沒顯示在任何視窗,Event Timing 的 presentation 248–1808ms、LoAF 最長 1003ms,10 次開關有一半的點擊沒被處理 —— 影格被延後送出,量不到每幀時間。不當產品裁決,留在 BL-481。

---

## 第三輪:H2 反向現象、H6、H8(2026-12-16,0.1.0-beta.168 comp 包)

同一份量測頁(搬到 `ds168-comp` 51e27400 的原始碼重建),背景 2000 列、CPU 1 倍、headless,**N=7 交錯**(每一輪依序跑每個變體一次);新增兩個參數:`sb=1`(拿掉 `--hide-scrollbars`、`::-webkit-scrollbar{width:17px}`,造 Windows 傳統捲軸幾何)與 `tall=1`(對話框內 40 個欄位,body 會捲)。原始輸出與量測程式在交接資料夾 `notes/b168/comp-perf/`(`b1.log`、`raw-b1.json`、`wheel-w0.json`、`micro2-out.txt`)。

| 變體 | 開:點擊處理 | 開:強制重算 | 關:Esc 處理 | 關:樣式總量 | 關:Layout |
|---|---|---|---|---|---|
| DS | 75.9 | 62.3 | 53.3 | 102.1 | 0.7 |
| 裸 Radix | 64.2 | 53.9 | 2.0 | 100.8 | 0.3 |
| DS,17px 捲軸 | 77.5 | 64.1 | 54.6 | 105.1 | **59.8** |
| 裸 Radix,17px 捲軸 | 70.7 | 56.3 | 2.1 | 103.2 | **57.0** |
| DS,變數登記成不繼承(regprop) | 70.1 | 58.4 | 53.8 | **55.7** | 0.7 |
| 不經 Radix,17px 捲軸(下限) | 2.9 | 0.3 | 1.6 | 0.4 | 0.3 |

- **H8 成立,但不是缺口**:17px 捲軸時,關閉後那一幀多一次整頁 Layout 約 57–60ms,DS 與裸 Radix 相同;開啟不變。微量測(`micro2.mjs`)單獨撤一次各家的捲動鎖:Radix 那套(拿掉繼承變數後)57.7、React Aria 59.1、Fluent 2 65.0、MUI 59.2ms —— 撤鎖時捲軸回來就整頁重排,四家同一級。不改。
- **H6:處理成本不成立,阻塞那一半沒量到**:document 上確實是 `wheel:passive=false`、`touchmove:passive=false`(CDP `DOMDebugger.getEventListeners`);每次 wheel 的主執行緒處理 DS 中位數 0.18ms(最長 1.6)、裸 Radix 0.13ms、沒掛監聽的對照組 0.24ms。主執行緒每 100ms 忙 80ms 時,trace `EventLatency` 的捲動延遲 DS 59ms、對照組 81ms(各 1 輪、4–5 筆)—— 對照組也一樣慢,headless 分不出「捲動要等主執行緒」,儀器失效,不判。
- **H2 反向現象沒有重現**:上一輪 regprop 關閉多 29ms,這一輪 regprop 讓關閉樣式總量 102 → 56ms(少一次整頁重算)、開啟只少 4–6ms(跟 body `pointer-events` 那批併在同一次重算)。三家對標都不寫會繼承的變數(React Aria / Fluent 2 只動根元素、MUI 對容器(預設 body)補 padding-right 並設 overflow hidden)。**判定:DS 不在全域登記** `@property --removed-body-scroll-bar-size { inherits: false }` —— react-remove-scroll-bar 把這個變數匯出給使用端讀(`constants.js` 的 `removedBarSizeVariable`,註解寫「might be undefined ! use will fallback!」),使用端若在 body 以下的元素讀它補捲軸寬,登記之後讀不到,Windows 上開對話框時那些元素會跳 17px;DS 無從得知誰在讀,屬於改壞使用端(BL-481 source[2]「同時不改壞任何既有好的東西」)。要拿到這 49ms 只能整個換掉 Radix 遮罩內建的捲動鎖(照三家只動根元素),那會動到捲動鎖本身的行為(滾輪不外溢、捏合縮放、並存時的常駐區),規模超出本包,記在 BL-481。
- **真瀏覽器(第 3 項)仍是儀器失效**:內建瀏覽器分頁這次同樣是 hidden(rAF 16.7ms、`hasFocus=false`),Event Timing 的畫面呈現 464–1560ms、第二次點擊處理 0.2ms(沒被處理);改開有視窗的 Chromium(`launchBrowser({ headless: false })`)在沙箱裡建不了 ProcessSingleton,起不來。要在 user 看著的視窗量。

---

## 第四輪:捲動鎖的繼承變數、INP 主執行緒那一段(2026-12-16,0.1.0-beta.168 comp 包)

量測頁同第三輪,另加 `variant=sheet`(DS Sheet、同一份表單)。改前 / 改後是同一個本機站的兩個路徑(`/b0` = 51e27400 原始碼、`/a1` = 加上 `styles/base.css` 那一條),交錯跑。原始輸出與量測程式在交接資料夾 `notes/b168/comp-perf/round4/`(`r4.log`、`raw-r4.json`、`parity.log`、`parity-ctrl.txt`、`i1.log`、`i4.log`、`micro3-*.txt`)。這一輪機器負載 5–11(8 核,未超過 2 倍),絕對值比第三輪高,比的是同一輪交錯的改前改後。

### 做法:不換掉 Radix 的鎖,把變數的平常值宣告在根元素

第三輪記下的做法是「照 React Aria / Fluent 2 / MUI 自己鎖、只動根元素」(MUI 實為容器,預設 body;2026-12-16 規格核對更正)。動手前逐項查 Radix 遮罩內建的鎖做了什麼(`@radix-ui/react-dialog` 1.3.4 `dist/index.mjs` `DialogOverlayImpl`):

1. `RemoveScroll` 的 shards 除了內容,還有 `context.branchNodes` —— 對話框裡打開的 Popover / 選單 / 提示經 `@radix-ui/react-focus-scope` 的 `useFocusScopeBranch` 登記進來,滾輪才捲得動它們(Radix issue #3423)。這份清單在 Dialog 的私有 context,沒有出口。
2. 遮罩經 `useDismissableLayerSurface` 登記成「點了就關的表面」(`@radix-ui/react-dismissable-layer` 1.2.4:按下外面之後的 click 若落在不是表面的地方,就當成被攔下、不關)。

自己鎖就得自己重做這兩件,做錯任何一件都是看得見的行為改變(對話框裡的下拉清單滾不動、點遮罩不關),而且使用端讀這個變數補捲軸寬的固定定位元素會在 Windows 上跳 17px。微量測(`micro3.mjs`,背景 2000 列、對話框沒開,只套 / 撤一次鎖)找到不必換鎖的做法:

| 只套 / 撤一次鎖(ms,中位數 7 次) | 捲軸藏起來 | 17px 捲軸 |
|---|---|---|
| Radix 那套,改前(根元素沒宣告) | 73.7 / 74.7 | 77.6 / 164.9 |
| Radix 那套,改後(根元素宣告 0px) | 3.9 / 4.1 | 76.9 / 164.3 |
| Radix 那套拿掉變數(參考) | 5.6 / 5.7 | 5.4 / 81.6 |
| MUI(參考) | 0.3 / 0.3 | 0.6 / 78.7 |

會繼承的值鎖上前後一樣(都是 0px),瀏覽器就只重算 body;捲軸佔寬時鎖寫 17px,值變了,照舊整頁重算。Chrome 對自訂屬性值的前後空白會先修剪(根元素寫 `0px`、套件寫 ` 0px` 讀出來都是 `"0px"`,`ws.mjs`),Lightning CSS / esbuild 壓縮都保留 `0px` 不改成 `0`。

### 改前 → 改後(`measure4.mjs`,N=7 交錯中位數)

| 變體 | 關:樣式重算觸及元素 | 關:樣式總量 | 關:主執行緒忙碌 | 開:觸及元素 |
|---|---|---|---|---|
| Dialog | 52168 → **26150** | 137.6 → **71.0** | 226 → **169** | 26191 → 26138 |
| Sheet | 52168 → **26154** | 149.9 → **82.1** | 250 → **184** | 26199 → 26138 |
| Dialog,17px 捲軸 | 52170 → 52170 | 154.4 → 116.7 | 351 → 267 | 26201 → 26209 |

17px 那一列觸及元素不變(兩次整頁),時間差是負載雜訊;捲軸佔寬時這條改動不省任何事,照設計。開啟本來就跟 `pointer-events` 併成同一次,不變。

### 看得見的不變(`parity.mjs`)

Dialog / Sheet × 捲軸藏起來 / 17px × 5 個狀態(捲到中段還沒開、捲回觸發鈕、開著動畫播完、按 Esc 後退場動畫暫停在 100ms、關掉卸載後)= 20 個狀態,改前與改後:視窗截圖逐像素差 0(pixelmatch threshold 0)、全部 2.2 萬個元素的版面矩形差 0、取樣元素(html、body、對話框整棵、背景前 40 列、所有固定定位元素,442–481 個)全部 computed style 差 0(自訂屬性另列:只有 `--removed-body-scroll-bar-size` 平常從沒宣告變 0px)。body 的 margin-right、data-scroll-locked、捲軸寬三者逐狀態相同。量具對照組:同一頁「背景右移 1px」報像素差 30144、版面矩形差 22016 / 22025(`parity-ctrl.mjs`);另跑一次改前對改前,退場動畫中那一格 17px 捲軸時有 5399 像素差(動畫暫停時刻的截圖本身會抖),其餘 0 —— 改前對改後在那一格是 0。

### INP 的主執行緒那一段(`inp.mjs`)

看得見的瀏覽器仍起不來(同第三輪)。改讀 CDP Tracing 裡 Chrome 自己的 `EventTiming` 記錄(`devtools.timeline` 類別,每個事件帶 `interactionId`、`processingStart/End`、`commitFinishTime`):每個互動取「輸入時間戳 → 下一次 commit 完成」—— commit 是主執行緒把這一幀交給合成器的時刻,不經 GPU 呈現,headless 下仍是真值;另列事件處理時間、輸入延遲、處理完到 commit。Chrome 自己的 `duration`(含呈現)只當參考。

量具對照組:在 pointerdown / keydown(Escape)的捕獲階段忙等 50ms,Dialog 開 111.1 → 164.4、關 73.2 → 124.2ms,兩邊都多量到約 50ms。

| 背景 2000 列(ms,中位數) | 開:輸入 → commit | 開:處理 | 關(Esc):輸入 → commit | 關:處理 |
|---|---|---|---|---|
| Dialog 改前(N=7) | 107.2 | 82.7 | 81.2 | 63.7 |
| Dialog 改後(N=7) | 111.1 | 85.5 | 73.2 | 56.6 |
| Sheet 改前 / 改後(N=7) | 109.3 / 96.4 | 83.7 / 72.6 | 92.2 / 73.7 | 72.4 / 56.9 |
| 裸 Radix(N=7) | 99.4 | 74.9 | 74.7 | 2.5 |
| Dialog 改前,CPU 4 倍(N=5) | 423.0 | 322.3 | 314.2 | 251.6 |
| Dialog 改後,CPU 4 倍(N=5) | 379.6 | 284.5 | 323.4 | 259.0 |
| 裸 Radix,CPU 4 倍(N=5) | 424.8 | 319.0 | 266.1 | 8.7 |

- 捲動鎖這條省的是退場動畫播完、卸載那一刻的整頁重算,不在 Esc 那次互動裡;INP 的改前改後差在雜訊範圍內。
- 開啟:DS 對裸 Radix 在 1 倍 +12ms、4 倍 −45ms,方向不一致,判雜訊範圍。
- 關閉:1 倍兩者相同(73.2 對 74.7);4 倍 DS 多約 57ms,落在 Esc 的事件處理(DS 259.0、裸 Radix 8.7ms)—— 就是 dialog.spec.md「效能」寫的「按下 Esc 那一刻就把焦點還給開啟者」那一次強制重算:裸 Radix 的同一份樣式工作落在處理完之後、commit 之前,1 倍時兩邊總量相同。(更正 2026-12-16:原寫「4 倍時 DS 這邊多一次」,下方「Esc 還焦點那段的歸因」切開量過,兩邊是同一份整頁重算、元素數相同,多出的是強制那次稍慢 + DS 腳本 + 繪製,不是多一次。)還焦點的時機住 `ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」,這一輪不改,數字記在 BL-481。
- 還沒量:每幀時間與 GPU 呈現那一段,要看得見的瀏覽器(BL-481)。

### 閘

`scripts/gates/browser/dialog-coexist-scroll-lock-invariant.mjs` 加一項:一般 modal 鎖上時 body 與根元素的 `--removed-body-scroll-bar-size` 相同(捲軸佔寬時判不出 = 儀器失效,不放行也不指控)。`--selftest` 判定表加 3 題,真對照組在一般 modal 打開前把根元素的值蓋成沒宣告,必紅在「捲動鎖變數」。這支閘要 Storybook 建置,交 CI。

### Esc 還焦點那段的歸因(2026-12-16,協調者追問「那 57ms 是什麼、時機有沒有明文」)

時機有明文:`packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」的「**什麼時候還:關閉的那一刻,不等收起動畫**(2026-10-21,r1b fields N1)」,理由原文「修前等動畫播完才還,Esc 後馬上按 Tab 會被吃掉」;同檔「既有偏差與修法」寫 Dialog / Sheet / FileViewer 走 modal 路徑。出處是 AI 稽核的發現(待辦總帳 `2026-09-25-interaction-and-hover-remediation.md` R1b-FN1b 列,標工程 AUTO),沒找到 user 對時機的原話;規則管的是看得見的鍵盤行為,本輪不改,選項與世界級對照交協調者(`tmp/work-2026-11-25-backup/notes/b168/comp-perf/esc-focus-decision.md`)。

量法同上方 INP,另把 Esc 那次互動切成「事件處理」與「處理完 → commit」兩段,各自加總主執行緒的樣式重算(元素數)、繪製、腳本(包在腳本事件裡的樣式重算 = 強制)。CPU 4 倍、背景 2000 列、N=5 中位數、三個變體輪流;**跑的期間機器負載從 5 升到 21**(別的工作),絕對值偏高,同批輪流的相對比較可用。腳本與原始輸出:`tmp/work-2026-11-25-backup/notes/b168/comp-perf/round4/esc-focus/`(`attrib.mjs`、`attrib-a4.json`)。

| 變體 | 輸入 → commit | Esc 處理 | 處理裡的強制樣式重算 | 處理完 → commit | 那一幀的例行樣式重算 | 繪製 |
|---|---|---|---|---|---|---|
| DS | 439.1 | 347.4 | 318.2ms,26107 個元素(3 次) | 88.4 | 0 | 84.0 |
| 裸 Radix | 404.9 | 20.1 | 3.9ms,16 個 | 384.5 | 307.7ms,26027 個 | 73.9 |
| DS + keydown 忙等 50ms(對照組) | 495.7 | 404.2 | 325.4 | 90.0 | 0 | 87.9 |

- 對照組多量到 56.6 / 56.8ms(輸入 → commit / 處理),量具看得到注入。
- 兩邊做同一份整頁樣式重算(約 2.6 萬個元素);DS 在 Esc 處理裡還焦點,`focus()` 把它提早強制做掉,裸 Radix 等卸載才還、這份重算落在下一幀。這一輪 DS 多 34ms(上一輪 57ms)= 強制那次比例行那次慢約 10ms + DS 腳本多約 11ms + 繪製多約 10ms。
- 整頁重算的觸發者:Radix modal Dialog `disableOutsidePointerEvents: context.open`(`node_modules/@radix-ui/react-dialog/dist/index.mjs:193`)→ 一關就由 DismissableLayer 還原 `body.style.pointerEvents`(`node_modules/@radix-ui/react-dismissable-layer/dist/index.mjs:115-126`),`pointer-events` 會繼承。單獨量(`micro-pe.mjs`):body 的 `pointer-events` 切一次 = 26021 個元素;對照組 `outline-color`(不繼承)= 2 個、`color`(會繼承)= 26019 個。這是關閉的大頭,DS 與裸 Radix 都付,跟還焦點時機無關;要拿掉得改 Radix modal 對「對話框外點不到」的做法,屬看得見的行為,記在 BL-481。
- 使用者面旁證(`tabprobe.mjs`,Esc 與 Tab 背靠背,CPU 4 倍與 1 倍各 N=3):DS 6/6 落點與「開啟鈕直接 Tab」相同,裸 Radix 6/6 停在對話框裡的輸入框。量測頁開啟鈕後面沒有可聚焦元素(基準 = 離開文件),權威檢查仍是 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` 的 N-esc-tab-modal。
- 沒量到:改成下一幀 / 第一幀之後才還的變體 —— 建置量測副本時寫入前 hook(`check_substantive_edit_approval_preflight`)擋下對副本 `packages/design-system/src` 路徑的修改,照派工單停下;兩者的 INP 只有推導(寫在上面的決策材料)。

### 關閉 / 開啟那一刻 body `pointer-events` 的整頁重算:改判修錯、已拿掉(2026-12-16)

**先記停下時的紀錄**(下面六點,當時的判斷原樣保留):協調者要求在本包拿掉這份重算,條件是「看得見與可操作的行為完全不變」。證不出,停下,並把「modal 開著時疊在遮罩上面的東西能不能點」列成待 user 決定的題目。**這一題是誤列**:user 2026-12-16 原話「對話框開著的時候又再出現 toast,那 toast 不是應該算是疊在對話框上面嗎？那 toast 不是應該要可以正常被點擊嗎？？到底你問我這個問題是哪裡有毛病？？？我們ds有漂移還是我有誤會你的意思？？？？」(BL-481 source[3])—— `toast.spec.md`「層級」早寫 Toast 在所有 modal 與浮層之上,畫在最上層卻點不到是程式與規格不一致(漂移),層級閘只量誰畫在上面、沒量能不能點。修正與改前改後見本節末「修正」。

- **DS 關不掉 Radix 的寫法**:`DialogContentModal` 先展開 props、再寫 `disableOutsidePointerEvents: context.open`(`node_modules/@radix-ui/react-dialog/dist/index.mjs:189-193`),DismissableLayer 拿它直接寫 `body.style.pointerEvents`(`node_modules/@radix-ui/react-dismissable-layer/dist/index.mjs:113-127`)。`pointer-events` 會繼承,body 一變整頁每個元素重算。並存(`persistentElements`)走非 modal(同檔 `:224` `disableOutsidePointerEvents: false`),不經這條。
- **唯一省法**:頁面內容的 `pointer-events` 一直是 auto,外部點擊只靠遮罩擋(MUI 那一型)。原型只寫在量測頁的樣式(不進 DS):遮罩掛著時 body 固定 auto(D1);D1 再加「遮罩 open 期間 Toast 清單 `pointer-events: none`」(D2)。
- **逐狀態探針**(`elementFromPoint` = 指標事件會打到誰,加 `:hover`;Dialog 與 Sheet、捲軸藏起來與 17px;開啟前 / 開著 / 對話框裡開選單 / Esc 關選單 / 退場動畫暫停 100ms / 卸載後):
  - 相同:對話框底下的外部按鈕(打到遮罩、hover 無反應)、對話框裡的輸入框、對話框裡 Portal 出去的選單項(可點)、選單開著時對話框本體(點不到)、Esc 先關選單再關對話框、焦點回觸發點且 `:focus-visible` 照舊、退場動畫與卸載後全部。
  - **不同**:Toast(`z-[60]`,sonner 就地渲染、疊在遮罩上):現行 modal 開著時點不到(body 的 `none` 繼承下去),D1 點得到;D2 保住。**使用端疊在遮罩之上的自有元素**(量測頁放一顆 `z-[100]` 固定按鈕):現行點不到、滑過無 hover,D1 / D2 都點得到、有 hover —— DS 列舉不到使用端的元素,保不住。
  - 對照組:把遮罩的 `pointer-events` 拿掉,外部按鈕那格從「遮罩」變成「自己」、hover 變 true(探針會紅)。
- **省下的量**(CPU 1 倍、背景 2000 列、N=5 中位數,整段開 / 關的樣式重算加總):捲軸藏起來 —— 現行開 26138 個元素 / 124.7ms、關 26154 / 119.8ms(裸 Radix 26124 / 112.9、26098 / 115.1),D2 開 117 / 20.0、關 129 / 13.0;17px 捲軸 —— 現行關 52174 / 221.1,D2 關 26157 / 121.9(剩捲動鎖那一份,照第四輪的理由不省)。
- **世界級**:HTML `<dialog>` 開成 modal 時文件其餘部分一律 inert(<https://html.spec.whatwg.org/multipage/interaction.html#blocked-by-a-modal-dialog>),Radix 用 body 的 `pointer-events` 達到同樣的「外面全部點不到」;React Aria 把外面設成 inert 但留下 `[data-live-announcer], [data-react-aria-top-layer]`(通知)可操作(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/ariaHideOutside.ts#L95-L100>、`useModalOverlay.ts#L71-L75`);MUI 只靠遮罩、snackbar 層級 1400 在 modal 1300 之上(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/styles/zIndex.js#L3-L11>)。所以這是「modal 開著時,疊在遮罩上面的東西能不能點」的 UX 合約,由 user 決定;選 D2 時還要決定使用端高層級元素的合約怎麼寫。
- 量測程式與原始輸出:`tmp/work-2026-11-25-backup/notes/b168/comp-perf/round4/esc-focus/`(`pe-proto.mjs`、`patch-pe.cjs`、`pe-probe-p1.json`、`pe-probe-p2.json`、`pe-perf-f1.json`)。

#### 修正(2026-12-16,照上面原型的 D1 做;協調者訊息稱「D2 方向」,指的是同一件事:遮罩擋外部點擊、body 不再被設成點不到)

- **規則**:畫在遮罩上面的就能操作,遮罩底下的不能(使用端疊在遮罩上的元素同一條:依據 dialog.spec.md「並存」遮罩那一條「洞裡沒有遮罩像素也沒有命中區,常駐區域照常可見可點」與 toast.spec.md「落點」〔UD-H31〕user 原話「而且又不是關不掉toast」;一度誤標 AI 推導,2026-12-16 協調者查到正本更正;MUI 同樣可點,React Aria 只豁免標了 top layer 的元素、其餘 inert)—— `packages/design-system/src/tokens/elevation/elevation.spec.md`「疊放順序」,Toast(`toast.spec.md`「層級」)、Dialog(`dialog.spec.md`「A11y 預設」)、點外面關閉(`overlay-surface.spec.md`「A11y 預設」)各指回去。
- **實作**(`packages/design-system/src/lib/overlay-modal-mask.ts`,Dialog / Sheet / FileViewer 一般 modal 接上):遮罩帶 `data-modal-mask`;`styles/base.css` 的 `body:has(> [data-modal-mask]) { pointer-events: auto !important }` 蓋過 Radix 寫在 body 的行內 `none`(Radix 那行沒有 important);Radix 的「點外面」本來會把點 Toast 當成點外面而關掉對話框,所以 modal 內容的 `onPointerDownOutside` 包一層:按下那一點 `elementsFromPoint` 裡遮罩在目標底下 = 目標畫在遮罩上面,不算點外面(直接量疊放順序,不以「是不是 Toast」代替)。並存(`persistentElements`)不是 modal、沒有遮罩,不經這裡。
- **限制【AI 推導】**:遮罩傳到 `portalContainer` 舞台時不是 body 的直接子元素,`:has` 不命中,照舊整頁點不到(含 Toast)—— 舞台外既不在遮罩上、也不在遮罩下,沒有規格說它該不該可操作,不擴大。不支援 `:has` 的瀏覽器退回改前的行為。
- **逐狀態對照**(量測頁同上,改前 = 本包合回點 5e756ae4f 的 DS 原始碼、改後 = 工作樹;Dialog / Sheet / FileViewer × 捲軸藏 / 17px,另加並存;`elementFromPoint` 打到誰 + `:hover`):
  - 改變(都是本修正要的):modal 開著時 Toast 那一點 遮罩 / 對話框 → Toast 自己,滑過 hover 否 → 是;使用端 `z-[100]` 固定按鈕 遮罩 / 對話框 → 自己;body `pointer-events` none → auto;真指標滑過 Toast 暫停倒數 否 → 是(短 Toast 滑著時還在 否 → 是);點 Toast 的「復原」 沒執行、Dialog 與 FileViewer 被關 → 執行一次、對話框還開著(Sheet 改前點到側板本身、沒關也沒執行)。
  - 不變:對話框底下的外部按鈕(打到遮罩或 FileViewer 本體、hover 否)、對話框裡的輸入框、對話框裡 Portal 出去的選單項、Esc 先關選單再關對話框、焦點回選單觸發點且 `:focus-visible`、退場動畫中與卸載後;並存模式 38 格改前改後逐格相同。逐格計數(捲軸藏與 17px 兩份結果相同):Dialog 38 格變 10、Sheet 38 格變 9、FileViewer 29 格變 9,變的全是上一點列的那些。
  - 對照組(改後 + 遮罩不吃指標):Dialog / Sheet 外部按鈕那格 遮罩 → 自己、hover 否 → 是(探針會紅);FileViewer 外部按鈕本來就被本體蓋住,改由退場動畫那格 遮罩 → 自己紅。
- **重算前後**:同一量測頁、CPU 1 倍、背景 2000 列、N=5 中位數,整段開 / 關的樣式重算觸及元素 / 樣式總量(`pe-d2.mjs perf`)。捲軸藏起來 —— Dialog 開 26134 / 74.5ms → 129 / 16.5ms、關 26150 / 65.8 → 133 / 11.2;Sheet 開 26146 / 96.1 → 125 / 14.6、關 26154 / 89.8 → 129 / 10.0;FileViewer 開 26203 / 95.0 → 188 / 17.1、關 26153 / 93.0 → 130 / 12.2。17px 捲軸 —— 關閉 Dialog 52174 / 171.7 → 26153 / 68.3、Sheet 52174 / 171.4 → 26153 / 89.4、FileViewer 52177 / 166.5 → 26150 / 89.6(剩捲動鎖那一份,照第四輪的理由不省);開啟三者都不變(約 26205 個元素,捲動鎖寫上 17px 那一份)。
- **閘**:`scripts/gates/browser/layer-order-invariant.mjs` C3(不注入任何樣式:遮罩底下的觸發鈕打到遮罩、Toast 正中央打到 Toast、真指標滑過暫停、真的點 Toast 落在 Toast 上且對話框還開著);`--selftest` C3 拿掉遮罩標記、C3b 遮罩不吃指標,各自必紅。本機沒建 Storybook,閘本身與對照組交 CI 量。
- **同族另記(不在本包做)**:DropdownMenu / ContextMenu 使用端明寫 `modal` 時仍由 Radix 把 body 設成點不到(DS 預設 `modal=false`);React Aria 對 top layer 另做的「不 aria-hidden 通知」「焦點可進通知」DS 沒做(焦點仍被 FocusScope 留在對話框裡,點 Toast 後焦點彈回對話框)。
- 量測程式與原始輸出:`tmp/work-2026-11-25-backup/notes/b168/comp-perf/round4/esc-focus/d2/`。
