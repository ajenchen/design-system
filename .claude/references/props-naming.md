# 元件 Props 命名 — 詳細對照表

Canonical `packages/design-system/ds-canonical/rules/ui-development.md`「元件 Props 命名」的詳細展開(callback / Badge / prefix·suffix / 尺寸參數 / 相容政策(改名 / 移除)/ icon canonical)。

## 關閉 / 移除類 callback canonical(按語意分層,不合併)

六個名稱各有語意,不可替換:

| Callback | 語意 | 典型元件 | 世界級對照 |
|----------|------|---------|-----------|
| `onClose` | **關閉 overlay session** — 浮層關閉回背景 | Dialog / Sheet / Popover / FileViewer / HoverCard | React Aria `onClose` / Material `DialogProps.onClose` |
| `onDismiss` | **通知被忽略** — 暫時訊息被關,不影響流程 | Alert / Notice / Toast / Coachmark | Polaris `Toast.onDismiss` / iOS `dismiss()` |
| `onCancel` | **放棄、不提交** — 不交出任何值(預選的也不算),流程停在這裡等使用者 | AgentDecisionCard(2026-11-15 由 `onSkip(answers)` 改名)/ Field 就地編輯 / DataTable 格編輯器 | Ant Design Modal `onCancel` / React Spectrum AlertDialog `onCancel` |
| `onRemove` | **從集合移除 item** — parent collection 狀態變化 | PeoplePicker / Combobox multi-select tag / Tag(in list) | Material `Chip.onDelete` / React Aria `onRemove` |
| `onClear` | **欄位內容清空** — value 設 empty,元件不關 | Input / Select / Combobox / DatePicker clear | Ant `allowClear` + `onClear` / Polaris `clearButton` |
| `onClearSelection` | **清空多選集合** — 取消所有勾選項(非清欄位內容)| BulkActionBar | Polaris `ResourceList` bulk clear / Material DataGrid `onRowSelectionModelChange([])` |

**禁止**:用同一名 cover 多語意(`onClose` 同時表達 Tag 的 `onRemove`;`onClear` 同時表達「清欄位」與「清勾選」→ 後者必用 `onClearSelection`,2026-07-18 決策12)。spec 寫 callback 時必明示哪一類。

## Badge 類 prop 名 canonical(按放置,不按「是 badge」籠統命名)

Badge 在不同 anchor 有兩種截然不同視覺 / 語意,prop 名區分:

| Prop | 用途 | 典型 anchor | Badge 型態 |
|------|------|------------|----------|
| `badge` | **Pill 內 inline badge** — label 右側 flex | Button(有 label)/ Tab item / Chip | inline count |
| `overlayBadge` | **疊視覺重心** — absolute 於 icon/avatar 角 | iconOnly Button / pure Icon | top-right count overlay |
| `badgeCount`(Avatar 專用) | count overlay,內部用 `<Badge variant="critical">`,貼 avatar 右上 | Avatar | overlay but Avatar 語意 |
| `status`(presence dot — Avatar / ProfileCard / PeoplePicker) | **非 Badge** — SVG presence dot,貼右下 | Avatar | presence indicator |

**禁止**:同 prop 名兼 inline + overlay。世界級 Material `BadgedBox`(overlay)vs `Chip.label`(inline)分開;Ant `<Badge overflowCount>` vs `<Tag>` 分開。

**`status` 兩個 value-set family(刻意 overload,非隱性衝突)**:(1) **presence** `'online' | 'busy' | 'do-not-disturb' | 'away' | 'offline'` — Avatar / ProfileCard / PeoplePicker / AccountMenu(型別只住 Avatar 的 `status`,其他三處取 `AvatarProps['status']`;多字值 `do-not-disturb` 用 kebab,同 Avatar `color="deep-orange"`,2026-12-19 BL-425);(2) **lifecycle** `'uploading' | 'completed' | 'error'`(FileItem / FileUpload;TreeItem 只用其中的 `'completed' | 'error'` = 步驟導覽樹每一頁的結果,2026-10-07)/ `'inProgress' | 'success' | 'error'`(ProgressBar)。兩 family 各自 self-consistent,prop 名沿用同一 presence/lifecycle 軸。

**禁止組合**:有 label 的 Button / Chip 疊 `overlayBadge`(badge 飄到 chrome 邊緣遠離 icon 語義) → 計數改用 `badge` inline。詳 `badge.spec.md`「Overlay 適用元件 canonical」。

## `prefix` / `suffix` canonical(按「prop 型別」判,非按位置一刀切)

`prefix` / `suffix` 這對字在 DS 有 3 種身份,**只有當它是「放 ReactNode 的內容插槽 prop」時才禁**:

| 形態 | 判定 | 改用 / 對齊 |
|------|------|-----------|
| **ReactNode 內容插槽 prop**(`prefix?: ReactNode`)| ❌ **禁** — 位置名不傳達放什麼 | 內容描述名:`startIcon`/`endIcon`(icon)、`avatar`(ReactNode)、`endContent`/`endAction`(trailing slot)。對齊 Material `startIcon`/`endIcon`、Atlassian `iconBefore`/`iconAfter` |
| **值格式 affix 字串 prop**(`prefix?: string`)| ✅ **允許** — 黏在值上的貨幣/單位符號,屬格式化非插槽 | `NumberInput.prefix='$'`/`suffix='kg'`。對齊 Ant `InputNumber.prefix` |
| **結構 anatomy 詞彙 / 內部原語 / CSS 變數**(`ItemPrefix`/`ItemSuffix`、`--item-prefix-slot`、`data-prefix-type`、spec 的 `[prefix][content][suffix]` 骨架)| ✅ **允許** — 位置就是結構槽的身分(類比 CSS `::before`/`::after`),非 consumer 內容 prop | item-anatomy SSOT(`item-anatomy.spec.md`)|

**一句話判準**:**「是 ReactNode 內容插槽 consumer prop 嗎?是 → 禁(改內容名);否(格式字串 / 結構原語)→ 合法。」** `ui-development.md`「Props 命名」禁令的標的是**內容插槽**,非格式字串或結構詞彙——三者程式碼裡 0 衝突(全庫掃證實無任何元件暴露 ReactNode prefix/suffix 插槽 prop)。

## 尺寸參數(寬 / 高 / 上下限 / 檔位)canonical(2026-11-15,唯一住處)

**依據**:user 2026-11-11 對決策頁 r9 的回覆(逐字):「循環:兩態　唯讀:A　說明頁:甲　尺寸:甲　對話框寬:訂檔位　浮層密度:跟按鈕　主題:甲」。
其中「尺寸:甲」選的是決策頁第四題的甲選項,選項原文(AI 擬、user 選,逐字):「寬度一律叫 width,可以填 "fill"(撐滿)、"hug"(跟內容)或數字;高度同理;上下限叫 minWidth / maxWidth;大小檔位叫 size。輸入框、下拉需要固定寬時也用 width 填數字。舊名字保留一個版本,畫面不變。」
(選項原文最後那一句「舊名字保留一個版本」已被 user 2026-11-15 原話取代 —— 見下方「相容政策」;引文照原樣保留,不改字。)
同一套名字也回答了表格工具面板的寬度參數該叫什麼(user 2026-11-11 逐字:「此外，所有data table的工具面板應該都要具備可以被消費者調整寬度的能力對吧？處理方式照你建議，但好奇我們ds width通常是用在哪？這邊不得用的原因為何」→ 照甲 = `width` + `minWidth` / `maxWidth`)。
盤點與推翻紀錄:audit-r7(2026-11-11)「尺寸類 prop 稽核」— 撐滿 3 名、跟內容 4 寫法、Input 漏原生 width、DataTable `height` 實為上限。

