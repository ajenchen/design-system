// @anatomy-exempt: inspector 規格表格(token / prop 對照)用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale:
//   ColorMatrix N/A — 純 typography 元件,色彩固定為 fg-secondary(label)+
//     foreground(value),無 variant × state 色彩矩陣。色彩 token 已於
//     Overview「文字樣式」段列出(description-list.spec.md)。
//   SizeMatrix N/A — 不提供 size prop;大小固定 text-body(14px),差異來自
//     cols / orientation / divided,在 Inspector 切換。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DescriptionList, DescriptionItem } from './description-list'
import { ExampleStack, ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { DocTable, DocText, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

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
      <ExampleSection
        title="標籤與值"
        description={<>每個 <code>DescriptionItem</code> 是一組標籤和值。直式把值放在標籤下方，橫式把值放在標籤右邊。</>}
      >
        <ExampleGroup>
          <ExampleCaption>直式，分成兩欄</ExampleCaption>
          <DescriptionList cols={2} className="max-w-md">
            <DescriptionItem label="訂單編號">SO-2026-0418</DescriptionItem>
            <DescriptionItem label="預計送達">2026-04-20</DescriptionItem>
          </DescriptionList>
        </ExampleGroup>
        <ExampleGroup>
          <ExampleCaption>橫式</ExampleCaption>
          <DescriptionList orientation="horizontal" className="max-w-md">
            <DescriptionItem label="訂單編號">SO-2026-0418</DescriptionItem>
            <DescriptionItem label="預計送達">2026-04-20</DescriptionItem>
          </DescriptionList>
        </ExampleGroup>
      </ExampleSection>

      <ExampleSection title="文字樣式" description="標籤與值都用 14px 字級、1.5 倍行高，以顏色區分層級。">
        <DocTable aria-label="文字樣式">
            <thead><tr><Th>部位</Th><Th>HTML 標籤</Th><Th>文字樣式</Th></tr></thead>
            <tbody>
              <tr><Td mono>label</Td><Td mono>&lt;dt&gt;</Td><Td mono>text-body(14px)+ text-fg-secondary(neutral-8)</Td></tr>
              <tr><Td mono>value</Td><Td mono>&lt;dd&gt;</Td><Td mono>text-body(14px)+ text-foreground(neutral-9)</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="間距" description="同一組標籤和值的距離比兩組之間更近。切換密度時，列距會跟著改變。">
        <DocTable aria-label="間距">
            <thead><tr><Th>排列方式</Th><Th>位置</Th><Th>數值</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td>直式</Td><Td>標籤到值</Td><Td mono>--item-gap-label-desc-reading</Td><Td>一般文字間距 2px</Td></tr>
              <tr><Td>直式</Td><Td>欄距</Td><Td mono>gap-x-4</Td><Td>相鄰兩欄相隔 16px</Td></tr>
              <tr><Td>直式與無分隔線的橫式</Td><Td>列距</Td><Td mono>--layout-space-tight</Td><Td>隨頁面密度改變</Td></tr>
              <tr><Td>橫式</Td><Td>標籤到值</Td><Td mono>justify-between gap-4</Td><Td>至少 16px</Td></tr>
              <tr><Td>橫式加分隔線</Td><Td>每列上下內距</Td><Td mono>py-[var(--layout-space-tight)]</Td><Td>最後一列移除下內距與底線</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="屬性與預設值">
        <DocTable aria-label="屬性與預設值">
          <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
          <tbody>
            {[
              ['orientation', "'vertical' | 'horizontal'", "'vertical'", '直式或橫式'],
              ['cols', '1 | 2 | 3', '1', '直式分成幾欄。橫式每組固定占一列'],
              ['divided', 'boolean', 'false', '橫式的列間分隔線。直式沒有作用'],
              ['label（DescriptionItem）', 'string', '必填', '標籤'],
              ['children（DescriptionItem）', 'ReactNode', '無', '值。沒有值時顯示 -'],
            ].map(([prop, type, initial, note]) => (
              <tr key={prop}><Td mono>{prop}</Td><Td mono>{type}</Td><Td mono>{initial}</Td><Td>{note}</Td></tr>
            ))}
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  args: {
    orientation: 'vertical',
    cols: 1,
    divided: false,
  },
  argTypes: {
    orientation: { control: 'radio', options: ['vertical', 'horizontal'], description: '直式或橫式' },
    cols: { control: 'radio', options: [1, 2, 3], if: { arg: 'orientation', eq: 'vertical' }, description: '直式的欄數' },
    divided: { control: 'boolean', if: { arg: 'orientation', eq: 'horizontal' }, description: '橫式的列間分隔線' },
  },
  render: (args) => (
    <ExampleSection description="預設直式一欄。容器夠寬時改成二或三欄，閱讀順序由左到右、再往下。改成橫式後，每組占一列，可以打開列間分隔線。">
      <div className="border border-border rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-lg">
        <DescriptionList {...args}>
          <DescriptionItem label="Email">ada.chen@example.com</DescriptionItem>
          <DescriptionItem label="團隊">Engineering</DescriptionItem>
          <DescriptionItem label="職稱">Design Engineer</DescriptionItem>
          <DescriptionItem label="時區">UTC+8（台北）</DescriptionItem>
          <DescriptionItem label="建立時間">2026-04-18</DescriptionItem>
          <DescriptionItem label="最後登入">2026-04-21 09:12</DescriptionItem>
        </DescriptionList>
      </div>
    </ExampleSection>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="空值與數字零" description={<>未定義的值、null、false、空字串與純空白都顯示半形連字號 <code>-</code>，數字 0 會保留。<code>-</code> 代表確定沒有值，資料還在載入時改用 Skeleton。</>}>
        <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-md">
          <DescriptionList cols={2}>
            <DescriptionItem label="姓名">Ada Chen</DescriptionItem>
            <DescriptionItem label="職稱">{EMPTY_PROFILE.title}</DescriptionItem>
            <DescriptionItem label="Email">ada.chen@example.com</DescriptionItem>
            <DescriptionItem label="電話">{EMPTY_PROFILE.phone}</DescriptionItem>
            <DescriptionItem label="待辦數量">{0}</DescriptionItem>
            <DescriptionItem label="直屬主管">{EMPTY_PROFILE.manager}</DescriptionItem>
          </DescriptionList>
        </div>
      </ExampleSection>

      <ExampleSection
        title="長文字換行"
        description={<>同列標籤靠上對齊，長文字會撐高整列。橫式的長信箱會自動斷行，直式要自己加 <code>min-w-0 break-all</code>，避免超出欄寬。</>}
      >
        <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-md">
          <DescriptionList cols={2}>
            <DescriptionItem label="姓名">Ada Chen</DescriptionItem>
            <DescriptionItem label="職稱">設計系統團隊資深前端工程師</DescriptionItem>
            <DescriptionItem label="辦公地點">台北市信義區忠孝東路五段 68 號 18 樓</DescriptionItem>
            <DescriptionItem label="Email" className="min-w-0 break-all">ada.chen@design-systems.example.com</DescriptionItem>
          </DescriptionList>
        </div>
      </ExampleSection>

    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
// 出處(不給讀者看):description-list.spec.md「無障礙」段
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>每個標籤 <code>dt</code> 都對應一個值 <code>dd</code>。螢幕閱讀器依原始碼順序逐組讀取，分成多欄時也一樣，相關的屬性要寫在一起。清單本身不會取得鍵盤焦點。</DocText>
    </ExampleSection>
  ),
}
