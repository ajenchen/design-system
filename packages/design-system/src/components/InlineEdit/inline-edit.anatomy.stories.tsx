import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useArgs } from 'storybook/preview-api'
import { InlineEdit } from './inline-edit'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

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
    <tr className="border-b border-divider align-top">
      <td className="py-2 pr-4 font-mono text-caption text-foreground">{name}</td>
      <td className="py-2 pr-4 font-mono text-caption text-fg-secondary">{type}</td>
      <td className="py-2 pr-4 font-mono text-caption text-fg-muted">{def}</td>
      <td className="py-2 text-caption text-fg-secondary">{desc}</td>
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
    <ExampleSection title="閱讀與編輯" description="移到標題上會出現底色，點一下就切換成輸入框。相同尺寸的文字和輸入框共用高度與內距，切換時文字起點保持一致。">
      <Stateful value="第三季營運報告" label="報告標題" />
    </ExampleSection>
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
      <ExampleStack>
        <ExampleSection
          title="任務摘要"
          description={!args.editable ? '目前僅供閱讀。開啟「允許編輯」後即可修改。' : args.multiline
            ? '按 Enter 換行，移出欄位儲存，按 Esc 取消。'
            : '點一下修改。按 Enter 儲存，按 Esc 取消。清空內容可查看提示。'}
        >
          <InlineEdit {...args} label="任務摘要" placeholder="加上摘要…" onCommit={value => updateArgs({ value })} />
        </ExampleSection>
        <details>
          <summary className="cursor-pointer text-body font-medium text-primary">查看全部屬性與預設值</summary>
          <PropertyTable />
        </details>
      </ExampleStack>
    )
  },
}