| 要表達的事 | 名字 | 值 | 例 |
|---|---|---|---|
| 寬怎麼長(撐滿 / 跟內容 / 固定) | `width` | `'fill'`(撐滿容器)\|`'hug'`(跟內容)\|數字(px,固定寬)—— **每個元件只列自己支援的值**。Dialog 另收寬度檔名 `'sm'\|'md'\|'lg'\|'xl'`(檔名與數字都是最大寬,受視窗四邊留白夾住;不收 `'fill'` / `'hug'`;`../../src/components/Dialog/dialog.spec.md`「寬度檔位」) | `<Select width={160}>`、`<Button width="fill">`、`<Input width="hug">`、`<DialogContent width="lg">` |
| 高怎麼長 | `height` | 同上(目前 Dialog:`'fill' \| 'hug'`;Textarea:`'fill'` = 撐滿所在 flex 直欄剩下的高度,不寫 = 由 `rows` 決定,2026-12-01 BL-154 甲,`../../src/components/Textarea/textarea.spec.md`「Rows / 高度控制」;產品自己做的控件在 Field 裡要同一個行為時呼叫根出口的 hook `useFieldFillHeight()`,不是參數,名字沿用本列的 `fill`,2026-12-20 BL-775,`../../src/components/Field/field.spec.md`「產品自己寫的控件怎麼撐滿剩下的高度」) | `<DialogContent height="hug">`、`<Textarea height="fill">` |
| 表格一行內容的列有多高(標準列高) | `standardRowHeight` | 數字(px,標準密度下的值;寬鬆密度 +8、不低於該密度下最矮的一檔 `--table-row-sm`)。內距、第一行位置跟著它算(表頭不跟:表頭高 = `size` 那一檔,2026-12-10,`../../src/components/DataTable/data-table.spec.md`「四、行高模式」);每一列內容多照樣往下長(列高只有一套,0.1.0-beta.160),所以不是上下限、不叫 `minRowHeight`(第 8 條是「只能把下限往上拉」,它可以調得比該檔矮;第 3 條「名字要說行為」)。2026-12-01 起(BL-159;`../../src/components/DataTable/data-table.spec.md`「四、行高模式」);閘 `scripts/gates/static/sizing-props-invariant.mjs` R6 | `<DataTable standardRowHeight={56}>` |
| 上下限 | `minWidth` / `maxWidth` / `minHeight` / `maxHeight` | 數字(px);需要 CSS 單位或關鍵字時另收字串(例:`'100%'`、`'none'` = 沒有上限)。`minWidth` 只能把元件自己的下限往上拉(第 8 條) | `<DataTable maxHeight={400}>`、`maxHeight="none"` |
| 大小檔位(跟密度一起變的高度 / 字級 / 內距) | `size` | `'sm' \| 'md' \| 'lg'`(Button / SegmentedControl 多一檔 `xs`) | `<Select size="sm">` |
| 子部位的寬 | `<部位>Width`(同一個值只有一個名字) | 數字(px)\|CSS 長度字串(比例寬) | Field / FieldGroup 的 `labelWidth` |
| 子部位的下限 | `<部位>MinWidth` | 數字(px)。**第 8 條的例外**:傳入值就是有效下限、可以比預設小;不傳 = 元件給的預設值。理由:可壓縮的標題沒有保護用的下限(任何寬都畫得出來、只是截斷),這個下限只是「縮到多窄就開始收別的零件」的界線 —— 越小越好、各處可以不同(`../../src/patterns/action-bar/action-bar.spec.md` 第七節「下限」列)。依據:user 2026-12-04 D13 原話(問句)「…標題這種東西的最小寬度感覺就是因地制宜，但預設可以 160,要改都可以改？應該是這樣？」與同日原則「下限越小越好;取這個寬度下顯示出來的內容在該情境是否可接受」(協調者整理;交接資料夾 notes/b160/decisions-morning.md「2026-12-04 傍晚:D10–D15」「傍晚(二)」)。名字是 `<部位>MinWidth` 不是 `minWidth`,第 8 條「同一個名字只有一個意思」不受影響 | `<Calendar titleMinWidth={120}>`(預設 128) |
| 使用者可拖寬的面板 | `widthRange` / `defaultWidth` / `width`(受控) | 數字(px) | Sidebar / AppShellAside / AgentPanel(既有,不動) |

**規則**:
1. **撐滿 / 跟內容只准用 `width="fill"` / `width="hug"`**。禁止 `fullWidth` / `block` / `autoWidth` / `autoHeight` / `fluid` / `stretch` / `shouldFitContainer` 這類同義名(外部各家的名字,M23:DS 已有 canonical 就不採外部名)。
2. **數字一律是 px**。只有需要比例或 CSS 關鍵字的地方才另收字串(`labelWidth="30%"`、`maxHeight="100%"`)。rem 固定寬(跟使用者字級縮放)目前沒有參數管道,刻意要 rem 的地方照舊用 class(DataTable 篩選列兩格,`field-control-group.spec.md`「禁止事項」末條)。
3. **名字要說行為**:是上限就叫 `max*`,不叫 `height` / `width`(DataTable `height` 2026-11-15 改 `maxHeight` 的理由);`fill` 只表示「永遠撐滿」,「依內容、上限是格子」不能叫 `fill`(否則跟 Dialog `height="fill"` 同名不同義,AGENTS.md「命名 3 重 test」第 (3) 題)。
4. **`size` 只表示檔位**,不得拿來當寬度或長度。**只管寬的檔位放在 `width`、不另開 `size`**(Dialog:A18 成品頁 v5 第二題的甲案 = DialogContent 參數只用 width;選項與建議是 AI 擬的,user 2026-11-15 回「其他的部分照你建議我沒有意見」採納)—— 一個元件只有一個寬度參數,檔名與數字是同一個軸上的值(同第 7 條)。例外(已存在,不擴張):正方形媒體的 `size` = 邊長 px(Avatar / CircularProgress / AgentLogo;Avatar 另收模式詞 `'fill'`)。資料欄位與複合字不受這條管(`FileInfo.size` 位元組、`pageSize` / `maxSize` 是數量 / 位元組)。DataTable 欄定義用 `meta.width` 不用 TanStack `size`,理由同(`DataTable/column-types.ts` 註解)。
5. **改名 / 移除照下方「相容政策」**:0.x 與預發布版**不留舊名**(不標 `@deprecated`、不在內部把舊名轉成新名),同一版把 DS 自己的程式、範例、規格改完,同一個 PR 在變更帳本寫一條(能機械改寫就附 `fix`);1.0 以後的正式版才改回「留舊名一個版本」。
6. **拿掉漏出來的 HTML 原生 `width` / `height`**:欄位家族(Input / NumberInput / LinkInput)的 `<input type="text">` 原生 width / height 沒有作用,型別上必須 Omit,改走 DS 的 `width` 軸;否則 `<Input width="hug">` 型別會過、畫面毫無反應。
7. 判斷「同一個字在別處是不是不同義」(AGENTS.md 命名 3 重 test 第 (3) 題)的答案:`width` 在全 DS 都是「這個元件的寬」—— 模式詞與數字是同一個軸上的值,不是兩種意思;各元件能填的值不同是**型別範圍**不同(看編輯器提示),不是語意不同(這是甲案自己寫明的代價:「每個元件的 `width` 能填的值不完全一樣,要看編輯器提示」)。
8. **`minWidth` 只能把元件自己的下限往上拉**:有效下限 = max(元件預設下限, 傳入值)。傳得比預設下限小,照預設下限畫,不會讓元件更窄。適用範圍:元件本身(浮層、選單、面板)的 `minWidth`;子部位的可壓縮下限(`<部位>MinWidth`)是例外,見上表「子部位的下限」。DropdownMenu(預設下限 `max(180px, 觸發元件寬)`)、SelectMenu(`max(觸發元件寬, 15rem)`)與表格三個工具面板(`../../src/components/DataTable/data-table.spec.md`「工具面板的寬度」)同一套 —— 同一個名字只有一個意思(AGENTS.md 命名 3 重 test 第 (3) 題)。依據:決策頁 r10 第 4 題甲(AI 擬、AI 建議;選項原文「全部改成「只能往上拉」」「下拉選單永遠不比觸發的按鈕窄、不小於預設下限」),user 2026-11-17 對這題沒有留言,同日回「我把我有意見的部分都留言了，沒意見的部分照你建議」= 採甲。2026-11-17 前下拉選單的 `minWidth` 是「整個取代預設下限」(可以比觸發元件窄),帳本 `0.1.0-beta.149` 記一條 behavior。

**2026-11-15 收斂並移除的舊名**(升版照表改;全部登記在變更帳本 `../../ds-changes.json` 的 `0.1.0-beta.149` 節,帶 `fix` 的由 `qijenchen-ds-codemod upgrade` 自動改):Button / SegmentedControl `fullWidth` → `width="fill"`;FieldControlGroup `block` → `width="fill"`;Input `autoWidth` → `width="hug"`;FieldGroup `horizontalLabelWidth` → `labelWidth`;DataTable `height` → `maxHeight`(`"auto"` → `"none"`、`"400px"` → `{400}`、`"100%"` 照寫);DialogContent `autoHeight` → `height="hug"`(2026-09 已停用,閘 `scripts/gates/browser/overlay-story-contract-invariant.mjs` S3);DialogContent `maxWidth` → `width`(A18:檔名或數字;它的行為一直是「寬」,不是只當上限,第 3 條)。原本「先保留一個版本、行為不變」,user 2026-11-15 定下相容政策之後同一天拿掉(見下方「相容政策」)。**欄位家族新增固定寬**:Select / Combobox / DatePicker / DatePicker.Range / PeoplePicker / TimePicker / Input 收 `width` 數字,NumberInput / LinkInput 收 `'fill' | 數字`(`../../src/components/Field/field-controls.spec.md`「寬度軸(width: fill / hug)」)。

