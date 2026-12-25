# resize-handle.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/resize-handle/resize-handle.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 抽成共用元件的經過與四個施工階段(2026-05-21 → 2026-10-14)

規則留在 `resize-handle.spec.md`「誰在用(原施工順序)」。

- DataTable column resize(✅ 2026-09-02 migrate,原自畫 span 刪除)
- AgentPanel 面板寬(✅ 2026-09-02;左緣 `position="start"`;並排與浮層都可拖,範圍由 AppShell「版面規則」給)

`DataTable column resize`(已 ship 2026-05-06)與側欄 / 右側面板拖寬若各自手刻命中區尺寸、cursor、line 視覺,跨元件視覺漂移 = 用戶感受不一致。對齊 mindset #2「優先消費既有」+ M17「同概念出現 3 處 = 必抽 primitive」+ user 2026-05-21 原話「style 難道不用跟 data table column resize 維持 ssot」(問句;commit `197401cc` 首版resize-handle.spec.md逐字記載,2026-11-06 一度被改寫成轉述,2026-12-06 knowledge-prune 還原)。

| Phase | Scope | Status |
|---|---|---|
| **Phase 1** | Ship primitive `<ResizeHandle>` + spec.md | ✅ 2026-05-21 |
| Phase 2 | DataTable column resize 消費本 primitive(value-driven,`data-table.tsx` 欄寬把手 = 同一顆元件,不再經 TanStack `getResizeHandler`) | ✅ 2026-09-02 |
| Phase 3 | AppShell Menu(Sidebar)拖寬,含 Menu 浮層(consume primitive) | 已拍板(user 2026-10-14 規格 U:4),✅ 已上線 |
| Phase 4 | AppShell Right panel 拖寬 + AI agent 浮層可拖(consume primitive) | 已拍板(user 2026-10-14 規格 U:4),✅ 已上線 |

Phase 3-4 原訂「需獨立 RFC + user 拍板」(2026-05-21 AI 提的施工順序,user 以「都照你建議做」整包採納,commit `197401cc`;同日 user 要求 drag resize 要有最小寬度,commit `e58576a6`)。**拍板 = user 2026-10-14 規格 U:4「除 Main 外，皆為可開關、可拖曳調寬的面板」**;原句的「+ localStorage 持久化」不沿用 —— 寬度跨重新整理由產品自存、DS 不存(「版面規則」§7)。Phase 1-2 已 ship,本 spec 鎖住視覺 canonical 與 splitter 語意。

## 命中區外側 3px、滑過跳兩階、靜止線歸屬的補寫經過

規則留在 `resize-handle.spec.md`「視覺 canonical(對齊 DataTable v11)」。

