// @anatomy-rationale: Inspector + ColorMatrix N/A — AppShell 是 page-level layout composite
// (Menu + header + Main + Right panel + AI agent 組合),無 cva color variant → ColorMatrix N/A;
// 無 interactive prop control(slots 全 ReactNode 組合)→ Inspector N/A(Dim 13 例外 marker)。
// @benchmark-cited: anatomy 6-story 結構(SSOT = packages/design-system/ds-canonical/rules/story-rules.md)
// @story-baseline: packages/design-system/src/components/Sidebar/sidebar.stories.tsx#IconCollapse
// (透過 ./_demo-helpers AcmeSidebar / PageHeader / WorkspaceBrand / UserFooter 共用 baseline,
//  避免 anatomy stories 跟 showcase + Sidebar 既有完整佈局 範例視覺偏移)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { ExternalLink, Link2, MoreVertical } from 'lucide-react'
import { AppShell, AppShellAside, useAppShell, type PanelDisplay, type PanelWidthRange } from './app-shell'
import { AcmeSidebar, PageHeader, ActiveSprintView, ISSUES, ISSUE_DETAIL_WIDTH, IssueDetail, navLabel } from './_demo-helpers'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { SidebarProvider, SidebarTrigger } from '@/design-system/components/Sidebar/sidebar'
import { Button } from '@/design-system/components/Button/button'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
  DialogClose,
} from '@/design-system/components/Dialog/dialog'
import {
  AgentPanel,
  AgentPanelHeader,
  AgentPromptInput,
} from '@/design-system/components/AgentPanel/agent-panel'
import { AgentPanelDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { useAgentDemo, DemoConversation } from '@/design-system/stories-helpers/scene/agent-demo'
import { ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { TITLE_ROW_TITLE_GAP, TITLE_ROW_TITLE_MIN } from '@/design-system/stories-helpers/scene/title-row'

const meta: Meta<typeof AppShell> = {
  title: 'Design System/Components/AppShell/設計規格',
  component: AppShell,
  parameters: { layout: 'fullscreen' },
}
export default meta
type Story = StoryObj<typeof AppShell>

/** 右欄示範的那一筆 = 主區 Active sprint 表格的第一筆(ENG-1042;兩邊讀同一份 ISSUES,`_demo-helpers.tsx`)。 */
const OVERVIEW_ISSUE = ISSUES[0]

// Slot 結構 + landmark role 對照(使用 baseline AcmeSidebar / PageHeader 完整 production-grade)。
// Main 放真實頁面內容(Active sprint 頁,與展示頁同一份),原本畫在 Main 裡的說明搬到 docs(稽核 L117);
// 側欄選中 Active sprint、標頭讀同一份字(navLabel;sidebar.spec.md「選中項的字 = 那一頁標頭的字」)——
// 2026-11-15 前側欄選中 Dashboard、標頭寫死「Dashboard」、主區卻是 Insights 那張表,點別的項目標頭也不跟著換;
// 右欄 = 同一張表其中一筆的議題詳情(展示頁同一份 IssueDetail;key / value 用 DescriptionList,稽核 M085)。
export const Overview: Story = {
  name: '元件總覽',
  parameters: {
    docs: {
      description: {
        story: '主內容區(Main,`<main>` 地標)自身不加任何留白,留白由內容決定:自帶邊框的卡片或表格自己帶內距、純排版容器由外層父層統一管理、有滑過效果的列表則每一列各自帶內距。右欄(Right panel)同樣不自帶內距,內容自己留白。',
      },
    },
  },
  render: () => {
    const [activeId, setActiveId] = React.useState<string>('active-sprint')
    const [asideOpen, setAsideOpen] = React.useState(true)
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-sidebar"
          mainMinWidth={600}
          sidebar={<AcmeSidebar />}
          header={<PageHeader title={navLabel(activeId)} />}
          aside={
            // Right panel = 主區那張 Sprint 42 議題表其中一筆(ENG-1042)的詳情,與展示頁同一份 IssueDetail(_demo-helpers)。
            // 2026-11-11 前這裡是另一件事的「訂單詳情」(#SO-20481),主區卻是議題表 —— 兩件事對不上(第三批審查,真實情境 mindset #4)。
            // 面板內容自帶留白(aside slot 不強制內距);底部 = bottom 48:右欄撐滿、最後是一般元素(layoutSpace.spec.md 規則 4 第 1 列)
            <AppShellAside title={OVERVIEW_ISSUE.id} contentType="issue-detail" widthRange={ISSUE_DETAIL_WIDTH}>
              <IssueDetail issue={OVERVIEW_ISSUE} />
            </AppShellAside>
          }
          asideOpen={asideOpen}
          onAsideOpenChange={setAsideOpen}
        >
          <ActiveSprintView />
        </AppShell>
      </SidebarProvider>
    )
  },
}

/** Layout mode diagram:純文字 2 mode 對照(非 nested live demo:一頁只能有一個 AppShell 整頁框架)。 */
export const LayoutModeDiagram: Story = {
  name: '兩種布局模式對照圖',
  render: () => (
    // 間距(layoutSpace.spec.md 規則 3):段落標題「兩 mode 對照」→ 第一個區段 = 區段 ↔ 區段 = loose × 2(段落標題放進 ExampleStack 當第一個子節點,
    // 同教學頁 TutorialSection「段落標題 → 第一則」;2026-11-17 A42【AI 推導】,依 user 2026-10-27「Q2照你建議」的同一理由推 —— 原本 loose,
    // 第一個區段的小標離段落標題 16 / 24、離自己的圖 12 / 16,看不出屬於下面);每個 h3 底下只有一塊(一張對照圖 + 它的說明)= tight(2026-11-11);
    // 兩個有標題的區段上下疊 = loose × 2(ExampleStack,Q2 ①);對照圖 ↔ 它下面那句說明 = tight(說明替緊鄰的圖命名,規則 3「labeling」)。
    <div className="px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] text-body">
        <ExampleStack>
        <h2 className="text-h4">兩 mode 對照</h2>
        <section className="flex flex-col gap-[var(--layout-space-tight)]">
          <h3 className="text-h5">primary-sidebar(header 是當前頁的 local toolbar)</h3>
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            {/* 示意方塊的底 = bg-muted(2026-12-04 由 bg-surface-strong 改 —— 那顆是 PeoplePicker 頭像移除鈕專用的填色;
                user 2026-12-04 原話「可以」,核准的是協調者提的「說明圖改用一般中性灰、不借移除鈕的色」,提案文字不是 user 原話):
                color.spec.md「Static Subtle Background」核心問句「這個元素是『還沒準備好 / 不可操作 / placeholder』嗎?」—— 示意圖的區塊
                不可操作、只佔位 → bg-muted;同目的前例:FileViewer 設計規格頁示意圖的縮圖佔位、AspectRatio 原則頁「bg-muted — 簡單 placeholder 色」。
                --muted 是半透明色,所以分隔線改畫在方塊自己的邊框(border-divider),不再讓容器的 bg-divider 從 gap-px 透出來 ——
                否則方塊會疊在分隔線色上、變成比 --muted 深的另一個灰。 */}
            <div className="flex border border-divider rounded overflow-hidden text-caption">
              <div className="w-32 bg-muted px-2 py-8 text-center">Menu<br/>頂天立地</div>
              <div className="flex-1 flex flex-col border-l border-divider">
                <div className="bg-muted px-2 py-1">Header(在 main col 內,當前頁 toolbar)</div>
                <div className="bg-canvas flex-1 px-2 py-6 text-fg-muted">Main content</div>
              </div>
              <div className="w-24 bg-muted px-2 py-8 text-center text-fg-muted border-l border-divider">Right panel<br/>頂天</div>
              <div className="w-24 bg-muted px-2 py-8 text-center text-fg-muted border-l border-divider">AI agent<br/>頂天</div>
            </div>
            <p className="text-fg-muted">Header scope = <strong>local toolbar</strong>(當前頁 actions / breadcrumb / page-level filter)。Workspace 多寡無關,Notion / Linear 多 workspace 也用 primary-sidebar。</p>
          </div>
        </section>
        <section className="flex flex-col gap-[var(--layout-space-tight)]">
          <h3 className="text-h5">primary-header(多一條跨頁的 global header)</h3>
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            {/* 底色與分隔線的畫法同上一張圖 */}
            <div className="flex flex-col border border-divider rounded overflow-hidden text-caption">
              <div className="bg-muted px-2 py-1 text-center">Header(global bar,橫跨整 viewport)</div>
              <div className="flex border-t border-divider">
                <div className="w-32 bg-muted px-2 py-8 text-center">Menu<br/>(在 header 下)</div>
                <div className="flex-1 bg-canvas px-2 py-6 text-fg-muted">Main content</div>
                <div className="w-24 bg-muted px-2 py-8 text-center text-fg-muted">Right panel</div>
                <div className="w-24 bg-muted px-2 py-8 text-center text-fg-muted">AI agent</div>
              </div>
            </div>
            <p className="text-fg-muted">
              Header scope = <strong>global bar</strong>(account / workspace switcher / notifications / 跨頁導覽)。
              Workspace 多寡無關 — GitHub / Gmail multi account 也用此 layout,真正的 distinguisher 是 header 是「local 還是 global」。
            </p>
          </div>
        </section>
        </ExampleStack>
    </div>
  ),
}

// ── 狀態行為:四區版面規則(user 2026-10-14 規格的數字)────────────────────────────

/** 「版面規則」示範頁的設定(args;URL `&args=` 也吃得到,機械閘用它換成規格裡的另一組數字)。 */
interface LayoutRuleArgs {
  mainMinWidth: number
  menuMin: number
  menuInitial: number
  menuMax: number
  rightMin: number
  rightInitial: number
  rightMax: number
  agentMin: number
  agentInitial: number
  agentMax: number
  /** Menu 有細列(`collapsible="icon"`)。 */
  rail: boolean
  /**
   * Menu 的列高檔位(`<SidebarProvider size>`;sidebar.spec.md「Size」)。`lg` 的選單圖示是 20(md 16)→ 細列寬多 4:
   * 標準密度 52、寬鬆密度 68(sidebar.spec.md「尺寸規範」)。DS 目前只有這一則同時是 size=lg 又能收成細列,
   * 機械閘用 `&args=menuSize:lg` 量「收合前後圖示中心不動」與 AppShell 量到的細列寬。
   */
  menuSize: 'md' | 'lg'
  /**
   * Right panel 標頭右側操作的顆數(0–3;2026-12-19 BL-710 第三輪):照 app-shell.spec.md「Aside 標頭」的舉例依序是「複製議題連結」「在新分頁開啟」「更多操作 ⋮」。
   * 預設 0 = 只有 ×(畫面同改前)。機械閘用 `&args=rightMin:240;rightInitial:240;rightActions:3` 量「面板最窄 + 三顆操作時 × 仍在面板內、右邊留 loose」
   *(標題下限的預設由面板最窄寬推導,app-shell.spec.md「Aside 標頭」)。
   */
  rightActions?: number
  /**
   * 版面上那一份 Menu 的底色(`<Sidebar backgroundColor>`;sidebar.spec.md「底色(`backgroundColor`)」)。省略 = `--surface`。
   * 機械閘用 `&args=menuBackgroundColor:!hex(…)` 量「並排那一份 = 這個值、Menu 浮層仍是不透明的 `--surface-raised`」。
   */
  menuBackgroundColor?: string
  menuOpen: boolean
  rightOpen: boolean
  agentOpen: boolean
}

const DISPLAY_LABEL: Record<PanelDisplay, string> = {
  'side-by-side': '並排',
  overlay: '浮層',
  hidden: '暫藏(開關紀錄仍是開)',
  closed: '關閉',
}

/**
 * Main 的頁面動作「結束 Sprint 42」→ 確認框(一般 modal,層級表第 7 列 `z-50`)。示範「浮層可以同時存在多個」(「版面規則」§9):
 * AI agent 並排時打開確認框、再把視窗縮窄讓 AI agent 變浮層 —— 確認框畫在浮層上面,照樣可以按。
 */
function CompleteSprintAction() {
  const [open, setOpen] = React.useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {/* 單獨一顆、旁邊沒有負面選項 → tertiary(story-rules「單獨的按鈕一律 tertiary」;稽核 M027) */}
        <Button size="sm" variant="tertiary">結束 Sprint 42</Button>
      </DialogTrigger>
      {/* 確認框:開啟到關閉內容高度不變 → hug;只有一件事(一句確認)→ sm(dialog.spec.md「高度軸」「寬度檔位」) */}
      <DialogContent width="sm" height="hug">
        <DialogHeader>
          <DialogTitle>結束 Sprint 42?</DialogTitle>
        </DialogHeader>
        <DialogBody>還有 3 筆議題沒完成,結束後會移到 Sprint 43。</DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" onClick={() => setOpen(false)}>結束 Sprint</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Main 裡的即時讀數:各區此刻的顯示方式(`useAppShell().display`)+ 頁面動作。
 * 讀數清單 → 跟在後面的頁面動作鈕 = loose(layoutSpace.spec.md 規則 3;這裡不是表單 —— 表單欄位 → 表單按鈕列才是「組 ↔ 組」loose × 2;
 * 最後一個 DescriptionList 列不自帶下內距,這段只由 space-y 給);
 * 按鈕 → Main 底 = bottom 48(整頁 Main 撐滿、最後是一般元素,layoutSpace.spec.md 規則 4 第 1 列)。
 */
function LayoutReadout() {
  const { display } = useAppShell()
  return (
    <div data-layout-body="fill" className="px-[var(--layout-space-loose)] space-y-[var(--layout-space-loose)]">
      <DescriptionList orientation="horizontal" divided>
        <DescriptionItem label="Menu"><span data-readout="menu">{DISPLAY_LABEL[display.menu]}</span></DescriptionItem>
        <DescriptionItem label="Right panel"><span data-readout="right">{DISPLAY_LABEL[display.right]}</span></DescriptionItem>
        <DescriptionItem label="AI agent"><span data-readout="agent">{DISPLAY_LABEL[display.agent]}</span></DescriptionItem>
      </DescriptionList>
      <CompleteSprintAction />
    </div>
  )
}

/** 頁首:Menu 開關(⌘B)+ 頁名 + 「詳情」(= 使用者要求 Right panel 顯示內容,⌘. 同一條)。module 層定義(story-rules「元件一律定義在 module 層」)。 */
function RuleDemoHeader() {
  const { asideOpen, setAsideOpen } = useAppShell()
  return (
    <ChromeHeader className="bg-surface">
      <SidebarTrigger />
      {/* 標題 = 列裡會撐開的可壓縮項目:明確下限 + 補行尾外距到 loose(action-bar.spec.md「搜尋框 / 標題」;寫法同 _demo-helpers PageHeader) */}
      <h1 className={`text-body-lg font-medium flex-1 truncate ${TITLE_ROW_TITLE_MIN} ${TITLE_ROW_TITLE_GAP}`}>Sprint 42 議題</h1>
      <Button size="sm" variant="tertiary" aria-expanded={asideOpen} onClick={() => setAsideOpen(!asideOpen)}>
        {asideOpen ? '隱藏詳情' : '顯示詳情'}
      </Button>
    </ChromeHeader>
  )
}

/** 「版面規則」示範頁的 AI agent:輸入盒、送出、加附件、標題列的歷史與 + 都接上真的行為(稽核 M058;共用對話模型 stories-helpers/scene/agent-demo.tsx) */
function RuleDemoAgent({ open, widthRange }: { open: boolean; widthRange: PanelWidthRange }) {
  const demo = useAgentDemo({
    sessions: [
      {
        id: 'triage',
        title: '本週 P0 議題整理',
        group: '今天',
        messages: [{ role: 'agent', content: '還有兩筆 P0 沒處理完,ENG-1041 建議今天先指派。' }],
      },
    ],
  })
  return (
    <AgentPanelDock defaultOpen={open} logoState="still">
      {({ close }) => (
        <AgentPanel onClose={close} widthRange={widthRange}>
          <AgentPanelHeader {...demo.header} onClose={close} />
          <DemoConversation messages={demo.messages} />
          <AgentPromptInput {...demo.prompt} />
        </AgentPanel>
      )}
    </AgentPanelDock>
  )
}

function LayoutRuleDemo(raw: LayoutRuleArgs) {
  // URL args 可能帶字串,一律轉數字
  const n = (v: unknown) => Number(v)
  const args = {
    ...raw,
    mainMinWidth: n(raw.mainMinWidth),
    menu: { min: n(raw.menuMin), initial: n(raw.menuInitial), max: n(raw.menuMax) },
    right: { min: n(raw.rightMin), initial: n(raw.rightInitial), max: n(raw.rightMax) },
    agent: { min: n(raw.agentMin), initial: n(raw.agentInitial), max: n(raw.agentMax) },
  }
  const [asideOpen, setAsideOpen] = React.useState(String(raw.rightOpen) !== 'false')
  // 標頭右側操作(app-shell.spec.md「Aside 標頭」的舉例;顆數由 rightActions 控制,URL args 帶進來是字串)
  const rightActions = Math.max(0, Math.min(3, Number(raw.rightActions ?? 0) || 0))
  const asideActions = rightActions === 0 ? undefined : (
    <>
      {[
        <Button key="link" variant="text" size="sm" iconOnly startIcon={Link2} aria-label="複製議題連結" />,
        <Button key="open" variant="text" size="sm" iconOnly startIcon={ExternalLink} aria-label="在新分頁開啟" />,
        <Button key="more" variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多操作" />,
      ].slice(0, rightActions)}
    </>
  )
  // URL args 帶進來的是字串:只認 lg,其餘一律 md(SidebarProvider 的預設)
  const menuSize = String(raw.menuSize) === 'lg' ? 'lg' : 'md'
  return (
    // SidebarProvider 包在 AppShell 外面:細列寬在這一層依 size 算好,AppShell 的量值探針才量得到(app-shell.spec.md「版面規則」§6)
    <SidebarProvider size={menuSize} defaultOpen={String(raw.menuOpen) !== 'false'}>
      <AppShell
        layout="primary-sidebar"
        mainMinWidth={args.mainMinWidth}
        sidebar={<AcmeSidebar widthRange={args.menu} collapsible={String(raw.rail) === 'false' ? 'offcanvas' : 'icon'} includeProjects backgroundColor={raw.menuBackgroundColor || undefined} />}
        header={<RuleDemoHeader />}
        aside={
          <AppShellAside title="ENG-1042" contentType="issue-detail" widthRange={args.right} actions={asideActions}>
            {/* 右欄撐滿、最後是一般元素 → 底 bottom 48(layoutSpace.spec.md 規則 4 第 1 列) */}
            <div data-layout-body="fill" className="px-[var(--layout-space-loose)] text-body">登入後 redirect 失敗 —— Alan Chen 處理中,週五到期</div>
          </AppShellAside>
        }
        asideOpen={asideOpen}
        onAsideOpenChange={setAsideOpen}
        agent={<RuleDemoAgent open={String(raw.agentOpen) !== 'false'} widthRange={args.agent} />}
      >
        <LayoutReadout />
      </AppShell>
    </SidebarProvider>
  )
}

// 四區版面的狀態行為(app-shell.spec.md「版面規則」;數字照 user 2026-10-14 規格的例子:Main 最小 600、Menu 200–240、Right panel 250–500、
// AI agent 350–700;初始寬 220 / 320 / 400 是示範用的假設)。拖拉視窗寬度、按頁首的 Menu 開關(⌘B)與「顯示詳情」(⌘.)、按 AI agent 的 ×
// 或右下角入口鈕,Main 裡的讀數即時顯示各區此刻是並排、浮層、暫藏還是關閉:
// - 依 Right panel → AI agent → Menu 的順序,每一步只看最小寬:放得下就並排;放不下時 Right 仍並排、AI agent 變右側浮層、Menu 暫藏(只剩細列)。
// - 1600 寬三個都開時,可拉上限是 Menu 240 / Right 330 / AI agent 430,全部拉到上限時 Main 剛好剩 600。
// - AI agent 開著時按「顯示詳情」,Main + 詳情 + AI agent 的最小寬(+ 細列)合計超過版面寬 → AI agent 被關閉(唯一的連帶關閉);
//   只是視窗縮小則 AI agent 改成浮層、不關閉。
// - Main + 並排面板的最小寬合計超過版面寬時,各自維持最小寬、整個殼水平捲動;按「顯示詳情」打開的 Right 一定捲到整個看得到。
// - Menu 的「專案」群組在浮層裡展開,收回、放寬回並排後仍是展開的(浮層與版面上兩份共用狀態)。
// - 「結束 Sprint 42」的確認框開著時把視窗縮窄、AI agent 變浮層,確認框仍在最上面可以按。
// 機械閘 `scripts/gates/browser/app-shell-layout-invariant.mjs` 用這一頁在真實視窗寬度下逐條比對可執行模型 `layout-model.ts`。
// (開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
export const StateBehavior: StoryObj<LayoutRuleArgs> = {
  name: '狀態行為',
  parameters: {
    docs: {
      description: {
        story: '四區版面的狀態行為(數字照 user 2026-10-14 規格的例子:Main 最小 600、Menu 200–240、Right panel 250–500、AI agent 350–700;初始寬 220 / 320 / 400 是示範用的假設)。拖拉視窗寬度、按頁首的 Menu 開關(⌘B)與「顯示詳情」(⌘.)、按 AI agent 的 × 或右下角入口鈕,Main 裡的讀數即時顯示各區此刻是並排、浮層、暫藏還是關閉。依 Right panel → AI agent → Menu 的順序,每一步只看最小寬:放得下就並排;放不下時 Right 仍並排、AI agent 變右側浮層、Menu 暫藏(只剩細列)。AI agent 開著時按「顯示詳情」而放不下 → AI agent 被關閉(唯一的連帶關閉);只是視窗縮小則 AI agent 改成浮層、不關閉。「結束 Sprint 42」的確認框開著時把視窗縮窄、AI agent 變浮層,確認框仍在最上面可以按。',
      },
    },
  },
  args: {
    mainMinWidth: 600,
    menuMin: 200,
    menuInitial: 220,
    menuMax: 240,
    rightMin: 250,
    rightInitial: 320,
    rightMax: 500,
    agentMin: 350,
    agentInitial: 400,
    agentMax: 700,
    rail: true,
    menuSize: 'md',
    menuOpen: true,
    rightOpen: true,
    rightActions: 0,
    agentOpen: true,
  },
  // menuSize 只有兩檔:控制面板給單選;URL 用 `&args=menuSize:lg`(LayoutRuleDemo 裡另有一層「只認 lg,其餘當 md」)
  argTypes: {
    menuSize: { control: 'inline-radio', options: ['md', 'lg'] },
    menuBackgroundColor: { control: 'color' },
    rightActions: { control: 'inline-radio', options: [0, 1, 2, 3] },
  },
  render: (args) => <LayoutRuleDemo {...args} />,
}

// A11y landmark 文字說明(非 live render,避無謂 nested shell)。
// 原本清單裡的元素名、按鍵寫成 Markdown 反引號(畫面上照字印出反引號)→ 改 <code> / <kbd>;
// 「per sidebar.spec.md」這類檔名指標拿掉(讀者在 Storybook 打不開 spec,稽核 L133 同類)
export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]">
      {/* 標題 → 一段清單 = tight(純文字 / 清單的內容之間是 tight,A4;原本寫死 mb-3 = 12、不跟密度) */}
      <h2 className="text-h4 mb-[var(--layout-space-tight)]">A11y 機制</h2>
      <ul className="text-body space-y-2 list-disc pl-5">
        <li>
          <strong>Landmark</strong>:<code>&lt;header&gt;</code> / <code>&lt;aside&gt;</code> / <code>&lt;main&gt;</code> 各自有對應的無障礙地標角色。
          每頁只有頁頂那一條標頭是 <code>role=banner</code>(整站層級標頭):主側欄版面是頁標頭、主標頭版面是全域標頭。
          <code>&lt;header&gt;</code> 只被 <code>&lt;div&gt;</code> 包覆時瀏覽器一律當 banner(只有 <code>main/article/aside/nav/section</code> 才會 scope out),
          所以不是頁頂的兩種標頭帶 <code>role="none"</code>:側欄標頭(SidebarHeader 自帶)、主標頭版面的頁標頭(AppShell 自動給)。
        </li>
        <li>
          <strong>Menu 導覽地標</strong>:<code>&lt;Sidebar&gt;</code> 自身渲染 <code>&lt;div&gt;</code>(不自帶 <code>&lt;nav&gt;</code> / <code>role=navigation</code>),
          navigation landmark 責任交給 consumer——在 <code>&lt;SidebarContent&gt;</code> 裡、導覽群組外包 <code>&lt;nav aria-label="主要導覽"&gt;</code>
          (Menu 浮層那一份也在地標內)。
        </li>
        <li><strong>Skip to main</strong>:按 <kbd>Tab</kbd> 第一站是「跳到主要內容」連結 → 跳到 <code>#app-shell-main</code>(WCAG 2.4.1)</li>
        <li><strong>Keyboard shortcuts</strong>:<kbd>⌘B</kbd> / <kbd>Ctrl+B</kbd> = 按 Menu 開關(同 Sidebar)/ <kbd>⌘.</kbd> / <kbd>Ctrl+.</kbd> = 按 Right panel 開關(打開算使用者主動要求)</li>
        <li><strong>開關的展開狀態</strong>:Menu 開關帶 <code>aria-expanded</code>(展開的 Menu 看得到 = true,只剩細列或收掉 = false)與 <code>aria-controls</code> 指向 Menu</li>
        <li><strong>Esc</strong>:Menu 浮層 → 收回細列;AI agent 是浮層時,焦點在面板裡按 Esc 先關面板裡最內層的選單,沒有了就關閉面板;並排的 AI agent 不因 Esc 關閉</li>
        <li><strong>焦點後備</strong>:焦點所在的面板因為版面被收起、或被「要求詳情」連帶關閉 → 焦點回 <code>#app-shell-main</code></li>
        <li><strong>拖寬把手</strong>:Menu 右緣、Right panel 與 AI agent 左緣都是 <code>role=separator</code>,←/→ 每步 16、Home / End 到最窄 / 最寬;<code>aria-valuemax</code> = 此刻真的拉得到的上限;名稱分得出是哪一區(「調整選單寬度」/「調整 Right panel 的標題 寬度」,例:調整 ENG-1042 寬度/「調整智慧代理寬度」),並以 <code>aria-controls</code> 指向自己調整的那一區</li>
        <li><strong>Right panel 標題</strong>:<code>title</code> 必填 → <code>&lt;aside aria-label&gt;</code>,讓螢幕報讀器讀得到面板名稱</li>
      </ul>
    </div>
  ),
}

