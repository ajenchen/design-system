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

> **Foundational SSOT rationale**(行數上限以 `check_file_size_budget.sh` 的 case 表為準,本檔走一般 spec 那一檔;2026-05-17 建檔時寫的「cap 800」case 表從沒列過):本 pattern 統一**所有 header 家族**(chrome page header + overlay header)的視覺契約 — border ownership / padding / 高度策略 / tabs 連動 / dismiss canonical。consumer(`SidebarHeader` / `FileViewer Toolbar+InfoPanel` / `AppShell PageHeader+GlobalHeader` / `DialogHeader` / `DialogPaneHeader` / `SheetHeader` / `PopoverHeader`(Coachmark 也用它)/ 未來 Drawer)pointer 指向本 SSOT,**禁各自 hardcode**。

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
- ❌ 純內容區小標題(section heading)→ 用 typography(`text-h6` 等),不是 header primitive
- ❌ **Dialog / 浮層內 pane 的標題只是內容第一行**(如 detail dialog 右欄 metadata 欄的「General info」)→ 走 typography,不消費 header primitive。pane 的標題**分開判兩題**:**① 有沒有 ×** —— × 關的是它所在的那個容器;所在區域不能單獨關掉的標頭沒有 ×(理由與出處住 `../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」的「沒有 ×」;可獨立收起的 pane 如 FileViewer InfoPanel 用 `<ChromeHeader>` 帶 ×;對話框裡能單獨關的並排面板用 `DialogPaneHeader closable`,右側操作與 × 之間的分隔線由 DS 畫)。**② 要不要標頭元件** —— 看內容:有作用於這一區的操作、或下面要分頁 → 可以用標頭(對話框兩欄的右欄用 `DialogPaneHeader`,沒有 ×,`../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」);只有標題(包括資料欄 / metadata 欄那種標題只是內容第一行的)→ 文字標題就夠,純 typography,間距跟著 layoutSpace 原則走(不 flush、無 border-b、隨內容捲動)—— 理由是這一區只有標題要放(資料欄的標題就是內容第一行),不是因為不能關【② 的判準:AI 推導,協調者 2026-11-27 整理】。舊判準只回答 ①,2026-07 那版拿它回答 ② 是去脈絡(舊判準原文與 2026-11-27 查證撤回紀錄 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)【兩題分開的理由(user 2026-11-27 問句逐字與對照)住 `../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」的「沒有 ×」】。反例先例:DatePicker TimePickerSidePanel 同層級 caption 不消費 header primitive(date-picker.spec.md「TimePickerSidePanel header 下方無 divider」段)。外部對照:Carbon SidePanel(https://github.com/carbon-design-system/ibm-products/blob/main/packages/ibm-products-styles/src/components/SidePanel/_side-panel.scss)/ Material side sheet(https://github.com/material-components/material-components-android/blob/master/docs/components/SideSheet.md)皆「有 close affordance 才有正式 header + divider」(兩家講的是可關閉的側欄,對應 ①)。**本條管的範圍**:標題只是內容第一行的資料欄 / metadata 欄 —— 原情境是工作項詳情對話框右邊的屬性欄「General info」,標題就是內容第一行(`governance/planning/2026-07-10-dialog-split-body-proposal.md:83`)。設定對話框「左導覽 + 右內容」的右欄(帶動作或分頁時)本來就不在本條範圍:① 右欄不能單獨關掉 → 沒有 ×;② 可以用 `DialogPaneHeader`(與 DialogHeader 同一個 SurfaceHeader;放了就照本 spec;不放時照 `../overlay-surface/overlay-surface.spec.md`「左導覽 + 右內容」寫法 (b) 走文字)。依據:user 2026-11-27 回 H 批決策卡 H24a,逐字「確保左邊是 sidebar 右邊有按照 layout space 設計原則即可，若右邊有用到 header也是確保有維持header設計原則即可」【判讀:協調者 2026-11-27 依 H24a 字面:右欄用了標頭就照標頭原則 → 右欄可以用標頭】。
- ❌ 列表 row / menu item → 走 `item-anatomy`,不是 header
- ❌ **頁面內不可關閉的有框區塊**(設定卡、資訊區塊)的標題 → 不是 header primitive:標題由消費者用 typography(同上「內容區小標題」)+ token + item anatomy 自組,DS 不提供 Card 或區塊標頭元件(user 2026-11-26 原話:「這個由消費者自己定義了吧？反正我們都提供 token跟 item anatomy的設計原則了，應該就是依照那些去延伸就夠了吧？？？」;同一方向的先例見 `components/AppShell/app-shell.spec.md`「Main 內塞什麼」段 user 2026-11-06 原話)。手刻浮層標頭的閘(下方「機械防呆」)不擋這種標頭:直接寫在 `rounded-md` + `border` 區塊最上方、而且不在 Dialog / Sheet / Popover / HoverCard 等浮層裡;放進浮層裡就照擋(判法認得出的浮層限同一檔:直接寫在浮層底下,或寫成同檔的元件 / 變數再放進浮層;區塊元件在別的檔被放進浮層不在判法內)

**機械防呆**(讓 AI 即使誤判也被擋):手刻 chrome header(`h-[var(--chrome-header-height)] border-b`)→ `_chrome_header_handcraft` 攔;手刻 overlay header(`px-loose + border-b border-divider` 簽名)→ `check_story_invariants.sh` 規則 R9 BLOCKER(產品端同一組簽名:`check_consumer_code_quality.sh` 浮層段;四支閘共用 `hooks/lib/tsx-governance-analysis.mjs` 的 `page-block-header-mask` 放行上一段的頁面區塊標頭)。命名前綴(`chrome-` / `overlay`-surface)本身自帶 surface 語意,讀到名字即知用途。

## 定位

兩個 header 家族(實作 pattern 不同,**視覺契約相同**):

| Family | 實作 | Consumer | Spec home |
|---|---|---|---|
| **A. Padding-based**(overlay)| `py-[var(--layout-space-tight)]` + `data-unbounded` slot trick;高度由內容決定但對齊 `--chrome-header-height` | DialogHeader / SheetHeader / PopoverHeader / 未來 Drawer | `patterns/overlay-surface/overlay-surface.spec.md`(L1 SSOT)+ 本 spec(cross-family canonical) |
| **B. Fixed-height**(chrome)| `h-[var(--chrome-header-height)]` + `items-center`,剛性高度 | SidebarHeader / FileViewer Toolbar / FileViewer InfoPanel / Page top bar(Calendar 工具列 2026-11-27 移到格子區的框外、改成一列 sm 控件,同表格上方的工具列,不再是這一家;`../../components/Calendar/calendar.spec.md`「外殼」「工具列」) | 本檔「Chrome header 選型 canonical」的「2 種 pattern 對照」Fixed-height 列(cross-family canonical) |

**為什麼兩家族?** 因 overlay 標題區可能附小標 / 說明(Dialog / Sheet 標題 + 說明、決策卡小標 + 題目)— 剛性高度會切掉。Chrome 家族 永遠 single-row(toolbar / nav)— 剛性高度給 layout 預測性。兩 pattern 並存(判斷見下方「Chrome header 選型 canonical」的「Decision tree(必走)」)。

## Chrome header 選型 canonical(2026-04-22 v5 整合;2026-12-22 自 uiSize.spec.md 搬來)

**這裡是選標頭的唯一入口**。任何新 chrome surface(modal / toolbar / sidebar / banner)的 header 實作都從這裡開始判斷。

---

### Decision tree(必走)

```
┌─────────────────────────────────────────────────────────────┐
│ Q: 這個 chrome header 會不會附小標 / 說明?              │
│    (標題本身單行截斷)                                      │
└──────────────┬──────────────────────────────────────────────┘
               │
      ┌────────┴────────┐
      │                 │
      ▼                 ▼
    不會               會 / 可能有
      │                 │
      ▼                 ▼
 【Fixed-height】     【Padding-based】
  剛性宣告 chrome    彈性宣告 chrome
  不會 grow          會隨內容 grow
      │                 │
      ▼                 ▼
  h-[var(--chrome-      overlay family:
   header-height)]     用 SurfaceHeader(見下)
  + items-center       非 overlay:
                       py-[var(--layout-space-tight)]
                       + data-unbounded slot trick
