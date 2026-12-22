> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
# Audit Checks — 7 維度 grep pattern + rule

每個維度的具體 check。AI Phase 1 parallel 執行時依此 grep + rule 判斷。

---

## Dim 1 — Token 紀律

### Check 1.1: shadcn compat alias

```
grep -nE '\b(bg-popover|text-popover-foreground|text-muted-foreground|bg-accent|text-accent-foreground|bg-destructive|bg-background|text-background|bg-card|text-card-foreground|border-input|text-primary-foreground)\b' {target}
# 清單 SSOT = node_modules/@qijenchen/design-system/src/tokens/utility-registry.json 的 shadcn_alias.block.color_alias;兩邊不一致以 registry 為準
```

**Severity**: P0。**Fix**: 對映見 token 防線 the installed immutable governance checker + the installed immutable governance checker。

### Check 1.2: Tailwind default shadow

```
grep -nE '\bshadow-(2xs|xs|sm|md|lg|xl|2xl|inner)\b' {target}
```

**Severity**: P0。**Fix**: 不照 Tailwind 尺寸換名字,依用途選(`tokens/elevation/elevation.spec.md`「層級」):頁面內容層 → `shadow-[var(--elevation-100)]`;浮層 → `shadow-[var(--elevation-200)]`(配 `bg-surface-raised`)。只有這兩層。

### Check 1.3: Tailwind v4 `[--foo]` shorthand

```
grep -nE '\[--[a-z][a-z0-9-]*\]' {target} | grep -v '\[&'
```

**Severity**: P0(silent fail)。**Fix**: `[--foo]` → `[var(--foo)]`。

### Check 1.4: 硬寫 hex / rgb / hsl

```
grep -nE '#[0-9a-fA-F]{3,8}\b|rgb\(|rgba\(|hsl\(|hsla\(' {target}
```

**Severity**: P0。**Exception**:anatomy inspector chrome 顏色 highlight(`bg: 'rgba(...)'` in `.anatomy.stories.tsx`)。**Fix**: 改 semantic token(`var(--primary)` / `bg-primary` 等)。

### Check 1.5: 硬寫 px 當應用 token

```
grep -nE 'w-\[[0-9]+px\]|h-\[[0-9]+px\]|text-\[[0-9]+px\]|gap-\[[0-9]+px\]|p-\[[0-9]+px\]' {target}
```

**Severity**: P1(需 case-by-case 判斷)。**Rule**: 若有對應 field-height / layout-space / icon-size token,應改 token;若是 genuinely unique 尺寸則保留 + spec 解釋。

---

## Dim 2 — Layout primitive 消費

### Check 2.1: icon+title+desc 垂直居中 → 應消費 Empty

```
# grep for potential misuse patterns
grep -nE 'flex.*flex-col.*items-center.*text-center' {target}
```

對每 hit,檢查是否有:
- LucideIcon 置頂 + title + desc(3-layer vertical stack)
- 且 parent 是**空狀態 / 空目錄 / 無資料 / 拖放區 / 首次引導**等語境

**Severity**: P1。**Fix**: `<Empty placement="page" icon={Icon} title="..." description="..." />`(這是沒有外框的頁面區段的寫法);其他情況要不要傳 `placement`、傳哪個,照 `components/Empty/empty.spec.md`「垂直定位(DS 擺,消費端不寫上下 class)」那張表選,這裡不重述。原本包層的上下內距 / 置中 class 拿掉(C.8 會擋)。

### Check 2.2: row prefix+content+suffix → 應消費 item-anatomy

```
grep -nE 'flex.*items-center.*gap-2' {target}
```

對每 hit,檢查是否是:
- 單列 row with icon/avatar 左 + content 中 + action 右
- 且是 menu / list / tree / file 類項目

**Severity**: P1。**Fix**: 消費 `MenuItem` / `TreeItem` / `SidebarMenuButton` 等既有 row primitive(或組合 item-anatomy 的 slot components `<ItemIcon>` / `<ItemLabel>` / `<ItemSuffix>` 等)。

### Check 2.3: overlay Header/Body/Footer → 應消費 overlay-surface

```
grep -nE 'border-b border-divider.*px-\[var\(--layout-space-loose\)\]' {target}
grep -nE 'border-t border-divider.*px-\[var\(--layout-space-loose\)\]' {target}
```

若在 Dialog / Popover / Sheet / Drawer consumer 重複寫這個 pattern → flag。

**Severity**: P1。**Fix**: 用 `<SurfaceHeader>` / `<SurfaceBody>` / `<SurfaceFooter>` 或 Dialog 的 sub-components。

### Check 2.4: native overflow-(auto|scroll) → 應用 ScrollArea

