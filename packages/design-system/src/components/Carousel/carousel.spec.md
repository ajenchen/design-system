---
component: Carousel
family: composite
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isStructural
benchmark:
  - Embla Carousel (shadcn underlying lib,[shadcn carousel.tsx#L5-L7](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/carousel.tsx#L5-L7) 直接 import `embla-carousel-react`): github.com/davidjerleke/embla-carousel
  - Ant Design Carousel: github.com/ant-design/ant-design/tree/master/components/carousel
---


# Carousel 設計原則

## 定位

Carousel 用於在**有限空間內輪播同類視覺內容**——單次只顯示一張 slide，使用者透過箭頭 / 指示點 / 拖曳切換至同類的其他視覺（圖片、產品照、使用者評語卡）。

基於 `embla-carousel-react` v8 engine + shadcn Carousel 的 API 結構（`CarouselContent` / `CarouselItem` / `CarouselPrevious` / `CarouselNext`,[shadcn carousel.tsx#L234-L241](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/carousel.tsx#L234-L241)），並依本 DS 的視覺慣例擴充 `CarouselDots`。

**Layout Family**:非上述 family — composite / multi-section(輪播容器 + content + 箭頭浮層 + dots,自 own layout)。

---

## 世界級對照

- **Ant Design Carousel**:dots 在底部中央的慣例來源(`dotPlacement` 預設 `bottom`,[index.en-US.md#L39](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/index.en-US.md#L39);點列 `justifyContent: 'center'`,[style/index.ts#L253](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/style/index.ts#L253))
- **不選 Swiper**:它有 3D 效果、虛擬化、縮放等模組([Swiper API](https://swiperjs.com/swiper-api)),本 DS 只用在 hero banner / 產品照 / 評語卡,用不到;Embla 較輕、可 tree-shake

---

## 何時用

- **Hero banner**:首頁 3–5 張大圖輪播(Airbnb city destinations、Netflix 精選)
- **Product image gallery**:單一商品 3–6 張不同角度 / 情境照(例:電商商品頁的多角度商品照)
- **Testimonial / review cards**:3–5 張 customer quote 卡片(例:SaaS 官網首頁的客戶推薦);箭頭不能壓在字上,放外側或把文字內縮,見「箭頭覆蓋範圍(canonical)」
- **Onboarding walkthrough**:3–5 步驟的 illustration 介紹(一次看一張,按順序推進)

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 互斥切換**命名視圖**(「總覽 / 成員 / 設定」) | `Tabs` | Tabs 的每個 view 是獨立資料與結構;Carousel 的每張是同類視覺的多張 |
| 水平**列表捲動**(聊天室表情、卡片 chip) | `ScrollArea` / 自訂橫向滾動 | Carousel 是 snap-to 一次一張;列表是自由捲動,使用者可停在任意位置 |
| **Gallery 總覽**(超過 7 張圖) | Grid(`grid grid-cols-*`)| Carousel 使用者找不到特定項;Grid 一眼看全,可直接點 |
| **資料表格** / 可排序列表 | `DataTable` | 表格需要 columns / sorting / filtering,carousel 無此 affordance |
| 兩個切換項 | `SegmentedControl` / `Switch` | 兩項輪播沒意義,直接二選一更清楚 |

---

## 與 Tabs 的分界(SSOT)

Tabs 和 Carousel 都能「按順序切換下方內容」,差在內容有沒有名字:

| | Tabs | Carousel |
|---|---|---|
| 內容 | 每個 tab 是**獨立命名的視圖**,結構可以不同(各有自己的標頭、工具列、表格) | 每張是**同類視覺的多張**(3 張城市橫幅、4 張產品照、5 張評語),**不需命名** |
| 切換 | **依名稱直接跳**:點「設定」直接去,不經過「成員」 | **按順序推進**;dots 雖可跳,仍是「第 2 張 / 第 3 張」的概念 |
| 版面 | section 標題等級的導覽,佔容器頂部一整行、底部 border 延伸 | 展示內容的容器,疊在照片上時箭頭滑過才出現、dots 疊在圖上,不佔版面 |

### Fallback 判斷

- 每個項目**有獨立標題且內容結構不同** → **Tabs**
- 每個項目**是同類視覺的多張** → **Carousel**
- 一眼要看到所有項目 → 都不是,用 **Grid**

### 灰色地帶

| 情境 | 選擇 | 理由 |
|------|------|------|
| 首頁 3 張「熱門商品 / 熱門文章 / 熱門活動」切換 | **Tabs** | 三塊內容結構不同,每塊都有命名 |
| 首頁 3 張「春季新品」大圖輪播 | **Carousel** | 同類視覺(都是春季新品圖),無需命名 |
| 商品頁 4 張「外觀 / 細節 / 包裝 / 使用情境」 | **Carousel** | 都是同一商品的不同照片,屬同類視覺 |
| Dashboard「本週 / 本月 / 本季」KPI 圖表 | `SegmentedControl` | 切的是 chart 維度,不是視覺輪播 |

---

## 結構

```
<Carousel orientation="horizontal">
  <CarouselContent>              ← overflow-hidden + flex container
    <CarouselItem />             ← 單張 slide(basis-full,可改為 basis-1/3 多張並排)
    <CarouselItem />
    ...
  </CarouselContent>
  <CarouselPrevious />           ← 左箭頭(hover-only,鍵盤聚焦時強制顯示)
  <CarouselNext />               ← 右箭頭
  <CarouselDots />               ← 底部中央 dots(scrollSnaps > 1 才渲染)
</Carousel>
```

---

## 配色:疊在照片上,或放在頁面上

只看 `arrowPlacement`,不另外設定顏色或主題:

| `arrowPlacement` | 投影片 | 箭頭 | 指示點 |
|---|---|---|---|
| `inside`(預設) | 照片、影片 | 固定深色底白圖示:深色主題的浮層底 85%(`bg-surface-raised/85`)、沒有邊框 | 固定白色:現張 100%、滑過 85%、其他 65% |
| `outside` | 文字卡 | 一般的 Button tertiary | 頁面的字色:`foreground`、`fg-secondary`、`fg-muted` |

- **照片上固定,不跟頁面的深淺色變**,因為照片不會跟著變。兩種擺法的形狀、大小、間距、命中區都相同,指示點都沒有墊底。
- **箭頭跟現張的指示點同一個顏色**(都是 `foreground`)。照片上永遠是白色,滑過、按住由底疊一層表示;放外側的滑過照一般的 tertiary。
- **照片上只是標 `data-theme="dark"`**(整排指示點、兩顆箭頭各一次),`foreground` / `fg-secondary` / `fg-muted` 就換成白色的那一套,不另外寫白色或透明度。點當成圖示畫(`text-*` 給色、`bg-current` 填滿,`../../tokens/color/color.spec.md`「跨 family 借用是 smell」)。
- **照片由產品挑**:指示點與箭頭不判斷照片明暗,也不替照片加遮罩。底部中央(垂直輪播 = 右側中央)不要太亮,左右兩側不放臉、商品重點或字;照片上要疊字,投影片自己在下緣加由透明到深色的漸層(同設計原則「箭頭與指示點如何顯示」的照片)。

來源:user 2026-12-22「都沒有墊底」「照片上的圓點一律用白色，且是有透明度的ds 白色token，其實非照片上的也是可以SSOT 有透明度的foreground, secondary,muted token」「所以照片上不會在有設定主題模式的設計，反正操盤手自己調整素材去確保畫面不會被UI吃掉就好」;按鈕的底與箭頭顏色的原話在 `../../tokens/color/color.spec.md`「Surface 分層」。

---

## Arrow 行為

### hover-only 顯示(本 DS 視覺慣例)

預設 arrow **opacity-0**,滑鼠移進輪播(`group-hover/carousel:opacity-100`)才浮現。

- **為什麼不永遠可見**:carousel 內容(大圖 / 產品照)是主視覺,常駐箭頭會干擾閱讀
- **a11y 例外**:用鍵盤聚焦到箭頭時強制顯示(wrapper `has-[:focus-visible]:opacity-100`),否則鍵盤使用者看不到焦點在哪。不用 `focus-within`:滑鼠點箭頭也會讓它成立,指標移開後箭頭一直蓋在圖上(理由的住所 = `../../patterns/element-anatomy/item-anatomy.tsx` `SUFFIX_HOVER_REVEAL_BY_GROUP` 的 JSDoc;閘 `scripts/tests/test-hover-revealed-affordances.mjs`)
- **邊界**(沒開循環 `opts.loop` 時):`inside` 的箭頭到端點直接收起、不佔點擊(`outside` 有兩張以上時不收,見「箭頭在外側」),不顯示停用的樣子,避免視覺噪音。**例外:用鍵盤按到端點的那顆留著**,轉成「可聚焦的停用」(`aria-disabled` + `data-disabled-focusable`,`../Button/button.tsx`),焦點框看得見(WCAG 2.4.7),焦點離開才轉回原生 `disabled` 並收起;滑鼠按到端點的當場收起。規則住 `ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」〔UD-U1021-28〕,程式 `carousel.tsx` `arrowWrapperClass`

### 箭頭覆蓋範圍(canonical)

箭頭可以蓋在圖片、影片、漸層或純色底上,**不得壓在文字資訊上面**(標題、內文、評語、商品說明、圖說):文字是主訊息,被蓋住就讀不完。

**修法(若發生)**:目標是留一塊完整、不被箭頭蓋住的閱讀區。整張是文字卡 → 把箭頭移到 carousel **外側**(`<Carousel arrowPlacement="outside">`,見「箭頭在外側」),或把文字區域左右內縮、避開箭頭覆蓋區,兩種都可以;照片、影片上疊字(一律用 `inside`)→ 只能內縮。離箭頭多遠還沒有定(BL-967),要先看過圖再定;在那之前由每個畫面自己決定【AI 推導】。

### 箭頭在外側(`arrowPlacement="outside"`)

投影片是文字卡(顧客評語、公告卡)時用;照片一律用 `inside`。左右(垂直輪播 = 上下)各讓出一顆箭頭加 `--layout-space-loose`(md 16 / lg 24;箭頭與投影片是並列的兩塊)的位置,箭頭不蓋內容,所以**一直看得到**;到端點顯示停用、不消失(只有一張時例外,見「邊界狀態」)—— 「hover-only」是為了不擋照片,這裡沒有東西要讓。預設 `inside` 照上方規則。距離:user 2026-12-22「然後左右箭頭距離卡片loose?」(問句;修前固定 12)。來源:user 2026-12-22「我認為輪播元件可以照你建議」(14-018)。

**文字卡的內距**:上 `tight`、左右 `loose`,跟其他卡片同一套;下方是例外,用 `bottom` —— 指示點疊在投影片底緣上,下方若跟上方同值,字會被點壓到。只有一張、不畫指示點的卡片不適用這個例外。【AI 推導 2026-12-22:只把範例已定案的做法寫清楚,畫面不變】

### 視覺規格

- **基於 DS Button**:`<Button variant="tertiary" size="md" iconOnly />`(default,可覆寫,見「Arrow Props」);尺寸 = `--field-height-md`(md 32 / lg 36)的正方形,滑過、焦點全照 Button tertiary。例外只有兩個:形狀(下一條)、疊在照片上時的底色與邊框(見「配色」)
- **形狀 documented 例外**:`rounded-md` → **`rounded-full`**。疊在媒體上的控件要跟矩形畫面清楚分層,圓形也讓圖示四周留白相同。**不傳染**:其他元件的 Button 仍走 rounded-md
- 為什麼 tertiary:`bg-surface` + `border-border`、無陰影,hover 僅改 text/border 為 `primary-hover`——無 bg-hover tint,視覺最輕,不搶 media 權重;secondary 的框與字都是主色、primary 整顆是主色底,都比較搶眼,不合適
- **疊在照片上的底色與邊框**(靜止、滑過、按住):見「配色」,為什麼可以半透明、對比多少住 `../../tokens/color/color.spec.md`「Surface 分層」。產品換了 `variant` 就照那個 variant 自己的底與框
- **定位與可見性都在外層 `<div>`**(`wrapperClassName`),Button 本身不做(職責分離)

### Arrow Props(API 契約,2026-07-18 決策14)

`CarouselPrevious` / `CarouselNext` 開放**完整 Button props**，因為兩者就是帶方向與定位預設的 DS Button wrapper。consumer 可換 `variant` / `size`、綁 analytics `onClick`、傳 `data-*` / `id`:

| Prop | 指向 | 說明 |
|------|------|------|
| `className` | **箭頭按鈕本身** | 疊在 DS default(`rounded-full` 等)之後,可覆寫按鈕樣式(className 指按鈕,非 wrapper) |
| `wrapperClassName` | **定位層 wrapper** | 絕對定位 + hover-only 顯示層的 className(換位置 / 顯示邏輯用) |
| `variant` / `size` | 箭頭按鈕 | default `tertiary` / `md`,可覆寫。照片上的深色底白圖示只給 `tertiary`;換成別的 variant 就照那個 variant 在頁面上的樣子,跟著頁面的深淺色 |
| `startIcon` | 箭頭按鈕 | default `ChevronLeft` / `ChevronRight`,可覆寫圖標 |
| `onClick` | 箭頭按鈕 | 與內部 `scrollPrev/Next` **compose**(先導覽再呼叫 consumer handler;analytics 用) |
| `disabled` | 箭頭按鈕 | 與邊界態 **compose**(`!canScroll* \|\| disabled`;consumer 可強制 disable,不可強制在邊界 enable) |
| `iconOnly` | — | 固定 `true`(箭頭恆 icon-only),不可覆寫 |

---

## Dots indicator

### 何時渲染

`scrollSnaps.length > 1` 才顯示——只有一張時無需 dots,自動 `return null`。

### 位置與互動

- 底部中央:水平置中、貼齊媒體底緣疊於其上(定位 class 見 `.tsx`);垂直輪播改在右側中央直排(user 2026-12-22「我認為輪播元件可以照你建議」,14-016;見「Orientation」)
- 間距:`gap-1.5`(6px)
- 點擊:`scrollTo(i)` 直接跳該張
- 鍵盤:每個 dot 是 `<button>`,`Tab` 可進入

### 指示點的命中區(「點」的例外,2026-09-24 逐案裁定)

本 DS 的預設是**命中區恆等於懸停回饋的形狀**,唯一的例外是「可視形狀先天當不了目標的線與點」——
跨元件契約與那條例外的四個條件在 `../../../ds-canonical/references/hit-area-canonical.md`,本節不重述條文,只逐案交代這一顆點。

**為什麼吃得到例外**:指示點的可視形狀是 **6×6 的圓**(現張加寬成 24×6),6px 幾乎不可能瞄準;堅持相等等於宣告它不可用。

**外擴量**(`carousel.tsx#CarouselDots`,`before:-inset-y-[9px] -inset-x-[3px]`;垂直輪播兩軸對調):

| 軸 | 可視 | 外擴 | 命中 | 為什麼是這個數 |
|---|---|---|---|---|
| 垂直 | 6 | 上下各 **9** | **24** | 沒有鄰居可搶,上限只剩「不得越出宿主」:dots 條貼 `bottom-3`(12),往下 9 仍在 carousel 根之內(實測留 3) |
| 水平 | 6(現張 24) | 左右各 **3** | **12**(現張 **30**) | 點 6 + `gap-1.5`(6)→ 相鄰中心距 12,各外擴 3 剛好**相切、零重疊**;再寬就互搶點擊(hit-area-canonical「外擴不得蓋住別的可點目標」) |

24 不是從觸控尺寸建議推出來的(hit-area-canonical「本 DS 不採納觸控尺寸建議」)。

**世界級對照**:作法同 Bootstrap 的**單軸外擴**(`30×3` 的點上下各加 10px 透明 border,[v5.3.8 _carousel.scss#L175-L177](https://github.com/twbs/bootstrap/blob/v5.3.8/scss/_carousel.scss#L175-L177))。slick 把**盒**做成 20×20([slick-theme.css#L104-L125](https://github.com/kenwheeler/slick/blob/7b2b3a76def3309d235d9ad9683a8d82941896cd/slick/slick-theme.css#L104-L125))、Swiper 把**點**做成 8×8 不外擴([pagination.css](https://github.com/nolimits4web/swiper/blob/master/src/modules/pagination/pagination.css)):dots 疊在照片上,把點或盒做大會壓到畫面,不採。三家原始碼逐條對照與實測逐字住 `governance/archive/2026-12-23-spec-moved/carousel.md`。

### 視覺規格(photo overlay convention)

- **現張一定加寬**(6 → 24),顏色三階另見「配色」;滑過現張不變色。寬度變化比顏色變化更易辨識,對色弱使用者友善,同 Ant Design(選中加寬到 `dotActiveWidth`,[style/index.ts#L327-L331](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/style/index.ts#L327-L331));Swiper 選中只換色與不透明度([pagination.css#L95-L98](https://github.com/nolimits4web/swiper/blob/82cb393aaf3793c92bd31ae23006215c813ab984/src/modules/pagination/pagination.css#L95-L98)),不採。
- 完整尺寸 / 不透明度 / class 對照見 anatomy `ColorMatrix`(Dots 三態)+ `SizeMatrix`。

---

## Orientation

| Mode | 用途 |
|------|------|
| `horizontal` ★default | 99% 場景(hero banner / product image / testimonial) |
| `vertical` | 少見,用於長內容垂直輪播(影片 feed、垂直故事卡);範例目前沒有示範 |

`vertical` 時 `CarouselPrevious` / `CarouselNext` 自動旋轉 90° 並改為 `top-3` / `bottom-3`;`CarouselDots` 改到右側中央直排(`right-3`)、現張改成加高,命中區兩軸對調(user 2026-12-22「我認為輪播元件可以照你建議」,14-016)—— 底部中央是「下一張」的位置,留在那裡會被箭頭蓋住、按不到(Swiper 垂直方向的分頁點同樣放右側中央直排,[pagination.css#L100-L122](https://github.com/nolimits4web/swiper/blob/82cb393aaf3793c92bd31ae23006215c813ab984/src/modules/pagination/pagination.css#L99-L122))。

---

## 項目數量限制

**建議 ≤ 7 項**,hero carousel ≤ 5 張。再多,使用者不記得想看的那張在第幾張、要按幾次才到,dots 也擠到失去指示功能 → **改用 Grid**(一眼看全)或 **Gallery with thumbnails**(縮圖列表 + 大圖預覽)。

這是 UX 建議、不是元件限制:8 項以上 dots 仍按標準尺寸全數渲染,不會自動縮小、省略或停止渲染。

---

## A11y 預設

- 根容器 `role="region" aria-roledescription="carousel"`
- 每個 `CarouselItem` `role="group" aria-roledescription="slide"`,自動命名「第 N 張，共 M 張」(I18nProvider `carousel.slideLabel` 可換;傳 `aria-label` 時用傳的)
- Arrow `aria-label="上一張"` / `"下一張"`
- Dots 容器 `role="group"` + `aria-label="輪播指示器"`;每個 dot 為原生 `<button>`,`aria-label="跳至第 N 張"`,**目前這張的 dot `aria-current="true"`**(理由見下一段)
- 鍵盤:方向鍵照 orientation 切張(`horizontal` 用 `ArrowLeft` / `ArrowRight`;`vertical` 用 `ArrowUp` / `ArrowDown`;根容器 `onKeyDownCapture`),dots 可 `Tab` focus。下面兩種情況根容器不接手:
  - **投影片裡的文字輸入(輸入框 / 多行框 / 下拉 / 可編輯區)保留自己的方向鍵**:焦點在它們上面時,`←→` / `↑↓` 是移插入點、換選項;判斷式 = 全 DS 唯一那份 `src/lib/roving-list-keyboard.ts` `isTextEntryElement`(與「列上有小按鈕的一串」的「項目裡的輸入框保留自己的方向鍵」同一條,`ds-canonical/references/keyboard-model-canonical.md`;閘 `scripts/tests/test-roving-list-keyboard.mjs`「isTextEntryElement 的消費者」段)
  - **其他本來就用方向鍵的控件也不接手**:單選鈕、滑桿、分頁列、清單、表格、樹、數字調整、選單與下拉的觸發欄位(組合元件的判斷 = 同檔 `nestedCompositeOf`),以及從投影片開出來的浮層;帶 `Ctrl` / `Cmd` / `Alt` 的組合留給瀏覽器(閘:`scripts/gates/browser/overlay-shortcut-scope-invariant.mjs` 原始碼段)。

### 為何 dots 不用 tabs 模型(canonical,2026-06-12)

W3C APG carousel pattern 有兩條合法路:**tabbed**(dot `role="tab"` + slide `role="tabpanel"` + 完整 tabs 鍵盤契約)或 **grouped**(slide `role="group" aria-roledescription="slide"` + dots 為 group 內原生 button、現張標記)。本 DS 採 **grouped**(<https://www.w3.org/WAI/ARIA/apg/patterns/carousel/>),同 Embla 官方 Accessibility plugin(plain button + label,無 tab roles,<https://www.embla-carousel.com/docs/plugins/accessibility>)。理由:

1. **Embla snap ≠ slide**:`basis-1/3` 多張並排時 1 dot 對應 1 個 snap(多張 slide),tab↔tabpanel 1:1 對應不成立
2. **鍵盤契約衝突**:tabs pattern 要求方向鍵在 tablist 內移 focus(roving tabindex);本元件方向鍵 = 切張(根容器),兩者互斥

現張標記用 `aria-current="true"`,不用 APG 原文的 `aria-disabled`([carousel-pattern.html#L182](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/carousel/carousel-pattern.html#L182)「The picker button representing the currently displayed slide has the property aria-disabled set to true.」):兩者都合法,DS 內一致優先 —— 同類的 FileViewer 縮圖列就是 `group` + `<button>` + `aria-current`(`file-viewer.spec.md`「Filmstrip 規則」),Bootstrap 5 的 indicators 也是([carousel#indicators](https://getbootstrap.com/docs/5.3/components/carousel/#indicators))。

❌ **禁半套 tabs**(dot `role="tab"` + `aria-selected` 但無 `aria-controls`、slide 非 `tabpanel`)— 對 SR 宣告了不存在的 tabs 結構

### 減少動態

系統設了「減少動態」時換張直接到位、不滑(箭頭、dots、方向鍵同一條;`motion.spec.md`)。使用端在 `opts.breakpoints` 自己寫的斷點照留。

### 不加 auto-play(重要)

本 DS **不支援**自動輪播(不內建 `autoplay` plugin):超過 5 秒自動變動的內容必須可暫停(**WCAG 2.2.2 Pause, Stop, Hide**);畫面自己換張會打斷正在讀評語、看細節的人,讀屏與鍵盤使用者也追不上。

真的需要時,consumer 傳 `plugins={[Autoplay({ stopOnInteraction: true })]}` 自行引入 embla-carousel-autoplay,**必須同時提供暫停按鈕**(spec 不預設處理)。

---

## 視覺規則

- **箭頭、指示點**:見「視覺規格」「配色」;完整 state × token / class 對照見 anatomy(`ColorMatrix` Arrow + Dots 兩組 + `SizeMatrix`)
- **焦點框**:箭頭與指示點都走全域外描邊(`styles/base.css` 的全域規則,元件不寫任何 class);幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」。顏色:照片上的箭頭(`tertiary`;換成別的 variant 就跟著頁面)與指示點固定深色主題,焦點框也用深色主題的主色(`--ring`,比淺色主題亮),不跟頁面深淺色變;放在外側(文字卡)時照頁面【AI 推導,依 user 2026-12-22「照片上的圓點一律用白色」】

---

## 禁止事項

- ❌ **「何時不用」那張表的場景**(命名視圖、列表捲動、超過 7 張的總覽、資料表格、兩個切換項)
- ❌ **疊在內容上的 Arrow 永遠可見**(放外側的例外見「箭頭在外側」)——違反 hover-only 慣例,干擾主視覺
- ❌ **自動播放不提供暫停**(見「不加 auto-play」)
- ❌ **Dot 用顏色區分 active / inactive 而不變寬度**——色弱使用者無法辨識

---

## 邊界狀態

- **條件渲染的圖**(`{cond && <CarouselItem>}`):沒畫出來的不算進「第 N 張，共 M 張」;用 Fragment 包起來的逐張算(同 Steps)。
- **單一 item**:不畫 dots;箭頭兩端都到底,`inside` 兩顆都收起 → 純顯示單一 slide,consumer 不必手動判斷。`outside` 一樣:兩顆箭頭收起,讓出的位置也一起收掉,投影片用滿整個寬度。autoplay 在這時也無作用,embla-carousel 自動處理
- **零 items**:consumer 應在 items 為空時不 render Carousel(改用 `<Empty>`),本元件不自帶 empty state UI
- **中途換每張之間的距離**(`gap`、投影片的外距或內距、跟著密度或斷點變的間距):停的位置當場重算,停在最後一張仍貼齊尾端(BL-1316)。只換更外層的 CSS 變數、輪播自己的樣式與密度屬性都沒動時收不到,由產品呼叫 `api.reInit()`。
- **Loading**:Carousel API 無 loading prop；slide 內容與其遠端資料生命週期由 consumer own。
- **Dark mode**:疊在照片上的箭頭與指示點不變,放外側時跟著頁面換(見「配色」)

---

## 相關

- **Tabs**(`../Tabs/tabs.spec.md`)——互斥命名視圖的正確選擇(與 Carousel 的分界見本 spec 上方)
- **ScrollArea** / 自訂橫向滾動——自由捲動的列表場景(非 snap-to 輪播)
- **DataTable**(`../DataTable/data-table.spec.md`)——資料表格場景
- **HoverCard**(`../HoverCard/hover-card.spec.md`)——另一個 hover-only 顯示的 pattern 參考
- **Empty**(`../Empty/empty.spec.md`)——零 items 的 placeholder
- 本檔修訂沿革(`className` 改指按鈕的遷移、2026-09-29 前搶方向鍵、命中區三家對照表、焦點框訂正)逐字住 `governance/archive/2026-12-23-spec-moved/carousel.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `aspect-ratio.spec.md`
