---
component: WidthContainer
family: self-contained
variants: {}
sizes: {}
traits: []
benchmark:
  - Primer PageLayout.Content width: https://github.com/primer/react/blob/5e0e7037ac67b59cf8e629f14e5caf81b0bb7c6c/packages/react/src/PageLayout/PageLayout.tsx#L459-L468
  - Polaris Page narrowWidth: https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Page/Page.tsx#L14-L17
  - GOV.UK govuk-width-container: https://github.com/alphagov/govuk-frontend/blob/a773f71a11a943dc92c8dd9b0b09ec377239e49c/packages/govuk-frontend/src/govuk/helpers/_width-container.scss#L23-L63
  - MUI Container maxWidth: https://github.com/mui/material-ui/blob/v7.3.2/packages/mui-material/src/Container/Container.d.ts#L13-L32
---

# WidthContainer 設計原則

## 定位

WidthContainer 是**內容區裡「有最大寬的內容」那一層**:只管三件事 —— 最大寬、在所在內容區水平置中、左右至少 `--layout-space-loose`。**不分內容種類**:表單、設定頁、文件文章、總覽卡片清單,只要是內容區裡要最大寬的那一整塊都照這一條(BL-629);用在頁面主區、右側面板 body、寬側板這類「區塊比內容寬很多」的地方。**判準是「區塊比內容寬很多」,不是「是不是浮層」**(BL-630):浮層預設填滿、不包(寬度檔位就是照內容選的);同一個浮層裡有一頁比浮層窄很多(例:超大對話框因為「成員」分頁的表格選了 xl,「一般」分頁只有幾個欄位)而使用端要給那一頁最大寬時,照同一條規則包在浮層 body 裡。

**Layout Family**:非上述 family —— self-contained(版面容器,沒有 slot 結構,只收 `maxWidth` 數字 + children)。

**實作基礎**:自建(native `<div>`)。這是一條版面規則,沒有既有 primitive 可包;形狀照 DS 唯一先例 Dialog「最大寬、四邊至少 48、窄了往內縮」(`../Dialog/dialog.spec.md`「寬度檔位」的「最大寬、四邊 48、沒有下限」),把 48 換成內容區的 `loose`、只管左右兩邊。

**出處**:BL-586。user 2026-12-16 問「如果body的內容是表單內容，該表單內容會有最大寬度嗎？以及若有最大寬度，其水平對齊是與body水平置中同時確保內容與左右邊距至少loose嗎？」(問句),同日「我覺得表單內容若有設定最大寬度應該要置中但要確保距離左右兩邊邊距至少loose？⏎至於最大寬度則是消費者可以自行決定？」(問句 = 傾向);決策頁 `governance/planning/2026-12-16-bl586-form-content-width.md` 三題的甲 / A / 一是 AI 擬、AI 建議,user 2026-12-16(DS 0.1.0-beta.168 協調者 session 52112fe1)回「表單內容確保符合我們一致的設計語言且不違背世界級的設計就照你建議」採納。**元件名 `WidthContainer` 與「掛成一個排版容器」是落地時的工程判斷【AI 推導 2026-12-16】**(理由見「為什麼是一個容器、不是 AppShell 的屬性」)。

**浮層 body 那一條的出處**(BL-630,2026-12-19):2026-12-16 版在「禁止事項」寫了「用在 Dialog / Sheet / Popover 的 body 裡 —— 浮層的寬就是表單寬」,理由出自決策頁 AI 建議甲的附註「浮層(Dialog / Sheet / Popover)維持丙 —— 浮層的寬本身就是表單寬」(`governance/planning/2026-12-16-bl586-form-content-width.md:64`,AI 擬、user 以「照你建議」採納)。那句只對「寬度檔位照內容選的浮層」成立;同一份建議的適用範圍是「只用在『body 比表單寬很多』的地方」(同一行),寬浮層裡的窄頁正是這種地方,禁止事項卻改用「是不是浮層」來判 —— 跨類別外推(`ds-canonical/rules/meta-patterns.md` M8 子規則)。改成照 user 2026-11-15 對大對話框的原話(逐字節錄,全文住 `../Dialog/dialog.spec.md`「不加文字行寬上限」):「我認為這麼大的modal其中的內容要如何排版就是消費者基於layout space的原則去進行調整吧？」(問句)—— layoutSpace 規則 1 的「內容要最大寬時」就是本元件。下游情境:workspace 任務專案設定的兩個寬設定對話框,擁有者決定內容水平置中,程式註解記的原話(轉述,未在本 repo 對話紀錄逐字驗):「general 原本整個 body 的內容水平置中比較合理吧?」(問句);user 2026-12-17 要求「看是否要增刪改原則，來確保原則合理通用」(BL-586 source[3])。**浮層預設不包(決策一)不變**;「body 已給兩側 loose 時本元件不再多加一層」是規則 4「同一段距離只由一層給」的落地【AI 推導 2026-12-19】。

---

## 版面規則

設使用端給的最大寬 = `maxWidth`(px,**內容**的最大寬,不含兩側留邊),所在區塊寬 = W,`loose` = 這一層讀到的 `--layout-space-loose`(標準密度 16、寬鬆 24;跟著局部密度走):

