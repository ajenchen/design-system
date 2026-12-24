import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PeoplePicker } from './people-picker'
import type { PersonValue } from './person-display'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/PeoplePicker/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// 對齊 ProfileCard 預設呈現:name + subtitle + status + statusMessage + fields
// avatar.spec.md DS-wide canonical:所有 person avatar hover 必出 ProfileCard,展示資訊不可精簡
// 兩個預設欄位(ID / 員工編號)走 PersonData 的 id / employeeNumber,不寫進 fields —— 2026-10-21 前 ID 寫在 fields:被去重後排到「員工編號」後面,員工編號則是「-」、副標卻寫著 EMP-xxxx(profile-card.spec.md「文案(DS 預設 = 中文,全部可覆寫)」:預設欄位以生效的欄名去重,同名欄位走 `defaultFieldValues`;閘 overlay-story-contract S8)
const team: PersonValue[] = [
  { name: 'Alice Chen', avatarUrl: demoPersonPhoto('Alice Chen', 128), description: 'Design｜Taipei｜EMP-3001', status: 'online', statusMessage: '可線上 review。', id: 'AC001', employeeNumber: 'EMP-3001', fields: [{ label: '部門', value: 'Product Design' }, { label: '時區', value: 'TST (GMT+8)' }] },
  { name: 'Bob Lin', avatarUrl: demoPersonPhoto('Bob Lin', 128), description: 'Engineering｜Tokyo｜EMP-3002', status: 'busy', statusMessage: '深度工作,2hr 後再回。', id: 'BL002', employeeNumber: 'EMP-3002', fields: [{ label: '部門', value: 'Frontend' }, { label: '時區', value: 'JST (GMT+9)' }] },
  { name: 'Carol Wu', avatarUrl: demoPersonPhoto('Carol Wu', 128), description: 'Engineering｜Singapore｜EMP-3003', status: 'online', statusMessage: '今日 OnCall。', id: 'CW003', employeeNumber: 'EMP-3003', fields: [{ label: '部門', value: 'Backend' }, { label: '時區', value: 'SGT (GMT+8)' }] },
  { name: 'David Lee', avatarUrl: demoPersonPhoto('David Lee', 128), description: 'Product｜Hong Kong｜EMP-3004', status: 'away', statusMessage: '會議中,15:00 後可聊。', id: 'DL004', employeeNumber: 'EMP-3004', fields: [{ label: '部門', value: 'Product' }, { label: '時區', value: 'HKT (GMT+8)' }] },
  { name: 'Emma Yang', avatarUrl: demoPersonPhoto('Emma Yang', 128), description: 'Design｜Sydney｜EMP-3005', status: 'offline', statusMessage: '已下線,明早 9:00 上線。', id: 'EY005', employeeNumber: 'EMP-3005', fields: [{ label: '部門', value: 'Design Systems' }, { label: '時區', value: 'AEST (GMT+10)' }] },
]

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [assignee, setAssignee] = React.useState<PersonValue | null>(team[0])
    const [category, setCategory] = React.useState('design')
    const [tags, setTags] = React.useState<string[]>(['design', 'typescript'])
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <TutorialList>
            <li>指派一位負責人用<StoryLink kind="Design System/Components/PeoplePicker/展示" name="單人">單選</StoryLink>，選新的人會取代原本那位。邀請審核者用<StoryLink kind="Design System/Components/PeoplePicker/展示" name="多人">多選</StoryLink>，每選一位就加入名單，再點一次取消。</li>
            <li>若要連續輸入不同人名，讓使用者<StoryLink kind="Design System/Components/PeoplePicker/展示" name="多人">直接在欄位內搜尋</StoryLink>，選完一位就能接著找下一位。</li>
            <li>人太多、只能向伺服器找時，還沒打字先列建議名單（例如最近指派過的人），做法同 Select 的<StoryLink kind="Design System/Components/Select/展示" name="從伺服器搜尋">從伺服器搜尋</StoryLink>。</li>
            <li>可以沒有人的欄位加上清空按鈕，例如選填的<StoryLink kind="Design System/Components/PeoplePicker/展示" name="多人">副本</StoryLink>。必填的欄位不加，只能改選別人。沒有人時，可編輯的欄位顯示「請選擇人員」，唯讀欄位顯示「-」。</li>
          </TutorialList>
        </UsageSection>

        <UsageSection kind="whenNot">
          <TutorialRule title="選產品分類用 Select" note="設計、工程和產品是分類，讀者靠名稱就能區分。">
            <Select aria-label="產品分類"
              options={[
                { value: 'design', label: '設計' },
                { value: 'engineering', label: '工程' },
                { value: 'product', label: '產品' },
              ]}
              value={category}
              onChange={setCategory}
            />
          </TutorialRule>
          <TutorialList>
            <li>只需顯示一個人時，用 PersonDisplay。滑過頭像就能看到個人資料卡。</li>
          </TutorialList>
        </UsageSection>

        <UsageSection kind="siblings">
          <TutorialRule title="選人用 PeoplePicker" note="指派任務時，從頭像、姓名和部門辨識同名成員。名單裡有同名的人時，每一位都要給 id。">
            <PeoplePicker
              value={assignee}
              onChange={(v) => setAssignee(Array.isArray(v) ? v[0] : v)}
              people={team}
              aria-label="task 負責人"
            />
          </TutorialRule>

          <TutorialRule title="選多個標籤用 Combobox" note="一個專案可以同時標記設計和 TypeScript。">
            <Combobox
              options={[
                { value: 'design', label: '設計' },
                { value: 'typescript', label: 'TypeScript' },
                { value: 'react', label: 'React' },
                { value: 'figma', label: 'Figma' },
              ]}
              value={tags}
              onChange={setTags}
              aria-label="技術 stack(多選 Combobox)"
            />
          </TutorialRule>
        </UsageSection>
      </TutorialPage>
    )
  },
}
