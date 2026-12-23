# overlay-chrome-sizing.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/overlay-surface/overlay-chrome-sizing.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 檔頭:2026-09-27 抽出的經過

規則留在 `overlay-chrome-sizing.spec.md`「Overlay chrome 分級尺寸設計原則(overlay-surface 的分節;獨立 SSOT)」。

> **本 spec 是 overlay chrome 分級尺寸的獨立 SSOT**(2026-09-27 從 `overlay-surface.spec.md` 整段抽出「Overlay title typography canonical」「為什麼 SurfaceHeader 是 padding-based」「Size canonical」「Chrome dismiss size canonical」四節,避免單一 spec 過長(595 行 > 500 硬上限,待辦總帳 N19);內容零改動,只加overlay-chrome-sizing.spec.md頭、檔尾指標,與 N23 的四處來源標註(見「為什麼用負 margin」;「震盪歷史備忘」已搬到 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段))。SurfaceHeader / SurfaceBody / SurfaceFooter 結構、List-as-region、footer 對齊、Viewport-aware scroll chain、A11y 仍住 `packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`;程式碼對應 `overlay-surface.tsx`(`CHROME_UNBOUNDED_SLOT` / `COMPACT_HEADER_SLOT` / `EDITABLE_TITLE_HEADER_SLOT`)與 `packages/design-system/src/components/Button/button.tsx`(`data-unbounded`)。

## 標題字級:沒有一手連結的世界級對照、舊的 SSOT 方向

規則留在 `overlay-chrome-sizing.spec.md`「Overlay title typography canonical(modal vs non-modal 分級,2026-04-22)」。

**世界級對照**(7 家 DS 同 split):
| DS | Modal title | Non-modal popover title |
|----|-------------|------------------------|
| Material M3 | Headline 24 / body 16 | Smaller 14-16 |
| Polaris | Modal 大 | Popover 較小 |
| Atlassian | Modal 大 | InlineDialog 小 |
| Notion | 16+ | 14 |
| Linear | 16 | 14 |
| Figma | 16 | 13-14 |
| GitHub Primer | 16 | 14 |

**跟「版面間距鎖 md」同源**:Popover / Coachmark 把「輕量」貫穿 chrome:版面間距(layout-space)鎖 md(控制項大小不鎖、跟觸發點那一區,`tokens/density/density.spec.md`「浮層跟觸發點」)+ chrome button 透過 v5 unbounded trick 縮 layout + **title 小一級**。三件一起構成「輕量浮層」視覺語言,跟 Modal heavy 形成明確分化。

**SSOT**:
- `components/Popover/popover.spec.md`「Title typography canonical」(Popover 專用細節)
- `components/Dialog/dialog.spec.md`「Title」(Modal 專用細節)

## padding-based 與 fixed-height 的舊寫法(單行都是 48/56)

規則留在 `overlay-chrome-sizing.spec.md`「為什麼 SurfaceHeader 是 padding-based(而非 fixed-h)(2026-04-22 設計原則)」。

**兩者視覺上在單行 content 時都是 48/56,但是不同的設計宣告**:

**判斷 tree**:問「這個 chrome 會不會附小標 / 說明?」
- **會** → padding-based(SurfaceHeader 或自刻 py-tight)
- **不會** → fixed-h(`h-[var(--chrome-header-height)]`)

## 尺寸分級:依據(沒有一手連結)、為什麼不混用、區域機制的回報與完整連結

規則留在 `overlay-chrome-sizing.spec.md`「Size canonical(per-overlay default size SSOT,2026-05-04)」。

> **背景**:Popover / HoverCard 是「輕量浮層」(Popover 標頭 chrome 45 / slot 21 / title 小一級,HoverCard 沒有標頭;Popover 版面間距鎖 md、HoverCard 不鎖 —— 兩者控制項大小都跟觸發點那一區,`tokens/density/density.spec.md` 情境 1 表);Dialog / Sheet 是「heavy commitment chrome」(chrome 48 / slot 24)。Per-surface body+footer button/field default size 跟「輕量 vs heavy」分化對應。
>
> **依據**:Linear / Notion / Airtable / Carbon / Material Menu / Atlassian Popup popover bodies 共識用 sm-density;Material AlertDialog / Carbon Modal / shadcn Dialog 共識用 md。world-class 雙派分明依「浮層密度」分。

