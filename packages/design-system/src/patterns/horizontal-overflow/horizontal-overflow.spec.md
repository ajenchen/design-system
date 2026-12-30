---
pattern: horizontal-overflow
internal: true
scope: "utility primitives module (use-overflow-items hooks: useScrollEdges + useOverflowIndices + fade-mask + scroll-arrow helper components) — 不進 root 出口;DS 內部(Tabs / ChipGroup / FileViewer filmstrip wrap)直接用,產品經子路徑包裝並自行確認後可用"
---

# Horizontal Overflow 設計原則

**Layout Family**:non-family(utility primitives module,本身不渲染 layout — 由消費端 family 1/3 提供 outer geometry)。

這份規格管兩件事:一排東西放不下時該怎麼辦(下一段),以及其中「橫向捲動」那一種的共用零件(箭頭、⌄、淡出、選到就露出來)。零件是底層工具,**不是 UI 元件**:外框、間距、背景由消費者組裝。搬走的經過原文 → `governance/archive/2026-12-23-spec-moved/horizontal-overflow.md`。

---

## 一排東西放不下時怎麼辦(唯一住所)

其他規格只寫自己落在哪一種、參數叫什麼。這張表由各元件已定的做法歸納【AI 推導 2026-12-23】,各列的使用者決定在箭頭指的規格。

1. **一定放得下(數量固定、名稱短)→ 不處理**。
2. **版面給得出第二排(篩選面板、空間夠的表單)→ 換行**:ChipGroup `layout="wrap"`、Combobox `wrap`、一排 assist chip。每個都看得到,少一次操作。
3. **給不出第二排(標頭、工具列、Tabs 的分頁、表格格子、高度定死的欄位)→ 看使用者拿這一排做什麼**:

| 使用者要的是 | 做法 | 已經這樣做的 |
|---|---|---|
| 一個一個看過去再挑 | **橫向捲動**:兩端淡出 + 左右箭頭(`scroll`)。要能直接跳到任一個、或一次看完全部選項 → `menu`(捲動 + ⌄ 列出全部) | Tabs 的分頁、篩選 chip、縮圖列 |
| 執行其中一個動作 | **收進「…」選單**,低頻的先收 | 工具列、標題列 → `../action-bar/action-bar.spec.md`「七、空間不足時的降級」 |
| 知道還有幾個、是誰 | **`+N`**,滑過或聚焦列出其餘 | 已選的標籤、頭像、附件 → `../../components/OverflowIndicator/overflow-indicator.spec.md` |
| 知道自己在一長串的哪裡 | **省略中間**,目前位置一定留著;不捲、不換行 | 頁碼 → `../../components/Pagination/pagination.spec.md`「為什麼不捲」;路徑 → `../../components/Breadcrumb/breadcrumb.spec.md`(中段折成一顆,點開列出折起來的那幾層) |
| 整組一起看才讀得懂 | **不捲、不藏任何一個**:截斷文字,或整組換一種排法 | 水平 Steps 截斷步驟名 → `../../components/Steps/steps.spec.md`「水平版步驟名放不下」;單選分段換成寫著目前值的選單鈕 → `../../components/SegmentedControl/segmented-control.spec.md`「何時不用」 |

- **一排裡混了兩種,各照各的**:分頁照捲、尾端的「+」留在右端(`../../components/Tabs/tabs.spec.md`「尾端插槽」);工具列的按鈕收進「…」、裡面的單選分段換成選單鈕。
- **放得下時,因為放不下才需要的東西都不出現、也不留位**(箭頭、⌄、`+N`、收納用的「…」);為了收低頻操作而一直都在的「…」不算(`../action-bar/action-bar.spec.md`「六、溢出選單」)。

### `scroll` 與 `menu` 共用的做法

