// @anatomy-rationale:
//   ColorMatrix N/A — 工具列沿用頁面底色，沒有色彩變體，見 bulk-action-bar.spec.md「視覺與動畫」。
//   SizeMatrix N/A — 高度由按鈕和內距撐開，見 bulk-action-bar.spec.md「為何無 SizeMatrix」。
//   StateBehavior 集中在 Overview 的顯示條件與 Inspector 的互動範例。
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Trash2, Archive, Download } from 'lucide-react'
import { BulkActionBar } from './bulk-action-bar'
import { Alert } from '@/design-system/components/Alert/alert'
import { Button } from '@/design-system/components/Button/button'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { StatusInfoIcon } from '@/design-system/patterns/element-anatomy/status-icon'
// 說明頁的小標 / 說明用設計規格頁共用的那一份(typography.spec.md「文件樣式」);2026-11-15 前本檔自抄一份。
// 只動說明頁的小標與說明文字,BulkActionBar 元件本身與各則範例的長相不動(user 2026-10-21「bulkactionbar原本就是正確正常的，你他媽不要給我改壞喔」
// 講的是元件本身與範例 —— user 2026-11-15 更正 AI 把它讀成「整頁一律不動」)

import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

const meta: Meta = {
  title: 'Design System/Components/BulkActionBar/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack className="max-w-3xl">
      <ExampleSection
        title="清除、選取數量與批次動作"
        description={<>按鈕使用 <code>md</code> 和 <code>tertiary</code>，間距 8px。水平內距為 <code>--layout-space-loose</code>，垂直為 <code>--layout-space-tight</code>。整列含上框線，在 md 和 lg 密度下分別高 57px、69px。</>}
      >
        <div className="border border-divider rounded-md">
          <BulkActionBar
            selection={['a', 'b', 'c']}
            actions={
              <>
                <Button variant="tertiary" size="md" startIcon={Archive}>封存</Button>
                <Button variant="tertiary" size="md" startIcon={Download}>匯出</Button>
                <Button variant="tertiary" size="md" startIcon={Trash2}>刪除</Button>
              </>
            }
            onClearSelection={() => {}}
          />
        </div>
      </ExampleSection>

      <ExampleSection
        title="顯示條件"
        description={<>當 <code>selection</code> 有項目或 <code>totalSelected</code> 大於零，就顯示操作列。傳入總數時優先顯示該數字，否則顯示選取清單的長度。</>}
      >
      </ExampleSection>

      <ExampleSection
        title="擴選提示列"
        description={<>操作列上方放 <code>Alert</code>，設定 <code>variant="neutral"</code> 和 <code>placement="fixed"</code>，讓它橫跨整寬並留在頁面裡。在標題內用 <code>Button</code> 的 <code>inline</code> 連結提供跨頁選取。</>}
      >
        <div className="border border-divider rounded-md overflow-hidden">
          <Alert
            variant="neutral"
            icon={StatusInfoIcon}
            placement="fixed"
            dismissible={false}
            title={
              <>
                已選取本頁全部 50 個。{' '}
                <Button variant="link" inline>點此選取全部 5,370 個項目</Button>
              </>
            }
          />
          <div className="border-t border-divider">
            <BulkActionBar
              selection={Array.from({ length: 50 }, (_, i) => `f-${i}`)}
              actions={<Button variant="tertiary" size="md" startIcon={Download}>下載</Button>}
              onClearSelection={() => {}}
            />
          </div>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => <InspectorInner />,
}

function InspectorInner() {
  const [selectionCount, setSelectionCount] = useState(3)

  return (
    <div className="grid grid-cols-[280px_1fr] gap-6 max-md:grid-cols-1 max-w-4xl">
      <div className="flex flex-col gap-4">
        {/* 多選一的控制列消費 SegmentedControl(button.spec.md「何時不用」多選一 → SegmentedControl;同 item-anatomy.stories.tsx Inspector)——
            2026-10-21 前畫成一排 Button、選中那顆換成 primary:選中不是 variant(action-bar.spec.md「業務操作」、pagination.spec.md「vs Button secondary」) */}
        <ControlGroup label="selection.length">
          <SegmentedControl size="sm" aria-label="selection.length" value={String(selectionCount)} onValueChange={(v) => setSelectionCount(Number(v))}>
            {[0, 3, 15, 50].map(n => <SegmentedControlItem key={n} value={String(n)}>{n}</SegmentedControlItem>)}
          </SegmentedControl>
        </ControlGroup>
      </div>

      <div className="border border-divider rounded-md bg-canvas">
        <BulkActionBar
          selection={Array.from({ length: selectionCount }, (_, i) => `r-${i}`)}
          actions={
            <>
              <Button variant="tertiary" size="md" startIcon={Archive}>封存</Button>
              <Button variant="tertiary" size="md" startIcon={Trash2}>刪除</Button>
            </>
          }
          onClearSelection={() => setSelectionCount(0)}
        />
      </div>
    </div>
  )
}

function ControlGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <SpecLabel>{label}</SpecLabel>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  )
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleStack className="max-w-3xl">
      <ExampleSection title="讀屏名稱與角色" paragraph>
        <TutorialList>
          <li>操作列預設名稱為「批次操作」，清除按鈕為「清除選取」。其他動作需提供文字或 <code>aria-label</code>。</li>
          <li>含清除在內有三個以上控制項時，使用 <code>role="toolbar"</code>。少於三個則使用 <code>role="group"</code>，各自接受 Tab 聚焦。</li>
          <li>擴選提示列用 Alert(自帶 <code>role="status"</code> + <code>aria-live="polite"</code>)</li>
        </TutorialList>
      </ExampleSection>

      <ExampleSection title="鍵盤操作" paragraph>
        <TutorialList>
          <li>在操作列與清單的共同外層監聽 Esc，呼叫 <code>onClearSelection</code>，不要監聽整個頁面。清空後，若焦點仍在操作列，元件會將焦點還給進入前的控制項。</li>
          <li>工具列只停一次 Tab。左右鍵移動焦點，Home 和 End 前往首尾，不循環。</li>
          <li>提示列的句中連結是 <code>{'<Button variant="link" inline>'}</code>(原生 button),Tab 停得到、Enter / 空白觸發</li>
        </TutorialList>
      </ExampleSection>

      <ExampleSection
        title="說明停用原因"
        description={<>缺少權限時，保留停用的「刪除」按鈕。用 <code>disabledReason</code> 說明所需權限，滑過或用方向鍵聚焦就能查看。</>}
      >
        <div className="border border-divider rounded-md">
          <BulkActionBar
            selection={['a', 'b', 'c']}
            actions={
              <>
                <Button variant="tertiary" size="md" startIcon={Archive}>封存</Button>
                <Button variant="tertiary" size="md" startIcon={Trash2} disabled disabledReason="只有專案管理員可以刪除檔案">刪除</Button>
              </>
            }
            onClearSelection={() => {}}
          />
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}
