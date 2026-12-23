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

選取多項 item(table row / list item)後浮現的批次操作列。**不獨立於選取狀態存在**——無選取時隱藏,有選取時浮現(完整判準含 `totalSelected` 反向選取例外,見「Extend dataset pattern」)。

**Layout Family**:非 1-4 family — composite / multi-section(自 own layout:clear 區 + count 區 + batch actions 區;**不含** page-level primary / 擴選提示列,見下方同名段)。

其 identity 由 selection lifecycle 決定：零選取時不存在，非零選取時呈現只作用於該 selection 的 actions；永遠顯示的 page toolbar 不屬於本 primitive。

---

## 何時用

- DataTable / list / Combobox(multi)/ TreeView 的 batch operation
- 多項 item 選取後需要對全部執行同一操作(Delete / Archive / Move / Tag / Assign / Export 等)
- 提供「批次 → 個別」的 dataset 全選 escape hatch(對 large dataset 提供「點此選取全部 M 個」)

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 對單一 item 操作 | Inline Action(item-anatomy)| 單項操作不該升 batch toolbar |
| Page-level primary CTA(Save / Submit / Publish)| 一般 button + page footer | Page-level 不依賴 selection 狀態 |
| 永遠顯示的 toolbar(filter / sort / search)| Action Bar pattern + Toolbar | 不依賴 selection,沒「批次」語意 |
| 系統 notification | Notice / Toast / Alert | 通知 ≠ batch action |

---

## 近親元件分界

| 元件 | 觸發 | 視覺權重 |
|---|---|---|
| **BulkActionBar** | `selection.length > 0` | 高(selection 期間浮現)|
| **Action Bar pattern** | 永遠 | 中(常駐 chrome) |
| **Toolbar**(action-bar 變體)| 永遠 | 中 |
| **Notice / Toast / Alert** | 系統訊息 | 低-中 |

判斷:**「沒選取就消失嗎?」** 是 → BulkActionBar;否 → Action Bar / Toolbar / Notice。

## 常見誤解

| 誤解 | 正解 |
|------|------|
| 「BulkActionBar 可替代 toolbar」 | 否——additive 派,toolbar 永遠保留(selection 期間 filter / sort / search 仍可用,見「Placement」) |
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
- 自然高度 57md / 69lg(md Button `--field-height-md` 32/36 + `py-[var(--layout-space-tight)]` 12/16 ×2 + 恆在的上框線 `border-t` 1px(見「視覺與動畫」邊界);不含框線的內容高 56 / 68 對齊 SurfaceFooter / DataTable toolbar canonical;2026-12-10 BL-379 L-13 更正,修前寫 56 / 68 沒算框線)
- `selection.length === 0` **且** `totalSelected` 為 0/未設 → 回 null 不佔 layout(反向選取 all 模式 `totalSelected > 0` 但可見列全 excluded 時仍顯示,見「Extend dataset pattern」)
- **寬度邊界**:放不下時,`actions` 裡的 `<Button>` 從最後一顆起收進末端「⋯」(2026-12-22 BL-633);全部放得下時一顆都不收、沒有「⋯」,畫面與沒有收合時一模一樣。單行、不折行。本列就是一條 `<Toolbar size="md">`(`../../patterns/action-bar/toolbar.tsx`):收合順序、「⋯」圖示與選單、量法都照 `../../patterns/action-bar/action-bar.spec.md` 第六、七節,這裡不另訂。寬由外層給(放在 block 或直排 flex 裡);清除鈕與「已選 N 項」永遠不收。選取途中「已選 N 項」變長、動作增減,都會重新收合
  - **不用改寫法**:直接給 `<Button>`(可包 Fragment)就會收,選單項的圖示、字、角標、停用與停用原因照那顆按鈕;按選單項 = 按那顆按鈕,`onClick` 照樣執行。重要的動作放前面(最後收)。
  - **要自己決定先後**:用 `<ToolbarItem priority menuItem>` 包那一顆(0 以上都比沒包的晚收)。
  - **推不出選單項的不收、照原樣畫**:包了一層的自訂元件、會開選單的按鈕、切換鈕(`pressed`)、`asChild` 連結 → 要收就用 `<ToolbarItem>` 給 `menuItem`。
  - 閘:`scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs`(390 / 768 / 1280 × 4 / 6 顆;同一次掛載裡計數變長、多一顆動作)。修前 390 寬、4–6 顆時有 2–4 顆按不到。

### Slot

