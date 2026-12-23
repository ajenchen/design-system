---
internal: true
# 同 overlay-surface.spec.md:DS-internal pattern 的分節,不是另一個 pattern;sub-spec 不另立 family(Dim 16 豁免)
---

<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline; 本檔未附出處清單。(2026-09-27 自 overlay-surface.spec.md 抽出,標記沿用) -->

# Overlay chrome 分級尺寸設計原則(overlay-surface 的分節;獨立 SSOT)

> **本 spec 是 overlay chrome 分級尺寸的獨立 SSOT**:標題字級、標題列高度、每種浮層的欄位與按鈕尺寸、× 的縮位。SurfaceHeader / SurfaceBody / SurfaceFooter 結構、List-as-region、footer 對齊、Viewport-aware scroll chain、A11y 住 `./overlay-surface.spec.md`;程式碼對應 `overlay-surface.tsx`(`CHROME_UNBOUNDED_SLOT` / `COMPACT_HEADER_SLOT` / `EDITABLE_TITLE_HEADER_SLOT`)與 `../../components/Button/button.tsx`(`data-unbounded`)。搬出的經過(舊寫法、更正、震盪歷史)逐字住 `governance/archive/2026-12-23-spec-moved/overlay-chrome-sizing.md`。
>
> **Layout Family**:同 `overlay-surface.spec.md`(非 Family 1–4 — structural container primitive 的分區尺寸);本檔不另立 family。

## Overlay title typography canonical(modal vs non-modal 分級,2026-04-22)

Overlay family 的 header title typography 依「modal vs non-modal」分級,**跟 chrome padding / dismiss behavior 同 rationale(modal 重量級 vs non-modal 輕量)**:

| 家族 | Title typography | 套用元件 |
|------|------------------|---------|
| **Modal**(阻斷互動)| `text-body-lg font-medium truncate`(**16px**)| `Dialog` / `Sheet` |
| **Non-modal**(可忽略)| `text-body font-medium truncate`(**14px**)| `Popover` / `Coachmark` |

**Rationale**:
- **Modal**:title 是決策 anchor,user 必須 process → 需視覺重量(16px + 重字重)
- **Non-modal**:title 是輔助標籤,user 可忽略 → 輕量字級(14px)不搶 body content

這是我們的做法,理由就是上面兩條(別家的標題字級沒有一手來源可引,不拿來當依據)。

**跟「版面間距鎖 md」同源**:Popover / Coachmark 的「輕量」是三件一起 —— 版面間距(layout-space)鎖 md(控制項大小不鎖、跟觸發點那一區,`tokens/density/density.spec.md`「浮層跟觸發點」)、× 的 layout 佔位縮得更小(21)、**title 小一級**。

**禁止**:consumer 自刻 `<h2 className="text-body-lg">` 繞 `PopoverTitle` — 若需要大 title 代表該用 Dialog 而非 Popover(選錯元件)。

**分級的主人是上表**;元件規格只寫自己套哪一檔(`components/Popover/popover.spec.md`「Title typography canonical」、`components/Dialog/dialog.spec.md`「Title」)。

---

## 為什麼 SurfaceHeader 是 padding-based(而非 fixed-h)(2026-04-22 設計原則)

**SurfaceHeader 永遠 padding-based**(`py-tight`,不鎖固定高度)。Header 高度 = `max(title line-height, button slot)+ 2×py`,**slot 設計為 ≤ title line-height** 讓 title 主導 → header 高度 = title 決定(怎麼縮見下方「Chrome dismiss size canonical」)。SurfaceFooter **不**套 unbounded slot trick(僅 padding + `border-t`,慣例放 bounded action buttons)。兩種寫法各是一種**語義宣告**:

**Padding-based 宣告**:「本 chrome **可以成長** — 可附小標 / 說明」(標題本身單行截斷;結構住 `./overlay-surface.spec.md`「SurfaceHeader」標題區)。適用 overlay family(Dialog / Sheet / Popover / Coachmark),標題上方可能有小標(例:決策卡步數「1 / 3」),下方可能有一句說明(例:「#PROJ-1234 · 指派給陳大明」)。

**Fixed-height 宣告**:「本 chrome **永遠單行固定結構** — 不會長高」。適用 chrome 類如 Sidebar / FileViewer toolbar / app top bar,這些 chrome 的內容是 logo / icons / 短固定 label,不會 grow。

**單行 content 時 Dialog / Sheet 與 fixed-height chrome 都是 48/56(Popover / Coachmark 標題小一級,45),但宣告不同**:
- 若 Dialog 用 fixed-h,附小標 / 說明時會被剪掉 → 違反 modal 作為「完整決策 context」的職責
- 若 Sidebar 用 padding-based,chrome 可能在長 label 時變動 → 違反 sidebar chrome「剛性佈局」的職責

**怎麼選**:這個 chrome 會附小標 / 說明 → padding-based(SurfaceHeader 或自刻 py-tight);不會 → fixed-h(`h-[var(--chrome-header-height)]`)。

**完整 canonical**:`../header-canonical/header-canonical.spec.md`「Chrome header 選型 canonical」節(含「2 種 pattern 對照」)

---

## Size canonical(per-overlay default size SSOT,2026-05-04)

> **背景**:Popover / HoverCard 是「輕量浮層」,Dialog / Sheet 是「heavy commitment chrome」,body 與 footer 的欄位、按鈕預設尺寸跟這個分化走。這一節只定「哪一檔」;那一檔實際多高跟觸發點那一區的密度(`tokens/density/density.spec.md` 情境 1 表;Popover 版面間距鎖 md、HoverCard 不鎖)。

| Overlay | Header chrome | Body field controls | Body inline action(drag handle / trash / +CTA)| Footer action Buttons |
|--|--|--|--|--|
| **Popover** | unbounded sm → 21 slot(輕)| **sm**(輕量 dense info)| inline-action sm/md = **16+18** | **sm** |
| **HoverCard** | 不適用:HoverCard 沒有標頭零件(卡片內容裡前綴配名字、說明的那一列照 `../element-anatomy/item-anatomy.spec.md` 的 24px 閾值，前綴比兩行字高時照同檔「前綴比兩行字高:字對前綴置中」)| **sm** | 同 | **sm** |
| **Dialog** | unbounded sm → 24 slot | **md** | inline-action sm/md = 16+18 | **md** |
| **Sheet** | (同 Dialog)| **md** | 同 | **md** |
| **BulkActionBar** | N/A | N/A | N/A | **md**(default footer placement);未來 top-toolbar variant → sm |

**緊接表格上方的搜尋列 / 工具列**(2026-11-27,workspace H38):照工具列用 **sm**(`../action-bar/action-bar.spec.md`「Size」那列「Toolbar 用小尺寸維持緊湊」),在 Dialog / Sheet 主體裡也是 —— 它是表格的工具列,不算上表的 body field controls。距離見 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題塊」。出處:user 2026-11-27 問「那表格上方或是其上方標題附近的操作是否預設和建議使用 sm 以下的元件？」(問句,節錄;AI 對過既有條文答合理),之後回「我覺得可以照你目前建議的定義」(逐字節錄)。

**核心 invariant**:overlay surface 內 **body field controls + footer Buttons 同一 size**(per-surface 一致)。違反 = 視覺重量割裂。

**為什麼不混用**(我們的做法):Popover 的 chrome 短、title 小、版面間距鎖 md,整體已是輕量浮層;body 若用 md(標準密度 32 / 寬鬆密度 36 高)配 footer sm(28 / 32 高),同一個浮層就有兩種視覺重量 → **全 sm**。Dialog 的 body 往往 form-heavy,md(標準密度 32 / 寬鬆密度 36)就是 Field family default(`--field-height-md` SSOT),footer 同 md 才配得上 modal 結論性 → **全 md**。

**沒寫 size 時由區域給(2026-12-18;2026-12-20 加 HoverCard 內容與標頭)**:下表每一種區域裡**沒寫 `size`** 的欄位(`<Field>`)、欄位控件與按鈕自動是該區域的預設尺寸(高度照樣跟觸發點那一區的密度:sm 標準 28、寬鬆 32);**明寫的 `size`(寫在 Field 或控件上)永遠優先** —— 要例外就明寫。

- **整欄要例外就寫在 Field 上**(`<Field orientation="horizontal" size="md">`,標籤列與控件一起 md):寫在控件上的 `size` 只管那個控件,水平排的標籤列高跟 Field 的尺寸(Field 沒寫 = 區域給的那一檔)—— 區域裡只在控件寫 `size="md"`,標籤列是 sm(28)、輸入框是 md(32),兩者中線差 2px(2026-12-20 BL-684)。
- **區域清單只住這張表**:其他規格、程式註解與閘的說明指向本段,不複述清單(每加一個區域只改這裡)。

| 區域 | 沒寫 size 時 | 依據 | 程式 |
|--|--|--|--|
| `PopoverBody` / `PopoverFooter` | **sm** | 上表 Popover 列 body / footer | `../../components/Popover/popover.tsx` `POPOVER_REGION_SIZE` |
| HoverCard 內容(`HoverCardContent` 裡的整張卡,含 ProfileCard 的動作位;2026-12-20 BL-688)| **sm** | 上表 HoverCard 列 body / footer | `../../components/HoverCard/hover-card.tsx` `HOVER_CARD_REGION_SIZE` |
| 標頭(`ChromeHeader` / `SurfaceHeader`,經它們畫的各種 *Header 的標題欄、動作位、左軌與分頁列;2026-12-20 BL-689)| **sm** | `../header-canonical/header-canonical.spec.md`「4. Dismiss icon button」header 內 field-height 控件一律 sm | `../header-canonical/chrome-header.tsx` `HeaderSizeRegion` |

- **機制只有一份**:`../../components/Field/field-context.ts` 的 `FieldSurfaceSizeContext`(表格格子 `cell` 之外多一種 `region`);上表每一種區域各包一層 `FieldSurfaceSizeProvider kind="region"`。沒寫 size 的 `<Field>` 收它當自己的尺寸,標籤列、控件列、控件一起跟(順序 → `../../components/Field/field.spec.md`「Control 偏好尺寸」);不在 Field 裡的控件與按鈕在控件自己的預設之前收它(順序 → `../../components/Field/field-controls.spec.md`「Field context cascade」表 size 列)。
- **只到這一層**:從區域裡打開的另一層浮層(Select / DatePicker 的面板、DropdownMenu、Dialog、Sheet、FileViewer、另一個 Popover)不繼承 —— 各浮層內容的根掛 `FieldSurfaceSizeBoundary`,用各自在本表的規格;HoverCard 內容的根本身就是區域(最近一層勝),外面的區域到不了卡片裡。
- **表格格子也照最近一層勝**:區域裡的 DataTable,格子裡的控件照格子;反過來,從格子裡打開的懸浮卡片,卡片裡沒寫 size 的控件 = 卡片的 sm。
- **內文與標題列各是各的**:`PopoverBody` 的區域不到標題列;標題列是標頭區域(同為 sm),× 照下方「Chrome dismiss size canonical」與 `overlay-surface.spec.md`「SurfaceHeader」。
- **Tabs 不讀區域**(自己的 `size`;標頭裡的例外照 `../header-canonical/header-canonical.spec.md`「4. Dismiss icon button」)。
- **其他列不用**:Dialog / Sheet 的 body / footer md 就是 Field 家族沒寫 size 時的預設,不另給(它們的標題列是上表的標頭區域)。
- **為什麼要機制、不靠使用端記得寫**:2026-12-18 產品回報四處 Popover 表單沒寫 `size`,輸入框全變 32(md),而且沒有檢查抓得到。
- **世界級同一種做法**(容器給預設、元件自己寫的優先):Ant Design `useSize`(<https://github.com/ant-design/ant-design/blob/2c7d957cb14d15576c2dd4b773aaa46bb431e122/components/config-provider/hooks/useSize.ts#L7-L24>)、MUI `FormControl`(<https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/FormControl/useFormControl.ts#L25-L31>)、Chakra UI v3 `ButtonGroup`(<https://github.com/chakra-ui/chakra-ui/blob/293136e2a890547e88bb65cf7b3edac71842dd07/packages/react/src/components/button/button.tsx#L51-L54>)。
- **閘**:`scripts/gates/browser/overlay-density-follows-trigger-invariant.mjs` 量 Popover 表單、Popover 標題列、自組人員卡(不寫 size = sm、明寫 md = md);解析順序、邊界、每一種區域真的掛了 = `scripts/gates/static/check-field-cascade-resolve.mjs` 的 `REGION_SIZE_TABLE` / `BOUNDARY_SITES` / `REGION_SITES`。

**Drag handle / inline-action sizing**(對齊 `patterns/element-anatomy/inline-action.spec.md`):同一列的 Field 是 sm / md → **16 icon / 18 hover bg**;Field 是 lg → **20 icon / 22 hover bg**。所以 Popover(sm)與 Dialog(md)body 內的 inline action 一樣大。

---

## Chrome dismiss size canonical

**Canonical**:標題列的按鈕 native size **一律 sm**(命中區 / 視覺 render 不動);**unbounded(沒有看得見的框)的靠 CSS 負 my 把 layout 佔位縮到標題那一行高 `--surface-chrome-slot-h`**,讓 title 主導 chrome 高度;**bounded(有 bg / border)的不縮**,標題列自然長高。

| Button 類型 | 判定(button.tsx `unboundedAttr`)| Trick 套用 | Layout 佔位 | Dialog/Sheet header (slot 24)| Popover header (slot 21)|
|--|--|--|--|--|--|
| **Unbounded** | `variant === 'text'` OR `dismiss` → `data-unbounded="true"` | ✓ 套負 my | = `var(--surface-chrome-slot-h)` | max(24, 24) + py-tight = **48**(寬鬆 56) | max(21, 21) + py-tight = **45** |
| **Bounded** | `primary` / `secondary` / `tertiary`(有 bg/border) | ✗ 不套 | = native sm (28 md / 32 lg) | max(24, 28) + py-tight = **52**(自然長;寬鬆密度 32 + 16 × 2 = 64)| max(21, 28) + py-tight = **52**(自然長;寬鬆密度 32 + 12 × 2 = 56)|

Popover 版面間距鎖 md,所以標準 / 寬鬆密度都是 45(上表的高都不含標題列自己的 1px 底線,Popover 實量 46;`tokens/density/density.spec.md` 情境 1「Tier alignment」)。

**為什麼差別**:Unbounded 沒視覺邊界 → native 28 是純 hit-target padding,不縮的話標題列看起來過高;縮了之後 = `--chrome-header-height`(48 / 56),跟 Sidebar / page header / top bar 對齊。Bounded 的 bg/border 就是內容,縮會切掉 → 必須讓 chrome 自然長高,**這是設計宣告「此 chrome 有重要 action,視覺重量該配得上」**。(這條分法 2026-09-27 查無對話原文可引,來源不明,不得當 user 拍板引用。)

**實作**:`button.tsx` 自動標 `data-unbounded`;`overlay-surface.tsx` 的 `CHROME_UNBOUNDED_SLOT` 縮位(寫法 = `styles/base.css` 的 `line-bleed`),上下外距各 = (slot − 鈕高 `--field-height-sm`)÷ 2。slot 由標題字級衍生,標題字級改了佔位自動跟:

| 標題 | 設 slot 的常數 | slot | 標準密度每邊外距 |
|---|---|---|---|
| `text-body-lg`(SurfaceHeader 預設) | 不用設 | `calc(var(--font-body-lg-size) * 1.5)` = 24 | −2 |
| `text-body`(Popover / Coachmark) | `COMPACT_HEADER_SLOT` | `calc(var(--font-body-size) * 1.5)` = 21 | −3.5 |
| `InlineEdit` sm | `EDITABLE_TITLE_HEADER_SLOT` | `--field-height-sm` | 0(另讓出標題欄尾端,見下方「可編輯標題的標題列」) |

1.5 是 `typography.spec.md` 的 body 行高常數,不是 token,所以直接寫;body 行高改時這裡要同步。

**覆蓋範圍**:所有無視覺邊界的 button(`<Button dismiss />`、`<Button variant="text" />` 如 Share / Refresh / Settings),不限 dismiss。
- **例外:SurfaceHeader 右側操作區(`[data-slot="surface-header-actions"]`)裡的按鈕不各自縮,改由整個操作區縮位**(`ACTIONS_GROUP_SLOT`,同一個公式;區裡有 Bounded 按鈕時不縮)。區內按鈕保持原生高,分隔線才量得到「最高元件」(`../action-bar/action-bar.spec.md`「分隔線幾何」前提:要住在自動高度的 cluster 內);× 與操作的位置、header 高度不變。

**為什麼用負 margin 而非 fixed wrapper / size="xs"**:
- `size="xs"` 會縮小 button 本身,**命中區也跟著縮到 24**,與 overlay chrome 的比例不協調(chrome 的 dismiss 是 `sm` = 28)。**問題在比例,不在 a11y** —— 24 正好等於 `tokens/uiSize/uiSize.spec.md`「元件高度地板」訂的最小值;我們做的是 web component,尺寸以滑鼠指標的精度為前提,不以觸控尺寸建議作依據(user 2026-09-24 裁示,原話(逐字)「此外我們在做的是web component ，你他媽不要一直拿觸控裝置的設計原則來規範吧？滑鼠的指標是可以比手指頭精細很多的欸」〔UD-J47〕)
- `min-h-chrome-header-height` fixed wrapper 會鎖死高度,**bounded button 失去自然長高能力**(AI 推導,引不出 user 原話)
- 負 margin:button render / 命中區不變,只影響 parent flex layout 計算 → 剛好是這裡要的「layout 24,視覺 / 命中 28」(同上,AI 推導)

**DS 元件內部怎麼寫**(用 DialogHeader / SheetHeader / PopoverHeader 的人不用放):

```tsx
// Dialog / Sheet / Popover / Coachmark(透過 SurfaceHeader)
<Button data-dismiss iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" />
// `dismiss` prop → Button 自動標 `data-unbounded`(縮位的判定詞),SurfaceHeader 自動套負 my,不用手動調 y
// `data-dismiss` 是另一個記號,兩個用途:開啟時自動對焦跳過 ×(popover.tsx / dialog.tsx);標題列有小標 / 說明時 × 靠上對第一行(overlay-surface.tsx)

// Header 若塞 bounded button(primary sm)→ 不標 `data-unbounded`、不套負 my → 自然長高
<Button variant="primary" size="sm">套用</Button>

// Notification banner(Notice / Alert / Toast):px-4 py-3 fixed,dismiss 用 xs 簡化(無 margin trick)
<Button iconOnly dismiss size="xs" startIcon={X} aria-label="關閉通知" />
```

**共通 rationale**(全 overlay + banner 家族):corner close X 用 `<Button>`,不自刻、不用 `ItemInlineActionButton`;理由見 `../element-anatomy/inline-action.spec.md`「Dismiss canonical — X close only」。

**SSOT 關聯**:
- `tokens/uiSize/uiSize.spec.md`「Chrome Header Height」+ `tokens/uiSize/uiSize.css` 聲明(md=3rem / lg=3.5rem)
- `tokens/layoutSpace/layoutSpace.spec.md` tight = 12 md / 16 lg
- `patterns/element-anatomy/inline-action.spec.md`「Dismiss canonical — X close only」
- `components/Button/button.spec.md`「Dismiss 視覺類」+ unbounded / bounded 判斷

## 可編輯標題的標題列(2026-11-25)

**何時用**:浮層標題位放的是可以就地改的 `InlineEdit`(`size="sm"`,字樣照標題 `font-medium`),不是 `PopoverTitle` / `DialogTitle`。例:Popover 規格頁「可編輯標題的標題列」。

**做法**:Header 的 className 加 `EDITABLE_TITLE_HEADER_SLOT`(`overlay-surface.tsx` 檔尾;`<PopoverHeader className={EDITABLE_TITLE_HEADER_SLOT}>`,DialogHeader / SheetHeader / raw SurfaceHeader 用同一個常數)。它只設兩個變數,縮位公式沿用上方「Chrome dismiss size canonical」:

| 項目 | 值從哪個 token 來 | 結果(標準 / 寬鬆密度) |
|---|---|---|
| × 與右側操作區的佔位(`--surface-chrome-slot-h`) | `--field-height-sm` | 28 / 32 = × 原生高,縮位量 0 |
| 標題欄尾端讓位(`--surface-title-bleed` = SurfaceHeader 左欄的右外距,沒設時 0) | `--field-bleed`(= InlineEdit 垂直外伸的同一顆,`../../tokens/uiSize/uiSize.spec.md`「Field 外框寬與框內字線」) | 13 / 13 |
| 標題列內容高 | 2 × `--layout-space-tight` + `--field-height-sm`(Popover 版面間距鎖 md,tight = 12) | 52 / 56(外加 1px 底線;靜止 / 編輯中同高,實量) |

**為什麼佔位 = sm 欄位高**【AI 推導】:slot = 標題那一行的高;標題是 InlineEdit 時,那一行是一列 sm 欄位(InlineEdit 編輯態就是 `<Input size="sm">`),不是一行 14px 字(21)。沿用 21 時 × 中線比標題那一列高 3.5(一般)/ 5.5(大)(2026-11-25 實測)。

**為什麼讓位 = 外伸量**【AI 推導】:InlineEdit 直向排列(獨立使用的預設)把滑過底色、外框與隱形編輯鈕往左右各外伸 `--field-bleed`(框寬 1 + 內距 12 = 13),讓字貼齊欄左緣(`../../components/InlineEdit/inline-edit.spec.md`「對齊盒」)。左邊吃進標題列左內距(loose 16 > 13);右邊沒讓位會蓋進 ×,點 × 左緣進的是編輯、不是關閉(2026-11-25 實測)。讓位後外框右緣到 × 左緣 = 標題列的 gap(8)。讓位直接讀同一顆 token,外伸量改了讓位跟著改。

**靜止 / 編輯同高**:InlineEdit 靜止外框連同上下各 1px 透明邊框 = 一列 sm 欄位高(一般 28 / 大 32),與編輯中的 `<Input>` 同高,所以靜止與編輯中的標題列都是 52 / 56、× 中線對準標題外框。這件事由 InlineEdit 那一邊保證(`../../components/Field/field-wrapper.tsx` 的 `fieldViewGeometry`;`../../components/InlineEdit/inline-edit.spec.md`「純文字 view↔edit 零跳」),本常數不跟著改。

**閘**:`../../components/Popover/popover.anatomy.stories.tsx` 的 test-only `EditableTitleHeaderProbe`,它的 play 由 story-demo-focus 逐支執行(斷言不成立 → 該 story 渲染失敗 → 紅)。標準 / 寬鬆密度各量:× 中線、標題外框右緣到 × 左緣 = gap、× 左緣內 1px 點到的是 ×、靜止與編輯中標題列內容高 = 2 × tight + sm 欄位高(容許 0.5px)。InlineEdit 的高度下限另由 `scripts/gates/static/inline-edit-view-geometry-invariant.mjs` 逐尺寸鎖住。

**命名**:`EDITABLE_TITLE_HEADER_SLOT` 與 `COMPACT_HEADER_SLOT` 同一族(標題列種類 + `HEADER_SLOT`);editable 對齊 InlineEdit 的 `editable` 參數。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `dialog.spec.md`
- `field-controls.spec.md`
- `header-canonical.spec.md`
- `overlay-surface.spec.md`
- `popover.spec.md`
- `uiSize.spec.md`
