import type { Meta, StoryObj } from '@storybook/react-vite'
import { Field, FieldError, FieldLabel, FieldGroup, useFormValidation } from './field'
import { Input } from '@/design-system/components/Input/input'
import { Select } from '@/design-system/components/Select/select'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Field/設計原則',
  parameters: { layout: 'padded' },
  // 範例的送出 / 儲存成功跳 Toast(form-validation.spec.md「Submit 成功宣告」);Toaster 一頁一個,放 decorators(同 Toast 設計原則頁)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-xl' })

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>一個欄位包含標籤、輸入區與說明。<StoryLink kind="Design System/Components/Field/展示" name="建立與更新時的表單驗證">驗證未通過時</StoryLink>，把修正方法寫在該欄下方。</li>
          <li>初次填寫或畫面窄時，<StoryLink kind="Design System/Components/Field/展示" name="垂直">標籤放上方</StoryLink>。修改資料時若寬度足夠，<StoryLink kind="Design System/Components/Field/展示" name="水平">標籤放左側</StoryLink>並統一寬度，方便比對各欄。</li>
          <li>需要解釋名詞時，加上<StoryLink kind="Design System/Components/Field/展示" name="標籤旁的說明圖示">說明圖示</StoryLink>。重設這一欄的操作放在<StoryLink kind="Design System/Components/Field/展示" name="標籤行的次要動作">標籤列</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li><StoryLink kind="Design System/Components/Field/設計原則" name="欄位和表單的按鈕怎麼放">儲存和取消</StoryLink>會影響整份表單，放在最後一欄下方。</li>
          <li>整塊資料都不會編輯時，用 <StoryLink kind="Design System/Components/DescriptionList/設計原則" name="使用指引">DescriptionList</StoryLink> 排列名稱和值，文字照樣可以選取和複製。同一張表單只有一部分能改時，不能改的欄位用唯讀。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule title="只有部分欄位能改" note="電子郵件由公司管理，設為唯讀。時區讓使用者自己選。">
          <div className="max-w-sm">{/* width-container-allow: 設計原則頁的規則示意框(寬寫在示意框上,示意靠左對齊說明) */}
            <FieldGroup>
              <Field>
                <FieldLabel>電子郵件</FieldLabel>
                <Input mode="readonly" defaultValue="user@example.com" />
              </Field>
              <Field>
                <FieldLabel>時區</FieldLabel>
                <Select
                  options={[{ value: 'tw', label: '台北 (UTC+8)' }, { value: 'jp', label: '東京 (UTC+9)' }]}
                  defaultValue="tw"
                />
              </Field>
            </FieldGroup>
          </div>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const NotForFormActionsRule: Story = {
  name: '欄位和表單的按鈕怎麼放',
  render: () => <NotForFormActionsDemo />,
}

function NotForFormActionsDemo() {
  // 更新既有資料 → intent: 'update'(form-validation.spec.md「Submit Button 狀態」):沒改過時「儲存」停用;取消 = reset() 回到上次儲存的值
  const form = useFormValidation({
    initialValues: { name: '官網改版', desc: '更新首頁與結帳流程' },
    intent: 'update',
    validate: { name: (v) => (String(v).trim() ? undefined : '專案名稱必填') },
    onSubmit: () => {
      toast({ variant: 'success', title: '專案已儲存' })
    },
  })
  return (
    <TutorialPage>
      <TutorialRule title="整份表單一起儲存" note="修改專案名稱和描述後，按「儲存」保留兩欄的變更。再修改任一欄，按「取消」會回到上次儲存的內容。清空專案名稱再儲存，原因會寫在那一欄下方。">
        <form onSubmit={form.handleSubmit} aria-label="編輯專案" className="max-w-sm">{/* width-container-allow: 設計原則頁的規則示意框(寬寫在示意框上,示意靠左對齊說明) */}
          <FieldGroup>
            <Field required invalid={!!form.errors.name}>
              <FieldLabel>專案名稱</FieldLabel>
              <Input {...form.getInputProps('name')} />
              <FieldError>{form.errors.name}</FieldError>
            </Field>
            <Field>
              <FieldLabel>描述</FieldLabel>
              <Input {...form.getInputProps('desc')} />
            </Field>
          </FieldGroup>
          <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
            <Button type="submit" variant="primary" loading={form.isSubmitting} disabled={form.submitDisabled}>儲存</Button>
            <Button variant="tertiary" onClick={() => form.reset()}>取消</Button>
          </ButtonGroup>
        </form>
      </TutorialRule>

      <TutorialList>
        <li><StoryLink kind="Design System/Components/FileUpload/設計原則" name="使用指引">選取附件</StoryLink>會填入欄位的值，按鈕放在標籤下方。</li>
        <li><StoryLink kind="Design System/Components/Field/展示" name="標籤行的次要動作">重設提醒</StoryLink>是輔助操作，放在標籤右側。</li>
        <li>留言這類只有一欄要填的輸入，空白時停用送出按鈕。新建資料要填兩欄以上時，送出按鈕保持可按，按下後再標出漏填的欄位。</li>
      </TutorialList>
    </TutorialPage>
  )
}

// field-text-left-edge-inventory.json 固定量測這個案例。
export const OrientationRule: Story = {
  name: '垂直還是水平',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <Field orientation="horizontal" labelWidth={120}>
        <FieldLabel>時區</FieldLabel>
        <Select options={[{ value: 'tw', label: '台北 (UTC+8)' }, { value: 'jp', label: '東京 (UTC+9)' }]} defaultValue="tw" />
      </Field>
    </TutorialPage>
  ),
}
