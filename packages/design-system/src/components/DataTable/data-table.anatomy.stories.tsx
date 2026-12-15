// @anatomy-rationale:
//   SizeMatrix 以 RowHeightMatrix 呈現 —— DataTable 的 size(sm / md / lg)主要
//     體現在 row height 這個結構決策上(data-table.spec.md「Size 不等於 density」:size 是
//     這張表格「需要多緊湊」的結構決策,density 是全域使用者偏好,兩者不同軸,
//     不套用 compact / cozy / comfortable 等外部密度命名)。lg 同時連動字級放大
//     (sm/md → text-body / lg → text-body-lg,對齊 Field,SSOT fieldDisplayTextClass)。
//     @benchmark-unverified: Linear / Notion / Airtable 的 row-density 控件僅為外部近似參照,非 DS 命名依據。
//   StateBehavior covered by ColorMatrix「Row 狀態色彩」段(default / hover /
//     selected / disabled)+ Features「排序」段。Row 互動是 row-level
//     而非元件 level,集中於 Row 色彩展示更直觀。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from './data-table'
import { DataTable } from './data-table'
import type { SelectOption } from '@/design-system/components/Select/select'
import './column-types'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { productCatalog, type ProductRow as Product } from '@/design-system/stories-helpers/data/product-catalog'

const meta: Meta = {
  title: 'Design System/Components/DataTable/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const SAMPLE_DATA: Product[] = [
  { name: 'Wireless Headphones', category: 'electronics', stock: 'in_stock', price: 2490, available: true, launchDate: '2026-01-15' },
  { name: 'Office Chair', category: 'furniture', stock: 'low_stock', price: 8900, available: true, launchDate: '2025-11-02' },
  { name: 'Green Tea 100 Bags', category: 'food', stock: 'in_stock', price: 350, available: true, launchDate: '2026-03-20' },
  { name: 'USB-C Hub', category: 'electronics', stock: 'out_of_stock', price: 1290, available: false, launchDate: '2025-12-01' },
  { name: 'Linen Shirt', category: 'clothing', stock: 'in_stock', price: 1580, available: true, launchDate: '2026-02-14' },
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
  { value: 'clothing', label: 'Clothing' },
]

