// @anatomy-rationale:
//   ColorMatrix N/A — BulkActionBar 無 contrast 底色 / 無顏色變體(spec「無底色 contrast」)。
//   SizeMatrix N/A — 高度 padding-based(`px-loose py-tight`)+ md Buttons 自然撐高,本元件無 size prop。
//   StateBehavior 集中在 Overview 的顯示條件與 Inspector 的互動範例。
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Trash2, Archive, Download, Info } from 'lucide-react'
import { BulkActionBar } from './bulk-action-bar'
import { Alert } from '@/design-system/components/Alert/alert'
import { Button } from '@/design-system/components/Button/button'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
// 說明頁的小標 / 說明用設計規格頁共用的那一份(標題 ↔ 說明 2px、標題區 → 內容看底下幾塊);2026-11-15 前本檔自抄一份(mb-1 / mb-3 寫死,不跟密度)。
// 只動說明頁的小標與說明文字,BulkActionBar 元件本身與各則範例的長相不動(user 2026-10-21「bulkactionbar原本就是正確正常的，你他媽不要給我改壞喔」
// 講的是元件本身與範例 —— user 2026-11-15 更正 AI 把它讀成「整頁一律不動」)
import { H3, Desc } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

const meta: Meta = {
  title: 'Design System/Components/BulkActionBar/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-8 max-w-3xl">
      <section>
        <H3>清除、選取數量與批次動作</H3>
        <Desc>
          按鈕使用 <code>md</code> 和 <code>tertiary</code>，間距 8px。水平內距為 <code>--layout-space-loose</code>，垂直為 <code>--layout-space-tight</code>。
          整列含上框線，在 md 和 lg 密度下分別高 57px、69px。
        </Desc>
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
      </section>

      <section>
        <H3>顯示條件</H3>
        <Desc>當 <code>selection</code> 有項目或 <code>totalSelected</code> 大於零，就顯示操作列。傳入總數時優先顯示該數字，否則顯示選取清單的長度。</Desc>
      </section>

      <section>
        <H3>擴選提示列</H3>
        <Desc>
          操作列上方放 <code>Alert</code>，設定 <code>variant="neutral"</code> 和 <code>placement="fixed"</code>。在標題內用 <code>Button</code> 的 <code>inline</code> 連結提供跨頁選取。
        </Desc>
        <div className="border border-divider rounded-md overflow-hidden">
          <Alert
            variant="neutral"
            icon={Info}
            placement="fixed"
            dismissible={false}
            title={
              <>
                已選取本頁全部 50 個。{' '}
                <Button variant="link" inline>點此選取全部 5370 個項目</Button>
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
      </section>
    </div>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => <InspectorInner />,
}

function InspectorInner() {
  const [selectionCount, setSelectionCount] = useState(3)

  return (
    <div className="grid grid-cols-[280px_1fr] gap-6 max-w-4xl">
      <div className="flex flex-col gap-4 text-caption">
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
      <span className="text-fg-muted">{label}</span>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  )
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="flex flex-col gap-6 max-w-3xl text-body">
      <section>
        <H3 paragraph>讀屏名稱與角色</H3>
        <ul className="list-disc list-inside text-caption text-fg-secondary space-y-1">
          <li>操作列預設名稱為「批次操作」，清除按鈕為「清除選取」。其他動作需提供文字或 <code>aria-label</code>。</li>
          <li>含清除在內有三個以上控制項時，使用 <code>role="toolbar"</code>。少於三個則使用 <code>role="group"</code>，各自接受 Tab 聚焦。</li>
          <li>擴選提示列用 Alert(自帶 <code>role="status"</code> + <code>aria-live="polite"</code>)</li>
        </ul>
      </section>

      <section>
        <H3 paragraph>鍵盤操作</H3>
        <ul className="list-disc list-inside text-caption text-fg-secondary space-y-1">
          <li>頁面可監聽 Esc 並呼叫 <code>onClearSelection</code>。清空後，若焦點仍在操作列，元件會將焦點還給進入前的控制項。</li>
          <li>工具列只停一次 Tab。左右鍵移動焦點，Home 和 End 前往首尾，不循環。</li>
          <li>提示列的句中連結是 <code>{'<Button variant="link" inline>'}</code>(原生 button),Tab 停得到、Enter / 空白觸發</li>
        </ul>
      </section>

      <section>
        <H3>說明停用原因</H3>
        <Desc>
          缺少權限時，保留停用的「刪除」按鈕。用 <code>disabledReason</code> 說明所需權限，滑過或用方向鍵聚焦就能查看。
        </Desc>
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
      </section>
    </div>
  ),
}
