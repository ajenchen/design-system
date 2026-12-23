// @anatomy-rationale:
//   Inspector / ColorMatrix / SizeMatrix / StateBehavior N/A — Command 是
//   headless Internal primitive(cmdk passthrough),不被 App 直接消費,而是透過
//   SelectMenu 等外層元件呈現。色彩 / 尺寸 / 狀態都由消費方(SelectMenu / Combobox /
//   PeoplePicker)決定並在各自的 anatomy 詳述。本檔保留 Overview(教結構與
//   消費路徑)+ Accessibility(6-canonical 中適用的 2 個;2026-05-17 per Dim 13 加)。
//   2026-11-21 複查仍成立:command.spec.md「分類」段仍是 Internal primitive、由 SelectMenu 消費;本檔仍只有這兩個 story。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Settings, User, LogOut, FileText, Folder } from 'lucide-react'
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandLoading,
  CommandGroup,
  CommandItem,
} from './command'
import { DocTable, DocText, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { fn } from 'storybook/test'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/Command/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const runCommand = fn().mockName('執行指令')

const PROJECTS = ['設計系統', '行動 App', '資料平台', '客服中心', '計費系統']

// 關鍵字由產品自己管:一打開就帶著上一頁的關鍵字
function PrefilledSearch() {
  const [keyword, setKeyword] = useState('行銷活動')
  return (
    <Command label="搜尋專案">
      <CommandInput placeholder="搜尋專案..." value={keyword} onValueChange={setKeyword} />
      <CommandEmpty>找不到專案</CommandEmpty>
      <CommandList>
        <CommandGroup heading="專案">
          {PROJECTS.map((name) => <CommandItem key={name} startIcon={Folder} onSelect={runCommand}>{name}</CommandItem>)}
        </CommandGroup>
      </CommandList>
    </Command>
  )
}

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="搜尋框與分組結果" description="輸入「設定」試看群組如何收合。只有相鄰的可見群組之間會出現分隔線。">
        <div className="rounded-md border border-border max-w-md overflow-hidden">
          <Command label="搜尋指令">
            <CommandInput placeholder="輸入指令或搜尋..." />
            <CommandEmpty>找不到結果</CommandEmpty>
            <CommandList>
              <CommandGroup heading="常用">
                <CommandItem onSelect={runCommand} startIcon={FileText}>建立新文件</CommandItem>
                <CommandItem onSelect={runCommand} startIcon={FileText}>開啟最近的文件</CommandItem>
                <CommandItem onSelect={runCommand} startIcon={FileText}>查看共用文件</CommandItem>
                <CommandItem onSelect={runCommand} startIcon={Settings} shortcut="⌘,">前往設定</CommandItem>
              </CommandGroup>
              <CommandGroup heading="帳號">
                <CommandItem onSelect={runCommand} startIcon={User}>個人資料</CommandItem>
                <CommandItem onSelect={runCommand} startIcon={LogOut}>登出</CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </div>
      </ExampleSection>

      <ExampleSection title="清單還沒有選項時" description="搜尋框照常可以打字。左邊的專案還在載入；右邊一打開就帶著關鍵字「行銷活動」，把它改成「設計」就找得到。">
        <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
          <div className="w-[280px] rounded-md border border-border overflow-hidden">
            <Command label="搜尋專案（載入中）">
              <CommandInput placeholder="搜尋專案..." />
              <CommandEmpty><CommandLoading label="載入專案中" /></CommandEmpty>
              <CommandList />
            </Command>
          </div>
          <div className="w-[280px] rounded-md border border-border overflow-hidden"><PrefilledSearch /></div>
        </div>
      </ExampleSection>

      <ExampleSection title="結構元件">
        <DocTable>
            <thead><tr><Th>元件</Th><Th>作用</Th></tr></thead>
            <tbody>
              <tr><Td mono>Command</Td><Td>管理搜尋文字與鍵盤反白位置。</Td></tr>
              <tr><Td mono>CommandInput</Td><Td>輸入關鍵字，即時篩選項目。要先帶入關鍵字，或拿關鍵字去後端查詢時，用 value 和 onValueChange 自己管。</Td></tr>
              <tr><Td mono>CommandList</Td><Td>提供可捲動的結果清單。</Td></tr>
              <tr><Td mono>CommandGroup</Td><Td>分組並自動顯示分隔線，可加標題。</Td></tr>
              <tr><Td mono>CommandItem</Td><Td>可執行的項目，透過 onSelect 回報選擇。</Td></tr>
              <tr><Td mono>CommandEmpty</Td><Td>與 CommandList 同層，沒有結果時顯示訊息。</Td></tr>
              <tr><Td mono>CommandLoading</Td><Td>放在 CommandEmpty 裡，選項還在載入時顯示轉圈和 label 的文字。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      {/* 原本一整段 whitespace-pre-line 字串(開頭「詳 command.spec.md」是內部代號、清單是假的)→ 改成真的段落與清單 */}
      <DocText>內嵌清單用 <code>label</code> 命名搜尋框。全域面板預設讀作「搜尋指令」。</DocText>
      <TutorialList>
        <li>搜尋框是 <code>combobox</code>，用 <code>aria-controls</code> 指向 <code>listbox</code>，以 <code>aria-expanded</code> 表示開合。</li>
        <li>項目裡有操作鈕（改名、封存）時，清單改用 <code>grid</code>，每個項目是一列，讀屏才讀得到按鈕。</li>
        <li>搜尋框與清單的 <code>aria-activedescendant</code> 指向同一個反白項目。用滑鼠點選結果時，焦點留在搜尋框。</li>
        <li>上下鍵移動反白，Home 和 End 跳到首尾，Enter 執行。輸入法組字時不觸發指令。</li>
        <li>列尾的按鈕不在 Tab 順序裡。按右方向鍵進到反白那一列的按鈕，在第一顆按左方向鍵回到搜尋框。</li>
        <li>在 <code>CommandDialog</code> 按 Esc 關閉並回到原來的入口。內嵌清單不會關閉。</li>
        <li>空狀態使用 <code>role="presentation"</code>，載入訊息使用 <code>role="status"</code>，都不會當成選項。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
