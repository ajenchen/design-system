
# Action Bar 設計原則

> **Foundational SSOT rationale**(2026-04-25 approved;行數上限與當年「cap 800」的來歷 → `ds-canonical/references/spec-rules.md`「Foundational SSOT rationale 與行數上限」):
> 跨 pattern operations / utilities 角色系統 SSOT。Toolbar / DataTable / FileViewer / Dialog 等 action region 皆消費本 spec 的 overflow mechanics / section divider rules / primary 位置 / danger placement。scope 本質 > 單一 pattern。

## 定位

**Layout Family**:composite(cross-pattern;consumed by Toolbar / DataTable / FileViewer / Dialog 等 action region)。本 pattern 為 role system + overflow mechanics SSOT,非單一 layout family。

操作列（Action Bar）是在有限空間內組合多個操作的排列模式，涵蓋 Toolbar、卡片操作列、對話框操作區等場景。

本文件定義：操作的語意角色、視覺 pattern、Variant 選擇、分群與分隔線、溢出機制。
Button 元件層規則（variant、size、icon、狀態）見 `button.spec.md`。

## 世界級對照(按 pattern 類型)

| 我們的 canonical | 對照 world-class |
|------------------|-----------------|
| Search + filter(左搜尋右操作)| Ant Design Pro `ListToolBar`:沒有標題時搜尋放左(<https://github.com/ant-design/pro-components/blob/ba6475b38d361274b885b6bb00b1da30a8779eda/src/table/components/ListToolBar/index.tsx#L273-L276>)、篩選與操作放右(同檔 <https://github.com/ant-design/pro-components/blob/ba6475b38d361274b885b6bb00b1da30a8779eda/src/table/components/ListToolBar/index.tsx#L285-L291>)/ Carbon DataTable toolbar:常駐搜尋 `inline-size: 100%`(<https://github.com/carbon-design-system/carbon/blob/46d83f265dbaf78871e553c63b9f03c9d32f7c74/packages/styles/scss/components/data-table/action/_data-table-action.scss#L290-L293>)、工具列內容靠右 `justify-content: flex-end`(同檔 <https://github.com/carbon-design-system/carbon/blob/46d83f265dbaf78871e553c63b9f03c9d32f7c74/packages/styles/scss/components/data-table/action/_data-table-action.scss#L56-L58>)。搜尋框寬度的依據見第七節「搜尋框」 |

---

## 一、角色系統

操作列中的所有操作分為兩種語意角色。**角色決定視覺 pattern 與位置。**

### 業務操作（Operations）

**使用者在此功能脈絡下，為完成目標所採取的一切操作。**

> 判斷標準：移除這個操作，使用者是否無法完成他來這裡要做的事？是 → 業務操作。

| 類型 | 範例 |
|------|------|
| 內容 CRUD | 新增、編輯、刪除、封存 |
| 資料操作 | 篩選、排序、分組、搜尋 |
| 資料流 | 匯入、匯出、列印 |
| 協作 | 分享、指派、留言 |
| 狀態推進 | 發佈、送審、完成 |

### 工具操作（Utilities）

**支援工作條件的操作，而非執行功能的核心工作。**

> 判斷標準：這個操作跟「現在在做什麼任務」無關，任何頁面都可能有它？是 → 工具操作。

| 類型 | 範例 |
|------|------|
| 環境調整 | 全螢幕、縮放、密度切換 |
| 系統維護 | ↺ 刷新、重新載入 |
| 全域設定 | ⚙ 設定 |
| 輔助資源 | ? 說明文件、FAQ（外部連結亦同） |

### Search 的角色判斷

Search 的角色**不由「產品核心是不是搜尋」決定**，而由——

> **結果如何被使用？**
> - 點擊結果**跳走**（wayfinding） → **工具**
> - 結果**留在當前頁被操作**（filter、bulk action） → **業務**

| Search 類型 | 角色 | 代表 |
|-------------|------|------|
| 過濾當前視圖的資料 | **業務** | Data table / Kanban / list 的搜尋框，和 filter / sort / group 同類 |
| 跨頁跳轉（結果點擊後跳走） | **工具** | App header search、Cmd+K、跨 workspace 文件 search |
| 搜尋結果頁面（結果是操作對象） | **業務** | 結果頁本身支援圈選、批次處理；搜尋是進入該操作流程的入口 |

**信箱陷阱**：信箱的核心任務是處理信件，但 header search 點擊結果後跳去那封信——是 wayfinding，是**工具**。把「產品核心」當判斷依據會讓所有 search 都算成業務，角色分類失效。

**擺放**：
- 業務 search → 業務層，和 filter / sort / group 同區
- 工具 search → 通常不在 action bar 內（放 app header 或快捷鍵）；若必須放 action bar，放工具層最右側

---

## 二、標準結構

**工具層的位置由空間慣例決定，不由業務層排序推導。**
工具層永遠在操作列最右側（LTR 語境），不隨對齊方式或業務層內容改變。

> 為什麼：使用者對工具操作（設定、刷新、溢出）建立的是**位置記憶**，不是視覺掃描。位置一致比排序邏輯的對稱性更重要。

```
┌──────────────────────────┐ ┆ ┌──────────────────────┐
│       業務操作群組        │ ┆ │  工具操作    溢出      │
└──────────────────────────┘ ┆ └──────────────────────┘
    業務層(Operations)          工具層(Utilities)
```

兩種對齊的差異只在業務層內部排序方向，工具層位置不變：

**靠右對齊 Toolbar**（最常見）：

```
業務操作（primary 在業務層最右）  ┆  工具操作  全域溢出
```

**靠左對齊**：

```
業務操作（primary 在業務層最左）  ┆  工具操作  全域溢出
```

**對齊方向的決定**：操作列有標題時，標題在左、按鈕靠右（最常見）。操作列沒有標題時，按鈕靠左——空白放在右邊不會造成視覺斷裂，但空白放在左邊會讓按鈕群組像是漂在半空。標題在左、按鈕靠右的那一列到下面內容的距離,看按鈕有沒有框 → `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題塊」。

---

## 三、Variant 與排序

### 業務操作

| | |
|--|--|
| **允許 variant** | primary、secondary、tertiary、text(`link` 不屬於操作列;`link` 的三種樣子各自用在哪裡見 `../../components/Button/button.spec.md` Variant 表與「連結的三種樣子」)。**啟用態(on/checked)不是 variant** —— 由 `pressed` prop 表達(產生 `data-state=on`) |
| **Variant 選擇** | 以有框 variant（primary、secondary、tertiary）為主,`text` 用於視覺重量最低的輔助操作。有框操作定義「這是操作區的重心」,text 是補充,不是預設。業務操作帶字預設 `tertiary`;整排都是工具(純圖示,或帶字的也全部無框)→ `text`,見三之一。可切換按鈕維持其 variant + 加 `pressed` toggle(非換成 checked variant) |
| **全局排序** | 先對所有可見業務按鈕做全局排序：`primary > secondary > tertiary > text`；靠右對齊時 primary 在業務層最右，靠左對齊時 primary 在業務層最左（工具層永遠在業務層右側，見第二節）。靠左時由左到右遞減（有框在前、text 在後），靠右時鏡像（text 在左、有框靠右），不需要額外的集中規則。切換按鈕（維持 variant + `pressed` toggle）依預設（未啟用）狀態的 variant 決定排序位置 |
| **danger 位置** | `danger` 不影響跨 variant 排序。同 variant 內，danger 排在非 danger 之後（遠離主要焦點）。`primary+danger` 不受此規則影響——在刪除確認等場景中，破壞性操作本身就是主要動作 |
| **danger 可見性** | 破壞性操作預設收進溢出選單。只有同時滿足**高頻**（使用者每次進入此畫面都可能用到）且**可逆**（有 undo 或垃圾桶機制）時，才值得攤開為可見按鈕。頻率不夠高或不可逆的破壞性操作，攤開只會增加誤觸風險。這一條管頁面與面板操作列的業務按鈕；表格列尾的刪除(「常見應用」表)與批次操作列的刪除(`../../components/BulkActionBar/bulk-action-bar.spec.md`「Slot」)可以攤開，點下去先開確認框 |
| **功能性分群** | 排序完成後，依功能關係在適當位置加分隔線形成群組；**不要先定義群組再各自排序**（會導致多個 primary 競爭焦點） |
| **溢出位置** | 溢出按鈕（···）排除在全局排序之外，永遠放在所屬群組末端或工具層末端 |
| **Size** | Toolbar 用小尺寸維持緊湊；form / dialog 用中尺寸配合表單元素的高度 |

**可配置資料操作**（篩選、排序、分組）的 variant 建議：

| 狀態 | Variant | Label |
|------|---------|-------|
| 未配置 | `text`（預設，在 Toolbar 脈絡下）／`tertiary`（脈絡不明確時，見下方 affordance 原則；帶字、且同一排已有帶框的帶字鈕時見「三之一」推論「同一排的帶字鈕不混框」） | 通常 icon-only；脈絡不明確時補 label |
| 已配置 / 啟用 | 維持 variant 不變 + `pressed={true}`（產生 `data-state=on`） | icon-only |

篩選、排序、分組三個圖示（Filter、ArrowUpDown、Layers）在資料表格脈絡下意義唯一，Toolbar 場景通常全程 icon-only。

**啟用態（`data-state=on`）的視覺由 `pressedTone` prop 決定（非底層 variant）**：
- `pressedTone="emphasis"`（**button.tsx 預設**）→ `bg-primary-subtle` + `text-primary`（藍底 + 藍色 icon），存在感強。secondary / tertiary / text 三者在此 tone 下視覺相同
- `pressedTone="neutral"` → `bg-neutral-selected`（灰底 + 原色 icon），低調但仍可辨識

**Variant 選擇 narrow scope**(2026-05-20):

| Context | Variant | Cite |
|---|---|---|
| **DataTable / Kanban / list 等 dense always-visible data toolbar** filter / sort / column controls | **`text` + pressed** + iconOnly + Popover wrap real panel(DataTableFilterPanel / DataTableSortManager) | `data-table.stories.tsx#WithBulkActions` SSOT |
| **Standalone / labeled** sole state carrier(toolbar 外 / 單獨 filter UI 非 DataTable context) | `tertiary` + pressed | 視 case;本列範圍中「toolbar 外」那一半,帶字的 `text` + pressed 由 `scripts/gates/browser/button-variant-invariant.mjs` R5 擋(工具列裡 R5 不判;2026-12-02) |
| 純動作工具(無 state)/ 低重量輔助 | `text` | 既有 default |

**Rationale**:dense data toolbar 已自帶 affordance + active state 由 pressed/chips/badges 顯示,trigger 用 low visual weight `text` 不該放大重量。`tertiary` 反而留給 standalone 場景(無 toolbar 上下文,trigger 是唯一 state carrier)。

(2026-05-20 退役的過寬舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

### 工具操作

| 子類型 | Variant |
|--------|---------|
| 純動作工具（點了就執行，無當前狀態） | `text` |
| 可切換工具（全螢幕等）— 未啟用 | `text` |
| 可切換工具 — 已啟用 | 維持 variant（如 `text`）+ `pressed={true}` |

**不允許**：primary、secondary（工具層必須是操作列中最低視覺重量）。`danger` 不適用於工具層——破壞性操作一定是對物件的業務操作，不是環境調整。

**層內排序**：固定工具在前，全域溢出永遠最末。

---

## 三之一、tertiary vs text 的選擇（affordance 原則）

`tertiary` 和 `text` 的差別**不是重要性程度，是 affordance 來源**：

- **`tertiary` = 自帶 affordance**：按鈕用自己的框主動告訴使用者「這是可點的」
- **`text` = 借用脈絡 affordance**：按鈕依賴周圍脈絡暗示可點

### 判斷標準

**這顆按鈕所在的位置，脈絡本身已經暗示「這裡可以點」了嗎？**

| 脈絡暗示可點？ | 代表場景 | 選 |
|----------------|----------|-----|
| ✅ 是 | Toolbar 的工具類按鈕、Table row hover、Card 的 action 區、已標記的 button group、Sidebar 內部操作 | **text** |
| ❌ 否 | Dialog footer、Empty state、Form 主區塊的次要動作、獨立頁面中孤立出現的帶字 dropdown trigger | **tertiary** |

**為什麼**：若脈絡已經暗示可點，每顆按鈕再自帶框 = 視覺雜訊重複，搶走主要焦點；若脈絡沒暗示，`text` 按鈕會被當成純文字標籤看不見。

### 常見應用

| 情境 | Variant | 原因 |
|------|---------|------|
| Dialog Cancel / Back | **tertiary** | Footer 區域本身沒有點擊暗示，每顆按鈕要自帶 affordance |
| Toolbar 的 Filter / Sort / View icons | **text** | Toolbar 是明確的操作區，脈絡已暗示可點 |
| Table row 的 Edit / Delete | **text** | Row hover + 末端位置已是強線索 |
| Empty state 的次要 CTA | **tertiary** | 按鈕漂浮在空白中，無脈絡線索 |
| Dropdown trigger（Sort by ↓）在 Toolbar 內,同一排的帶字鈕都無框 | **text** | 借用 Toolbar 脈絡 |
| 帶字的 Dropdown trigger 在 Toolbar 內,同一排已有帶框的帶字鈕(行事曆「今天」) | **tertiary**(不帶 `pressed`) | 見下方推論「同一排的帶字鈕不混框」 |
| 帶字的 Dropdown trigger 獨立出現在 page header | **tertiary** | 沒有 Toolbar 脈絡包覆，需自帶框（純圖示的照純動作工具 → `text`） |
| 可配置資料操作（filter/sort/group）在 Toolbar 的預設狀態(純圖示,或同一排的帶字鈕都無框) | **text** | 借用 Toolbar 脈絡 |

### 推論

- **同一顆按鈕搬家可能換 variant**：從 empty state 搬進 toolbar → tertiary 變 text。判斷依據不是按鈕本身，是它所處的脈絡
- **成對出現不等於按鈕群**：Dialog 的 Cancel + Confirm 是兩顆，但 footer 區沒有脈絡暗示，兩顆都需要自帶 affordance——Cancel 仍是 tertiary、Confirm 仍是 primary，不會因為「成對」就變成 text 群組
- **Toolbar 的工具按鈕群全程 text**(純圖示的工具鈕;帶字鈕在已有帶框帶字鈕的一排見下一條)：即使其中某顆被提升為 `tertiary` 想要加強可操作性，也要謹慎——它會在一排 text 按鈕中變得突兀。通常寧可全員 text + hover 狀態強化，也不要混合
- **同一排的帶字鈕不混框**(2026-12-03,待辦 BL-191):同一排工具列**已經有**帶框的帶字鈕時(行事曆「今天」= `tertiary`,`../../components/Calendar/calendar-parts.spec.md`「工具列:標準零件 + 一組預設排法」),後加的帶字鈕 —— 包括開下拉選單的「來源 ▾」—— 跟著帶框(`tertiary`);純圖示的工具鈕(‹ ›、篩選圖示)維持 `text`。理由是上一條「不要混合」落在帶字的鈕上:同一排帶字的鈕有的有框、有的沒有,沒框的那顆會被讀成標籤(本節「判斷標準」:`text` 按鈕「會被當成純文字標籤看不見」)。只在同一排**已有**帶框帶字鈕時適用;整排帶字鈕都無框時照「常見應用」表 `text`。開下拉選單的鈕不是切換鈕,不帶 `pressed`(行事曆「來源」,BL-198)。外部對照只到「同一排一致」:Fluent 2「When there are many available minor actions, use the outline, subtle, or transparent appearances on all buttons to avoid a busy layout.」(<https://fluent2.microsoft.design/components/web/react/core/button/usage>);「帶字帶框、圖示無框」這個分法沒有查到外部一手出處,是本 DS 由上一條推出。來源:AI 建議、user 2026-12-02 採納(「按鈕問題照你建議」,條件「規格要改的話要確保與現行的所有按鈕排列規則都沒有衝突才改」);逐條核對(23 列)見 `governance/planning/2026-12-04-bl191-toolbar-button-crosscheck.md`(待辦 BL-191)

### 反例

❌ **Toolbar 內的純圖示工具鈕用 tertiary 加強「可操作性」**(帶字鈕在已有帶框帶字鈕的一排見上方推論「同一排的帶字鈕不混框」)
```
[🔽 tertiary] [👁 tertiary]  [+ New (primary)]  [⋯]
```
Toolbar 已經是明確操作區，tertiary 的框變成重複 affordance；多顆並排時視覺成格狀雜訊，還會和 primary 的視覺重量拉近，搶焦點。

✅ **正確版本**
```
[🔽 text] [👁 text]  [+ New (primary)]  [⋯]
```
Tool 按鈕群靠 Toolbar 脈絡 + hover 狀態浮出，視覺退讓給 primary。

---

## 四、Icon 使用原則

### 業務操作

Icon 的目的是幫助辨識，不是視覺對稱。

| 情境 | 規則 |
|------|------|
| Icon 非強制 | form / dialog 等場景可省略，label 即可 |
| 同優先等級的操作 | 建議一致：同時有 `startIcon` 或同時沒有 |
| 不同優先等級（primary vs tertiary） | 可以不同，視覺重量差異是刻意設計 |
| `endIcon`（ChevronDown 等） | 互動指示器，不計入 `startIcon` 一致性判斷 |

### 工具操作

工具操作預設 icon-only。Icon 的適用性靠判斷，非硬規定：

| 類型 | 說明 | 範例 |
|------|------|------|
| 脈絡無關 | 任何頁面都能辨識，永遠安全 | ⚙ ··· ✕ ⤢ ? |
| 脈絡明確 | 在此 context 意義唯一 | ↺（資料 toolbar）、⬆（上傳功能區） |
| 需謹慎 | 同 icon 在不同 context 意義可能不同 | ⬆（上傳 or 移上 or 捲頂） |

原則：「在這個畫面脈絡下，使用者不需要讀 label 就能確定這個 icon 做什麼嗎？」若是，icon-only 可行；若不確定，補 label。

所有 icon-only 按鈕必須設定 `aria-label`，Button 元件自動產生 tooltip。

---

## 五、分隔線規則

分隔線**只有四個正當理由**。每一條線都必須對得上其中一個；對不上就是裝飾，不得存在。

| # | 理由 | 判準 | 加不加 |
|---|------|------|--------|
| 1 | **群組結束** | 群組溢出鈕(圖示表達那一群,見第六節「群組溢出」)的右側，無論右側是什麼 | **必加** |
| 2 | **邊界看不見** | 相鄰兩側視覺同類（都無框 / 都有框），不畫線就分不出換群 | **必加** |
| 3 | **誤觸保護** | 關閉 / 解除鈕的**左側緊鄰其他操作按鈕** | **必加** |
| 4 | **功能域切換** | 兩側分屬不同功能域，且需要讓使用者看出這個切換 | **可加**（須具名理由） |

**視覺差異不是禁令**（2026-08-06 修訂）：有框 ↔ 無框的對比只會讓**理由 2 不成立**（邊界本來就看得見），**不構成禁止**。若同一位置存在理由 1 / 3 / 4，照樣加線（舊版把「充分條件」寫成「排他條件」的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段）。

**理由 3 的三個邊界情況**（與實作一致）：

- 關閉鈕**左邊沒有操作按鈕**（它是唯一操作）→ **不加**。沒有東西需要被隔開。
- 關閉鈕與其他操作之間**隔著非操作內容**（如 BulkActionBar 的「已選 N 筆」文字 + 既有分隔線）→ **不加**。隔離已經存在，再加一條是重複標記。
- 關閉鈕**不在操作列末端**（如 BulkActionBar 置於最左）→ 理由 3 不適用，其左側是容器邊緣而非其他操作。

**理由 4 的具名要求**：加線者必須在該處寫下它區隔的是**哪兩個功能域**（程式碼註解或 story label）。說不出來就是裝飾。「看起來比較整齊」「對稱」「習慣這樣」都不是理由。

**優先序與去重**：理由 1 高於其他（群組邊界即使右側是 text 工具層也必加）。多個理由同時成立時**只畫一條線**，不疊加。

**孤立檢查（結果導向的自我驗證）**：一顆按鈕左右兩側都有線時，逐條檢查兩條線各自的理由（上表 1–4），刪掉對不上的那條。只有圖示的按鈕幾乎一定有一條沒有理由（反例見第八節的 ⚙）。

**例外**（2026-12-17 user 定案：協調者問「孤立檢查要照這一版的例外條文改嗎?」，user 回「「可以」」）：沒有外框、字的寬度固定的下拉按鈕（例：段落樣式，寬度照最長的選項）。目前的字較短時，字和箭頭中間會空一段，箭頭可能比自己的字更靠近旁邊的按鈕，所以兩側的線都屬理由 2（邊界看不見），可以都留。縮成圖示時，照只有圖示的按鈕判。

**落點歸屬（誰放這條線）**：由 DS 元件自動放，consumer 零自刻。已落地：浮層標題列（SurfaceHeader 右側按鈕位 —— Dialog / Sheet / Popover / DataTable 狀態面板共用，`../overlay-surface/overlay-surface.spec.md`「SurfaceHeader」）、Notice 家族（`notice.tsx`，Alert / Toast 共用同一基座因此行為一致）、ButtonGroup（`ButtonDivider`）、`Toolbar`（第二個 `ToolbarGroup` 起自動一條）。Consumer 自刻是「漏放 / 幾何漂移」的根因。

**切換按鈕**：`text` + `pressed` toggle——依預設（未啟用）狀態決定位置與分隔線；切為啟用（`pressed=true`）時不移動、不調整分隔線（啟用態不是 variant，見三節）。

### 分隔線幾何(2026-07-08 WM 戰役 codify,user 拍板 — **scope 僅限本節語意的「action region 群組分隔線」**)

**版面切分的 divider(pane `border-l` / 全高欄界 / 區塊邊界)不適用本段 — 那類是 border,兩側零 gap、貼齊版面。**

**唯一實作 = `<ButtonDivider />`**(`components/Button/button-group.tsx`)。consumer 與 DS 元件都不得手寫高度,也不再用 `<Separator>` 畫 action region 群組線 —— 兩套機制是 2026-08-07 之前長度四散(13/16/24px)的根因。

- **長度**(垂直軸唯一定義):**線長 = 所在那一列「最高元件」的高度 − 內縮 8px,不短於地板 16px,垂直置中**。基準是最高元件而非容器,故同列每條線必然等長(不參差),換尺寸階時自動跟著走:xs 24→16 / sm 28→20 / md 32→24 / lg 密度 36→28,比值 0.67–0.78。inset 8px 是我們尺寸階唯一可行值(世界級「撐滿再減」的兩家各減 16px,但最小控件 32px;套到我們 24px 的 xs 階只剩 8px,比 Button 圖示 16px 還矮一半)。min 16px 不是新常數,是**本公式在最小控件階的取值**(`--field-height-xs` 24px − 8px),故地板永不覆寫公式,只在「容器宣稱高度比自身內容還矮」時(如 `ItemSuffix` 的 `h-[1lh]`=21px 卻裝 24px 控件)修回誠實值;`--field-height-xs` 不隨 density 縮放,min 在任何密度成立。**數值只住 `components/Button/button-group.tsx`**:內縮寫在 ButtonDivider 內層的元件內變數 `--button-divider-inset`(主人開頭;改名經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段),地板寫成 `calc(var(--field-height-xs) - var(--button-divider-inset))`;只有這條線自己讀、不隨密度切換,所以不開全系統的 token(`tokens/token-system.spec.md` 判斷流程第 0 題;2026-11-11 user 拍板 token 第 3 題「3全收」從 `uiSize.css` 收回,算式不變)。閘:`scripts/tests/test-action-divider-placement.mjs`(寫法與值)、`scripts/gates/browser/measure-action-dividers.mjs`(像素)。
- **前提**:必須住在**自動高度的 cluster** 內。直接置於固定高度容器(48/56px chrome header)時基準會退化成容器高 —— CSS 無法在容器有明確高度時看見「最高手足」。
- **水平間距** = 自身兩端各 4px 於 `gap-2` 容器 → 兩側各 8+4 = 12px 對稱。
- **世界級對照**(長度):做過真工具列的四家全部矮於控件,無一等高 —— VS Code 固定 16px(`height:16px`,同檔 `.codicon` 亦 16px,https://github.com/microsoft/vscode/blob/main/src/vs/base/browser/ui/actionbar/actionbar.css)/ Primer `ActionBar.VerticalDivider` 固定 20px + `margin-top: calc((控件高 − 20px)/2)` 置中(https://github.com/primer/react/blob/main/packages/react/src/ActionBar/ActionBar.module.css)/ Fluent `ToolbarDivider` 因 Toolbar `alignItems:center` 落在 `minHeight: 20px` 地板(https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-divider/library/src/components/Divider/useDividerStyles.styles.ts)/ JetBrains `ActionToolbarImpl` 以最高按鈕反推(maxButtonHeight − 5px)。等長於控件的線全屬**控件內部接縫**——線就是控件自己的邊框,與群組分隔線是不同問題。語意依據:Fluent「block dividers → strict distinction;inset → imply closer relationships」;工具列的兩個 action 群是同列近親 → 屬 inset 定義域。
- **禁**:`h-full` / 手寫任何高度 class / 單側 margin / 用 `<Separator>` 畫 action region 群組線。

---

## 六、溢出選單

溢出是機制，不是角色。**溢出按鈕一律最低視覺重量（無框 icon-only）**，不隨業務層有框/無框而改變。溢出排除在全局排序之外。

### 判斷標準

所有群組的低頻操作放進同一個選單，使用者能快速找到目標嗎？

- **能** → 末端溢出（一個溢出在操作列最右，選單內用 section divider 分群）
- **不能**（群組之間功能性質差異大，混在一起找東西慢）→ 群組溢出（各群組各自管理）

### 末端溢出

**一個溢出按鈕，在操作列絕對末端。** 選單內用 section divider 表達功能分群。

適用於大多數操作列（資料表工具列、對話框操作區、卡片操作列等）。

```
[業務操作]  ┆  [固定工具]  [···]
                              ↑ 唯一的溢出，永遠在最右

[業務操作]  [···]             ← 沒有固定工具時
```

### 群組溢出

各群組各自管理可見與隱藏的項目。每個群組獨立決定——有些群組需要溢出，有些全部攤開：

```
[B  I  U  ∨] | [☑  🖼  @  😀  🔗  +] | [↩  ↪]
      ↑                  ↑                   ↑
   有溢出             沒有溢出            沒有溢出
```

群組溢出可以是**永久的**（低頻項目攤開是雜亂，設計師主動策展）、**響應式的**（空間不足時收合），或兩者疊加。在群組數量多、群組之間功能性質差異大的 toolbar 中較常見（如 rich text editor）。

規則：
- 溢出附著在所屬群組末端（左側直接接該群組按鈕，無分隔線），只收納該群組的項目
- 溢出右側必須加分隔線（群組溢出邊界，見第五節）
- 不與末端溢出混用——避免使用者分不清各個 ··· 的範疇。**收合鈕的圖示表達那一群、讀屏名稱帶群組名,⋯ 只給末端溢出**,圖示 = `MoreVertical`(直的三點;示意圖的 ⋯ 只是代號,`MoreHorizontal` 只給路徑收合)(例:格式群 ∨「更多格式」、插入群 +「更多插入」= `action-bar.stories.tsx` 範例與 `useOverflowCollapse` 每群的 `trigger: { label, icon }`)。依據:user 152 決策頁第 13 題條件核准,原話(問句):「你確定有仔細研究過 action group 的設計原則？確定有研究過就照建議確保符合ds一致的設計語言」(交接資料夾 `notes/decisions/decide152-db/answers/latest.json` `q14`);查證判讀 = AI:Microsoft Ribbon 每群宣告自己的 `Header` 與 `SmallImageSource`、放不下時整群收成一顆下拉鈕(<https://learn.microsoft.com/en-us/previous-versions/ff701790(v=vs.110)>「When a group is collapsed into a drop-down button, its largest size variation is shown when the drop-down is opened.」);CKEditor 5 分群下拉可設 icon 與 label,沒設才用三點(<https://ckeditor.com/docs/ckeditor5/latest/getting-started/setup/toolbar.html>「If no icon is specified, `'threeVerticalDots'` will be used as a default.」);Adobe Spectrum ActionGroup 一個群組收合時進「more actions menu」,可選取的群組收合時改顯示代表圖示(<https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html>「The icon displayed in the dropdown menu button when a selectable ActionGroup is collapsed.」)—— 只有一個溢出時「更多」不會混淆,同一列多群各自收合時才要分群圖示

### 共通規則

- 溢出按鈕不構成工具層。工具層需要有固定工具按鈕（⚙ 設定、↺ 刷新、⤢ 全螢幕等）才存在，只有 ··· 不算
- 溢出選單本體的浮層行為（超出 viewport 的 collision 翻轉 / 內容過長捲動 / Esc 關閉 / 鍵盤導覽）由 `DropdownMenu` own（Radix 預設），本 pattern 不重定義
- **如果操作列出現大量溢出按鈕，這是資訊架構的問題，應回到功能規劃層重新設計**

---

## 七、空間不足時的降級

### 末端溢出的操作列

```
1. 低頻業務操作收進末端溢出
2. 工具操作已是 icon-only，維持不變
3. 業務操作降級：低優先等級先降為 icon-only，主按鈕最後保留 label
4. 降級後的 icon-only 業務操作需符合 icon-only 辨識度條件
```

### 群組溢出的操作列

```
1. 各群組內低頻項先收進該群組的溢出
2. 群組繼續收合：保留最高頻的按鈕作為群組代表，其餘進溢出
3. 單一按鈕的群組不需要溢出，空間極端不足時整個隱藏
```

**預設接口 = `./toolbar.tsx` `Toolbar`(2026-12-19 BL-633)**:產品只給「有哪些按鈕(`ToolbarGroup` 分群、`ToolbarItem`)、誰先收(`priority`)、收起時在選單裡顯示什麼(`menuItem`)」,下面這一段的量法、觸發鈕、選單、群組之間的分隔線(第五節)、沒有觸發鈕的組整組收起時那條線一起藏、整條一個 Tab 停點(`keyboard-model-canonical.md`「工具列:整條一站 + ← →」)都由它做,不新訂行為;末端 / 群組溢出照第六節「判斷標準」由「有沒有任何一組給 `overflow`」決定。列裡是 md 按鈕時給 `size="md"`,收合鈕跟著畫成 md(預設 sm);批次操作列(`BulkActionBar`)已內建這一份,產品直接給 `actions`。要自己接 hook 的(版面特殊、`Toolbar` 包不住)才照下面這段。

**量法 = `../../hooks/use-overflow-items.ts` `useOverflowCollapse`**(末端溢出與群組溢出同一支公開 hook;2026-11-27 workspace H31,工程,協調者採用查證選項甲):量容器寬與每一項的寬,依消費端給的 `priority`(數字越大越晚收)把放不下的收進所屬群組的觸發鈕 —— 誰先收、誰當群組代表由消費端決定(下方「搜尋框」表 C30);**全部放得下時不出觸發鈕、不替它留位**,只有真的放不下才替收了東西的那一組留觸發鈕寬(與 `../../components/Combobox/combobox.spec.md`「單行溢出」同一條、同一份決定 `decideCollapsedCount`)。上面第 3 條:單一按鈕的群組不註冊觸發鈕,收起時整個隱藏,旁邊的分隔線(`registerDivider`)一起藏。上面第 2 條(2026-11-29 BL-040 落地):有觸發鈕的群組 `priority` 最高的那一顆是群組代表、hook 永遠不收 —— 極窄時不會剩觸發鈕夾在兩條線之間(第五節孤立檢查);第六節「永久的」群組溢出 = `registerTrigger(group, { pinned: true })`(觸發鈕常駐,收起的項目接在它的選單後面);能收的都收了仍放不下時 hook 回 `overflowsAfterCollapse`,窄寬怎麼辦由消費端決定(下方「搜尋框」表 C30);寬度一律量版面盒(Dialog / Popover 開場縮放時不多收);容器裡另放**不註冊**的可壓縮項目(標題、搜尋框、並排的下拉)時,量的那一刻一律以下限計(規則只住下方「搜尋框 / 標題」第一列)。**同一次掛載裡內容變了也要重收**(2026-12-22 BL-633):容器、項目、觸發鈕、分隔線,以及不註冊、照常量的子項(「已選 N 項」、自訂動作)寬變了,或直屬子項增減,都在畫面更新前重量;以下限計的可壓縮項目不看此刻的寬(收到第幾階與內容長短無關,照舊)。用法與前提見該 hook 的 JSDoc;閘 `scripts/gates/browser/action-bar-toolbar-invariant.mjs`「收合」「標題列」段、`scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs` count-grows / action-added。

**直向 = 同一支 hook 給 `orientation: 'vertical'`**(2026-12-22 workspace UP-54,工程):直排的圖示欄(App Bar)量高度,放不下的收進「更多」;收的先後、觸發鈕、群組與下限規則與橫向完全相同,上面寫「寬」的一律換成「高」。預設橫向,既有用法不變。永遠看得到的項目(內建 app、商店入口)不註冊(自己寫死高度的加 `shrink-0`,不然放不下時先被壓扁、量到的就矮了;DS `Button` 自帶);目前開著的那一個 `priority` 給最高(最後才收,極矮時連它也會收;一定要看得到就別註冊它);hook 是一顆一顆收,「顯示名稱時太矮就整欄改回只顯示圖示」這種整欄一起換的不做,由產品自己量高度決定,再把結果交給 hook 收;能收的都收了仍放不下照舊回 `overflowsAfterCollapse`,要不要捲動由消費端決定。閘 `scripts/gates/browser/action-bar-toolbar-invariant.mjs`「直向」段。

**末端溢出第 3、4 條的量法(先收文字、再收進「…」;2026-12-01 BL-144,工程)**:同一支 hook,項目註冊時給選填的 `iconOnlyFallback: true` = 這一顆空間不夠時可以先收成只剩圖示;不給 = 照舊直接收進觸發鈕(既有工具列畫面不變)。順序:能收成圖示的照 `priority` 小的先收成圖示;**每一顆能收成圖示的都收成圖示之後**,才把它們依 `priority` 收進「…」;沒給的項目照舊依 `priority` 收進「…」—— 上面第 1 條的低頻業務操作 `priority` 給低、不給 `iconOnlyFallback`,最先收進「…」;第 2 條的工具操作本來就只有圖示,不註冊給 hook(不收、維持不變);主按鈕 `priority` 給最高、不給 `iconOnlyFallback`(第 3 條「主按鈕最後保留 label」:主按鈕保留字,不收成圖示)。呼叫端照 hook 回傳的 `iconOnlyIndices` 把那幾顆畫成 `<Button iconOnly aria-label={原本的字}>`(Button 自動補 Tooltip,上方第四節「所有 icon-only 按鈕必須設定 `aria-label`」);收進「…」的在選單裡照常列字。哪幾顆可以給:只有第四節「Icon 的適用性」判定**不讀字也認得出**的(第 4 條),由產品逐顆宣告【AI 推導:原則是第 4 條,逐顆判定屬產品】。換樣子時握著焦點的那一顆,焦點留在它身上(鍵盤使用者縮放視窗時焦點不掉)。世界級對照:Adobe React Spectrum ActionGroup `buttonLabelBehavior="collapse"`「the text is visible if space is available, and hidden when space is limited」「The labels will be automatically shown in tooltips when collapsed.」「The text is always visible when the item is collapsed into a menu.」(<https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html>;它整組一起收,本 DS 逐顆宣告);Fluent UI CommandBar 每顆可設 `iconOnly`「Show only an icon for this item, not text.」,放不下時由 `onReduceData`「Custom function to reduce data if items do not fit in a given space.」一步一步縮(<https://github.com/microsoft/fluentui/blob/master/packages/react/src/components/CommandBar/CommandBar.types.ts>);Windows Ribbon 每顆控件在各尺寸宣告 `IsLabelVisible`,依 `ScalingPolicy` 由大到小縮,最後才收成 `Popup`(<https://learn.microsoft.com/en-us/windows/win32/windowsribbon/windowsribbon-templates>)。範例 `action-bar.stories.tsx`「收合量測:末端溢出先收文字」;閘同一支 `scripts/gates/browser/action-bar-toolbar-invariant.mjs`「收文字」段。

**列裡有單選分段時:那一階 = 換成選單、不進「…」**(2026-12-04 D14,行事曆工具列起;user「d14 選乙」,選項原文 AI 擬:「乙 標題縮到下限後第一階換成「日 ▾」下拉,寬回來變回分段」):單選的分段切換(`SegmentedControl`;第八節「加上邊框會變成 Segmented Control,語意與互動完全不同」)不走上面「只剩圖示 / 收進 …」—— 它不准捲動、不准收進溢出(`../../components/SegmentedControl/segmented-control.spec.md`「規模限制」),放不下時**換成一顆寫著目前值、帶向下箭頭的選單鈕**(`Button tertiary` + `DropdownMenu` 單選 RadioItem,停用項照帶原因),寬回來變回分段;它自己**永遠不進「…」**。選單鈕的寬取最長那一項,換值時列不跳【AI 推導】。量法同一支 hook:項目註冊給 `menuFallback: true`,hook 回 `menuIndices`,呼叫端照它換成選單鈕;換的順序與 `iconOnlyFallback` 同一份(依 `priority` 小的先換),之後才輪到其他項目依 `priority` 收進「…」。世界級:Primer SegmentedControl「For narrow spaces, use icons only or replace the control with an ActionMenu.」,Don't「Wrap the buttons to multiple lines, use an overflow button, or remove buttons」(<https://primer.style/product/components/segmented-control/guidelines/>),原始碼 `variant` 給 `'dropdown'` 時畫寫著目前那一項的 `ActionMenu.Button`(<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/SegmentedControl/SegmentedControl.tsx#L159-L172>);Adobe React Spectrum ActionGroup「When selection is enabled, ActionGroup collapses all items into a menu together when space is limited.」「the selected item is displayed inside the menu button when collapsed.」(<https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html>)。現行使用者:Calendar 工具列(`../../components/Calendar/calendar.spec.md`「工具列」窄寬那條);閘 `scripts/gates/browser/calendar-toolbar-parts-invariant.mjs`「窄寬」段與 `scripts/gates/browser/action-bar-toolbar-invariant.mjs`(hook 本身)。

### 搜尋框 / 標題(列裡可壓縮的項目;搜尋框 2026-09-16、標題 2026-12-04、會縮不撐開的下拉 2026-12-05 BL-183)

「左搜尋 / 右操作」的資料工具列(DataTable / AppShell / AgentPanel 整頁示範皆此型)與「左標題 / 右操作」的標題列(議題頁、詳情頁頁首)空間不足時**先讓搜尋框 / 標題讓路**,操作群不縮;只要空間放得下「下限 + 間距 + 操作群」,列就不溢出。兩型同一張表,沒寫「搜尋框:」「標題:」的格兩型都適用。**搜尋框與標題是「可壓縮的項目」的兩例**:列裡任何不屬於操作群、會被擠窄的項目都照同一條 —— 包括會縮、但不撐開的項目(例:任務詳情標題下那一排「類型」「狀態」兩個下拉 + 末端「新增附件」)。

| 規則 | 值 / 機制 | 為什麼 |
|---|---|---|
| 可壓縮的項目一律**先縮到下限,操作群的按鈕才收**;按鈕收到第幾階只看列寬,與項目內容(標題、下拉的值)長短無關 | 每個可壓縮項目寫**明確下限**(`min-w-*`,不得是 0:`min-w-0` 或 `truncate` 沒寫下限 = 下限 0,會先被擠到看不見);量法 `useOverflowCollapse` 量的那一刻不註冊的可壓縮項目一律不撐開、以下限計(會撐開的 `flex-1` 與會縮不撐開的同一條路);下限是 0 卻有內容的項目被標上 `data-overflow-floor-missing`、開發期出 console 警告,閘 `scripts/gates/browser/action-bar-toolbar-invariant.mjs`「會縮的子項」段抓 | 標題「戊」(下方「操作群」列)的同一條規則套到所有可壓縮項目:只以下限計才會「同寬下按鈕一樣」;照此刻的寬算時,放寬後值越長越晚變回有字,下限 0 時永遠「放得下」、按鈕永遠不收(2026-12-05 下游回報:任務詳情那一排的兩個下拉寫了 `min-w-0`,「新增附件」從不收成圖示)。套到下拉:user 2026-12-05 原話「第一個問題：對，就是同一套邏輯。這次的標題規則是「標題先縮到下限，按鈕才收」。TT 說的是把同一條規則套到下拉選單這類「會被擠窄、但不會撐開」的項目。」這樣做夠通用又SSOT不漂移的話，我覺得沒什麼問題」(有條件同意,條件 = 夠通用、SSOT 不漂移);下限值仍照下一列「越小越好、因地制宜」 |
| 搜尋框 / 標題是列裡會撐開的可壓縮項目(並排的下拉這類項目只縮不撐開,照上一列) | 外層 `flex-1`、**明確下限**(見下一列);搜尋框:上限 `max-w-xs`(320px);標題:**沒有上限**,單行、截斷才顯示全文(`TruncatedText`,與 `../overlay-surface/overlay-surface.spec.md` 浮層標題同一個做法)| 瀏覽器排版預設「格子不得比自己的內容窄」(CSS Flexbox §4.5 automatic minimum size,<https://www.w3.org/TR/css-flexbox-1/#min-size-auto>),原生 `<input>` 內建約 20 字元寬 → 沒寫下限時整顆搜尋框卡在 204px 縮不下去,列往右溢出、主按鈕跑出容器(2026-09-16 user 抓到);不換行的標題同理,預設最小寬 = 整段字寬。標題讓位:Atlassian 頁首標題容器 `flex-shrink:1`、`min-width:0`(<https://unpkg.com/@atlaskit/page-header@13.3.5/dist/es2019/PageHeader/title-container.compiled.css> L3–L4;它預設換行,`truncateTitle` 才單行);Android Toolbar 標題 `setSingleLine()` + `TruncateAt.END`(<https://github.com/androidx/androidx/blob/343975634fbc9eb3c8525eccbccfc8cb0bd061e7/appcompat/appcompat/src/main/java/androidx/appcompat/widget/Toolbar.java#L834-L835>)|
| 下限 = 越小越好:取「縮到這個寬時顯示出來的內容,在這個情境還能接受」;每個地方可以不同 | 下限**不必由最長的內容推出來**;內容越可控、越短,下限可以越小。搜尋框 = 放大鏡 + 內距 + 能完整顯示提示字(能接受的條件 = 看得到要搜什麼):sm 欄位 chrome 50px + 提示字寬;示範最長提示字「搜尋商品 / SKU」整顆需 146px → 取 Tailwind 刻度 160px(`min-w-40`)。標題:**預設** 160px(`min-w-40`;約議題編號 + 3 個字,與搜尋框下限同值)—— user 2026-12-04 定(候選 120 / 160 / 240 與實量由 AI 擬,協調者建議 160),原話「標題可以照你建議」;**各處可以改**:DS 元件裡的標題列把下限開成參數(行事曆 `titleMinWidth`,預設 128 —— 行事曆的標題可預測、不共用 160,`../../components/Calendar/calendar.spec.md`「工具列」標題條),示範頁的值只在 `stories-helpers/scene/title-row.ts` 一個常數,產品端自己的標題列照本列原則自訂 | 原則出處 = user 2026-12-04 傍晚兩則(逐字;都是問句,協調者整理成原則記在 b160 決策紀錄「D13 原則(user)」,user 未另行反對):「我覺得每個地方的標題下限其實可以不一樣吧？而且應該很有需求吧？像這種月曆的標題都短短吧,且完全可以預測最長會是多寬，不可能共用常數吧？標題這種東西的最小寬度感覺就是因地制宜，但預設可以 160,要改都可以改？應該是這樣？」「下限不一定要由最長的內容推出來吧？ 最小寬度通常越小越好 取決於到底該長度所顯示的內容的呈現在該情況是否是可以接受的吧？ 所以當內容越可控且普遍較短，那就可以調小最小寬度吧？」(第二則原文分四行,這裡以空格接)。搜尋框:提示字比下限長就縮短提示字,不放大下限 |
| 上限 = 320px(2026-11-26 起;原 384px)| 只管搜尋框(標題沒有上限,理由見「操作群」列的反例)。`max-w-xs`(Tailwind 刻度 20rem,本 DS 沒有改寫 `--container-*`);空間夠時搜尋框撐到上限,撐開、下限、空間不夠先讓搜尋框縮都不變 | user 2026-11-26 畫面確認第一批選「甲:上限改 320px(Tailwind max-w-xs)」(選項原文,AI 擬、user 選);起因是產品 canary 的 owner 原話「我覺得 table 上方的搜尋框預設好像有點太寬了」。舊值 384 沒有找得到的理由(最早是 2026-04-28 範例寫的 `flex-1 max-w-sm`,之後沿用)。有固定寬或上限的世界級落在 200–468:Ant Design Pro `ListToolBar` 搜尋 `style={{ width: 200 }}`(<https://github.com/ant-design/pro-components/blob/ba6475b38d361274b885b6bb00b1da30a8779eda/src/table/components/ListToolBar/index.tsx#L185>);MUI X 快速篩選展開後 `width: ownerState.expanded ? 260 : 'var(--trigger-width)'`(<https://github.com/mui/mui-x/blob/64be90b7f5a02ea83e6dd12530161f7113b84438/packages/x-data-grid/src/components/toolbar/GridToolbarQuickFilter.tsx#L102>);Primer CSS 舊工具列搜尋 `.subnav-search-input { width: 320px; }`,另有寬版 `.subnav-search-input-wide { width: 500px; }`(<https://github.com/primer/css/blob/36b09a05b75b46fd39364a52d1ad8995840c411a/src/navigation/subnav.scss#L93-L101>);Atlassian Textfield `widthMap` 的 `large: 320`(<https://unpkg.com/@atlaskit/textfield@11.0.0/dist/es2019/text-field.js>,L43-L50),官網 `width` 說明原文「Sets maximum width of input.」(<https://atlassian.design/components/textfield/code>)—— 範圍:通用文字欄位的最大寬刻度,不是工具列搜尋專屬;Fluent 2 SearchBox 三種尺寸都是 `maxWidth: '468px'`(<https://github.com/microsoft/fluentui/blob/e10773071a08f4f2a24a2fbbc7022e54431498a9/packages/react-components/react-search/library/src/components/SearchBox/useSearchBoxStyles.styles.ts#L21-L38>)。320 與 Primer、Atlassian 同值,且是既有 Tailwind 刻度、不需要新值 |
| 操作群不可壓縮;按鈕在第幾階只看列寬 | 操作群外層 `shrink-0`;群裡每顆按鈕本身不被擠由 Button 自己保證(`../../components/Button/button.spec.md`「橫排裡不被擠」,這裡不重述);標題列放不下「標題下限 + 間距 + 操作群這一階」才照上方「末端溢出」先依 `priority` 收成只剩圖示、再收進「…」,主按鈕保留字;收的時候標題以下限計(上方「量法」)→ 同寬下短標題、長標題的按鈕一模一樣 | 操作鈕的收合走上方「降級」規則(icon-only / 溢出),不靠被擠。標題列:user 2026-12-04 選「戊(改版)」(選項 AI 擬),原話「確保符合我們一致的設計語言且不違背世界級的設計就照上面做法，確保ssot」;起因原話「我只有覺得標題可以因長度不同讓同一個區塊且同一個寬度的 header 有時候按鈕多有時候按鈕少，似乎滿奇怪的？應該沒有世界級的設計是這樣的吧？此外標題與視覺上的邊界距離還很遠就變成'...'也很怪」。按鈕不靠被擠:Atlassian 頁首按鈕區 `flex-shrink:0`(<https://unpkg.com/@atlaskit/page-header@13.3.5/dist/es2019/PageHeader/actions-wrapper.compiled.css> L2);Primer PageHeader `.Actions { display: flex; min-width: max-content; }`(<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/PageHeader/PageHeader.module.css#L299-L301>)。按鈕預算不看標題:Android Toolbar 先量選單、再量標題(<https://github.com/androidx/androidx/blob/343975634fbc9eb3c8525eccbccfc8cb0bd061e7/appcompat/appcompat/src/main/java/androidx/appcompat/widget/Toolbar.java#L1859-L1860>、<https://github.com/androidx/androidx/blob/343975634fbc9eb3c8525eccbccfc8cb0bd061e7/appcompat/appcompat/src/main/java/androidx/appcompat/widget/Toolbar.java#L1910-L1911>),選單寬上限 `widthPixels / 2` 取自螢幕(<https://github.com/androidx/androidx/blob/343975634fbc9eb3c8525eccbccfc8cb0bd061e7/appcompat/appcompat/src/main/java/androidx/appcompat/view/ActionBarPolicy.java#L79-L80>)。先只剩圖示、再收選單:上方「末端溢出第 3、4 條的量法」的世界級對照。反例不採:Carbon 頁首標題欄 `grid-template-columns: auto minmax(…, 1fr)` 自帶寬、`max-inline-size: 640px`(<https://github.com/carbon-design-system/carbon/blob/86071e15ded0f81d21bb26d59de13da1e663098c/packages/styles/scss/components/page-header/_page-header-next.scss#L222-L227>、<https://github.com/carbon-design-system/carbon/blob/86071e15ded0f81d21bb26d59de13da1e663098c/packages/styles/scss/components/page-header/_page-header-next.scss#L264-L267>),標題越長按鈕越早被擠 = 上面原話說怪的那一種 |
| 搜尋框 / 標題 ↔ 操作群間距 | `--layout-space-loose`(標準 16px / 寬鬆 24px);標題列在 `ChromeHeader`(`gap-2`)裡時標題補 `margin-inline-end` 到 loose,標題在按鈕前一個 loose 才截斷 | 兩者是並列的元素,吃 `layoutSpace.spec.md` 的主間距;user 2026-09-16:「新增任務按鈕和搜尋框至少要間隔 loose space token」(標題列照搬 = AI 推導)。操作群**內部**鈕與鈕仍是 `gap-2`(第五節「水平間距」)。**例外:只開搜尋對話框、不在原地打字的搜尋框是按鈕**(在輸入框上寫 `data-opens-dialog` 與 `aria-haspopup="dialog"`,值永遠空:`<Input data-opens-dialog="" aria-haspopup="dialog" value="" …>`;沒寫 `data-opens-dialog`、或框裡有字,就是可以打字的欄位,照欄位留 loose。不要用 `readOnly` 表示這件事:`Input` 唯讀又沒有值時畫的是「-」,輸入框整個不見),跟旁邊的按鈕用 `gap-2`(user 2026-12-17「搜尋框在這裡其實是點下去會開對話框所以他比較像按鈕…那應該8px gap」,原話記在產品 repo 的 Docs 搜尋列)|
| 空間夠(內容寬 ≥ 下限 + 間距 + 操作群)時列不溢出;最後一顆操作鈕右緣 = 內容右緣 | 列 `min-w-0` | 機械閘 `scripts/gates/browser/action-bar-toolbar-invariant.mjs`:五個寬度 × 四支示範量像素;空間連下限都放不下的格子只驗「下限守住」並印出(見下一列)。上限也在同一支閘:每一格搜尋框都不超過上表「上限」列的值(閘從本檔那一列讀值),空間放得下上限的格子搜尋框要撐到上限。標題列在同一支閘「標題列」段:短 / 長標題同寬、縮放兩向逐 1px,驗兩列同一階、標題 ≥ 下限、標題右緣 = 按鈕左緣 − loose、不溢出、按鈕不被擠 |
| 空間連下限都放不下 | 標題列:按鈕照「操作群」列收,收完仍放不下時 hook 回 `overflowsAfterCollapse`,再窄怎麼辦由消費端定(同本列 C30)。搜尋框:DS **只做到搜尋框縮到下限**,不收合搜尋框(user 2026-09-16:「然後我們目前先做到「縮到下限」即可」);再窄時的 RWD 由**消費端**自己定義:依自己的各種尺寸決定操作群哪些收進「…」溢出(做法照上方「降級」與「群組溢出的操作列」)。user 2026-11-26 第五輪決策卡 C30 留言(逐字,問句):「應該是消費者自己去定義 rwd吧？反正搜尋框是 flex?然後消費者根據各種尺寸去決定操作群哪些要收進...裡面？」;協調者回覆同意、DS 不另做收合(問句的判讀 = AI)| 消費端自己定義 RWD 時可參考的世界級做法(不是 DS 待辦)是「收成放大鏡、點了展開」:Carbon 表格工具列搜尋預設收合、聚焦展開、展開後 `inline-size: 100%`(<https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/data-table/action/_data-table-action.scss>);Polaris IndexFilters 小螢幕以搜尋鈕切到 Filtering 模式、查詢欄佔整列(<https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/IndexFilters/IndexFilters.tsx>);MUI Data Grid 快速篩選有觸發鈕展開 / 收合(<https://github.com/mui/mui-x/blob/master/packages/x-data-grid/src/components/quickFilter/QuickFilter.tsx>) |

**值住哪裡**:上限、下限都是版面組合值,**不建 token** —— `tokens/token-system.spec.md`「判斷流程」第 0 題:消費者只算 DS 元件與產品端程式,stories / 範例重複不算(只有展示頁用到的值放 `stories-helpers/`);世界級同樣沒有「工具列搜尋最小寬」token(Carbon 用通用版面尺寸、Polaris 用通用寬度刻度)。DS 示範的四份工具列共用 `stories-helpers/scene/data-toolbar.tsx`,值在那裡定一次;標題下限與補到 loose 的外距同理(住 `stories-helpers/scene/title-row.ts`,DS 示範的標題列都消費它);產品端自己的工具列 / 標題列依本表自訂。
**與 Field 寬度軸的關係**:`field-controls.spec.md`「寬度軸」的 `hug`(toolbar 內 field 依內容收縮)是給狀態篩選這類**依內容定寬**的控件;搜尋框要**撐開到上限**,兩者不衝突。撐開的依據:Carbon 表格工具列搜尋展開後與常駐時都是 `inline-size: 100%`(<https://github.com/carbon-design-system/carbon/blob/46d83f265dbaf78871e553c63b9f03c9d32f7c74/packages/styles/scss/components/data-table/action/_data-table-action.scss#L147-L149>、<https://github.com/carbon-design-system/carbon/blob/46d83f265dbaf78871e553c63b9f03c9d32f7c74/packages/styles/scss/components/data-table/action/_data-table-action.scss#L290-L293>);Polaris Filters 查詢欄 `.SearchField { flex: 1; }`(<https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Filters/Filters.module.css#L18-L20>);Primer 篩選樣式「let the input use the full width available」,範圍逐字是「since even a few qualifiers can fill the field」(篩選查詢欄,<https://primer.style/product/scenario-patterns/filter>)。本 DS 在撐開之外加上限(值與其他家的固定寬見上表「上限」列)。Linear 與 Notion 不屬撐開派,是收合型:Linear 要按「`Cmd/Ctrl` `F`」才出現,「The search bar will appear in the top right corner next to the Display Options button.」(<https://linear.app/docs/search>);Notion「To search a database, select 🔍 at the top of the database and enter a query.」(<https://www.notion.com/help/views-filters-and-sorts>)—— 跟上表「空間連下限都放不下」那一列的「收成放大鏡、點了展開」同類。

---

## 八、常見錯誤

### ❌ 工具操作混入業務層

```
[儲存 | 複製] ┆ [↺ | 🗑] ┆ [···] ┆ [✕]
                  ↑ 角色混用：↺ 是工具操作，🗑 是業務操作
                    分在同一視覺群組 → 角色邊界失效，分隔線規則無從套用
```

正確版本：先分清角色，再套分隔線：

```
[儲存(framed) | 複製(framed) | 🗑(text danger)] ┆ [↺(text) | ···global] ┆ [✕]
                                                  ↑                        ↑
                                              text→text 角色接壤      關閉保護
      有框→無框：沒有對上任何理由，所以不加（不是因為「禁止」）
```

- 儲存、複製 = 有框業務（tertiary）；🗑 = 無框業務（text danger）→ 同屬業務層、無功能域切換 → 不加
- 🗑（業務）→ ↺（工具）= 兩側都無框，邊界看不見 → 必加（理由 2）
- ↺ → ···global = 同屬工具層、視覺同類但無換群 → 不加
- ✕ 在末端且左邊緊鄰 ···global → 必加（理由 3 誤觸保護）；···global 左側那條屬理由 2，兩條各有理由，不是孤立

### ❌ 同優先等級業務操作，icon 處理不一致

```
⬆ 上傳    匯出
（同為 text variant，一個有 startIcon 一個沒有）
```

### ❌ 工具操作使用 primary 或 secondary

工具層必須是操作列中最低視覺重量，否則搶走業務操作的焦點。

### ❌ 工具層與全域溢出之間加分隔線，造成孤立

```
[ 業務操作 ]  ┆  ⚙  ┆  ···   ← ❌ ⚙ 兩側都有分隔線
[ 業務操作 ]  ┆  ⚙  ···       ← ✅
```

### ❌ 無工具層卻加分隔線

```
⬆ 上傳   ⬇ 匯出   ┆   ···   ← ❌ 無角色邊界，分隔線無意義
⬆ 上傳   ⬇ 匯出   ···        ← ✅
```

### ❌ Variant 排序錯誤：有框夾在無框之間

```
[ text ]  [ tertiary ]  [ text ]   ← ❌ tertiary 重量高於 text，應排在靠主要焦點那一端
[ tertiary ]  [ text ]  [ text ]   ← ✅ 靠左
[ text ]  [ text ]  [ tertiary ]   ← ✅ 靠右（鏡像）
```

### ❌ 操作列被包上邊框

加上邊框會變成 Segmented Control，語意與互動完全不同，不可混用。

---

## 九、快速判斷

```
這個操作是什麼角色？
├── 移除它，使用者無法完成任務  →  業務操作
│     ├── 一般操作                →  label 或 icon + label
│     ├── 含多個子選項            →  有字時加 endIcon={ChevronDown}(只有圖示不加;button.spec.md endIcon 列,2026-11-28)
│     └── 可配置資料操作          →  text + pressed（未配置 pressed=false / 已配置 pressed=true）
│           └── 需要更強可操作性提示  →  tertiary（未配置）
└── 跟任務無關，服務環境          →  工具操作  →  icon-only + tooltip

這裡要不要分隔線？（逐條對理由，對不上就不加）
├── 左邊是群組溢出鈕嗎？                        →  必加（群組結束）
├── 兩側視覺同類、不畫就分不出換群嗎？            →  必加（邊界看不見）
├── 右邊是關閉鈕，且它左邊緊鄰其他操作按鈕嗎？    →  必加（誤觸保護）
│     └── 只有關閉鈕 / 中間隔著文字 / 關閉鈕不在末端  →  不加
├── 兩側分屬不同功能域且需要讓人看出來嗎？        →  可加（須寫明是哪兩個域）
└── 以上皆非                                     →  不加（有框↔無框的視覺差異本身不是加線理由，也不是禁令）

溢出用哪種？
└── 所有群組的低頻操作放進同一個選單，使用者能快速找到目標嗎？
    ├── 能  →  末端溢出（一個，在最右）
    └── 不能（群組多、功能性質差異大、找東西慢）→  群組各自管理溢出
```

---

## 邊界與分權

本 pattern 是組合指南,另有一個 runtime 件 `./toolbar.tsx` `Toolbar`(2026-12-19 BL-633:預設會收合的工具列,收合 / 分隔線 / 工具列鍵盤照本檔第五到七節與 `keyboard-model-canonical.md`「工具列:整條一站 + ← →」,不另訂行為)——元件級邊界（無可見 action 時不渲染空操作列 / loading / disabled 狀態）與 a11y 細節由消費端元件 own：icon-only 必設 `aria-label` + tooltip（見第四節，Button own）；溢出選單的鍵盤 / focus 行為由 `DropdownMenu` own（見第六節）。

## 關聯文件

- `button.spec.md`：Button 元件層的設計原則
- `../../components/DropdownMenu/dropdown-menu.spec.md`：溢出選單浮層行為 SSOT（collision / 捲動 / Esc / 鍵盤）

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `alert.spec.md`
- `app-shell.spec.md`
- `bulk-action-bar.spec.md`
- `button.spec.md`
- `calendar-decision-ledger.spec.md`
- `calendar-parts.spec.md`
- `calendar.spec.md`
- `coachmark.spec.md`
- `columns.spec.md`
- `data-table.spec.md`
- `dialog.spec.md`
- `file-viewer.spec.md`
- `header-canonical.spec.md`
- `horizontal-overflow.spec.md`
- `layoutSpace.spec.md`
- `overlay-surface.spec.md`
- `popover.spec.md`
- `segmented-control.spec.md`
- `separator.spec.md`
- `split-button.spec.md`
- `steps.spec.md`
- `toast.spec.md`
- `truncated-text.spec.md`
