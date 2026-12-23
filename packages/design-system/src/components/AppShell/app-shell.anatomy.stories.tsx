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
import { ExampleSection, ExampleStack, TutorialList, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { TITLE_ROW_TITLE_GAP, TITLE_ROW_TITLE_MIN } from '@/design-system/stories-helpers/scene/title-row'
import { DocText, SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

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
        story: '主內容和右側面板都不預留內距。比較表格與議題詳情的內容起點，留白由各區的內容決定。',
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
    // 間距(layoutSpace.spec.md 規則 3):段落標題「頁首與導覽的位置」→ 第一個區段 = 區段 ↔ 區段 = loose × 2(段落標題放進 ExampleStack 當第一個子節點,
    // 同教學頁 TutorialSection「段落標題 → 第一則」;2026-11-17 A42【AI 推導】,依 user 2026-10-27「Q2照你建議」的同一理由推 —— 原本 loose,
    // 第一個區段的小標離段落標題 16 / 24、離自己的圖 12 / 16,看不出屬於下面);每個 h3 底下只有一塊(一張對照圖 + 它的說明)= tight(2026-11-11);
    // 兩個有標題的區段上下疊 = loose × 2(ExampleStack,Q2 ①);對照圖 ↔ 它下面那句說明 = tight(說明替緊鄰的圖命名,規則 3「labeling」)。
    <div className="px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]">
        <TutorialSection title="頁首與導覽的位置">
        <ExampleSection title="主側欄（primary-sidebar）">
          <ExampleGroup>
            {/* 示意方塊的底 = bg-muted(2026-12-04 由 bg-surface-strong 改 —— 那顆當時是 PeoplePicker 頭像移除鈕專用的填色;
                user 2026-12-04 原話「可以」,核准的是協調者提的「說明圖改用一般中性灰、不借移除鈕的色」,提案文字不是 user 原話):
                color.spec.md「Static Subtle Background」核心問句「這個元素是『還沒準備好 / 不可操作 / placeholder』嗎?」—— 示意圖的區塊
                不可操作、只佔位 → bg-muted;同目的前例:FileViewer 設計規格頁示意圖的縮圖佔位、AspectRatio 原則頁「灰底占位與 Skeleton 的分界」。
                --muted 是半透明色,所以分隔線改畫在方塊自己的邊框(border-divider),不再讓容器的 bg-divider 從 gap-px 透出來 ——
                否則方塊會疊在分隔線色上、變成比 --muted 深的另一個灰。 */}
            <div className="flex border border-divider rounded overflow-hidden">
              <SpecLabel as="div" className="w-32 bg-muted px-2 py-8 text-center">側欄</SpecLabel>
              <div className="flex-1 flex flex-col border-l border-divider">
                <SpecLabel as="div" className="bg-muted px-2 py-1">頁面工具列</SpecLabel>
                <SpecLabel as="div" className="bg-canvas flex-1 px-2 py-6">主內容</SpecLabel>
              </div>
              <SpecLabel as="div" className="w-24 bg-muted px-2 py-8 text-center border-l border-divider">詳情</SpecLabel>
              <SpecLabel as="div" className="w-24 bg-muted px-2 py-8 text-center border-l border-divider">任務助理</SpecLabel>
            </div>
            <ExampleCaption>頁面工具列只在主內容上方，側欄從畫面頂部開始。</ExampleCaption>
          </ExampleGroup>
        </ExampleSection>
        <ExampleSection title="主標頭（primary-header）">
          <ExampleGroup>
            {/* 底色與分隔線的畫法同上一張圖 */}
            <div className="flex flex-col border border-divider rounded overflow-hidden">
              <SpecLabel as="div" className="bg-muted px-2 py-1 text-center">全站標頭</SpecLabel>
              <div className="flex border-t border-divider">
                <SpecLabel as="div" className="w-32 bg-muted px-2 py-8 text-center">側欄</SpecLabel>
                <div className="flex-1 flex flex-col">
                  <SpecLabel as="div" className="bg-muted px-2 py-1">頁面工具列</SpecLabel>
                  <SpecLabel as="div" className="bg-canvas flex-1 px-2 py-6">主內容</SpecLabel>
                </div>
                <SpecLabel as="div" className="w-24 bg-muted px-2 py-8 text-center">詳情</SpecLabel>
                <SpecLabel as="div" className="w-24 bg-muted px-2 py-8 text-center">任務助理</SpecLabel>
              </div>
            </div>
            <ExampleCaption>全站標頭橫跨整個畫面，頁面工具列仍在主內容上方。</ExampleCaption>
          </ExampleGroup>
        </ExampleSection>
        </TutorialSection>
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
        <DescriptionItem label="側欄"><span data-readout="menu">{DISPLAY_LABEL[display.menu]}</span></DescriptionItem>
        <DescriptionItem label="右側面板"><span data-readout="right">{DISPLAY_LABEL[display.right]}</span></DescriptionItem>
        <DescriptionItem label="任務助理"><span data-readout="agent">{DISPLAY_LABEL[display.agent]}</span></DescriptionItem>
      </DescriptionList>
      <DocText>縮窄視窗，或用控制面板改各區的最小寬，看誰先讓位。這組數字用於試排，預設值見尺寸對照表。</DocText>
      <TutorialList>
        <li>視窗變寬或變窄時，依右側面板、任務助理、側欄的順序，放得下最小寬就並排。放不下時，右側面板仍然並排，任務助理改成右側浮層，側欄暫時收起。空間夠了會自己恢復。</li>
        <li>使用者打開右側面板，而主內容、右側面板和任務助理的最小寬放不下時，任務助理直接關閉，不改成浮層。之後不會自動打開，要從入口鈕再打開。</li>
        <li>只剩主內容和右側面板還是放不下時，兩邊各守最小寬，整個畫面水平捲動，並捲到剛打開的面板完整露出。</li>
      </TutorialList>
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
        messages: [{ role: 'agent', content: '還有兩筆 P0 沒處理完。ENG-1041 還沒開始，建議請負責人 Jamie Lin 今天先處理。' }],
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
    mainMinWidth: { name: '主內容最小寬' },
    menuMin: { name: '側欄最小寬' },
    menuInitial: { name: '側欄初始寬' },
    menuMax: { name: '側欄最大寬' },
    rightMin: { name: '右側面板最小寬' },
    rightInitial: { name: '右側面板初始寬' },
    rightMax: { name: '右側面板最大寬' },
    agentMin: { name: '任務助理最小寬' },
    agentInitial: { name: '任務助理初始寬' },
    agentMax: { name: '任務助理最大寬' },
    rail: { name: '側欄收合後留圖示列' },
    menuSize: { name: '側欄密度', control: 'inline-radio', options: ['md', 'lg'] },
    menuBackgroundColor: { name: '側欄底色', control: 'color' },
    menuOpen: { name: '側欄開啟' },
    rightOpen: { name: '右側面板開啟' },
    rightActions: { name: '右側面板標題列按鈕數', control: 'inline-radio', options: [0, 1, 2, 3] },
    agentOpen: { name: '任務助理開啟' },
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
      <ExampleSection title="鍵盤操作與讀屏順序" paragraph>
        <TutorialList>
          <li>按 <kbd>Tab</kbd> 先到「跳到主要內容」。啟用後，焦點移到 <code>#app-shell-main</code>。目前的面板被版面收起時，焦點也回到這裡。</li>
          <li>按 <kbd>⌘B</kbd> 或 <kbd>Ctrl+B</kbd> 切換側欄，按 <kbd>⌘.</kbd> 或 <kbd>Ctrl+.</kbd> 切換詳情。</li>
          <li>按 <kbd>Esc</kbd> 收起側欄浮層。在助理浮層內會先關最內層選單，再關助理。並排的助理不受影響。</li>
          <li>調整寬度時，左右鍵每次移動 16px，<kbd>Home</kbd> 和 <kbd>End</kbd> 分別到最窄和最寬。把手使用 <code>role="separator"</code>，以區域命名，<code>aria-valuemax</code> 反映當下上限。</li>
          <li>側欄開關和把手用 <code>aria-controls</code> 指向操作區域。只剩細列或收起時，開關的 <code>aria-expanded</code> 為 false。</li>
          <li>全頁只有頂部標頭是 <code>banner</code>。側欄標頭、全站標頭下的頁首使用 <code>role="none"</code>。</li>
          <li>用 <code>&lt;nav aria-label="主要導覽"&gt;</code> 包住側欄導覽群組。詳情面板用必填的 <code>title</code> 為 <code>aside</code> 命名。</li>
        </TutorialList>
      </ExampleSection>
    </div>
  ),
}

