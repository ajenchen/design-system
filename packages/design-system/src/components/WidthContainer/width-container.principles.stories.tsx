// @principles-rationale:(依據 width-container.spec.md)單一 `UsageGuidance`(何時用 / 何時不用 / 和相近元件怎麼選)。WidthContainer 只有一個決策維度
// (這塊內容要不要最大寬、掛在哪一層),寬窄的版面關係在展示頁「切換區塊寬度」操作,不另開原則 story。
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { WidthContainer } from './width-container'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * WidthContainer 設計原則 —— 何時用 / 何時不用 / 和相近的寬度設定怎麼選。完整規則見 `width-container.spec.md`。
 */
const meta: Meta = {
  title: 'Design System/Components/WidthContainer/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true })

/** 一個內容區(虛線框 = 區塊邊,模擬主區或右側面板的寬)。`width` 是上限:畫面比它窄時跟著縮,不讓整頁左右捲。 */
const Region = ({ width, children }: { width: number; children: React.ReactNode }) => (
  <div style={{ maxWidth: width }} className="w-full rounded-md border border-dashed border-border pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">{children}</div>
)

const ProfileFields = () => (
  <FieldGroup>
    <Field>
      <FieldLabel>顯示名稱</FieldLabel>
      <Input defaultValue="Sophia Wang" />
    </Field>
    <Field>
      <FieldLabel>職稱</FieldLabel>
      <Input defaultValue="產品設計師" />
    </Field>
  </FieldGroup>
)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule
          title="只限制需要置中的那一塊內容"
          note="顯示名稱和職稱通常很短。讓整份表單共用一個寬度上限，讀者就能沿著同一條邊掃讀。"
        >
          <Region width={720}>
            <WidthContainer maxWidth={400}><ProfileFields /></WidthContainer>
          </Region>
          <ExampleCaption>表單最多寬 400px。換到較窄的面板時，它會隨面板縮小。</ExampleCaption>
        </TutorialRule>
        <DocText>整頁的設定表單有「儲存」「還原」時，也放進同一層，接在最後一個欄位下方，跟欄位對齊左緣。不要固定在視窗底部。</DocText>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 只在欄位群組設定最大寬度"
          note="欄位雖然變短，整份表單仍靠左，無法和其他置中的區塊對齊。"
        >
          <Region width={720}>
            <div className="px-[var(--layout-space-loose)]">
              <FieldGroup className="max-w-[400px]">{/* width-container-allow: 反例 —— 設計原則頁「何時不用」示範各寫各的 max-w-* */}
                <Field>
                  <FieldLabel>顯示名稱</FieldLabel>
                  <Input defaultValue="Sophia Wang" />
                </Field>
                <Field>
                  <FieldLabel>職稱</FieldLabel>
                  <Input defaultValue="產品設計師" />
                </Field>
              </FieldGroup>
            </div>
          </Region>
          <ExampleCaption warn>同樣是 400px，畫面較寬時右側會留下大片空白。</ExampleCaption>
        </TutorialRule>
        <DocText>主區或面板已用 WidthContainer 時，拿掉外層另加的左右內距，避免窄處重複留白。</DocText>
        <DocText>整頁的表格與看板要用滿寬度，不要包 WidthContainer。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>只有郵遞區號等短欄位需要限寬，設定該欄位的 <code>width</code>。</li>
          <li>整個對話框都太寬，調整對話框的 <code>width</code>。分成幾頁、寬窄不同時，讓每一頁各自選 <code>width</code>，切頁時會滑到新的寬，例如<StoryLink kind="Design System/Components/Dialog/展示" name="標頭內含分頁:專案設定">專案設定</StoryLink>。整個對話框要固定寬，才在比較窄的那一頁加 WidthContainer。</li>
          <li>要改主區或側邊面板本身的寬度，改用 AppShell 的寬度設定。</li>
        </TutorialList>
        <StoryLink kind="Design System/Components/WidthContainer/展示" name="切換區塊寬度">查看有無寬度上限的差別</StoryLink>
      </UsageSection>
    </TutorialPage>
  ),
}
