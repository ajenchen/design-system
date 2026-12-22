// @anatomy-rationale:
//   SizeMatrix N/A — 無 size 軸(按鈕固定 size="sm",chrome 級導覽不隨密度縮放;詳 pagination.spec.md「SizeMatrix N/A rationale」)
// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useArgs } from 'storybook/preview-api'
import { Pagination } from './pagination'
import { DocTable, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'

type InspectorArgs = {
  page: number
  total: number
}

const meta: Meta = {
  title: 'Design System/Components/Pagination/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj
type InspectorStory = StoryObj<InspectorArgs>

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleSection title="分頁列" description="頁碼與前後箭頭用 sm 按鈕。一般頁碼用 text，目前頁用 secondary，最小寬度等於按鈕高度。showTotal 顯示資料範圍，pageSizeOptions 提供每頁筆數選單。">
      {/* 說明講的是完整形態:容器窄了會先收起每頁筆數選單(pagination.spec.md「窄容器階梯」第 1 階),手機寬留住放得下的寬、橫向捲 */}
      <WideFigure aria-label="分頁列完整形態">
        <div className="min-w-[40rem]">
          <Pagination total={240} defaultPage={5} showTotal pageSizeOptions={[10, 20, 50]} />
        </div>
      </WideFigure>
    </ExampleSection>
  ),
}

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  args: { page: 5, total: 240 },
  argTypes: {
    page: { control: { type: 'number', min: 1, max: 500 } },
    total: { control: { type: 'number', min: 0, max: 10000 } },
  },
  render: function Render({ page, total }) {
    const [, updateArgs] = useArgs<InspectorArgs>()
    return (
      <ExampleSection description="每頁 20 筆。翻頁時 page 會同步更新。試著把 total 從 140 改為 141，觀察第八頁出現後的省略號。頁碼超出範圍時顯示最近的一頁，總筆數為零時隱藏整列。">
        <Pagination page={page} onPageChange={(next) => updateArgs({ page: next })} total={total} />
      </ExampleSection>
    )
  },
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleSection description="目前頁的文字和框線同色。一般頁碼預留透明框線，換頁時按鈕不會位移。">
      {/* 選中樣式的出處:semantic.css「選中狀態」段 */}
      <DocTable>
        <thead>
          <tr><Th>State</Th><Th>text</Th><Th>border</Th><Th>bg</Th></tr>
        </thead>
        <tbody>
          <tr>
            <Td>default</Td>
            <Td><TokenCell token="--foreground" display="text-foreground" /></Td>
            <Td mono>transparent</Td>
            <Td mono>transparent</Td>
          </tr>
          <tr>
            <Td>hover</Td>
            <Td><TokenCell token="--foreground" display="text-foreground" /></Td>
            <Td mono>transparent</Td>
            <Td><TokenCell token="--neutral-hover" display="bg-neutral-hover" /></Td>
          </tr>
          <tr>
            <Td>selected（目前頁）</Td>
            <Td><TokenCell token="--primary" display="text-primary" /></Td>
            <Td><TokenCell token="--primary" display="border-primary" /></Td>
            <Td><TokenCell token="--surface" display="bg-surface" /></Td>
          </tr>
          <tr>
            <Td>disabled（首尾箭頭）</Td>
            <Td><TokenCell token="--fg-disabled" display="text-fg-disabled" /></Td>
            <Td mono>transparent</Td>
            <Td mono>transparent</Td>
          </tr>
        </tbody>
      </DocTable>
      <Pagination defaultPage={1} total={100} />
    </ExampleSection>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleSection
      description={<>
        一般頁碼和箭頭沿用 Button 的 text 互動色。目前頁移入用 primary-hover，按下用 primary-active。再按目前頁也會呼叫 onPageChange，頁碼維持不變。按上一頁到達首頁時，箭頭停用，焦點留在原處。末頁同理。
      </>}
    >
      <Pagination total={100} defaultPage={2} />
    </ExampleSection>
  ),
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection
      description={<>
        用 Tab 逐一聚焦按鈕，按 Enter 或空白鍵翻頁。導覽區預設名稱為「分頁」，可用 aria-label 區分同頁的多份清單。箭頭預設讀作「上一頁」和「下一頁」。目前頁標記 aria-current="page"，省略號設為 aria-hidden，無法點選。
      </>}
    >
      <Pagination total={180} defaultPage={3} aria-label="客服工單分頁" />
    </ExampleSection>
  ),
}
