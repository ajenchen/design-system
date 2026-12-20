import type { Meta, StoryObj } from '@storybook/react-vite'
import { StoryLink, TutorialList, TutorialPage, TutorialSection, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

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
          <li>要逐筆比較相同欄位，例如核對商品的<StoryLink kind="Design System/Components/DataTable/設計規格" name="欄位對齊">庫存與單價</StoryLink>。</li>
          <li>要處理一批資料，例如用商品名稱搜尋，再<StoryLink kind="Design System/Components/DataTable/展示" name="選取 + 批次操作">選取多列一起操作</StoryLink>。</li>
          <li>父子項目共用欄位，例如展開<StoryLink kind="Design System/Components/DataTable/展示" name="巢狀列（樹狀表格）">任務與子任務</StoryLink>，一起核對進度。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>只有兩三筆資料，也不需要互動時，用簡短的清單即可。</li>
          <li>挑選商品主要靠圖片時，用卡片保留足夠的預覽空間。</li>
          <li>報表需要群組標題或合併儲存格時，選支援分組的表格工具。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>查看單筆訂單的編號、狀態與金額，用 <strong>DescriptionList</strong>。</li>
          <li>逐層瀏覽部門或資料夾，用 <strong>TreeView</strong>。</li>
          <li>比較每月銷售趨勢或各類商品的占比，用 <strong>Chart</strong>。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ColumnTypeRule: Story = {
  name: '何時自訂儲存格',
  render: () => (
    <TutorialPage>
      <TutorialSection title="內建的顯示方式夠用嗎？">
        <TutorialList>
          <li><strong>標準格式</strong>　用 <code>meta.type</code> 選<StoryLink kind="Design System/Components/DataTable/設計規格" name="欄位類型">欄位類型</StoryLink>。例如單價用 <code>currency</code> 顯示貨幣符號、靠右對齊。</li>
          <li><strong>組合內容</strong>　要在同一格顯示<StoryLink kind="Design System/Components/DataTable/展示" name="自動行高 × 自訂儲存格">頭像、姓名與信箱</StoryLink>，可用 <code>DataTableCellContent</code> 組合，換行時仍能對齊其他欄。</li>
        </TutorialList>
      </TutorialSection>
    </TutorialPage>
  ),
}

export const VirtualScrollRule: Story = {
  name: '虛擬捲動時機',
  render: () => (
    <TutorialPage>
      <TutorialSection title="資料增加時，讀者怎麼找下一筆？">
        <TutorialList>
          <li><strong>跟著頁面讀完</strong>　只有幾列時，設 <code>maxHeight="none"</code> 讓<StoryLink kind="Design System/Components/DataTable/展示" name="容器高度">表格隨內容長高</StoryLink>，所有列都會顯示。</li>
          <li><strong>在表格內連續瀏覽</strong>　保留高度上限。未分頁且超過 30 筆時，自動啟用<StoryLink kind="Design System/Components/DataTable/展示" name="大量資料">虛擬捲動</StoryLink>，只繪製畫面內及附近的列。</li>
          <li><strong>分批查詢</strong>　虛擬捲動仍要處理整批資料。若載入、篩選或排序太慢，可由伺服器處理，再<StoryLink kind="Design System/Components/DataTable/展示" name="分頁">分頁顯示</StoryLink>。</li>
        </TutorialList>
      </TutorialSection>
    </TutorialPage>
  ),
}

export const EmptyStateRule: Story = {
  name: '載入中、查無資料與載入失敗',
  render: () => (
    <TutorialPage>
      <TutorialSection title="載入中交給 DataTable 的 loading,載入失敗在外層處理">
        <TutorialList>
          <li><strong>第一次載入</strong>　保留表頭，表身顯示<StoryLink kind="Design System/Components/DataTable/展示" name="載入中">骨架列</StoryLink>。</li>
          <li><strong>重新整理</strong>　保留現有資料，在表格外層顯示載入進度。</li>
          <li><strong>查無資料</strong>　用 <code>emptyState</code> 傳入 <code>Empty</code>。<StoryLink kind="Design System/Components/DataTable/展示" name="空狀態">還沒有商品</StoryLink>就引導新增，篩選後找不到商品就提示調整條件。</li>
          <li><strong>載入失敗</strong>　在表格外用 <code>Alert</code> 說明原因和重試方式，避免讓人誤以為查無資料。</li>
        </TutorialList>
      </TutorialSection>
    </TutorialPage>
  ),
}

export const NotSpreadsheetRule: Story = {
  name: '何時用試算表模式',
  render: () => (
    <TutorialPage>
      <TutorialSection title="依操作方式選擇模式">
        <TutorialList>
          <li><strong>偶爾修改單價</strong>　讓單價欄可以<StoryLink kind="Design System/Components/DataTable/展示" name="就地編輯">就地編輯</StoryLink>，保留其他欄的唯讀狀態。</li>
          <li><strong>逐格校對庫存</strong>　開啟 <code>spreadsheetMode</code>，用方向鍵移動，按住 Shift 擴大選取範圍。<StoryLink kind="Design System/Components/DataTable/展示" name="就地編輯 + 試算表浮層">試用鍵盤操作</StoryLink>。</li>
          <li><strong>輸入公式或建立樞紐分析表</strong>　改用試算表工具。DataTable 可顯示已算好的金額，不會替儲存格計算公式。</li>
        </TutorialList>
      </TutorialSection>
    </TutorialPage>
  ),
}
