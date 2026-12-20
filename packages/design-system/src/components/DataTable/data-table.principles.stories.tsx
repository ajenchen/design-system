import { createDataTableColumnHelper, DataTable } from './data-table'
import { productCatalog, type CatalogItem } from '@/design-system/stories-helpers/data/product-catalog'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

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
          <li>偶爾改單價，用<StoryLink kind="Design System/Components/DataTable/展示" name="就地編輯">就地編輯</StoryLink>。連續校對多格，用<StoryLink kind="Design System/Components/DataTable/展示" name="就地編輯 + 試算表浮層">試算表模式</StoryLink>，以方向鍵移動、按住 Shift 擴選。</li>
          <li>只有幾列可讓<StoryLink kind="Design System/Components/DataTable/展示" name="容器高度">表格隨內容長高</StoryLink>。保留高度上限且未分頁時，超過 30 筆會<StoryLink kind="Design System/Components/DataTable/展示" name="大量資料">只繪製畫面附近的列</StoryLink>。整批查詢太慢，改由伺服器<StoryLink kind="Design System/Components/DataTable/展示" name="分頁">分頁</StoryLink>。</li>
          {/* BL-723 的責任分工沿用「載入中交給 DataTable 的 loading,載入失敗在外層處理」。 */}
          <li>初次載入時用 <code>loading</code> 顯示<StoryLink kind="Design System/Components/DataTable/展示" name="載入中">骨架列</StoryLink>，更新時保留舊資料並在表外顯示進度。<StoryLink kind="Design System/Components/DataTable/展示" name="空狀態">查無資料</StoryLink>時引導新增或調整篩選，載入失敗則在表外說明原因並提供重試。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>少量靜態資料用清單，看圖挑選商品用卡片。需要計算公式、合併儲存格或建立樞紐分析表時，改用試算表工具。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <p>單筆資料用 DescriptionList，逐層瀏覽資料夾用 TreeView，觀察趨勢或占比用 Chart。</p>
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
