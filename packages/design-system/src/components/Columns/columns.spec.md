---
component: Columns
family: self-contained
variants: {}
sizes: {}
traits: []
benchmark:
  - Atlassian grid: https://atlassian.design/foundations/grid
  - IBM Carbon 2x Grid: https://carbondesignsystem.com/elements/2x-grid/overview/
  - Mantine SimpleGrid: https://mantine.dev/core/simple-grid/
  - Braid Columns: https://seek-oss.github.io/braid-design-system/components/Columns
  - WordPress Columns block: https://wordpress.org/documentation/article/columns-block/
---

# Columns 設計原則

## 定位

Columns 是**左右兩塊內容並排、放不下就改上下排**的那一層:只管三件事 —— 兩塊夠寬時並排、等寬;放不下時上下排、每塊整條寬;兩塊之間的間距。判斷看**放這兩塊的那一區自己多寬**,不看整個螢幕。

**Layout Family**:非上述 family —— self-contained(版面容器,沒有 slot 結構,只收兩個子元素)。

**實作基礎**:自建(native `<div>` + CSS Grid)。DS 沒有既有的「並排 → 上下排」零件可擴充(2026-12-19 grep `components/`、`patterns/`、`styles/` 與 `tokens/` 的 `@utility`:沒有任何依容器寬換排法的版面零件;`DescriptionList` 的 `cols` 是 key / value 排幾欄,見「近親元件分界」)。

**出處**:BL-724。user 2026-12-19 問「「窄螢幕時，DS 要不要訂一條通則：放不下就改成單欄、工具列收進「更多」選單。」單欄是什麼」(問句);0.1.0-beta.168 決策頁該題寫「看放這兩塊的那一區自己有多寬,不看整個螢幕;兩塊中間空 16 …… 那一區寬 496 以上才並排(240 + 16 + 240)」並列七個情境,user 在該題留言「上下排可以，gap會維持對嗎？」= 採納,間距問句答「會維持,並排時左右、上下排時上下都是 16」(待辦 BL-724 evidence[5])。**元件名 `Columns`、寫成一個元件、只收兩塊是落地時的工程判斷【AI 推導 2026-12-19】**(理由見「為什麼是獨立元件、名字叫 Columns」)。工具列那半句不在本元件:操作列放不下收進「⋯」選單,`../../patterns/action-bar/action-bar.spec.md` 早已規定。

---

## 版面規則

設 Columns 這一層的寬 = W(就是「放兩塊的那一區」),每塊下限 = 240(`../../lib/content-block-width.ts` 的 `CONTENT_BLOCK_WIDTH_MIN`,與側欄、右側面板沒設時的最小寬同一個值 —— `../Sidebar/sidebar.spec.md`「尺寸規範」`--sidebar-width` 那一列;決策頁「240 是我推的:取自側欄和右側面板的最小寬」),間距 = 這一層讀到的 `--layout-space-loose`(標準密度 16、寬鬆 24;跟著局部密度走):

- **只排左右兩塊**:兩個子元素,原始碼裡先寫的那塊在左;上下排時它在上。
- **門檻 = 2 × 240 + loose**(標準密度 496、寬鬆 504)。門檻由 token 算出來,不寫死 496。
- **W ≥ 門檻:並排**,兩塊等寬 = (W − loose) / 2(一定 ≥ 240),中間左右空 loose。
- **W < 門檻:上下排**,每塊 = W,中間上下空 loose —— 與並排時同一個值(決策頁留言「gap會維持對嗎？」的答案)。
- **再窄也不水平溢出**:W 比 240 還窄時每塊 = W,不撐出捲動。
- **整個外框放不下時左右捲動不變**:AppShell 四區合計放不下時整個殼水平捲動(`../AppShell/app-shell.spec.md`「版面規則」§8)照舊;本條只管殼**裡面**左右並排的兩塊。
- **並排時兩塊等高**:兩塊一列,較矮的那塊撐到同高(格子預設);有框的兩塊看起來一樣高。

寫法(CSS Grid,不用 JS 量寬、不用斷點):`grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr))` + `gap: var(--layout-space-loose)`。放不下第二欄時第二塊自動換到下一列;空的欄由 `auto-fit` 收掉,兩塊撐滿;`min(240px, 100%)` 讓比 240 還窄的區塊不溢出。

### 七個情境(決策頁原列,標準密度;寬度單位 = 螢幕上的點)

