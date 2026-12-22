import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Checkbox } from './checkbox'
import { Tag } from '@/design-system/components/Tag/tag'
import { CATEGORICAL_HUES } from '@/design-system/tokens/categorical-color'
import { CheckboxGroup } from './checkbox-group'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

const meta: Meta<typeof Checkbox> = {
  title: 'Design System/Components/Checkbox/展示',
  component: Checkbox,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '用 Checkbox 勾選可並存的項目，或在送出表單時確認同意。只能選一項時用 RadioGroup，切換後立即生效的設定用 Switch。' } },
  },
}

export default meta
type Story = StoryObj<typeof Checkbox>

export const Modes: Story = {
  name: '四模式',
  parameters: {
    docs: { description: { story: '同一筆同意紀錄，檢視時只顯示勾或叉。獨立的唯讀項保留原色，停用時則變灰。' } },
  },
  render: () => (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="edit">
        <Checkbox defaultChecked label="我同意服務條款" />
      </ExampleSection>
      <ExampleSection title="view">
        <Checkbox mode="view" checked aria-label="已同意服務條款" />
      </ExampleSection>
      <ExampleSection title="readonly">
        <Checkbox readOnly checked label="我同意服務條款" />
      </ExampleSection>
      <ExampleSection title="disabled">
        <Checkbox disabled checked label="我同意服務條款" />
      </ExampleSection>
    </ExampleStack>
  ),
}

export const States: Story = {
  name: '全選與部分勾選',
  parameters: {
    docs: { description: { story: '勾選個別報表，觀察「全選」的變化。按半選的方框可選取全部報表。' } },
  },
  render: () => {
    const reports = ['銷售明細', '退貨明細', '庫存異動']
    const [selected, setSelected] = React.useState([reports[0]])
    const all = selected.length === reports.length
    return (
      <CheckboxGroup aria-label="匯出報表">
        <Checkbox
          label="全選"
          checked={all || (selected.length > 0 ? 'indeterminate' : false)}
          onCheckedChange={(checked) => setSelected(checked === true ? reports : [])}
        />
        {reports.map((report) => (
          <Checkbox
            key={report}
            label={report}
            checked={selected.includes(report)}
            onCheckedChange={(checked) => setSelected((current) => checked === true
              ? [...current, report]
              : current.filter((item) => item !== report))}
          />
        ))}
      </CheckboxGroup>
    )
  },
}

export const PartialReadOnly: Story = {
  name: '唯讀的部分勾選',
  parameters: {
    docs: { description: { story: '五項通知只開了兩項。欄位可以改、唯讀、純檢視時，部分勾選都是同一條橫槓。' } },
  },
  render: () => (
    <ExampleStack className="max-w-sm">{/* width-container-allow: 有說明文字的範例排版欄(ExampleStack / ExampleSection 疊好幾段範例,靠左對齊說明) */}
      <ExampleSection title="edit">
        <Field><FieldLabel>專案通知</FieldLabel><Checkbox defaultChecked="indeterminate" /></Field>
      </ExampleSection>
      <ExampleSection title="readonly">
        <Field mode="readonly"><FieldLabel>專案通知</FieldLabel><Checkbox checked="indeterminate" /></Field>
      </ExampleSection>
      <ExampleSection title="view">
        <Field mode="view"><FieldLabel>專案通知</FieldLabel><Checkbox checked="indeterminate" /></Field>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const VerticalGroup: Story = {
  name: '直式群組',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection title="目前販售">
        <CheckboxGroup aria-label="商品類別">
          <Checkbox size="sm" label="電子產品" readOnly checked />
          <Checkbox size="sm" label="食品飲料" readOnly checked />
        </CheckboxGroup>
      </ExampleSection>
      <ExampleSection title="申請新增類別">
        <CheckboxGroup aria-label="商品類別">
          <Checkbox label="文具用品" />
          <Checkbox label="辦公家具" description="桌椅、收納櫃與屏風" />
          <Checkbox label="清潔用品" />
        </CheckboxGroup>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Horizontal: Story = {
  name: '水平排列',
  render: () => (
    <CheckboxGroup orientation="horizontal" aria-label="通知方式" className="max-w-md">
      <Checkbox label="電子郵件" defaultChecked />
      <Checkbox label="簡訊" />
      <Checkbox label="推播" />
    </CheckboxGroup>
  ),
}

/* ── 類別色勾選框與 Tag 實心款對照(確認圖夾具,test-only)──
 * 給 user 確認「勾選框的勾號 / 半選橫槓 = Tag 實心款的前景」用(2026-12-01;categorical-color.ts「實心底字色原則」範圍是實心底上的一切前景,
 * 兩者都從 CAT_SOLID_TOKENS / CAT_SOLID 取)。12 色相照 CATEGORICAL_HUES(= CAT_SOLID 的順序)各一列:色相名 | Tag 實心款(含移除 ×)|
 * 勾選框 已勾 / 半選 / 未勾;淺色與深色各一組,每一組的框自己鎖主題(data-theme + text-foreground,同 Toast「有標題與描述」的兩欄寫法)。
 * 只服務截圖與量測,不是給讀者看的範例(story-rules.md「Technical probe visibility」)。 */
const SOLID_PARITY_THEMES = [
  { theme: 'light', label: '淺色' },
  { theme: 'dark', label: '深色' },
] as const

export const CategoricalSolidParity: Story = {
  name: '類別色勾選框與 Tag 實心款對照',
  tags: ['test-only'],
  render: () => (
    <div className="flex gap-[var(--layout-space-loose)]">
      {SOLID_PARITY_THEMES.map(({ theme, label }) => (
        <ExampleGroup key={theme}>
          <ExampleCaption>{label}</ExampleCaption>
          <div
            data-theme={theme}
            data-solid-parity={theme}
            className="grid grid-cols-[repeat(5,max-content)] items-center gap-x-[var(--layout-space-loose)] gap-y-[var(--layout-space-tight)] p-[var(--layout-space-loose)] rounded-md bg-canvas text-foreground border border-divider"
          >
            {CATEGORICAL_HUES.map((hue) => (
              <React.Fragment key={hue}>
                <SpecLabel tone="secondary">{hue}</SpecLabel>
                <Tag solid color={hue} onRemove={() => {}} removeAriaLabel={`移除 ${hue}`}>團隊會議</Tag>
                <Checkbox color={hue} checked aria-label={`${hue} 已勾`} />
                <Checkbox color={hue} checked="indeterminate" aria-label={`${hue} 半選`} />
                <Checkbox color={hue} checked={false} aria-label={`${hue} 未勾`} />
              </React.Fragment>
            ))}
          </div>
        </ExampleGroup>
      ))}
    </div>
  ),
}
