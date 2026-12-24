// @principles-rationale:(依據 columns.spec.md)單一 `UsageGuidance`(何時用 / 何時不用 / 和相近元件怎麼選)。Columns 只有一個決策維度
// (這兩塊要不要並排、放不下時怎麼辦),窄處上下排畫在本頁、換欄門檻寫在設計規格「元件總覽」,不另開原則 story。
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Columns } from './columns'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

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
          title="兩組設定能各自閱讀，就能在窄處上下排"
          note="開啟側欄時，視窗寬度不變，卡片裡能用的空間卻變小了。依卡片內的寬度決定欄數，才能讓每個選項保有足夠的閱讀空間。"
        >
          <Region width={320}>
            <Columns><EmailGroup /><InAppGroup /></Columns>
          </Region>
          <ExampleCaption>面板內只剩 320px，兩組通知依序排滿整行。</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 固定平分寬度"
          note="同樣的面板若強制並排，扣除間距後每欄只剩約 150px，長選項會頻繁換行。比較「每週摘要」的寄送時間在哪裡換行。"
        >
          <Region width={320}>
            {/* @columns-allow: 設計原則頁「何時不用」示範寫死各占一半的反例;2026-12-20 複查:這一格仍是「❌ 兩個 w-1/2 寫死各占一半」的反例,理由成立 */}
            <div className="flex gap-[var(--layout-space-loose)]">
              <div className="w-1/2"><EmailGroup /></div>
              <div className="w-1/2"><InAppGroup /></div>
            </div>
          </Region>
        </TutorialRule>
        <DocText>Columns 只處理兩塊內容。三張以上的卡片或放不下的操作按鈕，應另外安排版面。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>起訖日期、姓和名是一組相關的輸入，用固定間距排成一列，不換行。名稱和電子郵件互不相干，才用 Columns 各占一半。</li>
          <li>整區需要限寬置中時，在 Columns 外層加 WidthContainer。</li>
          <li>姓名、職稱等只供閱讀的資料要排兩欄時，用 <code>DescriptionList</code> 的 <code>cols</code>。</li>
          <li>同一欄位的標籤和輸入框並排時，用 <code>Field</code> 的 <code>orientation="horizontal"</code>。</li>
        </TutorialList>
        <StoryLink kind="Design System/Components/Columns/設計規格" name="元件總覽">查看不同密度下的換欄門檻</StoryLink>
      </UsageSection>
    </TutorialPage>
  ),
}