- **`actions`**:consumer 提供 **md** Buttons(放不下時自動收進「⋯」,見上方「寬度邊界」;size rationale 見「Size canonical」);**一律 `variant=tertiary`**(含 destructive — `Trash` 等 icon + label 已辨識危險)— **不用 primary、destructive 不上 danger 紅填色**(2026-07-17 da3 決策清單第 19 題記為定案、查無 user 原話 —— 2026-12-06 knowledge-prune 改標 AI 推導;理由:批次刪除鈕點下去是**開確認 dialog**非直接刪,紅色強調留給 dialog 內確認最終不可逆 action;對齊 UX Movement / GitLab Pajamas「紅留給不可逆最終確認」;原指標『Inline destructive 不用高強調』在 button.spec.md 查無此節,來源不明)
- **count 區**:`已選 {N} 項`(內建,N 加千分位:`../../lib/i18n/README.md`「帶參數的句子 = 函式」)。N 一律是選取的總數:`totalSelected` 是數字時用它,否則 `selection.length`;DataTable 開 `preserveSelectionOnFilter` 時,篩選後看不到的已選列也算在 N 裡(例:5 列已選、篩選後只看得到其中 3 列 → 照樣「已選 5 項」),不另標被篩選隱藏幾個(拿掉的依據與升版對照見「API」程式碼下方 `hiddenByFilter` 那段)
- **clear**:`<Button iconOnly size=md variant=text dismiss />`(內建,觸發 `onClearSelection`)

#### Size canonical(2026-05-04 升 SSOT)

| Placement variant | Buttons size | 理由 |
|--|--|--|
| **default**(footer 浮層 / page-bottom 區段)| **md** | 與 DS Dialog footer commit 系及 page primary-button bar 共用 action measure |
| **top-toolbar 變體**(未來)| sm | 覆蓋頁面頂部的 sm-density 工具列(清單上方常駐,不浮在底部);variant prop 驅動 override |

#### Count text color canonical(2026-05-04 升 SSOT)

| 元素 | Token / weight | 理由 |
|--|--|--|
| **count(`已選 N 項`)** | `text-foreground` + `font-medium` | state-bearing 主資訊(user 在 selection mode + N items),非裝飾 → primary foreground；muted 化會弱化 state signal |
| **clear X icon** | dismiss md(自動 fg-muted)| chrome dismiss canonical |

### 不含 page-level primary / 不含擴選提示列

- **page-level Submit / Save**:跟 selection 無關,consumer 自擺,不耦合 BulkActionBar 生命週期
- **擴選提示列**(擴 dataset 提示):consumer 用 Alert 黏在 BulkActionBar 上方,**不在 BulkActionBar 內部 hardcode**;寫法見下一段

### 擴選提示列(唯一住處)

本頁(可見列)全選、而資料集還有沒選到的列時,BulkActionBar 上方出現一列提示,讓使用者一鍵擴到整個資料集;擴完同一列改成「已選取全部 M 個項目。清除選取項目」。**寫法只住這裡**:DataTable「選取 + 批次操作」(`data-table.stories.tsx` WithBulkActions)與本元件的三支範例(展示 / 設計規格 / 設計原則)都照這一個形式,`data-table.spec.md`「七、BulkActionBar 整合」只放指向;閘 `scripts/gates/static/bulk-select-hint-invariant.mjs`(CI 必跑)逐支檢查這幾處的 Alert 都是同一個形式。

```tsx
<Alert
  variant="neutral"
  icon={Info}
  placement="fixed"
  dismissible={false}
  title={<>已選取本頁全部 {n} 個。{' '}<Button variant="link" inline onClick={selectAll}>點此選取全部 {M} 個項目</Button></>}
/>
```

| 部位 | 寫法 | 依據 |
|---|---|---|
| 底色 | `variant="neutral"`(灰底 `bg-muted`,不用 info 藍底) | user 2026-12-10 原話「提示改成灰底加句中連結，然後提示要有前綴 info icon」;選取範圍是中性資訊,不是狀態訊息(`../Notice/notice.spec.md`「Variant」neutral 列) |
| 前綴圖示 | `icon={Info}`(顏色照 neutral = `text-fg-muted`) | 同一句原話「提示要有前綴 info icon」;`icon` 的規則住 `../Notice/notice.spec.md`「前綴圖示」 |
| 動作 | 放在 `title` 句子裡的 `<Button variant="link" inline>`,**不用 `endContent`**(那會把動作推到最右邊、離開句子) | 同一句原話「句中連結」;`inline` 的規則住 `../Button/button.spec.md`「連結的三種樣子」 |
| 位置 | `placement="fixed"`(直角、無框)黏在 BulkActionBar 正上方 | 下方「Placement」 |
| 關閉 | `dismissible={false}` —— 提示跟著選取狀態出現 / 消失,沒有「關掉」這件事 | 本檔「Placement」 |

