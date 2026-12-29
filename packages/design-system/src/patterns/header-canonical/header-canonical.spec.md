---
pattern: header-canonical
family: self-contained  # 跨元件 header 規則 SSOT,非 row element
scope: cross-component header anatomy + 設計原則(公開 Pattern,對標 item-anatomy)— chrome + overlay families
benchmark:
  - GitHub Primer PageHeader: https://primer.style/components/page-header/react — hasBorder auto-suppress when Navigation slot contains UnderlineNav
  - Ant Design Tabs: https://ant.design/components/tabs — "Large size tabs are usually used in page header, and small size could be used in Modal"
  - Material UI Tabs: https://mui.com/material-ui/react-tabs/ — Box wrapper draws border, Tabs itself does not (counter-pattern)
  - IBM Carbon Tabs: https://carbondesignsystem.com/components/tabs/usage — defining line is implementation team responsibility, not part of line tabs component
  - Material Design v1/v2 Tabs: https://m1.material.io/components/tabs.html — 48dp default height single size, 2dp indicator
  - Mantine Tabs: https://mantine.dev/core/tabs/ — default variant includes bottom border (self-contained)
---

# Header Canonical 設計原則

> **Foundational SSOT rationale**(行數上限以 `check_file_size_budget.sh` 的 case 表為準,本檔走一般 spec 那一檔):本 pattern 統一**所有 header 家族**(chrome page header + overlay header)的視覺契約 — border ownership / padding / 高度策略 / tabs 連動 / dismiss canonical。consumer(`SidebarHeader` / `FileViewer Toolbar+InfoPanel` / `AppShell PageHeader+GlobalHeader` / `DialogHeader` / `DialogPaneHeader` / `SheetHeader` / `PopoverHeader`(Coachmark 也用它)/ 未來 Drawer)pointer 指向本 SSOT,**禁各自 hardcode**。

## 選哪個 header(decision — 做任何 header 前先回答這題)

> 本段是「該用哪個 header」的單一決策入口(對標 `item-anatomy.spec.md` 的判斷流程,讓人 / AI 遇到任何 header 設計先走這裡、確認判斷正確才動)。**判準是「這個 header 坐在哪種 surface 上」,不是「長得像不像一條橫列」。**

**先問一題:這個 header 所在的 surface 是「常駐 app chrome」還是「浮層 overlay」?**

| 你的場景 | 用 | 家族 |
|---|---|---|
| **常駐 app chrome**:AppShell page top / global header、Sidebar header、FileViewer toolbar、固定在版面上的工具列 | **`<ChromeHeader>`**(`patterns/header-canonical/chrome-header`)| **B. Fixed-height** |
| **浮層 overlay 標題列**:Dialog / Sheet / Popover / Coachmark 等 overlay 頂部(多數用 `DialogHeader`/`SheetHeader`/`PopoverHeader` consumer wrapper;對話框內一欄的標頭用 `DialogPaneHeader`(不能單獨關的欄沒有 ×、能單獨關的並排面板 `closable` 帶 ×);底層都是 SurfaceHeader)| **`<SurfaceHeader>`**(`patterns/overlay-surface`)| **A. Padding-based** |
| 用一整排 **Tabs 直接「取代」整個 header**(無獨立標題列)| **standalone `<Tabs size="lg">`**(tab 高 = chrome-header-height,見 W3 C)| —(tabs 即 chrome)|

