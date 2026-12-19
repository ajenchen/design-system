# 建立 UI 前的 DS canonical 對照(historical provenance:從 provider-specific generated adapter CLAUDE.md 拆出)

本檔是 canonical `packages/design-system/ds-canonical/rules/ui-development.md`「建立 UI 前必讀」的**完整對照表**。Rule 主章只留「超級規則 + 自我檢查腳本」,遇到具體情境要查對照時讀本檔。

---

## 既有 DS 元件 / primitive 優先消費(完整表)

**超級規則**:**`ls packages/design-system/src/components/` + `ls packages/design-system/src/patterns/` 看一次。任何視覺 / 行為命中既有元件 → 必消費,不 hand-craft raw HTML 繞過**。

### 常見手刻 vs canonical 對照

| 情境 | ❌ anti-pattern(手刻) | ✅ canonical(用 DS) |
|------|---------------------|---------------------|
| Select / 下拉選單 | `<Popover><PopoverContent><button className="flex items-center px-2">...</button></PopoverContent></Popover>` | `<Select options={...} />` or `<DropdownMenu><DropdownMenuItem>` |
| Input 欄位 | `<input className="h-field-sm w-20 pl-3 pr-7 border ..." />` | `<Input size="sm" />` or `<NumberInput />` |
| 列表項目 row(icon + text + action) | `<div className="flex items-center gap-2"><Icon/><span/><Button/></div>` | `<MenuItem>` + slot components(`<ItemIcon>` / `<ItemLabel>` / `<ItemSuffix>`) |
| 資料表格(含 header / sorting / sticky) | `<table><thead>...</thead><tbody>...</tbody></table>` | `<DataTable columns={...} data={...} />` |
| 檔案上傳列表 | `<div>filename</div><ProgressBar /><Paperclip />` | `<FileItem mode="compact" />` or `<FileUpload>` |
| 表單欄位(label + control + error) | `<label>...</label><input/><span className="text-error">...</span>` | `<Field><FieldLabel>...<Input />...<FieldError/>` |
| 表單提交驗證(何時顯錯 / 提交可點性) | 手刻 `useState(showErrors)` + `submitAttempt` 旗標自組顯錯時機 | `useFormValidation`(Field 家族 hook;提交鈕何時可點照 `components/Field/form-validation.spec.md` 情境表(新建 / 更新 / 只有一個必填欄,後者優先於新建),點擊時 validate 顯錯;搭 `<FieldError>`)|
| 全頁 / 區域 loading | `<div className="absolute inset-0 flex center"><Spinner /></div>` | `<Skeleton>`,或具 accessible name 的 `role="status"` wrapper 包 `<CircularProgress>`(`components/Empty/empty.spec.md`「禁止事項」:Empty 不當 spinner-only loading host) |
| 確認對話框 | raw `<div className="fixed inset-0 bg-black/50">...<button>OK</button>` | `<Dialog>` + `<DialogHeader>` etc |
| 分隔線 | `<hr className="..." />` or `<div className="h-px bg-..."/>` | `<Separator />`(必要時)or CSS border(見 separator.spec) |
| 標籤分類 / 狀態 chip | `<span className="inline-flex px-2 py-0.5 bg-... rounded">...</span>` | `<Tag color="..." />` or `<Badge />` |
| 使用者頭像 | `<img className="w-8 h-8 rounded-full" />` | `<Avatar>` |
| 浮層(彈出資訊) | `<div className="absolute bg-white shadow p-3">...</div>` | `<Popover>` / `<HoverCard>` / `<Tooltip>`(視語義選) |
| 浮層 media + title + description + actions | 自組 `<div>` 結構 | `<Coachmark>` 或 `<Dialog>`(視是否阻斷) |
| 固定高度 chrome header(toolbar / page top bar / panel 標題列)| 自組 `<div className="flex h-12 items-center border-b px-4">...</div>` | `<ChromeHeader>`(消費 header-canonical;或在 `<AppShell header={...}>` slot 傳它)|
| 一列操作按鈕(富文字工具列、標題列右側操作、看板 / 表格上方的工具鈕) | `<div role="toolbar">{tools.map((t) => <Button/>)}</div>`(每顆一個 Tab 停點、宣告了工具列卻沒有方向鍵)/ 自己接 `useOverflowCollapse` 逐顆登記、自畫收合鈕與選單 | `<Toolbar aria-label>` + `<ToolbarGroup>` + `<ToolbarItem priority menuItem>`(`patterns/action-bar/toolbar.tsx`,2026-12-19 BL-633:放不下自動收合、群組分隔線、整條一站 + ← →;規則 `patterns/action-bar/action-bar.spec.md` 第五到七節)|

