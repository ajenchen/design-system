// @anatomy-rationale:
//   StateBehavior 集中在 ColorMatrix 的狀態用色與 ModeMatrix 的編輯、檢視、唯讀、停用和輸入錯誤範例。
//   共用欄位狀態見 textarea.spec.md「為何無 StateBehavior」。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Textarea } from './textarea'
import { DocTable, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Textarea/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="多行文字輸入區" description={<>原生 <code>&lt;textarea&gt;</code> 預留三行。按 Enter 換行，框內不放圖示或操作按鈕。</>}>
        <div className="border border-border rounded-md p-4 max-w-md">
          <Textarea rows={3} placeholder="請輸入留言..." aria-label="留言" />
        </div>
      </ExampleSection>

      <ExampleSection title="常用屬性">
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit' | 'view' | 'readonly' | 'disabled'", "'edit'", '編輯、檢視、唯讀或停用'],
                ['size', "'sm' | 'md' | 'lg'", "'md'", '字級及上下內距'],
                ['rows', 'number', '3', '初始行數，撐滿時為最少行數'],
                ['height', "'fill'", '—', '填滿直向容器的剩餘空間'],
                ['autoSize', 'boolean | { maxRows?: number }', 'false', '依內容增高，超過 maxRows 後捲動'],
                ['maxLength', 'number', '—', '可輸入的字數上限'],
                ['showCount', 'boolean', 'false', '在說明列右側顯示字數'],
                ['allowOverLimit', 'boolean', 'false', '允許超過上限，離開欄位時顯示超出字數'],
                ['placeholder', 'string', '—', '空值提示'],
                ['error', 'boolean', 'false', '錯誤邊框與 aria-invalid'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: { description: { story: '在 Controls 調整 `rows` 和 `size` 比較行數與內距。切換 `mode` 查看外觀，開啟 `error` 查看錯誤框。' } },
  },
  args: {
    mode: 'edit',
    size: 'md',
    rows: 3,
    error: false,
    placeholder: '請填寫審查意見…',
    defaultValue: '',
    'aria-label': '審查意見',
  },
  argTypes: {
    mode: { control: 'radio', options: ['edit', 'view', 'readonly', 'disabled'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    rows: { control: { type: 'number', min: 1, max: 20 } },
    error: { control: 'boolean', description: '顯示錯誤邊框並設定 aria-invalid' },
    placeholder: { control: 'text' },
    defaultValue: { control: 'text' },
  },
  render: (args) => (
    <div className="max-w-md">
      <Textarea {...args} />
    </div>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection
        title="固定三行，對照實際內距。"
        description={<>左右都用 <code>--field-px</code>，上下依尺寸調整。小和標準尺寸共用字級，輸入高度仍有差異。</>}
      />
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <ExampleSection key={size} title={`${size} · ${size === 'lg' ? 'text-body-lg（16 px）' : 'text-body（14 px）'}`} description={<>上下內距 <code>--field-control-py-{size}</code></>}>
          <Textarea size={size} rows={3} placeholder="請填寫審查意見…" aria-label={`審查意見（${size}）`} />
        </ExampleSection>
      ))}
    </ExampleStack>
  ),
}