- **內容寬 = min(maxWidth, W − 2 × loose)**。
- **門檻 = maxWidth + 2 × loose**。W ≥ 門檻:內容停在 maxWidth、在區塊裡水平置中(左右留白相等,各 (W − maxWidth) / 2,一定 ≥ loose);W < 門檻:內容跟著縮,兩側固定 loose。
- **沒有下限**(同 Dialog):區塊再窄也只保證兩側 loose,內容可以窄到欄位自己的下限。裡面左右並排的兩塊放不下時改上下排,住 `../Columns/columns.spec.md`(BL-724,2026-12-19 起由 DS 定,不再是產品的事);其餘窄螢幕處理仍是產品的事。
- **不包 = 現況**:內容填滿區塊、左右照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 1 由使用端自己的那一層給 `loose`。DS 不給預設最大寬、不給檔位(決策 A;Dialog / Sheet 的檔位與預設不延伸到這裡)。
- **這一層就是左右內距那一層**(規則 1 的 B「父層管」):WidthContainer 自己給兩側 `loose`,放進去的那一層(主區、側欄 body)**不再**寫 `px-[var(--layout-space-loose)]` —— 同一段距離只由一層給(規則 4 開頭那句的水平版)。區塊寬時多出來的留白是置中的外距,不是規則 1 的內距。
- **浮層 body 已經是那一層**(BL-630):`DialogBody` / `SheetBody` / `SurfaceBody`(`PopoverBody` 等包它的一樣)自帶兩側 `loose`,WidthContainer 放進去時**不再給自己的 loose**(body 把本元件的左右內距變數 `--width-container-px` 設成 0;中間隔著沒有左右內距的包層 —— `TabsContent`、`form` —— 照樣接得到)。公式不變:W = body 寬,內容寬 = min(maxWidth, W − 2 × loose)、門檻 = maxWidth + 2 × loose;窄於門檻兩側 = body 給的那一個 loose,寬於門檻在 body 裡置中。自己組的捲動區(例:兩欄設定對話框的右欄 `ScrollArea` 裡那層 `px-loose`)不是 DS body,照上一條:WidthContainer 取代那一層的 `px-loose`(帶 `data-layout-body`)。
- **上下不歸它管**:上下內距照舊由 `data-layout-body`(規則 2 / 4「容器自己判」)給;WidthContainer 可以直接帶 `data-layout-body`(它就是那一塊內容),或包在帶 `data-layout-body` 的那一層裡(容器自判穿得過沒有標記的包層)。

數字例(`maxWidth={640}`,標準密度 loose 16 → 門檻 672):主區寬 1000 → 內容 640、兩側各 180;右側面板 360 → 內容 328、兩側各 16。寬鬆密度 loose 24 → 門檻 688;同一個面板 360 → 內容 312、兩側各 24。

### 狀態疊加(M5:有 / 沒有最大寬 × 寬於 / 窄於門檻 × 主區 / 側欄 body / 浮層 body)

| 最大寬 | 區塊 vs 門檻 | 主區(AppShell `children`,`<main>` 會捲) | 右側面板 body(AppShellAside 的 ScrollArea) | 浮層 body(`DialogBody` / `SheetBody` / `PopoverBody`,自帶兩側 loose) |
|---|---|---|---|---|
| 有(包 WidthContainer) | 寬於門檻 | 內容 = maxWidth、水平置中,左右留白相等且 > loose | 同左(面板拖寬到門檻以上時;面板寬由 `widthRange` 決定,`../AppShell/app-shell.spec.md`「四區與寬度設定」) | 同左(超大檔或自訂寬的對話框、寬側滑面板裡比較窄的一頁);兩側 = body 的 loose + 置中外距 |
| 有 | 剛好等於門檻 | 內容 = maxWidth,兩側 = loose(兩條公式在這裡接上,沒有跳動) | 同左 | 同左 |
| 有 | 窄於門檻 | 內容 = W − 2 × loose,兩側固定 loose | 同左(面板常見寬度 320–560 多半落在這一格) | 同左;兩側只有 body 給的那一個 loose,WidthContainer 不再多加(視窗把對話框夾窄時落在這一格) |
| 沒有(不包) | 不分寬窄 | 現況:填滿,左右由使用端那一層給 loose(規則 1) | 現況:填滿,左右由使用端那一層給 loose(`../AppShell/app-shell.spec.md`「Aside body padding」) | 現況(預設):填滿,左右由 body 給 loose |

再疊上兩個軸:**密度**(標準 / 寬鬆,或局部 `data-layout-space`)只改 loose 的值,上表四列的關係不變(浮層 body 的 loose 跟頁面密度走,`../Dialog/dialog.tsx` DialogContent 的密度註解);**捲動**(主區、面板或浮層 body 內容超出高度)不影響水平,捲軸佔的寬照瀏覽器算進 W。

### 為什麼是一個容器、不是 AppShell 的屬性(落地判斷,M29 owner 表的結論)

