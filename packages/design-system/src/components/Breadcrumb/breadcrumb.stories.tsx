// @story-history: Breadcrumb 是純結構導覽元件,disabled/states 由 BreadcrumbLink 內部 :focus-visible / :hover / :active 處理(spec.md 互動狀態段已 cover),無 element-level disabled mode(spec.md 互動狀態 > Disabled 段「通常 breadcrumb link 不會 disabled」)。互動行為示範由 InteractiveEllipsis story + anatomy StateBehavior 完整覆蓋。AllSizes retired per F migration 2026-05-15(anatomy auto-compile SizeMatrix owns size showcase)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { House } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
} from './breadcrumb'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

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

// ── Default ──────────────────────────────────────────────────────────────────

export const Default: Story = {
  name: '預設',
  render: () => (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/">首頁</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink href="/projects">專案</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>新增專案</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  ),
}

// ── Interactive ellipsis (折疊路徑 → DropdownMenu) ─────────────────────────

export const InteractiveEllipsis: Story = {
  name: '可互動省略',
  parameters: {
    docs: {
      description: {
        story: '按省略按鈕，從選單找出收起的上層頁面。',
      },
    },
  },
  render: () => (
    <>
      {/* 內部實作(對 consumer 不可見):BreadcrumbEllipsis 永遠 render 原生 button 元素 + DropdownMenuTrigger
          asChild 注入 dropdown 行為;hover 走 neutral(fg-muted → fg-secondary + neutral hover bg,消費
          ItemInlineActionButton),刻意與 BreadcrumbLink 的 primary-hover 語言區隔。
          畫布只放範例,說明在 docs.description(稽核 L110:展示層畫布只留真實範例)。 */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">首頁</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <BreadcrumbEllipsis />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem asChild>
                  <a href="/org" onClick={(e) => e.preventDefault()}>組織</a>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href="/org/team" onClick={(e) => e.preventDefault()}>產品團隊</a>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href="/org/team/members" onClick={(e) => e.preventDefault()}>成員管理</a>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href="/org/team/members/alice">Alice</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>權限設定</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </>
  ),
}

// @story-history: AllSizes retired per F migration 2026-05-15 — anatomy.stories.tsx SizeMatrix auto-compile owns size showcase。
// ── Declarative items + auto-collapse(Phase B,2026-05-10)──────────────────
//
// @story-history: 此 story 展示 Phase B declarative `items` API + auto-collapse
// (maxItems=4)+ flex-shrink hierarchy + truncate-on-overflow + tooltip canonical(per
// `tooltip.principles.stories.tsx#NeedsTooltipRule`)。Disabled / States 仍由 BreadcrumbLink 內部 :hover /
// :focus-visible / :active 處理(spec.md 互動狀態 > Disabled 段,無 element-level disabled)。

const newsletterPath = [
  { label: '首頁', href: '/' },
  { label: '專案', href: '/projects' },
  { label: 'Q1', href: '/projects/q1' },
  { label: '行銷活動', href: '/projects/q1/marketing' },
  { label: '電子報設計' },
]

export const DeclarativeAutoCollapse: Story = {
  name: '宣告式 API + 自動收合',
  parameters: {
    docs: {
      description: {
        story:
          '路徑超過四層時會自動收起中段。縮窄視窗，查看層級不多但名稱較長時，哪些文字會先截短。',
      },
    },
  },
  render: () => (
    <ExampleStack className="max-w-2xl">
      <ExampleSection title="保留首頁與目前頁面">
        <Breadcrumb>
          <BreadcrumbList items={newsletterPath} />
        </Breadcrumb>
      </ExampleSection>

      <ExampleSection title="多保留一層，顯示目前頁面的上層">
        <Breadcrumb>
          <BreadcrumbList items={newsletterPath} itemsAfterCollapse={2} />
        </Breadcrumb>
      </ExampleSection>

      {/* @story-history: 2026-05-14 per user 拍板「拿掉 fixed 320px 讓 resize window 測 RWD」— 不釘寬,縮放視窗即可觀察;
          原本外圍的虛線框是測試容器,不是產品畫面,拿掉(稽核 L110)。Breadcrumb 是純結構導覽,disabled/states 由 BreadcrumbLink
          :focus-visible/:hover/:active 處理(spec.md 互動狀態 > Disabled 段),trait check 沿用 file header rationale */}
      <ExampleSection title="名稱放不下時，移到截短的文字上查看全名">
        <Breadcrumb>
          <BreadcrumbList
            items={[
              { label: 'Global Platform Infrastructure Group', href: '/org' },
              { label: 'Product Engineering Team', href: '/team' },
              { label: 'Design System Component Refactor Sprint 23' },
            ]}
          />
        </Breadcrumb>
      </ExampleSection>
    </ExampleStack>
  ),
}

// @story-history: Deep(5 層)+ TwoLevels(2 層)retired 2026-05-30 per earn-existence 2-test —
// 兩者與 Default(3 層)教的原則完全相同(BreadcrumbLink + Separator + 末項 BreadcrumbPage),差別僅「深度數字」。
// 路徑深度變化已由 anatomy Inspector `pathLength` control(3/4/5/6/7 即時切換)+ DeclarativeAutoCollapse(5 層 + auto-collapse)涵蓋。

// ── 配對頁面標題(spec.md size canonical:sm→h4 / md→h3 / lg→h2)─────────

export const PairedWithPageTitle: Story = {
  name: '與頁面標題配對',
  parameters: {
    docs: {
      description: {
        story: '末項和標題都寫「Q1 行銷活動」，讓讀者確認自己所在的頁面。',
      },
    },
  },
  render: () => (
    <section>
      <Breadcrumb>
        <BreadcrumbList size="md">
          <BreadcrumbItem><BreadcrumbLink href="/" startIcon={House}>首頁</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink href="/projects">專案</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage>Q1 行銷活動</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <h3 className="text-h3 text-foreground mt-[var(--layout-space-tight)]">Q1 行銷活動</h3>
    </section>
  ),
}

// ── 整合 React Router / Next.js Link(asChild slot,replace anchor element)──

export const IntegrateRouterLink: Story = {
  name: '整合 React Router / Next.js Link',
  parameters: {
    docs: {
      description: {
        story: '用 asChild 把連結樣式套到路由元件。這裡用原生連結示範，點擊時留在範例頁。',
      },
    },
  },
  render: () => (
    <>
      {/* 這裡用原生 <a onClick preventDefault> 模擬 router 的 Link(畫布只放範例,開發說明不放畫面上;稽核 L110 同類) */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <a href="/" onClick={(e) => e.preventDefault()}>首頁</a>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <a href="/projects" onClick={(e) => e.preventDefault()}>專案</a>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>詳情</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </>
  ),
}

// ── Router Link + 自動摺疊(2026-07-19 回歸防線)────────────────────────────
//
// @story-history: 專驗 auto-collapse 抽取器把 `<BreadcrumbLink asChild><router Link>` 中段項目
//   摺疊進 ⋯ dropdown 時,link 元素(含 to/href/onClick)整個保留、非退化成純文字 —— DA3 對抗稽核抓到的
//   邏輯 gap 回歸鎖。play() 開摺疊選單並斷言摺疊項目為可點 <a href>(role=menuitem 落在 anchor 上,
//   非外層 div = 無 nested-interactive)。此處以 `<a onClick prevent>` 模擬 React Router / Next Link。
//   2026-12-18 加:沒摺疊的 asChild 項(首頁)截斷層必須在消費者的 <a> 裡面、連結樣式合併到 <a> 上
//   (breadcrumb.spec.md「都縮到 min-w-0 後 CSS truncate 開啟 + Tooltip 補完整文字」;修前截斷層不存在,元素 child 不截斷);
//   摺疊進選單的 <a> 本身是 menuitem、點得到(修前點了不導航)。
export const IntegrateRouterLinkAutoCollapse: Story = {
  name: '整合 Router Link — 自動摺疊保留導航',
  // 回歸鎖的夾具(play 斷言),不是給讀者看的範例:讀者版只留「整合 React Router / Next.js Link」一則(稽核 M052;story-rules「Technical probe visibility」)
  tags: ['test-only'],
  parameters: {
    // 示範焦點是本則的主題(story-rules「示範 = 滑鼠使用者」):不放掉鍵盤斷言留下的焦點
    // @example-basis: packages/design-system/ds-canonical/rules/story-rules.md「play 裡明寫 .focus() 或 userEvent.keyboard」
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