HoverCard 列標頭格的更正:2026-12-11 前本格寫 21 slot,BL-380 L-23。

**為什麼 Popover all-sm 而非 mix**:Popover 整體已是「輕量浮層」設計語言(chrome 短、title 小、版面間距鎖 md)。如果 body 用 md fields(標準密度 32 / 寬鬆密度 36 高)+ footer sm Buttons(28 / 32 高),視覺重量割裂破壞「輕量」一致性。**all-sm 是內部一致性**(body 與 footer 同高:標準密度 28、寬鬆密度 32,延伸 chrome 輕一級的密度)。

**為什麼 Dialog all-md 而非 mix**:Dialog 是 heavy commitment chrome,body 操作往往 form-heavy,md(標準密度 32 / 寬鬆密度 36)是 Field family default(`--field-height-md` SSOT),footer Buttons 同 md commit 視覺重量配得上 modal 結論性。

- **只到這一層**:從區域裡打開的另一層浮層(Select / DatePicker 的面板、DropdownMenu、Dialog、Sheet、FileViewer、另一個 Popover)不繼承 —— 各浮層內容的根掛 `FieldSurfaceSizeBoundary`,用各自在本表的規格;HoverCard 內容的根本身就是區域(最近一層勝),外面的區域到不了卡片裡。**表格格子優先**:區域裡的 DataTable,格子裡的控件照格子(最近一層勝);反過來,從格子裡打開的懸浮卡片,卡片裡沒寫 size 的控件 = 卡片的 sm(2026-12-20 起;之前跟格子,DS 內沒有這種寫法)。**內文與標題列各是各的**:`PopoverBody` 的區域不到標題列;標題列是標頭區域(同為 sm),× 照下方「Chrome dismiss size canonical」與 `overlay-surface.spec.md`「SurfaceHeader」。**Tabs 不讀區域**(自己的 `size`;標頭裡的例外照 `packages/design-system/src/patterns/header-canonical/header-canonical.spec.md`「4. Dismiss icon button」)。
- **為什麼要機制**:產品回報(workspace,2026-12-18):`<PopoverContent><PopoverBody><Field><FieldLabel>網址</FieldLabel><Input /></Field></PopoverBody></PopoverContent>` 不寫 size → 輸入框 32(md),Tasks 的連結 / 圖片 / 影片表單與 Docs 的尋找取代四處都是,只有每一處手寫 `size="sm"` 才對、沒有檢查抓得到。同一個形狀(規格寫了區域的值、元件沒有機制傳)另有兩處:HoverCard 內容裡沒寫 size 的按鈕量到 32 / 36(2026-12-18 相似問題掃描,BL-688);標頭裡的 sm 只靠使用端每處寫、hook 擋,產品自己寫了瀏覽器量測補位(workspace ENG-32,BL-689)。
- **世界級同一種做法**(容器給預設、元件自己寫的優先):Ant Design 的 `SizeContext`(Form 把 `size` 經 Provider 往下傳,<https://github.com/ant-design/ant-design/blob/2c7d957cb14d15576c2dd4b773aaa46bb431e122/components/form/Form.tsx#L262>)由 `useSize` 決定 —— 元件自己有 `size` 就用它、沒有才用 context(<https://github.com/ant-design/ant-design/blob/2c7d957cb14d15576c2dd4b773aaa46bb431e122/components/config-provider/hooks/useSize.ts#L7-L24>),Button 的順序是自己寫的 → 群組 → context(<https://github.com/ant-design/ant-design/blob/2c7d957cb14d15576c2dd4b773aaa46bb431e122/components/button/Button.tsx#L341>);MUI 的 `FormControl` 把 `size` 給裡面的輸入框,元件的 prop 是 `undefined` 才用 FormControl 的(<https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/FormControl/useFormControl.ts#L25-L31>、<https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/InputBase/InputBase.js#L322-L325>),`ButtonGroup` 給 Button 的值排在 Button 自己的 props 之後(<https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/Button/Button.js#L502-L505>);Chakra UI v3 的 `ButtonGroup` 以 `ButtonPropsProvider` 把 `size` 等樣式參數給群組裡的 Button(<https://github.com/chakra-ui/chakra-ui/blob/293136e2a890547e88bb65cf7b3edac71842dd07/packages/react/src/components/button/button-group.tsx#L19>),Button 以 `mergeProps(propsContext, inProps)` 讓自己寫的蓋過(<https://github.com/chakra-ui/chakra-ui/blob/293136e2a890547e88bb65cf7b3edac71842dd07/packages/react/src/components/button/button.tsx#L51-L54>)。
- **閘**:`scripts/gates/browser/overlay-density-follows-trigger-invariant.mjs` 的 Popover 表單四種(不寫 size 的欄位 / 按鈕 = sm、明寫 md 的 = md,乘標準 / 寬鬆密度)、Popover 標題列一種(不寫 size 的按鈕 = sm)、自組人員卡兩種(HoverCard 內容不寫 size 的按鈕 = sm、明寫 md 的 = md);`--selftest` 原始碼突變 `region-size-gone` / `field-region-gone` / `hover-card-region-gone` / `header-region-gone` 只紅該紅的那幾列。解析順序與邊界的判定表 = `scripts/gates/static/check-field-cascade-resolve.mjs` 的 `REGION_SIZE_TABLE`(含真的 ChromeHeader / SurfaceHeader 裡的格)/ `BOUNDARY_SITES` / `REGION_SITES`(上表每一種區域真的掛了)。

## × 縮位:設計 insight、程式碼副本、高度範例與 Rationale 的原句

規則留在 `overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」。

**設計 insight(overlay-chrome-sizing.spec.md既有記載;2026-09-27 查無對話原文可引,依 M36(a) 標為來源不明,不得當 user 拍板引用)**:header 的 padding-based sizing 在 **unbounded button**(text variant / dismiss,無 bg/border)場景視覺 padding 過大;在 **bounded button** 則剛好。解法 = **保持 button native size 不變(命中區 / 視覺 render 都是 sm 原尺寸),但 layout 佔位縮到 title line-box(24,衍生自 --font-body-lg-size×1.5)** via 負 margin。

**為什麼差別**:Unbounded 沒視覺邊界 → native 28 是純 hit-target padding,縮 layout 不損視覺;Bounded 的 bg/border 就是內容,縮會切掉 → 必須讓 chrome 自然長高,**這是設計宣告「此 chrome 有重要 action,視覺重量該配得上」**。

**實作**:

```tsx
// button.tsx ── 自動標記 data-unbounded
const unboundedAttr = resolvedVariant === 'text' || dismiss ? { 'data-unbounded': 'true' } : {}

// overlay-surface.tsx ── slot 透過 CSS var 參數化(2026-05-04 v3;2026-06-16 default 改衍生)
//   寫法 = styles/base.css `line-bleed`(0.1.0-beta.168 起):上下外距各 (slot − 鈕高 --field-height-sm) ÷ 2;右側操作區裡的改由整區縮位(ACTIONS_GROUP_SLOT)
const CHROME_UNBOUNDED_SLOT = '[&_[data-unbounded]:not([data-slot=surface-header-actions]_*)]:line-bleed-[var(--field-height-sm)]/[var(--surface-chrome-slot-h,calc(var(--font-body-lg-size)*1.5))]'

// SurfaceHeader default → slot 衍生自 title typography = calc(--font-body-lg-size × 1.5) = 24
//   (2026-06-16:從寫死 field-height-xs 改衍生 → title 字級改了 slot 自動跟、不靠巧合;M17 SSOT;
//    1.5 = typography.spec body 行高常數,非 token 故 inline,body 行高改須同步)
// Popover-tier override → COMPACT_HEADER_SLOT(= calc(--font-body-size × 1.5) = 21,衍生自 text-body title)
// 標題是 InlineEdit sm → EDITABLE_TITLE_HEADER_SLOT(slot = --field-height-sm,縮位 0;另讓出標題欄尾端,見下方「可編輯標題的標題列」)
// 公式 = (slot - native) / 2 ──  Dialog md: (24-28)/2 = -2px / Popover md: (21-28)/2 = -3.5px
```

**覆蓋範圍**:
- Dismiss X(`<Button dismiss />`)→ data-unbounded ✓
- Text variant action(`<Button variant="text" />` 如 Share / Refresh / Settings)→ data-unbounded ✓
- 所有無視覺邊界的 button,不限 dismiss
- **例外:SurfaceHeader 右側操作區(`[data-slot="surface-header-actions"]`)裡的按鈕不各自縮,改由整個操作區縮位**(`ACTIONS_GROUP_SLOT`,同一個公式;區裡有 Bounded 按鈕時不縮)。區內按鈕保持原生高,分隔線才量得到「最高元件」(`packages/design-system/src/patterns/action-bar/action-bar.spec.md`「分隔線幾何」前提:要住在自動高度的 cluster 內);× 與操作的位置、header 高度不變(2026-11-10 前每顆各自縮的線長問題 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

- `size="xs"` 會縮小 button 本身,**命中區也跟著縮到 24**,與 overlay chrome 的比例不協調(chrome 的 dismiss 是 `sm` = 28)。**問題在比例,不在 a11y** —— 24 正好等於 `tokens/uiSize/uiSize.spec.md`「元件高度地板」訂的最小值,沒有低於任何我們採用的門檻(2026-09-24 更正前的寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段);我們做的是 web component,尺寸以滑鼠指標的精度為前提(user 2026-09-24 裁示,原話(逐字)「此外我們在做的是web component ，你他媽不要一直拿觸控裝置的設計原則來規範吧？滑鼠的指標是可以比手指頭精細很多的欸」,對話紀錄 b1e3fe19 第 195769 行〔UD-J47〕),不以觸控尺寸建議作依據
- `min-h-chrome-header-height` fixed wrapper 會鎖死高度,**bounded button 失去自然長高能力**(違反上一條的意圖 —— AI 推導,引不出 user 原話)
- 負 margin:button render / 命中區不變,僅影響 parent flex layout 計算 → 剛好是這裡要的「layout 24,視覺 / 命中 28」(AI 推導的設計目標,引不出 user 原話)

<Button data-dismiss iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" />
// `dismiss` prop → Button 自動標 `data-unbounded`(縮位 trick 判定詞);`data-dismiss` 用途不同,
// 是 openAutoFocus 排除 marker(popover.tsx / dialog.tsx autofocus selector)。
// SurfaceHeader 自動套負 my,無需 consumer 手動 y 調整

**Consumer 實際高度範例**:
- Dialog header 只有 title + close X(sm,`dismiss` → 自動 `data-unbounded`)→ layout 佔位 24 → header = 48 md / 56 lg ✓
- Dialog header 有 refresh/share(text variant)/ close(dismiss)sm → 全自動標 `data-unbounded` → 全部 layout 佔位 24 → header 仍 48/56
- Dialog header 塞 primary sm(bounded,無 `data-unbounded`)→ primary layout 佔 28 → header = 52 md(自然長)
- Popover header 同 pattern,但版面間距鎖 md:unbounded 時 21 + 12 × 2 = **45**(外加 1px 底線,實量標準 / 寬鬆密度都是 46;與 `tokens/density/density.spec.md` 情境 1「Tier alignment」一致;2026-11-11 更正前的錯值 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

**Rationale**:Unbounded 無 bg/border → 2×py-tight 過大,縮 layout 佔位至 xs(24)讓 header = chrome-header-height = 48 自然閉合,跟 Sidebar / page header / top bar 對齊。Bounded 自帶視覺重量,自然長到 52+,跟 footer 一致。

**震盪歷史備忘(M12 FP 記憶;v1–v4 錯在哪、v5 為何對)** → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 可編輯標題的標題列:實測、對照組與命名出處

規則留在 `overlay-chrome-sizing.spec.md`「可編輯標題的標題列(2026-11-25)」。

**何時用**:浮層標題位放的是可以就地改的 `InlineEdit`(`size="sm"`,字樣照標題 `font-medium`),不是 `PopoverTitle` / `DialogTitle`。例:Popover 規格頁「可編輯標題的標題列」。(Calendar 事件詳情 0.1.0-beta.152 起標題列改回 `PopoverTitle`、改名字移到內文「標題」欄 —— `packages/design-system/src/components/Calendar/calendar.spec.md`「事件詳情浮層」標題列【DT-TITLE(定)】,不再是本段的例子)

**為什麼佔位 = sm 欄位高**【AI 推導】:overlay-chrome-sizing.spec.md的規則是「slot = 標題那一行的高」;標題是 InlineEdit 時,那一行是一列 sm 欄位(InlineEdit 編輯態就是 `<Input size="sm">`),不是一行 14px 字(21)。沿用 21 時 × 中線比標題那一列高 3.5(一般)/ 5.5(大)(2026-11-25 實測)。出處:2026-11-25 版 `calendar.spec.md`「事件詳情浮層」標題列「× 的佔位要跟這一行同高」(當時標【AI 推導,預覽時請 user 看】;該段 2026-11-27 已改成 PopoverTitle,這條推導留給本段的其他消費者)。

**為什麼讓位 = 外伸量**【AI 推導】:InlineEdit 直向排列(獨立使用的預設)把滑過底色、外框與隱形編輯鈕往左右各外伸 `--field-bleed`(框寬 1 + 內距 12 = 13),讓字貼齊欄左緣(`packages/design-system/src/components/InlineEdit/inline-edit.spec.md`「對齊盒」)。讓位直接讀同一顆 token,外伸量改了讓位跟著改(2026-11-25 前兩者都是 `--field-px` 12,字比欄左緣右 1px;同日一起改成 `--field-bleed`)。左邊吃進標題列左內距(loose 16 > 13);右邊沒讓位時穿過 8px 的 gap、蓋進 ×(外伸 12 時實測 4px),而 × 在一般流、隱形編輯鈕是絕對定位,點 × 左緣那 4px 進的是編輯、不是關閉(2026-11-25 實測,標準 / 寬鬆密度相同)。讓位後外框右緣到 × 左緣 = 標題列的 gap(8),點 × 的任何一點都是關閉。

**靜止 / 編輯同高(2026-11-25 修)**:InlineEdit 靜止外框連同上下各 1px 透明邊框 = 一列 sm 欄位高(一般 28 / 大 32),與編輯中的 `<Input>` 同高,所以靜止與編輯中的標題列都是 52 / 56、× 中線對準標題外框。修在 InlineEdit 那一邊:`packages/design-system/src/components/Field/field-wrapper.tsx` 的 `fieldViewGeometry` 高度下限扣掉外框上下兩條 1px 邊框(`packages/design-system/src/components/InlineEdit/inline-edit.spec.md`「純文字 view↔edit 零跳」),本常數不跟著改(修前量值 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

**閘**:`packages/design-system/src/components/Popover/popover.anatomy.stories.tsx` 的 test-only `EditableTitleHeaderProbe`,它的 play 由 story-demo-focus 逐支執行(斷言不成立 → 該 story 渲染失敗 → 紅)。標準 / 寬鬆密度各一個浮層:× 中線離標題列內容區上緣 = sm 欄位高 / 2;標題外框右緣到 × 左緣 = gap;× 左緣內 1px 點到的是 ×;靜止時標題外框高 = sm 欄位高、標題列內容高 = 2 × tight + sm 欄位高、× 中線對準標題外框中線;編輯中標題列內容高同上、× 對齊輸入框那一列(容許都是 0.5px)。對照組(2026-11-25):拿掉佔位 → 量到 10.5、應 14,紅;拿掉讓位 → 量到 −4、應 8,紅;InlineEdit 高度下限不扣邊框 → 靜止標題外框量到 30、應 28,紅(同一份建置的標題列 54 應 52、× 與標題外框中線差 −1.0,也都超出容許);還原 → 綠。InlineEdit 高度下限扣邊框的寫法另由 `scripts/gates/static/inline-edit-view-geometry-invariant.mjs` 逐尺寸鎖住。

**命名**:`EDITABLE_TITLE_HEADER_SLOT` 與 `COMPACT_HEADER_SLOT` 同一族(標題列種類 + `HEADER_SLOT`);editable 對齊 InlineEdit 的 `editable` 參數;全 DS 沒有別的 EDITABLE_TITLE。外部對「可以就地改的標題」也用 editable:Ant Design Typography(Title 繼承)的 `editable`(<https://github.com/ant-design/ant-design/blob/b32d6e07af61f9de393abebe326acd68faddf4bd/components/typography/Base/index.tsx#L128>)、Chakra UI 的 `Editable`(<https://github.com/chakra-ui/chakra-ui/blob/6c9d5ea82043937f8c379fe8d5423d2dd13ff7ab/packages/react/src/components/editable/editable.tsx#L58>)。
