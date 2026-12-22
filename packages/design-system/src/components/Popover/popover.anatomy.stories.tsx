import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverBody } from './popover'
import { EDITABLE_TITLE_HEADER_SLOT } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { Button } from '@/design-system/components/Button/button'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { StatusFilterPopover } from '@/design-system/stories-helpers/scene/status-filter-popover'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Popover/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 元件總覽與元件檢閱器的浮層 = 範例共用的「依狀態篩選」(stories-helpers/scene/status-filter-popover.tsx;展示 / 設計原則同一份,不另抄)。
// 2026-11-29 前這裡自己一份「依類型篩選」(選項其實是狀態),總覽沒傳 align → 預設置中:觸發鈕左緣 16、寬 90,浮層 288 置中後被視窗左緣推回 8,
// 左緣對不齊觸發鈕(user:「為何這個popover與觸發點的左側看起來沒有對齊」)。共用那份預設 align="start"(elevation.spec.md「擺放」第 2 條:觸發點在左 → start)。
export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>觸發點與面板</H3>
        <Desc>按鈕決定面板的位置。標題列提供名稱與關閉按鈕，中間放選項，底部放「清除」與「套用」。</Desc>
        <div className="flex items-center gap-4">
          <StatusFilterPopover />
        </div>
      </div>

      <div>
        <H3>Props 速查</H3>
        <Desc>Popover / PopoverTrigger / PopoverContent 沿用 Radix Popover 的同名 prop（定位 / 開關 / modal 等 props 與 Radix 一致），並接上設計系統 token。唯一例外:PopoverContent 覆寫兩處 a11y 行為(<code>onOpenAutoFocus</code> 讓開啟焦點落 body 首個互動元素、自動接線 <code>aria-labelledby</code>),故行為非全等 Radix，詳「A11y 預設」段。Props 依宣告元件分開寫——定位類(align / side / sideOffset / collisionPadding)寫在 {'<PopoverContent>'} 上,開關 / modal 類(open / onOpenChange / defaultOpen / modal)寫在最外層 {'<Popover>'}(Root)上,× 的讀屏名稱(closeAriaLabel)寫在 {'<PopoverHeader>'} 上;寫錯元件不會生效(見「所屬元件」欄)。完整 API 見 <a href="https://www.radix-ui.com/primitives/docs/components/popover" className="text-primary underline hover:text-primary-hover" target="_blank" rel="noreferrer">Radix Popover 官方文件</a>。</Desc>
        <ScrollArea>
          {/* @anatomy-exempt-next: Props 速查表為純文件對照(prop/type/default),非元件資料展示;DataTable 過重 */}
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>所屬元件</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>align</Td><Td mono>PopoverContent</Td><Td mono>'start' | 'center' | 'end'</Td><Td mono>'center'</Td><Td>相對觸發點的對齊</Td></tr>
              <tr><Td mono>side</Td><Td mono>PopoverContent</Td><Td mono>'top' | 'right' | 'bottom' | 'left'</Td><Td mono>'bottom'</Td><Td>面板優先顯示的方向</Td></tr>
              <tr><Td mono>sideOffset</Td><Td mono>PopoverContent</Td><Td mono>number</Td><Td mono>8</Td><Td>距觸發點的間隔（px）</Td></tr>
              <tr><Td mono>collisionPadding</Td><Td mono>PopoverContent</Td><Td mono>number</Td><Td mono>8</Td><Td>與視窗邊緣的最小間距（px）</Td></tr>
              <tr><Td mono>open / onOpenChange</Td><Td mono>Popover(Root)</Td><Td mono>{'boolean / (o) => void'}</Td><Td mono>—</Td><Td>受控的開關狀態與變更回呼</Td></tr>
              <tr><Td mono>defaultOpen</Td><Td mono>Popover(Root)</Td><Td mono>boolean</Td><Td mono>false</Td><Td>非受控時的初始開啟狀態</Td></tr>
              <tr><Td mono>modal</Td><Td mono>Popover(Root)</Td><Td mono>boolean</Td><Td mono>false</Td><Td><code>true</code> 時鎖定背景捲動與互動，焦點留在面板內</Td></tr>
              <tr><Td mono>closeAriaLabel</Td><Td mono>PopoverHeader</Td><Td mono>string</Td><Td mono>「關閉」</Td><Td>右上 × 的讀屏名稱。沒傳時先看 <code>I18nProvider</code> 的 <code>popover.close</code>,再沒有才念「關閉」</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