| 情境 | 那一區寬 W | 結果 |
|---|---|---|
| 桌機全寬 | 1200 | 並排,每塊 592 |
| — | 900 | 並排,每塊 442 |
| — | 500 | 並排,每塊 242 |
| — | 490 | 上下排,每塊 490(並排每塊只有 237) |
| 桌機 1280,左邊側欄和右側面板都打開(各 240) | 主區約 800,扣掉頁面左右各 16 仍超過 496 | 並排 |
| 側欄拉寬 | 480 | 上下排,每塊 480 |
| 手機 375 | 約 343 | 上下排,每塊 343 |

改前改後(決策頁的圖):外框 340、放兩塊的那一區約 308、寫死各占一半時每塊只有約 146,每行字被擠斷;用 Columns 後 308 < 496 → 上下排,每塊約 308。

### 狀態疊加(M5:密度 × 那一區寬 × 放在哪)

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
| `../WidthContainer/width-container.spec.md`「版面規則」 | 原句「要不要另外處理窄螢幕是產品的事」 | 2026-12-19 改成指向本檔(BL-724):窄了兩塊並排放不下的處理由 DS 定,其餘照舊沒有下限 |
| `../AppShell/app-shell.spec.md`「版面規則」§8 | 「Main 與已決定並排面板的最小寬(+ 細列)合計超過視窗寬 → 各自維持最小寬,**整個殼水平捲動**」 | 不衝突:§8 管四區,本檔管四區**裡面**的兩塊;同一個主區寬會因側欄、右側面板開關而變,所以判斷只能看那一區,不能看視窗 |
| `../../tokens/layoutSpace/layoutSpace.spec.md`「總原則」 | 「並列、互不依賴(欄位 ↔ 欄位、卡片 ↔ 卡片)→ `loose`」 | 一致:兩塊是並列、互不依賴的兩塊,間距 = loose;上下排時仍是同一對,間距不變 |
| `../Sidebar/sidebar.spec.md`「尺寸規範」 | 「產品沒設時 Menu 與 Right panel 的最小寬也是 240」 | 每塊下限取這個值;值的住處 = `../../lib/content-block-width.ts`,為什麼只有一個住處見 `../AppShell/app-shell.spec.md`【AI 推導 2026-12-19】 |

### 為什麼是獨立元件、名字叫 Columns(M21 三題、命名三重 test;AI 推導 2026-12-19)

M21 新元件三題:

