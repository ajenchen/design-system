---
component: InlineEdit
family: composite
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
benchmark:
  - Atlassian inline-edit read-view: https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/internal/read-view.tsx
  - PatternFly inline-edit: https://www.patternfly.org/components/inline-edit/design-guidelines
  - Notion database title cell: https://www.notion.com/help/intro-to-databases
  - MUI X DataGrid editing(isCellEditable): https://mui.com/x/react-data-grid/editing/
  - AG Grid cell editing(editable): https://www.ag-grid.com/react-data-grid/cell-editing/
---

# InlineEdit 設計原則

**Layout Family**:composite。**edit 態委派 Family 4（Field Control Layout）**——直接渲染 Field 控件（預設 `<Input>`），其 layout / focus contract 由 Field 擁有，不新增 primitive。**view 態同樣委派 Family 4（Model A）**——值-格式化路徑委派 `<Control mode="view">` 取格式化,兩條路徑的幾何都由 `fieldViewGeometry` 給（見「幾何典範」）；InlineEdit 本體只擁有可編輯提示、啟動與 focus 生命週期。

## 定位

**實作基礎:自建 + composes Field 家族**（`renderEdit` 預設 `<Input>`）。

為何自建而非 Field prop/variant:InlineEdit 的本質是**兩個顯示態之間的 toggle 狀態機**(純值 view ↔ 完整 Field 控件 edit)+ **就地編輯的進入/退出/commit/cancel 生命週期**。這是 Field 控件之上的**互動編排層**,不是某個 Field 控件的視覺 variant——Field 控件本身永遠是「一直可編輯的輸入框」,InlineEdit 才決定「何時顯示成純文字、何時顯示成輸入框」。故它 **compose** Field(消費 `<Input>` 當 edit 態),而非擴充 Field。

一句話:**Field 控件回答「這個值長什麼樣、怎麼編輯」;InlineEdit 回答「這個值平常是純文字,想改時才變成 Field 控件」**。

## Controlled-only rationale（Dim 26）

本元件是 **controlled-only**:只收 `value` + `onCommit`,不支援 `defaultValue`。就地編輯的值住在 consumer 的資料層;元件內部已經有一層草稿(進 edit 以 `value` 為初值、結算才 commit),再加一份非受控的值,兩層會互相搶。家族共同理由住 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

## 互動模型（view ↔ edit 二態 canonical;hover 是 view 子態）

| 態 | 視覺 | 行為 |
|----|------|------|
| **view**（靜止） | 純值 / 格式化 renderRead,寬度 fill 容器,**透明邊框（預留、不可見）、無底色**(視覺 = 純內容) | editable 時隱形 Pressable 提供 click / 鍵盤 Tab focus / Enter·Space 進 edit |
| **view + hover**（editable 限定） | **灰色底色 `bg-neutral-hover` + `rounded-md`**(**非邊框**)+ cursor | 提示「這個值可以改」(跟表格可編輯格的淺框同義);點底色就進 edit,值是連結時點底色是開連結、鉛筆才進 edit(「型別化 view」的「值是連結」) |
| **view + focus-visible**（editable 限定,鍵盤） | 外框染 **`border-primary` 藍框**(消費 Field edit focus 語言,**非 Button ring**) | Enter / Space → 進 edit |
| **edit** | **真正的 Field 控件**(`mode="edit"` 完整 chrome:border + focus 藍框 + input) | 回歸 field-controls edit canonical;blur/Enter → commit、Esc → cancel |

只有 **view ↔ edit 二態**(hover / focus-visible 是 view 的子態,非第三態);與 DataTable cell 是同一份「就地編輯 host」語義(`../Field/field-controls.spec.md`「軸二 就地編輯 host」段)。

