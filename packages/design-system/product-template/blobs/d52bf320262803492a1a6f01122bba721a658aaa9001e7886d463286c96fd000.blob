> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
# Audit Checks — 7 維的查法、嚴重度、修法

- **機器**:寫著哪支檢查已經判了。產品 repo 讀 `npm run verify:consumer` 的結果,再查「剩下」那一句;沒寫「剩下」的,機器沒報也照 grep 看一眼(機器只認得固定寫法)。沒寫機器的,自己查。
- DS repo 的探索稿沒有 `verify:consumer`,每一條都用下面的 grep 自己查。
- 命中不等於違規:先看最後一節「合法例外(documented)」。
- 只寫檔名的規格(例:`popover.spec.md`)都在 `node_modules/@qijenchen/design-system/src/` 底下,檔名不重複,用檔名找。
- 每一條寫的 P0、P1、P2 是多急;意思與處理方式住 [report-template.md](report-template.md)「Severity 分類」。

---

## Dim 1 — Token 紀律

### Check 1.1: shadcn compat alias

```
grep -nE '\b(bg-popover|text-popover-foreground|text-muted-foreground|bg-accent|text-accent-foreground|bg-destructive|bg-background|text-background|bg-card|text-card-foreground|border-input|text-primary-foreground)\b' {target}
# 清單 SSOT = node_modules/@qijenchen/design-system/src/tokens/utility-registry.json 的 shadcn_alias.block.color_alias;兩邊不一致以 registry 為準
```

**Severity**: P0。**機器**:寫入時的檢查與 `npm run governance:check`。**Fix**: 依用途查 `color.spec.md` 的用途表選語意色。

### Check 1.2: Tailwind default shadow

```
grep -nE '\bshadow-(2xs|xs|sm|md|lg|xl|2xl|inner)\b' {target}
```

**Severity**: P0。**機器**:同 1.1。**Fix**: 不照 Tailwind 尺寸換名字,依用途選(`node_modules/@qijenchen/design-system/src/tokens/elevation/elevation.spec.md`「層級」):頁面內容層 → `shadow-[var(--elevation-100)]`;浮層 → `shadow-[var(--elevation-200)]`(配 `bg-surface-raised`)。只有這兩層。

### Check 1.3: Tailwind v4 `[--foo]` shorthand

```
grep -nE '\[--[a-z][a-z0-9-]*\]' {target} | grep -v '\[&'
```

**Severity**: P0(寫了不會生效,也不報錯)。**Fix**: `[--foo]` → `[var(--foo)]`。

### Check 1.4: 硬寫 hex / rgb / hsl

```
grep -nE '#[0-9a-fA-F]{3,8}\b|rgb\(|rgba\(|hsl\(|hsla\(' {target}
```

**Severity**: P0。**機器**:寫在 class 裡的(`bg-[#hex]`)同 1.1;剩下:寫在 `style`、變數或漸層裡的。**Fix**: 改語意色(`var(--primary)`、`bg-primary` 等)。

### Check 1.5: 硬寫 px 當應用 token

```
grep -nE '(w|h|gap|p|m|text)-\[[0-9]+px\]' {target}
```

**Severity**: P1。**機器**:字級與內外距、間距同 1.1;剩下:寬與高。**Rule**: 有對應的欄位高、版面間距、圖示尺寸 token 就改用;字級改 `text-caption`、`text-body`、`text-body-lg`、`text-h3` 這類。真的只有這裡用的寬高可以留,旁邊寫一句為什麼。

---

## Dim 2 — Layout primitive 消費

grep 只找得到長得像的,是不是真的該換,看那一段是什麼內容。

### Check 2.1: icon+title+desc 垂直居中 → 應消費 Empty

```
grep -nE 'flex.*flex-col.*items-center.*text-center' {target}
```

圖示、標題、說明三層疊在中間,而且是在講「沒有資料、第一次使用、拖檔案進來、整頁打不開」這類狀態 → 該用 `Empty`。

**Severity**: P1。**Fix**: `<Empty placement="page" icon={Icon} title="..." description="..." />`(這是沒有外框的頁面區段的寫法);其他情況要不要傳 `placement`、傳哪個,照 `node_modules/@qijenchen/design-system/src/components/Empty/empty.spec.md`「垂直定位(DS 擺,消費端不寫上下 class)」那張表選,這裡不重述。原本包層的上下內距 / 置中 class 拿掉(寫入時的檢查會擋)。

