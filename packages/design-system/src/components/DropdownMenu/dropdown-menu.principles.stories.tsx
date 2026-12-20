// @story-trait-allow: missing-opensnapshot — 原則頁多個 inline dropdown demo 只為承載規則說明(rule note),
// forced defaultOpen 會讓 多個浮層互疊;overlay open-state 快照由 dropdown-menu.anatomy.stories.tsx
// StateBehavior(defaultOpen)canonical 涵蓋(對齊 hover-card.principles.stories.tsx 同 rationale)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MoreVertical, Copy, Trash2, Share2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
        <p>把次要動作或立即生效的設定收進同一個按鈕。要讓選單關閉後還看得到設定，可把目前的值寫在按鈕上。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>儲存、送出等主要動作直接放按鈕。要持續看見各個檢視，用 Tabs。個人資料、設定和登出用 <StoryLink kind="Design System/Components/AccountMenu/展示" name="全域標頭帳號入口">AccountMenu</StoryLink>。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        {/* 分界依 popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」。 */}
        <TutorialList>
          <li>操作針對某一列，且該列已有點擊用途時，可另提供<StoryLink kind="Design System/Components/ContextMenu/展示" name="檔案清單右鍵">右鍵選單</StoryLink>。</li>
          <li>清單還要搜尋框或底部按鈕，用 SelectMenu。填寫表單欄位用 Select 或 Combobox。</li>
          <li>要按「套用」才生效，用 Popover。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const GroupVsSeparatorRule: Story = {
  name: '何時加分隔線',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>用途不同就分組。例如<StoryLink kind="Design System/Components/DropdownMenu/展示" name="群組">立即下載與排程匯出</StoryLink>。相鄰群組已有分隔線，不必再加。</li>
        <li>同一組內想隔開容易誤按的動作，才手動加分隔線，例如<StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">把刪除和編輯隔開</StoryLink>。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const ItemTypeRule: Story = {
  name: '執行動作或調整設定',
  render: () => (
    <TutorialPage>
      <p>執行一次的動作，例如<StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">複製</StoryLink>，選完就收起。以下設定立即生效，選單保持開啟。</p>
      <TutorialList>
        <li>可同時選多項，用勾選框，例如<StoryLink kind="Design System/Components/DropdownMenu/展示" name="勾選項">挑選要顯示的欄位</StoryLink>。</li>
        <li>獨立的開或關，用開關，例如<StoryLink kind="Design System/Components/DropdownMenu/展示" name="開關項">全寬顯示</StoryLink>。</li>
        <li>同一組只能選一項，用單選，例如<StoryLink kind="Design System/Components/DropdownMenu/展示" name="單選">切換排序方式</StoryLink>。</li>
      </TutorialList>
    </TutorialPage>
  ),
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
