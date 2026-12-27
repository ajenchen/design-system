---
component: BulkActionBar
family: composite
variants: {}
sizes: {}
traits:
  - hasActions
benchmark:
  - Polaris BulkActions: github.com/Shopify/polaris/tree/main/polaris-react/src/components/BulkActions
  - Polaris IndexTable (bulk selection): github.com/Shopify/polaris/tree/main/polaris-react/src/components/IndexTable
  - Carbon DataTable (batch actions): github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/DataTable
---


# BulkActionBar 設計原則

## 定位

選了項目(表格的列、清單的項目)才出現的批次操作列,上面的動作只作用在選到的那些。**沒有選取就不存在**:什麼時候出現、什麼時候消失,判準只有一句,住「結構」的「出現條件」。

**Layout Family**:非 1-4 family — composite / multi-section(自 own layout:clear 區 + count 區 + batch actions 區;**不含** page-level primary / 擴選提示列,見下方同名段)。

---

## 何時用

- DataTable / list / Combobox(multi)/ TreeView 的 batch operation
- 多項 item 選取後需要對全部執行同一操作(Delete / Archive / Move / Tag / Assign / Export 等)
- 提供「批次 → 個別」的 dataset 全選 escape hatch(對 large dataset 提供「點此選取全部 M 個」)

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 對單一 item 操作 | Inline Action(item-anatomy)| 單項操作不該升 batch toolbar |
| 整頁或整張表單的主要動作(儲存 / 送出)| 一般 `Button`,放哪照 `../Dialog/dialog.spec.md`「Footer 按鈕」 | 跟選了哪幾列無關 |
| 永遠顯示的 toolbar(filter / sort / search)| Action Bar pattern + Toolbar | 不依賴 selection,沒「批次」語意 |
| 系統 notification | Toast / Alert(怎麼選 → `../Alert/alert.spec.md`「與 Toast / Notice 的分界」) | 通知 ≠ batch action |

---

## 近親元件分界

| 元件 | 觸發 | 視覺權重 |
|---|---|---|
| **BulkActionBar** | 有選取時(完整條件見「結構」的「出現條件」) | 高(selection 期間浮現)|
| **Action Bar pattern** | 永遠 | 中(常駐 chrome) |
| **Toolbar**(action-bar 變體)| 永遠 | 中 |
| **Toast / Alert** | 系統訊息 | 低-中 |

判斷:**「沒選取就消失嗎?」** 是 → BulkActionBar;否 → Action Bar / Toolbar;只是要告訴使用者一件事 → Toast / Alert。

## 常見誤解

| 誤解 | 正解 |
|------|------|
| 「BulkActionBar 可替代 toolbar」 | 否——是另外加上去的一列,原本的 toolbar 照留(見「Placement」) |
| 「批次主操作用 primary」 | 否——一律 tertiary(primary 留給 dialog 確認最終 action,見「禁止事項」) |
| 「selection 為 0 顯示空 bar 佔位」 | 否——回 null 完全不佔 layout(見「結構」) |

---

## 結構

```
┌────────────────────────────────────────────────────────────────────┐
│ [✕] [已選 {N} 項] │ [Action 1] [Action 2]                         │
│  ↑ clear  ↑ count        ↑ batch actions(consumer;放不下收進 ⋯)   │
└────────────────────────────────────────────────────────────────────┘
```

