---
component: TreeView
family: 1
variants: {}
sizes:
  sm: { when: "緊湊清單(字級、縮排與 md 相同,列高少 4px)" }
  md: { when: "default 一般導覽樹" }   # ★ default
  lg: { when: "大字級" }
traits:
  - hasInteractiveStates
  - isStructural
benchmark:
  - Carbon TreeView: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/TreeView
  - MUI X TreeView: github.com/mui/mui-x/tree/master/packages/x-tree-view
  - Ant Design Tree: github.com/ant-design/ant-design/tree/master/components/tree
---

# TreeView 設計原則

> **Foundational SSOT rationale**(2026-04-24 approved):樹的層級行為(縮排、展開收合、鍵盤、多選、拖曳、列上動作)跟 MenuItem 的平面清單本質不同,所以 TreeView 有自己的 `treeItemVariants` 與這份規格;能跟 menuItemVariants 共用的只有視覺底座(內距、字級、高度)。評估見 `governance/planning/row-primitive-consolidation.md.rejected.20260424.md` Phase 0。

## 定位

TreeView 是**階層結構的遞迴元件**。一個 TreeItem 就是一個 node——有 children 就可展開,沒有就是 leaf。沒有第二個概念。

**實作基礎**：基於 Radix Collapsible（[`packages/react/collapsible`](https://github.com/radix-ui/primitives/tree/f7ecd5ab16f5e1e820eb5786a1419a98a2d594ae/packages/react/collapsible)）實作展開 / 收合，自建樹狀結構與 ARIA **樹狀表格（`treegrid`）**鍵盤導覽（Radix 沒有 Tree / Treegrid primitive；為什麼是樹狀表格見「A11y 預設」）。

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 1（Menu item layout）** 消費者。結構繼承其「Menu item layout」章節的 scanning-mode 規格。

TreeView 本身負責四件事:
1. **遞迴渲染** + indent
2. **展開/收合**狀態管理
3. **鍵盤導覽** + ARIA 樹狀表格(`treegrid`)
4. **步驟導覽樹**(`stepNavigation`)的點擊判斷與步驟結果的畫法(見「步驟導覽樹」「步驟結果」)

它不管 node 裡面長什麼樣——icon、badge、inline action 等視覺都由 consumer 透過 props / slots 決定。**例外是第 4 件的步驟結果**:consumer 只給事實(每一頁的結果 `status`),列尾圖示、收起的大步驟替子步驟代顯什麼由本元件畫 —— 與 `../FileItem/file-item.tsx`(consumer 給 `status`、元件畫圖示)同一種分工。不同使用情境(sidebar nav、file browser、stepper)是同一個 TreeView 的不同消費方式,不是不同元件。

---

## 何時用

- **階層結構資料**：檔案管理器資料夾樹、部門組織架構、專案 / 子專案 / 任務、權限群組
- **Sidebar 內的分層導覽**：workspace > channel > thread、product > category > item
- **可展開收合的階層清單**：程式碼檔案樹、JSON viewer、DOM inspector（遞迴巢狀結構;平面章節如 FAQ / 設定分組屬 Accordion,見「何時不用」）
- **任意多層**：從 1 層到 N 層深度都由同一個 TreeView 承載

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| **永遠**只有一層的平面資料 | `DataTable` / 自訂 list（側欄的清單照下面「純視覺分段」那一列）| TreeView 為階層而設計，永遠沒有子層的才用 list |
| 平面章節折疊（FAQ / 設定分組,無階層）| `Accordion`（`type="single"` 互斥 / `type="multiple"` 多開）| TreeView 是遞迴階層 node;平面章節不論單開或多開都屬 Accordion 範疇（accordion.spec.md「何時用」列 FAQ 為主要用途）|
| 純視覺分段 / 確定永遠只有一層的選單(固定目的地、收藏、釘選) | `SidebarGroup` / `SidebarMenu` | 確定永遠只有 1 層 → SidebarMenu；有子層、或說不準會不會長出子層(專案、資料夾、頁面)→ TreeView（見 sidebar.spec.md「判斷規則」）|
| 選單式展開（點完就關）| `DropdownMenu` + sub-menu | DropdownMenu 的 sub menu 是 temporary,TreeView 是 persistent |
| 階層選擇但需要搜尋 / 快速找 | 自訂 tree + search filter（未來 TreeView 可加 search prop）| 基本 TreeView 不含 search |

---

## 結構

```tsx
<TreeView>
  <TreeItem label="Documents" icon={Folder}>
    <TreeItem label="Resume.pdf" icon={FileText} />
    <TreeItem label="Photos" icon={Folder}>
      <TreeItem label="beach.jpg" icon={Image} />
    </TreeItem>
  </TreeItem>
  <TreeItem label="Settings" icon={Settings} />
</TreeView>
```

- `TreeView`:外層容器,`role="treegrid"`,管理 expand state + 唯一的 Tab 停靠點 + keyboard
- `TreeItem`:唯一的 node 元件。**有 children = expandable,沒有 = leaf**。條件渲染沒成立的(`false` / `null` / 只包著它們的 Fragment)不算有 children。清得空的資料夾用 `acceptsChildren` 宣告(見「Drag and Drop」)
- DOM:無角色的 node 容器 → 一列 `role="row"`(主格 `gridcell` + 有按鈕時的動作格 `gridcell`)→ 子項容器。樹狀表格的列只能擁有格、不能包住子列,所以層級 / 展開 / 選取屬性都在 `row` 上(見「ARIA」)

---

## Node 解剖

每個 TreeItem 是 item-layout 行 + indent:`[indent] [chevron?] [icon?] [label] [suffix?]`。

| Slot | 說明 | 存在條件 |
|---|---|---|
| **indent** | `paddingLeft = 樹的左右內距 + depth × indentStep` | depth > 0 |
| **chevron** | 共用行內小按鈕 `ItemInlineActionButton` + `ChevronRight`(展開時 `rotate-90` transition,見「動畫」)| 有 children |
| **chevron placeholder** | 等寬空白,確保同層 leaf label 對齊 | 沒 children(每個 leaf 無條件留等寬空白,不檢查 siblings)|
| **icon** | `LucideIcon`,跟 label 同色(內容 icon) | 可選 |
| **label** | 主要文字 | 必有 |
| **suffix** | badge / 計數 / inline action(⋯ menu trigger) | 可選 |

### Chevron 的特殊性

Chevron 是**展開/收合控件**,不是 prefix icon。箭頭本身就是共用行內小按鈕 `ItemInlineActionButton`(`../../patterns/element-anatomy/item-anatomy.tsx`),與 DataTable 巢狀列的展開箭頭同一種寫法(`../DataTable/data-table.tsx` nestedPrefix):

- **位置與行為**:在 indent 之後、icon 之前;點擊只 toggle expand、不觸發 selection。`rotate-90` 的時長與曲線跟子項同一份(見「動畫」)
- **顏色**:`fg-muted`(指示色),hover 時 `fg-secondary`(只前進一階);按下時底色多一階 `neutral-active`
- **尺寸**:照 `../../patterns/element-anatomy/inline-action.spec.md`「尺寸對照」TreeItem 列 —— 圖示與排版佔位 16(lg 20)、**滑過底色 18(lg 22)= 點得到的範圍**(`../../../ds-canonical/references/hit-area-canonical.md`)。箭頭住 `ItemPrefix` 鎖寬的槽,多出的 1px 靠溢出、不吃版位,縮排不受影響
- **鍵盤與讀屏**:`tabIndex=-1`(不佔 Tab 停靠點;展開 / 收合的鍵盤在列上:`→` / `←`),**但保留名字與角色、不 `aria-hidden`**:`aria-label` 展開 / 收合 + `aria-expanded`,語音控制使用者喊「展開」才按得到、讀屏在列裡也叫得到它;而且能聚焦的按鈕(`tabIndex=-1` 仍可被程式與滑鼠聚焦)對讀屏隱藏是 axe `aria-hidden-focus` 那一族的錯

### 佔位規則(chevron + icon)

同層 node 間,label 需對齊。**Chevron 佔位**:每個無 children 的 leaf **無條件**渲染等寬 chevron placeholder(寬 16/16/20 @ sm/md/lg),不檢查 siblings——故有/無 expandable sibling 結果都對齊。**Icon 佔位**:icon slot 只在該 node 傳 `icon` prop 時渲染 `<ItemIcon>`,**無自動等寬 placeholder**(無 icon 的 leaf 不補空位);若要 icon 欄整齊,consumer 自行確保同層都傳 icon。

---

## Indent

**公式**:`paddingLeft = 樹的左右內距(見「使用脈絡(Context)與水平 Padding」)+ depth × indentStep`(depth: root=0,往下 +1);右邊只有樹的左右內距。
**indentStep = chevronSize + gap-2**(prefix-content gap,共用 MenuItem / SelectionItem token):sm/md = 16+8 = **24px**,lg = 20+8 = **28px**。

**為什麼 gap-2**:(a) 系統一致(MenuItem / SelectionItem 同 token,無孤立值);(b) 結構對齊——子 chevron(24px)= 父 icon 起始;子 icon(48px)= 父 label 起始;每層元素「接手」上層下一個 slot 位置,是 item-layout 結構的自然延伸,不是隨意數字;(c) 空間 ok(3 層在 240px sidebar 佔 72px,label 仍 ~120px,且多數 sidebar nav 只 1-2 層)。

---

## Node 高度

單行高度 = `field-height`(對齊 Button / Input / MenuItem),`py = calc((field-height - 1lh) / 2)` — 與 MenuItem / SelectionItem 同公式。標籤一律單行;放不下就截斷,截斷時滑過出完整名稱(`TruncatedText`)。

---

## 展開/收合

| 操作 | 結果 |
|---|---|
| 點整行(label / icon / 空白) | select,不 expand(預設所有 node 可選;`selectable={false}` 的列見「步驟導覽樹」) |
| 點 chevron | toggle expand,不 select |
| 點列上的按鈕 | 只做按鈕自己的事:**不選取**該列、不觸發 `expandOnSelect` 的展開 / 開合,焦點留在按鈕上(通則 `../../patterns/element-anatomy/item-anatomy.spec.md`「suffix 可以塞什麼」)。列尾的欄位、可打分的評分、滑桿同一條 |
| 點列尾只給人看的東西(筆數、時間、標記)或鈕之間的空隙 | 不是按鈕,照樣**選取**該列;不觸發 `expandOnSelect` 的展開 / 開合 |
| 鍵盤 | `→` 展開、`←` 收合或回上一層(見「鍵盤導覽」) |

**預設 label 不 expand**——chevron 是展開唯一控件。理由:select / expand 語意獨立(sidebar「Documents」點 label 進頁面,點 chevron 才展開子列表)。

**要讓點整行也展開 → 開 `expandOnSelect`**:點整行時**會改變選取就選取並只展開(永不收合),不會改變選取才開合**;`stepNavigation` 包含這一條,完整規則見「步驟導覽樹」。**連帶的展開與開合僅限指標點擊列的文字(`handleRowClick`)**,鍵盤 `Enter` / `Space` 只做「選取」,原地展開 / 收合一律走 `→` / `←`。W3C 樹的 `Enter`:「activates a node, i.e., performs its default action. For parent nodes, one possible default action is to open or close the node. In single-select trees where selection does not follow focus (see note below), the default action is typically to select the focused node.」([treeview-pattern.html#L112-L114](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/treeview/treeview-pattern.html#L112-L114);不引樹狀表格那一句:它的前提是「If cell-only focus is enabled」,本元件是列拿焦點)。

**動畫**:子項高度用 Radix `Collapsible` 的 height animation(0 → auto),消費 `disclosureMotion`;chevron 圖示 `rotate-0 → rotate-90`,消費 `disclosureIndicatorMotion`(前者在 `tokens/motion/disclosure-motion.ts`,後者在同夾的 `disclosure-indicator-motion.ts`)—— 同一個 `--motion-duration-disclosure` 200ms、同一個 `ease-out`,一起開始、一起停。何時播、怎麼收尾、減少動態時怎麼辦 → `tokens/motion/motion.spec.md`「開合動畫:何時播、怎麼收尾」與「展開箭頭跟它打開的東西同步」。只旋轉、不連 hover 底色一起過渡(同檔「hover 回饋不做過渡」)。

---

## 選取

### 單選(預設,nav tree / stepper)

- 焦點跟選取分離:`focus` 是鍵盤游標停在哪一列,`selected`(灰底)是「你在哪」—— user 2026-10-01 原話:「灰底代表你在哪裡，狀態代表目前步驟狀態，這個巢狀步驟的元件用途通常是作為左側菜單來被使用，點擊左側菜單選項右側body就會有對應內容」(待辦總帳 T1b (4))。步驟導覽樹裡灰底還可能由收起的大步驟代顯,見「步驟結果 → 灰底」
- 一次只有一個 selected node,列上帶 `aria-selected="true"`
- 視覺:selected node 用 `neutral-selected` state(跟 MenuItem 單選一致;完整 token 見 anatomy `ColorMatrix`)

### 多選(file browser / permission picker)

- **勾選框是唯一的選取訊號**(2026-05-26 user explicit lock;對齊 `SelectMenu` 多選):`selectionMode="multiple"` 時 TreeItem 自己畫 `<Checkbox>`(反映 `selectedIds`),consumer **無需手動傳** `checkbox` prop;列底與字色都不變(見下表)
- **預設各列獨立**:勾父項不會勾子項。勾上層代表整包時(權限、匯出範圍)由產品算好 `selectedIds`,並傳半選的 `checkbox={<Checkbox/>}`
- 點擊逐項 toggle;**不支援** `Shift+Click` 範圍選取 / `Ctrl/Cmd+Click` 修飾鍵切換(`handleRowClick` 不讀修飾鍵)

### 視覺信號 SSOT 對照表(single vs multi)

| Mode | Default text | Selected text | Selected bg | Checkbox |
|---|---|---|---|---|
| `single` | `text-fg-secondary`(muted)| `text-foreground` ✅ | `bg-neutral-selected` ✅ | N/A |
| `multiple` | `text-fg-secondary`(muted)| 不變(維持 muted)| 不變 | auto `<Checkbox checked={isSelected} />` ✅ |

理由:single 沒有勾選框 → 用字色 + 底色兩個訊號補;multi 的勾選框已是強訊號 → 字色與底色不再變,避免雙重 noise。

### 無選取(純展開/收合)

某些情境 tree 只做結構展示(如 JSON viewer),不需要 selection。`selectionMode="none"`。

---

## 步驟導覽樹(`stepNavigation`)

**是什麼**:左邊一棵步驟樹、右邊是目前那一步的內容 —— user 2026-10-01 原話見上方「選取」(「…這個巢狀步驟的元件用途通常是作為左側菜單來被使用，點擊左側菜單選項右側body就會有對應內容」);巢狀步驟交給 TreeView 是 user 2026-10-01 的決定(`../Steps/steps.spec.md`「何時不用」)。灰底 = 你在哪(目前那一步);列尾 = 步驟結果(見「步驟結果」)。

- **開法**:`stepNavigation`,只用在單選(`selectionMode="single"`,預設就是單選);它包含 `expandOnSelect`。
- **只有這種樹**有灰底代顯、列尾結果、`aria-current="step"`,以及沒有自己頁面的大步驟(`selectable={false}`,點了到它的子步驟);檔案樹、側欄樹沒開 `stepNavigation`,這四樣都沒有。只開 `expandOnSelect` 的樹跟步驟導覽樹共用兩條:點文字何時展開、何時收合(「點大步驟的文字」那一句話),與同一列的連點只算一下(「連點保護」)。
- **右半邊的「上一步 / 下一步」放右半邊置底的 footer**:只在右半邊,左邊的樹全高;內容長就在內容區裡捲,「下一步」每一步同一個位置。用 `SurfaceFooter` 的按鈕列(`../../patterns/overlay-surface/overlay-surface.spec.md`「底部區域:按鈕列 vs 列式」),靠右、`[上一步][下一步]`、第一步不放上一步;內容區是沒有標題列的 body(上 tight、左右 loose、下 bottom)。來源:user 2026-10-20「Q1照建議」,採 AI 建議甲「右半邊置底 footer」;範例 = 展示「步驟引導」。

### 兩種大步驟(有子步驟的列)

| 種類 | 寫法 | 點它的文字去哪 | 收起、目前那一步在裡面時 |
|---|---|---|---|
| **沒有自己頁面**:只是把子步驟分組(表單、開通、設定精靈這一類幾乎都是這種)| `selectable={false}` | 它底下的子步驟(見下表)| 灰底與列尾結果一起移到它身上(代顯,見「步驟結果」)|
| **有自己頁面**:它自己也有一頁內容 | 預設(不寫 `selectable`)| 它自己那一頁 | 不代顯 —— 灰底、列尾都只講它自己(user 2026-10-06:「2. 我覺得每種做法都有缺點，不如此情境收起後不代顯」)|

- **同一棵步驟樹只用其中一種,不混用**(待辦總帳 T3b;user 2026-10-06 晚「3. 照你建議」)。混用時兩套代顯規則出現在同一棵樹裡,讀者分不出為什麼有的收起會灰、有的不會。開發模式偵測到(只看得到已掛載的列)會 `console.warn`。同樣的指引:UI5「To improve user experience do not mix unselectable parent items with selectable parent items in a single side navigation.」([SideNavigationSelectableItemBase.ts#L134-L135](https://github.com/UI5/webcomponents/blob/57be0294dd4b7aada63dd4b57ef95b852bdfcbff/packages/fiori/src/SideNavigationSelectableItemBase.ts#L134-L135))。
- **有自己頁面的大步驟很少見,只寫規則、不做範例**:user 2026-10-07 原話:「2. 我覺得是這樣,確保不違背世界級的設計,此外,此情境若確認真的少之又少就不要展示範例避免讓讀者以為這是一個很常見的案例」。找到的唯一例子是自動建置的執行紀錄(一個「工作」有自己一頁、底下是它的小步驟;待辦總帳 T4)。它的行為由 test-only 夾具與閘守住(見「閘」)。
- `selectable={false}` = 這一列不能被選(預設 `true`)。命名同 Ant Design([index.en-US.md#L104](https://github.com/ant-design/ant-design/blob/2d2d49cb6378b6b41c40cd331f63139017ced6e0/components/tree/index.en-US.md#L104))與 PrimeReact([treenode.d.ts#L59-L61](https://github.com/primefaces/primereact/blob/5cd9b145ce7d8b498e745002624ba958f307897e/components/lib/treenode/treenode.d.ts#L59-L61))的 TreeNode;DS 內 `DataTable` 的 `selectable` 是整張表開不開選取,同一個字同一個意思,只是層級不同。
- 只用在有子步驟的列:沒有子步驟又 `selectable={false}` = 沒有頁面、底下也沒有地方可去,點了沒反應(開發模式警告)。

### 點大步驟的文字(滑鼠 / 手指)

一句話:**會換位置 → 去那裡並只展開(永不收合);什麼都不會變 → 開 ↔ 合**。

| 情境 | 結果 | 決定來源 |
|---|---|---|
| 沒有自己頁面的大步驟,目前那一步**不在**裡面 | 到它底下**第一個能前往的子步驟**(畫面順序,跳過停用的分支);沿路收著的大步驟只展開;焦點跟過去。底下全都停用 → 不會換位置 → 開 ↔ 合 | A2:user 2026-10-06「C對吧」 |
| 沒有自己頁面的大步驟,目前那一步在裡面、**被收著**(含更深一層收著)| 只展開到看得到目前那一步;選取不變 | A2(同上);「展開到看得到」是 AI 推導 |
| 沒有自己頁面的大步驟,目前那一步在裡面、**看得到** | 什麼都不會變 → 開 ↔ 合(D) | D:user 2026-10-07「1. 做D,且確保不違背世界級的設計,若世界級設計有擋就擋」 |
| 有自己頁面的大步驟,它**不是**目前那一步(從別處、或從它的子步驟)| 選它(到它那一頁);收著就只展開,展開著就維持展開 | `expandOnSelect`(見「展開/收合」) |
| 有自己頁面的大步驟,它**就是**目前那一步 | 什麼都不會變 → 開 ↔ 合(D) | D(同上) |
| 子步驟(沒有子步驟的列)| 選它;已是目前那一步 → 不動 | 既有 |

- 點**展開箭頭**:照舊每點一下開合一次、不選取(見「Chevron 的特殊性」),不受下面的連點保護管(雙擊箭頭 = 開合兩次)。
- 點**列上的按鈕**:不選取,也就不跳步(「展開/收合」表「點列上的按鈕」那一列)。
- 有自己頁面的那兩列,Docusaurus 側欄分類([Category/index.tsx#L241-L262](https://github.com/facebook/docusaurus/blob/021ee05058b2df769306dd717246bd5967f4845a/packages/docusaurus-theme-classic/src/theme/DocSidebarItem/Category/index.tsx#L241-L262))與 VS Code 活動列([paneCompositeBar.ts#L813-L826](https://github.com/microsoft/vscode/blob/3dabe9b5512f025eb64934ce456f4867ec6a11c9/src/vs/workbench/browser/parts/paneCompositeBar.ts#L813-L826))是同一套(從別處點過去一律打開,已在那裡再點才收起)。「去第一個子步驟」(A2)是 user 的決定,不是照抄某一家:UI5 的同類父項點了只開合([#L134](https://github.com/UI5/webcomponents/blob/57be0294dd4b7aada63dd4b57ef95b852bdfcbff/packages/fiori/src/SideNavigationSelectableItemBase.ts#L134))。

### 連點保護(D 才需要)

**為什麼要**:D 讓同一列的第二下意思跟第一下不同 —— 從別處雙擊沒有自己頁面的大步驟,第一下「到第一個子步驟並展開」、第二下就變成「已在裡面 → 收起」(右邊已換頁,樹上卻收著);在原地雙擊會「收起又打開」,閃一下。user 2026-10-07 的條件是「若世界級設計有擋就擋」,世界級有擋;2026-10-21 確認頁 F5 問「同一列 500ms 內連點只算一下」要不要留,user 回「好，照你建議」= 甲(留)。擋的兩家:
- VS Code 活動列(就是「沒開就打開、開著就收起」的 D):同一顆圖示 300 毫秒內的第二下不理([paneCompositeBar.ts#L801-L806](https://github.com/microsoft/vscode/blob/3dabe9b5512f025eb64934ce456f4867ec6a11c9/src/vs/workbench/browser/parts/paneCompositeBar.ts#L801-L806))。
- 微軟 Windows 設計指引:「If an object doesn't support double clicks but users are likely to assume it does, interpret a "double click" as one single click.」並且「Use the system double-click speed to distinguish between single and double clicks.」([inter-mouse.md#L242-L246](https://github.com/MicrosoftDocs/win32/blob/e103fa4e8810bd8d42c4777e17081e24dbe62dbd/desktop-src/uxguide/inter-mouse.md#L242-L246))。

**規則**:點列的文字時,這一下若是**同一列的連點**,只處理選取(冪等)、**不開合**。

- **怎樣算同一列的連點**:上一下也點在**這一列**的文字上(換到別列、中間點過展開箭頭都不算),而且瀏覽器回報的連點次數 ≥ 2(`MouseEvent.detail`,照使用者在系統設定的雙擊速度),**或**離上一下不到 **500 毫秒**(`STEP_REPEAT_CLICK_WINDOW_MS`)。
- **擋哪些**:「這一下沒有換位置、卻會開或合」的兩種 —— D 的開合,以及「目前那一步在裡面但收著 → 展開」(原地雙擊時第一下收起、第二下會再展開,不擋就閃一下)。
- **不擋哪些**:會換位置的那一下(到第一個子步驟、選別的列),它要展開才看得到新的位置。
- **為什麼兩個條件都要**:只看次數,iPhone / iPad 的手指快點兩下不一定回報第 2 下(WebKit 只在那一點有人聽 `dblclick` 時才送;沒有在實機上量過),等於沒擋;只看時間,會漏掉把系統雙擊速度調慢的人。
- **為什麼是 500、從上一下量起**:500 = Windows 與 Chromium 的預設雙擊時間;VS Code 的 300([paneCompositeBar.ts#L801-L806](https://github.com/microsoft/vscode/blob/3dabe9b5512f025eb64934ce456f4867ec6a11c9/src/vs/workbench/browser/parts/paneCompositeBar.ts#L801-L806))會漏掉間隔 300〜500 毫秒、系統仍算雙擊的那些(AI 推導)。每一下都跟上一下比,連續快點幾下都算同一串,跟系統數「第幾下」的方式一樣。出處逐行寫在 `./tree-step-navigation.ts` `isRepeatClick` 的註解。

**照實記下的殘留**(不是 bug,是這道保護的邊界;VS Code 也一樣,[paneCompositeBar.ts#L803](https://github.com/microsoft/vscode/blob/3dabe9b5512f025eb64934ce456f4867ec6a11c9/src/vs/workbench/browser/parts/paneCompositeBar.ts#L803)):
- 兩下隔得比 500 毫秒久、而且系統沒把它算成雙擊 → 當成兩個動作:從別處「到那裡」之後再「收起」,或原地「收起」之後再「打開」。
- 500 毫秒內**真的想**再點一次的人,第二下沒反應;要再等一下或改點展開箭頭 / 按 `←` `→`。

### 鍵盤

- `Enter` / `空白鍵` = **到那一步**(選取),永遠不開合:原地展開 / 收合一律 `→` / `←`(W3C 的依據見「展開/收合」)。連點保護因此只管指標。
- 唯一多出來的:沒有自己頁面的大步驟、目前那一步**不在**裡面 → 跟點擊一樣到第一個子步驟,沿路收著的只展開、焦點跟過去(不展開的話,右邊已換成新的一步,樹上卻看不到它)。目前那一步已在裡面、或底下全都停用 → 不動。

### 焦點

到第一個子步驟(A2)時焦點跟到那一列 —— 讀屏念得出被帶到哪一步(待辦總帳 T1b (3);AI 推導)。滑鼠點的不會畫鍵盤框(`:focus-visible` 由瀏覽器判斷)。

- **連點時焦點與單擊相同**:同一列被擋下的那幾下,焦點回到這一串第一下留下的位置(從別處雙擊沒有自己頁面的大步驟 → 焦點在第一個子步驟,不是大步驟)。
- **頁面上的「下一步 / 上一步」換頁之後**(消費端頁面上的按鈕,不是樹自己的行為):焦點交給樹上「你在哪」那一列(`aria-current="step"`;收起時是代顯的大步驟)。理由:按下去的那顆按鈕跟著原頁一起藏起來或卸載,焦點不能掉到 `<body>`(`ds-canonical/references/keyboard-model-canonical.md`「焦點不可因 DOM unmount 掉到 body」);樹上那一列跟「在樹上按 Enter 換頁」時焦點停的位置相同,下一個 Tab 就進到那一頁的第一欄(**AI 推導**)。不選頁標題:它不可操作,不該當焦點站(`focus-canonical.md`「問題一」)。
- **換頁不清掉頁上的東西**(消費端):每一頁上一次送出的值與錯誤回來都還在,樹上的紅叉在頁上看得到理由(見「步驟結果」判斷法)。範例 = `tree-view.stories.tsx`「步驟引導」。
- **捲動框裡也看得到**:樹在可捲的框裡(長的側欄)時,被帶到的那一列要捲進框內;它若在這一下才展開的子樹裡,元件等展開動畫結束再捲(動畫開始那一刻子樹高度還在 0 附近,那時捲完列仍在框外)。這一條對所有樹都成立(鍵盤 `→` 展開後馬上 `↓` 也會遇到),不只步驟導覽樹;只有滑鼠按了樹外面(例:批次動作列的「清除選取」)、焦點才還給這一列時不捲。

### 閘

- 判定(純函式 + 序列判定表 + 改壞版必紅):`./tree-step-navigation.ts` ← `scripts/tests/test-tree-step-navigation.mjs`。
- 真瀏覽器:`scripts/gates/browser/tree-view-step-navigation-invariant.mjs`(滑鼠、觸控、鍵盤、連點後的焦點、捲動框、灰底、列尾結果與讀屏說明,淺色 / 深色;`--selftest` 注入改壞版必紅)。範例「步驟引導」的三件事也在同一支:有紅叉的那一頁看得到錯誤、回到送出失敗的頁錯誤還在、頁面按鈕換頁後焦點在樹上目前那一步。

## 步驟結果(步驟導覽樹)

### 誰有結果

- 結果 = 某一頁做完之後的結果:成功(`'completed'`)、失敗(`'error'`),或不給(還沒有結果,不畫)。產品給、元件照畫,**元件不產生、也不改任何一列的結果**。
- **只有有自己頁面的列有結果**(子步驟、有自己頁面的大步驟)。沒有自己頁面的大步驟永遠沒有自己的結果:不給它 `status`;給了會被忽略(開發模式警告)。
- 有自己頁面的大步驟,結果含不含子步驟,是產品對「那一頁的結果」的定義(例:自動建置的一個工作,一步失敗整頁就寫失敗),產品算好再給;元件不替它算。
- 判斷法:點開這一列自己的頁,頁上看得到這個結果 → 它自己的;沒有頁可開 → 畫在它身上的只能是代顯。
- 「誰有結果」與「代顯由元件算」兩條是 AI 依本 DS 既有分工推導(FileItem:consumer 給 `status`、元件畫圖示),不是 user 逐字裁示。

### 列尾畫什麼

| 列 | 展開時 | 收起時 | 畫的是誰的 |
|---|---|---|---|
| 子步驟 | 自己的結果 | (看不到)| 自己的 |
| 沒有自己頁面的大步驟 | **不畫**(子步驟各自看得到)| **代顯**:底下任一失敗 → 失敗;每一個都明確成功 → 成功;其他(含還沒有結果)→ 不畫 | 藏起來的子步驟的 |
| 有自己頁面的大步驟 | 自己的結果 | **跟展開一模一樣**(永不代顯)| 自己的 |

- **為什麼收起時畫彙總**:user 2026-10-01 提的 AND(「我覺得收起來之後大步驟的狀態顯示是所有子步驟的and 運算結果就夠了吧？仔細研究世界級的設計，看到底要怎樣，確認我說是否正確」),再加上「還沒有結果」那一種 —— 沒給的永遠不會被算成成功。只畫成功 / 失敗、展開時不畫彙總 = user 2026-10-06 第 4 點;有自己頁面的大步驟只畫自己 = user 2026-10-07 第 2 點(全文見上方「兩種大步驟」)。
- **「底下」= 所有有自己頁面的子孫**(任意深;中間的沒有自己頁面的大步驟沒有結果,跳過它往下找)。
- **圖示與顏色**:與 FileItem 同一份,照 `../../patterns/element-anatomy/item-anatomy.spec.md`「狀態圖示」的成功與失敗;尺寸跟這一列的圖示一樣(sm / md 16、lg 20)。樹的步驟結果**不**沿用 Steps 的藍色完成點:用綠勾是 user 第 4 點「沿用 FileItem」的決定(待辦總帳 N72 ④)。
- **位置**:列尾、常駐(不隨滑過隱藏:「顯示當前 state 不是 action」),跟滑過才出現的按鈕**並排** —— 結果在主格最後、按鈕在動作格,間距 = 列的 `gap-2`。列尾最左的那一格與標籤的最小距離 = 列的右內距 `--tree-view-px`(`../../patterns/element-anatomy/row-suffix.spec.md`「列的右端後綴與內容的最小距離」)。
- **步驟導覽樹每一列都保留結果格**(寬 = 這一列的圖示尺寸,與行內按鈕同一個盒,`ui-dev-rules.md`「同 flex 列的互動 slot 幾何鐵律」):步驟從「還沒有結果」變成完成 / 失敗時,標題的截斷位置不跳(AI 推導)。
- **停用的列**:圖示一律 `text-fg-disabled`(M24「disabled > 其他」),靠形狀(勾 / 叉)分辨。
- **讀屏**:列名只有標題(`aria-labelledby`),結果掛在列的 `aria-describedby`。自己的結果念「已完成」/「錯誤」(與 Steps 同一個常數 `../Steps/step-status-text.ts`,I18nProvider 鍵 `steps.statusCompleted` / `steps.statusError`);代顯念「全部已完成」/「其中有錯誤」(文案 AI 推導;I18nProvider `tree-view.stepProxyCompleted` / `stepProxyError`)。

### 灰底(「你在哪」)與代顯

| 情境 | 灰底(`bg-neutral-selected` + `aria-current="step"`)在哪一列 |
|---|---|
| 目前那一步看得到 | 它自己(另有 `aria-selected="true"`)|
| 目前那一步藏在收起的、**沒有自己頁面**的大步驟裡 | **看得到的最近那一層**這種大步驟(更深的也收著時,落在最外面那一層看得到的)|
| 目前那一步藏在收起的、**有自己頁面**的大步驟裡 | 哪裡都不畫(user 2026-10-06「不如此情境收起後不代顯」)|

- 代顯 = 列上畫的不是它自己的東西,而是替藏起來的子步驟說話;**只有收起的、沒有自己頁面的大步驟會代顯**,而且灰底與列尾結果兩件一起;展開時都不代顯。來源:user 2026-10-07 原話「3. 好」(回覆 AI 2026-10-07 列的第 3 點,原文:「沒有自己頁的大步驟：收起時如果你在裡面，灰底和列尾圖示一起移到大步驟上（圖 2 中排第 ③ 格）。」;待辦總帳 T4)。Primer NavList([NavList.tsx#L273](https://github.com/primer/react/blob/c4189aa896eaf53b7ce41a71150df10d757732f1/packages/react/src/NavList/NavList.tsx#L273))、Carbon SideNavMenu([SideNavMenu.tsx#L102](https://github.com/carbon-design-system/carbon/blob/35ba5d638be2075bd4b65805a29fe6a7ad490491/packages/react/src/components/UIShell/SideNavMenu.tsx#L102))、Fluent Nav([useNavCategoryItem.tsx#L90-L92](https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-nav/library/src/components/NavCategoryItem/useNavCategoryItem.tsx#L90-L92))對沒有自己頁的父項也這樣做。
- 代顯的那一列不帶 `aria-selected`(它不能被選),帶 `aria-current="step"`;整棵樹的 Tab 停靠點在沒有記住的列時落在它(「落在選中項」的那一項)。
- 收起動畫期間,正在收起的子列已不算「看得到」,灰底不會同時出現在兩列。

### 已知代價(照實記下)

- 有自己頁面的大步驟收著時,裡面的失敗看不到;在它底下的失敗子步驟上把它收起時,位置與失敗都要展開才看得到(user 第 2 點本來就接受「收起後不代顯」)。
- **有自己頁面的大步驟不代顯,世界級沒有共識**:Carbon TreeView 的規範([usage.mdx#L240-L242](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/tree-view/usage.mdx#L240-L242))與 Docusaurus 側欄([docsUtils.tsx#L164-L180](https://github.com/facebook/docusaurus/blob/021ee05058b2df769306dd717246bd5967f4845a/packages/docusaurus-plugin-content-docs/src/client/docsUtils.tsx#L164-L180))會在收起時標父項;Primer TreeView([TreeView.tsx#L393](https://github.com/primer/react/blob/da3be09cc9b28cd95e9117db0a422ab08a7e37b2/packages/react/src/TreeView/TreeView.tsx#L393))、Ant Design Tree([treeUtil.ts#L396](https://github.com/react-component/tree/blob/b31625a1c219c980056d473fe189dfa4334c2712/src/utils/treeUtil.ts#L396))只標目前那一列、父項不接手(2026-10-07 共查 12 套,逐套出處在待辦總帳 T3)。所以不代顯不構成違背,照 user 2026-10-06 的決定(原話見「兩種大步驟」)。
- 選填、可以跳過的子步驟沒有結果 → 它所在的大步驟收起後永遠不會變成功勾。產品不要為了讓它變綠把跳過的步驟交成「成功」(那會在子步驟上畫一個沒做的勾)。

---

## 鍵盤導覽

**整棵樹在 Tab 路上只佔一站**:列上 roving tabindex —— 停靠點那一列 `tabIndex=0`,其餘列、所有列上的按鈕、展開箭頭、勾選框都是 `-1`。Tab 進來落在:上次焦點停的那一列 → 選中的列 → 第一個可用列(W3C 對樹狀表格「回到上次停的那一個」與對樹「落在選中項,沒有就第一項」兩條合在一起,[keyboard-interface-practice.html#L270-L284](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L270-L284))。列晚到(樹一開始是空的、資料回來才由子元件畫出列)或停用的列後來開放,也照這個順序補上這一站(2026-12-22,BL-840)。

焦點在**列**上:

| 按鍵 | 行為 |
|---|---|
| `↑` / `↓` | 上 / 下一個可見、未停用的列;到頭尾停住,不繞回(`../../../ds-canonical/references/keyboard-model-canonical.md`「套到本 DS」) |
| `Home` / `End` | 第一個 / 最後一個可見、未停用的列 |
| `→` | 收著的資料夾 → 展開(焦點不動);已展開的資料夾或葉節點 → 進**這一列**的第一顆按鈕;沒有按鈕 → 不動 |
| `←` | 展開的資料夾 → 收合;收著的資料夾或葉節點 → 回上一層;最外層 → 不動 |
| `Enter` / `Space` | 選取 =「到那一步」,不開合(`expandOnSelect` 連帶的展開與開合僅限指標點擊)。停用的上一層用 `←` 走得到,按了沒有反應。步驟導覽樹裡沒有自己頁面的大步驟會到第一個子步驟,見「步驟導覽樹 → 鍵盤」 |
| `Tab` / `Shift+Tab` | **一下就離開整棵樹**(別列、本列的按鈕都不在 Tab 路上) |
| 打字(可見字元) | **打字跳位**,見下 |
| `Cmd/Ctrl+Shift+方向鍵` | 重排(僅 `draggable` 時;見「Drag and Drop → 鍵盤重排」) |

**打字跳位**:焦點移到**下一個**名字以該字開頭的可見列(從目前這一列的下一列往後找,到底繞回第一列;折疊大小寫)。1 秒內連打多個字 = 以整串比對(「fr」→ Frontend);連打同一個字母而沒有名字以「bb」開頭時,退回在同字母的列之間輪流。`Space` 不算(它是選取)。依據 W3C APG Tree View(<https://www.w3.org/WAI/ARIA/apg/patterns/treeview/>)與 `ds-canonical/references/keyboard-model-canonical.md` 五條判準第 2 條;1 秒的累積窗與同字母退回是 AI 推導。

**列被刪掉時焦點接力**:consumer 從資料裡拿掉節點時,焦點若在那一列、它的按鈕、或從它打開的 ⋯ 選單 / 確認框裡,照 `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」,以畫面順序的可見列計(下一個可能是頂層節點、上一個可能就是父節點)。一次少掉好幾列(整個父節點不見、這一列與下一列同時不見)→ 從原本那一列往下找第一個還在的,往下都沒有才往上找。收合中的分支不算候選(整段子樹一起卸載,落點是收合的那個父節點;好幾層一起收 = 最外面那一層,閘 `scripts/gates/browser/tree-view-keyboard-route-invariant.mjs` `D-fold`)。刪到一個不剩 → 落在樹本身;產品清空後另外畫空狀態的,自己把焦點放到空狀態的主要動作,樹不搶。**不接到下一列的兩種**:那一列只是搬到別層(⋯ 選單的移入 / 移出、產品自己的「移到…」對話框)→ 回到搬過去之後那一列的同一顆按鈕(見「點得到的替代路徑」);產品自己用 `focusAfterCollectionRemoval` 指定了落點 → 照產品的。驗證 = `tree-view.stories.tsx`「刪除後焦點接力」(測試專用)。

焦點在**列上的按鈕**上:`→` / `←` 換下一顆 / 上一顆(最後一顆再按 `→` 不動,第一顆再按 `←` 回到這一列);`↑` / `↓` 回到上 / 下一列、`Home` / `End` 到第一 / 最後一列,會開選單的按鈕也一樣(開選單用 `Enter` / `Space`);`Enter` / `Space` = 按鈕自己的動作;`Tab` / `Shift+Tab` 一下就離開整棵樹。跟側欄、檔案清單同一張表,正本與決定來源 = `../../../ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」(user 2026-09-25 拍板)。

跟 W3C 樹狀表格原文不同的一格(**AI 推導**):`←` 在收著的資料夾 / 葉節點上回上一層 —— 樹的語意,Adobe 同([useGridListItem.ts#L501-L519](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/gridlist/useGridListItem.ts#L501-L519));W3C 在這兩種列上是「不動」。

焦點在**列上的輸入框**上:鍵都歸它自己,插入點在字尾按 `→` 才走到後面那一個(`../../../ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」)。

實作 = `../../lib/roving-list-keyboard.ts`(與 Sidebar / FileUpload / Command 同一份),本元件只讀樹自己的狀態(哪一列、展開與否、上一層)與重排。鍵盤處理掛在捕獲階段,所以選單鈕自己的 `↓` 搶不到。

重排鍵位在 modifier 層,與導覽鍵完全正交(W3C 沒有拖放 pattern,重排屬 application-level 鍵位)。

---

## ARIA

| 元素 | Role | 屬性 |
|---|---|---|
| TreeView 容器 | `role="treegrid"`(不可聚焦) | **`aria-label` 或 `aria-labelledby`(擇一必填 — accessible name)**,`aria-multiselectable`(多選時) |
| TreeItem 外層(node 容器) | 無角色 | — (只放內部用的 `data-tree-*`) |
| TreeItem 的列 | `role="row"`(`tabIndex` 0 = 停靠點 / -1) | `aria-level`,`aria-expanded`(expandable 才有),`aria-selected`(`selectionMode≠none`;`selectable={false}` 的列不帶),`aria-disabled`,`aria-labelledby` → 自己的 label(列名只取 label,不併入按鈕名);步驟導覽樹另有 `aria-current="step"`(灰底那一列,含收起時代顯的大步驟)與 `aria-describedby` → 步驟結果的讀屏文字(見「步驟結果」)|
| 主格 / 動作格 | `role="gridcell"` | 動作格裡每顆按鈕 `tabIndex=-1`、**必須有可讀名稱**(`inlineActions` 由 `label` 給 `aria-label`;`inlineActionsSlot` 缺名稱時 dev 模式 `console.warn`)。步驟結果住在主格最後(圖示 `aria-hidden` + sr-only 文字,列的 `aria-describedby` 指過去) |
| TreeItem children 容器 | 無角色(樹狀表格的列之間不允許 `group`) | — |

---

## 視覺狀態

TreeItem row 有 5 種狀態:default / hover / focused(鍵盤) / selected / disabled。**hover 和 selected 的視覺跟 MenuItem 一致**(同一類互動行),共用 `neutral-hover` / `neutral-selected` state token。完整 state × token 對照見 anatomy `ColorMatrix` story。

步驟導覽樹裡 selected 的灰底就是「你在哪」,收起時可能由大步驟代顯(見「步驟結果 → 灰底」)。

---

## Icon 一致性原則

**有用 icon 就全面用,否則全部不用。**

| 策略 | 適用 | 視覺效果 |
|---|---|---|
| **全 icon** | node 有明確的類型差異(folder/file、page type) | icon 是層級的主要視覺指引,每個 node 一眼可辨識 |
| **全無 icon** | node 類型單一(全部是「頁面」或「步驟」),不需要類型區分 | 靠 indent + chevron 表達層級 |
| ❌ **混用** | — | icon 無自動佔位(見「佔位規則」),有 icon / 無 icon 的 node label 起始位置直接錯開 |

步驟結果不是類型 icon,不放列首(放列尾,見「步驟結果」):只有部分列有結果,放列首就成了本表禁止的混用。

如果確實有些 node 沒有合適的 icon,寧可全部不用 icon,也不要混用。

---

## Tree Guides(indent 連線)

**目前沒有這個功能**(沒有 `showGuides` prop),樹一律不畫連線;大部分情境(sidebar nav + 全 icon)不需要。

以後要做時的規則:預設關閉;tree **沒有 icon** 且 **深度 ≥ 3** 才建議開;線用 `border-divider`,畫在每層 indent 左側邊緣。

---

## 使用脈絡(Context)與水平 Padding

TreeItem 填滿容器寬度(hover / selected bg 全幅)。水平 padding 由 `context` prop 決定:

| Context | Item padding-x | 適用場景 |
|---|---|---|
| `'sidebar'`(預設) | `--layout-space-loose`(md=16px / lg=24px) | 頁面側邊欄 |
| `'menu'` | `--item-px`(預設 = `--field-px` 12px,對齊 MenuItem) | 浮層選單 / tree select dropdown |

**垂直 padding 的歸屬**:TreeView root 不加任何 py,呼吸空間由**外層容器負責**(SidebarGroup / DropdownMenuContent / story wrapper 自己加 `py-2`)—— row primitive 的共同規則,見 `item-anatomy.spec.md`「垂直 padding 歸屬」。

### 為什麼 sidebar 用 layout-space-loose

Sidebar 是頁面級容器,padding 應該跟其他頁面區塊的間距一致(都用 `--layout-space-loose`)。用硬寫的 px 值會在 density 切換時跟其他區塊脫節。放在開了 `uniformPrefix` 的 Sidebar 裡時,樹照本元件的幾何(本節與「Indent」),不跟著選單列的固定前綴槽對齊(`../Sidebar/sidebar.spec.md`「Sidebar 全域 prefix 對齊」,BL-616)。

### Sidebar icon 模式下 TreeView 的行為

當 TreeView 住在 `context="sidebar"` 且外層 Sidebar 處於 `collapsible="icon"` 的收合狀態時,**整個 TreeView 區塊必須隱藏**(不 icon 化、不做 flyout / popover):tree 是任意深度的遞迴結構,壓不成單排 icon,要看 tree 就先展開 sidebar(`sidebar.spec.md`「規則 3」)。

由 Sidebar 自己藏(同一條規則),consumer 不用傳 class。TreeView 本身不改變資料或互動模式。

### 為什麼 menu 用 px-3

浮層選單的 padding 跟觸發器(Input / Select)的 px-3 對齊——選單打開時,第一個選項的 label 起始位置跟 Input 裡的文字對齊。這是 MenuItem / DropdownMenu 的既有規則。

---

## Hover-only Inline Actions

TreeItem 右側 inline actions（宣告式 `inlineActions: InlineActionConfig[]` 或 escape-hatch `inlineActionsSlot`，**非** `actions` prop）預設在 hover 該列**或鍵盤焦點在該列**(列本身或列上的按鈕)時出現;滑鼠點過列不算(看 `:focus-visible`,不用 `group-focus-within`,否則點過會永久顯示)。沒出現時寬 0、不佔位,字用滿整列,出現時字截斷讓位(2026-12-03 user,BL-221;`../../patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」)。`actionsReveal={false}` 則常駐。**為什麼**:10+ node × 2-3 icon 同屏噪音極大,操作只在要用的那一列出現,視線不被其他列的 icon 拉走。

**出現是瞬間的、不淡入**(2026-09-26 待辦總帳 L9「全部瞬間」延伸到滑過才出現的按鈕,user:「確定這樣才是一致設計語言就做」)。出現規則只住 `ItemSuffix` 的 `hoverReveal`(`../../patterns/element-anatomy/item-anatomy.tsx`),SSOT = `../../tokens/motion/motion.spec.md`「hover 回饋不做過渡」。

**Uniform 規則**:同一棵樹每一列滑過出現的操作都一樣(停用列例外、狀態型按鈕常駐;判準與出處只住 `../../patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」第一段)。樹這邊的落地:
- **⋯ (more menu)**:所有 node 統一有,menu 內容由 consumer 依 node type 動態(rename / delete / duplicate)。開了拖曳時 ⋯ 裡另有搬移項,沒有自己動作的列由 DS 補 ⋯(見「點得到的替代路徑」)
- **1 個 shortcut**(如 ＋ 新增子頁):每一列都有才放在列上,只有某些 type 能用 → 收進 ⋯(資料夾有 ＋、檔案沒有 = 同一棵樹滑過有的列多一顆)
- **最多 2 個 hover action**(⋯ 必有 + 最多 1 shortcut),超過 → 列上仍是 ⋯ 加最多一個捷徑,其餘收進 ⋯ 選單。兩顆都有時 ⋯ 在左、捷徑在右【AI 推導,照現有範例】
- **狀態 toggle**(visibility eye / lock):永遠可見:這一列設 `actionsReveal={false}`,同列的 ⋯ 一起常駐(理由同上述 row-suffix 那一段「狀態型按鈕一律常駐」)

### Inline action 視覺 + API

尺寸(圖示 sm/md=16, lg=20)、顏色、滑過底色、間距與高度對齊一律照 `../../patterns/element-anatomy/inline-action.spec.md`。

**宣告式 API**(同 `SidebarMenuButton.inlineActions`):`inlineActions: InlineActionConfig[]` + `actionsReveal: false | "hover"`(預設 `"hover"`)。consumer **不可手刻 button JSX**:大小、Tooltip、滑過底色、aria 都由 `item-anatomy.tsx` 的 `<ItemInlineAction>` 給。鍵盤怎麼走到這些按鈕見「鍵盤導覽」。

---

## Drag and Drop

`draggable` prop 啟用後整列可拖(無 grip handle,整列就是把手),`PointerSensor` 移動超過 `lib/drag-visual.ts` 的 `DRAG_ACTIVATION_DISTANCE_PX` 才算拖曳,區分 click / drag。

**互動模型**:
- **Drop position 三種**:`before` / `after`(同層上下)、`inside`(成為子 node;有子項的列,或宣告 `acceptsChildren` 的空資料夾 —— user 2026-12-22「09-011照你建議」)
- **Y 軸定位置**:收子項的列,上 25% = before / 中 50% = inside / 下 25% = after;不收子項的列,上下各半,沒有 inside
- **X 軸只在 Y 軸判成 `after` 時再看一次**(滑鼠 X 相對 tree 左邊界 / `indentStep` = level):收子項的列,指標 ≤ 它的深度 → 維持 `after`,> 它的深度 → 改成 `inside`;不收子項的列,指標比它淺 → 升到 parent 的 `after`
- **落點 = 指標底下、看得見的那一列**:被捲動容器裁掉的列不當落點(拖到容器外放開 = 不搬);指標不在任何一列上時看拖影蓋到哪一列,一樣要看得見。位置隨指標每一步重算,指示線、播報、`onDragEnd` 三者同一個目標(BL-178)
- **放開後還在原位的落點不算落點**:不畫指示線、不發事件、念「未變更順序」(`../../../ds-canonical/references/drag-canonical.md`「共同 invariant」第 2 條,同 DataTable 樹狀搬移)
- **拖到一半、來源那一項被刪掉了**(別人刪了它)→ 不搬:不發事件、念「未變更順序」,拖影與指示線跟著收(同 `SortableList`、DataTable)。只是它的資料夾收起來(停住自動展開了別的、產品又一次只開一個)不算,照樣搬
- **不能放進自己的子樹**:落在被拖 node 自己的子樹內 = 無效目標,不發事件(`isInSubtree`;鍵盤重排同一個判斷)。否則 consumer 按 remove→insert 實作時整個子樹會靜默消失
- **Auto-expand**:拖曳停留收合 folder 500ms → 自動展開(拖到深層不必先放手去展開);離開或結束取消計時
- **依賴**:`@dnd-kit/core`;感測器、拖影掛到 `body` 等跨元件共用的規則見 `../../../ds-canonical/references/drag-canonical.md`「共同 invariant」。state 由 consumer `onDragEnd({sourceId, targetId, position})` callback 自行更新

**視覺**(樣式常數只住 `lib/drag-visual.ts`,DataTable 的列 / 欄拖曳用同一組):被拖 node 原位 `opacity-disabled`(45%)半透明殘影 / before-after drop indicator 為 2px primary 細線(left 跟 indent 深度)/ inside drop target `bg-drop-target` 全行背景 / 拖影 = icon + label,外殼用 `dragGhostClass`。視覺校驗見 story `DragAndDrop`。

### 鍵盤重排(2026-07-14 v1)

`draggable` 啟用後,鍵盤與指標同樣可重排(WCAG 2.1.1 keyboard parity——四鍵可組合出任何 pointer 可達的合法樹位置)。鍵位 `Cmd/Ctrl+Shift+方向鍵`,是「modifier+方向鍵直接移動」那一派([Notion](https://www.notion.com/help/keyboard-shortcuts)、[Todoist](https://www.todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2));對焦點所在的那一列操作(焦點在列上的按鈕時不重排),**每按一下立即 commit**——無 grab-mode、無預覽、無 cancel(反向鍵即 undo)。**不用** dnd-kit `KeyboardSensor`:它是「按下開始 → 方向鍵搬 → 再按放下」的抓取模式,預設用 `Enter` / `Space` 開始([dnd-kit sensors 文件](https://dndkit.com/api-documentation/sensors/keyboard)),而本元件這兩個鍵是「選取」,所以是容器 `handleKeyDownCapture` 的自建分支。

| 按鍵 | 行為 | 發出事件 |
|---|---|---|
| `Cmd/Ctrl+Shift+↑` | 同層上移(整個子樹一起動) | `{sourceId, targetId: prevSibling, position: 'before'}` |
| `Cmd/Ctrl+Shift+↓` | 同層下移(跳過 sibling 的子樹,不會鑽進去) | `{sourceId, targetId: nextSibling, position: 'after'}` |
| `Cmd/Ctrl+Shift+→` | 移入上一個 sibling(需為 folder,含宣告 `acceptsChildren` 的空資料夾;collapsed 時自動展開——pointer 500ms hover auto-expand 的鍵盤對應物) | `{sourceId, targetId: prevSibling, position: 'inside'}` |
| `Cmd/Ctrl+Shift+←` | 移出,成為 parent 的下一個 sibling | `{sourceId, targetId: parentId, position: 'after'}` |

- **契約同 pointer**:同一個 `onDragEnd` + `TreeDragEndEvent`,consumer API 零改動。**頻率差異**:pointer 一手勢一次、keyboard 每步一次——有伺服器持久化的 consumer 建議 optimistic update(不建議 debounce batch,會破壞每按即 commit 語意)。
- **邊界 no-op**:已在最上方 / 最下方 / 最外層、無可移入的 folder → 不發事件,只 SR 播報原因。
- **disabled**:disabled node 不可移動,也不可當 target 錨點——相鄰 sibling disabled 時錨到最近 enabled sibling 表達同一插槽(可達位置與 pointer 一致)。
- **視覺**:節點真實移動即回饋——**不用** dropIndicator / DragOverlay(那是「預覽中」的視覺語言,用在已 commit 的操作上會說謊);移動後焦點還給被移動的那一列(React 搬動或重掛該列時瀏覽器會把焦點丟到 body),並 `scrollIntoView`。
- **互斥**:pointer 拖曳進行中忽略鍵盤重排;`draggable` 未啟用時整組鍵位 no-op(不落入導覽)。
- **SR 播報**:TreeView 自有 sr-only `role="status"` polite live region(單一節點覆寫式更新,快速連按只播最新),另有 sr-only 操作說明 `instructions`(tree 容器 `aria-describedby` 指向);兩者僅 `draggable` 時渲染、皆在 `role="treegrid"` 之外(樹狀表格的合法 children 只有 row / rowgroup)。
  - 同層重排念「已將『X』移到『Y』之後，第 n 項，共 m 項」;到邊界念原因(「已在最上方」等)。
  - **換了上層(移入、移出、指標拖進或拖出資料夾)一律念同一句** `../../lib/drag-announcements.ts` `movedToParent`「已移動項目『X』到『Y』底下 / 到最上層，第 n 項，共 m 項」,與 DataTable 樹狀搬移同一句、不分指標或鍵盤(2026-12-06 BL-250 乙,user「可以，TreeView 和 drag-announcements 的 BL-250 照乙進 160」)。
  - 移入原本收合的 folder 時序數不可知,省略序數;那一列沒有任何字時不念 id、改念「項目」(AI 推導)。播報為 optimistic(事件發出即播,假設 consumer 依約 reorder)。
  - 文案 zh-TW 預設;`reorderAnnouncements` prop per-key 覆寫,沒給的鍵看 I18nProvider `tree-view.<鍵>`。

### 點得到的替代路徑(列的 ⋯ 選單;2026-12-04,0.1.0-beta.160)

**為什麼**:WCAG 2.2 2.5.7 要拖曳有單指標、不需拖曳的替代;鍵盤重排**不算**(Understanding 原文「achieving keyboard equivalence for a dragging operation does not automatically meet this success criterion」,https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html )。

**長相**:開了 `draggable` 且有 `onDragEnd` 時,列的 ⋯ 選單有四個搬移項,**與上表鍵盤重排四個鍵是同一支判斷**(`tree-view.tsx` `planReorder`;選單項與按鍵共用,沒有第二份實作):

| 選單項(`moveActions` 的值)| 等於 | 停用時的原因(= 鍵盤按同一個鍵時念的那一句,`reorderAnnouncements.blocked`) |
|---|---|---|
| 上移(`up`) | `Cmd/Ctrl+Shift+↑` | 已在最上方 |
| 下移(`down`) | `Cmd/Ctrl+Shift+↓` | 已在最下方 |
| 移入上一個資料夾(`inside`) | `Cmd/Ctrl+Shift+→` | 「無法移入：『X』不是資料夾」;上面沒有可用的項時「無法移入」 |
| 移出到上一層(`out`) | `Cmd/Ctrl+Shift+←` | 已在最外層 |

- 選了 = 發同一個 `onDragEnd`、播同一句;停用項照 `../DropdownMenu/dropdown-menu.spec.md` 的 `disabledReason`(方向鍵停得到、滑過出原因、讀屏念),一律帶原因。選單打開時判斷每一項(讀當下畫出來的樹),選定那一刻再判斷一次才搬。
- **搬完焦點**回到被移動那一列的 ⋯(鍵盤重排則回到被移動的列 —— 各回到自己的觸發點)。移入 / 移出換了上層、列連同 ⋯ 重掛 → 還給搬過去之後那一列的 ⋯(`tree-view.tsx` 列卸載時的接力,跟「列被刪掉時焦點接力」同一支);產品自己的「移到…」對話框搬走的,同樣還給那一列打開對話框的那一顆【AI 推導:同一條】。依據 Atlassian 拖放無障礙準則「focus should move to the original trigger element whenever possible」(https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines/ )。
- 選單畫在 body(portal),它的點擊與按下照元件樹冒到列上 —— 列只認 DOM 上落在列裡的那一下(`../../lib/pointer-press.ts` `pressLandedInDom`):點選單項不選列、不搶焦點,在選單項上按住拖動不拖起列(產品自己 ⋯ 裡的任何選單項同樣適用)。
- **誰放 ⋯**(與 DataTable 同一套,`../DataTable/data-table.spec.md`「Row drag」):
  - 沒有自己動作(`inlineActions` / `inlineActionsSlot`)的列 → DS 補一顆只放搬移項的 ⋯(`ItemInlineActionButton` `MoreVertical` + Tooltip,讀屏名「更多操作」;出現時機同上「Hover-only Inline Actions」;停用列不畫)。
  - 有自己 ⋯ 的列 → 產品在自己的 `DropdownMenuContent` 放 `<TreeItemMoveItems />`(它自己知道是哪一列)。宣告式 `inlineActions` 只放得了圖示鈕、放不了選單 —— 要搬移項就把 ⋯ 改走 `inlineActionsSlot`。
- **Uniform**:同一棵樹全部列走同一種(都沒有自己的動作 → 全由 DS 補;都有自己的 ⋯ → 全由產品放),才符合上面「⋯ 所有 node 統一有」;只給部分列 `inlineActions` 本來就違反 Uniform,這時 DS 補的 ⋯ 只出現在沒給的那些列。
- **消費端調整預設**(user 2026-12-04 原話:「可以，樹選乙但甲可列進暫緩的待辦且不強制消費端的選單一定要完美支援無障礙讓消費者可以調整預設的選項」):TreeView `moveActions` 決定放哪幾項、什麼順序(預設 `['up', 'down', 'inside', 'out']`;`[]` = 不放、DS 也不補 ⋯;只管選單,鍵盤重排與指標拖曳照舊);換成自己的選單項 = 自己的 ⋯ 裡放或不放 `TreeItemMoveItems`。**DS 不強制**:不以型別必填、執行期警告或閘要求消費端的選單含搬移項;拿掉了,這棵樹的點得到的替代路徑由產品自己負責。命名三重測試 → `../../../ds-canonical/references/props-naming.md`「拖曳的替代路徑:搬移項」。
- **為什麼不是「Move → 對話框」**:四項 = 上一點 user 原話的「樹選乙」;對話框是甲,原話「甲可列進暫緩的待辦」。Atlassian(https://github.com/atlassian/pragmatic-drag-and-drop/blob/d5913ed39fcfddf52c3d6f5a7c61acd0900a9d82/packages/documentation/constellation/08-design-guidelines/index.mdx )與 Primer(https://primer.style/accessibility/patterns/drag-and-drop )的準則都有對話框這一派;但 TreeView 只認得畫出來的列(收起的子樹不掛載),對話框要列出整棵樹的上層候選得先新增資料 API,四項與鍵盤重排一一對應,現有資料就做得到。代價照實記:跨很多層搬要點很多下。
- 閘 `scripts/gates/browser/tree-view-move-menu-invariant.mjs`(四項各自與鍵盤同一個鍵的結果比對、停用帶原因、DS 補的 ⋯ 只在沒有自己動作的列;`--selftest` 逐項弄壞必紅)。

---

## Checkbox(多選模式)

多選 tree(如 file browser、permission picker)在 label 前方加 checkbox:

```
[indent][chevron][checkbox?][indicator|icon?][label][suffix?]
```

Checkbox 位於 chevron 之後、indicator / icon / label 之前（`tree-view.tsx` render 順序:chevron → checkbox → indicator / icon → label,見 tsx 內「Checkbox 在 icon 前」註解）。對齊 SelectMenu 多選 checkbox 慣例;尺寸跟著樹的 `size`(lg = 20)。


---

## Label typography(掃描模式)

Tree 本質是**掃描導覽**(快速找到目標 node),所有情境(Sidebar nav / File browser / Stepper / Page tree)的 label 一律走**掃描模式**,沒有閱讀 / 掃描模式的切換 prop:sm/md = `text-body leading-compact`、lg = `text-body-lg leading-compact`,由 row primitive 的 `ROW_PADDING_BY_SIZE` SSOT 鎖定,跨 row 元件視覺一致。

---

## Consumer 擴展點

TreeItem props slots(consumer 決定 node 視覺):

| Prop | 型別 | 說明 |
|---|---|---|
| `icon` | `LucideIcon` | 左側 icon(chevron 之後) |
| `label` | `ReactNode` | 主要文字(必填);永遠看得到的計數也放在這裡面 |
| `inlineActions` | `InlineActionConfig[]` | 右側 inline actions,詳見 `inline-action.spec.md` |
| `actionsReveal` | `false \| "hover"` | 預設 `"hover"`,`false` 常駐 |
| `inlineActionsSlot` | `ReactNode` | 右側動作要自己組時(例:掛選單);與 `inlineActions` 都給時用它 |
| `checkbox` | `ReactNode` | 換掉多選樹內建的勾選框,見「Checkbox(多選模式)」 |
| `disabled` | `boolean` | 停用這一列:滑鼠與鍵盤都選不到,名稱被截斷時滑過仍出完整名稱;產品掛在這一列上的滑鼠、指標事件不會叫 |
| `id` | `string`(必填) | 這一列的識別;選取、展開、拖曳都用它 |
| `indicator` | `ReactNode` | 取代 **icon** 位置(chevron 永存),consumer 自訂的前方記號。**步驟結果不走這裡**,用下面的 `status` |
| `acceptsChildren` | `boolean`(預設 `false`)| 沒有 `children` 的列也收子項(空資料夾);不畫展開箭頭 |
| `selectable` | `boolean`(預設 `true`)| `false` = 這一列不能被選。步驟導覽樹的**沒有自己頁面的大步驟**(見「步驟導覽樹」);只用在有子步驟的列 |
| `status` | `'completed' \| 'error'` | 步驟導覽樹:這一列**自己那一頁**的結果;不給 = 還沒有結果(不畫)。只給有自己頁面的列(見「步驟結果」)。與 FileItem `status` 同一組字(`ds-canonical/references/props-naming.md`「lifecycle」那一族)|

**情境消費範例**(Sidebar nav / File browser / Stepper)由 stories.tsx 承載,不在本 spec 重複貼 code。列的 ⋯ 搬移項(TreeView `moveActions`、`TreeItemMoveItems`)→「點得到的替代路徑」。

**拖影寬度**:`truncate max-w-[200px]`(TreeView 專用常數,非跨元件 token):拖長檔名時防拖影遮住 drop target;比 Tag 的 max-w-40 寬,因為 tree label 通常比 tag 長。

---

## 禁止事項

- ❌ 不得在 TreeItem 內嵌套非 TreeItem 的 children——children slot 只接受 TreeItem(遞迴結構)。步驟導覽樹尤其如此:收起的子樹不掛載,沒有自己頁面的大步驟是從 children 讀出子步驟的(TreeItem、Fragment、陣列、條件渲染讀得到);包一層元件的子步驟讀不到 —— 它的失敗不會算進收起時的代顯、點大步驟也找不到它(開發模式 `console.warn`)
- ❌ 不得用 `indicator` 畫步驟結果——用 `status`(列尾、只畫成功 / 失敗,見「步驟結果」)
- ❌ 不得把展開/收合和選取的語意混在一起——chevron 負責 expand,label 負責 select(除非 consumer 顯式 opt-in `expandOnSelect`)
- ❌ 不得用 Accordion 取代 TreeView——Accordion 是平面 section 折疊,tree 是階層 node 結構(見「何時不用」)
- ❌ 不得省略 chevron placeholder、不得同層混用有 icon / 無 icon(見「佔位規則」)
- ❌ 不得改 indent 內部的 gap-2(8px)——indentStep 必須等於 `chevronSize + gap-2`(見「Indent」)

---

## Anatomy story 涵蓋

關鍵決策維度是 selection × expanded × indent × size × context(`'sidebar'` / `'menu'`)。`Inspector` 用 Controls 即時切換 size / context / selectionMode / expandOnSelect / stepNavigation;`SizeMatrix`(含每層縮排)、`ColorMatrix`、`StateBehavior`(selected 與 expanded 是兩件事)、`Accessibility`(含按鍵表)以靜態矩陣呈現;`Overview` 列屬性,畫面連到 `Inspector`。單節點看不出樹形,所以範例一律用多層巢狀的真實資料。

---

## 邊界狀態

- **Empty(無 items)**:TreeView 不自帶 empty state UI,由 consumer 在 items 為空時顯示 `<Empty>`(file browser 常見:「此資料夾是空的」+ 上傳 CTA)
- **Loading 整棵樹**:若資料異步載入,consumer 在 data 未到時顯示 `<CircularProgress>` 或 `<Skeleton>`,不在 TreeView 內建 loading
- **Loading 單一列**:列尾那顆按鈕自己轉圈(`inlineActions` 的 `loading`),住 `../../patterns/element-anatomy/inline-action.spec.md`「處理中」
- **單一 leaf node**:結構上合法(不一定要多層),視覺跟多層無差別
- **Dark mode**:由 semantic token 自動切換,詳見 `../../tokens/color/color.spec.md`

---

## 相關

- `../Sidebar/sidebar.spec.md` — 常見的 TreeView 消費者（導覽場景）
- `../DataTable/data-table.spec.md` — 平面資料的對應元件
- `../DropdownMenu/dropdown-menu.spec.md` — 彈出式 sub-menu（TreeView 是 persistent）
- `../Empty/empty.spec.md` — no-data state 的 canonical placeholder
- `../../patterns/element-anatomy/item-anatomy.spec.md` — TreeItem 內部佈局共用規則
- 本檔各條的改前寫法、實測與世界級逐條出處逐字住 `governance/archive/2026-12-23-spec-moved/tree-view.md`

## A11y 預設

**ARIA / Pattern**:自建 ARIA **樹狀表格**,角色與屬性全部由元件手動設定(見上方「ARIA」表);Radix Collapsible 只管 children 展開 / 收合的高度動畫,**不提供**任何角色 / aria / 鍵盤導覽。

- **為什麼是樹狀表格**:W3C 只在樹狀表格定義了「列裡有按鈕時鍵盤怎麼走」([treegrid-pattern.html#L62-L80](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/treegrid/treegrid-pattern.html#L62-L80)),一般樹的頁面沒有;Adobe 的樹同樣是 `treegrid`([useTree.ts#L57](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/tree/useTree.ts#L57))。讀螢幕軟體會念成「樹狀表格」—— **未用讀螢幕軟體實測**。
- `aria-setsize` / `aria-posinset` **刻意省略**:只有當列未全數 render 進 DOM(lazy load)或 DOM 序 ≠ 閱讀序時才必需;本元件可見列皆在 DOM 且 DOM 序 = 閱讀序。

**Accessible name(必填契約)**:`role="treegrid"` 的名稱無法從子節點內容推導,consumer **必須**提供 `aria-label` 或 `aria-labelledby`(有可見標題時優先用它)其中之一,兩者皆缺時螢幕閱讀器只讀出角色名;開發模式經 `dsDevWarn` 提示(寫錯類代號 `tree-view/missing-accessible-name`)。列上的每顆按鈕也必須有名稱(見「ARIA」表)。

**Keyboard 行為**:見「鍵盤導覽」段。

**Focus**:**列上的 roving tabindex、真 DOM 焦點**(不用 `aria-activedescendant` 虛擬焦點:`→` 要把焦點真的交給列裡的按鈕、`←` 再交回列,列若維持虛擬焦點,同一棵樹就有兩種焦點模型)。容器不可聚焦。

- 焦點框 = 列自己的 `focus-visible:focus-ring-inset`(滑鼠點列不畫、鍵盤畫;與 Sidebar 選單鈕同寫法);焦點在列上的按鈕時由按鈕自己畫框,列不再多畫。
- 點列上的按鈕時焦點留在按鈕;點列的其他地方或展開箭頭時焦點給列。
- **無** focus trap、**無** focus restoration(樹不是浮層);焦點只在四種情況由元件移動:鍵盤重排(見「鍵盤重排」)、從 ⋯ 選單搬移(見「點得到的替代路徑」)、點大步驟跟到第一個子步驟(見「步驟導覽樹」)、握著焦點的列被移除時接力(見上方「列被刪掉時焦點接力」)。
- 換焦點只重畫離開與進入的那兩列,各一次(BL-819):焦點列與停靠點不放進整棵樹共用的 context,每一列只訂閱自己的狀態(`tree-view.tsx` `useRowFocus`)。

**「單一 Tab 停靠點」包含列上的按鈕**:auto-render checkbox 與 consumer 傳入的 `checkbox` element 由 TreeItem 正規化為 `aria-hidden` + `tabIndex={-1}`(只鏡像列的 `aria-selected`);`inlineActions` / `inlineActionsSlot` 裡每一個可聚焦元素也都是 `tabIndex={-1}`,只能用 `→` / `←` 從自己那一列走到 —— 所以不論幾列有按鈕,Tab 一下就離開整棵樹。

**驗證**:導覽 / 選取 / 展開收合 / 列上按鈕 / **拖曳重排**都可只用鍵盤完成。鍵盤路線的機械驗證:`scripts/tests/test-roving-list-keyboard.mjs` + `scripts/tests/test-tree-keyboard-route.mjs`(判定表)+ `scripts/gates/browser/tree-view-keyboard-route-invariant.mjs`(瀏覽器實按,含對照組)+ `tree-view.stories.tsx`「列上的動作 — 鍵盤路線」(測試專用)的 play。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `accordion.spec.md`
- `combobox.spec.md`
- `data-table.spec.md`
- `file-item.spec.md`
- `sidebar.spec.md`
- `time-picker.spec.md`