// ── Inspector ─────────────────────────────────────────────────────────────

interface InspectorArgs {
  side: 'top' | 'right' | 'bottom' | 'left'
  align: 'start' | 'center' | 'end'
  sideOffset: number
  width: 288 | 320 | 384
  showHeader: boolean
  showFooter: boolean
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story:
          '用 Controls 調整方向、對齊與間距。觸發鈕靠左時選 start，置中選 center，靠右選 end。',
      },
    },
  },
  args: {
    side: 'bottom',
    align: 'center',
    sideOffset: 8,
    width: 288,
    showHeader: true,
    showFooter: true,
  },
  argTypes: {
    side: {
      control: 'radio',
      options: ['top', 'right', 'bottom', 'left'],
      description: '面板優先顯示的方向，空間不足時自動調整',
    },
    align: {
      control: 'radio',
      options: ['start', 'center', 'end'],
      description: '相對觸發點的對齊',
    },
    sideOffset: {
      control: { type: 'range', min: 0, max: 24, step: 2 },
      description: '面板與觸發點的間距（px）',
    },
    width: {
      control: 'radio',
      options: [288, 320, 384],
      description: '面板寬度（px），預設 18rem（288px）',
    },
    showHeader: { control: 'boolean', description: '顯示標題列和關閉按鈕。隱藏時改用 aria-label' },
    showFooter: { control: 'boolean', description: '顯示底部操作列' },
  },
  render: (args) => {
    const { side, align, sideOffset, width, showHeader, showFooter } = args as InspectorArgs
    return (
      <div className="flex items-center justify-center py-20">
        <StatusFilterPopover defaultOpen side={side} align={align} sideOffset={sideOffset} width={width} showHeader={showHeader} showFooter={showFooter} />
      </div>
    )
  },
}

// 「定位(方向 × 對齊)」12 格矩陣 2026-11-29 併入「元件檢閱器」:12 顆一樣的「依狀態篩選」都是關著的、點了才看得到,
// 與檢閱器切 side / align 教的是同一件事(story-rules.md「範例最高準則」);撞牆翻轉的說明移到檢閱器的說明。

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>面板外觀</H3>
        <Desc>Popover 和 Dialog 共用背景、邊框、圓角與陰影。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>層</Th><Th>Token</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td>背景</Td><Td><TokenCell token="--surface-raised" display="bg-surface-raised" /></Td><Td>浮層背景(比 surface 高一階)</Td></tr>
              <tr><Td>邊框</Td><Td><TokenCell token="--border" display="border-border" /></Td><Td>標準邊框</Td></tr>
              <tr><Td>文字</Td><Td><TokenCell token="--foreground" display="text-foreground" /></Td><Td>主要文字色</Td></tr>
              <tr><Td>次要文字</Td><Td><TokenCell token="--fg-secondary" display="text-fg-secondary" /></Td><Td>說明 / 次要資訊</Td></tr>
              <tr><Td>圓角</Td><Td mono>rounded-lg(8px)</Td><Td>與 Dialog 同圓角</Td></tr>
              <tr><Td>陰影</Td><Td mono>--elevation-200</Td><Td>參見 <StoryLink kind="Design System/Tokens/Elevation" name="總覽">Elevation 總覽</StoryLink></Td></tr>
              <tr><Td>Layout-space</Td><Td mono>data-layout-space="md"</Td><Td>版面間距固定，控制項大小跟隨觸發點所在區域</Td></tr>
              <tr><Td>標題列與底部列內距</Td><Td mono>px-[loose] py-[tight]</Td><Td>中間區域另依內容調整內距</Td></tr>
              <tr><Td>Portal z-index</Td><Td mono>z-50</Td><Td>Radix Portal 統一層級,避開一般頁面內容</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>寬度(PopoverContent width)</H3>
        {/* 2026-11-29 前這裡另放兩顆內容不同的篩選浮層(勾選群組自組、className="w-96" 改寬)示範寬度,與檢閱器的 width 切換重複 → 改成對照表;
            值與用途照 popover.spec.md「邊界案例」寬度(width)那一條 */}
        <Desc>寬度走 <code>PopoverContent</code> 的 <code>width</code>(不用 className 改寬)。實際寬度在「元件檢閱器」切 <code>width</code> 看(288 / 320 / 384)。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>width</Th><Th>寬度</Th><Th>用在</Th></tr></thead>
            <tbody>
              <tr><Td mono>未指定</Td><Td mono>18rem(288px)</Td><Td>簡短的篩選 / 設定面板</Td></tr>
              <tr><Td mono>數字(例 384)</Td><Td mono>固定像素寬，左右各保留 1rem</Td><Td>長選項或多欄條件</Td></tr>
              <tr><Td mono>{"'hug'"}</Td><Td mono>跟內容</Td><Td>由排序、進階篩選等內容決定寬度</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>觸發點與視窗邊緣</H3>
        <Desc>預設與觸發點相距 8px（<code>sideOffset</code>）。空間不足時自動換邊或移位，與視窗邊緣保持至少 8px（<code>collisionPadding</code>）。</Desc>
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3 paragraph>開啟與關閉</H3>
        <Desc>點擊觸發點後，面板從對應方向滑入，搭配 <code>fade-in</code> 和 <code>zoom-in-95</code>。關閉時只淡出與縮小。</Desc>
        <ul className="text-caption text-fg-muted list-disc pl-5 space-y-1">
          <li>按 Esc 或按右上角的關閉按鈕收起面板。</li>
          <li>預設仍可捲動背景。點到外部或焦點移出面板時，面板自動收起。</li>
          <li>啟用 <code>modal</code> 時，背景無法操作，焦點鎖在面板內。</li>
        </ul>
      </div>
      <div>
        <H3>停用、載入與錯誤</H3>
        <Desc>停用操作時設定觸發按鈕的 <code>disabled</code>。載入中、沒有結果及錯誤訊息則放在 <code>PopoverContent</code> 裡。</Desc>
      </div>
    </div>
  ),
}