// ── Stories ────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, width: 140 } }),
      col.accessor('stock', { header: 'Stock', meta: { type: 'select', options: STATUS_OPTIONS, width: 140 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
      col.accessor('available', { header: 'Available', meta: { type: 'boolean', width: 100 } }),
      col.accessor('launchDate', { header: 'Launch', meta: { type: 'date', width: 140 } }),
    ]

    return (
      <div className="flex flex-col gap-10">
        <div>
          <H3>Anatomy</H3>
          <Desc>DataTable 基於 TanStack Table,透過 <code>meta.type</code> column type 系統自動套用對應 Field Control 的 view 態渲染 cell。底層用 <code>&lt;div&gt;</code> + ARIA role(不用語義 <code>&lt;table&gt;</code>)——虛擬捲動需要絕對定位 row,frozen column 需要獨立 scroll 區域,table 的佈局模型兩者都不支援。</Desc>
          <DataTable columns={columns} data={SAMPLE_DATA} maxHeight="none" />
        </div>

        <div>
          <H3>層級架構</H3>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
              <thead><tr><Th>Level</Th><Th>責任</Th><Th>實作</Th></tr></thead>
              <tbody>
                <tr><Td>L1 Structure</Td><Td>DOM 結構 + 捲動行為</Td><Td mono>&lt;div&gt; + ARIA role="table/row/cell" + useVirtualizer</Td></tr>
                <tr><Td>L2 Typography / Spacing</Td><Td>Row 高度 / Cell padding / 對齊</Td><Td mono>--table-row-* + --field-height-* token</Td></tr>
                <tr><Td>L3 Cell Rendering</Td><Td>根據 meta.type 自動選對應 Cell 元件</Td><Td mono>cell-registry.tsx cellRegistry 註冊 11 型:string/number/currency/date/time/select/multiSelect/person/multiPerson/boolean/url(column-types.ts 管 type union + 對齊預設)</Td></tr>
                <tr><Td>L4 Interactions</Td><Td>排序 / 選取 / 欄位拖動 / frozen column</Td><Td>TanStack Table features + 自訂 state</Td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  },
}

// ── Inspector ─────────────────────────────────────────────────────────────

interface InspectorArgs {
  size: 'sm' | 'md' | 'lg'
  bordered: boolean
  pinnedLeft: boolean
  pinnedRight: boolean
  inlineEdit: boolean
  maxHeight: 'none' | 300
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story:
          '右側 Controls 切 DataTable props 即時 render,取代 Figma inspect。調整 `size` 看 row height tier 差異;`pinnedLeft` / `pinnedRight` 切換 frozen column 切出三區域(left / center / right);`maxHeight` 切換「沒有上限」與固定上限(超過上限才在表身內捲動;資料多於 30 筆才啟用虛擬捲動,本例 5 筆不觸發)。',
      },
    },
  },
  args: {
    size: 'md',
    bordered: true,
    pinnedLeft: true,
    pinnedRight: false,
    inlineEdit: false,
    maxHeight: 'none',
  },
  argTypes: {
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
      // tier 直接寫 sm / md / lg(元件只有這三個值;compact / cozy / comfortable 是外部密度命名,本檔檔頭與 data-table.spec.md 都說不套用)
      description: 'sm = 大量資料掃視 / md = 一般業務資料(預設)/ lg = 詳情檢視',
    },
    bordered: { control: 'boolean', description: '外框(嵌入已帶框容器時可設 false 避免雙重邊框)' },
    pinnedLeft: { control: 'boolean', description: 'Pin 產品名稱欄到左側,橫向捲動時保持可見' },
    pinnedRight: { control: 'boolean', description: 'Pin 上架日期欄到右側' },
    inlineEdit: { control: 'boolean', description: 'inline edit 視覺:cell 間加垂直分隔線(dtCellGrid)。view 態零恆顯 chevron(2026-07-08 A 案,editable affordance = hover outline);edit 態才有控件 chrome' },
    maxHeight: {
      control: 'select',
      options: ['none', 300],
      description: 'none=沒有上限、全渲染 / 數字=高度上限(px),超過才在表身內捲動;資料多於 30 筆(VIRTUAL_THRESHOLD)才啟用 TanStack Virtual,本例 5 筆不觸發',
    },
  },
  render: (args) => {
    const { size, bordered, pinnedLeft, pinnedRight, inlineEdit, maxHeight } = args as InspectorArgs
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, width: 140 } }),
      col.accessor('stock', { header: 'Stock', meta: { type: 'select', options: STATUS_OPTIONS, width: 140 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
      col.accessor('available', { header: 'Available', meta: { type: 'boolean', width: 100 } }),
      col.accessor('launchDate', { header: 'Launch', meta: { type: 'date', width: 140 } }),
    ]
    return (
      <DataTable
        columns={columns}
        data={SAMPLE_DATA}
        size={size}
        bordered={bordered}
        inlineEdit={inlineEdit}
        maxHeight={maxHeight}
        pinnedLeftColumns={pinnedLeft ? ['name'] : undefined}
        pinnedRightColumns={pinnedRight ? ['launchDate'] : undefined}
      />
    )
  },
}