- **三種輸入都要走得到**:鍵盤方向鍵、觸控板兩指橫滑、滑鼠。滑鼠滾輪要按住 `Shift` 才橫捲,不易發現,所以一定要有箭頭(`scroll`)或 ⌄(`menu`)。
- **淡出用遮罩(`mask-image`),不用漸層色塊蓋在上面**:遮罩淡化內容本身,放在任何背景上都對;色塊要寫死背景色,換底色就露出來。
- **開始捲要不要等主執行緒,各元件自己決定**(BL-907;2026-12-25):Tabs 的捲動區與箭頭各自一層,不用等;標籤列與縮圖列沒有給,因為圓角邊緣會差幾階。理由與數字 → `../../components/DataTable/data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」已知限制。
- **`menu` 不藏任何一項**:項目照舊排在同一個捲動容器裡、可以橫滑;⌄ 只在放不下時出現,列出**全部**(不是只列看不到的)、標出目前選中的。底層要是真的捲動容器(不用 `overflow-hidden`、不套 `invisible`):置中靠 `scrollLeft`,觸控板橫滑也靠它;捲軸用 CSS 藏。
- **鍵盤兩條路並存**:方向鍵走過整排,或 Tab 到 ⌄ 開選單直接跳。

---

## 為什麼存在

### 歷史教訓

箭頭、遮罩、常數原本在 Tabs 與 Chip 各抄一份,改一邊漏一邊:Chip 的 ⌄ 曾長得像一顆可選的 chip,使用者分不出「點擊 = 選中」與「點擊 = 打開選單」。所以這些零件只寫在這裡。

### Canonical 規則

**可捲動的一排同類項目(Tabs、Chip、縮圖列)的捲動箭頭與總覽選單一律是 `<Button variant="text" size="sm" iconOnly>`。**

- 左右 scroll arrow → text button,ChevronLeft / ChevronRight
- Menu trigger → text button,ChevronDown
- **禁止**用 item 自身的視覺語言(chip 形狀、tab 底線等)來渲染 overflow trigger——它是「工具層」,不是可選內容,不跟內容爭視覺重量(「工具層必須是視覺重量最低的一層」,本 spec 是這條原則的 owner)。不論那一排是什麼,使用者看到 ⌄ 或左右箭頭都讀成同一件事:「這是 overflow 的工具,不是可選內容」。

---

## 何時用 / 近親分界 / 常見誤解 / A11y

- **何時用**:要讓一排東西橫向捲動的 DS 元件 import 本 module;該不該捲、選 `scroll` 還是 `menu` → 上面「一排東西放不下時怎麼辦」。
- **何時不用**:其他做法(換行、收進「…」、`+N`、省略中間、整組換排法)不消費本 module;明文不消費的元件見「消費者清單」。
- **常見誤解**:「在新元件自刻 ScrollArrow / fade mask 比較快」——禁止(見「禁止事項」),抄一份就會漂移。
- **A11y**:arrow / trigger 內建 `aria-label`(arrow 預設繁中、trigger 必填)+ iconOnly Button 自動 tooltip(見「元件保證行為」);menu 開啟後的 a11y 由消費者的 DropdownMenu(Radix)承擔

---

## 提供的 primitive

### 常數

| 常數 | 值 | 用途 |
|---|---|---|
| `FADE_WIDTH` | 16px | Fade mask 的漸變寬度 |
| `ARROW_BUTTON_SIZE` / `ARROW_BUTTON_WIDTH_CSS` | `'sm'` / `var(--field-height-sm)`(md 28px / lg 32px) | 箭頭的按鈕尺寸與它的寬同一個來源;遮罩與「選到就露出來」的預留寬都傳 `ARROW_BUTTON_WIDTH_CSS`,箭頭底下全透明、淡出從箭頭內緣開始,跟著密度走 |
| `SCROLL_PAGE_RATIO` | 0.8 | 點 scroll arrow 一次滑動 80% 容器寬度 |

### Helpers

- `buildFadeMask({ canScroll, atStart, atEnd, reserveArrowWidth, reserveEndWidth })`:預留寬收 px 數字或 CSS 長度(`OverflowReserve`,例 `ARROW_BUTTON_WIDTH_CSS`);`reserveEndWidth` 是尾端預留,不傳就同 `reserveArrowWidth`
  回傳 `linear-gradient` 字串。`reserveArrowWidth` > 0 時,箭頭底下那一段全透明、淡出從箭頭內緣開始(箭頭是透明底的圖示鈕,底下露字會疊在一起);= 0 時直接從邊緣淡出。
- `useScrollByPage(scrollRef)` → `(direction: 'left' | 'right') => void`
  點一次滑動 `clientWidth × SCROLL_PAGE_RATIO`,含 `behavior: 'smooth'`(減少動態時改瞬間,同下方「選到就露出來」那一條)。

### 元件

- `<OverflowScrollArrow direction onClick>`
  - Root: `<Button variant="text" size="sm" iconOnly>`
  - Icon: `ChevronLeft` / `ChevronRight`
  - aria-label 內建繁中(「向左捲動」/「向右捲動」)
  - **絕對定位**在容器 `left-0` / `right-0`,`pointer-events-none` 外層 + `pointer-events-auto` 內層(讓 mask 下方仍可滑動)
- `<OverflowMenuTriggerButton aria-label>` (forwardRef)
  - Root: `<Button variant="text" size="sm" iconOnly>`
  - Icon: `ChevronDown`
  - 必填 `aria-label`(直接傳給 Button 的 `aria-label`,無 `label` alias;由消費者決定,例如「頁籤選單（共 5 個）」)
  - `forwardRef` + `...props` spread 讓 Radix `DropdownMenuTrigger asChild` 可以接管

- **讀屏名稱換字(2026-11-29)**:`OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS`(左右箭頭預設字的唯一住處)、`HorizontalOverflowLabels`(⌄ `overflowMenu(count)` + `scrollLeft` / `scrollRight`)、`useHorizontalOverflowLabels(componentKey, defaults, overrides)`(每個鍵 = 元件 `labels` → I18nProvider `<componentKey>.<鍵>` → 預設;函式鍵同一條路,2026-12-01 起 I18nProvider 收函式;`../../lib/i18n/README.md`「Fallback chain」)。三個消費者一律把解析後的字傳進 arrow / trigger 的 `aria-label`:Tabs(componentKey `tabs`)、ChipGroup(`chip`)、FileViewer 縮圖列(只經 `labels.scrollLeft` / `scrollRight`)。

> **元件保證行為:auto-Tooltip**——`OverflowScrollArrow` 與 `OverflowMenuTriggerButton` 都是 `iconOnly` + string `aria-label` + 非 `asChild`,因此都會觸發 Button 內建的 auto-Tooltip wrap(`button.tsx` iconOnly auto-Tooltip wrap)。亦即 hover 時 arrow / trigger 會自動冒出對應 `aria-label` 的 tooltip(「向左捲動」/「向右捲動」/「頁籤選單（共 N 個）」),共享全域 `Tooltip` 的 delay 與 warm-up。`DropdownMenuTrigger asChild` 仍正常運作:Radix 的 `asChild` 由 Trigger 自身消費(套到 `OverflowMenuTriggerButton` 的 forwardRef),不會傳成 Button 的 `asChild` prop,所以 tooltip wrap 與 trigger 接管互不衝突。

### 選到就露出來(`useRevealSelected`)

`useRevealSelected(scrollRef, { itemSelector, selectedAttribute, reserveArrowWidth })` —— 水平溢出那一排「使用者剛動到的那一項」一律**置中**,兩端到底時**夾住**(不留空白)。這是本 module 唯一的揭露 primitive,消費者不得自己寫 `scrollIntoView` / `scrollLeft`。

**對齊方式 B(一律置中)的出處**:user 2026-11-11(逐字節錄;第一則後面還有一句「不可能世界級的設計那麼少選 b吧？」)「Chip 的問題確保有找到root cause，並修 root cause，然後我覺得 B比較好吧？」、「「我建議 A。你還是想要 B 也完全可以，根因的修法三種都一樣。」都先B」。(A = 剛好露出 + 可讀邊距,是 AI 當時的建議;user 選 B。)

**為什麼是共用的一支、看選中狀態而不看輸入來源**:把捲動寫在某一種輸入的處理程式裡,其他輸入就漏掉。2026-11-11 前只寫在 ⌄ 選單:直接點半露的項目不會捲;方向鍵只剩瀏覽器的 focus 捲動,而 Chromium 對水平「部分可見」的項目不捲,選中的分頁可以整顆落在箭頭與淡出底下。

下表是**【AI 推導】**的觸發規則(user 2026-11-11 定的只有「都先B」= 一律置中、兩端夾住;什麼時候捲由 AI 依「選到就露出來」與 M37 推導,未經 user 逐條確認):

| 觸發 | 判定方式 | 動畫 |
|---|---|---|
| **選中狀態改變**(滑鼠點、鍵盤 Space / Enter、Tabs 方向鍵自動啟用、⌄ 選單選取、consumer 程式改 value;**新加進來的項目一掛上去就是選中**也算,2026-11-12 補) | 看項目上的選中屬性(`selectedAttribute`)與新加入節點(childList),不看事件來源。一次只有一項變成選中 → 揭露它;沒有項目變成選中、只有一項被取消(多選 Chip 點掉)→ 揭露被點掉的那一項;一次多項變成選中(批次)→ 不捲 | smooth |
| **鍵盤焦點移到項目上**(`:focus-visible`;Chip 方向鍵只移焦點、Tab 進入整組、Tabs 手動啟用) | 滑鼠點擊帶來的焦點不算(那一下由上一列處理);點輸入框瀏覽器也判 `:focus-visible`,所以滑鼠按著時一律不算 | smooth |
| **容器尺寸改變**(含掛載後第一次排版) | 揭露上一次揭露的項目;還沒有就揭露唯一的選中項;多選且沒動過 → 不捲;**上一次揭露之後使用者自己捲過 → 不捲**(2026-11-12 補:不搶回使用者的捲動位置;「自己捲過」= 上一次揭露之後有使用者的捲動輸入:滾輪、觸控、在捲軸 / 容器空白處按下、箭頭翻頁;不看 scroll 事件,因為容器變窄時瀏覽器把位置夾回範圍內也會發 scroll 事件) | 無 |
| **被前面的項目推出去**(容器沒變,前面的變寬、增減、換順序、字型晚到;2026-12-26 BL-1320 補,【AI 推導】) | 對象同上一列。**被推之前整顆看得到、之後看不到** → 揭露;還整顆看得到 → 不動;使用者自己捲走、本來就看不到 → 不拉回來。按住時不捲、放開那一刻再判一次,不動焦點 | 無(在繪製前補回,看起來沒有動過;上一次揭露還在平順捲動時,照樣平順地改去新的位置) |

- **置中與夾住**:目標捲動量 = 項目中心 − 可視寬 / 2,夾在 `[0, scrollWidth − clientWidth]`。夾住時項目落在靠那一端的半邊,該端沒有箭頭與淡出,因此仍完整可讀。
- **遮擋**:置中時項目兩側各留出 `reserveArrowWidth + FADE_WIDTH`(scroll 模式 = 箭頭實際寬 + 16,md 44px、lg 48px;menu 模式 16px)以外的空間就完整可讀;項目比「可視寬 − 兩側遮擋」還寬時改把開頭對齊左側可讀邊(【AI 推導】邊界保護:置中會兩頭都被切,對齊開頭至少讀得到標籤開頭;DS 內目前沒有這麼寬的項目)。
- **`prefers-reduced-motion: reduce`**:smooth 一律改瞬間。
- **連點只算一下**:點到的那一項捲去中間,滑鼠底下就換成別項;連點的第二下以後落在別項上 → 不選它,焦點也不搬(同一項連點照舊)。次數用瀏覽器給的(`MouseEvent.detail`),鍵盤與 ⌄ 選單不受影響。理由與出處同 `../../components/TimePicker/time-picker.spec.md`「連點只算一下」【AI 推導】。
- **只捲這個容器**(`scrollTo`),不用 `scrollIntoView`(後者會連帶捲動頁面與其他可捲動的祖先)。祖先在做縮放動畫(Dialog / FileViewer 進場)時,量到的寬度先換回版面像素再算。
- **消費者宣告**:Chip `[data-slot="chip"]` + `data-state=on`;Tabs `[role="tab"]` + `aria-selected=true`;FileViewer 縮圖列 `[data-thumb-index]` + `aria-current=true`。項目沒有「選中」就不傳 `selectedAttribute`,只跟鍵盤焦點:篩選面板窄到條件列要左右捲時(只有條件列捲),停到的控件沒有看得完整才捲進來(`../../components/DataTable/data-table.spec.md`「工具面板的寬度」)【AI 推導 2026-12-27】。`reserveArrowWidth` 與同一排 `buildFadeMask` 傳的值相同。
- **閘**:`scripts/gates/browser/overflow-reveal-selected-invariant.mjs`(`npm run test:overflow-reveal-selected`)—— 五排 × 點半露的項目 / 方向鍵 / ⌄ 選單 / 縮放 / 被前面的推出去,剛動到的那一項中心在容器中心 ±2px(兩端夾住另判)且完整可讀;掛載那一次、新加入的已選項目、「捲過不搶回」用閘自己的夾具頁量。量測時機、自備幾何、對照組寫在該檔檔頭。

**被推出去時別家怎麼做**(2026-12-26 逐字讀發行檔):[MUI](https://www.npmjs.com/package/@mui/material/v/9.6.0) `Tabs/Tabs.js:606-609`、`:659-662`(每個分頁的尺寸變了就重算底線,底線變了就把選中的捲進來)、[rc-tabs](https://www.npmjs.com/package/rc-tabs/v/15.7.0) `es/TabNavList/index.js:527-529`(選中的位置變了就捲)、[Vuetify](https://www.npmjs.com/package/vuetify/v/4.4.2) `lib/components/VSlideGroup/VSlideGroup.js:124-135`(內容寬變了就捲)都會捲回來;三家都不分使用者有沒有自己捲走,DS 照上一列的「捲過不搶回」分。

**對照**(2026-11-11 讀 37 套):預設置中的 8 套全是行動端(例:Android [`TabLayout.java` `calculateScrollXForTab`](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/tabs/TabLayout.java)),桌面網頁 17 套預設「剛好露出」(例:MUI [`Tabs.js` `scrollSelectedIntoView`](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Tabs/Tabs.js))。本 DS 桌面也置中,是 user 看過這份對照之後的決定(上面那句「…都先B」),不拿桌面慣例改回。

### Hook re-export

為了消費者只 import 一處,本 module re-export `useScrollEdges` / `useOverflowIndices` from `hooks/use-overflow-items.ts`。箭頭疊在內容上、放不下時旁邊不會多出東西的(FileViewer 縮圖列)用 `useOverlaidScrollEdges`,少帶一份判定。

放不放得下、箭頭與淡出該不該在:容器或內容的寬變了就重算(字型晚到、間距跟著密度換時容器寬不變,也算;BL-1307)。

> **`useOverflowIndices` 目前 0 consumer(reserved primitive)**:它是「動態算溢出 index」用的(哪幾個放不下);Tabs / Chip 的 `menu` 永遠列出全部,不需要。收進「…」的工具列用同檔的 `useOverflowCollapse`(`../action-bar/action-bar.spec.md`「量法」段)。執行中加減項目、變寬變窄都會重算;「…」鈕放在容器旁邊、有溢出才出現就好,不用登記,也不必替它留位。要用它的消費者自己負責鍵盤焦點(roving tabindex),hook 不保證(`hooks/use-overflow-items.ts` jsDoc)。

---

## 消費者架構

本 module 提供的是**樂高**,不是**組裝好的玩具**。消費者需要自己把外層容器、Radix primitive(TabsPrimitive / ToggleGroupPrimitive)、fade mask、arrows、menu trigger、DropdownMenu 拼起來。

### 為什麼不做成封閉的 `<HorizontalOverflowContainer>`?

- Tabs 的 separator owner 是 **Tabs 自己**(none 模式 = list 的 border;scroll / menu 模式 = 畫在遮罩外的那一條,list border 只留透明列給選中底線疊合 —— 見下方「典型 scroll 模式組裝」後的遮罩註),Chip 的 boundary owner 是**各 item**;本 module 的 primitive 都不畫分隔線,只負責 overflow orchestration。責任歸屬不同，不能藏進同一個封閉 container prop。確切 utility、DOM 結構與歷史瀏覽器修復由 `tabs.tsx` / `chip.tsx` source comments 與 regression checks 擁有。
- Tabs 用 `TabsPrimitive.List` 作為 inner list;Chip 用 `ToggleGroupPrimitive.Root`
- Tabs 用 `DropdownMenuItem + selected`(單選;產品可經 `renderOverflowMenu` 換成自己的 Popover 面板,`../../components/Tabs/tabs.spec.md`「⌄ 面板內容」);Chip 單選同 Tabs、多選用 `DropdownMenuCheckboxItem`(`../../components/Chip/chip.spec.md`「menu」段)
- Tabs 有 `gap-[var(--layout-space-loose)]`;Chip 有 `gap-2`

把這些差異塞進一個 container prop 只會讓 API 變成 bag of flags。**讓 consumer 組裝,但強制消費 canonical primitive**,是更乾淨的做法——跟 `item-anatomy` module(`patterns/element-anatomy/item-anatomy.tsx`)提供 `ItemPrefix` / `ItemLabel` / `ItemIcon` 但不做「ItemRow 容器」是同一個設計哲學。

### 典型 scroll 模式組裝

```tsx
import {
  useScrollEdges,
  useScrollByPage,
  buildFadeMask,
  ARROW_BUTTON_WIDTH_CSS,
  OverflowScrollArrow,
} from '@/design-system/patterns/horizontal-overflow/horizontal-overflow'