// ── 可編輯標題的標題列 ─────────────────────────────────────────────────────
// 規則住 patterns/overlay-surface/overlay-chrome-sizing.spec.md「可編輯標題的標題列」;× 讀屏名稱的取值順序住 popover.spec.md「A11y 預設」。
// 看板卡片的任務預覽:標題可以就地改(InlineEdit sm),所以沒有 PopoverTitle 可以自動接浮層名字 → PopoverContent 自己傳 aria-label = 標題本身。
// probe = 只給下方 test-only 量測用:兩個浮層同時開著(不搶焦點、點另一個不關),其餘與展示這則相同。
function TaskQuickViewPopover({ defaultOpen = false, probeCase, closeAriaLabel }: { defaultOpen?: boolean; probeCase?: 'md' | 'lg'; closeAriaLabel?: string }) {
  const [title, setTitle] = useState('結帳頁信用卡分期金額顯示錯誤')
  const keepBothOpen = probeCase ? { 'data-probe-case': probeCase, onOpenAutoFocus: (e: Event) => e.preventDefault(), onInteractOutside: (e: Event) => e.preventDefault() } : null
  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <Button variant="tertiary">WM-142 任務預覽</Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={title} {...keepBothOpen}>
        <PopoverHeader className={EDITABLE_TITLE_HEADER_SLOT} closeAriaLabel={closeAriaLabel}>
          {/* 清空後提交 = 維持原標題(任務一定要有標題) */}
          <InlineEdit as="h2" size="sm" readClassName="font-medium" label="任務標題" value={title} onCommit={(next) => { if (next.trim() !== '') setTitle(next) }} />
        </PopoverHeader>
        <PopoverBody>
          <p className="text-fg-secondary">指派給陳大明 · 11月28日到期</p>
        </PopoverBody>
      </PopoverContent>
    </Popover>
  )
}

