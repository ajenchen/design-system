# 元件 Props 命名 — 詳細對照表

Canonical `packages/design-system/ds-canonical/rules/ui-development.md`「元件 Props 命名」的詳細展開。替新的 prop 取名從下一段走;後面各段是已經定下來的名字與它們的規則。
最後一段「相容政策」不講取名:改名 / 移除、登記變更帳本時才讀。

## 怎麼替一個 prop 取名(先走這一段)

**適用**:DS 公開元件與共用 hook 的參數。Radix / TanStack 原樣透傳的參數照外部的名字,不改。

照順序問【這個順序是 AI 推導 2026-12-23】:

1. **真的要開 prop 嗎?** 只在深色底才需要的外觀不開:那塊容器標 `data-theme="dark"`,顏色 token 自己換(`../../src/tokens/color/color.spec.md`「Nested Theme」);實心色底上的字用 `--on-emphasis` 那一組(同檔)。跟著檔位一起變的尺寸也不開:交給 `size`。
2. **DS 已經有同一件事的名字嗎?** 有、而且合「角色 → 名字的形狀」表的形狀才照抄;不合形狀的既有名字(表前列的那幾個)不照抄,照表取(這裡比的是形狀;三重 test 第 (1) 題比的是用字)。外部各家怎麼叫,DS 沒有時才參考。
3. **它是哪一種角色?** 查「角色 → 名字的形狀」表。
4. **填進去的字是不是已經指別的東西?** 查「已經有固定意思的字」表,撞到就換字。
5. 過 `naming-conventions.md`「三重 test(全過才採納)」,同一個 commit 登記變更帳本(下方「相容政策」)。

**角色 → 名字的形狀**(【AI 推導 2026-12-23】從現行公開參數歸納,給新名字用;不合形狀的既有名字不因此改名、也不照抄,例:`showSelectAll`、`allowDownload` 不傳就是開;Tag、Alert、TreeItem、Checkbox 字前那顆叫 `icon`):

| 這個 prop 在做什麼 | 名字的形狀 | 哪個條件一變,就換別的形狀 |
|---|---|---|
| 放一顆圖示(`LucideIcon`) | 在一段字或值的前 / 後 → `startIcon` / `endIcon`(只開放一邊也叫這個) | 零件本身就是那顆圖示、同一行沒有字(頭像、空狀態的大圖、純圖示的動作鈕)→ `icon`;圖示是值的一部分、跟 `label` 成對 → 也叫 `icon`(`SelectOption`、`LinkInput`;`components/LinkInput/link-input.spec.md`「值的前綴圖示(`icon`)」);兩個不同的部位各有一顆 → 部位名放最前面:`<部位>StartIcon` / `<部位>EndIcon`(組法同 `labelEndContent`;圖示還沒有現成的例子) |
| 放內容(`ReactNode`) | 內容的身分固定 → 用身分:`actions`、`footer`、`emptyState`。頭像叫 `avatar`,但收的是資料 `AvatarData`、由元件自己畫(只有 Tag 收 `ReactNode`) | 放什麼由產品決定、只知道放在哪 → `startContent` / `endContent`;要指明哪一行 → 「列後面的位置」 |
| 讓產品整塊自己畫 | `render` + 東西(`renderEventTile`) | 只在 DS 畫好的版面裡補一塊 → 上一列 |
| 受控狀態 | 名詞 + `default` + 名詞 + `on` + 名詞 + `Change`(`page` / `defaultPage` / `onPageChange`) | 一塊東西開或關、展開或收合 → `open` / `defaultOpen` / `onOpenChange`,不另取 `collapsed` / `expanded`;元件自己關不了、只能請外層關 → 關閉的回呼改用 `onClose`(分法見「關閉 / 移除類 callback canonical」);一次記很多個 → `expandedIds`;能不能收合是另一件事 → `collapsible` |
| 控件的值 | 表單欄位:`value` / `defaultValue` / `onChange(值)` | 不是欄位的選擇與導覽(分段、步驟、選單)→ 回呼叫 `onValueChange(值)` |
| 拖拉或編輯的回呼 | 過程中一直送 → `on` + 值 + `Change`;放開或完成才送一次 → `on` + 值 + `Commit`(`onWidthChange` / `onWidthCommit`) | — |
| 布林:使用者能不能對整個元件做某件事 | 動詞 + `able`(`clearable`、`searchable`、`creatable`) | 對象是元件裡的列、欄、項目 → `enable` + 單位 + 動作(`enableRowDrag`);單位只有一種時省略(分頁列 `enableReorder`) |
| 布林:畫不畫某個零件 | 平常不畫 → `show` + 零件(`showCount`);平常就畫 → `hide` + 零件(`hideClose`) | 判準只有一條:不傳 = 平常的樣子,傳了才改變 |
| 布林:放寬平常會擋的限制 | `allow` + 那件事(`allowOverLimit`) | — |
| 布林:現在的狀態 | 形容詞,不加 `is`(`disabled`、`loading`、`selected`) | 逐列才知道 → 「逐列函式」 |
| 幾種樣子擇一 | 開一個列舉,不開好幾個布林:外觀 `variant`、放在哪種環境 `surface`、直排橫排 `orientation`(Field 與 FieldGroup 同名同值,組給的往下帶)、整個元件換一種做事方式(編輯 / 唯讀這類)`mode` | 只有大小不同 → `size`;新造的多字值用 kebab-case(`'move-to'`),`status` 兩族的現成值照原樣寫(`'inProgress'` 不改) |
| 逐列 / 逐項取值、准不准某個動作 | 「逐列函式」「列的搬移」 | — |
| 通知產品發生了什麼 | `on` + 受詞 + 動詞(`onRowMove`);受詞只有一種時省略(`onRetry`) | 關閉、取消、移除、刪除、清空 → 「關閉 / 移除類 callback canonical」;移除與刪除的字序相反,動詞在前、東西在後(`onRemoveAttachment`) |
| 介面上的字 | 整組一個 `labels` 物件 | 只有一句讀屏名稱 → `<東西>AriaLabel`(`closeAriaLabel`) |
| 傳 DOM 元素 / 寬高 | 「傳元素的參數」 / 「尺寸參數」 | — |

**已經有固定意思的字**(三重 test 第 (3) 題先查這張)【AI 推導 2026-12-23:從現行公開參數歸納】:

| 字 | 在 DS 裡指 | 想說別的事時用 |
|---|---|---|
| `size` | 大小檔位(例外見「尺寸參數」第 4 條) | 長度 → `width` / `height` |
| `prefix` / `suffix` | 黏在值上的格式字(`$`、`kg`;欄定義的 `meta.prefix` 也是) | 內容插槽 → `startContent` / `endContent` |
| `label` / `labels` | 畫面上的字、介面字表 | 一列或一項自己的名字 → `Name`(`getRowName`、`getItemName`) |
| `status` | 只有「Badge 類 prop 名」那兩族值 | — |
| `Container` | 東西會渲染進去的宿主 | 只是被標記的元素 → `Element` |
| `Reorder` / `Move` | `Reorder` 只換同一層的順序;`Move` 也會換到別的上層 | — |
| `Drag` | 只服務拖曳(既有的 `getRowCanDrag` 例外:選單搬移也問它,名字不改) | 拖曳與選單共用同一個結果 → 用結果取名(`onRowMove`,不叫 `onRowDragEnd`) |
| `indent` | 樹的視覺縮排 | 換層級 → `inside` / `out` |
| `min*` | 只能往上拉的下限(「尺寸參數」第 8 條);子部位的 `<部位>MinWidth` 除外,傳多少就是多少,見下面「尺寸參數」 | 可以調得更小的標準值 → 另取名(`standardRowHeight`) |
| `columnGap` / `rowGap` | CSS 的橫向欄距 / 直向行距(Columns 兩個都收) | 一列裡的橫向間距 → `rowColumnGap` |

## 關閉 / 移除類 callback canonical(按語意分層,不合併)

各有語意,不可替換(`onSkip`、`onDelete` 加東西,以及表下各條,是照現行公開參數歸納的【AI 推導 2026-12-23】):

| Callback | 語意 | 例(不是全部) |
|----------|------|---------|
| `onClose` | **關閉 overlay session** — 浮層關閉回背景;開關狀態由外層拿著,元件只通知 | AgentPanel、DialogPaneHeader 的 ×、DataTable 工具面板 |
| `onDismiss` | **通知被忽略** — 暫時訊息被關,不影響流程 | Alert / Notice |
| `onCancel` | **放棄、不提交** — 不交出任何值(預選的也不算),流程停在這裡等使用者 | AgentDecisionCard、DataTable 自訂格編輯器 |
| `onSkip` | **明確略過導覽** — 只在按「略過」時;Esc、×、點外面不算 | Coachmark |
| `onRemove` | **從集合移除 item** — parent collection 狀態變化。元件只管一種東西、或它自己就是那一個 → 只叫 `onRemove`;同一個元件有好幾種東西、或這份清單不是它的主體 → 後面加東西的名字 | Tag、FileUpload;AgentPromptInput `onRemoveAttachment` |
| `onDelete` + 東西 | **那筆資料真的刪掉**,不只是離開這個集合 | AgentPanelHeader `onDeleteConversation` |
| `onClear` | **欄位內容清空** — value 設 empty,元件不關 | 只有 DS 內部的清除鈕;公開參數是 `clearable`,清完走 `onChange(空值)` |
| `onClearSelection` | **清空多選集合** — 取消所有勾選項(非清欄位內容)| BulkActionBar |

**元件自己管開關時沒有 `onClose`**。「自己管」= 元件自己就會關(觸發鈕、`Esc`、點外面、指標離開),不傳 `open` 也能用;產品傳了 `open` 來控制,也還是這一種。Dialog / Sheet / Popover / HoverCard / FileViewer / Coachmark 都是,關閉一律走 `onOpenChange(false)`(Coachmark 的「略過」另走 `onSkip`)。
自己關不了、只能請外層關的才用 `onClose`,而且必填:AgentPanel(收 `open`,但只照著畫)、DialogPaneHeader 的 ×。DataTable 的排序 / 篩選面板也有 `onClose`,但只是通知、可以不傳:按 × 就會關掉外面那層 Popover(欄位顯示面板沒有 `onClose`)。

**禁止**:用同一名 cover 多語意(`onClose` 同時表達 Tag 的 `onRemove`;`onClear` 同時表達「清欄位」與「清勾選」)。spec 寫 callback 時必明示哪一類。

取字對照:`onClose` React Aria / Material Dialog;`onDismiss` Polaris Toast;`onCancel` Ant Design Modal / React Spectrum AlertDialog;`onRemove` React Aria;`onClear` Ant `allowClear`。

## Badge 類 prop 名 canonical(按放置,不按「是 badge」籠統命名)

Badge 在不同 anchor 有兩種截然不同視覺 / 語意,prop 名區分:

| Prop | 用途 | 典型 anchor | Badge 型態 |
|------|------|------------|----------|
| `badge` | **Pill 或列裡的 inline badge** — label 右側 flex | Button(有 label)/ Tab / Chip / SegmentedControl / DropdownMenuItem | inline count |
| `overlayBadge` | **疊視覺重心** — absolute 於圖示角 | iconOnly Button | top-right count overlay |
| `badgeCount`(Avatar 專用) | count overlay,內部用 `<Badge variant="critical">`,貼 avatar 右上 | Avatar | overlay but Avatar 語意 |
| `status`(presence dot) | **非 Badge** — SVG presence dot,貼右下 | Avatar / ProfileCard / PeoplePicker / AccountMenu | presence indicator |

**禁止**:同 prop 名兼 inline + overlay;有 label 的 Button / Chip 疊 `overlayBadge`(badge 飄到 chrome 邊緣遠離 icon 語義)→ 計數改用 `badge` inline。詳 `badge.spec.md`「Overlay 適用元件 canonical」。

**`status` 只有兩族值(刻意同名,不是衝突)**:
- **presence** `'online' | 'busy' | 'do-not-disturb' | 'away' | 'offline'` — Avatar / ProfileCard / PeoplePicker / AccountMenu。型別只住 Avatar 的 `status`,其他三處取 `AvatarProps['status']`。
- **lifecycle** `'uploading' | 'completed' | 'error'`(FileItem / FileUpload;TreeItem 只用其中的 `'completed' | 'error'` = 步驟導覽樹每一頁的結果)、`'inProgress' | 'success' | 'error'`(ProgressBar)。

新元件的狀態先套這兩族的值(照原樣寫,`'inProgress'` 也是);兩族都不合才另取名字,不替 `status` 加第三族【AI 推導 2026-12-23】。

## `prefix` / `suffix` canonical(按「prop 型別」判,非按位置一刀切)

這對字在 DS 有 3 種身份,**只有當它是「放 ReactNode 的內容插槽 prop」時才禁**:

| 形態 | 判定 | 改用 / 對齊 |
|------|------|-----------|
| **ReactNode 內容插槽 prop**(`prefix?: ReactNode`)| ❌ **禁** — 位置名不傳達放什麼 | 內容描述名:`startIcon`/`endIcon`(icon)、`avatar`、`endContent`(放任何節點)。只放行內動作鈕、給設定由 DS 畫(`InlineActionConfig`)→ 欄位叫 `endAction`(Input、NumberInput),清單列叫 `inlineActions`【AI 推導 2026-12-23】。對齊 Material `startIcon`/`endIcon` |
| **值格式 affix 字串 prop**(`prefix?: string`)| ✅ **允許** — 黏在值上的貨幣/單位符號,屬格式化非插槽 | `NumberInput.prefix='$'`/`suffix='kg'`。對齊 Ant `InputNumber.prefix` |
| **結構 anatomy 詞彙 / 內部原語 / CSS 變數**(`ItemPrefix`/`ItemSuffix`、`--item-prefix-slot`、`data-prefix-type`、spec 的 `[prefix][content][suffix]` 骨架)| ✅ **允許** — 位置就是結構槽的身分(類比 CSS `::before`/`::after`),非 consumer 內容 prop | item-anatomy SSOT(`item-anatomy.spec.md`)|

