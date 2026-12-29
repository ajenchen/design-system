---
component: Columns
family: self-contained
variants: {}
sizes: {}
traits: []
benchmark:
  - Atlassian grid: https://atlassian.design/foundations/grid
  - Atlassian Grid primitive: https://atlassian.design/components/primitives/grid/examples
  - IBM Carbon 2x Grid: https://carbondesignsystem.com/elements/2x-grid/overview/
  - Mantine SimpleGrid: https://mantine.dev/core/simple-grid/
  - Braid Columns: https://seek-oss.github.io/braid-design-system/components/Columns
  - WordPress Columns block: https://wordpress.org/documentation/article/columns-block/
---

# Columns 設計原則

## 定位

Columns 是**幾塊內容等寬並排、放不下就換到下一列**的那一層:只管三件事 —— 放得下幾欄就排幾欄、每欄等寬;放不下的換到下一列,只剩一欄時每塊整條寬;塊與塊之間的間距,左右、上下分開設。判斷看**放這幾塊的那一區自己多寬**,不看整個螢幕。

**Layout Family**:非上述 family —— self-contained(版面容器,沒有 slot 結構)。

**實作基礎**:自建(native `<div>` + CSS Grid)。DS 沒有既有的「並排 → 上下排」零件可擴充(2026-12-19 grep `components/`、`patterns/`、`styles/` 與 `tokens/` 的 `@utility`:沒有任何依容器寬換排法的版面零件;`DescriptionList` 的 `cols` 是 key / value 排幾欄,見「近親元件分界」)。

**出處**:BL-724。user 2026-12-19 問「「窄螢幕時，DS 要不要訂一條通則：放不下就改成單欄、工具列收進「更多」選單。」單欄是什麼」(問句);0.1.0-beta.168 決策頁該題寫「看放這兩塊的那一區自己有多寬,不看整個螢幕;兩塊中間空 16 …… 那一區寬 496 以上才並排(240 + 16 + 240)」並列七個情境,user 在該題留言「上下排可以，gap會維持對嗎？」= 採納,間距問句答「會維持,並排時左右、上下排時上下都是 16」(待辦 BL-724 evidence[5])。**元件名 `Columns`、寫成一個元件是落地時的工程判斷【AI 推導 2026-12-19】**(理由見「為什麼是獨立元件、名字叫 Columns」)。幾塊都可以、間距分開設是 2026-12-24 補的,出處在「間距」。工具列那半句不在本元件:操作列放不下收進「⋯」選單,`../../patterns/action-bar/action-bar.spec.md` 早已規定。

---

## 版面規則

設 Columns 這一層的寬 = W(就是「放這幾塊的那一區」),每塊下限 = 240(`../../lib/content-block-width.ts` 的 `CONTENT_BLOCK_WIDTH_MIN`,與側欄、右側面板沒設時的最小寬同一個值 —— `../Sidebar/sidebar.spec.md`「尺寸規範」`--sidebar-width` 那一列;決策頁「240 是我推的:取自側欄和右側面板的最小寬」),間距沒設時 = 這一層讀到的 `--layout-space-loose`(標準密度 16、寬鬆 24;跟著局部密度走):

- **放得下幾欄就排幾欄**:n 欄並排要 W ≥ n × 240 + (n − 1) × 左右間距。塊數比放得下的欄數少,就只排那幾欄、撐滿。每欄等寬 = (W − (n − 1) × 左右間距) / n,原始碼裡先寫的那塊在左。
- **放不下的換到下一列**:從左邊第一欄接著排,跟上一列一樣寬、對齊同一欄;落單的那塊不拉成整條寬(三塊:3 → 2 + 1 → 1)。(CSS Grid 的自動排法,同一欄上下對齊;AI 擬,user 2026-12-24 看過圖說可以,原話見「間距」的出處)
- **兩塊、間距沒設時**(user 2026-12-19 在決策頁留言「上下排可以，gap會維持對嗎？」核准的數字):
  - **門檻 = 2 × 240 + loose**(標準密度 496、寬鬆 504)。門檻由 token 算出來,不寫死 496。
  - **W ≥ 門檻:並排**,兩塊等寬 = (W − loose) / 2(一定 ≥ 240),中間左右空 loose。
  - **W < 門檻:上下排**,每塊 = W,中間上下空 loose —— 與並排時同一個值(決策頁留言「gap會維持對嗎？」的答案)。
