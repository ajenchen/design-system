<!-- Authority/status: governance/planning/registry.json -->
# BL-191 工具列按鈕規則逐條核對(2026-12-04)

待辦 BL-191 的證據住處。`packages/design-system/src/patterns/action-bar/action-bar.spec.md`「同一排的帶字鈕不混框」那一條(2026-12-03 新增)立規時的條件是 user 2026-12-02 的原話「規格要改的話要確保與現行的所有按鈕排列規則都沒有衝突才改」;本檔是改之前把現行按鈕排列規則逐條列出、逐一判定的結果(0.1.0-beta.160 select-calendar 包,commit `c6c8c1f89` 核對、`913a4c382` 補 `button.spec.md` 指向)。表中「檔:行」除另註明者外指 `action-bar.spec.md`,行號以 `913a4c382` 為準。
新規則 = `action-bar.spec.md:210`「同一排的帶字鈕不混框」:同一排**已有**帶框的帶字鈕時,後加的帶字鈕跟著帶框(`tertiary`);純圖示工具鈕維持 `text`;整排帶字鈕都無框時照「常見應用」表 `text`。

| 現行規則 | 檔:行 | 與新規則 | 依據 |
|---|---|---|---|
| 允許 variant | `action-bar.spec.md:119` | 不衝突 | 只列可用的 variant |
| Variant 選擇:有框為主、text 輔助 | `:120` | 不衝突 | 新規則讓帶字鈕在有框的那一排也有框,方向一致 |
| 全局排序 primary > secondary > tertiary > text | `:121` | 不衝突 | 行事曆範例右側〔來源 tertiary〕〔新增 primary〕,primary 在業務層最右;左側 ‹ 今天 › 是導覽零件、不算業務按鈕(`calendar-parts.spec.md:21`「拆零件前的長相」) |
| Size:工具列小尺寸 | `:126` | 不衝突 | 「來源」`size="sm"` |
| 可配置資料操作 未配置 = text / tertiary | `:132` | 不衝突 | 該列已加指向新規則的限定 |
| 已配置 = 維持 variant + pressed | `:133` | 不衝突 | 「來源」是開下拉的鈕、不是切換鈕,不帶 pressed(BL-198) |
| Variant narrow scope:Standalone / labeled | `:146` | 不衝突 | 講的是工具列外;R5 在工具列裡不判 |
| dense data toolbar → text 的理由 | `:149` | 不衝突 | 指 DataTable 篩選 / 排序 / 分組的純圖示觸發;新規則只管帶字、且同一排已有帶框帶字鈕 |
| 三之一 affordance 原則(text 會被讀成標籤) | `:174`–`:188` | 一致 | 新規則的理由就引這一段 |
| 常見應用表 Dropdown trigger 在 Toolbar 內 | `:200` / `:201` / `:202` / `:203` | 不衝突 | `:200` 已限定「同一排的帶字鈕都無框」;`:201` 是新規則那一列;`:202` page header = tertiary;`:203` 已限定 |
| 同一顆鈕搬家可能換 variant | `:207` | 一致 | 判斷依據是脈絡 |
| 成對 ≠ 按鈕群 | `:208` | 無關 | Dialog footer |
| Toolbar 工具按鈕群全程 text | `:209` | 不衝突(必修 4 已限定純圖示) | `c6c8c1f89` |
| 反例 ❌ Toolbar 內純圖示用 tertiary | `:214` | 不衝突 | 已限定純圖示 |
| 不同優先等級可不同 | `:238` | 無關 | |
| 排序範例 | `:410`、`:443`–`:444` | 不衝突 | |
| 決策樹「需要更強可操作性提示 → tertiary」 | `:461` | 不衝突 | |
| Button variant 何時用;「工具列輔助操作…幾乎都用 tertiary」 | `Button/button.spec.md:184`、`:188` | **既有張力,不是新規則造成** | `:188` 泛說工具列輔助操作用 tertiary,與 action-bar `:200`/`:203`「工具列靠脈絡 → text」本來就不同;工具列的 variant owner 是 action-bar。單獨一顆帶字觸發鈕 = text:協調者 2026-12-04 依 `:210` 末句判定(既有立場,不是 user 原話)。`913a4c382` 已在 `:188` 改成指向 action-bar「三之一」(表達統一,畫面不變) |
| 行事曆工具列零件與產品自加按鈕 | `Calendar/calendar-parts.spec.md:23` | 一致 | 已指向新規則;「來源」= tertiary、不帶 pressed |
| R5 工具列外帶字可切換鈕不用 text | `scripts/gates/browser/button-variant-invariant.mjs:6`、`:39` | 不衝突 | 工具列裡 R5 不判 |
| DS 內實際用法:DataTable 篩選 / 排序觸發 | `AppShell/app-shell.stories.tsx` 篩選、排序鈕 | 不衝突 | 純圖示 `variant="text"` + pressed。**附帶發現**:兩處註解寫「tertiary iconOnly」與程式(text)不符,`913a4c382` 改正 |
| DS 內實際用法:DataTable 面板內的鈕 | `DataTable/data-table-sort-manager.tsx:259`、`:268`;`data-table-filter-panel.tsx:473`、`:480` | 無關 | 面板 footer,不是工具列 |
| DS 內實際用法:獨立的下拉觸發鈕 | `DropdownMenu/dropdown-menu.stories.tsx`(10 處)、`dropdown-menu.anatomy.stories.tsx:677`/`:780`/`:816`、`popover.principles.stories.tsx:84`/`:228`、`SelectMenu/select-menu.stories.tsx:135`、`button.principles.stories.tsx:258`–`:259`、`button.stories.tsx:197`–`:198` | 不衝突 | 都是獨立出現的觸發鈕 → tertiary(`:188`「獨立頁面中孤立出現的 dropdown trigger」、`:202`) |
| DS 內實際用法:行事曆「來源」「新增」 | `Calendar/calendar.stories.tsx:932`、`:936` | 一致 | 來源 tertiary(同排已有「今天」tertiary)、新增 primary |

結論:新規則與現行規則沒有新衝突;`button.spec.md:188` 的既有張力是表達層,`913a4c382` 補了指向(`owner-claims` 0、`audit-content-quality --check` 0)。

未核對到的一項:DataTable「分組」觸發鈕在 DS 內的實際用法沒有逐處列出(上表 DS 內實際用法只列篩選 / 排序);規則面由 `:149`「dense data toolbar → text」那一列涵蓋(分組的純圖示觸發)。