export const EditableTitleHeader: Story = {
  name: '可編輯標題的標題列',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>標題可以就地修改時</H3>
        <Desc>用 <code>InlineEdit</code>（sm、font-medium）取代標題，並在 <code>PopoverHeader</code> 套用 <code>EDITABLE_TITLE_HEADER_SLOT</code>，讓關閉按鈕對齊欄位且不與編輯區重疊。把標題傳給面板的 <code>aria-label</code>。</Desc>
        <TaskQuickViewPopover />
      </div>
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <H3>焦點順序</H3>
      <ul className="list-disc pl-5">
        <li>開啟時先聚焦內文第一個可操作項目，略過右上角的關閉按鈕。內文沒有可操作項目時，改找底部按鈕，再退回面板本身。</li>
        <li>Tab 與 Shift+Tab 在面板內循環，不論是否啟用 <code>modal</code>。選單類浮層則會在 Tab 時收起。</li>
        <li>按 Esc 關閉並立即把焦點還給觸發點。沒有 PopoverTrigger 時，還給開啟面板的元素。點擊外部關閉時不搶回焦點。</li>
        <li>觸發點有 <code>aria-expanded</code> 與 <code>aria-controls</code>。面板的角色是 <code>dialog</code>，預設透過 <code>aria-labelledby</code> 讀取 PopoverTitle。自訂名稱優先，無標題時請提供 <code>aria-label</code>。</li>
        <li>關閉按鈕先讀 <code>closeAriaLabel</code>，再取 <code>I18nProvider</code> 的 <code>popover.close</code>，預設念「關閉」。</li>
      </ul>
    </div>
  ),
}

// ── 可編輯標題的標題列(量測;test-only)──────────────────────────────────────
// 這則的 play 就是閘:story-demo-focus(ci.yml `npm run test:story-demo-focus`)逐支載入 story 並跑 play,斷言不成立 → 該 story 渲染失敗 → 紅。
// 量的是 getBoundingClientRect / elementFromPoint 的數字(M32),不讀 class。標準密度與寬鬆密度(觸發點放在 data-density="lg" 那一區;
// Popover 的控件大小跟觸發點,tokens/density/density.spec.md「浮層跟觸發點」)各開一個,兩個同時開著。
//   (1) × 的讀屏名稱:標準密度那個傳 closeAriaLabel →「關閉任務預覽」;寬鬆密度那個不傳 → 預設「關閉」(預設不變)。
//   (2) × 佔位 = 一列 sm 欄位高:× 中線離標題列內容區上緣 = --field-height-sm / 2(容許 0.5)。拿掉 slot 時差 −3.5(一般)/ −5.5(大)。
//   (3) 標題欄尾端讓位:InlineEdit 外框右緣到 × 左緣 = 標題列的 gap;× 左緣內 1px 點到的是 ×。不讓位時 InlineEdit 蓋進 × 4px、那一點是隱形編輯鈕。
//   (4) 靜止:InlineEdit 外框(含 1px 透明邊框)= --field-height-sm、標題列內容高 = 上下 tight + --field-height-sm(一般 52 / 大 56)、
//       × 中線 = 標題外框中線(容許 0.5)。InlineEdit 靜止外框多算上下 1px 邊框時(2026-11-25 前):外框 30 / 34、標題列 54 / 58、差 −1.0。
//   (5) 編輯中:標題列內容高同 (4)(兩態同高,overlay-chrome-sizing.spec.md「可編輯標題的標題列」),× 中線 = 輸入框那一列的中線(容許 0.5)。
const PROBE_CASES = [
  { probeCase: 'md', closeName: '關閉任務預覽' },
  { probeCase: 'lg', closeName: '關閉' },
] as const

/** 量一個 CSS 長度在這個節點那一區的實際 px(跟著密度):放一個高 = 該長度的隱形 div,量完移除 */
function measureLength(host: HTMLElement, length: string): number {
  const probe = document.createElement('div')
  probe.style.cssText = `position:absolute;visibility:hidden;width:0;height:${length}`
  host.appendChild(probe)
  const px = probe.getBoundingClientRect().height
  probe.remove()
  return px
}

function assertNear(actual: number, expected: number, tolerance: number, label: string) {
  if (!(Math.abs(actual - expected) <= tolerance)) throw new Error(`${label}:量到 ${actual.toFixed(2)},應 ${expected.toFixed(2)}(容許 ±${tolerance})`)
}

function headerGeometry(header: HTMLElement) {
  const style = getComputedStyle(header)
  const dismiss = header.querySelector<HTMLElement>('[data-dismiss]')
  const row = header.querySelector<HTMLElement>('[data-editing]')
  if (!dismiss || !row) throw new Error('標題列裡找不到 × 或 InlineEdit')
  const xRect = dismiss.getBoundingClientRect()
  return {
    style,
    dismiss,
    xRect,
    xMid: xRect.top + xRect.height / 2,
    contentTop: header.getBoundingClientRect().top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop),
    rowRect: row.getBoundingClientRect(),
  }
}

