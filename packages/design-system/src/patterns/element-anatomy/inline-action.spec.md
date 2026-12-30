<!-- @benchmark-cited: D5 retrofit 2026-05-18 — blanket retract removed; body 有多家世界級對照,附一手來源,未附的段落在該段自行標明(2026-12-06 更正:原寫「verified 0 world-class DS claim in body」,與內文多家對照不符)。 -->

# Inline Action 設計原則(SSOT)

**Layout Family**:non-family(hosted inline element,無 own layout — 由宿主 family 1/4 提供)。

**定位**:嵌在其他元件裡、可以點的圖示(Tag 的 ×、欄位的清除、列尾的操作)。它不是獨立的 Button,由宿主元件畫、宿主決定大小。

**本 spec 是 Inline Action 的獨立 SSOT**:什麼時候用它、長相、間距、關閉用的 ×、使用端怎麼傳。列本身的結構在 `item-anatomy.spec.md`。

### 視覺規則

1. **圖示大小跟著宿主的尺寸**,排版只算圖示那一塊
2. **平時透明**,看起來就是一個圖示
3. **滑過時出現底色**,提示可以點;底色 = 圖示 + 2px(每邊 1px),用溢出畫、不影響排版

### 互動狀態

與 Button text variant 一致：

| 狀態 | 背景 | 過渡 |
|---|---|---|
| 預設 | transparent | — |
| hover | `bg-neutral-hover` | **瞬間**(不寫過渡;owner = `tokens/motion/motion.spec.md`「hover 回饋不做過渡」,user 2026-09-10 拍板,原話逐字見該段)|
| active(mouse down) | `bg-neutral-active` | **瞬間**(同上,底色一律不過渡)|
| **自己開的浮層開著**(判準見下方「Overlay trigger canonical」)| **同 host hover**(該元件 hover 什麼樣就維持) | **瞬間**(同上)|
| focus-visible | `outline: 2px solid var(--ring)`,**往外**(offset +2px,吃 `styles/base.css` 全域規則,元件不寫任何 class) | 判準 = `ds-canonical/references/focus-canonical.md`「問題二」:四周放得下就往外,inline action 的宿主都放得下。**只有 Tag 的 × 放不下**(淨空 3px、sm 1px),改在 `tag.tsx` TagDismiss 往內畫 |
| 宿主 disabled | 不渲染 inline action | — |
| 自身停用(宿主可用、這一顆不能按:原生 `disabled` 或 `aria-disabled`,例:欄位顯示面板鎖住的欄)| 圖示 `text-fg-disabled`、游標 `not-allowed`;滑過 / 按住**不變色、不出底色**(釘在靜止,consumer 傳的 `hoverBgClassName` 也不掛)。同 `components/Button/button.spec.md`「停用不給互動回饋」、`components/Menu/menu-item.spec.md`「disabled item 不可有 hover 效果」;實作 `item-anatomy.tsx` `ItemInlineActionButton` 停用時不掛 hover / active class | — |

**處理中**(user 2026-12-24 選的樣子,原話「我覺得應該用另一種的原因是，這裡的轉圈指的是點擊連結之後的連結狀態，所以在原本位置變成轉圈更直接且反饋感更強一點吧？」,BL-970):側欄列、樹狀清單列尾的按鈕,做的事要等而且結果猜不到(重新同步)→ 那一顆傳 `loading`。