### Check 2.2: row prefix+content+suffix → 應消費 item-anatomy

```
grep -nE 'flex.*items-center.*gap-2' {target}
```

左邊圖示或頭像、中間文字、右邊操作,而且是選單、清單、樹、檔案這類項目 → 該用現成的列。

**Severity**: P1。**機器**:頭像在最前面、滑過會變色的列由 `lint:imports` 判;剩下看「判斷類逐類判」的「(自組列)」。**Fix**: 用 `MenuItem`、`TreeItem`、`SidebarMenuButton`,或用 `<ItemIcon>`、`<ItemLabel>`、`<ItemSuffix>` 組。

### Check 2.3: overlay Header/Body/Footer → 應消費 overlay-surface

```
grep -nE 'border-[bt] border-divider.*px-\[var\(--layout-space-loose\)\]' {target}
```

只算寫在 Dialog、Popover、Sheet 裡的;頁面內不能關閉的有框區塊標頭不算。

**Severity**: P1。**機器**:同 1.1。**Fix**: 用 `<SurfaceHeader>`、`<SurfaceBody>`、`<SurfaceFooter>`,或 Dialog 自己的子元件。

### Check 2.4: native overflow-(auto|scroll) → 應用 ScrollArea

```
grep -nE '\boverflow-(auto|scroll|x-auto|x-scroll|y-auto|y-scroll)\b' {target} | grep -vE 'scrollbar-none|useOverflow|horizontal-overflow'
```

**Severity**: P1(不同作業系統的捲軸寬不一樣)。**Fix**: 改用 `<ScrollArea>`;刻意藏捲軸、邊緣淡出的改用 `horizontal-overflow` pattern。明文例外住 `node_modules/@qijenchen/design-system/ds-canonical/references/build-ui-canonicals.md`「overflow 使用三規則(避免跨 OS 跑版)」。

### Check 2.5: 硬寫 aspect-* → 應用 AspectRatio

```
grep -nE '\baspect-(video|square|\[[0-9/]+\])' {target}
```

**Severity**: P2。**Fix**: 圖片與影片的容器改用 `<AspectRatio ratio={n}>`。正方形按鈕用 `aspect-square` 不算。

### Check 2.6: Field wrapper 缺失

```
grep -nE '<input([[:space:]]|>|/)' {target}
```

**Severity**: P1。**機器**:`lint:imports`。**Fix**: 用 `<Input>`、`<NumberInput>`、`<DatePicker>`;有標籤時外面包 `<Field>`。

### Check 2.7: 標題列與按鈕列

```
grep -nE 'h-(12|14|\[)[^"]*items-center[^"]*border-b|flex[^"]*gap-2[^"]*justify-end' {target}
```

**Severity**: P1。**Fix**: 固定高度的標題列用 `<ChromeHeader>`;一排操作按鈕用 `action-bar` pattern。

---

## Dim 3 — 元件使用正確性

### Check 3.1: icon-only 無 aria-label

```
grep -nE '(iconOnly|ItemInlineAction)' {target}
```

**Severity**: P0。**機器**:`npm run audit:a11y` 判得到入口頁、`audit-pages.json` 列出的頁、`audit-states.json` 列出的狀態;剩下:沒列進去的頁與狀態。**Fix**: 加 `aria-label`,寫「做什麼」(「刪除付款方式」),不寫圖示的名字。

### Check 3.2: Primary Button 堆疊

```
grep -nE 'variant="primary"' {target}
```

同一個操作區兩個以上主要按鈕就是違規。

**Severity**: P1。**機器**:直接並列的由 `lint:imports` 判;剩下看「(主要動作)」。**Fix**: 留一個主要的,其他改 `tertiary`。

### Check 3.3: Dialog / Popover / Sheet 缺 title / description

```
grep -nE '<(Dialog|Popover|Sheet)Content' {target}
```

**Severity**: Dialog、Sheet 沒有標題 = P0;Popover 沒有名稱 = P1。**機器**:對話框標題由 `lint:imports` 判。**Fix**: 加 `<DialogTitle>`;畫面不想顯示標題時用 `VisuallyHidden` 包住。

### Check 3.4: 巢狀 Accordion / Tabs / Carousel

```
grep -nE '<(Accordion|Tabs|Carousel)' {target}
```

同一種元件自己包自己(兩層以上)才算。