- 全 md Buttons(`same-row consistency`,close X 同 size;rationale 見下方「Size canonical」)
- `gap-2`(8px)+ `<ButtonDivider />`(自帶 mx-1 = 12px 視覺距離)
- `px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]`
- 自然高度:標準密度 57、寬鬆密度 69 = md 按鈕 32 / 36 + 上下內距 12 / 16 各兩份 + 恆在的上框線 1px。不含框線的 56 / 68 與 SurfaceFooter、DataTable 工具列相同
- **出現條件**:`selection.length > 0`,或 `totalSelected > 0`(反向選取時看得到的列可能全被排除、但整個資料集仍有選取)。兩個都不成立 → 回 null、完全不佔版面;直接出現、直接消失,沒有淡入淡出。需要固定高度的版面由產品自己留位
- **寬度邊界**:放不下時,`actions` 裡的 `<Button>` 從最後一顆起收進末端「⋯」(2026-12-22 BL-633);全部放得下時一顆都不收、沒有「⋯」,畫面與沒有收合時一模一樣。單行、不折行。本列就是一條 `<Toolbar size="md">`(`../../patterns/action-bar/toolbar.tsx`):收合順序、「⋯」圖示與選單、量法都照 `../../patterns/action-bar/action-bar.spec.md` 第六、七節,這裡不另訂。寬由外層給(放在 block 或直排 flex 裡);清除鈕與「已選 N 項」永遠不收。選取途中「已選 N 項」變長、動作增減,都會重新收合
  - **不用改寫法**:直接給 `<Button>`(可包 Fragment)就會收,選單項的圖示、字、角標、停用與停用原因照那顆按鈕;按選單項 = 按那顆按鈕,`onClick` 照樣執行。重要的動作放前面(最後收)。
  - **檔案列的列尾同一套**:`FileItem` 的 `actions` 用同一份判斷與選單項(`../../patterns/action-bar/_plain-actions.tsx`),什麼時候算放不下見 `../FileItem/file-item.spec.md`「Actions（suffix,row dedicated region canonical）」。
  - **要自己決定先後**:用 `<ToolbarItem priority menuItem>` 包那一顆(0 以上都比沒包的晚收)。
  - **推不出選單項的不收、照原樣畫**:包了一層的自訂元件、會開選單的按鈕、切換鈕(`pressed`)、`asChild` 連結 → 要收就用 `<ToolbarItem>` 給 `menuItem`。
  - 閘:`scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs`(390 / 768 / 1280 × 4 / 6 顆;同一次掛載裡計數變長、多一顆動作)。修前 390 寬、4–6 顆時有 2–4 顆按不到。

### Slot

- **`actions`**:產品給 **md** 的 `<Button>`(為什麼是 md 見「Size canonical」),**一律 `variant=tertiary`**【AI 推導】:
  - 不用 primary:primary 留給確認對話框裡最後那一顆。
  - 刪除等危險動作也一樣,不上 danger 紅底:這裡按下去是**開確認對話框**、不是直接刪,紅色留給對話框裡不可逆的那一步;圖示(`Trash`)加字已經看得出危險【AI 推導】。
  - 自己放的「⋯」不算動作,長相照 `../../patterns/action-bar/action-bar.spec.md`「六、溢出選單」。
- **count 區**:`已選 {N} 項`(內建,N 加千分位:`../../lib/i18n/README.md`「帶參數的句子 = 函式」)。N 一律是選取的總數:`totalSelected` 是數字時用它,否則 `selection.length`。DataTable 開 `preserveSelectionOnFilter` 時,篩選後看不到的已選列也算在 N 裡(例:5 列已選、篩選後只看得到其中 3 列 → 照樣「已選 5 項」),不另標被篩選隱藏幾個(為什麼見「API」`hiddenByFilter` 那段)
- **clear**:`<Button iconOnly size=md variant=text dismiss />`(內建,觸發 `onClearSelection`)

#### Size canonical(2026-05-04 升 SSOT)

| Placement variant | Buttons size | 理由 |
|--|--|--|
| **default**(footer 浮層 / page-bottom 區段)| **md** | 與 DS Dialog footer commit 系及 page primary-button bar 共用 action measure |
| **top-toolbar 變體**(未來)| sm | 覆蓋頁面頂部的 sm-density 工具列(清單上方常駐,不浮在底部);variant prop 驅動 override |

#### Count text color canonical(2026-05-04 升 SSOT)

| 元素 | Token / weight | 理由 |
|--|--|--|
| **count(`已選 N 項`)** | `text-foreground` + `font-medium` | 這是使用者現在的狀態(選了幾項),不是裝飾,所以用正文色 |
| **clear X icon** | dismiss md(自動 fg-muted)| chrome dismiss canonical |

### 不含 page-level primary / 不含擴選提示列

- **整頁的送出 / 儲存**:跟選取無關,由產品自己擺
- **擴選提示列**:由產品用 Alert 放在本列正上方,本列不內建;寫法見下一段

