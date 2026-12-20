// @anatomy-rationale:
//   StateBehavior covered by ColorMatrix「各狀態色彩」段
//     (5 state:edit default / edit focus / readonly / disabled / error)
//     + ModeMatrix(6.)edit / readonly / disabled / error 視覺對照。Textarea
//     的狀態本質就是 mode × state 的色彩 token 組合,集中於 ColorMatrix 比拆
//     5. 更直觀。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Textarea } from './textarea'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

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
      <div>
        <H3>多行文字輸入區</H3>
        <Desc>原生 <code>&lt;textarea&gt;</code> 預留三行。按 Enter 換行，框內不放圖示或操作按鈕。</Desc>
        <div className="border border-border rounded-md p-4 max-w-md">
          <Textarea rows={3} placeholder="請輸入留言..." aria-label="留言" />
        </div>
      </div>

      <div>
        <H3>常用屬性</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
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
          </table>
        </div>
      </div>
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
    placeholder: '寫下您對這個 PR 的 review 意見…',
    defaultValue: '',
    'aria-label': 'PR review 意見（互動檢閱器）',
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
      <div>
        <H3>小尺寸與中尺寸（sm、md）</H3>
        <Desc>兩者都用 <code>text-body</code>（14 px）。上下內距分別讀取 <code>--field-control-py-sm</code> 和 <code>--field-control-py-md</code>。下方是 sm。</Desc>
        <Textarea size="sm" rows={3} placeholder="寫下您的意見..." aria-label="意見（小尺寸）" />
      </div>
      <div>
        <H3>大尺寸（lg）</H3>
        <Desc>字級為 <code>text-body-lg</code>（16 px），上下內距用 <code>--field-control-py-lg</code>。各尺寸的左右內距都用 <code>--field-px</code>。</Desc>
        <Textarea size="lg" rows={3} placeholder="介紹您自己..." aria-label="自我介紹（大尺寸）" />
      </div>
    </ExampleStack>
  ),
}

export const ModeMatrix: Story = {
  name: '模式對照（編輯 / 展示 / 唯讀 / 停用）',
  render: () => (
    <ExampleStack className="max-w-md">
      <div>
        <H3>編輯（edit，預設）</H3>
        <Textarea
          rows={3}
          defaultValue="我覺得這個專案非常有潛力,建議加強 onboarding 的引導流程..."
          aria-label="專案意見（可編輯）"
        />
      </div>
      <div>
        <H3>檢視（view）</H3>
        <Desc>顯示純文字，保留換行，高度隨內容調整。</Desc>
        <Textarea
          mode="view"
          rows={3}
          value="我覺得這個專案非常有潛力,建議加強 onboarding 的引導流程..."
          aria-label="專案意見（展示）"
        />
      </div>
      <div>
        <H3>唯讀（readonly）</H3>
        <Desc>保留底色和內距。文字可以選取、複製。</Desc>
        <Textarea
          mode="readonly"
          rows={3}
          defaultValue="我覺得這個專案非常有潛力,建議加強 onboarding 的引導流程..."
          aria-label="專案意見（唯讀）"
        />
      </div>
      <div>
        <H3>停用（disabled）</H3>
        <Textarea
          mode="disabled"
          rows={3}
          defaultValue="專案已結案:onboarding 引導流程已完成改版。"
          aria-label="專案意見（停用）"
        />
      </div>
      <div>
        <H3>編輯時出錯（error）</H3>
        <Textarea
          error
          rows={3}
          defaultValue="資料不全"
          aria-label="退件原因（錯誤狀態）"
        />
      </div>
    </ExampleStack>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <div>
        <H3>各狀態色彩</H3>
        <Desc>聚焦以邊框換色表示。欄位有錯誤時，聚焦仍保留 <code>--error</code> 邊框。</Desc>
        <div className="overflow-x-auto mb-4">
          <table className="text-caption border-collapse">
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
          </table>
        </div>
      </div>

      <div>
        <H3>實際外觀</H3>
        <div className="grid grid-cols-1 gap-4 max-w-md">
          <div>
            <div className="text-caption text-fg-muted mb-1 font-mono">edit default</div>
            <Textarea rows={2} placeholder="開始輸入..." aria-label="意見（預設狀態）" />
          </div>
          <div>
            <div className="text-caption text-fg-muted mb-1 font-mono">readonly</div>
            <Textarea mode="readonly" rows={2} defaultValue="已送出的意見 — 謝謝您的回饋" aria-label="意見（唯讀狀態）" />
          </div>
          <div>
            <div className="text-caption text-fg-muted mb-1 font-mono">disabled</div>
            <Textarea mode="disabled" rows={2} defaultValue="專案已結案:onboarding 引導流程已完成改版。" aria-label="意見（停用狀態）" />
          </div>
          <div>
            <div className="text-caption text-fg-muted mb-1 font-mono">error</div>
            <Textarea error rows={2} defaultValue="資料不全" aria-label="退件原因（錯誤狀態）" />
          </div>
        </div>
      </div>
    </ExampleStack>
  ),
}

export const RowsResizeMatrix: Story = {
  name: '行數與縮放',
  render: () => (
    <ExampleStack className="max-w-md">
      <div>
        <H3>初始行數</H3>
        <Desc><code>rows</code> 決定一開始能看到幾行。一般表單可從右下角垂直調整高度，<code>min-height</code> 可限制最小高度。</Desc>
        <div className="flex flex-col gap-3">
          <div>
            <div className="text-caption text-fg-muted mb-1 font-mono">rows=2</div>
            <Textarea rows={2} placeholder="短留言..." aria-label="短留言（兩行）" />
          </div>
          <div>
            <div className="text-caption text-fg-muted mb-1 font-mono">rows=3(預設)</div>
            <Textarea rows={3} placeholder="詳細描述..." aria-label="詳細描述（三行）" />
          </div>
        </div>
      </div>

      <div>
        <H3 paragraph>自動調整高度</H3>
        <TutorialList>
          <li><code>autoSize</code> 依內容增高。設定 <code>maxRows</code> 後，超過行數就改為捲動。</li>
          <li><StoryLink kind="Design System/Components/Textarea/展示" name="撐滿對話框的高度">撐滿對話框</StoryLink>用 <code>height="fill"</code>，優先於 <code>autoSize</code>。輸入區最少保留 <code>rows</code> 行，右下角沒有拖曳把手。</li>
        </TutorialList>
      </div>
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
