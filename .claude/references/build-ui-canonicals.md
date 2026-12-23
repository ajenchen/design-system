# 建立 UI 前的 DS canonical 對照

要做的東西 → 該用哪個既有元件。`packages/design-system/ds-canonical/rules/ui-development.md`「建立 UI 前必讀」只列最常漏的幾個,完整的在這裡。


## 既有 DS 元件 / primitive 優先消費(完整表)

**超級規則**:**`ls packages/design-system/src/components/` + `ls packages/design-system/src/patterns/` 看一次。任何視覺 / 行為命中既有元件 → 必消費,不 hand-craft raw HTML 繞過**。

- 元件、範例、產品程式、探索稿都適用;元件已有參數能做的事也不自刻(例:Input 載入中用 `loading`)。
- 既有元件缺一點點 → 回那個元件的 spec 補 API,不自刻繞過。
- 下面兩張表都沒命中 → 才可自建,**建完立刻回來加一行**,下一個人才不會再造一次。

### 常見手刻 vs canonical 對照

| 情境 | ❌ anti-pattern(手刻) | ✅ canonical(用 DS) |
|------|---------------------|---------------------|
| Select / 下拉選單 | `<Popover><PopoverContent><button className="flex items-center px-2">...</button></PopoverContent></Popover>` | `<Select options={...} />` or `<DropdownMenu><DropdownMenuItem>` |
| Input 欄位 | `<input className="h-field-sm w-20 pl-3 pr-7 border ..." />` | `<Input size="sm" />` or `<NumberInput />` |
| 列表項目 row(icon + text + action) | `<div className="flex items-center gap-2"><Icon/><span/><Button/></div>` | `<MenuItem>` + slot components(`<ItemIcon>` / `<ItemLabel>` / `<ItemSuffix>`) |
| 資料表格(含 header / sorting / sticky) | `<table><thead>...</thead><tbody>...</tbody></table>` | `<DataTable columns={...} data={...} />` |
| 檔案上傳列表 | `<div>filename</div><ProgressBar /><Paperclip />` | `<FileItem mode="compact" />` or `<FileUpload>` |
| 表單欄位(label + control + error) | `<label>...</label><input/><span className="text-error">...</span>` | `<Field><FieldLabel>...<Input />...<FieldError/>` |
| 表單提交驗證(何時顯錯 / 提交可點性) | 手刻 `useState(showErrors)` + `submitAttempt` 旗標自組顯錯時機 | `useFormValidation`(Field 家族 hook;提交鈕何時可點照 `components/Field/form-validation.spec.md` 情境表(新建 / 更新 / 需要填的欄位只有一個;新建表單又只有一個要填時,照「只有一個」那一列),點擊時 validate 顯錯;搭 `<FieldError>`)|
| 全頁 / 區域 loading | `<div className="absolute inset-0 flex center"><Spinner /></div>` | `<Skeleton>`,或具 accessible name 的 `role="status"` wrapper 包 `<CircularProgress>`。只有轉圈時不放進 `<Empty>`;有一句話說明在載入什麼(例「正在載入訂單…」)才可以(`components/Empty/empty.spec.md`「禁止事項」) |
| 確認對話框 | raw `<div className="fixed inset-0 bg-black/50">...<button>OK</button>` | `<Dialog>` + `<DialogHeader>` etc |
| 分隔線 | `<hr className="..." />` or `<div className="h-px bg-..."/>` | 使用端自己決定這裡要分隔 → `<Separator />`;元件固定結構或自動分組的線 → 那個元件自己的 CSS border(`components/Separator/separator.spec.md`「何時用 / 何時不用（判斷法）」) |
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

**範例也是程式**:範例說它在示範 DataTable / Menu,就要 render 真的那個元件,不可用 raw `<table>` / `<button>` 假裝,否則使用端會照抄錯的做法。`check_story_invariants.sh` R1 寫入時擋;教學真的需要 raw primitive → `// @anatomy-exempt: <reason>`(檔首)/ `// @anatomy-exempt-next`(下一行)。

## Layout primitive 特別子集(建立 pattern-level 新元件前 mechanical 掃)

跨元件共用的視覺結構。新元件的結構命中任一列 → **必消費該 primitive**;自己重寫一套,之後改一邊、另一邊就失效。