**Severity**: P1。**Fix**: 攤平;真的有階層就用 TreeView。

### Check 3.5: 浮層裡再開一層

讀每個浮層的內容。Popover 裡放內容多的表單、又從裡面再開浮層 = 違規。浮層裡的表單控件自己開的下拉合法。對話框再開對話框也合法,DS 不限制層數(`dialog.spec.md`「疊層」);只有一種要建議改:好幾步的流程一步開一層 → 改成同一個對話框裡換步驟。

**Severity**: P1。**Fix**: 改用 Dialog 或 Sheet(`popover.spec.md`「禁止事項」)。

---

## Dim 4 — Mindset adherence

### Check 4.1: placeholder 文案

```
grep -nE '(Option [A-E]|按鈕[一二三四五]|Rule [A-E]|Variant [A-E]|Placeholder|Lorem ipsum|Foo|Bar|Test value)' {target}
```

**Severity**: P1。**機器**:`lint:imports`;剩下看「(範例內容)」。**Fix**: 換成這個產品真的會出現的內容。

### Check 4.2: TODO-未確認留白

```
grep -nE '(TODO:\s*待確認|TODO:\s*decide|FIXME|XXX)' {target}
```

**Severity**: P2。誰決定照 [report-template.md](report-template.md)「Severity 分類」;P2E 的當場做掉。

### Check 4.3: 新數值與新 pattern 沒有依據

看這次新增的間距、尺寸、字級與新的互動樣式:有沒有先查既有的(`node_modules/@qijenchen/design-system/ds-canonical/references/ui-dev-rules.md`「新增數值前必先查既有 pattern(舉一反三)」)、寫不寫得出依據。

**Severity**: P1。**Fix**: 有既有的就換過去;沒有就在旁邊寫依據。

---

## Dim 5 — 視覺幾何

### Check 5.1: 同 flex 行互動 slot box 尺寸不一

找同一個 `flex items-center gap-*` 裡放了兩個以上可互動元素的地方,比外框高。例:狀態格 16px 配刪除鈕 28px → 不一致,滑過底色會吃掉間距。

**Severity**: P0(`node_modules/@qijenchen/design-system/ds-canonical/references/ui-dev-rules.md`「同 flex 列的互動 slot 幾何鐵律」)。**Fix**: 換成同一個尺寸。

---

## Dim 6 — A11y

圖示按鈕的名稱看 Check 3.1。

### Check 6.2: 非 button 用 onClick

```
grep -nE '<(div|span)[^>]*onClick=' {target}
```

**Severity**: P0(鍵盤按不到、讀屏不知道能按)。**機器**:`lint:imports`。**Fix**: 改用 `<Button variant="text">`;整列可點用 `MenuItem` 家族。

### Check 6.3: color 作唯一 state signal

**Severity**: P1(WCAG 1.4.1)。**機器**:固定寫法的色點由 `lint:imports` 判;剩下看「(只有顏色)」。**Fix**: 顏色旁邊加字或圖示。

### Check 6.4: 自己做的對話框

**Severity**: P0。**機器**:`lint:imports`。**Fix**: 用 `<Dialog>`,焦點與 Esc 由元件處理。按下去實際對不對,由 `/ux-audit` 走一遍。

---

## 判斷類逐類判(產品端結束前收據的稽核範圍;2026-12-19 BL-714 (a))

產品端改到畫面檔(`apps/**` 與 `governance/shared-workspaces.json` 已登記共用層中的 tsx / css)時,出貨的 the installed immutable governance checker 在結束前(Stop)要一份綁這次改動的收據
(`governance/product-ui-audit/receipt.json`:`fingerprint` = hook 訊息給的那一串、`report` = 本次報告的路徑;報告逐一寫出完整的專案相對路徑，不能只提到同名前綴的其他檔案)。
下面這幾類看文字判不出(合法 token / 合法元件用在錯的情境),只有這份稽核判得出 —— 每次都逐類看過,報告每類寫「無」或 finding;
報告裡的類別名照第一欄原樣寫。英文代號是失敗登記冊(`failure-class-registry.json` 的 `classes[].id`)裡的類別;括號裡的中文名在登記冊沒有代號,只在這張表用。判準只住右欄的規格,這裡不重寫。

**先逐個元件對規格,再看下面的表。** 少做一步、報告少一列,就是還沒查完。

