import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Steps, StepItem, StepLabel, StepDescription } from './steps'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof Steps> = {
  title: 'Design System/Components/Steps/設計原則',
  component: Steps,
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof Steps>

// ── 規則外框 = 共用教學頁元件(標題 ↔ 說明 2px、標題區 → 範例 loose;規則之間 loose × 2)──
// 範例並排 = 範例區的 wrap 版面(CaptionedExamples,範例之間 loose);範例 ↔ 它的說明 = tight(ExampleGroup + ExampleCaption)。
// 2026-10-20 T6:原本本頁自抄 ExamplePair(並排外框)與 fg-secondary 的說明段落,改用共用元件。
const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

/** 一則範例:固定欄寬 280px(讓並排的兩則對齊比較),下方是它的說明。 */
function Example({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <ExampleGroup className="w-[280px]">
      {children}
      <ExampleCaption>{label}</ExampleCaption>
    </ExampleGroup>
  )
}

// ── UsageGuidance — 何時用 / 何時不用 / 和相近元件怎麼選 ──

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>流程有明確的起點、終點和目前位置。先看各步驟能否分開完成。</p>
        <TutorialList>
          <li>
            <StoryLink kind="Design System/Components/Steps/展示" name="預設">申請帳號</StoryLink>要先填完聯絡資料，才能繼續設定帳號。
          </li>
          <li>
            <StoryLink kind="Design System/Components/Steps/展示" name="非線性">建立廣告活動</StoryLink>可以先訂預算，再補受眾與素材。
          </li>
          <li>
            <StoryLink kind="Design System/Components/Steps/展示" name="水平">結帳</StoryLink>時橫向顯示整段進度，方便回頭核對寄送地址。
          </li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>步數未定或超過七步，考慮改用進度條搭配計數。</li>
          <li>步驟下還有子步驟，改用 TreeView 保留層級。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>在同層頁面之間切換用 Tabs，單純選值用 SegmentedControl 或 Select。</li>
          <li>讀者可以自行開合的安裝指南用 Accordion。即使標題有編號，也沒有需要追蹤的目前步驟。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

// ── 規則 1:parent 管理狀態,不是每個 StepItem 各自傳 ──

export const ParentControlled: Story = {
  name: '付款失敗時保留哪些進度？',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="同一份進度可以同時記錄位置與錯誤"
        note="付款失敗時，讓人留在付款步驟，並保留已確認的基本資料。"
      >
        <Example label="前兩步已完成，目前需要重新付款。">
          <Steps
            aria-label="申請流程進度"
            readOnly
            value="payment"
            completedValues={['info', 'review']}
            errorValues={['payment']}
          >
            <StepItem value="info">
              <StepLabel>基本資料</StepLabel>
            </StepItem>
            <StepItem value="review">
              <StepLabel>確認資料</StepLabel>
            </StepItem>
            <StepItem value="payment">
              <StepLabel>付款</StepLabel>
              <StepDescription>信用卡授權失敗，請確認卡號與有效期限。</StepDescription>
            </StepItem>
            <StepItem value="done">
              <StepLabel>完成</StepLabel>
            </StepItem>
          </Steps>
        </Example>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 規則 2:Ring 是 focus marker,不是 selection ──

export const RingIsFocusMarker: Story = {
  name: '目前步驟也能已完成或出錯',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="看外環找目前位置，看環內圖示辨認狀態"
        note="回頭核對資料或修正錯誤時，外環會移到該步，原有的完成或錯誤標記仍然看得見。"
      >
        <Example label="回到已填寫的送貨地址。">
          <Steps aria-label="結帳進度" readOnly value="a" completedValues={['a']} linear={false}>
            <StepItem value="a">
              <StepLabel>送貨地址</StepLabel>
            </StepItem>
            <StepItem value="b">
              <StepLabel>確認送出</StepLabel>
            </StepItem>
          </Steps>
        </Example>
        <Example label="停在授權失敗的付款步驟。">
          <Steps aria-label="結帳進度" readOnly value="a" errorValues={['a']} linear={false}>
            <StepItem value="a">
              <StepLabel>付款</StepLabel>
            </StepItem>
            <StepItem value="b">
              <StepLabel>確認送出</StepLabel>
            </StepItem>
          </Steps>
        </Example>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 規則 3:Blue connector 只跟 completedValues 走 ──

export const BlueConnectorLogic: Story = {
  name: '跳過一步，連線會變藍嗎？',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="跳到後面的步驟，略過的工作仍未完成"
        note="只有完成某一步，從這一步通往下一步的線才會變藍。"
      >
        <Example label="目前正在設定預算，只有活動設定已完成。">
          <Steps
            aria-label="廣告活動進度"
            readOnly
            value="step-4"
            completedValues={['step-1']}
            linear={false}
          >
            <StepItem value="step-1">
              <StepLabel>活動設定</StepLabel>
            </StepItem>
            <StepItem value="step-2">
              <StepLabel>目標受眾</StepLabel>
            </StepItem>
            <StepItem value="step-3">
              <StepLabel>廣告素材</StepLabel>
            </StepItem>
            <StepItem value="step-4">
              <StepLabel>預算與出價</StepLabel>
            </StepItem>
          </Steps>
        </Example>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const ColumnRhythm: Story = {
  name: '哪些步驟需要補充說明？',
  render: () => (
    <TutorialPage>
      <p>讓人只讀標題就能辨認步驟。像「完善公司資料」還需要準備文件，才在標題下方列出所需資料，其他步驟可以省略說明。</p>
      <p>縮窄<StoryLink kind="Design System/Components/Steps/設計規格" name="指示點與標題對齊">商家開通範例</StoryLink>，確認長說明換行後，指示點仍對齊標題第一行。</p>
    </TutorialPage>
  ),
}

export const LinearBackClickDoesNotMutate: Story = {
  name: '回頭核對與重新驗證的差別',
  render: () => {
    const [value, setValue] = React.useState('review')
    const [completed] = React.useState(['info', 'account'])
    return (
      <TutorialPage>
        <TutorialRule
          title="回頭核對時保留完成標記"
          note="只有修改後需要重新驗證，才由表單移除該步的完成紀錄。"
        >
          <ExampleGroup className="w-[360px]">
            <ExampleCaption>
              點「基本資料」或「帳號設定」，觀察外環和勾號。
            </ExampleCaption>
            <Steps
              aria-label="註冊流程進度"
              value={value}
              onValueChange={setValue}
              completedValues={completed}
            >
              <StepItem value="info">
                <StepLabel>基本資料</StepLabel>
              </StepItem>
              <StepItem value="account">
                <StepLabel>帳號設定</StepLabel>
              </StepItem>
              <StepItem value="review">
                <StepLabel>確認資料</StepLabel>
              </StepItem>
              <StepItem value="done">
                <StepLabel>完成</StepLabel>
              </StepItem>
            </Steps>
          </ExampleGroup>
        </TutorialRule>
      </TutorialPage>
    )
  },
}


