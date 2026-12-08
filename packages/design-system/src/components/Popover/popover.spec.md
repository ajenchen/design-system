---
component: Popover
family: composite
variants: {}
sizes: {}
traits:
  - isOverlay
benchmark:
  - Radix Popover primitive: github.com/radix-ui/primitives/tree/main/packages/react/popover
  - MUI Popover: github.com/mui/material-ui/tree/master/packages/mui-material/src/Popover
  - Polaris Popover: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Popover
  - Ant Design Popover: github.com/ant-design/ant-design/tree/master/components/popover
---

# Popover 設計原則

## 定位

Popover 是**點擊觸發的浮層容器**——提供定位、動畫、焦點管理，內容由 consumer 決定。

**實作基礎**：shadcn passthrough——基於 Radix Popover。本 DS 保留 shadcn 原結構 + 橋接 DS token（elevation / radius / border）([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/popover.tsx#L5))。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

**視覺對齊 Dialog**：外殼 token 與 Dialog 完全一致（`bg-surface-raised` / `border-border` / `rounded-lg` / `elevation-200`）。差別僅兩點：(1) Popover 是 non-modal 輕量浮層不阻斷背景，(2) **layout-space 鎖 `md`** — header / footer padding 不隨頁面放大（輕量 chrome 保持精簡）；**ui-size 不鎖、跟觸發點那一區** — 內部控件跟觸發點同一檔(2026-06-15 起不鎖,原 `data-density` master switch;2026-11-11 起來源從「整頁」改成「觸發點那一區」,user「浮層密度:跟按鈕」,`tokens/density/density.spec.md`「浮層跟觸發點」、`lib/overlay-density.tsx`)。

**Content size canonical（2026-04-29,2026-06-15 更新）**:ui-size 跟觸發點那一區 → **fields(Input / Select / Checkbox)預設隨那一區的 ui-size**(標準密度 = `size="md"` field-height-md 32px;寬鬆密度放大到 36,與觸發點一致)。其餘細節走 SSOT pointer:
- Chrome corner buttons(close X / refresh / dismiss)→ `patterns/overlay-surface/overlay-surface.spec.md`「Chrome dismiss size canonical」(sm native + v5 trick)
- Row inline action(panel list row 內 Eye / drag / suffix toggle)→ `patterns/element-anatomy/inline-action.spec.md`「尺寸對照」table(md = 16+18 hover bg)
- Footer action button → `action-bar.spec.md`(輕量 chrome,sm canonical)

**觸發距離 canonical**：`sideOffset = 8`（px）—— trigger 到 Popover 邊緣的垂直/水平間距。小於 4px 會讓浮層貼死 trigger 失去「另一層」感，大於 12px 會拉斷 trigger ↔ content 的視覺關聯。本 DS 固定 8px 作為 overlay primitive 的共用呼吸距離；Dialog 居中或 full-screen，不適用此規則。例外:蓋在錨點上的浮層(`coverAnchor`)沒有「與觸發點的間距」,見下方「蓋在錨點上(展開型)」。

**Viewport 邊距 canonical**:`collisionPadding = 8`(px)——浮層與 viewport 邊緣的最小間距。當 popover 原本要貼近 viewport 邊(trigger 在頁面最右側、或視窗很窄)，定位 primitive 會自動推開 8px，防止內容與螢幕邊界相黏。`sideOffset` 管 trigger↔popover，`collisionPadding` 管 popover↔viewport，兩者互補。Consumer 不需傳 — 預設值是 canonical。

**左右兩側都放不下**(2026-12-08,BL-351):開在錨點左 / 右側的浮層(`side="right"` / `"left"`)挑有空間的一側長 —— 首選側放得下 → 首選側;放不下 → 對側(碰撞翻面,同改前);**左右都放不下 → 下方,再不行 → 上方**,這時 `align` 照下一段「Align 對齊 canonical」跟著錨點在視窗裡的位置(錨點中心在左三分之一 `start`、中間 `center`、右三分之一 `end`【三等分是 AI 推導】);**四側都放不下 → 空間最大的一側,推回視窗內、離邊 `collisionPadding`**(會蓋住錨點一部分)。「放得下」= 錨點那一側(加 `sideOffset`)到視窗邊(扣 `collisionPadding`)的距離 ≥ 浮層那一軸的長度;上下用**內文全部攤開的高**判(不是被高度上限壓過的高)。間距、邊距照上兩段;高度上限照「邊界案例」極長內容(左右側 = 視窗高 − 上下各 8、上下側 = 那一側的可用高,內文捲)。**首選側或對側放得下時畫面與改前完全相同**(交給 Radix 的 `side` / `align` / `sideOffset` 原樣),只有改前會跑出視窗的情況才換。上下側的浮層不套本條:它們的高度上限 = 那一側的可用高(「邊界案例」極長內容),本來就不會跑出視窗。
- **為什麼要 DS 自己判**:Radix 的碰撞只翻到對側、只沿對齊軸推回 —— `@radix-ui/react-popper` 1.4.1 `dist/index.mjs:149-157` 給 floating-ui 的是 `shift({ mainAxis: true, crossAxis: false, limiter: limitShift() })` 與不帶 `fallbackPlacements` 的 `flip()`(`@floating-ui/core` 1.8.0 `shift` 的 crossAxis = 擺放那一軸,不推;`flip` 的候選 = 同一軸的對側與對齊翻轉),中介層不外露。寬又不能像高那樣壓(例:行事曆事件詳情),左右都放不下時改前整塊跑出視窗(日檢視整欄寬的時段方塊左緣 −347;2026-12-08 實測,BL-351 evidence)。
- **實作**:`PopoverContent` 量「錨點矩形 + 浮層寬與自然高 + 視窗」(`popover.tsx` `useSideFallback`;算式 `../../tokens/elevation/overlay-geometry.ts` `sideFallbackPlacement`,純函式),要換一側或推回時改交給 Radix 的 `side` / `align` / `sideOffset`(推回 = 負的 `sideOffset`),其餘(上下側的高度上限、對齊軸推回)照 Radix;改擺時內容掛 `data-side-fallback="<那一側>"`。開啟的那一刻(畫出來之前)判一次,之後 Radix 每次重算位置(捲動、縮放視窗、錨點或浮層變大小)與浮層變大小時重判;判定只看錨點、寬、自然高與視窗,與改到哪一側無關,不會來回跳。`coverAnchor`、`avoidCollisions={false}`、`collisionPadding` 給逐邊物件時不介入。
- **世界級**:同一個順序是 floating-ui `flip` 的 `fallbackAxisSideDirection: 'end'`(對側放不下再試垂直那一軸,右 / 左側先下後上)與 `fallbackStrategy: 'bestFit'`(都放不下取最合適的一側),再配 `shift({ crossAxis: true })` 推回視窗(<https://floating-ui.com/docs/flip>、<https://floating-ui.com/docs/shift>)。
- **來源**:user 2026-12-08「螢幕小的時候，事件popover感覺很容易溢出」、「行事曆事件點開的詳情好像很容易溢出視窗外面…這應該本來就是popover的SSOT?」(BL-351 evidence[0]);同日問「兩邊都放不下為何不是放在事件下？ssot?」(BL-351 evidence[3])—— 左右都放不下先開**下方**照這一句;「再不行 → 上方」與「四側都放不下 → 空間最大的一側再推回」是協調者回覆這一問時補的順序(同一條 evidence 記了回覆)【AI 推導】,「空間最大」= 那一側的距離(px)最大【AI 推導】。機械閘 `scripts/calendar-detail-viewport-invariant.mjs`(行事曆詳情 × 6 種視窗 × 月 / 週 / 日;`--selftest` 是它的對照組)。

**Align 對齊 canonical(跨浮層 SSOT)**:`align` 必須跟隨 trigger 在容器中的位置,**不是自由選擇**:

| Trigger 在容器 | `align` | 對齊行為 |
|---------------|---------|----------|
| **左側 / 左上**(page header left、sidebar filter button) | `"start"` | Popover 與 trigger 左邊緣對齊,向右展開 |
| **置中**(toolbar 中央、modal 內置中按鈕) | `"center"`(default)| Popover 與 trigger 中心對齊 |
| **右側 / 右上**(page header right、設定按鈕、overflow menu) | `"end"` | Popover 與 trigger 右邊緣對齊,向左展開 |

**為什麼**:Popover 通常比 trigger 寬。align 錯方向會 (1)溢出容器邊緣 / 被 viewport 裁切、(2)視覺上 popover「沒黏在 trigger 那一側」產生 disconnect，使用者以為兩者無關。因此 trigger 靠哪邊，浮層就跟著靠哪邊。

**SSOT 適用範圍(2026-04-20 精緻化)**:本規則是**「結構化浮層」的 canonical** —— Popover / DropdownMenu / Coachmark / SelectMenu 嚴格遵守(這些浮層寬度通常比 trigger 寬、且有結構化內容,錯方向必視覺 disconnect)。

**輕量浮層例外**:Tooltip / HoverCard 不適用此 canonical —— 兩者 predominantly hover 觸發、純展示(不互動或極少互動)、寬度隨內容自適應,Radix 預設 `align="center"` 即可涵蓋絕大多數情境。強行套 trigger-position alignment 反而破壞 Tooltip「貼合指標」的輕量感。這兩個 primitive 走自己的 spec canonical(通常 center + 小 sideOffset)。

**SelectMenu 特例**:SelectMenu 是 input-triggered,width 在 min/max 範圍內自動跟 input 同寬 → `align="start"`(對齊 input 左邊緣)在視覺上與「popover 跟 input 同寬」重疊,consumer 感知不到 alignment 差異。仍採用 canonical 以保 code 一致性,但視覺上是透明的。

其他結構化浮層 spec 若討論 align 應 pointer 指回本節。例外:蓋在錨點上的浮層不套本表(水平、垂直都置中於錨點),見下一節。

**蓋在錨點上(展開型)**(2026-11-24;`PopoverContent coverAnchor`):浮層**蓋在錨點上、中心 = 錨點中心**(水平 + 垂直),碰到視窗邊推回、離邊 `collisionPadding` 8(上一段「Viewport 邊距 canonical」同一個值);高度上限的可用高 = 視窗高 − 上下各 8(它不在錨點的哪一側,Radix 算的「觸發點那一側剩多少」不適用),`maxHeight` 照樣只能往更矮調;標題列固定、內文區自己捲(下方「邊界案例」極長內容同一條鏈)。
- **用途**:一格裡放不下、點「+N」展開那一格的全部內容 —— 浮層是那一格的放大版,所以以**那一格**(不是「+N」那顆鈕)為錨點、中心對齊。錨點用 `<PopoverAnchor virtualRef>` 給(例:月曆的那一格);「+N」可以是 `PopoverTrigger`(焦點歸還、`aria-expanded` 照舊)。
- **不套的兩條**:「觸發距離 canonical」(與觸發點隔 8)與「Align 對齊 canonical」(align 跟著觸發點位置)—— 浮層在錨點上,沒有「哪一側」與「隔多遠」;開著時 `side` / `align` / `sideOffset` / `alignOffset` / `avoidCollisions` / `collisionPadding` 不作用。
- **動畫**:沒有「從哪一側滑進來」,從自己的中心縮放淡入(其餘同一般 Popover,`overlayMotion`)。
- **錨點不在畫面上**(沒有版面 / 整個捲出視窗 / 整個被捲動區等裁切祖先裁掉):藏起來(看不到、點不到),不推回畫面上一個看不到錨點的地方。**判的是錨點本身**,不是浮層算好的位置:錨點還看得到、浮層上緣高過捲動區頂端(月曆第一週的格子)照畫。由 DS 判(`overlay-geometry.ts` `coverAnchorHidden`,純函式;判法同 Floating UI `hide` 的 `referenceHidden`:任一軸整個在裁切範圍外,<https://floating-ui.com/docs/hide>),蓋上時不交給 Radix 的 `hideWhenDetached` —— 它拿到的是下一條「實作」的虛擬矩形,不是錨點;`@radix-ui/react-popper` 1.4.0 起 hide 對裁切祖先判,拿虛擬矩形判會把第一週的「+N」清單藏掉(2026-12-03 下游回報,BL-214;DS 鎖的 1.2.8 只比視窗,測不到)。機械閘 `scripts/overlay-cover-anchor-invariant.mjs` V / D 列,CI 另在範圍內最新依賴上跑一次(`scripts/ds-range-latest-root.mjs`)。
- **實作**:Radix 只會把浮層貼在錨點某一側(`side` + `align`,`@radix-ui/react-popper` 1.2.8 `dist/index.mjs` 的 floating-ui `offset` / `shift` / `flip` 中介層),沒有置中蓋上的擺法 —— `PopoverAnchor` 交給 Radix 一個虛擬錨點,floating-ui 每次定位都問它的矩形,它回「浮層中心 = 錨點中心、碰邊推回」算好的左上角(`../../tokens/elevation/overlay-geometry.ts` `coverAnchorPosition`,純函式),`PopoverContent` 同時改成 bottom / start / 間距 0 / 不由 Radix 推回(`popover.tsx` `useCoverAwareAnchor`)。開啟、捲動、縮放視窗、浮層自己長高時 floating-ui 都會重算位置(`autoUpdate` 有觀察浮層尺寸);只有**換參考元素**要等 `virtualRef.current` 換了物件 —— Radix 才通知「錨點變了」、floating-ui 才換參考元素並重算(`@radix-ui/react-popper` 1.2.8 `dist/index.mjs:43-48`),所以 consumer 把 `virtualRef` 改指另一個元素時,交給 Radix 的包裝也跟著換一個 —— 浮層開著(含收起動畫中又被打開)時換錨點,浮層跟到新錨點,開不開 `coverAnchor` 都一樣。虛擬錨點的作法:Floating UI「Virtual elements」(<https://floating-ui.com/docs/virtual-elements>)。實作前 POC:6 種錨點位置 × 3 種內容高,中心與推回量誤差 0px(18 / 18),改回 Radix 預設的對照組 0 / 18;機械閘 `scripts/overlay-cover-anchor-invariant.mjs`(換錨點 = 其中的 M 列,不減少動態下量)。
- **世界級**(總帳研究;只列核對過的):Google Calendar 點「N more」開當天總覽,疊在該格上、水平置中、寬大於格(實測公開 embed:<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Toast UI「See more」水平置中、頂端對齊格子(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/dayGridMonth/gridCell.tsx>);MUI X Scheduler「More Events」蓋在格上、對齊按鈕左上(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/internals/components/more-events-popover/MoreEventsPopover.tsx>);FullCalendar 頂端對齊週列、左緣對齊日格(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/themes/classic/index.tsx>)。各家對位不一,「水平 + 垂直都置中」是 user 量過 Google 截圖後選的。
- **來源**:總帳 Q2(定) user 選「蓋在那一格上，定位依據是格子 (Recommended)」;Q2b(定) user 先問「還是其實應該是以格子為中心長？我不太確定到底是怎樣比較好」,量 Google 兩張截圖後選「以格子為中心(水平 + 垂直) (Recommended)」(選項與建議是 AI 擬的)。可用高「視窗高 − 上下各 8」、動畫從中心縮放、錨點不在畫面上時藏起來【AI 推導 2026-11-24】。

**結構化組合（可選）**：PopoverContent 外殼無內距，consumer 可選擇：
- **單一 body**:包 `<PopoverBody>` 取得 SurfaceBody canonical padding(左右 `px-loose`;上下由容器自己給 —— `data-layout-body="hug"`,底依最後一個東西與後面接不接 footer,值只住 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4 表(本規格不重述;2026-11-27 起後面接 PopoverFooter 的一般元素 = 48);`overlay-surface.spec.md` SSOT)
- **含標題**：組合 `<PopoverHeader>` + `<PopoverBody>`（下分隔線由 Header 提供）
- **含操作按鈕列**：再加 `<PopoverFooter>`（上分隔線由 Footer 提供）

**Dismiss 預設**(與 Dialog 一致):Popover **預設 dismissible** —— 點擊 trigger 外 / 按 Esc / 焦點被移到 content 樹之外(滑鼠點到別處、程式把焦點移走),三者任一皆關閉。由 Radix 內建 `onPointerDownOutside` / `onFocusOutside` / `onEscapeKeyDown` 行為提供,consumer 無需額外 wire。**鍵盤 Tab 不是離開的路**:面板裡按 Tab / Shift+Tab 在面板內繞圈、走不到 content 樹之外(見「A11y 預設」;2026-09-25 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。如需強制 modal(必須按 Close 才能關),傳 `modal={true}` 並在 Header 放 Close 按鈕;但這是例外,不是預設——Popover 的本質是「使用者可以忽略、繼續主流程」。

> **跨家族 SSOT pointer**:PopoverHeader 屬 **Padding-based overlay header 家族**;border / padding / dismiss size / tabsSlot(tabs 進 header 時 border auto-suppress + tabs size sm)的跨家族視覺契約 SSOT 詳 `patterns/header-canonical/header-canonical.spec.md`。本節僅 codify Popover 特有 close X v5 unbounded canonical。

**Close X 按鈕(2026-04-22 v5 unbounded canonical)**:所有 `PopoverHeader` 內建右上 X 按鈕,`<Button data-dismiss iconOnly dismiss size="sm" />` native sm(28 md / 32 lg)。透過 SurfaceHeader 的 v5 CSS rule 自動套負 margin 讓 layout 佔位;PopoverHeader 走 `COMPACT_HEADER_SLOT`(= calc(--font-body-size×1.5) = 21 = title line-box,衍生)→ 佔位 21(輕量 chrome,見 `popover.tsx` docblock),非 Dialog 的 24。`hideClose` prop 可讓 composition 元件(如 Coachmark)選擇隱藏。詳 `patterns/overlay-surface/overlay-surface.spec.md`「Chrome dismiss size canonical」。 標題列操作放 `<PopoverHeader actions={…}>`(與 × 之間的分隔線由 SurfaceHeader 放,`../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」右側按鈕位)。× 的讀屏名稱可用 `closeAriaLabel` 換(見「A11y 預設」)。標題位放可以就地改的 `InlineEdit`(不是 `PopoverTitle`)時,Header 加 `EDITABLE_TITLE_HEADER_SLOT`:× 佔位改成一列 sm 欄位高、標題欄尾端讓出欄位內距(`../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「可編輯標題的標題列」)。

**Header / Footer 高度 canonical**:padding-based(繼承 SurfaceHeader / SurfaceFooter),高度 = max(child layout) + 2×tight。header:slot 佔位 21(`COMPACT_HEADER_SLOT` = title line-box,衍生)→ max(21 title, 21 slot) + 2×12 = **45**,自然比 Dialog / Sheet 48 輕一級(`popover.tsx` PopoverHeader docblock + overlay-surface.tsx 對照);footer:SurfaceFooter **不**套 unbounded slot trick(僅 padding + `border-t`,見 `overlay-surface.spec.md`「為什麼 SurfaceHeader 是 padding-based」)→ 高度 = max(child layout) + 2×tight(sm action button 28 → **52** md)。詳 `tokens/uiSize/uiSize.spec.md`「Chrome header 選型 canonical」。

---

## Title typography canonical(non-modal 特化,2026-04-22 v4)

**PopoverTitle 用 `text-body font-medium`(14px),不是 Dialog / Sheet 的 `text-body-lg`(16px)**。這是針對 **non-modal 輕量浮層** 的視覺考量,跟 layout-space 鎖 md 同源的輕量 rationale。

**重量分級(world-class 共通 pattern)**:

| Overlay 類型 | Title typography | Rationale |
|------------|------------------|-----------|
| **Modal**(Dialog / Sheet)| `text-body-lg`(16px)| 重量級決策 surface,title 是決策 anchor,需視覺重量 |
| **Non-modal**(Popover / Coachmark / Tooltip / HoverCard)| `text-body`(14px)| 輕量浮層,可忽略、非阻斷,title 是輔助標籤不搶視覺重心 |

**為什麼分兩級**:Modal 是阻斷式的層,使用者必須先處理它,title 要撐起整個對話框、一眼看出「現在在做什麼」;non-modal 浮層可忽略、緊貼觸發點,title 只是輔助標籤,小一級才不會搶走周圍內容的重心。我方採 16 → 14 分級。

**Coachmark 的 PopoverTitle 消費**:Coachmark 的 header 小標籤(如 "新功能介紹" / "Tip 1 of 3")繼承 PopoverTitle 14px。Coachmark **body 內容的主 title**(長敘述型 "建立你的第一個 Workspace")另走 `text-body-lg`(見 `coachmark.tsx` CoachmarkBody 主 title `<h3>`)— 那是 body content 不是 chrome title,分離 concerns。

**禁止**:consumer 自己在 PopoverContent 裡手刻 `<h2 className="text-body-lg">` 當 title(繞 PopoverTitle 的 canonical)。若需要大 title,視為該用 Dialog 而非 Popover(選對元件)。

**內文字級**(2026-11-24):`PopoverContent` 與 `PopoverBody` 不設字級;Popover 經 Portal 掛在 `body` 底下,內文沒自己設字級的文字吃整頁預設字級(值與住處:`../../tokens/typography/typography.spec.md`「整頁預設字級」;外殼不另設的總則:`../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceBody」)。所以內文與上面的 PopoverTitle 同字級,標題靠 `font-medium` 區分(`../../tokens/typography/typography.spec.md`「同尺寸但不同角色的選法」)。2026-11-24 前整頁沒設字級,內文吃到瀏覽器預設、比標題大(例:Calendar 點事件開的 Popover)。

---

## 何時用

- **點擊觸發的輕量浮層**：filter panel、date picker 展開、設定 mini panel
- **需要放互動元素的浮層**：按鈕、輸入框、checkbox 群組
- **非 modal 的補充 UI**：使用者可以忽略並繼續主流程，不阻斷背景互動

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| hover 觸發（非點擊）| `HoverCard` | HoverCard 觸發是 hover，Popover 是點擊 |
| 純文字提示 | `Tooltip` | Tooltip 更輕量，適合純文字 |
| 需要阻斷背景的流程 | `Dialog` | Dialog 是 modal，Popover 非 modal |
| 操作選單（複製 / 刪除）| `DropdownMenu` | DropdownMenu 有 menu 語意 + 鍵盤導覽 |
| 選值下拉 | `Select` / `Combobox` | 下拉選單用專用元件，不自組 Popover + list |

---

## 與 Dialog 的分界

- **Popover**：non-modal 輕量浮層（filter / settings panel / mini 操作面板）——背景仍可互動
- **Dialog**：modal 阻斷互動（confirmation / form wizard / 需要完成才能繼續的流程）

**判斷法**：問「使用者可以 ignore 這個浮層、繼續使用主介面嗎？」可以 → Popover；不可以、必須處理才能繼續 → Dialog。

## 與 DropdownMenu 的分界

- **DropdownMenu**：有預設 item 結構（MenuItem list），語意是「從清單中選一個動作」— click 單一 item 即觸發 action,無 save CTA
- **Popover**：內容自由（任意 React 元素），可放按鈕、輸入框、圖表、form;支援「暫存選中狀態 + 明確 save CTA」

一顆按鈕彈出一份清單時用哪一種,照下一段兩步決定。

### 按鈕彈出的清單:選單、選單型清單、面板(2026-12-03 BL-213)

本段是唯一住處;`../DropdownMenu/dropdown-menu.spec.md`、`../SelectMenu/select-menu.spec.md`、`../../patterns/overlay-surface/overlay-surface.spec.md` 只放指標。**兩步決定完就定了,沒有第三步**(user 2026-12-02「前面兩點決定好之後不就一翻兩瞪眼了？」)。欄位觸發的選值(`Select` / `Combobox` / `PeoplePicker`)不在本段。

**第 1 步 業務要不要草稿**:勾了 / 點了就生效,還是按「套用」才生效?要草稿 = 這一批改動在按下套用前**不能**生效(例:篩選條件組好才重查;標籤一起存)。

**第 2 步**:

| 第 1 步 | 清單需要的東西 | 用 | 定義 | 正例 | 反例 |
|---|---|---|---|---|---|
| 勾了就生效 | 只有選單項 | `DropdownMenu` | 每一列是一個動作或一個開關(`DropdownMenuItem` / `CheckboxItem` / `RadioItem`);「＋ 新增…」「管理…」也是選單項:放最後、分隔線隔開;**選單裡不放 `Button`、輸入框** | 行事曆「新增 ▾」選活動或任務(`../Calendar/calendar.stories.tsx`「多個來源」);卡片「⋯」 | 選單底部擺一顆 `Button` |
| 勾了就生效 | 從一組值裡挑,另外要搜尋框或底部按鈕 | SelectMenu 型清單(`<SelectMenu>` 由按鈕觸發) | 勾了就生效;底部只放附加動作(`footer`,例「新增來源」開對話框),**不放套用**;何時用、API 見 `../SelectMenu/select-menu.spec.md`「何時用」 | 行事曆「來源」:每列勾 = 顯示那個來源的事件,底部「新增來源」 | 用 Popover + Command 自己拼(2026-12-03 前的「來源」);勾了就生效還擺「套用」 |
| 勾了就生效 | SelectMenu 也放不下的東西(拖曳排序、列內按鈕、搜尋以外的輸入框) | 面板(`Popover`) | 同下一列的面板,只是沒有套用【AI 推導 2026-12-03:SelectMenu 的列與底部裝不下這些,所以只剩面板;與 2026-12-03 逐一判過的四個面板一致】 | DataTable「欄位顯示」(搜尋 + 拖曳,`../DataTable/data-table-column-visibility-panel.tsx`);AI 面板「對話歷史」(搜尋 + 列內改名 / 刪除,`../AgentPanel/agent-panel.tsx`) | 為了放拖曳把手把選單項改成自製列塞進 `DropdownMenu` |
| 要草稿 | — | 面板(`Popover`):清單 + 底部「取消 / 套用」(或「清除 / 套用」);內容多改 `Dialog` / `Sheet`(本檔「禁止事項」第 3 條) | 面板裡的可勾清單走清單列、不用表單勾選框(`../../patterns/overlay-surface/overlay-surface.spec.md`「預設:浮層的 body 是一份可選清單 → 走選單列」:`Command` 包住、body 撤左右內距;**不要用 `CheckboxGroup` + 裸 `Checkbox` 自組**);footer 左右順序照同檔「選取類浮層的 footer 內容順序」 | 依狀態篩選:清除 + 套用(`../../stories-helpers/scene/status-filter-popover.tsx` `StatusFilterPopover`,範例要拿篩選浮層當示意時一律用這一份);選擇標籤:暫存 → 套用(`../Dialog/dialog.stories.tsx`「選擇標籤」,在對話框裡) | 要草稿卻做成勾了就生效的選單 |

**文意可見(獨立一條,不參與上面的選型)**:彈出內容在做什麼要直接看得到 —— 觸發鈕上的字,或彈出層頂端的標題(選單用群組標題、面板用標題列)。觸發鈕只有圖示、又不是「⋯」這類通用圖示時,彈出層**必須**有標題:tooltip 不能當唯一載體(`../Tooltip/tooltip.spec.md`「❌ 不要把 tooltip 當作必要資訊的唯一載體」)。群組標題只在**兩組以上**、或觸發鈕的字說不清楚清單是什麼時才加。正例:「來源」鈕的字已說清楚、只有一組 → 不加群組標題;反例:只有圖層圖示的鈕打開同一份來源清單、沒有標題,要滑到鈕上等 tooltip 才知道這是什麼。

**出處(2026-12-03 WebFetch 逐字核對)**:選單只裝選單項 —— WAI-ARIA 1.2 `menu` 的 Required Owned Elements 只有 `menuitem` / `menuitemcheckbox` / `menuitemradio`(可包在 `group` 裡)(<https://www.w3.org/TR/wai-aria-1.2/#menu>);Primer ActionMenu「the menu shouldn't include additional form elements like `button`, `input`, or `checkbox`」、「Don't add FormControls like a filterable input, use SelectPanel instead.」(<https://primer.style/product/components/action-menu/guidelines/>)。選單型清單 —— Primer SelectPanel 非 modal「saves the user's selections automatically」、footer「can include a link or button for additional actions」,modal「includes Save and Cancel buttons」(<https://primer.style/product/components/select-panel/guidelines/>);Atlassian PopupSelect `footer`「The footer content shown at the bottom of the popup, underneath the select options.」(<https://atlassian.design/components/select/popup-select/code>)。群組標題 —— Atlassian Dropdown menu「When using multiple dropdown item groups, provide a title for each group to help the user understand the menu's structure.」(<https://atlassian.design/components/dropdown-menu/usage>),單組的預設範例沒有標題(<https://atlassian.design/components/dropdown-menu/examples>);Primer SelectPanel「Each group can have a title」(同上 Primer SelectPanel 網址)。Material(M3 menus)指引頁是 JS 渲染、取不到正文(<https://m3.material.io/components/menus/guidelines>),MUI Menu 沒有 footer 參數(<https://mui.com/material-ui/react-menu/>)—— 不據以立規則。

**來源**:user 2026-12-02 提問(按鈕彈出的選單何時用 popover、何時用 select menu / dropdown menu)與四次追問(原話全文在待辦 BL-213 的 source);兩步判準與文意可見是 AI 擬的建議,user 2026-12-03「…判準一翻兩瞪眼就照你建議」採納。「SelectMenu 也放不下的東西 → 面板」那一列是 AI 推導(見表內)。機械:`scripts/overlay-story-contract-invariant.mjs` S15(Popover 裡是一份清單、卻沒有任何做不成選單項的東西 → 紅)。2026-12-03 前的舊判準 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

---

## 禁止事項

- ❌ **不把 Popover 當 Tooltip**：Tooltip 是 hover 觸發的純文字輔助，Popover 是 click 觸發的互動面板，語意與觸發模型不同
- ❌ **不用 Popover 做 confirmation dialog**：確認框必須阻斷背景互動,使用者不能忽略——那是 Dialog 的職責
- ❌ **不把內容多的操作疊成浮層裡的浮層**(2026-11-24 改寫):浮層裡再開浮層要**少用**,**不寫死層數**;內容多(要一次填寫多個欄位(表單)或篩選資料)改用 `Dialog` 或 `Sheet`,不再疊一層 Popover。閱讀為主、偶爾就地改一欄的詳情浮層不算內容多(`../InlineEdit/inline-edit.spec.md`「何時用」:「這個值大部分時間是被閱讀的,偶爾才編輯」)。
  - **允許的兩種用法**:(1) 浮層裡的表單控件自己開的選單 —— DS 已有:表格篩選面板(Popover)裡的 `Select` / `Combobox` / `DatePicker` 下拉(`../DataTable/data-table.spec.md`「L4:Advanced Filter(進階篩選 panel)」);(2) 清單浮層點一項,在那一項旁邊開它的詳情浮層 —— 擺法與 DS 已有的 `DropdownMenu` 子選單相同:開在上一層那一項旁邊(`../DropdownMenu/dropdown-menu.spec.md`),也就是那一項的右側、上緣對齊(`side="right"`、`align="start"`,間距用本元件預設 `sideOffset`),右側放不下由碰撞翻面翻到左側。行事曆格陣裡被點的事件也照這條開詳情(錨點 = 被點的那一段;`../Calendar/calendar.spec.md`「事件詳情浮層」位置,2026-11-26 user 決策 DT-DIRECTION(定))。
  - **鍵盤與點外面**:`Esc` 一次關一層、焦點回到開它的那一項,規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「`Esc` 一次只關最內層」;點外面怎麼關照 `../../patterns/overlay-surface/overlay-surface.spec.md`「A11y 預設」的「Esc / 點外面關閉」條 —— 用法 (2) 的詳情就算是產品畫在清單元件樹外的(錨點 = 被點的那一列),點它、焦點搬進它都不關清單;點兩層以外才全關(2026-11-24 起,同一條)。只有錨點的詳情浮層,關閉時把焦點還給那一列由 consumer 接:`onCloseAutoFocus={(e) => returnFocusToOpener(e, 那一列, { noTrigger: true })}`(`../../lib/overlay-focus-return.ts`)。
  - **世界級對照**:少用 / 避免 —— Carbon「Avoid nesting popovers or placing popovers within other popovers.」(<https://carbondesignsystem.com/components/popover/usage/>)、Fluent 2 設計站「Don’t nest popovers.」(<https://fluent2.microsoft.design/components/web/react/core/popover/usage>)、Atlassian Popup「Avoid nesting popups wherever possible.」(<https://atlassian.design/components/popup/usage>)。清單項在旁邊開子層 —— Atlassian Popup 的 Nested 範例:清單裡「More actions」那一項用 `placement="right-start"` 在旁邊開子 popup,同段寫「Nesting popups inside other popups works out of the box.」(<https://atlassian.design/components/popup/examples#nested>)。限 2 層 —— Fluent UI React v9「Don't use more than 2 levels of nested `Popovers`.」(<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-popover/stories/src/Popover/PopoverBestPractices.md>)、Atlassian Dropdown menu「limit the menu to two layers wherever possible」(<https://atlassian.design/components/dropdown-menu/usage>);DS 不照抄層數上限(見下方「來源」)。內容多改用更大的容器 —— Primer:menu 裡不能放表單元素,所以不能把 SelectPanel 跟 ActionMenu 組在一起,「Alternatively, you can open a Dialog.」(<https://primer.style/product/components/action-menu/guidelines/>);Carbon「Consider using a modal or a different experience instead.」(<https://carbondesignsystem.com/components/popover/usage/>);Fluent 2 設計站:內容重要或太多時「include it on the main page or in another surface like a panel」(<https://fluent2.microsoft.design/components/web/react/core/popover/usage>)。
  - **來源**:user 2026-11-24 問「需要限制嗎？世界級的設計都有限制層數？我認為可以建議少用，但不確定是否要限制層數」,選「建議少用，不寫死層數 (Recommended)」(選項與建議是 AI 擬的)。「內容多 = 要一次填寫多個欄位(表單)或篩選資料 → `Dialog` / `Sheet`」的分界【AI 推導 2026-11-24;「一次填寫(表單)」與「閱讀為主的詳情不算」兩句是同日依 `../InlineEdit/inline-edit.spec.md`「何時用」與「何時不用」末條(多欄位一次編輯 → 表單)補的】,依上一條「內容多改用更大的容器」那三筆。2026-11-24 前的舊禁令(AI 補寫、無出處,與 DS 現況及閘 `scripts/overlay-nested-dismiss-invariant.mjs` 矛盾)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

---

## 邊界案例

- **實作 —— 極長內容**:PopoverContent 的高度上限 = 觸發點那一側的可用高(Radix 算到碰撞邊界、已扣 collisionPadding);**`maxHeight`(數字 px 或字串)只能再往更矮調**,傳再大也不超出視窗 —— 公式與常數的唯一住處 `../../tokens/elevation/elevation.spec.md`「浮層高度上限」(popover.tsx#PopoverContent 讀它,2026-11-24 起;之前是 class 寫死可用高、沒有 `maxHeight`),body 包 `<PopoverBody>`(SurfaceBody `flex-1 min-h-0 overflow-y-auto`)→ viewport 太小時 header / footer 留在視窗內、body 內捲。中間 wrapper 的 flex chain 規則見 `../../patterns/overlay-surface/overlay-surface.spec.md`「Viewport-aware scroll chain invariant」。
- **Viewport 邊緣**:`collisionPadding = 8` 自動推開(見「Viewport 邊距 canonical」);左右側浮層兩側都放不下時改到下方 / 上方或推回(見「左右兩側都放不下」)。
- **錨點只露一小條**(2026-12-07,BL-233 依賴升版回歸):一般擺法(不蓋上)的錨定浮層 —— Popover / DropdownMenu(含右鍵選單)/ HoverCard / Tooltip —— 錨點看不看得到由 DS 判、以 DS 的結果為準(`../../lib/overlay-anchor-visibility.ts`),兩關任一關看不到就藏(看不到、點不到)。**① 視窗**:定位用的那一個(PopoverAnchor 或 Trigger;右鍵選單 = 按下的那一點)離視窗邊只露不到 `collisionPadding`(含整個在視窗外)→ 藏 —— **= 升版前行為原樣**:`@radix-ui/react-popper` 1.2.8 的 `hideWhenDetached` 只比視窗、扣 `collisionPadding`(<https://unpkg.com/@radix-ui/react-popper@1.2.8/dist/index.mjs> 82–87、126 行:`boundary` 預設空陣列、`padding: collisionPadding`),例:右鍵點在離視窗底 8px 內,選單不畫(beta.160 同)。**② 捲動區等裁切祖先**:錨點在捲動區裡只露一小條 → 照畫、點得到 —— **這是修回**:1.2.8 不看裁切祖先;1.4 起 `hideWhenDetached` 對裁切祖先判且扣 `collisionPadding`(<https://unpkg.com/@radix-ui/react-popper@1.4.1/dist/index.mjs> 171–186 行),錨點只露 6px 就把浮層藏掉、焦點卻已移進去(DataTable 篩選面板 420 寬的人員選單)。錨點沒有版面或整個被裁掉 → 藏,不扣邊距(`../../tokens/elevation/overlay-geometry.ts` `coverAnchorHidden`,與上方「蓋在錨點上」的「錨點不在畫面上」同一支;Floating UI `hide` 的 `referenceHidden`,<https://floating-ui.com/docs/hide>)。【AI 推導:「整個被捲動區裁掉才藏」= 現行鎖檔 1.4.1 的行為,升版前 1.2.8 照畫;依 `../ContextMenu/context-menu.spec.md`「怎麼收起」既有一句「DS 的錨定浮層在錨點不在畫面上時藏起來、不指著別處」,沒有 user 原話】② 判的錨點 = 登記處的 anchor → virtualRef → Trigger:右鍵選單判**整個觸發區**(ContextMenuTrigger 為了密度登記的),不是定位用的那一點(`../ContextMenu/context-menu.tsx` `ContextMenuAnchor`)—— 指標打開時那一點寬高都是 0,判它會被「沒有版面」判成看不到,滑鼠打開的選單就一律隱形。錨點失去版面時不畫出來仍照 `../Tooltip/tooltip.spec.md`「錨點失去版面」。機械閘 `scripts/overlay-cover-anchor-invariant.mjs` P 列。
- **寬度(`width`,2026-11-15)**:不傳 = 18rem(`w-72`,畫面不變);**數字 = px 固定寬,夾在視窗內**(`min(…, 100vw − 2rem)`,`../../tokens/elevation/overlay-geometry.ts` `OVERLAY_VIEWPORT_MAX_WIDTH`,與表格三個工具面板同一份);**`"hug"` = 跟內容**(裡面的面板自己決定寬:`DataTableSortManager` / `DataTableFilterPanel`,以及指定了 `width` 的 `DataTableColumnVisibilityPanel` —— `../DataTable/data-table.spec.md`「工具面板的寬度」)。名字與值域照 user「尺寸:甲」(`../../../ds-canonical/references/props-naming.md`「尺寸參數」);依據是決策頁 r9「照既有原則直接做」的「Sheet、Popover 加寬度參數」(「要設定的值走元件參數」4甲 推得出來;**預選、user 未逐字選**,user 只回了 7 題、沒有提出異議)。2026-11-15 前只能寫 `className="w-80"` / `"w-auto"`(沒有型別;className 仍可用)。閘 `scripts/data-table-panel-reset-clear-invariant.mjs` (6)。
- **最小寬(`minWidth`,2026-12-02,BL-198)**:px 數字,只能把下限往上拉;不傳 = 沒有下限(畫面不變)。名字與「只拉下限」的契約同 `DropdownMenuContent` / `SelectMenu` 的 `minWidth`(`../../../ds-canonical/references/props-naming.md`「尺寸參數」)。跟 `width="hug"` 一起用 = 跟內容、但至少這麼寬;**浮層的 body 是一份選單列時給 240**【AI 推導,由 BL-198 行事曆來源選單推廣】= SelectMenu 預設下限 15rem(`../SelectMenu/select-menu.spec.md`「視覺 vs 語意」),同一份選單列不因為裝在 Popover 裡就比 SelectMenu 窄。夾在視窗內(`OVERLAY_VIEWPORT_MAX_WIDTH`);視窗比下限還窄時下限優先(CSS min-width 勝 max-width,與 SelectMenu 相同)。首個用處:`../Calendar/calendar.stories.tsx`「多個來源」的來源選單。
- **浮層裡再開浮層**:少用、不寫死層數;內容多改用 `Dialog` / `Sheet`(見「禁止事項」)。
- **Dark mode**:殼走 semantic token 自動 adapt(見 `color.spec.md`)。
- **Density**:layout-space 鎖 `md`(header / footer padding 精簡);ui-size 跟觸發點那一區(見「定位」段;Trigger 與 Anchor 都登記,區間 DatePicker 只用 Anchor 也照樣讀得到)。
- **空內容 / loading / error / validation ownership**:Popover shell **不擁有**這些狀態——由 `PopoverBody` 內的 consumer 內容層負責:空狀態放 `<Empty>`、載入放 `<Skeleton>`、錯誤放 `<Alert>`、表單驗證放 `<Field>` 的 `FieldError`。structural pattern 的職責邊界 SSOT 見 `../../patterns/overlay-surface/overlay-surface.spec.md` SurfaceBody「邊界」段(loading / error / empty 屬 consumer 內容層)。
- **disabled ownership**:Popover 容器無 disabled 態;trigger 的 disabled 由 trigger 元件自管(`<Button disabled>`),content 內控件各自的 disabled 由該控件負責(對應 `StateBehavior` story「職責邊界」段)。

---

## A11y 預設

焦點 / 鍵盤 / ARIA 行為分兩層——**DS 覆寫**(改 Radix 預設)與 **Radix 內建**(沿用)：

- **開啟焦點(DS 覆寫)**：DS 以 `onOpenAutoFocus` 覆寫底層 primitive 的預設 autofocus(見 `popover.tsx` `handlePopoverOpenAutoFocus`),開啟時把焦點落在 body 第一個**表單控件**(`input` / `textarea` / `select` / `button` / DS 下拉的 `role="combobox"` 觸發欄位,排除右上 close X、停用的、不在 Tab 路上的 —— `tabindex="-1"`、隱藏、在 `aria-hidden` 裡,例:Select 的表單鏡像輸入框;RadioGroup / SegmentedControl / Tabs 這類 roving 群組整組算一個控件、落選中的那一項,同 `../Dialog/dialog.spec.md`「A11y 預設」開啟落點;比對住 `../../lib/focus-after-trigger.ts` `firstOpenFocusTarget`,2026-12-04 起與 Dialog / Sheet 同一支);查無表單控件時退回 footer 按鈕,再無則落在 content 容器(`role="dialog"`)本身。原預設會先 focus 右上 close X,DS 覆寫以避免觸發 tooltip leak，selector 與 `dialog.tsx handleOpenAutoFocus` 共用同一套 DS canonical。**注意**:(1) 若移除此 default handler,行為會回退成底層預設 focus close X;(2) selector 只認表單控件——body 若只含 `a[href]` / `[tabindex]` / `contenteditable` 類可聚焦內容,焦點會落在 content 容器而非該內容,consumer 需自傳 `onOpenAutoFocus` 指定要聚焦的元素。
- **關閉返回(Radix 內建 + DS 補沒有觸發點的那一種)**:有 `PopoverTrigger` 時關閉照 Radix 還給觸發點;**沒有觸發點**(`PopoverAnchor` 定位、普通按鈕或受控 `open` 開的)時,`PopoverContent` 預設在開啟那一刻記下開啟者、關閉時還給它(Esc 收起、在浮層裡選完收起都還;指標按在浮層與開啟者以外的地方收起 = 使用者把注意力移到別處,不搶;開啟者所在的那一層還開著就還給開啟者本身)—— 2026-11-27 前 Radix 沒有東西可還,焦點掉到 body(產品 canary 回報 H20),DS 自家用錨點開的浮層只好逐處手動補。實作與 Dialog 同一支 `../../lib/overlay-focus-return.ts` `useTriggerlessFocusReturn`(規則住 `ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」);consumer 自己在 `onCloseAutoFocus` 還了(或 `preventDefault()`)就不再接手,不會還兩次。閘 `scripts/escape-and-focus-contract-invariant.mjs` F-popover-anchor / F-popover-anchor-outside
- **Esc 關閉(Radix 內建 + DS 守門)**：按 Esc 自動關閉並返回焦點。Radix 呼叫 `onEscapeKeyDown` 之後、沒被 `preventDefault` 就關(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/dismissable-layer/src/dismissable-layer.tsx#L102-L110>);`PopoverContent` 的 `onEscapeKeyDown` 經 `../../lib/overlay-escape.ts` `withOverlayEscape` 判定「這一下 Esc 由誰處理」:**輸入法組字中**不關(那一下是在取消選字);**面板裡焦點所在的控件宣告了自己還有一層**(改過的欄位、鍵盤搬到一半的排序條件 / 欄位)→ 那一下留給控件、面板不關,下一下才關 —— 一次只少一層,規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」;控件在這一層**外面**(可打字的 DatePicker 欄位握著焦點、日曆浮層開著)→ 浮層才是最內層,照舊只關浮層、欄位的草稿不動。這幾下 consumer 傳的 `onEscapeKeyDown` 都不會被呼叫,其餘照常轉呼叫。Dialog / Sheet / FileViewer 同一支
- **收起動畫不延後焦點歸還**(2026-10-21,r1b fields N1):焦點在**關閉的那一刻**就還(內容的 `data-state` 變成 `closed`),淡出中的內容 `inert`(Tab、點擊都進不去),真正卸載時不再搬第二次 —— 修前 Radix 等收起動畫播完、FocusScope 卸載才還,Esc 後 150ms 內按 Tab 會被吃掉(焦點停在原欄位,或可搜尋 Select 掉到 body)。實作 `../../lib/overlay-focus-return.ts` `useExitStartFocusReturn`(PopoverContent 掛;還給誰照舊由 consumer 的 `onCloseAutoFocus` 與 Radix 非 modal 的預設決定,只改時機;Root / Trigger 經 DS 包一層登記觸發點節點,Radix 的 context 不外露)
- **Tab 留在面板裡(Radix 內建,modal / non-modal 皆同)**:焦點在面板裡的可 Tab 元素上時,在最後一格按 Tab 回到第一格、在第一格按 Shift+Tab 回到最後一格,鍵盤走不出面板(面板裡沒有可 Tab 的元素、焦點落在 content 容器本身時,Tab 原地不動);要離開面板 = 按 Esc(焦點回 trigger)。機制:Radix Popover 內容的 FocusScope `loop: true`(`@radix-ui/react-popover` 1.1.15 `dist/index.mjs:225-226`;non-modal 時 `trapped: false`,見下一條)。這就是 W3C 對話框的規則 ——「Like non-modal dialogs, modal dialogs contain their tab sequence. That is, Tab and Shift + Tab do not move focus outside the dialog.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L29-L30>),而 Popover content 本身就是 `role="dialog"`(2026-09-25 更正經過,待辦總帳 B11 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
- **Focus trap(Radix 內建,僅 modal)**:`modal={true}` 時連滑鼠點外面 / 程式移焦都出不去(`trapped: true`),焦點鎖在 content 內
- **點外 / 焦點被移走即關(Radix 內建,non-modal)**:non-modal 不 trap 的意思是**滑鼠點到別處、程式把焦點移走**時焦點可以離開,一離開就由 DismissableLayer 觸發 dismiss 自動關閉——這是 dismiss-on-focus-out 機制,**不是**「Tab 可以走出去」。**DS 覆寫(2026-11-24)**:從這一層開出來的另一層(錨點在這一層裡、比這一層晚開,含它再往下開的層)不算外面 —— 判準 `../../lib/overlay-nesting.ts`,規則住 `../../patterns/overlay-surface/overlay-surface.spec.md`「Esc / 點外面關閉」
- **例外:選單類浮層按 Tab = 收起並往下走**:DropdownMenu 選單與單選下拉(Select / PeoplePicker single)不是對話框,開著按 Tab 收起、焦點從觸發鈕往下(Shift+Tab 往上)走;規則在各自 spec(`../SelectMenu/select-menu.spec.md`「A11y 預設」、`../DropdownMenu/dropdown-menu.spec.md`),來源 = 待辦總帳 B11。多選下拉(有全選鈕)面板裡有按鈕 / 搜尋框,是對話框型,照上面「Tab 留在面板裡」
- **ARIA(Radix 內建)**：trigger 自動 `aria-expanded` / `aria-controls`，content `role="dialog"`
- **Accessible name(DS 覆寫)**:Radix Popover 沒有 Radix Dialog Title 式的自動接線,content `role="dialog"` 預設**無 accessible name**。DS 以 context 補同機制(見 `popover.tsx` `PopoverTitleContext`):`<PopoverTitle>` 掛載時自動把 id 接上 content 的 `aria-labelledby`;consumer 自傳 `aria-label` / `aria-labelledby` 一律優先
- **× 的讀屏名稱(DS 覆寫)**:`PopoverHeader` 右上 × 的名稱取值順序 = `closeAriaLabel` 參數 > `I18nProvider` 的 `popover.close` > DS 預設「關閉」(`../../lib/i18n/README.md`「Fallback chain」);不傳時照舊念「關閉」。用途:元件自己收讀屏字串的地方逐個換(例:`../Calendar/calendar.spec.md`「字串可覆寫」裡清單 / 詳情的關閉),全站換語言仍用 `I18nProvider`。命名照 DS 既有的「動作 + AriaLabel」(Notice `dismissAriaLabel`、Tag `removeAriaLabel`):Popover 的 × 是關閉浮層,屬 `onClose` 那一類(`../../../ds-canonical/references/props-naming.md`「關閉 / 移除類 callback canonical」),dismiss 留給「通知被忽略」;全 DS 沒有別的 `closeAriaLabel`。外部同樣以 close 命名這顆鈕的名字:Carbon Modal `closeButtonLabel`(<https://github.com/carbon-design-system/carbon/blob/3be33b4539b52fd859d80a318be552635794e2af/packages/react/src/components/Modal/Modal.tsx#L95-L98>)、Fluent UI Panel `closeButtonAriaLabel`(<https://github.com/microsoft/fluentui/blob/2898be4be6f8c01fcdd2ade8951bfd547ba156fa/packages/react/src/components/Panel/Panel.types.ts#L138-L141>)。閘:`popover.anatomy.stories.tsx` `EditableTitleHeaderProbe` 的 play(story-demo-focus 執行;傳了念傳入值、沒傳念「關閉」)

焦點與 accessible name 的 DS 覆寫 default 已 wire 在 `PopoverContent`(consumer 可傳自己的 `onOpenAutoFocus` override),保留 Radix `data-state` 屬性即可。**無 `<PopoverTitle>` 的 naked popover 需 consumer 自傳 `aria-label`**,否則 `role="dialog"` 無 accessible name。

---

## Inspector

`Inspector` 提供互動 Controls 即時切換 PopoverContent 六個關鍵維度:`side` / `align`(12 種定位組合;撞到視窗邊自動翻到另一側)、`sideOffset`(與 trigger 距離)、`width`(288 / 320 / 384 —— 2026-11-15 起是 PopoverContent 真的 `width` prop,之前是 story 自己的 className 字串)、`showHeader` / `showFooter`(chrome 結構開關)。內容區由 consumer 決定,Inspector 聚焦容器層級的可試玩 prop(對齊 `sheet.spec.md`「Inspector」canonical);浮層內容 = 範例共用的「依狀態篩選」(`../../stories-helpers/scene/status-filter-popover.tsx`,展示 / 設計規格 / 設計原則同一份)。2026-11-29 前另有 `PlacementMatrix` 12 格 side × align 矩陣,12 個浮層全關著、點了才看得到,教的與 Inspector 相同,併入 Inspector;Header / Body / Footer padding 屬 `overlay-surface` SSOT,由 `ColorMatrix` 的 token 表 + 該 pattern spec 覆蓋。

對應 anatomy story:保留 `Overview` + `Inspector` + `ColorMatrix` + `SizeMatrix`(寬度 `width` 對照表 + `sideOffset`) + `StateBehavior`(open / close / animation) + 元件特有 `EditableTitleHeader`(可編輯標題的標題列) + `Accessibility`;另有 test-only `EditableTitleHeaderProbe`(× 讀屏名稱與可編輯標題列幾何的量測,不進側欄與文件頁)。

---

## 相關

- `../HoverCard/hover-card.spec.md` — hover 觸發的對應浮層
- `../Tooltip/tooltip.spec.md` — 純文字提示
- `../Dialog/dialog.spec.md` — 需要阻斷的 modal
- `../DropdownMenu/dropdown-menu.spec.md` — 有 menu 語意的操作選單
- `../SelectMenu/select-menu.spec.md` — SelectMenu 消費 Popover 作為浮層容器
- `../Coachmark/coachmark.spec.md` — Coachmark 為 Popover 的 composition pattern(無 header / 有 media / footer justify-between),共用所有 overlay-surface SSOT
- Radix Popover primitive — `@radix-ui/react-popover`
- `../../patterns/overlay-surface/overlay-surface.spec.md` — Header / Body / Footer padding SSOT（Dialog + Popover 共用）

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `calendar-parts.spec.md`
- `calendar.spec.md`
- `coachmark.spec.md`
- `data-table.spec.md`
- `dialog.spec.md`
- `dropdown-menu.spec.md`
- `hover-card.spec.md`
- `overlay-chrome-sizing.spec.md`
- `overlay-surface.spec.md`
- `select-menu.spec.md`
- `tooltip.spec.md`