1. 這次改到的檔 `import` 了哪些 DS 元件、pattern 與 hook,就逐個打開規格。
2. 讀「禁止事項」「A11y 預設」、有傳的每個參數那一列、寫「何時開」「何時用」的參數(該傳沒傳也算)。
3. 用 `grep -nE '產品|消費端|呼叫端|使用端|consumer|<用到的子元件名>' <規格檔>` 列出寫給產品的句子與點名子元件(例 `SidebarFooter`)的句子,每一句對到一行程式。句裡寫的每個值(字級、間距、尺寸)都要在那裡找得到;只對到一半就是 finding。
4. 同一個元素找到一個錯,把它其餘的參數也對完再走(例:圖示錯了的那顆鈕,`variant`、`size` 也要對)。
5. 沒有 `import`、但畫面上有的,也打開規格對:
   - 一排操作:`action-bar.spec.md`。
   - 標頭與側欄頂端的品牌圖:`header-canonical.spec.md`。
   - 寫在一般元素上的 `data-layout-*`:`layoutSpace.spec.md`「規則 4」,逐處寫出它的值。
   - 四邊寫同一個值的包層:`layoutSpace.spec.md`「③ 貼邊的是什麼」,逐處寫出每一邊接的是誰、該是哪一級。
6. 報告照 [report-template.md](report-template.md)「逐個元件對規格」:一個元件寫一列,第 5 步的每一種也各寫一列。

下面的表再補跨元件、要看情境的。

