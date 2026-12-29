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
        <DocText>要一邊看清單、一邊查看或修改其中一筆時，用 Sheet 從右側打開。清單看得到，關掉面板才能操作。</DocText>
        <TutorialRule title="只讀詳情可以省略頁尾" note="看完按右上角的關閉按鈕或 Esc 離開，不用再放一顆「確定」。">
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
        <DocText>需要送出時，在頁尾左側放取消、右側放主要動作，例如<StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">編輯成員</StoryLink>。存完關閉面板，用 Toast 告知結果。改過還沒儲存就按 ×、Esc 或點外面，會先問要不要放棄。內容很短時可以不放頁尾，做法見 Dialog 的<StoryLink kind="Design System/Components/Dialog/設計原則" name="使用指引">使用指引</StoryLink>。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>開著時還要能操作清單，改用頁面裡<StoryLink kind="Design System/Components/AppShell/展示" name="主側欄佈局 — Linear 式議題追蹤">並排的右側面板</StoryLink>。流程有兩三步，用對話框。超過三步，改用獨立頁面。面板裡要再開一層時，用對話框。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>就近調整少量選項，用 Popover，例如<StoryLink kind="Design System/Components/Popover/展示" name="篩選面板">篩選狀態</StoryLink>。</li>
          <li>只需要做一次重要決定，用 Dialog，例如<StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">確認刪除範圍</StoryLink>。</li>
          <li>新增資料、填的時候不用對照清單，用 Dialog，例如<StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
