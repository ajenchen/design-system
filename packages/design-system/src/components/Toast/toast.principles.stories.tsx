import type { Meta, StoryObj } from '@storybook/react-vite'
import { toast, Toaster } from './toast'
import { Button } from '@/design-system/components/Button/button'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Toast/設計原則',
  parameters: { layout: 'padded' },
  // Toaster 是 app 層 Provider(toast.spec.md:consumer 在 app root 放一次)—— 放在 story 外層,不當成教學頁裡的一塊
  //(放在 TutorialPage 裡會佔一格塊距,頁尾多出 loose × 2 的空白)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, naturalWidth: true, examplesClassName: 'max-w-md' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>錯過通知也能照常工作時，用 Toast。<StoryLink kind="Design System/Components/Toast/展示" name="點擊觸發通知">匯入資料</StoryLink>只報一次結果。全部完成用 success，略過幾筆用 warning，整批失敗用 error。複製完成用 neutral，已排入佇列用 info。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>純訊息停留 4 秒，帶操作時延長到 10 秒。畫面只留最近 3 則。核准請求要留在待辦清單，Toast 只提供「查看」入口。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>付款失敗要留在帳務頁提醒補繳，用 Alert。</li>
          <li>永久刪除前要等使用者回答，用 Dialog。</li>
          <li>只有一個欄位填錯，用 FieldError 指出要改哪裡。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ActionRule: Story = {
  name: '何時提供復原',
  render: () => (
    <TutorialPage>
      <TutorialRule title="通知消失後，仍要能復原" note="封存後可以到「已封存」找回對話，所以通知裡能放「復原」捷徑。永久刪除無法還原，應在執行前確認。">
        <Button variant="tertiary" onClick={() => toast({
          variant: 'success',
          title: '已封存對話',
          action: { label: '復原', onClick: () => toast({ title: '對話已移回收件匣' }) },
        })}>封存對話</Button>
      </TutorialRule>
    </TutorialPage>
  ),
}
