# carousel.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Carousel/carousel.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## engine 選型的逐家對照全文

規則留在 `carousel.spec.md`「世界級對照」。

- **Embla engine**:本元件只包裝已採用的 carousel engine，DS API 擁有結構、按鈕與內容規範
- **Ant Design Carousel**:dots indicator 在底部中央的慣例來源(`dotPlacement` 預設 `bottom`,[index.en-US.md#L39](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/index.en-US.md#L39);點列 `justifyContent: 'center'`,[style/index.ts#L253](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/style/index.ts#L253))
- **Swiper**:獨立 library,功能遠超 DS 需求(3D effects / virtualization / zoom 等,[Swiper API](https://swiperjs.com/swiper-api) 的 Zoom、Cube / Coverflow / Flip / Creative Effect 各自成模組、參數 `virtual`「Enables virtual slides functionality」);本 DS 刻意**不選 Swiper**,因為 Embla 更輕量、tree-shakable,且本 DS 的 carousel 用途單純(hero banner / product image / testimonial),Swiper 的 feature 90% 不會用到,屬過度工程

## 箭頭只在滑過時出現的舊對照、鍵盤按到端點那顆留著的經過

規則留在 `carousel.spec.md`「hover-only 顯示」。

- **為什麼不永遠可見**:carousel 內容(大圖 / 產品照)是主視覺,常駐箭頭會干擾閱讀;Airbnb / Instagram / Netflix hero 皆採 hover-only
- **a11y 例外**:wrapper `has-[:focus-visible]:opacity-100`——後代 arrow 以鍵盤取得焦點時強制顯示,滿足**焦點可見原則**。鍵盤使用者不 hover,若仍 opacity-0 將無法得知元素位置。不用 `focus-within`(2026-10-21,r1b DT-06 同族):滑鼠點箭頭也會讓它成立,指標移開後箭頭一直蓋在圖上(理由的住所 = `packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx` `SUFFIX_HOVER_REVEAL_BY_GROUP` 的 JSDoc;閘 `scripts/tests/test-hover-revealed-affordances.mjs`)
- **邊界**(沒開循環 `opts.loop` 時):`canScrollPrev/Next === false` 時 `disabled + opacity-0 + pointer-events-none`——到邊界直接消失,不顯示 disabled 狀態,避免視覺噪音。**例外:用鍵盤按到端點的那顆箭頭留著**(2026-10-01 起,程式 `carousel.tsx` `arrowWrapperClass`):握著焦點時被停用的按鈕不轉原生 `disabled`、改「可聚焦的停用」(`aria-disabled` + `data-disabled-focusable`,`packages/design-system/src/components/Button/button.tsx`),箭頭在 `:focus-visible` 期間維持顯示,焦點框看得見(WCAG 2.4.7),焦點離開才轉回原生 `disabled` 並收起;滑鼠按到端點的照舊當場收起(沒有鍵盤框要看)。規則住 `ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」〔UD-U1021-28〕,本段只記 Carousel 的長相

## `className` 從定位層改指箭頭按鈕的遷移(2026-07-18)

規則留在 `carousel.spec.md`「Arrow Props」。

**⚠️ BREAKING(決策14 遷移)**:`className` 語義由「定位 wrapper」改為「箭頭按鈕」。**原本用 `className` 做定位覆寫的 consumer → 改傳 `wrapperClassName`**。DS 內既有 consumer 全數 bare `<CarouselPrevious />`(無 className 傳入)= 0 遷移成本;fork consumer 若有覆寫定位,依本條遷移。

## 指示點命中區:三家原始碼逐條對照(2026-09-24)

規則留在 `carousel.spec.md`「指示點的命中區」。

**水平為什麼剛好是 3**:點 6 + `gap-1.5`(6)→ 相鄰兩點中心距 12,各外擴 3 就**相切、零重疊**;再寬必互搶點擊。
這是 hit-area-canonical「外擴不得蓋住別的可點目標」那條的上限算法,不是隨手取的數。

**垂直為什麼是 9(命中 24)**:垂直方向沒有鄰居可搶,上限只剩「不得越出宿主」。
dots 條貼在 `bottom-3`(12px,`carousel.tsx#CarouselDots`),所以往下 9 仍在 carousel 根之內(實測留 3px),往上是媒體本身、沒有任何可點目標。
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
把點或盒做大會壓到畫面(`carousel.spec.md`「視覺規格」段的 photo overlay 慣例);外擴則完全不動基準圖。

**實測**(2026-09-24 兩個範例真點擊 + 逐點掃描:可視 / 命中尺寸、相鄰命中盒零重疊、命中盒在根之內 3px、帶底下沒有可點目標,以及關掉 `::before` 命中收回 6×6 的對照組)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 指示點「非變色」的舊寫法

規則留在 `carousel.spec.md`「視覺規格(photo overlay convention)」。

Carousel 常疊在圖片上,沿用 Ant Carousel 的「白點於照片上」慣例(未選 opacity 0.2、hover 0.75、選中加寬到 `dotActiveWidth`,[style/index.ts#L307-L331](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/style/index.ts#L307-L331))——inactive 白點半透明、hover 不透明度提升、active **加寬**(非變色)。

**為什麼 active 加寬而非變色**:寬度變化比顏色變化更易辨識,對色弱使用者友善;Ant Design 採此法(選中加寬到 `dotActiveWidth`,[style/index.ts#L327-L331](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/carousel/style/index.ts#L327-L331));Swiper 相反,選中只換色與不透明度、寬度不變([pagination.css#L95-L98](https://github.com/nolimits4web/swiper/blob/82cb393aaf3793c92bd31ae23006215c813ab984/src/modules/pagination/pagination.css#L95-L98))。

## 投影片裡的輸入框打不了方向鍵的經過(2026-09-29 前)與現張標記的由來

規則留在 `carousel.spec.md`「A11y 預設」。

- Dots 容器 `role="group"` + `aria-label="輪播指示器"`;每個 dot 為原生 `<button>`,`aria-label="跳至第 N 張"`,**目前這張的 dot `aria-current="true"`**(向 SR 告知「你在這張」)— 對齊 DS FileViewer filmstrip canonical(`file-viewer.spec.md`「Filmstrip 規則」)+ Bootstrap 5 carousel indicators idiom([v5.3.8 carousel.js#L275-L284](https://github.com/twbs/bootstrap/blob/v5.3.8/js/src/carousel.js#L275-L284):換張時把 `aria-current` 從舊 indicator 移到新 indicator,值 `'true'`)
- 鍵盤:按方向對應 orientation(`horizontal` 用 `ArrowLeft` / `ArrowRight`;`vertical` 用 `ArrowUp` / `ArrowDown`)切換(根容器 `onKeyDownCapture`);dots 可 `Tab` focus。**投影片裡的文字輸入(輸入框 / 多行框 / 下拉 / 可編輯區)保留自己的方向鍵**(2026-09-29,待辦總帳 N46):焦點在它們上面時根容器不接手,`←→` / `↑↓` 是移插入點、換選項;判斷式 = 全 DS 唯一那份 `src/lib/roving-list-keyboard.ts` `isTextEntryElement`(與「列上有小按鈕的一串」的「項目裡的輸入框保留自己的方向鍵」同一條,`ds-canonical/references/keyboard-model-canonical.md`)。2026-09-29 前根容器在捕獲階段一律搶走,表單投影片打不了方向鍵。**其他本來就用方向鍵的控件也不接手**:單選鈕、滑桿、分頁列、清單、表格、樹、數字調整、選單與下拉的觸發欄位(組合元件的判斷 = 同檔 `nestedCompositeOf`),以及從投影片開出來的浮層;帶 `Ctrl` / `Cmd` / `Alt` 的組合留給瀏覽器(閘:`scripts/gates/browser/overlay-shortcut-scope-invariant.mjs` 原始碼段)。閘:`scripts/tests/test-roving-list-keyboard.mjs`「isTextEntryElement 的消費者」段

W3C APG carousel pattern 有兩條合法路:**tabbed**(dot `role="tab"` + slide `role="tabpanel"` + 完整 tabs 鍵盤契約)或 **grouped**(slide `role="group" aria-roledescription="slide"` + dots 為 group 內原生 button、現張標記)。本 DS 採 **grouped**(<https://www.w3.org/WAI/ARIA/apg/patterns/carousel/>),對齊 Embla 官方 Accessibility plugin(plain button + label,無 tab roles,<https://www.embla-carousel.com/docs/plugins/accessibility>)與 bluecadet embla-carousel-a11y(follows APG)。理由:

現張標記採 `aria-current="true"`(非 APG 原文的 `aria-disabled`:[carousel-pattern.html#L182](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/carousel/carousel-pattern.html#L182)「The picker button representing the currently displayed slide has the property aria-disabled set to true.」)— M23 DS 既有 canonical 優先:FileViewer filmstrip(`file-viewer.spec.md`「Filmstrip 規則」,2026-06-01 source-verified)同類控件已 codify `group` + `<button>` + `aria-current`;Bootstrap 5 carousel indicators 同 idiom(官方 Indicators 範例現張按鈕 `aria-current="true"`,[carousel#indicators](https://getbootstrap.com/docs/5.3/components/carousel/#indicators))。兩者皆 APG 合法變體,DS 內一致性勝

## 焦點框訂正(2026-09-24)

規則留在 `carousel.spec.md`「視覺規則」。

- **焦點框**:箭頭與指示點都走全域外描邊(`styles/base.css` 的 `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }`,元件不寫任何 class);幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」(2026-09-24 訂正,原「走 ring token」是已退役的機制)