- **命中區**:7px 寬(horizontal)/ 高(vertical),`-3px` outward offset 跨 boundary 抓得到。**外側 3px 必須真的抓得到**(2026-09-10):primitive 給命中區 `z-index: 1`,否則 DOM 順序在後的 positioned 鄰居會蓋住它;消費端的容器不得用 `overflow: hidden` 裁到它(要抑制 flex `min-width: auto` 時改 `min-w-0`)。面板 / 捲動容器的邊界把它裁掉是預期例外(AG Grid 同);宿主自己的捲軸浮出時,內側那段也讓給捲軸 —— 捲軸滑塊本身就是拖曳把手,外擴不得蓋住它(`ds-canonical/references/hit-area-canonical.md`「例外的四個條件」第 4 條與「不得蓋住別人的把手」),所以捲軸出現的那段把手只剩外側 3px,捲軸收起或沒有捲軸的高度照舊 7px(AppShell 側欄:SidebarContent 的直捲軸疊在把手之上,閘 `scripts/gates/browser/sidebar-handle-scrollbar-hit-invariant.mjs`)。世界級:AG Grid `.ag-header-cell-resize{position:absolute;z-index:2;width:8px;right:-3px}`(https://unpkg.com/ag-grid-community/styles/ag-grid.css)、MUI X `columnSeparator` `position:'absolute', zIndex:30, right:-5`、目標寬 10(https://github.com/mui/mui-x/blob/master/packages/x-data-grid/src/components/containers/GridRootStyles.ts)、VS Code `.monaco-sash{position:absolute;z-index:35}`(https://github.com/microsoft/vscode/blob/main/src/vs/base/browser/ui/sash/sash.css)。閘:`scripts/gates/browser/data-table-pinned-resize-invariant.mjs` R3(欄界兩側各 2px 都要命中把手;`--selftest` 注入 overflow:hidden / z-index:auto 必紅);AgentPanel 左緣把手同款,`scripts/gates/browser/app-shell-layout-invariant.mjs` S11「把手外側命中」(閘的舊住處 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段;面板根節點 2026-09-29 由 `overflow-hidden` 改 `overflow-y-clip` + `min-w-0`,外側 2px 必命中;對照組注入 overflow:hidden 必紅)。
  - **hover**:`bg-[var(--border-hover)]`(via `group/resize` selector)。**為什麼靜止 `--divider`(neutral-4)滑過跳到 `--border-hover`(neutral-6)而不是下一階**(2026-09-27 補寫;待辦總帳 A8,2026-09-25 R17 篩為「保留、規格補理由」,**AI 推導、未逐題經 user 拍板**):把手線是 `ds-canonical/references/hit-area-canonical.md`「唯一例外」那種**先天只有 1px 寬的線**,滑過只走一階(neutral-4 → 5)在 1px 上幾乎看不出來,回饋等於沒有;世界級同樣直接跳到強調色 —— MUI X 欄分隔線滑過與拖拉中都直接換成 `vars.colors.foreground.accent`(一手:[`GridRootStyles.ts`](https://github.com/mui/mui-x/blob/master/packages/x-data-grid/src/components/containers/GridRootStyles.ts) `columnSeparator` 的 `'&:hover': { color: vars.colors.foreground.accent }` 與 `columnSeparator--resizing` 同值,2026-09-27 讀 master;待辦總帳記的 `:482-485` 是較早版本的行號)、AG Grid 拖拉中 1px 主色(下方「世界級對照細節」表)。本 DS 的折衷:滑過跳到 `--border-hover`(消費 Field 邊框滑過那一階,不自創值)、拖拉中才用主色。`scripts/data/hover-own-pair-baseline.json` 兩筆 resize-handle 命中因此登記為 `documented`(理由住這一條),`scripts/gates/browser/data-table-pinned-resize-invariant.mjs` R4 量的懸停值 = `--border-hover` 維持不變。
  - **idle 線的歸屬**(2026-09-10,user 抓到釘選欄位 resize 時分隔線沒有變藍):`showLine=false` 只把 **idle** 線交給消費端(DataTable 面板邊界欄由凍結邊界線 `dtPanelBoundaryRight::after` 畫、表格外框欄由外框畫),**hover 與拖拉的狀態色仍由本元件畫**,畫在同一個像素上 —— 左釘選面板的邊界線在面板最後一個像素、與把手線同位,狀態色剛好蓋在它上面;右釘選面板的邊界線與外框在鄰面板 / 外框那一像素,把手線只能畫在自己面板內側相鄰的一像素(面板 `overflow` 裁切,越界不可見),拖拉中看起來是「主色線緊貼灰線」(2026-09-10 前的舊行為 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。閘:`scripts/gates/browser/data-table-pinned-resize-invariant.mjs` R4(釘選邊界欄拖拉中把手線 = primary、放開後回透明)。

## 世界級對照表的舊版(各家數字與上面的一手來源不一致,2026-12 更正)

規則留在 `resize-handle.spec.md`「世界級對照細節」。

| DS / Library | 命中區 | Line | Cursor | a11y |
|---|---|---|---|---|
| **AG Grid** | 7-8px | 1px primary on drag | col-resize | role="separator" |
| **Material X-DataGrid** | column-separator(resize 命中區)~8px | 1px hairline(`MuiDataGrid-iconSeparator` 是純裝飾分隔 icon,非命中區也非 a11y 來源)| col-resize | aria-label "Resize column" | <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->
| **Notion(column / sidebar)** | ~6-8px | 1px line | col-resize | (DOM-only,無 role)|
| **VS Code** | 8px(activity bar)| bg highlight on drag | col-resize | aria-label "Resize" |
| **Figma** | 8px | 1px line | col-resize | role separator |