❌ 手刻 `<div>` 當提示列(沒有 `role="status"`、字級與內距跟 Alert 不一致)/ 原生 `<button>` 自己加連結色 class / 用 `variant="info"` 藍底 / 動作放 `endContent`。

---

## Placement — inline composition canonical(撤 top-replace 派)

BulkActionBar 是 plain block(無 positioning 邏輯),consumer 用 flex column 容器自然排列。Selection > 0 時 Alert + BulkActionBar 接在 DataTable 下方,**toolbar 永遠保留**(filter / sort / search 在 selection 期間仍可用)。

```tsx
<div className="flex flex-col">
  <Toolbar />                                    {/* 永遠保留,selection 期間可用 */}
  <div className="mx-[var(--layout-space-loose)] mb-[var(--layout-space-loose)]">
    <DataTable selection={...} ... />
  </div>
  {showHint && <Alert variant="neutral" icon={Info} placement="fixed" dismissible={false} title={<>…句子…<Button variant="link" inline>…</Button></>} />}
  <BulkActionBar selection={...} totalSelected={...} actions={...} />   {/* 恆掛:沒有選取時它自己不畫,外層拆掉它就不會還焦點 */}
</div>
```

表格到底部這一帶(提示列 + 本列)留 `loose`,表格左右也各留 `loose`,本列自己橫跨整寬:值與理由住 `../../tokens/layoutSpace/layoutSpace.spec.md`「Page 情境」與規則 4,這裡只放指向。

**為什麼撤 top-replace**:selection 期間若替換原 toolbar，filter / sort / search 會消失，像「先選 50 個、再 filter 出 status=error 子集」的 workflow 會斷裂。本 DS 採 additive composition，原 toolbar 永遠保留。

### Layout 行為(4 use case 全 covered by inline composition)

| Use case | DataTable 設定 | Inline composition 結果 |
|---|---|---|
| 1️⃣ Page 中一段 | `maxHeight="none"` | BulkActionBar 自然接在 table 下方 ✓ |
| 2️⃣ Container fill(dialog body 等)| `maxHeight="100%"` | flex column,table flex-1,BulkActionBar 接尾 ✓ |
| 3️⃣ Viewport-fill app | `maxHeight="100%"` 配 flex-1 | table 自動讓位 ✓ |
| 4️⃣ 長 page scroll(BulkActionBar 不可 scroll 走)| `maxHeight="none"` | consumer **自行套** `<div className="sticky bottom-0">` 或 `fixed inset-x-0 bottom-0` wrapper(`fixed` 的寬預設由內容決定,少了 `inset-x-0` 就不會橫跨整寬、也量不出放不放得下) |

case 4 比較少見,consumer 知道自己 layout 時自加 wrapper 即可,DS primitive 不該替消費者決定 positioning。

---

## API