export const ColumnTypes: Story = {
  name: '欄類型自動渲染',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'text', meta: { type: 'string', width: 200 } }),
      col.accessor('price', { header: 'currency', meta: { type: 'currency', prefix: '$', width: 120 } }),
      // display:'tag' opt-in 讓 demo 與 header「select(Tag)」名實相符(SelectCell 預設 plain 純文字)
      col.accessor('stock', { header: 'select(Tag)', meta: { type: 'select', options: STATUS_OPTIONS, width: 140, display: 'tag' } }),
      col.accessor('available', { header: 'boolean(勾選框)', meta: { type: 'boolean', width: 100 } }),
      col.accessor('launchDate', { header: 'date', meta: { type: 'date', width: 140 } }),
    ]

    return (
      <div className="flex flex-col gap-8">
        <div>
          <H3>meta.type 系統</H3>
          <Desc>每個 column 透過 <code>meta.type</code> 宣告資料類型,DataTable 自動選擇對應 Field Control 的 <code>mode="view"</code> 渲染——消費者不需要手寫 cell。</Desc>
          <DataTable columns={columns} data={SAMPLE_DATA} maxHeight="none" />
        </div>

        <div>
          <H3>支援的 Column Types</H3>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
              <thead><tr><Th>meta.type</Th><Th>view 渲染</Th><Th>對齊</Th><Th>典型場景</Th></tr></thead>
              <tbody>
                <tr><Td mono>string</Td><Td mono>{`<Input mode="view">`}</Td><Td>left</Td><Td>姓名、title、slug</Td></tr>
                <tr><Td mono>number</Td><Td mono>{`<NumberInput mode="view">`}</Td><Td>right</Td><Td>數量、年齡</Td></tr>
                <tr><Td mono>currency</Td><Td mono>{`<NumberInput mode="view">`}(+ prefix)</Td><Td>right</Td><Td>金額、價格</Td></tr>
                <tr><Td mono>date</Td><Td mono>{`<DatePicker mode="view">`}</Td><Td>left</Td><Td>日期、時間戳</Td></tr>
                <tr><Td mono>boolean</Td><Td mono>{`<Checkbox mode="view">`}(勾 / 叉 icon)</Td><Td>left</Td><Td>啟用 / 可見</Td></tr>
                <tr><Td mono>select</Td><Td mono>{`<Select mode="view">`}</Td><Td>left</Td><Td>狀態、類別</Td></tr>
                <tr><Td mono>multiSelect</Td><Td mono>{`<Combobox mode="view">`}</Td><Td>left</Td><Td>多選 tags</Td></tr>
                <tr><Td mono>person</Td><Td mono>PersonDisplay / MultiPersonDisplay</Td><Td>left</Td><Td>指派者、reviewer</Td></tr>
                <tr><Td mono>url</Td><Td mono>{`<LinkInput mode="view">`}</Td><Td>left</Td><Td>URL</Td></tr>
              </tbody>
            </table>
          </div>
          <p className="text-footnote text-fg-muted mt-3">擴充新 type:在 <code>cell-registry.tsx</code> 的 <code>cellRegistry</code> map 註冊對應 Cell component(view/edit 渲染 SSOT);<code>column-types.ts</code> 只設 <code>align</code> / default metadata。兩處對齊後自動跟所有 DataTable 整合</p>
        </div>
      </div>
    )
  },
}