**何時不用(when NOT to use)— 最常見誤判**:
- ❌ **chrome 與 overlay 搞混**:看 surface 本身是常駐 chrome 還是浮層,不看視覺像不像。**邊界案例**:Sidebar 內彈出的 flyout / popover header = **overlay → SurfaceHeader**,不因為它長在 sidebar 裡就當 chrome。
- ❌ 純內容區小標題(section heading)→ 用 typography,不是 header primitive:標一小段(區段標題、側邊一欄的標題)`text-h6`,標整個內容區(例:設定對話框右欄的分類名)`text-h5`【AI 推導,照現行範例;字級的角色見 `../../tokens/typography/typography.spec.md`「同尺寸但不同角色的選法」】。這種標題列裡的按鈕不套「4. Dismiss icon button」的一律 sm,照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題塊」的預設尺寸
- ❌ **Dialog / 浮層內 pane 的標題只是內容第一行**(例:工作項詳情對話框右邊的屬性欄「General info」)→ 走 typography,不消費 header primitive。一欄(pane)的標題分開判兩題,兩題互不代替:
  - **① 有沒有 ×** —— × 關的是它所在的那個容器。這一欄不能單獨關掉 → 沒有 ×。能單獨收起或關掉 → 有 ×:常駐在版面上的面板(例:FileViewer InfoPanel)用 `<ChromeHeader>`,對話框裡的並排面板用 `DialogPaneHeader closable`(右側操作與 × 之間的分隔線由 DS 畫)。理由與出處住 `../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」的「沒有 ×」。
  - **② 要不要標頭元件** —— 看內容:有作用於這一欄的操作、或下面要分頁 → 可以用標頭(對話框兩欄的右欄用 `DialogPaneHeader`,沒有 ×);只有標題 → 文字標題就夠:純 typography,間距跟著 layoutSpace 原則走(不 flush、無 border-b、隨內容捲動)。理由是這一欄只有標題要放,不是因為不能關【AI 推導,協調者 2026-11-27 整理】。
  - **設定對話框「左導覽 + 右內容」的右欄**照這兩題:不能單獨關掉 → 沒有 ×;有動作或分頁時可以用 `DialogPaneHeader`(與 DialogHeader 同一個 SurfaceHeader),放了就照本 spec;不放時照 `../overlay-surface/overlay-surface.spec.md`「左導覽 + 右內容」寫法 (b) 走文字。依據:user 2026-11-27 H24a,逐字與判讀住該段。
  - 先例:DatePicker 時間面板(TimePickerSidePanel)的標題列與月曆標題同層級,不消費 header primitive、下方不畫分隔線(`../../components/DatePicker/date-picker.spec.md`「行為」)。外部對照(對應 ①):Carbon SidePanel(https://github.com/carbon-design-system/ibm-products/blob/main/packages/ibm-products-styles/src/components/SidePanel/_side-panel.scss)/ Material side sheet(https://github.com/material-components/material-components-android/blob/master/docs/components/SideSheet.md)都是能關閉的側欄才有正式標頭 + 分隔線。
- ❌ 列表 row / menu item → 走 `item-anatomy`,不是 header
- ❌ **頁面內不可關閉的有框區塊**(設定卡、資訊區塊)的標題 → 不是 header primitive:標題由消費者用 typography(同上「內容區小標題」)+ token + item anatomy 自組,DS 不提供 Card 或區塊標頭元件(user 2026-11-26 原話:「這個由消費者自己定義了吧？反正我們都提供 token跟 item anatomy的設計原則了，應該就是依照那些去延伸就夠了吧？？？」;同一方向的先例見 `components/AppShell/app-shell.spec.md`「Main 內塞什麼」段 user 2026-11-06 原話)。手刻浮層標頭的閘(下方「機械防呆」)不擋這種標頭:直接寫在 `rounded-md` + `border` 區塊最上方、而且不在 Dialog / Sheet / Popover / HoverCard 等浮層裡;放進浮層裡就照擋(判法認得出的浮層限同一檔:直接寫在浮層底下,或寫成同檔的元件 / 變數再放進浮層;區塊元件在別的檔被放進浮層不在判法內)

**機械防呆**(讓 AI 即使誤判也被擋):手刻 chrome header(`h-[var(--chrome-header-height)] border-b`)→ `_chrome_header_handcraft` 攔;手刻 overlay header(`px-loose + border-b border-divider` 簽名)→ `check_story_invariants.sh` 規則 R9 BLOCKER(產品端同一組簽名:`check_consumer_code_quality.sh` 浮層段;四支閘共用 `hooks/lib/tsx-governance-analysis.mjs` 的 `page-block-header-mask` 放行上一段的頁面區塊標頭)。命名前綴(`chrome-` / `overlay`-surface)本身自帶 surface 語意,讀到名字即知用途。

## 定位

兩個 header 家族(實作 pattern 不同,**視覺契約相同**):

| Family | 實作 | Consumer | Spec home |
|---|---|---|---|
| **A. Padding-based**(overlay)| `py-[var(--layout-space-tight)]` + `data-unbounded` slot trick;高度由內容決定,單行時 Dialog / Sheet = `--chrome-header-height`、Popover / Coachmark = 45 | DialogHeader / SheetHeader / PopoverHeader / DialogPaneHeader / Coachmark 標題列 | `patterns/overlay-surface/overlay-surface.spec.md`(L1 SSOT)+ 本 spec(cross-family canonical) |
| **B. Fixed-height**(chrome)| `h-[var(--chrome-header-height)]` + `items-center`,剛性高度 | SidebarHeader / AgentPanel 標頭 / FileViewer Toolbar / FileViewer InfoPanel / AppShell 右側面板標頭 / 頁首與全域頁首(Calendar 工具列在格子區的框外、同表格上方的工具列,不屬這一家;`../../components/Calendar/calendar.spec.md`「外殼」「工具列」) | 本檔「Chrome header 選型 canonical」的「2 種 pattern 對照」Fixed-height 列(cross-family canonical) |

**為什麼兩家族?** 因 overlay 標題區可能附小標 / 說明(Dialog / Sheet 標題 + 說明、決策卡小標 + 題目)— 剛性高度會切掉。Chrome 家族 永遠 single-row(toolbar / nav),高度要跟側欄、工具列對齊 — 剛性高度給 layout 預測性。

標頭裡的按鈕、欄位、分段控制,兩家族都一律 `sm`(規則在「4. Dismiss icon button(close X)」)。

## Chrome header 選型 canonical(2026-04-22 v5 整合;2026-12-22 自 uiSize.spec.md 搬來)

**先用上面「選哪個 header」判這條標頭坐在常駐 chrome 還是浮層上;這一段講高度怎麼做。** 現成的兩個元件已經照這裡做好:常駐 chrome 用 `ChromeHeader`(固定高),浮層用 `SurfaceHeader`(上下內距撐高),不用再選。要做一種新的 surface、兩個元件都套不上時,才自己跑下面這題。

### Decision tree(必走)

**Q:這條標頭會不會附小標 / 說明?**(標題本身都是單行截斷)

- **不會** → **Fixed-height**:剛性高度,不會 grow。常駐 chrome 一律是這一種:要放說明就放內容的第一段,標頭仍是一列(見「禁止事項」)。
- **會,或可能有** → **Padding-based**:高度隨內容 grow。overlay 用 `SurfaceHeader`;非 overlay(少見)自行 `py-[var(--layout-space-tight)]` + `data-unbounded` slot trick。

### 2 種 pattern 對照

| Pattern | CSS | 語義宣告 | 用在(消費者名單見「定位」) |
|---------|-----|---------|---------|
| **Fixed-height**(剛性)| `h-[var(--chrome-header-height)]` + `items-center`(= `ChromeHeader`) | 「content 永遠單行固定結構,不會 grow」 | B 家族的標頭 |
| **Padding-based**(彈性)| `py-[var(--layout-space-tight)]` + unbounded slot trick(= `SurfaceHeader`) | 「content 可以 grow — 小標 / 說明」 | A 家族的標頭,以及 Dialog / Sheet / Popover / Coachmark 的 footer |

- **兩個 pattern 在單行 content 下視覺等效(Dialog / Sheet 是 48/56;Popover / Coachmark 版面間距鎖 md,是 45,`../../tokens/density/density.spec.md`「Tier alignment」),但語義不同 — 選錯違反元件設計意圖**。單行時高度對得上,靠的是 `data-unbounded` slot trick(沒有框的按鈕上下往外溢出,不撐高標題列),細節住 `../overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」。
- **一致性原則**:同元件不切換 pattern(FileViewer toolbar 永遠 fixed / Dialog 永遠 padding-based)。
- **不屬這兩種**:Notice / Alert / Toast 是獨立的 banner family(內距固定 `px-4 py-3`;只有 Alert `placement="fixed"` 的左右跟密度變,`../../components/Notice/notice.spec.md`「Padding」);Sidebar footer 隨內容。

### 選錯的後果(驗證 decision tree 的重要性)

