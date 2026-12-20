// @story-trait-allow: missing-opensnapshot — 原則頁多個 inline dropdown demo 只為承載規則說明(rule note),
// forced defaultOpen 會讓 多個浮層互疊;overlay open-state 快照由 dropdown-menu.anatomy.stories.tsx
// StateBehavior(defaultOpen)canonical 涵蓋(對齊 hover-card.principles.stories.tsx 同 rationale)。
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  MoreVertical, Copy, Trash2, Share2, Download,
  ArrowUp, Eye,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuLabel,
} from './dropdown-menu'
import { Button } from '@/design-system/components/Button/button'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/DropdownMenu/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


// 範例是一顆打開選單的按鈕:範例維持自然寬度(naturalWidth),不再逐顆寫 self-start(T15)
const TutorialRule = createTutorialRule({ examples: true, naturalWidth: true, examplesClassName: 'max-w-md' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>把次要動作或立即生效的設定收進同一個按鈕。</p>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">複製、編輯或刪除</StoryLink>選完就收起。動作多時，<StoryLink kind="Design System/Components/DropdownMenu/展示" name="群組">按用途分組</StoryLink>。</li>
          <li><StoryLink kind="Design System/Components/DropdownMenu/展示" name="勾選項">調整表格欄位</StoryLink>或<StoryLink kind="Design System/Components/DropdownMenu/展示" name="單選">切換排序</StoryLink>時，選單保持開啟，方便繼續調整。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>儲存、送出等主要動作直接放按鈕。要持續看見各個檢視，用 Tabs。個人資料、設定和登出用 <StoryLink kind="Design System/Components/AccountMenu/展示" name="全域標頭帳號入口">AccountMenu</StoryLink>。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        {/* 分界依 popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」。 */}
        <TutorialList>
          <li>按一下就生效，即使按鈕會顯示新值，仍可用 DropdownMenu 的單選項。</li>
          <li>清單還要搜尋框或底部按鈕，用 SelectMenu。填寫表單欄位用 Select 或 Combobox。</li>
          <li>要按「套用」才生效，用 Popover。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const GroupVsSeparatorRule: Story = {
  name: '分組 vs 分隔線',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="同類動作放在一起"
        note="相鄰的群組會自動加上分隔線。打開選單，比較帳號、團隊和登出三組動作。"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="tertiary">帳號選單</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup>
              <DropdownMenuLabel>我的帳號</DropdownMenuLabel>
              <DropdownMenuItem>個人資料</DropdownMenuItem>
              <DropdownMenuItem>設定</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuGroup>
              <DropdownMenuLabel>團隊</DropdownMenuLabel>
              <DropdownMenuItem>切換 workspace</DropdownMenuItem>
              <DropdownMenuItem>邀請成員</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuGroup>
              {/* 登出可逆,不是破壞性動作 → 不用 text-error(dropdown-menu.spec.md「破壞性動作」只管刪除等不可逆動作;同 AccountMenu 的登出) */}
              <DropdownMenuItem>登出</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </TutorialRule>

      <TutorialRule
        title="同一組裡需要隔開一項，再加分隔線"
        note="把「永久刪除」與常用的剪貼動作隔開，降低誤按的機會。"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="tertiary">檔案操作</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup>
              <DropdownMenuItem>複製</DropdownMenuItem>
              <DropdownMenuItem>剪下</DropdownMenuItem>
              <DropdownMenuItem>貼上</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-error">永久刪除</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const ItemTypeRule: Story = {
  name: '項目類型選擇',
  render: () => {
    const [showStatus, setShowStatus] = React.useState(true)
    const [showAssignee, setShowAssignee] = React.useState(true)
    const [showDue, setShowDue] = React.useState(false)
    const [hideDone, setHideDone] = React.useState(true)
    const [sortBy, setSortBy] = React.useState('created')
    return (
      <TutorialPage>
        <TutorialRule
          title="執行一次動作"
          note="複製連結或下載檔案，選完就關閉選單。"
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="tertiary">檔案操作</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem startIcon={Copy} shortcut="⌘C">複製連結</DropdownMenuItem>
              <DropdownMenuItem startIcon={Download}>下載</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem startIcon={Trash2} shortcut="⌫" className="text-error">刪除</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TutorialRule>

        <TutorialRule
          title="同一組可以選多項，用勾選框"
          note="試著連續勾選幾個欄位。每次都立即生效，選單保持開啟。"
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              {/* 欄位顯示 = DataTable 正式元件的同一個動作(data-table-column-visibility-panel.tsx 標題「欄位顯示」、Eye 圖示);
                  2026-10-20 前用漏斗(Filter = 篩選列,不是選欄位)且字是「顯示欄位」(獨立驗證 OV-V07) */}
              <Button variant="tertiary" startIcon={Eye}>欄位顯示</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>表格欄位</DropdownMenuLabel>
              <DropdownMenuCheckboxItem checked={showStatus} onCheckedChange={setShowStatus}>狀態</DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={showAssignee} onCheckedChange={setShowAssignee}>指派者</DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={showDue} onCheckedChange={setShowDue}>到期日</DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TutorialRule>

        <TutorialRule
          title="獨立設定用開關"
          note="點「隱藏已完成和已取消」整列就能切換。開關只顯示狀態，不會另外取得焦點。"
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="tertiary" startIcon={MoreVertical} aria-label="任務列表選項" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuGroup>
                <DropdownMenuItem startIcon={Download}>匯出 CSV</DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuGroup>
                <DropdownMenuCheckboxItem indicator="switch" checked={hideDone} onCheckedChange={setHideDone}>隱藏已完成和已取消</DropdownMenuCheckboxItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </TutorialRule>

        <TutorialRule
          title="同一組只能選一項，用單選"
          note="切換排序方式，底色會移到新選項，選單保持開啟。"
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="tertiary" startIcon={ArrowUp}>排序方式</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>依以下排序</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={sortBy} onValueChange={setSortBy}>
                <DropdownMenuRadioItem value="created">建立時間</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="updated">最後更新</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="priority">優先級</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const DestructiveRule: Story = {
  name: '破壞性動作規則',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="把不可復原的動作放在最後"
        note="用分隔線隔開「永久刪除」。垃圾桶圖示和文字一起標紅，快捷鍵維持次要顏色。"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="tertiary" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem startIcon={Copy}>複製</DropdownMenuItem>
            <DropdownMenuItem startIcon={Share2}>分享</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem startIcon={Trash2} shortcut="⌫" className="text-error">
              永久刪除
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const SuffixRule: Story = {
  name: '後綴使用規則',
  render: () => (
    <TutorialPage>
      <p>可用<StoryLink kind="Design System/Components/DropdownMenu/展示" name="後綴">數字顯示留言數，或用圖示標明外開連結</StoryLink>。<StoryLink kind="Design System/Components/DropdownMenu/展示" name="子選單">還有下一層選項</StoryLink>時，選單會自動顯示箭頭。</p>
      <TutorialRule
        title="每列只補一種提示"
        note="選擇顯示快捷鍵時，省略其他提示。選單只提示按法，應用程式仍要處理按鍵。"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="tertiary">檔案</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem shortcut="⌘N">新增</DropdownMenuItem>
            <DropdownMenuItem shortcut="⌘O">開啟</DropdownMenuItem>
            <DropdownMenuItem shortcut="⌘S">儲存</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TutorialRule>
    </TutorialPage>
  ),
}