export const RowHeightMatrix: Story = {
  name: '列高階梯（閱讀 vs 掃描模式）',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, width: 140 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
    ]
    return (
      <div className="flex flex-col gap-8">
        <div>
          <H3>Row Height 三種 tier</H3>
          <Desc>依資料密度與閱讀需求選擇。高度來自 <code>--table-row-*</code> token。</Desc>
          <div className="overflow-x-auto mb-4">
            <table className="text-caption border-collapse">
              <thead><tr><Th>Tier</Th><Th>高度</Th><Th>字體</Th><Th>適用</Th></tr></thead>
              <tbody>
                <tr><Td mono>sm</Td><Td mono>--table-row-sm</Td><Td>text-body</Td><Td>大量資料掃視(log、交易紀錄)</Td></tr>
                <tr><Td mono>md(預設)</Td><Td mono>--table-row-md</Td><Td>text-body</Td><Td>一般業務資料</Td></tr>
                <tr><Td mono>lg</Td><Td mono>--table-row-lg</Td><Td>text-body-lg</Td><Td>詳情檢視、avatar 多的場景</Td></tr>
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-6">
            {(['sm', 'md', 'lg'] as const).map(size => (
              <div key={size}>
                <div className="text-caption text-fg-muted mb-2 font-mono">size="{size}"</div>
                <DataTable size={size} columns={columns} data={SAMPLE_DATA.slice(0, 3)} maxHeight="none" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  },
}

export const AlignmentRule: Story = {
  name: '對齊規則（跨產業共識）',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product(text)', meta: { type: 'string', width: 200 } }),
      col.accessor('price', { header: 'Price(currency)', meta: { type: 'currency', prefix: '$', width: 120 } }),
      col.accessor('stock', { header: 'Stock(select)', meta: { type: 'select', options: STATUS_OPTIONS, width: 120 } }),
      col.accessor('available', { header: 'Available(boolean)', meta: { type: 'boolean', width: 100 } }),
    ]
    return (
      <div className="flex flex-col gap-8">
        <div>
          <H3>Column type 提供對齊預設(column-types.ts 定義),consumer 可用 meta.align 覆寫</H3>
          <Desc>數字靠右方便縱向比較位數(個位、小數點上下對齊);文字靠左方便閱讀;boolean 靠左跟其他文字欄一致,維持掃視時的左緣節奏。Consumer 通常不需要設 <code>align</code>——column type 已給預設;需要時仍可用 <code>meta.align</code> 在 column 層級覆寫。</Desc>
          <DataTable columns={columns} data={SAMPLE_DATA} maxHeight="none" />
        </div>

        <div>
          <H3>對齊對照</H3>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
              <thead><tr><Th>資料類型</Th><Th>對齊</Th><Th>理由</Th></tr></thead>
              <tbody>
                <tr><Td>text / select / person / date / link</Td><Td mono>left</Td><Td>閱讀從左到右</Td></tr>
                <tr><Td>number / currency</Td><Td mono>right</Td><Td>縱向比較位數(小數點縱向對齊)</Td></tr>
                <tr><Td>boolean(勾 / 叉 icon)</Td><Td mono>left</Td><Td>跟其他文字欄一致靠左,維持掃視時的左緣節奏</Td></tr>
                <tr><Td>actions(在 cell 內的按鈕)</Td><Td mono>right</Td><Td>動線尾端,不干擾資料掃視</Td></tr>
              </tbody>
            </table>
          </div>
          <p className="text-footnote text-fg-muted mt-3">❌ 不在 column 層級混用對齊策略——會破壞掃視節奏</p>
        </div>
      </div>
    )
  },
}