function PropertyTable() {
  return (
    <ScrollArea className="max-w-[860px]" aria-label="InlineEdit 屬性表">
      <table className="w-full">
        <thead>
          <tr className="border-b-2 border-border text-left">
            <th className="py-2 pr-4 text-caption font-semibold text-fg-muted">Prop</th>
            <th className="py-2 pr-4 text-caption font-semibold text-fg-muted">型別</th>
            <th className="py-2 pr-4 text-caption font-semibold text-fg-muted">預設</th>
            <th className="py-2 text-caption font-semibold text-fg-muted">說明</th>
          </tr>
        </thead>
        <tbody>
          <PropRow name="value" type="T" def="—" desc="目前顯示的值，也是開始編輯時的草稿。" />
          <PropRow name="onCommit" type="(next: T) => void" def="—" desc="提交時若草稿有變更，將新值交給外層更新。" />
          <PropRow name="editable" type="boolean" def="true" desc="設為 false 只顯示內容，移除編輯入口。" />
          <PropRow name="placeholder" type="string" def="—" desc="空字串、null 或空陣列都會直接顯示提示，略過 renderRead。" />
          <PropRow name="renderRead" type="(v: T) => ReactNode" def="String(value)" desc="格式化時使用對應元件的 view 模式，例如顯示狀態的 Select。" />
          <PropRow name="renderEdit" type="(p) => ReactNode" def="Input / Textarea" desc="非字串值須提供編輯元件，並接上草稿值、更新方法和無障礙名稱。" />
          <PropRow name="multiline" type="boolean" def="false" desc="保留換行，預設用 Textarea 編輯。" />
          <PropRow name="editMaxRows" type="number" def="不限" desc="多行編輯時超過此行數就改用捲動。" />
          <PropRow name="as" type="'span'|'h1'..'h6'|'p'|'div'" def="'span'" desc="閱讀時的 HTML 元素，標題依文件層級設定。" />
          <PropRow name="size" type="'sm'|'md'|'lg'" def="sm" desc="優先使用指定尺寸，未指定則繼承 Field。" />
          <PropRow name="label" type="string" def="—" desc="用於編輯按鈕和輸入框的無障礙名稱。" />
        </tbody>
      </table>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="max-w-[860px] space-y-6">
      <p className="text-body text-fg-secondary">
        檢視時滑過只改底色，鍵盤聚焦才顯示邊框。編輯時沿用對應欄位的色彩。
      </p>
      <ScrollArea aria-label="InlineEdit 色彩表">
        <table className="w-full text-caption">
          <thead>
            <tr className="border-b-2 border-border text-left">
              <th className="p-2">狀態</th><th className="p-2">背景</th><th className="p-2">邊框</th><th className="p-2">文字</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-divider"><td className="p-2 font-mono">view</td><td className="p-2 font-mono">transparent</td><td className="p-2 font-mono">transparent</td><td className="p-2 font-mono">--foreground</td></tr>
            <tr className="border-b border-divider"><td className="p-2 font-mono">view:hover</td><td className="p-2 font-mono">--neutral-hover</td><td className="p-2 font-mono">transparent</td><td className="p-2 font-mono">--foreground</td></tr>
            <tr className="border-b border-divider"><td className="p-2 font-mono">view:focus-visible</td><td className="p-2 font-mono">transparent</td><td className="p-2 font-mono">--primary</td><td className="p-2 font-mono">--foreground</td></tr>
            <tr className="border-b border-divider"><td className="p-2 font-mono">editable=false</td><td className="p-2 font-mono">transparent</td><td className="p-2 font-mono">transparent</td><td className="p-2 font-mono">--foreground</td></tr>
            <tr><td className="p-2 font-mono">edit</td><td className="p-2 font-mono">--surface</td><td className="p-2 font-mono">--border / --primary focus</td><td className="p-2 font-mono">--foreground</td></tr>
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="max-w-[860px] space-y-6">
      <p className="text-body text-fg-secondary">
        單獨使用或外層 Field 未指定尺寸時，預設為 <code>sm</code>。點選下方任一列可比較進入編輯前後的高度。
      </p>
      <table className="w-full text-caption">
        <thead>
          <tr className="border-b-2 border-border text-left">
            <th className="p-2">size</th><th className="p-2">高度 token</th><th className="p-2">水平內距</th><th className="p-2">字級</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-divider"><td className="p-2 font-mono">sm（預設）</td><td className="p-2 font-mono">--field-height-sm</td><td className="p-2 font-mono">--field-px</td><td className="p-2 font-mono">text-body</td></tr>
          <tr className="border-b border-divider"><td className="p-2 font-mono">md</td><td className="p-2 font-mono">--field-height-md</td><td className="p-2 font-mono">--field-px</td><td className="p-2 font-mono">text-body</td></tr>
          <tr><td className="p-2 font-mono">lg</td><td className="p-2 font-mono">--field-height-lg</td><td className="p-2 font-mono">--field-px</td><td className="p-2 font-mono">text-body-lg</td></tr>
        </tbody>
      </table>
      <div className="grid grid-cols-[80px_1fr] items-center gap-x-6 gap-y-4">
        {(['sm', 'md', 'lg'] as const).map(size => (
          <React.Fragment key={size}>
            <span className="font-mono text-caption text-fg-muted">{size}</span>
            <Stateful value="季度營運報告" label={`${size} 尺寸標題`} size={size} />
          </React.Fragment>
        ))}
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection title="提交與取消" description="修改備註後按 Esc，確認原值還在。再改一次，點到下一欄，這次會提交新值。">
        <Stateful value="週三前確認出貨日期" label="出貨備註" />
      </ExampleSection>
      <ExampleSection title="空值" description="沒有內容時顯示提示。填寫後清空再按 Enter，可回到提示文字。">
        <Stateful value="" label="負責人" placeholder="指派負責人…" />
      </ExampleSection>
    </ExampleStack>
  ),
}

// auto-sm 雙通道：Field 對直接 child 同步偵測 `fieldPreferredSize`；wrapper / memo / HOC
// 遮蔽 static 時，InlineEdit 掛載後主動註冊偏好，Field 控件槽隨即跟上。顯式 size 優先。
function CascadeDemo() {
  const [title, setTitle] = React.useState('修正 Safari 偶爾無法完成結帳的問題')
  const [owner, setOwner] = React.useState('')
  return (
    <div className="w-[420px] rounded-md border border-border bg-surface p-[var(--layout-space-loose)]">
      {/* Field 偵測 InlineEdit 靜態 fieldPreferredSize='sm' → 未指定 size 自動收 sm;
          vertical orientation → InlineEdit -mx 讓 view 值落 FieldLabel 同左緣 */}
      <Field className="mb-4">
        <FieldLabel>任務標題</FieldLabel>
        <InlineEdit value={title} onCommit={setTitle} label="任務標題" />
      </Field>
      <Field>
        <FieldLabel>負責人</FieldLabel>
        <InlineEdit value={owner} onCommit={setOwner} label="負責人" placeholder="指派…" />
      </Field>
    </div>
  )
}
export const InFieldCascade: Story = {
  name: '垂直欄位的尺寸與左緣對齊',
  render: () => <CascadeDemo />,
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
