// @anatomy-rationale:
//   ColorMatrix / SizeMatrix / Inspector N/A —— 選單的外觀、尺寸、項目狀態全是 DropdownMenu 的(context-menu.spec.md「定位」),
//   看 DropdownMenu「設計規格」那幾則;本元件沒有自己的 variant / size / color。
//   本檔保留 Overview + StateBehavior(怎麼打開、開在哪裡、怎麼收起)+ Accessibility 三則。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Archive, FolderInput, Link } from 'lucide-react'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from './context-menu'
import { DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

const meta: Meta = {
  title: 'Design System/Components/ContextMenu/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>Anatomy</H3>
        <Desc>
          三個零件:<code>ContextMenu</code>(開關與這一次的錨點)、<code>ContextMenuTrigger</code>(收右鍵 / 長按 / Shift+F10 / 選單鍵的那一塊,通常 asChild 合到列或分頁鈕上)、
          <code>ContextMenuContent</code>(= DropdownMenuContent)。選單裡的項目一律用 DropdownMenu 的零件。
        </Desc>
        <pre className="text-caption text-fg-secondary">{`ContextMenu
  ContextMenuTrigger asChild → <列 / 分頁鈕 / 卡片>
  ContextMenuContent
    DropdownMenuItem / CheckboxItem / RadioGroup / Sub / Label / Separator / Group`}</pre>
      </div>

      <div>
        <H3>Props 速查</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>零件</Th><Th>Prop</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>ContextMenu</Td><Td mono>onOpenChange</Td><Td mono>—</Td><Td>開關變化;沒有 open / defaultOpen(右鍵選單一定是使用者在某個位置打開的)</Td></tr>
              <tr><Td mono>ContextMenu</Td><Td mono>modal</Td><Td mono>false</Td><Td>同 DropdownMenu:外面第一下點擊同時收起選單並命中目標</Td></tr>
              <tr><Td mono>ContextMenuTrigger</Td><Td mono>asChild</Td><Td mono>false</Td><Td>合到唯一的子元素上;不傳 = 包一個 span</Td></tr>
              <tr><Td mono>ContextMenuTrigger</Td><Td mono>disabled</Td><Td mono>false</Td><Td>右鍵 / 長按 / 選單鍵都不開,瀏覽器自己的右鍵選單照常</Td></tr>
              <tr><Td mono>ContextMenuContent</Td><Td mono>size / minWidth / maxHeight</Td><Td mono>同 DropdownMenuContent</Td><Td>不收 side / align / sideOffset:開在哪裡由元件決定(下一則)</Td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

// 打開方式 × 位置 × 收起:本元件唯一跟 DropdownMenu 不同的地方。示範區是一張看板卡片,在上面按右鍵 / 聚焦後按 Shift+F10。
export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>打開方式與位置</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>打開方式</Th><Th>錨點</Th><Th>選單位置</Th><Th>焦點</Th></tr></thead>
            <tbody>
              <tr><Td>右鍵</Td><Td>指標那一個點</Td><Td mono>side=right · sideOffset=2 · align=start</Td><Td>進選單本身,不反白任何一項</Td></tr>
              <tr><Td>觸控 / 筆長按 700ms</Td><Td>手指那一個點</Td><Td>同右鍵</Td><Td>同右鍵;放開手指那一下 click 不算點擊</Td></tr>
              <tr><Td>Shift+F10 / 選單鍵</Td><Td>焦點元素的起始邊</Td><Td mono>side=bottom · sideOffset=8 · align=start</Td><Td>第一項</Td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>收起</H3>
        <Desc>同 DropdownMenu(Esc 一次一層、Tab 收起並往下走、選了項目、點外面),多一條:在選單外面捲動(滾輪、手指拖)收起 —— 錨點是固定在視窗上的一點,內容捲走後選單會指著別的東西。</Desc>
      </div>

      <div>
        <H3>試試看</H3>
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div
              tabIndex={0}
              role="group"
              aria-label="任務卡片:結帳頁加入 Apple Pay"
              data-probe="task-card"
              className="flex w-72 flex-col gap-1 rounded-md border border-border bg-surface-raised p-[var(--layout-space-loose)]"
            >
              <span className="text-body font-medium text-foreground">結帳頁加入 Apple Pay</span>
              <span className="text-caption text-fg-secondary">Alan Chen · 截止 2026-07-18</span>
            </div>
          </ContextMenuTrigger>
          <ContextMenuContent>
            <DropdownMenuItem startIcon={FolderInput}>移到…</DropdownMenuItem>
            <DropdownMenuItem startIcon={Link}>複製連結</DropdownMenuItem>
            <DropdownMenuItem startIcon={Archive}>封存</DropdownMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      </div>
    </div>
  ),
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="overflow-x-auto">
      <table className="text-caption border-collapse">
        <thead><tr><Th>項目</Th><Th>行為</Th></tr></thead>
        <tbody>
          <tr><Td>選單</Td><Td>DropdownMenu 的 role=menu + menuitem*;鍵盤(方向鍵、首字、Enter / Space、→ ←)同 DropdownMenu</Td></tr>
          <tr><Td>觸發區</Td><Td>本身不加 ARIA(同 Radix ContextMenuTrigger);透明錨點 aria-hidden、指標穿透、不在 Tab 路上</Td></tr>
          <tr><Td>Shift+F10 / 選單鍵</Td><Td>焦點在觸發區裡時打開,第一項取得焦點</Td></tr>
          <tr><Td>Esc</Td><Td>只關最內層;關掉主選單時焦點回開啟者(右鍵 / 選單鍵當下的那個可聚焦元素)</Td></tr>
          <tr><Td>Tab / Shift+Tab</Td><Td>收起全部層,焦點從開啟者往下 / 往上走一站;右鍵點在不能聚焦的地方 → 從被點的元素在文件裡的位置算</Td></tr>
          <tr><Td>點外面</Td><Td>收起,焦點留在點的地方</Td></tr>
          <tr><Td>在外面捲動</Td><Td>收起,焦點回開啟者但不把頁面捲回去</Td></tr>
          <tr><Td>可見入口</Td><Td>右鍵選單平常看不到:同一組動作另放一個看得到的入口(列上 ⋯、工具列按鈕)</Td></tr>
        </tbody>
      </table>
    </div>
  ),
}
