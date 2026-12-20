// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse into single 使用指引 story per refactor task (2026-04-26)
// @overlay-open-skip: 2026-12-11 BL-026 —— 唯一的浮層是「disabled」那則停用欄位外層的 Tooltip(一句純文字說明停用原因),規則看的是欄位的停用樣子;
// 提示打開的樣子 = Tooltip 本身,由 tooltip.stories.tsx「基本用法」與 tooltip.anatomy.stories.tsx(defaultOpen)拍。預設打開會蓋住上一則「readonly」的欄位。
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Search, Mail, X, AlertCircle } from 'lucide-react'
import { Input } from './input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { Field, FieldError } from '@/design-system/components/Field/field'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Input/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>姓名、搜尋詞和訂單編號都能在一行內填完。即使編號全是數字，也要保留開頭的零。</li>
          <li>表單欄位保持等寬。只有像<StoryLink kind="Design System/Components/Input/展示" name="檔名隨內容調整寬度">重新命名檔案</StoryLink>這類行內編輯才讓欄寬跟著文字改變。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>需要換行的備註用 Textarea。需要選日期時用 DatePicker。</li>
          <li>金額、數量和百分比需要計算或格式化，用 NumberInput。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>只填網址可用 Input。還要顯示網站圖示或從欄位開啟連結時，改用 LinkInput。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ModeRule: Story = {
  name: '模式選擇',
  render: () => (
    <TutorialPage>
      <TutorialRule title="唯讀時保留可複製的值" note="登入信箱雖然不能直接更改，使用者仍可能需要複製。若只在詳情頁列出結果，用檢視模式即可。">
        <Input mode="readonly" value="alice@example.com" aria-label="登入信箱" />
      </TutorialRule>
      <TutorialRule title="停用時交代原因" note="目前方案不允許修改自訂網域。移到欄位上可查看開通條件。">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Input mode="disabled" defaultValue="acme.com" aria-label="自訂網域（停用）" />
            </div>
          </TooltipTrigger>
          <TooltipContent>升級付費方案後即可修改自訂網域</TooltipContent>
        </Tooltip>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const StartIconRule: Story = {
  name: '前置圖示的用途',
  render: () => (
    <TutorialPage>
      <TutorialRule title="✅ 用圖示辨認欄位" note="信箱即使填錯，信封仍能幫人辨認欄位。">
        <Input startIcon={Mail} type="email" defaultValue="alice@" error aria-label="電子郵件" />
      </TutorialRule>
      <TutorialRule title="❌ 別用警告圖示取代信封" note="警告只告訴人有錯，沒有說明缺了什麼。修正方法寫在欄位下方。">
        <Input startIcon={AlertCircle} type="email" defaultValue="alice@" error aria-label="電子郵件（誤用警告圖示）" />
      </TutorialRule>
    </TutorialPage>
  ),
}

export const EndActionRule: Story = {
  name: '何時顯示尾端操作',
  render: () => {
    const [query, setQuery] = React.useState('ORD-00182')
    return (
      <TutorialPage>
        <TutorialRule title="有內容才能清除" note="按清除後，按鈕消失，空間還給輸入區。重新輸入時，按鈕再出現。">
          <Input
            startIcon={Search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋訂單編號"
            aria-label="搜尋訂單"
            endAction={query ? { icon: X, label: '清除搜尋', onClick: () => setQuery('') } : undefined}
          />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const ErrorRule: Story = {
  name: '錯誤呈現',
  render: () => (
    <TutorialPage>
      <TutorialRule title="直接說明如何修正" note="紅框標出出錯欄位，文字指出可以採取的下一步。尾端留給可點選的操作。">
        <Field invalid>
          <Input defaultValue="q3-report" aria-label="專案代號" />
          <FieldError>這個代號已有人使用，請改用其他代號，例如 q3-report-tw</FieldError>
        </Field>
      </TutorialRule>
    </TutorialPage>
  ),
}