| 類別 | 看什麼 | 規格(判準正本) |
|---|---|---|
| (元件選擇) | 依本次改動的任務、選取結果與後續操作，核對元件及最接近替代項。先看選的或顯示的是什麼（人、日期、檔案、金額…），DS 有專門的元件就先跟那一個比。引用已存在的 story 只證明找到範例。 | 對應元件規格的「何時用」「何時不用」「禁止事項」與同版 Storybook |
| `handcraft-header-tabs` | 頁內手刻標頭 + TabsList,沒走標頭的 tabsSlot | `header-canonical.spec.md`「tabsSlot 連動」 |
| `spacing-tier-semantic` | 合法的 layout-space token 選錯親疏級(含工具列間距);兩塊之間已經畫了線或卡邊時,線的每一側只留一份間距;四邊寫同一個值的包層,逐邊看接的是誰(例:標頭底下的提示框,上面和左右不是同一級) | `layoutSpace.spec.md`「親疏 3 級」「規則 3:元素間 gap」 |
| `field-width-misuse` | Field 家族該 hug 卻 fill(或反過來) | `field-controls.spec.md`「寬度軸(width: fill / hug)」 |
| `avatar-anatomy-misuse` | 列裡的頭像沒走 ItemAvatar / PersonValue(固定寫法另由 the installed immutable governance checker r3 擋);代表別人的頭像沒接名片,或同一頁有的接、有的沒接 | `item-anatomy.spec.md`「Avatar 尺寸選擇」「Prefix 垂直對齊」、`avatar.spec.md`「Avatar HoverCard 原則(DS-wide canonical,必遵守)」 |
| `datatable-density-structure` | DataTable 密度(size)、tree 佔位、inline-create idle 沒消費 | `data-table.spec.md`「一、Table Size」「Inline create row」 |
| `always-edit-cell` | 表格格子在顯示態就渲染編輯控件 | `data-table.spec.md`「九之二、Cell action primitive 分類」 |
| `color-semantic-misuse` | 先說明動作後果或狀態，再核對選取色、`bg-muted`、危險動作及元件狀態色。徽章的級別照「錯過會怎樣」選，不照顏色好不好看。 | `color.spec.md` 及本次元件的狀態和 variant 規格；徽章看 `badge.spec.md`「具體場景對照（從 low 起跳順序）」 |
| `toast-usage-misuse` | Toast 用錯場合(使用者自己能處理的錯誤用 Toast 擋、找不到時跳通知),或沒放在視窗角落 | `alert.spec.md`「與 Toast / Notice 的分界」(判準表)+ `toast.spec.md`「何時用」「何時不用」「落點(以整個視窗為準,不避讓)」 |
| (字級層級) | 合法字級 token 用錯層級(頁面標題用 text-body、內文用 text-h3) | `typography.spec.md`「同尺寸但不同角色的選法」與 Token 表 |
| (主要動作) | 手刻標題列、包裝元件、條件或動態 variant 讓同一個操作區同時出現兩個主要動作(DS 頁尾、批次動作列、標題列直接並列的由 lint:imports 擋) | `button.spec.md`「Variant — 視覺強調等級」 |
| (浮層密度) | 包裝元件、props 轉傳或執行期算出的 `data-density` 把整個浮層鎖成一種密度(直接寫固定值的由 lint:imports 擋) | `density.spec.md`「Canonical 情境 1」 |
| (截字) | 手刻標題列、自組列與沒走欄位輔助函式的格子,文字被截斷時滑過能不能讀到全文;長內容會不會把同一列的按鈕擠出去(名字直接寫 `whitespace-nowrap` 又沒讓它縮的由 lint:imports 擋) | `tooltip.spec.md`「何時用」截斷文字那一條、`data-table.spec.md`「十一、Cell 單行截斷原則」、`action-bar.spec.md`「搜尋框 / 標題」 |
| (載入中) | 表格第一次載入只放一個轉圈或在外層自畫骨架(載入完版面會跳;跟 `<DataTable>` 寫在同一段條件裡的由 lint:imports 擋,轉圈自己一個元件、一個路由的由這裡看),或已經有資料時重新載入把舊的列清掉 | `data-table.spec.md`「十三、狀態處理職責邊界」、`skeleton.spec.md`「Skeleton vs CircularProgress」 |
| (日期格式) | 外部回呼、動態選項或跨檔組出的日期文字,檢視時跟編輯時是不是同一種寫法;起訖兩個日期自己用字接起來的,跟元件的檢視寫法比 | `inline-edit.spec.md`「互動模型」、`date-picker.spec.md`「格式化」「區間檢視合併(formatRange)」 |
| (圖示尺寸) | 產品自組的列與執行期算出的圖示尺寸,有沒有跟著列的大小走;寫死的數字是不是 DS 有的尺寸(15、18 這種夾在中間的不是;產品自己畫的圖示用 24 可以) | `item-anatomy.spec.md`「asChild pattern 的責任」、`uiSize.spec.md`「Icon 尺寸 Tier」 |
| (只有顏色) | 狀態只靠顏色分:顏色來自變數、style 或包裝元件的點與底色,旁邊有沒有字(固定寫法的色點由 lint:imports 擋) | `badge.spec.md`「禁止事項」、`avatar.spec.md` 狀態點的形狀 |
| (自組列) | 自己拼的「頭像+名字+操作」列,包括點了才換底色、頭像不在最前面的(滑過變色、頭像在最前面的由 lint:imports 擋) | `item-anatomy.spec.md`「第一層(設計)」與列尾移除 |
| (改到 DS 裡面) | 選擇器選到 DS 元件自己畫的元素(`.orders [role=columnheader]`、`<Avatar className="[&>div]:…">`):有參數就改用參數,沒有參數就寫一句理由(看得出來的由檢查擋)。這裡看檢查認不出的:從外面用標籤名選(`.card td`)、執行時用程式改樣式 | `token-system.spec.md`「產品可以改到 DS 元件的哪裡」 |
| (範例內容) | 範例有沒有用真的業務內容;範例檔裡兩個以上的 `Option A` 一類佔位字,寫在標籤裡、`label` / `title` 這類欄位或字串清單裡的由 lint:imports 擋;用樣板字串一次產生好幾個、從別檔匯入、換了名字的佔位(測試一、範例資料)由這裡看 | 七條工作原則第 4 條:用真的業務情境 |
| (操作之後) | 每個會改資料的動作:成功之後選取、輸入、焦點各變成什麼,失敗時留著什麼讓人重試。同一頁的每個動作都要照規格,不是只有其中一個。錯的樣子:刪除後會收掉選取,旁邊的另一個動作不會 | `bulk-action-bar.spec.md`「批次操作進行中(loading / 防重複提交 / 選取保留)」及觸發這個動作的元件規格 |
| (讀屏念的整句) | 把元件自己會加的字和產品傳的字接起來念一遍,動作和對象各只出現一次。會自己變的數字與狀態,同一次操作只讓一處出聲。錯的樣子:「刪除 刪除附件」、篩選一次好幾個數字輪流念 | 該元件規格的參數表與「A11y 預設」;數字看 `badge.spec.md`「數字變了會自動播報」 |
| (版面門檻) | DS 元件自己會看空間決定的事(並排、收合、收進「⋯」),產品有沒有又用固定的視窗寬判一次。錯的樣子:用一個像素數決定側欄或面板一開始開不開 | `app-shell.spec.md`「3. 誰並排 —— 放得下就並排,沒有任何固定門檻」及該元件規格 |
| (檔位跟著內容) | 有大小檔位的元件,同一頁裡照內容最多的那一種情況選:把每個條件都成立時會出現的字、警告、欄位數出來,報告寫出數字。錯的樣子:檔位照平常的兩句話選,某個條件下多出一段就放不下。對話框切到另一頁時各頁選各的寬,不算錯 | `dialog.spec.md`「寬度檔位」及該元件規格的尺寸段 |
| (數值寫法) | 同一個金額、數量、百分比,在表格、清單、詳情與錯誤句裡是不是同一支函式產出。錯的樣子:表格用欄位型別,別處自己接貨幣符號 | `number-input.spec.md`「View」「DataTable 整合」(公開函式 `formatNumber`) |
| (外觀由誰畫) | 底色只由一層鋪:把改到的 `bg-*` 逐個往外找到鋪底的那一層(常在另一個檔),外層鋪過同一塊就拿掉裡面的;直接坐在頁面底色上的標頭才自己鋪。蓋在捲動內容上的列要跟頁面同色,不能透。圓角照這一塊是頁面內容還是浮層外殼選,不照大小。錯的樣子:頁面外層鋪了 `bg-surface`,標頭又鋪一次,深色下亮一截;頁面裡的卡片用了浮層外殼那一檔 | `header-canonical.spec.md`「6. Background ownership(2026-05-20 codify per user directive,SSOT)」、`radius.spec.md`「四檔(唯一住處;機器讀這張表)」 |
| (沒有資料的說法) | 第一次用、搜尋沒中、篩選沒中、讀取失敗各說各的;搜尋沒中要寫出搜的是什麼字,讀屏也聽得到。錯的樣子:只寫「沒有結果」 | `empty.spec.md`「A11y 預設」 |
| (表單送出) | 送出鈕什麼時候停用、錯誤什麼時候出現(只看一格的、跨欄位的、要問伺服器的各不同),有沒有交給 `useFormValidation`。錯的樣子:在按鈕上自己寫停用條件 | `form-validation.spec.md`「Submit Button 狀態」「驗證時機(Blur Validation)」 |
| (抄進來的程式) | 從別處抄來、檔頭沒寫授權的程式碼,要問出處(檔頭寫 GPL 的由 lint:imports 擋) | 只收不要求公開原始碼的授權(MIT、Apache、BSD 等) |

