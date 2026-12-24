---
component: Notice
family: 2
# variant 語意 = status icon 選擇(見本文「Variant」表);world-class 對照見 frontmatter benchmark 清單
variants:
  neutral:
    when: "一般訊息、系統公告;無情緒色、預設不掛 status icon(要前綴圖示時傳 icon,見「前綴圖示」)"
  info:
    when: "資訊提示(版本更新、流程說明);StatusInfoIcon"
  success:
    when: "操作成功確認;StatusSuccessIcon"
  warning:
    when: "可恢復警告(未儲存變更、連線不穩);StatusWarningIcon"
  error:
    when: "錯誤(操作失敗、權限不足);StatusErrorIcon"
sizes: {}
traits:
  - isInternal
benchmark:
  - Ant Design Alert: github.com/ant-design/ant-design/tree/master/components/alert
  - Polaris Banner: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Banner
  - Carbon Notification: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Notification
---

# Notice 設計原則

**Toast / Alert 共用的視覺佈局層**(跟 MenuItem 為 SelectMenu / DropdownMenu 共用是同一個架構):Notice 只負責排版、圖示與關閉鈕;底色、字色、播報由外層的 Alert / Toast 給。

## 定位

Notice 是純視覺 primitive，不是獨立使用的元件。消費者：
- **Toast**：浮動 + 自動消失（Sonner）
- **Alert**：inline / fixed 持久通知

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 2（List item layout）** 消費者。結構繼承其「List item layout」章節的 reading-mode 規格。Notice 語意為 notification（非 row collection），但視覺排版遵循 Family 2 確保跨元件視覺一致。

**尺寸偏離（documented exception）**：Notice / Alert / Toast **單一固定 size**——不實作 Family 2 baseline 的 sm/md/lg，padding 固定不隨 density 變(唯一例外：Alert `placement="fixed"` 的左右內距,見「Padding」)。通知是跨頁面密度的高顯著性語意，固定尺寸才不會因宿主密度變成另一種優先序。

## Typography

**Family 2 reading-md**【AI 推導,登記簿查無 user 原話,BL-269】，固定不隨 density 變：
- title: `text-body`（14px）**default leading 1.5** — 有 description 時加 `font-medium`
- description: `text-body`（14px）**default leading 1.5** + `text-fg-secondary`（neutral-8）
- label↔desc gap: `--item-gap-label-desc-reading`（ItemContent 預設 mode=`reading` size=`md` 自動選）
- icon: 16px（`ICON_SIZE.md`，item-anatomy.tsx）

相同 body 字級,層級靠 font-weight / color 區分（不靠 font-size,亦不靠 compact 行高）。

