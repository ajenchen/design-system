---
component: Chart
family: composite
variants: {}
sizes: {}
traits:
  - isStructural
benchmark:
  - Recharts: github.com/recharts/recharts
  - MUI X Charts: github.com/mui/mui-x/tree/master/packages/x-charts
  - Ant Design Charts: github.com/ant-design/ant-design-charts
---

# Chart 設計原則

## 定位

Chart 把一組數列(時間、類別、比例)畫成折線 / 柱狀 / 圓餅 / 雷達等圖形。只用來表達資料,不當裝飾。

**實作基礎**：shadcn chart 結構 + Recharts v3 engine。本 DS 保留 shadcn 的 API 形狀(`ChartContainer` / `ChartTooltipContent` / `ChartLegendContent` / `ChartConfig`),但把 tooltip、legend、grid、axis 的視覺全改用本 DS token([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/chart.tsx#L366-L373))。

**Layout Family**：非上述 family — composite / multi-section（canvas + tooltip + legend 多區塊組合，自 own layout）。

**高度**:`ChartContainer` **預設 `aspect-video`(16:9)**,寬跟著容器走、高由比例算,使用端不必每張圖給高度。外層沒有高度時 Recharts 會塌掉([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/chart.tsx#L67))。

**覆寫為其他 ratio**:用 `className` 換(見下)。直接放進 `AspectRatio` 時,預設比例改用那個框的、寬撐滿,剛好填滿;自己寫的比例與高度照樣算數(只給高度時寬等於框寬)。隔了一層別的元素就照舊 16:9,放在那張圖表提示裡的另一張圖表也一樣。【AI 推導】同樣讓「直接放進框裡的那一個」撐滿:Mantine 給它框的比例與 `width: 100%`([來源](https://github.com/mantinedev/mantine/blob/8.3.0/packages/%40mantine/core/src/components/AspectRatio/AspectRatio.module.css#L5-L8))、Chakra UI([來源](https://github.com/chakra-ui/chakra-ui/blob/%40chakra-ui/react%403.27.0/packages/react/src/components/aspect-ratio/aspect-ratio.tsx))、MUI Joy UI([來源](https://github.com/mui/material-ui/blob/v6.4.0/packages/mui-joy/src/AspectRatio/AspectRatio.tsx))。

```tsx
{/* 2:1 寬 stat tile */}
<ChartContainer config={config} className="aspect-[2/1]">...</ChartContainer>
```

---

## 何時用

- **趨勢**：時間序列數據（月營收、使用者增長、系統錯誤率變化）→ Line / Area chart
- **比較**：類別間數值對比（各部門預算、產品銷量、地區表現）→ Bar chart
- **比例**：整體的組成比例（流量來源、訂閱方案分布）→ Pie / Donut chart
- **多維**：多變量比較（產品特性雷達、員工技能圖）→ Radar chart
- **分布**：數據分散情況（交易金額分布、回應時間）→ Histogram / Scatter

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 單一大數字 KPI（今日營收 $12,345）| 大字數字（純文字） | 單值不需要視覺化 |
| 2-3 個小數字對照 | `DescriptionList` / table | 數字本身就夠清楚 |
| 列表式資料 | `DataTable` | 要逐列看、排序、篩選;圖表看不到細節 |
| 即時狀態指示(online/offline) | 系統、服務 → `Tag`(文字寫出狀態);人在不在線 → Avatar 的 `status` | 狀態不是數據 |

## 近親元件分界

| vs | 差異軸 | 何時用 Chart |
|---|---|---|
| **DataTable** | 一列一列看、排序篩選;Chart 看整體的形狀 | 看趨勢 / 分布 / 比例,不看個別一列 |
| **ProgressBar / CircularProgress** | 一個 0–100% 的值;Chart 是多個系列或多個時點 | 跨時間或跨類別比較 |
| **DescriptionList** | 一組標籤配一個值;Chart 用位置、長度、角度表達 | 5 個點以上,而且要看出規律 |
| **Badge / Tag** | Badge 是計數、Tag 是文字標記 | 多點數據 |

判準:要看的是**很多個值合起來的形狀**才用 Chart;只有一個值就用大字數字。

## 常見誤解

| 誤解 | 正解 |
|------|------|
| 「chart 可當裝飾背景 / 氛圍圖」 | Chart 只用來表達資料(見「定位」) |
| 「類別超過 5 個就加 `--chart-6`」 | 5 色是上限:併成「其他」,或換一種圖(見「類別色 token」) |

---

## ChartConfig — 類別配色規則

每個 dataKey 透過 `ChartConfig` 對應 label + color：

```tsx
const config = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile:  { label: 'Mobile',  color: 'var(--chart-2)' },
} satisfies ChartConfig
```

`ChartContainer` 自動把每個 key 注入 scoped CSS variable `--color-{key}`,Recharts 直接消費 `fill="var(--color-desktop)"` 即可。

### 類別色 token（本 DS 5 色）

| Token | Light mode | Dark mode | 建議 |
|-------|-----------|-----------|------|
| `--chart-1` | `blue-6` | `blue-6` | 第一類別（主要） |
| `--chart-2` | `purple-6` | `purple-6` | 第二類別 |
| `--chart-3` | `green-6` | `green-6` | 第三類別 |
| `--chart-4` | `yellow-7` | `yellow-6` | 第四類別（yellow-7 在 light mode 提升對 white bg 的對比） |
| `--chart-5` | `deep-orange-6` | `deep-orange-6` | 第五類別 |

**為什麼固定到 primitive 而非 semantic token**：圖表的顏色只代表「類別」。綁到 `--primary`,以後互動色一換,第一類別的顏色就跟著變。

**超過 5 種顏色時**(系列或圓餅切片;單一顏色的橫軸項目不受此限)：不加 `--chart-6+`,把小的類別併成「其他」(用最後一色 `--chart-5`,同原則頁範例【AI 推導】),或換一種圖(pie → bar / stacked)。上限 5 是我們的做法:顏色再多,就很難一眼對回圖例。

---

## 視覺 token

| 區塊 | Token |
|------|-------|
| Chart canvas 內文字 | `text-caption` |
| Tooltip bg | `bg-surface-raised` |
| Tooltip border | `border-border` |
| Tooltip shadow | `shadow-[var(--elevation-200)]` |
| Tooltip label（上方） | `font-medium` |
| Tooltip 值文字 | `text-foreground`（數字以 mono + tabular-nums 等寬對齊，utility 細節見 `chart.tsx` tooltip） |
| Tooltip 類別文字 | `text-fg-secondary` |
| Legend 文字 | `text-fg-secondary` |
| Cartesian grid line | `stroke-divider` |
| Axis tick（含雷達、放射圖的半徑刻度） | `text-fg-secondary`（填 `fill-fg-secondary`;產品在 `tick` 傳了 `fill` 或 `style.fill`、給軸 `stroke`、或用 class 給色,就照產品的） |
| 軸標題(`<XAxis>`、`<YAxis>` 的 `label`) | `text-foreground` + `font-medium`(見下節)【AI 建議,user 2026-12-29 同意】;產品給了 `fill` 或 `fontWeight`,那一項就照產品的 |
| 參考線的字、圓環圖中央的字(`<Label>`)、雷達圖外圈的分類字 | 同 Axis tick:中性底上的結構標籤(`../../tokens/color/color.spec.md`「這是什麼」對照表);產品給了 `fill` 就照產品的 |
| 資料標籤(`ChartLabelList`):站在長條、扇形、漏斗上 | 那個色塊的配對字色:白字 `--on-emphasis`,yellow、amber、lime 與 `--warning` 用 `--on-emphasis-dark`(`../../tokens/color/color.spec.md`「文字與圖示」對照表的飽和實心底,跟主要按鈕同一條) |
| 資料標籤(`ChartLabelList`):在色塊旁邊 | `text-foreground`(資料的值,同 Tooltip 值文字)【AI 推導】 |
| Dot fill | 依 series color |
| 面積圖填色 / 外框線 | `fillOpacity` 0.3 / `strokeWidth` 2(user 2026-10-21 09:25 回覆:甲案符合設計規格就用甲;展示與設計規格兩層共用 `_chart-style.ts`) |
| 滑過指示帶(長條圖) | `fill-neutral-hover`(見下節) |
| 滑過指示線(折線 / 面積 / 散佈 / 雷達) | `stroke-border`(見下節) |

### 軸標題

軸標題說的是「這一排數字是什麼」,是整條軸的小標:字級跟刻度一樣是 `text-caption`,用主要文字色加 `font-medium` 分出來(小標的寫法:`../../tokens/typography/typography.spec.md`)。刻度數字是次要文字色。字色、字重、字級一樣大這三項:【AI 建議,user 2026-12-29 看過淺色與深色的圖同意】。

- 作法相同的:Carbon Charts 標題 `font-weight: 600`、`$text-primary`,刻度 `$text-secondary`([來源](https://unpkg.com/@carbon/charts@1.27.28/scss/components/_axis.scss));AntV G2 標題不透明度 0.9、刻度 0.45,字重都是一般([來源](https://unpkg.com/@antv/g2@5.4.9/lib/theme/create.js))。
- 作法不同的:MUI X Charts 9.20 兩者同色、標題 14px 比刻度 12px 大([來源](https://unpkg.com/@mui/x-charts@9.20.0/internals/components/AxisSharedComponents.js));ECharts 6.1 兩者同色([來源](https://unpkg.com/echarts@6.1.0/lib/visual/tokens.js));Highcharts 13.1 標題反而比刻度淡([來源](https://unpkg.com/highcharts@13.1.1/css/highcharts.css))。
- 沒有 500 字重的中文字型會照一般粗細畫,那時靠顏色分【AI 推導】。
- 自己畫的標題(`label` 給函式或自己的元件)不會套;把軸包進自己的元件再放進圖表時也認不到,標題留次要文字色 —— 要一樣就在 `label` 自己給 `fill="var(--foreground)"` 與 `fontWeight={500}`【AI 推導】。

### 資料標籤

長條、扇形、漏斗上要直接標數字時用 `ChartLabelList`,用法與 Recharts 的 `LabelList` 相同。

- 在色塊上還是旁邊看 `position`,由 Recharts 判;字色照上表。自己給了 `fill` 或 `content` 就照自己的。
- 認得的色塊顏色:`--chart-1` ~ `--chart-5`、類別色的實心那一階、`--warning`(深字)。類別色只看色相、不分深淺階:yellow、amber、lime 用深字,其他用白字;認不出的自訂色一律白字。其他色相的淺階與淺色的自訂色要自己給 `fill`。
- 逐條換色:把顏色寫在資料列的 `fill`,標籤的字色與提示框的色點都跟著那一條;疊起來的長條,同一列的每一段會一起換。
- 不建議用 `<Cell fill>`:`<Bar>` 自己沒寫 `fill` 時,長條裡的字不會配那一條的顏色,一律主要文字色;`<Bar>` 有寫 `fill` 時,用它弄成空心的那一條會留著白字,淺色底上看不到 —— 空心也寫在資料列(`fill: 'none'`)(Recharts 3.11.3 沒有把它交給標籤)。Recharts 已把 `<Cell>` 標成過時、4.0 會拿掉([來源](https://unpkg.com/recharts@3.11.3/types/component/Cell.d.ts))。
- `<Cell>` 換的色,提示框的色點跟著那一條、那一點;疊起來的長條只換其中一段也對。空心的(`fill: 'none'`)色點用框線的顏色;花紋(`url(#…)`)、把圖形包進自己的元件、或軸寫了 `allowDuplicatedCategory={false}`(同名的類別只留一個)時,色點照系列色【AI 推導】。
- 用 `shape` 自己畫的看不到顏色,要自己給 `fill`。
- 直接用 Recharts 的 `LabelList`,字是套件自己的灰,不會跟著色塊換色。
- `Pie` 自己的 `label` 參數,字跟著那一片的顏色(黃色那一片在淺色底上看不清楚);要標數字改用 `<ChartLabelList position="outside" />`。
- 數字比長條還高或還寬時,露出來的部分照套件原本的畫法,不另外處理;長條很短的圖把數字放旁邊(`position="top"`)。
- 別家同樣依底色換字色:Highcharts 的 `contrast`(<https://api.highcharts.com/highcharts/series.column.dataLabels.color>)、AntV G2 的 `contrastReverse`(<https://g2.antv.antgroup.com/en/manual/component/label>)、Recharts 自己的主題(<https://recharts.github.io/en-US/guide/theming/>)。

### 滑過指示(Recharts 叫 tooltip cursor)

滑鼠停在圖上時,Recharts 除了浮出提示,還會標出「提示在講哪一個類別」:長條圖是整個類別位置上的一條帶,折線、面積、散佈、雷達圖與長條加線的組合圖是一條線。

- **為什麼可以有**:圖表不能點,滑過時本來不該變;這是全 DS 滑過原則的例外清單第 ② 項,規則與 Recharts 自己的說明住 `../../../ds-canonical/references/hit-area-canonical.md`「滑過原則」三-2,本檔只寫顏色。
- **顏色**:Recharts 3.11.3 把兩者的填色與描邊都寫死成 `#ccc`([`Cursor.tsx#L57-L60`](https://github.com/recharts/recharts/blob/v3.11.3/src/component/Cursor.tsx#L57-L60)),深色主題下是一條亮灰直條。`chart.css` 改成:
  - 帶 = `--neutral-hover`,不描邊,跟資料表格列滑過同一色。它是半透明的,疊在圖表所在的底(頁面或卡片)上,底色本身不換 —— 跟 `../../tokens/color/color.spec.md`「Hover 換色配對總則」對「底」的做法(疊一層 `--neutral-hover`)同一件事。
  - 線 = `--border`,比網格線 `--divider` 高一階,才看得出「這條是滑過指示、不是網格」。
  - 只換 Recharts 的預設值(選擇器看屬性值 `#ccc`),跟同檔網格、參考線的覆寫同一種寫法。
- **為什麼選這兩個顏色**:帶跟表格列同一色,是為了全 DS 同一種滑過語言(2026-09-26 user:「圖表灰帶確保符合我們一致的設計語言且視覺上合理就可以」)。不用 `--muted`:它在本 DS 的意思是「靜態、不可操作的面」(`color.spec.md`「Static Subtle Background」),不是滑過。因此比 MUI X([`ChartsAxisHighlightPath.ts#L10-L22`](https://github.com/mui/mui-x/blob/6503fbca0b62a298eebe6cf1af619a014a0f16b7/packages/x-charts/src/ChartsAxisHighlight/ChartsAxisHighlightPath.ts#L10-L22))與 shadcn([`chart.tsx#L67`](https://github.com/shadcn-ui/ui/blob/98a1fe67/apps/v4/registry/new-york-v4/ui/chart.tsx#L67))淡;要改深淺就改 `--neutral-hover` 那一個值,表格列與圖表一起變。逐點取色的實測 → `governance/archive/2026-12-23-spec-moved/chart.md`。

---

## 邊界案例

- **空資料 / 空 series**:`ChartContainer` 照常渲染(`aspect-video` 高度保留,不坍塌);無內建 empty state——「無資料」提示由 consumer 外層處理(見 `Empty` 元件)
- **Loading(資料抓取中)**:沒有內建的載入樣子,跟空資料一樣由使用端在外層處理(用哪一種見 `../CircularProgress/circular-progress.spec.md`「定位 + 姊妹元件分界(SSOT)」)
- **Tooltip / Legend 無 payload**:不渲染(return null),不留空殼
- **橫軸是數字、時間戳或日期**:提示的標題照寫滑鼠停在的那個橫軸值(0 也寫),`labelFormatter` 第一個參數收到的也是它;時間戳要變成看得懂的日期,座標軸給 `tickFormatter`、提示給 `labelFormatter`。沒有橫軸的圓餅、環圈寫系列名;沒寫座標軸的小圖、座標軸沒寫 `dataKey` 的也寫系列名,因為 Recharts 這時拿第幾筆(0、1、2)當值,不是資料。值是空字串時不留空行。圖表包成自己的元件時看不到座標軸寫了什麼,值剛好等於第幾筆的那一格會寫系列名;要避免就把 `ChartContainer` 一起放進那個元件。這點跟 shadcn 不同,它只認字串,數字軸的標題會寫成系列名([來源](https://github.com/shadcn-ui/ui/blob/6f31c22f1147ae1c48d7b2b78e8ded6b68cff2ff/apps/v4/registry/new-york-v4/ui/chart.tsx#L139-L142))
- **滑鼠停著不動、換了資料或座標軸的範圍**(自動更新的報表):提示改寫滑鼠底下現在那一格,跟再動一下看到的一樣,不留在舊的那一格;圓餅、散佈、桑基圖與 `shared={false}` 的長條,滑鼠底下變成空白就收掉;每條線自己帶的資料、圖表包成自己的元件再把資料傳進去的也算。手指點開的提示同一條,收掉之後換資料不會自己跑回來;滑鼠不在圖上、用方向鍵看資料點時,留在那一筆,滑過指示也移到那一筆的新位置;那一筆沒了就停在最後一筆【AI 推導 2026-12-27:依同一句「留在那一筆」】。Recharts 3.11.3 只在滑鼠進來、移動時算停在第幾格(`state/mouseEventsMiddleware.js`),所以 `ChartContainer` 換完之後照最後的位置再送一次「滑鼠進來」給它;產品的 `onMouseMove` 不會因此多收到,在那裡換資料(停在最右邊就載入更多)不會自己一直換下去。散佈的動畫每一格、長條沒有動畫時(系統設「減少動態」也是)換資料,每一塊都是新的元素;瀏覽器不替拿掉的那一塊送「離開」,底下變成空白時由 `ChartContainer` 替它送;底下是另一塊時瀏覽器自己會送「進來」,不再多送。所以產品寫在 `Pie`、`Bar`、`Scatter` 上的 `onMouseEnter` 收到的次數跟 Recharts 自己的一樣,在那裡存一個新物件也不會多畫。鍵盤那一格的位置則是按鍵那一刻存下來的(`state/keyboardEventsMiddleware.js`),所以替它往旁邊走一格再走回來;產品聽左右鍵的不會因此多收到。三個限度:滑鼠不在圖上時,換到只剩一筆沒有旁邊可走,圖表設 `throttledEvents` 把按鍵也延後沒辦法當場走完,這兩種提示的字是對的,滑過指示留在原來的位置;放在 `ChartContainer` 裡面的元件自己抓資料時它不知道,把 `ChartContainer` 一起放進那個元件;寫在自己元件裡面的圖表 `onMouseEnter` 會多收到一次。【AI 判斷 2026-12-27:同一種情況三家實跑,Chart.js 4.6.4 換完就寫現在那一格(`update()` 重播最後一次滑鼠事件),ECharts 6.1.0、Highcharts 13.1.1 停在舊的那一格;採前者,寫的跟指著的才是同一格】
- **滑鼠停在圖上、按左右鍵**:提示與滑過指示換到鍵盤停的那一格,讀屏念的也是那一格;滑鼠再動就回到滑鼠底下。圓餅、環圈、散佈與 `shared={false}` 的長條,提示聽的是滑鼠底下那一塊,也一樣。漏斗的資料要寫在 `FunnelChart` 的 `data`:寫在 `Funnel` 上時 Recharts 算不出有幾筆(`cartesian/Funnel.js` 沒有把自己的資料登記給圖表),左右鍵走不動,只用鍵盤時提示停在第一塊,離開圖表再走回來就看不到提示。矩形樹圖、桑基圖 Recharts 沒有做左右鍵,按了沒有作用。圖表設 `throttledEvents` 把按鍵也延後的,滑鼠停在圖上時換不動,移開才換得動。鍵盤自己記著一格,不從滑鼠那一格接著走;按了沒得換時提示不消失。按著 Alt、Ctrl、⌘ 的是瀏覽器的快捷鍵,不換格。手指在有座標軸的圖上點開的提示,Recharts 釘住到碰圖表外面為止(`chart/RechartsWrapper.js`),左右鍵換不動,換資料照樣跟上。Recharts 3.11.3 只要滑鼠還在圖上就一律聽滑鼠(`state/selectors/combiners/combineTooltipInteractionState.js`),所以 `ChartContainer` 在按下那一刻替它送一次「滑鼠離開」,滑鼠再動、按了沒得換時送一次「滑鼠進來」。產品寫在圖表上的 `onMouseEnter`、`onMouseLeave` 不會因此多收到;寫在自己元件裡面的、寫在 `Pie`、`Bar` 這些圖形上的 `onMouseEnter` 會。按完鍵再換資料時留在鍵盤那一格;滑鼠底下的圖形被換掉時(停在長條、面積的填色、扇形、資料點上;內容一樣、只是陣列換了一份的重畫也會),瀏覽器會當成滑鼠又進來一次,提示回到滑鼠那一格,再按鍵會接著走。【AI 判斷 2026-12-27:最後一次操作的說了算,跟選單的反白同一條(focus-canonical 規則一)】
- **產品自己設 `trigger="click"`**:點開之後換資料,提示與讀屏跟著第幾筆走(點開第 5 筆,換完寫的是現在的第 5 筆),那一筆沒了就停在最後一筆;提示框與標線留在原本的位置,標線可能對不到那一筆,要再點一次才會對上。Recharts 3.11.3 只在點下去時算位置【AI 推導】。
- **ChartConfig 項目缺 `color` / `theme`**:不注入該 key 的 `--color-{key}` variable(`ChartStyle` 過濾)
- **系列名不要跟原料色同名**:系列名會變成 `--color-{key}`(照 shadcn 的慣例,[chart.tsx#L104](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/chart.tsx#L104)),而原料色的名字也是 `--color-*`。會出事的只有兩種,`ChartContainer` 在開發期都會印警告(不改行為),請換一個系列名:
  - 系列名剛好是原料色名(例 `blue-6`、`neutral-4`),圖表裡又有直接讀原料色的東西(分類色的標籤 / 頭像 / 月曆事件)
  - 系列名取 `white` / `black`,圖表裡又有帶 `data-theme` 的子元素

  語意色與 `bg-*` / `text-*` class 不受影響。保留慣例、只警告不報錯是【AI 推導 2026-11-15】,user 沒有回覆這一題。
- **單一資料點 / 大資料量**:由 Recharts engine 處理,本 wrapper 無額外行為;大資料量的取樣 / 聚合屬 consumer 職責。**RTL 不支援**，全域 owner 見 `packages/design-system/README.md#compatibility-matrix`。

---

## 禁止事項

- ❌ **不硬寫色值**：`<Bar fill="#3b82f6" />` 違規,改用 `fill="var(--color-{key})"` 搭配 ChartConfig
- ❌ **不用 shadcn chart color token**(`--chart-1`..`--chart-5` 我們有自己的定義;shadcn 預設是另一套色票(現行指向 Tailwind 色階,如 `--chart-1: var(--color-blue-300)`),沿用會與我們的 oklch palette 漂移)([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/app/globals.css#L120))
- ❌ **不自訂 Tooltip / Legend 視覺**（一律用 `ChartTooltipContent` / `ChartLegendContent`,確保跨圖表視覺一致）
- ❌ **不自訂滑過指示的顏色**(`<ChartTooltip cursor={{ fill: … }} />` 這類):`chart.tsx` 只換 Recharts 的預設色,自己傳的顏色會原樣畫出來、繞過 DS token
- ❌ **同一張圖不超過 5 種顏色**(見「類別色 token」)
- ❌ **不在 chart 裡放互動元件**（Button / Input）——chart 是 passive 視覺化層,互動走 toolbar / filter（action-bar pattern）

---

## 為何無 SizeMatrix / StateBehavior(Inspector 改 chart-type playground）

決定圖表長相的是資料(`data`)與配色(`ChartConfig`),不是 variant 或 size:

- **Inspector 是圖表類型的試玩區**:切 `type`(bar / line / area / pie)、`showLegend`、`showGrid`、`tooltipIndicator`(dot / line / dashed),看同一份 `ChartConfig` 在不同圖表的樣子。
- **無 SizeMatrix**:高度由比例或 `className` 決定(見「定位」)。
- **無 StateBehavior**:圖表不能操作(鍵盤聚焦時有全域焦點框);滑過時出現的提示與滑過指示是給人看的資訊,不是元件狀態。

對應 anatomy story:`Overview`(API 速查)+ `Inspector`(chart-type playground)+ `ColorMatrix`(5 色 categorical token 與 tooltip/legend/grid 視覺 token)+ `Accessibility`(無障礙)。

---

## A11y 預設

- **顏色非唯一語義**：不只靠色彩區分類別,配合 icon / label / pattern（Recharts 的 `strokeDasharray` 等）讓色盲 / 黑白列印仍可辨識
- **Tooltip 鍵盤可存取**：Recharts v3 的 `accessibilityLayer`(Recharts 3.x 預設啟用;本 DS 長條 / 折線 / 面積範例另顯式標明此 prop 文件化依賴,圓餅 / 環圈走預設)內建鍵盤導覽——圖表 SVG 自動取得 `tabIndex=0` + `role="application"`,使用者用方向鍵 ←/→ 沿軸刻度逐一瀏覽資料點,讀屏器朗讀當前資料點;無需 controlled `activeIndex` 手動接線。一張圖只有這一個 Tab 停點:圓餅 / 環圈裡 Recharts 另給的那一站沒有任何按鍵可用,由 `ChartContainer` 拿掉
- **對比度**：`--chart-*` 兩主題都 step-6(淺色的 yellow 用 step-7;2026-09-26 深色由 step-5 改 step-6),理由與對比數字見 `../../tokens/color/color.spec.md`「Utility Tokens」`--chart-*` 列

---

## 相關

- `../../tokens/color/color.spec.md` — `--chart-1..5` semantic token 定義
- `../../../ds-canonical/references/hit-area-canonical.md` — 滑過原則(為什麼圖表可以有滑過指示帶)
- Recharts v3 官方文件 — `https://recharts.org`
- shadcn chart 原始參考 — `https://ui.shadcn.com/docs/components/chart`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `elevation.spec.md`