- **Fixed-height 套到能 grow 的 chrome**(e.g. 把 Dialog 改 fixed-h 48):DialogDescription 被剪切 → 違反 modal 作為完整決策 context 的職責
- **Padding-based 套到剛性 chrome**(e.g. 把 Sidebar header 改 padding-based):高度會變成內容驅動，違反 sidebar 的固定 chrome contract
- **overlay 用 xs dismiss(size 而非 layout-slot trick)**:按鈕縮到 24,跟 overlay chrome 的比例不協調;理由與 user 原話見 `../overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」

### 新元件 chrome 建立 checklist

跑完 decision tree 之後:
1. ☐ Fixed-height → 用 `<ChromeHeader>`,不手刻、不自訂高度(手刻由 `_chrome_header_handcraft.sh` 擋)
2. ☐ Padding-based + overlay family → 直接用 SurfaceHeader / SurfaceFooter primitive
3. ☐ Padding-based + 非 overlay(少見)→ 自行 `py-tight`,操作鈕往外溢出一半用底層寫法 `line-bleed-[<子層高>]/[<錨線>]`(能包一層格子就用 `line-slot`;`../element-anatomy/element-anatomy.spec.md`「第一行中線」),不手寫 `my-[calc(...)]`,並在 spec 記錄 rationale
4. ☐ Dismiss button:overlay 用 `<Button dismiss size="sm" data-dismiss />`(native sm,trick 自動套);notification banner 用 `<Button dismiss size="xs" />`(family 特化)

## 可裝任意內容的容器:標頭與底部能力等價(2026-12-11,BL-427)

**規則**:可裝任意內容的容器 —— Sheet、Dialog、右側面板(`AppShellAside`)—— 標頭與底部能力等價;不等價的那一格要在下表最後一欄寫理由。依據:user 2026-12-11 原話(逐字)「右側標頭要可開分頁反正就是SSOT ,sheet和對話框都可以，結果右側欄不行不是很怪嗎？他們不是都是可以裝相同內容的容器？那應該要盡量有等價的設計吧？」(待辦 BL-427)。等價指**能力**(有沒有那個位置、怎麼傳),不是長相:三者各照自己的家族畫(Sheet / Dialog = A. Padding-based,右側面板 = B. Fixed-height,上方「定位」)。

**不在這一組**:左側 Sidebar 是導覽容器(`../../components/Sidebar/sidebar.spec.md`「定位」:「應用程式的主導覽外殼」、內容是 Family 1 選單項、「不是 … Sheet / Drawer」),只共用本檔的標頭視覺規則,不做能力等價(協調者 2026-12-11 依既有規格更正範圍);Popover 是錨在觸發點的輕量浮層(`../../components/Popover/popover.spec.md`「定位」:「non-modal 輕量浮層」;「Title typography canonical」:「若需要大 title,視為該用 Dialog 而非 Popover」),不裝「跟對話框相同的內容」,不在這一組【AI 依既有規格判定】。

**能力表**(閘 `scripts/gates/browser/header-tabs-slot-invariants.mjs`「能力等價」段逐格讀:寫成 `元件.prop` 的格,那個元件的型別上必須真的有這個 prop;寫 `元件` 的格,那個元件必須有匯出;寫 `—` 的格,那一列最後一欄必須寫理由;右側面板的 `tabsSlot` 還要真的轉給標頭的 ChromeHeader。改了 props 沒改表、或改了表沒改 props → 紅):

<!-- container-capability-parity:start -->
| 能力 | Sheet | Dialog | AppShellAside | 不等價的理由 |
|---|---|---|---|---|
| 標題(截斷時滑過出全文) | `SheetTitle` | `DialogTitle` | `AppShellAside.title` | |
| 標題下的說明 / 標題上的小標 | `SheetDescription` | `DialogDescription` | — | 右側面板標頭是 B. Fixed-height 家族(上方「定位」:chrome 家族永遠一列、剛性高度給版面預測性,跟頁首同高);說明放面板內容的第一段(`../../components/AppShell/app-shell.spec.md`「Aside 標頭」) |
| 分頁列 | `SheetHeader.tabsSlot` | `DialogHeader.tabsSlot` | `AppShellAside.tabsSlot` | |
| 標頭右側操作(與 × 之間 DS 放分隔線) | `SheetHeader.actions` | `DialogHeader.actions` | `AppShellAside.actions` | |
| 關閉 ×(內建、恆渲染) | `SheetHeader` | `DialogHeader` | `AppShellAside` | |
| 標題前的返回鈕 | — | — | — | 三者的主標頭都沒有(SheetHeader / DialogHeader 的型別拿掉了 `back`);只有對話框裡的欄內標頭有(`DialogPaneHeader.onBack`,`../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」) |
| 底部區(在捲動區之外、不跟著捲) | `SheetFooter` | `DialogFooter` | `AppShellAside.footer` | |
| 內容捲動(ScrollArea) | `SheetBody` | `DialogBody` | `AppShellAside.children` | |
| 內容自帶左右內距 | `SheetBody` | `DialogBody` | — | 刻意:右側面板內容異質(清單貼邊、表格 flush、表單才要內距),由內容自帶(`../../components/AppShell/app-shell.spec.md`「Aside body padding」) |
<!-- container-capability-parity:end -->

**分頁怎麼接**:三者同一個寫法 —— `tabsSlot={<TabsList size="sm">…</TabsList>}`,`TabsContent` 放在內容裡,`<Tabs>` 要同時包住標頭與內容:Sheet / Dialog 包在 `SheetContent` / `DialogContent` 裡面(下方 Rule W2「Consumer 用法」);右側面板的標頭在 `AppShellAside` 自己裡面,所以 `<Tabs className="contents">` 包住整個 `<AppShellAside>`(`contents` 讓面板仍是版面列的直接子節點,同 `../../components/AgentPanel/agent-panel.stories.tsx` 包整個舞台的寫法)。

---

## 跨家族共同視覺契約(both A + B)

### 1. Border-bottom

- **Token**:`border-b border-divider`(1px / `--divider`,`semantic.css`)
- **Default**:有 border(分區效果)
- **Auto-suppress when tabsSlot**:見下「tabsSlot 連動」段

### 2. Horizontal padding

- **Token**:`px-[var(--layout-space-loose)]`(md=16px / lg=24px)
- **不可 override**:tabs / content / actions 所有 slot 統一靠齊此 padding

### 3. Vertical rhythm

- **A 家族**:`py-[var(--layout-space-tight)]`(md=12px / lg=16px)+ `data-unbounded` slot trick → 單行時 Dialog / Sheet = `--chrome-header-height`;Popover / Coachmark 版面間距鎖 md,是 45
- **B 家族**:`h-[var(--chrome-header-height)]`(md=48px / lg=56px)+ `items-center`;**總高含 1px 底線**(相鄰頁首 / Sidebar 頂列的底線因此在同一條線上),底線佔掉的 1px 由上方 `pt-px` 抵回 —— 置中的那一格 = 總高 − 2(md 46 / lg 54,偶數),控制項中線離頁首頂 = 總高 ÷ 2,跟 `tabsSlot` 模式第一列同一條線,偶數高的控制項落在整數像素(md 28px 的鈕上緣 = 10;BL-634)。不抵回時置中格是奇數(47 / 55),28px 的鈕落在 9.5,瀏覽器把字與圖示往不同方向吸附,帶字的鈕跟圖示鈕差約 1px。
- **固定高、底線含在高度裡的容器有兩種置中基準,看裡面裝什麼**(0.1.0-beta.168 BL-657):頁首裝控制項、帶字的鈕跟圖示鈕並排 → 含線的整框置中(上一條);表格的列裝一行字加純圖示鈕 → 看得到的區域置中(`../../components/DataTable/data-table.spec.md`「四、行高模式」,實量數字也在那裡)。

### 4. Dismiss icon button(close X)

