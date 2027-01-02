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

**視覺對齊 Dialog**：外殼 token 與 Dialog 完全一致（`bg-surface-raised` / `border-border` / `rounded-lg` / `elevation-200`）。差別兩點:(1) Popover 是 non-modal 輕量浮層,不阻斷背景;(2) **layout-space 鎖 `md`** — header / footer padding 不隨頁面放大;**ui-size 不鎖、跟觸發點那一區** — 內部控件跟觸發點同一檔(user「浮層密度:跟按鈕」,`tokens/density/density.spec.md`「浮層跟觸發點」、`lib/overlay-density.tsx`)。

**Content size canonical**:Popover 內欄位(Input / Select / Checkbox)與 footer 按鈕用哪一檔 size,只住 `../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Size canonical」表的 Popover 列(本檔不重述檔位);那一檔的實際高度跟觸發點那一區的 ui-size 走(上一段)。`PopoverBody` / `PopoverFooter` 裡沒寫 size 的會自動拿到那一檔、明寫的優先(2026-12-18;機制與邊界只住同檔「沒寫 size 時由區域給」)。其餘細節:
- Chrome corner buttons(close X / refresh / dismiss)→ `patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」(sm native + v5 trick)
- Row inline action(panel list row 內 Eye / drag / suffix toggle)→ `patterns/element-anatomy/inline-action.spec.md`「尺寸對照」table(md = 16+18 hover bg)
- 頁尾按鈕的 variant 與順序 → `action-bar.spec.md`;尺寸見上一段

**觸發距離**:值、出處(user 原話)與例外只住 `../../tokens/elevation/elevation.spec.md`「浮層間距（sideOffset）」,本檔不重述;PopoverContent 預設接 `overlay-geometry.ts` 的 `OVERLAY_SIDE_OFFSET`。Popover 自己的例外:蓋在錨點上的浮層(`coverAnchor`)沒有「與觸發點的間距」,見下方「蓋在錨點上(展開型)」。

**Viewport 邊距 canonical**:值與例外只住 `../../tokens/elevation/elevation.spec.md`「浮層間距（sideOffset）」的「視窗邊緣碰撞」;貼近視窗邊時自動推開,consumer 不需傳。(`sideOffset` 管浮層與觸發點,它管浮層與視窗。)

**擺放(哪一側、align、左右兩側都放不下)**:規則只住 `../../tokens/elevation/elevation.spec.md`「擺放」(每個錨定浮層共用)—— 第 2 條 Align 對齊、第 3 條左右兩側都放不下。`popover.tsx` 經 `../../lib/overlay-placement.ts` `useOverlayPlacement` 掛上,改擺時內容帶 `data-side-fallback`;包在欄位類選單裡(SelectMenu / DatePicker / TimePicker)時 align 由 DS 判。例外:蓋在錨點上的浮層不套,見下一節。

