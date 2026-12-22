// @anatomy-exempt: inspector 規格表格(token / prop 對照)用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale:
//   ColorMatrix N/A — 純 typography 元件,色彩固定為 fg-secondary(label)+
//     foreground(value),無 variant × state 色彩矩陣。色彩 token 已於
//     Overview「Typography(閱讀模式)」段列出。
//   SizeMatrix N/A — 不提供 size prop;大小固定 text-body(14px reading mode),
//     由 layout(cols / orientation / divided)而非 size 決定差異。ColsMatrix 已
//     涵蓋 layout 變化。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DescriptionList, DescriptionItem } from './description-list'
import { ExampleStack, ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/DescriptionList/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 空值示範的資料:這位成員的職稱、電話、直屬主管還沒填(API 回 null / 空字串);元件自動顯示「-」(description-list.spec.md「空值呈現」)
const EMPTY_PROFILE: { title: string | null; phone: string; manager?: string } = { title: null, phone: '', manager: undefined }

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <div>
        <H3>標籤與值</H3>
        <Desc>一份清單使用 <code>dl</code>，每個 DescriptionItem 產生一組標籤與值。直式預設一欄，只有直式使用 <code>cols</code>。橫式每組占一列，可用 <code>divided</code> 加分隔線。</Desc>
      </div>

      <div>
        <H3>文字樣式</H3>
        <Desc>標籤與值都用 14px 字級、1.5 倍行高，以顏色區分層級。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Part</Th><Th>HTML</Th><Th>Typography</Th></tr></thead>
            <tbody>
              <tr><Td mono>label</Td><Td mono>&lt;dt&gt;</Td><Td mono>text-body(14px)+ text-fg-secondary(neutral-8)</Td></tr>
              <tr><Td mono>value</Td><Td mono>&lt;dd&gt;</Td><Td mono>text-body(14px)+ text-foreground(neutral-9)</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>間距</H3>
        <Desc>同一組標籤和值的距離比兩組之間更近。切換密度時，列距會跟著改變。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Orientation</Th><Th>位置</Th><Th>Value</Th><Th>Rationale</Th></tr></thead>
            <tbody>
              <tr><Td>直式</Td><Td>標籤到值</Td><Td mono>--item-gap-label-desc-reading</Td><Td>一般文字間距 2px</Td></tr>
              <tr><Td>直式</Td><Td>欄距</Td><Td mono>gap-x-4</Td><Td>相鄰兩欄相隔 16px</Td></tr>
              <tr><Td>直式與無分隔線的橫式</Td><Td>列距</Td><Td mono>--layout-space-tight</Td><Td>隨頁面密度改變</Td></tr>
              <tr><Td>橫式</Td><Td>標籤到值</Td><Td mono>justify-between gap-4</Td><Td>至少 16px</Td></tr>
              <tr><Td>橫式加分隔線</Td><Td>每列上下內距</Td><Td mono>py-[var(--layout-space-tight)]</Td><Td>最後一列移除下內距與底線</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: { description: { story: '直式可以切換欄數。改為橫式後，試著開關列間分隔線。' } },
  },
  args: {
    cols: 2,
    orientation: 'vertical',
    divided: false,
  },
  argTypes: {
    cols: { control: 'radio', options: [1, 2, 3] },
    orientation: { control: 'radio', options: ['vertical', 'horizontal'] },
    divided: { control: 'boolean', description: '橫式清單的列間分隔線' },
  },
  render: (args) => (
    <div className="border border-border rounded-md p-4 max-w-lg">
      <DescriptionList {...args}>
        <DescriptionItem label="Email">ada.chen@example.com</DescriptionItem>
        <DescriptionItem label="團隊">Engineering</DescriptionItem>
        <DescriptionItem label="職稱">Design Engineer</DescriptionItem>
        <DescriptionItem label="時區">UTC+8(台北)</DescriptionItem>
        <DescriptionItem label="建立時間">2026-04-18</DescriptionItem>
        <DescriptionItem label="最後登入">2026-04-21 09:12</DescriptionItem>
      </DescriptionList>
    </div>
  ),
}

export const ColsMatrix: Story = {
  name: '欄數（1 / 2 / 3）',
  render: () => (
    <ExampleStack>
      {([1, 2, 3] as const).map(cols => (
        <ExampleSection key={cols} title={cols === 1 ? '一欄（預設）' : `${cols} 欄`}>
          <DescriptionList cols={cols} className="max-w-2xl">
            <DescriptionItem label="訂單編號">#20260418-001</DescriptionItem>
            <DescriptionItem label="狀態">已出貨</DescriptionItem>
            <DescriptionItem label="建立時間">2026-04-18 10:35</DescriptionItem>
            <DescriptionItem label="配送方式">宅配</DescriptionItem>
            <DescriptionItem label="付款方式">信用卡</DescriptionItem>
            <DescriptionItem label="預計送達">2026-04-20</DescriptionItem>
          </DescriptionList>
        </ExampleSection>
      ))}
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <div>
        <H3>空值與數字零</H3>
        <Desc>未定義的值、null、false、空字串與純空白都顯示半形連字號 <code>-</code>。數字 0 會保留。</Desc>
        <div className="border border-dashed border-divider rounded-md p-4 max-w-md">
          <DescriptionList cols={2}>
            <DescriptionItem label="姓名">Ada Chen</DescriptionItem>
            <DescriptionItem label="職稱">{EMPTY_PROFILE.title}</DescriptionItem>
            <DescriptionItem label="Email">ada.chen@example.com</DescriptionItem>
            <DescriptionItem label="電話">{EMPTY_PROFILE.phone}</DescriptionItem>
            <DescriptionItem label="待辦數量">{0}</DescriptionItem>
            <DescriptionItem label="直屬主管">{EMPTY_PROFILE.manager}</DescriptionItem>
          </DescriptionList>
        </div>
      </div>

      <div>
        <H3>長文字換行</H3>
        <Desc>同列標籤靠上對齊，長文字會撐高整列。直式中沒有空格的長信箱可加 <code>min-w-0 break-all</code>，避免超出欄寬。</Desc>
        <div className="border border-dashed border-divider rounded-md p-4 max-w-md">
          <DescriptionList cols={2}>
            <DescriptionItem label="姓名">Ada Chen</DescriptionItem>
            <DescriptionItem label="職稱">設計系統團隊資深前端工程師</DescriptionItem>
            <DescriptionItem label="辦公地點">台北市信義區忠孝東路五段 68 號 18 樓</DescriptionItem>
            <DescriptionItem label="Email" className="min-w-0 break-all">ada.chen@design-systems.example.com</DescriptionItem>
          </DescriptionList>
        </div>
      </div>

    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      {/* 標題 → 一段文字 = tight(A4 甲,寫死 mb-2 改 token、跟著密度)。完整條文在 description-list.spec.md「無障礙」段(不給讀者看檔名) */}
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <p>每個標籤 <code>dt</code> 都對應一個值 <code>dd</code>。螢幕閱讀器依原始碼順序逐組讀取。清單本身不會取得鍵盤焦點，需編輯時改用有標籤的表單欄位。</p>
    </div>
  ),
}
