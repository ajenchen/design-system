// @overlay-open-skip: 2026-12-11 BL-026 —— 唯一的浮層是「四模式」disabled 那一格停用欄位外層的 Tooltip(一句純文字說明停用原因),這一格看的是欄位的停用樣子;
// 提示打開的樣子 = Tooltip 本身,由 tooltip.stories.tsx「基本用法」與 tooltip.anatomy.stories.tsx(defaultOpen)拍。預設打開會蓋住上一格「readonly」的欄位。
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Search, Eye, EyeOff, ChevronUp, ChevronDown } from 'lucide-react'
import { Input } from './input'
import { ItemInlineAction } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Field, FieldLabel, FieldError } from '@/design-system/components/Field/field'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { cn } from '@/lib/utils'

const meta: Meta<typeof Input> = {
  title: 'Design System/Components/Input/展示',
  component: Input,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '用 Input 輸入單行文字，例如姓名、搜尋詞或訂單編號。需要分段換行時用 Textarea，金額與數量用 NumberInput。' } },
  },
}

export default meta
type Story = StoryObj<typeof Input>

/* ── 電子郵件格式錯誤 ── */
// 離開欄位才檢查、開始修改就先清掉(form-validation.spec.md「驗證時機」);一進頁停在剛離開欄位的樣子。
// 錯誤訊息用 Field + FieldError(2026-07-04 稽核 Dim 24:不手刻 <p>,重複 FieldError 內部樣式 = drift 來源)。
function EmailWithError() {
  const [email, setEmail] = React.useState('alice@')
  const [checked, setChecked] = React.useState(true)
  const invalid = checked && email !== '' && !/^\S+@\S+\.\S+$/.test(email)
  return (
    <Field invalid={invalid} className="max-w-sm">
      <FieldLabel>電子郵件</FieldLabel>
      <Input
        type="email"
        value={email}
        onChange={(e) => { setEmail(e.target.value); setChecked(false) }}
        onBlur={() => setChecked(true)}
      />
      <FieldError>
        {invalid ? (email.endsWith('@') ? '請補上 @ 後的網域，例如 alice@example.com' : '請輸入完整的電子郵件，例如 alice@example.com') : undefined}
      </FieldError>
    </Field>
  )
}

export const ErrorState: Story = {
  name: '電子郵件格式錯誤',
  parameters: { docs: { description: { story: '電子郵件少了網域。開始修改後錯誤會先消失，離開欄位再檢查一次。' } } },
  render: () => <EmailWithError />,
}

