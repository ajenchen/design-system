// @anatomy-rationale:
//   ColorMatrix / SizeMatrix / Inspector N/A —— 列的顏色、尺寸、滑過與選中底色全是 MenuItem md 的(sortable-list.spec.md「結構」),
//   看 MenuItem「設計規格」那幾則;本元件沒有自己的 variant / size / color。
//   本檔保留 Overview + StateBehavior(列的幾種狀態與拖曳中的樣子)+ Accessibility 三則。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocTable, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/SortableList/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="清單與項目"
        description={<><code>SortableList</code> 管理可拖曳項目的順序與讀屏播報。每一列用 <code>SortableListItem</code>，自訂列可用 <code>useSortableListItem(id)</code> 連接把手。</>}
      />

      <ExampleSection title="Props 速查">
        <DocTable aria-label="SortableList 屬性表">
            <thead><tr><Th>零件</Th><Th>Prop</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>SortableList</Td><Td mono>items</Td><Td>必填</Td><Td>依序列出可拖曳項目的 id，排除鎖定項目</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>onReorder(next, move)</Td><Td>必填</Td><Td>放下且順序改變時才呼叫。用 next 更新清單，move 提供移動項目和起訖位置。</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>getItemName / itemKind</Td><Td>必填</Td><Td>讀出畫面上的名稱與種類。找不到名稱時回傳 undefined，只讀種類與位置。</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>gutter</Td><Td mono>'surface'</Td><Td>預設上下留 8px，左右對齊面板標題。自訂列自行安排間距時傳 none。</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>escapeLayerElement</Td><Td>清單本身</Td><Td>面板另有搜尋框或新增按鈕時傳入面板根節點，讓 Esc 在整個面板都能取消拖曳。</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>announceOrder</Td><Td mono>items</Td><Td>念「第 n 項,共 m 項」用的完整順序(清單只列出其中一部分時傳)</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>dragHandleLabel</Td><Td>必填</Td><Td>把手的讀屏名稱</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>startIcon / endContent</Td><Td mono>—</Td><Td>名稱前的圖示 / 右端後綴(不傳就沒有,眼睛不是必帶的)</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>onSelect + selectLabel</Td><Td mono>—</Td><Td>同時提供才可點擊整列</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>selected</Td><Td mono>false</Td><Td>只有可點擊的列能標為選中</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>locked</Td><Td mono>false</Td><Td>把手換成鎖頭，不能拖曳。不能點的列，名稱改用停用色</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="列的狀態">
        <DocTable aria-label="SortableList 列狀態表">
            <thead><tr><Th>狀態</Th><Th>畫面反應</Th><Th>範例</Th></tr></thead>
            <tbody>
              <tr><Td>不能點的列</Td><Td>沒有滑過底色，游標不變。把手與後綴各自有自己的滑過</Td><Td><StoryLink kind="Design System/Components/SortableList/展示" name="看板欄位順序">看板欄位順序</StoryLink></Td></tr>
              <tr><Td>可點的列 · 滑過</Td><Td>整列改變底色，顯示手形游標</Td><Td><StoryLink kind="Design System/Components/SortableList/展示" name="專案檢視清單">專案檢視清單</StoryLink></Td></tr>
              <tr><Td>選中</Td><Td>滑過時維持選中底色</Td><Td><StoryLink kind="Design System/Components/SortableList/展示" name="專案檢視清單">專案檢視清單</StoryLink></Td></tr>
              <tr><Td>鎖定</Td><Td>把手換成 16px 鎖頭（fg-muted），不能拖曳，其他列也不能排到它的位置。不能點的列名稱用停用色，可點的列維持正文色</Td><Td><StoryLink kind="Design System/Components/SortableList/展示" name="看板欄位順序">看板欄位順序</StoryLink></Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection
        title="拖曳中"
        description="按住把手移動 8px 後開始拖曳。原位顯示半透明的列，其他列隨指標移動讓出空間。單點把手不會觸發列的操作。"
      />
    </ExampleStack>
  ),
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <DocTable aria-label="SortableList 無障礙行為表">
        <thead><tr><Th>項目</Th><Th>行為</Th></tr></thead>
        <tbody>
          <tr><Td>列</Td><Td>role="presentation";外層不是 listbox / menu</Td></tr>
          <tr><Td>把手</Td><Td>按 Enter 或空白鍵提起，按上下鍵移動，再按 Enter 或空白鍵放下。把手有 <code>role="button"</code> 與 <code>aria-roledescription="sortable"</code>。</Td></tr>
          <tr><Td>可點的列</Td><Td>列裡一顆看不見的原生按鈕承接鍵盤(aria-label = selectLabel,選中時 aria-current="true"),聚焦時焦點框畫在整列上</Td></tr>
          <tr><Td>Tab 順序</Td><Td>每一列依序:鍵盤控件(可點的列)→ 把手 → 後綴按鈕</Td></tr>
          <tr><Td>拖曳中按 Esc</Td><Td>只取消拖曳,外層 Popover / Dialog 不關</Td></tr>
          <tr><Td>播報</Td><Td>讀屏會報出提起、移動位置、放下或取消。例如「已移動行事曆，第 1 項，共 4 項」。</Td></tr>
        </tbody>
      </DocTable>
  ),
}