### Native table 語意分類：app data grid vs rich-text document

`<table>` 在產品 UI 預設視為資料表格，必消費 `DataTable`。唯一不同類別是 WYSIWYG／rich-text 文件內容中的 document table：它是使用者可編輯、可序列化的 HTML 文件節點，不是 app data grid，因此不能替換成 React `DataTable`。

此類別不是靠檔名、component 名或註解豁免；同一完整檔案必同時有下列可機械驗證證據，缺一仍按 raw data table 阻擋：

1. 明確的 `contentEditable` 文件 host。
2. sanitizer 使用封閉 tag allowlist，且逐一允許 `TABLE / THEAD / TBODY / TR / TH / TD`。
3. sanitizer 實際以 allowlist 驗 tag，並移除輸入 attributes（URL／style 等可再採更窄 allowlist）。
4. `editor.innerHTML` 先通過 sanitizer，再把 sanitized value 交給 `onChange`／serializer；不可直接持久化 raw `innerHTML`。

一般 JSX `<table>`、只有 `contentEditable`、只有名為 `sanitize*` 的 passthrough、缺 table-family allowlist，或未在輸出前 sanitize，全部仍是 violation。機械閘 SSOT：`check_consumer_app_invariants.sh` Pattern 10。

**Story 特別提醒**:**stories 也是 code**。如果 story 在 label / comment 說「DataTable cell 用法」「Table 配額」「Menu 選單」等,**要 render 真的該元件 demo,不可用 raw `<table>` / raw `<button>` 假裝**。否則 story 教壞 consumer、自己也在破壞 DS 訓練資料。

`check_story_invariants.sh` hook(R1 anatomy,原 `check_story_anatomy.sh` folded 折入)會在 Write/Edit 階段攔下這類手刻;allowlist `// @anatomy-exempt: <reason>`(檔首)/ `// @anatomy-exempt-next`(下一行)可豁免教學用 raw primitive。

---

## Layout primitive 特別子集(建立 pattern-level 新元件前 mechanical 掃)

以下是 **pattern-level** primitives(跨元件共用的視覺結構),建立新元件前必查。若新元件的視覺結構命中任一 row 的 pattern → **必消費該 primitive**,不自己重寫一套。漏掉 = 雙邊漂移 bug(改一邊另一邊失效)。

| 視覺 pattern | 既有 primitive | 典型觸發情境 |
|------|---------|---------|
| 單列 row:prefix(icon/avatar) + content + suffix(action) | `patterns/element-anatomy/item-anatomy.*` — `<MenuItem>` canonical + slot components | 任何「列表項目」元件(Menu/Tree/Sidebar/TableRow/StepItem/FileItem...) |
| 浮層容器的 Header + Body + Footer(border-b/t + padding token) | `patterns/overlay-surface/` — `SurfaceHeader/Body/Footer` | Dialog / Popover / Drawer / Sheet / 任何 elevation-200 浮層的結構化 sub-components |
| **固定高度 chrome header(toolbar / page top bar / panel 標題列,border-b + px-loose + 高度 token)** | `patterns/header-canonical/` — `<ChromeHeader>`(`tabsSlot` / `leadingRail`;沒有密度參數,要鎖密度鎖整塊)+ `header-canonical.spec.md` 設計契約 + `Patterns/Header Anatomy` story | Sidebar header / FileViewer Toolbar+InfoPanel / AppShell `header` slot / 未來 Drawer top bar |
| **垂直居中 icon + title + description(+ action)** | `components/Empty/` — `<Empty>` 元件 | **「告訴使用者狀態」的 surface**:空資料 / 拖放邀請(FileUpload)/ 錯誤 / 首次引導 / 無權限 / 載入佔位(非 Skeleton)|
| 橫向操作按鈕列（gap-2 分組）| `patterns/action-bar/` | Toolbar、page header actions、form footer buttons |
| 水平溢出處理(捲動/收合,**隱藏捲軸+ fade-mask** UX)| `patterns/horizontal-overflow/` | Tabs / ChipGroup / 未來 Steps 的溢出(刻意隱藏 scrollbar) |
| **跨 OS 一致 overlay 捲軸(顯示捲軸但不吃寬度)** | `components/ScrollArea/` | 寬內容水平捲動(DataTable 中央捲動區例外,走原生捲軸,見下方第 1 條)/ Sheet / Dialog body / Sidebar 長 nav 等需要使用者知道有捲軸又要跨 OS 視覺一致 |
| **固定長寬比容器(防 CLS 坍塌,多張圖統一 ratio)** | `components/AspectRatio/` | Coachmark media / Carousel item image / Card thumbnail / Chart container(override default 16:9) |
| Field wrapper（border + padding + startIcon + endAction 結構) | `components/Field/field-wrapper.tsx` + `field-controls.spec.md` | 所有單行可編輯欄位元件 |