1. **既有元件加參數做得到嗎?** 做不到:候選 WidthContainer 只管一整塊的最大寬與兩側;DescriptionList 的 `cols` 排的是 key / value 對,不是任意兩塊內容;AppShell 只管四區。
2. **世界級是獨立元件還是參數?** 獨立元件:Braid「The Columns component is used for laying out content horizontally, with fine-grained control of widths, spacing and alignment.」([Columns](https://seek-oss.github.io/braid-design-system/components/Columns));Mantine「Responsive grid in which each item takes equal amount of space」([SimpleGrid](https://mantine.dev/core/simple-grid/));WordPress 是一個獨立的 Columns 區塊([Columns block](https://wordpress.org/documentation/article/columns-block/))。
3. **值的形狀不同嗎?** 只收兩個子元素,沒有任何數字參數。

命名三重 test(`../../../ds-canonical/references/naming-conventions.md`「三重 test」):

1. **對齊既有 DS 詞彙**:`DataTable` 的 `columns` 參數(`../DataTable/data-table.tsx`)是表格裡並排的直欄,元件名用同一個詞、同一個意思(並排的欄);`DescriptionList` 排幾欄用的是縮寫 `cols`(`../DescriptionList/description-list.tsx`),意思相同。
2. **≥ 2 家用這個詞**:Braid 的元件就叫 `Columns`,窄了收成一欄:「Columns can be collapsed into a single vertical stack responsively using the collapseBelow prop」([Columns](https://seek-oss.github.io/braid-design-system/components/Columns));WordPress 的區塊也叫 Columns:「The Columns block allows you to insert text, media, and other types of content into columns.」([Columns block](https://wordpress.org/documentation/article/columns-block/))。
3. **同字串在其他元件有不同意思嗎?** `DataTable` 的 `columns` 參數是表格每一欄的定義(`../DataTable/data-table.spec.md`),指的也是並排的直欄,只是那邊是參數值、這裡是元件名,不是同字不同義;`DescriptionList` 的 `cols` 是縮寫、同義。

**為什麼只收兩塊**:user 核准的範圍是「左右兩塊」(決策頁題目「畫面變窄、左右兩塊放不下時:改成上下排」)。三塊以上要怎麼換排(3 → 2 + 1 → 1,還是直接 1)沒有人決定過,不先做(G16「沒有明確需求不需要做這種客製化」);放三塊以上開發階段提醒(代號 `columns/child-count`,寫錯類)。

---

## 何時用

- **一個區塊裡左右並排的兩塊內容**,例:通知規則卡片裡「Email 通知 / 站內通知」兩組勾選;設定頁的「帳單地址 / 寄送地址」;議題詳情的「描述 / 屬性」兩欄。
- **主區或右側面板裡兩張並排的卡片**:面板可以拖寬、主區會因側欄開關變寬變窄,用同一個元件就自動跟著換排法。

## 何時不用

| 場景 | 改用 | 原因 |
|---|---|---|
| 三塊以上的卡片格 | 目前沒有定義(見「為什麼只收兩塊」) | 換排法沒人決定過 |
| 表單的「標籤在左、欄位在右」 | `Field orientation="horizontal"`(`../Field/field.spec.md`「Orientation」) | 那是一個欄位的兩部分,不是兩塊並列的內容 |
| key / value 清單排兩欄 | `DescriptionList cols={2}`(`../DescriptionList/description-list.spec.md`) | 那是一串同性質的資料對 |
| 並排的輸入框(起訖日期、姓 / 名) | 照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 5 的橫排輸入框 | 一組相關的輸入,間距固定、不換排。互不相干的兩個欄位各占一半(例:名稱 / 電子郵件)→ 用 `Columns`【AI 推導】 |
| 操作列的按鈕放不下 | `../../patterns/action-bar/action-bar.spec.md` 的末端溢出(收進「⋯」選單) | 按鈕列收進選單,不是改上下排 |
| 想寫兩個 `w-1/2` 或 `grid-cols-2` 排兩塊 | 改用 `Columns` | 寫死各占一半,窄了每塊被擠到 240 以下、字被擠斷(本元件要收掉的寫法) |

## 近親元件分界

| vs | 差異軸 | 何時用 Columns |
|---|---|---|
| **WidthContainer** | 一整塊內容的最大寬、置中、兩側 loose | Columns 放在 WidthContainer 裡面:WidthContainer 給最大寬,Columns 在那個寬裡決定兩塊並排還是上下排 |
| **DescriptionList `cols`** | key / value 對排幾欄 | 兩塊是不同性質的內容時 |
| **AppShell 四區** | 區塊本身多寬、放不下整個殼捲動 | 區塊裡面的兩塊 |
| **DataTable** | 二維資料,放不下在表格裡橫向捲 | 不是表格的兩塊內容 |

---

## API

| Prop | Type | Default | 說明 |
|---|---|---|---|
| `children` | 兩個 React 元素 | — | 左右兩塊;先寫的在左(上下排時在上)。放一塊時那一塊撐滿;放三塊以上沒有定義,開發階段提醒 |
| `className` / `style` / 其餘 `div` 屬性 | — | — | 原樣傳到根節點(例:`aria-label`) |

沒有尺寸、間距、門檻參數:下限與間距都是 DS 的值,產品不改(決策頁核准的就是這一組數字)。

**Token**:只消費 `--layout-space-loose`(間距,門檻的一部分);每塊下限讀 `../../lib/content-block-width.ts`。

```tsx
import { Columns } from '@qijenchen/design-system'

<Columns>
  <CheckboxGroup …>{/* Email 通知 */}</CheckboxGroup>
  <CheckboxGroup …>{/* 站內通知 */}</CheckboxGroup>
</Columns>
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

**讀法**:上表五家窄了都減少欄數或疊成一欄,沒有一家讓並排內容在窄時硬擠([Atlassian Grid](https://atlassian.design/foundations/grid)、[Carbon 2x Grid](https://carbondesignsystem.com/elements/2x-grid/overview/)、[Mantine SimpleGrid](https://mantine.dev/core/simple-grid/)、[Braid Columns](https://seek-oss.github.io/braid-design-system/components/Columns)、[WordPress Columns block](https://wordpress.org/documentation/article/columns-block/))。差別在依據:Atlassian、Carbon 明寫看視窗;本 DS 看那一區自己的寬(user 採納的決策頁原句),同 Mantine 的容器寫法 —— AppShell 的主區會因側欄、右側面板開關而變寬變窄,看視窗會在面板打開時判錯。

---

## 禁止事項

- ❌ **兩個 `w-1/2` / `basis-1/2` 或沒有窄寬退路的 `grid-cols-2` 排兩塊** —— 寫死各占一半,窄了每塊被擠到 240 以下(本元件要收掉的寫法;產品端由檢查擋,見「機械強制」)。
- ❌ **用 `style` / `className` 改掉換排或間距**(例:`grid-cols-2`、`gap-0`)—— 等於自己寫一份不換排的版本;需要別的行為先回規格。
- ❌ **用視窗斷點(`md:grid-cols-2`)排並列的兩塊** —— 側欄、右側面板打開時主區變窄,視窗寬判不出來;改用 Columns。
- ❌ **放三塊以上** —— 沒有定義(開發提醒 `columns/child-count`)。

## 邊界案例

- **只放一塊**(另一塊依權限不顯示):那一塊撐滿,不提醒。
- **一塊裡有長網址、長英文字**:那一塊照自己的寬折行或截斷(欄位、文字元件自己的規則);Columns 不因內容撐寬欄。
- **兩塊高度差很多**:並排時矮的那塊撐到同高;不想撐高時那一塊自己加 `self-start`。
- **放在卡片裡**:W = 卡片內距裡面的寬(決策頁改前圖:外框 340、那一區約 308)。
- **密度切換中**:門檻跟著 loose 立刻重算,不需要 JS。

## 常見誤解

- **「門檻是 480」** —— 不是;門檻含中間的間距,標準密度 496、寬鬆 504。
- **「上下排時間距變小」** —— 不會;並排的左右間距與上下排的上下間距是同一個 loose。
- **「看螢幕寬就好」** —— 不行;同一個螢幕寬,側欄與右側面板開關會讓主區差好幾百。

## 為何無 ColorMatrix / SizeMatrix / StateBehavior

- **無 color token**:本身不畫任何東西(沒有底色、邊框)。
- **無 size**:下限與間距是 DS 的值,不是元件檔位;版面關係用設計規格頁「元件檢閱器」切換容器寬度呈現。
- **無互動狀態**:不可聚焦、不可點。

## A11y 預設

本元件無互動:不加 role、不加 landmark。閱讀順序 = 原始碼順序,並排(左 → 右)與上下排(上 → 下)一致,換排不改讀屏與 Tab 順序(只用 CSS Grid 自動排,不用 `order` 改位置)。

**空值 / 驗證 / Loading**:不適用 —— 本元件不持有資料。

## 機械強制

- **量測閘**:`scripts/gates/browser/header-content-sides-invariant.mjs` 的並排段(與版心段同一支、同一次瀏覽器啟動;不另開閘)—— 建置好的 Storybook 裡,原始碼用到 `<Columns` 的每一個範例檔的每一則 story 都打開,頁面上每一個實例 md / lg 各量:門檻 + 4(標準密度 = 500)並排、每塊 ≥ 240、兩塊等寬、中間左右 = loose;剛好門檻並排、每塊 = 240;門檻 − 1 與門檻 − 6(標準密度 = 490)上下排、每塊 = 那一區寬、中間上下 = loose、沒有水平溢出;200 寬上下排、沒有水平溢出。每次都跑對照組(寫死兩欄、下限改小、間距拿掉),沒紅 = 儀器失效;用到 Columns 的範例檔在建置裡找不到、或一個實例都沒畫出來 = 儀器失效。
- **產品端檢查**:`check_consumer_code_quality.sh` —— 產品 `apps/*/src` 與登記過的共用層:沒有前綴的 `grid-cols-2`(含 `grid-cols-[1fr_1fr]`、`grid-cols-[repeat(2,…)]`)而同一個 className 沒有任何帶前綴的 `grid-cols-*` 退路,或同一層兩個以上沒有前綴的 `w-1/2` / `basis-1/2`(自己定位的元素不算:帶 `absolute` / `fixed`,或帶 `left-*` 這類位移而不是 `relative` —— 例如示意圖裡兩個錯開交疊的小視窗;`Skeleton` 的佔位寬不算)→ 擋;真有理由在那一行或上一行寫 `@columns-allow: <至少 8 個字的理由>`。
- **型別與開發提醒**:放三塊以上 → `columns/child-count`(`../../lib/dev-warnings.ts`,寫錯類,不能認領)。

## 相關

- `../WidthContainer/width-container.spec.md` —— 一整塊內容的最大寬(Columns 常放在它裡面)
- `../AppShell/app-shell.spec.md` —— 版面規則 §8(整個殼水平捲動)、Main slot
- `../../tokens/layoutSpace/layoutSpace.spec.md` —— 總原則(並列 → loose)
- `../Sidebar/sidebar.spec.md` —— 尺寸規範(240 的出處)
- `../../lib/content-block-width.ts` —— 240 的住處

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `layoutSpace.spec.md`
