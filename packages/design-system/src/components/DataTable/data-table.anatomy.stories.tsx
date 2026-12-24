// @anatomy-rationale:
//   SizeMatrix 以 RowHeightMatrix 呈現 —— DataTable 的 size(sm / md / lg)主要
//     體現在 row height 這個結構決策上(data-table.spec.md「Size 不等於 density」:size 是
//     這張表格「需要多緊湊」的結構決策,density 是全域使用者偏好,兩者不同軸,
//     不套用 compact / cozy / comfortable 等外部密度命名)。lg 同時連動字級放大
//     (sm/md → text-body / lg → text-body-lg,對齊 Field,SSOT fieldDisplayTextClass)。
//   StateBehavior covered by ColorMatrix「資料列」段(default / hover /
//     selected / disabled);排序的操作在展示「調整欄位」。Row 互動是 row-level
//     而非元件 level,集中於 Row 色彩展示更直觀。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from './data-table'
import { DataTable } from './data-table'
import type { SelectOption } from '@/design-system/components/Select/select'
import './column-types'
import { DocTable, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import type { ProductRow as Product } from '@/design-system/stories-helpers/data/product-catalog'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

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

/** 毛利率(%),欄位類型那張表的數字欄用 */
const GROSS_MARGIN: Record<string, number> = {
  'Wireless Headphones': 38, 'Office Chair': 27.5, 'Green Tea 100 Bags': 52, 'USB-C Hub': 41, 'Linen Shirt': 46.5,
}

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
      <ExampleStack>
        <ExampleSection title="表格結構" description="一列代表一件商品。從左到右可核對品名、分類、庫存、單價、供貨狀態與上架日期。">
          <DataTable columns={columns} data={SAMPLE_DATA} maxHeight="none" />
        </ExampleSection>

        <ExampleSection title="各區行為">
          <DocTable>
              <thead><tr><Th>區域</Th><Th>行為</Th><Th>相關設定</Th></tr></thead>
              <tbody>
                <tr><Td>表頭</Td><Td>和表身共用捲動區。上下捲動時，表頭固定在頂端。</Td><Td mono>maxHeight</Td></tr>
                <tr><Td>資料列</Td><Td>以標準列高為起點，內容換行時整列一起長高。</Td><Td mono>size / standardRowHeight</Td></tr>
                <tr><Td>儲存格</Td><Td>依欄位類型決定格式、對齊方式與編輯器。</Td><Td mono>meta.type / meta.editable</Td></tr>
                <tr><Td>釘選欄</Td><Td>左右捲動時，保留兩側指定的欄位。空間不足時會自動解除釘選。</Td><Td mono>pinnedLeftColumns / pinnedRightColumns</Td></tr>
              </tbody>
            </DocTable>
        </ExampleSection>
      </ExampleStack>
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
  maxHeight: 'none' | 120
}

export const Inspector: Story = {
  name: '元件檢閱器',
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
      description: 'sm 適合快速比對，md 為預設，lg 放大字級與列高。',
    },
    bordered: { control: 'boolean', description: '顯示表格外框。表格放在已有外框的卡片內，且資料少到不必捲動時可關閉，以免出現兩層框線。' },
    pinnedLeft: { control: 'boolean', description: '將品名欄固定在左側。' },
    pinnedRight: { control: 'boolean', description: '將上架日期欄固定在右側。' },
    inlineEdit: { control: 'boolean', description: '顯示欄間分隔線。範例各欄仍為唯讀，編輯權限由 meta.editable 決定。' },
    maxHeight: {
      control: 'select',
      options: ['none', 120],
      description: 'none 顯示全部五列。選 120 後可上下捲動表身，表頭固定在上方，高度另計。',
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
      // 設計規格沒有文件頁,說明要寫在畫面上,讀者才看得到
      <ExampleSection description="在 Controls 調整列高與外框。縮窄預覽區再橫向捲動，比較釘選前後哪些欄位會保持可見。">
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
      </ExampleSection>
    )
  },
}