export const EditableTitleHeaderProbe: Story = {
  name: '可編輯標題的標題列(量測)',
  tags: ['test-only'],
  render: () => (
    <div className="grid grid-cols-2 w-[720px]">
      <div><TaskQuickViewPopover defaultOpen probeCase="md" closeAriaLabel="關閉任務預覽" /></div>
      <div data-density="lg"><TaskQuickViewPopover defaultOpen probeCase="lg" /></div>
    </div>
  ),
  play: async () => {
    for (const { probeCase, closeName } of PROBE_CASES) {
      // 等那個浮層本身:出現、定位進畫面、開啟動畫跑完(zoom-in-95 期間量到的是縮放中的數字)—— 不用固定睡眠
      const content = await waitFor(() => {
        const el = document.querySelector<HTMLElement>(`[role="dialog"][data-probe-case="${probeCase}"]`)
        if (!el) throw new Error(`${probeCase}:浮層還沒出現`)
        const rect = el.getBoundingClientRect()
        if (rect.top < 0 || rect.bottom > window.innerHeight) throw new Error(`${probeCase}:浮層還沒定位進畫面`)
        if (el.getAnimations({ subtree: true }).some((a) => a.playState === 'running')) throw new Error(`${probeCase}:開啟動畫還在跑`)
        return el
      }, { timeout: 5000 })
      const header = content.querySelector<HTMLElement>('[data-slot="surface-header"]')
      if (!header) throw new Error(`${probeCase}:找不到標題列`)
      const fieldHeight = measureLength(header, 'var(--field-height-sm)')
      const headerHeight = 2 * measureLength(header, 'var(--layout-space-tight)') + fieldHeight
      const view = headerGeometry(header)

      // (1) × 的讀屏名稱
      await expect(within(content).getByRole('button', { name: closeName })).toBe(view.dismiss)
      // (2) × 佔位 = 一列 sm 欄位高
      assertNear(view.xMid - view.contentTop, fieldHeight / 2, 0.5, `${probeCase}:× 中線離標題列內容區上緣`)
      // (3) 標題欄尾端讓位
      assertNear(view.xRect.left - view.rowRect.right, parseFloat(view.style.columnGap), 0.5, `${probeCase}:標題外框右緣 → × 左緣`)
      const hit = document.elementFromPoint(view.xRect.left + 1, view.xMid)
      if (!hit || !view.dismiss.contains(hit)) throw new Error(`${probeCase}:× 左緣內 1px 點到的是 ${hit ? `<${hit.tagName.toLowerCase()} aria-label="${hit.getAttribute('aria-label') ?? ''}">` : '空'},不是 ×`)
      // (4) 靜止:標題外框 = 一列 sm 欄位高,標題列 = 上下 tight + 一列 sm 欄位高,× 對準標題外框
      assertNear(view.rowRect.height, fieldHeight, 0.5, `${probeCase}:靜止標題外框高`)
      assertNear(header.clientHeight, headerHeight, 0.5, `${probeCase}:靜止標題列內容高`)
      assertNear(view.xMid, view.rowRect.top + view.rowRect.height / 2, 0.5, `${probeCase}:靜止 × 中線 − 標題外框中線`)

      // (5) 編輯中:標題列 = 上下 tight + 一列 sm 欄位高(與靜止同高),× 對準輸入框那一列
      await userEvent.click(within(header).getByRole('button', { name: '編輯 任務標題' }))
      await waitFor(() => { if (!header.querySelector('[data-editing="true"] input')) throw new Error(`${probeCase}:沒有進入編輯`) })
      const edit = headerGeometry(header)
      assertNear(header.clientHeight, headerHeight, 0.5, `${probeCase}:編輯中標題列內容高`)
      assertNear(edit.xMid, edit.rowRect.top + edit.rowRect.height / 2, 0.5, `${probeCase}:編輯中 × 中線 − 輸入框中線`)
      // 點內文收回 view(InlineEdit 點外面 = 提交;標題沒改,不會呼叫 onCommit)
      await userEvent.click(within(content).getByText('指派給陳大明 · 11月28日到期'))
      await waitFor(() => { if (!header.querySelector('[data-editing="false"]')) throw new Error(`${probeCase}:沒有回到 view`) })
    }
  },
}