- **左右間距換了,門檻跟著變**:同一條式子,不用另外設(左右 32 時兩欄門檻 = 512)。上下間距不影響門檻。
- **再窄也不水平溢出**:W 比 240 還窄時每塊 = W,不撐出捲動。
- **整個外框放不下時左右捲動不變**:AppShell 四區合計放不下時整個殼水平捲動(`../AppShell/app-shell.spec.md`「版面規則」§8)照舊;本條只管殼**裡面**並排的幾塊。
- **同一列等高**:較矮的那塊撐到同高(格子預設);有框的幾塊看起來一樣高。不同列各算各的高。

寫法(CSS Grid,不用 JS 量寬、不用斷點):`grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr))` + `gap: var(--layout-space-loose)`;有設間距的那個方向,用行內的 `column-gap` / `row-gap` 蓋過去。放不下的塊自動換到下一列;空的欄由 `auto-fit` 收掉,幾塊撐滿;`min(240px, 100%)` 讓比 240 還窄的區塊不溢出。

### 間距(左右 `columnGap`、上下 `rowGap`)

兩個方向各設各的,各自預設 `loose`:沒設的那個方向不受另一個影響。

| 值 | 標準 / 寬鬆密度 | 跟密度變嗎 |
|---|---|---|
| `tight` | 12 / 16 | 會(`--layout-space-tight`) |
| `loose`(預設) | 16 / 24 | 會(`--layout-space-loose`) |
| `loose-2x` | 32 / 48 | 會。由 `loose` 推出,不是另一個公開 token |
| 數字 | 那麼多 px | 不會 |
| 字串(CSS 長度) | 那個長度 | 不會(裡面自己寫 token 變數的除外) |