// Size matrix:各區寬度設定的對照(DS 預設 vs 產品設定 + 可拉上限算例)。
// 間距(A4,layoutSpace.spec.md 規則 3):兩組(寬度設定 / 可拉上限算例)有標題、上下疊 → 組之間 = loose × 2(ExampleStack,Q2 ①);每組標題 → 它下面的清單 = tight
// (清單是純文字,內容之間是 tight);最後一句註記 ↔ 它說的算例 = tight。原本寫死 space-y-3 = 12(不跟密度)
export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]">
        <ExampleStack>
        <ExampleSection title="各區寬度（最小、初始、最大，單位 px）" paragraph>
          <TutorialList>
            <li>主內容只指定最小寬 <code>mainMinWidth</code>，其餘空間自動填滿。</li>
            <li>側欄最小與初始寬預設為 240，初始值取自 <code>--sidebar-width</code>。最大寬由產品指定。</li>
            <li>詳情面板的 <code>widthRange</code> 預設為 240、320、640。</li>
            <li>任務助理預設為 360、400、640，依序對應 <code>AGENT_PANEL_WIDTH_MIN</code>、<code>AGENT_PANEL_WIDTH_DEFAULT</code>、<code>AGENT_PANEL_WIDTH_MAX</code>。</li>
            <li>細列寬度由 <code>--sidebar-width-icon</code> 決定，標準密度 48、寬鬆密度 64。側欄使用 <code>size="lg"</code> 時各加 4。細列無法拖寬。</li>
          </TutorialList>
        </ExampleSection>
        <ExampleSection title="拖曳時最多能拉多寬？" paragraph>
          <DocText>假設主內容至少 600，側欄 200 至 240、詳情 250 至 500、助理 350 至 700。剩餘寬度由還能拉寬的面板均分，上限保留小數。</DocText>
          <TutorialList>
            <li>視窗寬 1,600 時，剩下的 200 先分 40 給側欄到上限，其餘各分 80 給詳情與助理。三區最多可拉到 240、330、430。</li>
            <li>視窗寬 2,200 時，三區都能拉到上限，主內容還有 760。</li>
            <li>浮層要在另一側留出至少 48。視窗寬 320 時，即使最小寬是 300，也只會暫時顯示 272，保留先前記住的寬度。</li>
          </TutorialList>
        </ExampleSection>
        </ExampleStack>
    </div>
  ),
}