export const ColumnTypes: Story = {
  name: '欄位類型',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'string', meta: { type: 'string', width: 200 } }),
      col.accessor('price', { header: 'currency', meta: { type: 'currency', prefix: '$', width: 120 } }),
      col.accessor((row) => GROSS_MARGIN[row.name], { id: 'grossMargin', header: 'number', meta: { type: 'number', suffix: '%', width: 100 } }),
      // display:'tag' opt-in 讓 demo 與 header「select(Tag)」名實相符(SelectCell 預設 plain 純文字)
      col.accessor('stock', { header: 'select(Tag)', meta: { type: 'select', options: STATUS_OPTIONS, width: 140, display: 'tag' } }),
      col.accessor('available', { header: 'boolean', meta: { type: 'boolean', width: 100 } }),
      col.accessor('launchDate', { header: 'date', meta: { type: 'date', width: 140 } }),
    ]

    return (
      <ExampleStack>
        <ExampleSection
          title="同一列的六種格式"
          description={<>用 <code>meta.type</code> 指定欄位類型。幣別寫在 <code>meta.prefix</code>，單位寫在 <code>meta.suffix</code>，例如毛利率的 %。庫存欄另設 <code>meta.display="tag"</code>，以顏色區分缺貨與有貨。</>}
        >
          <DataTable columns={columns} data={SAMPLE_DATA} maxHeight="none" />
        </ExampleSection>

        <ExampleSection
          title="欄位類型與檢視元件"
          description={<>數量與金額靠右，方便逐列比較大小。其他欄位靠左，方便從頭閱讀。要調整某一欄時，用 <code>meta.align</code> 指定對齊方式。</>}
        >
          <DocTable>
              <thead><tr><Th>meta.type</Th><Th>檢視元件</Th><Th>預設對齊</Th><Th>用途</Th></tr></thead>
              <tbody>
                <tr><Td mono>string</Td><Td>Input，換行時用 Textarea</Td><Td>靠左</Td><Td>品名、備註</Td></tr>
                <tr><Td mono>title</Td><Td>可開啟詳情時用 LinkInput，否則同 string</Td><Td>靠左</Td><Td>任務標題</Td></tr>
                <tr><Td mono>number</Td><Td>NumberInput</Td><Td>靠右</Td><Td>數量、百分比</Td></tr>
                <tr><Td mono>currency</Td><Td>NumberInput，預設加上 $</Td><Td>靠右</Td><Td>單價、金額</Td></tr>
                <tr><Td mono>date</Td><Td>DatePicker</Td><Td>靠左</Td><Td>上架日期</Td></tr>
                <tr><Td mono>time</Td><Td>TimePicker</Td><Td>靠左</Td><Td>提醒時間</Td></tr>
                <tr><Td mono>boolean</Td><Td>Checkbox，唯讀時顯示勾或叉</Td><Td>靠左</Td><Td>是否供貨</Td></tr>
                <tr><Td mono>select</Td><Td>Select</Td><Td>靠左</Td><Td>庫存狀態</Td></tr>
                <tr><Td mono>multiSelect</Td><Td>Combobox</Td><Td>靠左</Td><Td>商品標籤</Td></tr>
                <tr><Td mono>person</Td><Td>PeoplePicker</Td><Td>靠左</Td><Td>負責人</Td></tr>
                <tr><Td mono>multiPerson</Td><Td>PeoplePicker</Td><Td>靠左</Td><Td>多位審核人</Td></tr>
                <tr><Td mono>url</Td><Td>LinkInput</Td><Td>靠左</Td><Td>供應商網站</Td></tr>
              </tbody>
            </DocTable>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

export const RowHeightMatrix: Story = {
  name: '尺寸與列高',
  render: () => {
    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, width: 140 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
    ]
    return (
      <ExampleSection title="標準列高" description={<><code>size</code> 決定這張表的尺寸。切換全頁密度時，同一尺寸的列高也會改變。</>}>
        <DocTable>
            <thead><tr><Th>size</Th><Th>列高 token</Th><Th>標準密度</Th><Th>寬鬆密度</Th><Th>字級</Th><Th>用途</Th></tr></thead>
            <tbody>
              <tr><Td mono>sm</Td><Td mono>--table-row-sm</Td><Td>32px</Td><Td>40px</Td><Td>text-body</Td><Td>快速比對交易紀錄</Td></tr>
              <tr><Td mono>md（預設）</Td><Td mono>--table-row-md</Td><Td>40px</Td><Td>48px</Td><Td>text-body</Td><Td>一般商品清單</Td></tr>
              <tr><Td mono>lg</Td><Td mono>--table-row-lg</Td><Td>48px</Td><Td>56px</Td><Td>text-body-lg</Td><Td>查看詳細資料</Td></tr>
            </tbody>
          </DocTable>
        <div className="flex flex-col gap-[var(--layout-space-loose)]">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <ExampleGroup key={size}>
              <SpecLabel as="div" mono>size="{size}"</SpecLabel>
              <DataTable size={size} columns={columns} data={SAMPLE_DATA.slice(0, 3)} maxHeight="none" />
            </ExampleGroup>
          ))}
        </div>
      </ExampleSection>
    )
  },
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="表頭">
        <DocTable>
            <thead>
              <tr>
                <Th>區域</Th>
                <Th>Token</Th>
                <Th>角色</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>背景</Td>
                <Td><TokenCell token="--muted" display="muted" /></Td>
                <Td>區分表頭與資料列</Td>
              </tr>
              <tr>
                <Td>欄位名稱</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td>文字顏色比資料列淡</Td>
              </tr>
              <tr>
                <Td>底線</Td>
                <Td><TokenCell token="--divider" display="divider" /></Td>
                <Td>分隔表頭與資料列</Td>
              </tr>
              <tr>
                <Td>排序箭頭與順位</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td>與欄名同色，滑過排序區時一起改用 <TokenCell token="--foreground" /></Td>
              </tr>
              <tr>
                <Td>欄位選單</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td>滑過表頭時，右側顯示選單按鈕</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection
        title="資料列"
        description={<>勾選框或單選鈕表示選取狀態。選取後底色不變，滑過時仍會反白。<code>isRowSelectable</code> 回傳 false 時，只有選取功能停用。</>}
      >
        <DocTable>
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>背景</Th>
                <Th>文字</Th>
                <Th>底線</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>一般或已選取</Td>
                <Td><TokenCell token="--surface" display="surface" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--divider" display="divider" /></Td>
              </tr>
              <tr>
                <Td>滑過</Td>
                <Td><TokenCell token="--neutral-hover" display="neutral-hover" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--divider" display="divider" /></Td>
              </tr>
              <tr>
                <Td>不可選取</Td>
                <Td><TokenCell token="--surface" display="surface" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--divider" display="divider" /></Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="唯讀儲存格" description="各欄沿用對應元件的檢視色彩。">
        <DocTable>
            <thead>
              <tr>
                <Th>meta.type</Th>
                <Th>顏色</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td mono>string / date / time / number / currency</Td><Td><TokenCell token="--foreground" /></Td></tr>
              <tr><Td mono>select</Td><Td>預設文字用 <TokenCell token="--foreground" />。設 <code>meta.display="tag"</code> 時用標籤色。</Td></tr>
              <tr><Td mono>multiSelect</Td><Td>沿用 Combobox 的多選標籤色。</Td></tr>
              <tr><Td mono>person / multiPerson</Td><Td>沿用 PeoplePicker 的人員樣式。</Td></tr>
              <tr><Td mono>url</Td><Td>有效連結用 <TokenCell token="--primary" />，滑過時用 <TokenCell token="--primary-hover" />。</Td></tr>
              <tr><Td mono>title</Td><Td>平時用 <TokenCell token="--foreground" />。可開啟詳情時，滑過改用 <TokenCell token="--primary" />。</Td></tr>
              <tr><Td mono>boolean</Td><Td>勾與叉都用 <TokenCell token="--foreground" />。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleStack>
      <ExampleSection title="一般模式" description="用 Tab 依序走到可操作的表頭、勾選框和可編輯的格子。表身可以捲動時，也可用 Tab 移入捲動區。">
        <DocTable>
            <thead><tr><Th>位置</Th><Th>鍵盤操作</Th></tr></thead>
            <tbody>
              <tr><Td>排序區</Td><Td>按 Enter 或空白鍵排序。按住 Shift 再排序可加入另一欄，按 Tab 到欄位選單可取消排序。</Td></tr>
              <tr><Td>可拖曳的表頭</Td><Td>按空白鍵提起欄位，用方向鍵移動，再按空白鍵放下。</Td></tr>
              <tr><Td>選取欄</Td><Td>按空白鍵選取。多選且允許全選時，按 Ctrl+A 或 ⌘A 選取可見且能選的列，按 Esc 清除選取。</Td></tr>
              <tr><Td>可編輯文字格</Td><Td>按 Enter 或 F2 編輯單行文字。Enter 儲存，Esc 取消，結束後焦點回到原格。中文選字期間不會誤存或取消。</Td></tr>
              <tr><Td>連結</Td><Td>按 Enter 開啟連結。可編輯時，按 Tab 到鉛筆再按 Enter 修改，結束後焦點回到鉛筆。</Td></tr>
              <tr><Td>勾選框或開關</Td><Td>按 Tab 到控制項，按空白鍵切換。</Td></tr>
              <tr><Td>列尾操作</Td><Td>透過 <code>rowActions</code> 提供三個以上的動作時，建議將較少用的收進「更多」選單，讓鍵盤也能操作。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
      <ExampleSection
        title="試算表模式"
        description={<>開啟 <code>spreadsheetMode</code> 後，焦點框會跟著目前操作的格子或控制項移動，同一時間只顯示一個。</>}
      >
        <DocTable>
            <thead><tr><Th>目的</Th><Th>鍵盤操作</Th></tr></thead>
            <tbody>
              <tr><Td>移動與選取</Td><Td>按方向鍵移到相鄰格，按住 Shift 再按方向鍵調整選取範圍。</Td></tr>
              <tr><Td>進入儲存格</Td><Td>按 Enter 或 F2 編輯，或將焦點移至格內的連結、勾選框或開關。Tab 依序移至下一個控制項，游標跟著移動。</Td></tr>
              <tr><Td>回到表格</Td><Td>在格內控制項按 F2 或 Esc 回到格子，再按 Esc 清除游標。若表格放在對話框或側邊面板，繼續按 Esc 才會關閉外層。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
      <ExampleSection title="螢幕報讀器">
        <DocTable>
            <thead><tr><Th>項目</Th><Th>報讀內容</Th></tr></thead>
            <tbody>
              <tr><Td>表格結構</Td><Td>一般模式使用 <code>table</code> 和 <code>cell</code>，試算表模式使用 <code>grid</code> 和 <code>gridcell</code>。兩者都標明列與欄標題。</Td></tr>
              <tr><Td>編輯器名稱</Td><Td>預設使用欄名，例如「數量」。可用 <code>meta.ariaLabel</code> 依列命名，例如「無線耳機數量」。</Td></tr>
              <tr><Td>選取</Td><Td>勾選框預設讀作「選取此列」或「全選可見列」。是否已選取，由勾選框或單選鈕讀出。</Td></tr>
              <tr><Td>排序與拖曳</Td><Td>排序變更時播報方向與順位。拖曳列或欄時播報移動位置及結果。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}
