// @benchmark-unverified-blanket: file-level retraction per M22 (d) — 本檔 brand 引用(Jira/Linear/Notion)為真實業務場景示意(mindset #4),非 URL-citable 的 DS 行為 benchmark claim。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { InlineEdit } from './inline-edit'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { TutorialPage, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * InlineEdit 設計原則(principles)—— 何時用 / 何時不用 / 近親分界 / 內容準則。
 */
const meta: Meta<typeof InlineEdit> = {
  title: 'Design System/Components/InlineEdit/設計原則',
  component: InlineEdit,
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof InlineEdit>

// 規則外框 = 共用教學頁元件:適用 / 不適用寫在規則標題(✅ / ❌),說明 = 規則的 note,範例放在規則的範例區
// (2026-10-20 T5 / N4:原本自畫的 Card 教學框把可編輯的示範值包在 fg-secondary 的說明文字裡,示範值看起來像說明文字)
const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

function Stateful({ value: initial, ...props }: Omit<React.ComponentProps<typeof InlineEdit>, 'onCommit'>) {
  const [value, setValue] = React.useState(initial)
  return <InlineEdit {...props} value={value} onCommit={setValue} />
}

export const WhenToUse: Story = {
  name: '何時用',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="修改常讀、偶爾才改的資料"
        note="修改文件名稱時，點標題就能改名。試著按 Enter 儲存，確認新名稱仍保留標題的外觀。"
      >
        <Stateful as="h4" value="第三季產品計畫" readClassName="text-h5 font-medium" label="文件標題" />
      </TutorialRule>
      <TutorialRule
        title="同一區裡保留系統產生的編號"
        note="下方能改任務名稱，編號則設為 editable={false}。按 Tab 會略過編號，文字仍和名稱一樣清楚。"
      >
        <Stateful value="PROJ-482" label="任務編號" editable={false} />
        <Stateful value="確認退款入帳時間" label="任務名稱" />
      </TutorialRule>
    </TutorialPage>
  ),
}

export const WhenNotToUse: Story = {
  name: '何時不用',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="一次填完多欄再送出"
        note="註冊或新增聯絡人時，直接顯示整張表單。使用者能先看見所有必填欄位，一次檢查後送出。"
      >
        <Field><FieldLabel>Email</FieldLabel><Input placeholder="you@company.com" /></Field>
      </TutorialRule>
      <TutorialRule
        title="長文或需要明確確認的變更"
        note="離開 InlineEdit 就會提交草稿。若使用者需要來回查資料、排版或審閱後才送出，請提供獨立編輯器和儲存、取消按鈕。"
      />
    </TutorialPage>
  ),
}

export const VsControlView: Story = {
  name: '依編輯範圍選元件',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>訂單明細整區都只讀，用 DescriptionList 排列標籤和值。</li>
        <li>按一次「編輯」才整組變成表單，用 <code>Field mode="view"</code> 顯示原值，編輯時一起切換。</li>
        <li>只有點到的欄位要變成輸入框，用 InlineEdit。可參考<StoryLink kind="Design System/Components/InlineEdit/展示" name="詳情欄位就地編輯">任務詳情</StoryLink>。</li>
        <li>在資料表內逐格修改時，用 DataTable 的儲存格編輯功能，由表格管理焦點。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const ContentGuidelines: Story = {
  name: '內容準則',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="用提示文字說明空欄位能做什麼"
        note="「新增交接備註」比「無」更容易讓人發現編輯入口。label 則填欄位名稱，讓螢幕閱讀器讀出「編輯 交接備註」。"
      >
        <Stateful value="" label="交接備註" placeholder="新增交接備註…" />
      </TutorialRule>
      <TutorialList>
        <li>文件標題用 <code>as</code> 保留標題層級。短備註需要換行時用 <code>multiline</code>。</li>
        <li>顯示<StoryLink kind="Design System/Components/InlineEdit/展示" name="變更任務狀態">狀態標籤</StoryLink>時，讓 Select 在閱讀和編輯時共用選項，避免標籤和選單的文字或顏色不同。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