**蓋在錨點上(展開型)**(2026-11-24;`PopoverContent coverAnchor`):浮層**蓋在錨點上、中心 = 錨點中心**(水平 + 垂直),碰到視窗邊推回、離邊 `collisionPadding` 8(上一段「Viewport 邊距 canonical」同一個值);高度上限的可用高 = 視窗高 − 上下各 8(它不在錨點的哪一側,Radix 算的「觸發點那一側剩多少」不適用),`maxHeight` 照樣只能往更矮調;標題列固定、內文區自己捲(下方「邊界案例」極長內容同一條鏈)。
- **用途**:一格裡放不下、點「+N」展開那一格的全部內容 —— 浮層是那一格的放大版,所以以**那一格**(不是「+N」那顆鈕)為錨點、中心對齊。錨點用 `<PopoverAnchor virtualRef>` 給(例:月曆的那一格);「+N」可以是 `PopoverTrigger`(焦點歸還、`aria-expanded` 照舊)。
- **不套的兩條**:觸發距離(與觸發點隔 8,`../../tokens/elevation/elevation.spec.md`「浮層間距（sideOffset）」)與 Align 對齊(align 跟著觸發點位置,`../../tokens/elevation/elevation.spec.md`「擺放」第 2 條)—— 浮層在錨點上,沒有「哪一側」與「隔多遠」;開著時 `side` / `align` / `sideOffset` / `alignOffset` / `avoidCollisions` / `collisionPadding` 不作用。
- **動畫**:沒有「從哪一側滑進來」,從自己的中心縮放淡入(其餘同一般 Popover,`overlayMotion`)。
- **錨點不在畫面上**(沒有版面 / 整個捲出視窗 / 整個被捲動區等裁切祖先裁掉):藏起來(看不到、點不到),不推回畫面上一個看不到錨點的地方。**判的是錨點本身**,不是浮層算好的位置:錨點還看得到、浮層上緣高過捲動區頂端(月曆第一週的格子)照畫。由 DS 判(`overlay-geometry.ts` `coverAnchorHidden`;判法同 Floating UI `hide` 的 `referenceHidden`:任一軸整個在裁切範圍外,<https://floating-ui.com/docs/hide>),不交給 Radix 的 `hideWhenDetached` —— 它拿到的是下一條「實作」的虛擬矩形,會把第一週的「+N」清單藏掉。閘 `scripts/gates/browser/overlay-cover-anchor-invariant.mjs` V / D 列,CI 另在範圍內最新依賴上跑一次(`scripts/gates/static/ds-range-latest-root.mjs`)。
- **實作**:Radix 只會把浮層貼在錨點某一側(`side` + `align`,`@radix-ui/react-popper` 1.5.1 `dist/index.mjs:174-184` 的 floating-ui `offset` / `shift` / `flip` 中介層),沒有置中蓋上的擺法 —— `PopoverAnchor` 交給 Radix 一個虛擬錨點,floating-ui 每次定位都問它的矩形,它回「浮層中心 = 錨點中心、碰邊推回」算好的左上角(`../../tokens/elevation/overlay-geometry.ts` `coverAnchorPosition`,純函式),`PopoverContent` 同時改成 bottom / start / 間距 0 / 不由 Radix 推回(`popover.tsx` `useCoverAwareAnchor`)。虛擬錨點的作法:Floating UI「Virtual elements」(<https://floating-ui.com/docs/virtual-elements>)。
- **開著時換錨點**:開啟、捲動、縮放視窗、浮層自己長高時 floating-ui 都會重算位置(`autoUpdate` 有觀察浮層尺寸);只有**換參考元素**要等 `virtualRef.current` 換了物件 —— Radix 才通知「錨點變了」、floating-ui 才換參考元素並重算(`@radix-ui/react-popper` 1.5.1 `dist/index.mjs:96-101`;同一組另有 `PopoverTrigger` 時另見「邊界案例」的「PopoverAnchor 與 PopoverTrigger 並存」),所以 consumer 把 `virtualRef` 改指另一個元素時,交給 Radix 的包裝也跟著換一個 —— 浮層開著(含收起動畫中又被打開)時換錨點,浮層跟到新錨點,開不開 `coverAnchor` 都一樣。閘同上 M 列(不減少動態下量)。
- **世界級**(只列核對過的,各家對位不一;月曆規格也指到這裡):Google Calendar 點「N more」開當天總覽,疊在該格上、水平置中、寬大於格(實測公開 embed:<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Toast UI「See more」水平置中、頂端對齊格子(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/dayGridMonth/gridCell.tsx>);MUI X Scheduler「More Events」蓋在格上、對齊按鈕左上(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/internals/components/more-events-popover/MoreEventsPopover.tsx>);FullCalendar 頂端對齊週列、左緣對齊日格(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/themes/classic/index.tsx>)。「水平 + 垂直都置中」是 user 量過 Google 截圖後選的。
- **來源**:總帳 Q2(定) user 選「蓋在那一格上，定位依據是格子 (Recommended)」;Q2b(定) user 先問「還是其實應該是以格子為中心長？我不太確定到底是怎樣比較好」,量 Google 兩張截圖後選「以格子為中心(水平 + 垂直) (Recommended)」(選項與建議是 AI 擬的)。可用高「視窗高 − 上下各 8」、動畫從中心縮放、錨點不在畫面上時藏起來【AI 推導 2026-11-24】。

**結構化組合（可選）**：PopoverContent 外殼無內距，consumer 可選擇：
- **單一 body**:包 `<PopoverBody>` 取得 SurfaceBody canonical padding(左右 `px-loose`;上下由容器自己給 —— `data-layout-body="hug"`,底依最後一個東西與後面接不接 footer,值只住 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4 表(本規格不重述;2026-11-27 起後面接 PopoverFooter 的一般元素 = 48);`overlay-surface.spec.md` SSOT)
- **含標題**：組合 `<PopoverHeader>` + `<PopoverBody>`（下分隔線由 Header 提供）
- **含操作按鈕列**：再加 `<PopoverFooter>`（上分隔線由 Footer 提供）

**Dismiss 預設**(與 Dialog 一致):Popover **預設 dismissible** —— 點擊 trigger 外 / 按 Esc / 焦點被移到 content 樹之外(滑鼠點到別處、程式把焦點移走),三者任一皆關閉,consumer 不用接。**鍵盤 Tab 不是離開的路**:在面板內繞圈(見「A11y 預設」)。必須處理才能繼續的內容改用 `Dialog`;`modal={true}` 只讓背景點不到、焦點鎖在面板內,Esc 與點外面仍會關。

> 不在本檔的:標頭家族的邊框、內距 → `patterns/header-canonical/header-canonical.spec.md`(分頁列 `tabsSlot` 只有 Dialog / Sheet / 右側面板有,`PopoverHeader` 不收);× 的尺寸、佔位與標題列高的算法 → `patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」。

**Close X 按鈕**:`PopoverHeader` 內建右上 ×(`<Button data-dismiss iconOnly dismiss size="sm" />`,28 md / 32 lg,在標題列只佔一行標題的高 21);`hideClose` 只給自己另有關閉鈕的組合元件用。
- 讀屏名稱用 `closeAriaLabel` 換(見「A11y 預設」)。
- 標題列操作放 `<PopoverHeader actions={…}>`(與 × 之間的分隔線由 SurfaceHeader 放,`../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」右側按鈕位)。
- 標題位放可以就地改的 `InlineEdit`(不是 `PopoverTitle`)時,Header 加 `EDITABLE_TITLE_HEADER_SLOT`:× 佔位改成一列 sm 欄位高、標題欄尾端讓出欄位內距(`../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「可編輯標題的標題列」)。

**Header / Footer 高度 canonical**:都由內距撐高、不寫死。header **45**(標題行高 21 + 上下 tight;比 Dialog / Sheet 輕一級);footer = 最高的子項 + 2×tight(sm 按鈕 28 → **52** md),不套 × 的佔位算法(`overlay-chrome-sizing.spec.md`「為什麼 SurfaceHeader 是 padding-based」)。

---

## Title typography canonical(non-modal 特化,2026-04-22 v4)

標題 `text-body font-medium`(14px);與 Dialog / Sheet 的分級見 `../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Overlay title typography canonical」。

**Coachmark 的 PopoverTitle 消費**:Coachmark 選填的 header 是類別小標籤(`kind`,預設文字「使用技巧」/「新功能介紹」;步數不在 header、在 footer,`../Coachmark/coachmark.spec.md`「Anatomy」),繼承 PopoverTitle 14px。Coachmark **body 內容的主 title**(長敘述型 "建立你的第一個 Workspace")另走 `text-body-lg`(見 `coachmark.tsx` CoachmarkBody 主 title `<h3>`)— 那是 body content 不是 chrome title,分離 concerns。

**禁止**:consumer 自己在 PopoverContent 裡手刻 `<h2 className="text-body-lg">` 當 title(繞 PopoverTitle 的 canonical)。若需要大 title,視為該用 Dialog 而非 Popover(選對元件)。

**內文字級**:`PopoverContent` 與 `PopoverBody` 不設字級,內文沒自己設的吃整頁預設字級(`../../tokens/typography/typography.spec.md`「整頁預設字級」;外殼不另設的總則 `../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceBody」)。所以內文與上面的 PopoverTitle 同字級,標題靠 `font-medium` 區分(`../../tokens/typography/typography.spec.md`「同尺寸但不同角色的選法」)。

---

## 何時用

- **點擊觸發的輕量浮層**：filter panel、date picker 展開、設定 mini panel
- **需要放互動元素的浮層**：按鈕、輸入框、要按「套用」才生效的可勾清單(寫法見「按鈕彈出的清單:選單、選單型清單、面板」)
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

**判斷法**：問「使用者可以 ignore 這個浮層、繼續使用主介面嗎？」可以 → Popover(背景仍可互動);不可以、必須處理才能繼續 → Dialog。側板、引導、頁面內面板也在候選時,照 `../Dialog/dialog.spec.md`「對話框、側板、浮層、引導:用哪一個」四題。

## 與 DropdownMenu 的分界

- **DropdownMenu**：有預設 item 結構（MenuItem list），語意是「從清單中選一個動作」— click 單一 item 即觸發 action,無 save CTA
- **Popover**：內容自由（任意 React 元素），可放按鈕、輸入框、圖表、form;支援「暫存選中狀態 + 明確 save CTA」

一顆按鈕彈出一份清單時用哪一種,照下一段兩步決定。

### 按鈕彈出的清單:選單、選單型清單、面板(2026-12-03 BL-213)

本段是唯一住處;`../DropdownMenu/dropdown-menu.spec.md`、`../SelectMenu/select-menu.spec.md`、`../../patterns/overlay-surface/overlay-surface.spec.md` 只放指標。**兩步決定完就定了,沒有第三步**(user 2026-12-02「前面兩點決定好之後不就一翻兩瞪眼了？」)。欄位觸發的選值(`Select` / `Combobox` / `PeoplePicker`)不在本段。彈出的不是清單(例:調欄寬的滑桿)一律是面板(`Popover`),第 1 步與「文意可見」照用:拖了就生效 → 不放套用,要草稿 → 底部「取消 / 套用」;「重設」放底部按鈕列(`../../patterns/overlay-surface/overlay-surface.spec.md`「底部區域:按鈕列 vs 列式」),按下改草稿還是當場生效見 `../Slider/slider.spec.md`「何時用」【AI 推導】。

**第 1 步 業務要不要草稿**:勾了 / 點了就生效,還是按「套用」才生效?要草稿 = 這一批改動在按下套用前**不能**生效(例:篩選條件組好才重查;標籤一起存)。

**第 2 步**:

| 第 1 步 | 清單需要的東西 | 用 | 定義 | 正例 | 反例 |
|---|---|---|---|---|---|
| 勾了就生效 | 只有選單項 | `DropdownMenu` | 每一列是一個動作或一個開關(`DropdownMenuItem` / `CheckboxItem` / `RadioItem`);「＋ 新增…」「管理…」也是選單項:放最後、分隔線隔開;**選單裡不放 `Button`、輸入框** | 行事曆「新增 ▾」選活動或任務(`../Calendar/calendar.stories.tsx`「多個來源」);卡片「⋯」 | 選單底部擺一顆 `Button` |
| 勾了就生效 | 從一組值裡挑,另外要搜尋框或底部按鈕 | SelectMenu 型清單(`<SelectMenu>` 由按鈕觸發) | 勾了就生效;底部只放附加動作(`footer`,例「新增來源」開對話框),**不放套用**;何時用、API 見 `../SelectMenu/select-menu.spec.md`「何時用」 | 行事曆「來源」:每列勾 = 顯示那個來源的事件,底部「新增來源」 | 用 Popover + Command 自己拼(2026-12-03 前的「來源」);勾了就生效還擺「套用」 |
| 勾了就生效 | SelectMenu 也放不下的東西(拖曳排序、列內按鈕、搜尋以外的輸入框) | 面板(`Popover`) | 同下一列的面板,只是沒有套用【AI 推導 2026-12-03:SelectMenu 的列與底部裝不下這些,所以只剩面板;與 2026-12-03 逐一判過的四個面板一致】 | DataTable「欄位顯示」(搜尋 + 拖曳,`../DataTable/data-table-column-visibility-panel.tsx`);AI 面板「對話歷史」(搜尋 + 列內改名 / 刪除,`../AgentPanel/agent-panel.tsx`) | 為了放拖曳把手把選單項改成自製列塞進 `DropdownMenu` |
| 要草稿 | — | 面板(`Popover`):清單 + 底部「取消 / 套用」(或「清除 / 套用」);還要再開一層才放得下時改 `Dialog` / `Sheet`(本檔「禁止事項」第 3 條) | 面板裡的可勾清單走清單列、不用表單勾選框(`../../patterns/overlay-surface/overlay-surface.spec.md`「預設:浮層的 body 是一份可選清單 → 走選單列」:`Command` 包住、body 撤左右內距;**不要用 `CheckboxGroup` + 裸 `Checkbox` 自組**);footer 左右順序照同檔「選取類浮層的 footer 內容順序」 | 依狀態篩選:清除 + 套用(`../../stories-helpers/scene/status-filter-popover.tsx` `StatusFilterPopover`,範例要拿篩選浮層當示意時一律用這一份);選擇標籤:暫存 → 套用(`../Dialog/dialog.stories.tsx`「選擇標籤」,在對話框裡) | 要草稿卻做成勾了就生效的選單 |

**文意可見(獨立一條,不參與上面的選型)**:彈出內容在做什麼要直接看得到 —— 觸發鈕上的字,或彈出層頂端的標題(選單用群組標題、面板用標題列)。觸發鈕只有圖示、又不是「⋯」這類通用圖示時,彈出層**必須**有標題:tooltip 不能當唯一載體(`../Tooltip/tooltip.spec.md`「❌ 不要把 tooltip 當作必要資訊的唯一載體」)。群組標題只在**兩組以上**、或觸發鈕的字說不清楚清單是什麼時才加。正例:「來源」鈕的字已說清楚、只有一組 → 不加群組標題;反例:只有圖層圖示的鈕打開同一份來源清單、沒有標題,要滑到鈕上等 tooltip 才知道這是什麼。

**出處**(2026-12-03 逐字核對):
- 選單只裝選單項:WAI-ARIA 1.2 `menu` 的 Required Owned Elements 只有 `menuitem` / `menuitemcheckbox` / `menuitemradio`(可包在 `group` 裡)(<https://www.w3.org/TR/wai-aria-1.2/#menu>);Primer ActionMenu「the menu shouldn't include additional form elements like `button`, `input`, or `checkbox`」、「Don't add FormControls like a filterable input, use SelectPanel instead.」(<https://primer.style/product/components/action-menu/guidelines/>)。
- 選單型清單:Primer SelectPanel 非 modal「saves the user's selections automatically」、footer「can include a link or button for additional actions」,modal「includes Save and Cancel buttons」(<https://primer.style/product/components/select-panel/guidelines/>);Atlassian PopupSelect `footer`「The footer content shown at the bottom of the popup, underneath the select options.」(<https://atlassian.design/components/select/popup-select/code>)。
- 群組標題:Atlassian Dropdown menu「When using multiple dropdown item groups, provide a title for each group to help the user understand the menu's structure.」(<https://atlassian.design/components/dropdown-menu/usage>),單組的預設範例沒有標題(<https://atlassian.design/components/dropdown-menu/examples>);Primer SelectPanel「Each group can have a title」(同上 Primer SelectPanel 網址)。

**來源**:user 2026-12-02 提問(按鈕彈出的選單何時用 popover、何時用 select menu / dropdown menu)與四次追問(原話全文在待辦 BL-213 的 source);兩步判準與文意可見是 AI 擬的建議,user 2026-12-03「…判準一翻兩瞪眼就照你建議」採納。「SelectMenu 也放不下的東西 → 面板」那一列是 AI 推導(見表內)。機械:`scripts/gates/browser/overlay-story-contract-invariant.mjs` S15(Popover 裡是一份清單、卻沒有任何做不成選單項的東西 → 紅)。2026-12-03 前的舊判準 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

---

## 禁止事項

- ❌ **不把 Popover 當 Tooltip**：Tooltip 是 hover 觸發的純文字輔助，Popover 是 click 觸發的互動面板，語意與觸發模型不同
- ❌ **不用 Popover 做 confirmation dialog**：確認框必須阻斷背景互動,使用者不能忽略——那是 Dialog 的職責
- ❌ **不把內容多的操作疊成浮層裡的浮層**(2026-11-24 改寫):浮層裡再開浮層要**少用**,**不寫死層數**;內容多(在浮層裡還要再開一層才放得下的表單)改用 `Dialog` 或 `Sheet`,不再疊一層 Popover。閱讀為主、偶爾就地改一欄的詳情浮層不算內容多(`../InlineEdit/inline-edit.spec.md`「何時用」:「這個值大部分時間是被閱讀的,偶爾才編輯」)。
  - **允許的兩種用法**:(1) 浮層裡的表單控件自己開的選單 —— DS 已有:表格篩選面板(Popover)裡的 `Select` / `Combobox` / `DatePicker` 下拉(`../DataTable/data-table.spec.md`「L4:Advanced Filter(進階篩選 panel)」);(2) 清單浮層點一項,在那一項旁邊開它的詳情浮層 —— 擺法與 DS 已有的 `DropdownMenu` 子選單相同:開在上一層那一項旁邊(`../DropdownMenu/dropdown-menu.spec.md`),也就是那一項的右側、上緣對齊(`side="right"`、`align="start"`,間距用本元件預設 `sideOffset`),右側放不下由碰撞翻面翻到左側。行事曆格陣裡被點的事件也照這條開詳情(錨點 = 被點的那一段;`../Calendar/calendar.spec.md`「事件詳情浮層」位置,2026-11-26 user 決策 DT-DIRECTION(定))。
  - **鍵盤與點外面**:`Esc` 一次關一層、焦點回到開它的那一項,規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「`Esc` 一次只關最內層」;點外面怎麼關照 `../../patterns/overlay-surface/overlay-surface.spec.md`「A11y 預設」的「Esc / 點外面關閉」條 —— 用法 (2) 的詳情就算是產品畫在清單元件樹外的(錨點 = 被點的那一列),點它、焦點搬進它都不關清單;點兩層以外才全關(2026-11-24 起,同一條)。只有錨點的詳情浮層,關閉時把焦點還給那一列由 consumer 接:`onCloseAutoFocus={(e) => returnFocusToOpener(e, 那一列, { noTrigger: true })}`(`../../lib/overlay-focus-return.ts`)。
  - **世界級對照**(層數上限各家有人寫 2 層,DS 不照抄,見「來源」):
    - 少用 / 避免:Carbon「Avoid nesting popovers or placing popovers within other popovers.」(<https://carbondesignsystem.com/components/popover/usage/>)、Fluent 2 設計站「Don’t nest popovers.」(<https://fluent2.microsoft.design/components/web/react/core/popover/usage>)、Atlassian Popup「Avoid nesting popups wherever possible.」(<https://atlassian.design/components/popup/usage>)。
    - 清單項在旁邊開子層:Atlassian Popup 的 Nested 範例,清單裡「More actions」那一項用 `placement="right-start"` 在旁邊開子 popup,同段寫「Nesting popups inside other popups works out of the box.」(<https://atlassian.design/components/popup/examples#nested>)。
    - 限 2 層:Fluent UI React v9「Don't use more than 2 levels of nested `Popovers`.」(<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-popover/stories/src/Popover/PopoverBestPractices.md>)、Atlassian Dropdown menu「limit the menu to two layers wherever possible」(<https://atlassian.design/components/dropdown-menu/usage>)。
    - 內容多改用更大的容器:Primer ActionMenu「Alternatively, you can open a Dialog.」(<https://primer.style/product/components/action-menu/guidelines/>)、Carbon「Consider using a modal or a different experience instead.」(<https://carbondesignsystem.com/components/popover/usage/>)、Fluent 2 設計站「include it on the main page or in another surface like a panel」(<https://fluent2.microsoft.design/components/web/react/core/popover/usage>)。
  - **來源**:user 2026-11-24 問「需要限制嗎？世界級的設計都有限制層數？我認為可以建議少用，但不確定是否要限制層數」,選「建議少用，不寫死層數 (Recommended)」(選項與建議是 AI 擬的)。「內容多 = 在浮層裡還要再開一層才放得下的表單 → `Dialog` / `Sheet`」的分界【AI 推導 2026-11-24;2026-12-22 收窄】,依上一條「內容多改用更大的容器」。

---

## 邊界案例

- **實作 —— 極長內容**:PopoverContent 的高度上限 = 觸發點那一側的可用高(Radix 算到碰撞邊界、已扣 collisionPadding;四側都放不下、整塊推回視窗內時是視窗高 − 上下各 8,elevation.spec.md「擺放」第 4 步);**`maxHeight`(數字 px 或字串)只能再往更矮調**,傳再大也不超出視窗(公式與常數的唯一住處 `../../tokens/elevation/elevation.spec.md`「浮層高度上限」)。body 包 `<PopoverBody>`(SurfaceBody `flex-1 min-h-0 overflow-y-auto`)→ 視窗太矮時 header / footer 留在視窗內、body 內捲;中間 wrapper 的 flex chain 規則見 `../../patterns/overlay-surface/overlay-surface.spec.md`「Viewport-aware scroll chain invariant」。
- **Viewport 邊緣**:`collisionPadding = 8` 自動推開(見「Viewport 邊距 canonical」);左右側浮層兩側都放不下時改到下方 / 上方或推回(`../../tokens/elevation/elevation.spec.md`「擺放」第 3 條)。
- **錨點只露一小條**(2026-12-07,BL-233):一般擺法(不蓋上)的錨定浮層 —— Popover / DropdownMenu(含右鍵選單)/ HoverCard / Tooltip —— 錨點看不看得到由 DS 判、以 DS 的結果為準(`../../lib/overlay-anchor-visibility.ts`),兩關任一關看不到就藏(看不到、點不到)。藏不是關:`open` 不變,錨點捲回看得到的地方就自己再出現。焦點在裡面時留在裡面(BL-1234):捲回來接著用,`Esc` 照常收起、還給觸發點。看不到時按其他鍵只把觸發點捲回畫面、那一下不執行(不能讓人執行看不到的東西);`Tab` 照常,文字欄裡打的字照收(`Enter` 除外)。
  - **① 視窗**:定位用的那一個(PopoverAnchor 或 Trigger;右鍵選單 = 按下的那一點)有一截在視窗外、露出來的不到 `collisionPadding`(8;含整個在視窗外)→ 藏。**整個在視窗裡的,離邊再近也照畫**(2026-12-26):在視窗邊緣按右鍵、貼邊的細把手、靠邊的文字游標都看得到,浮層自己照樣推回到離視窗邊 8。【AI 推導:2026-12-07 起寫的是「離視窗底 8px 內,選單不畫」,那是照搬 Radix 的結果;世界級都不藏:Radix 自己的右鍵選單不傳 `hideWhenDetached`(<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L251-L258>);Base UI 判錨點看不看得到時不扣邊距(<https://unpkg.com/@base-ui/react@1.0.0/utils/hideMiddleware.js>);MUI 只把選單推回離邊 16、不藏(<https://github.com/mui/material-ui/blob/e6780ad2aca4dffb311ada5f04ad071d255b4723/packages/mui-material/src/Popover/Popover.js#L230-L270>)】
  - **② 捲動區等裁切祖先**:只露一小條 → 照畫、點得到;沒有版面或整個被裁掉 → 藏,**不扣邊距**(`../../tokens/elevation/overlay-geometry.ts` `coverAnchorHidden`,與上方「蓋在錨點上」的「錨點不在畫面上」同一支;Floating UI `hide` 的 `referenceHidden`,<https://floating-ui.com/docs/hide>)。為什麼不跟 ① 一樣扣 8:捲動區裡的錨點常只露幾 px,一扣就把浮層藏掉、焦點卻已移進去。【AI 推導:「整個被捲動區裁掉才藏」= 現行鎖檔 1.5.1 的行為(1.4.3 起),升版前 1.2.8 照畫;依 `../ContextMenu/context-menu.spec.md`「怎麼收起」既有一句「DS 的錨定浮層在錨點不在畫面上時藏起來、不指著別處」,沒有 user 原話】
    - **黏在捲動區邊上的東西蓋住的那幾條也算看不到**(2026-12-23):捲動區掛 `data-covered-edges` 時,`scroll-padding` 就是被蓋住的寬(DataTable 的釘選欄與黏頂表頭),錨點整個在那底下 = 藏;錨點自己在黏住的那一塊裡(釘選欄的「⋮」、表頭選單)那一軸不扣。機械閘 `scripts/gates/browser/data-table-header-scroll-sync.mjs` B9。
    - ② 判的錨點 = 登記處的 anchor → virtualRef → Trigger:右鍵選單判**整個觸發區**(ContextMenuTrigger 為了密度登記的),不是定位用的那一點(`../ContextMenu/context-menu.tsx` `ContextMenuAnchor`)—— 指標打開時那一點寬高都是 0,判它會被「沒有版面」判成看不到,滑鼠打開的選單就一律隱形。錨點失去版面時不畫出來仍照 `../Tooltip/tooltip.spec.md`「錨點失去版面」。機械閘 `scripts/gates/browser/overlay-cover-anchor-invariant.mjs` P 列。
  - **才剛打開,錨點就捲到看不到 → 收起,不是藏**(2027-01-02,BL-1629):還在快捲就點列上的「⋯」,按下去時那一列還在,畫面一更新就捲走了。這一份還沒給人看過,留著只會把焦點放在看不到的地方,再按 `Esc` 整張表跳回那一列。所以打開後 12 個影格內(約 0.2 秒,`../../lib/watch-shift.ts` `STILL_FRAMES`)錨點看不到就收起,焦點還給觸發點、畫面不動;看過一陣子才捲走的,照上面只是藏起來、按 `Esc` 捲回那一列(BL-1234)。
    - 只管 Popover 與 DropdownMenu,用 Popover 做的(Select、Combobox、DatePicker 等)也跟著。右鍵選單一捲動就收起(`../ContextMenu/context-menu.spec.md`「怎麼收起」);HoverCard / Tooltip 不是按了才開,不適用。
    - 打開的那一刻錨點本來就看不到的(由程式打開、焦點停在捲走的按鈕上按 `Enter`)照上面藏起來:捲回來或按任一個鍵就看得到。用鍵盤打開的,收起時照舊把觸發點捲回畫面(焦點不可被遮住,`../../lib/overlay-focus-return.ts` 檔頭)。
    - 對照:AG Grid 37.0.0 收起格裡的浮層時也把焦點還給格、不捲動(`this.eCell.focus({ preventScroll: true })`,<https://unpkg.com/ag-grid-community@37.0.0/dist/package/main.esm.mjs> 13939 行)。【AI 推導:幾個影格算「才剛打開」、還沒看過就收起】
    - 機械閘 `scripts/gates/browser/data-table-row-under-pointer-invariant.mjs`。
  - **③ 蓋回可見只限 DS 判的就是 Radix 定位用的那一個**(2026-12-18,BL-665):Radix 寫在 popper 外殼上的錨點大小(`--radix-popper-anchor-width` / `--radix-popper-anchor-height`,<https://unpkg.com/@radix-ui/react-popper@1.5.1/dist/index.mjs> 186–193 行)寬高**都是** 0、DS 判的那一個卻有大小 → 兩者不是同一個(例:錨點停在已脫離的舊觸發鈕;浮層開著時 consumer 只改 `virtualRef.current`、沒有重畫,舊節點又已脫離 —— Radix 只在 PopoverAnchor 重畫時讀它),DS 不把 Radix 藏起的浮層蓋回可見,不畫在視窗左上角 `(0, sideOffset)`;寬或高只有一邊是 0 的游標錨點(文字裡 @ 提及的位置)照 ①② 判、不誤藏,右鍵選單定位用的那一點(兩邊都 0×0)也照判。機械閘 `scripts/gates/browser/overlay-placement-invariant.mjs` A 列。【AI 推導:依同段「不指著別處」與 `../ContextMenu/context-menu.spec.md`「怎麼收起」既有一句,沒有 user 原話】
- **PopoverAnchor 與 PopoverTrigger 並存**(2026-12-18,BL-665,workspace 回報;2026-12-19 BL-667):同一組有 `PopoverAnchor`(`virtualRef` 或元素錨點,元素錨點寫在 `PopoverTrigger` 前面或後面都一樣)時,浮層貼 PopoverAnchor 定位、Trigger 只管開關 —— Radix 有自訂錨點時 Trigger 不再當錨點(<https://unpkg.com/@radix-ui/react-popover@1.4.1/dist/index.mjs> 117 行 `context.hasCustomAnchor ? trigger : <PopperAnchor asChild>`)。
  - 元素 `<PopoverAnchor asChild>` 寫在 `<PopoverTrigger>` 前面時也一樣,寫的順序不限:每次重畫由 Radix 把錨點交回 PopoverAnchor(<https://unpkg.com/@radix-ui/react-popper@1.5.1/dist/index.mjs> 96–101 行)。1.5.0 以前不會,所以相依範圍的下緣是 `@radix-ui/react-popover` ^1.4.1(它釘 popper 1.5.1)。
  - 同一組有 `PopoverAnchor virtualRef` 時,React 19 開發模式(StrictMode 掛載重放)與 `<Activity>` 由藏到顯之後也一樣貼 PopoverAnchor,不得停在已卸下的第一顆觸發鈕上(量成 0×0,浮層畫在視窗左上角 `(0, sideOffset)`)。
  - 機械閘 `scripts/gates/browser/overlay-placement-invariant.mjs` A 列(React 19 開發版)。【AI 推導:沒有 user 原話,依 Radix 上面那一行與本段「錨點只露一小條」① 已寫的「定位用的那一個(PopoverAnchor 或 Trigger)」】
- **寬度(`width`,2026-11-15)**:不傳 = 18rem(`w-72`),這時 className 仍可用;**數字 = px 固定寬,夾在視窗內**(`min(…, 100vw − 2rem)`,`../../tokens/elevation/overlay-geometry.ts` `OVERLAY_VIEWPORT_MAX_WIDTH`,與表格三個工具面板同一份);**`"hug"` = 跟內容**(裡面的面板自己決定寬:`DataTableSortManager` / `DataTableFilterPanel`,以及指定了 `width` 的 `DataTableColumnVisibilityPanel` —— `../DataTable/data-table.spec.md`「工具面板的寬度」)。名字與值域照 user「尺寸:甲」(`../../../ds-canonical/references/props-naming.md`「尺寸參數」);加這個參數是決策頁 r9 的**預選、user 未逐字選**。閘 `scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs` (6)。
- **最小寬(`minWidth`,2026-12-02,BL-198)**:px 數字,只能把下限往上拉;不傳 = 沒有下限(畫面不變)。名字與「只拉下限」的契約同 `DropdownMenuContent` / `SelectMenu` 的 `minWidth`(`../../../ds-canonical/references/props-naming.md`「尺寸參數」)。跟 `width="hug"` 一起用 = 跟內容、但至少這麼寬;**浮層的 body 是一份選單列時給 240**【AI 推導,由 BL-198 行事曆來源選單推廣】= SelectMenu 預設下限 15rem(`../SelectMenu/select-menu.spec.md`「視覺 vs 語意」),同一份選單列不因為裝在 Popover 裡就比 SelectMenu 窄。夾在視窗內(`OVERLAY_VIEWPORT_MAX_WIDTH`);視窗比下限還窄時下限優先(CSS min-width 勝 max-width,與 SelectMenu 相同)。首個用處:`../Calendar/calendar.stories.tsx`「多個來源」的來源選單。
- **浮層裡再開浮層**:少用、不寫死層數;內容多改用 `Dialog` / `Sheet`(見「禁止事項」)。
- **Dark mode**:殼走 semantic token 自動 adapt(見 `color.spec.md`)。
- **Density**:layout-space 鎖 `md`(header / footer padding 精簡);ui-size 跟觸發點那一區(見「定位」段;Trigger 與 Anchor 都登記,區間 DatePicker 只用 Anchor 也照樣讀得到)。
- **空內容 / loading / error / validation ownership**:Popover shell **不擁有**這些狀態——由 `PopoverBody` 內的 consumer 內容層負責:空狀態放 `<Empty>`、載入放 `<Skeleton>`、錯誤放 `<Alert>`、表單驗證放 `<Field>` 的 `FieldError`。structural pattern 的職責邊界 SSOT 見 `../../patterns/overlay-surface/overlay-surface.spec.md` SurfaceBody「邊界」段(loading / error / empty 屬 consumer 內容層)。
- **disabled ownership**:Popover 容器無 disabled 態;trigger 的 disabled 由 trigger 元件自管(`<Button disabled>`),content 內控件各自的 disabled 由該控件負責(對應 `StateBehavior` story「停用、載入與錯誤」段)。

---

## A11y 預設

焦點 / 鍵盤 / ARIA 行為分兩層——**DS 覆寫**(改 Radix 預設)與 **Radix 內建**(沿用)：

- **開啟焦點(DS 覆寫)**：落點規則同 `../Dialog/dialog.spec.md`「A11y 預設」開啟落點(body 裡看得到的第一個欄位 → body 第一個可用的控件 → footer 按鈕 → 說明圖示 ⓘ → content 容器本身;同一支 `firstOpenFocusTarget`);產品要停在別的地方也照那一段。不用 Radix 預設,因為它會先 focus 右上 ×、順帶叫出提示。Popover 自己的三點:
  - body = `PopoverBody`,或自己組的、帶 `data-popover-body` 的那一區(例:DataTable 欄位顯示面板釘在清單上方、不跟清單捲的搜尋框)。自己組 body 要用 `PopoverBody`、不用裸 `SurfaceBody`,否則找不到 body,會落在標題列的按鈕;閘 `scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs` (7)。
  - 只認控件:body 只含 `a[href]` / `[tabindex]` / `contenteditable` 這類內容時焦點落在 content 容器,要聚焦哪一個由 consumer 用 `onOpenAutoFocus` 指定。
  - 欄位類浮層(Select / Combobox / DatePicker / TimePicker)不照這條,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三。
- **關閉返回**:關閉的那一刻就還、不等收起動畫(`../../../ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」)。有 `PopoverTrigger` → 還給觸發點;**沒有觸發點**(`PopoverAnchor` 定位、普通按鈕或受控 `open` 開的)→ 還給開啟那一刻記下的開啟者(Esc、選完收起都還;指標按在浮層與開啟者以外的地方收起 = 使用者把注意力移到別處,不搶)。consumer 自己在 `onCloseAutoFocus` 還了(或 `preventDefault()`)就不再接手。實作與 Dialog 同一支 `../../lib/overlay-focus-return.ts`(`useTriggerlessFocusReturn` / `useExitStartFocusReturn`);閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-popover-anchor / F-popover-anchor-outside。
- **Esc 關閉**：按 Esc 關閉並返回焦點,**一次只少一層**,規則同 `../Dialog/dialog.spec.md`「A11y 預設」Esc 關閉(同一支 `../../lib/overlay-escape.ts` `withOverlayEscape`):輸入法組字中不關;面板裡焦點所在的控件還有自己的一層(改過的欄位、鍵盤搬到一半的排序條件 / 欄位)→ 那一下留給控件,下一下才關。Popover 多一種:控件在這一層**外面**(可打字的 DatePicker 欄位握著焦點、日曆浮層開著)→ 浮層才是最內層,照舊只關浮層、欄位的草稿不動。
- **Tab 留在面板裡(Radix 內建,modal / non-modal 皆同)**:焦點在面板裡的可 Tab 元素上時,在最後一格按 Tab 回到第一格、在第一格按 Shift+Tab 回到最後一格,鍵盤走不出面板(面板裡沒有可 Tab 的元素、焦點落在 content 容器本身時,Tab 原地不動);要離開面板 = 按 Esc(焦點回 trigger)。這就是 W3C 對話框的規則 ——「Like non-modal dialogs, modal dialogs contain their tab sequence. That is, Tab and Shift + Tab do not move focus outside the dialog.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L29-L30>),而 Popover content 本身就是 `role="dialog"`(2026-09-25 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」)。
- **Focus trap(Radix 內建,僅 modal)**:`modal={true}` 時連滑鼠點外面 / 程式移焦都出不去(`trapped: true`),焦點鎖在 content 內
- **點外 / 焦點被移走即關(Radix 內建,non-modal)**:**滑鼠點到別處、程式把焦點移走**時焦點可以離開,一離開就自動關閉;**不是**「Tab 可以走出去」。JSX 寫在這一層裡面的另一個浮層不算外面,不管錨在哪裡。**DS 覆寫(2026-11-24)**:從這一層開出來的另一層(錨點在這一層裡、比這一層晚開,含它再往下開的層)也不算外面 —— 判準 `../../lib/overlay-nesting.ts`,規則住 `../../patterns/overlay-surface/overlay-surface.spec.md`「Esc / 點外面關閉」
- **例外:選單類浮層按 Tab = 收起並往下走**(DropdownMenu、單選下拉);多選下拉的搜尋框在浮層裡時照上面「Tab 留在面板裡」,在欄位裡時照頁面順序走、浮層收起。兩類怎麼分住 `../../../ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時按 `Tab`」。
- **ARIA(Radix 內建)**：trigger 自動 `aria-expanded` / `aria-controls`，content `role="dialog"`
- **內容自己給 `id` 時,觸發鈕的 `aria-controls` 指到那個 `id`(DS 覆寫)**【AI 推導 2026-12-27】:Radix 寫的是它自己產的 id,指不到東西;指不到,DS 拿它找浮層的地方(按住 `Enter`、並存對話框的捲動、收合列的焦點接力)也會找不到。DropdownMenu 同一條
- **Accessible name(DS 覆寫)**:`<PopoverTitle>` 掛載時自動把 id 接上 content 的 `aria-labelledby`(`popover.tsx` `PopoverTitleContext`;Radix Popover 沒有這條接線);consumer 自傳 `aria-label` / `aria-labelledby` 一律優先。**沒有 `<PopoverTitle>` 的浮層要自傳 `aria-label`**,否則 `role="dialog"` 沒有名字。
- **× 的讀屏名稱(DS 覆寫)**:取值順序 = `closeAriaLabel` 參數 > `I18nProvider` 的 `popover.close` > DS 預設「關閉」(`../../lib/i18n/README.md`「Fallback chain」)。參數用在逐個換(例:`../Calendar/calendar.spec.md`「字串可覆寫」裡清單 / 詳情的關閉),全站換語言用 `I18nProvider`。名字用 close、不用 dismiss:Popover 的 × 是關閉浮層,屬 `onClose` 那一類(`../../../ds-canonical/references/props-naming.md`「關閉 / 移除類 callback canonical」)。閘:`popover.anatomy.stories.tsx` `EditableTitleHeaderProbe` 的 play。


---

## 焦點離開網頁也收

焦點不在面板裡時,從頁面第一格按 Shift+Tab、從最後一格按 Tab 走到瀏覽器的工具列,浮層跟著收起,不留在畫面上(DS 覆寫,BL-911)。內容掛著的期間在頁首與頁尾各放一個看不見的護欄;沒打開的 Popover 不多放任何東西。

---

## Inspector

`Inspector` 切換 PopoverContent 六個關鍵維度:`side` / `align`(12 種定位組合;放不下時照 `../../tokens/elevation/elevation.spec.md`「擺放」)、`sideOffset`(與 trigger 距離)、`width`(288 / 320 / 384)、`showHeader` / `showFooter`。浮層內容 = 範例共用的「依狀態篩選」(`../../stories-helpers/scene/status-filter-popover.tsx`,展示 / 設計規格 / 設計原則同一份)。Header / Body / Footer padding 屬 `overlay-surface`,由 `ColorMatrix` 的 token 表 + 該 pattern spec 覆蓋。

對應 anatomy story:保留 `Overview` + `Inspector` + `ColorMatrix` + `SizeMatrix`(寬度 `width` 對照表) + `StateBehavior`(open / close / animation) + 元件特有 `EditableTitleHeader`(可編輯標題的標題列) + `Accessibility`;另有 test-only `EditableTitleHeaderProbe`(× 讀屏名稱與可編輯標題列幾何的量測,不進側欄與文件頁)。

---

## 相關

- `../HoverCard/hover-card.spec.md` — hover 觸發的對應浮層
- `../Tooltip/tooltip.spec.md` — 純文字提示
- `../Dialog/dialog.spec.md` — 需要阻斷的 modal
- `../DropdownMenu/dropdown-menu.spec.md` — 有 menu 語意的操作選單
- `../SelectMenu/select-menu.spec.md` — SelectMenu 消費 Popover 作為浮層容器
- `../Coachmark/coachmark.spec.md` — Coachmark 為 Popover 的 composition pattern(header 選填、可有 media、footer 放步數與按鈕;結構以該檔「Anatomy」為準),共用所有 overlay-surface SSOT
- Radix Popover primitive — `@radix-ui/react-popover`
- `../../patterns/overlay-surface/overlay-surface.spec.md` — Header / Body / Footer padding SSOT（Dialog + Popover 共用）
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/popover.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `calendar-parts.spec.md`
- `calendar.spec.md`
- `coachmark.spec.md`
- `command.spec.md`
- `dialog.spec.md`
- `header-canonical.spec.md`
- `hover-card.spec.md`
- `overlay-surface.spec.md`
- `select-menu.spec.md`
