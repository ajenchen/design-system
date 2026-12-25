---
component: ScrollArea
family: self-contained
variants: {}
sizes: {}
traits: []  # Radix wrapper 捲軸 primitive,無 trait variants(R3 trait enforce 無適用項;2026-07-04 dim 29 補宣告)
benchmark:
  - Radix ScrollArea primitive: github.com/radix-ui/primitives/tree/main/packages/react/scroll-area
---

# ScrollArea 設計原則

ScrollArea 是**跨 OS 視覺一致的自訂捲動容器**——用 overlay 捲軸取代原生 scrollbar,解決 macOS / Windows / Linux 之間的跑版落差。

**Layout Family**:非上述 family — self-contained primitive(純捲動容器,無 slot 結構)。

**實作基礎**:基於 Radix ScrollArea primitive(shadcn 包裝結構,https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/scroll-area.tsx#L5-L13)——Root 與 Viewport 用 Radix 的;捲軸(軌道、滑塊、角落)是本 DS 自己畫的,行為照 Radix(見「捲軸」)。本 DS 另橋接 token(scrollbar 寬度、thumb bg、hover 反饋)與 a11y 行為(鍵盤停點、焦點框、名稱,見「A11y 預設」)。

**實作取向**:本元件以既有 scroll-area primitive 為底，目的是統一跨 OS 的捲軸視覺，並避免寬內容 / Sheet / Dialog 在 always-visible scrollbar 環境中被吃掉內容寬度。

---

## 為什麼需要 ScrollArea

Native scrollbar 跨 OS 不一致:

| OS | 行為 |
|----|------|
| macOS | Overlay——不吃寬度,預設隱藏,捲動時浮出 |
| Windows / Linux | Always-visible——永遠吃 ~15–17px 寬度 |

**結果**:Sheet / Dialog 內容垂直捲動、寬內容橫向捲動時,在 macOS 視覺對齊,在 Windows 右側被 scrollbar 吃 17px 跑版。

ScrollArea 自訂 overlay 捲軸 → **跨 OS 一致、不吃寬度、指標在捲動區上時浮出**(含用滾輪捲動;只用鍵盤捲動時不浮出,內容照樣捲動 —— 預設 `type="hover"` 只聽 pointerenter / pointerleave)。

---

## 何時用

- **寬內容橫向捲動**——內容寬於容器的一般場景(寬表格類 demo、程式碼區塊等)。**例外:DataTable 表身捲動盒不用 ScrollArea**——走 native `overflow: auto` 單一捲動盒(表頭與每列三條 lane 都在盒裡)+ 兩條原生代理捲軸,因為釘選欄的結構需要;理由住 `../DataTable/data-table.spec.md`「捲軸(pinned header / column + scroll canonical)」,標竿與一手出處住同檔「標竿」節。分頁列不捲動、不用 ScrollArea(`pagination.spec.md`「為什麼不捲」)
- **Sheet / Dialog body 垂直捲動**——內容可能超出容器高度
- **Sidebar nav 長列表**——導覽項目多於可見高度
- **任何「內容可能溢出容器」且「跨 OS 視覺必須一致」的 sub-region**

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 全頁捲動 | 瀏覽器原生捲動:有 AppShell 的頁面 = Main 自帶的原生捲動、不捲 body(`../AppShell/app-shell.spec.md`「Scroll ownership」);沒有 AppShell 的頁面 = document scroll | ScrollArea 是 sub-region 元件,document 層級保持 native 更符合 OS 慣例,也不破壞瀏覽器的頁面捲動語意與恢復位置 |
| 單行 truncate | `text-overflow: ellipsis` | 不需要實際捲動,純截斷視覺處理 |
| 極短內容 | 不包任何 wrapper | 內容不會溢出 → ScrollArea 是視覺噪音 |
| 固定高度但內容永遠不溢出的容器 | 一般 `<div>` | ScrollArea 額外 overhead 無收益 |

## 近親元件分界

| vs | 差異軸 | 何時用 ScrollArea |
|---|---|---|
| **OverflowIndicator** | OverflowIndicator 是 horizontal 元素 list 的 hidden-count badge;ScrollArea 是 cross-OS scrollbar 視覺一致化 | 跨 OS 視覺一致 scrollbar(Windows 醜原生 vs macOS overlay)|
| **Document native scroll** | Native scroll 用 OS scrollbar;ScrollArea 用自己畫的 overlay scrollbar | sub-region container,非全頁 |
| **AspectRatio** | AspectRatio 鎖比例不 scroll;ScrollArea 允許溢出 scroll | 內容可能 overflow 容器需 scroll |

---

## Orientation

- **`vertical`**(預設)——垂直捲動(長清單、Sheet body)
- **`horizontal`**——水平捲動(寬表格、Tag 溢出列)
- **同時垂直 + 水平**——大型寬內容雙向(例:寬表格類 demo;wrapper `<ScrollArea>` 已內建一個 vertical `<ScrollBar>`,consumer 只需再渲染一個 `<ScrollBar orientation="horizontal">`)

## 捲動區撐到邊界(留白放進捲動內容)

**規則(BL-632)**:可以捲動的那一段要撐到它的邊界 —— 面板邊、分隔線、固定的標頭 / 頁尾。這一段需要的內距、外距、gap 一律放在**捲動內容裡**,不放在捲動區外面(祖先的內距、兄弟的外距、父層的 gap)。內容放得下時兩種寫法看起來一樣;放不下時才分得出來 —— 放在裡面,被切的那一端切在邊界上(停在開頭時是遠端,捲到一半時是兩端),留白只在捲到最頂 / 最底(最左 / 最右)時露出;放在外面,被切的那一端停在離邊界那段距離處、露出一條空白,內容捲不進那段留白(停著不動就看得到)。

本 DS 的四種正確做法(看哪一層擁有那段留白,擇一):

| 做法 | 寫法 | DS 實例 |
|---|---|---|
| 內層 div 帶內距 | `<ScrollArea><div className="py-2">…</div></ScrollArea>`。寫死的 `py-2`(8px)只給清單:這一格的直屬內容要全是選單項目、語意清單或 Item 零件組的列;說明、輸入框、空狀態放在這一格外面。寫入當下由 `check_layout_space_magic_numbers.sh` 判,哪些算列住 `../../tokens/utility-registry.json` 的 `list_cell` | 選單本體(`../DropdownMenu/dropdown-menu.tsx` DropdownMenuContent 的 `py-2` 在 ScrollArea 內層);DialogBody / SheetBody 的左右 loose(`../../patterns/overlay-surface/overlay-surface.spec.md`「Body overflow canonical」);TimePicker 欄(`../TimePicker/time-columns.tsx` listbox 的 `py-2`);FileViewer 縮圖列的左右 loose(`../FileViewer/file-viewer.spec.md`「Filmstrip 規則」)|
| 群組自帶 | 捲動區本身不帶,每一群自己帶上下內距,跟著內容一起捲 | MenuGroup(`../Menu/menu-item.tsx` MenuGroup 的 `py-2`,捲動清單本身不帶內距)|
| 捲動元素自己帶 | 內距掛在原生捲動元素(`overflow-auto`)本身,內距屬於捲動範圍、跟著內容一起捲 | 分頁列溢出模式的捲動容器(`../Tabs/tabs.tsx` 起始側內距,與負外距一起用,見下一列);ScrollArea 的捲動元素是 Radix Viewport,不開放樣式,用前兩種。**水平尾端(inline-end)或捲動元素自己是 flex 容器時**,尾端那一份放在被捲的內容上(Tabs 放在 tablist 尾端):這兩種尾端內距算不算進可捲範圍,各瀏覽器歷來不一致;一般區塊(block)容器的垂直尾端內距現行三家都算進,上下內距可以直接掛在捲動元素上(例:`SurfaceBody`,`../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceBody」;Firefox 89 起一致,<https://bugzilla.mozilla.org/show_bug.cgi?id=1527949>)|
| 負外距把內距搬進內容 | 捲動容器用負外距抵掉外面那一層的內距、貼到邊,捲動內容自己帶回同一份 | 看板(`../AppShell/_board-layout.ts` `BOARD_SCROLL_BLEED`,BL-354);頁首裡 menu 模式的分頁列(`../Tabs/tabs.spec.md`「溢出模式的捲動區撐到邊、兩端內距放進捲動內容」,捲動容器推回頁首邊、內距放在捲動容器的起始內距與 tablist 尾端)|

**怎麼判**:沿捲動軸,從捲動區的邊往外看,碰到的第一個邊界(畫得出來的邊:面板邊、分隔線、固定的標頭 / 頁尾)要直接貼著捲動區;中間隔著 ≥ 2px 的空白 = 留白放錯層。跟捲動區同一條邊的裁切層(例:ScrollArea 根層的 `overflow-hidden`)不算邊界。畫得出來的線若停在容器內距(不貼邊的放法,例:分頁列單獨放在有內距的容器裡,灰線停在內距那一條),邊界是那條線的端點,不是容器框線 —— 線外的容器內距不算放錯層的留白(2026-12-18 BL-651;`../Tabs/tabs.spec.md`「溢出模式的捲動區撐到邊、兩端內距放進捲動內容」)。閘 `scripts/gates/browser/board-scroll-edge-invariant.mjs` 的「捲動區到邊」那一段照這條量。

**最容易放錯的一種**:捲動清單被兩條自帶上下外距(`my-2`)的分隔線夾住,8px 就落在捲動區外 → 組法見 `../DropdownMenu/dropdown-menu.spec.md`「上下固定、中間一段捲動」。

## 圓角與低倍率螢幕(開始捲不等主執行緒)

2026-12-25,BL-907。原因、量到的數字與檢查住 `../DataTable/data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」,這裡只寫怎麼用:

- **圓角直接給 ScrollArea**(`className="rounded-md border border-divider"`):外層不裁圓角 —— 1.5 倍以上的螢幕與浮層裡由內容自己切角,頁面上的低倍率螢幕改成蓋住四個角(後面是漸層或圖片時蓋不了,照舊由外層裁,開始捲會等)。不用另外寫。
- **圓角在外面的卡片上**:卡片寫 `data-corner-frame` 與 `overflow-hidden corner-notch:overflow-visible`,ScrollArea 貼到哪個角就切哪個角(低倍率螢幕同上一條)。卡片只寫 `rounded-* overflow-hidden` 也看不出差別,只是頁面正忙時開始捲要等。
- **放在頁面上(不在浮層裡)的低倍率螢幕**:1.5 倍以下,瀏覽器不給透明底的捲動區自己一層,頁面正忙時每捲一格都要等。**後面是單一底色的,用 `background` 說出來就不用等**(下一條)。沒說的照舊等:後面是產品的東西,DS 不替它猜 —— 猜錯會蓋掉產品鋪的背景。DS 自己的側欄、外殼右側面板、AI 面板的對話、行事曆例外:底色是元件自己的,由元件墊一張同色的實底(`use-scroll-ground.ts`),換底色、換主題、滑過變色、`<head>` 裡的樣式檔或圖片晚一點才載入時會跟著換(樣式一直在增減時最快每 200 毫秒重看一次;前面有絕對定位或有位移的東西一律不墊)。兩種寫法沒有事件可以聽,要到下一次變動才換:用程式把規則插進既有的樣式表(`insertRule`、`adoptedStyleSheets`)而頁面上沒有任何東西跟著變動、用 `el.animate()` 直接改底色。產品在這幾處鋪了漸層、圖片、浮水印、內陰影,或把底改成半透明時就不墊,畫面照產品寫的,只是那一處會等。
- **`background`:說出這塊捲動區的底色**(2026-12-25,BL-907)。直接放在頁面上、會捲、後面是單一底色的 ScrollArea 都給,填後面那個顏色,畫面不變:
  | 放在哪裡 | 值 |
  |---|---|
  | 頁面、主內容區、`bg-canvas` 的面板 | `canvas` |
  | 頁面上的卡片(`bg-surface`) | `surface` |
  | 頁面上的灰底欄(`bg-muted`,例:看板的一欄) | `muted` |

  `--surface`(深色)與 `--muted` 是半透明的,所以一律先鋪 `--canvas` 再疊,整塊不透明,顏色 = 那個底色直接放在頁面上的樣子。**不要給**的地方:後面是漸層、圖片、浮水印(會被蓋掉);不是直接放在頁面上的卡片或灰底(例:灰底欄裡的卡片,深色主題顏色會不對);浮層裡(本來就不用等);底色會跟著滑過、選取改變的容器。給了就不要再用 `className` 寫 `bg-*`,換底色兩處一起改。原生捲動的元素沒有這個參數,直接在它身上寫 `bg-canvas`。
  做法:外框畫底色,1.5 倍以下的螢幕上捲動的那一層接同一份(`styles/base.css` `[data-scroll-background]`)。Radix 與 Mantine 的 ScrollArea 沒看到這種參數【AI 推導】;只收底色 token 的 `background` 同 [Polaris Box](https://polaris.shopify.com/components/box)。
- **放在浮層裡的低倍率螢幕**:字維持灰階,跟標題一樣。例外:捲動區裡每一段字都在產品自己鋪的實底上(沒有任何一段直接放在浮層底色上)時,字會是次像素的(邊緣帶一點顏色)。只有提示框或自己不捲的表格時不會,DS 已經處理好;自己會捲的表格本來就是次像素的。
- **裡面還有另一個捲動區**(例如整張 DataTable):表格自己就會捲,不要再包 ScrollArea。一定要包、而且內容碰不到角時,標 `data-corner-clear`。
- 內容要整個包在 ScrollArea 的內層裡:改內層高度時不要讓內容超出它(`calendar-month-grid.tsx` 給 `min-h`)。絕對定位、負邊距超出內層的東西照樣捲得到。
- **內容裡有 `position: fixed` 的東西**(動作選單的子選單不經傳送層,直接長在主選單的捲動內容裡;產品自己寫的整頁遮罩、浮層也是):它在的時候不切角、外框照舊自己裁,位置與樣子跟平常一樣;這段時間外框裡開始捲要等主執行緒。認得的寫法:Radix 浮層、`fixed` 類名、行內 `position: fixed`。寫在自己樣式表裡的認不出來,會被切角裁掉,改用前三種或經傳送層出去。拖曳套件給讀屏念的 1×1 隱形方塊(`DndLiveRegion`)、放在切角內容外面的 fixed(表格的定位探針、拖曳把手)不算。
- **產品自己在 ScrollArea 上用了 `before:` / `after:`**(墊底色、色條、淡出):圓角照舊由外框裁,樣子不變,只是開始捲要等主執行緒。

## 視覺 token

| 元素 | Token | 值 |
|------|-------|----|
| Scrollbar 寬度 | 固定 10px(`w-2.5` / `h-2.5`;ScrollArea 自己畫的捲軸) | 跨 size、跨密度都不變——scrollbar 是「捲動機制」不是「內容尺寸」,不對齊內容字級。**不含 DataTable**(原生捲軸,見下段) |
| Thumb 邊緣 inset | 1px(實作細節見 `.tsx`) | thumb 與容器邊緣保留 1px 視覺 inset,不貼死邊界 |
| Track | 透明(無 bg) | overlay 浮層,不搶視覺 |
| 圖層 | 捲軸自己一層(`will-change: opacity`);捲動區在低倍率螢幕自己一層(見「圓角與低倍率螢幕」) | 捲軸接指標,跟旁邊看不見的滿版框併成一層時,每次開始捲都要等主執行緒(`../DataTable/data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」) |
| Thumb bg | `--scrollbar-thumb` → hover `--scrollbar-thumb-hover`(semantic alias,resolves to `--border` / `--border-hover` = neutral-5/-6) | 靜態時低存在感,hover 加深反饋可抓握。獨立成別名,滑塊外觀日後改動才不會誤動 Field/Input/Checkbox border(DataTable 是原生捲軸,2026-12-23 起不吃這組) |
| Thumb radius | `rounded-full` | 圓形 thumb 在垂直／水平方向都保持同一端點幾何 |
| 過渡 | 無(滑塊 hover 加深即時) | hover 回饋不做過渡(`../../tokens/motion/motion.spec.md`「hover 回饋不做過渡」) |

**DataTable 不在這個 10px 之內**:它不用 ScrollArea,走**原生捲軸**。`data-table.css` 先宣告 `scrollbar-width: thin`,再用 `@supports selector(::-webkit-scrollbar)` 在 Chromium 上重設回 `auto` —— 所以 **Chrome / Edge 吃的是瀏覽器預設寬度**(macOS classic 15px、Windows 17px、overlay 模式 0),**只有 Firefox 拿到 `thin`**。實際寬度不寫死在任何地方,由 `measureScrollbarGutters` 每次量。顏色在所有瀏覽器都是 `auto`,由 `color-scheme` 決定,不與 ScrollArea 共用 token;thumb 寬度與 radius 在 Chromium 皆不可控。不用 `::-webkit-scrollbar` 湊成 10px 的理由見 `../DataTable/data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」H 列(裸 `::-webkit-scrollbar` 會把 overlay 捲軸強制變成佔版面的 classic 捲軸)。

---

## 捲軸

捲軸由 `scroll-area-scrollbar.tsx` 自己畫,Radix 的捲軸不用。

- **捲軸出現時,整份文件不掛會攔的滾輪監聽**;停在捲軸上滾要自己捲,那支監聽只掛在捲軸身上。Radix 的捲軸把它掛在整份文件(<https://github.com/radix-ui/primitives/blob/main/packages/react/scroll-area/src/scroll-area.tsx> `ScrollAreaScrollbarImpl`),套件沒有開關:只要有一條捲軸在畫面上,不論捲的是哪裡,每次開始捲都要先等主執行緒,頁面正忙時就是停一下才動。指標停在捲軸那 10px 上時仍要等。
- **其餘照 Radix**:DOM、`data-orientation`、`data-state`、`--radix-scroll-area-*` 變數名、`type`、`scrollHideDelay`。預設指標進到捲動區才出現,離開後過 600 毫秒才收(有離場動畫就播完再收);滑塊最短 18px;拖滑塊照比例捲,點軌道時滑塊的中間到指標上;兩條都在時橫捲軸讓開角落;右到左時直捲軸在左。
- **停在捲軸上滾**:還在中間 → 只捲這一區;捲到頭尾 → 往外接。外面的捲動區把捲軸捲到指標底下 → 裡面不動。在錨定浮層裡先照 `../../tokens/elevation/elevation.spec.md`「在浮層上捲動」判該捲誰。
- **閘**:`scripts/gates/static/scroll-area-scrollbar-invariant.mjs`。

---

## 禁止事項

- ❌ **不用於全頁捲動**——由瀏覽器原生捲動(哪一層捲見「何時不用」第一列),ScrollArea 是 sub-region 工具。強行包整頁會遮掉瀏覽器 reader mode 等 OS 能力
- ❌ **不用於單行 truncate**——`text-overflow: ellipsis` 就夠,用 ScrollArea 等於讓使用者水平捲動看一行字,UX 扭曲
- ❌ **同一方向不巢狀 ScrollArea**(直向捲動區裡的寬表格、程式碼區塊,外包一層只橫向捲的 ScrollArea 可以;【AI 推導】)——使用者捲動時分不清是哪個 scope 捲動(外層還是內層?),焦點管理混亂。需要巢狀結構時重新設計 layout(如拆成 Tabs / Accordion)
- ❌ **不把捲動那一段的留白放在捲動區外面**——祖先的內距、兄弟的外距、父層的 gap 都會讓內容捲到一半就在離邊界那段距離處被切掉;留白放進捲動內容(見「捲動區撐到邊界」)
- ❌ **不用層數指捲動內容**——捲動區裡的第一層內容,父層標 `data-scroll-content`,樣式與檢查都指它。`viewport > * > …` 這種寫法,中間多包一層就對不到,而且不會報錯。
- ❌ **不在 Viewport 直接設 overflow**——`ScrollArea` 照掛了哪幾條捲軸寫好 Viewport 的 overflow,手動設會讓捲軸認不出放不放得下、滑塊位置錯亂
- ❌ **不用於極短內容**——內容不會溢出就不需要 wrapper,多包一層是視覺噪音 + DOM 浪費

---

## A11y 預設

Radix primitive + 本 DS a11y 橋接:

- **鍵盤捲動**:不傳 `viewportTabIndex` 時,**內容真的放不下(任一軸捲得動,差 1px 以內當放得下)才**在 Viewport 加 `tabIndex={0}` 使其可被鍵盤聚焦(Radix 不自動把 scroll container 標 focusable,Safari 尤其需要;此即 axe `scrollable-region-focusable` fix),**放得下時不掛 tabindex、不多一個 Tab 停點**;viewport 或內容尺寸一變就重量(`scroll-area.tsx` `useViewportOverflows`)。聚焦後 `ArrowUp/Down/Left/Right` / `PageUp/Down` / `Home/End` 捲動為瀏覽器原生行為,非 Radix 提供。明傳 `viewportTabIndex` 只有三種情況:
  - `{0}`:要「不論捲不捲得動都是停點」。
  - `{-1}`:內容已有自帶 focusable + 鍵盤處理的元素(如 TimePicker `role="listbox"` `tabIndex={0}`)→ 消除「Viewport+內容雙 tab stop、焦點落 Viewport 時方向鍵觸發原生捲動非元件行為」;axe 由內部 focusable 內容滿足。
  - `{null}`:ScrollArea 被 `role="menu"` 等 ARIA composite 當純結構 wrapper、鍵盤與 focus 由其 item family own → 完全省略 viewport `tabindex`;`-1` 仍會留下 `div[tabindex]`,不能滿足 composite 的 required-children 結構。
  - 依據:W3C ACT 規則「Scrollable content can be reached with sequential focus navigation」只適用捲動距離 > 0 的元素(<https://www.w3.org/WAI/standards-guidelines/act/rules/0ssw9k/> Applicability:「the element has a vertical scroll distance greater than the computed top or bottom padding of the element」);Chrome 132 起捲動容器在沒有可聚焦子元素時自動可聚焦(<https://developer.chrome.com/blog/keyboard-focusable-scrollers>:「scrollers are keyboard focusable by default if they have no keyboard focusable children」);Adrian Roselli 指出寫死的 tabindex 在區域還不會捲時就生效、讀屏多一段說明(<https://adrianroselli.com/2022/06/keyboard-only-scrolling-areas.html>)。
- **Focus 可見**:聚焦的 Viewport 顯示 DS 焦點框(`focus-visible:focus-ring-inset`,往內 2px),非瀏覽器原生 focus ring(`scroll-area.tsx` Viewport 的 class)。框另在 Root 上疊一層與 Viewport 同形同大的框圖層(Root 的 `::after`,z 1,疊在 z 1 以內的捲動內容上面;Viewport 自己不 `isolate`,放在捲動區裡的全螢幕層才蓋得過旁邊的面板),內容的 z 值在 1 以內時四邊每一點都畫得出來 —— 框只畫在 Viewport 自己身上時,捲動內容裡有定位的東西(DataTable 的格與黏頂表頭、`relative` 的列)畫在它上面,框缺一段(2026-12-16 BL-510;幾何不變,`../../../ds-canonical/references/focus-canonical.md`「框怎麼畫」)。內距請放在內容上、不放在 ScrollArea 本身:本身有內距時框圖層畫在外框內緣,與 Viewport 的框分成兩圈
- **Scrollbar 非 tab stop**:scrollbar thumb 不搶焦點,使用鍵盤的使用者透過 viewport 捲動
- **Pointer 支援**:thumb 可拖曳,track 可 click-to-jump(例外:Sidebar 收成細列時軌道不接指標、只有 thumb 接,`../Sidebar/sidebar.spec.md`「收起後的寬」)
- **捲軸疊在捲動內容上面**:捲軸自己 z 1,浮出時畫在 z 1 以內的捲動內容上面:黏頂的列(看板範例的欄頭列)在它底下,滑塊整條拖得到。內容自己寫 2 以上的 z 值時會蓋住捲軸與那一段焦點框,那一塊外面加 `isolate` 就好【AI 推導 2026-12-17、2026-12-24:捲軸與框圖層都不給更大的值,否則捲到外層頁面的黏頂列底下時會穿出來;外層黏頂列的 z 值要 2 以上,剛好 1 時仍會被穿出。閘 `scripts/gates/browser/board-scroll-edge-invariant.mjs` 量得到(headerUnderBar),只印不擋】。Root 自己不自成疊放脈絡:捲軸的 z 值要能跟 Root 外面的鄰居比(側欄直捲軸疊在調寬把手上面,`../../tokens/elevation/elevation.spec.md`「疊放順序」第 1 列;閘 `scripts/gates/browser/sidebar-handle-scrollbar-hit-invariant.mjs`)
- **名稱與角色**:捲動區有具體語意(如「留言列表」「程式碼區塊」)時,consumer 應給名稱,直接傳給 `<ScrollArea aria-label="…">`(或 `aria-labelledby`),不用自己寫 `role`:元件把它跟 `role="region"` 一起掛在真正捲動、會聚焦的 Viewport 上,只在捲得動時掛,放得下時兩者都不掛(不是捲動區,不多一個地標)。沒給名稱時,讀屏只報「可捲動區域」、沒有內容描述;純視覺裝飾容器可省略。明傳 region 以外的 `role` 時,`role` 與名稱照原樣留在根層【AI 推導,BL-781】。
  - 為什麼掛在 Viewport【AI 推導 2026-12-22 BL-781】:沒有角色的 div 不准有名稱(<https://www.w3.org/TR/wai-aria-1.2/#generic>),而且鍵盤停的是 Viewport,名稱掛在根層念不到。世界級:Primer `ScrollableRegion` 捲得動時才在捲動元素上同時給 `role="region"`、名稱、`tabIndex={0}`(<https://github.com/primer/react/blob/main/packages/react/src/ScrollableRegion/ScrollableRegion.tsx>);Mantine 以 `viewportProps` 傳給捲動元素(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/core/src/components/ScrollArea/ScrollArea.tsx>);Radix 的 Viewport 本身收 div 屬性(<https://github.com/radix-ui/primitives/blob/main/packages/react/scroll-area/src/scroll-area.tsx>);shadcn 只展在根層(<https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/scroll-area.tsx>)、不採。
- **閘**:停點、焦點框、名稱掛在哪一層 = `scripts/gates/browser/scroll-area-tab-stop-invariant.mjs`。

---

## 邊界案例

- **Dark mode**:`--scrollbar-thumb` / `--scrollbar-thumb-hover`(resolves to `--border` / `--border-hover`)自動由 semantic token 切換,無自訂 palette,詳見 `color.spec.md`
- **但 DataTable 的原生捲軸不吃這組 token(2026-09-12 釐清)**:`data-table.css` 在 Chromium 上把
  `scrollbar-color` 重設回 `auto`,所以 Chrome / Edge 的捲軸配色**完全由 `color-scheme` 決定**。
  Firefox 原本還吃這組 token(深色滑塊灰階 100、軌道半透明),2026-12-23 起同樣是 `auto`(使用者:「我看mac上的dark mode thumb 是白的，但你的成品是黑的」),
  閘 `scripts/gates/browser/data-table-scrollbar-color.mjs` S4 / S5。
  `tokens/color/semantic.css` 在 `:root, [data-theme]` 宣告 `color-scheme: light`、
  在 `[data-theme="dark"]` 宣告 `color-scheme: dark`,巢狀 theme 邊界一併翻(沒宣告時,瀏覽器在 dark mode 照樣畫亮色捲軸)。
  機械閘 `scripts/gates/browser/color-scheme-invariant.mjs`(C1 計算值 = theme / C1b 巢狀邊界 / C2 用原生控制項當觀測器
  確認**瀏覽器真的照做**,不只驗宣告存在)。
- **原生捲軸、元素又有自己的底色**(例:`Textarea`):底用 `bg-scroller-*`(例:`bg-scroller-surface`,顏色跟 `bg-surface` 一樣),不用 `bg-*`。
  自動隱藏的捲軸(macOS 預設)要黑要白,Chromium 先看會捲的那個元素自己的 `background-color` 亮不亮,不管它多透明;深色的 `--surface` 是半透明白,寫成底色滑塊就是黑的。
  `bg-scroller-*` 把同一個顏色畫成底圖、`background-color` 留透明,瀏覽器就改看 `color-scheme`。閘 `scripts/gates/browser/color-scheme-invariant.mjs` C4。
  `bg-scroller-surface` 只有深色這樣畫:淺色的 `--surface` 不透明,瀏覽器判得對,照舊是一般底色。直角的框(`rounded-none`、欄位組中間那一格)要靠這個不透明的底色,1 倍與 1.25 倍螢幕上開始捲動才不用等網頁程式做完。
  產品要換這種元素的底色:class 用 `bg-*`,CSS 檔寫 `background`;CSS 檔只寫 `background-color`,深色(與唯讀、停用的框)會被底圖蓋住。`Textarea` 的 `style` 兩種寫法都可以;`Textarea` 寫帶條件的 `bg-*`(`hover:bg-…`、`data-[…]:bg-…`)也可以,那一顆的底改回一般底色(顏色一樣,深色主題的自動隱藏滑塊是黑的)。產品只要動到底都是這樣:帶 `!` 的、`bg-none`、`style` 的 `background*`。外層用 `[&_textarea]:bg-…` 換不動,class 要寫在 `Textarea` 上
- **Density**:scrollbar 寬度不隨密度變(見「視覺 token」寬度列)
- **Disabled**:ScrollArea 無互動狀態——內容是否可操作由 consumer 決定,captured 容器本身不 disable
- **Empty**:內容為空時 scrollbar 不顯示(自動偵測 overflow,無溢出 → scrollbar 隱藏)
- **Loading**:ScrollArea 只提供捲動能力，不擁有內容 loading；Skeleton / CircularProgress 由 consumer 放在 viewport 內容內。

---

## 為何無 StateBehavior

ScrollArea 是**捲動容器 primitive**,本身**無互動狀態**(見「邊界案例」段:無 disabled,內容捲動由瀏覽器原生處理)。唯一的 state 是「scrollbar visible / hidden」,但這由元件依 overflow 自動偵測,非 consumer 或元件 prop 可控。重寫 StateBehavior 會讓 consumer 誤以為有 hover / focus / disabled prop 可切。orientation(水平 / 垂直 / 雙向)的結構變化由元件特有 `OrientationBehavior` own。

對應 anatomy story:`Overview`(含捲軸厚度與內距)+ `ColorMatrix`(scrollbar track / thumb 色)+ `Accessibility` + 元件特有 `OrientationBehavior`。

---

## Radix Viewport `display:table` 陷阱 + `fillX`(2026-07-08 WM 戰役 codify)

Radix Viewport 內建 wrapper `min-width:100%; display:table`——這是**水平捲動的 min-content 溢出機制**,但對「垂直捲動容器內的多欄 flex 佈局」是陷阱:內容以 max-content 佈局突破 100% 寬(WM 兩欄 dialog 右欄被裁 33px 實證)。垂直捲動場景 opt-in `fillX` prop 中和為 block/w-full;**水平捲動勿開**。DialogBody 已預設開啟。

**`fillY`**:同一個包層的高只跟內容一樣高,捲動區裡的內容少時,下面那一截不屬於任何元素 —— 對話框主體裡單獨放一個 `Empty` 就沒辦法在可視區正中(`../Empty/empty.spec.md`「垂直定位」有框 → 垂直置中)。`fillY` 把包層改成單格 grid、至少撐滿可視高(`min-height: 100%`;只有 min-height 時 grid 仍把 auto 列撐到那個高,CSS Grid「Stretch auto Tracks」<https://www.w3.org/TR/css-grid-1/#algo-stretch>),裡面那一層被拉到同高;內容比可視區高時照常長高、照常捲,內容仍從頂端排起,其他畫面不變。`DialogBody` / `SheetBody` 預設開啟(內層另加 `min-h-full`);**水平捲動勿開**(同 `fillX`)。兩個都開時包層取 grid、寬度照 `fillX`(`minmax(0, 1fr)` 一欄)。

## 相關

- `../DataTable/data-table.spec.md` — 歷史動機來源(橫向捲動跑版問題),**非 consumer**:見上方「何時用」的例外
- `../Sheet/sheet.spec.md` — body 捲動
- `../Dialog/dialog.spec.md` — body 捲動
- `../Sidebar/sidebar.spec.md` — nav 長列表捲動
- `../Separator/separator.spec.md` — 分隔線規則(ScrollArea 與 Separator 分屬不同 primitive)
- Radix ScrollArea — `@radix-ui/react-scroll-area`
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/scroll-area.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `coachmark.spec.md`
- `dialog.spec.md`
- `file-viewer.spec.md`
- `overlay-surface.spec.md`
- `sidebar.spec.md`