- **Token**:`<Button iconOnly size="sm" dismiss />`(28px @ md / 32px @ lg)
- **永遠 size="sm"**(不論家族 / density):chrome / overlay header 內 button 一律 sm。**廣化(2026-06-12;AI 推導 —— 原記 user 拍板,查無原話,2026-12-19 改標,BL-269)**:header 內**所有 field-height 控件**(Button / Input / Select / SegmentedControl / Combobox 等)一律 `sm`,禁混雜不同 field height(Tabs 跟齊 chrome 高度,唯一例外 = 「Tabs 取代整個 header」的 standalone `size="lg"`,見上方表)
- **sm 由標頭給、不靠每處寫(2026-12-20,BL-689)**:兩個家族的根(`ChromeHeader`、`SurfaceHeader`;SidebarHeader / AgentPanelHeader / AppShell 頁首 / DialogHeader / DialogPaneHeader / SheetHeader / PopoverHeader 都經它們畫)本身就是一個區域:裡面**沒寫 `size`** 的欄位控件與按鈕自動是 sm,**明寫的 `size` 照樣優先**;從標頭打開的浮層不繼承。機制與區域清單只住 `../overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」,本段不重述。Tabs 不讀這一層(自己的 `size`,照上一條的例外)。使用端在標頭裡不必寫 `size="sm"`;明寫 md / lg 由出貨的 hook 擋(`check_consumer_app_invariants.sh` C24)
- **右側操作區**(兩個家族同一套規則):〔操作 …〕〔分隔線〕〔×〕,× 永遠最右;排序與 variant 照 `../action-bar/action-bar.spec.md` 二、三節,兩者都有時必加分隔線(同 spec 五 第 3 條 + 「分隔線幾何」)。寫法分兩個家族:
  - **A 家族(SurfaceHeader)**:走 SurfaceHeader 的右側按鈕位(`actions`;Dialog / Sheet / Popover 已內建 ×),分隔線由 DS 放,consumer 禁止在 children 自刻 —— 規則住 `../overlay-surface/overlay-surface.spec.md`「SurfaceHeader」右側按鈕位。
  - **B 家族(ChromeHeader)**:右側放 `<ButtonGroup>`(操作 + `ButtonDivider` + 關閉),照本 pattern 的 canonical 範例 `header-canonical.stories.tsx` SingleRow(ButtonDivider 要住在自動高度的 ButtonGroup 裡,`action-bar.spec.md`「分隔線幾何」前提)。

### 4.5 Chrome header avatar SSOT(2026-05-21 AI 建議、user 採納;2026-06-17 擴涵 account entry;2026-12-08 user 定兩種密度都維持 24)

**Canonical**:Chrome header avatar = **24px,density-fixed,row-size-fixed**。同一條 chrome header 裡**兩種** avatar 都是 24px:**(a) 品牌 mark**(WorkspaceBrand,左)+ **(b) 帳號入口 account entry**(primary-header globalHeader 右側的個人設定 avatar)。標頭高跟著密度走(標準密度 48、寬鬆密度 56,`--chrome-header-height`),頭像兩種密度都是 24。理由(2026-05-21 AI 建議、user 採納):它是身份識別 mark,視覺穩定優於 density 緊鬆 / row size 調整;帳號入口雖可互動,互動感由 focus ring + hover 提供,**不靠把 avatar 放大到 field height**(只有 button 的尺寸跟著 density 走 `--field-height-*`)。
- **兩種密度都維持 24 的依據**:user 2026-12-08 定(BL-361),原話(逐字,第一則節錄後半)「目前desnsity的字體大小都不會變對吧？然後其實logo的尺寸跟目前其後方的字體大小是比較匹配的,所以好像不應該變大，如果字體是不變的話  而 avatar 感覺要不就是取決於logo大小要不就是取決於按鈕大小？如此視覺才會比較平衡？」、「我覺得 avatar 在48px header用24px比較美觀也比較不會讓重點失焦 所以可能都維持24px比較好？」【判讀:協調者 2026-12-08;原句是問句、只講到 48px 標頭,讀為定案,「都維持」= 兩種密度的品牌圖與帳號頭像】。字級不隨密度變屬實(`../../tokens/density/density.spec.md` 開頭的表)。
- **世界級對照**(帳號頭像;2026-12-09 讀原始碼核對):三家都把尺寸寫死在元件裡、不隨標頭高變 —— Atlassian 24(標頭 48 / 56,[profile.js](https://unpkg.com/@atlaskit/navigation-system@7.2.1/dist/es2019/ui/top-nav-items/profile.js) 第 14–18 行)、Polaris 28(標頭 56,[UserMenu.tsx#L80-L81](https://github.com/Shopify/polaris-react-archive/blob/b0a13b7a5058817c3dcf7346020c9e4a44be8148/polaris-react/src/components/TopBar/components/UserMenu/UserMenu.tsx#L80-L81))、Ant Design Pro 28(標頭 56,[ActionsContent.tsx#L32](https://github.com/ant-design/pro-components/blob/9b4b8f281e72d8209d7696923e30d4d4cde97ddc/packages/layout/src/components/GlobalHeader/ActionsContent.tsx#L32))。對照只說明 24–28 都在世界級範圍內;選 24 依的是上一條 user 的判斷。

**Chrome header 不是 row context**:無 sm/md/lg row size lookup 需求 → chrome header 內 avatar 用 **raw `<Avatar size={24}>`**,**不用 `<ItemAvatar>`**(後者是 row primitive anatomy helper,scope 是 row context — row 用法詳 `../element-anatomy/item-anatomy.spec.md`「列裡怎麼放頭像和圖示」)。

**程式表達**(local pattern token,對齊 `data-table.css` 既有 local-token 先例):
- CSS:`--chrome-header-avatar-size: 1.5rem`(`header-canonical.css`)— 供 SidebarHeader 收合對齊公式消費
- JS 端:程式對照常數 `CHROME_HEADER_AVATAR_PX = 24`(`chrome-header-avatar.ts`;Avatar API `size: number | 'fill'` 不接 CSS var)。CSS 值與這個常數由 `scripts/tools/token-twin-invariant.mjs` 機器鎖住相等(2026-11-15 起;之前的做法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。2026-12-20 起對外匯出(`import { CHROME_HEADER_AVATAR_PX } from '@qijenchen/design-system'`,BL-028;名字照 `ds-canonical/references/naming-conventions.md`「三重 test」沿用原名:`_PX` = 一個像素數字,同對外的 `TAG_HEIGHT_PX`;`_SIZE` 在對外 API 已是依尺寸查的表(`AVATAR_SIZE`)或尺寸檔名,換成它會撞義),產品端(含 `apps/template`)讀這個名字、不寫字面值 24

**Consumer rule**:
- 在 chrome header 內放 avatar → **必用 raw `<Avatar size={CHROME_HEADER_AVATAR_PX}>`**(= 24),**禁用 `<ItemAvatar>`**(會誤啟動 row anatomy lookup)
- SidebarHeader 收合對齊公式必消費 `var(--chrome-header-avatar-size)`,**禁** hardcode 24
- WorkspaceBrand demo 即此 pattern 的 reference implementation(`components/AppShell/_demo-helpers.tsx:WorkspaceBrand`)
- **帳號入口(account entry)同規則**:primary-header globalHeader 右側的個人設定 avatar 也用 raw `<Avatar size={CHROME_HEADER_AVATAR_PX}>`(reference:`components/AccountMenu/account-menu.tsx`,2026-07-30 F9 升 public 元件;demo wrapper 在 `_demo-helpers.tsx`)。放置 / 開帳號選單 / 邊距對稱 canonical 見 `../../components/AppShell/app-shell.spec.md`「帳號入口(Account entry)放置 SSOT」段。

**Sync invariant**:`--chrome-header-avatar-size` CSS 值 + `CHROME_HEADER_AVATAR_PX`(WorkspaceBrand `_demo-helpers.tsx` + AccountMenu `components/AccountMenu/account-menu.tsx`(觸發鈕寬高與裡面的 Avatar)+ AgentPanel 標頭左側的 AgentLogo `components/AgentPanel/agent-panel.tsx`(品牌標誌,屬上面 Canonical 的 (a))三處讀它;AccountMenu 觸發鈕的 `size-6` 與 AgentLogo 的 `size={24}` 在 2026-12-09 前寫死、不在本清單,稽核 L-39;CSS 值與常數相等由 `scripts/tools/token-twin-invariant.mjs` 擋)+ 產品範本 `apps/template` 的品牌圖(2026-12-20 起也讀 `CHROME_HEADER_AVATAR_PX`,BL-028)+ `AVATAR_SIZE.inline.md = 24`(`item-anatomy.tsx` 的 `export const AVATAR_SIZE`)必同 24px 值。改 spec canonical 時 grep `--chrome-header-avatar-size` + `chrome header avatar canonical` keyword 找全 sync 點。

### 5. Title typography

- 常駐頁首 `text-body-lg font-medium`(16);浮層標題照 `../overlay-surface/overlay-chrome-sizing.spec.md` 的分級(Dialog / Sheet 16、Popover / Coachmark 14)。B 家族標題列(標題 + 右側操作)空間不足時標題怎麼縮、怎麼截斷、按鈕怎麼收、兩者間距多少 → 只住 `../action-bar/action-bar.spec.md`「搜尋框 / 標題」(2026-12-04 BL-183),本 spec 不重述;A 家族浮層標題列照 `../overlay-surface/overlay-surface.spec.md`

### 6. Background ownership(2026-05-20 codify per user directive,SSOT)

**核心原則**:Header 自身**不該畫 bg**。bg 永遠屬於「header 所在 surface 層」的職責。違反 = 顏色疊加 / drift / 跨 consumer 視覺不一致(user 2026-05-20 抓 aside header bg-surface 疊在 aside bg-surface 上)。

**3 場景分類**:

| 場景 | Header bg | Parent surface | Rationale |
|---|---|---|---|
| **Top-level chrome header**(直接坐 canvas 上,如 PageHeader / app top bar)| **自畫 `bg-surface`**(consumer 透過 `className="bg-surface"` 注入 ChromeHeader)| Main content 是 `bg-canvas`,header 本身就是 chrome region marker 必須區分 work area | `<ChromeHeader className="bg-surface">` |
| **Nested chrome header**(parent 已是 chrome region:SidebarHeader / AsideHeader / FileViewer InfoPanel)| **transparent**(不傳 bg className,繼承 parent)| Sidebar / Aside 自身已 `bg-surface`,header 再畫 = 同色疊加(理論透明)但給 dark mode 半透明變體留 drift 風險 | `<ChromeHeader>`(無 bg className)|
| **Overlay header**(Dialog / Sheet / Popover)| **transparent** | Overlay 自身 `bg-surface-raised`,header 透明繼承 | `<SurfaceHeader>`(SurfaceHeader 內無 bg) |

### 7. Element contract(實作層,2026-05-20)

ChromeHeader 內部用 `<header>` element(非 `<div>`)。HTML5 spec 允許 sectional content 多次 `<header>`(`role="banner"` 只 page top 一個,sectional 內 default `<header>` 不自動有 banner role)。統一 element contract 消除「何時用 header / 何時用 div」consumer drift。(與規則 6 背景所有權是兩個層級:6 是設計原則,本條是 code contract。)

**不當 banner 的寫法 = `role="none"`**(2026-12-12,BL-382 M-01):`<header>` 直接在頁面層(外層只有 `<div>`)時瀏覽器一律當 banner,不只頁頂那一條 —— 所以不是頁頂的 chrome header 要明說不當地標。元素不換(本條不變),只加 `role="none"`(ARIA in HTML 允許 `header` 用 `none`;HTML 屬性照常往下傳,不另開 prop)。DS 內建兩處:`SidebarHeader` 一律 `role="none"`;AppShell `primary-header` 版面的頁標頭欄裡的 ChromeHeader 預設 `role="none"`(頁頂是 globalHeader;`../../components/AppShell/app-shell.spec.md`「A11y landmark」)。consumer 明寫 `role` 時以它為準。

**量測記號(不帶樣式;2026-12-19,BL-710)**:ChromeHeader 三種模式的 `<header>` 都帶 `data-slot="chrome-header"`,帶 `tabsSlot` 時固定高的第一列另帶 `data-slot="chrome-header-row"`;AppShell 的頁首欄 / 全域頁首欄外層帶 `data-app-shell-header="page"` / `"global"`。產品端 `npm run verify:consumer` 的 `audit:a11y` 在建置後的頁面靠這幾個記號找到頁首、量總高 = `--chrome-header-height`(上方「3. Vertical rhythm」B 家族;對照表 `packages/design-system/tools/ui-geometry/contract.json` 的 `chrome-header-height` 列)—— 用 `className` 改了高(例 `h-14`)Tailwind 會換掉高度 class,記號不會跟著被換掉,所以量得到。記號改名或拿掉 → 對照表產生器 `scripts/tools/ui-geometry-contract.mjs` 紅。

---

## tabsSlot 連動(本 SSOT 最核心契約)

當 header 帶 Tabs 時,**6 條 lockstep 規則**。Tabs 進 header 只有一條路:`tabsSlot`(ChromeHeader / SurfaceHeader,以及繼承它們的 SidebarHeader / DialogHeader / SheetHeader,與右側面板 `AppShellAside` 的 `tabsSlot` —— 2026-12-11 起,轉給它標頭的 ChromeHeader,見上方「可裝任意內容的容器」);把 `<Tabs>` / `<TabsList>` 寫進 header 的 children 由 hook `_header_with_tabs_border.sh` 擋。舊的 `withTabs` 布林已移除(變更帳本 `../../../ds-changes.json`)。

### Rule W1:Border ownership = semantic vs paint 拆分

**規則**:**Header 是 semantic owner**(「這 surface 需要 bottom border 分區」是 header 的概念決定),**Paint owner 隨 state 變**:
- 沒給 `tabsSlot` → header 自畫(`border-b border-divider`)
- 給了 `tabsSlot` → header **auto-suppress 自己的 paint**,**TabsList 自身的 `border-b border-divider` 接管實際 paint**(視覺同一條線;`tabs.tsx#TABS_LIST_BASE` 用 `border-divider` neutral-4,同 Dialog/Sheet/Popover/Sidebar header)。scroll / menu 溢出模式由 Tabs 改在捲動遮罩外畫同色的一條(`tabs.tsx#TabsOverflowBaseline`,2026-11-17;遮罩會連 TabsList border 一起淡掉),paint owner 仍在 Tabs,理由見 `tabs.spec.md`「TabsList 容器寬度」