- 同一種操作出現在好幾頁,只判一次。
- 兩種做法都說得通時,不另外開一份文件,就在這次的報告裡寫:實際情境、規格怎麼說、哪個條件變了就該換做法。
- `lint:imports` 印出動效提示(`motion-review`)、或這次改到會蓋住別的東西的層時,實際打開、關閉、再操作一次,並在系統開了「減少動態效果」時再走一遍,確認焦點與點擊都到得了目標。
- 讀程式就對得上規格哪一句的,直接列成 finding。「待確認」只給兩種:要跑起來才知道的,和兩句規格互相衝突的(兩句都寫出來)。
- 整塊該換掉的,裡面對不上的細節照樣各列一條,寫「照 F3 改就一起消失」。
- 寫「不算違規」要指出是哪一句規格允許;指不出來就是 finding。規格或範例查得到,不代表這個畫面就是對的。
- 「現在的字短」「假資料不會遇到」不是放過的理由:規格要求的寫法沒寫就是 finding,照接上真資料以後會發生的樣子判。

## 合法例外(documented)

以下命中不是違規:

- **Avatar 的顏色用對照表、不用 cva**:`node_modules/@qijenchen/design-system/ds-canonical/references/cva-patterns.md`「當前系統 documented 例外」。值本身是 token,沒有 `#fff` 的例外。
- **設計規格頁的標註外框**(`.anatomy.stories.tsx` 裡的 `bg: 'rgba(...)'`):給讀規格的人看的標註,不是產品畫面。
- **評分的黃星**(`bg-warning`):`rating.spec.md`「為什麼用 `--warning`（黃色）而不用 `--primary`」。
- **正方形圖示按鈕**(`aspect-square w-X`):`uiSize.spec.md`「Icon-only 元件的 padding canonical(2026-04-25 重訂)」。

不在這四條、規格也沒寫的,就是違規。
