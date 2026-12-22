// @story-baseline: components/Tabs/tabs.stories.tsx#OverflowScroll + #OverflowMenu — scroll / menu 兩模式的正式 consumer 視覺基準;本頁組裝結構抄 horizontal-overflow.spec.md「典型 scroll 模式組裝」與「典型 menu 模式組裝」
//
// Internal Pattern 參照 story。本 module 是「樂高」utility primitives(非組裝好的 UI 元件):
// Tabs / ChipGroup / FileViewer filmstrip 等 consumer 自組 outer wrapper,
// overflow affordance(scroll arrows / menu trigger / fade mask)一律從這裡取用。
// 本頁給 DS contributor 看 primitive 的組裝方式與 canonical 規則。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor, within } from 'storybook/test'
import {
  useScrollEdges,
  useScrollByPage,
  buildFadeMask,
  ARROW_BUTTON_WIDTH_CSS,
  OverflowScrollArrow,
  OverflowMenuTriggerButton,
} from './horizontal-overflow'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal Patterns/Horizontal Overflow',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '一列放不下時，縮圖可左右捲動，分頁可用選單直接跳轉。這裡示範元件內部的組合方式，產品頁可直接使用 Tabs 或 Chip。',
      },
    },
  },
}

export default meta
type Story = StoryObj

/** 簡報頁面縮圖(對標 FileViewer filmstrip consumer 場景) */
const SLIDE_TITLES = [
  '封面', '議程', '年度目標回顧', 'Q2 營收摘要', '客戶成長曲線',
  '產品線更新', '競品分析', '人力規劃', '風險與對策', '下一步行動',
]

/** 典型 scroll 模式組裝(抄 spec「典型 scroll 模式組裝」):
 *  useScrollEdges 偵測邊緣 → buildFadeMask 算漸變 → OverflowScrollArrow 疊在容器兩端。 */
function FilmstripScrollDemo() {
  const { scrollRef, atStart, atEnd, canScroll } = useScrollEdges<HTMLDivElement>()
  const scrollByPage = useScrollByPage(scrollRef)
  const maskImage = buildFadeMask({
    canScroll,
    atStart,
    atEnd,
    reserveArrowWidth: ARROW_BUTTON_WIDTH_CSS,
  })

  return (
    <div className="relative w-[480px] max-w-full">
      <div
        ref={scrollRef}
        tabIndex={0}
        aria-label="簡報頁面縮圖"
        className="overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage, WebkitMaskImage: maskImage }}
      >
        {/* @layout-space-magic-ok: 膠片列上下 4px(給縮圖焦點框空間)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex w-fit gap-[var(--layout-space-tight)] py-1">
          {SLIDE_TITLES.map((title, i) => (
            <div
              key={title}
              // @layout-space-magic-ok: 投影片縮圖內距 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
              className="flex h-16 w-24 shrink-0 flex-col justify-between rounded-md border border-border bg-surface p-2"
            >
              <span className="truncate text-caption text-foreground">{title}</span>
              <span className="text-footnote text-fg-muted">第 {i + 1} 頁</span>
            </div>
          ))}
        </div>
      </div>
      {!atStart && canScroll && (
        <OverflowScrollArrow direction="left" onClick={() => scrollByPage('left')} />
      )}
      {!atEnd && canScroll && (
        <OverflowScrollArrow direction="right" onClick={() => scrollByPage('right')} />
      )}
    </div>
  )
}

export const ScrollMode: Story = {
  name: '捲動模式',
  render: () => (
    <ExampleGroup className="max-w-[480px]">
      <FilmstripScrollDemo />
      <ExampleCaption>
        淡出的邊緣表示還有縮圖。按箭頭捲動約八成寬度，到底後該側箭頭消失。
        看<StoryLink kind="Design System/Components/Tabs/展示" name="溢出處理 — 水平捲動">分頁捲動</StoryLink>。
      </ExampleCaption>
    </ExampleGroup>
  ),
}

/** 典型 menu 模式組裝(抄 spec「典型 menu 模式組裝」):
 *  trigger 只提供按鈕,DropdownMenu 內容由 consumer 依資料結構自組
 *  (Tabs 用 DropdownMenuItem 單選 / Chip 用 DropdownMenuCheckboxItem 多選)。 */
const PROJECT_TABS = ['概覽', '活動', '檔案', '權限', '整合', '帳單']

export const MenuMode: Story = {
  name: '選單模式',
  render: () => (
    <ExampleGroup className="max-w-[480px]">
      {/* 選單預設展開、往下長:說明放在觸發鈕上方才不被蓋住 */}
      <ExampleCaption>
        用選單一次查看所有分頁。要試著切換，請看<StoryLink kind="Design System/Components/Tabs/展示" name="溢出處理 — ⌄ 導覽選單">分頁導覽選單</StoryLink>。
      </ExampleCaption>
      <div>
        <DropdownMenu defaultOpen>
          <DropdownMenuTrigger asChild>
            <OverflowMenuTriggerButton aria-label={`頁籤選單(共 ${PROJECT_TABS.length} 個)`} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {PROJECT_TABS.map((tab) => (
              <DropdownMenuItem key={tab}>{tab}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </ExampleGroup>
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
  render: () => <FilmstripScrollDemo />,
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