| 候選 owner | 規範句 | 衝突 / 結論 |
|---|---|---|
| `../AppShell/app-shell.spec.md`「Main slot」 | 「`<main>` landmark + padding=0。AppShell.Main 是空殼 layout primitive,**不發明任何內距規則**」「**禁止**:AppShell.Main 強制 padding」 | Main 不擁有左右內距 —— 最大寬掛在 Main 上就得替它補 loose,等於推翻這兩句;而且一頁主區常同時有整寬的區塊(表格、看板)與要限寬的表單,掛整個 Main 分不開 |
| `../AppShell/app-shell.spec.md`「Aside body padding」 | 「body(ScrollArea 內)**不自帶 px/py**,由 consumer 塞入的 children 自行負責留白 …… 表單才需要 padding」 | 同上:面板內容的留白由內容那一層給;WidthContainer 就是「表單那一層」 |
| `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 1 | 「任何內容左右 padding 最終 = `loose` …… **寫哪看元件本質**」;Notes「不抽 universal LayoutBody / FormLayout primitive」 | 一致:WidthContainer 是規則 1 的 B「父層管」那一層;它**不**決定誰是 body / header(那是被拒絕的 LayoutBody),只管寬與左右 |
| `../Field/field-group.spec.md`「FieldGroup」 | 只定欄位間距 `loose` 與水平排版的 label 欄寬 | 決策「一」明說不掛 FieldGroup:表單元件不決定版面 |
| `../Dialog/dialog.spec.md`「寬度檔位」 | 「實際寬 = min(檔位或數字, 所在區塊寬 − 2 × `--layout-space-viewport-inset`(48))。窄了往內縮、四邊至少 48;**沒有下限**」 | 形狀先例:本元件同一條公式,留邊換成 loose |

主區、右側面板 body、寬側板、Storybook 範例的畫布、產品自己的分頁內容都是「內容區」;只有一層容器能在這些地方用同一種寫法。

### 為什麼是獨立元件、名字叫 WidthContainer(M21 三題、命名三重 test;AI 推導 2026-12-16)

M21 新元件三題:

1. **既有元件加參數做得到嗎?** 做不到:候選只有 AppShell(上表:Main / Aside 都不發明內距,而且產品自己的分頁內容、Storybook 畫布不在 AppShell 裡)與 FieldGroup(決策「一」不掛表單元件)。
2. **世界級是獨立元件還是參數?** 獨立容器:MUI `Container`([createContainer.tsx#L79-L82](https://github.com/mui/material-ui/blob/v7.3.2/packages/mui-system/src/Container/createContainer.tsx#L79-L82))、Chakra UI `Container`([container.ts#L5-L10](https://github.com/chakra-ui/chakra-ui/blob/4f61b0a9cef45f628e476ad81b4a16d6313785e4/packages/react/src/theme/recipes/container.ts#L5-L10))、Radix Themes `Container`([container.css#L8-L19](https://github.com/radix-ui/themes/blob/1faff10ac26ae17f09944d418c6949b93fc6b566/packages/radix-ui-themes/src/components/container.css#L8-L19))、Mantine `Container`([Container.module.css#L9-L12](https://github.com/mantinedev/mantine/blob/9.9.1/packages/@mantine/core/src/components/Container/Container.module.css#L9-L12))、GOV.UK `govuk-width-container`([_width-container.scss#L10-L25](https://github.com/alphagov/govuk-frontend/blob/a773f71a11a943dc92c8dd9b0b09ec377239e49c/packages/govuk-frontend/src/govuk/helpers/_width-container.scss#L10-L25));做成頁面元件參數的是 Primer `PageLayout.Content` 的 `width`([PageLayout.tsx#L459-L468](https://github.com/primer/react/blob/5e0e7037ac67b59cf8e629f14e5caf81b0bb7c6c/packages/react/src/PageLayout/PageLayout.tsx#L459-L468))與 Polaris `Page` 的 `narrowWidth`([Page.tsx#L14-L17](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Page/Page.tsx#L14-L17))。
3. **值的形狀不同嗎?** 只收一個數字 `maxWidth`,沒有既有元件的參數是這個意思。

命名三重 test(`../../../ds-canonical/references/naming-conventions.md`「三重 test」):

1. **對齊既有 DS 詞彙**:`Width` 是尺寸參數的詞(`props-naming.md`「尺寸參數」);DS 已有 `ChartContainer`(`../Chart/chart.tsx`,包住圖表的那一層元素)這種「〈用途〉+ Container」的元件名。
2. **≥ 2 家世界級用這個詞**:GOV.UK 就叫 width container([_width-container.scss#L10-L25](https://github.com/alphagov/govuk-frontend/blob/a773f71a11a943dc92c8dd9b0b09ec377239e49c/packages/govuk-frontend/src/govuk/helpers/_width-container.scss#L10-L25));MUI([createContainer.tsx](https://github.com/mui/material-ui/blob/v7.3.2/packages/mui-system/src/Container/createContainer.tsx#L79-L82))、Chakra UI([container.ts](https://github.com/chakra-ui/chakra-ui/blob/4f61b0a9cef45f628e476ad81b4a16d6313785e4/packages/react/src/theme/recipes/container.ts#L5-L10))、Radix Themes([container.props.tsx](https://github.com/radix-ui/themes/blob/1faff10ac26ae17f09944d418c6949b93fc6b566/packages/radix-ui-themes/src/components/container.props.tsx#L11-L36))、Mantine([Container.tsx](https://github.com/mantinedev/mantine/blob/9.9.1/packages/@mantine/core/src/components/Container/Container.tsx#L23-L27))都叫 `Container`。
3. **同字串在其他元件有不同意思嗎?** `WidthContainer` 整個名字沒有。`container` 這個詞在 DS 參數裡是 `portalContainer` / `maskContainer`(`../AppShell/app-shell.tsx`、`../FileViewer/file-viewer.tsx`):值是一個 DOM 節點,意思是「浮層 / 遮罩掛進去的那個元素」。這裡的 WidthContainer 也是「裝內容的那個元素」,兩邊都指容納內容的元素,不是同字不同義;差別只在那邊是參數值、這裡是元件名。

---

## 何時用

- **內容區裡要最大寬的那一整塊,不分內容種類**(表單、設定頁、文件文章、總覽卡片清單)—— 包 `WidthContainer`,寬螢幕上置中、窄了貼 loose。例:頁面主區的表單 / 設定頁,欄位撐到主區全寬會太長(1000px 以上的輸入框很難掃讀)。
- **右側面板 / 寬側板裡的內容**:面板可以被拖寬時,同一個 `maxWidth` 讓內容在寬面板裡不無限拉長,在窄面板裡照常貼 loose。
- **文件 / 文章頁與主區裡的長段說明文字**:要限一行字數時同樣包這一層;文章旁的目錄不包進來,見「邊界案例」。
- **浮層裡比浮層窄很多的一頁**(BL-630):浮層的寬照最寬的那一頁選(例:「成員」分頁的表格要超大檔),只有幾個欄位的那一頁撐滿會太長 —— 那一頁包 WidthContainer,放在浮層的 body 裡(見「版面規則」浮層 body 那一條)。
- **Storybook 範例**:讀者會照抄的範例裡,多欄位表單要限寬一律用它(見「範例怎麼寫」)。

## 何時不用

| 場景 | 改用 | 原因 |
|---|---|---|
| 浮層(Dialog / Sheet / Popover)的寬已照這份表單選好(預設) | 不包;表單填滿浮層 body,寬由浮層的 `width` 給(`../Dialog/dialog.spec.md`「寬度檔位」、`../Sheet/sheet.spec.md`);要整個浮層更窄改浮層的 `width` | 檔位照內容選時,浮層的寬就是表單寬。浮層裡有一頁比浮層窄很多才包(見「何時用」)。Atlassian:「The width of a form typically follows the width of where it lives, for example in a modal or page.」([Form usage](https://atlassian.design/components/form/usage));Carbon:「Dialogs and side panel forms will revert to a box model」([Forms pattern](https://carbondesignsystem.com/patterns/forms-pattern/)) |
| 只想讓**單一欄位**短一點(郵遞區號、數量) | 欄位自己的寬度軸 `width`(`../Field/field-controls.spec.md` 寬度那一段) | 欄位長短表達內容長度,不是版面最大寬 |
| 有框的卡片 / 面板裡的表單 | 卡片自己的寬與內距(規則 1 的 A「元件自帶」) | 卡片是一個有邊界的表面,寬由卡片決定;卡片裡再包一層會變成兩層左右留邊 |
| 整頁表格、看板、要用滿寬的資料清單 | 不包,照現況填滿 | 資料密集的區塊需要寬;同一頁可以「表格不包、表單包」並存。總覽卡片清單要不要最大寬由產品決定,給了就包(見「何時用」) |
| 想在 `FieldGroup` / 外層 div 寫 `max-w-*` | 改包 `WidthContainer` | 各寫各的 `max-w-*` 沒有置中、窄了也不保證 loose,是本元件要收掉的寫法 |

## 近親元件分界

| vs | 差異軸 | 何時用 WidthContainer |
|---|---|---|
| **Dialog / Sheet `width`** | 浮層的寬 = 外框寬,浮層自己有四邊留白(Dialog 48) | 內容放在**不會跟著內容變寬**的內容區(主區 / 面板)時 |
| **AppShell Main / AppShellAside / `header`** | 區塊本身:決定區塊多寬、捲動誰管;不給內距。`header` slot(PageHeader、分頁)跟 `children` 分開(`../AppShell/app-shell.spec.md`「API skeleton」),版面照它自己與 `../../patterns/header-canonical/header-canonical.spec.md`(BL-629) | 區塊裡某一塊內容要最大寬時,放在 `children` 的區塊裡;**不包** `header` slot 的標頭,標頭不跟著內容置中 |
| **FieldGroup** | 欄位之間的間距與 label 欄寬 | FieldGroup 放進 WidthContainer;寬度不寫在 FieldGroup 上 |
| **SurfaceBody / DialogBody / SheetBody** | 浮層 body:自帶左右 loose,寬 = 浮層寬 | 預設不包(浮層已經有寬);浮層裡有一頁比浮層窄很多時放進 body,WidthContainer 不再加自己的 loose(「版面規則」浮層 body 那一條) |

---

## API

| Prop | Type | Default | 說明 |
|---|---|---|---|
| `maxWidth` | `number`(px) | —(必填) | 內容的最大寬,不含兩側 loose。命名照 `../../../ds-canonical/references/props-naming.md`「尺寸參數」:上限叫 `maxWidth`、數字一律 px(規則 2、3) |
| `className` / `style` / 其餘 `div` 屬性 | — | — | 原樣傳到根節點(例:`data-layout-body="fill"`、`aria-labelledby`) |

**為什麼必填、沒有預設**:決策 A「最大寬只由使用端給數字」;不需要最大寬就不要包這一層(= 填滿)。只用到一個寬度軸,所以沒有 `size` / 檔位(props-naming 規則 4)。

**Token**:只消費 `--layout-space-loose`(兩側留邊與門檻公式);寬上限寫成 `calc(maxWidth px + 2 × var(--layout-space-loose))`(border-box),不寫死 16 / 24;放在浮層 body 裡時左右內距變數是 0,見「浮層 body 已經是那一層」。

```tsx
import { WidthContainer } from '@qijenchen/design-system'