/* ── 四模式 ── */
// 量測依據:scripts/gates/browser/field-view-typography-invariant.mjs、readonly-focus-pointer-invariant.mjs 與視覺標準圖;
// 讀者看 Field 展示「四種模式怎麼選」。
export const Modes: Story = {
  name: '四模式',
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="edit" description="可以修改商品名稱">
        <Input defaultValue="無線降噪耳機" placeholder="輸入商品名稱" aria-label="商品名稱" />
      </ExampleSection>
      <ExampleSection title="view" description="只顯示資料，不佔鍵盤停留點">
        <Input mode="view" value="無線降噪耳機" aria-label="商品名稱（檢視）" />
      </ExampleSection>
      <ExampleSection title="readonly" description="保留表單外觀，可以選取與複製文字">
        <Input mode="readonly" defaultValue="無線降噪耳機" aria-label="商品名稱（唯讀）" />
      </ExampleSection>
      <ExampleSection title="disabled" description="目前方案無法修改，移到欄位上查看原因">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Input mode="disabled" defaultValue="無線降噪耳機" aria-label="商品名稱（停用）" />
            </div>
          </TooltipTrigger>
          <TooltipContent>此欄位在免費方案中不可用</TooltipContent>
        </Tooltip>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const SizeAlignment: Story = {
  name: '檔名隨內容調整寬度',
  parameters: { docs: { description: { story: '重新命名檔案時，讓副檔名緊跟在輸入框後。試著增減文字，觀察欄寬如何變化。' } } },
  render: () => (
    <div className="flex items-center gap-[var(--layout-space-tight)] max-w-sm">
      <Input size="sm" width="hug" defaultValue="季度採購明細" placeholder="檔名" aria-label="檔名（不含副檔名）" />
      <span className="text-body text-fg-secondary">.xlsx</span>
    </div>
  ),
}

/* @story-history: WithIcon retired per F migration 2026-05-15 — anatomy.stories.tsx auto-compile owns icon slot showcase。 */
/* ── endAction（Inline Action 宣告式 API）與 endSlot ── */
// 尋找欄的規則(筆數在框內、0/0、空白不寫筆數、先不放清除)住 input.spec.md「在內容裡尋找」。
// 筆數不是按鈕,endAction 表達不出 → 筆數與上一筆 / 下一筆一起放進 endSlot,兩顆鈕用公開的 ItemInlineAction、不傳 size。
const MEETING_NOTES = '第三季預算審查延到週四。行銷預算調降一成，廣告費改為按季結算。研發預算維持不變，招募計畫下季再議。'
function FindInNotes() {
  const [query, setQuery] = React.useState('預算')
  const [current, setCurrent] = React.useState(0)
  const pieces = query ? MEETING_NOTES.split(query) : [MEETING_NOTES]
  const total = pieces.length - 1
  const index = total > 0 ? Math.min(current, total - 1) : 0
  const step = (delta: number) => setCurrent((index + delta + total) % total)
  const position = total > 0 ? index + 1 : 0
  const spoken = !query ? '' : total > 0 ? `第 ${position} 筆，共 ${total} 筆` : `找不到符合「${query}」的內容`
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <Input
        startIcon={Search}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setCurrent(0) }}
        placeholder="在紀錄中尋找"
        aria-label="在週會紀錄中尋找"
        endSlot={
          <>
            {query && <span aria-hidden="true" className="shrink-0 whitespace-nowrap tabular-nums text-fg-secondary">{position}/{total}</span>}
            <span role="status" aria-live="polite" className="sr-only">{spoken}</span>
            <ItemInlineAction action={{ icon: ChevronUp, label: '上一筆', onClick: () => step(-1), disabled: total === 0 }} />
            <ItemInlineAction action={{ icon: ChevronDown, label: '下一筆', onClick: () => step(1), disabled: total === 0 }} />
          </>
        }
      />
      <p className="rounded-md border border-border bg-surface px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] text-body">
        {pieces.map((piece, i) => (
          <React.Fragment key={i}>
            {piece}
            {i < total && <mark className={cn('rounded-md text-inherit', i === index ? 'bg-search-match-current' : 'bg-search-match')}>{query}</mark>}
          </React.Fragment>
        ))}
      </p>
    </div>
  )
}

export const EndAction: Story = {
  name: '尾端操作',
  render: () => {
    const [showPwd, setShowPwd] = React.useState(false)

    return (
      <ExampleStack className="max-w-sm">
        <ExampleSection title="分享連結的密碼" description="按眼睛圖示顯示密碼，核對後再按一次隱藏。">
          <Input
            type={showPwd ? 'text' : 'password'}
            defaultValue="Summer-Sale-2026"
            aria-label="分享連結的密碼"
            endAction={{
              icon: showPwd ? EyeOff : Eye,
              label: showPwd ? '隱藏密碼' : '顯示密碼',
              onClick: () => setShowPwd(!showPwd),
            }}
          />
        </ExampleSection>
        <ExampleSection title="在週會紀錄中尋找" description="框裡顯示目前是第幾筆，按箭頭跳到上一筆或下一筆。找不到時顯示 0/0，兩個箭頭停用。">
          <FindInNotes />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

// @story-history: BorderStates retired 2026-05-17 per audit Dim 24/25 strict re-run —
//   anatomy.stories.tsx StateBehavior「Focus — border-primary」section 已 cover hover/focus 邊框互動
//   (同 2 inputs 同 placeholder「點擊或 Tab 觀察 focus 邊框」)。Showcase tier 展示 anatomy 已覆蓋
//   不教新原則 = retire。ErrorState 已滿足 isInputLike + hasInteractiveStates trait mandate。