**退出 edit 態(focus 分流)**:
- **滑鼠 blur**(點外面)→ `commit`(草稿有變更才觸發 `onCommit`),**焦點刻意不送回**——回到純 view,不搶焦;點的是別的欄位時,輸入框等焦點落到那一欄才換回 view(`../../lib/focus-landing.ts`;失焦當下就換,放在 Dialog 裡焦點會落到對話框外框)
- **編輯中外面換了值**(產品晚存完、別人改了)【AI 推導 2026-12-26】:還沒改 → 編輯的內容跟著換,離開不提交;正在改 → 留著使用者打的,離開提交打完的那一份
- **編輯中變成不能改**(`editable` 變 `false`)【AI 推導 2026-12-28】:放棄草稿、回到檢視,不提交(同 `../Field/field-controls.spec.md`「Mode — 表單三態」);同一刻整欄被拿掉時,它來不及知道變了,照下一條以草稿提交 → 使用端在 `onCommit` 先看這一筆現在還能不能改,不能就不存(例:行事曆事件詳情的「標題」與空的「說明」,`../Calendar/calendar-detail-state.ts` `handleDetailChange`)。閘 `scripts/gates/browser/datepicker-typeable-open.mjs` H-lock-inline
- **宿主卸載時仍在編輯 = 以草稿提交**【AI 推導】:Popover / Dialog / 詳情面板整棵被移走(即時同步把這一筆移走),或由程式關閉(產品自己的快捷鍵),都照「滑鼠 blur」結算;已按 Esc 取消、或已經結算過的不再提交。被拿掉的輸入框不發 blur,所以由 InlineEdit 在卸載時自己結算(來源 `../Calendar/calendar.spec.md`「點外面」;閘 `inline-edit.stories.tsx`「浮層卸載時提交草稿」,CI 由 `scripts/gates/browser/story-demo-focus-invariant.mjs` 跑)
- **Enter**(鍵盤,單行;多行見 `multiline`)→ `commit`,**焦點送回 view 按鈕** + focus-visible 顯藍框(鍵盤焦點不遺失)
- **Esc**(鍵盤)→ `cancel`(放棄草稿還原 view 態,不 commit),焦點同送回 view 按鈕。**編輯中是焦點所在控件自己的一層**:放在 Dialog / Sheet / Popover 裡第一下 Esc 只取消編輯、浮層不關,第二下才關(規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)
  - **自訂 `renderEdit` 也一樣**【AI 推導】:Select / DatePicker / Combobox 這類控件不認得 `cancel`,由編輯容器宣告這一層並收這一下,consumer 不用自接 Esc。一下只少一層:控件自己的彈出層開著 → 只關彈出層,草稿不動、仍在編輯;控件還有更內層(可打字 DatePicker 有打了還沒存的字)→ 先給它;都沒有了才取消編輯
  - 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` E-inline-edit-custom、F-inline-edit-enter-focus、E-inline-edit-custom-date
- 分流理由:鍵盤路徑需焦點連續(a11y);滑鼠 blur = 使用者意圖已在別處,強拉焦點回來是搶焦。`focus-visible` 保證只有鍵盤路徑顯藍框。
- **點外面一定離開 edit,不靠 consumer 自接**:自訂 `renderEdit` 的控件沒選值就直接點外面,也會 `commit` 回 view。做法 = 編輯中在 document 上聽 pointerdown,點在編輯容器外就結算(同 [Radix DismissableLayer](https://www.radix-ui.com/primitives/docs/utilities/dismissable-layer)、[Atlassian inline-edit](https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/inline-edit.tsx) 的 click-outside);Tab 離開由 `onBlur` 補
  - 「裡面」= 編輯控件 + 它自己開出去的選單 / 日曆(照元件樹認,`../../lib/composite-field-focus.ts` `useOwnTreeEvents`)
  - 放在 Dialog / Sheet / Popover 裡時,**宿主本身是外面**:點宿主空白、Tab 到宿主裡的下一格都要離開 edit,所以不能把「任何一層浮層」都當成自己的
  - 閘:有宿主的 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` I 列;沒有宿主的 `scripts/gates/browser/reading-context-invariant.mjs` G5

## editable 閘（無 disabled 態）