export const Features: Story = {
  name: '功能特性（排序 / 虛擬捲動）',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 }, enableSorting: true }),
      col.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, width: 140 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 }, enableSorting: true }),
    ]
    // 500 筆商品:商品目錄的單一住所 = stories-helpers/data/product-catalog.ts(確定性 —— 每次載入、每次截圖都是同一份資料)。
    // 2026-10-20 N3:原本 `Product 0001…0500` 佔位名稱 + Math.random 價格。類別只取本頁 select 選項有的三類,值對應選項的 value。
    const virtualData: Product[] = productCatalog(500, { categories: ['Electronics', 'Furniture', 'Food'] }).map((c) => ({
      name: c.name,
      category: c.category.toLowerCase(),
      stock: 'in_stock',
      price: c.price,
      available: c.index % 3 !== 0,
      launchDate: '2026-04-18',
    }))
    return (
      <div className="flex flex-col gap-8">
        <div>
          <H3>排序(enableSorting)</H3>
          <Desc>Column 的 <code>enableSorting: true</code> 啟用排序。點擊沒排序的欄 header = 只用這一欄排序(第一下升冪,其他欄的排序清掉);點已排序的欄只在升冪 / 降冪之間切換,其他欄的排序與順位不動,點不回「沒排序」。標題後顯示向上 / 向下箭頭(ArrowUp / ArrowDown)指示目前排序方向。Shift+點擊沒排序的欄把它加到多重排序最後,被排序的欄在箭頭右側多一個順位數字(第 10 個以後「9+」)。取消某一欄的排序用欄位選單(⌄)的「取消排序」,只拿掉這一欄,後面的順位往前補。</Desc>
          <DataTable columns={columns} data={SAMPLE_DATA} maxHeight="none" />
        </div>

        <div>
          <H3>虛擬捲動(maxHeight 啟用)</H3>
          <Desc>傳 <code>maxHeight</code> 固定上限、資料又超過 30 筆時自動啟用 TanStack Virtual——只渲染可見 rows。500 筆資料僅渲染 ~20 rows,效能不受資料量影響。</Desc>
          <div className="border border-border rounded-md">
            <DataTable columns={columns} data={virtualData} maxHeight={400} />
          </div>
          <p className="text-footnote text-fg-muted mt-3">maxHeight="none" 渲染全部 rows(只有幾筆、跟著頁面捲);數字 maxHeight 而且資料超過 30 筆才啟用虛擬(data-table.spec.md「虛擬捲動什麼時候啟用」)</p>
        </div>
      </div>
    )
  },
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>Header 色彩</H3>
        <Desc>
          Header 視為「structural UI」——不搶視覺,色調與 row bg 拉開一層區隔,讓使用者一眼辨識欄位名稱
          位置。Header text 用 fg-secondary(比 row value 淡),為 sticky 時仍清楚可見。
        </Desc>
        <div className="overflow-x-auto mb-4">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>區域</Th>
                <Th>Token</Th>
                <Th>角色</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>Header bg</Td>
                <Td><TokenCell token="--muted" display="muted" /></Td>
                <Td>比 surface 深一階,跟 row 拉開層次</Td>
              </tr>
              <tr>
                <Td>Header text</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td>比 row text 淡,強調「這是標籤不是資料」</Td>
              </tr>
              <tr>
                <Td>Header border-bottom</Td>
                <Td><TokenCell token="--divider" display="divider" /></Td>
                <Td>區隔 header 與 body</Td>
              </tr>
              <tr>
                <Td>Sort icon(排序中)</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td>已套排序的欄位顯示升/降冪箭頭;多重排序(≥2 欄)時箭頭右側多一個順位數字,與箭頭同色</Td>
              </tr>
              <tr>
                <Td>欄位選單 ⌄(hover)</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td>Hover 可排序欄時出現於右區的欄位選單觸發鈕(ItemInlineActionButton,非 sort 箭頭)</Td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>Row 狀態色彩</H3>
        <Desc>
          Row bg 由 default / hover 決定。Hover 用 neutral-hover
          (全系統互動高亮一致,跟 TreeView / MenuItem 同套 token)。
          選取狀態不由 row bg 呈現,而是 __select__ 欄的 selection control(checkbox / radio)
          ——2026-05-31 user 決策:有勾選框就只用勾選框呈現,避免勾選框加底色的雙重指示。
        </Desc>
        <div className="overflow-x-auto mb-4">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Row 狀態</Th>
                <Th>Background</Th>
                <Th>Text</Th>
                <Th>Border(底部)</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>default</Td>
                <Td><TokenCell token="--surface" display="surface" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--divider" display="divider(cell border)" /></Td>
              </tr>
              <tr>
                <Td mono>hover</Td>
                <Td><TokenCell token="--neutral-hover" display="neutral-hover" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--divider" display="divider" /></Td>
              </tr>
              <tr>
                <Td mono>disabled row(isRowSelectable=false)</Td>
                <Td><TokenCell token="--surface" display="surface(不灰底)" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--divider" display="divider" /></Td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-footnote text-fg-muted mt-3">
          選取狀態由 __select__ 欄的 checkbox / radio 呈現,不套 row 底色;hover 與 selection 正交
          (已選 row 仍可有 hover 的 neutral-hover tint,但不疊額外 selected 底色)。
          isRowSelectable=false 僅 disable checkbox,row 不灰底(spec 禁止事項);
          （2026-07-16 cell disabled 態已廢除,cell 不再套 --bg-disabled;鎖定改用 editable=false 純 view 態）。
        </p>
      </div>

      <div>
        <H3>Cell 內 view element 色彩</H3>
        <Desc>
          Cell 內的資料元件(Tag / Person / Link / NumberDisplay)各自維持 Field Controls 的 view 色彩。
          DataTable 不覆寫 cell 內的色彩 token,維持跨元件視覺統一。
        </Desc>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>meta.type</Th>
                <Th>view 色彩</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td mono>text / date / number / currency</Td><Td><TokenCell token="--foreground" /></Td></tr>
              <tr><Td mono>select</Td><Td>預設 plain 純文字 foreground;<code>meta.display='tag'</code> opt-in 才走 Tag 的 variant 色(green / yellow / red / blue…)</Td></tr>
              <tr><Td mono>person</Td><Td>Avatar + foreground 文字</Td></tr>
              <tr><Td mono>link</Td><Td><TokenCell token="--primary" /></Td></tr>
              <tr><Td mono>boolean</Td><Td>勾 / 叉圖示(true = Check、false = X),中性 <TokenCell token="--foreground" />;經 Checkbox 的 view 態畫 <code>BooleanValueIcon</code>(<code>SelectionControl/boolean-value.tsx</code>,2026-07-09 起),不是勾選框(欄位可編輯時才是直接切換的控件:Checkbox,或 <code>meta.control='switch'</code> 時的 Switch,<code>cell-registry.tsx</code> boolean)</Td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

