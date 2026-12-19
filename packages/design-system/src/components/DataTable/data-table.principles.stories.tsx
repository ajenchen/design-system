// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from './data-table'
import { DataTable } from './data-table'
import type { SelectOption } from '@/design-system/components/Select/select'
import { Empty } from '@/design-system/components/Empty/empty'
import './column-types'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { productCatalog, type ProductRow as Product } from '@/design-system/stories-helpers/data/product-catalog'

const meta: Meta = {
  title: 'Design System/Components/DataTable/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-4xl' })

const SAMPLE_DATA: Product[] = [
  { name: 'Wireless Headphones', category: 'electronics', stock: 'in_stock', price: 2490, available: true, launchDate: '2026-01-15' },
  { name: 'Office Chair', category: 'furniture', stock: 'low_stock', price: 8900, available: true, launchDate: '2025-11-02' },
  { name: 'Green Tea 100 Bags', category: 'food', stock: 'in_stock', price: 350, available: true, launchDate: '2026-03-20' },
  { name: 'USB-C Hub', category: 'electronics', stock: 'out_of_stock', price: 1290, available: false, launchDate: '2025-12-01' },
]

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'in_stock', label: 'In stock', tagVariant: 'green' },
  { value: 'low_stock', label: 'Low stock', tagVariant: 'yellow' },
  { value: 'out_of_stock', label: 'Out of stock', tagVariant: 'red' },
]

const CATEGORY_OPTIONS = [
  { value: 'electronics', label: 'Electronics' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'food', label: 'Food' },
]

