// @overlay-open-skip: 純閱讀的任務詳情按下才開，初始開啟畫面由展示層 sheet.stories.tsx 的 OpenSnapshot 驗證。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetBody } from './sheet'
import { Button } from '@/design-system/components/Button/button'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <DocText>需要對照原清單時，讓詳情固定從右側開啟。關掉面板後才能操作清單。</DocText>
        <TutorialRule title="只讀詳情可以省略頁尾" note="標題固定在上方，內容太長時只捲動中間。">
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
        <DocText>需要送出時，在頁尾左側放取消、右側放主要動作。<StoryLink kind="Design System/Components/Sheet/展示" name="建立新專案（右側滑入）">建立專案</StoryLink>可先送出再補正，<StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">編輯成員</StoryLink>則改過資料才能儲存。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>流程有多個步驟或需要再開一層面板時，改用獨立頁面。只想告知儲存結果時，用 Toast。</DocText>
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