export const EmptyState: Story = {
  name: '空狀態',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, width: 140 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
    ]
    return (
      <div>
        <H3>無資料時消費 Empty primitive</H3>
        <Desc>DataTable 的 empty state 走共用 <code>Empty</code> 元件——保持跟其他空狀態(SelectMenu、Combobox、Page section)視覺一致。未傳 <code>emptyState</code> 時顯示下方的標準 fallback;正式產品應傳 <code>emptyState</code> 以業務語言說明「缺什麼資料 + 下一步」,避免抽象的「沒有資料」(對齊 Empty 文案準則)。</Desc>
        <DataTable columns={columns} data={[]} maxHeight="none" />
      </div>
    )
  },
}

export const BorderedProp: Story = {
  name: 'bordered 屬性（預設 true）',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, width: 140 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
    ]
    return (
      <div className="flex flex-col gap-8">
        <div>
          <H3>bordered(boolean,預設 true)</H3>
          <Desc>多數場景(虛擬捲動 / frozen column / inline edit)保留預設外框;嵌在已有外框的 Card / Section 內且資料量極少無溢出時,才傳 <code>{'bordered={false}'}</code> 讓最外層視覺收尾,避免雙重外框。</Desc>
          <div className="overflow-x-auto mb-4">
            <table className="text-caption border-collapse">
              <thead><tr><Th>Prop</Th><Th>型別</Th><Th>預設</Th><Th>用途</Th></tr></thead>
              <tbody>
                <tr><Td mono>bordered</Td><Td mono>boolean</Td><Td mono>true</Td><Td>外框開關。預設有框(標記內容可能溢出);<code>false</code> 用於嵌套在已帶框容器內的展示場景</Td></tr>
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-6">
            <div>
              <div className="text-caption text-fg-muted mb-2 font-mono">bordered=&#123;true&#125;(預設)</div>
              <DataTable columns={columns} data={SAMPLE_DATA.slice(0, 3)} maxHeight="none" />
            </div>
            <div>
              <div className="text-caption text-fg-muted mb-2 font-mono">bordered=&#123;false&#125;</div>
              <DataTable bordered={false} columns={columns} data={SAMPLE_DATA.slice(0, 3)} maxHeight="none" />
            </div>
          </div>
        </div>
      </div>
    )
  },
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      {/* 標題 → 一段文字 = tight(內容之間本來就是 tight;A4 甲,寫死 mb-2 改 token、跟著密度)。
          按鍵細節的完整規則在 data-table.spec.md「Keyboard 行為」與「試算表模式」兩段(不給讀者看檔名) */}
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <p className="whitespace-pre-line">{"DataTable 用一般 div 搭配表格語意標記,而非原生 table 元素——因為虛擬捲動需要絕對定位每一列,而 table 的佈局模型做不到。輔助技術(螢幕報讀器)會把它當成表格朗讀。\n\n  表格語意  :最外層標記為表格、每一列標記為列、每一格標記為儲存格,表頭那一格標記為欄位標題。\n\n  排序  :可排序的表頭會標示目前的排序方向(升冪 / 降冪 / 未排序),報讀器讀得出來;多欄排序時另唸出第幾順位。改了排序會唸出這一欄怎麼了,以及目前整串排序(例如「已取消 狀態 的排序,共 2 欄排序:1 標題 升冪,2 優先級 升冪」)。\n\n  選取  :每一列的勾選框都有說明文字(由使用方傳入,沒傳就用「選取此列」),全選框的說明文字是「全選可見列」。\n\n  鍵盤(一般模式)  :用 Tab 進入表格後可操作排序與勾選(排序區按 Enter / 空白鍵 = 點擊,加 Shift = Shift+點擊;排序區的下一站是這一欄的欄位選單,取消排序在裡面);可就地編輯的格本身就是 Tab 停靠點,Enter / F2 進編輯、Enter 存檔、Esc 取消,結束後焦點回到那一格。連結格的格本身不是停靠點:Tab 走格裡的連結(Enter 開連結)與鉛筆(Enter 進編輯),編輯結束焦點回到鉛筆;開關格停在格裡的勾選框(空白鍵切換)。列上的更多操作("}<code>{"rowActions"}</code>{" 為使用方提供的 callback,DataTable 不代管收納)建議在 3 個以上時由使用方自行收進右側的「更多」選單,以確保不用滑鼠也能操作全部動作。\n\n  鍵盤(試算表模式 spreadsheetMode)  :方向鍵在儲存格之間移動、Shift+方向鍵擴大範圍;可編輯的格 Enter / F2 進編輯。連結格與開關格按 Enter / F2,焦點進到格裡的控件(連結格先到連結、Tab 到鉛筆;開關格到勾選框、空白鍵切換),再按 F2 或 Esc 回到格導覽;在格裡的控件上按 Tab 會走到下一個控件(可能在下一格),儲存格游標跟著移過去。放在對話框或側邊面板裡時,Esc 一次只退一層:格裡的控件 → 格導覽 → 清掉游標 → 才關閉面板。\n\n  編輯器名稱  :每一格的編輯器都以欄標題當名字,所以欄標題要寫業務名稱(例如「Qty」),不要寫成型別註記(「Qty (number)」會被念出來)。\n\n  焦點  :一般元件(排序鈕 / 勾選框 / 連結 / 鉛筆)鍵盤聚焦時顯示清楚外框,與設計系統聚焦樣式一致;可拖曳重排的欄頭本身也是 Tab 停靠點(空白鍵提起),它撐滿表頭,框畫在內側。啟用選取 / 試算表模式時,表格本身可被 Tab 聚焦。同一時間只有一個框:試算表模式 Tab 進來會先指到第一格,焦點框畫在被指到的那一格上(表格外層不另畫);點任何一格,框就移到那一格;焦點進到格裡的控件時由控件自己畫框、儲存格的框收起;按 Esc 清掉之後、以及沒有儲存格游標的勾選列模式,改由表格外層內側畫框。\n\n  播報  :拖曳重排列或欄位時,移到哪裡、有沒有真的移動,會透過隱藏的即時播報區域用繁體中文唸出。\n\n  驗證  :Storybook 無障礙檢查面板應該沒有嚴重問題;全程鍵盤可操作,不必用到滑鼠;文字對比度達到無障礙標準。"}</p>
    </div>
  ),
}