**2026-11-17 移除的舊名**(A96;同上,登記在帳本 `0.1.0-beta.149` 節、帶 `fix`):DataTable `autoRowHeight` → `rowHeight="hug"`(`autoRowHeight={false}` 或不寫 → 不寫 = 固定列高)。**0.1.0-beta.160 再移除** `rowHeight`(「表格每一列的高怎麼長」這一列從上表拿掉):列高合成一套、沒有模式參數,`rowHeight="hug"` → 不寫(帳本 `0.1.0-beta.160` 的 `DataTableProps.rowHeight`,帶 `fix`;`../../src/components/DataTable/data-table.spec.md`「四、行高模式」)。

**世界級對照**(只列 2026-11-15 讀到原文的):
- CSS `width` 一個屬性同時收長度 / 百分比與關鍵字(`auto` / `max-content` / `min-content` / `fit-content` / `stretch`);`stretch`「behaving similar to `100%`」、`fit-content`「Use the available space, but not more than max-content」([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/width))—— 一個軸名同時收模式詞與長度。
- Figma:`layoutSizingHorizontal: 'FIXED' | 'HUG' | 'FILL'`,「maps directly to the "Horizontal sizing" dropdown in the Figma UI」([Figma Plugin API](https://developers.figma.com/docs/plugins/api/properties/nodes-layoutsizinghorizontal/))—— 設計師熟悉的 Fill / Hug。
- Adobe React Spectrum:所有元件共用 style props `width` / `height` / `minWidth` / `maxWidth` / `minHeight` / `maxHeight`,型別 `Responsive<DimensionValue>`(token、字串或數字)([Styling](https://react-spectrum.adobe.com/react-spectrum/styling.html))—— 上下限一律 `min*` / `max*`。
- Atlassian Modal:`width?: number | string | WidthNames`(`'small' | 'medium' | 'large' | 'x-large'`)、「The recommended way to specify modal width is using named size options」;`height?: number | string`([`@atlaskit/modal-dialog` types.d.ts](https://unpkg.com/@atlaskit/modal-dialog/dist/types/types.d.ts) L4、L39-L47)—— 同一個 `width` 收檔位與長度。
- GitHub Primer Dialog:`width` = small 296 / medium 320 / large 480 / xlarge 640,「Also accepts any valid CSS width value」;`height` 收 `auto`(「variable based on contents」)([Dialog.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/Dialog/Dialog.tsx) L123-L140)。
- Mantine Popover:`width?: PopoverWidth`,「Dropdown width, or `'target'` to make dropdown width the same as target element @default 'max-content'」([Popover.tsx](https://raw.githubusercontent.com/mantinedev/mantine/master/packages/@mantine/core/src/components/Popover/Popover.tsx) L85-L86)—— 模式詞與長度共用一個 `width`。
- 反方(不採,理由見決策頁乙案):MUI / Polaris 撐滿用布林 `fullWidth`、長度另取名字 —— 要另外發明「數字寬」的名字,AgentPanel 既有的 `width` 也得改名。

**機械閘**:`scripts/gates/static/sizing-props-invariant.mjs`(`npm run test:sizing-props`,CI 必跑;`--selftest` 對照組):R1 公開元件 props 不得有撐滿 / 跟內容的同義名、也不得把已移除的舊名加回來(0.x 標了 `@deprecated` 也紅,政策讀 `scripts/lib/compat-policy.mjs`);R2 DS 自己的 JSX 不得用已移除的舊名(含 `<DialogContent maxWidth>`,閘夾具也不例外);R3 `size` 只能是檔位(例外清單 = 上面第 4 條);R4 欄位家族型別不得漏出原生 `width` / `height`;R5 DS 自己的 `<DialogContent width>` 只寫檔名、不寫數字(閘夾具除外;`dialog.spec.md`「寬度檔位」);R6「一行的列有多高」只叫 `standardRowHeight`、只收數字(px)。
**2026-11-15 同日第二批(A19)新增**(預設全部不變):表格三個工具面板 `DataTableSortManager` / `DataTableFilterPanel` / `DataTableColumnVisibilityPanel` 收 `width` / `minWidth` / `maxWidth`(px;下限保護列、只能拉高,視窗夾限恆在 —— `../../src/components/DataTable/data-table.spec.md`「工具面板的寬度」);`PopoverContent` 收 `width`(數字 | `'hug'`,數字夾在視窗內);`SheetContent` 收 `width`(數字,左右側板,不超過 75%)。依據:工具面板 = 本節開頭 user 2026-11-11 那句(逐字);Popover / Sheet = 決策頁 r9「照既有原則直接做」的「Sheet、Popover 加寬度參數」(預選、user 未逐字選)。視窗夾限一份:`../../src/tokens/elevation/overlay-geometry.ts` `OVERLAY_VIEWPORT_MAX_WIDTH`。同批的「清單列的左右內距改成元件參數」不是尺寸軸,住 `Command` 的 `gutter`(`'field' | 'surface'`,`../../src/patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」客製方式)。
**待辦(不在 2026-11-15 這兩批)**:~~Dialog `maxWidth` 實為寬度(另案 A18 對話框寬度檔位)~~ —— 2026-11-15 A18 結案:改名 `width`(檔名 sm / md / lg / xl 或數字),見上方舊名清單與 `../../src/components/Dialog/dialog.spec.md`「寬度檔位」;~~DropdownMenu / SelectMenu 的 `minWidth` 是「取代預設下限」,表格工具面板的是「只能拉高」~~ —— 2026-11-17 A95 結案:全部「只能往上拉」,見上方規則第 8 條。

## 拖曳的替代路徑:搬移項(2026-12-04)

列的 ⋯ 選單裡「上移 / 下移…」那一組(WCAG 2.2 2.5.7 的單指標替代)。規則住各元件 spec(TreeView `../../src/components/TreeView/tree-view.spec.md`「點得到的替代路徑」;DataTable `../../src/components/DataTable/data-table.spec.md`「Row drag」),這裡只記名字。

| 名字 | (1) 對齊 DS 既有詞彙 | (2) 世界級 | (3) 同字在 DS 別處不同義? |
|---|---|---|---|
| `TreeItemMoveItems`(元件) | 「元件 + 單位 + `MoveItems`」同 `DataTableRowMoveItems`(單位:表格是 Row、樹是 TreeItem) | 元件名不對外比(DS 子元件命名慣例) | 否 |
| `moveActions`(TreeView 參數)| `actions` 在 TreeView 已指列上的動作(`inlineActions`);這組項目就放在列的 ⋯ 動作選單裡 | Atlassian Pragmatic DnD 設計準則的段名「Action menus for move actions」、句子「put the move actions inside of the menu」(https://github.com/atlassian/pragmatic-drag-and-drop/blob/d5913ed39fcfddf52c3d6f5a7c61acd0900a9d82/packages/documentation/constellation/08-design-guidelines/index.mdx );Chrome 開發者指引同一件事寫「movement controls or an actions menu」(https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/drag-and-drop )—— 逐字用「move actions」的一手只有 Atlassian 一家,第二家是近義寫法,照實記 | 否(全 DS 沒有別的 `moveActions`) |
| 值 `'up' \| 'down' \| 'inside' \| 'out'`(`TreeMoveAction`) | `up` / `down` = DataTable 搬移項的鍵;`inside` = `TreeDropPosition` 同一個字同一個意思(成為子 node);`out` = 播報鍵 `movedOut` 的字 | 不比(DS 內部值) | 否;不用 `indent` / `outdent`,因為 TreeView 的 `indent` 已指視覺縮排(spec「Indent」、`--tree-indent-*`) |

## 逐列函式(表格依列取值的參數;2026-12-04 登記)

DataTable 依列取值的參數一律 `get` + `Row` + 取的東西,收 `row: TData`(原始資料):表格參數 `getRowId` / `getRowAriaLabel`、欄定義 `meta.getRowOptions(row)` / `meta.getRowHref(row)`(三重 test 見 `../../src/components/DataTable/data-table.spec.md`「H7 / H9 / H12 / BL-150 新公開名的命名三重 test」)。回布林的照同一型寫成 `getRow` + 動詞片語;`isRowSelectable` 是更早的既有名,不擴張。

| 名字 | (1) DS 既有詞彙 | (2) 世界級 | (3) DS 別處 | 結論 |
|---|---|---|---|---|
| `getRowHasExtraContent`(0.1.0-beta.160,BL-168 (9);這一列此刻有沒有產品自己的額外內容 → 只決定對齊,`data-table.spec.md`「垂直對齊」) | 同上 `getRow*`;「額外內容」= 第一行以外、會讓這一列比一行高的內容(同段的格子錯誤是 DS 自己的那一種) | TanStack Table `getRowCanExpand?: (row: Row<TData>) => boolean`「If provided, allows you to override the default behavior of determining whether a row can be expanded.」、`getIsRowExpanded`「…whether a row is currently expanded.」(https://tanstack.com/table/v8/docs/api/features/expanding );MUI X 依列取列的幾何「return `"auto"` on the function passed to the `getRowHeight` prop」(https://mui.com/x/react-data-grid/row-height/ ) | DS 別處沒有 `ExtraContent` | 新增 |
| `getRowStartContent`(0.1.0-beta.160,BL-201;`type: 'title'` 欄這一列標題字前的前置節點 → `data-table.spec.md`「可開啟的文字欄」的「前置節點」)+ Input `startContent`(同一格的前置槽) | 同上 `getRow*`;`startContent` 照抄既有詞 —— MenuItem / SelectMenuOption / DropdownMenu / CommandItem 的自訂前置節點(`../../src/components/Menu/menu-item.spec.md`「startIcon vs avatar vs startContent」),同語意、同一個 `ItemPrefix` 槽 | 用同一個字:HeroUI Input `startContent`「Element to be rendered in the left side of the input.」(https://cdn.jsdelivr.net/npm/@heroui/input@2.4.20/dist/use-input.d.ts L28-L31)、HeroUI ListboxItem `startContent`「The listbox item start content.」(https://cdn.jsdelivr.net/npm/@heroui/listbox@2.3.20/dist/base/listbox-item-base.d.ts L35-L38);同概念不同字:Fluent UI Input `contentBefore`「Element before the input text, within the input border」(https://github.com/microsoft/fluentui/blob/d2375b2452d9b8882ed63d4f4e91d8f537379e27/packages/react-components/react-input/library/src/components/Input/Input.types.ts#L23-L24 )、MUI InputBase `startAdornment`「Start `InputAdornment` for this component.」(https://cdn.jsdelivr.net/npm/@mui/material@7.3.6/InputBase/InputBase.d.ts L211-L214)—— 用此字的只有一家,依 M23 DS 既有詞優先 | 不叫 `getRowPrefix`:欄定義已有 `meta.prefix` = 數字 / 金額的前綴字(`../../src/components/DataTable/column-types.ts`),同字不同義 | 新增(沿用既有詞) |
| `getRowCanDrag`(0.1.0-beta.161,BL-257 (a);這一列能不能搬 → 0.1.0-beta.162 起(BL-316)把手停用、滑過說明原因,列選單的搬移項照列、停用帶同一句原因(161 時是沒有把手、不列搬移項),仍是別的列的落點,`data-table.spec.md` Row drag「產品自己的規則」) | 同上 `getRow` + 動詞片語(回布林);`Drag` = 同表 `enableRowDrag` / `enableSubRowDrag` 的字 | `getRow` + `Can` + 能力:TanStack Table `getRowCanExpand?: (row: Row<TData>) => boolean`(https://tanstack.com/table/v8/docs/api/features/expanding );逐列決定能不能拖:AG Grid ColDef `rowDrag?: boolean \| RowDragCallback<TData, TValue>;`「`boolean` or `Function`. Set to `true` (or return `true` from function) to allow row dragging.」(https://cdn.jsdelivr.net/npm/ag-grid-community@33.3.2/dist/types/src/entities/colDef.d.ts L548-L553) | DS 別處沒有 `CanDrag`;不叫 `isRowDraggable`(`isRowSelectable` 是更早的既有名,本段不擴張) | 新增 |
| `getRowDragDisabledReason`(0.1.0-beta.162,BL-316;`getRowCanDrag` 回 false 的列為什麼不能搬,回字串 → 停用把手的 Tooltip 與讀屏名、列選單停用搬移項的原因同一句;不傳或回空字串 = 表格字表 `labels.rowDragDisabledReason`,預設「這一列無法移動」,`data-table.spec.md` Row drag「產品自己的規則」(a)) | 同上 `get` + `Row` + 取的東西;`Drag` = 同表 `getRowCanDrag` / `enableRowDrag` 的字;`DisabledReason` 照抄 DS 既有的「停用要說明為什麼」參數 `disabledReason`(DropdownMenuItem / CommandItem / SelectMenuOption / Button / Chip / SegmentedControl,`../../src/components/DropdownMenu/dropdown-menu.spec.md`「停用項的原因」)與字表鍵 DatePicker `nowDisabledReason`(`../../src/components/DatePicker/date-picker.tsx`)—— 本表把同一個字接在逐列函式後面,搬移項停用時就是把它傳給 DropdownMenuItem `disabledReason` | 依列回拖曳相關字串的函式:AG Grid ColDef `rowDragText?: (params: IRowDragItem, dragItemCount: number) => string;`「A callback that should return a string to be displayed by the `rowDragComp` while dragging a row.」(https://cdn.jsdelivr.net/npm/ag-grid-community@33.3.2/dist/types/src/entities/colDef.d.ts L554-L560);逐項說明為什麼不能用的字:Primer React ActionList.Item `inactiveText?: string;`「Text describing why the item is inactive. This may be used when an item's usual functionality is unavailable due to a system error such as a database outage.」(https://cdn.jsdelivr.net/npm/@primer/react@37.27.0/lib/ActionList/shared.d.ts L41-L45;它的範圍是系統錯誤,本表是產品規則 —— 只借「逐項給原因字串」這個形狀,字用 DS 既有的 DisabledReason,M23) | DS 別處的 `disabledReason` 都是單一項目的字串參數、同義(停用的原因);沒有逐列函式形狀的同名 | 新增 |
| `getRowName`(0.1.0-beta.161,BL-257 (d);列名:拖曳播報、選單搬移的播報、「移到…」;不傳 = `type: 'title'` 欄的值 →「第 n 列」) | 同上 `get` + `Row` + 取的東西;`Name` = 播報的 `DragItemInfo.name`(`../../src/lib/drag-announcements.ts`)與「移到…」的 `nameOf` | 依項目取名字的函式:MUI X Tree View `getItemLabel?: (item: R) => string;`「Used to determine the string label for a given item.」(https://cdn.jsdelivr.net/npm/@mui/x-tree-view@7.29.1/internals/plugins/useTreeViewItems/useTreeViewItems.types.d.ts L102-L109)—— 同形,字用 DS 既有的 Name(M23) | 不叫 `getRowLabel`:本元件 `labels` 是介面字表(`DataTableLabels`),同字不同義;不沿用 `getRowAriaLabel`:那是列勾選框的讀屏名(整句,預設「選取此列」),這裡要的是嵌在句子裡的名字 | 新增 |

## 列的搬移(DataTable 樹狀搬移 + 列選單;2026-12-04 登記,0.1.0-beta.160,BL-084 + BL-029)

規格住 `../../src/components/DataTable/data-table.spec.md` Row drag「樹狀搬移」「點得到的替代路徑」。四個新名都接在既有的 `enableRowDrag` / `onRowReorder` / `rowActions` 旁邊,型別的三個位置值與 TreeView `TreeDropPosition`(`'before' | 'after' | 'inside'`,`../../src/components/TreeView/tree-view.tsx`)同一組。

| 名字 | (1) DS 既有詞彙 | (2) 世界級 | (3) DS 別處 | 結論 |
|---|---|---|---|---|
| `enableSubRowDrag`(子列也有把手) | 同表 `enableRowDrag` 的 `enable` + 能力;`SubRow` = TanStack 型別透傳的 `subRows` / `getSubRows`(本元件 `tableOptions`) | TanStack Table `enableSubRowSelection`「Enables/disables automatic sub-row selection when a parent row is selected,」(https://tanstack.com/table/v8/docs/api/features/row-selection );`enable` + 列 + 拖曳的布林開關:Material React Table `enableRowDragging?: boolean;`(https://cdn.jsdelivr.net/npm/material-react-table@3.2.1/src/types.ts L877)、Mantine React Table `enableRowDragging?: boolean;`(https://cdn.jsdelivr.net/npm/mantine-react-table@1.3.4/src/types.ts L748);子列叫 `subRows`:Material React Table `subRows?: MRT_Row<TData>[];`(同檔 L741)、「Material React Table has support for expanding sub-rows or tree data.」(https://www.material-react-table.com/docs/guides/expanding-sub-rows )—— 後兩家建在 TanStack 上,`subRows` 一詞不獨立於 TanStack,`enable…Drag…` 開關是它們自己的 | DS 別處沒有 `SubRow` 開頭的參數 | 新增 |
| `canDropRow(sourceId, targetId, position)`(判斷回呼) | `can` + 動詞:同表欄位 `column.getCanHide()`(TanStack 透傳);`Row` 跟 `onRowReorder` 的受詞 | react-dnd `canDrop(item, monitor)`「Use it to specify whether the drop target is able to accept the item. If you want to always allow it, omit this method.」(https://github.com/react-dnd/react-dnd/blob/main/packages/docsite/markdown/docs/03%20Using%20Hooks/useDrop.md );Atlassian Pragmatic drag and drop `dropTargetForElements` 的 `canDrop?: (args: DropTargetGetFeedbackArgs<DragType>) => boolean;`「Used to conditionally block dropping.」「Return `false` if you want to block a drop.」(https://cdn.jsdelivr.net/npm/@atlaskit/pragmatic-drag-and-drop@4.0.0/dist/types/internal-types.d.ts L305-L320) | DS 別處沒有 `canDrop`(TreeView 的合法性寫在元件內) | 新增 |
| `onRowMove(sourceId, targetId, position)`(寫回回呼,傳了 = 樹狀模式) | 照抄 `onRowReorder` 的 `on` + `Row` + 動詞與三個參數;`Move` = 換位置也換上層(`Reorder` 只換順序) | react-arborist `onMove`「const onMove = ({ dragIds, parentId, index }) => {};」(https://github.com/brimdata/react-arborist );React Aria `useDragAndDrop` 的 `onMove?: (e: DroppableCollectionReorderEvent) => void;`「Handler that is called when items are moved within the source collection. This handler allows dropping both on or between items, and items may be moved to a different parent item within a tree.」,同檔 `onReorder`「It does not allow moving items to a different parent item within a tree.」(https://cdn.jsdelivr.net/npm/@react-types/shared@3.37.1/src/dnd.d.ts L229-L238)—— Move / Reorder 的分界與本表相同 | TreeView 的寫回叫 `onDragEnd(event)`(只服務拖曳);這裡拖曳與選單共用,故不叫 drag | 新增 |
| `DataTableRowMoveItems`(放進 ⋯ 的搬移項) | `DataTable` + 子元件的既有前綴(`DataTableSortManager` / `DataTableColumnVisibilityPanel`);`Items` = 一組 `DropdownMenuItem` | 整個名字沒有別家用(查過 Atlassian Pragmatic DnD、React Aria、KendoReact、Salesforce Lightning);拆字:**Move** = 這組選單項的動詞,Atlassian Pragmatic DnD 官方範例列的 ⋯ 選單「Move up」「Move down」放在一個 `DropdownItemGroup`(https://github.com/atlassian/pragmatic-drag-and-drop/blob/d5913ed39fcfddf52c3d6f5a7c61acd0900a9d82/packages/documentation/examples/pieces/table/menu-button.tsx L84-L91)、KendoReact ListBox 內建工具 `moveUp` / `moveDown`(https://cdn.jsdelivr.net/npm/@progress/kendo-react-listbox@18.0.0/interfaces/ListBoxToolBarProps.d.ts L11-L21);**Items** = 本 DS 的 `DropdownMenuItem`(第 (1) 欄);放在哪:Atlassian 設計準則「If the item already has a more actions (…) menu, put the move actions inside of the menu.」(https://github.com/atlassian/pragmatic-drag-and-drop/blob/main/packages/documentation/constellation/08-design-guidelines/index.mdx ) | DS 別處沒有同名出口 | 新增 |
| `onRowDropRejected(sourceId, targetId)`(0.1.0-beta.161,BL-257 (c);指標放開在這張表、不能放的列上時呼叫;原位 / 表頭 / 表格外 / Esc 不呼叫) | `on` + `Row` 同 `onRowReorder` / `onRowMove`;`Reject` = FileUpload `onReject`(被 maxSize / accept 擋下的檔案,`../../src/components/FileUpload/file-upload.tsx`)同一個字;與 `canDropRow` 同族(判斷說不行 → 放開時告訴產品) | react-dropzone `onDropRejected?: (fileRejections: FileRejection[], event: DropEvent) => void;`(https://cdn.jsdelivr.net/npm/react-dropzone@14.3.8/typings/react-dropzone.d.ts L48),說明「Cb for when the `drop` event occurs. Note that if no files are rejected, this callback is not invoked.」(https://cdn.jsdelivr.net/npm/react-dropzone@14.3.8/src/index.js L244-L250) | DS 別處沒有 `DropRejected` | 新增 |
| `onRowMove` / `onRowReorder` 的回傳 `void \| boolean \| Promise<boolean \| void>`(0.1.0-beta.161,BL-257 (b);`false`、Promise 解成 `false` 或被拒絕 = 沒寫進去,念「未變更順序」) | 名字不變;回傳值帶結果同 DS `useFormValidation` 的 `onSubmit`(`void \| 錯誤 \| Promise<…>`,`../../src/components/Field/use-form-validation.ts`) | 寫回回呼回傳結果、可等非同步:MUI X Data Grid `processRowUpdate?: (newRow: R, oldRow: R, params: { rowId: GridRowId; }) => Promise<R> \| R;`,`onProcessRowUpdateError`「Callback called when `processRowUpdate` throws an error or rejects.」(https://cdn.jsdelivr.net/npm/@mui/x-data-grid@7.29.0/models/props/DataGridProps.d.ts L773-L788) | — | 型別放寬(不回傳的寫法照舊) |
| `rowMoveActions`(0.1.0-beta.161,BL-257 (e);列 ⋯ 放哪幾個搬移項、什麼順序;預設全放、`[]` = 都不放也不補 ⋯;DS 自動補的 ⋯ 與 `DataTableRowMoveItems` 都照它) | 同形同義照抄 TreeView `moveActions`(上一段「拖曳的替代路徑:搬移項」;放在根元件、不放在選單項元件,所以自動補的 ⋯ 也管得到);加 `row` 前綴 = 本表依列參數的慣例(`enableRowDrag` / `onRowMove` / `getRowCanDrag`),且本表另有欄的搬移(`enableColumnReorder`),只寫 `moveActions` 分不出搬的是列還是欄 | 依據同上一段 `moveActions` 那一列,本列不另比 | DS 別處只有 TreeView `moveActions`(同義,差在單位前綴) | 新增 |
| 值 `'up' \| 'down' \| 'move-to'`(`DataTableRowMoveAction`) | 值 = 選單項既有的 `data-row-move-item` 鍵;`up` / `down` 同 TreeView `TreeMoveAction`;`move-to` =「移到…」(`labels.moveRowTo`);型別名照 `DataTableRowMovePosition` 的 `DataTable` + `RowMove` + 角色 | 不比(DS 內部值) | 否 | 新增 |

另加型別出口 `DataTableRowMovePosition`、`DataTableRowMoveAction`(0.1.0-beta.161)與 `labels`(`DataTableLabels`)的 `rowMoreActions` / `moveRow*` 鍵(帶 DS 預設中文,I18nProvider `data-table` 可換)。

## 傳元素的參數(2026-12-04 登記)

公開參數要一個 DOM 元素時,值是**元素本身**(`HTMLElement | null`;呼叫端用 state 接 ref,元素掛上後才有、換了會重跑),名字照它被拿去做什麼分兩種(DS 現況,2026-12-04 全 DS grep):

- **東西渲染進去的宿主** → `container` / `<用途>Container`:`useDragAccessibility` 的 `container`(dnd-kit 讀屏節點掛的位置)、Dialog / AppShell / FileViewer 的 `portalContainer` / `maskContainer`。
- **被標記或特別對待的元素** → `<用途>Element(s)`:Dialog / AppShell 的 `persistentElements`(回傳元素的函式)、SortableList 的 `escapeLayerElement`。

| 名字 | (1) DS 既有詞彙 | (2) 世界級 | (3) DS 別處 | 結論 |
|---|---|---|---|---|
| `escapeLayerElement`(0.1.0-beta.160,BL-078;拖曳中 `Esc` 只取消拖曳的範圍,`../../src/components/SortableList/sortable-list.spec.md`「參數」「鍵盤」) | `escapeLayer`(`useDragAccessibility().escapeLayer`、`escapeLayerProps`)+ 上面第二種的 `Element` 結尾 | 見該規格「命名」表(Ariakit `portalElement`、focus-trap-react `containerElements`,各附原文與來源) | 沒取 `escapeLayerContainer`:沒有東西渲染進去,同字不同義 | 採用。0.x 新元件同一版的新參數,登記在變更帳本 0.1.0-beta.160 SortableList 那條 `added`(下方「相容政策」發版說明第 1 條「新的選填參數」),沒有舊名、不留墊片 |

## 整頁主題(2026-12-08 登記,0.1.0-beta.162,BL-358)

規則住 `../../src/tokens/color/color.spec.md`「主題」(`<html data-theme>` 只有一個寫入者、切換當下不做顏色過場),這裡只記名字。

| 名字 | (1) DS 既有詞彙 | (2) 世界級 | (3) DS 別處 | 結論 |
|---|---|---|---|---|
| `setDocumentTheme(theme)`(根出口與子路徑 `tokens/color/document-theme`;寫 `<html data-theme>`,換的那一刻暫停全頁 transition、下一幀恢復) | `Theme` = `data-theme` 與 Storybook 工具列 `globals.theme` 的字;`Document` = 寫在 `document.documentElement`(Avatar 內部讀同一個屬性的 `useDocumentTheme`,`../../src/components/Avatar/avatar.tsx`,同義);加 `Document` 是因為 DS 另有一塊區域換主題(任何容器的 `data-theme`,color.spec.md「Nested Theme」),這支只管整頁 | 命令式寫主題都叫 set…:next-themes `setTheme`(`useTheme()` 回傳,https://github.com/pacocoursey/next-themes/blob/3a43743798db3008a0fc59e8bcc9d6e1bb5d4752/next-themes/src/types.ts L22-L23)、Mantine `setColorScheme`(https://github.com/mantinedev/mantine/blob/6c7b84b6c46173397789f9f0ea1e2e05734ea6ed/packages/@mantine/core/src/core/MantineProvider/use-mantine-color-scheme/use-mantine-color-scheme.ts L33-L40)、Chakra UI `setDataset(value)` 寫 `document.documentElement.dataset.theme`(https://github.com/chakra-ui/chakra-ui/blob/57cb707593b56292c7f61825ac9f1be82c280c3f/packages/components/color-mode/src/color-mode.utils.ts L16-L21) | 否(Avatar 那支是內部、只讀,指同一個東西) | 新增 |
| `DocumentTheme`(型別 `'light' \| 'dark'`) | 同上 | Mantine `MantineColorScheme = 'light' \| 'dark' \| 'auto'`(同上 commit `packages/@mantine/core/src/core/MantineProvider/theme.types.ts` L135);next-themes 主題名是任意字串、預設 `['light', 'dark']`(同上 commit `next-themes/src/index.tsx` L23)—— DS 的「跟著系統」由產品算成 light / dark 再傳進來,所以不收第三個值 | 否 | 新增 |
| Storybook `parameters.themes.disable`(`@qijenchen/storybook-config`:範例自己管主題,共用 decorator 不寫主題、管理介面工具列的「主題」在這則範例上不出現) | 同檔已在用 Storybook 的「`<功能>: { disable: true }`」形狀:`backgrounds: { disable: true }`(`packages/storybook-config/preview.tsx` sharedParameters) | Storybook addon-themes `themes?: { disable?: boolean; themeOverride?: string }`「Remove the addon panel and disable the addon's behavior」(https://github.com/storybookjs/storybook/blob/deb929b1e1a943a37da82946fa11b42b983d704e/code/addons/themes/src/types.ts L12-L17),它的全域鍵同樣叫 `theme`(同目錄 constants.ts L3-L5 `PARAM_KEY = 'themes'`、`GLOBAL_KEY = 'theme'`);`disable` 時它的工具列按鈕不畫(同目錄 theme-switcher.tsx L69-L71 `if (disable) { return null; }`),它自己的 decorator 不讀 `disable`、照樣寫屬性(同目錄 decorators/data-attribute.decorator.tsx L26-L37);本 DS 兩半都照全句:工具列「主題」不畫(`packages/storybook-config/addons/ds-devmode/ThemeTool.tsx`),共用 decorator 也不寫主題。同檔的 `backgrounds: { disable: true }` 在 Storybook 10 同樣是工具列按鈕不畫(`storybook/dist/core-server/presets/common-manager.js` `BackgroundTool` 的 `if (disable) return null`) | 否(DS 沒有別的 `themes` 參數) | 新增 |

## 列後面的位置(2026-12-09 登記,0.1.0-beta.162)

規則住 `../../src/patterns/element-anatomy/row-suffix.spec.md`「列後面的東西:三個位置」(名字後面 / 行尾 / 列尾各放什麼、對齊哪裡、哪兩個不能同時出現),這裡只記名字。名字的形狀 =「哪一行(`label` / `description`)」+「那一行的哪裡(緊接在字後面 = `End`;那一行的最右邊 = `LineEnd`)」+ DS 既有的 `Content`(傳 ReactNode 的內容插槽,同 `endContent`)。

| 名字 | (1) DS 既有詞彙 | (2) 世界級 | (3) DS 別處 | 結論 |
|---|---|---|---|---|
| `ItemContent` 的 `labelEndContent`(名字後面:緊接名字、名字太長時名字先截斷;0.1.0-beta.168 起 `MenuItem` / `DropdownMenuItem` / `CommandItem` 同名轉給它) | `label*` 部位前綴(同檔 `labelTruncate` / `labelClassName`)+ `endContent`(上方「`prefix` / `suffix` canonical」表的 trailing slot 名) | Fluent 2 web TreeItemLayout 的 `iconAfter`(緊接在主內容後面)與 `aside`(尾端)分開命名;Primer ActionList 的說明預設緊接在字後面(兩家的原文與一手出處住該規格「世界級對照」)—— 「字後面」與「尾端」是兩個名字,DS 用 `End` / `LineEnd` | 沒取 `labelSuffix`:`suffix` 當內容插槽名在上表禁用;沒取 `labelMeta` / `labelBadge`:名字不該限定放什麼(產品決定放標籤、圖示或狀態字) | 新增 |
| `ItemContent` 的 `labelLineEndContent`(第一行行尾)、`descriptionLineEndContent`(第二行行尾;0.1.0-beta.168 起 `MenuItem` / `DropdownMenuItem` / `CommandItem` 同名轉給它,選單列的第一行行尾仍叫 `tag`) | `label*` / `description*` 部位前綴 + `endContent`;`Line` = 那一行(同檔 `descriptionWrap` 的「行」) | Fluent 2 iOS TableViewCell 的 title / subtitle / footer 各有一個 trailing accessory;Fluent Northstar ListItem `headerMedia`(第一行尾)/ `contentMedia`(第二行尾);一手出處同上 | 沒取 `meta` / `aside` / `timestamp`:同上,不限定內容;沒取 `headerMedia`:DS 的第一行叫 `label` 不叫 header | 新增 |
| `ItemContent` 的 `rowPaddingEnd`(列的右內距,CSS 長度字串;這一列沒有列尾、行尾就是最右端時傳,行尾單一顆按鈕 / 圖示 / 純文字的補距照同檔「列的右端後綴與內容的最小距離」) | `Row`(`rowEndSuffixStyle` / `ROW_END_FOLLOW_PREFIX`)+ `PaddingEnd`(邏輯方向,同 Tailwind `pe-*`) | CSS 邏輯屬性 `padding-inline-end`、Tailwind `pe-*`:結尾方向的內距都叫 padding end | 沒取 `px`:只管結尾那一邊;沒收數字:列的內距常是 `var(--item-px)` 這類 token | 新增 |
| `ItemSuffix` 的 `rowColumnGap`(這一列的列距,CSS 長度字串,預設 `'0.5rem'` = `gap-2`;列距不是 8 的列跟 `rowPaddingEnd` 一起傳,補的距離 = 右內距 − 列距,最小距離才剛好 = 右內距;2026-12-10 BL-371,規則同檔「列的右端後綴與內容的最小距離」) | `Row`(同上一列 `rowPaddingEnd`)+ CSS 屬性名 `ColumnGap` | CSS `column-gap`:橫排的 flex 容器裡,項目與項目之間的間距就是它(<https://www.w3.org/TR/css-align-3/#column-row-gap>);React style 物件同名 `columnGap` | 沒取 `rowGap`:CSS `row-gap` 是換行之後行與行之間(直向)的間距,同字不同義;沒取 `gap`:分不出是哪一層(ItemSuffix 自己裡面也有 `gap-2`) | 新增 |
| `data-item-slot`(`label-end` / `label-line-end` / `description-line-end` / `row-end`)、`data-prefix-align="block"`(DOM 記號,不是 props) | `data-item-desc`(同檔既有記號)、`ItemPrefix` 的 `align="block"` | — | 給列尾的兄弟選擇器與量測閘認位置用;產品不讀、不寫 | 新增 |

## 相容政策(改名 / 移除;2026-11-15,唯一住處)

**依據**(user 2026-11-15 原話,逐字):
- 「目前整個ds都沒有實際消費者，所以不用顧及改名會造成breaking change 甚至之前整個ds有為了避免消費者被影響而做的多餘的向後相容應該都可以拿掉確保整個ds還是能如期運作且乾淨，因為根本就不會有消費者被影響」
- 「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分，確保ds可以如期運作並乾淨才是重點，反正你發版的時候會有release note,大家自己看release note去更新就好了 看我上述說的是否合理，若合理看有哪些地方要調整才能永遠達到我要求的工作流程」
- 「主要其實也是讓要更新的消費者，通常會是 AI ，可以很清楚明確知道新版增刪改了什麼可以避免breaking change ，也可以更有效率更準確地直接符合新的ds的規範和原則 … 但基本上我們完全不用對這些消費者負責，不用向後相容」
- semver 2.0.0([原文](https://semver.org/spec/v2.0.0.html))第 4 條:「Major version zero (0.y.z) is for initial development. Anything MAY change at any time. The public API SHOULD NOT be considered stable.」;第 9 條:「A pre-release version indicates that the version is unstable and might not satisfy the intended compatibility requirements」。
- 同方向的既有規則:M23(f)「『向後相容』不是把新裁示變成可選的理由」(`../rules/meta-patterns.md`)。

**規則**(哪一種政策由 `packages/design-system/package.json` 的 `version` 決定;機器判斷只住 `scripts/lib/compat-policy.mjs`,閘都讀它):
1. **0.x 或帶預發布標籤**(例:`0.1.0-beta.148`)= **不做向後相容**:
   - 改名 / 移除參數、元件、root 出口、token、預設行為時**不留舊名**:不標 `@deprecated`、不在內部把舊名轉成新名、不為「既有 consumer 不會壞」留任何墊片。
   - **同一版**把 DS 自己的程式、範例、規格、模板、閘夾具全部改成新寫法。
   - **登記變更帳本**(取代相容墊片的機制,給升版的消費端 —— 通常是 AI —— 照表改):`../../ds-changes.json`(repo 路徑 `packages/design-system/ds-changes.json`,隨 npm 出貨)「下一版」那一節,每條寫 surface / target / change / to / do / spec,能機械改寫就附 `fix`;token 退場另在分類表 `retired` 登記 user 原話(`../../src/tokens/orphan-tokens.spec.md`「退場流程」)。節的鍵 = 含這些變更的版本號;已發布的節不改,寫錯在新節加 `errata`。
   - **`fix` 的修法**(升版改寫器 `npx qijenchen-ds-codemod upgrade` 認得的全部;清單本體 = `../../tools/changes/ledger.mjs` 的 `LEDGER_FIX_OPS`,這一行逐項相同,閘 NC3 比對):`rename-prop` / `rename-export` / `rename-token`(改名)、`add-column-meta`(某參數是某值的元件,欄定義補 meta 鍵;例 rowHeight="hug" 的 DataTable 文字欄補 wrap: true)、`replace-import`(從外部套件 import 的名字換成 DS 出口)、`add-type-argument`(外部型別補一個型別參數)、`remove-option-keys`(DS 元件參數物件裡外部套件已刪的鍵);後三種給 DS 換掉底下的外部套件時用(例 0.1.0-beta.165 TanStack Table 8 → 9)。
   - **外部套件換大版的宣告**(`externalMajors`):DS 把底下的外部套件換了大版(例 0.1.0-beta.165 的 react-day-picker 9 → 10),那一條寫 `externalMajors: ["<套件名>"]` —— 有沒有 `fix` 都要寫;升版指令只照它把消費端自己直接相依的舊大版改成 DS 的範圍,不從 `fix` 推測。已發布節的條目用新節的 `errata` 補宣告。
   - 規格只留「改名紀錄 / 升版對照」,不寫「保留一個版本」;理由欄不得用「向後相容 / 不影響既有 consumer」當理由 —— 預設值要寫它的設計理由,寫不出來就列成待 user 決定的預設值問題。
2. **1.0 以後的正式版**:改名留舊名一個版本(`@deprecated` + 內部轉新名,同時傳時新名勝),下一版才刪。【AI 推導 2026-11-15】沿用 2026-11-15 前第 5 條的寫法;user 還沒有對 1.0 之後的政策說過話,升 1.0 時要再確認。
3. **不在這條政策裡的**:token「要不要退場」仍由 user 逐字決定(改的是對外的 token 組,屬產品 / UI SSOT;那是授權,不是相容)—— 這條政策只拿掉「先保留一版、下一版才刪」的程序。擋舊名寫回的守衛(禁用清單、型別 `Omit`)不是相容,保留。外部套件(Radix / TanStack)自己改的名字不是 DS 的舊名,DS 不替它留轉接;但 DS 換掉底下的外部套件、消費端照外部套件舊寫法寫的那幾行要跟著改時,照規則 1 登記帳本,能機械改寫的附 `replace-import` / `add-type-argument` / `remove-option-keys`。
4. **升級路徑**(0.x 或帶預發布標籤;2026-12-14 user 原話,逐字:「不用管那些舊版本能不能正常運作，確保新出的版本可以即可」「我們就是beta幹嘛去維護舊的？⏎確保最有效率」):
   - **只保證新出的這一版**:在共用安裝驗證的兩種環境(一般網路;只能經 http registry 網址安裝、此外完全斷網 —— `scripts/lib/registry-install-verification.mjs` 的 `INSTALL_MODES`)從零建得起,而且這一版自帶的升級交易能把上一個 npm 版建的專案升到這一版(同一支的升級回合);**這一版自帶的升級程式之後能把它建的專案升到下一版** —— 下一版還不存在,用候選只改版號重新打包的模擬下一版,在一般網路那一格由全新專案升上去(`scripts/lib/registry-install-runner.mjs` 全新回合的「前進」,判定 `advanceProblems`)。
   - **不維護更舊的**:不為更舊版本建的專案補升級路徑、不補文件、不驗更舊版本的程式;那些專案的路 = 用新版重建、再把產品檔搬進去。
   - **新版要送得到的那一格照驗**【AI 推導 2026-12-15】:範本 repo 與產品是用它們已裝的那一版程式升上來的,所以上一個已發布版本的升級程式要收得下這一版的套件(`scripts/gates/static/previous-release-upgrade-compat.mjs`)—— 驗的是新版送不送得到,不是舊版還能不能用。
   - 1.0 以後的升級路徑 user 還沒說過,升 1.0 時要再確認(同規則 2)。

**發版說明的登記規則**(新增 / 行為與畫面變更 / 破壞性變更;2026-11-24):目的同上第三段 user 原話(「…可以很清楚明確知道新版增刪改了什麼…」);下面的分界與時點【AI 推導 2026-11-24】—— user 沒有逐條說過哪一類怎麼分,有不同意見時以 user 為準改這裡。
1. **一個改動登記成下面其中一類**,寫進變更帳本「下一版」那一節(與破壞性變更同一節):
   - **破壞性變更**(`changes`):消費端照舊寫會編不過、壞掉,或得到不同結果 —— 上面規則 1 的改名 / 移除 / 必填 / 收窄 / 預設值,與機器量不到的 `behavior` / `rule`。
   - **新增**(`added`):多了可以用的東西,原本的寫法一行都不用改 —— 新元件、新出口或子路徑、新的選填參數、參數多收的值、新 token / utility class、帶預設值的新 labels 鍵、新的 CLI 指令或選項、出貨檔(例 `ds-changes.json`)多的欄位。
   - **行為與畫面變更**(`updated`):既有的東西不用改程式,但看起來或用起來和上一版不同 —— 尺寸、間距、顏色、字級、圖示、動畫、預設文案、鍵盤 / 焦點 / 點擊 / 讀屏朗讀,以及修錯之後的行為。消費端得改程式才不會壞的不是這一類,寫破壞性變更。
   - **無使用者可見變化**(`noVisibleChange`,不進說明):改到預覽看得見的檔,但用 DS 做產品的人在元件畫面與行為上看不到差異 —— 重構、註解、內部型別、只改範例頁(`*.stories.tsx`)的示範內容或說明、只服務自動量測的 `test-only` 範例。一定寫 `reason`(一到三句:為什麼看不到差異)。
2. **每條寫什麼**:`added` / `updated` 寫 `id`(`<版本>/<英數>`)、`target`(消費端寫得出來的名字)、`note`(一到三句:消費端看得到什麼)、`spec`(出貨檔「段名」)、`paths`(涵蓋的 repo 檔,或以 `/` 結尾的資料夾;不用萬用字元,資料夾至少三層、在 `packages/<套件>/src/` 底下要指到 `src/<類別>/<名字>/`);`added` 另可列 `exports`(涵蓋的新出口)。破壞性變更條目也可以帶 `paths`,已寫在那裡的改動不必再寫一條。
3. **誰、什麼時候**:改動的作者(人或 AI 實作者)**在同一個 commit** 寫入條目,不留到合回或發版前補。
4. **機械閘**:`scripts/gates/static/release-notes-coverage-invariant.mjs`(`npm run test:release-notes-coverage`,CI 必跑;`--selftest` 對照組):跟上一個發布 tag 比,改到預覽看得見的檔(集合 = `scripts/tools/release-orchestrator.mjs` 的 `PRODUCT_VISIBLE`)或新增公開出口 / 子路徑(`public-surface-invariant` 量的同一套 exports)卻沒有任何一條涵蓋 → 紅;`paths` 對不到改動、豁免沒寫理由、`paths` 太寬也紅。
5. **解掉的待辦編號**(`backlog`,2026-12-01,BL-066;起因:workspace 回報 0.1.0-beta.151 / 153 已修的兩件事,下游的「等上游」列與暫時做法到 157 才發現,因為帳本沒有待辦編號、消費端對不起來):
   - 條目(`changes` / `added` / `updated`)解掉某個 DS 待辦(`governance/backlog/items.json`)時,同一條帶 `backlog: ["BL-###"]`;**只寫做完的編號**,做一部分的不寫(下游會照它拿掉暫時做法)。做完但沒有畫面 / API 變化的(DS 內部工具、CI、規格字句更正),在 `noVisibleChange` 寫一條 `{ backlog, reason }`。
   - 已發布的節不改:更早條目漏寫的編號,在「下一版」那一節加 `errata: [{ supersedes: <那一條的 id>, backlog: [...] }]` 補登(`added` / `updated` 條目的勘誤只准補 `backlog`);更早做完、沒有條目的,在「下一版」的 `noVisibleChange` 寫 `{ backlog, reason }`,理由寫明哪一版做完。
   - **機械閘**:`scripts/generators/backlog.mjs --check`(在 `npm run governance:check` 裡;`--selftest` 對照組):待辦正本 `done` 且 `doneRef` 是版號的項,帳本那一版要有條目(或補登它的勘誤)寫到它,或在那一版或之後的 `noVisibleChange` 寫到它;帳本寫到的編號必須存在、而且是 `done`、版本對得上 —— 少一邊都紅。GitHub Release 說明在三段之後多一段「解掉的待辦」(這一節有登記才出)。
   - **產品端**:產品 `npm run governance:check` 讀已裝套件的帳本,擋產品程式裡還留著的 `// @ds-workaround BL-###: <理由>` 與待辦裡還在等這些編號的列(規則與格式:`../templates/consumer-governance.md`「Backlog and handoff」)。
6. **不給 user 看的理由**(`reviewPage`,2026-12-07;起因 user 原話:「確認有按照工作規範確保不需要我看的就不要給我看？」):條目(`changes` / `added` / `updated` / `noVisibleChange` / 豁免)涵蓋的改動若不該上給 user 的檢視頁(哪些不該上 → `../skills/propose-options/SKILL.md`「給 user 的決策頁」),同一條寫 `reviewPage: { skip, … }`,`skip` 六選一、各自要帶機器驗得到的依據:`spec-restored`(`spec: "<檔>.spec.md:<行>"`,那一行的段落相對上一個發布 tag 沒變;那一段本身改過時加 `rule`:沒變的那句規則原文;那句標了【AI 推導】不算依據)/ `decided`(`backlog` + `quote` + `seen`:`done` 的待辦、原話逐字完整子句在案且不是問句;`seen` = user 看過改動後畫面時說的原話,出處指向頁面或預覽、時間晚於最後一個改動 —— 已拍板 ≠ 看過成品;標準圖不帶 `seen` 也可以:這一版改到畫面的 commit 都列了那個編號、證得出只來自該決定,AI 自己套用)/ `asked`(`backlog`:這條改動由待辦正本那一項代表 —— 還在問的決策題(頁面「要你決定」),或 user 已答、還沒做完的 user 類待辦(`source` 有一則不全是問句的原話,逐子句判問句;頁面「已定案、下一版做」一行:標題 + 原話逐字 + 目標版);兩者都不是就上頁)/ `docs-only`(不帶欄位:只改說明頁的字,不碰元件標籤與它的屬性 —— 從說明頁版面模組(`stories-helpers/anatomy/`、`examples/document`、`examples/section-heading`、`examples/example-captions`、`examples/tutorial-page`)匯入的排版標籤不算元件,`stories-helpers/scene/` 與 `examples/demo-actions` 的場景元件照算;或只動 `test-only` 範例;說明頁排版模組本身、只定義 `document-*` 樣式而且沒有元件用到的共用樣式檔也算;標準圖 = 同機量測的兩份裡範例的骨架相同(`scripts/lib/example-kept.mjs`,不看字的內容),範例的樣子或結構變了、量不到 → 上頁)/ `imperceptible`(不帶欄位:機器讀同機量測 —— `node scripts/gates/static/user-review-page.mjs --measure` 用同一台機器、同一支 visual-audit 拍上一個發布 tag 與 head 的建置(commit 取建置的 `build-info.json`),產生頁面時帶 `--same-machine=<目錄>`;拍到該候選的每一張像素差 ≤ `scripts/gates/static/visual-baseline-diff-report.mjs` 的 `PIXEL_DIFF_PCT_BUDGET`;不收 AI 填的數字,沒有量測、head 那份之後又改了進建置的檔、沒有場景拍到它 = 量不到)/ `text-only`(不帶欄位:拿掉註解後前後相同)。沒寫或驗不過 → 上頁。**機械閘**:`scripts/gates/static/user-review-page.mjs`(`npm run test:review-page`,CI 必跑;`--selftest` 兩面對照)守欄位形狀與判定,頁面只准由它產生(`--page`),發布當下 hook `check_review_page_publish.sh` 比對頁面項目 ⊆ 機器算的給看集合;形狀判定住 `../../tools/changes/ledger.mjs` 的 `reviewPageProblems`。
7. **範例改名、併掉或拿掉**(2026-12-22,BL-837;起因:0.1.0-beta.168 拿掉 136 個範例名沒告訴產品,產品 9 個 `@story-baseline` 標記變成「指到不存在的範例」而被擋):同一個 commit 把舊名寫進套件根目錄的 `ds-story-moves.json`「下一版」那一節,值是現在看哪一則(整則拿掉就寫最接近的那一則)。產品標記寫舊名照樣算數(`../hooks/lib/_story_baseline_target.sh`),GitHub Release 說明列出這一版的舊名 → 新名。新名後來又被拿掉 → 把舊的那幾筆改指現在看的那一則。漏登記、新名不存在、舊名又出現,都由第 4 條那支機械閘判紅。
8. **說明的長度**(2026-12-22,BL-837):GitHub Release 說明最多 125,000 字元,超過要到 npm 發布之後才失敗。說明超過 118,000 字元時產生器依序縮:「解掉的待辦」只列編號 → 「範例改名或併掉」只留則數 → 條目後面的規格出處拿掉;縮過的段都寫明完整清單在哪、附連結,條目本身不縮。縮到底還是太長 → 第 4 條那支機械閘紅(草稿 PR 就看得到),`npm run release:status` 也印同一個判定。

**機械閘**:`scripts/gates/static/compat-policy-invariant.mjs`(`npm run test:compat-policy`,CI 必跑;`--selftest` 對照組):NC1 0.x 下 DS 原始碼不得有 `@deprecated`;NC2 DS 原始碼與規格不得拿「向後相容 / backward compat / 保留一個版本」當理由(「」引文與指回本段的句子除外);NC3 規則 1「`fix` 的修法」那一行列的修法與 `LEDGER_FIX_OPS` 逐項相同(多寫、少寫都紅)。`scripts/gates/static/public-surface-invariant.mjs`(`npm run test:public-surface`,CI 必跑):跟上一個發布 tag 比整個公開介面(exports 子路徑與出口、出口走得到的型別成員、出貨 CSS 自訂屬性、@utility、預設值),每個破壞性差異都要對到帳本一條,寫了卻沒發生、改名的 to 不存在、spec 不是出貨檔都紅,已發布的節逐位元不改。另外 `scripts/gates/static/sizing-props-invariant.mjs` R1 / R2 與 `scripts/gates/static/token-creation-invariant.mjs` C10 依同一支政策判。
<!-- release-notes:start -->
**發布說明與消費端**(2026-11-16 接上;2026-11-24 擴成三段):GitHub Release 說明依序「新增 / 行為與畫面變更 / 破壞性變更」三段(沒有條目的段寫「帳本這一節沒有登記」,不省略),由 `scripts/tools/release-github-release.mjs` 從帳本那一節產生(renderer 與讀回驗收 = `../../tools/changes/ledger.mjs`),讀回的說明少任何一個段名、順序不對,或少任何一條 id 就不發布。
<!-- release-notes:end -->
消費端升版讀已裝套件裡的帳本、跑 `npx qijenchen-ds-codemod upgrade`(自動改帶 `fix` 的條目、列出其餘的 檔:行 / 做法 / 規格),再跑 `account` 逐條交代(機器答不出來的每一條要有已改 / 不適用 / 待辦編號,沒交代完結束碼 1;`../templates/consumer-governance.md`「Accounting for an upgrade」;寫 `do` 時一句話講清楚不合會不會被檢查擋下、要不要改,機器靠這句少問產品);寫入當下另有 fork hook `check_consumer_code_quality.sh` 的已移除名字檢查(`../hooks/lib/_ds_removed_names.sh`)擋「已刪除或改名的名字」(程式與 docs / overlay;名單由帳本投影)。

## 常用 icon canonical

| 語義 | Icon | 反例 |
|------|------|------|
| 溢出選單 / 更多動作 | **`MoreVertical`** | ❌ `MoreHorizontal`(row 內水平排 icon 跟水平動作按鈕群視覺混淆,縱向三點更明確) |
| 路徑收合(Breadcrumb ellipsis)| `MoreHorizontal` | 唯一保留 `MoreHorizontal` — 沿路徑方向省略,非 overflow menu |
| 關閉(Close / Dismiss)| `X` | ❌ `XCircle`(error status,語義衝突) |
| 返回上一層(子頁返回)| `ArrowLeft` | ❌ `ChevronLeft`(上一筆 / 上一頁 / 捲動箭頭 = 同一層裡移動,不是回上一層) |
| 成功 / 完成 | `Check` / `CircleCheck` | — |
| 失敗 / 錯誤 | `XCircle` | — |
| 警告 / 提醒 | `TriangleAlert` | — |
| 資訊 / 說明 | `Info` | — |

Overflow 一律用 vertical 3-dots;horizontal 3-dots 專給 path/truncation(Breadcrumb / text ellipsis)。
