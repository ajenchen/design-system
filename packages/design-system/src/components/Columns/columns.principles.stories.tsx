// @principles-rationale:(依據 columns.spec.md)單一 `UsageGuidance`(何時用 / 何時不用 / 和相近元件怎麼選)。Columns 只有一個決策維度
// (這兩塊要不要並排、放不下時怎麼辦),寬窄的版面關係住設計規格頁「寬窄對照」,不另開原則 story。
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Columns } from './columns'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * Columns 設計原則 —— 何時用 / 何時不用 / 和相近元件怎麼選。完整規則見 `columns.spec.md`。
 */
const meta: Meta = {
  title: 'Design System/Components/Columns/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true })

/** 通知規則卡片的內容區(虛線框 = 那一區的邊,模擬卡片在主區或右側面板裡的寬)。 */
const Region = ({ width, children }: { width: number; children: React.ReactNode }) => (
  <div style={{ width }} className="box-content rounded-md border border-dashed border-border">{children}</div>
)

const EmailGroup = () => (
  <Field>
    <FieldLabel>Email 通知</FieldLabel>
    <CheckboxGroup>
      <Checkbox defaultChecked label="有人指派議題給我" />
      <Checkbox label="每週摘要(週一 09:00 寄出)" />
    </CheckboxGroup>
  </Field>
)

const InAppGroup = () => (
  <Field>
    <FieldLabel>站內通知</FieldLabel>
    <CheckboxGroup>
      <Checkbox defaultChecked label="有人在留言裡 @ 提及我" />
      <Checkbox defaultChecked label="我追蹤的議題狀態改變" />
    </CheckboxGroup>
  </Field>
)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule
          title="✅ 使用 — 卡片裡並列的兩塊,在寬的主區並排"
          note="Email 通知與站內通知是並列、互不依賴的兩組:那一區夠寬(標準密度 496 以上)時並排、等寬,中間空 loose"
        >
          <Region width={640}>
            <Columns><EmailGroup /><InAppGroup /></Columns>
          </Region>
          <ExampleCaption>↑ 那一區 640:兩塊並排,每塊 (640 − loose) / 2</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="✅ 使用 — 同一張卡片放進窄的右側面板,自動上下排"
          note="那一區窄於門檻時兩塊各 240 放不下,改上下排、每塊整條寬;中間的間距改成上下,還是同一個 loose。判斷看那一區自己多寬,不看整個螢幕"
        >
          <Region width={320}>
            <Columns><EmailGroup /><InAppGroup /></Columns>
          </Region>
          <ExampleCaption>↑ 那一區 320:上下排,每塊 320,上下空 loose</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 兩個 w-1/2 寫死各占一半"
          note="寫死一半,那一區變窄時每塊跟著被擠,低於 240 字就被擠斷、勾選項一行一兩個字。要並排的兩塊改用 Columns"
        >
          <Region width={320}>
            {/* @columns-allow: 設計原則頁「何時不用」示範寫死各占一半的反例;2026-12-20 複查:這一格仍是「❌ 兩個 w-1/2 寫死各占一半」的反例,理由成立 */}
            <div className="flex gap-[var(--layout-space-loose)]">
              <div className="w-1/2"><EmailGroup /></div>
              <div className="w-1/2"><InAppGroup /></div>
            </div>
          </Region>
          <ExampleCaption warn>↑ 那一區 320 仍硬排兩欄:每塊只剩約 150,字被擠斷</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 用視窗斷點(md:grid-cols-2)決定並不並排"
          note="同一個視窗寬,側欄與右側面板打開或關上會讓主區差好幾百;看視窗會在面板打開時判錯。Columns 看的是那一區自己的寬"
        />

        <TutorialRule
          title="❌ 放三塊以上"
          note="只定義了左右兩塊;三塊以上放不下時怎麼換排沒有決定過,開發階段會提醒。卡片格請先回規格"
        />
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="和相近元件怎麼選"
          note={<>
            兩塊不同的內容並排、放不下上下排 → Columns;
            整塊內容要最大寬、置中 → WidthContainer(Columns 常放在它裡面);
            key / value 資料排兩欄 → DescriptionList 的 <code>cols</code>;
            一個欄位的標籤在左、輸入在右 → Field 的 <code>orientation="horizontal"</code>;
            操作按鈕放不下 → 操作列收進「⋯」選單。版面關係見{' '}
            <StoryLink kind="Design System/Components/Columns/設計規格" name="寬窄對照">設計規格 → 寬窄對照</StoryLink>。
          </>}
        />
      </UsageSection>
    </TutorialPage>
  ),
}
