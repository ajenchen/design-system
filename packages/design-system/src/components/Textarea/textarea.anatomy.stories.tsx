// @anatomy-rationale: 規則主人 = textarea.spec.md(2026-12-23 複查)
//   StateBehavior N/A — 跟所有輸入欄位相同:唯讀、停用看 Field 規格 StateBehavior 與 Field 展示 ValueInsteadOfControl,聚焦、錯誤看 Field 規格 ColorMatrix;多行唯讀填灰底、保留內距,寫在 Inspector。
//   ColorMatrix N/A — 各狀態的底色、邊框、文字色跟所有輸入欄位相同,看 Field 規格 ColorMatrix。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Textarea, type TextareaProps } from './textarea'
import { Input } from '@/design-system/components/Input/input'
import { DocTable, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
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
        <div className="border border-border rounded-md p-[var(--layout-space-loose)] max-w-md">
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
                ['rows', 'number', '3', '初始行數，撐滿時為最少行數。依內容增高時，有寫才當最少行數，沒寫就從一行開始'],
                ['height', "'fill'", '—', '填滿直向容器的剩餘空間'],
                ['autoSize', 'boolean | { maxRows?: number }', 'false', '依內容增高，超過 maxRows 後捲動'],
                ['maxLength', 'number', '—', '可輸入的字數上限'],
                ['showCount', 'boolean', 'false', '在說明列右側顯示字數'],
                ['allowOverLimit', 'boolean', 'false', '允許超過上限，離開欄位時顯示超出字數'],
                ['placeholder', 'string', '—', '可以編輯時的提示字。檢視、唯讀和停用時不顯示，沒有值就顯示「-」'],
                ['showPlaceholderWhenDisabled', 'boolean', 'false', '停用又沒有值時顯示自己寫的 placeholder，不顯示「-」。提示字要說明為什麼還不能填，並在程式碼寫下理由'],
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
  args: {
    mode: 'edit',
    size: 'md',
    rows: 3,
    error: false,
    placeholder: '請填寫審查意見…',
    defaultValue: '第二頁的金額跟合約不符，請確認。\n附件三缺少簽名頁。',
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
    <ExampleSection
      className="max-w-md"
      description={<>切換 <code>mode</code>，看同一段兩行文字怎麼呈現。唯讀時換成灰底、沒有外框，內距不變，標出整段文字的範圍，文字可以選取、複製。什麼情況用哪一種，見 Field 的<StoryLink kind="Design System/Components/Field/展示" name="四種模式怎麼選">四種模式怎麼選</StoryLink>。字級和外框色跟其他輸入欄位相同，見 <StoryLink kind="Design System/Components/Field/設計規格" name="尺寸對照表">Field 設計規格</StoryLink>。</>}
    >
      {/* defaultValue 只在掛上時讀:換了就重新掛上,預覽才跟著變 */}
      <Textarea key={String((args as TextareaProps).defaultValue)} {...args} />
    </ExampleSection>
  ),
}

// 只講 Textarea 自己的上下內距;字級、左右內距跟所有輸入欄位相同(Field 規格 SizeMatrix)
export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection
        title="一行時跟同尺寸的 Input 等高"
        description="Textarea 的高度由行數決定，尺寸只改字級和上下內距。上下內距剛好讓只有一行的 Textarea 跟旁邊的 Input 一樣高。這裡縮成一行只是為了對照，只填一行字時用 Input。"
      />
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <ExampleSection key={size} title={size} description={<>上下內距 <code>--field-control-py-{size}</code></>}>
          <div className="flex items-start gap-3">
            <Input size={size} placeholder="合約編號" aria-label={`合約編號（${size}）`} />
            <Textarea size={size} rows={1} placeholder="審查意見" aria-label={`審查意見（${size}）`} />
          </div>
        </ExampleSection>
      ))}
    </ExampleStack>
  ),
}

// 量測依據 readonly-focus-pointer-invariant.mjs;讀者看 Field 展示 ValueInsteadOfControl,或在 Inspector 切 mode
export const ModeMatrix: Story = {
  name: '模式對照（編輯 / 展示 / 唯讀 / 停用）',
  tags: ['test-only'],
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

export const RowsResizeMatrix: Story = {
  name: '行數與縮放',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection title="固定行數" description={<><code>rows</code> 決定一開始看得到幾行。拖曳右下角可以改高度，要限制最矮就加 <code>min-h-*</code>。</>}>
        <Textarea rows={2} placeholder="短留言…" aria-label="短留言（兩行）" />
      </ExampleSection>

      <ExampleSection title="跟著內容長高" description={<>在最後一行按 Enter 繼續寫。<code>autoSize</code> 讓框跟著長高，到 <code>maxRows</code> 行後改在框內捲動。</>}>
        <Textarea autoSize={{ maxRows: 5 }} defaultValue={'確認會議室\n寄出議程\n準備投影片'} aria-label="會前待辦（最多五行）" />
      </ExampleSection>

      <ExampleSection
        title="撐滿容器"
        description={<>對話框裡的大量文字用 <code>height="fill"</code> <StoryLink kind="Design System/Components/Textarea/展示" name="撐滿對話框的高度">撐滿剩下的高度</StoryLink>，優先於 <code>autoSize</code>。最少保留 <code>rows</code> 行，右下角沒有拖曳把手。</>}
      />
    </ExampleStack>
  ),
}