```

---

### 2 種 pattern 對照

| Pattern | CSS | 語義宣告 | 適用場景 |
|---------|-----|---------|---------|
| **Fixed-height**(剛性)| `h-[var(--chrome-header-height)]` + `items-center` | 「content 永遠單行固定結構,不會 grow」 | Sidebar / FileViewer toolbar / FileViewer InfoPanel / app top bar / page header |
| **Padding-based**(彈性)| `py-[var(--layout-space-tight)]` + unbounded slot trick | 「content 可以 grow — 小標 / 說明」 | Dialog / Sheet / Popover / Coachmark header + footer |

**兩個 pattern 在單行 content 下視覺等效(Dialog / Sheet 是 48/56;Popover / Coachmark 版面間距鎖 md,是 45,`../../tokens/density/density.spec.md`「Tier alignment」),但語義不同 — 選錯違反元件設計意圖**。

---

### 世界級對照(8 家 DS 同一 split pattern)

| DS | Fixed-height 實例 | Padding-based 實例 |
|----|-------------------|-------------------|
| Material M3 | AppBar 56/64 dp | Dialog min-height + padding | <!-- @benchmark-unverified -->
| Polaris | TopBar 56px | Modal padding-based |
| Atlassian | global nav / top bar | Modal padding |
| Carbon(IBM)| UIShell 48px | Modal |
| Ant Design | Layout.Header | Modal(支援 subtitle prop)|
| Apple HIG | NavigationBar(compact)| Alert padding + NavBar large title grow |
| GitHub Primer | PageHeader | Dialog padding |
| VS Code / Figma | Activity Bar / toolbar | — |

**結論**:我方 "fixed / padding split" 是 8 家中 7 家的共通 pattern。

---

### 本 DS 當前分類

- **Fixed-h**:Sidebar header / FileViewer toolbar + InfoPanel header / app top bar(grep verify;Sidebar footer 隨內容,不屬此類)
- **Padding-based**(via SurfaceHeader/Footer):Dialog / Sheet / Popover / Coachmark header + footer
- **獨立 banner family**(不屬 chrome canonical):Notice / Alert / Toast(`px-4 py-3` fixed)

**一致性原則**:同元件不切換 pattern(FileViewer toolbar 永遠 fixed / Dialog 永遠 padding-based)。

---

### Overlay family 的 padding-based 實作

Overlay family 套 v5 `data-unbounded` slot trick(Button unbounded → SurfaceHeader 套負 my calc → 視覺 / a11y / 幾何同時對齊 chrome-header-height)。**完整細節**:`../overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」。

---

### 選錯的後果(驗證 decision tree 的重要性)