export const ModeMatrix: Story = {
  name: '模式對照（編輯 / 展示 / 唯讀 / 停用）',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection title="編輯（edit，預設）">
        <Textarea
          rows={3}
          defaultValue="建議在第一次登入時，示範如何建立專案。"
          aria-label="專案意見（可編輯）"
        />
      </ExampleSection>
      <ExampleSection title="檢視（view）" description="顯示純文字，保留換行，高度隨內容調整。">
        <Textarea
          mode="view"
          rows={3}
          value="建議在第一次登入時，示範如何建立專案。"
          aria-label="專案意見（展示）"
        />
      </ExampleSection>
      <ExampleSection title="唯讀（readonly）" description="保留底色和內距。文字可以選取、複製。">
        <Textarea
          mode="readonly"
          rows={3}
          defaultValue="建議在第一次登入時，示範如何建立專案。"
          aria-label="專案意見（唯讀）"
        />
      </ExampleSection>
      <ExampleSection title="停用（disabled）">
        <Textarea
          mode="disabled"
          rows={3}
          defaultValue="建議在第一次登入時，示範如何建立專案。"
          aria-label="專案意見（停用）"
        />
      </ExampleSection>
      <ExampleSection title="編輯時出錯（error）">
        <Textarea
          error
          rows={3}
          defaultValue="資料不全"
          aria-label="退件原因（錯誤狀態）"
        />
      </ExampleSection>
    </ExampleStack>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="各狀態色彩" description={<>聚焦以邊框換色表示。欄位有錯誤時，聚焦仍保留 <code>--error</code> 邊框。</>}>
        <DocTable>
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>底色</Th>
                <Th>邊框</Th>
                <Th>文字</Th>
                <Th>空值提示</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>edit default</Td>
                <Td><TokenCell token="--surface" display="surface" /></Td>
                <Td><TokenCell token="--border" display="border" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
              </tr>
              <tr>
                <Td mono>edit focus</Td>
                <Td><TokenCell token="--surface" display="surface" /></Td>
                <Td><TokenCell token="--primary" display="primary" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
              </tr>
              <tr>
                <Td mono>view</Td>
                <Td>透明</Td>
                <Td>透明</Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td>空值顯示「-」</Td>
              </tr>
              <tr>
                <Td mono>readonly</Td>
                <Td><TokenCell token="--bg-readonly" display="bg-readonly" /></Td>
                <Td>透明，鍵盤聚焦用 primary</Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td>—</Td>
              </tr>
              <tr>
                <Td mono>disabled</Td>
                <Td><TokenCell token="--bg-disabled" display="bg-disabled" /></Td>
                <Td>透明</Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
              </tr>
              <tr>
                <Td mono>error</Td>
                <Td><TokenCell token="--surface" display="surface" /></Td>
                <Td><TokenCell token="--error" display="error" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="實際外觀">
        <div className="grid grid-cols-1 gap-4 max-w-md">
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">edit default</SpecLabel>
            <Textarea rows={2} placeholder="開始輸入..." aria-label="意見（預設狀態）" />
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">readonly</SpecLabel>
            <Textarea mode="readonly" rows={2} defaultValue="已送出的意見 — 謝謝您的回饋" aria-label="意見（唯讀狀態）" />
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">disabled</SpecLabel>
            <Textarea mode="disabled" rows={2} defaultValue="建議在第一次登入時，示範如何建立專案。" aria-label="意見（停用狀態）" />
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">error</SpecLabel>
            <Textarea error rows={2} defaultValue="資料不全" aria-label="退件原因（錯誤狀態）" />
          </ExampleGroup>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const RowsResizeMatrix: Story = {
  name: '行數與縮放',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection title="初始行數" description={<><code>rows</code> 決定一開始能看到幾行。一般表單可從右下角垂直調整高度，<code>min-height</code> 可限制最小高度。</>}>
        <div className="flex flex-col gap-3">
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">rows=2</SpecLabel>
            <Textarea rows={2} placeholder="短留言..." aria-label="短留言（兩行）" />
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">rows=3(預設)</SpecLabel>
            <Textarea rows={3} placeholder="詳細描述..." aria-label="詳細描述（三行）" />
          </ExampleGroup>
        </div>
      </ExampleSection>

      <ExampleSection title="自動調整高度" paragraph>
        <TutorialList>
          <li><code>autoSize</code> 依內容增高。設定 <code>maxRows</code> 後，超過行數就改為捲動。</li>
          <li><StoryLink kind="Design System/Components/Textarea/展示" name="撐滿對話框的高度">撐滿對話框</StoryLink>用 <code>height="fill"</code>，優先於 <code>autoSize</code>。輸入區最少保留 <code>rows</code> 行，右下角沒有拖曳把手。</li>
        </TutorialList>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>用 <code>FieldLabel</code> 連結原生 <code>&lt;textarea&gt;</code>。單獨使用時，另提供可辨識的名稱。</li>
      <li>按 Tab 進出欄位，按 Enter 換行。唯讀欄位有值時，按 Tab 可聚焦並複製文字。</li>
      <li>用 <code>aria-describedby</code> 連結說明，<code>aria-invalid</code> 標示錯誤，<code>aria-errormessage</code> 指向修正方法。</li>
    </TutorialList>
  ),
}