### 擴選提示列(唯一住處)

本頁(可見列)全選、而資料集還有沒選到的列時,BulkActionBar 上方出現一列提示,讓使用者一鍵擴到整個資料集;擴完同一列改成「已選取全部 M 個項目。清除選取項目」。M = 可選的總數,不能選的列不算(不知道有幾筆時見「Extend dataset pattern」)。**寫法只住這裡**:DataTable「選取 + 批次操作」(`data-table.stories.tsx` WithBulkActions)與本元件的設計規格、設計原則兩支範例都照這一個形式,`data-table.spec.md`「七、BulkActionBar 整合」只放指向;閘 `scripts/gates/static/bulk-select-hint-invariant.mjs`(CI 必跑)逐支檢查這幾處的 Alert 都是同一個形式。

```tsx
<Alert
  variant="neutral"
  icon={StatusInfoIcon}
  placement="fixed"
  dismissible={false}
  title={<>已選取本頁全部 {n} 個。{' '}<Button variant="link" inline onClick={selectAll}>點此選取全部 {M} 個項目</Button></>}
/>
```

| 部位 | 寫法 | 依據 |
|---|---|---|
| 底色 | `variant="neutral"`(灰底 `bg-muted`,不用 info 藍底) | user 2026-12-10 原話「提示改成灰底加句中連結，然後提示要有前綴 info icon」;選取範圍是中性資訊,不是狀態訊息(`../Notice/notice.spec.md`「Variant」neutral 列) |
| 前綴圖示 | `icon={StatusInfoIcon}`(顏色照 neutral = `text-fg-muted`) | 同一句原話「提示要有前綴 info icon」;`icon` 的規則住 `../Notice/notice.spec.md`「前綴圖示」 |
| 動作 | 放在 `title` 句子裡的 `<Button variant="link" inline>`,**不用 `endContent`**(那會把動作推到最右邊、離開句子);「點此選取全部」與「清除選取項目」是同一顆、只換字(寫成兩顆會重掛,按下去焦點就掉了) | 同一句原話「句中連結」;`inline` 的規則住 `../Button/button.spec.md`「連結的三種樣子」 |
| 位置 | `placement="fixed"`(直角、無框)黏在 BulkActionBar 正上方 | 下方「Placement」 |
| 關閉 | `dismissible={false}` —— 提示跟著選取狀態出現 / 消失,沒有「關掉」這件事 | 本檔「Placement」 |

❌ 手刻 `<div>` 當提示列(沒有 `role="status"`、字級與內距跟 Alert 不一致)/ 原生 `<button>` 自己加連結色 class / 用 `variant="info"` 藍底 / 動作放 `endContent`。

---

## Placement — inline composition canonical(撤 top-replace 派)

BulkActionBar 是 plain block(無 positioning 邏輯),consumer 用 flex column 容器自然排列。有選取時,Alert + BulkActionBar 接在 DataTable 下方,**toolbar 永遠保留**(filter / sort / search 在 selection 期間仍可用)。

```tsx
<div className="flex flex-col">
  <Toolbar />
  <div className="mx-[var(--layout-space-loose)] mb-[var(--layout-space-loose)]">
    <DataTable selection={...} ... />
  </div>
  {showHint && <Alert variant="neutral" icon={StatusInfoIcon} placement="fixed" dismissible={false} title={<>…句子…<Button variant="link" inline>…</Button></>} />}
  <BulkActionBar selection={...} totalSelected={...} actions={...} />   {/* 沒有選取時它自己不畫,不用再包條件 */}
</div>
```

表格到底部這一帶(提示列 + 本列)留 `loose`,表格左右也各留 `loose`,本列自己橫跨整寬:值與理由住 `../../tokens/layoutSpace/layoutSpace.spec.md`「Page 情境」與規則 4,這裡只放指向。

**為什麼撤 top-replace**:selection 期間若替換原 toolbar，filter / sort / search 會消失，像「先選 50 個、再 filter 出 status=error 子集」的 workflow 會斷裂。

### Layout 行為(4 use case 全 covered by inline composition)

