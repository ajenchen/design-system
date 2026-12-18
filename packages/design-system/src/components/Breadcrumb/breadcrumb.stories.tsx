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
    docs: { description: { component: '顯示目前頁面在資訊架構中的階層路徑，並讓使用者返回上層。頁面位於兩層以上導覽結構且需要保留位置感時使用；平行頁面切換改用 Tabs 或側欄。' } },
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
        story: '點 ⋯ 會開選單,列出被折疊起來的中間層級。滑鼠移上去時 ⋯ 用中性灰的高亮(和一般連結的主色高亮刻意分開,讓「展開選單」和「跳到某一層」兩種動作一眼可辨)。',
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

export const DeclarativeAutoCollapse: Story = {
  name: '宣告式 API + 自動收合',
  parameters: {
    docs: {
      description: {
        story:
          '用 `items` 傳整條路徑,收不收合由元件決定:路徑超過 4 層時,中間層自動收進 ⋯,點開可以選;收合的門檻(`maxItems`)與保留在尾端的層數(`itemsAfterCollapse`)可以改,例如 7 層、門檻 6、尾端保留 2 層 → 首頁 + ⋯ + 最後兩層。空間不夠時,首項最先被壓縮、中段次之、目前這一頁最後才縮;被截斷的項目滑鼠移上去會用 tooltip 顯示完整名稱,沒被截斷就不顯示。縮放瀏覽器寬度可以觀察最後一則。',
      },
    },
  },
  render: () => (
    // 四則有標題的範例上下疊:範例之間 loose × 2(ExampleStack,Q2 ①;標題離上一則比離自己的範例遠);每一則的標題 → 範例由 ExampleSection 給(A4)
    <ExampleStack className="max-w-2xl">
      <ExampleSection title="3 層:全部顯示">
        <Breadcrumb>
          <BreadcrumbList
            items={[
              { label: '首頁', href: '/' },
              { label: '專案', href: '/projects' },
              { label: '我的新專案' },  // 無 href → 自動 BreadcrumbPage(末位)
            ]}
          />
        </Breadcrumb>
      </ExampleSection>

      <ExampleSection title="5 層:中間收進 ⋯">
        <Breadcrumb>
          <BreadcrumbList
            items={[
              { label: '首頁', href: '/' },
              { label: '專案', href: '/projects' },
              { label: 'Q1', href: '/projects/q1' },
              { label: '行銷活動', href: '/projects/q1/marketing' },
              { label: '電子報設計' },
            ]}
          />
        </Breadcrumb>
      </ExampleSection>

      <ExampleSection title="7 層:尾端保留兩層">
        <Breadcrumb>
          <BreadcrumbList
            maxItems={6}
            itemsAfterCollapse={2}
            items={[
              { label: '組織', href: '/org' },
              { label: '產品團隊', href: '/org/team' },
              { label: '成員', href: '/org/team/members' },
              { label: 'Alice', href: '/org/team/members/alice' },
              { label: '權限', href: '/.../permissions' },
              { label: '角色', href: '/.../roles' },
              { label: '編輯' },
            ]}
          />
        </Breadcrumb>
      </ExampleSection>

      {/* @story-history: 2026-05-14 per user 拍板「拿掉 fixed 320px 讓 resize window 測 RWD」— 不釘寬,縮放視窗即可觀察;
          原本外圍的虛線框是測試容器,不是產品畫面,拿掉(稽核 L110)。Breadcrumb 是純結構導覽,disabled/states 由 BreadcrumbLink
          :focus-visible/:hover/:active 處理(spec.md 互動狀態 > Disabled 段),trait check 沿用 file header rationale */}
      <ExampleSection title="名稱很長:放不下時截斷">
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

// @story-history: WithHomeIcon(首項配首頁圖示)retired 2026-06-11 per earn-existence 2-test —
// 首項 House icon 慣例 + icon 尺寸隨字級自動(sm/md 16px / lg 20px)已由下方 PairedWithPageTitle 三個
// size 的首項完整示範(原則層 ScopeRule 另有教學),單獨一則 md 尺寸範例屬重複;LinkTo 全庫 grep 無引用。

// ── 配對頁面標題(spec.md size canonical:sm→h4 / md→h3 / lg→h2)─────────

export const PairedWithPageTitle: Story = {
  name: '與頁面標題配對',
  parameters: {
    docs: {
      description: {
        story: 'Breadcrumb 的字級應對應頁面標題的層級:sm 配 h4(對話框 / 側板),md 配 h3(一般頁面 header,預設),lg 配 h2(詳情頁主視覺)。讓階層視覺維持平衡,麵包屑不搶走標題的視覺權重。首項可配 House icon 讓使用者一眼認出根層級,用 startIcon 傳入即可,圖示尺寸由元件依字級自動決定(sm/md 16px、lg 20px),三個尺寸可對照觀察。',
      },
    },
  },
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {/* 麵包屑 → 它所在頁的標題 = tight:兩個不同元件,麵包屑替標題提供所在位置(layoutSpace 規則 3「跨範疇 + 直接 functional 交互 / 依賴」,
          layoutSpace.spec.md:125 / :130 的 context dependency);不是同一個元件內部的 micro */}
      <section>
        <Breadcrumb>
          <BreadcrumbList size="sm">
            <BreadcrumbItem><BreadcrumbLink href="/" startIcon={House}>首頁</BreadcrumbLink></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbLink href="/settings">設定</BreadcrumbLink></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage>個人偏好</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h4 className="text-h4 text-foreground mt-[var(--layout-space-tight)]">個人偏好</h4>
        <p className="text-caption text-fg-muted mt-[var(--layout-space-tight)]">size="sm" 配 text-h4 — Dialog / Panel / Drawer header</p>
      </section>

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
        <p className="text-caption text-fg-muted mt-[var(--layout-space-tight)]">size="md"(預設)配 text-h3 — 一般頁面 header</p>
      </section>

      <section>
        <Breadcrumb>
          <BreadcrumbList size="lg">
            <BreadcrumbItem><BreadcrumbLink href="/" startIcon={House}>首頁</BreadcrumbLink></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbLink href="/products">產品</BreadcrumbLink></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage>2026 春季新品</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h2 className="text-h2 text-foreground mt-[var(--layout-space-tight)]">2026 春季新品</h2>
        <p className="text-caption text-fg-muted mt-[var(--layout-space-tight)]">size="lg" 配 text-h2 — Detail page hero / Landing</p>
      </section>
    </div>
  ),
}

// ── 整合 React Router / Next.js Link(asChild slot,replace anchor element)──

export const IntegrateRouterLink: Story = {
  name: '整合 React Router / Next.js Link',
  parameters: {
    docs: {
      description: {
        story: '需把 BreadcrumbLink 的樣式與行為套到 router 自帶的 Link 元件(React Router Link / Next.js Link / TanStack Link),用 asChild prop 把 anchor 元素替換成 router Link,樣式 / hover / focus 全自動繼承。常見場景:SPA 不希望 default <a> 觸發整頁 reload。',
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
