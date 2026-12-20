// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { toast, Toaster } from './toast'
import { Button } from '@/design-system/components/Button/button'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <p>如果錯過通知也能照常工作，就可以用 Toast。例如<StoryLink kind="Design System/Components/Toast/展示" name="點擊觸發通知">匯入資料</StoryLink>後回報總筆數，詳細結果仍留在匯入紀錄。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>通知會消失，也可能被新通知蓋過。核准請求要留在待辦清單，Toast 只提供「查看」入口。</p>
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

export const VariantRule: Story = {
  name: '變體選擇',
  render: () => (
    <TutorialPage>
      <TutorialRule title="先分清全部成功、部分成功與失敗" note="一次匯入只發一則通知，讓人看出哪些資料需要重送。" />
      <TutorialList>
        <li>success 用於全部完成，例如「已匯入 120 筆」。</li>
        <li>warning 用於部分完成，例如「已匯入 117 筆，略過 3 筆」。</li>
        <li>error 用於操作失敗，例如「無法讀取檔案，未匯入資料」。</li>
      </TutorialList>
      <p>補充進度用 info，例如「匯入作業已排入佇列」。複製連結只需用 neutral 回報，不附操作。</p>
    </TutorialPage>
  ),
}

export const DurationRule: Story = {
  name: '持續時間選擇',
  render: () => (
    <TutorialPage>
      <TutorialRule title="按鈕需要多留操作時間" note="純訊息預設停留 4 秒。附上重試、復原或查看時，會自動延長至 10 秒，讓鍵盤使用者有時間移到按鈕。">
        <StoryLink kind="Design System/Components/Toast/展示" name="點擊觸發通知">比較複製連結與同步失敗的停留時間</StoryLink>
      </TutorialRule>
      <p>延長時間仍可能錯過通知。畫面最多顯示最近 3 則，重要狀態要留在頁面上。</p>
    </TutorialPage>
  ),
}
