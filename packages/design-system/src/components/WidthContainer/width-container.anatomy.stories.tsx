// @anatomy-rationale:(依據 packages/design-system/src/components/WidthContainer/width-container.spec.md;2026-12-23 複查)
//   ColorMatrix N/A — WidthContainer 本身不畫任何東西(沒有底色、邊框),沒有 color token。
//   SizeMatrix N/A — 唯一的尺寸是使用端給的 maxWidth 數字,loose 跟密度走;不是元件檔位。
//   Inspector N/A — 能調的只有使用端給的 maxWidth;寬於 / 窄於上限與不設上限,在展示頁「切換區塊寬度」操作,不放兩份。
//   StateBehavior N/A — 非互動容器,沒有 hover / focus / active / disabled。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PANEL_WIDTH, Region, THRESHOLD_WIDTH } from './_region'
import { DocTable, DocText, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * WidthContainer 設計規格 —— 內容區裡「有最大寬的內容」那一層。
 * 規則與狀態疊加表只住 `width-container.spec.md`;本頁把公式畫出來,數字都是頁面上量到的(不是照公式填的)。
 */
const meta: Meta = {
  title: 'Design System/Components/WidthContainer/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── Overview ─────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="結構" description={<>內容寬度取 <code>maxWidth</code> 與內容區扣除兩側內距後的寬度兩者中較小的值。每側至少保留 <code>--layout-space-loose</code>，多出的空間左右平分。圖中虛線框是整個內容區，圖下的「可用」就是它的寬，還沒扣兩側內距；兩個欄位的寬就是內容寬度。</>}>
        <Region width="720px" maxWidth={480}>工作區設定</Region>
      </ExampleSection>
      <ExampleSection title="屬性速查">
        <DocTable>
          <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
          <tbody>
            <tr><Td mono>maxWidth</Td><Td mono>number</Td><Td>必填</Td><Td>內容寬度上限，單位為 px，不含兩側內距。</Td></tr>
            <tr><Td mono>其餘 div 屬性</Td><Td mono>HTMLAttributes</Td><Td mono>—</Td><Td>套用到容器。例如 <code>data-layout-body="fill"</code> 可交由版面決定上下內距。</Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// NOTE: 本元件無 ColorMatrix / SizeMatrix / StateBehavior —— rationale 見 width-container.spec.md「為何無 ColorMatrix / SizeMatrix / StateBehavior」。

// ── 寬窄對照(四種情況一次畫出來給瀏覽器檢查量;讀者在展示頁「切換區塊寬度」切換)──────────────

export const WidthStates: Story = {
  name: '寬窄對照',
  tags: ['test-only'],
  render: () => (
    <ExampleStack>
      <ExampleSection title="設定上限" description="表單最多寬 480px。容器更寬時，額外空間平均分到左右兩側。">
        <Region width="800px" maxWidth={480}>限制寬度</Region>
      </ExampleSection>
      <ExampleSection title="剛好等於門檻" description="容器寬等於上限加兩側內距時，表單仍是 480px，兩側只剩內距。">
        <Region width={THRESHOLD_WIDTH} maxWidth={480}>剛好門檻</Region>
      </ExampleSection>
      <ExampleSection title="窄於門檻" description="容器再窄，表單跟著縮，兩側內距不變。">
        <Region width={PANEL_WIDTH} maxWidth={480}>右側面板</Region>
      </ExampleSection>
      <ExampleSection title="填滿容器" description="移除 WidthContainer 後，表單用滿兩側內距之間的空間。">
        <Region width="800px" maxWidth={null}>由外層提供左右內距</Region>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ────────────────────────────────────────────────────────────
export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>容器不新增角色、地標或鍵盤停留點。需要為表單命名時，在 <code>form</code> 上使用 <code>aria-labelledby</code> 指向標題，或用 <code>aria-label</code> 提供名稱。</DocText>
    </ExampleSection>
  ),
}