> **為何 reading-md 而非 compact**:compact 行高加 reading 間距,是 ItemContent 四個合法 mode 之外的組合(`item-anatomy.spec.md`)。reading-md 的 14px 標題,與 Ant Design、MUI 只有標題時的字級一致([Ant](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/alert/style/index.ts#L71-L72)、[MUI](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Alert/Alert.js#L48));說明維持 14px 才看得清楚(scanning-md 的 12px 對通知太小),標題與說明的層級由 `font-medium` 分出來。

## Padding（固定）

| 屬性 | 值 | 理由 |
|---|---|---|
| px | `px-4`（16px;寫在元件的值 `--notice-px`:主人 Notice,Alert fixed 也寫,登記在 `../../tokens/token-registry.json`;產品不讀不寫） | 與 Alert / Toast 通知家族的內容邊距一致 |
| py | `py-3`（12px） | 介於 row（7px）和 section（16px）之間，通知的 sweet spot |
| gap | `gap-2`（8px） | 跟 item-layout icon-text gap 一致 |
| 右側操作區 ↔ 標題 / 說明的最小距離 | = px(讀同一顆 `--notice-px`) | 右側操作區是列的右端後綴(`../../patterns/element-anatomy/row-suffix.spec.md`「列的右端後綴與內容的最小距離」,2026-11-29) |

不隨 density 變——Toast/Alert 是通知，不是工作區域元件。

**例外——Alert `placement="fixed"` 的左右內距隨密度變**:Alert 傳 `className='[--notice-px:var(--layout-space-loose)]'`,換的是 Notice 的 `--notice-px`(md 16 / lg 24px,右側操作區的最小距離跟著一起變),讓整條 bar 跟周圍 loose 內距的內容(Toolbar / BulkActionBar / DataTable)左右對齊。上下 `py-3` 仍固定。別的 DS 元件要換左右內距也用同一種做法:寫 `--notice-px`、不直接寫 `px-*`,並把那個檔加進 `../../tokens/token-registry.json` 裡 `--notice-px` 那一筆的 `home`(寫入端都列在那裡)【AI 推導】。

## Layout

item-layout 4-slot：
```
[status icon?]  [title + description?]  [endContent?]  [dismiss X?]
```

- 垂直對齊:status icon(16px)、endContent、dismiss X 都放在一行高的槽(`h-[1lh]`;icon 在 `ItemPrefix`,endContent 與 X 同在一個 `ItemSuffix`),中線對齊**第一行**(= title 那一行;title 單行截斷)。有 description 時三者仍留在第一行,不隨整塊置中 —— 即 `patterns/element-anatomy/item-anatomy.spec.md`「Prefix 垂直對齊」、「24px 閾值對齊規則」與「列後面的東西:三個位置」(右側操作區是列尾;小圖示的列,列尾對第一行)
- Dismiss X: `<Button iconOnly dismiss size="xs" />` — chrome corner action group region(Cat 3)。xs 是 **Notification banner family canonical**(Notice / Alert / Toast inherit):ephemeral banner `px-4 py-3` 固定不隨 density(例外見「Padding」),dismiss 邊角小 affordance 輕量不搶眼。詳見 `patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」(overlay header 走 sm native + 負 margin trick;只有 notification banner family 用 xs)+ `patterns/element-anatomy/inline-action.spec.md`「Dismiss canonical — X close only」
- endContent: 通常放 `<Button variant="tertiary" size="xs">`;動作本身是句子的一部分時不放這裡,改放 title 句中(`../Alert/alert.spec.md`「句中連結 vs 右側動作」)

## Variant

| Variant | Icon | 語意 |
|---|---|---|
| neutral | 無(可用 `icon` 加一顆,見下段) | 一般訊息 |
| info | `StatusInfoIcon`（ℹ） | 資訊提示 |
| success | `StatusSuccessIcon`（✓） | 操作成功 |
| warning | `StatusWarningIcon`（⚠） | 警告 |
| error | `StatusErrorIcon`（✕） | 錯誤 |

四顆都是實心,形狀與顏色讀 `STATUS_ICON`(`../../patterns/element-anatomy/item-anatomy.spec.md`「狀態圖示」)。

### 前綴圖示(`icon`,2026-12-10 BL-411)

`icon?: LucideIcon` 換掉上表 variant 給的圖示;不傳 = 照上表(neutral 沒有)。**顏色仍照 variant**(跟 status icon 同一個 `iconClassName`:Alert subtle 給 `SUBTLE_ICON_COLOR`,neutral 是 `text-fg-muted`;solid 跟字色),位置、尺寸(16px)、對第一行的垂直對齊都同 status icon(見「Layout」)。Alert 原樣往下傳(`../Alert/alert.spec.md`「前綴圖示」)。

- **何時用**:中性灰底的提示要帶一顆說明用的圖示 —— 目前唯一用例是擴選提示列(`neutral` + `icon={StatusInfoIcon}`,user 2026-12-10 原話「提示改成灰底加句中連結，然後提示要有前綴 info icon」;寫法住 `../BulkActionBar/bulk-action-bar.spec.md`「擴選提示列」)
- **何時不用**:用 `icon` 把狀態換成另一種意思(例:`variant="error"` 配勾勾)—— 圖示與底色說的是兩件事;要不同的狀態就換 `variant`
- **世界級對照**:可換圖示、不傳時照語氣給預設,三家同形 —— Polaris Banner `icon` 註解「Status icon to display in the banner. Use only major icons」、未傳時 `icon ?? bannerAttributes[bannerTone].icon`(https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Banner/Banner.tsx#L40-L41 、 https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Banner/Banner.tsx#L129-L131);MUI Alert `icon`「Override the icon displayed before the children. Unless provided, the icon is mapped to the value of the `severity` prop.」(https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Alert/Alert.js#L302-L306);Ant Alert `icon`「Custom icon, effective when `showIcon` is true」(https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/alert/index.en-US.md#L54)。命名用 `icon` 同 DS 既有 Tag / Avatar / Select 的圖示 prop 與上述三家

## Theme 策略

Notice **不設** bg 和 text color。消費者在 container 設 `data-theme` + `text-foreground`，Notice 內所有 token 自然適配。

消費者的 data-theme 策略：

| 場景 | data-theme | text 結果 |
|---|---|---|
| 有色相 solid（info/error；success 只有 Alert 實心） | `"dark"` | neutral-9 = 白 |
| warning solid | `"light"`（永遠） | neutral-9 = 黑 |
| neutral solid | `{inverse}`（跟頁反） | 跟隨翻轉 |
| subtle | 不設（跟隨頁面） | 跟隨頁面 |

### 為什麼 data-theme 要搭配 text-foreground

CSS `color` 從 body 繼承的是**已解析的計算值**，不是 `var(--foreground)` 表達式。`data-theme` 改變 `--foreground` 的值，但不改 `color` 屬性。在 theme boundary 設 `text-foreground` class 強制 `color: var(--foreground)` 在正確 context 重新解析。

## 何時用 / 何時不用

**Notice 是 internal primitive**:產品畫面不直接放 `<Notice>` —— 少了 Alert / Toast 外層的定位、播報與生命週期。持久通知用 `Alert`、短暫通知用 `Toast`(該用哪一個 → `../Alert/alert.spec.md`「與 Toast / Notice 的分界」)。真的需要自己的通知外觀時,經 per-component subpath 包成自己的元件、自行確認後使用(`ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」;internal ≠ 禁用)。

### 消費者

- `../Alert/alert.spec.md` — inline / fixed 持久通知
- `../Toast/toast.spec.md` — 浮動非阻斷短暫通知

---

## 為何無 SizeMatrix / ColorMatrix

Notice 是 **Toast / Alert 共用的 layout primitive**,刻意不擁有尺寸與色彩變體:

- **無 SizeMatrix**:單一固定尺寸,理由見「定位」的「尺寸偏離」。
- **無 ColorMatrix**:Notice 不設底色與字色(「Theme 策略」),色彩對照看 `alert.anatomy.stories.tsx` 與 `toast.anatomy.stories.tsx` 的 ColorMatrix。

對應 anatomy story:保留 `Overview` / `Inspector` / `StateBehavior` / `Accessibility`,額外追加元件特有的 `VariantIconMap`(展示 5 種 variant 對應的 status icon + 語意)。

---

## 邊界案例

- **Disabled(dismiss button)**:關閉鈕不能停用,Notice、Alert、Toast 都沒有這個參數(`...props` 只落在根 `<div>`,不會傳給關閉鈕)。理由:關閉是使用者對通知的最後控制權,停用的 × 是看得到卻按不動的假按鈕。要擋住關閉請求重複送出,在 `onDismiss` 裡自己擋(debounce / 上層鎖)。
- **Loading**:Notice 非 async surface,無 loading state。Body 內若 consumer 注入 CTA Button,該 Button 自行處理 loading。
- **Empty**:`title` 必填、`description` 選填;誤傳空字串照常 render,空標題的內容責任在 consumer。
- **Icon-only / variant=neutral**:`neutral` variant 不傳 `icon` 時不渲 status icon,layout 自動收斂為 `[title + description?]  [endContent?]  [dismiss X?]` 三 slot;傳了 `icon` 就回到四 slot(見「前綴圖示」)。
- **`dismissible` 無 `onDismiss`**:× 只在 `dismissible`(預設 true)**且**有傳 `onDismiss` 時才畫。Notice / Alert 不會自己消失,沒有 `onDismiss` 的 × 是可以聚焦、讀得到「關閉通知」、按了沒反應的死按鈕。對齊 Polaris Banner(`onDismiss` 存在才顯示 X,https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Banner/Banner.tsx#L149-L164)、Ant Alert(`closable` 預設 `false`,[index.en-US.md#L49](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/alert/index.en-US.md#L49))。明寫 `dismissible={true}` 卻沒傳 `onDismiss` 時,開發版會 `console.warn`。

---

## 相關

- `../Alert/alert.spec.md` — 主要消費者（持久通知）
- `../Toast/toast.spec.md` — 主要消費者（短暫通知）
- `../../patterns/element-anatomy/item-anatomy.spec.md` — Notice 的 layout 共用規則
- `../../tokens/color/color.spec.md` — color tokens 和 variant × theme 策略
- `../../tokens/color/primitives.css` — primitives nested theme（`:root, [data-theme]` pattern）
- 右側操作區最小距離改讀 `--notice-px` 前的舊值,逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/notice.md`

## A11y 預設

**播報歸外層**:Notice 的根 `<div>` 不帶 `role` / `aria-live`,由外層給 —— Alert 依 variant 加(`../Alert/alert.spec.md`「A11y 預設」),Toast 由 `Toaster` 播報(`../Toast/toast.spec.md`「A11y 預設」)。Notice 自己再加一層會重複朗讀;自己包 Notice 的元件也要由外層加。

**Keyboard 行為**:

- Tab — focus dismiss button(若 dismissible 且有傳 `onDismiss`——X 僅在兩者同時成立時渲染,見「邊界案例」,2026-07-05 D4;consumer 經 `endContent` 注入互動元素時,其 DOM 順序在 dismiss 之前,Tab 先落 endContent)
- Enter / Space — 觸發 focus 中的 dismiss button(原生 button 行為,呼叫 `onDismiss`)

Notice **不**管 Esc 關閉,也不管關閉後焦點去哪(沒有 keydown handler 與焦點還原):需要時由外層(Alert / Toast)處理。

**Focus**:Notice 自己只有關閉鈕可聚焦(`endContent` 裡的由 consumer 自管);焦點框照全域 `:focus-visible`(`ds-canonical/references/focus-canonical.md`「框怎麼畫」),Button 與 Notice 都不寫 focus class。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `alert.spec.md`
- `bulk-action-bar.spec.md`
- `header-canonical.spec.md`
- `toast.spec.md`