- **先用前三個建議值**。何時選哪一個照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3 與「組 ↔ 組」,這裡不重寫。
- **自訂值**:有理由才用;建議值已經有的距離不自己填(見「禁止事項」)【AI 推導】。
- 瀏覽器不收的值(不是長度的字串、負數)照預設 `loose` 畫。
- 出處:user 2026-12-24 看過「左右、上下可以分開設」的提案後說「我覺得可以讓消費者自定義但我們有建議值，其他可以按照世界級的設計Atlassian,此外我們提供的那幾種符合我們ds一致的設計語言，對吧？」(Atlassian 的做法 = [Grid](https://atlassian.design/components/primitives/grid/code) 的 `columnGap` / `rowGap`);看過三塊換列與兩種間距的圖後說「Column的示意可以」。三個名字、數字 = px 與字串 = CSS 長度(同 `maxHeight`)、不另做同時設兩個方向的 `gap` 是【AI 推導 2026-12-24】,理由見「參數與值的名字」。

### 七個情境(決策頁原列,標準密度;寬度單位 = 螢幕上的點)

| 情境 | 那一區寬 W | 結果 |
|---|---|---|
| 桌機全寬 | 1200 | 並排,每塊 592 |
| — | 900 | 並排,每塊 442 |
| — | 500 | 並排,每塊 242 |
| — | 490 | 上下排,每塊 490(並排每塊只有 237) |
| 桌機 1280,左邊側欄和右側面板都打開(各 240) | 主區約 800,扣掉頁面左右各 16 仍超過 496 | 並排 |
| 側欄拉寬 | 480 | 上下排,每塊 480 |
| 桌機視窗縮到 500 | 約 468 | 上下排,每塊 468 |

最後一列在決策頁上原本是手機 375(上下排,每塊 343);窄寬只看桌機縮窄,改成桌機最窄的 500,結果同樣是上下排。

三塊(間距沒設,同一條式子;卡片「通知設定」裡實量):W 806 → 三欄,每塊 258;W 566 → 兩欄 + 換列一塊,每塊 275;W 326 → 一欄,每塊 326。三欄的門檻是 752(寬鬆密度 768)。

改前改後(決策頁的圖):外框 340、放兩塊的那一區約 308、寫死各占一半時每塊只有約 146,每行字被擠斷;用 Columns 後 308 < 496 → 上下排,每塊約 308。

### 狀態疊加(M5:密度 × 那一區寬 × 放在哪)

下表是兩塊、間距沒設時。塊數或左右間距不同,把門檻換成「n × 240 + (n − 1) × 左右間距」,其餘關係不變;有設的方向用設的值。

| 密度 | 那一區寬 vs 門檻 | 主區(AppShell `children`) | 右側面板 body / 卡片裡 |
|---|---|---|---|
| 標準(loose 16,門檻 496) | ≥ 496 | 並排,每塊 (W − 16) / 2 | 同左(面板拖寬到 496 以上時) |
| 標準 | < 496 | 上下排,每塊 W,上下空 16 | 同左(右側面板常見寬 320–480 都在這一格) |
| 寬鬆(loose 24,門檻 504) | ≥ 504 | 並排,每塊 (W − 24) / 2 | 同左 |
| 寬鬆 | < 504 | 上下排,每塊 W,上下空 24 | 同左 |
| 任一 | W < 240 | 上下排,每塊 = W,不溢出 | 同左 |

**局部密度**(`data-layout-space` 子樹)只改 loose 與門檻,上表關係不變。**捲動**不影響:捲軸佔的寬照瀏覽器算進 W。**浮層**(Dialog / Sheet)裡同一條:W 就是浮層 body 給它的寬。

### 為什麼看那一區、不看螢幕(M29 owner 表的結論)

| 候選 owner | 規範句 | 衝突 / 結論 |
|---|---|---|
| `../WidthContainer/width-container.spec.md`「版面規則」 | 「裡面並排的幾塊放不下時換到下一列,住 `../Columns/columns.spec.md`」 | 一致:WidthContainer 管一整塊的最大寬與兩側 loose,裡面並排的放不下怎麼排由本檔定 |
| `../AppShell/app-shell.spec.md`「版面規則」§8 | 「Main 與已決定並排面板的最小寬(+ 細列)合計超過視窗寬 → 各自維持最小寬,**整個殼水平捲動**」 | 不衝突:§8 管四區,本檔管四區**裡面**並排的幾塊;同一個主區寬會因側欄、右側面板開關而變,所以判斷只能看那一區,不能看視窗 |
| `../../tokens/layoutSpace/layoutSpace.spec.md`「總原則」 | 「並列、互不依賴 → `loose`」 | 一致:幾塊是並列、互不依賴的,預設間距 = loose;換列時仍是同一組,間距不變 |
| `../Sidebar/sidebar.spec.md`「尺寸規範」 | 「產品沒設時 Menu 與 Right panel 的最小寬也是 240」 | 每塊下限取這個值;值的住處 = `../../lib/content-block-width.ts`,為什麼只有一個住處見 `../AppShell/app-shell.spec.md`【AI 推導 2026-12-19】 |

### 為什麼是獨立元件、名字叫 Columns(M21 三題、命名三重 test;AI 推導 2026-12-19)

M21 新元件三題:

1. **既有元件加參數做得到嗎?** 做不到:候選 WidthContainer 只管一整塊的最大寬與兩側;DescriptionList 的 `cols` 排的是 key / value 對,不是任意幾塊內容;AppShell 只管四區。
2. **世界級是獨立元件還是參數?** 獨立元件:「世界級對照」表後三列都是(連結見該表)。
3. **值的形狀不同嗎?** 收任意幾塊內容與兩個方向的間距,沒有欄數、欄寬參數;WidthContainer 收的是最大寬,DescriptionList 的 `cols` 收欄數。

命名三重 test(`../../../ds-canonical/references/naming-conventions.md`「三重 test」):

1. **對齊既有 DS 詞彙**:`DataTable` 的 `columns` 參數(`../DataTable/data-table.tsx`)是表格裡並排的直欄,元件名用同一個詞、同一個意思(並排的欄);`DescriptionList` 排幾欄用的是縮寫 `cols`(`../DescriptionList/description-list.tsx`),意思相同。
2. **≥ 2 家用這個詞**:Braid 的元件與 WordPress 的區塊都叫 Columns(連結見「世界級對照」表)。
3. **同字串在其他元件有不同意思嗎?** `DataTable` 的 `columns` 參數是表格每一欄的定義(`../DataTable/data-table.spec.md`),指的也是並排的直欄,只是那邊是參數值、這裡是元件名,不是同字不同義;`DescriptionList` 的 `cols` 是縮寫、同義。

### 參數與值的名字(命名三重 test;AI 推導 2026-12-24)

| 名字 | 1. DS 既有詞彙 | 2. ≥ 2 家用這個詞 | 3. 同字不同義? |
|---|---|---|---|
| `columnGap` / `rowGap` | `rowGap` 已登記為「CSS 的直向行距」(`../../../ds-canonical/references/props-naming.md`),`columnGap` 是同一對的另一半 | Atlassian([Grid](https://atlassian.design/components/primitives/grid/code))、Chakra([SimpleGrid](https://chakra-ui.com/docs/components/simple-grid));也是 CSS 本來的名字 | 沒有。一列裡面的橫向間距另叫 `rowColumnGap` |
| `tight` / `loose` | 就是 `--layout-space-tight` / `--layout-space-loose` | Semi Design([Space](https://semi.design/en-US/basic/space))、Polaris([LegacyStack](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/LegacyStack/LegacyStack.tsx)) | 沒有 |
| `loose-2x` | `layoutSpace.spec.md` 自己的寫法「loose × 2」 | 把倍數寫進名字:Atlassian 的 `space.200`([基準的 200%](https://atlassian.design/foundations/spacing))、Polaris 的 `gap='200'`([InlineGrid](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/InlineGrid/InlineGrid.tsx)) | 沒有 |

---

## 何時用

- **一個區塊裡左右並排的兩塊內容**,例:通知規則卡片裡「Email 通知 / 站內通知」兩組勾選;設定頁的「帳單地址 / 寄送地址」;議題詳情的「描述 / 屬性」兩欄。
- **三塊以上、每塊一樣寬的內容**,例:建立工作項目的欄位、一排應用程式卡片。放得下幾欄就排幾欄,不用自己寫斷點。
- **主區或右側面板裡並排的卡片**:面板可以拖寬、主區會因側欄開關變寬變窄,用同一個元件就自動跟著換排法。

## 何時不用

| 場景 | 改用 | 原因 |
|---|---|---|
| 欄寬不一樣、要跨欄,或每列固定幾張 | 產品自己用 CSS Grid 排 | Columns 每欄等寬,欄數由那一區的寬決定 |
| 表單的「標籤在左、欄位在右」 | `Field orientation="horizontal"`(`../Field/field.spec.md`「Orientation」) | 那是一個欄位的兩部分,不是並列的內容 |
| key / value 清單排兩欄 | `DescriptionList cols={2}`(`../DescriptionList/description-list.spec.md`) | 那是一串同性質的資料對 |
| 並排的輸入框(起訖時間、姓 / 名) | 照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 5 的橫排輸入框 | 一組相關的輸入,間距固定、不換排。互不相干的兩個欄位各占一半(例:名稱 / 電子郵件)→ 用 `Columns`【AI 推導】 |
| 操作列的按鈕放不下 | `../../patterns/action-bar/action-bar.spec.md` 的末端溢出(收進「⋯」選單) | 按鈕列收進選單,不是改上下排 |
| 想寫兩個 `w-1/2` 或 `grid-cols-2` 排兩塊 | 改用 `Columns` | 寫死各占一半,窄了每塊被擠到 240 以下、字被擠斷(本元件要收掉的寫法) |

## 近親元件分界

| vs | 差異軸 | 何時用 Columns |
|---|---|---|
| **WidthContainer** | 一整塊內容的最大寬、置中、兩側 loose | Columns 放在 WidthContainer 裡面:WidthContainer 給最大寬,Columns 在那個寬裡決定排幾欄 |
| **DescriptionList `cols`** | key / value 對排幾欄 | 每塊各自是一段內容時 |
| **AppShell 四區** | 區塊本身多寬、放不下整個殼捲動 | 區塊裡面的幾塊 |
| **DataTable** | 二維資料,放不下在表格裡橫向捲 | 不是表格的內容 |

---

## API

| Prop | Type | Default | 說明 |
|---|---|---|---|
| `children` | React 元素 | — | 並排的幾塊,先寫的在左,放不下的換到下一列。只放一塊時那一塊撐滿 |
| `columnGap` | `'tight' \| 'loose' \| 'loose-2x' \| number \| string` | `'loose'` | 左右間距,也算進門檻。值見「間距」 |
| `rowGap` | 同 `columnGap` | `'loose'` | 換列後上下兩列的間距 |
| `className` / `style` / 其餘 `div` 屬性 | — | — | 原樣傳到根節點(例:`aria-label`) |

沒有欄數、欄寬、門檻參數:每塊下限 240 是 DS 的值,產品不改(決策頁核准的就是這個數字);欄數、欄寬沒有明確需求,不先做(user 2026-12-12 逐字「沒有明確需求不需要做這種客製化」,BL-452,講的是別的元件)。也沒有同時設兩個方向的 `gap`:兩個都要改就兩個都寫。

**Token**:消費 `--layout-space-loose`(預設間距,門檻的一部分)與 `--layout-space-tight`(`tight` 時);每塊下限讀 `../../lib/content-block-width.ts`。

```tsx
import { Columns } from '@qijenchen/design-system'

<Columns>
  <CheckboxGroup …>{/* Email 通知 */}</CheckboxGroup>
  <CheckboxGroup …>{/* 站內通知 */}</CheckboxGroup>
</Columns>

// 每一塊各有標題、主題不同:兩個方向都拉開
<Columns columnGap="loose-2x" rowGap="loose-2x">…</Columns>
```

---

## 世界級對照

| 系統 | 換排的依據 | 原文 |
|---|---|---|
| Atlassian | 視窗寬,斷點換欄數 | 「At each breakpoint, the gutter width, margin width, and number of columns adjust within the main content area.」「Breakpoints are based on the viewport width, not the width of the main content area.」最窄的 320–479px 是 2 欄([Grid](https://atlassian.design/foundations/grid)) |
| IBM Carbon | 視窗寬,斷點換欄數 | 「Column count grows with browser width.」「Within a breakpoint, the column count is constant, and unit size scales with screen size.」Small 4 欄、Medium 8 欄、Large 16 欄([2x Grid](https://carbondesignsystem.com/elements/2x-grid/overview/)) |
| Mantine | 可選視窗或容器寬;也可給最小欄寬自動算欄數 | 「With container queries, grid columns and spacing will be adjusted based on the container width, not the viewport width.」`minColWidth`:「automatically adjust the number of columns based on available space and minimum column width」([SimpleGrid](https://mantine.dev/core/simple-grid/)) |
| Braid | 窄了收成一欄 | 「Columns can be collapsed into a single vertical stack responsively using the collapseBelow prop」([Columns](https://seek-oss.github.io/braid-design-system/components/Columns)) |
| WordPress | 預設窄了上下疊;預設等高 | 「When enabled, columns stack vertically on smaller screens instead of remaining side by side.」「**Stretch to fill** is the default behavior and makes the column fill the available height of the Columns block.」([Columns block](https://wordpress.org/documentation/article/columns-block/)) |

**讀法**:上表五家窄了都減少欄數或疊成一欄,沒有一家讓並排內容在窄時硬擠。差別在依據:前兩列明寫看視窗;本 DS 看那一區自己的寬(user 採納的決策頁原句),同第三列的容器寫法 —— AppShell 的主區會因側欄、右側面板開關而變寬變窄,看視窗會在面板打開時判錯。

**間距怎麼給**(2026-12-24 讀到原文):

| 系統 | 左右 / 上下 | 收什麼 | 原文 |
|---|---|---|---|
| Atlassian Grid | `columnGap` / `rowGap`,另有 `gap` | 只收 token | 「Represents the space between each column.」「Represents the space between each row.」([屬性](https://atlassian.design/components/primitives/grid/code)) |
| Chakra SimpleGrid | `columnGap` / `rowGap` | 有名字的 token,也收 CSS 長度([型別](https://github.com/chakra-ui/chakra-ui/blob/main/packages/react/src/styled-system/generated/system.gen.ts)) | 「props to change the row and column spacing between the grid items」([SimpleGrid](https://chakra-ui.com/docs/components/simple-grid)) |
| MUI Grid | `columnSpacing` / `rowSpacing` | 數字或字串 | 「The spacing value can be any positive number (including decimals) or a string.」([Grid](https://mui.com/material-ui/react-grid/)) |
| Mantine SimpleGrid | `spacing` / `verticalSpacing` | 有名字的檔位,也收數字([型別](https://github.com/mantinedev/mantine/blob/master/packages/@mantine/core/src/core/MantineProvider/theme.types.ts)) | 「By default, it is also used for vertical spacing between rows.」([SimpleGrid](https://mantine.dev/core/simple-grid/)) |
| Ant Design Grid | `gutter={[左右, 上下]}` | 數字、字串 | 「make horizontal and vertical spacing work at the same time」([Grid](https://ant.design/components/grid)) |
| Ant Design Flex | 一個 `gap` | 三個有名字的,也收自訂 | 「You can also customize the gap size.」([Flex](https://ant.design/components/flex)) |
| Semi Design Space | 一個 `spacing`(可給陣列) | `tight` / `medium` / `loose`,也收數字 | 「allow to pass in number to customize the spacing size」([Space](https://semi.design/en-US/basic/space)) |
| Polaris InlineGrid、Braid Tiles | 只有一個 | 只收 token | 「The spacing between children. Accepts a spacing token」([InlineGrid](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/InlineGrid/InlineGrid.tsx))、「Control the amount of space between each tile」([Tiles](https://seek-oss.github.io/braid-design-system/components/Tiles)) |

**讀法**:前五列左右、上下分得開。第一列只收 token;第二、四、六、七列是有名字的值與自訂值並存 —— 本 DS 照這一種,名字用自己的 token。

---

## 禁止事項

- ❌ **兩個 `w-1/2` / `basis-1/2` 或沒有窄寬退路的 `grid-cols-2` 排兩塊** —— 寫死各占一半,窄了每塊被擠到 240 以下(本元件要收掉的寫法;產品端由檢查擋,見「機械強制」)。
- ❌ **用 `style` / `className` 改掉換排或間距**(例:`grid-cols-2`、`gap-0`)—— 換排改掉等於自己寫一份不換排的版本;間距走 `columnGap` / `rowGap`。
- ❌ **用視窗斷點(`md:grid-cols-2`)排並列的兩塊** —— 側欄、右側面板打開時主區變窄,視窗寬判不出來;改用 Columns。
- ❌ **建議值已經有的距離自己填數字**(例:`columnGap={16}`)—— 寬鬆密度不會跟著變;寫 `loose`。【AI 推導】

## 邊界案例

- **只放一塊**(其他塊依權限不顯示):那一塊撐滿。
- **一塊裡有長網址、長英文字**:那一塊照自己的寬折行或截斷(欄位、文字元件自己的規則);Columns 不因內容撐寬欄。
- **同一列高度差很多**:矮的那塊撐到同高;不想撐高時那一塊自己加 `self-start`。
- **放在卡片裡**:W = 卡片內距裡面的寬(決策頁改前圖:外框 340、那一區約 308)。
- **密度切換中**:門檻跟著 loose 立刻重算,不需要 JS;自訂值的那個方向不變。

## 常見誤解

- **「門檻是 480」** —— 不是;門檻含中間的間距,標準密度 496、寬鬆 504。
- **「上下排時間距變小」** —— 不會;沒設間距時,並排的左右間距與上下排的上下間距是同一個 loose。
- **「看螢幕寬就好」** —— 不行;同一個螢幕寬,側欄與右側面板開關會讓主區差好幾百。

## 為何無 ColorMatrix / SizeMatrix / StateBehavior

- **無 color token**:本身不畫任何東西(沒有底色、邊框)。
- **無 size**:下限是 DS 的值,不是元件檔位;窄處上下排看使用指引,換欄門檻與間距的建議值看設計規格「元件總覽」。
- **無互動狀態**:不可聚焦、不可點。

## A11y 預設

本元件無互動:不加 role、不加 landmark。閱讀順序 = 原始碼順序,並排(左 → 右)與上下排(上 → 下)一致,換排不改讀屏與 Tab 順序(只用 CSS Grid 自動排,不用 `order` 改位置)。

**空值 / 驗證 / Loading**:不適用 —— 本元件不持有資料。

## 機械強制

- **量測閘**:`scripts/gates/browser/header-content-sides-invariant.mjs` 的並排段(與版心段同一支、同一次瀏覽器啟動;不另開閘)—— 建置好的 Storybook 裡,原始碼用到 `<Columns` 的每一個範例檔的每一則 story 都打開,頁面上每一個實例 md / lg 各量:門檻 + 4(標準密度 = 500)、剛好門檻、門檻 − 1、門檻 − 6(標準密度 = 490)、200 寬;三塊以上再量三欄門檻的 + 4、剛好、− 1(2 + 1)。門檻用那個實例設的左右間距算。每一格都看:排幾欄、每欄等寬且 ≥ 240(一欄時 = 那一區寬)、換列的對齊上一列同一欄、左右與上下間距 = 設的值(沒設 = loose)、沒有水平溢出。每次都跑對照組(寫死兩欄、下限改小、間距拿掉、落單那塊拉滿、設的間距沒作用),沒紅 = 儀器失效;用到 Columns 的範例檔在建置裡找不到、或一個實例都沒畫出來 = 儀器失效。
- **產品端檢查**:`check_consumer_code_quality.sh` —— 產品 `apps/*/src` 與登記過的共用層:沒有前綴的 `grid-cols-2`(含 `grid-cols-[1fr_1fr]`、`grid-cols-[repeat(2,…)]`)而同一個 className 沒有任何帶前綴的 `grid-cols-*` 退路,或同一層兩個以上沒有前綴的 `w-1/2` / `basis-1/2`(自己定位的元素不算:帶 `absolute` / `fixed`,或帶 `left-*` 這類位移而不是 `relative` —— 例如示意圖裡兩個錯開交疊的小視窗;`Skeleton` 的佔位寬不算)→ 擋;真有理由在那一行或上一行寫 `@columns-allow: <至少 8 個字的理由>`。

## 相關

- `../WidthContainer/width-container.spec.md` —— 一整塊內容的最大寬(Columns 常放在它裡面)
- `../AppShell/app-shell.spec.md` —— 版面規則 §8(整個殼水平捲動)、Main slot
- `../../tokens/layoutSpace/layoutSpace.spec.md` —— 總原則(並列 → loose)
- `../Sidebar/sidebar.spec.md` —— 尺寸規範(240 的出處)
- `../../lib/content-block-width.ts` —— 240 的住處
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/columns.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `layoutSpace.spec.md`
