# overlay-surface.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 檔頭與定位的舊寫法(尺寸四節搬走前的定義、消費者名單)

規則留在 `overlay-surface.spec.md`「定位」。

- 檔頭:「定義 SurfaceHeader / SurfaceBody / SurfaceFooter sub-components + v5 `data-unbounded` slot trick + padding-based header canonical + dismiss size canonical。」
- Consumers:「—— 2026-12-11 前這裡列了一份,跟檔頭「不在這裡列舉」矛盾(BL-380 L-23)。消費方式的兩個例外各有一節:Dialog / Sheet 的 body 不直接包 `SurfaceBody`、走 ScrollArea(「Body overflow canonical」);PopoverBody 直接包 `SurfaceBody` bare(同節「Popover 例外」)。」
- 「三個部位的機械把手」為什麼需要:「**為什麼需要**:overlay-surface.spec.md的 invariant 幾乎都是「某個部位相對另一個部位」的幾何關係(列前緣 vs header 標題、
footer 按鈕左緣 vs header 標題),閘要量就得先指得到那三個部位(2026-09-17 死選擇器錨例 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。」

## 小標與 × 位置的出處全文(2026-10-29)

規則留在 `overlay-surface.spec.md`「SurfaceHeader」。

- 小標:「程式名 eyebrow 是 `naming-conventions.md` 三重測試唯一三題全過的詞:strapline / caption / label / overline 各有一題不過」
- 小標:規格值出自 user 2026-10-29T09:03:42Z 提案(逐字節錄;全文在 10-29 對話第十輪的逐字彙整(本機紀錄,不進版控),前面另有 SSOT 住所與「title 上方應該也要可以選擇是否秀出 strap line」、後面另有「跟description是否需要取捨？我覺得這可能也需要研究」:「strap line 距離 title 一樣是規範的2px 然後strap line 不超過一行,然後是12px的500粗的fg-secondary色的字體 你覺得如何？」;句尾是問句,落地 = AI 採用提案)。
- ×:方向出自 user 2026-10-29T08:36:00Z 反問(逐字節錄;全文在 10-29 對話第九輪的逐字彙整(本機紀錄,不進版控),開頭另有「第三題」、句尾另有「應該沒有任何的世界級設計是這樣吧？」:「但 strap line本身是 optional 的 如果因為其的出現與否而讓 x 距離 header 頂部的距離變來變去不是非常奇怪嗎？」;問句只取方向);佔位取標題行而非小標行 = AI 推導(沿用既有 slot = 標題行高,所有既有標題區零變化)。

## SurfaceBody 捲動與焦點框的原句、Coachmark 捲動改版

規則留在 `overlay-surface.spec.md`「SurfaceBody」。

- **永遠套 `flex-1 min-h-0 overflow-y-auto`**(viewport-aware scroll:視窗太小時 body 內捲動;非 flex-col parent 內 flex-1/min-h-0 不起作用,放在任何容器都安全;`overlay-surface.tsx#SurfaceBody` 恆套;2026-05-31 更正前的矛盾寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。**這句的對象是 primitive 自己**:恆套的 `overflow-y-auto` 是 SurfaceBody 給 bare consume 浮層(Popover 等)的捲動底線,不是給使用端照抄的寫法;使用端不自寫 overflow,Dialog / Sheet 的 body 也不直接用 SurfaceBody(下節「Body overflow canonical」的對象,2026-12-11 釐清,BL-318)。consumer 依浮層類型:
- **Focus ownership**:SurfaceBody 不預設 `tabIndex`——短內容時它不是 scroll region,一律塞進 sequential focus order 會製造多餘 tab stop。當 bare SurfaceBody 在定高/viewport 壓縮下**實際 overflow**、**而且裡面沒有可 Tab 的東西**時,consumer 必須傳 `tabIndex={0}` + `role="region"` + 語意明確的 `aria-label`;SurfaceBody runtime 內建 inset DS focus ring。框另由外層框圖層再畫一次:SurfaceBody 自己多一層不捲動的外層 `data-surface-body-frame`,用 `::after` 疊在捲動內容上面、與捲動層同形同大(捲動層 `isolate`),捲到上下緣的有定位的內容(勾選框、`relative` 的列)不再蓋掉框的一段(2026-12-20 BL-510;同 ScrollArea Root 的框圖層,`packages/design-system/ds-canonical/references/focus-canonical.md`「框怎麼畫」捲動區那一列)。外層只畫框:ref / className / tabIndex / role / `aria-*` / `data-*`、`data-slot="surface-body"` / `data-layout-body` 都在捲動層,使用端寫法不變;多這一層帶來兩件事(2026-12-22 BL-802):外層是定位基準(`relative`),body 裡 `absolute` 的東西以 body 區看得到的那一塊定位、不跟著捲(要跟著捲 → 包一層 `relative` 在內容裡);捲動層是疊放層(`isolate`),body 裡的 `z-index` 只在 body 內比、蓋不過標題區與底部區。使用端傳 `hidden` 時外層一起不佔位(用 class 隱藏不會,要收起整個 body 用 `hidden` 或不渲染);外層把 flex 鏈接下去(`flex-1 min-h-0 flex-col`)。閘 `scroll-area-tab-stop-invariant.mjs` (C) 量 test-only 範例「內文捲動(焦點框量測)」四邊。`BodyScrollKeyboard` story(test-only)的 play assertion 機械驗證該具名節點確實 overflow 且可聚焦。Dialog / Sheet 正式 consumer 仍優先走下節 ScrollArea canonical。

**Coachmark**(2026-11-22 改,與長內容 Popover 同款):高度隨內容、最高到 PopoverContent 的可用高度;超過時 Header / Footer 固定,中間內容區(Media + Body)包 `<ScrollArea className="flex-1 min-h-0">` 捲動,內容區真的捲得動時才給 viewport `tabIndex=0`(短內容不是捲動區,同上「Focus ownership」)。規格見 `packages/design-system/src/components/Coachmark/coachmark.spec.md`「高度與捲動」(2026-11-22 前本段的舊寫法與撤回經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

## List-as-region:世界級宣稱(沒有一手連結,2026-12-23 撤出規則)與 gutter 的舊範例

規則留在 `overlay-surface.spec.md`「List-as-region in overlay body(2026-05-01 canonical,取代 v4 flush API)」。

「為什麼不做成 body variant(flush)」第 2 點:

2. **世界級主流不做 universal flush**:Material M3 / Atlassian Dialog / Mantine Modal / shadcn Dialog 都讓 consumer 用 className override 處理。Polaris 有 flush API 但 scope 極窄(只 ResourceList in Modal)。Mainstream 把這個 case 歸 consumer 自管。

「世界級對照(Linear-family canonical;≥5 家)」整節:

| DS | Body padding | Item padding | Hover bg flush chrome? |
|----|---|---|---|
| Linear Cmd+K | 0 | loose | ✓ |
| Notion page list | 0 | loose | ✓ |
| Slack channel list | 0 | loose | ✓ |
| Raycast / Spotlight | 0 | loose | ✓ |
| VS Code Quick Pick | 0 | loose | ✓ |
| Material M3 / Polaris Modal+List | px only | item inset | ✗(另一合法家族,鬆散版)|

本 DS 選上表 ✓ 那一族(列表 0 inset、loose 間距)。

「3 條 invariant」第 1 條末:2026-12-11 前本段範例把 `px-loose` 寫在單列 `className`、條文寫「item 自帶 `px-loose`」,跟上面兩處相反(BL-410)

「何時該用 MenuItem vs hand-craft」表與「更高層設計判斷」的舊寫法(與「Canonical pattern」用 `Command` 放進 Dialog、與「不裸用 `MenuItem`」相反,2026-12-23 更正):

| 情境 | 選 | 理由 |
|------|----|------|
| 純文字 / icon + label 選項(scanning mode)| MenuItem | Family 1 menu rhythm |
| avatar + title + description(reading mode)| hand-craft Family 2 結構 | MenuItem 是 scanning typography |
| 要做 `<Command>` 搜尋 | SelectMenu(cmdk-based)| dialog 內用獨立 primitive |

- 暫存選擇 + Save CTA 才 commit → `Dialog + MenuItem`(本 pattern)

「預設:浮層的 body 是一份可選清單 → 走選單列」的為什麼:

- **為什麼**:同一個「從清單裡挑」的互動,不該因為容器是下拉選單還是浮層就長得不一樣。
  `DropdownMenu` 已經是選單列(`dropdown-menu.tsx#DropdownMenuItem`),DataTable 的欄位顯示面板也已經是
  (`data-table-column-visibility-panel.tsx#DataTableColumnVisibilityPanel`)—— 篩選面板原本是唯一的例外,是漂移不是設計。

canonical 實作見 `stories-helpers/scene/status-filter-popover.tsx` 的 `StatusFilterPopover`(Popover 展示「篩選面板」;2026-11-29 前住 `components/Popover/popover.stories.tsx` 的 `StatusFilterPanel`)。

## 底部左右內距:逐家原始碼表、全庫實測、要不要收成一顆殼層變數

規則留在 `overlay-surface.spec.md`「底部區域:按鈕列 vs 列式(2026-09-17 codify,判準 owner)」。

判準是「**誰負責左右 gutter**」—— 跟 `packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」是同一條線:
列自己帶 gutter 所以容器給 0;按鈕自己沒有 gutter 所以容器給 `loose`。兩者相加就是 2026-09-17 那次 28px 的病。同一條線也管 body:FileItem `surface="upload-manager"` 的上傳列可點時整列滑過、底色鋪到面板左右邊 → 列自帶 `loose`、面板 body 左右 0(2026-09-25 待辦總帳 B12,推翻 06-03 的「左右交給面板」;owner `packages/design-system/src/components/FileItem/file-item.spec.md`「upload-manager 浮層面板 composition」)。

| 浮層裡最上面那疊是什麼 | 左邊界由誰定義 | footer 寫法 | 實測 |
|---|---|---|---|
| 一整排列(選單 / list-as-region) | **列**(列自己帶 `--item-px`) | `px-[var(--item-px,var(--field-px))]` | SelectMenu / Combobox / PeoplePicker / DataTable 篩選選單,共 41 個面板,差 0 |
| `SurfaceBody`(一般內文) | **body** 的內容左緣 | 不覆寫(預設 `loose`) | Coachmark / Popover / overlay-surface 樣張,共 12 個,差 0 |
| 日曆格線 | **第一格**的左緣 | 覆寫成日曆的左右內距 `px-[var(--item-px,var(--field-px))]`(12) | DatePicker 6 個,差 0 |
| 只有 `SurfaceHeader` | **標題**的左緣 | 不覆寫(預設 `loose`) | Dialog / Sheet / AgentPanel 決策卡,共 10 個,差 0 |
| 以上皆無(欄位數字**置中**、欄本身零內距) | **沒有左邊界可對齊** | 由面板自訂,但**必須是既有 layout token**,不得寫死數字 | TimePicker 27 個(見下方例外) |

**所以「12px」不是規則,「對齊列」才是。** 選單的列內距現在解出 12px,footer 就跟著 12px;
同一顆 `SurfaceFooter` 放進有 chrome 的浮層時,容器已在 Command 根把 `--item-px` 設成 `var(--layout-space-loose)`,
於是同一行寫法自動解出 16px(`components/Dialog/dialog.stories.tsx`、`stories-helpers/scene/status-filter-popover.tsx` 都是這樣用)。
**同一個 token 兩種情境都對,不會多出第二個要同步的數字**(M17)。哪天列的內距改了,footer 自己會跟上,不需要有人記得同步。

**唯一的例外:TimePicker**(2026-09-18 全庫掃描確認只有這一個)。它的時 / 分 / 秒是**置中的數字欄、欄本身零內距**
(實測:面板寬 162,欄寬 79.5、貼齊面板邊),沒有任何「內容左邊界」可以對齊;
它的 footer 因此走 `px-[var(--layout-space-tight)]`,與同一顆 footer 的 `py-tight` 成對,是**面板自己的內距**而不是對齊誰。
DatePicker **不是**例外 —— footer 對齊日曆第一格,寫法見 `packages/design-system/src/components/DatePicker/date-picker.spec.md`「行為」。

**密度**:所有浮層(Popover 家族 = SelectMenu / Combobox / DatePicker / TimePicker / 篩選面板)都帶
`data-layout-space="md"` 鎖(`components/Popover/popover.tsx`),所以 `loose` 恆 16、`tight` 恆 12;
`--item-px` 回退的 `--field-px` 本來就不隨密度變。Dialog / Sheet 不鎖,但 body 與 footer 吃同一顆 `loose`,一起變、仍然對齊。
**沒有任何一個 footer 會在 lg 密度下跟它上面的東西脫隊**(2026-09-18 兩個密度各量一次)。

**世界級對照(2026-09-18 逐家抓原始碼驗過,不是憑印象)**:這條規則的骨架是「**水平內距的主人是列,不是殼**」,三家、四份原始碼一致 ——

| 家 | 抓到的原始碼 | 說了什麼 |
|---|---|---|
| Material 3 | `@material/web@2.4.0` 編譯後的 `menu/internal/menu-styles.css` <https://cdn.jsdelivr.net/npm/@material/web@2.4.0/menu/internal/menu-styles.css> | 選單外殼 `.menu{padding:0px}` —— **水平內距是 0**,只有上下用 `--md-menu-top-space` / `--md-menu-bottom-space`。殼一分水平內距都不給,所以放在底部的東西只能去拿列的 gutter([來源](https://cdn.jsdelivr.net/npm/@material/web@2.4.0/menu/internal/menu-styles.css)) |
| Material 3(對照組:有 chrome 的浮層)| `dialog/internal/dialog-styles.css` <https://cdn.jsdelivr.net/npm/@material/web@2.4.0/dialog/internal/dialog-styles.css> | 內文 `padding:24px`、動作列 `padding:16px 24px 24px` —— **左右兩者相同(24),只有上下不同**。footer 從來不會拿到跟 body 不同的左右內距 |
| GitHub Primer | `ActionList.module.css` <https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.module.css> | 容器只宣告 `padding:0` 與 `padding-block`,**沒有任何水平內距**;水平內距住在列的 `.ActionListContent { padding-inline: var(--control-medium-paddingInline-condensed) }` |
| IBM Carbon | `_list-box.scss` <https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/list-box/_list-box.scss> | 選項自己帶水平內縮(`.cds--list-box__menu-item__option { margin: 0 $spacing-05 }`),殼不定義內容左緣 |

三家結論一致:**選單的內容左緣由「列」擁有**,所以底部那一條要去對列;而有 chrome 的浮層裡 footer 與 body 的左右內距**相同**。我們這條規則把兩種情形寫成同一句話(對齊內容左邊界),數字由情境決定。

**「還能更 SSOT 嗎?」—— 能,但還不到時候**(2026-09-18 記錄,免得日後被當成漏做)。
更徹底的做法是讓三個部位都讀同一顆殼層變數:`SurfaceHeader/Body/Footer` 一律 `px-[var(--surface-gutter,var(--layout-space-loose))]`,
選單殼在 Command 根設一次 `--surface-gutter: var(--item-px,var(--field-px))` —— 那樣「一個浮層只有一條內容內距」
就是**結構上成立**,不再是一條要人記得的規則。**現在不做的理由**:全庫只有**一個** consumer 需要覆寫
(`components/SelectMenu/select-menu.tsx` 那一行,其餘 41 個選單面板都是它渲的),
`ds-canonical` 的 Rule-of-3 是「同概念 ≥ 3 處才抽 SSOT」,為一行改三個 primitive 的預設值,
弄壞既有 12 個正確 footer 的風險大於收益。**觸發條件**:當第二個元件需要自己的選單 footer(不是透過 SelectMenu)時,
就地做上面那個收斂,不要再複製第二行覆寫。在那之前,漂移由下面這支閘擋住 —— 它擋的是**結果**(像素),
不是寫法,所以就算有人用別的寫法也照樣抓得到。

**機械閘**:`scripts/gates/browser/overlay-footer-gutter-invariant.mjs` —— 掃全部 story,量的是**像素**(content-box 左緣)不是 class 字串;
有可對齊對象就比幾何(容差 1px),沒有就檢查內距是不是既有 token。對照組把每個 footer 推 7px,必須紅。同一支另量下方「SurfaceFooter」的按鈕三格(不撐滿、主要按鈕在最右且貼右緣、操作選取在左;對照組 `--break=stretch` / `--break=align` / `--break=selection`)。

錯誤示範(2026-09-17 當天實測):選單 footer 沿用 `px-loose`,按鈕左緣 33px、列前緣 29px,差 4px,肉眼看得出來。

## SurfaceFooter 左右內距的重述

規則留在 `overlay-surface.spec.md`「SurfaceFooter」。

- **Footer px = 浮層內容左邊界**(判準與完整對照表在上方「要對齊誰」,本處不重述):預設 `layout-space-loose` 對齊 SurfaceHeader title / SurfaceBody 內容左緣;內容左邊界由**列**定義時(選單 / list-as-region)覆寫成列在用的同一行 `px-[var(--item-px,var(--field-px))]`;兩者皆無時(欄位置中的挑選面板)才由面板自訂,必須用既有 layout token。
  **注**:**不要直接寫 `--field-px`** —— 那是 form-field 的 gutter(uiSize 家族),overlay chrome 不該伸手進去拿。要寫就寫 `--item-px`(owner:`packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」),它**是列的 gutter token**,只是預設值回退到 `var(--field-px)`;照抄 `components/Menu/menu-item.tsx` 那一行,footer 與列從此吃同一個來源。
  *(真正的界線不是「哪個 token 家族」,是「footer 要不要跟列吃同一個來源」;2026-09-18 更正前的矛盾寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。)*

## Overlay chrome 分級尺寸指標的舊清單

規則留在 `overlay-surface.spec.md`「Overlay chrome 分級尺寸 → `overlay-chrome-sizing.spec.md`(2026-09-27 抽出,獨立 SSOT)」。

「Overlay title typography canonical」(modal 16 / non-modal 14)、「為什麼 SurfaceHeader 是 padding-based(而非 fixed-h)」、「Size canonical」(per-overlay body 控件與 footer 按鈕尺寸)、「Chrome dismiss size canonical」(`data-unbounded` 負 margin 縮位)四節整段住在 `packages/design-system/src/patterns/overlay-surface/overlay-chrome-sizing.spec.md`;overlay-surface.spec.md只留這個指標(v1–v5 震盪歷史在 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

## Viewport-aware scroll chain:背景與必檢點原句、「Control + List 視覺對稱」一節

規則留在 `overlay-surface.spec.md`「Viewport-aware scroll chain invariant(2026-05-04 K11 升 SSOT)」。

> **背景**:Popover / HoverCard content 有高度上限(觸發點那一側的可用高,`maxHeight` 只能再往更矮調;公式與常數的唯一住處 `packages/design-system/src/tokens/elevation/elevation.spec.md`「浮層高度上限」)+ `flex flex-col overflow-hidden`,讓 viewport 太小時 header/footer 永遠 in-viewport,body 壓縮 scroll。但**中間任何 wrapper div 沒 forward `flex flex-col h-full` 就斷鏈**,SurfaceBody flex-1 失效,body 不會 scroll。
> **Dialog / Sheet 不走這條**(2026-09-11 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段):`--radix-dialog-content-available-height` 這個 CSS 變數**不存在** —— 它由 `@radix-ui/react-popper` 提供,而 Radix Dialog 不是 popper-based(全庫 grep 0 命中)。Dialog 的上限由 DialogContent 算(modal 的可用高 + 同一支 `capHeight`,`packages/design-system/src/tokens/elevation/elevation.spec.md`「浮層高度上限」),規則的 owner 是 `dialog.spec.md`「高度」段。
>
> **真實 bug(2026-05-04,Filter / Sort panel 斷鏈)**:經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段(同 meta-patterns M25 錨例)。

**DS-wide consumer 必檢點**:`grep '<PopoverContent\|<HoverCardContent\|<DialogContent\|<SheetContent'` 內第一層 wrapper 是否含 `flex flex-col h-full`(若該 panel 用 SurfaceBody)。Hook `check_pattern_invariants.sh` C.1(原 `check_overlay_panel_scroll_chain.sh` 已 folded)write-time 擋(2026-11-21 起 P0 exit 2,僅掃本次寫入的內容;例外 `// @scroll-chain-allow: <reason>`);DS-wide 全掃(上述 grep 必檢點)走 audit。

> **Control + List 視覺對稱 → 見overlay-surface.spec.md「When list 上方有 search / banner」**

→ 由 `tokens/layoutSpace/layoutSpace.spec.md` 規則 2 / 規則 4 表裡 unbounded region 那一列(無框清單靠自帶 py 撐、外面給 0)舉一反三到 search → list,不另立條文。

## 兩欄 dialog:出處與判讀的全文

規則留在 `overlay-surface.spec.md`「兩欄 dialog 組合 canonical(組合,不做元件;2026-07-10 user 原話「應該不需要變為 DS 元件吧?」,全文見下方第 4 條引的提案檔)」。

兩欄 dialog 涵蓋兩種:「左內容 + 右 metadata」(工作項詳情類)與「左導覽 + 右內容」(設定類,見下方「左導覽 + 右內容」;
2026-11-26 起納入本段)。兩種都**是產品層組合,不收進 DS 元件**——對齊
Atlassian(modal-dialog 無宣告式兩欄 API,官方以 composition 範例示範兩欄:[101-full-height-illustration.tsx#L85-L107](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L85-L107);
這個範例只證明「兩欄做成組合」,它的標題列與底部都放在左半欄裡、× 另外浮在右上角(同檔 [#L88-L110](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L88-L110)),
不是下方第 4 條「header 維持全寬」的依據)與 MUI(Dialog 無 split,[Dialog.js propTypes](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Dialog/Dialog.js#L378)
API,欄由 layout primitive 組)。DS 只 codify 組合鐵律(違規簽名由 consumer 防線
`check_consumer_app_invariants.sh` r3 機械攔;本 DS 範例的幾何由 `scripts/gates/browser/overlay-story-contract-invariant.mjs` R21–R24 量):

3. **欄底 footer(如 comment composer)釘在所屬欄內**(欄內 `SurfaceFooter` chrome),
   非 dialog 全寬 footer——對齊 Atlassian 官方兩欄範例把 ModalFooter 巢狀進左欄([101-full-height-illustration.tsx#L88-L106](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L88-L106))。留言框本身**常駐在原地**:DS 沒有「收起的留言框、點了才展開成編輯器」這種設計,留言 / 回覆輸入框就是一直顯示在原地的輸入框 + 送出鈕,不論放在對話框欄底、側欄或頁面(範例 `packages/design-system/src/components/Dialog/dialog.stories.tsx` ExtraLargeTwoColumn 的留言框)。出處:user 2026-11-26 第五輪決策卡 D1 留言(逐字,問句):「我們沒有收起的設計，那不是應該就是一個常駐在原地的輸入框嗎？」;協調者判讀為不做收合(問句的判讀 = AI)。
   **多行留言框的高度上限**(2026-11-27,產品 canary 回報 H24):會隨打字長高的多行留言框,**預設最大高度 160px**(與 AI 面板輸入盒同值:`packages/design-system/src/components/AgentPanel/agent-panel.tsx` 的 AgentPromptInput 文字框 `max-h-40`),
   超過在框內捲動,框外的版面不再被往下推;**產品可以調整**:用 Textarea 的 `autoSize={{ maxRows }}` 以行數設上限(`packages/design-system/src/components/Textarea/textarea.tsx`),或自己給別的上限值。
   單行的留言框(`Input`,例:DS 範例 ExtraLargeTwoColumn)不長高,不適用。依據:user 2026-11-27 回 H 批決策卡 H24b,逐字「最大高度可以設一個預設，但應該還是可以被消費者調整才對吧？然後高度可以照你建議」
   (建議 = 選項 A「統一 160px,跟 AI 面板輸入盒同值,超過就在框裡捲動」,選項文字由 AI 擬;前半句是問句,判讀為「要可調」= AI 判讀)。
4. **header 維持全寬**,分欄從 body 才開始;× 留在這條標題列右端(`packages/design-system/src/components/Dialog/dialog.spec.md`「關閉按鈕」)。
   依據照實寫(2026-11-26 更正):工作項詳情類的來源是 WM 實作(`WorkItemDetailDialog.tsx` header 全寬放 breadcrumb + prev / next,
   `governance/planning/2026-07-10-dialog-split-body-proposal.md:52`);同提案 :121 的「header/footer 全寬跨欄」是從兩家對話框元件
   「header/body/footer 三 slot」的形狀推出來的,不是讀到兩欄範例;2026-07-10 user 逐字只有「應該不需要變為 DS 元件吧?」(同提案 :4),
   沒有對這一條的原話。設定類由下方 C14 的 user 選擇定案,同類先例是 Salt 偏好設定對話框(頂端「Preferences」標題列與 × 跨全寬,
   下面左欄選單、右欄內容;<https://www.saltdesignsystem.com/salt/patterns/preferences-dialog>)。

**Archetype**(照抄結構,禁憑記憶手刻):WM `WorkItemDetailDialog.tsx`(產品實證,2026-07-08
拍板落地)/ DS 內部同構先例 `file-viewer.tsx` InfoPanel(`<aside class="w-80 shrink-0 flex-col
border-l border-divider">`)/ Atlassian [`modal-dialog/examples/101-full-height-illustration.tsx`](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L34-L42)
(per-column `flex:1 + minHeight:0 + overflow auto`)/ DS 範例 `packages/design-system/src/components/Dialog/dialog.stories.tsx#ExtraLargeTwoColumn`(「超大檔位:兩欄記錄詳情」)。完整研究引文 →
`governance/planning/2026-07-10-dialog-split-body-proposal.md`(元件化提案被 user 否決的紀錄)。

## 左導覽 + 右內容:決定、依據與判讀的全文

規則留在 `overlay-surface.spec.md`「左導覽 + 右內容(設定類,2026-11-26)」。

**決定(逐字)**:2026-11-26 第六輪決策卡 C14,user 選「A:頂部全寬標題列 + 左分類 + 右內容(右欄頂端可選標題 = 選中分類)」
(選項文字由 AI 擬、user 選定,意見欄空白)。上一輪推薦的
「左選單從頂端畫到底、右欄自帶標題列」撤回(只讀到一家,且要讓 × 離開全寬標題列,與 `packages/design-system/src/components/Dialog/dialog.spec.md`「關閉按鈕」衝突)。

- **左欄 = 分類導覽**:照overlay-surface.spec.md「List-as-region in overlay body」(從 body 頂起,上下留白由清單自己的 py 給,列自帶 `px-loose`);
  外觀同 Sidebar —— 列直接消費 Sidebar 的列元件(`SidebarGroup` / `SidebarMenu` / `SidebarMenuItem` / `SidebarMenuButton`),
  不手抄列幾何。依據:user 第五輪決策卡 C15 逐字「我不確定你程式上想要怎麼做比較 ssot,但視覺上肯定是要 ssot 的吧？類似概念或是操作應該都會跟 sidebar 長得很像？」
  (問句;AI 讀成「視覺跟 Sidebar 同一套」)。列元件要的 context 由 `SidebarProvider` 給,用預設尺寸、不傳 `size="sm"`(sm 只給頁面內次導覽與緊湊空間,`packages/design-system/src/components/Sidebar/sidebar.spec.md` frontmatter `sm.when`;Dialog body 屬 md 檔)(寫法同
  `packages/design-system/src/components/ScrollArea/scroll-area.stories.tsx#SidebarNav`);**不放 `<Sidebar>` 外框** —— 它是版面上的 Menu,對話框在 AppShell 裡打開時仍在
  AppShell 的元件樹裡,外框會去登記成 Menu(`packages/design-system/src/components/Sidebar/sidebar.tsx` 的 `Sidebar`)【AI 推導】。
- **右欄**自帶 `<ScrollArea>`(第 1 條)。頂端用選中分類的字當標題,要不要標頭元件看內容(`packages/design-system/src/patterns/header-canonical/header-canonical.spec.md`「何時不用」第 ② 題),兩種寫法都可以:
  (a)**欄內標頭** `DialogPaneHeader` + `DialogPaneTitle` —— 這一欄有自己的操作、標題列下要分頁時:不隨內容捲動、捲動區從它底下開始;
  沒有 × 與其餘規則住 `packages/design-system/src/components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」,本處不重述。
  (b)**文字標題** —— 只有標題時:用文字樣式、隨內容捲動;也可以省略(Salt 窄版圖右欄直接從說明文字開始)。標題 → 第一個設定照 `packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md`「標題區 → 內容」。
  依據:user 2026-11-27 H24a(全文逐字見下一條「兩欄頂端不要求對齊」的依據)【判讀:協調者 2026-11-27 依 H24a 字面:右欄用了標頭就照標頭原則 → 右欄可以用標頭】。
  × 仍只在全寬的標題列(第 4 條,`packages/design-system/src/components/Dialog/dialog.spec.md`「關閉按鈕」不變)。2026-11-27 前本條的舊寫法與撤回經過(M36、M8 跨類別外推)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
- **兩欄頂端不要求對齊**(2026-11-27,產品 canary 回報 H24:左欄第一列離標題列 8、右欄標題離 12,差 4):左欄照 Sidebar 的規則(清單自帶上下內距,`packages/design-system/src/components/Sidebar/sidebar.spec.md`),
  右欄照 `packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md`(內容區上方 = 規則 2,第一個是標題 / 欄位等一般元素 → `tight`;有欄內標頭時從標頭底下算起);右欄放了欄內標頭時,
  那一條照 `packages/design-system/src/patterns/header-canonical/header-canonical.spec.md` 的高度 / 內距 / 字級 / 底線(由 `DialogPaneHeader` 給,不另寫值)。兩欄的頂不為了彼此對齊而另開例外。
  依據:user 2026-11-27 回 H 批決策卡 H24a,逐字「確保左邊是 sidebar 右邊有按照 layout space 設計原則即可，若右邊有用到 header也是確保有維持header設計原則即可」。
  閘:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R25(右欄內容上方 = `tight`,md / lg;本 DS 兩則兩欄範例)。
- **子頁的返回鈕**(2026-11-30 定,待辦 BL-038;下游平台設定「通知 → 編輯 → 子頁」成立):右欄用欄內標頭,返回鈕在標題同一列最前面(`DialogPaneHeader` 的 `onBack`),規則與依據住 `packages/design-system/src/components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」。

**範例**:`packages/design-system/src/components/Dialog/dialog.stories.tsx#ExtraLargeSettings`(「超大檔位:兩欄個人設定」)。
**閘**:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R21–R24 量兩則兩欄範例(本節的設定類與上方的工作項詳情類)—— 標題列跨全寬、× 在標題列右端、
兩欄各自捲動、這兩則的右欄用寫法 (b)、沒有標頭,每列各有拆掉修法的對照組。

## 不屬本 primitive 的職責:高度與外殼 token 的舊寫法

規則留在 `overlay-surface.spec.md`「不屬本 primitive 的職責」。

- **viewport-fill 高度邏輯**:Dialog 特有,由 DialogContent 自己算;公式(用 `svh`、受所在區塊限制)只住 `packages/design-system/src/components/Dialog/dialog.spec.md`「最大高度(上限)」,body 怎麼捲照overlay-surface.spec.md「Body overflow canonical」(ScrollArea)。2026-12-11 前這裡寫 `calc(100vh - inset*2)` + `overflow-y-auto`,兩處都跟現行規格不同(BL-380 M-12)。
- **radius / border / shadow / bg**:浮層外殼職責,由 Dialog / Popover 的 Content 自己套(都套同一組 token:`bg-surface-raised` / `border-border` / `rounded-lg` / `shadow-[var(--elevation-200)]`——由本段記錄共同 consumer contract,並遵循 `packages/design-system/ds-canonical/rules/ui-development.md`「Token 命名 4 條硬規則」,不另外抽 primitive)。

## 浮層疊浮層的關閉規則:改成判準表前的原段

規則留在 `overlay-surface.spec.md`「A11y 預設」。

overlay-surface 是 **layout pattern**(`SurfaceHeader` / `SurfaceBody` / `SurfaceFooter`),不持有互動行為 — a11y 大宗在 consumer overlay primitive(Dialog / Sheet / Popover / HoverCard)上,由 Radix 處理:

- **Role + ARIA**:`Dialog.Content` / `Sheet.Content`(皆 wrap Radix Dialog)自帶 `role="dialog"` + `aria-labelledby`(連 DialogTitle id)+ `aria-describedby`(optional Description)。**modality 機制**:Radix 不發 `aria-modal` 屬性,而是用 `hideOthers`(把背景 sibling subtree 套 `aria-hidden`)+ `RemoveScroll` 達成 modal — 對齊 WAI-ARIA APG「aria-hidden on background content」做法(APG 指出 `aria-modal` 的 AT 支援不一致,hideOthers 較穩健)。`Popover.Content` 同樣 wrap Radix(non-modal,Radix `modal` 預設 false)且**也帶** `role="dialog"`(Radix non-modal dialog,APG sanctioned)——Tab 在面板裡繞圈但滑鼠點外面可離開(見下一條)、**不**自動 `aria-labelledby`(consumer 需自設 `aria-label`)。`HoverCard.Content` 才是真的**無 role**(Radix react-hover-card 不發任何 role)
- **Focus trap / Tab 走向**(2026-09-25 更正經過,待辦總帳 B11 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段):**對話框型浮層 Tab 留在裡面** —— Dialog / Sheet 是 modal trap(Tab 繞圈,滑鼠點外面也出不去);Popover 也在面板內繞圈,但點外面可離開並關閉(細節見各自「A11y 預設」)。依據 W3C「Like non-modal dialogs, modal dialogs contain their tab sequence.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L29-L30>)。**選單類浮層 Tab = 收起並往下走**(DropdownMenu、單選下拉;規則住 `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」)。HoverCard 焦點不進卡片(Radix 把卡片內可 Tab 節點設 `tabindex="-1"`),Tab 從觸發元素照頁面順序走
- **Esc / 點外面關閉**:Radix 處理(可被 `onEscapeKeyDown` / `onPointerDownOutside` 攔截)。浮層疊浮層時點外面與 Esc 一樣一層一層關:點在外層上(裝著它的面板)、點在同一個外層裡的另一個欄位(連同那個欄位掛在另一層的零件)= 內層的外面;攔截只准認「這個元件自己的零件」—— 以**元件樹**認(這一下事件有沒有經過這個元件,含它 portal 出去的零件;Radix 判斷「按在這一層裡」也是這樣認),不得以「按在任何一層浮層裡」或「按在不裝著它的那一層」代替(判準 `packages/design-system/src/lib/composite-field-focus.ts` `useOwnTreeEvents`;2026-11-03 SelectMenu / InlineEdit 修前就是前一種代理,讓面板裡的選單點外不關)。**只多認一種(2026-11-24)**:從這一層開出來、畫在它元件樹外的另一層 —— **錨點在這一層裡、而且比這一層晚開**(含它再往下開的層,鏈上每一層都要比這一層晚開)—— 算這一層的內部:點它、焦點搬進它都不關這一層;Esc 照舊一次一層(Radix 只有最上層收 Esc,跨元件樹也成立;新的一層剛開、下面還沒重繪時由 `packages/design-system/src/lib/overlay-escape.ts` 交給它);點兩層以外全關。典型:清單浮層點一項,產品在那一項旁邊開詳情(`packages/design-system/src/components/Popover/popover.spec.md`「禁止事項」允許的第 (2) 種用法;Calendar 把被點的那一列交給 `onEventClick` 當錨點)。兩個條件缺一不可:只看錨點,一個先開著、後來被改錨到這一層某一列的浮層會被誤認;只看先後,一個晚開但錨在頁面別處的浮層會被誤認 —— 同樣不得放寬成「按在任何一層浮層裡」。判準 `packages/design-system/src/lib/overlay-nesting.ts` `isInChildLayer`(PopoverContent 在 `onInteractOutside` 問;Popover / DropdownMenu(含子選單)/ HoverCard 的內容都登記開啟順序與錨點);**「按在哪一層」照按下那一刻認**(2026-12-03 BL-214):Radix popover 1.3 起把點外關閉延到 click 才判,到那時第三層選單已經選完關掉 —— 照判的那一刻認會認不到、清單被關(消費端裝到範圍內最新版實測)。閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` N 列(對照組:不認、放寬成任何一層、只看錨點、只看先後、只認一層、照判的那一刻認,各自紅;最後一種只在延後判的 Radix 上分得出來,CI 以範圍內最新版那棵樹跑)。**延後判的那一下不准弄丟(2026-12-05 BL-261)**:同一下點擊在 click 冒泡到 document 之前就掛上蓋全頁的層(例:AgentPanel 歷史列的刪除鈕開刪除對話框),@radix-ui/react-dismissable-layer 1.2.2 會把等著 click 的點外關閉丟掉、這一層永遠不關(本機在它的 dist 插記錄點實證;鎖檔的 1.1.11 在按下那一刻就判完,沒有這個洞)→ PopoverContent 只補「弄丟」的那一種、照 Radix 本來的順序處理(`packages/design-system/src/components/Popover/popover.tsx` `useDroppedOutsidePress`;閘 `scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs` A-rename / A-delete,版本相依突變 `popover-dropped-press-unguarded` 只在延後判的樹上紅)。**剛打開就按在外面也算**:Radix 掛上後要等一個計時器才開始聽,主執行緒忙時緊接著的那一下沒有人收到 → 不擋背景的浮層(選單、Popover 與用它做的下拉 / 日曆)由 `packages/design-system/src/lib/overlay-early-press.ts` 補上、照同一個順序處理;Dialog / Sheet 不補(這麼早的一下是衝著蓋住前的畫面按的)。閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` 的 `*-blank-at-open`。世界級:Radix 判斷「按在這一層裡」以元件樹認(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/dismissable-layer/src/dismissable-layer.tsx#L221-L296>);FullCalendar 與 React Big Calendar 的「+more」清單外按下滑鼠就關,開發者自己開的詳情一被點,清單就關(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/common/MorePopover.tsx>、<https://github.com/jquense/react-big-calendar/blob/master/src/Month.js>);Google Calendar 從當天總覽點事件,詳情開在總覽旁、總覽留著、Esc 一次只關最上層(實測公開 embed:<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>)。來源:總帳 C4 user「我覺得可以照你建議，但我好奇我們DS為何要禁止浮層開浮層？…」,採納的建議(AI 擬)= 從清單點事件、在旁邊再開詳情浮層;總帳更正 #4(`onEventClick` 那條路清單也不先關)與「錨點在這一層裡、比這一層晚開」這條判準【AI 判定,工程決策】 **modal 另多認一種(2026-12-16,BL-481)**:按在畫在遮罩上面、不屬於這一層的東西(Toast、使用端疊在遮罩上的元素;依據 `packages/design-system/src/components/Dialog/dialog.spec.md`「並存」遮罩那一條與 Toast「落點」〔UD-H31〕,見 elevation.spec.md 同段)不算點外面、不關 modal —— 判準是按下那一點遮罩在目標底下(`packages/design-system/src/lib/overlay-modal-mask.ts`),不以「按在哪一種元件上」代替;按在遮罩本身照舊關。規則與出處 → `packages/design-system/src/tokens/elevation/elevation.spec.md`「疊放順序」的「畫在遮罩上面的就能操作」。
- **AutoFocus on open**:`PopoverContent` 預設已接好(`packages/design-system/src/components/Popover/popover.tsx` `handlePopoverOpenAutoFocus`:找 body 第一個表單控件,跳過 close X 避免 tooltip leak;規則 `packages/design-system/src/components/Popover/popover.spec.md`「A11y 預設」開啟焦點),consumer 要別的落點才傳自己的 `onOpenAutoFocus`。Dialog / Sheet 的開啟落點住 `packages/design-system/src/components/Dialog/dialog.spec.md`「A11y 預設」的「開啟落點」。欄位類浮層(Select / Combobox / DatePicker / TimePicker)的落點住 `packages/design-system/src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三。2026-12-09 前本句寫「consumer 自管」,已過期

**SurfaceHeader Title 可被 ARIA 關聯**:consumer 把 `id` 傳到 SurfaceHeader 的 Title 元素,Radix Content 用 `aria-labelledby={id}`。本 pattern 不強制 id naming(consumer 自決)。
