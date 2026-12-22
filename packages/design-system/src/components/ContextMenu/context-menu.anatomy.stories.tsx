// @anatomy-rationale:
//   ColorMatrix / SizeMatrix / Inspector N/A —— 選單的外觀、尺寸、項目狀態全是 DropdownMenu 的(context-menu.spec.md「定位」),
//   看 DropdownMenu「設計規格」那幾則;本元件沒有自己的 variant / size / color。
//   本檔保留 Overview + StateBehavior(怎麼打開、開在哪裡、怎麼收起)+ Accessibility 三則。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Archive, FolderInput, Link } from 'lucide-react'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from './context-menu'
import { DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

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
        <H3>觸發區與選單</H3>
        <Desc>
          <code>ContextMenu</code> 管理開關與位置。用 <code>ContextMenuTrigger</code> 指定觸發區，將選項放入 <code>ContextMenuContent</code>。
          選項沿用 DropdownMenu 的<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="尺寸對照表">尺寸</StoryLink>和<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="色彩對照表">狀態色彩</StoryLink>。
        </Desc>
        <pre className="text-caption text-fg-secondary">{`ContextMenu
  ContextMenuTrigger asChild → <列 / 分頁鈕 / 卡片>
  ContextMenuContent
    DropdownMenuItem / CheckboxItem / RadioGroup / Sub / Label / Separator / Group`}</pre>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>零件</Th><Th>Prop</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>ContextMenu</Td><Td mono>onOpenChange</Td><Td mono>—</Td><Td>開關變化時通知。開啟位置由操作決定，不提供 open 或 defaultOpen。</Td></tr>
              <tr><Td mono>ContextMenu</Td><Td mono>modal</Td><Td mono>false</Td><Td>點選單外的按鈕會同時收起選單並觸發該按鈕。</Td></tr>
              <tr><Td mono>ContextMenuTrigger</Td><Td mono>asChild</Td><Td mono>false</Td><Td>將觸發行為加到唯一的子元素上，預設包一層 span。</Td></tr>
              <tr><Td mono>ContextMenuTrigger</Td><Td mono>disabled</Td><Td mono>false</Td><Td>停用自訂選單，保留瀏覽器原有的右鍵選單。</Td></tr>
              <tr><Td mono>ContextMenuContent</Td><Td mono>size / minWidth / maxHeight</Td><Td mono>同 DropdownMenuContent</Td><Td>位置由元件決定，無法指定 side、align 或 sideOffset。</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>打開方式</Th><Th>錨點</Th><Th>選單位置</Th><Th>焦點</Th></tr></thead>
            <tbody>
              <tr><Td>右鍵</Td><Td>指標位置</Td><Td mono>side=right · sideOffset=2 · align=start</Td><Td>選單本身，未選取任何項目</Td></tr>
              <tr><Td>觸控 / 筆長按 700ms</Td><Td>按下位置</Td><Td>同右鍵</Td><Td>同右鍵。放開時不觸發點擊。</Td></tr>
              <tr><Td>Shift+F10 / 選單鍵</Td><Td>焦點元素的起始邊</Td><Td mono>side=bottom · sideOffset=8 · align=start</Td><Td>第一項</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>收起</H3>
        <Desc>選擇一般動作、點擊外部或在外部捲動，都會收起選單。捲動時收起能避免選單停在原處，指向另一筆資料。</Desc>
      </div>

      <div>
        <H3>在卡片上按右鍵，或聚焦後按 Shift+F10</H3>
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
    <ScrollArea>
      <table className="text-caption border-collapse">
        <thead><tr><Th>項目</Th><Th>行為</Th></tr></thead>
        <tbody>
          <tr><Td>選單</Td><Td>沿用 DropdownMenu 的 <code>role="menu"</code> 和各類選項角色。用方向鍵或首字移動，Enter 或空白鍵選取。</Td></tr>
          <tr><Td>觸發區</Td><Td>保留觸發元素原有語意。定位用的透明元素設為 aria-hidden，不攔截點擊或取得焦點。</Td></tr>
          <tr><Td>Shift+F10 / 選單鍵</Td><Td>焦點在觸發區時開啟選單，第一項取得焦點。</Td></tr>
          <tr><Td>Esc</Td><Td>每次關閉一層。關閉主選單時，焦點回到開啟者。</Td></tr>
          <tr><Td>Tab / Shift+Tab</Td><Td>收起所有層。焦點移到開啟者的下一站或上一站。開啟處無法聚焦時，從該元素在文件裡的位置算起。</Td></tr>
          <tr><Td>點外面</Td><Td>收起選單，焦點留在點擊處。</Td></tr>
          <tr><Td>在外面捲動</Td><Td>收起選單。焦點回到開啟者，頁面維持捲動後的位置。</Td></tr>
          <tr><Td>可見入口</Td><Td>同一組動作也要能從列尾或工具列按鈕開啟。</Td></tr>
        </tbody>
      </table>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  ),
}