## 尺寸參數(寬 / 高 / 上下限 / 檔位)canonical(2026-11-15,唯一住處)

**依據**:user 2026-11-11 對決策頁 r9 的回覆(逐字):「循環:兩態　唯讀:A　說明頁:甲　尺寸:甲　對話框寬:訂檔位　浮層密度:跟按鈕　主題:甲」。
其中「尺寸:甲」選的是決策頁第四題的甲選項,選項原文(AI 擬、user 選,逐字):「寬度一律叫 width,可以填 "fill"(撐滿)、"hug"(跟內容)或數字;高度同理;上下限叫 minWidth / maxWidth;大小檔位叫 size。輸入框、下拉需要固定寬時也用 width 填數字。舊名字保留一個版本,畫面不變。」
(選項原文最後那一句「舊名字保留一個版本」已被 user 2026-11-15 原話取代 —— 見下方「相容政策」;引文照原樣保留,不改字。)
表格工具面板的寬度照同一套(user 2026-11-11 逐字:「此外，所有data table的工具面板應該都要具備可以被消費者調整寬度的能力對吧？處理方式照你建議，但好奇我們ds width通常是用在哪？這邊不得用的原因為何」→ 照甲 = `width` + `minWidth` / `maxWidth`)。

| 要表達的事 | 名字 | 值 | 例 |
|---|---|---|---|
| 寬怎麼長(撐滿 / 跟內容 / 固定) | `width` | `'fill'`(撐滿容器)\|`'hug'`(跟內容)\|數字(px,固定寬)—— **每個元件只列自己支援的值**。Dialog 收寬度檔名或數字:平常就是那麼寬,螢幕放不下才往內縮(`../../src/components/Dialog/dialog.spec.md`「寬度檔位」) | `<Select width={160}>`、`<Button width="fill">`、`<Input width="hug">`、`<DialogContent width="lg">` |
| 高怎麼長 | `height` | 同上(Dialog:`'fill' \| 'hug'`;Textarea:只有 `'fill'` = 撐滿所在 flex 直欄剩下的高度,`../../src/components/Textarea/textarea.spec.md`「Rows / 高度控制」)。產品自己做的控件要同一個行為 → 根出口的 hook `useFieldFillHeight()`,不是參數(`../../src/components/Field/field.spec.md`「產品自己寫的控件怎麼撐滿剩下的高度」) | `<DialogContent height="hug">`、`<Textarea height="fill">` |
| 表格一行內容的列有多高(標準列高) | `standardRowHeight` | 數字(px)。它可以調得比該檔矮,所以不是下限、不叫 `minRowHeight`。怎麼算 → `../../src/components/DataTable/data-table.spec.md`「四、行高模式」 | `<DataTable standardRowHeight={56}>` |
| 上下限 | `minWidth` / `maxWidth` / `minHeight` / `maxHeight` | 數字(px);需要 CSS 單位或關鍵字時另收字串(現在只有最大高:`'none'` = 沒有上限)。`minWidth` 只能把元件自己的下限往上拉(第 8 條) | `<DataTable maxHeight={400}>`、`maxHeight="none"` |
| 大小檔位(跟密度一起變的高度 / 字級 / 內距) | `size` | `'sm' \| 'md' \| 'lg'`(Button / SegmentedControl 多一檔 `xs`) | `<Select size="sm">` |
| 子部位的寬 | `<部位>Width`;同一個寬度寫在哪個元件上都用同一個名字 | 數字(px);需要比例寬或「看內容、到上限為止」時另收 CSS 寬度字串(現在只有 `labelWidth`) | Field / FieldGroup 的 `labelWidth`(`"30%"`、`"fit-content(120px)"`) |
| 子部位的下限 | `<部位>MinWidth` | 數字(px)。**第 8 條的例外**:傳入值就是有效下限、可以比預設小;不傳 = 元件給的預設值。理由:這種部位再窄也畫得出來、只是截斷(例:標題),這個下限只是「縮到多窄就開始收別的零件」的界線,越小越好、各處可以不同(`../../src/patterns/action-bar/action-bar.spec.md` 第七節「下限」列)。依據:user 2026-12-04 D13 原話(問句)「…標題這種東西的最小寬度感覺就是因地制宜，但預設可以 160,要改都可以改？應該是這樣？」 | `<Calendar titleMinWidth={120}>`(預設 128) |
| 使用者可拖寬的面板 | `widthRange`(能拖的範圍)/ `defaultWidth`(起始寬)/ `width`(受控;只有 AgentPanel 有) | `widthRange` = `{ min, initial, max }`(px),上下限就寫在這裡,這三個元件沒有 `minWidth` / `maxWidth`;另外兩個是數字(px) | Sidebar / AppShellAside / AgentPanel |

**規則**:
1. **撐滿 / 跟內容只准用 `width="fill"` / `width="hug"`**。禁止 `fullWidth` / `block` / `autoWidth` / `autoHeight` / `fluid` / `stretch` / `shouldFitContainer` 這類同義名(外部各家的名字,M23:DS 已有 canonical 就不採外部名)。
2. **數字一律是 px**。只有需要比例或 CSS 關鍵字的地方才另收字串,現在是 `labelWidth`(`"30%"`)、最大高(`maxHeight="100%"`)與間距(Columns 的 `columnGap` / `rowGap`:先用跟密度變的建議值,自訂才填數字或 CSS 長度);`width`、`minWidth`、`maxWidth` 不收(`maxWidth="40rem"` 不行)。rem 固定寬(跟使用者字級縮放)沒有參數管道,刻意要 rem 的地方用 class(DataTable 篩選列兩格,`field-control-group.spec.md`「禁止事項」末條)。
3. **名字要說行為**:是上限就叫 `max*`,不叫 `height` / `width`(浮層的 `width` 不算上限:Dialog、Sheet、Popover 平常就是那麼寬,螢幕放不下才內縮);`fill` 只表示「永遠撐滿」,「依內容、上限是格子」不能叫 `fill`。
4. **`size` 只表示檔位**,不得拿來當寬度或長度。**只管寬的檔位放在 `width`、不另開 `size`**(Dialog;user 2026-11-15 回「其他的部分照你建議我沒有意見」採納):一個元件只有一個寬度參數,檔名與數字是同一個軸上的值。例外(已存在,不擴張):正方形媒體的 `size` = 邊長 px(Avatar / CircularProgress / AgentLogo;Avatar 另收 `'fill'`)。資料欄位與複合字不受這條管(`FileInfo.size` 位元組、`pageSize` / `maxSize` 是數量 / 位元組)。DataTable 欄定義用 `meta.width` 不用 TanStack `size`,理由同。
5. **改名 / 移除照下方「相容政策」**,不留舊名。舊名與新寫法的對照在變更帳本(`../../ds-changes.json` 的 `0.1.0-beta.149` 與 `0.1.0-beta.160` 兩節),本檔不抄。
6. **拿掉漏出來的 HTML 原生 `width` / `height`**:欄位家族(Input / NumberInput / LinkInput)的 `<input type="text">` 原生 width / height 沒有作用,型別上必須 Omit,改走 DS 的 `width` 軸;否則 `<Input width="hug">` 型別會過、畫面毫無反應。
7. **各元件能填的值不同,不算同字不同義**:`width` 在全 DS 都是「這個元件的寬」,差的只是型別範圍(看編輯器提示)。這是三重 test 第 (3) 題的答案。
8. **`minWidth` 只能把元件自己的下限往上拉**:有效下限 = max(元件預設下限, 傳入值),傳得比預設小照預設畫。適用:元件本身(浮層、選單、面板)—— DropdownMenu(預設下限 `max(180px, 觸發元件寬)`)、SelectMenu(`max(觸發元件寬, 15rem)`)、表格三個工具面板(`../../src/components/DataTable/data-table.spec.md`「工具面板的寬度」)同一套。例外:子部位的 `<部位>MinWidth`(上表「子部位的下限」)。依據:決策頁 r10 第 4 題甲(AI 擬、AI 建議;選項原文「全部改成「只能往上拉」」「下拉選單永遠不比觸發的按鈕窄、不小於預設下限」),user 2026-11-17 對這題沒有留言,同日回「我把我有意見的部分都留言了，沒意見的部分照你建議」= 採甲。

