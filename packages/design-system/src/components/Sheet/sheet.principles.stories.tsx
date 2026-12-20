// @overlay-open-skip: 純閱讀的任務詳情按下才開，初始開啟畫面由展示層 OpenSnapshot 驗證。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetBody } from './sheet'
import { Button } from '@/design-system/components/Button/button'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Sheet/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>從清單<StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">編輯成員詳情</StoryLink>時，可以留著原頁作對照。關閉面板後，才能繼續操作清單。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>流程有多個步驟或需要再開一層面板時，改用獨立頁面。只想告知儲存結果時，用 Toast。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>就近調整少量選項，用 Popover，例如<StoryLink kind="Design System/Components/Popover/展示" name="篩選面板">篩選狀態</StoryLink>。</li>
          <li>只需要做一次重要決定，用 Dialog，例如<StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">確認刪除範圍</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const SidePropRule: Story = {
  name: '詳情從右側展開',
  render: () => (
    <TutorialPage>
      <TutorialRule title="同一份清單的詳情固定從右側開啟" note="保留清單與詳情的相對位置。只要閱讀內容時，可以省略底部操作列。">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="tertiary">查看任務詳情</Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>任務詳情</SheetTitle>
            </SheetHeader>
            <SheetBody className="text-body text-fg-secondary">
              連續輸錯密碼三次後，登入頁沒有顯示鎖定提示。請補上解鎖倒數與重設密碼連結。
            </SheetBody>
          </SheetContent>
        </Sheet>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const HeaderFooterStructureRule: Story = {
  name: '頁首、內容與頁尾',
  render: () => (
    <TutorialPage>
      <p>任務名稱留在頁首，表單只在中間捲動。需要送出時才加頁尾，左邊放取消，右邊放完成動作。</p>
      <TutorialList>
        <li><StoryLink kind="Design System/Components/Sheet/展示" name="建立新專案（右側滑入）">新增資料</StoryLink>時可直接按「建立專案」，有缺漏就回到欄位修正。</li>
        <li><StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">修改資料</StoryLink>時，變更內容後才可儲存。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
