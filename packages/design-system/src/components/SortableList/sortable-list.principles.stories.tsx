import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/SortableList/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true })

// 使用指引 —— 何時用 / 何時不用 / 近親分界(內容對齊 sortable-list.spec.md「何時用」「何時不用」「近親分界」,不另寫一套)
export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>浮層面板裡,讓使用者排一份短清單的順序;同一列還可以「點了切過去」(目前那一列標選中)或帶一顆小動作(顯示 / 隱藏)。</p>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/SortableList/展示" name="專案檢視清單">專案檢視清單</StoryLink></li>
          <li><StoryLink kind="Design System/Components/SortableList/展示" name="看板欄位順序">看板欄位順序</StoryLink></li>
          <li><StoryLink kind="Design System/Components/SortableList/展示" name="帶後綴的列">帶後綴的列</StoryLink></li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 自己 import @dnd-kit 組同一種清單"
          note="播報、拖曳中 Esc 只取消拖曳、把手的長相與游標都在本元件裡;自己組會少掉其中幾樣,而且 @dnd-kit 版本跟設計系統不一致時拖曳靜默失效。"
        />
        <TutorialRule
          title="❌ 把鎖定的列放進 items"
          note="鎖定的列照樣畫在清單裡,但不放進 items —— 放進去就變成別列可以排到它的位置上。"
        />
        <TutorialRule
          title="❌ 拿內部 id 當讀屏名稱"
          note="getItemName 回列上看得到的名字;回不出來就回 undefined,只念種類與位置。"
        />
        <TutorialRule
          title="❌ 表格的列與欄、有階層的清單"
          note={<>表格直接拖列 / 欄用 DataTable 自己的重排;有資料夾的用 TreeView;分頁列上直接拖用 Tabs 的 enableReorder。見{' '}
            <StoryLink kind="Design System/Components/Tabs/展示" name="專案檢視分頁">Tabs 展示 → 專案檢視分頁</StoryLink></>}
        />
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li><strong>DataTable 欄位顯示面板</strong> —— 本元件的一個消費者:搜尋、眼睛、全部顯示 / 隱藏是它固定的零件;要「眼睛可以不要」的清單用本元件</li>
          <li><strong>TreeView</strong> —— 樹:一棵一站 + 方向鍵、可拖進資料夾</li>
          <li><strong>Tabs enableReorder</strong> —— 水平、直接拖分頁本身(沒有把手)</li>
          <li><strong>DropdownMenu / SelectMenu</strong> —— 只是一份可以點的選項、不需要排順序時用</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
