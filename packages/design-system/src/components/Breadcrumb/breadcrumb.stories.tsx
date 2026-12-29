// @story-history: hasInteractiveStates 由設計規格 ColorMatrix 涵蓋,尺寸對照見 SizeMatrix。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { demoNavigate } from '@/design-system/stories-helpers/scene/demo-actions'
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './breadcrumb'

const meta: Meta<typeof Breadcrumb> = {
  title: 'Design System/Components/Breadcrumb/展示',
  tags: ['autodocs'],
  component: Breadcrumb,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '在三層以上的頁面顯示所在位置，讓讀者直接回到任一上層。同層內容切換用 Tabs。' } },
  },
}
export default meta

type Story = StoryObj<typeof Breadcrumb>

export const Default: Story = {
  name: '預設',
  render: () => (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/" onClick={demoNavigate('首頁')}>首頁</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink href="/projects" onClick={demoNavigate('專案')}>專案</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>新增專案</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  ),
}

export const InteractiveEllipsis: Story = {
  name: '超過四層，中間收進 ⋯',
  parameters: {
    docs: {
      description: { story: '首頁和目前頁面一直看得到，中間各層收進 ⋯，點開可以選。用 `items` 傳整條路徑，要不要收由元件決定。連結是 router 的 Link 時加 `asChild`。' },
    },
  },
  render: () => (
    <Breadcrumb>
      <BreadcrumbList
        items={[
          { asChild: true, label: <a href="/" onClick={demoNavigate('首頁')}>首頁</a> },
          { asChild: true, label: <a href="/projects" onClick={demoNavigate('專案')}>專案</a> },
          { asChild: true, label: <a href="/projects/website" onClick={demoNavigate('官網改版')}>官網改版</a> },
          { asChild: true, label: <a href="/projects/website/campaigns" onClick={demoNavigate('行銷活動')}>行銷活動</a> },
          { label: '電子報設計' },
        ]}
      />
    </Breadcrumb>
  ),
}

export const LongNames: Story = {
  name: '名稱很長，放不下時截斷',
  parameters: {
    docs: {
      description: { story: '路徑維持一行。放不下時最上層先變窄，目前頁面最後才縮。滑過被截斷的字可看全文。' },
    },
  },
  render: () => (
    <div className="max-w-md">
      <Breadcrumb>
        <BreadcrumbList
          items={[
            { label: 'Global Platform Infrastructure Group', href: '#' },
            { label: 'Product Engineering Team', href: '#' },
            { label: 'Design System Component Refactor Sprint 23' },
          ]}
        />
      </Breadcrumb>
    </div>
  ),
}

// ── Router Link + 自動摺疊(2026-07-19 回歸防線)────────────────────────────
//
// @story-history: 專驗 auto-collapse 抽取器把 `<BreadcrumbLink asChild><router Link>` 中段項目
//   摺疊進 ⋯ dropdown 時,link 元素(含 to/href/onClick)整個保留、非退化成純文字 —— DA3 對抗稽核抓到的
//   邏輯 gap 回歸鎖。play() 開摺疊選單並斷言摺疊項目為可點 <a href>(role=menuitem 落在 anchor 上,
//   非外層 div = 無 nested-interactive)。此處以 `<a onClick prevent>` 模擬 React Router / Next Link。
//   2026-12-18 加:沒摺疊的 asChild 項(首頁)截斷層必須在消費者的 <a> 裡面、連結樣式合併到 <a> 上
//   (breadcrumb.spec.md「Truncate-on-overflow + tooltip canonical」;修前截斷層不存在,元素 child 不截斷);
//   摺疊進選單的 <a> 本身是 menuitem、點得到(修前點了不導航)。
export const IntegrateRouterLinkAutoCollapse: Story = {
  name: '整合 Router Link — 自動摺疊保留導航',
  tags: ['test-only'],
  parameters: {
    // 示範焦點是本則的主題(story-rules.md「示範時的焦點」):不放掉鍵盤斷言留下的焦點
    // @example-basis: packages/design-system/ds-canonical/rules/story-rules.md「示範時的焦點」
    demoFocus: 'keep',
    docs: {
      description: {
        story: '6 層路徑超過 maxItems(預設 4)自動摺疊中段;中段用 asChild 套 router Link。摺疊進 ⋯ 下拉後 link 必完整保留(SPA 導航不退化成整頁重載)。點 ⋯ 可見每個摺疊項目仍是可點連結。',
      },
    },
  },
  render: () => (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <a href="/" onClick={(e) => e.preventDefault()}>首頁</a>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <a href="/org" onClick={(e) => e.preventDefault()}>組織</a>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <a href="/org/team" onClick={(e) => e.preventDefault()}>產品團隊</a>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <a href="/org/team/members" onClick={(e) => e.preventDefault()}>成員管理</a>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <a href="/org/team/members/alice" onClick={(e) => e.preventDefault()}>Alice</a>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbPage>權限設定</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // asChild 項的 DOM 與一般連結相同:<a class="inline-flex …"><span class="truncate block">…</span></a>
    const home = canvasElement.querySelector('a[href="/"]')
    await expect(home, 'asChild 的首頁連結應存在').not.toBeNull()
    await expect(home?.classList.contains('inline-flex'), '連結樣式應合併到消費者的 <a> 上,不是截斷層').toBe(true)
    const homeLabel = home?.querySelector(':scope > span.truncate')
    await expect(homeLabel, '截斷層應在消費者的 <a> 裡面').not.toBeNull()
    await expect(homeLabel && getComputedStyle(homeLabel).display, '截斷層要是 block,text-overflow 才畫得出「…」').toBe('block')
    // 開摺疊選單(BreadcrumbEllipsis 預設 aria-label = 顯示折疊路徑)
    const ellipsis = await canvas.findByLabelText('顯示折疊路徑')
    await userEvent.click(ellipsis)
    // 核心回歸斷言:摺疊進 dropdown 的 router-link 必保留為可點 <a href="/org/team">(修前會被丟掉 → anchor 不存在)。dropdown portal 到 body。
    // 2026-12-18 起 DropdownMenuItem asChild 把選單項合併到 <a> 本身:<a> 就是 menuitem、點得到(修前 <a> 被包在
    //   role="presentation" 的列視覺裡、pointer-events none,滑鼠點不到、Enter 點的是外層 div → 不導航)。
    await waitFor(async () => {
      const link = document.querySelector('a[href="/org/team"]')
      await expect(link, '摺疊的 router-link「產品團隊」應保留為可點 <a href="/org/team">(修前退化成純文字)').not.toBeNull()
      await expect(link?.textContent).toContain('產品團隊')
      await expect(link?.getAttribute('role'), '選單項應合併到消費者的 <a> 上(<a> 本身是 menuitem)').toBe('menuitem')
      await expect(link && getComputedStyle(link).pointerEvents, '<a> 要點得到(不可繼承列視覺的 pointer-events: none)').not.toBe('none')
    })
    // 收尾關摺疊選單:Radix DropdownMenu(modal)開著時對背景 nav 上 aria-hidden,背景麵包屑連結
    // 仍 focusable → axe aria-hidden-focus。斷言已驗完,按 Escape 還原(選單開只為跑斷言,關掉無損展示)。
    await userEvent.keyboard('{Escape}')
  },
}