**為什麼分兩半**:這條線該不該有,由 header 決定;有分頁時交給 TabsList 畫,因為選中底線是「從 1px gray border 長出 2px primary」(`tabs.spec.md`「Underline 與 TabsList border 的視覺關係」),線不在 tabs 上,選中底線就沒有底線可疊。

**世界級對照**:
- GitHub Primer PageHeader verbatim:「`hasBorder` defaults true,**but border NOT rendered if Navigation child contains UnderlineNav**;UnderlineNav itself provides bottom border」(`primer.style/components/page-header/react`)

**Counter-pattern(reject)**:分隔線由外層容器畫、Tabs 只畫選中底線。本 DS 不採:分隔線與選中底線是 TabsList 的同一組狀態,改由外層畫會同時換掉責任歸屬與既有消費端契約。

### Rule W2:Tabs 水平 padding 對齊 header(by inheritance,不重複設)

**規則**:左右內距由頁首給(各一份 `var(--layout-space-loose)`,見下方「實作機制」),產品不自己在 TabsList 加。視覺結果 = tabs 第一個 trigger 從 header 內邊起 = 跟 header content row 對齊。

**實作機制(`tabsSlot` prop;分隔線填滿整個容器寬 —— user 2026-05-18 原話(逐字)「然後那條分隔線寬度應該要填滿整個dialog吧?」)**:

給了 `tabsSlot` 時 ChromeHeader / SurfaceHeader 自動 **column mode**:
- Row 1:children(title + close X / actions)— 跟 single-row 模式同 padding,但 border-b 撤掉
- Row 2:tabsSlot 包在 `<div className={HEADER_TABS_SLOT_WRAPPER_CLASS}>`(= `[&_[data-tabs-inset]]:px-[var(--layout-space-loose)] [&_[data-tabs-inset]]:[--tab-inset:var(--layout-space-loose)]`:注入左右內距,同一值另給 `--tab-inset`(menu 模式捲動容器用它把內距推進捲動內容,v6 BL-632);`chrome-header.tsx` 單一 SSOT const;wrapper 本身**不** inset,只用 CSS arbitrary variant 對契約元素注入內 padding)
  - **注入哪一層由 Tabs 標**(`data-tabs-inset`,`tabs.tsx` `TABS_INSET_ATTR`):**none 模式(沒有尾端插槽)= `role=tablist` 元素**(灰線是它的 border、要跨滿,內距只把分頁推進來);**scroll / menu 模式與有尾端插槽時 = 分頁列最外層**(灰線 `TabsOverflowBaseline` 那一層)—— 內距落在捲動區、⌄、尾端插槽、左右箭頭**外面**,灰線貼 padding box 照樣跨滿到 header 邊。wrapper 用 descendant selector,不依賴 DOM 深度。`role=tablist` 元素另標 `data-slot="tabs-list"`(閘與量測讀它)
  - **溢出模式的幾何 = 獨立使用的幾何**(v5)【AI 推導】:⌄ / 尾端插槽 / 右箭頭右緣離 header 邊一份 loose;**捲動區撐到邊、兩端內距放進捲動內容**(v6 2026-12-17 BL-632,世界級對照與做法 → `../../components/Tabs/tabs.spec.md`「溢出模式的捲動區撐到邊、兩端內距放進捲動內容」):menu 模式左撐到 header 邊、右撐到 ⌄ / 尾端插槽,scroll 模式的左右箭頭就是邊界;最後一個分頁的字到 ⌄ = 一份 loose(`tabs.spec.md`「尾端插槽」幾何表);第一個分頁的字對齊 header content row(本條)。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W2-溢出(標準與寬鬆密度,對照組把內距搬回 tablist、捲動區退回修前必紅)
  - **TabsList 全 dialog 寬 = TabsList 自帶,wrapper 不注入寬度**:none 模式 `w-full`(tabs.tsx 自帶)→ 自身 `border-b border-divider` 延展全 dialog 寬 = W1 視覺一條線;scroll / menu 模式 `min-w-full`(border 列隨溢出內容成長;blanket `w-full` 會把 border 截在可視寬 → **禁**由 wrapper 注入寬度)—— 溢出模式這條 border 只留透明列,看得到的灰線是 Tabs 畫在捲動遮罩外、橫跨整列的那一條(2026-11-17,`tabs.spec.md`「TabsList 容器寬度」)
  - **padding-x = px-loose**(none 模式在 TabsList 內、溢出模式在分頁列外層)→ triggers 從 px-loose 內邊起,對齊 header content row(W2 alignment 達成;三種 overflow 模式同享)
  - Selected trigger 2px primary 真 overlay 1px gray 線(`tabs.spec.md`「Underline 與 TabsList border 的視覺關係」;溢出模式蓋在遮罩外那一條之上)

