// @principles-rationale: UsageGuidance merges WhenToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Field, FieldLabel, FieldDescription, FieldGroup } from './field'
import { Input } from '@/design-system/components/Input/input'
import { Select } from '@/design-system/components/Select/select'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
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
          <li>一個欄位包含標籤、輸入區與說明。<StoryLink kind="Design System/Components/Field/展示" name="表單驗證 — useFormValidation 可執行層">驗證未通過時</StoryLink>，把修正方法寫在該欄下方。</li>
          <li>需要解釋名詞時，加上<StoryLink kind="Design System/Components/Field/展示" name="標籤旁的說明圖示">說明圖示</StoryLink>。只影響這一欄的操作可放在<StoryLink kind="Design System/Components/Field/展示" name="標籤行的次要動作">標籤列</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule title="❌ 把送出按鈕當成一個欄位" note="送出會處理整份表單。把按鈕放到最後一個欄位下方，省去「操作」這個標籤。">
          <div className="max-w-sm">{/* width-container-allow: 設計原則頁的規則示意框(寬寫在示意框上,示意靠左對齊說明) */}
            <FieldGroup>
              <Field required>
                <FieldLabel>Email</FieldLabel>
                <Input />
              </Field>
              <Field>
                <FieldLabel>操作</FieldLabel>
                <Button variant="primary" onClick={() => toast({ variant: 'success', title: '表單已送出' })}>送出表單</Button>
              </Field>
            </FieldGroup>
          </div>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule title="帳號設定用 Field" note="可修改的資料用欄位。暫時鎖定的項目也能留在同一份表單，切成唯讀即可。">
          <div className="max-w-sm">{/* width-container-allow: 設計原則頁的規則示意框(寬寫在示意框上,示意靠左對齊說明) */}
            <FieldGroup>
              <Field>
                <FieldLabel>Email</FieldLabel>
                <Input defaultValue="user@example.com" />
              </Field>
              <Field>
                <FieldLabel>時區</FieldLabel>
                <Select
                  options={[{ value: 'tw', label: '台北 (UTC+8)' }]}
                  defaultValue="tw"
                />
              </Field>
            </FieldGroup>
          </div>
        </TutorialRule>

        <TutorialRule title="❌ 用唯讀欄位列出整頁個資" note={<>只供查閱的資料可用 <StoryLink kind="Design System/Components/DescriptionList/展示" name="使用者個資">DescriptionList</StoryLink>，讓讀者按名稱查找對應的值。</>}>
          <div className="max-w-sm">{/* width-container-allow: 設計原則頁的規則示意框(寬寫在示意框上,示意靠左對齊說明) */}
            {/* labelWidth:同表單 horizontal Field 必統一 label 寬(field-group.spec.md「FieldGroup labelWidth cascade」)*/}
            <FieldGroup labelWidth={120}>
              <Field orientation="horizontal">
                <FieldLabel>Email</FieldLabel>
                <Input mode="readonly" defaultValue="user@example.com" />
              </Field>
              <Field orientation="horizontal">
                <FieldLabel>建立時間</FieldLabel>
                <Input mode="readonly" defaultValue="2026-04-18" />
              </Field>
            </FieldGroup>
          </div>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const OrientationRule: Story = {
  name: '垂直還是水平',
  render: () => (
    <TutorialPage>
      <TutorialRule title="初次填寫時，標籤放上方" note="註冊表單從上往下逐欄填寫。標籤獨佔一行，窄畫面也能留足輸入空間。">
        <div className="max-w-sm">{/* width-container-allow: 設計原則頁的規則示意框(寬寫在示意框上,示意靠左對齊說明) */}
          <FieldGroup>
            <Field required>
              <FieldLabel>姓名</FieldLabel>
              <Input placeholder="請輸入姓名" />
            </Field>
            <Field>
              <FieldLabel>公司</FieldLabel>
              <Input placeholder="選填" />
            </Field>
          </FieldGroup>
        </div>
      </TutorialRule>

      <TutorialRule title="修改設定時，標籤放左側" note="欄寬充足時，名稱和值可並排。整組標籤等寬，方便沿著同一條線比對各欄的值。">
        <div className="max-w-xl">{/* width-container-allow: 設計原則頁的規則示意框(寬寫在示意框上,示意靠左對齊說明) */}
          <FieldGroup labelWidth={120}>
            <Field orientation="horizontal" required>
              <FieldLabel>電子郵件</FieldLabel>
              <Input type="email" defaultValue="user@example.com" />
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>顯示名稱</FieldLabel>
              <Input defaultValue="Ada Chen" />
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>時區</FieldLabel>
              <Select
                options={[
                  { value: 'tw', label: '台北 (UTC+8)' },
                  { value: 'jp', label: '東京 (UTC+9)' },
                ]}
                defaultValue="tw"
              />
            </Field>
          </FieldGroup>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const NotForFormActionsRule: Story = {
  name: '表單動作不是 Field 的控制元件',
  render: () => <NotForFormActionsDemo />,
}

function NotForFormActionsDemo() {
  // 儲存 = 寫回並跳 Toast;取消 = 還原到上次儲存的值(同 field.stories.tsx 更新表單的接法,只取最小結果)
  const [saved, setSaved] = React.useState({ name: '', desc: '' })
  const [draft, setDraft] = React.useState(saved)
  // 頭像 = 產生 value 的控件:FileUpload 的按鈕樣式(file-upload.principles「表單內 inline field — 用 FileUpload variant="button"」),選了檔案列在按鈕下方、可移除
  const [avatar, setAvatar] = React.useState<{ id: string; name: string; size?: number; status?: 'completed' }[]>([])
  return (
    <TutorialPage>
      <TutorialRule title="整份表單一起儲存" note="修改專案名稱和描述後，按「儲存」保留兩欄的變更。再修改任一欄，按「取消」會回到上次儲存的內容。">
        <div className="max-w-sm">{/* width-container-allow: 設計原則頁的規則示意框(寬寫在示意框上,示意靠左對齊說明) */}
          <FieldGroup>
            <Field required>
              <FieldLabel>專案名稱</FieldLabel>
              <Input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
            </Field>
            <Field>
              <FieldLabel>描述</FieldLabel>
              <Input value={draft.desc} onChange={(e) => setDraft((d) => ({ ...d, desc: e.target.value }))} />
            </Field>
          </FieldGroup>
          <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
            <Button variant="primary" onClick={() => { setSaved(draft); toast({ variant: 'success', title: '專案已儲存' }) }}>儲存</Button>
            <Button variant="tertiary" onClick={() => setDraft(saved)}>取消</Button>
          </ButtonGroup>
        </div>
      </TutorialRule>

      <TutorialRule title="只改一欄的操作留在欄內" note="上傳圖片只會設定頭像。把選檔按鈕和格式限制放在「頭像」標籤下方。">
        <div className="max-w-sm">
          <Field>
            <FieldLabel>頭像</FieldLabel>
            <FileUpload
              variant="button"
              buttonLabel="上傳圖片"
              accept="image/jpeg,image/png"
              maxSize={2_000_000}
              files={avatar}
              fileListMode="compact"
              onRemove={() => setAvatar([])}
              onUpload={(accepted) => setAvatar(accepted.slice(0, 1).map((f) => ({ id: `avatar-${f.name}`, name: f.name, size: f.size, status: 'completed' as const })))}
            />
            <FieldDescription>支援 JPG / PNG,最大 2 MB</FieldDescription>
          </Field>
        </div>
      </TutorialRule>
    </TutorialPage>
  )
}
