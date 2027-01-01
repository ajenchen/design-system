import type { SelectOption } from '@/design-system/components/Select/select'
import { Empty } from '@/design-system/components/Empty/empty'
import './column-types'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { createDataTableColumnHelper, DataTable } from './data-table'
import { productCatalog, type CatalogItem, type ProductRow as Product } from '@/design-system/stories-helpers/data/product-catalog'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/DataTable/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>逐列比較資料、<StoryLink kind="Design System/Components/DataTable/展示" name="選取 + 批次操作">批次處理</StoryLink>或核對<StoryLink kind="Design System/Components/DataTable/展示" name="巢狀列（樹狀表格）">任務與子任務</StoryLink>時，用表格保留共同欄位。</li>
          <li>單價等標準格式先選<StoryLink kind="Design System/Components/DataTable/設計規格" name="欄位類型">內建類型</StoryLink>。同格要排頭像、姓名與信箱，才<StoryLink kind="Design System/Components/DataTable/展示" name="自動行高 × 自訂儲存格">自訂儲存格</StoryLink>。</li>
          <li>同一組欄名出現兩次以上（本季、上季都有目標與實際），或一群欄要有共用的標題才看得懂，用<StoryLink kind="Design System/Components/DataTable/展示" name="標頭分組">標頭分組</StoryLink>。只有一組、欄名自己講得清楚，就不分組。</li>
          <li>欄名太長先改短。少了後半句會被讀錯的那一欄，才指定<StoryLink kind="Design System/Components/DataTable/展示" name="標題換行">標題換行</StoryLink>。其他欄名維持一行，放不下顯示「…」，滑過看全文。</li>
          <li>偶爾改單價，用<StoryLink kind="Design System/Components/DataTable/展示" name="就地編輯">就地編輯</StoryLink>。連續校對多格，用<StoryLink kind="Design System/Components/DataTable/展示" name="就地編輯 + 試算表浮層">試算表模式</StoryLink>，以方向鍵移動、按住 Shift 擴選。</li>
          <li>只有幾列可讓<StoryLink kind="Design System/Components/DataTable/展示" name="容器高度">表格隨內容長高</StoryLink>。表格預設有外框，讓人看出還有要捲動的內容。放在已有外框的卡片裡、又不用捲動時，關掉外框（<code>bordered</code>），避免兩層框線。保留高度上限且未分頁時，超過 30 筆會<StoryLink kind="Design System/Components/DataTable/展示" name="容器高度">只繪製畫面附近的列</StoryLink>。整批查詢太慢，改由伺服器<StoryLink kind="Design System/Components/DataTable/展示" name="分頁">分頁</StoryLink>。</li>
          <li>初次載入時用 <code>loading</code> 顯示<StoryLink kind="Design System/Components/DataTable/展示" name="載入中">骨架列</StoryLink>，更新時保留舊資料，在表上疊轉圈。<StoryLink kind="Design System/Components/DataTable/展示" name="空狀態">查無資料</StoryLink>時引導新增或調整篩選，載入失敗則在表外說明原因並提供重試。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>少量靜態資料用清單，看圖挑選商品用卡片。需要計算公式、合併儲存格或建立樞紐分析表時，改用試算表工具。欄名上面多一個共用的標題不算合併儲存格，要不要分組看「何時用」。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>單筆資料用 <StoryLink kind="Design System/Components/DescriptionList/設計原則" name="使用指引">DescriptionList</StoryLink>，逐層瀏覽資料夾用 TreeView，觀察趨勢或占比用 Chart。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}

// 量測依據 data-table-scrollbar-visibility-inventory.json
export const VirtualScrollRule: Story = {
  name: '虛擬捲動時機',
  tags: ['test-only'],
  render: () => {
    const col = createDataTableColumnHelper<CatalogItem>()
    const columns = [
      col.accessor('name', { header: '商品', meta: { type: 'string', width: 200 } }),
      col.accessor('category', { header: '類別', meta: { type: 'string', width: 140 } }),
      col.accessor('price', { header: '單價', meta: { type: 'currency', prefix: '$', width: 120 } }),
    ]
    return (
      <TutorialPage>
        <DataTable columns={columns} data={productCatalog(500)} maxHeight={400} />
      </TutorialPage>
    )
  },
}

// DataTable 像素基準保留欄位類型和空表兩種原始版面。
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

export const ColumnTypeRule: Story = {
  name: '用欄類型自動渲染,不手寫儲存格',
  tags: ['test-only'],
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
          <DocText>除非真的需要 <code>mode='view'</code> 無法提供的客製視覺,否則一律走 meta.type 系統。客製化時完全跳過 type 讓 view 渲染不要干預</DocText>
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

export const EmptyStateRule: Story = {
  name: '空 / 錯誤 / 載入中的對應元件',
  tags: ['test-only'],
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
