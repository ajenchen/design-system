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
import { StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal Patterns/Horizontal Overflow',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: `
**@internal** — 水平 overflow 的 canonical primitives + helpers(fade mask / scroll arrow / menu trigger / \`useScrollEdges\`),給任何「一排水平 items 可能塞不下容器」的 DS 元件共用。

**Canonical 規則**:所有 overflow affordance 一律 \`<Button variant="text" size="sm" iconOnly>\`——overflow trigger 是「工具層」,不用 item 自身的視覺語言(chip 形狀 / tab 底線),不跟內容爭視覺重量。

end-user 不直接 import——由 Tabs(\`overflow\` prop)/ Chip(\`layout\` prop)/ FileViewer filmstrip 消費;本頁是 DS contributor 的組裝參照。
        `,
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
    <div className="relative w-[480px]">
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
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <FilmstripScrollDemo />
      <p className="max-w-[480px] text-caption text-fg-muted">
        簡報縮圖列(對標 FileViewer filmstrip)。fade mask 提示還有內容,arrow 一次捲 80% 容器寬;
        到達邊緣時該側 arrow 與 fade 自動消失。fade 延伸到 arrow 底下(Material 3 scrim 原理
        {/* @benchmark-unverified: 對齊 horizontal-overflow.spec.md 已顯式撤回之同句 marker */}),
        避免透明按鈕 icon 跟 item 文字視覺打架。
      </p>
    </div>
  ),
}

/** 典型 menu 模式組裝(抄 spec「典型 menu 模式組裝」):
 *  trigger 只提供按鈕,DropdownMenu 內容由 consumer 依資料結構自組
 *  (Tabs 用 DropdownMenuItem 單選 / Chip 用 DropdownMenuCheckboxItem 多選)。 */
const PROJECT_TABS = ['概覽', '活動', '檔案', '權限', '整合', '帳單']

export const MenuMode: Story = {
  name: '選單模式',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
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
      <p className="max-w-[480px] text-caption text-fg-muted">
        專案設定頁籤塞不下時的 ⌄ 導覽選單(對標 Tabs overflow=&quot;menu&quot;)。trigger 是
        forwardRef Button,Radix DropdownMenuTrigger asChild 接管 aria-expanded / data-state;
        aria-label 必填且帶語境,hover 會自動冒出同名 tooltip。此處 defaultOpen 讓選單內容
        直接可見(視覺快照覆蓋);正式 consumer 組裝見{' '}
        <StoryLink kind="Design System/Components/Tabs/展示" name="溢出處理 — 水平捲動">Tabs → 溢出處理 — 水平捲動</StoryLink>、
        <StoryLink kind="Design System/Components/Tabs/展示" name="溢出處理 — ⌄ 導覽選單">Tabs → 溢出處理 — ⌄ 導覽選單</StoryLink>。
      </p>
    </div>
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
  // @example-basis: packages/design-system/ds-canonical/rules/story-rules.md「示範 = 滑鼠使用者」段:「滑鼠移過 / 鍵盤聚焦、焦點鎖、焦點接力、play 裡明寫 `.focus()` 或 `userEvent.keyboard`」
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
