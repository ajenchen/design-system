import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Textarea } from './textarea'
import { Input } from '@/design-system/components/Input/input'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { useFormValidation } from '@/design-system/components/Field/use-form-validation'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Textarea/設計原則',
  parameters: { layout: 'padded' },
  // 範例的送出成功跳 Toast(form-validation.spec.md「Submit 成功宣告」);Toaster 一頁一個,放 decorators(同 Toast 設計原則頁)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── 定位與分界 ───────────────────────────────────────────────────────────────

// 需要填的只有這一欄 → 空白時「送出」停用(form-validation.spec.md「Submit Button 狀態」第三列;hook 的 soleRequiredField 算)。
// 送出 = 跳通知、清空(稽核 L074 接上行為);清空讓送出鈕停用的那一刻,焦點留在送出鈕上(Button 可聚焦的停用)
function ReportIssueExample() {
  const form = useFormValidation({
    initialValues: { report: '' },
    soleRequiredField: 'report',
    onSubmit: (): void => {
      toast({ variant: 'success', title: '問題已送出' })
      form.reset()
    },
  })
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <Textarea rows={4} placeholder="描述這個問題的發生步驟、預期行為、實際行為…" aria-label="問題描述" {...form.getInputProps('report')} />
      <ButtonGroup>
        <Button variant="primary" disabled={form.submitDisabled} onClick={() => void form.handleSubmit()}>送出</Button>
      </ButtonGroup>
    </div>
  )
}

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [title, setTitle] = React.useState('')
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <TutorialList>
            <li>留言或問題回報需要<StoryLink kind="Design System/Components/Textarea/展示" name="多行輸入與字數限制">分行輸入</StoryLink>，按 Enter 換行。拖曳右下角只會改變高度，寬度跟著表單。</li>
            <li>表單裡的備註用 Field 加上標籤和說明。現在還不能填時，把原因和何時能填寫在欄位下方，不要只放在滑過才出現的提示。長文編輯可讓輸入區<StoryLink kind="Design System/Components/Textarea/展示" name="撐滿對話框的高度">用滿對話框空間</StoryLink>。</li>
          </TutorialList>
          <TutorialRule title="回報問題" note="把重現步驟、預期結果和實際結果分成三段。送出鈕放在框的下方，說明圖示放在標籤旁，框內只留給文字。">
            <ReportIssueExample />
          </TutorialRule>
        </UsageSection>

        <UsageSection kind="whenNot">
          <TutorialRule title="專案名稱只容許一行" note="在兩個欄位分別按 Enter。即使初始只顯示一行，Textarea 仍能輸入換行。">
            <ExampleGroup>
              <ExampleCaption>✅ 用 Input 限制為單行</ExampleCaption>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="輸入專案名稱"
                aria-label="專案名稱"
              />
            </ExampleGroup>
            <ExampleGroup>
              <ExampleCaption warn>❌ 用一行高的 Textarea 限制行數</ExampleCaption>
              <Textarea rows={1} placeholder="輸入專案名稱" aria-label="專案名稱（Textarea 誤用）" />
            </ExampleGroup>
          </TutorialRule>
        </UsageSection>

        <UsageSection kind="siblings">
          <TutorialList>
            <li>多行純文字用 Textarea。需要粗體、清單或插入圖片時，用富文字編輯器。</li>
            <li>搜尋詞用 Input。若要從搜尋結果中選值，可用<StoryLink kind="Design System/Components/Select/展示" name="搜尋">可搜尋的 Select</StoryLink>。</li>
          </TutorialList>
        </UsageSection>
      </TutorialPage>
    )
  },
}

// ── 多行唯讀保留底色與內距(textarea.spec.md「Readonly 特例」)──────────────

export const ReadonlyRule: Story = {
  name: '單行和多行的唯讀樣式',
  render: () => (
    <TutorialPage>
      <TutorialRule title="多行留言保留閱讀區" note="底色和內距標出整段留言的範圍，讓它和表單說明分開。">
        <Textarea
          mode="readonly"
          defaultValue={'感謝客服協助，退款三天內就入帳了。\n\n建議把退款入口放在訂單頁最上方，第一次找了很久。'}
          rows={4}
          aria-label="已送出的留言（唯讀）"
        />
      </TutorialRule>

      <TutorialRule title="單行網址用唯讀 Input" note="只有一行時，網址可直接和其他欄位的值對齊。">
        <Input
          mode="readonly"
          defaultValue="https://github.com/user/repo"
          aria-label="已送出的網址（唯讀）"
        />
      </TutorialRule>
    </TutorialPage>
  ),
}
