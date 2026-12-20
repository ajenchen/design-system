import type { Meta, StoryObj } from '@storybook/react-vite'
import { Switch } from './switch'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Switch/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>藍牙、自動儲存等設定只有開和關，切換後立即生效。</li>
          <li>在設定清單中，<StoryLink kind="Design System/Components/Switch/展示" name="搭配標籤">用標籤說明功能</StoryLink>，讓整列都能點選。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>外觀可選淺色、深色或跟隨系統時，改用 RadioGroup 列出三個選項。</li>
          <li>啟動後需要等待的工作，例如匯出報表，用能顯示載入狀態的 Button。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>同樣是通知，立即開啟推播用 Switch。勾選多種通知管道再一併儲存，用<StoryLink kind="Design System/Components/Checkbox/設計原則" name="使用指引"> Checkbox</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ReadonlyVsDisabledRule: Story = {
  name: '唯讀與停用',
  render: () => (
    <TutorialPage>
      <TutorialRule title="唯讀時，重點是看清目前設定" note="管理員代為設定時，保留開關原色，並說明誰能變更。">
        <Switch readOnly defaultChecked label="雙重驗證" description="由管理員統一開啟" />
      </TutorialRule>
      <TutorialRule title="停用時，說明何時可以操作" note="缺少必要條件時，淡化開關並指出下一步。">
        <Switch disabled label="簡訊通知" description="請先驗證手機號碼" />
      </TutorialRule>
    </TutorialPage>
  ),
}

export const DisabledOpacityRule: Story = {
  name: '停用時為何保留顏色',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="讓人預知恢復通知後會發生什麼"
        note="關閉通知後，原有偏好仍然保留。停用的開關變淡，仍可從顏色和圓鈕位置看出，恢復通知時會播放提示音，但不會顯示訊息預覽。"
      >
        <Switch disabled defaultChecked label="播放提示音" />
        <Switch disabled label="顯示訊息預覽" />
      </TutorialRule>
    </TutorialPage>
  ),
}
