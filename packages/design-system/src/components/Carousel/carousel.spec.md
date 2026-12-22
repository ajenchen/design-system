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

- **Embla engine**:本元件只包裝已採用的 carousel engine，DS API 擁有結構、按鈕與內容規範
- **Ant Design Carousel**:dots indicator 在底部中央的慣例來源(`dotPlacement` 預設 `bottom`,[index.en-US.md#L39](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/index.en-US.md#L39);點列 `justifyContent: 'center'`,[style/index.ts#L253](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/style/index.ts#L253))
- **Swiper**:獨立 library,功能遠超 DS 需求(3D effects / virtualization / zoom 等,[Swiper API](https://swiperjs.com/swiper-api) 的 Zoom、Cube / Coverflow / Flip / Creative Effect 各自成模組、參數 `virtual`「Enables virtual slides functionality」);本 DS 刻意**不選 Swiper**,因為 Embla 更輕量、tree-shakable,且本 DS 的 carousel 用途單純(hero banner / product image / testimonial),Swiper 的 feature 90% 不會用到,屬過度工程

---

## 何時用

- **Hero banner**:首頁 3–5 張大圖輪播(Airbnb city destinations、Netflix 精選)
- **Product image gallery**:單一商品 3–6 張不同角度 / 情境照(例:電商商品頁的多角度商品照)
- **Testimonial / review cards**:3–5 張 customer quote 卡片(例:SaaS 官網首頁的客戶推薦;文字卡的箭頭不能壓在字上,照「箭頭覆蓋範圍(canonical)」的修法移到外側或內縮文字)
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

Tabs 和 Carousel 都能「按順序切換下方內容」,但**語意與視覺契約完全不同**。

### 1. 內容的本質

- **Tabs**:每個 tab 是**獨立命名的視圖**。「總覽 / 成員 / 設定」三塊內容結構不同(可能有自己的 header、toolbar、table);每個 tab 都有**語意名稱**
- **Carousel**:每張 slide 是**同類視覺的多張**。首頁 hero 的 3 張 city banner、商品頁的 4 張產品照、testimonial 的 5 張客戶評語——每張都是同類內容,**無需命名**

### 2. 切換的控制方式

- **Tabs**:使用者**依名稱直接跳**——點「設定」直接去設定,不經過「成員」
- **Carousel**:使用者**按順序推進**——看完第 1 張才到第 2 張,dots 雖可跳但仍是「第 2 張 / 第 3 張」的概念,非命名跳轉

### 3. 視覺階層

- **Tabs**:是 **section header 等級的 navigation anchor**,佔據容器頂部一整行,底部 border 延伸
- **Carousel**:是 **content presentation 容器**,箭頭 hover-only、dots 疊在圖片上,不佔 layout 空間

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

## 主題(`theme`)

主題設在整個輪播上,只設一次:站在照片上的東西(箭頭、指示點、疊在照片上的字)都跟著走,不各自指定顏色,也不在投影片裡再標一次 `data-theme`。

| 投影片 | `theme` | 看起來 |
|---|---|---|
| 照片、影片(箭頭疊在內容上時的預設) | `dark` | 同深色模式:深底箭頭、深底白點、白字;頁面切換深淺色時不變 |
| 整組都是亮底素材(白底商品照、明亮的風景) | `light` | 同淺色模式:白底箭頭、白底深點、深字;頁面切換深淺色時不變 |
| 文字卡(`arrowPlacement="outside"` 時的預設) | `inherit` | 不固定,跟著頁面走 |

**站在照片上才客製**,為的是底下是什麼都看得清楚;站在頁面或卡片上就用 DS 原本的配色,只沿用輪播的圓形讓體驗一致:

| 站在哪裡 | 箭頭 | 指示點 |
|---|---|---|
| 照片上(`theme` 是 `dark` 或 `light`) | 圓形;底不透明(`bg-surface-raised`)、沒有邊框 | 墊同一個底 |
| 頁面或卡片上(`theme="inherit"`;放外側的箭頭不管 `theme` 都算) | 圓形;其餘跟一般的 Button tertiary 一樣 | 不墊底 |

元件照 `theme` 與 `arrowPlacement` 自己判斷,產品不用另外設。來源:user 2026-12-22「是否只有背景是照片的才需要在圓點外包一個底？」「上下頁切換按鈕客製化一下把邊框拿掉？」「不是座落在背景上的按鈕配色就直接按照ds的配色不用客製化？但按鈕一樣可以維持圓形」。同樣分有底、沒底兩種的有 Apple 的頁面指示點([UIPageControl.BackgroundStyle](https://developer.apple.com/documentation/uikit/uipagecontrol/backgroundstyle-swift.enum) 的 `prominent` 與 `minimal`)。

來源:user 2026-12-22「如果背景是淺色的，那就固定light主題的樣子」「如果背景是深色的，那就是固定dark主題的樣子」「有照片的輪播預設應該固定深色主題」。`inherit / light / dark` 三個值同 Radix Themes 的 `appearance`([theme.props.tsx](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/components/theme.props.tsx))。

投影片裡有站在頁面底色上的字(例:照片下方的圖說),就用 `inherit`,或把那段字放到輪播外面 —— 固定深色主題會讓它變成白字。

**照片怎麼準備**(user 2026-12-22「應該建議操盤手自己產出不會跟 UI 混在一起的素材？」):
- 同一組的明暗要一致。主題整個輪播只有一個,不逐張換;明暗差太多時,箭頭與指示點在某幾張上會比照片搶眼。
- 指示點的位置(底部中央;垂直輪播 = 右側中央)與左右箭頭的位置會被蓋住,不放臉、商品重點或字。
- 照片上要疊字時,投影片自己在下緣加由透明到深色的漸層(同範例「首頁主視覺橫幅」)。元件不替照片加遮罩,也不判斷照片明暗。

---

## Arrow 行為

### hover-only 顯示(本 DS 視覺慣例)

預設 arrow **opacity-0**,父容器 `group-hover/carousel:opacity-100` 才浮現。

- **為什麼不永遠可見**:carousel 內容(大圖 / 產品照)是主視覺,常駐箭頭會干擾閱讀;Airbnb / Instagram / Netflix hero 皆採 hover-only
- **a11y 例外**:wrapper `has-[:focus-visible]:opacity-100`——後代 arrow 以鍵盤取得焦點時強制顯示,滿足**焦點可見原則**。鍵盤使用者不 hover,若仍 opacity-0 將無法得知元素位置。不用 `focus-within`(2026-10-21,r1b DT-06 同族):滑鼠點箭頭也會讓它成立,指標移開後箭頭一直蓋在圖上(理由的住所 = `../../patterns/element-anatomy/item-anatomy.tsx` `SUFFIX_HOVER_REVEAL_BY_GROUP` 的 JSDoc;閘 `scripts/tests/test-hover-revealed-affordances.mjs`)
- **邊界**(沒開循環 `opts.loop` 時):`canScrollPrev/Next === false` 時 `disabled + opacity-0 + pointer-events-none`——到邊界直接消失,不顯示 disabled 狀態,避免視覺噪音。**例外:用鍵盤按到端點的那顆箭頭留著**(2026-10-01 起,程式 `carousel.tsx` `arrowWrapperClass`):握著焦點時被停用的按鈕不轉原生 `disabled`、改「可聚焦的停用」(`aria-disabled` + `data-disabled-focusable`,`../Button/button.tsx`),箭頭在 `:focus-visible` 期間維持顯示,焦點框看得見(WCAG 2.4.7),焦點離開才轉回原生 `disabled` 並收起;滑鼠按到端點的照舊當場收起(沒有鍵盤框要看)。規則住 `ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」〔UD-U1021-28〕,本段只記 Carousel 的長相

### 箭頭覆蓋範圍(canonical)

箭頭屬 **hover-only overlay**,可以**蓋在圖片 / media / 深色背景 canvas** 上。但**不得壓在文字資訊上面**—— title / description / testimonial / caption 等**文字內容** 是主訊息,被 overlay 遮蓋會破壞閱讀。

**判斷法**:
- ✅ 箭頭疊在 image / video / gradient background / solid card bg —— OK(背景可辨識箭頭無資訊損失)
- ❌ 箭頭疊在 title text / body paragraph / testimonial quote / product description —— 違反(user 看不完文字 + 被遮)

**修法(若發生)**:(a) 把文字區域左右內縮、避開箭頭覆蓋區(具體內縮值屬 story / code 層決策);或 (b) 改把箭頭移到 carousel **外側**(`<Carousel arrowPlacement="outside">`,見「箭頭在外側」)。選擇由內容是否仍有完整、不被 controls 覆蓋的閱讀區決定。

### 箭頭在外側(`arrowPlacement="outside"`)

投影片以文字為主(顧客評語、公告卡)時用。左右(垂直輪播 = 上下)各讓出一顆箭頭加 `--layout-space-loose`(md 16 / lg 24;箭頭與投影片是並列的兩塊)的位置,箭頭不蓋內容,所以**一直看得到**;到端點顯示停用、不消失 —— 「hover-only」是為了不擋照片,這裡沒有東西要讓。預設 `inside` 照上方規則。距離:user 2026-12-22「然後左右箭頭距離卡片loose?」(問句;原本是 12px)。來源:user 2026-12-22「我認為輪播元件可以照你建議」(14-018)。

### 視覺規格

- **基於 DS Button**:`<Button variant="tertiary" size="md" iconOnly />`(variant/size 為 **default,可覆寫**——見「Arrow Props」)——對齊 DS 規則,例外只有形狀,以及站在照片上時的底色與邊框(見下方);其餘視覺全繼承 Button tertiary,不另自訂
- **形狀 documented 例外**:override `rounded-md` → **`rounded-full`**(圓形)。理由:media carousel 的 overlay control 需要與矩形媒體 frame 清楚分層，圓形也讓 icon 在各方向保持相同 inset。本 DS 內 Button default 是 `rounded-md`,這裡是唯一文明 override,documented 例外記錄即為本段(同步 `carousel.tsx` Button `className="rounded-full"` 旁 inline 註解)。**不傳染**:其他元件的 Button 仍走 rounded-md。
- 尺寸:`size="md"` 對應 `--field-height-md`(default/md 32px / lg 36px),iconOnly 正方形
- 為什麼 tertiary:`border-border`、無陰影,hover 僅改 text/border 為 `primary-hover`——無 bg-hover tint,視覺最輕,不搶 media 權重;secondary 有 neutral 邊框+hover 較重,primary 有底色更搶焦點,均不合適
- **站在照片上的底色與邊框**:`bg-surface-raised`(不透明)、`border-0`。Button tertiary 的 `bg-surface` 在深色主題是半透明,疊在淺色照片上會透出照片、看不清箭頭;底已經跟照片分開,不需要再加一圈邊框。滑過時圖示變 `primary-hover`。產品換了 `variant` 就照那個 variant 自己的底與框(`secondary` 只換成不透明的底)。來源:user 2026-12-22「我認為輪播元件可以照你建議」(14-021)
- hover / focus-visible:全部繼承 Button tertiary variant 的 token,不自訂
- 圖標:`startIcon={ChevronLeft}` / `startIcon={ChevronRight}`,尺寸由 Button 內部程式化決定
- **絕對定位 wrapper**:Button 外層 `<div>` 負責 `absolute` 定位 + hover-only opacity(`group-hover/carousel:opacity-100` / `has-[:focus-visible]:opacity-100`);Button 本身不做任何定位或可見性邏輯(職責分離)

### Arrow Props(API 契約,2026-07-18 決策14)

`CarouselPrevious` / `CarouselNext` 開放**完整 Button props**，因為兩者就是帶方向與定位預設的 DS Button wrapper。consumer 可換 `variant` / `size`、綁 analytics `onClick`、傳 `data-*` / `id`:

| Prop | 指向 | 說明 |
|------|------|------|
| `className` | **箭頭按鈕本身** | 疊在 DS default(`rounded-full` 等)之後,可覆寫按鈕樣式(className 指按鈕,非 wrapper) |
| `wrapperClassName` | **定位層 wrapper** | 絕對定位 + hover-only 顯示層的 className(換位置 / 顯示邏輯用) |
| `variant` / `size` | 箭頭按鈕 | default `tertiary` / `md`,可覆寫 |
| `startIcon` | 箭頭按鈕 | default `ChevronLeft` / `ChevronRight`,可覆寫圖標 |
| `onClick` | 箭頭按鈕 | 與內部 `scrollPrev/Next` **compose**(先導覽再呼叫 consumer handler;analytics 用) |
| `disabled` | 箭頭按鈕 | 與邊界態 **compose**(`!canScroll* \|\| disabled`;consumer 可強制 disable,不可強制在邊界 enable) |
| `iconOnly` | — | 固定 `true`(箭頭恆 icon-only),不可覆寫 |

**⚠️ BREAKING(決策14 遷移)**:`className` 語義由「定位 wrapper」改為「箭頭按鈕」。**原本用 `className` 做定位覆寫的 consumer → 改傳 `wrapperClassName`**。DS 內既有 consumer 全數 bare `<CarouselPrevious />`(無 className 傳入)= 0 遷移成本;fork consumer 若有覆寫定位,依本條遷移。

---

## Dots indicator

### 何時渲染

`scrollSnaps.length > 1` 才顯示——只有一張時無需 dots,自動 `return null`。

### 位置與互動

- 底部中央:水平置中、貼齊媒體底緣疊於其上(定位 class 見 `.tsx`);垂直輪播改在右側中央直排(user 2026-12-22「我認為輪播元件可以照你建議」,14-016;見「Orientation」)
- 間距:`gap-1.5`(6px);照片上墊的底,四邊內距也是 6
- 點擊:`scrollTo(i)` 直接跳該張
- 鍵盤:每個 dot 是 `<button>`,`Tab` 可進入

### 指示點的命中區(「點」的例外,2026-09-24 逐案裁定)

本 DS 的預設是**命中區恆等於懸停回饋的形狀**,唯一的例外是「可視形狀先天當不了目標的線與點」——
跨元件契約與那條例外的四個條件在 `../../../ds-canonical/references/hit-area-canonical.md`,本節不重述條文,只逐案交代這一顆點。

**為什麼吃得到例外**:指示點的可視形狀是 **6×6 的圓**(`carousel.tsx#CarouselDots` `h-1.5` + 未選中 `w-1.5`)。
6px 不是「有點難點」,是幾乎不可能瞄準;堅持相等等於宣告它不可用。這正是例外要接的那一類。
(現張的點加寬成 24×6,`w-6` —— 寬的那一軸已經夠瞄,所以水平外擴量兩種狀態相同,見下表。)

**外擴量**(`carousel.tsx#CarouselDots`,`before:-inset-y-[9px] -inset-x-[3px]`):

| 軸 | 可視 | 外擴 | 命中 |
|---|---|---|---|
| 垂直 | 6 | 上下各 **9** | **24** |
| 水平 | 6(現張 24) | 左右各 **3** | **12**(現張 **30**) |

**水平為什麼剛好是 3**:點 6 + `gap-1.5`(6)→ 相鄰兩點中心距 12,各外擴 3 就**相切、零重疊**;再寬必互搶點擊。
這是 hit-area-canonical「外擴不得蓋住別的可點目標」那條的上限算法,不是隨手取的數。

**垂直為什麼是 9(命中 24)**:垂直方向沒有鄰居可搶,上限只剩「不得越出宿主」。
整排點在 `bottom-3`(12px,`carousel.tsx#CarouselDots`),所以往下 9 仍在 carousel 根之內(留 3px;照片上有底,點再往上 6,留 9px),往上是媒體本身、沒有任何可點目標。
24 這個數字**不是**從觸控尺寸建議推出來的 —— 本 DS 明確不以「手指要多大才點得到」當命中區的依據
(hit-area-canonical「本 DS 不採納觸控尺寸建議」);這裡它只是「上下各補滿一個點的高度、又不越界」之後剩下的值。

**世界級對照**(2026-09-24 逐條抓原始碼核對,不是憑印象):

| 來源 | 視覺 | 命中 | 作法 |
|---|---|---|---|
| **Bootstrap 5** `_carousel.scss:162-177` + `_variables.scss:1657-1659`([carousel](https://github.com/twbs/bootstrap/blob/main/scss/_carousel.scss)、[variables](https://github.com/twbs/bootstrap/blob/main/scss/_variables.scss)) | `30×3`(`$carousel-indicator-width/height`) | 高 **23**(3 + 上下各 10) | 上下加 `10px` 透明 border;原始碼註解逐字:「Use transparent borders to increase the hit area by 10px on top and bottom.」**只加高、不加寬**,寬度靠 `$carousel-indicator-spacer: 3px` 的 margin 分隔 |
| **slick**(Ant Design Carousel 所用 `react-slick` 的上游,[ant-design package.json#L120](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/package.json#L120)「`"@ant-design/react-slick": "~2.0.0"`」)`slick-theme.css:104-125`([slick-theme.css#L104-L125](https://github.com/kenwheeler/slick/blob/7b2b3a76def3309d235d9ad9683a8d82941896cd/slick/slick-theme.css#L104-L125)) | `button:before` 的 `•` 字元 | `li` 與 `button` 都是 **20×20** | 直接把**容器與按鈕**做成 20×20,視覺點是裡面的內容 |
| **Swiper** `pagination.css:11-18, 73-76`([pagination.css](https://github.com/nolimits4web/swiper/blob/master/src/modules/pagination/pagination.css)) | `8×8`(`--swiper-pagination-bullet-size`) | 同樣 **8×8**,**零外擴** | 不外擴,改成把點本身做大(8 而非 6),並用 `--swiper-pagination-bullet-horizontal-gap: 4px` 的 margin 分隔 |

三家都同意「6px 級的點不能只靠自己的形狀當目標」,但分兩派:Bootstrap 走**單軸外擴**(正是本元件的作法;[v5.3.8 _carousel.scss#L175-L177](https://github.com/twbs/bootstrap/blob/v5.3.8/scss/_carousel.scss#L175-L177)),
slick 走**把盒做大**,Swiper 走**把點做大**([pagination.css](https://github.com/nolimits4web/swiper/blob/master/src/modules/pagination/pagination.css) 點預設 8px、`button` 版本 `padding: 0`,沒有外擴)。本元件選 Bootstrap 那派的理由是視覺:dots 疊在照片上,
把點或盒做大會壓到畫面;外擴則完全不動基準圖。

**實測**(2026-09-24 兩個範例真點擊 + 逐點掃描:可視 / 命中尺寸、相鄰命中盒零重疊、命中盒在根之內 3px(照片上的指示點 2026-12-22 墊底後是 9px)、帶底下沒有可點目標,以及關掉 `::before` 命中收回 6×6 的對照組)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

### 視覺規格(photo overlay convention)

Carousel 常疊在圖片上,點的三態沿用 Ant Carousel 的慣例(未選 opacity 0.2、hover 0.75、選中加寬到 `dotActiveWidth`,[style/index.ts#L307-L331](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/style/index.ts#L307-L331))——inactive 半透明、hover 不透明度提升、active **加寬**(非變色)。

**為什麼 active 加寬而非變色**:寬度變化比顏色變化更易辨識,對色弱使用者友善;Ant Design 採此法(選中加寬到 `dotActiveWidth`,[style/index.ts#L327-L331](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/style/index.ts#L327-L331));Swiper 相反,選中只換色與不透明度、寬度不變([pagination.css#L95-L98](https://github.com/nolimits4web/swiper/blob/82cb393aaf3793c92bd31ae23006215c813ab984/src/modules/pagination/pagination.css#L95-L98))。

**照片上自己帶底**:整排點墊一塊不透明的 `bg-surface-raised`(圓角到底,四邊內距 6),跟箭頭同一個底色、沒有邊框也沒有陰影,照片是什麼都看得清楚;頁面或卡片上不墊(見「主題」)。內距跟點、點距同一個 6:底的圓角半徑 9 = 內距 6 + 點的半徑 3,頭尾那顆點跟圓角同圓心,到邊緣每個方向等距(user 2026-12-22「為何這個左右內距不是一樣都是6？」)。來源:user 2026-12-22「都照你建議圓點帶底好了，確保最SSOT」。

**點的顏色只有一種寫法**:一律用 `foreground`(未選 60%、滑過 80%、現張 100%);是白是深由整個輪播的主題決定,見「主題」。大小、加寬、命中區不隨主題變。

完整尺寸 / 不透明度 / class 對照見 anatomy `ColorMatrix`(Dots 三態)+ `SizeMatrix`。

---

## Orientation

| Mode | 用途 |
|------|------|
| `horizontal` ★default | 99% 場景(hero banner / product image / testimonial) |
| `vertical` | 少見,用於長內容垂直輪播(影片 feed、垂直故事卡);範例目前沒有示範 |

`vertical` 時 `CarouselPrevious` / `CarouselNext` 自動旋轉 90° 並改為 `top-3` / `bottom-3`;`CarouselDots` 改到右側中央直排(`right-3`)、現張改成加高,命中區兩軸對調(user 2026-12-22「我認為輪播元件可以照你建議」,14-016)—— 底部中央是「下一張」的位置,留在那裡會被箭頭蓋住、按不到(Swiper 垂直方向的分頁點同樣放右側中央直排,[pagination.css#L100-L122](https://github.com/nolimits4web/swiper/blob/82cb393aaf3793c92bd31ae23006215c813ab984/src/modules/pagination/pagination.css#L99-L122))。

---

## 項目數量限制

**建議 ≤ 7 項**。超過 7 張:

- 使用者**失去目標感**——不記得想看的那張在第幾張、要按幾次才到
- dots 排列過密、點擊區過小、失去 indicator 功能
- **改用 Grid**(一眼看全)或 **Gallery with thumbnails**(縮圖列表 + 大圖預覽)

Hero carousel 建議 ≤ 5 張；超過此數量時，使用者難以預期循環範圍，也不應以 carousel 隱藏大量可瀏覽內容。

**8+ 項時元件行為**:dots 仍按標準尺寸全數渲染(無自動縮小 / 省略 / 停止渲染)——「≤ 7」是 UX 建議非元件強制,排列過密時應改 Grid,非期待 dots 自動降級。

---

## A11y 預設

- 根容器 `role="region" aria-roledescription="carousel"`
- 每個 `CarouselItem` `role="group" aria-roledescription="slide"`,自動命名「第 N 張,共 M 張」(I18nProvider `carousel.slideLabel` 可換;傳 `aria-label` 時用傳的)
- Arrow `aria-label="上一張"` / `"下一張"`
- Dots 容器 `role="group"` + `aria-label="輪播指示器"`;每個 dot 為原生 `<button>`,`aria-label="跳至第 N 張"`,**目前這張的 dot `aria-current="true"`**(向 SR 告知「你在這張」)— 對齊 DS FileViewer filmstrip canonical(`file-viewer.spec.md`「Filmstrip 規則」)+ Bootstrap 5 carousel indicators idiom([v5.3.8 carousel.js#L275-L284](https://github.com/twbs/bootstrap/blob/v5.3.8/js/src/carousel.js#L275-L284):換張時把 `aria-current` 從舊 indicator 移到新 indicator,值 `'true'`)
- 鍵盤:按方向對應 orientation(`horizontal` 用 `ArrowLeft` / `ArrowRight`;`vertical` 用 `ArrowUp` / `ArrowDown`)切換(根容器 `onKeyDownCapture`);dots 可 `Tab` focus。**投影片裡的文字輸入(輸入框 / 多行框 / 下拉 / 可編輯區)保留自己的方向鍵**(2026-09-29,待辦總帳 N46):焦點在它們上面時根容器不接手,`←→` / `↑↓` 是移插入點、換選項;判斷式 = 全 DS 唯一那份 `src/lib/roving-list-keyboard.ts` `isTextEntryElement`(與「列上有小按鈕的一串」的「項目裡的輸入框保留自己的方向鍵」同一條,`ds-canonical/references/keyboard-model-canonical.md`)。2026-09-29 前根容器在捕獲階段一律搶走,表單投影片打不了方向鍵。**其他本來就用方向鍵的控件也不接手**:單選鈕、滑桿、分頁列、清單、表格、樹、數字調整、選單與下拉的觸發欄位(組合元件的判斷 = 同檔 `nestedCompositeOf`),以及從投影片開出來的浮層;帶 `Ctrl` / `Cmd` / `Alt` 的組合留給瀏覽器(閘:`scripts/gates/browser/overlay-shortcut-scope-invariant.mjs` 原始碼段)。閘:`scripts/tests/test-roving-list-keyboard.mjs`「isTextEntryElement 的消費者」段

### 為何 dots 不用 tabs 模型(canonical,2026-06-12)

W3C APG carousel pattern 有兩條合法路:**tabbed**(dot `role="tab"` + slide `role="tabpanel"` + 完整 tabs 鍵盤契約)或 **grouped**(slide `role="group" aria-roledescription="slide"` + dots 為 group 內原生 button、現張標記)。本 DS 採 **grouped**(<https://www.w3.org/WAI/ARIA/apg/patterns/carousel/>),對齊 Embla 官方 Accessibility plugin(plain button + label,無 tab roles,<https://www.embla-carousel.com/docs/plugins/accessibility>)與 bluecadet embla-carousel-a11y(follows APG)。理由:

1. **Embla snap ≠ slide**:`basis-1/3` 多張並排時 1 dot 對應 1 個 snap(多張 slide),tab↔tabpanel 1:1 對應不成立
2. **鍵盤契約衝突**:tabs pattern 要求方向鍵在 tablist 內移 focus(roving tabindex);本元件方向鍵 = 切張(根容器),兩者互斥

現張標記採 `aria-current="true"`(非 APG 原文的 `aria-disabled`:[carousel-pattern.html#L182](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/carousel/carousel-pattern.html#L182)「The picker button representing the currently displayed slide has the property aria-disabled set to true.」)— M23 DS 既有 canonical 優先:FileViewer filmstrip(`file-viewer.spec.md`「Filmstrip 規則」,2026-06-01 source-verified)同類控件已 codify `group` + `<button>` + `aria-current`;Bootstrap 5 carousel indicators 同 idiom(官方 Indicators 範例現張按鈕 `aria-current="true"`,[carousel#indicators](https://getbootstrap.com/docs/5.3/components/carousel/#indicators))。兩者皆 APG 合法變體,DS 內一致性勝

❌ **禁半套 tabs**(dot `role="tab"` + `aria-selected` 但無 `aria-controls`、slide 非 `tabpanel`)— 對 SR 宣告了不存在的 tabs 結構

### 減少動態

系統設了「減少動態」時換張直接到位、不滑(箭頭、dots、方向鍵同一條;`motion.spec.md`)。使用端在 `opts.breakpoints` 自己寫的斷點照留。

### 不加 auto-play(重要)

本 DS **不支援**自動輪播(無 `autoplay` plugin 預設啟用)。理由:

- 違反 **WCAG 2.2.2 Pause, Stop, Hide**——超過 5 秒自動變動的內容必須可暫停
- 使用者常常需要時間閱讀 testimonial 文字、看清產品細節,自動跳過打斷閱讀
- 不做自動輪播:畫面自己換張會打斷正在讀的人,讀屏與鍵盤使用者也追不上

若專案真的需要 auto-play,consumer 可傳 `plugins={[Autoplay({ stopOnInteraction: true })]}` 自行引入 embla-carousel-autoplay,但必須同時提供暫停按鈕(spec 不預設處理)。

---

## 視覺規則

- **Arrow**:見「視覺規格」「hover-only 顯示」,疊於照片 / media 上仍清晰可見
- **Dots**:照片上帶底、跟箭頭同色,頁面或卡片上不帶(見「主題」),active 加寬不變色(對色弱友善)
- **焦點框**:箭頭與指示點都走全域外描邊(`styles/base.css` 的 `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }`,元件不寫任何 class);幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」(2026-09-24 訂正,原「走 ring token」是已退役的機制)

完整 state × token / class 對照見 anatomy(`ColorMatrix` Arrow + Dots 兩組 + `SizeMatrix`)。

---

## 常見誤解

- 「Carousel 適合導覽 / 視圖切換」——錯。Carousel 適合**同類視覺的多張輪播**(圖片、產品照、評語卡);命名視圖切換用 Tabs(分界 SSOT 見上方「與 Tabs 的分界」)

---

## 禁止事項

- ❌ **不用於互斥切換命名視圖**(「總覽 / 成員 / 設定」)——改用 Tabs
- ❌ **不用於水平列表捲動**——改用 ScrollArea
- ❌ **不用於資料表格**——改用 DataTable
- ❌ **不用於 gallery 總覽**(超過 7 張)——改用 Grid 或 thumbnail + preview pattern
- ❌ **疊在內容上的 Arrow 永遠可見**(放外側的例外見「箭頭在外側」)——違反 hover-only 慣例,干擾主視覺
- ❌ **自動播放不提供暫停**——違反 WCAG 2.2.2
- ❌ **Dot 用顏色區分 active / inactive 而不變寬度**——色弱使用者無法辨識
- ❌ **單一項目仍渲染 dots**——只有一張時自動不渲染(spec 已內建,consumer 不必手動判斷)

---

## 邊界狀態

- **條件渲染的圖**(`{cond && <CarouselItem>}`):沒畫出來的不算進「第 N 張,共 M 張」;用 Fragment 包起來的逐張算(同 Steps)。
- **單一 item**:dots 自動不渲染(`scrollSnaps.length > 1` gate)+ 箭頭因 `canScrollPrev/Next === false` 自動隱藏 → 純顯示單一 slide,consumer 不必手動判斷
- **零 items**:consumer 應在 items 為空時不 render Carousel(改用 `<Empty>`),本元件不自帶 empty state UI
- **Loading**:Carousel API 無 loading prop；slide 內容與其遠端資料生命週期由 consumer own。
- **Autoplay 單 item**:autoplay 在 single item 時無作用(`canScrollNext=false`)— embla-carousel 自動處理,consumer 不用加特判
- **Dark mode**:照片輪播預設固定深色主題,不隨頁面切換;`theme="inherit"` 時由 semantic token(箭頭的 `--surface` 與 `--border`,同 Button tertiary)自動切換,詳見 `../../tokens/color/color.spec.md`

---

## 相關

- **Tabs**(`../Tabs/tabs.spec.md`)——互斥命名視圖的正確選擇(與 Carousel 的分界見本 spec 上方)
- **ScrollArea** / 自訂橫向滾動——自由捲動的列表場景(非 snap-to 輪播)
- **DataTable**(`../DataTable/data-table.spec.md`)——資料表格場景
- **HoverCard**(`../HoverCard/hover-card.spec.md`)——另一個 hover-only 顯示的 pattern 參考
- **Empty**(`../Empty/empty.spec.md`)——零 items 的 placeholder

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `aspect-ratio.spec.md`
- `data-table.spec.md`
