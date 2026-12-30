---
component: motion
family: token
variants: {}
sizes: {}
traits: []
benchmark:
  - Material Design 3 motion tokens: m3.material.io/styles/motion/easing-and-duration
  - Carbon Design System duration tokens: carbondesignsystem.com/guidelines/motion/overview
  - Atlassian @atlaskit/tokens motion: atlassian.design/tokens/all-tokens#motion
  - Radix Tooltip delayDuration: radix-ui.com/primitives/docs/components/tooltip
  - MUI Tooltip enterDelay: mui.com/material-ui/api/tooltip
---

<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline; canonical source URLs in frontmatter benchmark list. -->

# Motion 設計原則

## 定位

動效回答三件事:**等多久才出現、動多久用哪條曲線、該不該動**。先看是哪一種變化,再照那一段:

| 變化 | 預設 | 住處 |
|---|---|---|
| 滑過才打開的浮層:等多久才開、滑出後多久關 | 純文字或現成清單 500ms;有人物欄位、動作或要抓資料 700ms;內容卡與清單滑出後 200ms 關 | 「三層 tier 系統」「何時用 / 何時不用」 |
| 浮層出現與消失 | 輕量浮層 150ms、模態面板 250ms;出現用減速曲線、消失用加速曲線 | 「進出場動畫 token」「開合動畫:何時播、怎麼收尾」 |
| 內容在原處展開收起,與它的箭頭 | 200ms,兩頭緩 | 「開合動畫:何時播、怎麼收尾」「展開箭頭跟它打開的東西同步」 |
| 開始與結束都在畫面上的尺寸變化 | 兩頭緩,時長照各自的值 | 兩段「在畫面上變化」 |
| 滑過造成的換色與顯隱 | 瞬間,不過渡 | 「hover 回饋不做過渡」 |
| 產品自己做的轉場 | 時間用 DS 的值 | 「產品怎麼寫動效」 |

等待時間(delay)不是動畫長度。它的用途是濾掉「只是路過」:短暫滑過,不該打開會抓資料或擋住畫面的浮層。浮層打開後的載入畫面(骨架或留空)由各元件自己的規格決定,不在這裡。

## 三層 tier 系統

三個等待時間,加一個掃描窗口:

| 名字(程式常數,`tokens/motion/motion.ts`) | 值 | 用於 | 為何 |
|---|---|---|---|
| `MOTION_DELAY_PLAIN_MS` | `500ms` | 純文字提示(Tooltip)、現成的清單(+N 溢出清單) | 真的停下來才出現,滑過一整列時不會一路跳提示 |
| `MOTION_DELAY_RICH_MS` | `700ms` | 有頭像、欄位或動作的內容卡(HoverCard、Avatar 名片) | 打開時可能要抓資料;比 plain 多 200ms,掃過一排頭像不會送出一串請求 |
| `MOTION_DELAY_CLOSE_MS` | `200ms` | 滑過打開的內容卡關閉(HoverCard、Avatar 名片、+N 溢出清單;Tooltip 與點擊打開的浮層沒有這段延遲) | 不小心滑出去又回來時不會關掉;不比打開的等待長 |
| `MOTION_DELAY_SKIP_MS` | `300ms` | Tooltip 掃描窗口(Provider `skipDelayDuration`) | 剛關掉一個提示後的這段時間內滑到下一個觸發點,下一個提示不再等、立即出現(`../../components/Tooltip/tooltip.spec.md`「出現時機」)。值沿用 Radix 的預設([Radix Tooltip API Reference · Provider](https://www.radix-ui.com/primitives/docs/components/tooltip#provider));由 DS 給,產品的 `<TooltipProvider>` 不帶數字 |

> **2026-11-15 起這三個值只住程式常數** `tokens/motion/motion.ts`;2026-12-01 加的 `MOTION_DELAY_SKIP_MS` 同樣只住那裡(根出口公開)。寫程式一律 import 常數,不寫 `var(--motion-delay-*)`:同值的 CSS 名 `--motion-delay-plain` / `--motion-delay-rich` / `--motion-delay-close` 已退場(沒有任何 CSS 讀它們),寫了讀不到值。【AI 推導 2026-11-15】

## 為何不用單一值 / 為何不沿用過去 200ms

- **不用單一值**:內容卡打開時可能要抓資料,該等得比純文字提示久;用同一個值,掃過一排頭像就會整列送出請求。
- **不短於 100ms,也不長於 1 秒**:太短每次滑過都觸發,太長使用者已經不等了,出來反而是干擾。
- **不改回 200 / 300ms**:2026-05-18 用過,2026-05-20 user 指出太快很容易干擾人,撤回(轉述;那段對話紀錄已不存在、登記簿查無原話)。

## 何時用 / 何時不用

**先看怎麼打開,再看裡面是什麼**:點擊打開、鍵盤聚焦打開,都不等;滑過打開時,內容只有文字或一份現成的清單用 plain,有頭像、欄位、動作或打開時要抓資料用 rich。

| 場景 | 用哪一檔(程式常數) | 為何 |
|---|---|---|
| Icon-only Button → 顯示文字提示 | plain(`MOTION_DELAY_PLAIN_MS`) | 純文字 |
| Tag / Chip → 顯示說明 | plain(`MOTION_DELAY_PLAIN_MS`) | 純文字 |
| OverflowIndicator → 顯示隱藏列表 | plain(`MOTION_DELAY_PLAIN_MS`) | 現成的清單,不抓資料 |
| Avatar / Username → 顯示完整人物卡 | rich(`MOTION_DELAY_RICH_MS`) | 要抓資料,而且有多段內容 |
| 滑過打開的內容卡或清單,滑出後關閉 | close(`MOTION_DELAY_CLOSE_MS`) | 見上表 |
| Click-triggered Popover / Dialog | — | 點了就開 |
| Tooltip 鍵盤 focus 觸發 | — | 直接顯示:鍵盤使用者逐一走過去才聚焦,不會掃過誤觸(本 DS 決定,[來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/tooltip/tooltip-pattern.html#L27-L28)) |

## 命名 rationale(per `# 命名與語言一致性` 3 test)

`plain` / `rich` 說的是內容有多豐富,跟 FileItem 的 `compact / rich` 同一套說法。之後要加等待時間,照同一套取名:

- 不綁元件名(`tooltip` / `hovercard`):新的浮層不知道該用哪一個。
- 不寫數字(`200` / `300`):改值就要改名。
- 不寫 `fast` / `slow`:滑過的「快」聽起來像立刻出現。

## 消費者

- `MOTION_DELAY_PLAIN_MS`:`components/Tooltip/tooltip.tsx`(Provider 的 `delayDuration`,同處也給 `MOTION_DELAY_SKIP_MS`)、`components/OverflowIndicator/overflow-indicator.tsx`(關閉用 `MOTION_DELAY_CLOSE_MS`)
- `MOTION_DELAY_RICH_MS` 與 `MOTION_DELAY_CLOSE_MS`:`components/HoverCard/hover-card.tsx`(Root 的預設)、`components/Avatar/avatar.tsx`(名片)
- `ProfileCard` 只是卡片內容,自己沒有等待時間;由打開它的 HoverCard 或 Avatar 給
- 任何 future overlay hover consumer 必 import `tokens/motion/motion.ts` 的常數(per M17 SSOT 必可傳播;值只住那裡)

## 世界級對照

| Framework | plain hint delay | rich preview delay |
|---|---|---|
| Radix Tooltip | 700ms(`delayDuration` 預設)| —([來源](https://www.radix-ui.com/primitives/docs/components/tooltip#provider)) |
| shadcn(包 Radix) | 0ms(`TooltipProvider` 預設 `delayDuration = 0`)| —([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/tooltip.tsx#L8)) |
| Atlassian Tooltip | 300ms(`delay`「Defaults to 300.」)| —([來源](https://unpkg.com/@atlaskit/tooltip@24.4.3/dist/types/types.d.ts)) |
| MUI Tooltip | 100ms(`enterDelay = 100`)| —([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Tooltip/Tooltip.js#L247)) |
| **DS canonical(本 spec)** | **500ms** | **700ms** |

各家從 0 到 700ms 都有,沒有共同的值。500 與 700 是我們自己選的【AI 推導:原記 user 拍板、查無原話】:plain 取中間 —— 100ms 一路滑過就一路跳,700ms 對一句提示太久;rich 再多 200ms,因為打開它要抓資料。

## 進出場動畫 token(2026-07-11 加;記為 user 拍板、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導)

浮層(Tooltip / Popover / HoverCard / DropdownMenu / Dialog / Sheet / FileViewer)的淡入淡出、縮放、滑動,時長與曲線都讀下表。動畫由 tw-animate-css([shadcn 用同一套](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/app/globals.css#L1-L2))的 `--tw-duration` / `--tw-ease` 綁定,共用 SSOT = `overlay-motion.ts`(`overlayMotion` / `surfaceMotion`)。

| Token | 值 | 用於 | 世界級對照 |
|---|---|---|---|
| `--motion-duration-overlay` | `150ms` | 輕量浮層(Tooltip/Popover/HoverCard/DropdownMenu) | Polaris 與 tw-animate-css 預設都是 150([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/motion.ts#L53-L54)、[來源](https://github.com/Wombosvideo/tw-animate-css/blob/1fc30d2b5ad6ab18baf7897828e44ab20a0a62ed/src/tw-animate.css#L163)) |
| `--motion-duration-surface` | `250ms` | 模態面板(Dialog/Sheet/FileViewer):面積大、移動遠,慢一階 | Polaris 250([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/motion.ts#L59-L60)) |
| `--motion-duration-disclosure` | `200ms` | 原地展開收合的高度動畫與箭頭(`disclosure-motion.ts`) | 沿用收成 token 前的實際值(tw-animate-css 收合類的預設 `.2s`),不是新選的 |
| `--motion-easing-enter` | `cubic-bezier(0,0,0,1)` | 進場(減速:快起、平滑落定) | Material standard-decelerate([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-sys-motion.scss#L51-L52)) |
| `--motion-easing-exit` | `cubic-bezier(0.3,0,1,1)` | 出場(加速) | Material standard-accelerate([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-sys-motion.scss#L49-L50)) |
| `--motion-easing-standard` | `cubic-bezier(0.2,0,0,1)` | 開始與結束都在畫面上的變化(兩頭緩);有哪些見兩段「在畫面上變化」 | Material standard「Easing used for utility focused animations that begin and end on screen.」([來源](https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/theming/Motion.md#L122-L124)) |

**滑入距離與縮放不開 token**(2026-11-15):滑入 8px(`slide-in-from-*-2`)、縮放 95%(`zoom-in-95`)由各浮層的幾何 class 帶(貼在錨點旁的四種輕量浮層共用 `anchored-geometry.ts` 一份),數值照 shadcn([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/popover.tsx#L32))。原本的 `--motion-enter-distance` / `--motion-enter-scale` 沒有任何讀者、改了什麼都不會變,所以退場;不改成讓 7 個浮層讀 token,因為要動 7 個元件的動畫 class,靜態量測又驗不到動畫中間格【AI 推導】。

**幾何原型分層(正當差異,不強行抹平)**:新的浮層看它屬於哪一種,照那一列:

| 種類 | 怎麼動 |
|---|---|
| 輕量浮層 | 淡入 + 縮放 + 朝觸發點方向滑 8px |
| 置中的模態(Dialog / FileViewer) | 淡入 + 縮放,**不位移**:Tailwind v4 的 `translate` 不再被關鍵影格蓋掉,加位移會變成從左上角飛入(shadcn v4 也拿掉了 <https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/dialog.tsx>;詳 `components/Dialog/dialog.spec.md`「動畫」) |
| 邊緣抽屜(Sheet) | 從視窗邊滑入 100%,不縮放 |

統一的是何時播、時長、曲線、收尾與減少動態(7 個浮層加各自的遮罩,見下一段),不是幾何。

**a11y**:使用者要求減少動態時,7 個浮層(含遮罩)與 3 個原地展開收合都**不播**開合動畫,直接出現與消失(做法見下一段「何時播」)。

## 開合動畫:何時播、怎麼收尾(2026-10-07,待辦總帳 T6 / T7 / T8)

由 Radix `data-state`(open / closed)驅動的開合動畫,只有三份 SSOT 可以宣告,元件**只寫幾何**(`data-[state=closed]:fade-out-0`、`slide-out-to-right` 這類只設定 `--tw-enter-*` / `--tw-exit-*` 變數的 class),不得自己寫 `data-[state=…]:animate-*`:

| SSOT | 檔案 | 時長 token | 消費者 |
|---|---|---|---|
| `overlayMotion` | `overlay-motion.ts` | `--motion-duration-overlay` | Tooltip / Popover / HoverCard / DropdownMenu(含子選單) |
| `surfaceMotion` | `overlay-motion.ts` | `--motion-duration-surface` | Dialog / Sheet / FileViewer,**各自的遮罩也吃同一份** |
| `disclosureMotion` | `disclosure-motion.ts` | `--motion-duration-disclosure` | TreeView 子項容器 / Accordion 內容 / AgentPanel 思考塊 |

`disclosure` 依「什麼在動」取名,跟 `overlay` / `surface` 同一套,不綁元件名(W3C 也叫 Disclosure:<https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/>)。

**不在此族**:Sidebar 可收合群組(沒有動畫,收起當下就隱藏)、Steps 內容與 DataTable 巢狀列(條件渲染)、AgentPanel 面板與訊息的進場(只有進場、沒有 data-state,播下面的 `overlay-enter`,用 `motion-reduce:animate-none` 關掉)、Skeleton 脈動、CircularProgress 旋轉(減少動態時怎麼做,看各自規格)。

**何時播 —— 只在 `motion-safe:` 底下宣告動畫**。不寫「無條件宣告動畫 + `motion-reduce:animate-none` 守衛」:`data-[state=…]` 變體的權重多一級,守衛一定輸。只宣告在 `motion-safe:` 時,要求減少動態的人根本沒有這個動畫,開與關照常完成。

**減少動態時,浮層收起後多留看不見的一格才卸載**(`overlay-exit-hold`,BL-1473)【AI 推導】。畫面照樣是直接消失:一關就透明而且 `visibility: hidden`(讀屏讀不到、點不到、拿不到焦點),沒有東西在動。沒有這一格的話,Radix 在關閉的同一個工作裡就把內容拿掉,還焦點的那一步來不及;React 對跟著內容一起拿掉的欄位不發 `onBlur`,「離開才檢查、才存」的欄位就不會跑。名片(`HoverCard`)拿掉那一刻才還焦點,多留一格的話瀏覽器會先把焦點收走,所以不留;原地展開收合不搬焦點,不需要。這兩種關閉當下就卸載。不是 modal 的對話框、側板、檢視器一般動態下焦點留在裡面到動畫播完,看不見的那一格留不住焦點 → 先讓欄位收到「離開」,同一刻就卸載;鍵盤關的也同一刻還焦點,接著按 `Tab`、`Shift+Tab` 從打開它的那一顆往後、往前走。

**怎麼收尾 —— 關閉後的樣子由 CSS 保持**(`closed-end-state.ts` 的 `holdClosedEndState` = `data-[state=closed]:fill-mode-forwards`,三份 SSOT 都帶)。收起動畫播完到 React 把內容卸載之間還隔著一段 JS,而 tw-animate-css 預設不保留最後一格:JS 慢一步,內容就會整段長回來閃一下。關閉狀態宣告 forwards,最後一格(高度 0 / 透明 / 滑出畫面)就一直保持到卸載。只掛在 closed:打開也 forwards 的話,高度會鎖在量到的像素,內容之後變高就長不出來。
別家同樣不把收合終態交給「最後一格 + JS」:MUI Collapse 收完寫 inline 高度再 `visibility: hidden`(<https://github.com/mui/material-ui/blob/d544fdd3e0995405751acba7cb4db574338c4427/packages/mui-material/src/Collapse/Collapse.js#L283>)、Ant 把收合目標值寫在 inline style(<https://github.com/ant-design/ant-design/blob/bde03c864b2e9feb7f86f86d8a4b4451f8aefa6a/components/_util/motion.ts#L11-L14>)、PatternFly TreeView 等淡出結束才切 `visibility: hidden`(<https://github.com/patternfly/patternfly/blob/b704123859d43181df66d6ca11b0bf339b5b3a6a/src/patternfly/components/TreeView/tree-view.scss#L383-L407>)、Primer TreeView 收合當下卸載(<https://github.com/primer/react/blob/c4189aa896eaf53b7ce41a71150df10d757732f1/packages/react/src/TreeView/TreeView.tsx#L626-L628>)。

**時長 —— 綁 token,不吃外掛預設**。三份 SSOT 都寫 `[--tw-duration:var(--motion-duration-*)]`。DS 的 CSS 不得重宣告 tw-animate-css 已有的同名 keyframe 或 `animate-*`(同名會併成同一條規則,後寫者勝)。

**進出場只動不透明度與位移,不動 filter(2026-12-13,BL-481)**。tw-animate-css 的 `enter` / `exit` keyframe 多帶一行 `filter: blur(…)`([來源](https://github.com/Wombosvideo/tw-animate-css/blob/1fc30d2b5ad6ab18baf7897828e44ab20a0a62ed/src/tw-animate.css#L170-L188));帶 filter 的動畫 Chromium 不交給合成器([來源](https://chromium.googlesource.com/chromium/src/+/refs/tags/147.0.7727.15/third_party/blink/renderer/core/animation/compositor_animations.h#100)),進出場會全在主執行緒跑。所以 DS 播 `motion.css` 自己的 `overlay-enter` / `overlay-exit`(工具類 `animate-overlay-enter` / `animate-overlay-exit`):跟外掛那份只差 filter 那一行,畫面不變。**外掛的 `enter` / `exit` 不動、不同名覆寫**:消費端自己寫的 `animate-in blur-in` 靠的就是那行 filter。前後實測與量法 → `governance/planning/2026-12-13-bl481-dialog-open-close-performance.md`。

**同族另見**:

(1)**「打開」的判準是「不是 closed」**(`not-data-[state=closed]`),不寫 `data-[state=open]`。Radix Tooltip 打開時的 `data-state` 是 `delayed-open` 或 `instant-open`,從來不是 `open`,寫 open 就播不到進場。Tooltip 兩種打開都播(shadcn 也是:<https://github.com/shadcn-ui/ui/blob/968d8cb9dc42ae5d52e8fd356cf84596ec832a26/apps/v4/registry/new-york-v4/ui/tooltip.tsx#L44>)。

(2)**`PopoverPrimitive.Portal` 與 Content 之間不夾別的元件**(例 context 的 Provider)。Portal 靠直接子元素拿到節點才知道有收起動畫;夾了一層就讀不到,關閉當下整個卸載。Provider 放在 Portal 外面。【AI 推導 2026-10-13】

(3)**展開箭頭與內容同時長、同曲線**,見下一段。

**關閉之後才量東西的瀏覽器閘**,一律等真正的終態(`document.getAnimations()` 跑完、目標卸載),不得放寬門檻。

**鍵盤面**:收起動畫只改畫面,**不延後焦點歸還**;例外 = 不是 modal 的對話框、側板與並存(`persistentElements`)的檔案檢視器,內容拿掉時才還(規則與各浮層的路徑住 `ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」的「什麼時候還」)。

**機械強制**:`scripts/tools/motion-ssot-invariant.mjs` M1–M5(靜態:宣告住處、`motion-safe:`、打開判準、收尾、時長綁 token、規格寫的毫秒數與 token 同值)+ `scripts/tools/open-close-motion-invariant.mjs`(瀏覽器:打開與關閉真的播、收尾晚到 200ms 的每一格、減少動態)。

兩段的經過原文(減少動態從沒生效、Sheet 遮罩、同名動畫、修前實測、Tooltip 與 Popover 補上動畫)→ `governance/archive/2026-12-23-spec-moved/motion.md`。

## 展開箭頭跟它打開的東西同步(2026-10-13;AI 建議、user 2026-10-07 採納)

**規則**:會跟著開合狀態旋轉的箭頭,旋轉的**時長與曲線**跟它打開的那個東西相同,兩者一起開始、一起停。箭頭常數住在它打開的那份開合動畫 SSOT 旁邊,跟內容共用同一份時長與曲線,元件只寫旋轉角度。

**來源**:

- user 原話(2026-10-07,逐字):「第二題,確保符合我們一致的設計語言就照你建議」。
- 被採納的 AI 選項原文(逐字):「乙(建議):箭頭跟它打開的東西用同一個時長和曲線,兩者一起停。原地展開類一律 200ms:TreeView、AI 思考塊、側欄群組、表格展開列會從 150 變 200。打開浮層的類型(Select、Combobox)維持 150ms。」
- 「浮層類箭頭打開走進場曲線、收起走出場曲線」是 AI 依「同一個曲線」推導的,不是 user 原話:浮層本體就是這樣動的(`overlay-motion.ts` 的 `EASING`)。

| 箭頭打開的是 | 箭頭常數 | 時長 | 曲線 | 消費者 |
|---|---|---|---|---|
| 原地展開(內容在原處長出來 / 收起來) | `disclosureIndicatorMotion`(`disclosure-indicator-motion.ts`;與 `disclosureMotion` 共用 `DISCLOSURE_TIMING`) | `--motion-duration-disclosure` 200ms | `--motion-easing-standard`(兩頭緩) | TreeView 子項(`components/TreeView/tree-view.tsx#TreeItem`)、Accordion 標題(`components/Accordion/accordion.tsx#AccordionTrigger`)、AgentPanel 思考塊(`components/AgentPanel/agent-panel.tsx#AgentThinking`)、Sidebar 可收合群組(`components/Sidebar/sidebar.tsx#SidebarGroupLabel`)、DataTable 展開列(`components/DataTable/data-table.tsx#DataTableInner`)、看板範例的泳道收合鈕(`components/AppShell/_board-view.tsx#LaneToggleChevron`) |
| 浮層(打開 Popover 的觸發點) | `overlayIndicatorMotion(open)`(`overlay-indicator-motion.ts`;常數 `OVERLAY_INDICATOR_OPEN` / `OVERLAY_INDICATOR_CLOSED`) | `--motion-duration-overlay` 150ms | 打開 `--motion-easing-enter`、收起 `--motion-easing-exit` | Select(`components/Select/select.tsx#createSelect`)、Combobox(`components/Combobox/combobox.tsx#CustomCombobox`)、AgentPanel 歷史(`components/AgentPanel/agent-panel.tsx#AgentPanelHeader`) |

- **新增會轉的箭頭,先在這張表登記**:這張表是閘的登記簿(`motion-ssot-invariant` M6e 直接讀),每處以 **`檔案#它所在的頂層宣告`** 對應到一列,必須用該列的箭頭常數;同一檔有兩種箭頭靠宣告名分開。沒登記、用了另一組、登記了卻找不到箭頭、用行號登記(行號一改檔就過期),閘都紅。
- **內容沒有高度動畫,箭頭照樣吃原地展開這一檔**:Sidebar 群組與 DataTable 展開列收起當下就隱藏,箭頭仍是 200ms。一個 DS 裡原地展開的箭頭只有一種手感(選項原文「側欄群組、表格展開列會從 150 變 200」)。
- **打開時換成搜尋圖示的欄位不轉**:字打在欄位裡的欄位(Select 可搜尋、PeoplePicker 單人、Combobox / PeoplePicker 多人 `searchIn='trigger'`)打開時沒有箭頭可轉,關上換回箭頭。規則住 `../../components/Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」段。
- **旋轉寫在會轉的那個圖示本身**,角度(`rotate-90` / `rotate-180`)是幾何,由 `patterns/element-anatomy/item-anatomy.spec.md`「Chevron 方向慣例」決定。角度看**自己那顆觸發鈕**的狀態(直接父層 `>&`、命名 group 或 JS 狀態),不寫 `[[data-state=open]_&]`(任一層祖先):側欄放進窄螢幕的 Sheet 時,收合的群組箭頭會被外層的 open 轉成朝上。
- **減少動態**:旋轉過渡只宣告在 `motion-safe:` 底下,箭頭直接換角度、不轉。
- 世界級:shadcn Accordion 的箭頭與內容同為 200ms(<https://github.com/shadcn-ui/ui/blob/968d8cb9dc42ae5d52e8fd356cf84596ec832a26/apps/v4/registry/new-york-v4/ui/accordion.tsx#L43-L57>),曲線各吃各的預設;本 DS 連曲線一起收成同一份。

**機械強制**:`scripts/tools/motion-ssot-invariant.mjs` M6(靜態:箭頭用常數、旁邊不另寫 transition / duration / ease、旋轉寫在圖示本身、常數與內容同值、照上表登記)+ `scripts/tools/open-close-motion-invariant.mjs` C1 / C2 / R2(瀏覽器:箭頭與內容的時長、曲線相等;減少動態時不轉)。行號登記過期的實例與 2026-10-13 改前 / 改後對照 → `governance/archive/2026-12-23-spec-moved/motion.md`。

## 在畫面上變化:開著的浮層換尺寸(2026-11-29,0.1.0-beta.155;BL-071)

**規則**:開著的對話框換寬(`width` 換檔,例:「新增」切「事件 / 任務」md ↔ lg),外框在 `--motion-duration-surface` 250ms 內從舊寬滑到新寬,曲線 `--motion-easing-standard`(兩頭緩:開始慢、中間快、結束慢),中心不動、左右同時長 / 收。只宣告在 `motion-safe:` 底下(本檔「何時播」):要求減少動態時直接換寬。Dialog 內建(`overlay-motion.ts` 的 `surfaceResizeMotion`),產品只改 `width`、不自己寫過渡。

| 什麼 | 怎麼動 | 依據 |
|---|---|---|
| 寬(Dialog `width` 換檔或換數字) | 照上面的規則 | 選項甲(user 採納) |
| 打開 / 關閉那一下 | 照「進出場動畫 token」,寬度不另外過渡(打開時不會從 0 寬長出來) | 【AI 推導】甲只說「切換時」 |
| 拉視窗 / 換所在區塊 | 不過渡(寬度上限算式保留百分比,只有換檔會動) | 【AI 推導】 |
| 高 | 不動畫:`fill`(預設)高度固定在上限;`hug` 高度跟內容,直接換 | 【AI 推導】CSS 過渡不了 `auto` 高度,要先量測再動(Atlassian 的做法:[use-resizing.js](https://unpkg.com/@atlaskit/motion@10.0.3/dist/es2019/resizing/use-resizing.js)) |

**來源**:

- user 原話(2026-11-29 晚,逐字):先問「「同一個開著的對話框換尺寸」要有過場動畫吧？否則會很突兀，臉書也都有做啊」;決定「動畫確保符合我們一致的設計語言且不違背世界級的設計就照你建議」。
- 被採納的 AI 選項原文(逐字):「甲(AI 建議):切換時對話框在 0.25 秒內從舊寬平滑變到新寬,中心不動、左右兩邊同時往外長 / 往內收;速度開始慢、中間快、結束慢。系統開「減少動態」時直接換。時長沿用 `--motion-duration-surface`(250ms);曲線新增一顆(暫稱 `--motion-easing-standard` = `cubic-bezier(0.2, 0, 0, 1)`,名字落地時過命名三重 test)。Dialog 內建,產品只換 `width`。」

**為什麼是兩頭緩**:開始與結束都看得見的變化,世界級都用兩頭緩的曲線 —— Material(見上表 `--motion-easing-standard`,[來源](https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/theming/Motion.md#L122-L124))、Carbon「Use `standard-easing` when an element is visible from the beginning to the end of a motion. Expanding tiles and the sorting of table rows are good examples.」([overview.mdx#L147-L150](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/elements/motion/overview.mdx#L147-L150))、Atlassian `motion.easing.inout.bold`「It controls both the start and end of the motion.」([atlassian-motion.js](https://unpkg.com/@atlaskit/tokens@20.15.0/dist/es2019/artifacts/tokens-raw/atlassian-motion.js))。等速只給轉圈這類機械動畫(Polaris `motion-linear`,[motion.ts#L80-L102](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/motion.ts#L80-L102))。也有元件庫的對話框預設瞬間換寬,user 選甲,所以不照那一派。

**效能**:換寬每一格都會重排框內的內容。2026-11-29 實測,250ms 內約 19 次版面計算、合計 3–4ms,處理器慢 6 倍時 13–19ms,可接受【AI 推導】。完整對照表、命名理由與量法 → `governance/archive/2026-12-23-spec-moved/motion.md`。

**機械強制**:`scripts/tools/open-close-motion-invariant.mjs` W1 / W1b / W2 / W3(瀏覽器:兩個方向都真的在內插、中心不動、減少動態時與打開那一下都沒有寬度過渡)。

## 在畫面上變化:側欄收合、原地展開、輪播指示點(2026-12-01,0.1.0-beta.158;BL-083)

**規則**:在畫面上開始、也在畫面上結束的尺寸變化,一律吃上一段那一顆兩頭緩曲線 `--motion-easing-standard`(開始慢、中間快、結束慢),時長照各自原本的值不變;只宣告在 `motion-safe:` 底下(本檔「何時播」),要求減少動態時直接換。

| 什麼 | 時長 | 住處 |
|---|---|---|
| 對話框開著換寬 | `--motion-duration-surface` 250ms | `overlay-motion.ts` 的 `surfaceResizeMotion`(上一段) |
| 側欄收合 / 展開的寬度與標頭內距(細列與 offcanvas 是同一個外框) | 200ms(元件值:只有側欄讀,照 `../token-system.spec.md` 判斷流程第 0 題不開 token) | `components/Sidebar/sidebar.tsx` 的 `Sidebar` 外框、`SidebarHeader` |
| 原地展開的內容高度與箭頭(TreeView / Accordion / AgentPanel 思考塊 / Sidebar 群組箭頭 / DataTable 展開列箭頭) | `--motion-duration-disclosure` 200ms | `disclosure-indicator-motion.ts` 的 `DISCLOSURE_TIMING` |
| 輪播指示點寬度 | 150ms(元件值) | `components/Carousel/carousel.tsx` 的 `CarouselDots` |

**來源**:

- 2026-12-01 決策頁 Q1,選項甲畫面欄原文(逐字):「側欄、手風琴、樹、AI 思考塊、表格展開列、側欄群組箭頭,全部「慢起、快中、慢停」,跟對話框換寬同一條」。user 沒有在這一題留言;依 user 原話「我把有意見的部分都留言在成品裡面了」照 AI 建議甲【AI 解讀,user 未逐題表態】。
- 輪播指示點不在選項甲原文裡,是同族一起判的【AI 推導】:它的寬度也在畫面上變化。
- 時長各自的出處:原地展開 200ms = user 2026-10-07 採納的選項寫的(原話與選項原文住「展開箭頭跟它打開的東西同步」的「來源」);對話框換寬 250ms = user 2026-11-29 採納的選項寫的(上一段「來源」);側欄 200ms、輪播指示點 150ms 沿用元件原本的值【AI 推導】。
- 別家的實作:MUI 收成細列的側欄用兩頭緩的 `sharp`(<https://github.com/mui/material-ui/blob/5855b60ccd5c4f901de0203fe6bee5f53c4a902d/docs/data/material/components/drawers/demos/mini/MiniDrawer.tsx#L28-L38>);原地展開 Angular Material `cubic-bezier(0.4, 0, 0.2, 1)`(<https://github.com/angular/components/blob/196fd792c9812c370c531fc6562977bbf4a898fb/src/material/expansion/expansion-panel.scss#L73>)、Ant Design `motionEaseInOut`(<https://github.com/ant-design/ant-design/blob/3117ecc1aa1f4f91a378fba6ec2fefebdc3c50d2/components/style/motion/collapse.ts#L6-L13>)、Polaris `--p-motion-ease-in-out`(<https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Collapsible/Collapsible.tsx#L32-L35>)。

**不在此段**:AgentPanel 入口鈕形態切換(`../../components/AgentPanel/agent-panel-fab.spec.md`「動作」2026-09-03 另定 150ms + 進場曲線);進度條填色寬度(`ProgressBar` 的 `transition-all duration-300`)這一題沒有判,維持現狀【AI 推導:不在選項甲範圍】;開關的圓(`Switch` 圓的 `transition-all duration-150`)寬高是尺寸檔位的固定值,切換時只有位移,不是尺寸變化【AI 推導:讀 `components/Switch/switch.tsx` 的 Thumb,寬高取自尺寸表、開關只改 translate】。

**機械強制**:`scripts/tools/motion-ssot-invariant.mjs` M7(靜態:會過渡寬 / 高 / 內距的寫法都吃這顆曲線、寫在 `motion-safe:` 底下;上一句的三處各登記一筆例外,逐字引這一句當依據)。內容與箭頭逐格同步由 `scripts/tools/open-close-motion-invariant.mjs` C1 / C2 量。

## hover 回饋不做過渡(2026-09-10 user 原話「第三題改成全部瞬間，確保有SSOT不要有漂移」;2026-09-26 延伸到字色、外框與滑過淡入)

**規則**:凡是 hover 驅動的**顏色與顯隱**變化,一律**瞬間**切換 —— 包括:

| 變化 | 例 |
|---|---|
| 底色 | 列、選單項、按鈕、日期格的滑過底色 |
| 字色 | 麵包屑 / 連結 / 表頭排序區 / 手風琴標題的滑過字色 |
| 外框色(含畫成外框的 ring) | Chip、分段控制、輸入框、多行輸入框、滑桿把手的滑過外框 |
| 滑過才出現的元素(opacity 0 → 1) | 列上的行內小按鈕(`ItemSuffix hoverReveal`)、檔案列的下載 / 重試換鈕、頭像移除鈕、表格連結格的編輯鈕 |

不寫任何會把該屬性一起過渡的宣告:`transition-colors`、`transition-opacity`、`transition-all`、不帶後綴的 `transition`、列出該屬性的 `transition-[…]`;ring 另含 `transition-shadow`。同一組屬性若也被選中 / 聚焦 / 按壓改變(例:Chip 選中的外框與字色、輸入框聚焦外框),一併瞬間 —— CSS 過渡綁的是屬性,同一個屬性做不到「hover 改時瞬間、選中改時過渡」。

**user 原話**:

- 2026-09-10(底色):「第三題改成全部瞬間,確保有SSOT不要有漂移」。當時題目只問滑過的底色(A 全部維持 150 毫秒 / B′ 掃過的列面瞬間、浮層選單維持 / C 全部瞬間)。
- 2026-09-26(延伸,待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` 〇節 L9 / N4(3)):對「延伸到字色、外框、列上小按鈕淡入」回「確定這樣才是一致設計語言就做」;同意清單回覆「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」。

**為什麼**:過渡要比「指標停在一個項目上的時間」短,底色才追得上指標。表格列高 36–52px,指標掃過時每 40–90ms 就換一列,150ms 的過渡每一列都做不完,畫面上會同時有兩三列半亮的拖尾。浮層選單停留時間夠,但一個 DS 兩種滑過手感就是漂移,所以統一瞬間。

**一手來源**(底色):MUI X DataGrid 的列滑過只換 `backgroundColor`、不過渡([來源](https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L363-L531))。反例(不採用):Ant Design Table 過渡 200ms([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/style/index.ts#L316))、MUI ListItemButton 過渡 150ms([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/ListItemButton/ListItemButton.js#L71-L72))。

**唯一的例外(已登記)**:Checkbox、Radio(RadioGroupItem)與 Switch 保留 `transition-colors` —— 那條過渡的主人是 **checked ↔ unchecked 的狀態切換**(值改變了,過渡讓使用者看見「剛剛變了」),不是 hover;它們是控件大小的點目標,不是指標掃過去的列面。滑過的外框升階與它共用同一條過渡,這是例外的已知代價。例外必須在該行上方寫 `// @hover-transition-allow: <理由>`(`checkbox-box.tsx`、`radio-group.tsx`、`switch-track.tsx` 各一處)。

**不在本規則(不是 hover 觸發,保留過渡)**:選中切換類動畫 —— 分頁底線淡出 / 淡入(`after:transition-colors`)、原地展開收合與展開箭頭、輪播指示點寬度、側欄收合寬度、進度條數值、浮層進出場(各段見上)。

**不在本規則(2026-09-26 同意範圍未涵蓋,維持現況)**:hover 造成的**形變與高度** —— 微放大(`hover:scale-*`)與陰影升級(`hover:shadow-*` / `hover:[box-shadow:…]`)。目前用到過渡的只有 AI 浮動按鈕(`components/AgentPanel/agent-panel-fab.tsx`,微放大 + 陰影 150ms)與滑桿把手的陰影(`components/Slider/slider.tsx`,外框已瞬間、陰影 150ms);看板卡範例的陰影是瞬間的。要不要也改成瞬間是另一題,未經 user 決定前不動。

**機械強制**:`scripts/gates/static/hover-instant-invariant.mjs` —— 同一個 class 宣告單位(一個 `cn()` / `cva()` 呼叫、一個 `*className` 屬性、一個 class 值的 const 或物件屬性)裡,同時有「hover 驅動的底色 / 字色 / 外框 / ring / 顯隱」與「會過渡同一族屬性、作用在同一個目標的 transition」→ 紅;寫在別的 const、經 import 或函式回傳傳進來也算。**掃不到**:hover 由 JS 狀態驅動、class 裡看不到 hover 字樣的淡入(例 `opacity: visible ? 1 : 0`),由元件自己的規格負責。落地過哪些元件、當時的量測 → `governance/archive/2026-12-23-spec-moved/motion.md`。

## 產品怎麼寫動效(2026-12-22)

產品可以自己做任何轉場和動畫。只有一條規則:時間用 DS 的值。user 2026-12-22 決定,原話:「第四題可以照你建議，但消費者要有足夠的客製化空間」。他同意的建議是:「動畫時間用 DS 定義的值」。

| 情境 | 時間 | 曲線(建議,不檢查) |
|---|---|---|
| 小東西出現、消失、換顏色:提示、標記、泡泡 | `--motion-duration-overlay`(150ms) | 出現 `--motion-easing-enter`,消失 `--motion-easing-exit` |
| 原地展開收合、箭頭轉向 | `--motion-duration-disclosure`(200ms) | `--motion-easing-standard` |
| 大面板進出 | `--motion-duration-surface`(250ms) | 進 `--motion-easing-enter`,出 `--motion-easing-exit` |
| 已經在畫面上的大塊換大小、換位置 | `--motion-duration-surface`(250ms) | `--motion-easing-standard` |
| 一直重複的:轉圈、閃爍(`infinite`) | 自己定 | 自己定 |
| 滑過時的底色、字色、外框 | 建議不加過渡,跟 DS 元件一樣瞬間切換(「hover 回饋不做過渡」);要加就用 150ms | — |
| 上面都不合用,例如定位到訊息後的底色提示要停久一點 | 自己定,在那一行、上一行,或整個元素的上一行寫 `@motion-allow: <為什麼要這個時間>`,檢查就放行 | 自己定 |

```tsx
// 淡入淡出
<div className="transition-opacity duration-[var(--motion-duration-overlay)] ease-[var(--motion-easing-enter)]" />
// 會移動或縮放:要求減少動態時不播
<div className="transition-transform duration-[var(--motion-duration-surface)] ease-[var(--motion-easing-standard)] motion-reduce:transition-none" />
```

```css
.hint { transition: opacity var(--motion-duration-overlay) var(--motion-easing-enter); }
```

- **值從哪來**:這些名字在 `@qijenchen/design-system/styles/tokens` 裡,產品本來就有載入。用 `data-state` 開合的,可以直接拿 `@qijenchen/design-system` 匯出的 `overlayMotion`、`surfaceMotion`、`disclosureMotion`。
- **程式要數字時**:讀 `getComputedStyle(document.documentElement).getPropertyValue('--motion-duration-overlay')`,再看單位換算。開發時是 `150ms`,建置後會被壓成 `.15s`。
- **寫 `duration-150` 也放行**:檢查比的是時間,不是寫法。寫名字比較好,DS 改值時會一起改。
- **延遲(`delay-*`)不管**。
- **減少動態**:會移動或縮放的,使用者在系統裡要求減少動態時不播。過渡加 `motion-reduce:transition-none`,關鍵影格動畫寫成 `motion-safe:animate-…`。不要只在 `transition-*` 前面加 `motion-safe:`:時長還在,瀏覽器會改成過渡全部屬性。只淡入淡出的可以照播。

世界級做法相同:Atlassian 的 [`use-tokens-motion`](https://atlassian.design/components/eslint-plugin-design-system/usage) 要求用時長與曲線 token,不寫死數字;Carbon 的 [motion](https://carbondesignsystem.com/elements/motion/overview/) 讓產品自己做動效,用它的時長與曲線。

閘:`../../../ds-canonical/hooks/check_consumer_app_invariants.sh` 的 C33。允許的時間從已安裝的 `motion.css` 現讀。看同一個檔裡寫死的時間,含這個檔有用到的常數與條件式。算出來的值、自訂的 CSS 變數、`el.animate()` 的參數不判。只匯出、這個檔沒用到的,旁邊有 `transition` 或 `animate` 類的 class 才判。

## 相關

- `../elevation/elevation.spec.md` — overlay 視覺層(z-index)
- `../../patterns/overlay-surface/overlay-surface.spec.md` — overlay 結構 SSOT
- `../../components/Tooltip/tooltip.spec.md`(consumer)
- `../../components/HoverCard/hover-card.spec.md`(consumer)
- `../../components/Avatar/avatar.spec.md`(consumer)

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel-fab.spec.md`
- `agent-panel.spec.md`
- `data-table.spec.md`
- `dialog.spec.md`
- `hover-card.spec.md`
- `token-system.spec.md`
- `tree-view.spec.md`
