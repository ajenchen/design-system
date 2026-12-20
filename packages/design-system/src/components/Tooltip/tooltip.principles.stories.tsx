// @principles-rationale: Merged WhenToUse + VsHoverCardRule + NotForEssentialInfoRule
// into a single `UsageGuidance` story (3 sections) per 2026-04-26 user mandate to
// consolidate decision-related stories. NeedsTooltipRule kept as separate principle.
// @overlay-open-skip: 2026-12-11 BL-026 —— 本檔為設計原則頁:提示要滑過才出現,本頁多則規則並排,全部預設打開會互相蓋住、也不是使用者看到的樣子;
// 「不把關鍵資訊只放在 tooltip」那則的確認框是模態浮層,讀者看的 story 一律按了才開(story-rules.md「預設開啟的模態浮層 story」)。
// 提示打開的樣子由 tooltip.stories.tsx「基本用法」與 tooltip.anatomy.stories.tsx(defaultOpen)拍;開著的 sm 確認框由 dialog.stories.tsx 的 test-only「開啟狀態」拍。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Save } from 'lucide-react'
import { Tooltip, TooltipTrigger, TooltipContent } from './tooltip'
import { Button } from '@/design-system/components/Button/button'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Tag } from '@/design-system/components/Tag/tag'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Tooltip/設計原則',
  parameters: { layout: 'padded' },
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>已看得懂操作，只想確認細節。例如<StoryLink kind="Design System/Components/Tooltip/展示" name="基本用法">套用品牌時會改哪些設定</StoryLink>。</li>
          <li>補充<StoryLink kind="Design System/Components/Tooltip/展示" name="非 Button 元素">停權日期</StoryLink>這類細節時，讓鍵盤也能停在標記上。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="操作後果要在確認前看得到"
          note="直接按「刪除帳號」試試。即使略過提示，仍能在確認框讀到無法復原的警告。"
        >
          {/* 觸發鈕照 button.spec.md「danger prop」:後面還有一層確認 → secondary + danger;按了開確認框,警告寫在框裡(本則要教的正確位置) */}
          <Dialog>
            {/* TooltipTrigger 放最內側:放外側時它的 data-state(closed / delayed-open)蓋掉 DialogTrigger 的 open / closed
                (lib/toggle-under-tooltip.tsx 檔頭「把 TooltipTrigger 放最內側」;scripts/gates/browser/context-menu-invariant.mjs Z2) */}
            <Tooltip>
              <DialogTrigger asChild>
                <TooltipTrigger asChild>
                  <Button variant="secondary" danger>刪除帳號</Button>
                </TooltipTrigger>
              </DialogTrigger>
              <TooltipContent>此動作會永久刪除所有資料且無法復原</TooltipContent>
            </Tooltip>
            <DialogContent width="sm">
              <DialogHeader>
                <DialogTitle>是否永久刪除帳號</DialogTitle>
              </DialogHeader>
              <DialogBody>
                <p>此動作會永久刪除所有資料且無法復原。</p>
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="tertiary">取消</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="primary" danger onClick={() => toast({ variant: 'success', title: '帳號已刪除' })}>永久刪除</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TutorialRule>
        <TutorialRule title="錯誤訊息留在欄位下方" note="游標移開後，使用者還需要對照錯誤訊息修正內容。" />
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>標題旁用 <StoryLink kind="Design System/Components/InfoTooltip/展示" name="區塊標題旁">InfoTooltip</StoryLink>，欄位直接用<StoryLink kind="Design System/Components/Field/展示" name="標籤旁的說明圖示">標籤內建的說明圖示</StoryLink>。</li>
          <li>滑過姓名要看名片或開啟連結，用 <StoryLink kind="Design System/Internal/HoverCard/設計原則" name="使用指引">HoverCard</StoryLink>。要按一下再調整設定，用 Popover。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const NeedsTooltipRule: Story = {
  name: '何時需要工具提示',
  render: () => (
    <TutorialPage>
      <TutorialRule title="圖示需要名稱，文字按鈕已經有了" note="移到兩個儲存按鈕上比較。圖示鈕會自動顯示 aria-label，文字鈕不用重複提示「儲存」。">
        <Button variant="tertiary" size="sm" iconOnly startIcon={Save} aria-label="儲存" onClick={() => toast({ variant: 'success', title: '已儲存' })} />
        <Button variant="tertiary" size="sm" onClick={() => toast({ variant: 'success', title: '已儲存' })}>儲存</Button>
      </TutorialRule>
      <TutorialRule title="只有名稱顯示不全時才補全文" note="滑過兩個專案名稱，或按 Tab。只有截斷的 Tag 會顯示全文。">
        <Tag color="neutral">官網改版</Tag>
        <Tag color="neutral">2026 亞洲市場品牌改版與官網重構專案</Tag>
      </TutorialRule>
    </TutorialPage>
  ),
}