**選中底線**:Selected primary overlay full-width gray 共識(GitHub Primer UnderlineNav [UnderlineTabbedInterface.module.css#L12-L14](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/internal/components/UnderlineTabbedInterface.module.css#L12-L14) / Ant Design line type [tabs/style/index.ts#L420-L430](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L420-L430) / Mantine default [Tabs.module.css#L160-L172](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/packages/@mantine/core/src/components/Tabs/Tabs.module.css#L160-L172))需要 TabsList 自畫 full-width border。

**Consumer 用法**(Dialog 範例):
```tsx
<Tabs defaultValue="general">           {/* Radix Tabs root,wrap 整 DialogContent */}
  <DialogHeader
    tabsSlot={
      <TabsList>
        <TabsTrigger value="general">一般</TabsTrigger>
        <TabsTrigger value="members">成員</TabsTrigger>
      </TabsList>
    }
  >
    <DialogTitle>專案設定</DialogTitle>
  </DialogHeader>
  <DialogBody>                          {/* DialogBody 自管 px-loose + scroll;標頭 → 內容的距離由它給 */}
    {/* mt-0:分頁列抬進標頭後,TabsContent 預設的 mt-tight 會跟 DialogBody 的上內距疊兩層(tabs.spec.md「TabsContent 與 TabsList 間距」) */}
    <TabsContent value="general" className="mt-0">一般設定內容</TabsContent>
    <TabsContent value="members" className="mt-0">成員管理內容</TabsContent>
  </DialogBody>
</Tabs>
```

**禁忌**:
- ❌ 把 `<Tabs>` 放在 `<DialogContent>` 外(Radix TabsList ↔ TabsContent 必同 Tabs root)
- ❌ 在 TabsList 上加 `className="px-*"`(會與 wrapper padding 疊加)
- ❌ 在 TabsContent 上加 padding(會跟 DialogBody 自己給的內距重複:左右 px-loose、上下由容器依 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2 / 4 給)
- ❌ 把 `<TabsList>` 寫進 header 的 children(不走 `tabsSlot`):header 照樣自畫 border-b,跟 TabsList 自己的 border-b 疊成雙線;hook `_header_with_tabs_border.sh` 擋

**Verify**:write-time 由 `chrome_header_dispatcher.sh` 經 lib helper(`_tab_lg_chrome_header_equal.sh` + `_header_with_tabs_border.sh`,2026-05-31 升 exit 2 BLOCK)把關;render-level 由 `scripts/gates/browser/header-tabs-slot-invariants.mjs` 量(W1 / W2 / W2-溢出 / W3 / W4,CI 必跑);其餘 pixel-quantified visual probe 走 `/visual-audit --scope=changed`。

**Rationale**:對齊 Carbon verbatim「first label should always align to other content in the space」(`carbondesignsystem.com/components/tabs/usage`)。「by inheritance 不重複設」:tabs container 不主動畫 padding,讓外層 container 統一管,左右內距才只有一個住所。

### Rule W3:Tabs size 與 header family 對應

| Header family | Tabs size | Rationale |
|---|---|---|
| **A. Overlay header(Padding-based)** | `sm`(32/40)| 對齊 Ant verbatim「small size could be used in Modal」;overlay 內 close X 也是 sm 統一 | <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->
| **B. Chrome header(Fixed-h)** | `sm`(32/40)| chrome 內 buttons 全部 sm(real grep:`Sidebar / FileViewer toolbar / InfoPanel` 所有 buttons size=sm),tabs 跟齊 |
| **C. Standalone(tabs 取代 chrome header)** | `lg`(48/56)| Tabs 直接取代 header 用,**tab 高 = chrome-header-height 像素相等**(48/56),整列含底線也是這個高:分頁蓋住底線那 1px,跟旁邊的外框標頭同高、底線同一條線(BL-1450)— Ant 逐字「Large size tabs are usually used in page header」([tabs/demo/size.md#L7](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/demo/size.md#L7)) |

**Token alignment 強連動**:`--tab-height-lg` md=48 / lg=56 與 `--chrome-header-height` md=48 / lg=56 **像素完全相等**(`--chrome-header-height` 是共用刻度,住 `tokens/uiSize/uiSize.css`;`--tab-height-lg` 是 Tabs 的值,住 `components/Tabs/tabs.css`;兩顆住處的唯一登記在 `tokens/token-registry.json`)。

**Enforcement = CSS alias,一個住處**【AI 推導 2026-11-15】:`components/Tabs/tabs.css`「衍生值」段寫一行 `--tab-height-lg: var(--chrome-header-height)`,宣告在 `:root` 與每個換密度的元素上(`[data-density]` / `[data-ui-size]` / `[data-layout-space]`),每一層用該處的標頭高重算 —— 改標頭高,lg 分頁自動跟著(`tokens/token-system.spec.md` 規則 2「同一個值只有一個住處」)。**閘**:`chrome_header_dispatcher.sh` → `lib/_tab_lg_chrome_header_equal.sh` 認得這一行 alias(相等由構造保證,只再驗標頭高三段完整),有人寫回字面值就逐段比對、不等就擋;區塊換密度時的實際值由 `scripts/tests/test-density-subtree-token-parity.mjs` 在瀏覽器實算。

### Rule W4:Tabs row 與 header content row 為 flush stack(無 negative margin)

**規則**:有 tabs 的 header,header content row(title + actions)在上 / tabs row 在下,中間 **gap = 0**,直接疊。

**Rationale**:negative margin chain 會破 M25「Layered chain invariant 必整鏈 forward」— 任何 ancestor 改動 padding/height 都會讓 negative margin 視覺漂移。改用 flush stack(`<div className="flex flex-col">`)— tabs 列直接接在標題區下方、底線由 tabs 列自己畫,兩 row 各自管自己 vertical rhythm,zero coupling。

### Rule W5:md tabs size 為 future tier,目前無 use case

**規則**:`--tab-height-md`(40/48)token **保留**,但**目前無 recommended use case**;新 consumer 想用 md 必先諮詢 DS owner 取得 use case rationale。

**Rationale**:
- Header 內 tabs 對應 button-sm → tabs sm(W3 已 cover)
- 獨立 chrome-replacement tabs → tabs lg(W3 已 cover)
- 中間階梯(md=40)無清楚場景:標頭裡用 sm、取代標頭用 lg,兩檔已涵蓋現有用法

**保留 md**:Tabs `size="md"` 與 `--tab-height-md` 都保留,spec 明寫 future tier。依據:user 2026-11-17 對決策頁 r10 第 6 題②的留言(逐字,貼在「乙 保留」那一列):「我認為要保留，md有可能會用在主內容區內吧？」—— user 決定保留;當時提到的主內容區是問句,主內容區用 `sm`(user 2026-12-22「10-019主內容預設用sm」),所以 md 仍沒有定案用途,新 consumer 要用 md 仍先諮詢 DS owner(上方「規則」)。(2026-11-16 以前的保留理由與撤回原因 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

### Rule W6:Default tabs size 為 sm(已 land)

**規則**:Tabs 預設 `size="sm"`(`tabs.tsx#TabsList` 的參數預設與 `tabsTriggerVariants` 的 cva `defaultVariants` 都是 `'sm'`)。

**邊界 — tabs 超寬溢出**:header 內 TabsList 溢出處理走 `components/Tabs/tabs.spec.md`「Overflow 模式」(`TabsList` `overflow` prop:none / scroll / menu),非本 SSOT scope。

**Rationale**:overlay / chrome / dense toolbar 用 sm(tab 高 32/40)對齊 Ant「small size could be used in Modal」([tabs/demo/size.md#L7](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/demo/size.md#L7))。

---

## 連動機制(防漂移 SSOT)

### Layer 1 — Token shared

兩家族連動 token 清單(各 token 標注實際消費者;非全部兩家族交集):
- `--chrome-header-height`(`uiSize.css`:`:root` 預設、寬鬆密度覆寫、鎖回標準密度三段)— B 家族 tsx 直接消費(chrome-header.tsx);A 家族不直接消費,靠 padding 算式對齊(24 + 2×tight = 48;等式由 overlay-surface.tsx anatomy 註解 + `lib/_tab_lg_chrome_header_equal.sh` W3 assert 守)
- `--layout-space-loose`(兩家族 px)/ `--layout-space-tight`(僅 A 家族 py;B 家族 fixed-height 無 py)
- `--divider`(semantic.css;兩家族經 `border-divider` utility 消費)
- `--tab-height-sm`(`components/Tabs/tabs.css`:預設 + 寬鬆密度覆寫 + 鎖回標準密度三段)/ `--tab-height-lg`(同檔「衍生值」段 `var(--chrome-header-height)`,2026-11-15 起)
- `--field-height-sm`(button sm 透過 button family 連動)

### Layer 2 — Spec pointer

每個消費端的規格在自己的標題列段落指向本檔,不另寫這裡的視覺契約 —— 底線、內距、高度、分頁連動、關閉鈕(名單見本檔最後的「被引用」)。FileViewer 有兩處標題列(工具列、InfoPanel);`tokens/uiSize/uiSize.spec.md`「Chrome Header Height」段只留高度 token。

### Layer 3 — Primitive consumption(元件現況)

- A 家族:`SurfaceHeader` (`overlay-surface.tsx#SurfaceHeader`),有 `tabsSlot`(兩列 + 撤自身 border-b)
- B 家族:`ChromeHeader`(`patterns/header-canonical/chrome-header.tsx`)— DS 元件裡 Sidebar、AgentPanel、AppShell 右側面板、FileViewer(工具列、InfoPanel)的標頭都用它;AppShell 的頁首與全域頁首是插槽,由使用端放 `ChromeHeader`

**ChromeHeader API**(刻意窄:不開密度這類變體 prop,見下方「不開」):
```tsx
<ChromeHeader
  tabsSlot?: ReactNode            // Tabs row(兩列 + W1-W6 規則);給了就撤自身 border-b、由 TabsList 畫線
  leadingRail?: ReactNode         // AppShell primary-header globalHeader 用:固定 width=sidebar-width-icon 的左 rail,內 justify-center 排列(toggle/logo 跟 sidebar 收合 icon center x 對齊)。
  contentRowRef?: Ref<HTMLElement> // 放 children 的那一列(header content row)的元素,見下段
>
  {children}
</ChromeHeader>
```

**`contentRowRef` —— 給消費端接收合的那一列**(2026-12-06 BL-253):三種模式都指向 children 的直接父層 —— 單列 = header 本身(與 `ref` 同一個元素)、`tabsSlot` = 第一列、`leadingRail` = rail 右邊那一格。
- **預設不需要這個 ref**:標題列要收合按鈕時,把 `<Toolbar>`(`../action-bar/toolbar.tsx`)放進 children,它自己量寬、出收合鈕。`Toolbar` 包不住、要自己接 hook 時,才把 `useOverflowCollapse` 的 `containerRef` 給它(`../action-bar/action-bar.spec.md` 七「量法」);`tabsSlot` 模式的 `ref` 是外層直向的 header,接上去量到的是兩列的外框。
- ChromeHeader 仍只負責 slot 排版、不自己收合;由元件自己收合的標題列做在那個元件裡(例:行事曆 `../../components/Calendar/calendar-toolbar-context.ts`)。
- 命名:「content row」照本檔的「header content row」(Rule W2 / W4),`<部位>Ref` 同 DataTable `apiRef`、FileUpload `openRef`;外部同一寫法:MUI InputBase `inputRef`(<https://cdn.jsdelivr.net/npm/@mui/material@7.3.6/InputBase/InputBase.d.ts> L106–L109)、Mantine ScrollArea `viewportRef`(<https://cdn.jsdelivr.net/npm/@mantine/core@7.17.8/lib/components/ScrollArea/ScrollArea.d.ts> L24–L25)。
- 閘:`scripts/gates/browser/action-bar-toolbar-invariant.mjs`「標題列」段的 tabs 組(對照組:第一列拿不到這個 ref → 列溢出)。

**`leadingRail` 左格 —— 右邊線跟鈕同高,不撐滿頁首**:左格寬 = `--sidebar-width-icon`、內容水平置中(跟側欄收合後的圖示同一條垂直線)。左格高 = 鈕高(md 28 / lg 32)、中線 = 總高 ÷ 2(「3. Vertical rhythm」B 家族),右邊線只有這一段,不碰頁首頂、也不碰底線;左右位置跟側欄收合後的右邊線同一條垂直線,展開與收合都一樣。依據:user 2026-12-22 看過兩種畫法的對照圖後的原話(逐字)「不要撐滿這樣主header的視覺完整性才比較高吧」;這取代 2026-12-18 由 AI 從 user 2026-05-21「toggle button的容器右側應該要有分隔線吧該分隔線在sidebar收合時，會跟sidebar右側的分隔線連成一線」(8329015a1 commit 訊息逐字)推出的「從頁首頂畫到底線」。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` H4。

**不開**:`density?: 'md'|'lg'` 或只鎖標題列密度的 prop(M21:任意 density 等於把密度做成樣式變體)。ChromeHeader 一律跟所在那一塊的密度;要鎖密度就鎖整塊(`density.spec.md`「Canonical 情境 3 — 局部覆蓋」),只鎖標題列,標題會跟下面內容的左緣對不齊(同檔 Anti-patterns「把 density/layout-space lock 設在 header primitive」)【AI 推導 2026-11-14】。標題列元件上不准直接寫 `data-density` / `data-ui-size` / `data-layout-space`(閘 `scripts/gates/browser/overlay-density-lock-invariant.mjs` L3)。

### 空 children / action state 契約(rendering contract)

**空 children**:`ChromeHeaderProps extends React.HTMLAttributes<HTMLElement>`,故 `children` 型別上 optional;但**實作恆渲染固定高度 row**(single-row `h-[var(--chrome-header-height)]` + `border-b`,`chrome-header.tsx#ChromeHeader` 最後一個 return(註解「Single-row」那段);`tabsSlot` 模式 row 1 亦恆渲染(同一個元件裡註解「Row 1」那段))。因此:

- **沒有 title / actions 時不要渲染 ChromeHeader**——空 children 只會留一條固定高度 + border 的空白 chrome row(`tabsSlot` 模式更明顯:tabs 上方多整行空白標題列)。consumer 條件渲染,有內容才掛 header,而非傳空殼。
- **只有 tabs、無獨立標題列**的場景 → 用 standalone `<Tabs size="lg">`(tab 高 = chrome-header-height,見「選哪個 header」表 C 列),**不要**空 children + `tabsSlot` 硬撐。

**Action loading / disabled 歸屬**:ChromeHeader 只負責 slot 排版,**不擁有**注入 action 的非同步狀態。header 內 Button / 控件的 `loading` / `disabled` 由 consumer 注入的元件自帶(如 `<Button loading>` 自畫 spinner),ChromeHeader 層**無** loading / disabled prop。故本 primitive 的 **Loading 驗證 = N/A**(排版 primitive,無自身 async state)。

### Layer 4 — Hook mechanical

`chrome_header_dispatcher.sh` 依序 dispatch **4 個 lib helper**(完整清單 SSOT = dispatcher 本身,避免 spec drift):

- `lib/_app_shell_primary_header_consistency.sh` — primary-header layout 必傳 `globalHeader` prop,缺則 BLOCKER
- `lib/_header_with_tabs_border.sh` — TypeScript 語法樹逐一看 header 元件(`ChromeHeader` / `SurfaceHeader` / `*Header`),把 `<Tabs>` / `<TabsList>` / `<TabsTrigger>` 放在 `tabsSlot` 以外的地方(children 等)→ BLOCKER,修法「改用 tabsSlot」
- `lib/_tab_lg_chrome_header_equal.sh`(W3)— 從分類表 `tokens/token-registry.json` 讀兩顆的住處(現況 `tabs.css` / `uiSize.css`),分頁 lg 寫成 `var(--chrome-header-height)` 一行時相等由構造保證;寫回字面值時 parse 後 assert `--tab-height-lg` 像素等於 `--chrome-header-height`,任一方獨自改 → BLOCKER
- `lib/_chrome_header_handcraft.sh`— grep 是否仍有 hardcoded `h-[var(--chrome-header-height)] border-b` 自刻 chrome header(該消費 ChromeHeader primitive)
- （以上都是 lib helper,經 `chrome_header_dispatcher.sh` 統一 dispatch,沒有 standalone `check_*.sh` 檔。各支擋多兇只住各自的 hook 檔頭,本處不重述）

---

## 禁止事項

- ❌ Header 內同時有 header `border-b` 和 TabsList `border-b`(雙線)— per W1
- ❌ 在分頁鈕上另畫選中底線(畫法見 `tabs.spec.md`「禁止事項」)
- ❌ Negative margin 接 header 與 tabs row(脆弱 chain)— per W4
- ❌ Hardcode `h-16` / `h-14` / `h-12` 自寫 chrome header 高度 — 必 `--chrome-header-height`
- ❌ Header 內 close X 用 `size="md"` 或 `size="lg"`(real grep 100% sm)
- ❌ Tabs default 覆寫回 `size="md"`(W5 + W6)— cva default 已是 sm,不該寫回 md
- ❌ ChromeHeader children 塞 `flex-col` 第二行(title + 副標/description)— Chrome 家族永遠 single-row(上方「為什麼兩家族」段);頁面說明文字歸 content 區 page heading,非 chrome(要不要放、什麼時候放 → `../../components/AppShell/app-shell.spec.md`「Main slot」;2026-06-12 fork-drift 防線,同 sidebar.spec.md SidebarHeader 必單行條;registry antiPattern `chromeheader-subtitle-second-line` 機械攔)

---

## A11y 預設

- Header 用 `<header>` semantic element,ChromeHeader **不硬塞 banner role**。`<header>` 只在最近的 sectioning ancestor 是 `<body>` 時才是 banner([APG banner 範例 L66-L76](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/landmarks/examples/banner.html#L66-L76)、[MDN header#L71](https://github.com/mdn/content/blob/46bc51a679f027efc49508a449f7539ee1adca22/files/en-us/web/html/reference/elements/header/index.md#L71)):頁頂那一條是 banner;放在 `<aside>` / `<section>` / 浮層裡的不是;不是頁頂、卻直接在頁面層的(側欄標頭、主標頭版面的頁標頭)加 `role="none"`,寫法見「7. Element contract」
- Tabs 走 Radix Tabs(原生 `role="tablist" / role="tab" / aria-selected`)
- Dismiss button `aria-label="關閉"`(close X)
- 鍵盤:Tabs 左右方向鍵切換(Radix);Esc 觸發 dismiss(overlay 家族)

---

## 跨元件參考

- `patterns/overlay-surface/overlay-surface.spec.md` — A 家族 SurfaceHeader / SurfaceBody / SurfaceFooter SSOT
- `tokens/uiSize/uiSize.spec.md`「Chrome Header Height」段 — `--chrome-header-height` 高度 token(選型住本檔)
- `components/Tabs/tabs.spec.md`「Size」(size 階梯)+「Underline 與 TabsList border 的視覺關係」「出現在 Dialog / Sidebar / 任何 header」(border 視覺契約)
- `components/Button/button.spec.md` — size="sm" close X / inline action canonical
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/header-canonical.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `account-menu.spec.md`
- `agent-panel.spec.md`
- `app-shell.spec.md`
- `calendar.spec.md`
- `data-table.spec.md`
- `density.spec.md`
- `dialog.spec.md`
- `elevation.spec.md`
- `file-viewer.spec.md`
- `item-anatomy.spec.md`
- `overlay-chrome-sizing.spec.md`
- `overlay-surface.spec.md`
- `popover.spec.md`
- `radius.spec.md`
- `sidebar.spec.md`
- `tabs.spec.md`
- `uiSize.spec.md`
- `width-container.spec.md`
