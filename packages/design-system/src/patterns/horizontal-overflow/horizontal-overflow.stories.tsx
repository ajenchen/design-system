// @story-baseline: components/Chip/chip.principles.stories.tsx#LayoutRule — 本頁直接放 ChipGroup 的捲動模式;選單模式的畫面看 Chip 與 Tabs
//
// Internal Pattern 參照 story。這個 module 只有零件(偵測邊緣、淡出、箭頭、選單鈕),自己沒有畫面;
// 用捲動模式的真元件是 Tabs、ChipGroup、FileViewer 縮圖列,所以範例放真元件,不另外手畫一排卡片。組法看 horizontal-overflow.spec.md「典型 scroll 模式組裝」。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor, within } from 'storybook/test'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
import { ExampleSection, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal Patterns/Horizontal Overflow',
  parameters: {
    layout: 'padded',
  },
}

export default meta
type Story = StoryObj

const CASE_TYPES = ['帳號登入', '付款失敗', '退款申請', '物流延遲', '商品瑕疵', '發票開立', '訂單修改', '會員權益', '系統錯誤', '合作洽詢']

/** 客服案件清單上方的篩選列:高度固定只能排一行,放不下就捲動 */
function CaseTypeFilter() {
  return (
    <div className="max-w-[480px]">
      <ChipGroup type="multiple" layout="scroll" aria-label="問題類型">
        {CASE_TYPES.map((label) => <Chip key={label} value={label}>{label}</Chip>)}
      </ChipGroup>
    </div>
  )
}

export const ScrollMode: Story = {
  name: '捲動模式',
  render: () => (
    <ExampleSection
      description={<>客服案件依問題類型篩選，一列放不下。淡出的邊緣表示那一側還有選項。按箭頭捲動約八成寬度，到底後該側箭頭消失。要讓人直接跳到某一項，改放 <code>OverflowMenuTriggerButton</code> 開選單，兩種做法看 <StoryLink kind="Design System/Components/Tabs/展示" name="放不下時用選單或捲動">Tabs 的對照</StoryLink>。產品頁直接用 Tabs 或 Chip，不必自己組。</>}
    >
      <CaseTypeFilter />
    </ExampleSection>
  ),
}

/**
 * 到底時焦點交給另一側箭頭(2026-09-29 待辦總帳 OE26):箭頭是條件渲染,鍵盤使用者按到底的那一下焦點正停在它上面,
 * 卸載會讓焦點掉到 body。test-only:以 play 當閘(story-demo-focus 閘載入每支 story 並跑 play,斷言不成立就紅);
 * 對照組 = 先驗證焦點真的在右箭頭上、右箭頭真的卸載了,再驗證焦點落在左箭頭。
 */
export const ArrowUnmountHandsOffFocus: Story = {
  name: '到底時焦點交給另一側箭頭',
  tags: ['test-only'],
  // @example-basis: packages/design-system/ds-canonical/rules/story-rules.md「示範時的焦點」段:「滑鼠移過 / 鍵盤聚焦、焦點鎖、焦點接力、play 裡明寫 `.focus()` 或 `userEvent.keyboard`」
  parameters: { demoFocus: 'keep' },
  render: () => <CaseTypeFilter />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // 容器的標記由 useScrollEdges 的 effect 在掛載後才寫上;慢的 runner 上 play 可能先於 passive effect 跑到,
    // 所以等元素本身出現(M32:等那個元素,不用固定睡眠),不拿「第一次查不到」當產品裁決(2026-09-29 CI 首跑抓到)。
    const scroller = await waitFor(() => {
      const el = canvasElement.querySelector<HTMLElement>('[data-overflow-scroller]')
      if (!el) throw new Error('捲動容器尚未被 useScrollEdges 標上 data-overflow-scroller')
      return el
    })
    const right = await canvas.findByRole('button', { name: '向右捲動' })
    right.focus()
    await expect(document.activeElement).toBe(right)
    // 一步捲到底(不走 smooth 動畫,免得時序決定結果)
    scroller.scrollTo({ left: scroller.scrollWidth, behavior: 'instant' as ScrollBehavior })
    await waitFor(() => expect(canvas.queryByRole('button', { name: '向右捲動' })).toBeNull())
    const left = canvas.getByRole('button', { name: '向左捲動' })
    await expect(document.activeElement).toBe(left)
    // 兩側都不在(內容不再溢出)→ 焦點交給捲動容器本身
    scroller.scrollTo({ left: 0, behavior: 'instant' as ScrollBehavior })
    await waitFor(() => expect(canvas.queryByRole('button', { name: '向左捲動' })).toBeNull())
    await expect(document.activeElement).toBe(canvas.getByRole('button', { name: '向右捲動' }))
  },
}