| Use case | DataTable 設定 | Inline composition 結果 |
|---|---|---|
| 1️⃣ Page 中一段 | `maxHeight="none"` | BulkActionBar 自然接在 table 下方 ✓ |
| 2️⃣ Container fill(dialog body 等)| `maxHeight="100%"` | flex column,table flex-1,BulkActionBar 接尾 ✓ |
| 3️⃣ Viewport-fill app | `maxHeight="100%"` 配 flex-1 | table 自動讓位 ✓ |
| 4️⃣ 長 page scroll(BulkActionBar 不可 scroll 走)| `maxHeight="none"` | consumer **自行套** `<div className="sticky bottom-0">` 或 `fixed inset-x-0 bottom-0` wrapper(`fixed` 的寬預設由內容決定,少了 `inset-x-0` 就不會橫跨整寬、也量不出放不放得下);外層自己給不透明的底,不然捲過去的內容會透上來(用哪個底 → `../../tokens/color/color.spec.md`「Surface 分層」) |

case 4 比較少見,consumer 知道自己 layout 時自加 wrapper 即可,DS primitive 不該替消費者決定 positioning。

---

## API

```ts
// extends HTMLAttributes:其餘 div 屬性(id / data-* / event handlers)spread 到 root
interface BulkActionBarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 已選 ID;什麼時候出現見「結構」的「出現條件」 */
  selection: readonly string[]
  /** 清除選取:按 ×;Esc 由誰接見「a11y 預設」鍵盤那條(產品接時接在本列與清單的共同外層,不接整頁) */
  onClearSelection?: () => void
  /** 批次動作(md Button,一律 tertiary,見「Slot」);放不下時自動收進末端「⋯」(見「寬度邊界」) */
  actions?: React.ReactNode
  /** 擴選整個 dataset 後的總數(不能選的列不算);number 時 count 顯示此值,否則 fallback selection.length(見「Extend dataset pattern」) */
  totalSelected?: number | null
  /** i18n labels(Partial;逐鍵:本 prop → I18nProvider `bulk-action-bar.<鍵>` → exported canonical defaults,2026-12-01 起) */
  labels?: Partial<BulkActionBarLabels>
  className?: string
}

interface BulkActionBarLabels {
  count: (n: number) => string         // default 「已選 {n} 項」
  clear: string                         // default 「清除選取」(X aria-label)
  ariaLabel: string                     // default 「批次操作」(root role="toolbar" 的 aria-label)
}
```

「⋯」的讀屏名稱(預設「更多操作」)是 Toolbar 的字,不在本列的 `labels` 裡:只能從 I18nProvider 的 `toolbar.more` 換。

舊名 `toolbarAriaLabel` 2026-11-15 移除,不留舊名(0.x 相容政策 = `ds-canonical/references/props-naming.md`「相容政策」)。升版對照:`labels={{ toolbarAriaLabel: '…' }}` → `labels={{ ariaLabel: '…' }}`。

`hiddenByFilter` 與 `labels.hiddenSuffix`(count 後接「· {M} 個被篩選隱藏」)0.1.0-beta.162 移除,不留舊名(同上相容政策)。依據:這串字當初沒有 user 需求出處(AI 推導);user 2026-12-12 原話「我覺得我很少看到這樣的設計，感覺反而讓人更困惑到底選了幾個，目前肯定是沒有任何人用到這個」「確認沒有其他世界級的設計這樣做就把功能一起拿掉」;同日決策頁 user 回「三題可以都照你建議」→ 拿掉(待辦 BL-452,查證紀錄與原話出處在該項)。DataTable 的 `preserveSelectionOnFilter` 留著(預設關,`../DataTable/data-table.spec.md`「L2 選取」六),開著時 count 照上方「Slot」count 區顯示總數。升版對照:刪掉 `hiddenByFilter={…}`、`labels={{ hiddenSuffix: … }}` 與 I18nProvider 字表 `bulk-action-bar` 的 `hiddenSuffix`,不用補別的寫法。

整組預設字匯出成 `BULK_ACTION_BAR_DEFAULT_LABELS`。

