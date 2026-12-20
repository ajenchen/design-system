<!-- @benchmark-cited: D5 retrofit 2026-05-18 — blanket retract removed; body 有多家世界級對照,附一手來源,未附的段落在該段自行標明(2026-12-06 更正:原寫「verified 0 world-class DS claim in body」,與內文多家對照不符)。 -->

# Inline Action 設計原則(SSOT)

**Layout Family**:non-family(hosted inline element,無 own layout — 由宿主 family 1/4 提供)。

**定位**:嵌入在其他元件內部的互動觸發點(Tag dismiss / Field endAction / Row suffix action)。不是獨立 Button,由宿主元件渲染 + 控制。

**本 spec 是 Inline Action 的獨立 SSOT**(2026-04-24 從 `item-anatomy.spec.md` 抽出,避免單一 spec 過長)。Row primitive 結構走 `item-anatomy.spec.md`;本 spec 含「確定用 Inline Action」後的完整視覺 / API / predicate / same-row consistency 規格。

### 視覺規則

1. **Icon 視覺尺寸跟隨宿主 tier**，排版以 icon 為準
2. **平時透明**，視覺上等同靜態 icon
3. **Hover 時顯示背景色區域**，提示可點擊。背景色區域 = icon + 2px（直徑，即每邊 +1px），不影響排版（用 absolute positioning 或 negative margin 溢出）

### 互動狀態

與 Button text variant 一致：