### 自我檢查腳本(`rules/ui-development.md`「建立 UI 前必讀」保留這節的精簡版,完整對照在本檔上表)

- 新元件有 icon+text 垂直堆疊? → 用 `<Empty>`,不自己畫 icon + title + desc
- 新元件有橫向 row 結構(prefix/content/suffix)? → 用 `element-anatomy/item-anatomy` 的 `<MenuItem>` + slot components(`<ItemIcon>` / `<ItemAvatar>` / `<ItemLabel>` / `<ItemSuffix>` / `<ItemInlineAction>`)
- 新元件是浮層 + 有 header/body/footer? → 用 `overlay-surface`
- 新元件是 **固定高度 chrome header(toolbar / page top bar / panel 標題列)**? → 用 `header-canonical` 的 `<ChromeHeader>`(border/padding/高度/tabs/dismiss 全契約;或在 `<AppShell header={...}>` slot 傳 `<ChromeHeader>`),**先讀 `header-canonical.spec.md` + `Patterns/Header Anatomy` story**,不自刻 `<div className="flex h-12 items-center border-b px-4">`
- 新元件內容**可能溢出容器且需要使用者捲動**? → 用 `ScrollArea`(跨 OS 一致 overlay 捲軸);若是刻意隱藏捲軸 + fade-mask → 用 `horizontal-overflow` pattern
- 新元件有**圖像 / media 容器需要鎖定長寬比**(防 CLS、統一多張圖比例)? → 用 `AspectRatio` primitive,不硬寫 `aspect-video` / `aspect-square` class
- 以上都沒命中 → 才可自建,但 **建完要立刻回來加行**(防下一個人又重造輪子)
- **本規則同樣適用 story / consumer / exploration code**:不 hand-craft 已有 prop 能做的事(如 Input loading 走 `loading` prop 不自刻 `<div className="relative"><input/><div className="absolute">` / 全頁 loading 走 `<Skeleton>` 或 `role="status"` 包 `<CircularProgress>` 不自刻 `absolute inset-0`)。遇缺口**回元件 spec 擴 API**,不自刻繞過 — hand-craft 視覺對齊 bug 上游

具體 anti-pattern signals → `design-system-audit/references/audit-prompts.md`「L1. Stories / consumer code 手刻繞 DS canonical(視覺對齊盲點的可機械化前哨)」+ Dim 71 consumer 手刻(Pattern 10);pixel-level 視覺 regression(API 用對但視覺仍跑掉)→ `/visual-audit`(D5)抓。

---

## overflow 使用三規則(避免跨 OS 跑版)

1. Design-system 元件 `.tsx` 內**禁止** raw `overflow-auto / overflow-scroll / overflow-{x,y}-{auto,scroll}`(hook `lib/_token_hygiene.sh` Check 5 守衛)。唯一規格明文例外:DataTable 中央捲動區走 native `overflow-x-auto` + JS scrollLeft 同步(`components/ScrollArea/scroll-area.spec.md`「何時用」、`data-table.spec.md`「捲軸(pinned header / column + scroll canonical)」),該行標 `@native-overflow-ok:<理由>`
2. 需捲軸且跨 OS 一致 → 用 `ScrollArea`
3. 刻意隱藏捲軸 + fade-mask → 用 `horizontal-overflow` pattern
4. ~~例外:`overlay-surface` spec 明文允許 Dialog body `flex-1 overflow-y-auto`~~ —— **2026-09-11 撤回:這條例外從來不存在**。被引的 `overlay-surface.spec.md`「規則」段原文寫的是**禁止**(逐字:「Dialog / Sheet 的 body 會 viewport-fill + 長內容需捲動時,**必須用 `<ScrollArea>` wrap**,禁止自寫 overflow-y-auto / overflow-auto」),實作也確實是 ScrollArea(`dialog.tsx` 的 DialogBody)。