const { scrollRef, atStart, atEnd, canScroll } = useScrollEdges<HTMLDivElement>()
const scrollByPage = useScrollByPage(scrollRef)
const maskImage = buildFadeMask({
  canScroll, atStart, atEnd,
  reserveArrowWidth: ARROW_BUTTON_WIDTH_CSS,   // 箭頭實際寬(跟著密度),不寫數字
})

return (
  <div className="relative">
    {/* 跨整排的分隔線畫在遮罩外、排在捲動容器前面(Tabs:TabsOverflowBaseline);沒有跨整排分隔線的消費者(Chip)不用 */}
    <div aria-hidden data-tabs-baseline className="pointer-events-none absolute inset-x-0 bottom-0 border-b border-divider" />
    <div
      ref={scrollRef}
      className="overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ maskImage, WebkitMaskImage: maskImage }}
    >
      {/* border-b 只留透明的 1px 列給選中底線疊合(TABS_OVERFLOW_LIST_CLASS = min-w-full border-transparent) */}
      <TabsPrimitive.List className={cn(TABS_LIST_BASE, TABS_OVERFLOW_LIST_CLASS)}>...</TabsPrimitive.List>
    </div>
    {!atStart && canScroll && <OverflowScrollArrow direction="left" onClick={() => scrollByPage('left')} />}
    {!atEnd && canScroll && <OverflowScrollArrow direction="right" onClick={() => scrollByPage('right')} />}
  </div>
)
```

> **遮罩會吃掉畫在捲動容器裡的分隔線(2026-11-17)**:`mask-image` 淡化的是捲動容器的整個內容,含裡面元素的 border。所以「跨整排、要連成一條」的分隔線(Tabs 的灰色底線)**不得**畫在捲動容器裡,改由外層畫一條(absolute 貼底、橫跨淡出區與箭頭 / ⌄ 底下),DOM 排在捲動容器前面 —— 捲動容器有遮罩時自成疊放層、沒有遮罩時項目本身是 relative,兩種情況項目都畫在線之上(Tabs 選中 2px 底線不被蓋)。項目**自己的**邊框(Chip 外框)跟著項目一起淡出是預期行為,不在此列。修法前 Tabs scroll 模式右箭頭底下沒有線、menu 模式淡出那段斷一格;閘 `scripts/gates/browser/header-tabs-slot-invariants.mjs` W1-連續 逐點量那一列的像素。Tabs 端的契約在 `tabs.spec.md`「TabsList 容器寬度」。

> **箭頭卸載時的焦點接力(2026-09-29,待辦總帳 OE26)**:箭頭是條件渲染,鍵盤使用者按到底的那一下焦點正停在它上面;`OverflowScrollArrow` 在 layout-effect cleanup(React 拿掉節點之前)看到焦點在自己身上,就交給同容器另一側箭頭,兩側都沒有(內容不再溢出)就交給捲動容器(`useScrollEdges` 在容器上標 `data-overflow-scroller`,必要時補 `tabindex=-1`)。消費者不用多傳任何東西;同 BulkActionBar / Dialog 的 return-focus 契約。**`menu` 的「⌄」同一條**:焦點在它或它打開的選單裡、容器變寬到放得下而「⌄」不見了 → 焦點交給捲動容器,不掉到最外層(閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-unfolded-menu)。閘:`horizontal-overflow.stories.tsx`「到底時焦點交給另一側箭頭」play。

> **雙軸 overflow contract(2026-05-19 codify)**:啟用水平捲動時必同時抑制垂直捲動，避免 CSS overflow 軸計算讓 active indicator 進入非預期的垂直 scroll range。確切 utility 由各 consumer source 擁有([來源](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/internal/components/UnderlineTabbedInterface.module.css#L12-L23))。

### 典型 menu 模式組裝

```tsx
import {
  useScrollEdges,
  buildFadeMask,
  OverflowMenuTriggerButton,
} from '@/design-system/patterns/horizontal-overflow/horizontal-overflow'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent } from '@/design-system/components/DropdownMenu/dropdown-menu'