// 設定頁主區:WidthContainer 就是左右內距那一層,也宣告自己是 body(上下內距由容器自判)
// PageHeader / AcmeSidebar 是產品自己的元件(頁首用 ChromeHeader 組)
<AppShell header={<PageHeader title="Settings" />} sidebar={<AcmeSidebar />}>
  <WidthContainer maxWidth={640} data-layout-body="fill">
    <FieldGroup>…</FieldGroup>
  </WidthContainer>
</AppShell>
```

## 範例怎麼寫(Storybook 與產品頁同一條)

- **多欄位表單(FieldGroup 或兩個以上 Field)要限寬** → `WidthContainer maxWidth={N}`,不在 FieldGroup / 外層 div 寫 `max-w-*` / `w-*`。
- **Storybook 的畫布就是內容區**:用到 WidthContainer 的那則 story 設 `parameters: { layout: 'fullscreen' }`。padded / centered 版面的畫布外層自帶 1rem 內距,兩側會疊成 1rem + loose;centered 還會把畫布縮到內容寬,WidthContainer 的 `w-full` 跟著縮到比 maxWidth 還窄。上下內距由 WidthContainer 帶 `data-layout-body`(高度貼內容用 `hug`)給,不另寫 `py-*`。例外:WidthContainer 放在 Dialog / Sheet / Popover 裡、畫布上只有觸發鈕的那則用 `layout: 'centered'` —— 內容寬看浮層、不看畫布;`fullscreen` 會讓觸發鈕貼在畫布左上角。
- **不動的六種**:浮層本身的寬(`DialogContent` / `SheetContent` / `PopoverContent` 這一層寫的 `max-w-*` / `w-*` 是浮層多寬,不是表單最大寬;浮層裡的表單預設不寫寬、跟著浮層寬)、只展示單一欄位或單一控件寬度行為的窄框、有框的卡片 / 標註圖框、並排對照的格子(`grid-cols-*`)、標 `test-only` 的量測範例、有說明文字的範例排版欄(設計原則頁的規則示意,與展示頁用 `ExampleStack` / `ExampleSection` 疊好幾段範例的那一欄:欄寬是文件排版,由 `createTutorialRule({ examplesClassName })`、示意框或那一欄給,範例靠左對齊說明文字,包 WidthContainer 置中會跟說明錯開;寬寫在示意框或那一欄上,不寫在 FieldGroup 上)。【整條六種是 AI 推導 2026-12-16:決策頁 `governance/planning/2026-12-16-bl586-form-content-width.md`「定案後的工作」第 2 點只分了「展示單一欄位的窄框(不動)」與「body 裡的表單(改用定案的做法)」兩種,其餘五種是 AI 依同一個判準(那個寬是不是 body 版面)細分的】
- **範例外框代表「一個窄區塊」**(例:Select「任務詳情右欄」用 `w-72` 模擬右欄)不是表單最大寬 —— 照舊,不換成 WidthContainer。
- **機器怎麼分**:靜態檢查(見「機械強制」)把浮層內容那一層本身(`*Content`;它裡面的寫法照常判,BL-630)、`<aside>`、有框(`border*`)、並排格子(`grid-cols-*`)、`test-only` story 裡的寫法直接放行;其餘例外在那一行或上一行寫 `width-container-allow: <屬於上面哪一種、為什麼>`,沒寫就紅,寫了卻沒有對應的寫法也紅。

---

## 世界級對照

| 系統 | 最大寬掛在哪 | 有最大寬時的對齊 | 窄了怎麼辦 | 誰給值 |
|---|---|---|---|---|
| Primer | `PageLayout.Content` 的 `width`:「The maximum width of the content region.」預設 `'full'`([PageLayout.tsx#L459-L468](https://github.com/primer/react/blob/5e0e7037ac67b59cf8e629f14e5caf81b0bb7c6c/packages/react/src/PageLayout/PageLayout.tsx#L459-L468)) | `margin-right: auto; margin-left: auto`([PageLayout.module.css#L395-L418](https://github.com/primer/react/blob/5e0e7037ac67b59cf8e629f14e5caf81b0bb7c6c/packages/react/src/PageLayout/PageLayout.module.css#L395-L418)) | `width: 100%` + 內距 `padding: var(--spacing)`(同檔同段) | DS 檔位 medium 768 / large 1012 / xlarge 1280 |
| Polaris | `Page`:`narrowWidth`「Decreases the maximum layout width. Intended for single-column layouts」、`fullWidth`「Remove the normal max-width on the page」([Page.tsx#L14-L17](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Page/Page.tsx#L14-L17)) | `margin: 0 auto`([page-layout.css#L1-L12](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/postcss-mixins/page-layout.css#L1-L12)) | 同檔:`padding: 0 var(--p-space-600)` | DS 給(`narrowWidth` → `max-width: var(--pg-layout-width-primary-max)`,[Page.module.css#L19-L26](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Page/Page.module.css#L19-L26)) |
| GOV.UK | `govuk-width-container($width)` mixin「Used to create page width and custom width container classes.」`max-width: $width`([_width-container.scss#L10-L25](https://github.com/alphagov/govuk-frontend/blob/a773f71a11a943dc92c8dd9b0b09ec377239e49c/packages/govuk-frontend/src/govuk/helpers/_width-container.scss#L10-L25)) | 「As soon as the viewport is greater than the width of the page plus the gutters, just centre the content instead of adding gutters.」門檻 = `$width + $govuk-gutter * 2`([#L59-L63](https://github.com/alphagov/govuk-frontend/blob/a773f71a11a943dc92c8dd9b0b09ec377239e49c/packages/govuk-frontend/src/govuk/helpers/_width-container.scss#L59-L63)) | 兩側固定 gutter(同檔 #L27-L29、#L42-L45) | mixin 參數(使用端可傳) |
| MUI | `Container`:`maxWidth`「Determine the max-width of the container.」([Container.d.ts#L26-L32](https://github.com/mui/material-ui/blob/v7.3.2/packages/mui-material/src/Container/Container.d.ts#L26-L32)) | 置中:根節點 `width: '100%'`、`marginLeft: 'auto'`、`marginRight: 'auto'`([createContainer.tsx#L79-L82](https://github.com/mui/material-ui/blob/v7.3.2/packages/mui-system/src/Container/createContainer.tsx#L79-L82)) | `disableGutters`「If `true`, the left and right padding is removed.」預設 false = 有左右內距([#L13-L17](https://github.com/mui/material-ui/blob/v7.3.2/packages/mui-material/src/Container/Container.d.ts#L13-L17)) | 斷點檔位,`false` 關掉 |
| Chakra UI | `Container` recipe:`maxWidth: "8xl"`、`w: "100%"`([container.ts#L5-L10](https://github.com/chakra-ui/chakra-ui/blob/4f61b0a9cef45f628e476ad81b4a16d6313785e4/packages/react/src/theme/recipes/container.ts#L5-L10));`fluid` 變體 `maxWidth: "full"`([#L20-L24](https://github.com/chakra-ui/chakra-ui/blob/4f61b0a9cef45f628e476ad81b4a16d6313785e4/packages/react/src/theme/recipes/container.ts#L20-L24)) | `mx: "auto"`(同檔 #L9) | 兩側固定內距 `px: { base: "4", md: "6", lg: "8" }`(同檔 #L10) | 預設 8xl,使用端可改 `maxWidth` |
| Radix Themes | `Container`:`size`「Controls the **max-width** of the content within the container.」1–4 = 448 / 688 / 880 / 1136px,預設 `'4'`([container.props.tsx#L11-L36](https://github.com/radix-ui/themes/blob/1faff10ac26ae17f09944d418c6949b93fc6b566/packages/radix-ui-themes/src/components/container.props.tsx#L11-L36)) | 外層 `align-items: center`、內層 `width: 100%` 再套 `max-width`([container.css#L8-L19](https://github.com/radix-ui/themes/blob/1faff10ac26ae17f09944d418c6949b93fc6b566/packages/radix-ui-themes/src/components/container.css#L8-L19)、[#L27-L42](https://github.com/radix-ui/themes/blob/1faff10ac26ae17f09944d418c6949b93fc6b566/packages/radix-ui-themes/src/components/container.css#L27-L42)) | 元件本身不給左右內距(只有 max-width) | 檔位 1–4 |
| Mantine | `Container`:`size`「`max-width` of the container …… Numbers are converted to rem.」預設 `'md'`;`fluid`「the container takes 100% width of its parent」([Container.tsx#L23-L27](https://github.com/mantinedev/mantine/blob/9.9.1/packages/@mantine/core/src/components/Container/Container.tsx#L23-L27)) | `margin-inline: auto`([Container.module.css#L9-L12](https://github.com/mantinedev/mantine/blob/9.9.1/packages/@mantine/core/src/components/Container/Container.module.css#L9-L12)) | 兩側固定 `padding-inline: var(--mantine-spacing-md)`(同檔 #L11) | 檔位 xs–xl,**也收數字** |

**讀法**:上表七家都把最大寬放在**內容區那一層**(一個獨立的容器或頁面元件)、不放在表單元件上;有最大寬時都置中;窄了除 Radix Themes 外都留固定的左右邊(GOV.UK 的門檻寫法 = 本元件的「最大寬 + 2 × loose」,[_width-container.scss#L10-L25](https://github.com/alphagov/govuk-frontend/blob/a773f71a11a943dc92c8dd9b0b09ec377239e49c/packages/govuk-frontend/src/govuk/helpers/_width-container.scss#L10-L25))。本 DS 的差別只有一處:**不給檔位、不給預設**(決策 A;其餘六家都有預設或檔位,Mantine 另外也收數字:[Container.tsx#L23-L27](https://github.com/mantinedev/mantine/blob/9.9.1/packages/@mantine/core/src/components/Container/Container.tsx#L23-L27)、[Container.module.css#L9-L12](https://github.com/mantinedev/mantine/blob/9.9.1/packages/@mantine/core/src/components/Container/Container.module.css#L9-L12)),值一律由使用端給數字。浮層與側板裡的表單預設跟著容器寬,出處見「何時不用」第一列;浮層裡比浮層窄很多的一頁照同一條規則,依據是 DS 自己的規格(本檔「出處」浮層 body 那一段),不另引外部。

---

## 禁止事項

- ❌ **在 `FieldGroup` 或外層 div 寫 `max-w-*` / `w-*` 限表單寬** —— 沒有置中、窄了不保證 loose(本元件要收掉的寫法)。
- ❌ **放進自己寫了 `px-[var(--layout-space-loose)]` 的那一層** —— 窄的時候兩側變 2 × loose;WidthContainer 就是左右內距那一層。DS 的浮層 body(`DialogBody` / `SheetBody` / `SurfaceBody`)不在此列:它們已經讓裡面的 WidthContainer 不再加自己的 loose(「版面規則」浮層 body 那一條)。
- ❌ **寬度檔位照內容選好的浮層裡也包一層** —— 浮層預設填滿、不包(決策一);要整個浮層更窄改浮層的 `width`。只有浮層裡有一頁比浮層窄很多時才包。
- ❌ **用 `style` / `className` 改掉左右內距或置中**(例:`px-0`、`mx-0`)—— 等於自己寫一份不保證 loose 的版本;需要別的行為先回規格。
- ❌ **巢狀兩層 WidthContainer** —— 外層已經給了兩側 loose,內層再給一次;要更窄的那一塊直接用較小的 `maxWidth`。

## 邊界案例

- **內容比 maxWidth 窄**(短表單、一行字):內容在 WidthContainer 的內容框裡照自己的寬排(欄位預設 `width="fill"` 會撐到內容框寬);置中的是內容框,不是每一行字。
- **內容旁有目錄、說明欄**:只包主內容、主內容自己置中,`maxWidth` 不含旁邊那一欄;旁邊那一欄放哪裡、怎麼收合由產品的規則定,DS 不另定(文件頁照產品的富文字原則:目錄貼在內容區右緣、文章自己置中,user 2026-12-19「你不是要把目錄靠右跟工具列的尋找與取代類似嗎」)。2026-12-17 AI 推導的「整組一起置中」跟這個決定相反,user 2026-12-23 指出「而且那邊也不是這樣定義的啊？你這樣不就是會飄移？？？？？」後撤回(BL-629)。
- **區塊有捲軸**:捲軸佔的寬照瀏覽器算進區塊寬,置中以捲軸以外的可用寬為準。
- **右側面板 body(ScrollArea)**:捲動區的包層是 `display: table; min-width: 100%`,WidthContainer 在裡面照樣是「區塊寬 − 2 × loose」與 maxWidth 取小;面板拖寬時跟著重算,不需要 JS。
- **浮層 body 撤掉了左右內距**(清單當一整區:`className="!px-0"`,`../../patterns/overlay-surface/overlay-surface.spec.md`「List-as-region in overlay body」):body 不再給 loose,但 `--width-container-px` 仍是 0 —— 這種 body 裡**不要**包 WidthContainer(清單本來就要用滿寬)。
- **浮層 body 裡隔了包層**(`TabsContent`、`form`):沒有左右內距的包層不影響,置中與兩側照 body 算;包層自己寫了寬或內距就不是「一整塊內容」,回「何時不用」。
- **空狀態**:Empty 由主區 / 面板 body 自動擺位的選擇器只認直接子元素(`../../tokens/layoutSpace/layoutSpace.css` 的 Empty 段);整頁或面板只放空狀態時**不要**包 WidthContainer。
- **局部密度**:loose 讀的是 WidthContainer 這一層的 `--layout-space-loose`,包在 `data-layout-space` 子樹裡就跟那一區。
- **`maxWidth` 給 0 或負數**:不擋(同 Dialog「沒有下限」),結果是內容寬 0;由使用端自負。

## 常見誤解

- **「maxWidth 是整個框的寬」** —— 不是,是**內容**的寬;框寬上限 = maxWidth + 2 × loose(寫成 border-box 的 `max-width`)。
- **「寬螢幕上兩側的大片留白是內距」** —— 不是,是置中的外距;規則 1 的內距只有 loose 那一段(量測閘也是這樣量:`margin: auto` 不算內距)。
- **「沒包 WidthContainer 的表單會被 DS 限寬」** —— 不會;不包 = 現況填滿,DS 沒有預設值。
- **「元件裡的說明文字、提示框要限寬也包 WidthContainer」** —— 不是;元件自己內部的文字限寬是那個元件的事,WidthContainer 只管內容區裡有最大寬的那一整塊(見「定位」)(BL-629)。

## 為何無 ColorMatrix / SizeMatrix / StateBehavior

- **無 color token**:本身不畫任何東西(沒有底色、邊框)。
- **無 size**:唯一的尺寸是使用端給的 `maxWidth` 數字;loose 跟密度走,不是元件檔位。版面關係在設計規格頁「元件檢閱器」切換。
- **無互動狀態**:不可聚焦、不可點。

## A11y 預設

本元件無互動:不加 role、不加 landmark(它在 `<main>` 或面板裡面,landmark 由外層給)。需要命名一塊表單時由使用端在 WidthContainer 或裡面的 `<form>` 上加 `aria-labelledby`(屬性原樣傳下去)。

**空值 / 驗證 / Loading**:不適用 —— 本元件不持有資料;表單驗證照 `../Field/field.spec.md`,載入狀態照 `../Skeleton/skeleton.spec.md`,放在 WidthContainer 裡面即可。

## 機械強制

- **量測閘**:`scripts/gates/browser/header-content-sides-invariant.mjs`「版心」段 —— 建置好的 Storybook 裡,原始碼用到 `<WidthContainer` 的每一個範例檔的每一則 story 都打開,頁面上每一個實例 md / lg 各量四次:現況、把所在區塊壓到門檻以下、撐到門檻以上、拿掉上限;判內容寬 = min(maxWidth, 區塊寬 − 2 × loose)、左右差 ≤ 1px、兩側 ≥ loose、窄於門檻兩側 = loose、拿掉上限 = 現況的填滿 body(兩側 = loose)。所在區塊 = 父層;放在浮層 body 裡(祖先宣告了 `--width-container-px`)= 往上第一個有左右內距的祖先,也就是 body 本身(BL-630;本元件展示的 test-only「開啟狀態」三則:對話框、側滑面板、彈出面板)。每次都跑對照組(把置中拿掉、把兩側內距拿掉(連所在區塊的一起)、所在區塊在現有內距上多一層 loose),沒紅 = 儀器失效;用到 WidthContainer 的範例檔在建置裡找不到、或一個實例都沒畫出來 = 儀器失效。
- **靜態檢查**:`scripts/gates/static/sizing-props-invariant.mjs` R7 —— 掃 `packages/design-system/src/**/*.stories.tsx` 與 `apps/**/*.tsx`:`FieldGroup` 自己寫 `max-w-*` / 固定 `w-*`,或外層元素寫 `max-w-*` / 固定 `w-*` 又直接包著 `FieldGroup` 或兩個以上 `Field`(沒用 WidthContainer)→ 紅;放行與逐行例外照「範例怎麼寫」最後一條,例外寫了卻沒有對應的寫法也紅。`--selftest` 用合成原始碼證明每一種該紅的都紅、每一種放行都不誤報。**盲區**:外層 `max-w-*` 包著表單子元件(`<div className="max-w-md"><SettingsForm/></div>`,FieldGroup / Field 寫在子元件裡)R7 看不到 —— 只看同一段 JSX 裡直接寫出來的 `FieldGroup` / `Field`;className 用變數傳進來的也看不到。這兩種要靠寫範例的人照「範例怎麼寫」判(2026-12-16 Steps 兩則就是這樣人工判出來的)。
- **型別**:`maxWidth` 必填(不傳過不了 `npm run build:lib`)。

## 相關

- `../../tokens/layoutSpace/layoutSpace.spec.md` —— 規則 1(左右內距)、規則 2 / 4(上下內距由容器自判)
- `../AppShell/app-shell.spec.md` —— Main slot、Aside body padding(「相關 spec」layoutSpace 那一列指向本檔)
- `../Dialog/dialog.spec.md` —— 寬度檔位(同一條「最大寬、窄了往內縮」的先例)
- `../../patterns/overlay-surface/overlay-surface.spec.md` —— SurfaceBody 與 Dialog / Sheet body 的左右 loose(浮層 body 那一條的另一端)
- `../Field/field-group.spec.md` —— FieldGroup 不管寬度
- `../../../ds-canonical/references/props-naming.md` —— 尺寸參數(`maxWidth`)
- `governance/planning/2026-12-16-bl586-form-content-width.md` —— 決策材料(BL-586)

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `app-shell.spec.md`
- `columns.spec.md`