```ts
// extends HTMLAttributes:其餘 div 屬性(id / data-* / event handlers)spread 到 root
interface BulkActionBarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 已選 ID;length === 0 且無 totalSelected 時自動隱藏(回 null,完整判準見「Extend dataset pattern」) */
  selection: readonly string[]
  /** Clear 觸發,user 點 X icon(consumer 在 page-level 監聽 Esc 觸發) */
  onClearSelection?: () => void
  /** 批次 actions(consumer 提供 md Button,一律 variant=tertiary,不用 primary / danger);放不下時自動收進末端「⋯」(見「寬度邊界」) */
  actions?: React.ReactNode
  /** 擴選整個 dataset 後的真總數;number 時 count 顯示此值,否則 fallback selection.length(見「Extend dataset pattern」) */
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

舊 key `toolbarAriaLabel`(role 2026-07-06 降級 "group" 時改名 `ariaLabel`)2026-11-15 移除,不留舊名(0.x 相容政策 = `ds-canonical/references/props-naming.md`「相容政策」)。升版對照:`labels={{ toolbarAriaLabel: '…' }}` → `labels={{ ariaLabel: '…' }}`。

`hiddenByFilter` 與 `labels.hiddenSuffix`(count 後接「· {M} 個被篩選隱藏」)0.1.0-beta.162 移除,不留舊名(同上相容政策)。依據:這串字當初沒有 user 需求出處(AI 推導);user 2026-12-12 原話「我覺得我很少看到這樣的設計，感覺反而讓人更困惑到底選了幾個，目前肯定是沒有任何人用到這個」「確認沒有其他世界級的設計這樣做就把功能一起拿掉」;同日決策頁 user 回「三題可以都照你建議」→ 拿掉(待辦 BL-452,查證紀錄與原話出處在該項)。DataTable 的 `preserveSelectionOnFilter` 留著(預設關,`../DataTable/data-table.spec.md`「L2 選取」六),開著時 count 照上方「Slot」count 區顯示總數。升版對照:刪掉 `hiddenByFilter={…}`、`labels={{ hiddenSuffix: … }}` 與 I18nProvider 字表 `bulk-action-bar` 的 `hiddenSuffix`,不用補別的寫法。

完整 default labels 由 component 內 export `BULK_ACTION_BAR_DEFAULT_LABELS`,consumer 可 spread 後 override；單一 default object 避免 runtime 文案與文件範例各自漂移。

**擴選提示列不在本 API**:由 consumer 用 Alert 自組、黏在 BulkActionBar 上方,寫法見上方「擴選提示列(唯一住處)」。

### 批次操作進行中(loading / 防重複提交 / 選取保留)

`actions` 由 consumer 注入 ReactNode,**批次操作的非同步生命週期由 consumer 擁有**(BulkActionBar 是 stateless 呈現層,不介入 action 執行):

- **Loading**:非同步 action(批次刪除 / 匯出)進行中,對應 action Button 傳 `loading`(既有 API:spinner + 可聚焦的停用 —— `aria-busy` / `aria-disabled`、擋掉觸發、焦點留在鈕上,見 `../Button/button.spec.md`「loading」〔UD-U1021-28〕)——不在 bar 內另加全域 spinner
- **防重複提交**:同一批次操作進行中,consumer 對該 action Button 設 `loading` / `disabled` 阻止連點觸發多次(語義同 `../Field/form-validation.spec.md` double-submit 防護,但 owner 在 consumer 而非 bar)
- **選取保留**:操作進行中 `selection` 維持不變、bar 持續可見;**成功**後才由 consumer 清空 `selection`(觸發 bar 自動隱藏),**失敗**則保留選取讓 user 重試

這個 ownership 跟 `actions` 為 consumer-injected ReactNode 的 API 一致：bar 不知道 action promise，也不應另建第二套 async state。

### Extend dataset pattern(totalSelected)

「本頁全選 → hint 點擊 → 擴選整個 dataset」2-step 後,consumer 把 `totalSelected` 設為 dataset 真總數(有套篩選時 = 符合目前篩選的筆數,`../DataTable/data-table.spec.md`「六、Selection × filter / sort 互動」),count 區改顯示該值(否則 fallback `selection.length`)——避免 Alert 顯「已選 5370」但 bar 仍顯「已選 50」的不同步(2026-05-13 ship)。

**可見性與反向選取(DataTable all 模式,2026-06-22)**:顯示判準 = `selection.length > 0 || (totalSelected ?? 0) > 0`。反向選取(`{ mode:'all', excluded }`)下若可見列全被 excluded、`selection`(可見代表)為空但 `totalSelected > 0`(全集仍有選取),bar **仍顯示**(否則「已選 N 個但 bar 消失」矛盾)。對應 `data-table.spec.md`「L2 選取」inverted 模型。

---

## a11y 預設

- BulkActionBar 整體用 `role="toolbar"` + `aria-label`(default `"批次操作"`,由 `labels.ariaLabel` 決定,可 override)。走得到的控件少於 3 顆(只有清除與一個動作)時是 `role="group"`、每顆一站、方向鍵不接 —— APG「Use toolbar as a grouping element only if the group contains 3 or more controls.」(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>;門檻 `TOOLBAR_MIN_CONTROLS`)。**2026-12-19 改回 toolbar(BL-633)**:user 2026-12-19(BL-633 source[8])對「工具列要不要一律整條只停一次 Tab,再用方向鍵切換」回「「工具列要不要一律整條只停一次 Tab，再用方向鍵切換。」這個確保符合我們一致ds設計與言且不違背世界級的設計就照你建議」(條件 = 一致設計語言 + 不違背世界級,核對見 keyboard-model-canonical.md 同節);方向鍵由 `patterns/action-bar/toolbar.tsx` Toolbar 帶進來(`lib/toolbar-keyboard.ts` `useToolbarKeyboard`,判定在 `lib/roving-list-keyboard.ts`),規則住 `ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」。2026-07-06 降為 `group` 的理由是「宣告 toolbar 卻沒有方向鍵 = 空承諾」(APG「Left Arrow: Moves focus to the previous control.」「Right Arrow: Moves focus to the next control.」https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/toolbar/toolbar-pattern.html#L59-L72);方向鍵補上後那條理由不再成立。
- count 文字用 `aria-live="polite"` + `aria-atomic="true"`(selection 變更時 SR 整句重讀「已選 3 項」)
- Clear button:`aria-label="清除選取"`
- 擴選提示列(Alert)自帶 `role="status"` + `aria-live="polite"`(state 切換時通知);句中連結是原生 `<button>`(`Button inline`),Tab 停得到、Enter / 空白觸發
- 鍵盤:Esc → `onClearSelection()`(搭 `DataTable` 時表格自己會清;焦點在操作列上或自組清單才由產品接,接在操作列與清單的共同外層,不接整頁);工具列(3 顆以上)整條只停一次 Tab(預設停在 clear(X),之後停在上次那一顆),← → 在 clear、看得見的 actions 與「⋯」之間依 DOM 順序換、Home / End 到頭尾、不繞回,Tab / Shift+Tab 一下離開(count 是純文字 span,非互動元素 → 不是停點)。actions 裡不放自己用 ← → 的控件(文字輸入、單選分段;APG「Avoid including controls whose operation requires the pair of arrow keys used for toolbar navigation.」https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)
- Disabled action(無權限等)用 Button `disabled` + `disabledReason="…"` 解釋(元件自己掛 Tooltip、讀屏念原因、Tab 停得到;`../Button/button.spec.md`「disabled」停用但說明原因),**不藏 action**(避免 user 困惑)。不要自己在原生 `disabled` 鈕外面包 Tooltip —— 原生停用鈕 Tab 停不到,鍵盤與讀屏使用者拿不到說明(2026-12-10 BL-379 M-10 更正;2026-12-18 理由更正:原生停用鈕現在也保留指標事件,`../Button/button.tsx` 基底 class 旁 2026-09-29 那段註解)
- **焦點接力(2026-09-29,待辦總帳 N46)**:選取清空 / 批次動作把選取消掉時本列整個卸載;鍵盤焦點若正停在列內(清除 × 或動作鈕),元件把焦點還給「進入本列之前」的元素(focus 事件的 relatedTarget,通常是列的勾選框或表格),同 Dialog 的 return-focus 契約;那個元素已不在文件裡就不動;從「⋯」選單裡按的動作一樣還。沒有新 prop(內建 fallback,`meta-patterns` M23(f))。閘:`bulk-action-bar.stories.tsx`「清除後焦點回到勾選框」play(story-demo-focus 閘載入每支 story 並跑 play;2026-12-19 同一支 play 也驗 → / ← 換鈕與「下載」不在 Tab 路上)

---

## 視覺與動畫

- **出現 / 消失**:有選取(`selection.length > 0` **或** `totalSelected > 0`)直接 mount;歸零回 null 直接 unmount(無 fade 動畫)。inline composition 下自然 reflow;consumer 需固定高度時自擺 placeholder(見「禁止事項」)
- **底色**:**無底色 contrast**,跟 page 同色(`bg-canvas` / `bg-surface` 視 placement 繼承)。Selection mode 由 count、clear 與 actions 的內容變化表達，不另用底色製造第二個狀態訊號。
- **邊界**:**無外框邊界**(融入 page chrome)— 恆 **`border-top` border-divider 切割 layout**(bar 是 page 結構,不是 floating overlay,不用 box-shadow 製造「浮層」誤導)。top-toolbar 變體為未來項(見「Size canonical」)
- **與 table 的關係**:inline composition — bar 接在 DataTable 下方,toolbar 永遠保留(見「Placement」)
- **Action variant**:一律 `tertiary`,見「Slot」

---

## 禁止事項

- ❌ 不內建 page-level Submit / Save / page primary CTA(consumer 自擺,不耦合 selection)
- ❌ 不直接擴 dataset 全選(必須 2-step:本頁全選 → hint 點擊 → 擴 dataset)
- ❌ 不在 selection.length === 0 仍佔 layout(必須完全藏 OR consumer 自擺 placeholder)
- ❌ 不藏 disabled action(顯示 disabled 比藏起來易理解,user 知道為何不能用)
- ❌ 不替換原本的 toolbar(選取期間也要在,見「Placement」)
- ❌ 批次 action **不用 `variant="primary"` 或 `danger`**(理由見「Slot」)
- ❌ 不用 contrast 底色 / box-shadow 製造「浮層」感(footer 是 layout 結構切割,不是 overlay)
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