const { scrollRef, atStart, atEnd, canScroll } = useScrollEdges<HTMLDivElement>()
const maskImage = buildFadeMask({ canScroll, atStart, atEnd, reserveArrowWidth: 0 })

return (
  <div className="relative flex items-stretch">   {/* items-stretch:⌄ 容器與捲動區同高;relative 給分隔線定位 */}
    {/* 分隔線一條畫到底(橫跨捲動區與 ⌄ 底下),在遮罩外、排在捲動容器前面;⌄ 容器不再自帶 border-b */}
    <div aria-hidden data-tabs-baseline className="pointer-events-none absolute inset-x-0 bottom-0 border-b border-divider" />
    <div ref={scrollRef} className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden ..." style={{ maskImage, WebkitMaskImage: maskImage }}>
      <TabsPrimitive.List className={cn(TABS_LIST_BASE, TABS_OVERFLOW_LIST_CLASS, canScroll && 'pr-[var(--layout-space-loose)]')}>...</TabsPrimitive.List>
    </div>
    {canScroll && (
      <div className="shrink-0 pb-px flex items-center">   {/* 緊接捲動區:最後一個字到 ⌄ 的 loose 放進捲動內容(上面 list 的 pr),捲動中的分頁一路捲到 ⌄ 左緣才被切(scroll-area.spec.md「捲動區撐到邊界」);pb-px:讓出分隔線那一列,⌄ 與分頁文字同一條中線 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <OverflowMenuTriggerButton aria-label={`頁籤選單（共 ${items.length} 個）`} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">...</DropdownMenuContent>
        </DropdownMenu>
      </div>
    )}
  </div>
)
```

---

## 邊界案例

- **內容塞得下(`canScroll=false`)**:`buildFadeMask` 回傳 `undefined`(無 mask),消費者依 `canScroll` 條件不渲染 arrows / menu trigger(Tabs / Chip 組裝範例皆如此)——items 為 0 或恰好全部塞進容器同理,overflow affordance 完全不出現
- **鍵盤操作**:arrow / trigger 都是標準 `<Button>`(Tab 聚焦、Enter / Space 觸發);menu 開啟後的 Escape / 方向鍵由消費者的 `DropdownMenu`(Radix)own,本 module 無自訂 keyboard handler

---

## 禁止事項

❌ **禁止** 在其他元件抄一份 `ScrollArrow` 或 `buildFadeMask`——import 本 module 的版本。
❌ **禁止** 用 item 自身的視覺語言(chip shape、tab underline、segmented border 等)渲染 overflow trigger。trigger 永遠是 text button。
❌ **禁止** 重新定義 `FADE_WIDTH` / `ARROW_BUTTON_SIZE` / `ARROW_BUTTON_WIDTH_CSS` / `SCROLL_PAGE_RATIO`,也禁止在消費者裡寫死箭頭寬的數字(箭頭跟著密度變寬窄,寫死 = 某個密度下箭頭內緣外多一段全透明或箭頭底下露字)。有調整需求來改這裡一處,全系統同步。
❌ **禁止** 在消費者裡自己寫 `scrollIntoView` / `scrollLeft` 去揭露選中項,或只在某一個輸入路徑(例如選單處理程式)裡捲 —— 用 `useRevealSelected`,它看選中狀態,所有輸入同一條(2026-11-11 根因正是「只寫在選單處理程式裡」)。

---

## 消費者清單(跟 item-anatomy 同步維護)

- `components/Tabs/tabs.tsx` — `overflow="scroll" | "menu"`
- `components/Chip/chip.tsx` — `layout="scroll" | "menu"`
- `components/FileViewer/file-viewer.tsx` — Filmstrip(直接組裝 `useScrollEdges` / `useScrollByPage` / `useRevealSelected` / `buildFadeMask` / `OverflowScrollArrow`)
- 三個消費者的 scroll / menu 模式都呼叫 `useRevealSelected`(「選到就露出來」)

**Non-consumers**(明文不捲,做法見「一排東西放不下時怎麼辦」):
- `components/Steps/steps.tsx` — 水平版只截斷步驟名,不溢出(`steps.spec.md`「水平版步驟名放不下」「水平模式無 content」)
- `components/SegmentedControl/*` — 拒絕 overflow / scroll、最多 5 個(`segmented-control.spec.md`「規模限制與邊界案例」)
- `components/Pagination/*` — 逐階省略,不捲(`pagination.spec.md`「為什麼不捲」;2026-09-10 撤銷舊「最後一階橫向可捲」例外的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」)

新消費者必須加到這個清單,並且**只從本 module import** overflow 相關的 primitive,不允許自己複製。

---

## 反向引用

- `hooks/use-overflow-items.ts` — 底層 scroll / overflow 計算 hooks(本 module re-export)
- `components/Button/button.tsx` — text variant 的 canonical 樣式
- `components/DropdownMenu/dropdown-menu.spec.md` — menu item 的 selection 指示器規則

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `chip.spec.md`
- `file-viewer.spec.md`
- `overflow-indicator.spec.md`