```
grep -nE '\boverflow-(auto|scroll|x-auto|x-scroll|y-auto|y-scroll)\b' {target} | grep -vE 'scrollbar-none|useOverflow|horizontal-overflow'
```

**Severity**: P1(跨 OS drift)。**Fix**: 改用 `<ScrollArea>`;若是刻意隱藏 + fade-mask 改用 `horizontal-overflow` pattern。

### Check 2.5: 硬寫 aspect-* → 應用 AspectRatio

```
grep -nE '\baspect-(video|square|\[[0-9/]+\])' {target}
```

**Exception**: icon-only Button 以 `aspect-square w-X` 形成正方形 hit area(如 Sidebar trigger)屬幾何 layout 不是 media container,保留。

**Severity**: P2(主要影響:未來 ratio 變化時漂移)。**Fix**: media/image container 改用 `<AspectRatio ratio={n}>`。

### Check 2.6: Field wrapper 缺失

```
grep -nE '<input([[:space:]]|>|/)' {target} | grep -v 'ref='   # ERE 不支援 lookahead,改兩段
```

裸 `<input>` 未包 Field / fieldWrapperStyles → flag。

**Severity**: P1。**Fix**: 包 Field 或消費 Input 元件。

---

## Dim 3 — 元件使用正確性

### Check 3.1: icon-only 無 aria-label

```
grep -nE '(iconOnly|startIcon|ItemInlineAction)' {target}
```

每 hit 檢查同行或附近有 `aria-label=` / `label=`。

**Severity**: P0(a11y 必要)。**Fix**: 加 `aria-label="..."`。

### Check 3.2: Primary Button 堆疊

```
grep -nE 'variant="primary"' {target}
```

若同一 parent 出現多個 primary Button → flag(每 row 應只一個 primary action)。

**Severity**: P1。**Fix**: 次要 action 改 tertiary / secondary。

### Check 3.3: Dialog / Popover / Sheet 缺 title / description

```
grep -nE '<DialogContent>|<PopoverContent>|<SheetContent>' {target}
```

每 hit 追蹤 children 是否含 DialogTitle / DialogDescription。

**Severity**: P0(Dialog a11y 必要)/ P1(Popover, 可選但建議)。**Fix**: 加 Title / Description(Radix 已提供)。

### Check 3.4: 巢狀 Accordion / Tabs / Carousel

```
grep -nE '<(Accordion|Tabs|Carousel)' {target}
```

檢查是否有同名元件巢狀(兩層以上)。

**Severity**: P1(UX 使用者迷失)。**Fix**: flatten 結構或改用 TreeView。

---

## Dim 4 — Mindset adherence

### Check 4.1: placeholder 文案(mindset #4 違反)

```
grep -nE '(Option [A-E]|按鈕[一二三四五]|Rule [A-E]|Variant [A-E]|Placeholder|Lorem ipsum|Foo|Bar|Test value)' {target}
```