| 狀態 | 背景 | 過渡 |
|---|---|---|
| 預設 | transparent | — |
| hover | `bg-neutral-hover` | **瞬間**(不寫過渡;owner = `tokens/motion/motion.spec.md`「hover 回饋不做過渡」,user 2026-09-10 拍板,原話逐字見該段)|
| active(mouse down) | `bg-neutral-active` | **瞬間**(同上,底色一律不過渡)|
| **overlay 開啟**(`data-state=open`)| **同 host hover**(該元件 hover 什麼樣就維持) | **瞬間**(同上)|
| focus-visible | `outline: 2px solid var(--ring)`,**往外**(offset +2px,吃 `styles/base.css` 全域規則,元件不寫任何 class) | focus-canonical「問題二」:2026-09-10 逐站點實測 —— 26 個真實站點 × sm/md/lg,四周最小淨空 5–192px(最小值 4.00 = Breadcrumb 兩側分隔符,canonical「4.00 算放得下」),DPR2 逐像素數框帶零裁切。**列不裁它**:截斷是 label 自己的 `truncate`(兄弟節點),不是祖先。**Tag 宿主**(h-6 + 1px 邊框 + `overflow-hidden` → 淨空 3px、sm 1px)依 canonical「往內由外層元件承擔」,那一處的 `focus-ring-inset` 在 `tag.tsx` TagDismiss(先前誤把這個量測套到整個元件種類的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。對照 SidebarMenuAction 同樣往外 |
| 宿主 disabled | 不渲染 inline action | — |
| 自身停用(宿主可用、這一顆不能按:原生 `disabled` 或 `aria-disabled`,例:欄位顯示面板鎖住的欄)| 圖示 `text-fg-disabled`、游標 `not-allowed`;滑過 / 按住**不變色、不出底色**(釘在靜止,consumer 傳的 `hoverBgClassName` 也不掛)。同 `components/Button/button.spec.md`「停用不給互動回饋」、`components/Menu/menu-item.spec.md`「disabled item 不可有 hover 效果」;實作 `item-anatomy.tsx` `ItemInlineActionButton` 停用時不掛 hover / active class | — |

**Loading(明文 N/A)**:inline action **無 loading 態**——icon 級靶子沒有空間承載 spinner 且換渲會位移幾何,故不設 `aria-busy` / spinner surface。async 動作(row approve / retry / API delete)兩條路:(a) 觸發後由宿主層呈現 in-flight 結果(row pending 樣式 / Toast / optimistic update);(b) 需要使用者可感知的進行中狀態 → **升級為 `<Button loading>`**(行為見 `components/Button/button.spec.md`「loading」段),不用 inline action。double-trigger 防護由 consumer handler 冪等 / 重入 guard 承擔(對齊 `form-validation.spec.md`「Double-submit 防護」)。

**Overlay trigger canonical**(2026-04-29 訂 / 2026-05-02 改 / 2026-05-05 prop 化):trigger 透過 `asChild` 作 DropdownMenu / Popover / Tooltip / HoverCard trigger 時,Radix 自動 set `data-state="open"`,**trigger 維持 host hover 樣式**直到浮層關閉。採**狀態極簡**(不另開「開著」的第 4 個 token);避免 state 增生 + 跨 host(neutral / colored)規則同步。**滑過才出現的 trigger(`ItemSuffix hoverReveal`)在浮層開著時也維持看得見**:指標離開那一列,⋯ 不消失(2026-12-02,BL-173;修前透明度 0、選單指向一顆看不見的鈕)。判準認 trigger 的 `aria-haspopup` + `aria-expanded="true"`(浮層才寫、就地展開的 Collapsible 不寫 `aria-haspopup`),一份住 `item-anatomy.tsx` `REVEAL_WHILE_POPUP_OPEN`;閘 `scripts/gates/browser/hover-reveal-open-menu-invariant.mjs`。

**2026-05-05 修正:overlay vs in-place 語意分離**。`Radix Collapsible.Trigger` 也 emit 同 `data-state="open"`,但語意完全不同(展開內容**接在下方非 floating**,user 不需追溯)。所以 `ItemInlineActionButton` 的「開著 = host hover」只認 `overlayTrigger?: boolean` prop,**default `false`**(事故經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。consumer 顯式宣告:

| Consumer 場景 | `overlayTrigger` |
|---|---|
| `<DropdownMenuTrigger asChild>` / `<PopoverTrigger asChild>` / `<TooltipTrigger asChild>` / `<HoverCardTrigger asChild>` | `true`(opt-in) |
| `<CollapsiblePrimitive.Trigger asChild>` | `false`(default) |
| 純 onClick handler / drag handle / dismiss X | `false`(default) |

適用範圍:本節的「開著 = host hover」只管**按鈕類觸發**(inline action / Button)。**欄位(Field 家族)不適用** —— 欄位自己的浮層開著時維持聚焦的框,唯一出處 `components/Field/field.spec.md`「Field state machine SSOT」(2026-11-12 前這一句把本節延伸到欄位外框,已退役;退役紀錄在該檔)。Button 變體的 `data-[state=open]` 規則目前**未 prop 化**(latent — Button 從未被當 `Collapsible.Trigger` asChild 包覆,故無 active bug);若未來出現 Button 包覆 Collapsible 場景,同 prop 化處理。

### Icon 色彩（按 host 分兩類,2026-04-21 D6 矛盾解）

Inline action icon 色彩規則 **依 host 是否有自帶色彩分兩支**。共同精神:inline action 視覺融入 host — neutral host 的融入方式是「退到 muted」,colored host 的融入方式是「接收 host 色」。

**預設（neutral host）**:預設 `fg-muted`,hover / active 時變 `fg-secondary`(**往前一階,不跳階**;2026-07-30 原記 user 拍板〔UD-J08〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)
- **階梯 root invariant**:`fg-muted`(neutral-7)→ `fg-secondary`(neutral-8)→ `foreground`(neutral-9)。弱化 icon 只走一階;rest 已是 `fg-secondary` 的整列 / 文字 hover(如 `chip.tsx` / TreeItem row)→ `foreground` 同樣是一階,合規
- **世界級對照**:Fluent 2 `packages/tokens/src/alias/lightColor.ts`——`neutralForeground3Hover` 就等於 `neutralForeground2` 的值(grey[26]),`neutralForeground2Hover` = grey[14](https://github.com/microsoft/fluentui/blob/master/packages/tokens/src/alias/lightColor.ts);MUI `Chip.js` deleteIcon `alpha(text.primary, .26)` → hover `.4`(不到底,https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Chip/Chip.js)。Ant Design Tag close(`colorIcon` .45 → `colorTextHeading` .88)是唯一全跳,其 rest 值遠淡於本 DS `fg-muted`,travel 空間不對等,不採([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/style/index.ts#L73-L81))
- **token 層 rule owner**:`tokens/color/semantic.css` 檔頭註解框「弱化 icon hover 後變 `fg-secondary`(neutral-8)」那一行——本段與該行為同一 invariant 的兩個 home,禁互相漂移(機械強制:`check_pattern_invariants.sh` C.5)
- 適用:Field endAction（Input clear button）/ TreeItem inline action / Menu inline action / DropdownMenu trigger inline action 等 **neutral 容器內**的 inline action
- 語意:utility icon 是輔助操作,預設退到背景,hover 時提示可操作

**例外（colored host）**:**繼承 host 文字色**（非 `fg-muted`）
- 適用:**Tag dismiss** / 未來任何 **宿主自帶 branded / categorical 色彩** 的 inline action
- 語意:宿主 bg 有色（Tag subtle blue 底 + blue-text 文字）,inline action icon 用 `fg-muted` 會視覺不連貫（視覺斷裂 / 顏色不連貫）;繼承 host 文字色維持「一個整體視覺單元」
- Hover / active 背景**依 host 深淺分支**(2026-07-07 補措辭缺口,對齊 tag.spec + code 既有行為):**solid** colored host → 同色系 hover / active token(Tag solid blue dismiss → `--blue-hover`;solid neutral → `--inverse-neutral-hover/active`);**subtle** colored host(categorical step-1 淺底)→ 維持預設 `--neutral-hover/active`——淺底上中性遮罩對比即足,同色系 step-1 遮罩幾乎不可辨。逐 variant 對照表 SSOT 見 `tag.spec.md`「Dismiss 行為(Inline Action 客製)」段

**判斷法**:宿主 bg 是 surface / transparent（neutral）→ 走預設;宿主有 branded / categorical 色彩 → 走 colored host 例外。

**現況清單**:
| Host | 規則分類 | Icon 色 |
|------|---------|--------|
| Field / Input / NumberInput / DatePicker / Combobox endAction | neutral host | `fg-muted` → `fg-secondary` |
| TreeItem / Menu / DropdownMenu inline action | neutral host | `fg-muted` → `fg-secondary` |
| Tag dismiss(**neutral subtle**) | **neutral host** | `fg-muted` → `fg-secondary`(`bg-secondary` 是中性宿主,依上方判斷法走預設分支;2026-07-30 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)|
| Tag dismiss(**有色 variant / solid**) | colored host | 繼承 Tag 文字色 |

### 尺寸對照

| 宿主 | Icon 視覺 | Hover 背景 | 圓角 | 可點範圍 | 排版佔位 |
|---|---|---|---|---|---|
| Tag sm (20px) | 16px | 18px | rounded-md | 18px | 16px |
| Tag md/lg (24px) | 16px | 18px | rounded-md | 18px | 16px |
| Field sm/md | 16px | 18px | rounded-md | 18px | 16px |
| Field lg | 20px | 22px | rounded-md | 22px | 20px |
| TreeItem sm/md | 16px | 18px | rounded-md | 18px | 16px |
| TreeItem lg | 20px | 22px | rounded-md | 22px | 20px |
| Panel list row(visibility / sort / filter panels)| 16px | 18px | rounded-md | 18px | 16px |

**「可點範圍」欄恆等於「Hover 背景」欄**(user 2026-09-24 逐字:「重點是要讓inline action 的可點擊範圍跟其hover底色一樣吧？都是18*18」)——
那塊底色就是使用者看得到的形狀,看得到的每一點都要點得到。跨元件規則與唯一例外的 owner = `ds-canonical/references/hit-area-canonical.md`;
本表只放本元件的值,不重述規則。**排版佔位不變,仍是 icon 尺寸**(16 / 20):多出來的 2px 靠溢出(absolute / negative margin)承擔,不吃版位 —— 見上方「視覺規則」3 與下方 Consumer wrapping rule。

**Consumer wrapping rule**:`ItemInlineActionButton` 在列 / 格裡的排版寬 = 排版佔位(sm/md=16,lg=20),**禁止自訂為 24 / 28**(過大會在 cell 留 phantom space;歷史:DataTable header 24 → 16,2026-04-29)。**滑過才出現的不預留位置**:沒出現時寬 0、內容用滿整列 / 整格,出現時內容截斷讓位(2026-12-03 user,BL-221);規則與唯一實作 → `row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」(包 `ItemSuffix hoverReveal`,不要自包 opacity wrapper)。

### 多個 Inline Action 並排

當一個宿主有多個 inline action(如 Select 的 clear X + ChevronDown,或 TreeItem 的 ⋯ + ＋)時:

- **間距**:`gap-2`(8px)——跟 fieldWrapperStyles 的元素間距一致(Select 的 clear X 和 ChevronDown 就是 gap-2)
- **對齊**:全部垂直置中在同一行(`flex items-center`)
- **出現時機**:全部一起出現(TreeItem 的 hover-reveal 是同時出現所有 action,不逐個);**瞬間出現、不淡入**(owner = `tokens/motion/motion.spec.md`「hover 回饋不做過渡」,2026-09-26 延伸到滑過才出現的按鈕;實作 = `item-anatomy.tsx` 的 `SUFFIX_HOVER_REVEAL_BY_GROUP`);沒出現時整組不佔位(`row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」)

### API 設計

Inline action 由宿主元件渲染，消費者只需宣告 intent：

```tsx
// ❌ 舊：消費者自行決定 Button size、icon size
<Input endAction={<Button size="xs" iconOnly startIcon={X} aria-label="清除" onClick={...} />} />

// ✅ 新：宣告式，Field 自己根據 size tier 渲染
<Input endAction={{ icon: X, label: '清除', onClick: handleClear }} />
```

Field 內部根據自己的 size 決定 icon 尺寸、hover 背景大小、視覺層級。消費者不需要知道這些。

**一顆或多顆、單顆停用**(0.1.0-beta.168):Field 的 `endAction` 收一顆或一個陣列(`InlineActionConfig | InlineActionConfig[]`;Row 家族的 `inlineActions` 本來就是陣列,下方「Escape hatch」host 表)。陣列每一顆都是同一支 `ItemInlineAction`,所以尺寸、右緣距離、色、滑過、焦點框、提示、aria-label 與清除 × 完全同一套;顆與顆之間 = 上方「多個 Inline Action 並排」的 `gap-2`(就是外框的元素間距),陣列順序 = 畫面左到右。單顆暫時不能按 → 那一顆傳 `disabled: true`:長相照「互動狀態」表「自身停用」列,走原生 `disabled`(Tab 跳過;滑過仍出提示,同 `../../components/Button/button.spec.md` 沒給停用原因的原生停用);宿主停用 / 唯讀時整組照舊不渲染。

```tsx
// 尋找列:清除 + 上一筆 / 下一筆,沒有相符結果時上下兩顆停用
<Input
  value={query}
  endAction={[
    ...(query ? [{ icon: X, label: '清除', onClick: clear }] : []),
    { icon: ChevronUp, label: '上一筆', onClick: prev, disabled: matchCount === 0 },
    { icon: ChevronDown, label: '下一筆', onClick: next, disabled: matchCount === 0 },
  ]}
/>
```

### 實作要求

- 必須是 `<button>` 元素，不是 `<span>` + onClick
- 必須有 `aria-label`
- 必須有 `cursor-pointer`——可點擊的元素必須有明確的游標指引
- 必須有 Tooltip（`label` 欄位同時作為 `aria-label` 和 tooltip 內容）——icon-only 控件沒有可見文字，tooltip 是使用者理解功能的唯一視覺提示
- 宿主 disabled 時不渲染（不可操作就不該暗示可以操作）

### Predicate:Inline Action vs Button iconOnly(canonical)

DS 跨元件 icon action primitive 的 canonical。接到 icon 相關決策,跑下面決策樹。

#### 三種 icon primitive 的身份

| Primitive | 定義 | 實作 |
|-----------|------|------|
| **Decorative indicator** | 純視覺提示(點了不做事,host 是 click target)| Host 內 `<Icon aria-hidden pointer-events-none />` |
| **Inline Action** | **可點擊的 icon**,embedded 在 host 內部(content flow / chrome padding)| `ItemInlineAction` / `ItemInlineActionButton`(詳下方 API 區)|
| **Button** | **獨立按鈕**,有 chrome,可參與 action group | `<Button iconOnly />`(詳 button.spec.md)|

#### 決策樹(3 步)

```
Q1. icon 點了要做事嗎?
    ├─ 否 → Decorative indicator(host 內 <Icon aria-hidden />,本 spec 不討論)
    └─ 是 ↓
Q2. 位置在哪?
    ├─ Host 內部(chrome padding / content flow / row inline suffix)→ Inline Action
    ├─ Row 獨立 action slot(跟 content 視覺分開,有獨立 column/分隔線)→ 看 Q3
    └─ Action group region(toolbar / chrome corner / standalone)→ Button
Q3. Row 多大?
    ├─ ≤ 24(compact / xs row)→ Inline Action(Button xs 24 填滿 row,無呼吸)
    └─ ≥ 28(sm/md/lg row)→ Button iconOnly xs(固定 24,不隨 row 放大)
```

#### Row action 絕對值 cap(核心原則)

**Row dedicated action 永遠 ≤ 24px**(固定小尺寸 icon button),不隨 row tier / row height 放大。超過 24 action 會搶 content 視覺焦點,違反「資料 > 行動」的視覺階層。

#### 3 條關鍵補充

1. **Inline Action 不參與 action group 規則** — 沒有 Button 的 variant chrome / Separator 分群 / size 對稱要求;只是 host 內部 tap target
2. **Button 必對齊 action group 規則** — 同 size、Separator 分群(詳 `patterns/action-bar/action-bar.spec.md`)
3. **Dismiss X(close)特殊弱化** — Inline Action default 已 `fg-muted`(hover 一階 `fg-secondary`);Button 需加 `dismiss` prop 才 override(詳本 spec 下方 dismiss 節)

#### Real case 表(所有 DS 用法一覽)

| Host | Context | Primitive | Why |
|------|---------|-----------|-----|
| Input / NumberInput / Combobox clear X(Input / NumberInput 由使用端經 `endAction` 傳入,`../../components/Input/input.spec.md`「endAction 的常見模式」清除內容;Combobox 與 Select / DatePicker / TimePicker / LinkInput(2026-11-21 起)是內建 `clearable`,× 同一顆 `FieldClearButton`,PeoplePicker 轉發 Select / Combobox)| Field chrome padding | Inline Action | Embedded |
| Input 尋找列的上一筆 / 下一筆(使用端經 `endAction` 陣列傳入,與清除 × 並排;沒有相符結果時停用,上方「API 設計」)| Field chrome padding | Inline Action | Embedded,與同框的清除 × 同一類(下方「Same-row consistency rule」)|
| Tag dismiss X | Pill body | Inline Action(colored host 繼承色)| Embedded |
| Menu / TreeView / SidebarMenuButton / SelectionItem suffix | Row inline flow | Inline Action | Inline with content |
| SidebarGroup header chevron | Aux toggle | Inline Action | Inline header toggle |
| **Accordion 標題列 ChevronDown**(`accordion.tsx#AccordionTrigger`,`aria-hidden`)| 整條標題列就是開合按鈕(Radix `AccordionPrimitive.Trigger`)| **Decorative**(不是 action)| 決策樹 Q1「icon 點了要做事嗎?」否(本節「決策樹(3 步)」Q1):點 chevron 等於點標題列,host 是 click target(「三種 icon primitive 的身份」表 Decorative indicator 列);對照 SidebarGroup header chevron —— 那顆自己是可點的 toggle,所以是 Inline Action(2026-10-01 補列,待辦總帳 N81)|
| Select ChevronDown / DatePicker Calendar / Combobox ChevronDown | Field chrome(裝飾)| **Decorative**(不是 action)| Click falls through;host 是 trigger |
| **FileItem compact**(row 24)| Row slot | Button xs iconOnly(`var(--field-height-xs)`,放在列尾一行高格子 `line-slot` 裡置中溢出)| 2026-04-23 user 統一 rich + compact 同 primitive,不撐高 row(見 file-item.tsx 註解)|
| **FileItem rich**(row 56 sm/md rich)| Row slot | Button xs iconOnly(24 固定)| ≤ 24 cap,不放大 |
| **DataTable header cell internal**(sort indicator / ⌄ menu / filter funnel / pin)| Header cell host internal | **Inline Action**(`ItemInlineActionButton` asChild for DropdownMenu)| Embedded inline,跟 label 一體 |
| **DataTable body cell internal — 編輯態、欄位自帶的**(clear X / ⌄ / 日曆等 endAction)| Cell content host internal | **Inline Action**(自動繼承 Field family endAction)| Field display 元件已對齊 |
| **DataTable body cell internal — 檢視態滑過才出現的動作**(網址格 / 標題格的「編輯」;自訂格的動作;以後的複製同一列)| Cell content host internal | **Button iconOnly `variant="text"` `size="xs"`**(24、無框;多顆 `gap-2`;**一格最多兩顆**,第三顆起收進「⋯」選單;出現時浮在字上、不讓位,被蓋住的字淡出 → `./row-suffix.spec.md`「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」,2026-12-06 BL-251)。單一主人:LinkInput 依模式自己換(欄位編輯態 = Inline Action、表格格 naked × view = 這顆),放在自己外殼裡的 `ItemSuffix`;表格只管出現時機(`hoverReveal`)| user 2026-10-28「Q4用乙'」;理由同 user 2026-10-28「原因在於cell一般狀態hover時其實本來就跟field control hover時是不同的交互（一個是edit按鈕hover時才出現來確保好點擊，一個是edit按鈕本來就是常駐的），那應該也沒有必要要長得一樣吧」…「而且也可以讓同一個row的action看起來都是視覺一致的」。前例:FileItem 行內槽裡滑過才出現的 Button text xs(`../../components/FileItem/file-item.tsx` hoverAction)、列操作欄 ⋮(`../../components/DataTable/data-table.spec.md`「Row actions 一律 `Button iconOnly variant="text" size="xs"`」)|
| **DataTable row dedicated action column**(編輯 / 刪除 / 更多 ⋯)| Row dedicated column | Button xs iconOnly(24 固定)| ≤ 24 cap;有獨立 column divider 視覺分離 |
| **Breadcrumb 中段折疊 ⋯**(`BreadcrumbEllipsis`)| BreadcrumbList row inline flow(host 內)| **Inline Action**(`ItemInlineActionButton` `size="md"` + `overlayTrigger` + asChild for DropdownMenuTrigger)| Embedded inline,跟 BreadcrumbLink 同 row;14-16px text row(compact tier);click 展開 DropdownMenu(2026-05-10 重寫,自刻 button retired)|
| **Dialog / Sheet / Popover / Alert corner close** | Chrome corner | Button iconOnly `dismiss`(size sm)| Action group region |
| **Toolbar commands**(FileViewer zoom / editor bold)| Toolbar | Button iconOnly xs / sm(`../../components/Button/button.spec.md`「xs 的專屬用途」;FileViewer 縮放群用 sm)| Action group region |
| FileViewer / rich text editor formatting group | Toolbar action group | Button iconOnly 同 size + `ButtonDivider`(`../action-bar/action-bar.spec.md`「分隔線幾何」;2026-11-26 前的舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)| Action group 完整範例 |

#### Content-role vs action-role 分層(附補充原理)

Row 內元件分兩類,**size 規則不同**:
- **Content-role**(display 資料):`<Input mode="view">` / Badge / Avatar / Tag → size 對應 row tier(sm row → sm)
- **Action-role**(互動觸發):row action icon → **固定 ≤ 24**,不參與 content size-pair

Row action 的 affordance 是「次要功能」,不是 primary CTA。Button chrome 過度強調;用 **Button xs 24 固定** 提供 command affordance 但不侵蝕 content hierarchy。

### Same-row consistency rule(防混用)

**同一 row 所有 icon action 必同一類**(不混 Inline Action + Button)— 消除 box size 不一致造成 gap 斷裂(InlineAction 16+18 vs Button text sm 28),以及圖示顏色不一(Inline Action 預設 `text-fg-muted`,item-anatomy.tsx `ItemInlineActionButton`;Button text 是 `text-foreground`,button.tsx text variant)。

**範例(panel list row 內 inline action)**:
```
✅ DataTable column visibility row(panel list):
[⋮⋮ drag] [label] [👁️ toggle]   ← 全 ItemInlineActionButton size=md(16+18 hover bg)

❌ 混用 anti-pattern:
[⋮⋮ ItemInlineActionButton] [label] [Button text sm Eye 28x28]  ← box size 不一致 gap 斷裂
```

**chrome corner action group(Alert / Toast / Dialog / Popover header corner)** 屬 **Button family**(action group region,不是 inline action)。Canonical 不在本 spec — 詳:
- 尺寸:`patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」(overlay sm + v5 trick / banner xs explicit)
- variant / divider:`patterns/action-bar/action-bar.spec.md`(corner action group)

### 邊界案例

- **帶可見文字 label 的觸發**:不是 Inline Action — Inline Action 必 icon-only(label 走 tooltip + `aria-label`,見「實作要求」);需要可見文字 → `Button`(text / tertiary)。
- **Dark mode**:hover / active / fg 全走 semantic token(`--neutral-hover` 等)自動 adapt,Inline Action 不 own dark token;colored host 的繼承色由 host token 處理(見 `tag.spec.md`)。

### Inline action 共用元件(`ItemInlineAction` / `ItemSuffix`)

Canonical 實作於 `item-anatomy.tsx`,匯出 `ItemInlineAction` / `ItemInlineActionButton` / `ItemSuffix`(從 `RowSizeContext` 自動查 icon size / hover bg / tooltip / aria-label / fg-muted → `fg-secondary` 全內建)。`ItemInlineAction` / `ItemInlineActionButton` 自 0.1.0-beta.168 起公開(root 入口匯出),用途只有一個:使用端在宿主 slot 裡畫框內小鈕(下方「Escape hatch」規則);宿主自己畫的那幾顆照舊由宿主渲染。

```tsx
// 單一 action
<ItemInlineAction action={{ icon: X, label: '清除', onClick: handleClear }} />
// 多個 + hover-reveal
<ItemSuffix hoverReveal>{actions.map((a) => <ItemInlineAction action={a} />)}</ItemSuffix>
```

**Host 走宣告式 API**(`inlineActions?: InlineActionConfig[]` / `endAction?: InlineActionConfig | InlineActionConfig[]` prop)— 不自刻 button JSX。已遷移:`SidebarMenuButton` / `Input` / `NumberInput`(input.tsx / number-input.tsx 用 endAction InlineActionConfig,一顆或陣列)、`Tag`(2026-05-01:宣告式 `onRemove` + 內部 `ItemInlineActionButton`,見 tag.tsx)。`LinkInput` / `Combobox` 屬下方「不適用清單」(右側 chrome 獨佔),內建 inline action 已直接消費 `ItemInlineAction` primitive——無 pending。

### Dismiss canonical — X close only

**Dismiss 語意嚴格定義**:「**關閉 surface / 忽略訊息**」— **只屬 X(close)icon**。

**不是 dismiss 的情境**(常被誤判):
- Trash / Delete / Remove — destructive action(破壞性移除),不是 dismiss
- Clear — 欄位清空(value 設 empty,元件本身不關),不是 dismiss
- 以上三者**禁止套 dismiss 弱化**

**世界級對照**:
- Dismiss:Polaris `Banner.onDismiss`(X 圖示)/ Ant Design `Alert.closable` → 一律 icon = `X`([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Banner/Banner.tsx#L149-L161)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.tsx#L46)、Ant `Alert` 可關閉時預設 `<CloseOutlined />`:[Alert.tsx](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/alert/Alert.tsx))
- Destructive:Polaris `Button tone="critical"` / 我們的 row Trash → 一般 primitive(無 dismiss 弱化)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Banner/Banner.tsx#L149-L161)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.tsx#L46))

#### Dismiss X 的實作(按 position 決定)

| 位置 | 實作 | 視覺弱化 |
|------|------|---------|
| Chrome corner(Dialog / Sheet / Popover / Alert / Toast / Coachmark 右上 X)| **Button iconOnly + `dismiss` prop**(Cat 3)| `dismiss` prop 套 fg-muted override |
| Host chrome padding 內(Input clear X / Tag 內 X)| **Inline Action**(Cat 1)| default 已 fg-muted(內建)|
| 獨立 standalone close(罕見)| **Button iconOnly + `dismiss` prop**(Cat 3)| `dismiss` prop 套 fg-muted override |

#### `dismiss` prop 觸發條件(Button 限定)

**明示**:`<Button dismiss />`(唯一機械觸發;Button 無 `onClose` / `onDismiss` prop)→ 觸發弱化 override(icon `fg-muted` → hover `fg-secondary`;variant 強制 text)。語意判準:點擊語意 = X close 才用 dismiss

**不觸發**:callback = `onRemove`(collection 操作)/ `onClear`(欄位清空)/ `onDelete` — 這些不是 dismiss 語意,Button 用對應 variant 即可

#### Colored host 例外(Tag 內 X)

Tag solid / branded color variant(`red / blue / orange`)→ Tag 內 X **繼承 host 文字色**(非 fg-muted),hover bg 配色相。**neutral subtle Tag 例外**:中性宿主 → 走預設 `fg-muted` → `fg-secondary`(2026-07-30)。詳上方「Icon 色彩」段。

#### ❌ 禁止

- 帶文字 label 的 Button 作 dismiss(「關閉」字按鈕)— 雙重 affordance
- 自刻 `<button><X /></button>` — 繞過 `ItemInlineAction` / Button `dismiss` 的 a11y + 尺寸自動化
- **Trash / Clear / Delete 套 `dismiss` prop** — 語意誤用,destructive 本身已有破壞性意涵不需再弱化
- Button dismiss 用 `variant="primary/secondary/tertiary"` — `dismiss` prop 強制 `variant="text"`
- Chrome corner close 用 Inline Action — corner 屬 action group region,必用 Button

#### 第三方 managed 不是例外

sonner toast auto-dismiss / Radix Dialog `DialogClose` wiring — 第三方只管 state logic(何時關),**我們渲染的視覺按鈕必套對應 canonical**(chrome corner → Button dismiss;chrome padding → Inline Action)。

hook `check_story_invariants.sh` R1(原 `check_story_anatomy.sh` 規則 B,已 folded)已在 stories 層攔 label Button 作 dismiss。

---

## Escape hatch — config 表達不出時的 10% case

**90% case 走 `InlineActionConfig` 宣告式 API**(host 根據 size tier 自動渲染 — 視覺一致 / a11y 內建 / drift 杜絕)。

一顆或多顆「按了就執行」的框內小鈕都由宣告式表達(Field `endAction` 收陣列、Row `inlineActions` 本來就是陣列;上方「API 設計」),不走 slot。少數 config 結構表達不出的場景:
- 自訂 popover trigger(DropdownMenuTrigger asChild + 自家 anchor)
- 多 tier 動作(stepper button group)
- 跟 host 自帶 chrome 互動的元素(如 Combobox 的 ChevronDown 不屬 endAction)

**Canonical**:每個 inline-action host 必須提供 `xxxSlot?: React.ReactNode` 作 escape hatch:

| Host family | Config prop | Escape hatch slot prop |
|---|---|---|
| Field family(Input / NumberInput) | `endAction?: InlineActionConfig \| InlineActionConfig[]` | `endSlot?: React.ReactNode` |
| Row family(TreeView.TreeItem / SidebarMenuButton)| `inlineActions?: InlineActionConfig[]` | `inlineActionsSlot?: React.ReactNode` |

DatePicker / Combobox / Select / TimePicker / LinkInput 沒有 `endAction` / `endSlot` prop(右側由元件自帶 chrome 獨佔),見下方「不適用清單」。

```tsx
// ✅ 90% case
<Input endAction={{ icon: X, label: '清除', onClick: handleClear }} />
<Input endAction={[{ icon: ChevronUp, label: '上一筆', onClick: prev }, { icon: ChevronDown, label: '下一筆', onClick: next }]} />
<TreeItem inlineActions={[{ icon: MoreVertical, label: '更多', onClick: ... }]} />

// ✅ 10% case(escape hatch):框內小鈕當選單觸發 —— 公開的 ItemInlineActionButton,不傳 size;提示由使用端包,TooltipTrigger 放最內側
<Input
  endSlot={
    <DropdownMenu>
      <Tooltip>
        <DropdownMenuTrigger asChild>
          <TooltipTrigger asChild>
            <ItemInlineActionButton icon={ChevronDown} aria-label="縮放選項" overlayTrigger />
          </TooltipTrigger>
        </DropdownMenuTrigger>
        <TooltipContent>縮放選項</TooltipContent>
      </Tooltip>
      <DropdownMenuContent>…</DropdownMenuContent>
    </DropdownMenu>
  }
/>
<TreeItem inlineActionsSlot={<><ItemInlineAction action={{ icon: Plus, label: '新增頁面', onClick: add }} />{/* + 上面那種選單觸發 */}</>} />
```

**規則**:
- Slot 跟 config 互斥(slot 優先,config 被忽略)
- `disabled / readonly` 模式 / Sidebar `collapsible=icon` 模式跟 config 一致(slot 也要被相同條件隱藏)
- Reveal 模式(`actionsReveal="hover"`)、絕對定位 chrome 跟 config 共用,consumer 不需重做
- Padding budget(Sidebar)slot mode 量插槽實際寬度預留(2026-12-03 起;之前的做法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段),consumer 不再補
- **slot 裡的框內小鈕用公開的 `ItemInlineAction`(一般一顆:按鈕 + 提示 + aria-label 全內建)/ `ItemInlineActionButton`(要接 Radix `asChild` 的觸發鈕;沒有提示,使用端包 Tooltip,TooltipTrigger 放最內側 —— 放外側它的 `data-state` 蓋掉選單開著的 `data-state`,`../../lib/toggle-under-tooltip.tsx` 檔頭),都不傳 `size`**:宿主把 slot 包在 `RowSizeProvider` 裡(Field 傳欄位的 size;Row 宿主整棵子樹本來就有),尺寸、右緣距離、色、滑過、焦點框跟宿主自己畫的那幾顆同一套。**`Button` 不放進宿主的這兩種 slot(`endSlot` / `inlineActionsSlot`)**:長相不同一套(滑過底色、圖示色都不同,上方「Same-row consistency rule」),不是視覺一致的替代品。
- **app-code 不可直接 import 宿主的接線零件**(`RowSizeProvider` 與 `item-anatomy.tsx` 其他標 `@internal` 的符號,root 入口不匯出;生成的排除清單 = `../../index.ts` 的 `patterns/element-anatomy:` 註解列),由 `check_canonical_propagation.sh` E.2(原 `check_l3_primitive_import`,已 folded,P0 BLOCK)攔截;刻意使用走檔頭 `// @l3-import-allow: <理由>`(`ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」的「另外包裝過 + 自行確認」)

**現況清單**(2026-04-25 補完):
- ✅ `Input.endSlot`
- ✅ `NumberInput.endSlot`
- ✅ `TreeView.TreeItem.inlineActionsSlot`
- ✅ `SidebarMenuButton.inlineActionsSlot`

**不適用清單**:DatePicker / Combobox / Select / TimePicker / LinkInput 右側由元件自帶 chrome 獨佔(Calendar / ChevronDown / Clock 等 intrinsic affordance;LinkInput 連結狀態是編輯入口 Pencil),不開放 consumer 放置 endAction/endSlot — 這些元件的 inline-action 需求走**內建 clear X**(consumer 透過 `clearable` prop opt-in;五個都有,LinkInput 2026-11-21 起、只在打字狀態框裡有字時出現,`../../components/LinkInput/link-input.spec.md`「可清除(clearable)」;× 是同一顆 `../../components/Field/field-clear-button.tsx` `FieldClearButton`)或 `<Button iconOnly />` 放在 Field 外側。Escape hatch canonical 不涵蓋此類 host(本質上非 consumer-facing slot)。

**世界級對照**(2026-12-18 讀,一手原始碼、釘 commit):各家讓使用端在框內加的鈕,都是**宿主自己內建那幾顆用的同一個公開零件**,尺寸跟宿主走 —— 本節「slot 裡用公開的 ItemInlineAction / ItemInlineActionButton、不傳 size」與 Field `endAction` 收陣列對齊的就是這件事:
- **Primer**:`TextInput` 的 `trailingAction` 收「A `TextInput.Action` button that renders inside the input after the typing area」([TextInput.tsx#L55-L58](https://github.com/primer/react/blob/812664d2de7be7423523f15c5a1cfa4e13ee56a7/packages/react/src/TextInput/TextInput.tsx#L55-L58)),`TextInput.Action` 公開掛在元件上([#L303-L305](https://github.com/primer/react/blob/812664d2de7be7423523f15c5a1cfa4e13ee56a7/packages/react/src/TextInput/TextInput.tsx#L303-L305)),內部是固定 `size="small"` 的 IconButton、提示由 aria-label 來([TextInputInnerAction.tsx#L86-L100](https://github.com/primer/react/blob/812664d2de7be7423523f15c5a1cfa4e13ee56a7/packages/react/src/internal/components/TextInputInnerAction.tsx#L86-L100))。
- **Mantine**:`Input.ClearButton` 公開([Input.tsx#L443](https://github.com/mantinedev/mantine/blob/5630fbd5433ff6fd6d0c8897b5197c220bf8c0e3/packages/@mantine/core/src/components/Input/Input.tsx#L443)),尺寸讀宿主的 `InputContext`(`size || ctx?.size`,[InputClearButton.tsx#L30](https://github.com/mantinedev/mantine/blob/5630fbd5433ff6fd6d0c8897b5197c220bf8c0e3/packages/@mantine/core/src/components/Input/InputClearButton/InputClearButton.tsx#L30)、[#L41](https://github.com/mantinedev/mantine/blob/5630fbd5433ff6fd6d0c8897b5197c220bf8c0e3/packages/@mantine/core/src/components/Input/InputClearButton/InputClearButton.tsx#L41))—— 同本 DS 宿主給 `RowSizeProvider`。
- **MUI**:Autocomplete 內建的清除鈕與下拉鈕都是 `styled(IconButton)`([Autocomplete.js#L240](https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/Autocomplete/Autocomplete.js#L240)、[#L249](https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/Autocomplete/Autocomplete.js#L249)),使用端在 adornment 裡放的也是同一顆公開 IconButton,靠 `edge="end"` 的負邊距貼齊右緣([IconButton.js#L92-L101](https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/IconButton/IconButton.js#L92-L101))。
- **VS Code**:尋找框的 `additionalToggles?: Toggle[]`([findInput.ts#L37](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/base/browser/ui/findinput/findInput.ts#L37))與內建的大小寫 / 全字 / 正規式三顆放進同一個 `controls` 容器([#L186-L198](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/base/browser/ui/findinput/findInput.ts#L186-L198)、[#L278](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/base/browser/ui/findinput/findInput.ts#L278))= 宣告式陣列、同一套長相;上一筆 / 下一筆在沒有相符結果時停用([findWidget.ts#L537-L538](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/editor/contrib/find/browser/findWidget.ts#L537-L538))。(VS Code 自己把上一筆 / 下一筆放在框外的 `find-actions`,[#L1093-L1099](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/editor/contrib/find/browser/findWidget.ts#L1093-L1099);放框內或框外是產品的選擇,本節只管放框內時長相同一套。)
- 反例 **Ant Design**:`Input.suffix` 收任意節點,官方範例的尾端圖示靠使用端手寫顏色 `rgba(0,0,0,.45)`([presuffix.tsx#L10-L12](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/demo/presuffix.tsx#L10-L12))—— 沒有公開的同一顆零件,長相交給每個使用端各寫一次,就是本節要擋的漂移。

我們採「config-first + slot escape hatch」:90% case 宣告式 API(一顆或陣列)阻止 visual drift / a11y 漏失;10% case 的 slot 裡也用宿主同一顆公開零件,不強迫 consumer fork 元件、也不讓 slot 變成長相的破口。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `alert.spec.md`
- `breadcrumb.spec.md`
- `data-table.spec.md`
- `field-controls.spec.md`
- `field.spec.md`
- `file-viewer.spec.md`
- `item-anatomy.spec.md`
- `link-input.spec.md`
- `overlay-chrome-sizing.spec.md`
- `popover.spec.md`
- `row-suffix.spec.md`
- `sheet.spec.md`
- `sidebar.spec.md`
- `tag.spec.md`
- `time-picker.spec.md`
- `tree-view.spec.md`
- `uiSize.spec.md`