| 視覺 pattern | 既有 primitive | 典型觸發情境 |
|------|---------|---------|
| 單列 row:prefix(icon/avatar) + content + suffix(action) | `patterns/element-anatomy/item-anatomy.*` — `<MenuItem>` canonical + slot components | 任何「列表項目」元件(Menu/Tree/Sidebar/TableRow/StepItem/FileItem...) |
| 浮層容器的 Header + Body + Footer(border-b/t + padding token) | `patterns/overlay-surface/` — `SurfaceHeader/Body/Footer` | Dialog / Popover / Drawer / Sheet / 任何 elevation-200 浮層的結構化 sub-components |
| **固定高度 chrome header(toolbar / page top bar / panel 標題列,border-b + px-loose + 高度 token)** | `patterns/header-canonical/` — `<ChromeHeader>`(`tabsSlot` / `leadingRail`;沒有密度參數,跟著所在那一塊走;要固定密度就設在那一塊的最外層,標題列和內容一起變,見 `tokens/density/density.spec.md`「Canonical 情境 3 — 局部覆蓋」)+ `header-canonical.spec.md` 設計契約 + `Patterns/Header Anatomy` story | Sidebar header / FileViewer Toolbar+InfoPanel / AppShell `header` slot / 未來 Drawer top bar |
| **垂直居中 icon + title + description(+ action)** | `components/Empty/` — `<Empty>` 元件 | **「告訴使用者狀態」的 surface**:空資料 / 拖放邀請(FileUpload)/ 首次引導 / 無權限。載入中照上表「全頁 / 區域 loading」那一列(只有轉圈時不用它);容器裡載入失敗也不用它,用 `Alert` + 重試(`empty.spec.md`「何時不用」);整頁載入失敗的版面還沒有定(`empty.spec.md`「500(載入失敗)的版面尚未定」),記成規格缺口並問 user |
| 橫向操作按鈕列（gap-2 分組）| `patterns/action-bar/` | Toolbar、page header actions、form footer buttons |
| 水平溢出處理(捲動/收合,**隱藏捲軸+ fade-mask** UX)| `patterns/horizontal-overflow/` | Tabs / ChipGroup / 未來 Steps 的溢出(刻意隱藏 scrollbar) |
| **跨 OS 一致 overlay 捲軸(顯示捲軸但不吃寬度)** | `components/ScrollArea/` | 寬內容水平捲動(DataTable 例外,見下方「overflow 使用三規則」第 1 條)/ Sheet / Dialog body / Sidebar 長 nav 等需要使用者知道有捲軸又要跨 OS 視覺一致 |
| **固定長寬比容器(防 CLS 坍塌,多張圖統一 ratio)** | `components/AspectRatio/` | Coachmark media / Carousel item image / Card thumbnail / Chart container(override default 16:9) |
| Field wrapper（border + padding + startIcon + endAction 結構) | `components/Field/field-wrapper.tsx` + `field-controls.spec.md` | 所有單行可編輯欄位元件 |

要找現有程式裡的手刻 → `packages/design-system/ds-canonical/skills/design-system-audit/references/audit-prompts.md`「L1. Stories / consumer code 手刻繞 DS canonical(視覺對齊盲點的可機械化前哨)」;API 用對、畫面仍跑掉 → `/visual-audit`。

## overflow 使用三規則(避免跨 OS 跑版)

1. Design-system 元件 `.tsx` 內**禁止** raw `overflow-auto / overflow-scroll / overflow-{x,y}-{auto,scroll}`(hook `lib/_token_hygiene.sh` Check 5 守衛)。規格明文的例外:`SurfaceBody`(`overlay-surface.spec.md`)、AppShell 的 Main 與整個版面的水平捲動(`app-shell.spec.md`「Scroll ownership」)、DataTable 自己的捲動盒(結構只看 `data-table.spec.md`「捲軸(pinned header / column + scroll canonical)」),該行標 `@native-overflow-ok:<理由>`
2. 需捲軸且跨 OS 一致 → 用 `ScrollArea`
3. 刻意隱藏捲軸 + fade-mask → 用 `horizontal-overflow` pattern
