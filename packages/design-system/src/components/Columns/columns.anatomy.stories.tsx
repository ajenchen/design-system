// @anatomy-rationale:(依據 columns.spec.md)
//   ColorMatrix N/A — Columns 本身不畫任何東西(沒有底色、邊框),沒有 color token。
//   SizeMatrix N/A — 每塊下限 240 與間距 loose 是 DS 的值,不是元件檔位;loose 跟密度走。
//   Inspector N/A — 沒有能調的屬性;剛好門檻、少 1px、比單欄下限還窄,在展示頁「切換容器寬度」操作,不放兩份。
//   StateBehavior N/A — 非互動容器,沒有 hover / focus / active / disabled。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Region, THRESHOLD_WIDTH } from './_region'
import { CONTENT_BLOCK_WIDTH_MIN as MIN } from '@/design-system/lib/content-block-width'
import { DocTable, DocText, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * Columns 設計規格 —— 左右兩塊內容並排、放不下就改上下排。
 * 規則與狀態疊加表只住 `columns.spec.md`;本頁的數字都是頁面上量到的(不是照公式填的)。
 */
const meta: Meta = {
  title: 'Design System/Components/Columns/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── Overview ─────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="結構"
        description={<>並排時每欄至少 {MIN}px，中間留 <code>--layout-space-loose</code>。並排時兩組等高，矮的會被撐高，不想撐高的那一組加 <code>self-start</code>。空間不足時，每組各占一行，垂直間距與原本的欄距相同。</>}
      >
        <Region width="720px">通知設定</Region>
      </ExampleSection>
      <ExampleSection title="屬性速查">
        <DocTable>
          <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
          <tbody>
            <tr><Td mono>children</Td><Td mono>ReactNode</Td><Td mono>—</Td><Td>兩個子元素依序從左到右或從上到下排列。只顯示一組時會占滿整行。</Td></tr>
            <tr><Td mono>其餘 div 屬性</Td><Td mono>HTMLAttributes</Td><Td mono>—</Td><Td>套用到外層容器，例如 <code>aria-label</code></Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// NOTE: 本元件無 ColorMatrix / SizeMatrix / StateBehavior —— rationale 見 columns.spec.md「為何無 ColorMatrix / SizeMatrix / StateBehavior」。

// ── 寬窄對照(元件特有;spec「七個情境」與「狀態疊加」)───────────────────────────

// 只供量測(視覺標準圖):讀者在展示頁「切換容器寬度」切換
export const WidthStates: Story = {
  name: '寬窄對照',
  tags: ['test-only'],
  render: () => (
    <ExampleStack>
      <ExampleSection title="剛好放得下兩欄" description="並排門檻等於兩欄最小寬度加上欄距。標準密度為 496px，寬鬆密度為 504px。">
        <Region width={THRESHOLD_WIDTH}>每欄 {MIN}px</Region>
      </ExampleSection>
      <ExampleSection title="容器比單欄下限還窄" description="換成單欄後，每組可以繼續縮小，無須水平捲動。">
        <Region width="200px">窄面板</Region>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ────────────────────────────────────────────────────────────
export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>容器不新增角色或鍵盤停留點。螢幕閱讀器與 Tab 鍵依原始碼順序移動，並排時從左到右，換行後從上到下。</DocText>
    </ExampleSection>
  ),
}
