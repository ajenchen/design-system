// @anatomy-rationale:
//   SizeMatrix N/A — 無 size 軸(按鈕固定 size="sm",chrome 級導覽不隨密度縮放;詳 pagination.spec.md「SizeMatrix N/A rationale」)
//   ColorMatrix N/A — 自己的顏色只有兩個:筆數 text-fg-secondary、省略號 text-fg-muted。一般頁碼和箭頭 = Button text,目前頁 =
//     Button secondary,各狀態的顏色查 Button 設計規格「色彩對照表」。
//   StateBehavior N/A — 翻頁、到首頁末頁箭頭停用,在「元件檢閱器」按同一條分頁列就看得到;頁數變少與 0 筆寫在「元件總覽」屬性表。
// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useArgs } from 'storybook/preview-api'
import { Pagination } from './pagination'
import { DocTable, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'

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
    <ExampleStack>
      <ExampleSection
        title="分頁列"
        description={<>左邊是筆數範圍，右邊是頁碼和每頁筆數選單。頁碼和前後箭頭都是 sm 的 Button，一般頁碼和箭頭用 text，目前頁用 secondary，各狀態的顏色見<StoryLink kind="Design System/Components/Button/設計規格" name="色彩對照表">Button 色彩對照表</StoryLink>。</>}
      >
        <Pagination total={240} defaultPage={5} showTotal pageSizeOptions={[10, 20, 50]} />
      </ExampleSection>

      <ExampleSection title="屬性與預設值">
        <DocTable>
          <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
          <tbody>
            {([
              ['total', 'number', '必填', '總筆數。0 筆時不顯示分頁列'],
              ['page / defaultPage', 'number', '1', '目前頁碼。資料刪到頁數變少、超出範圍時，顯示最近的一頁，傳入的值要自己改正'],
              ['pageSize / defaultPageSize', 'number', '20', '每頁筆數'],
              ['onPageChange', '(page: number) => void', '無', '換頁時呼叫。改每頁筆數也會呼叫，頁碼是 1'],
              ['onPageSizeChange', '(pageSize: number) => void', '無', '改每頁筆數時呼叫'],
              ['showTotal', 'boolean', 'false', '在左邊顯示筆數範圍'],
              ['pageSizeOptions', 'number[]', '不顯示', '每頁筆數選單的選項'],
              ['labels', '{ range, pageSizeOption }', '中文', <>只改這一列的兩段字時傳，兩個都是函式。整個產品換語言見<StoryLink kind="Design System/Components/Pagination/展示" name="換成其他語言">換成其他語言</StoryLink></>],
              ['prevAriaLabel / nextAriaLabel', 'string', '上一頁 / 下一頁', '螢幕閱讀器讀出的箭頭名稱'],
            ] as const).map(([prop, type, initial, note]) => (
              <tr key={prop}><Td mono>{prop}</Td><Td mono>{type}</Td><Td mono>{initial}</Td><Td>{note}</Td></tr>
            ))}
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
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
      <ExampleSection description={<>每頁 20 筆，翻頁時 Controls 的 <code>page</code> 會同步更新。把 <code>total</code> 改成 140，七頁全部列出。再改成 141，多出第八頁，中間就收成省略號。翻到首頁或末頁時，那一側的箭頭停用，焦點留在原處。再按目前頁也會呼叫 <code>onPageChange</code>，頁碼維持不變。</>}>
        <Pagination page={page} onPageChange={(next) => updateArgs({ page: next })} total={total} />
      </ExampleSection>
    )
  },
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>用 Tab 逐一聚焦按鈕，按 Enter 或空白鍵翻頁。到<StoryLink kind="Design System/Components/Pagination/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>就能照著按。</li>
      <li>導覽區預設名稱為「分頁」，可用 <code>aria-label</code> 區分同頁的多份清單。箭頭預設讀作「上一頁」和「下一頁」。</li>
      <li>目前頁標記 <code>aria-current="page"</code>。省略號設為 <code>aria-hidden</code>，無法點選。</li>
    </TutorialList>
  ),
}

export const NarrowLadder: Story = {
  name: '容器變窄時先收什麼',
  render: () => (
    <ExampleSection description="容器愈窄，先隱藏每頁筆數選單，再減少相鄰頁碼、隱藏筆數資訊，最後收起首尾頁碼。目前頁和翻頁箭頭始終可見，不用另外做窄版。">
      {/* 前兩格要比換階的寬度多出 30 px 以上:各台機器的字寬不同,留得剛好就會提早收掉一階。最寬那一格 = 完整形態,第二格 = 只收每頁筆數選單 */}
      {[640, 520, 450, 300, 200].map((w) => (
        <ExampleGroup key={w}>
          <ExampleCaption>容器 {w}px</ExampleCaption>
          {/* @layout-space-magic-ok: 量測框內距 8px(外寬 = 標示的容器寬,內距固定每一格的可用寬才可預期)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值;2026-12-23 隨範例搬進設計規格時複查) */}
          <WideFigure aria-label={`容器 ${w}px`}>
            <div style={{ width: w }} className="rounded-md border border-divider p-2">
              <Pagination total={240} defaultPage={5} showTotal pageSizeOptions={[10, 20, 50]} />
            </div>
          </WideFigure>
        </ExampleGroup>
      ))}
    </ExampleSection>
  ),
}