**Severity**: P1(違反 Mindset #4 「真實業務場景」)。**Fix**: 改真實 SaaS 場景(Jira / Stripe / Notion / Linear / Figma)。

### Check 4.2: TODO-未確認留白(mindset #5 違反)

```
grep -nE '(TODO:\s*待確認|TODO:\s*decide|FIXME|XXX)' {target}
```

**Severity**:先依 authority classifier 分流。工程 debt、測試缺口、既有 SSOT 落地或可由
repo evidence 唯一推導的留白 = P2E，自主修復／移除並驗證；只有 TODO 真正代表未決的
產品／UI／UX SSOT 選擇，且 evidence 收斂後仍有取捨，才是 P2H 並 surface exact target。
不得把所有 TODO/FIXME/XXX 一律當 user decision。

### Check 4.3: cva defaultVariants 三方漂移(mindset #3)

**適用情境**: 若 consumer 在 app 層 override cva 的 defaultVariants(罕見但發生過),檢查是否同步 spec / docblock / anatomy。

---

## Dim 5 — 視覺幾何

### Check 5.1: 同 flex 行互動 slot box 尺寸不一

**手動 review pattern**: 找 `flex items-center gap-*` 包含多個 interactive element(Button / ItemInlineActionButton / Link),確認他們的 box 尺寸一致。

例: FileItem `status slot(16px)` + `delete Button sm(28px)` = 不一致 → hover-bg 吃 gap。

**Severity**: P0(世界級 DS 鐵律違反,違反 `node_modules/@qijenchen/design-system/ds-canonical/references/ui-dev-rules.md`「同 flex 列的互動 slot 幾何鐵律」)。

### Check 5.2: 自造 typography tier

```
grep -nE 'text-\[[0-9]+px\]' {target}
```

用 `text-[13px]` 等自造尺寸 → flag。

**Severity**: P1。**Fix**: 改用 DS typography utility(text-caption / text-body / text-body-lg / h1 / h2 等)。

---

## Dim 6 — A11y

### Check 6.1: icon-only 無 aria-label(已含 Check 3.1)

### Check 6.2: 非 button 用 onClick

```
grep -nE '<(div|span)[^>]*onClick=' {target}
```

非 `<button>` 元素綁 onClick → flag(缺 keyboard / screen reader)。

**Severity**: P0。**Fix**: 改 `<button>` 或加 `role="button" tabIndex={0} onKeyDown={...}`。

### Check 6.3: color 作唯一 state signal

**手動 review**: 只用紅色 / 綠色 傳 error / success 無 icon 或 label → 色盲不可辨。

**Severity**: P1(WCAG 1.4.1 違反)。**Fix**: 色 + icon 雙通道(CheckCircle / XCircle 等)。

### Check 6.4: keyboard 陷阱

**手動 review**: Modal 內 focus 能 loop(tab 出去要能回來);esc 能關;Arrow keys 導航 list。

**Severity**: P0 若為 Modal / Dialog。**Fix**: 用 Radix primitives(已內建 focus trap)。

---

## 判斷類逐類判(產品端結束前收據的稽核範圍;2026-12-19 BL-714 (a))

產品端改到畫面檔(`apps/**` 與 `governance/shared-workspaces.json` 已登記共用層中的 tsx / css)時,出貨的 the installed immutable governance checker 在結束前(Stop)要一份綁這次改動的收據
(`governance/product-ui-audit/receipt.json`:`fingerprint` = hook 訊息給的那一串、`report` = 本次報告的路徑;報告逐一寫出完整的專案相對路徑，不能只提到同名前綴的其他檔案)。
下面這幾類看文字判不出(合法 token / 合法元件用在錯的情境),只有這份稽核判得出 —— 每次都逐類看過,報告每類寫「無」或 finding;
類別名與 `failure-class-registry.json` 的 `classes[].id` 相同,判準只住右欄的規格,這裡不重寫:

| 類別 | 看什麼 | 規格(判準正本) |
|---|---|---|
| (元件選擇) | 依本次改動的任務、選取結果與後續操作，核對元件及最接近替代項。引用已存在的 story 只證明找到範例。 | 對應元件規格的「何時用」「何時不用」「禁止事項」與同版 Storybook |
| `handcraft-header-tabs` | 頁內手刻標頭 + TabsList,沒走標頭的 tabsSlot | `header-canonical.spec.md`「tabsSlot 連動」 |
| `spacing-tier-semantic` | 合法的 layout-space token 選錯親疏級(含工具列間距) | `layoutSpace.spec.md`「親疏 3 級」「規則 3:元素間 gap」 |
| `field-width-misuse` | Field 家族該 hug 卻 fill(或反過來) | `field-controls.spec.md`「寬度軸(width: fill / hug)」 |
| `avatar-anatomy-misuse` | 列裡的頭像沒走 ItemAvatar / PersonValue(固定寫法另由 the installed immutable governance checker r3 擋) | `item-anatomy.spec.md`「Avatar 尺寸選擇」「Prefix 垂直對齊」 |
| `datatable-density-structure` | DataTable 密度(size)、tree 佔位、inline-create idle 沒消費 | `data-table.spec.md`「一、Table Size」「Inline create row」 |
| `always-edit-cell` | 表格格子在顯示態就渲染編輯控件 | `data-table.spec.md`「九之二、Cell action primitive 分類」 |
| `color-semantic-misuse` | 先說明動作後果或狀態，再核對選取色、`bg-muted`、危險動作及元件狀態色。 | `color.spec.md` 及本次元件的狀態和 variant 規格 |
| `toast-usage-misuse` | Toast 用錯場合(使用者自己能處理的錯誤用 Toast 擋、找不到時跳通知) | `toast.spec.md`「何時用」「何時不用」 |
| (字級層級) | 合法字級 token 用錯層級(頁面標題用 text-body、內文用 text-h3) | `typography.spec.md`「同尺寸但不同角色的選法」與 Token 表 |
| (主要動作) | 手刻標題列、包裝元件、條件或動態 variant 讓同一個操作區同時出現兩個主要動作(DS 頁尾、批次動作列、標題列直接並列的由 lint:imports 擋) | `button.spec.md`「Variant — 視覺強調等級」 |
| (浮層密度) | 包裝元件、props 轉傳或執行期算出的 `data-density` 把整個浮層鎖成一種密度(直接寫固定值的由 lint:imports 擋) | `density.spec.md`「Canonical 情境 1」 |
| (截字) | 手刻標題列、自組列與沒走欄位輔助函式的格子,文字被截斷時滑過能不能讀到全文;長內容會不會把同一列的按鈕擠出去(名字直接寫 `whitespace-nowrap` 又沒讓它縮的由 lint:imports 擋) | `tooltip.spec.md`「何時用」截斷文字那一條、`data-table.spec.md`「十一、Cell 單行截斷原則」、`action-bar.spec.md`「搜尋框 / 標題」 |
| (載入中) | 表格第一次載入只放一個轉圈或在外層自畫骨架(載入完版面會跳;跟 `<DataTable>` 寫在同一段條件裡的由 lint:imports 擋,轉圈自己一個元件、一個路由的由這裡看),或已經有資料時重新載入把舊的列清掉 | `data-table.spec.md`「十三、狀態處理職責邊界」、`skeleton.spec.md`「Skeleton vs CircularProgress」 |
| (日期格式) | 外部回呼、動態選項或跨檔組出的日期文字,檢視時跟編輯時是不是同一種寫法 | `inline-edit.spec.md`「互動模型」、`date-picker.spec.md`「格式化」 |
| (圖示尺寸) | 產品自組的列與執行期算出的圖示尺寸,有沒有跟著列的大小走;寫死的數字是不是 DS 有的尺寸(15、18 這種夾在中間的不是) | `item-anatomy.spec.md`「asChild pattern 的責任」、`uiSize.spec.md`「Icon 尺寸 Tier」 |
| (只有顏色) | 狀態只靠顏色分:顏色來自變數、style 或包裝元件的點與底色,旁邊有沒有字(固定寫法的色點由 lint:imports 擋) | `badge.spec.md`「禁止事項」、`avatar.spec.md` 狀態點的形狀 |
| (自組列) | 自己拼的「頭像+名字+操作」列,包括點了才換底色、頭像不在最前面的(滑過變色、頭像在最前面的由 lint:imports 擋) | `item-anatomy.spec.md`「第一層(設計)」與列尾移除 |
| (改到 DS 裡面) | 選擇器選到 DS 元件自己畫的元素(`.orders [role=columnheader]`、`<Avatar className="[&>div]:…">`):有參數就改用參數,沒有參數就寫一句理由(看得出來的由檢查擋)。這裡看檢查認不出的:從外面用標籤名選(`.card td`)、執行時用程式改樣式 | `token-system.spec.md`「產品可以改到 DS 元件的哪裡」 |
| (範例內容) | 範例有沒有用真的業務內容;範例檔裡兩個以上的 `Option A` 一類佔位字,寫在標籤裡、`label` / `title` 這類欄位或字串清單裡的由 lint:imports 擋;用樣板字串一次產生好幾個、從別檔匯入、換了名字的佔位(測試一、範例資料)由這裡看 | 七條工作原則第 4 條:用真的業務情境 |
| (抄進來的程式) | 從別處抄來、檔頭沒寫授權的程式碼,要問出處(檔頭寫 GPL 的由 lint:imports 擋) | 只收不要求公開原始碼的授權(MIT、Apache、BSD 等) |

同一種操作只判一次。對有歧義的選擇，沿用本次報告，寫出實際情境、規格定位，以及改變哪個條件就該換做法。遇到覆蓋或動效提示，重播開啟、關閉、再次操作與減少動態效果偏好，確認焦點和點擊都能到達目標。缺實測或規格衝突時列待確認，不以引用存在推定畫面正確。

## 合法例外(documented)

以下 hit 不是 bug,由既有 spec / shared governance 記錄為合理例外:

- **Avatar color variants 用 object map**(非 cva): cva 適用範圍例外(inline style prop 驅動),per `node_modules/@qijenchen/design-system/ds-canonical/references/cva-patterns.md`「當前系統 documented 例外」。值本身已是 token(`var(--inverse-fg)` 等),不再有 `#fff` 例外。
- **Anatomy inspector chrome**(`bg: 'rgba(...)'` in `.anatomy.stories.tsx`): dev-tool highlight 非 consumer UI token。
- **Rating yellow stars**(`bg-warning` 黃星): 世界級 convention(Amazon / Google / Yelp 皆黃),`rating.spec.md`「為什麼用 `--warning`（黃色）而不用 `--primary`」明文 documented exception。
- **uiSize icon-only button**(`aspect-square w-X`): 幾何性 square,非 media container,per `uiSize.spec.md`「Icon-only 元件的 padding canonical(2026-04-25 重訂)」idiom `aspect-square + p-0`(padding-formula / calc 派是禁用反例)。

遇到 hit 時檢查是否屬上述 documented exception,若是則不 flag,否則 flag。