### 批次操作進行中(loading / 防重複提交 / 選取保留)

批次動作跑多久、成不成功,只有產品知道(`actions` 是產品給的內容),所以狀態由產品管,本列不另加轉圈:

- **進行中**:那顆動作鈕傳 `loading`(轉圈、擋掉再按、焦點留在鈕上,`../Button/button.spec.md`「loading」〔UD-U1021-28〕),同時就擋掉了連點送出兩次。
- **選取**:進行中不變、本列一直在;**成功**才由產品清掉選取(本列跟著消失),**失敗**留著選取讓使用者重試。

### Extend dataset pattern(totalSelected)

「本頁全選 → hint 點擊 → 擴選整個 dataset」2-step 後,consumer 把 `totalSelected` 設為 dataset 裡**可選的總數**(不能選的列不算,user 2026-12-27;有套篩選時 = 符合目前篩選的,`../DataTable/data-table.spec.md`「六、Selection × filter / sort 互動」),count 區改顯示該值(否則 fallback `selection.length`)——避免 Alert 顯「已選 5370」但 bar 仍顯「已選 50」的不同步(2026-05-13 ship)。**不知道可選的有幾筆** → 兩處都不寫數字:提示列寫「點此選取全部項目」/「已選取全部項目」,本列傳 `labels={{ count: () => '已選全部項目' }}`;❌ 不拿全部的筆數代替,❌ 也不要只是不傳 `totalSelected`(會顯示成本頁的筆數)【AI 推導】。

**反向選取**(DataTable 全集模式 `{ mode:'all', excluded }`):看得到的列全被排除時 `selection` 是空的、但 `totalSelected > 0`,本列照樣顯示(「結構」的「出現條件」;模型住 `../DataTable/data-table.spec.md`「L2 選取」)。

---

## a11y 預設

- **角色**:走得到的控件 3 顆以上 = `role="toolbar"` + `aria-label`(預設「批次操作」,`labels.ariaLabel` 可換);少於 3 顆(只有清除與一個動作)= `role="group"`,每顆一站、不接方向鍵。APG「Use toolbar as a grouping element only if the group contains 3 or more controls.」(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>;門檻 `TOOLBAR_MIN_CONTROLS`)
- **整條只停一次 Tab、用方向鍵切換**:規則與 user 原話住 `ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」。2026-07-06 到 2026-12-19 之間曾是 `group`,理由是當時沒有方向鍵;方向鍵補上後那個理由不再成立(經過 → `governance/archive/2026-12-23-spec-moved/bulk-action-bar.md`)
- count 文字用 `aria-live="polite"` + `aria-atomic="true"`(selection 變更時 SR 整句重讀「已選 3 項」)
- Clear button:`aria-label="清除選取"`
- 擴選提示列(Alert)自帶 `role="status"` + `aria-live="polite"`(state 切換時通知);句中連結是原生 `<button>`(`Button inline`),Tab 停得到、Enter / 空白觸發
- **Esc = 清除選取**,誰接看焦點在哪:

  | 焦點在 | 誰接 |
  |---|---|
  | DataTable 裡 | 表格自己會清,產品不用接 |
  | 本列上 | 產品接:在本列與清單的**共同外層**呼叫 `onClearSelection()`,不接整頁 |
  | 自己組的清單(不是 DataTable)裡 | 同上 |

  共同外層也會收到從表格、浮層裡冒上來的 Esc:`event.defaultPrevented` 是 true = 這一下已經被用掉(取消格編輯、清格游標、表格自己清選取、關選單),產品略過;一下只收一層。

- **方向鍵**(3 顆以上):第一次 Tab 進來停在清除(×),之後停在上次那一顆;← → 在清除、看得見的動作與「⋯」之間換,Home / End 到頭尾、不繞回,Tab / Shift+Tab 一下離開。「已選 N 項」是純文字,不是停點
- **`actions` 裡有自己要用 ← → 的控件時**(例:打字的輸入框),整條是 `group`、每顆一站:Tab / Shift+Tab 一顆一顆走,← → 留給那個控件。能不放就不放。哪些算、哪些不算(下拉、單選分段不算)與出處 → `ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」
- **不能用的動作**(例:沒有權限)照樣顯示、不藏起來:用 Button 的 `disabled` + `disabledReason="…"`,提示、讀屏、鍵盤走得到都由 Button 做好(`../Button/button.spec.md`「disabled」)。走到它的方式跟其他動作一樣:3 顆以上用 ← →(整條仍只停一次 Tab),少於 3 顆用 Tab。不要自己在停用鈕外面包 Tooltip —— 原生停用鈕鍵盤走不到,鍵盤與讀屏使用者拿不到說明
- **本列消失時還焦點**:焦點正停在列內(×、動作鈕、從「⋯」選單或從本列開的確認框按的也算)→ 元件自己還,外層自己把本列拆掉也一樣;產品只有自己組清單時要接一件(下面第二條)。還給誰:
  - 「進入本列之前」的元素(通常是列的勾選框),同 Dialog 關閉後還焦點;中間經過上方的擴選提示列也一樣(它是 `Alert`,自己也會還:`../Alert/alert.spec.md`「A11y 預設」)。
  - 那個元素跟著被移除的列走了、或停用了(全部移除後表頭的「全選」)→ 照 `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」交給下一列,一列都不剩就給那一節的退路。`DataTable`、`TreeView` 內建;自己組的清單在移除前呼叫公開做法,`selector` 指到每一項的勾選框。
  - 進來之前焦點不在任何一顆上(頁面一打開就選好列,第一下就用滑鼠按本列),或本列在對話框裡、一打開焦點就落在它上面 → 見同一份檔「關了之後焦點去哪」。前一種當成從本列服務的清單進來;自己組的清單靠勾起來的 `Checkbox` 認;選好了卻沒畫成勾選框的 → 不搬焦點,也不會跑到旁邊勾著的篩選上。
  - 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs`、`bulk-action-bar.stories.tsx`「清除後焦點回到勾選框」