// ── WhenToUse — 何時使用 DataTable ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / WhenNotToUse(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>結構化的資料列表(專案、使用者、訂單、商品、報表):要排序 / 篩選 / 分頁、要多欄對齊掃視(數字靠右縱向比較)、或要在儲存格裡直接編輯;簡單展示也用 DataTable,不另外維護一個靜態表格。</p>
        <TutorialList>
          <li>
            <StoryLink kind="Design System/Components/DataTable/設計規格" name="對齊規則（跨產業共識）">商品庫存後台 — 單價 / 金額數字靠右對齊</StoryLink>
          </li>
          <li>
            <StoryLink kind="Design System/Components/DataTable/展示" name="自動行高">商品備註長短不一 — 自動行高撐開列高</StoryLink>
          </li>
          <li>
            <StoryLink kind="Design System/Components/DataTable/展示" name="空狀態">目錄尚無商品 — 空狀態引導新增</StoryLink>
          </li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 不用 DataTable 顯示 key-value 屬性列表"
          note="DataTable 是多 row 集合語義。單一實體的屬性應用 DescriptionList（如用戶詳情頁面）。Jira issue detail page 的 5 個屬性用 DescriptionList，不用 Table"
        >
          <ExampleCaption warn>改用 DescriptionList：項目名 / 狀態 / 優先級 / 指派人 / 建立日期</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不用 DataTable 表達深層階層結構（部門 / 資料夾 tree）"
          note="DataTable 支援淺層 nested-rows（展開子列，如任務 / 子任務）；但深層多階縮排 + 大量節點的 folder / dept tree 語意仍屬 TreeView。Notion 的資料庫可以 expand row，但側欄階層樹用 TreeView"
        >
          <ExampleCaption warn>深層階層樹用 TreeView（無限深度展開 / 收合）；淺層子列 DataTable 可用</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不用 DataTable 做分組(群組標頭列 + 合併儲存格)"
          note="DataTable 目前沒有分組能力(規格「能力分層」L5 的分組待 v2),不是「幾層以內可以」。需要群組標頭 + 合併儲存格 → 用自訂 layout 或專門的 grid library;只是父子層級的資料 → 淺層用 nested rows、深層用 TreeView(見上一則)"
        >
          <ExampleCaption warn>複雜分組用自訂 layout 或專門 grid library</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不用 DataTable 做公式 / cell-level 計算"
          note="DataTable 的 spreadsheetMode 支援跨 cell 選取 / Shift 矩形範圍 / 方向鍵導覽 / cell 編輯；但公式與 cell-level 計算超出範圍 → AG Grid Enterprise / Handsontable。Airtable 確實像表，但 DataTable 不是設計來做這個"
        >
          <ExampleCaption warn>公式 / 計算用專門 library，不往 DataTable 塞；跨 cell 選取 / 編輯用 spreadsheetMode</ExampleCaption>
        </TutorialRule>
        <TutorialList>
          <li>圖文並列的卡片瀏覽 → 自訂卡片格線或清單:表格是密集的列,不適合大圖</li>
          <li>只有 2–3 筆、不需要互動 → 描述清單或自訂版面:用整張表格太重</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li><strong>DescriptionList</strong> —— 單一實體的屬性(標籤 + 值);DataTable 是多筆資料的集合</li>
          <li><strong>TreeView</strong> —— 深層、多階的樹(部門、資料夾);DataTable 只支援淺層展開子列(任務 / 子任務)</li>
          <li><strong>Chart</strong> —— 看整體趨勢、比例、分布;DataTable 是逐列查看與操作</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ColumnTypeRule: Story = {
  name: '用欄類型自動渲染,不手寫儲存格',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 180 } }),
      col.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, width: 140 } }),
      col.accessor('stock', { header: 'Stock', meta: { type: 'select', options: STATUS_OPTIONS, width: 140 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
      col.accessor('available', { header: 'Available', meta: { type: 'boolean', width: 100 } }),
      col.accessor('launchDate', { header: 'Launch', meta: { type: 'date', width: 130 } }),
    ]
    return (
      <TutorialPage>
        <TutorialRule
          title={<>✅ 宣告 <code>meta.type</code>,DataTable 自動選對應 view 渲染</>}
          note={<>每個 Field Control 的 <code>mode='view'</code> 渲染(<code>&lt;Input mode='view'&gt;</code> / <code>&lt;NumberInput mode='view'&gt;</code> / <code>&lt;Checkbox mode='view'&gt;</code> 等)是該資料類型的唯一真實來源——format 邏輯、對齊、null 顯示都住一份。Consumer 只需宣告 type,不需重複造輪子</>}
        >
          <DataTable columns={columns} data={SAMPLE_DATA} maxHeight="none" />
        </TutorialRule>

        <TutorialRule
          title="❌ 手寫 cell render 自訂格式化"
          note={<>每 column 自己寫 <code>cell: (info) =&gt; ...</code> 會繞過 <code>mode='view'</code> 系統——格式化邏輯會漂移。一個 table 的 price 顯示「$2,490」,另一個 table 的 price 顯示「2490」,一個 boolean 顯示勾 icon,另一個 boolean 顯示「是」——整個系統 format 失去一致性</>}
        >
          <ExampleCaption warn>除非真的需要 <code>mode='view'</code> 無法提供的客製視覺,否則一律走 meta.type 系統。客製化時完全跳過 type 讓 view 渲染不要干預</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="擴充新 type：在 DataTable 的類型登錄處統一定義"
          note={<>新增資料類型（如 <code>percentage</code>、<code>relative-time</code>）時，應一次定義檢視、編輯、對齊與預設設定。完成後所有 DataTable 會共用同一套行為，不需在單一表格重複格式化</>}
        >
          <ExampleCaption>讓 column type 系統成為 single source of truth,所有 table 受惠同一次更新</ExampleCaption>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

// Retired 2026-05-16 audit Dim 24:`AlignmentRule` 跟 anatomy.stories.tsx:250 重複(同 column-type 對齊規則 + ❌ anti-pattern + 對照 table)。
// Anatomy 是「視覺結構規則」 canonical home(per story-rules.md 三層分工);principles 該住 WhenToUse / WhenNotToUse / Vs近親,
// 對齊規則屬結構 rule 不該重複出現。Retire principles 版,anatomy 版保留。

export const VirtualScrollRule: Story = {
  name: '虛擬捲動時機',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, width: 140 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
    ]
    // 500 筆商品:商品目錄的單一住所 = stories-helpers/data/product-catalog.ts(確定性 —— 每次載入、每次截圖都是同一份資料)。
    // 2026-10-20 N3:原本 `Product 0001…0500` 佔位名稱 + Math.random 價格。類別只取本頁 select 選項有的三類,值對應選項的 value。
    const bigData: Product[] = productCatalog(500, { categories: ['Electronics', 'Furniture', 'Food'] }).map((c) => ({
      name: c.name,
      category: c.category.toLowerCase(),
      stock: 'in_stock',
      price: c.price,
      available: c.index % 3 !== 0,
      launchDate: '2026-04-18',
    }))
    // 門檻數字只有一個:data-table.tsx 的 VIRTUAL_THRESHOLD(30),規則住 data-table.spec.md「二、高度模式」的「虛擬捲動什麼時候啟用」。
    // 2026-10-21 前本頁寫了四個門檻數字(兩組 50、兩組 100),彼此矛盾、也都不是程式的門檻(r1b DT-09;閘 scripts/gates/static/data-table-tree-view-doc-invariant.mjs P2)。
    return (
      <TutorialPage>
        <TutorialRule
          title="maxHeight='none' — 少量資料(30 筆以內),全部渲染"
          note="資料量小,全渲染比 virtualizer 簡單。沒有高度上限,table 自然撐開,頁面捲動即可"
        >
          <DataTable columns={columns} data={SAMPLE_DATA} maxHeight="none" />
          <ExampleCaption>↑ 4 筆資料無需虛擬捲動</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="固定上限 maxHeight — 超過 30 筆時自動虛擬捲動"
          note="傳固定高度上限、資料又超過 30 筆時,TanStack Virtual 自動啟用——只渲染可見 rows。500 筆資料只渲染 ~20 rows,大幅降低列渲染成本。注意:排序 / 篩選 / 完整 row model 與記憶體成本仍隨資料量增長——超大量或遠端資料仍需分頁或 server-side 排序 / 篩選"
        >
          <DataTable columns={columns} data={bigData} maxHeight={400} />
          <ExampleCaption>↑ 500 筆資料,上限 400px → virtualizer 只渲染畫面中的 ~20 rows</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 會長大的資料用 maxHeight='none'"
          note="沒有上限就永遠全部渲染(沒有虛擬捲動):資料越多,初始 render 越慢、捲動越卡、記憶體越吃緊。只有傳固定上限,資料超過 30 筆後才會自動虛擬化"
        >
          <ExampleCaption warn>判斷法:資料會超過 30 筆、或筆數會隨使用者資料成長,就給固定上限 maxHeight</ExampleCaption>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const EmptyStateRule: Story = {
  name: '空 / 錯誤 / 載入中的對應元件',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
    ]
    return (
      <TutorialPage>
        <TutorialRule
          title="✅ 無資料 → 消費 Empty primitive(跟系統統一)"
          note={<>DataTable empty state 走共用 <code>Empty</code> 元件——保持跟 SelectMenu / Combobox / Page section 視覺一致。「不自訂」指不手刻自家 empty 視覺,不是省略文案:正式產品應傳 <code>emptyState</code> 以業務語言說明「缺什麼資料 + 下一步」(對齊 Empty 文案準則);未傳時才落回抽象 fallback「沒有資料」</>}
        >
          <DataTable
            columns={columns}
            data={[]}
            maxHeight="none"
            emptyState={<Empty title="尚無商品" description="還沒有任何商品,新增的商品會列在這裡。" />}
          />
          <ExampleCaption>↑ 傳 <code>emptyState</code> 消費 Empty primitive,並以業務語言描述缺什麼資料</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 自訂 empty 視覺"
          note="每個 table 各自寫「沒有資料」的 UI → 系統內空狀態視覺漂移(一個 table icon、一個 table 純文字、一個 table 大紫色插畫)。統一走 Empty primitive"
        >
          <ExampleCaption warn>Empty primitive 有 icon / title / description / action 4 個 slot 可客製,足夠各種空狀態需求</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="載入中交給 DataTable 的 loading,載入失敗在外層"
          note="還沒有資料列時傳 loading:表頭照欄位照常畫(勾選欄、⋮ 欄、釘選、欄寬都在),表身畫骨架,資料一到列直接換進來、表頭不跳。不要在外層自己畫一張骨架表 —— 外層拿不到欄位定義,少一欄表頭就往右跳。已經有資料、重新整理時 loading 不改畫面,改在容器疊轉圈。載入失敗 → consumer 顯示 Alert"
        >
          <ExampleCaption>判斷法:「這張表已經有列了嗎?」還沒有 → loading;有了在重新整理 → 容器疊轉圈;載失敗 → 外面 Alert</ExampleCaption>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const NotSpreadsheetRule: Story = {
  name: '不是試算表',
  render: () => (
    <TutorialPage>
      {/* 2026-10-28:只留「不做公式 / 樞紐 / 跨欄運算」;原本的「預設不做跨 cell 選取」與「❌ 強行加試算表功能 / 視覺刻意不像 spreadsheet」
          跟同頁「使用指引」(跨 cell 選取 / 編輯用 spreadsheetMode)和 spreadsheetMode 本身相反,拿掉 */}
      <TutorialRule
        title="DataTable 不做公式 / 樞紐 / 跨欄運算"
        note={<>DataTable 的心智模型是「結構化資料展示」——每筆資料是一 row,每個屬性是一 column。不做:Excel 的公式、pivot、跨欄運算。需要格子選取、方向鍵導覽與格內編輯時開 <code>spreadsheetMode</code>(見展示頁<StoryLink kind="Design System/Components/DataTable/展示" name="就地編輯 + 試算表浮層">就地編輯 + 試算表浮層</StoryLink>),一樣不做公式計算。</>}
      >
        <ExampleCaption>需要試算表能力 → 用專門 library(AG Grid Enterprise / Handsontable / Luckysheet),不往 DataTable 塞</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
