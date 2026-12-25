// 範例中的品牌只用來示意實際工作情境，不代表採用該品牌的設計規則。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { InlineEdit } from './inline-edit'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>資料以閱讀為主，偶爾才改一欄，點選該欄就能修改。<StoryLink kind="Design System/Components/InlineEdit/展示" name="任務標題就地編輯">編輯標題</StoryLink>時保留標題層級。</li>
          <li><StoryLink kind="Design System/Components/InlineEdit/展示" name="詳情欄位就地編輯">空白備註</StoryLink>用「新增測試備註」提示可以編輯，另給欄位名稱供螢幕閱讀器朗讀。不能編輯時，<StoryLink kind="Design System/Components/InlineEdit/設計規格" name="狀態行為">空白欄位顯示「-」</StoryLink>。</li>
          <li><StoryLink kind="Design System/Components/InlineEdit/展示" name="詳情欄位就地編輯">狀態標籤</StoryLink>和選單共用一份選項，避免文字或顏色對不上。</li>
        </TutorialList>
        <TutorialRule
          title="系統編號固定，任務名稱可改"
          note={<>按 Tab 會略過編號。點名稱修改，按 Enter 儲存。想說明編號為什麼不能改，在標籤旁加上<StoryLink kind="Design System/Components/Field/展示" name="標籤旁的說明圖示">說明圖示</StoryLink>。</>}
        >
          <Stateful value="PROJ-482" label="任務編號" editable={false} />
          <Stateful value="確認退款入帳時間" label="任務名稱" />
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>需要一起檢查多個欄位時，用<StoryLink kind="Design System/Components/Field/展示" name="建立與更新時的表單驗證">整張表單</StoryLink>。若先顯示原值，按編輯後整組切換，可用 Field 的檢視模式。</li>
          <li>離開欄位就會儲存。長文需排版或審閱時，提供獨立編輯器和儲存、取消按鈕。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>整塊資料都不會編輯時，用 <StoryLink kind="Design System/Components/DescriptionList/設計原則" name="使用指引">DescriptionList</StoryLink> 排列名稱和值。</li>
          <li>在表格內逐格修改時，用 DataTable 的儲存格編輯功能，由表格管理焦點。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