- **Fixed-height 套到能 grow 的 chrome**(e.g. 把 Dialog 改 fixed-h 48):DialogDescription 被剪切 → 違反 modal 作為完整決策 context 的職責
- **Padding-based 套到剛性 chrome**(e.g. 把 Sidebar header 改 padding-based):高度會變成內容驅動，違反 sidebar 的固定 chrome contract
- **overlay 用 xs dismiss(size 而非 layout-slot trick)**:按鈕縮到 24,跟 overlay chrome 的比例不協調;理由與 user 原話見 `../overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」

---

### 新元件 chrome 建立 checklist

建新 surface with chrome header 前必過:
1. ☐ 跑 decision tree:header 會 grow 嗎?(會不會附小標 / 說明?)
2. ☐ 選 pattern:fixed-h OR padding-based
3. ☐ 若 fixed-h:用 `h-[var(--chrome-header-height)]` + items-center,不自訂高度
4. ☐ 若 padding-based + overlay family:直接用 SurfaceHeader / SurfaceFooter primitive(繼承 v5 trick)
5. ☐ 若 padding-based + 非 overlay(少見):自行 `py-tight`,操作鈕往外溢出一半用底層寫法 `line-bleed-[<子層高>]/[<錨線>]`(能包一層格子就用 `line-slot`;`../element-anatomy/element-anatomy.spec.md`「第一行中線」),不手寫 `my-[calc(...)]`,並在 spec 記錄 rationale
6. ☐ Dismiss button:overlay 用 `<Button dismiss size="sm" data-dismiss />`(native sm,trick 自動套);notification banner 用 `<Button dismiss size="xs" />`(family 特化)


## 可裝任意內容的容器:標頭與底部能力等價(2026-12-11,BL-427)

**規則**:可裝任意內容的容器 —— Sheet、Dialog、右側面板(`AppShellAside`)—— 標頭與底部能力等價;不等價的那一格要在下表最後一欄寫理由。依據:user 2026-12-11 原話(逐字)「右側標頭要可開分頁反正就是SSOT ,sheet和對話框都可以，結果右側欄不行不是很怪嗎？他們不是都是可以裝相同內容的容器？那應該要盡量有等價的設計吧？」(待辦 BL-427)。等價指**能力**(有沒有那個位置、怎麼傳),不是長相:三者各照自己的家族畫(Sheet / Dialog = A. Padding-based,右側面板 = B. Fixed-height,上方「定位」)。

**不在這一組**:左側 Sidebar 是導覽容器(`../../components/Sidebar/sidebar.spec.md`:38「應用程式的主導覽外殼」、:42 內容是 Family 1 選單項、:44「不是 … Sheet / Drawer」),只共用本檔的標頭視覺規則,不做能力等價(協調者 2026-12-11 依既有規格更正範圍);Popover 是錨在觸發點的輕量浮層(`../../components/Popover/popover.spec.md`:25「non-modal 輕量浮層」、:77「若需要大 title,視為該用 Dialog 而非 Popover」),不裝「跟對話框相同的內容」,不在這一組【AI 依既有規格判定】。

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

- **Token**:`border-b border-divider`(1px / `--divider`,`semantic.css`;舊稿誤寫的變數名與改正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
- **Default**:有 border(分區效果)
- **Auto-suppress when tabsSlot**:見下「tabsSlot 連動」段

### 2. Horizontal padding

- **Token**:`px-[var(--layout-space-loose)]`(md=16px / lg=24px)
- **不可 override**:tabs / content / actions 所有 slot 統一靠齊此 padding

### 3. Vertical rhythm

- **A 家族**:`py-[var(--layout-space-tight)]`(md=12px / lg=16px)+ `data-unbounded` slot trick → 實際高度對齊 `--chrome-header-height`
- **B 家族**:`h-[var(--chrome-header-height)]`(md=48px / lg=56px)+ `items-center`;**總高含 1px 底線**(相鄰頁首 / Sidebar 頂列的底線因此在同一條線上),底線佔掉的 1px 由上方 `pt-px` 抵回 —— 置中的那一格 = 總高 − 2(md 46 / lg 54,偶數),控制項中線離頁首頂 = 總高 ÷ 2,跟 `tabsSlot` 模式第一列同一條線,偶數高的控制項落在整數像素(md 28px 的鈕上緣 = 10;BL-634)。不抵回時置中格是奇數(47 / 55),28px 的鈕落在 9.5,瀏覽器把字與圖示往不同方向吸附,帶字的鈕跟圖示鈕差約 1px。
- **固定高、底線含在高度裡的容器有兩種置中基準,看裡面裝什麼**(0.1.0-beta.168 BL-657):頁首裝控制項、帶字的鈕跟圖示鈕並排 → 含線的整框置中(上一條);表格的列裝一行字加純圖示鈕 → 看得到的區域置中(`../../components/DataTable/data-table.spec.md`「四、行高模式」,實量數字也在那裡)。

### 4. Dismiss icon button(close X)

- **Token**:`<Button iconOnly size="sm" dismiss />`(28px @ md / 32px @ lg)
- **永遠 size="sm"**(不論家族 / density):chrome / overlay header 內 button 一律 sm。**廣化(2026-06-12 user 拍板)**:header 內**所有 field-height 控件**(Button / Input / Select / SegmentedControl / Combobox 等)一律 `sm`,禁混雜不同 field height(Tabs 跟齊 chrome 高度,唯一例外 = 「Tabs 取代整個 header」的 standalone `size="lg"`,見上方表)
- **sm 由標頭給、不靠每處寫(2026-12-20,BL-689)**:兩個家族的根(`ChromeHeader`、`SurfaceHeader`;SidebarHeader / AgentPanelHeader / AppShell 頁首 / DialogHeader / DialogPaneHeader / SheetHeader / PopoverHeader 都經它們畫)本身就是一個區域:裡面**沒寫 `size`** 的欄位控件與按鈕自動是 sm,**明寫的 `size` 照樣優先**;從標頭打開的浮層不繼承。機制與區域清單只住 `../overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」,本段不重述。Tabs 不讀這一層(自己的 `size`,照上一條的例外)。使用端在標頭裡不必寫 `size="sm"`;明寫 md / lg 由出貨的 hook 擋(`check_consumer_app_invariants.sh` C24)
- **右側操作區**(兩個家族同一套規則):〔操作 …〕〔分隔線〕〔×〕,× 永遠最右;排序與 variant 照 `../action-bar/action-bar.spec.md` 二、三節,兩者都有時必加分隔線(同 spec 五 第 3 條 + 「分隔線幾何」)。寫法分兩個家族:
  - **A 家族(SurfaceHeader)**:走 SurfaceHeader 的右側按鈕位(`actions`;Dialog / Sheet / Popover 已內建 ×),分隔線由 DS 放,consumer 禁止在 children 自刻 —— 規則住 `../overlay-surface/overlay-surface.spec.md`「SurfaceHeader」右側按鈕位。
  - **B 家族(ChromeHeader)**:右側放 `<ButtonGroup>`(操作 + `ButtonDivider` + 關閉),照本 pattern 的 canonical 範例 `header-canonical.stories.tsx` SingleRow(ButtonDivider 要住在自動高度的 ButtonGroup 裡,`action-bar.spec.md`「分隔線幾何」前提)。

### 4.5 Chrome header avatar SSOT(2026-05-21 AI 建議、user 採納;2026-06-17 擴涵 account entry;2026-12-08 user 定兩種密度都維持 24)