**世界級對照**(2026-11-15 讀到原文):一個 `width` 同時收模式詞與長度 —— [CSS `width`](https://developer.mozilla.org/en-US/docs/Web/CSS/width)、[Figma 的 Fill / Hug](https://developers.figma.com/docs/plugins/api/properties/nodes-layoutsizinghorizontal/)、[Mantine Popover](https://raw.githubusercontent.com/mantinedev/mantine/master/packages/@mantine/core/src/components/Popover/Popover.tsx);檔名與長度同放 `width` —— [Atlassian Modal](https://unpkg.com/@atlaskit/modal-dialog/dist/types/types.d.ts)、[GitHub Primer Dialog](https://raw.githubusercontent.com/primer/react/main/packages/react/src/Dialog/Dialog.tsx);上下限一律 `min*` / `max*` —— [React Spectrum](https://react-spectrum.adobe.com/react-spectrum/styling.html)。不採 MUI / Polaris 的布林 `fullWidth`:還得替「數字寬」另外發明一個名字。

**機械閘**:`scripts/gates/static/sizing-props-invariant.mjs`(`npm run test:sizing-props`,CI 必跑):R1 公開元件 props 不得有同義名、也不得把已移除的舊名加回來;R2 DS 自己的 JSX 不得用舊名;R3 `size` 只能是檔位(例外 = 第 4 條);R4 欄位家族不得漏出原生 `width` / `height`;R5 DS 自己的 `<DialogContent width>` 只寫檔名;R6「一行的列有多高」只叫 `standardRowHeight`、只收數字;R7 表單寬度不寫在 FieldGroup / 外層元素上(`../../src/components/WidthContainer/width-container.spec.md`「範例怎麼寫」)。

## 拖曳的替代路徑:搬移項(2026-12-04)

列的 ⋯ 選單裡「上移 / 下移…」那一組(不用拖也能搬)。規則住各元件 spec(TreeView `../../src/components/TreeView/tree-view.spec.md`「點得到的替代路徑」;DataTable `../../src/components/DataTable/data-table.spec.md`「Row drag」),這裡只記名字:

- **選單項元件**:元件 + 單位 + `MoveItems` —— `TreeItemMoveItems`、`DataTableRowMoveItems`。
- **放哪幾項、什麼順序**:`moveActions`(TreeView)。同一個元件裡能搬的不只一種(表格有列也有欄)時加單位:`rowMoveActions`(DataTable)。參數放在根元件、不放在選單項元件,DS 自動補的 ⋯ 才管得到。
- **值**:`'up'` / `'down'` / `'inside'`(成為子層)/ `'out'`(移出一層)/ `'move-to'`(「移到…」,只有表格有)。兩個元件同一件事用同一個字。
- 對照:Atlassian Pragmatic drag and drop 設計準則把這一組叫 move actions、放進 ⋯ 選單([原文](https://github.com/atlassian/pragmatic-drag-and-drop/blob/d5913ed39fcfddf52c3d6f5a7c61acd0900a9d82/packages/documentation/constellation/08-design-guidelines/index.mdx));逐字用這個詞的一手只有這一家。

## 逐列函式(表格依列取值的參數;2026-12-04 登記)

一律 `get` + `Row` + 取的東西,收 `row: TData`(原始資料);欄定義裡的也一樣(`meta.getRowHref(row)`)。回布林照同一型,寫成 `getRow` + 動詞片語(`getRowCanDrag`);`isRowSelectable` 是更早的既有名,不擴張。單位不是列就換掉 `Row`(SortableList `getItemName`)【AI 推導 2026-12-23】。

規格都在 `../../src/components/DataTable/data-table.spec.md`;`getRowId` / `getRowAriaLabel` / `getRowOptions` / `getRowHref` 的三重 test 在同檔「H7 / H9 / H12 / BL-150 新公開名的命名三重 test」。其餘:

| 名字 | 回什麼 | 為什麼是這個字 |
|---|---|---|
| `getRowName` | 這一列的名字,嵌在播報與「移到…」的句子裡 | 不沿用 `getRowAriaLabel`:那是勾選框的整句讀屏名 |
| `getRowCanDrag` | 這一列能不能搬;把手與 ⋯ 選單的搬移項都問它 | `Drag` 同 `enableRowDrag`;同形 [TanStack `getRowCanExpand`](https://tanstack.com/table/v8/docs/api/features/expanding) |
| `getRowDragDisabledReason` | 不能搬的原因(字串) | `DisabledReason` = DS 說明「為什麼停用」的既有字(DropdownMenuItem / Button 等的 `disabledReason`) |
| `getRowHasExtraContent` | 這一列有沒有產品自己的額外內容(只決定對齊) | 額外內容 = 第一行以外、會讓這一列比一行高的東西 |
| `getRowStartContent` | 標題字前的前置節點 | `startContent` = 既有前置槽的字(`../../src/components/Menu/menu-item.spec.md`「startIcon vs avatar vs startContent」) |

## 列的搬移(DataTable 樹狀搬移 + 列選單;2026-12-04 登記,0.1.0-beta.160,BL-084 + BL-029)

規格住 `../../src/components/DataTable/data-table.spec.md` Row drag「樹狀搬移」「點得到的替代路徑」。

| 名字 | 是什麼 | 為什麼是這個字 |
|---|---|---|
| `enableRowDrag` / `enableSubRowDrag` | 列 / 子列有沒有把手 | `SubRow` 同 TanStack 的 `subRows` |
| `canDropRow(sourceId, targetId, position)` | 這一放准不准 | `can` + 動詞 + 受詞:判斷牽涉兩個對象時用;同形 [react-dnd `canDrop`](https://github.com/react-dnd/react-dnd/blob/main/packages/docsite/markdown/docs/03%20Using%20Hooks/useDrop.md)、[Pragmatic drag and drop `canDrop`](https://cdn.jsdelivr.net/npm/@atlaskit/pragmatic-drag-and-drop@4.0.0/dist/types/internal-types.d.ts) |
| `onRowReorder` / `onRowMove`(同樣三個參數) | 請產品寫回新位置;傳了 `onRowMove` = 樹狀模式 | 兩個字的分界同 [React Aria `onReorder` / `onMove`](https://cdn.jsdelivr.net/npm/@react-types/shared@3.37.1/src/dnd.d.ts) |
| `onRowDropRejected(sourceId, targetId)` | 放在這張表不准放的列上 | `Reject` 同 FileUpload `onReject`;同形 [react-dropzone `onDropRejected`](https://cdn.jsdelivr.net/npm/react-dropzone@14.3.8/typings/react-dropzone.d.ts) |
| 位置值 `'before'` / `'after'` / `'inside'` | 目標列之前 / 之後 / 裡面 | 同 TreeView `TreeDropPosition` |

- **寫回回呼要能說「沒寫進去」**:回傳型別 `void | boolean | Promise<boolean | void>`,`false`、Promise 解成 `false` 或被拒絕 = 沒寫進去;不回傳 = 寫進去了。
- **型別名** = 元件 + 角色(`DataTableRowMovePosition`、`DataTableRowMoveAction`)。

## 傳元素的參數(2026-12-04 登記)

公開參數要**一個** DOM 元素時,值是**元素本身**(`HTMLElement | null`;呼叫端用 state 接 ref,元素掛上後才有、換了會重跑);要的是**好幾個**元素時,值是回傳元素陣列的函式(`() => Element[]`),名字用複數。名字照它被拿去做什麼分兩種:

- **東西渲染進去的宿主** → `container` / `<用途>Container`:`useDragAccessibility` 的 `container`、Dialog / Sheet / AppShell / FileViewer 的 `portalContainer`、並存遮罩的 `maskContainer`。
- **被標記或特別對待的元素** → `<用途>Element(s)`:Dialog / FileViewer / AgentPanel 的 `persistentElements`(好幾個,所以是函式)、SortableList 的 `escapeLayerElement`(拖曳中 `Esc` 只取消拖曳的範圍;對照見 `../../src/components/SortableList/sortable-list.spec.md`「命名」表)。

## 整頁主題(2026-12-08 登記,0.1.0-beta.162,BL-358)

規則住 `../../src/tokens/color/color.spec.md`「主題」,這裡只記名字:

- **命令式函式** = `set` + 範圍 + 東西:`setDocumentTheme(theme)`(型別 `DocumentTheme` = `'light' | 'dark'`)。帶 `Document` 是因為 DS 另有一塊區域換主題(「Nested Theme」),這支只管整頁。
- **Storybook 參數關掉共用功能** = `<功能>: { disable: true }`:`parameters.themes.disable`(範例自己管主題);`packages/storybook-config/preview.tsx` 裡既有的 `backgrounds: { disable: true }` 也是這個形狀。

## 列後面的位置(2026-12-09 登記,0.1.0-beta.162)

規則住 `../../src/patterns/element-anatomy/row-suffix.spec.md`「列後面的東西:三個位置」(名字後面 / 行尾 / 列尾各放什麼、對齊哪裡、哪兩個不能同時出現;世界級對照也在那裡)。行尾分第一行與第二行,所以下表有四列。名字的形狀 =「哪一行(`label` / `description`)」+「那一行的哪裡(緊接在字後面 = `End`;那一行的最右邊 = `LineEnd`)」+ `Content`。名字不限定放什麼,所以不叫 `labelBadge`、`meta`、`timestamp`。

| 位置 | `ItemContent` 的參數 | 選單列(`MenuItem` / `DropdownMenuItem` / `CommandItem`)的參數 |
|---|---|---|
| 名字後面(緊接名字、名字太長時名字先截斷) | `labelEndContent` | 同名 |
| 第一行行尾 | `labelLineEndContent` | 選單列的這個位置叫 `tag` |
| 第二行行尾 | `descriptionLineEndContent` | 同名 |
| 列尾(整列的最右邊) | 沒有參數,放進 `ItemSuffix` | `endContent`;`DropdownMenuItem` 由 `badge` / `endIcon` / `shortcut` 組成 |

間距參數【AI 推導 2026-12-23】用 CSS 屬性的名字,前面加它管的那一層,值是 CSS 長度字串(內距常是 `var(--item-px)` 這類 token,所以不收數字):`ItemContent` 的 `rowPaddingEnd`(列的右內距;只管結尾那一邊,不叫 `px`)、`ItemSuffix` 的 `rowColumnGap`(這一列的列距;不叫 `gap`,分不出是哪一層)。什麼時候傳 → `row-suffix.spec.md`「列的右端後綴與內容的最小距離」。`data-item-slot`、`data-prefix-align` 是給樣式與量測認位置的 DOM 記號,產品不讀、不寫。

## 常用 icon canonical

| 語義 | Icon | 反例 |
|------|------|------|
| 溢出選單 / 更多動作 | **`MoreVertical`** | ❌ `MoreHorizontal`(row 內水平排 icon 跟水平動作按鈕群視覺混淆,縱向三點更明確) |
| 中間省略了一段(Breadcrumb 路徑、Pagination 頁碼)| `MoreHorizontal` | 只給「沿著方向省略」,不當更多動作 |
| 關閉(Close / Dismiss)| `X` | ❌ 圈起來的 X(`StatusErrorIcon` = 失敗,語義衝突) |
| 返回上一層(子頁返回)| `ArrowLeft` | ❌ `ChevronLeft`(上一筆 / 上一頁 / 捲動箭頭 = 同一層裡移動,不是回上一層) |
| 結果:成功 / 完成(通知、上傳、進度) | `StatusSuccessIcon`(實心;四種狀態圖示的形狀、顏色與產品用法只住 `../../src/patterns/element-anatomy/item-anatomy.spec.md`「狀態圖示」) | ❌ 線框 `CircleCheck` |
| 結果:失敗 / 錯誤 | `StatusErrorIcon`(實心) | ❌ 線框 `CircleX` |
| 勾選、是 / 否(勾選框、開關、布林值、步驟的節點) | `Check`(否或失敗的那一格用 `X`)【跟上兩列的分法是 AI 推導:從現有元件歸納】 | — |
| 警告 / 提醒 | `StatusWarningIcon`(實心) | ❌ 線框 `TriangleAlert` |
| 說明型的提示(Alert info、擴選提示列) | `StatusInfoIcon`(實心) | ❌ 線框 `Info` |
| 按下去看說明(ⓘ、「詳情」鈕) | `Info`(線框:按得到) | ❌ `StatusInfoIcon` |
| 一個檔案(沒有預覽圖、看不到內容時代表它) | 照副檔名選最接近的檔案圖示,認不得的用 `File`;對照只有一份:`packages/design-system/src/lib/file-type-icon.ts` | ❌ 用檔名第一個字代替圖示、不管哪種檔案都用同一顆。旁邊寫不寫副檔名照元件自己的規格:FileItem 不寫、FileViewer 的縮圖要寫 |

## 看不到誰在用不能當多餘的理由

**依據**(user 2026-12-23 原話,逐字):「元件、樣式等沒有人用不代表沒有存在的意義吧？我們本來就是上游」

**適用**:產品拿得到的所有東西 —— 元件、變體、狀態、參數、樣式、token、公開函式,以及隨套件出貨的工具、檢查、技能。讀者在別的 repo,在這裡查到零筆不代表沒有人用。

**能提名「多餘」的只有三種**,提名也只是列給 user 選,不先刪【AI 推導 2026-12-23】:
1. 跟另一個做同一件事,而且讀者分不出何時用哪一個。
2. 違反已定的規格。
3. user 說要退場。

只在 DS repo 裡跑、不出貨的檢查與工具,可以拿「沒有任何地方呼叫」當候選,但要先寫出它守的事由誰接手。user 同意退場之後怎麼改,照下一段。

## 相容政策(改名 / 移除;2026-11-15,唯一住處)

**依據**(user 2026-11-15 原話,逐字):
- 「目前整個ds都沒有實際消費者，所以不用顧及改名會造成breaking change 甚至之前整個ds有為了避免消費者被影響而做的多餘的向後相容應該都可以拿掉確保整個ds還是能如期運作且乾淨，因為根本就不會有消費者被影響」
- 「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分，確保ds可以如期運作並乾淨才是重點，反正你發版的時候會有release note,大家自己看release note去更新就好了 看我上述說的是否合理，若合理看有哪些地方要調整才能永遠達到我要求的工作流程」
- 「主要其實也是讓要更新的消費者，通常會是 AI ，可以很清楚明確知道新版增刪改了什麼可以避免breaking change ，也可以更有效率更準確地直接符合新的ds的規範和原則 … 但基本上我們完全不用對這些消費者負責，不用向後相容」
- semver 2.0.0([原文](https://semver.org/spec/v2.0.0.html))第 4、9 條:0.y.z 與預發布版的公開介面隨時可以改,不保證穩定。
- 同方向的既有規則:M23(f)「『向後相容』不是把新裁示變成可選的理由」(`../rules/meta-patterns.md`)。

**規則**(哪一種政策由 `packages/design-system/package.json` 的 `version` 決定;機器判斷只住 `scripts/lib/compat-policy.mjs`,閘都讀它):
1. **0.x 或帶預發布標籤**(例:`0.1.0-beta.148`)= **不做向後相容**:
   - 改名 / 移除參數、元件、root 出口、token、預設行為時**不留舊名**:不標 `@deprecated`、不在內部把舊名轉成新名、不為「既有 consumer 不會壞」留任何墊片。
   - **同一版**把 DS 自己的程式、範例、規格、模板、閘夾具全部改成新寫法。
   - **登記變更帳本**(取代相容墊片的機制,給升版的消費端 —— 通常是 AI —— 照表改):`../../ds-changes.json`(repo 路徑 `packages/design-system/ds-changes.json`,隨 npm 出貨)「下一版」那一節,每條寫 surface / target / change / to / do / spec,能機械改寫就附 `fix`;token 退場另在分類表 `retired` 登記 user 原話(`../../src/tokens/orphan-tokens.spec.md`「退場流程」)。節的鍵 = 含這些變更的版本號;已發布的節不改,寫錯在新節加 `errata`。
   - **`fix` 的修法**(升版改寫器 `npx qijenchen-ds-codemod upgrade` 認得的全部;清單本體 = `../../tools/changes/ledger.mjs` 的 `LEDGER_FIX_OPS`,這一行逐項相同,閘 NC3 比對):`rename-prop` / `rename-export` / `rename-token`(改名)、`add-column-meta`(某參數是某值的元件,欄定義補 meta 鍵;例 rowHeight="hug" 的 DataTable 文字欄補 wrap: true)、`replace-import`(從外部套件 import 的名字換成 DS 出口)、`add-type-argument`(外部型別補一個型別參數)、`remove-option-keys`(DS 元件參數物件裡外部套件已刪的鍵);後三種給 DS 換掉底下的外部套件時用(例 0.1.0-beta.165 TanStack Table 8 → 9)。
   - **外部套件換大版的宣告**(`externalMajors`):DS 把底下的外部套件換了大版(例 0.1.0-beta.165 的 react-day-picker 9 → 10),那一條寫 `externalMajors: ["<套件名>"]` —— 有沒有 `fix` 都要寫;升版指令只照它把消費端自己直接相依的舊大版改成 DS 的範圍,不從 `fix` 推測。已發布節的條目用新節的 `errata` 補宣告。
   - 規格只留「改名紀錄 / 升版對照」,不寫「保留一個版本」;理由欄不得用「向後相容 / 不影響既有 consumer」當理由 —— 預設值要寫它的設計理由,寫不出來就列成待 user 決定的預設值問題。
2. **1.0 以後的正式版**:改名留舊名一個版本(`@deprecated` + 內部轉新名,同時傳時新名勝),下一版才刪。【AI 推導 2026-11-15】user 還沒有對 1.0 之後的政策說過話,升 1.0 時要再確認。
3. **不在這條政策裡的**:token「要不要退場」仍由 user 逐字決定(改的是對外的 token 組,屬產品 / UI SSOT;那是授權,不是相容)—— 這條政策只拿掉「先保留一版、下一版才刪」的程序。擋舊名寫回的守衛(禁用清單、型別 `Omit`)不是相容,保留。外部套件(Radix / TanStack)自己改的名字不是 DS 的舊名,DS 不替它留轉接;但 DS 換掉底下的外部套件、消費端照外部套件舊寫法寫的那幾行要跟著改時,照規則 1 登記帳本,能機械改寫的附 `replace-import` / `add-type-argument` / `remove-option-keys`。
4. **升級路徑**(0.x 或帶預發布標籤;2026-12-14 user 原話,逐字:「不用管那些舊版本能不能正常運作，確保新出的版本可以即可」「我們就是beta幹嘛去維護舊的？⏎確保最有效率」):
   - **只保證新出的這一版**:在共用安裝驗證的兩種環境(一般網路;只能經 http registry 網址安裝、此外完全斷網 —— `scripts/lib/registry-install-verification.mjs` 的 `INSTALL_MODES`)從零建得起,而且這一版自帶的升級交易能把上一個 npm 版建的專案升到這一版(同一支腳本「升級」那一輪);**這一版自帶的升級程式之後能把它建的專案升到下一版** —— 下一版還不存在,用候選只改版號重新打包的模擬下一版,只在「一般網路」那種環境驗:先從零建一個專案,再用它自帶的升級程式升到模擬的下一版(`scripts/lib/registry-install-runner.mjs` 從零安裝那一輪裡叫「前進」的步驟,判定 `advanceProblems`)。
   - **不維護更舊的**:不為更舊版本建的專案補升級路徑、不補文件、不驗更舊版本的程式;那些專案的路 = 用新版重建、再把產品檔搬進去。
   - **新版要送得到的那一格照驗**【AI 推導 2026-12-15】:範本 repo 與產品是用它們已裝的那一版程式升上來的,所以上一個已發布版本的升級程式要收得下這一版的套件(`scripts/gates/static/previous-release-upgrade-compat.mjs`)—— 驗的是新版送不送得到,不是舊版還能不能用。
   - 1.0 以後的升級路徑 user 還沒說過,升 1.0 時要再確認(同規則 2)。

**發版說明的登記規則**(新增 / 行為與畫面變更 / 破壞性變更;2026-11-24):目的同上第三段 user 原話(「…可以很清楚明確知道新版增刪改了什麼…」);下面的分界與時點【AI 推導 2026-11-24】—— user 沒有逐條說過哪一類怎麼分,有不同意見時以 user 為準改這裡。
1. **一個改動登記成下面其中一類**,寫進變更帳本「下一版」那一節(與破壞性變更同一節):
   - **破壞性變更**(`changes`):消費端照舊寫會編不過、壞掉,或得到不同結果。條目的 `change` 填哪一種:移除(`removed`)、改名(`renamed`)、選填變必填(`required`)、型別或能填的值變窄(`narrowed`)、預設值變了(`default`),這五種機器比得出來;機器量不到的填行為(`behavior`)或規則(`rule`)。
   - **新增**(`added`):多了可以用的東西,原本的寫法一行都不用改 —— 新元件、新出口或子路徑、新的選填參數、參數多收的值、新 token / utility class、帶預設值的新 labels 鍵、新的 CLI 指令或選項、出貨檔(例 `ds-changes.json`)多的欄位。
   - **行為與畫面變更**(`updated`):既有的東西不用改程式,但看起來或用起來和上一版不同 —— 尺寸、間距、顏色、字級、圖示、動畫、預設文案、鍵盤 / 焦點 / 點擊 / 讀屏朗讀,以及修錯之後的行為。消費端得改程式才不會壞的不是這一類,寫破壞性變更。
   - **無使用者可見變化**(`noVisibleChange`,不進說明):改到預覽看得見的檔,但用 DS 做產品的人在元件畫面與行為上看不到差異 —— 重構、註解、內部型別、只改範例頁(`*.stories.tsx`)的示範內容或說明、只服務自動量測的 `test-only` 範例。一定寫 `reason`(一到三句:為什麼看不到差異)。
2. **每條寫什麼**:`added` / `updated` 寫 `id`(`<版本>/<英數>`)、`target`(消費端寫得出來的名字)、`note`(一到三句:消費端看得到什麼)、`spec`(出貨檔「段名」)、`paths`(涵蓋的 repo 檔,或以 `/` 結尾的資料夾;不用萬用字元,資料夾至少三層、在 `packages/<套件>/src/` 底下要指到 `src/<類別>/<名字>/`);`added` 另可列 `exports`(涵蓋的新出口)。破壞性變更條目也可以帶 `paths`,已寫在那裡的改動不必再寫一條。
3. **誰、什麼時候**:改動的作者(人或 AI 實作者)**在同一個 commit** 寫入條目,不留到合回或發版前補。
4. **機械閘**:`scripts/gates/static/release-notes-coverage-invariant.mjs`(`npm run test:release-notes-coverage`,CI 必跑):跟上一個發布 tag 比,改到預覽看得見的檔(集合 = `scripts/tools/release-orchestrator.mjs` 的 `PRODUCT_VISIBLE`)或新增公開出口 / 子路徑(`public-surface-invariant` 量的同一套 exports)卻沒有任何一條涵蓋 → 紅;`paths` 對不到改動、豁免沒寫理由、`paths` 太寬也紅。
5. **解掉的待辦編號**(`backlog`,BL-066;沒有編號,下游就不知道哪些「等上游」的暫時做法可以拿掉):
   - 條目(`changes` / `added` / `updated`)解掉某個 DS 待辦(`governance/backlog/items.json`)時,同一條帶 `backlog: ["BL-###"]`;**只寫做完的編號**,做一部分的不寫(下游會照它拿掉暫時做法)。做完但沒有畫面 / API 變化的(DS 內部工具、CI、規格字句更正),在 `noVisibleChange` 寫一條 `{ backlog, reason }`。
   - 已發布的節不改:更早條目漏寫的編號,在「下一版」那一節加 `errata: [{ supersedes: <那一條的 id>, backlog: [...] }]` 補登(`added` / `updated` 條目的勘誤只准補 `backlog`);更早做完、沒有條目的,在「下一版」的 `noVisibleChange` 寫 `{ backlog, reason }`,理由寫明哪一版做完。
   - **機械閘**:`scripts/generators/backlog.mjs --check`(在 `npm run governance:check` 裡):待辦正本 `done` 且 `doneRef` 是版號的項,帳本那一版要有條目(或補登它的勘誤)寫到它,或在那一版或之後的 `noVisibleChange` 寫到它;帳本寫到的編號必須存在、而且是 `done`、版本對得上 —— 少一邊都紅。GitHub Release 說明在三段之後多一段「解掉的待辦」(這一節有登記才出)。
   - **產品端**:產品 `npm run governance:check` 讀已裝套件的帳本,擋產品程式裡還留著的 `// @ds-workaround BL-###: <理由>` 與待辦裡還在等這些編號的列(規則與格式:`../templates/consumer-governance.md`「Backlog and handoff」)。
6. **不給 user 看的理由**(`reviewPage`,2026-12-07;起因 user 原話:「確認有按照工作規範確保不需要我看的就不要給我看？」):條目(`changes` / `added` / `updated` / `noVisibleChange` / 豁免)涵蓋的改動若不該上給 user 的檢視頁(哪些不該上 → `../skills/propose-options/SKILL.md`「給 user 的決策頁」),同一條寫 `reviewPage: { skip, … }`。沒寫、或依據驗不過 → 上頁。`skip` 六選一:

   | `skip` | 用在 | 依據(機器驗得到) |
   |---|---|---|
   | `spec-restored` | 改回規格本來就寫的樣子 | `spec: "<檔>.spec.md:<行>"`,那一行的段落相對上一個發布 tag 沒變;那一段本身改過時加 `rule`:沒變的那句規則原文。那句標了【AI 推導】不算依據 |
   | `decided` | user 已拍板,而且看過成品(已拍板 ≠ 看過成品) | `backlog` + `quote` + `seen`:`done` 的待辦、原話逐字完整子句在案且不是問句;`seen` = user 看過改動後畫面時說的原話,出處指向頁面或預覽、時間晚於最後一個改動。改到的是標準圖(`infra/governance/baseline/visual/curated/` 的基準截圖)時可以不帶 `seen`,條件是這一版改到畫面的 commit 都列了那個編號、證得出圖只因為該決定而變;這種由 AI 自己套用 |
   | `asked` | 這條改動由待辦正本那一項代表 | `backlog`:還在問的決策題(頁面「要你決定」),或 user 已答、還沒做完的 user 類待辦(`source` 有一則不全是問句的原話,逐子句判問句;頁面「已定案、下一版做」一行:標題 + 原話逐字 + 目標版)。兩者都不是就上頁 |
   | `docs-only` | 只改說明頁的字,不碰元件標籤與它的屬性;或只動 `test-only` 範例 | 不帶欄位。從說明頁版面模組(`stories-helpers/anatomy/`、`examples/document`、`examples/section-heading`、`examples/example-captions`、`examples/tutorial-page`)匯入的排版標籤不算元件,`stories-helpers/scene/` 與 `examples/demo-actions` 的場景元件照算;說明頁排版模組本身、只定義 `document-*` 樣式而且沒有元件用到的共用樣式檔也算。改到的是標準圖時,同一台機器量新舊兩份,範例的骨架要相同(`scripts/lib/example-kept.mjs`:比元件與結構,不看字的內容);範例的樣子或結構變了、量不到 → 上頁 |
   | `imperceptible` | 看不出差別 | 不帶欄位,也不收 AI 填的數字:機器讀同機量測 —— `node scripts/gates/static/user-review-page.mjs --measure` 用同一台機器、同一支 visual-audit 拍上一個發布 tag 與 head 的建置(commit 取建置的 `build-info.json`),產生頁面時帶 `--same-machine=<目錄>`;拍到該候選的每一張像素差 ≤ `scripts/gates/static/visual-baseline-diff-report.mjs` 的 `PIXEL_DIFF_PCT_BUDGET`。沒有量測、head 那份之後又改了進建置的檔、沒有場景拍到它 = 量不到 → 上頁 |
   | `text-only` | 只動註解 | 不帶欄位:拿掉註解後前後相同 |

   **機械閘**:`scripts/gates/static/user-review-page.mjs`(`npm run test:review-page`,CI 必跑)守欄位形狀與判定,頁面只准由它產生(`--page`);發布當下 hook `check_review_page_publish.sh` 比對頁面項目 ⊆ 機器算的給看集合;形狀判定住 `../../tools/changes/ledger.mjs` 的 `reviewPageProblems`。
7. **範例改名、併掉或拿掉**(2026-12-22,BL-837;沒登記,產品的 `@story-baseline` 標記會變成「指到不存在的範例」而被擋):同一個 commit 把舊名寫進套件根目錄的 `ds-story-moves.json`,放在下一個版本號底下(跟變更帳本同一個鍵),值是現在看哪一則(整則拿掉就寫最接近的那一則)。產品標記寫舊名照樣算數(`../hooks/lib/_story_baseline_target.sh`),GitHub Release 說明列出這一版的舊名 → 新名。新名後來又被拿掉 → 把舊的那幾筆改指現在看的那一則。漏登記、新名不存在、舊名又出現,都由第 4 條那支機械閘判紅。
8. **說明的長度**(2026-12-22,BL-837):GitHub Release 說明最多 125,000 字元,超過要到 npm 發布之後才失敗。說明超過 118,000 字元時產生器依序縮:「解掉的待辦」只列編號 → 「範例改名或併掉」只留則數 → 條目後面的規格出處拿掉;縮過的段都寫明完整清單在哪、附連結,條目本身不縮。縮到底還是太長 → 第 4 條那支機械閘紅(草稿 PR 就看得到),`npm run release:status` 也印同一個判定。

**機械閘**:`scripts/gates/static/compat-policy-invariant.mjs`(`npm run test:compat-policy`,CI 必跑):NC1 0.x 下 DS 原始碼不得有 `@deprecated`;NC2 DS 原始碼與規格不得拿「向後相容 / backward compat / 保留一個版本」當理由(「」引文與指回本段的句子除外);NC3 規則 1「`fix` 的修法」那一行列的修法與 `LEDGER_FIX_OPS` 逐項相同(多寫、少寫都紅)。`scripts/gates/static/public-surface-invariant.mjs`(`npm run test:public-surface`,CI 必跑):跟上一個發布 tag 比整個公開介面(exports 子路徑與出口、出口走得到的型別成員、出貨 CSS 自訂屬性、@utility、預設值),每個破壞性差異都要對到帳本一條,寫了卻沒發生、改名的 to 不存在、spec 不是出貨檔都紅,已發布的節逐位元不改。另外 `scripts/gates/static/sizing-props-invariant.mjs` R1 / R2 與 `scripts/gates/static/token-creation-invariant.mjs` C10 依同一支政策判。
<!-- release-notes:start -->
**發布說明與消費端**(2026-11-16 接上;2026-11-24 擴成三段):GitHub Release 說明依序「新增 / 行為與畫面變更 / 破壞性變更」三段(沒有條目的段寫「帳本這一節沒有登記」,不省略),由 `scripts/tools/release-github-release.mjs` 從帳本那一節產生(renderer 與讀回驗收 = `../../tools/changes/ledger.mjs`),讀回的說明少任何一個段名、順序不對,或少任何一條 id 就不發布。
<!-- release-notes:end -->
下一段依序講五件事:讀帳本;跑 `upgrade`;跑 `account` 逐條交代(沒交代完,這個指令算失敗);登記帳本的人要把 `do` 寫到什麼程度;平常寫程式時擋舊名的 hook。

消費端升版讀已裝套件裡的帳本、跑 `npx qijenchen-ds-codemod upgrade`(自動改帶 `fix` 的條目、列出其餘的 檔:行 / 做法 / 規格),再跑 `account` 逐條交代(機器答不出來的每一條要有已改 / 不適用 / 待辦編號,沒交代完結束碼 1;`../templates/consumer-governance.md`「Accounting for an upgrade」;寫 `do` 時一句話講清楚不合會不會被檢查擋下、要不要改,機器靠這句少問產品);寫入當下另有 fork hook `check_consumer_code_quality.sh` 的已移除名字檢查(`../hooks/lib/_ds_removed_names.sh`)擋「已刪除或改名的名字」(程式與 docs / overlay;名單由帳本投影)。