---

## 視覺與動畫

- **底色**:沒有自己的底色,跟所在的頁面同色(`bg-canvas` / `bg-surface`)。「現在有選取」由計數與動作說,不再用底色說第二次。
- **邊界**:只有一條恆在的上框線 `border-divider`,沒有外框、沒有陰影 —— 本列是頁面結構的一段,不是浮在上面的東西。

---

## 禁止事項

- ❌ 不內建 page-level Submit / Save / page primary CTA(consumer 自擺,不耦合 selection)
- ❌ 不直接擴 dataset 全選(必須 2-step:本頁全選 → hint 點擊 → 擴 dataset)
- ❌ 批次 action **不用 `variant="primary"` 或 `danger`**(理由見「Slot」)
- ❌ 擴選提示列不在「全可見已選 + dataset 還有更多」之外的場景顯示(小 dataset 顯示提示是 noise);擴到全部後同一列改成「已選取全部 M 個項目。清除選取項目」
- ❌ count 不另標「被篩選隱藏幾個」—— 篩選後保留的選取照樣算進總數(見「Slot」count 區;依據見「API」`hiddenByFilter` 那段)

---

## 為何無 SizeMatrix

BulkActionBar 高度由內容自然撐高(`py-[var(--layout-space-tight)]` + md Buttons,見「結構」),元件內部不提供 size prop;top-toolbar 變體是未來項(見「Size canonical」)。對齊 anatomy-standard.md 的 N/A 例外。

機器讀的理由正本 = `bulk-action-bar.anatomy.stories.tsx` 檔頭 `@anatomy-rationale`(SizeMatrix N/A 那一行)。

---

## 相關

- `../DataTable/data-table.spec.md`「L2 選取」段 — DataTable 端 selection state + 整合方式
- `../../patterns/action-bar/action-bar.spec.md` — 工具列的收合與方向鍵
- `../Button/button.spec.md` — Action button variant 規則
- `../Notice/notice.spec.md` — 擴選提示列視覺繼承(role / aria-live 同源;前綴圖示 `icon`)
- `../Button/button.spec.md`「連結的三種樣子」— 擴選提示列的句中連結(`inline`)
- `../../tokens/color/color.spec.md` — divider semantic token

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `button.spec.md`
