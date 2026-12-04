// @anatomy-rationale:
//   ColorMatrix / SizeMatrix / Inspector N/A —— 列的顏色、尺寸、滑過與選中底色全是 MenuItem md 的(sortable-list.spec.md「結構」),
//   看 MenuItem「設計規格」那幾則;本元件沒有自己的 variant / size / color。
//   本檔保留 Overview + StateBehavior(列的幾種狀態與拖曳中的樣子)+ Accessibility 三則。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/SortableList/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>Anatomy</H3>
        <Desc>
          兩個零件:<code>SortableList</code>(清單本身:誰能拖、拖完的新順序、讀屏念什麼、拖曳中 Esc 只取消拖曳)與
          <code>SortableListItem</code>(選單列樣式的一列)。列的長相全部來自 MenuItem md;左右內距 = <code>--layout-space-loose</code>,
          由清單在自己身上設一次,前緣對齊面板標題。面板的殼(標題列、底部「新增」)用 Popover 的零件。
        </Desc>
        <pre className="text-caption text-fg-secondary">{`SortableList  items / onReorder / getItemName / itemKind
  SortableListItem  [鍵盤控件(可點的列)][把手 | 鎖頭][圖示?][名稱][後綴?]
  或自訂列:useSortableListItem(id) 接把手(例:排序面板的「欄位 + 方向 + 刪除」列)`}</pre>
      </div>

      <div>
        <H3>Props 速查</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>零件</Th><Th>Prop</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>SortableList</Td><Td mono>items</Td><Td mono>必填</Td><Td>可以拖的列 id,由上到下;鎖定的列不放進來</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>onReorder(next, move)</Td><Td mono>必填</Td><Td>放下且順序變了才呼叫;move = 搬了哪一列、越過哪一列、從第幾個到第幾個</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>getItemName / itemKind</Td><Td mono>必填</Td><Td>讀屏念的名稱與種類字(不念內部 id)</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>gutter</Td><Td mono>'surface'</Td><Td>'surface' = 浮層內文裡的選單列清單(上下 8px、列左右 loose、標 unbounded);'none' = 不給版面,自訂列自己排</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>escapeLayerElement</Td><Td mono>清單本身</Td><Td>拖曳中按 Esc 只取消拖曳的範圍;面板裡還有別的可聚焦控件(搜尋框、×、底部「新增」)時傳面板根</Td></tr>
              <tr><Td mono>SortableList</Td><Td mono>announceOrder</Td><Td mono>items</Td><Td>念「第 n 項,共 m 項」用的完整順序(清單只列出其中一部分時傳)</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>dragHandleLabel</Td><Td mono>必填</Td><Td>把手的讀屏名稱</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>startIcon / endContent</Td><Td mono>—</Td><Td>名稱前的圖示 / 右端後綴(不傳就沒有,眼睛不是必帶的)</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>onSelect + selectLabel</Td><Td mono>—</Td><Td>兩個一起給:點整列 = 這一列的主要動作;不給 = 這一列不能點</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>selected</Td><Td mono>false</Td><Td>選中底色;只有可點的列能標(型別層擋)</Td></tr>
              <tr><Td mono>SortableListItem</Td><Td mono>locked</Td><Td mono>false</Td><Td>鎖頭、名稱停用色、不能拖</Td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>列的狀態</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>狀態</Th><Th>長相</Th><Th>在哪一則看</Th></tr></thead>
            <tbody>
              <tr><Td>不能點的列</Td><Td>沒有滑過底色、游標不變;把手與後綴各自有自己的滑過</Td><Td><StoryLink kind="Design System/Components/SortableList/展示" name="帶後綴的列">帶後綴的列</StoryLink></Td></tr>
              <tr><Td>可點的列 · 滑過</Td><Td>MenuItem 滑過底色 + 手指游標</Td><Td><StoryLink kind="Design System/Components/SortableList/展示" name="專案檢視清單">專案檢視清單</StoryLink></Td></tr>
              <tr><Td>選中</Td><Td>選中底色;滑過時底色釘住不變(item-anatomy「選中 × 互動疊加」)</Td><Td><StoryLink kind="Design System/Components/SortableList/展示" name="專案檢視清單">專案檢視清單</StoryLink></Td></tr>
              <tr><Td>鎖定</Td><Td>把手位換成 16px 鎖頭(fg-muted)、名稱停用色、不能拖,別列排不到它的位置</Td><Td><StoryLink kind="Design System/Components/SortableList/展示" name="看板欄位順序">看板欄位順序</StoryLink></Td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>拖曳中</H3>
        <Desc>
          按住把手移動 8px 才算開始(點一下不會變成拖曳);被拖的列跟著指標,原位半透明(<code>--opacity-disabled</code>),其他列即時讓位。
          把手的游標只有 grab(drag-visual <code>dragHandleCursorClass</code>)。放在原位 = 不呼叫 <code>onReorder</code>;點把手不觸發列的動作。
        </Desc>
      </div>
    </div>
  ),
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="overflow-x-auto">
      <table className="text-caption border-collapse">
        <thead><tr><Th>項目</Th><Th>行為</Th></tr></thead>
        <tbody>
          <tr><Td>列</Td><Td>role="presentation";外層不是 listbox / menu</Td></tr>
          <tr><Td>把手</Td><Td>role="button" + aria-roledescription="sortable" + 操作說明;空白鍵 / Enter 提起 → ↑ ↓ 移 → 空白鍵 / Enter 放下,Esc 取消</Td></tr>
          <tr><Td>可點的列</Td><Td>列裡一顆看不見的原生按鈕承接鍵盤(aria-label = selectLabel,選中時 aria-current="true"),聚焦時焦點框畫在整列上</Td></tr>
          <tr><Td>Tab 順序</Td><Td>每一列依序:鍵盤控件(可點的列)→ 把手 → 後綴按鈕</Td></tr>
          <tr><Td>拖曳中按 Esc</Td><Td>只取消拖曳,外層 Popover / Dialog 不關</Td></tr>
          <tr><Td>播報</Td><Td>polite 區域:提起 / 移到「X」之前或之後 / 已移動「名稱」第 n 項共 m 項 / 已取消;字可經 I18nProvider 換</Td></tr>
        </tbody>
      </table>
    </div>
  ),
}
