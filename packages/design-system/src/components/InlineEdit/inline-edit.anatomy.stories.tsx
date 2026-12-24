import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useArgs } from 'storybook/preview-api'
import { InlineEdit } from './inline-edit'
import { Field, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { DocTable, DocText, ExampleSection, ExampleStack, StoryLink, Td, Th, TutorialList, TutorialPage } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SpecLabel, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
// 就地編輯無 disabled 態的世界級對照(cite,per M22):
//   MUI X isCellEditable/cellMode https://mui.com/x/react-data-grid/editing/
//   AG Grid editable https://www.ag-grid.com/react-data-grid/cell-editing/
//   Atlassian inline-edit readView/editView https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/internal/read-view.tsx
//
// InlineEdit 設計規格(anatomy)—— view ↔ edit 二態就地編輯 primitive。
// Model A(2026-07-16):view 不自帶幾何 cva,委派控件 view mode / fieldViewGeometry helper;read↔edit 零跳。
const meta: Meta<typeof InlineEdit> = {
  title: 'Design System/Components/InlineEdit/設計規格',
  component: InlineEdit,
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof InlineEdit>

// ── shared UI ────────────────────────────────────────────────────────────────
function PropRow({ name, type, def, desc }: { name: string; type: string; def: string; desc: string }) {
  return (
    <tr>
      <Td mono>{name}</Td>
      <Td mono className="whitespace-normal">{type}</Td>
      <Td mono className="whitespace-normal">{def}</Td>
      <Td>{desc}</Td>
    </tr>
  )
}
function Stateful({ value: initial, ...props }: Omit<React.ComponentProps<typeof InlineEdit>, 'onCommit'>) {
  const [value, setValue] = React.useState(initial)
  return <InlineEdit {...props} value={value} onCommit={setValue} />
}

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="閱讀與編輯"
        description={<>同一個位置有兩種樣子。在<StoryLink kind="Design System/Components/InlineEdit/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>點一下就能切換。</>}
      >
        <DocTable aria-label="InlineEdit 的兩種樣子">
          <thead><tr><Th>樣子</Th><Th>什麼時候</Th><Th>顯示什麼</Th></tr></thead>
          <tbody>
            <tr><Td>閱讀</Td><Td>平常，以及儲存或取消之後</Td><Td>文字。可以編輯時，移到上面會出現底色。</Td></tr>
            <tr><Td>編輯</Td><Td>點一下文字之後</Td><Td>同尺寸的輸入框。高度與內距和閱讀時相同，文字起點不動。</Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>
      <ExampleSection title="屬性">
        <PropertyTable />
      </ExampleSection>
    </ExampleStack>
  ),
}

type InspectorArgs = {
  value: string
  editable: boolean
  multiline: boolean
  size: 'sm' | 'md' | 'lg'
}

export const Inspector: StoryObj<InspectorArgs> = {
  name: '元件檢閱器',
  args: { value: '更新檔案存取權限', editable: true, multiline: false, size: 'sm' },
  argTypes: {
    value: { name: '內容', control: 'text' },
    editable: { name: '允許編輯', control: 'boolean' },
    multiline: { name: '多行', control: 'boolean' },
    size: { name: '尺寸', control: 'inline-radio', options: ['sm', 'md', 'lg'] },
  },
  render: function InspectorRender(args) {
    const [, updateArgs] = useArgs<InspectorArgs>()
    return (
      <ExampleSection
        title="任務摘要"
        description={!args.editable ? '目前僅供閱讀。開啟「允許編輯」後即可修改。' : args.multiline
          ? '按 Enter 換行，移出欄位儲存，按 Esc 取消。'
          : '點一下修改。按 Enter 儲存，按 Esc 取消。清空內容可查看提示。'}
      >
        <InlineEdit {...args} label="任務摘要" placeholder="加上摘要…" onCommit={value => updateArgs({ value })} />
      </ExampleSection>
    )
  },
}

function PropertyTable() {
  return (
    <DocTable aria-label="InlineEdit 屬性表">
        <thead>
          <tr>
            <Th>屬性</Th>
            <Th>型別</Th>
            <Th>預設</Th>
            <Th>說明</Th>
          </tr>
        </thead>
        <tbody>
          <PropRow name="value" type="T" def="—" desc="目前顯示的值，也是開始編輯時的草稿。" />
          <PropRow name="onCommit" type="(next: T) => void" def="—" desc="提交時若草稿有變更，將新值交給外層更新。這裡不檢查內容，需要檢查時由外層決定要不要更新。" />
          <PropRow name="editable" type="boolean" def="true" desc="設為 false 只顯示內容，移除編輯入口。" />
          <PropRow name="placeholder" type="string" def="—" desc="可以編輯時，空字串、null 或空陣列都會直接顯示提示，略過 renderRead。不能編輯時改顯示「-」。" />
          <PropRow name="renderRead" type="(v: T) => ReactNode" def="String(value)" desc="格式化時使用對應元件的 view 模式，例如顯示狀態的 Select。" />
          <PropRow name="renderEdit" type="(p) => ReactNode" def="Input / Textarea" desc="非字串值須提供編輯元件，並接上草稿值、更新方法和無障礙名稱。" />
          <PropRow name="multiline" type="boolean" def="false" desc="保留換行，預設用 Textarea 編輯。沒有開啟時，單行放不下的字以省略號截斷，滑過可看全文。" />
          <PropRow name="editMaxRows" type="number" def="不限" desc="多行編輯時超過此行數就改用捲動。" />
          <PropRow name="as" type="'span'|'h1'..'h6'|'p'|'div'" def="'span'" desc="閱讀時的 HTML 元素，標題依文件層級設定。" />
          <PropRow name="size" type="'sm'|'md'|'lg'" def="sm" desc="優先使用指定尺寸，未指定則繼承 Field。" />
          <PropRow name="label" type="string" def="—" desc="用於編輯按鈕和輸入框的無障礙名稱。" />
        </tbody>
      </DocTable>
  )
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <TutorialPage>
      <DocText>
        檢視時滑過只改底色，鍵盤聚焦才顯示邊框。編輯時沿用對應欄位的色彩。到<StoryLink kind="Design System/Components/InlineEdit/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>滑過文字，再按 Tab 比較兩者。
      </DocText>
      <DocTable aria-label="InlineEdit 色彩表">
          <thead>
            <tr>
              <Th>狀態</Th><Th>背景</Th><Th>邊框</Th><Th>文字</Th>
            </tr>
          </thead>
          <tbody>
            <tr><Td mono>view</Td><Td><TokenCell token="transparent" /></Td><Td><TokenCell token="transparent" /></Td><Td><TokenCell token="--foreground" /></Td></tr>
            <tr><Td mono>view:hover</Td><Td><TokenCell token="--neutral-hover" /></Td><Td><TokenCell token="transparent" /></Td><Td><TokenCell token="--foreground" /></Td></tr>
            <tr><Td mono>view:focus-visible</Td><Td><TokenCell token="transparent" /></Td><Td><TokenCell token="--primary" /></Td><Td><TokenCell token="--foreground" /></Td></tr>
            <tr><Td mono>editable=false</Td><Td><TokenCell token="transparent" /></Td><Td><TokenCell token="transparent" /></Td><Td><TokenCell token="--foreground" /></Td></tr>
            <tr><Td mono>edit</Td><Td><TokenCell token="--surface" /></Td><Td><TokenCell token="--border" /></Td><Td><TokenCell token="--foreground" /></Td></tr>
            <tr><Td mono>edit:focus</Td><Td><TokenCell token="--surface" /></Td><Td><TokenCell token="--primary" /></Td><Td><TokenCell token="--foreground" /></Td></tr>
          </tbody>
        </DocTable>
    </TutorialPage>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <TutorialPage>
      <DocText>
        單獨使用或外層 Field 未指定尺寸時，預設為 <code>sm</code>。點選下方任一列可比較進入編輯前後的高度。
      </DocText>
      <DocTable>
        <thead>
          <tr>
            <Th>size</Th><Th>高度 token</Th><Th>水平內距</Th><Th>字級</Th>
          </tr>
        </thead>
        <tbody>
          <tr><Td mono>sm（預設）</Td><Td mono>--field-height-sm</Td><Td mono>--field-px</Td><Td mono>text-body</Td></tr>
          <tr><Td mono>md</Td><Td mono>--field-height-md</Td><Td mono>--field-px</Td><Td mono>text-body</Td></tr>
          <tr><Td mono>lg</Td><Td mono>--field-height-lg</Td><Td mono>--field-px</Td><Td mono>text-body-lg</Td></tr>
        </tbody>
      </DocTable>
      <div className="grid max-w-[860px] grid-cols-[80px_1fr] items-center gap-x-6 gap-y-4">
        {(['sm', 'md', 'lg'] as const).map(size => (
          <React.Fragment key={size}>
            <SpecLabel mono>{size}</SpecLabel>
            <Stateful value="季度營運報告" label={`${size} 尺寸標題`} size={size} />
          </React.Fragment>
        ))}
      </div>
    </TutorialPage>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack className="max-w-md">{/* width-container-allow: 有說明文字的範例排版欄(ExampleStack / ExampleSection 疊好幾段範例,靠左對齊說明) */}
      <ExampleSection title="空值" description="沒有內容時顯示提示。填寫後清空再按 Enter，可回到提示文字。">
        <Stateful value="" label="負責人" placeholder="指派負責人…" />
      </ExampleSection>
      <ExampleSection title="不能修改" description="關閉編輯後，滑過沒有底色，點了也不會切換。沒有內容時顯示短橫線，不顯示填寫提示。">
        <FieldGroup labelWidth={96}>
          <Field orientation="horizontal">
            <FieldLabel>任務編號</FieldLabel>
            <Stateful value="PROJ-482" label="任務編號" editable={false} />
          </Field>
          <Field orientation="horizontal">
            <FieldLabel>結案備註</FieldLabel>
            <Stateful value="" label="結案備註" placeholder="新增結案備註…" editable={false} />
          </Field>
        </FieldGroup>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>按 Tab 移到「編輯」按鈕，再按 Enter 或空白鍵開始編輯。若 <code>editable</code> 設為 false，Tab 會略過這個欄位。</li>
      <li>單行按 Enter 提交，多行按 Enter 換行、Ctrl + Enter 或 ⌘ + Enter 提交。中文選字時按 Enter 只會確認選字。</li>
      <li>Esc 放棄草稿。若選單仍開著，第一次 Esc 關閉選單，再按一次才取消編輯。</li>
      <li>用鍵盤提交或取消後，焦點會回到編輯按鈕。點到其他欄位時，焦點留在新位置。</li>
      <li>編輯按鈕和標題是分開的元素。用 <code>as</code> 設定標題層級，並以 <code>label</code> 命名按鈕和輸入框。</li>
    </TutorialList>
  ),
}