**Canonical**:Chrome header avatar = **24px,density-fixed,row-size-fixed**。涵蓋同一條 chrome header 內**兩種** avatar,皆 24px:**(a) 品牌 mark**(WorkspaceBrand,左)+ **(b) 帳號入口 account entry**(primary-header globalHeader 右側的個人設定 avatar)。同一條 chrome header 內所有 avatar 尺寸一致。標頭高跟著密度走(標準密度 48、寬鬆密度 56,`--chrome-header-height`),頭像不跟:兩種密度都是 24。設計理由(AI,2026-05-21):chrome header avatar(品牌或帳號)是身份識別 mark,視覺穩定優於 density 緊鬆 / row size 調整;**帳號入口雖可互動,互動感由 focus ring + hover 提供,不靠把 avatar 放大到 field height**(button 的尺寸跟著 density 走 `--field-height-*`,avatar 不綁同邏輯;2026-09-24 更正原文的「button 跟 density 走 touch target 邏輯」—— 本 DS 以滑鼠指標的精度為前提,尺寸不以觸控門檻推導,見 `ds-canonical/references/hit-area-canonical.md`)。
- **出處**:2026-05-21 是 AI 建議、user 採納(本段標題原寫「per user directive」不實,2026-12-09 更正,BL-361)。commit 96995f6d 記的 user 原話(逐字)是方向核可與採納:「我覺得A方向對」(commit 註:ChromeHeader / header-context SSOT lock 方向)、「都照你建議做」(commit 註:從 minimal A 升 local-token 路徑);「不隨密度變」是 AI 提案的內容,當時要修的是寬鬆密度下側欄收合時 logo 偏左 8px。**2026-12-08 user 定兩種密度都維持 24**:user 先問「另外 header的avatar 和logo的尺寸也不隨著density lg有所變化的原因是？好奇這種尺寸的ｈｅａｄｅｒ,世界級的設計大概都會用多大的avatar?」,看過實量(AppShell「主標頭」範例:標頭 48 / 56、切換側欄鈕 28 / 32、品牌圖與帳號頭像 24 / 24)與三家帳號頭像尺寸的對照(24 / 28 / 28,就是下一條那三家;標頭高當時只列了 56 那一家,另兩家的標頭高 2026-12-09 才補查)後,理由照 user 原話(逐字;第一則節錄後半,前半講側欄尺寸):「目前desnsity的字體大小都不會變對吧？然後其實logo的尺寸跟目前其後方的字體大小是比較匹配的,所以好像不應該變大，如果字體是不變的話  而 avatar 感覺要不就是取決於logo大小要不就是取決於按鈕大小？如此視覺才會比較平衡？」、「我覺得 avatar 在48px header用24px比較美觀也比較不會讓重點失焦 所以可能都維持24px比較好？」。字級不變屬實:密度只切元件高度 / 內距與版面間距(`../../tokens/density/density.spec.md` 開頭的表),`../../tokens/typography/typography.css` 沒有依密度切換的規則【判讀:協調者 2026-12-08:12:06 原句句末是問號,讀為定案(協調者 12:08 回覆「這個決定我已經記下」,user 之後沒有異議);「都維持」= 標準 / 寬鬆兩種密度的品牌圖與帳號頭像都維持 24;user 原句只講到 48px 標頭】。
- **世界級對照**(只比帳號頭像;2026-12-09 逐行讀原始碼核對,BL-361):三家的頭像尺寸都寫死在元件裡、不讀標頭高度。Atlassian 頂列預設 48、全高側欄加上加高開關時 56([top-nav.js](https://unpkg.com/@atlaskit/navigation-system@7.2.1/dist/es2019/ui/page-layout/top-nav/top-nav.js) 第 50–51 行),帳號鈕的頭像 `size: "small"`([profile.js](https://unpkg.com/@atlaskit/navigation-system@7.2.1/dist/es2019/ui/top-nav-items/profile.js) 第 14–18 行)= 24([constants.js](https://unpkg.com/@atlaskit/avatar@25.11.0/dist/es2019/constants.js) 第 1–3 行),兩種高度都是 24;Polaris 13.9.5 頂列 56([global.css#L41](https://github.com/Shopify/polaris-react-archive/blob/b0a13b7a5058817c3dcf7346020c9e4a44be8148/polaris-react/src/components/AppProvider/global.css#L41)、[TopBar.module.css#L4](https://github.com/Shopify/polaris-react-archive/blob/b0a13b7a5058817c3dcf7346020c9e4a44be8148/polaris-react/src/components/TopBar/TopBar.module.css#L4)),使用者選單頭像 `size="md"`([UserMenu.tsx#L80-L81](https://github.com/Shopify/polaris-react-archive/blob/b0a13b7a5058817c3dcf7346020c9e4a44be8148/polaris-react/src/components/TopBar/components/UserMenu/UserMenu.tsx#L80-L81))= 28([Avatar.module.css#L5](https://github.com/Shopify/polaris-react-archive/blob/b0a13b7a5058817c3dcf7346020c9e4a44be8148/polaris-react/src/components/Avatar/Avatar.module.css#L5));Ant Design Pro-layout 7.22.6 標頭沒給高度時 56([style.ts#L17](https://github.com/ant-design/pro-components/blob/9b4b8f281e72d8209d7696923e30d4d4cde97ddc/packages/layout/src/components/GlobalHeader/style.ts#L17)),帳號頭像 `size={28}`([ActionsContent.tsx#L32](https://github.com/ant-design/pro-components/blob/9b4b8f281e72d8209d7696923e30d4d4cde97ddc/packages/layout/src/components/GlobalHeader/ActionsContent.tsx#L32))。本 DS 跟 Atlassian 一樣 24、兩種高度都不變;Polaris 與 Ant Design Pro 在 56 的標頭用 28 —— 對照只說明 24–28 都在世界級範圍內,選 24 依的是上一條 user 的判斷,不是「世界級都用 24」。原文「5 家世界級共識…皆固定 24px」與 Polaris 原始碼不符、其餘幾家沒有出處,已拿掉。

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

- `text-body-lg font-medium` 或 `text-h6`(細節由 family spec 自決)。B 家族標題列(標題 + 右側操作)空間不足時標題怎麼縮、怎麼截斷、按鈕怎麼收、兩者間距多少 → 只住 `../action-bar/action-bar.spec.md`「搜尋框 / 標題」(2026-12-04 BL-183),本 spec 不重述;A 家族浮層標題列照 `../overlay-surface/overlay-surface.spec.md`

### 6. Background ownership(2026-05-20 codify per user directive,SSOT)

**核心原則**:Header 自身**不該畫 bg**。bg 永遠屬於「header 所在 surface 層」的職責。違反 = 顏色疊加 / drift / 跨 consumer 視覺不一致(user 2026-05-20 抓 aside header bg-surface 疊在 aside bg-surface 上)。

**3 場景分類**:

| 場景 | Header bg | Parent surface | Rationale |
|---|---|---|---|
| **Top-level chrome header**(直接坐 canvas 上,如 PageHeader / app top bar)| **自畫 `bg-surface`**(consumer 透過 `className="bg-surface"` 注入 ChromeHeader)| Main content 是 `bg-canvas`,header 本身就是 chrome region marker 必須區分 work area | `<ChromeHeader className="bg-surface">` |
| **Nested chrome header**(parent 已是 chrome region:SidebarHeader / AsideHeader / FileViewer InfoPanel)| **transparent**(不傳 bg className,繼承 parent)| Sidebar / Aside 自身已 `bg-surface`,header 再畫 = 同色疊加(理論透明)但給 dark mode 半透明變體留 drift 風險 | `<ChromeHeader>`(無 bg className)|
| **Overlay header**(Dialog / Sheet / Popover)| **transparent** | Overlay 自身 `bg-surface-raised`,header 透明繼承 | `<SurfaceHeader>`(SurfaceHeader 內無 bg) |

**反 pattern 錨例**(2026-05-20 修正的三處:aside 內建 header 疊色、PageHeader / IconCollapse demo 自刻 header)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

### 7. Element contract(實作層,2026-05-20)

ChromeHeader 內部用 `<header>` element(非 `<div>`)。HTML5 spec 允許 sectional content 多次 `<header>`(`role="banner"` 只 page top 一個,sectional 內 default `<header>` 不自動有 banner role)。統一 element contract 消除「何時用 header / 何時用 div」consumer drift。(與規則 6 背景所有權是兩個層級:6 是設計原則,本條是 code contract。)

**不當 banner 的寫法 = `role="none"`**(2026-12-12,BL-382 M-01;稽核實量 AppShell 三則各 2 個 banner):`<header>` 直接在頁面層(外層只有 `<div>`)時瀏覽器一律當 banner,不只頁頂那一條 —— 所以不是頁頂的 chrome header 要明說不當地標。元素不換(本條不變),只加 `role="none"`(ARIA in HTML 允許 `header` 用 `none`;HTML 屬性照常往下傳,不另開 prop)。DS 內建兩處:`SidebarHeader` 一律 `role="none"`;AppShell `primary-header` 版面的頁標頭欄裡的 ChromeHeader 預設 `role="none"`(頁頂是 globalHeader;`../../components/AppShell/app-shell.spec.md`「A11y landmark」)。consumer 明寫 `role` 時以它為準。

**量測記號(不帶樣式;2026-12-19,BL-710)**:ChromeHeader 三種模式的 `<header>` 都帶 `data-slot="chrome-header"`,帶 `tabsSlot` 時固定高的第一列另帶 `data-slot="chrome-header-row"`;AppShell 的頁首欄 / 全域頁首欄外層帶 `data-app-shell-header="page"` / `"global"`。產品端 `npm run verify:consumer` 的 `audit:a11y` 在建置後的頁面靠這幾個記號找到頁首、量總高 = `--chrome-header-height`(上方「3. Vertical rhythm」B 家族;對照表 `packages/design-system/tools/ui-geometry/contract.json` 的 `chrome-header-height` 列)—— 用 `className` 改了高(例 `h-14`)Tailwind 會換掉高度 class,記號不會跟著被換掉,所以量得到。記號改名或拿掉 → 對照表產生器 `scripts/tools/ui-geometry-contract.mjs` 紅。

---

## tabsSlot 連動(本 SSOT 最核心契約)

當 header 帶 Tabs 時,**6 條 lockstep 規則**。Tabs 進 header 只有一條路:`tabsSlot`(ChromeHeader / SurfaceHeader,以及繼承它們的 SidebarHeader / DialogHeader / SheetHeader,與右側面板 `AppShellAside` 的 `tabsSlot` —— 2026-12-11 起,轉給它標頭的 ChromeHeader,見下方「可裝任意內容的容器」);把 `<Tabs>` / `<TabsList>` 寫進 header 的 children 由 hook `_header_with_tabs_border.sh` 擋。舊的 `withTabs` 布林 2026-11-16 移除(`../../../ds-canonical/references/props-naming.md`「相容政策」;登記在變更帳本 `../../../ds-changes.json`;移除理由原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

### Rule W1:Border ownership = semantic vs paint 拆分

**規則**:**Header 是 semantic owner**(「這 surface 需要 bottom border 分區」是 header 的概念決定),**Paint owner 隨 state 變**:
- 沒給 `tabsSlot` → header 自畫(`border-b border-divider`)
- 給了 `tabsSlot` → header **auto-suppress 自己的 paint**,**TabsList 自身的 `border-b border-divider` 接管實際 paint**(視覺同一條線;`tabs.tsx#TABS_LIST_BASE` 用 `border-divider` neutral-4,同 Dialog/Sheet/Popover/Sidebar header)。scroll / menu 溢出模式由 Tabs 改在捲動遮罩外畫同色的一條(`tabs.tsx#TabsOverflowBaseline`,2026-11-17;遮罩會連 TabsList border 一起淡掉),paint owner 仍在 Tabs,理由見 `tabs.spec.md`「TabsList 容器寬度」

**這不是 reject user 直覺**(「border 該由 header 自己畫」)— 而是把「誰負責這條線存在」和「誰實際 paint」拆開。User 直覺 = semantic ownership 正確;DS 實作 = 有 tabsSlot 時 delegate paint 給 TabsList,因為 tabs selected underline 是「從 1px gray border 長出 2px primary」設計 idiom(`tabs.spec.md`「Underline 與 TabsList border 的視覺關係」),paint owner 不在 tabs 會讓 underline 失去 base line。

**世界級對照**:
- GitHub Primer PageHeader verbatim:「`hasBorder` defaults true,**but border NOT rendered if Navigation child contains UnderlineNav**;UnderlineNav itself provides bottom border」(`primer.style/components/page-header/react`)
- 我們既有 spec:`tabs.spec.md` 「出現在 Dialog / Sidebar / 任何 header」段「Consumer 把 Tabs 放在 header 區域內、移除 header 自己的 `border-b`,讓 Tabs 接管」
- 我們既有禁止:`tabs.spec.md`「禁止事項」段「Dialog / Sidebar header 內不得同時有 header `border-b` 和 TabsList `border-b`——會出現雙線」

**Counter-pattern(reject)**:Material UI 採 parent-owned separator、Tabs 只負責 active indicator；本 DS 不採此方向。既有契約把 separator 與 active indicator 視為 TabsList 的同一組狀態邊界，改成 parent-owned 會同時更換責任歸屬與既有 consumer contract。 <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->

### Rule W2:Tabs 水平 padding 對齊 header(by inheritance,不重複設)

**規則**:TabsList **不設自己的左右 padding**,**繼承** parent header 的 `var(--layout-space-loose)` padding。視覺結果 = tabs 第一個 trigger 從 header 內邊起 = 跟 header content row 對齊。

**實作機制(2026-05-18 v3 — `tabsSlot` prop,分隔線寬度填滿整個 dialog;user 要求,原話(逐字)「然後那條分隔線寬度應該要填滿整個dialog吧?」,轉錄在 2ae42d136 的 commit 訊息)**:

ChromeHeader / SurfaceHeader 新增 `tabsSlot?: ReactNode` prop。提供時自動 **column mode**:
- Row 1:children(title + close X / actions)— 跟 single-row 模式同 padding,但 border-b 撤掉
- Row 2:tabsSlot 包在 `<div className={HEADER_TABS_SLOT_WRAPPER_CLASS}>`(= `[&_[data-tabs-inset]]:px-[var(--layout-space-loose)] [&_[data-tabs-inset]]:[--tab-inset:var(--layout-space-loose)]`:注入左右內距,同一值另給 `--tab-inset`(menu 模式捲動容器用它把內距推進捲動內容,v6 BL-632);`chrome-header.tsx` 單一 SSOT const;wrapper 本身**不** inset,只用 CSS arbitrary variant 對契約元素注入內 padding)
  - **選取契約 = `data-tabs-inset` attribute(v5,2026-11-29)**:Tabs 在「要吃容器內距」的那一層自標 `data-tabs-inset`(`tabs.tsx` `TABS_INSET_ATTR`):**none 模式(沒有尾端插槽)= `role=tablist` 元素**(灰線是它的 border、要跨滿,內距只把分頁推進來);**scroll / menu 模式與有尾端插槽時 = 分頁列最外層**(灰線 `TabsOverflowBaseline` 那一層)—— 內距落在捲動區、⌄、尾端插槽、左右箭頭**外面**,灰線 absolute 貼 padding box 照樣跨滿到 header 邊。wrapper 用 descendant selector,不依賴 DOM 深度(beta.86 overlay 包裹層教訓;v1–v5 歷史錨 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。`role=tablist` 元素仍自標 `data-slot="tabs-list"`(對齊 shadcn v4 tabs.tsx `data-slot` idiom,https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/tabs.tsx;閘與量測讀它),只是不再當注入對象
  - **溢出模式的幾何 = 獨立使用的幾何**(v5)【AI 推導】:⌄ / 尾端插槽 / 右箭頭右緣離 header 邊一份 loose;**捲動區撐到邊、兩端內距放進捲動內容**(v6 2026-12-17 BL-632,世界級對照與做法 → `../../components/Tabs/tabs.spec.md`「溢出模式的捲動區撐到邊、兩端內距放進捲動內容」):menu 模式左撐到 header 邊、右撐到 ⌄ / 尾端插槽,scroll 模式的左右箭頭就是邊界;最後一個分頁的字到 ⌄ = 一份 loose(`tabs.spec.md`「尾端插槽」幾何表);第一個分頁的字對齊 header content row(本條)。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W2-溢出(標準與寬鬆密度,對照組把內距搬回 tablist、捲動區退回修前必紅)
  - **TabsList 全 dialog 寬 = TabsList 自帶,wrapper 不注入寬度**:none 模式 `w-full`(tabs.tsx 自帶)→ 自身 `border-b border-divider` 延展全 dialog 寬 = W1 視覺一條線;scroll / menu 模式 `min-w-full`(border 列隨溢出內容成長;blanket `w-full` 會把 border 截在可視寬 → **禁**由 wrapper 注入寬度)—— 溢出模式這條 border 只留透明列,看得到的灰線是 Tabs 畫在捲動遮罩外、橫跨整列的那一條(2026-11-17,`tabs.spec.md`「TabsList 容器寬度」)
  - **padding-x = px-loose**(none 模式在 TabsList 內、溢出模式在分頁列外層)→ triggers 從 px-loose 內邊起,對齊 header content row(W2 alignment 達成;三種 overflow 模式同享)
  - Selected trigger 2px primary 真 overlay 1px gray 線(`tabs.spec.md`「Underline 與 TabsList border 的視覺關係」;溢出模式蓋在遮罩外那一條之上)

**W2 spec 註**:原 W2「TabsList 不設左右 padding,繼承 parent header padding」描述假設 ChromeHeader single-row 模式;**column mode 下實作機制改為 CSS arbitrary variant 對 `[data-tabs-inset]` 注入 padding**(不是 by-inheritance 從 wrapper;none 模式落在 TabsList 內,溢出模式與有尾端插槽時落在捲動區外的分頁列,見上方「選取契約」)。Selected primary overlay full-width gray 共識(GitHub Primer UnderlineNav [UnderlineTabbedInterface.module.css#L12-L14](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/internal/components/UnderlineTabbedInterface.module.css#L12-L14) / Ant Design line type [tabs/style/index.ts#L420-L430](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L420-L430) / Mantine default [Tabs.module.css#L160-L172](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/packages/@mantine/core/src/components/Tabs/Tabs.module.css#L160-L172))需要 TabsList 自畫 full-width border。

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
| **C. Standalone(tabs 取代 chrome header)** | `lg`(48/56)| Tabs 直接取代 header 用,**tab 高 = chrome-header-height 像素相等**(48/56)— Ant verbatim「Large size tabs are usually used in page header」 | <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->

**Token alignment 強連動**:`--tab-height-lg` md=48 / lg=56 與 `--chrome-header-height` md=48 / lg=56 **像素完全相等**(`--chrome-header-height` 是共用刻度,住 `tokens/uiSize/uiSize.css`;`--tab-height-lg` 是 Tabs 的值,2026-11-11 起住 `components/Tabs/tabs.css`;兩顆住處的唯一登記在 `tokens/token-registry.json`;`globals.css` 只是 aggregator,不定義此 token)— 這是「lg tabs 取代 chrome header」的 SSOT linkage 鐵證。

**Enforcement = CSS alias,一個住處**(2026-11-15 改;稽核 P04 / B6;【AI 推導 2026-11-15】依 `tokens/token-system.spec.md` 規則 2「同一個值只有一個住處」做的工程修正,user 沒有逐字決定過這一改,值逐格不變):`components/Tabs/tabs.css`「衍生值」段寫一行 `--tab-height-lg: var(--chrome-header-height)`,宣告在 `:root` 與每個換密度的元素上(`[data-density]` / `[data-ui-size]` / `[data-layout-space]`),每一層用該處的標頭高重算 —— 改標頭高,lg 分頁自動跟著,不再有「只改一邊」這回事(2026-05-17 起「兩份字面值 + hook assert」的舊做法與它為何不成立 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。**機制**:`chrome_header_dispatcher.sh` → `lib/_tab_lg_chrome_header_equal.sh` 認得這一行 alias(相等由構造保證,只再驗標頭高三段完整);有人寫回字面值時照舊逐段比對、不等就擋;區塊換密度時的實際值由 `scripts/tests/test-density-subtree-token-parity.mjs` 在瀏覽器實算。

### Rule W4:Tabs row 與 header content row 為 flush stack(無 negative margin)

**規則**:有 tabs 的 header,header content row(title + actions)在上 / tabs row 在下,中間 **gap = 0**,直接疊。

**Rationale**:negative margin chain 會破 M25「Layered chain invariant 必整鏈 forward」— 任何 ancestor 改動 padding/height 都會讓 negative margin 視覺漂移。改用 flush stack(`<div className="flex flex-col">`)— tabs 列直接接在標題區下方、底線由 tabs 列自己畫,兩 row 各自管自己 vertical rhythm,zero coupling。

### Rule W5:md tabs size 為 future tier,目前無 use case

**規則**:`--tab-height-md`(40/48)token **保留**,但**目前無 recommended use case**;新 consumer 想用 md 必先諮詢 DS owner 取得 use case rationale。

**Rationale**:
- Header 內 tabs 對應 button-sm → tabs sm(W3 已 cover)
- 獨立 chrome-replacement tabs → tabs lg(W3 已 cover)
- 中間階梯(md=40)無清楚場景 — 多家世界級 DS(Material / MUI / Primer / Polaris)只有 1 個 default size(無 sm/md/lg 階梯)= sweet spot 只需 2 tier <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->

**保留 md**:Tabs `size="md"` 與 `--tab-height-md` 都保留,spec 明寫 future tier。依據:user 2026-11-17 對決策頁 r10 第 6 題②的留言(逐字,貼在「乙 保留」那一列):「我認為要保留，md有可能會用在主內容區內吧？」—— user 決定保留;用途 user 提到可能用在主內容區(問句,未定),所以本檔不把「主內容區」寫成 md 的定案用途,新 consumer 要用 md 仍先諮詢 DS owner(上方「規則」)。(2026-11-16 以前的保留理由與撤回原因 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

### Rule W6:Default tabs size 為 sm(已 land)

**規則**:Tabs `cva defaultVariants.size = 'sm'` — **已 land**(`tabs.tsx#TabsList` param `size = 'sm'` + `tabs.tsx#tabsTriggerVariants` trigger cva `defaultVariants.size = 'sm'`,inline comment「2026-05-17 從 'md' 改 'sm'」)。

**邊界 — tabs 超寬溢出**:header 內 TabsList 溢出處理走 `components/Tabs/tabs.spec.md`「Overflow 模式」(`TabsList` `overflow` prop:none / scroll / menu),非本 SSOT scope。

**Rationale**:overlay / chrome / dense toolbar 用 sm(tab 高 32/40)對齊 Ant「small size could be used in Modal」([tabs/demo/size.md#L7](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/demo/size.md#L7))。production consumer 主要在 stories;cva default 改 sm 已過 visual baseline diff merge。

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

6 consumer spec.md 在 Header 段加 pointer:
- `components/Sidebar/sidebar.spec.md`
- `components/FileViewer/file-viewer.spec.md`(Toolbar + InfoPanel 兩處 header)
- `components/Dialog/dialog.spec.md`
- `components/Sheet/sheet.spec.md`
- `components/Popover/popover.spec.md`
- `tokens/uiSize/uiSize.spec.md`「Chrome Header Height」段

### Layer 3 — Primitive consumption(已 land;下列為原 Phase 2 提案內容,現況見段末)

- A 家族:`SurfaceHeader` 已是 primitive(`overlay-surface.tsx#SurfaceHeader`)— 加 `tabsSlot` prop(column mode + 撤自身 border-b)
- B 家族:**新建 `ChromeHeader` primitive**(`patterns/header-canonical/chrome-header.tsx`)— Sidebar / FileViewer / InfoPanel 全 migrate

**ChromeHeader API(per M31 codex 比稿 Step 5 — 比 v1 更窄,避免 M21 prop variant 風險)**:
```tsx
<ChromeHeader
  tabsSlot?: ReactNode            // Tabs row(column mode + W1-W6 lockstep,2026-05-18 ship);給了就撤自身 border-b、由 TabsList 畫線
  // withTabs 已移除(2026-11-16):見上方「tabsSlot 連動」開頭
  // lockDensity 已移除(2026-11-14,AI 建議;user 沒說過要拿掉):理由見下方「不開」段(標準密度頁面差 8px,FileViewer 圖二教訓)
  leadingRail?: ReactNode         // 2026-05-21 ship per AppShell primary-header globalHeader:固定 width=sidebar-width-icon 的左 rail,內 justify-center 排列(toggle/logo 跟 sidebar 收合 icon center x 對齊)。
  contentRowRef?: Ref<HTMLElement> // 2026-12-06 BL-253:放 children 的那一列(header content row)的元素,見下段
>
  {children}
</ChromeHeader>
```

**`contentRowRef` —— 給消費端接收合的那一列**(2026-12-06 BL-253,0.1.0-beta.161;工程,下游回報「帶 tabsSlot 時第一列拿不到 ref」):三種模式都指向 children 的直接父層 —— 單列 = header 本身(與 `ref` 同一個元素)、`tabsSlot` = 第一列、`leadingRail` = rail 右邊那一格。標題列要收合按鈕時,預設把 `<Toolbar>`(`../action-bar/toolbar.tsx`,2026-12-19 BL-633:產品只給按鈕、分群與 priority,收合鈕、選單、分隔線、工具列鍵盤由它做)放進 children,它自己量自己的寬,不需要這個 ref;`Toolbar` 包不住、要自己接 hook 時,才把 `useOverflowCollapse` 的 `containerRef` 給它(`../action-bar/action-bar.spec.md` 七「量法」:hook 量容器寬與直接子項);`ref` 在 `tabsSlot` 模式是外層直向的 header,接上去量到的是兩列的外框。ChromeHeader 仍只負責 slot 排版、不自己收合(「只負責 slot 排版」同下方「Action loading / disabled 歸屬」那一句;「不自己收合」是 BL-253 協調者 2026-12-06 判定維持乙(開放第一列 ref)時新加的界線;行事曆工具列那種由元件自己收合的做法住在元件裡,`../../components/Calendar/calendar-toolbar-context.ts`)。命名三重 test:(1) 列的名字照抄本檔既有詞「header content row」(Rule W2 / W4),ref 參數 `<部位>Ref` 同 DataTable `apiRef`、FileUpload `openRef`;(2) 世界級把內部元素的 ref 開成 `<部位>Ref`:MUI InputBase `inputRef`「Pass a ref to the `input` element.」(<https://cdn.jsdelivr.net/npm/@mui/material@7.3.6/InputBase/InputBase.d.ts> L106–L109)、Mantine ScrollArea `viewportRef`「Assigns viewport element (scrollable container) ref」(<https://cdn.jsdelivr.net/npm/@mantine/core@7.17.8/lib/components/ScrollArea/ScrollArea.d.ts> L24–L25);(3) DS 別處沒有同名參數(`../../components/FileItem/file-item.tsx` 的內部變數 `contentRow` 也指放內容的那一列、不公開,同字同義)。閘:`scripts/gates/browser/action-bar-toolbar-invariant.mjs`「標題列」段的 tabs 組(對照組:第一列拿不到這個 ref → 列溢出)。

**`leadingRail` 左格 —— 右邊線從頁首頂畫到底線**(0.1.0-beta.168 補齊):左格寬 = `--sidebar-width-icon`、內容水平置中(跟側欄收合後的圖示同一條垂直線);右邊線來自 user 2026-05-21「toggle button的容器右側應該要有分隔線吧該分隔線在sidebar收合時，會跟sidebar右側的分隔線連成一線」(8329015a1 commit 訊息逐字)—— 線從頁首頂一路畫到底線,底線下面接側欄的右邊線;只畫控制項那一段(左格高 = 鈕高)上下會斷開。畫法:左格撐滿頁首的內容框、往上抵掉頁首的 `pt-px`(否則頁首頂那 1 列沒有線),自己再補 `pt-px` —— 置中格跟右邊那一格同一個(總高 − 2),控制項中線照樣 = 總高 ÷ 2(「3. Vertical rhythm」B 家族)。展開時線一樣是整條(頁首不知道側欄的狀態,也不該隨它變)。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` H4(左格上下緣 + 收合後那一欄逐像素連續)。

**不開**:`density?: 'md'|'lg'` 自由 prop(M21 違反 — 任意 density 等於 cva-on-pattern,該由 density context 決定)。原本的 `lockDensity="lg"`(fullscreen viewer escape hatch)**已移除(2026-11-14,AI 建議;user 沒說過要拿掉)**——理由:只鎖標題列會跟內容左緣不對齊,要鎖密度就鎖整塊(`density.spec.md` Anti-patterns「把 density/layout-space lock 設在 header primitive」;做法見同檔「Canonical 情境 3 — 局部覆蓋」)。2026-06-15 FileViewer 改為全 surface 繼承 page density 後就沒有 consumer。ChromeHeader 一律跟所在那一塊的密度,標題列元件上不准直接寫 `data-density` / `data-ui-size` / `data-layout-space`(閘 `scripts/gates/browser/overlay-density-lock-invariant.mjs` L3)。`ChromeHeader` 的抽取依據是 Sidebar 與 FileViewer 曾重複擁有同一份 header contract；目前兩者皆直接消費此 primitive，實作位置見 `sidebar.tsx` / `file-viewer.tsx`，歷史 signature 留在 git history 而非 spec。

### 空 children / action state 契約(rendering contract)

**空 children**:`ChromeHeaderProps extends React.HTMLAttributes<HTMLElement>`,故 `children` 型別上 optional;但**實作恆渲染固定高度 row**(single-row `h-[var(--chrome-header-height)]` + `border-b`,`chrome-header.tsx#ChromeHeader` 最後一個 return(註解「Single-row」那段);`tabsSlot` 模式 row 1 亦恆渲染(同一個元件裡註解「Row 1」那段))。因此:

- **沒有 title / actions 時不要渲染 ChromeHeader**——空 children 只會留一條固定高度 + border 的空白 chrome row(`tabsSlot` 模式更明顯:tabs 上方多整行空白標題列)。consumer 條件渲染,有內容才掛 header,而非傳空殼。
- **只有 tabs、無獨立標題列**的場景 → 用 standalone `<Tabs size="lg">`(tab 高 = chrome-header-height,見「選哪個 header」表 C 列),**不要**空 children + `tabsSlot` 硬撐。

**Action loading / disabled 歸屬**:ChromeHeader 只負責 slot 排版,**不擁有**注入 action 的非同步狀態。header 內 Button / 控件的 `loading` / `disabled` 由 consumer 注入的元件自帶(如 `<Button loading>` 自畫 spinner),ChromeHeader 層**無** loading / disabled prop。故本 primitive 的 **Loading 驗證 = N/A**(排版 primitive,無自身 async state)。

### Layer 4 — Hook mechanical

`chrome_header_dispatcher.sh` 依序 dispatch **4 個 lib helper**(完整清單 SSOT = dispatcher 本身,避免 spec drift):

- `lib/_app_shell_primary_header_consistency.sh`(2026-05-31 exit 2 BLOCK)— primary-header layout 必傳 `globalHeader` prop,缺則 BLOCKER
- `lib/_header_with_tabs_border.sh`(2026-05-31 exit 2 BLOCK;2026-11-16 改成 tabsSlot 語意)— TypeScript 語法樹逐一看 header 元件(`ChromeHeader` / `SurfaceHeader` / `*Header`),把 `<Tabs>` / `<TabsList>` / `<TabsTrigger>` 放在 `tabsSlot` 以外的地方(children 等)→ BLOCKER,修法「改用 tabsSlot」
- `lib/_tab_lg_chrome_header_equal.sh`(2026-05-31 exit 2 BLOCK,W3 pointer)— 從分類表 `tokens/token-registry.json` 讀兩顆的住處(現況 `tabs.css` / `uiSize.css`),分頁 lg 寫成 `var(--chrome-header-height)` 一行時相等由構造保證(2026-11-15 起的寫法);寫回字面值時 parse 後 assert `--tab-height-lg` 像素等於 `--chrome-header-height`,任一方獨自改 → BLOCKER
- `lib/_chrome_header_handcraft.sh`(擋多兇只住 hook 檔頭,本處不重述;2026-12-12 前這裡寫「WARN,Phase 3 才升 P0」,hook 2026-06-06 已升,稽核 L-33)— grep 是否仍有 hardcoded `h-[var(--chrome-header-height)] border-b` 自刻 chrome header(該消費 ChromeHeader primitive)
- （以上皆 lib helper,經 `chrome_header_dispatcher.sh` 統一 dispatch;無 standalone `check_*.sh` 檔。各支擋多兇只住各自的 hook 檔頭與 `chrome_header_dispatcher.sh` 檔頭,本處不重述;2026-12-12 前本行寫「前 3 個…exit 2 傳播真 block」、手刻那一支「維持 warn」,與 hook 相反,稽核 L-33）

---

## 禁止事項

- ❌ Header 內同時有 header `border-b` 和 TabsList `border-b`(雙線)— per W1
- ❌ Tabs underline 用 `border-b-2` 在 trigger 上實作(雙線)— per `tabs.spec.md`「禁止事項」段(trigger 禁 `border-b-2`)
- ❌ Negative margin 接 header 與 tabs row(脆弱 chain)— per W4
- ❌ Hardcode `h-16` / `h-14` / `h-12` 自寫 chrome header 高度 — 必 `--chrome-header-height`
- ❌ Header 內 close X 用 `size="md"` 或 `size="lg"`(real grep 100% sm)
- ❌ Tabs default 覆寫回 `size="md"`(W5 + W6)— cva default 已是 sm,不該寫回 md
- ❌ ChromeHeader children 塞 `flex-col` 第二行(title + 副標/description)— Chrome 家族永遠 single-row(上方「為什麼兩家族」段);頁面說明文字歸 content 區 page heading,非 chrome(2026-06-12 fork-drift 防線,同 sidebar.spec.md SidebarHeader 必單行條;registry antiPattern `chromeheader-subtitle-second-line` 機械攔)

---

## A11y 預設

- Header 用 `<header>` semantic element;**僅 page-top top-level chrome header** 暴露 `role="banner"` landmark。nested 在 sectioning content(`<aside>` / `<section>` / overlay)內的 `<header>` 對 SR **不暴露 banner role**(per WAI-ARIA APG + MDN:`<header>` 只在最近 sectioning ancestor 為 `<body>` 時才是 banner —— [APG banner 範例 L66-L76](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/landmarks/examples/banner.html#L66-L76)、[MDN header#L71](https://github.com/mdn/content/blob/46bc51a679f027efc49508a449f7539ee1adca22/files/en-us/web/html/reference/elements/header/index.md#L71))。ChromeHeader 是 layout primitive,**不硬塞 banner role**(與「7. Element contract」段一致);不是頁頂、卻直接在頁面層的(側欄標頭、主標頭版面的頁標頭)加 `role="none"`,寫法與 DS 內建兩處見同段
- Tabs 走 Radix Tabs(原生 `role="tablist" / role="tab" / aria-selected`)
- Dismiss button `aria-label="關閉"`(close X)
- 鍵盤:Tabs 左右方向鍵切換(Radix);Esc 觸發 dismiss(overlay 家族)

---

## 跨元件參考

- `patterns/overlay-surface/overlay-surface.spec.md` — A 家族 SurfaceHeader / SurfaceBody / SurfaceFooter SSOT
- `tokens/uiSize/uiSize.spec.md`「Chrome Header Height」段(含「Chrome header 選型 canonical」)— `--chrome-header-height` token canonical + Padding-based vs Fixed-h decision tree
- `components/Tabs/tabs.spec.md`「Size」(size 階梯)+「Underline 與 TabsList border 的視覺關係」「出現在 Dialog / Sidebar / 任何 header」(border 視覺契約)
- `components/Button/button.spec.md` — size="sm" close X / inline action canonical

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
- `layoutSpace.spec.md`
- `overlay-surface.spec.md`
- `popover.spec.md`
- `radius.spec.md`
- `sheet.spec.md`
- `sidebar.spec.md`
- `tabs.spec.md`
- `uiSize.spec.md`
- `width-container.spec.md`