// Size matrix:各區寬度設定的對照(DS 預設 vs 產品設定 + 可拉上限算例)。
// 間距(A4,layoutSpace.spec.md 規則 3):兩組(寬度設定 / 可拉上限算例)有標題、上下疊 → 組之間 = loose × 2(ExampleStack,Q2 ①);每組標題 → 它下面的清單 = tight
// (清單是純文字,內容之間是 tight);最後一句註記 ↔ 它說的算例 = tight。原本寫死 space-y-3 = 12(不跟密度)
export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] text-body">
        <ExampleStack>
        <section className="flex flex-col gap-[var(--layout-space-tight)]">
          <h2 className="text-h4">各區寬度設定(依內容類型:最小 / 初始 / 最大)</h2>
          <ul className="space-y-2 list-disc pl-5">
            <li>Main:只有最小寬,AppShell 的 <code>mainMinWidth</code> 必填(DS 不替產品挑);填滿其他並排面板沒用到的空間</li>
            <li>Menu:產品沒設時最小 / 初始 240(初始 = <code>--sidebar-width</code>;最小與 Right panel 共用同一個內建的 240);最大寬產品必給</li>
            <li>Right panel:產品沒設時 240 / 320 / 640(<code>AppShellAside</code> <code>widthRange</code>)</li>
            <li>AI agent:產品沒設時 360 / 400 / 640(<code>AGENT_PANEL_WIDTH_MIN / DEFAULT / MAX</code>)</li>
            <li>Menu 細列:<code>--sidebar-width-icon</code>(標準密度 48 / 寬鬆密度 64;側欄 <code>size="lg"</code> 的圖示大 4px,各多 4),不能拖</li>
          </ul>
        </section>
        <section className="flex flex-col gap-[var(--layout-space-tight)]">
          <h2 className="text-h4">可拉上限算例(Main 600、Menu 200–240、Right 250–500、AI agent 350–700)</h2>
          <ul className="space-y-2 list-disc pl-5">
            <li>版面寬 1600:剩餘 200 先均分,Menu 到 240 停,其餘兩個各再加 80 → 上限 240 / 330 / 430,全部拉滿時 Main 剛好 600</li>
            <li>版面寬 2200:三個都到最大寬 240 / 500 / 700,多出的 760 留給 Main</li>
            <li>浮層:最小寬 ~ min(最大寬, 版面寬 − 48);版面寬 320、最小 300 → 暫時顯示 272,寬度紀錄不變</li>
          </ul>
          <p className="text-caption text-fg-muted">DS 不再硬夾任何寬度、不依視窗挑寬(2026-10-14 前的 240 / 640 硬夾與 <code>{'{'} md, xl {'}'}</code> 退場);上限不取整。</p>
        </section>
        </ExampleStack>
    </div>
  ),
}