- **原位換成轉圈**:圖示換成同大小的 `CircularProgress`,位置不動;列首圖示、文字、同列其他按鈕都不動。
- **行為同 `<Button loading>`**(`components/Button/button.spec.md`「loading」):`aria-busy`、擋再點、焦點留著;滑過不出底色。
- **滑過才出現的,轉圈時常駐**,做完才恢復滑過才出現。
- **從 ⋯ 選單按的 → 選單關上後由那顆 ⋯ 轉圈**(`<ItemInlineActionButton loading>`),這時點了不開選單【AI 推導】。**轉圈時它的 `aria-label` 與提示一起換成正在做的事**(「正在重新同步」),做完換回「更多操作」:選單按不開,原名說的是做不到的事【AI 推導;由 user 2026-12-24 的提問「圖二這個tooltip是對的嗎？？」引出】。直接按的那顆,名稱(「重新同步」)就說得出在做什麼,不改。
  - 同方向:Carbon「The label should describe the state of the action being performed.」(<https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/inline-loading/usage.mdx>)、Primer「You may default to a generic label such as "loading", but try to be specific when possible.」(<https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/ui-patterns/loading.mdx>)。
  - 不同:React Aria 保留按鈕原名、後面接上轉圈的名稱(<https://github.com/adobe/react-spectrum/blob/5b5b089cd856dbf76a2b893fb75a588fb381838c/packages/react-aria-components/src/Button.tsx>),它的原名就是那個動作;這裡的原名是「更多操作」,接在前面仍在說做不到的事。
- **側欄收窄時看不到**:收窄本來就不畫列尾按鈕,不另外補;做完照下一點說結果。
- **結果猜得到的**(改名、加星號)不轉圈:先更新畫面,失敗再還原。畫面上看不出做完了的,完成時出 Toast。
- **欄位裡的按鈕不傳**:用那個欄位自己的 `loading`(`components/Field/field-controls.spec.md`「Loading state(這個值在讀取 / 驗證 / 儲存)」)。
- 轉圈時元件自己擋連點;不轉圈的(上面兩種)由使用端的處理函式擋(`form-validation.spec.md`「Double-submit 防護」)。

**Overlay trigger canonical**:用這顆鈕打開浮層時,**浮層開著就維持滑過的樣子**,關了才恢復(不為「開著」另開一個顏色)。**滑過才出現的 trigger(`ItemSuffix hoverReveal`)在浮層開著時也維持看得見**:指標離開那一列,⋯ 不消失(閘 `scripts/gates/browser/hover-reveal-open-menu-invariant.mjs`)。

**誰算浮層的觸發鈕:元件自己認,不用使用端宣告**。`ItemInlineActionButton` 認自己身上的 `aria-haspopup` + `aria-expanded="true"`(判準只有一份,`item-anatomy.tsx` `REVEAL_WHILE_POPUP_OPEN`),包了它的 `SidebarMenuAction`、`SidebarGroupAction`、`BreadcrumbEllipsis` 一併有效。就地展開的(`Collapsible.Trigger`、樹與表格的展開箭頭)只寫 `aria-expanded`:內容接在下方、不需要追溯是誰打開的,不套。

| 用它打開的 | 開著時維持滑過的樣子 | `overlayTrigger` |
|---|---|---|
| DropdownMenu / Popover / Dialog / Sheet | 會 | 不用寫 |
| HoverCard | 會 | **要寫**(它不寫 `aria-haspopup`,元件認不出來) |
| `CollapsiblePrimitive.Trigger`、自己寫 `aria-expanded` 的展開箭頭 | 不會 | 不寫 |
| 一般點擊、拖曳把手、關閉用的 × | 不會 | 不寫 |

本條只管**按鈕類的觸發**(inline action / Button)。Button 目前只認 `data-state="open"`、不分浮層與就地展開:真的要拿 Button 包 `Collapsible.Trigger` 時,先補上這個區分。欄位自己的浮層開著時維持聚焦的框,住 `components/Field/field.spec.md`「Field state machine SSOT」。

### Icon 色彩（按 host 分兩類,2026-04-21 D6 矛盾解）

**先看宿主有沒有自己的顏色**:底是一般表面或透明 → 退到 muted;底是類別色 / 實心色 → 跟著宿主的字色。目的都是融進宿主。

**預設（neutral host）**:預設 `fg-muted`,hover / active 時變 `fg-secondary`(**往前一階,不跳階**;2026-07-30 原記 user 拍板〔UD-J08〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)
- 適用:欄位的 `endAction` 與清除 ×、TreeItem / Menu / Sidebar 的列尾、**中性底的 Tag(neutral subtle)**
- **階梯 root invariant**:`fg-muted`(neutral-7)→ `fg-secondary`(neutral-8)→ `foreground`(neutral-9)。弱化的圖示只走一階;平常已是 `fg-secondary` 的整列 / 文字(如 `chip.tsx`、TreeItem 的列)滑過到 `foreground` 也是一階,合規
- **世界級對照**:Fluent 2 `packages/tokens/src/alias/lightColor.ts`——`neutralForeground3Hover` 就等於 `neutralForeground2` 的值(grey[26]),`neutralForeground2Hover` = grey[14](https://github.com/microsoft/fluentui/blob/master/packages/tokens/src/alias/lightColor.ts);MUI `Chip.js` deleteIcon `alpha(text.primary, .26)` → hover `.4`(不到底,https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Chip/Chip.js)。Ant Design Tag close(`colorIcon` .45 → `colorTextHeading` .88)是唯一全跳,其 rest 值遠淡於本 DS `fg-muted`,travel 空間不對等,不採([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/style/index.ts#L73-L81))
- **token 層 rule owner**:`tokens/color/semantic.css` 檔頭註解框「弱化 icon hover 後變 `fg-secondary`(neutral-8)」那一行 —— 兩處是同一條,要一起改(`check_pattern_invariants.sh` C.5 擋)

**例外（colored host）**:**繼承宿主的文字色**(目前只有有色的 Tag;未來任何自帶類別色的宿主都一樣)—— 有色底上放灰圖示會跟字斷開。滑過 / 按下的底色看宿主深淺:**實心**宿主用同色系的 hover / active(實心藍 Tag → `--blue-hover`;實心 neutral → `--inverse-neutral-hover/active`);**淺底**宿主維持預設的 `--neutral-hover/active`(同色系的淺一階幾乎看不出來)。逐 variant 對照表住 `tag.spec.md`「Dismiss 行為（Inline Action 客製）」。

### 尺寸對照

| 宿主 | Icon 視覺 | Hover 背景 | 圓角 | 可點範圍 | 排版佔位 |
|---|---|---|---|---|---|
| 欄位、樹、選單、側欄、面板的列 sm / md;Tag 全部尺寸 | 16px | 18px | rounded-md | 18px | 16px |
| 欄位、樹、選單、側欄的列 lg | 20px | 22px | rounded-md | 22px | 20px |

**「可點範圍」欄恆等於「Hover 背景」欄**(user 2026-09-24 逐字:「重點是要讓inline action 的可點擊範圍跟其hover底色一樣吧？都是18*18」;這句是問句,核准的出處見下列 owner 的「這條規則的來源總帳」)—— 那塊底色就是使用者看得到的形狀,看得到的每一點都要點得到。跨元件規則與唯一例外的 owner = `ds-canonical/references/hit-area-canonical.md`。

**排版佔位仍是圖示大小**(16 / 20),多出來的 2px 靠溢出;**禁止把 `ItemInlineActionButton` 的寬自訂成 24 / 28**(格子裡會多出一塊空白)。**滑過才出現的不預留位置**:沒出現時寬 0、內容用滿整列 / 整格,出現時內容截斷讓位(2026-12-03 user,BL-221);規則與唯一實作 → `row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」(包 `ItemSuffix hoverReveal`,不要自包 opacity wrapper)。

### 多個 Inline Action 並排

當一個宿主有多個 inline action(如 Select 的 clear X + ChevronDown,或 TreeItem 的 ⋯ + ＋)時:

- **間距**:`gap-2`(8px)——跟 fieldWrapperStyles 的元素間距一致(Select 的 clear X 和 ChevronDown 就是 gap-2)
- **對齊**:全部垂直置中在同一行(`flex items-center`)
- **出現時機**:全部一起出現(TreeItem 的 hover-reveal 是同時出現所有 action,不逐個);**瞬間出現、不淡入**(owner = `tokens/motion/motion.spec.md`「hover 回饋不做過渡」,2026-09-26 延伸到滑過才出現的按鈕;實作 = `item-anatomy.tsx` 的 `SUFFIX_HOVER_REVEAL_BY_GROUP`);沒出現時整組不佔位(`row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」)

### API 設計

**使用端只說要做什麼,宿主決定長相**(圖示大小、滑過底色、顏色、提示、右緣距離):

```tsx
// ✅ 宣告式
<Input endAction={{ icon: X, label: '清除', onClick: handleClear }} />
// ❌ 自己放 Button、自己挑尺寸
<Input endAction={<Button size="xs" iconOnly startIcon={X} aria-label="清除" onClick={...} />} />
```

**一顆或多顆、單顆停用**:欄位的 `endAction` 收一顆或一個陣列,列的 `inlineActions` 是陣列;陣列順序 = 畫面左到右,間距見上方「多個 Inline Action 並排」。單顆暫時不能按 → 那一顆傳 `disabled: true`(長相照「互動狀態」表「自身停用」那一列,Tab 跳過、滑過仍出提示;正停在它上面時被停用,焦點留著);宿主停用 / 唯讀時整組不渲染。多顆的範例(權杖欄的顯示 + 複製)→ `../../components/Input/input.spec.md`「endAction 的常見模式」。

### 實作要求

- 必須是 `<button>` 元素，不是 `<span>` + onClick
- 必須有 `aria-label`
- 必須有 `cursor-pointer`——可點擊的元素必須有明確的游標指引
- 必須有 Tooltip（`label` 欄位同時作為 `aria-label` 和 tooltip 內容）——icon-only 控件沒有可見文字，tooltip 是使用者理解功能的唯一視覺提示
- 宿主 disabled 時不渲染（不可操作就不該暗示可以操作）

### Predicate:Inline Action vs Button iconOnly(canonical)

看到要放一顆圖示鈕,照下面兩題選。

#### 三種 icon primitive 的身份

| Primitive | 定義 | 實作 |
|-----------|------|------|
| **Decorative indicator** | 純視覺提示(點了不做事,host 是 click target)| Host 內 `<Icon aria-hidden pointer-events-none />` |
| **Inline Action** | **可點擊的 icon**,embedded 在 host 內部(content flow / chrome padding)| `ItemInlineAction` / `ItemInlineActionButton`(詳下方 API 區)|
| **Button** | **獨立按鈕**,有 chrome,可參與 action group | `<Button iconOnly />`(詳 button.spec.md)|

#### 決策樹(2 步)

```
Q1. icon 點了要做事嗎?
    ├─ 否 → Decorative indicator(host 內 <Icon aria-hidden />,本 spec 不討論)
    └─ 是 ↓
Q2. 位置在哪?
    ├─ Host 內部(chrome padding / content flow / 選單・樹・側欄的列尾)→ Inline Action
    ├─ 頁面清單、檔案列、表格動作欄的列尾 → Button iconOnly xs(固定 24,不隨 row 放大)
    └─ Action group region(toolbar / chrome corner / standalone)→ Button
```

#### Row action 絕對值 cap(核心原則)

**Row dedicated action 永遠 ≤ 24px**(只有圖示的鈕),不隨列變大 —— 再大就會搶內容的焦點,列是拿來看資料的。同一列裡**顯示資料**的東西(Badge / Avatar / Tag / 唯讀欄位)照列的尺寸走,不受這條管。**帶字的角色選擇器、欄位高的下拉不是圖示鈕**,可以比 24 高,照 `item-anatomy.spec.md`「名字後面與行尾限 24px 高;列尾可以比 24 高」。

#### 3 條關鍵補充

1. **Inline Action 不照按鈕群的規則**(沒有 variant 外框、分隔線分群、尺寸對稱)
2. **Button 一定照按鈕群的規則**:同尺寸、分隔線分群(`patterns/action-bar/action-bar.spec.md`)
3. **關閉用的 × 要弱化**:Inline Action 本來就是 `fg-muted`;Button 要加 `dismiss`(下方「Dismiss canonical」)

#### Real case 表(所有 DS 用法一覽)

| 在哪裡 | 用哪一種 | 理由、住處 |
|------|-----------|-----|
| 欄位的清除 ×(Input / NumberInput 由使用端經 `endAction` 傳;Combobox / Select / DatePicker / TimePicker / LinkInput 內建 `clearable`,同一顆 `FieldClearButton`;PeoplePicker 轉發) | Inline Action | 在欄位裡 |
| Input 尋找欄的上一筆 / 下一筆(跟筆數一起放進 `endSlot`) | Inline Action | 同欄位自己畫的小鈕(`../../components/Input/input.spec.md`「在內容裡尋找」) |
| Tag 的 × | Inline Action(有色 Tag 繼承字色) | 在 Tag 裡 |
| Menu / TreeView / SidebarMenuButton 的列尾 | Inline Action | 跟內容同一行 |
| SidebarGroup 標題的箭頭 | Inline Action | 那顆自己可以點 |
| **Accordion 標題列的箭頭**、Select / DatePicker / Combobox 的 ChevronDown / Calendar | **Decorative**(不是 action) | 點它等於點整條標題列 / 整個欄位,宿主才是點擊靶子 |
| **FileItem**(compact、rich) | Button iconOnly xs | 固定 24;compact 放在一行高格子裡溢出,不撐高列 |
| **DataTable header cell internal**(排序 / ⌄ 選單 / 篩選 / 釘選) | **Inline Action**(`ItemInlineActionButton` 接 DropdownMenu) | 跟欄名一體 |
| **DataTable body cell internal — 編輯態、欄位自帶的**(清除 ×、⌄、日曆) | **Inline Action**(跟欄位同一顆) | 欄位元件自己處理 |
| **DataTable body cell internal — 檢視態滑過才出現的動作**(網址格 / 標題格的「編輯」;自訂格的動作;以後的複製同一列);**就地編輯裡連結的「編輯」**同這一列(BL-1499) | **Button iconOnly `variant="text"` `size="xs"`**(24、無框) | 跟同一列的操作欄長得一樣;細節見表下 |
| **DataTable row dedicated action column**(編輯 / 刪除 / 更多 ⋯) | Button iconOnly xs(固定 24) | 獨立的一欄 |
| **Breadcrumb 中段折疊 ⋯**(`BreadcrumbEllipsis`) | **Inline Action**(`ItemInlineActionButton` `size="md"`,接 DropdownMenu) | 跟麵包屑文字同一行 |
| **浮層角落的關閉**(Dialog / Sheet / Popover / Coachmark) | Button iconOnly `dismiss` **sm** | 按鈕群的位置;尺寸住 `patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」 |
| **提示條角落的關閉**(Notice / Alert / Toast) | Button iconOnly `dismiss` **xs** | 同上;跟提示條裡的 Button xs 同尺寸 |
| **工具列**(FileViewer 縮放、編輯器格式) | Button iconOnly xs / sm,同一組同尺寸 + `ButtonDivider` | 按鈕群(`../../components/Button/button.spec.md`「xs 的用途」、`../action-bar/action-bar.spec.md`「分隔線幾何」) |

**表格格子裡滑過才出現的動作**(上表那一列):

- 多顆 `gap-2`;**一格最多兩顆**,第三顆起收進「⋯」選單。出現時浮在字上、不讓位,被蓋住的字淡出 → `./row-suffix.spec.md`「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」(2026-12-06 BL-251)
- 單一主人:LinkInput 依模式自己換(欄位編輯態 = Inline Action、表格格 naked × view = 這顆),放在自己外殼裡的 `ItemSuffix`;表格只管出現時機(`hoverReveal`)
- **跟欄位裡的鈕長得不一樣是刻意的**:user 2026-10-28「Q4用乙'」;理由同 user 2026-10-28「原因在於cell一般狀態hover時其實本來就跟field control hover時是不同的交互（一個是edit按鈕hover時才出現來確保好點擊，一個是edit按鈕本來就是常駐的），那應該也沒有必要要長得一樣吧」…「而且也可以讓同一個row的action看起來都是視覺一致的」
- 前例:FileItem 行內槽裡滑過才出現的 Button text xs(`../../components/FileItem/file-item.tsx` hoverAction)、列操作欄 ⋮(`../../components/DataTable/data-table.spec.md`「Row actions 一律 `Button iconOnly variant="text" size="xs"`」)

### Same-row consistency rule(防混用)

**同一列的圖示操作只用一種**,不混 Inline Action 與 Button:兩種的盒子(16 + 18 的底、Button text sm 28)跟顏色(`text-fg-muted`、`text-foreground`)都不同,間距會斷、圖示會一深一淺。

```
✅ 欄位顯示面板:[⋮⋮ 拖曳] [欄名] [👁️ 顯示]   ← 兩顆都是 ItemInlineActionButton
❌ [⋮⋮ ItemInlineActionButton] [欄名] [Button text sm 28]
```

角落的按鈕群(Alert / Toast / Dialog / Popover 標題列右邊)一律是 Button,不在本條:尺寸見上方「Real case 表」最後幾列,分隔線與 variant 見 `patterns/action-bar/action-bar.spec.md`。

### 邊界案例

- **要看得到文字**(不是只有圖示)→ 不是 Inline Action,用 `Button`(text / tertiary)。
- **Dark mode**:底色與字色都走 semantic token 自動換;有色宿主的字色由宿主處理(`tag.spec.md`)。

### Inline action 共用元件(`ItemInlineAction` / `ItemSuffix`)

實作在 `item-anatomy.tsx`:`ItemInlineAction`(一般一顆:按鈕 + 提示 + `aria-label`)、`ItemInlineActionButton`(接 Radix `asChild` 的觸發鈕用)、`ItemSuffix`(列尾的位置)。尺寸、底色、顏色都從 `RowSizeContext` 自動查。前兩個公開(root 入口),使用端只有一種情況用:在宿主的 slot 裡畫框內小鈕(下方「Escape hatch」)。

```tsx
// 單一 action
<ItemInlineAction action={{ icon: X, label: '清除', onClick: handleClear }} />
// 多個 + hover-reveal
<ItemSuffix hoverReveal>{actions.map((a) => <ItemInlineAction action={a} />)}</ItemSuffix>
```

**Host 走宣告式 API**(`inlineActions?: InlineActionConfig[]` / `endAction?: InlineActionConfig | InlineActionConfig[]` prop)— 不自刻 button JSX。Tag 用宣告式 `onRemove`。

### Dismiss canonical — X close only

關閉用的 × 有兩種做法,看放在哪裡。`dismiss` 本身的規則住 `../../components/Button/button.spec.md`:只屬關閉用的 X(刪除、移除、清空都不是)→「Dismiss 視覺類(X close only)」;樣式 →「`dismiss` prop 規則(X close 專用)」;什麼時候該傳 →「觸發條件(Button 限定)」;不可以做的 →「dismiss 的禁止事項」。

#### Dismiss X 的實作(按 position 決定)

| 位置 | 實作 |
|------|------|
| 角落(Dialog / Sheet / Popover / Coachmark / Alert / Toast 右上)、單獨一顆關閉鈕 | **Button iconOnly + `dismiss`**(尺寸見「Real case 表」) |
| 宿主裡面(欄位的清除、Tag 的 ×) | **Inline Action**(顏色照「Icon 色彩」) |

第三方只管什麼時候關(sonner 自動消失、Radix `DialogClose`),畫面上的鈕一樣照這張表。

#### ❌ 禁止

- 帶文字 label 的 Button 作 dismiss(「關閉」字按鈕)— 雙重 affordance(`check_story_invariants.sh` R1 在 stories 擋)
- 自刻 `<button><X /></button>` — 繞過 `ItemInlineAction` / Button `dismiss` 的 a11y + 尺寸自動化
- 角落的關閉用 Inline Action — 那裡是按鈕群,必用 Button

---

## Escape hatch — config 表達不出時的 10% case

**先用宣告式 API**(一顆或陣列都行;上方「API 設計」)。只有設定表達不出來時才走 slot:
- 自己接的選單 / Popover 觸發鈕
- 框內除了小鈕還有一段不是按鈕的字(尋找欄的筆數;`../../components/Input/input.spec.md`「在內容裡尋找」)
- 好幾段的動作(例:加減一組的 stepper)

**每個收 inline action 的宿主都要有一個 slot**:

| Host family | Config prop | Escape hatch slot prop |
|---|---|---|
| Field family(Input / NumberInput) | `endAction?: InlineActionConfig \| InlineActionConfig[]` | `endSlot?: React.ReactNode` |
| Row family(TreeView.TreeItem / SidebarMenuButton)| `inlineActions?: InlineActionConfig[]` | `inlineActionsSlot?: React.ReactNode` |

```tsx
// ✅ 90% case
<Input endAction={{ icon: X, label: '清除', onClick: handleClear }} />
<Input endAction={[{ icon: Eye, label: '顯示權杖', onClick: reveal }, { icon: Copy, label: '複製權杖', onClick: copy }]} />
<TreeItem inlineActions={[{ icon: MoreVertical, label: '更多', onClick: ... }]} />

// ✅ 10% case(escape hatch):框內小鈕當選單觸發 —— 公開的 ItemInlineActionButton,不傳 size;提示由使用端包,TooltipTrigger 放最內側
<Input
  endSlot={
    <DropdownMenu>
      <Tooltip>
        <DropdownMenuTrigger asChild>
          <TooltipTrigger asChild>
            <ItemInlineActionButton icon={ChevronDown} aria-label="縮放選項" />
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
- **slot 裡的框內小鈕用公開的 `ItemInlineAction`(一般一顆:按鈕 + 提示 + aria-label 全內建)/ `ItemInlineActionButton`(要接 Radix `asChild` 的觸發鈕;沒有提示,使用端包 Tooltip,TooltipTrigger 放最內側 —— 放外側它的 `data-state` 蓋掉選單的那一份,`../../lib/toggle-under-tooltip.tsx` 檔頭),都不傳 `size`**:宿主把 slot 包在 `RowSizeProvider` 裡(Field 傳欄位的 size;Row 宿主整棵子樹本來就有),尺寸、右緣距離、色、滑過、焦點框跟宿主自己畫的那幾顆同一套。**`Button` 不放進宿主的這兩種 slot(`endSlot` / `inlineActionsSlot`)**:長相不同一套(滑過底色、圖示色都不同,上方「Same-row consistency rule」),不是視覺一致的替代品。要等幾秒的操作也不例外:由宿主表示進行中(上方「互動狀態」)【AI 推導 2026-12-23】。
- **app-code 不可直接 import 宿主的接線零件**(`RowSizeProvider` 與 `item-anatomy.tsx` 其他標 `@internal` 的符號,root 入口不匯出;生成的排除清單 = `../../index.ts` 的 `patterns/element-anatomy:` 註解列),由 `check_canonical_propagation.sh` E.2(原 `check_l3_primitive_import`,已 folded,P0 BLOCK)攔截;刻意使用走檔頭 `// @l3-import-allow: <理由>`(`ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」的「另外包裝過 + 自行確認」)

**不適用清單**:DatePicker / Combobox / Select / TimePicker / LinkInput 的右邊由元件自己佔著(日曆、箭頭、時鐘;LinkInput 是編輯入口),沒有 `endAction` / `endSlot`。要清除 → 內建的 `clearable`(LinkInput 只在打字框裡有字時出現,`../../components/LinkInput/link-input.spec.md`「可清除(clearable)」);要別的操作 → `<Button iconOnly />` 放在欄位外面。

**世界級對照**(2026-12-18 讀,一手原始碼、釘 commit):各家讓使用端在框內加的鈕,都是**宿主自己內建那幾顆用的同一個公開零件**,尺寸跟宿主走 —— 本節「slot 裡用公開的 ItemInlineAction / ItemInlineActionButton、不傳 size」與 Field `endAction` 收陣列對齊的就是這件事:
- **Primer**:`TextInput` 的 `trailingAction` 收「A `TextInput.Action` button that renders inside the input after the typing area」([TextInput.tsx#L55-L58](https://github.com/primer/react/blob/812664d2de7be7423523f15c5a1cfa4e13ee56a7/packages/react/src/TextInput/TextInput.tsx#L55-L58)),`TextInput.Action` 公開掛在元件上([#L303-L305](https://github.com/primer/react/blob/812664d2de7be7423523f15c5a1cfa4e13ee56a7/packages/react/src/TextInput/TextInput.tsx#L303-L305)),內部是固定 `size="small"` 的 IconButton、提示由 aria-label 來([TextInputInnerAction.tsx#L86-L100](https://github.com/primer/react/blob/812664d2de7be7423523f15c5a1cfa4e13ee56a7/packages/react/src/internal/components/TextInputInnerAction.tsx#L86-L100))。
- **Mantine**:`Input.ClearButton` 公開([Input.tsx#L443](https://github.com/mantinedev/mantine/blob/5630fbd5433ff6fd6d0c8897b5197c220bf8c0e3/packages/@mantine/core/src/components/Input/Input.tsx#L443)),尺寸讀宿主的 `InputContext`(`size || ctx?.size`,[InputClearButton.tsx#L30](https://github.com/mantinedev/mantine/blob/5630fbd5433ff6fd6d0c8897b5197c220bf8c0e3/packages/@mantine/core/src/components/Input/InputClearButton/InputClearButton.tsx#L30)、[#L41](https://github.com/mantinedev/mantine/blob/5630fbd5433ff6fd6d0c8897b5197c220bf8c0e3/packages/@mantine/core/src/components/Input/InputClearButton/InputClearButton.tsx#L41))—— 同本 DS 宿主給 `RowSizeProvider`。
- **MUI**:Autocomplete 內建的清除鈕與下拉鈕都是 `styled(IconButton)`([Autocomplete.js#L240](https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/Autocomplete/Autocomplete.js#L240)、[#L249](https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/Autocomplete/Autocomplete.js#L249)),使用端在 adornment 裡放的也是同一顆公開 IconButton,靠 `edge="end"` 的負邊距貼齊右緣([IconButton.js#L92-L101](https://github.com/mui/material-ui/blob/99f0a76f57ae68976d0aa974ce74278b8ef157d4/packages/mui-material/src/IconButton/IconButton.js#L92-L101))。
- **VS Code**:尋找框的 `additionalToggles?: Toggle[]`([findInput.ts#L37](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/base/browser/ui/findinput/findInput.ts#L37))與內建的大小寫 / 全字 / 正規式三顆放進同一個 `controls` 容器([#L186-L198](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/base/browser/ui/findinput/findInput.ts#L186-L198)、[#L278](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/base/browser/ui/findinput/findInput.ts#L278))= 宣告式陣列、同一套長相;上一筆 / 下一筆在沒有相符結果時停用([findWidget.ts#L537-L538](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/editor/contrib/find/browser/findWidget.ts#L537-L538))。(VS Code 自己把上一筆 / 下一筆放在框外的 `find-actions`,[#L1093-L1099](https://github.com/microsoft/vscode/blob/47cf821645b79f626aa7f519555ab69ca0d4dc89/src/vs/editor/contrib/find/browser/findWidget.ts#L1093-L1099);放框內或框外是產品的選擇,本節只管放框內時長相同一套。)
- 反例 **Ant Design**:`Input.suffix` 收任意節點,官方範例的尾端圖示靠使用端手寫顏色 `rgba(0,0,0,.45)`([presuffix.tsx#L10-L12](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/demo/presuffix.tsx#L10-L12))—— 沒有公開的同一顆零件,長相交給每個使用端各寫一次,就是本節要擋的漂移。

一般情況用宣告式,擋住長相與讀屏的漏失;表達不出來時 slot 裡也用同一顆公開零件,使用端不必另做一份元件。

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/inline-action.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `alert.spec.md`
- `breadcrumb.spec.md`
- `data-table.spec.md`
- `dialog.spec.md`
- `field-controls.spec.md`
- `field.spec.md`
- `item-anatomy.spec.md`
- `link-input.spec.md`
- `overlay-chrome-sizing.spec.md`
- `sidebar.spec.md`
- `tag.spec.md`
- `uiSize.spec.md`
