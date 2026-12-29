import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FileCheck } from 'lucide-react'
import { LinkInput } from './link-input'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/LinkInput/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveLinkInput({ value: initial, ...rest }: React.ComponentProps<typeof LinkInput>) {
  const [value, setValue] = React.useState(initial)
  return <LinkInput {...rest} value={value} onChange={setValue} />
}

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── 定位與分界 ─────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [slug, setSlug] = React.useState('my-design-system')
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <TutorialList>
            <li>填好後還要直接開啟個人網站或專案文件，用 LinkInput。網址不完整時仍顯示輸入框。</li>
            <li>網址很長時，可以用文件名稱顯示連結。</li>
            <li>連結指向固定種類的文件時，例如核准單、合約檔，可以在名稱前加圖示。圖示和名稱一起是連結，點圖示也會打開。</li>
            <li>選填網址可以<StoryLink kind="Design System/Components/LinkInput/展示" name="可清除">清空後重填</StoryLink>。<StoryLink kind="Design System/Components/Field/展示" name="四種模式怎麼選">唯讀欄位未填時</StoryLink>只顯示短橫線。</li>
          </TutorialList>
          <TutorialRule title="同一個網站有多份文件" note="用文件名稱顯示連結，不必讀網址。沒有給名稱時只顯示網域。">
            <ExampleGroup>
              <ExampleCaption>有文件名稱</ExampleCaption>
              <LiveLinkInput value="https://github.com/acme/storefront" label="前台網站原始碼" aria-label="有名稱的文件連結" />
            </ExampleGroup>
            <ExampleGroup>
              <ExampleCaption>沒有文件名稱</ExampleCaption>
              <LiveLinkInput value="https://github.com/acme/storefront" aria-label="沒有名稱的文件連結" />
            </ExampleGroup>
            <Field>
              <FieldLabel>核准紀錄</FieldLabel>
              <LinkInput mode="readonly" value="https://erp.acme.com/approvals/AP-2026-1182" label="AP-2026-1182 採購核准單" icon={FileCheck} />
            </Field>
          </TutorialRule>
        </UsageSection>

        <UsageSection kind="whenNot">
          <TutorialRule title="只填專案代號" note="點進第二欄再離開。代號缺少網域，會被判定為無效網址。">
            <ExampleGroup>
              <ExampleCaption>✅ 用 Input 輸入代號</ExampleCaption>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} aria-label="專案代號" />
            </ExampleGroup>
            <ExampleGroup>
              <ExampleCaption warn>❌ 用 LinkInput 檢查代號</ExampleCaption>
              <LiveLinkInput value="my-design-system" aria-label="用網址欄填專案代號" />
            </ExampleGroup>
          </TutorialRule>
        </UsageSection>

        <UsageSection kind="siblings">
          <TutorialList>
            <li>輸入信箱、站內路徑與一般文字用 Input。</li>
            <li>需要檢查網址格式時，用 LinkInput。<StoryLink kind="Design System/Components/LinkInput/展示" name="錯誤說明">格式錯誤</StoryLink>在按 Enter 或離開欄位時提醒，<StoryLink kind="Design System/Components/Field/展示" name="建立與更新時的表單驗證">網址是否重複</StoryLink>則可在儲存時檢查。</li>
          </TutorialList>
        </UsageSection>
      </TutorialPage>
    )
  },
}

// field-text-left-edge-inventory.json 固定量測這個案例。
export const DisplayStateRule: Story = {
  name: '何時顯示可開啟的連結',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <LiveLinkInput value="https://react.dev/reference" aria-label="參考連結" />
    </TutorialPage>
  ),
}

// field-text-left-edge-inventory.json 固定量測這個案例。
export const EmptyRule: Story = {
  name: '空值呈現',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <LinkInput mode="readonly" value={null} />
    </TutorialPage>
  ),
}