`editable?: boolean`(預設 true)。`editable=false` → view 態**無 hover 入口、不渲染隱形 Pressable、無藍框、不可進 edit,且不灰化**——就地編輯 host **無 disabled 態**,鎖定 = 純 view 無入口(detail-pane 權限鎖定語意)。與 DataTable cell 的 `editable:(row)=>boolean` 判準閘是**同一份語義**(`../Field/field-controls.spec.md`「軸二」);世界級就地編輯 grid 同模型:MUI X isCellEditable(https://mui.com/x/react-data-grid/editing/)/ AG Grid editable(https://www.ag-grid.com/react-data-grid/cell-editing/)。區塊裡沒有就地編輯時(整區都不能改),永久唯讀的值 → `<Control mode="view">`,只用在整組按「編輯」才變表單的區塊平常的樣子(`<Field mode="view">`,「何時不用」第四列);一直唯讀的資訊區塊用 `DescriptionList`(「何時不用」第三列)。區塊裡有就地編輯 → 下一段。

**有就地編輯的區塊裡「不能改」的值**(2026-12-08 user 決定,原話見本段「出處」):範圍裡只要有一個 InlineEdit,不能改的值**一律** `editable={false}`。

- **範圍** = `../Field/field.spec.md`「閱讀情境」的範圍(最外層 `FieldGroup`;不在組裡的 `Field` 就是它自己;記號 `data-field-scope`,範圍裡有 `data-field-reading`)。
- **不分原因與型別**:權限不足(這個人不能改)與永遠不能改(系統產生的編號)都一樣;布林值(開關 / 勾選)也包 `editable={false}`,檢視照「型別化 view」委派控件自己的 `mode="view"`,畫成 ✓ / ✗【布林值這一句 AI 推導】。
- 這種範圍裡**不用 `disabled`**:灰化是表單停用語言,不是就地編輯語言。
- **不直接寫 `mode="view"`**(`<Control mode="view">` 與 `<Field mode="view">`;`mode="view"` 只出現在 `renderRead` 裡):同一塊不能改的值與能改的值要看起來一樣(位置、字色),權限一換版面不跳。直接寫 view 的值不在本元件的檢視幾何裡(`../Field/field-controls.spec.md`「軸一 view mode」),標籤在左時會比能改的值往左 13(`--field-bleed`)【理由 AI 推導】。

**readonly 可用,有代價**(user 2026-12-08 決定不禁,原話見「出處」):想讓使用者一眼看出「這一格不能改」時,可以放一般表單的唯讀欄位(`mode="readonly"`,寫在控件或那一列的 `Field` 上,`../Field/field-controls.spec.md`「Mode — 表單三態」;在 `Field` 裡寫原生 `readOnly` 也行,見同檔「原生屬性與 mode」)。代價:

- 灰底(`--bg-readonly`;靜止時邊框透明),同一塊裡只有它有底色。
- **標籤在上時值的字離標籤左緣 13**(= `--field-bleed`:唯讀的框齊標籤左緣、不外伸;就地編輯的值齊標籤左緣);標籤在左時與就地編輯的值同一條線。
- 鍵盤 Tab 會停在它上面(唯讀值可選取複製,`../Field/field-controls.spec.md`「Focus 行為」readonly 段)。

**滑過不出鎖頭**(user 2026-12-08 決定,原話見「出處」):`editable={false}` 的值滑過、聚焦都沒有任何提示 —— 不內建鎖頭、不內建說明。

**產品要提醒使用者時**(要不要提醒、寫什麼由產品決定),兩種寫法:
1. **標籤旁的 ⓘ**(建議):`<FieldLabel info="為什麼不能改">`(`../Field/field.spec.md`「FieldLabel `info` icon」;ⓘ = `InfoTooltip`)。`editable={false}` 不是停用,ⓘ 照常出現;ⓘ 本身可以 Tab 聚焦,聚焦與滑過都浮出說明,讀屏念得到(說明就是它的名字)。
2. **`renderRead` 自畫**:值旁邊加字或圖示(例:值後面接「(唯讀)」)。要浮出說明時,浮出的觸發點自己要能聚焦(放 `InfoTooltip`),不要把說明掛在值上。

為什麼 ⓘ 比掛在值上的滑過提示好:`editable={false}` 的值**沒有焦點**(不渲染隱形 Pressable、不進 Tab 順序,見「A11y 預設」),掛在值上的滑過提示只有滑鼠看得到,鍵盤與讀屏使用者到不了(提示要聚焦觸發點也會出現,`../Tooltip/tooltip.spec.md`「A11y 預設」);ⓘ 是獨立、可聚焦的按鈕,三種人都到得了【AI 推導】。

**閘**:`scripts/gates/browser/reading-context-invariant.mjs` G11(CI)—— 有就地編輯的範圍裡出現停用(Field `disabled`、控件停用、原生 `disabled`)或直接寫的 `mode="view"` → 紅並指名那一列(閱讀情境夾具 + InlineEdit 各範例);`editable={false}` 的值(文字、開關)與同一組能改的值左緣同線,標籤在左 / 在上兩種排列都量(readonly 列不量);ⓘ 與 `editable={false}` 同一列時 ⓘ 出現、Tab 停得到、說明讀得到。

**出處**(M36):user 2026-12-08(問句)「此外,linle edit editable閘有限制在就地編輯的私塊裡，不可編輯的欄位要是 mode= view?並禁止用 readonly嗎?確保這個閘要跟我們的原則 ssot吧？」;(問句)「如果 subtle 有些地方想要明確表示不能編輯其實用 readonly比較好吧？」;決定「第一題可以照你建議，但我覺得不要禁用readonly,然後不可編輯的就地編輯滑上去先不用出現鎖頭，但如果消費者要自己加可以自己客製化看要怎麼提醒使用者？」——「照你建議」= 協調者提的「有就地編輯的區塊裡不能改的值一律 `editable={false}`、`disabled` 與直接寫 `mode="view"` 不用」;readonly 不禁、滑過不出鎖頭 = user 改的兩件;後半是問句,協調者答可以 = 上面兩種寫法(建議 ⓘ = AI 推導)。

## 幾何典範（Model A 委派模型,2026-07-16 round16 user GO;推翻 2026-07-09「自帶外框幾何」版）

InlineEdit **不自帶 geometry cva**(M17 消重)——view 態幾何兩路來源,皆消費既有 SSOT:

| 路徑 | 幾何來源 | 說明 |
|------|---------|------|
| **值-格式化**(Select→Tag / 日期 / avatar) | `fieldViewGeometry` 包住委派的 `<Control mode="view">`(委派控件 view 左側皆 0) | 格式化與內部間距(多 tag gap / avatar↔label)由控件 view mode 提供,左內距與高度由外包的 `fieldViewGeometry` 統一 → 天生一致、零偏移 |
| **純值 / 標題**(`String(value)` / `as="h1"`) | `fieldViewGeometry(size, multiline)` helper(`../Field/field-wrapper.tsx`,InlineEdit view 態幾何 SSOT) | = `px-[var(--field-px)]` + `min-h-[calc(var(--field-height-{size})_-_2_*_var(--field-border-width))]`(扣掉 InlineEdit 外框上下各一條透明邊框 → 外框 = 欄位高 = edit `<Input>` 高,2026-11-25);單行 `items-center`、多行 `items-start py-[var(--field-control-py-{size})]` |

InlineEdit 本體只給:**對齊盒(左右外伸,依標籤位置)+ 委派 view 統一 field-px + exit 保證 + hover bg + focus 藍框 + 隱形 Pressable + 閱讀情境記號**。

**對齊盒**:
- **對齊 root invariant**:框裡的字 / Tag / 頭像離框外緣恆是 **`--field-bleed`(框寬 `--field-border-width` 1 + `--field-px` 12 = 13,框內字線)**。做法:兩條 view 路徑都用同一個 `fieldViewGeometry`(field-px + min-h + py)—— 純值 / 標題直接套;`renderRead` 委派的控件自己的左內距是 0,由它包住後統一 field-px。不碰任何控件的 tagPadding。
- **標籤在上(垂直排,預設,含獨立使用)** → 框左右各外伸 `--field-bleed`(`-mx-[var(--field-bleed)]` + `w-[calc(100%+2*var(--field-bleed))]`):值 / tag 左緣落在標籤左緣。**只依標籤位置,不看有沒有包在 `Field` 裡**。外伸量是 `--field-bleed`、不是 `--field-px`(後者漏了 1px 框,字會比標籤右 1px)。外伸進容器內距 = 刻意(滑過 / 編輯才顯真實邊界)→ **容器左右內距要 ≥ `--field-bleed`**(閘量)。
- **標籤在左(水平排)** → `w-full min-w-0`,**不外伸**:框 = 一般輸入框的位置與寬(標籤欄 + 12 + 控件框),字在框內 13。同組沒有框的值(開關 / 勾選框)由 Field 內縮到同一條框內字線 —— 規則、範圍與其他效果住 `../Field/field.spec.md`「閱讀情境」(唯一住所,本段不重述)。
- **edit 態完全繼承原 field**(2026-07-17 記為 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):edit **不套** field-px 統一,tag 保留 tagPadding 等原生樣式 —— 進入編輯就是那個欄位本人,使用者看到的控件跟表單裡一模一樣。純文字 view↔edit 零跳;Tag 進 edit 左移 9px(只來自 edit 的 tagPadding,可接受)。像素量測:`scripts/gates/browser/reading-context-invariant.mjs`(CI;值線、進編輯零跳、標籤↔框、框不出容器,InlineEdit 各範例一併掃)

**多行(multiline)**:view = `items-start py-[var(--field-control-py-{size})]`,**= Textarea edit 同尺寸的上下內距**(同一個 token,`../../tokens/uiSize/uiSize.spec.md`「Field Control Vertical Padding」);`scripts/gates/static/inline-edit-view-geometry-invariant.mjs` 鎖住(Textarea 的內距一改即紅)。`renderRead` 放的內容可能換行時也寫 `multiline`:只有一行時高度不變,換行時第一行照樣對齊左邊的標籤;不寫就是單行,內容自己截成一行(下方「單行 view 恆一行」)。例外:沒傳 `renderEdit` 時,`multiline` 會連預設的編輯框一起換成 `Textarea`,Enter 從存檔變成換行;看的時候要換行、編輯仍要單行 Enter 存檔的(例:一條網址),不寫 `multiline`,由放進去的內容自己帶上下內距 `py-[var(--field-control-py-{size})]`【AI 推導,BL-1056】。

**「底色範圍 = 輸入框範圍」不變量**:view 與 edit 兩態共用同一對齊盒(同寬、同一條 `--field-border-width` 邊框盒),幾何同源(`fieldViewGeometry` = edit 幾何減 chrome),故 hover 底色與 edit 輸入框逐 pixel 對齊、態切換零位移。

**點得到的範圍 = 底色範圍**:隱形 Pressable 用 `-inset-[var(--field-border-width)]` 往外多蓋一條框寬,蓋滿外框(含那圈 1px 透明邊框),滑過底色亮到哪、點下去就進 edit 到哪(值是連結時,同一範圍改由連結鋪滿,點下去是開連結,見「型別化 view」的「值是連結」);只蓋到 `inset-0` 的話,外圈 1px 亮著卻點不進去(`ds-canonical/references/hit-area-canonical.md`)。調的是命中區、不是底色:底色要與 edit 輸入框逐 pixel 對齊,不能縮。Atlassian inline-edit 也是同一個盒 —— 點擊與滑過底色掛在同一個元素上([`read-view.js#L56`](https://cdn.jsdelivr.net/npm/@atlaskit/inline-edit@16.4.5/dist/es2019/internal/read-view.js))。

**尺寸預設 = `sm`**（2026-07-09 原記 user 拍板〔UD-J12〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269）:view 態無邊框、視覺即純文字,尺寸過大會使版面鬆散;consumer 可傳 `size` 覆寫,標題場景另用 `readClassName` 疊大字級。

**在 `<Field>` 內也是 `sm`**(2026-07-28 user 拍板):Field 的預設 `md` 是「沒人決定過」的預設值,不得壓過本元件宣告的 `sm`(`InlineEdit.fieldPreferredSize = 'sm'`,包 wrapper / `React.memo` / HOC 也有效);**唯有 consumer 顯式 `size`(在 Field 或 InlineEdit 上)才覆寫**。怎麼解析、同組其他列怎麼跟,owner → `Field/field.spec.md`「Control 偏好尺寸（`fieldPreferredSize`）SSOT」。

**單行 view 恆一行**(2026-07-28 原記 user 拍板〔UD-J13〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):`multiline=false` 的 view 態溢出**不換行**,一律 ellipsis(例外:`renderRead` 放的內容要換行時,寫法見上方「多行」),且**截斷才顯 tooltip**顯示完整值(規則 owner:`Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容。」+ `truncated-text.spec.md`)。多行(`multiline`)維持 `pre-wrap` 忠實呈現;沒有空白的長字(網址、檔名、編號)放不下時在字中斷行,不畫出欄外,同編輯中的 `Textarea`(`../../patterns/element-anatomy/item-anatomy.spec.md`「可換行的字也一樣」)。
- **提示掛在整個 view 容器上,不直接用 `<TruncatedText>`**:view 上疊著透明的 Pressable,會吞掉內層所有 hover,掛在裡面的提示永遠不開(truncated-text.spec 對「trigger 需自控」指定的寫法 = `useTruncated` 自組)。`renderRead` 委派的控件自帶的截斷提示(Input、Tag)同樣被吞,所以也由外層這一個負責:子樹裡任一 `.truncate` 元素溢出就算截斷,提示內容 = 當下畫出來的字(非 string 的 `T` 不可 `String(value)`)。
- `editable=false` 沒有 Pressable,委派控件自己的提示到得了,外層就讓位、不重複顯示。

**多行 edit 高度隨內容**(2026-07-28 記為 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):view 態高度由內容決定,edit 態必須同源,否則 read↔edit 跳高。預設 `Textarea autoSize`(與 DataTable 格同一份實作),consumer 以 `editMaxRows` 設上限、超過改捲動。

**核心不變量:view 態 hover = 背景 tint;view 態 focus = Field 藍框（`border-primary`）,與 edit 態同源。** hover（滑鼠懸停）用底色、focus（鍵盤選中）用藍框——藍框是 edit focus 的預覽,view→edit 一路都是藍框、不會 ring→框跳一下;靜止（無 hover/focus）則透明邊框不可見 = 純值。

## 型別化 view + 多行 + 鍵盤 SSOT（2026-07-09 L2）

InlineEdit 為**泛型 `<T>`**（非只 string）:`value: T` / `onCommit: (next: T) => void`。三個 render 面向:

| Prop | 作用 | 預設 | SSOT 鐵律 |
|---|---|---|---|
| `renderRead?(value)` | view 態格式化顯示 | `String(value)`（空 → placeholder） | 要顯 **Tag / 日期 / option label**,**渲染對應控件的 `mode="view"`**（如 `<Select mode="view" display="tag">`），**禁自刻**——格式化 SSOT 住在該控件的 view mode。編輯是密碼欄時必傳 `<Input type="password" mode="view" value={v} />`：預設印原值,平常與滑過都會露出明文(遮法見 `../Input/input.spec.md`「A11y 預設」)【AI 推導 2026-12-22】 |
| `renderEdit?(props)` | edit 態控件 | `multiline`→`<Textarea>` / 否則 `<Input>` | 非 string 值必傳（預設路徑僅 string） |
| `multiline?` | 多行(工作項目描述這類長文欄位) | false | view `items-start` + 同尺寸 `--field-control-py-*` 換行(= Textarea edit 上下內距,見「幾何典範」)、edit Textarea(Enter=換行、Cmd/Ctrl+Enter 或 blur 提交) |

**顯示 Tag 的寫法**:`renderRead={(v) => <Select mode="view" display="tag" value={v} options={opts} />}` —— 跟 DataTable 格子消費同一份格式化(`cell-registry.tsx` SelectCell view 分支);view 與 edit 用同一個 Select、只切 mode,格式不會分歧。示範見 `inline-edit.stories.tsx` `MetadataFields`(「詳情欄位就地編輯」的狀態那一列)。

**值是連結**(0.1.0-beta.169,BL-1499):`renderRead` 放 `<LinkInput mode="view" size={同一個 size} value={v} label={…} />`,不自己畫 `<a>`、不自己放鉛筆。可以改而且值是網址時,跟表格的連結格同一套(`../DataTable/data-table.spec.md`「Navigate-valued cell 通用類別」第 1–3 條):

- **滑鼠**:鉛筆以外整格(含透明框)都是連結,點了開連結、不進編輯;滑過才出現的鉛筆 = 滑鼠唯一的編輯入口,由 LinkInput 自己畫。
- **鍵盤與讀屏**:兩站 —— 連結(Enter 開)、本元件的編輯鈕「編輯 {label}」(Enter 進編輯,焦點藍框畫在整格);停在任一站時鉛筆都看得到。鉛筆不另外停一站、讀屏不唸,免得同一件事停兩次、唸兩次。
- **空值、不是網址的字**:沒有連結可開,照一般欄位點了就編輯、沒有鉛筆。**`editable={false}`**:沒有鉛筆也沒有編輯鈕,連結照樣能開。這三種的決定與原話見 BL-1499(user 2026-12-30T07:16:05Z「可以」;答的題目「會議連結這三種情況照這樣做，可以嗎？」)。
- 怎麼接:本元件把「進編輯」交給 `renderRead` 裡的控件(`../Field/field-context.ts` `useFieldSurfaceEditEntry`,`null` = 不能改);檢視時值本身能點的控件從這裡拿,自己畫鉛筆,本元件不必知道是哪一種值。
- **同類元件**(【AI 推導 2026-12-29】):檢視時值本身能點的欄位控件目前只有 LinkInput。信箱、電話還沒有自己的控件(LinkInput 只收網址,不會把它們變成連結),現在是純文字、點了直接編輯;以後做成控件時用同一個 `useFieldSurfaceEditEntry`,不另訂規則。檔案是一次一串、各有自己的動作(FileUpload / FileItem),不放進本元件。
- 閘 `scripts/gates/browser/inline-edit-link-invariant.mjs`。

**鍵盤結算 SSOT**:Enter=commit / Esc=cancel + **中文 IME 組字 guard** 住 `../Field/field-edit-keys.ts`(`makeEditSettleKeyHandler`,宿主經 `editSettleKeyProps` 取用),InlineEdit、LinkInput 與 DataTable 格共用。三處的草稿放哪、焦點怎麼走各自不同(單一實例 vs 整張表),所以只共用這一段按鍵,**不抽成共用狀態機**(見 `../Field/field-controls.spec.md`「Field 框架地圖」段)。

## 世界級對照

| DS | view 態 | hover affordance | 進 edit | 鍵盤 |
|----|---------|-----------------|---------|------|
| **Atlassian inline-edit**（[read-view.tsx](https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/internal/read-view.tsx)） | 純值 + 隱形 Pressable | **背景 tint**（`background.neutral.subtle.hovered`,**非邊框**） | click read view | 隱形 button focus + Enter;5px drag threshold 防選字誤觸 |
| **PatternFly inline-edit** | value 文字 | 可編輯提示 | value/input 二態 toggle(`.pf-m-inline-editable` 切換) | —([來源](https://github.com/patternfly/patternfly/blob/5aef1951bc0be5221f692dfb9a08f1616954e2ef/src/patternfly/components/InlineEdit/examples/InlineEdit.md?plain=1#L402-L407)) |

兩家相同的是:平常顯示純值,要改才換成真正的輸入控件。滑過換底色(不是加框)與隱形按鈕讓鍵盤進得去,照 [Atlassian](https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/internal/read-view.tsx);`bg-neutral-hover` 對應它的 `background.neutral.subtle.hovered`。

**view 態 focus canonical**（2026-07-09）:view focus = `border-primary`(= Field edit 的焦點藍框),使 view→edit 焦點外觀連續,不引入 ring。Atlassian 同做法:讀取態的隱形按鈕聚焦時,外框顯 `color.border.focused` 實線([read-view.tsx](https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/internal/read-view.tsx) `&:focus + div { borderColor: token('color.border.focused') }`)。

**view 態 typography canonical**(2026-07-09):預設 `fieldDisplayTextClass(size)`(sm/md→`text-body`,lg→`text-body-lg`,`../Field/field-wrapper.tsx`),與 edit `<Input>`、`<Input mode="view">` 同字級,進出編輯零跳字;標題這類特例才用 `readClassName`(如 `text-h4 font-bold`)疊在後面。[Atlassian](https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/internal/read-view.tsx) 把 view 字級整個交給 consumer(`readView: () => React.ReactNode`),我們多給這個預設。

**狀態 data 屬性**（可測性）:外層容器 `data-editing`（read/edit 態）、read 元素 `data-empty`（空值）——供測試斷言態切換與空值渲染。

## 何時用

- **標題就地編輯**:任務/文件/專案標題,平常是大標題純文字,點一下改（`as="h1"` + `readClassName` 帶標題字級）。
- **detail pane metadata 就地編輯**:單一值欄位（負責人備註、簡短描述）平常純文字呈現,點擊即編;外部連結點了是開連結,按鉛筆才編輯(「型別化 view」的「值是連結」)。
- 語意 = **「這個值大部分時間是被閱讀的,偶爾才編輯」**——閱讀優先、編輯次要。

## 何時不用

- **表單欄位** → 直接用 `<Field>` + Field 控件(表單本來就是編輯情境,不需要 view 態偽裝成純文字)。
- **DataTable 密集可編輯格** → 用 naked cell(host cell 自管 border + focus、hover outline affordance;見 `field-controls.spec.md`「Cell(naked variant)」),不是每格包一個 InlineEdit 狀態機。
- **一律唯讀展示**(整區不可編、也不會在原地變成表單的資訊區塊,例:訂單明細、檔案資訊) → `DescriptionList`(`../DescriptionList/description-list.spec.md`;`../Field/field.spec.md`「何時不用」第一列),不需要 Pressable;**區塊裡有就地編輯、這一個值不能改**(權限不足或永遠不能改) → 留 InlineEdit 傳 `editable=false`(不灰化、不用 disabled、不直接寫 `mode="view"`,見「editable 閘」)。
- **多欄位一次編輯** → 用表單(進入一次編輯全部欄位),不是逐欄 inline edit;這種「整組按『編輯』才變表單」的區塊,平常的樣子用 Field 層純顯示 `<Field mode="view">`(唯一用途,`../Field/field.spec.md`「閱讀情境」的「不變與邊界」)。目前不放範例(user 2026-11-27 確認頁留言,逐字:「先不要有這個範例，我甚至覺得這個範例一開始顯示的狀態用 description 反而更美觀，所以乾脆先不要做這個範例」)。
- **長文 / 富文字(例:任務描述)** → 由產品自組編輯器與儲存 / 取消;InlineEdit 點外面就結算(見「互動模型」),不適用「按儲存才結束」的長文編輯。user 2026-11-27 原話(逐字):「長文和豐富文字不是用就地編輯元件，目前由消費者自己客製化即可」。

## 近親分界

| 元件 | 分界 |
|------|------|
| **Field 控件**（Input/Select/Textarea…） | 一直可編輯的輸入框;InlineEdit 讓它「平常是純文字,想改才現身」 |
| **`<Input mode="view">`** | 純展示(無互動、不可編);InlineEdit 的 view 態可點擊進 edit |
| **naked cell**（DataTable） | 表格密集網格的 cell-as-input,host cell 自管 chrome;InlineEdit 是單一 standalone 欄位的閱讀↔編輯 toggle |

## 常見誤解

- **「view 態 hover 該加邊框」** → 錯。本元件檢視態滑過 = 背景 tint（`bg-neutral-hover`）,設計如此(上方「互動模型」表);Atlassian inline-edit 讀取態同做法(邊框透明、滑過換底色 `color.background.neutral.subtle.hovered`,[read-view.tsx#L56-L62](https://github.com/pioug/atlassian-frontend-mirror/blob/4f81d05437195b5ee2ee383eeedfbe60d8c56bd9/design-system/inline-edit/src/internal/read-view.tsx#L56-L62))。DataTable 可編輯格檢視態滑過用外框(`../Field/field.spec.md` L4),兩者意思相同 —— 都是「這裡可以改值」,各元件照自己的規格表現。〔user 2026-11-10 原話「因為我覺得 inline edit 一點都不怪，當初定義的設計就是這樣」〕

## 空值

`value` 為空字串 / null(或空陣列)時,view 態顯示 `placeholder`(若有)+ `text-fg-muted`;無 placeholder 則空白。**傳了 `renderRead` 也一樣**:空值不呼叫 `renderRead`,照這一條畫(閘 `scripts/gates/browser/inline-edit-empty-delegated-invariant.mjs`)。edit 態進入時草稿初值 = 空字串,顯示空 input。（可以改的時候不用唯讀展示語言的半形 `-` dash——空值 = 「還沒填、點來填」。）

**鎖定(`editable={false}`)的空值是另一種**:點不進去、不能填,所以不顯示 placeholder,照 Field 家族「不可編輯」的空值畫 `-` + `text-foreground`(`../Field/field-controls.spec.md`「null / undefined 值」,同一支 `useFieldEmptyDisplay()`),傳了 `renderRead` 也一樣。

## 驗證

InlineEdit 本身不含驗證邏輯;若 edit 態需要驗證,consumer 透過 `renderEdit` 傳入帶 `error` 的 Field 控件,並在 `onCommit` 做值檢查（reject 時可不呼叫真正的資料更新）。此分層對齊 field-controls「error 正交於 mode」原則。

## Loading

InlineEdit 不含 async loading state。若 commit 需要 async 儲存,consumer 在 `onCommit` 內自行處理 optimistic update / toast;edit 態的 debounce/loading 由 `renderEdit` 傳入的控件(如 `<Input loading>`)承擔。

## A11y 預設

**ARIA**:
- view 態隱形 Pressable = `<button type="button">`,帶 `aria-label`(預設「編輯 {label}」,沒有 label 時「編輯」;句型可經 I18nProvider `inline-edit.edit` 換)——螢幕閱讀器朗讀「可編輯」意圖。**僅 editable 時渲染**;`editable=false` 無 Pressable = 純 view(非 disabled,不進 tab order 也不灰化)。值本身沒有焦點,所以「為什麼不能改」的說明不掛在值上,放標籤旁的 ⓘ(`<FieldLabel info>`,可聚焦、讀屏念得到;見「editable 閘」)。
- view 態語意標籤（`as`,預設 `span`;標題傳 `h1`/`h2`）獨立於 button 之外——`as="h1"` 保留文件大綱結構（HTML 內容模型不允許 heading 巢狀於 button,故隱形 Pressable 與語意標籤分離,對齊 [read-view.tsx](https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/internal/read-view.tsx) hidden-Pressable pattern）。
- edit 態控件帶 `aria-label`（= `label`）。

**Keyboard**:
| 鍵 | view 態 | edit 態 |
|----|---------|---------|
| `Tab` | focus view 按鈕(僅 editable;外框染 `border-primary` 藍框,**非** ring;對齊本 spec 其餘段);值放不下時同時出全文提示(同滑過,`../../patterns/element-anatomy/truncated-text.spec.md`「A11y 預設」) | 依控件內部 focus 行為 |
| `Enter` / `Space` | 進 edit | 單行 `Enter` commit(焦點回 view 按鈕);多行 `Enter` 換行、`Cmd/Ctrl+Enter` commit |
| `Esc` | — | cancel(還原不 commit,焦點回 view 按鈕);自訂控件的彈出層開著時這一下只關彈出層,下一下才 cancel |

**Focus 管理(分流)**:

- **進 edit**:自動 focus 控件（`autoFocus`）。打字的控件游標在字的最後,單行、多行都一樣(多行用 `../Field/field-edit-keys.ts` `focusAtEnd`;用鍵盤進編輯、設了 `editMaxRows` 也看得到游標,用滑鼠點進來的不捲、打字才捲到游標 —— 捲走的話連點兩下會選到別行的字),自訂 `renderEdit` 的由控件自己決定【AI 推導 2026-12-28;微軟的 Excel 快速鍵說明寫 `F2`「Edit the active cell and put the insertion point at the end of its contents」(<https://support.microsoft.com/en-us/accessibility/excel/keyboard-shortcuts-in-excel>)】。控件不接 `autoFocus`(例:Select 沒有這個 prop)、焦點停在 body 或宿主浮層上時,InlineEdit 把焦點交給編輯容器裡第一個可 Tab 到的元素(`../../lib/focus-after-trigger.ts` `tabbableOrder`)—— 否則焦點停在對話框本身,Enter / Esc 都到不了控件;控件自己把焦點搬進它的彈出層時不動【AI 推導】。
- **有彈出層的控件(Select / Combobox / PeoplePicker / DatePicker / DatePicker.Range / TimePicker)由 `renderEdit` 傳 `defaultOpen`**:點一下進編輯就開好,焦點落點照全欄位家族的規則(`../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三),同 DataTable 格的一步打開(`../DataTable/cell-registry.tsx`;`../DatePicker/date-picker.spec.md`「Open-pair rationale」)。不傳時焦點只落在觸發欄位、要再點一次才開【AI 推導】;來源 user 2026-11-27 原話「為何日期就地編輯點了第一下不會自動 focus?」。
- **離開 edit**:鍵盤結算(Enter commit / Esc cancel)後焦點送回 view 按鈕 + focus-visible 藍框;**滑鼠 blur 結算刻意不回焦**(理由見「退出 edit 態(focus 分流)」段)。

## Props passthrough 例外說明(稽核 dim 9)
InlineEdit 是 **composite 編排層**(view 對齊盒 + 隱形 Pressable + 動態生成的 edit 控件),遵循 DS 元件的結構慣例(forwardRef + displayName)但**無 `...props` spread**:外層 div 只是對齊盒、非 consumer 可預期的互動 surface(spread 目標不明——view 按鈕?edit 控件?),DOM 級屬性應透過 `renderEdit` / `renderRead` 下傳給真正的控件;`ref` / `className` 附著於外層對齊盒。`asChild` 不支援(composite 非 Slot-compat,Slot 慣例見 https://www.radix-ui.com/primitives/docs/utilities/slot)。

## 禁止事項

- ❌ view 態 hover 用邊框——用 `bg-neutral-hover` 背景 tint(本元件檢視態滑過用底色;DataTable 可編輯格用外框,意思同為「可以改值」,見「常見誤解」第 1 條)
- ❌ edit 態手刻 input chrome——用 Field 控件（預設 `<Input>`)
- ❌ 用 InlineEdit 包 DataTable 密集可編輯格——用 naked cell
- ❌ 可以改的時候,空值顯示唯讀展示的半形 `-` dash——空值 = placeholder 或空白;鎖定(`editable={false}`)才是 `-`(見「空值」)
- ❌ view 態語意標籤用 heading 時把它塞進 button——用隱形 Pressable 疊加,保留文件大綱
- ❌ 用 disabled / 灰化表達鎖定——就地編輯無 disabled 態,鎖定 = `editable=false` 純 view 無入口、不灰化(見「editable 閘」)
- ❌ 有就地編輯的區塊裡直接寫 `<Control mode="view">` / `<Field mode="view">` 放不能改的值——一律 `editable=false`(`mode="view"` 只出現在 `renderRead` 裡;見「editable 閘」)
- ❌ 把「為什麼不能改」掛成值上的滑過提示——`editable=false` 的值沒有焦點,鍵盤與讀屏到不了;用標籤旁的 ⓘ(`<FieldLabel info>`,見「editable 閘」)

本檔修訂沿革(卸載提交與自訂控件 Esc 的修前實測、宿主判定與對齊盒外伸量的舊寫法、命中區 `inset-0` 實測、IME guard 漏接、「邊框是 edit 態語言」舊句)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/inline-edit.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar.spec.md`
- `date-picker.spec.md`
- `field-controls.spec.md`
- `field.spec.md`
- `link-input.spec.md`
- `uiSize.spec.md`
