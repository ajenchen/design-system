// @overlay-open-skip: 2026-12-11 BL-026 —— 唯一的浮層是「四模式」disabled 那一格停用欄位外層的 Tooltip(一句純文字說明停用原因),這一格看的是欄位的停用樣子;
// 提示打開的樣子 = Tooltip 本身,由 tooltip.stories.tsx「基本用法」與 tooltip.anatomy.stories.tsx(defaultOpen)拍。預設打開會蓋住上一格「readonly」的欄位。
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Search, Eye, EyeOff, X, ChevronUp, ChevronDown } from 'lucide-react'
import { Input } from './input'
import { Field, FieldLabel, FieldError } from '@/design-system/components/Field/field'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { cn } from '@/lib/utils'

const meta: Meta<typeof Input> = {
  title: 'Design System/Components/Input/展示',
  component: Input,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '單行文字輸入控制項，提供前後圖示、清除與密碼等常見模式。需要輸入短文字、搜尋詞或單行識別資料時使用；多行內容改用 Textarea。' } },
  },
}

export default meta
type Story = StoryObj<typeof Input>

/* ── 四模式 ── */
export const Modes: Story = {
  name: '四模式',
  render: () => (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="edit" description="Focus 時邊框變 primary">
        <Input defaultValue="Wireless Bluetooth Headphones" placeholder="輸入商品名稱" aria-label="商品名稱(edit mode demo)" />
      </ExampleSection>
      <ExampleSection title="view" description="純展示（read-only 內容）— 無 input chrome / 無互動 affordance">
        <Input mode="view" value="Wireless Bluetooth Headphones" aria-label="商品名稱(view 模式示範)" />
      </ExampleSection>
      <ExampleSection title="readonly" description="neutral-2 底色、無邊框、文字正常色">
        <Input mode="readonly" defaultValue="Wireless Bluetooth Headphones" aria-label="商品名稱(readonly mode demo)" />
      </ExampleSection>
      <ExampleSection title="disabled" description="停用原因用 Tooltip 或 Form help text 說明">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Input mode="disabled" defaultValue="Wireless Bluetooth Headphones" aria-label="商品名稱(disabled mode demo)" />
            </div>
          </TooltipTrigger>
          <TooltipContent>此欄位在免費方案中不可用</TooltipContent>
        </Tooltip>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ── 尺寸與 Button 對齊 ── */
const SIZE_NAME = { sm: '小', md: '標準', lg: '大' } as const
export const SizeAlignment: Story = {
  name: '三種尺寸',
  // 只留欄位本身(稽核 L101:拿掉三顆 primary 送出與程式碼標籤);尺寸說明放 docs
  parameters: { docs: { description: { story: '由上到下是小、標準、大三種尺寸;同一個尺寸與按鈕、其他欄位等高。' } } },
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {(['sm', 'md', 'lg'] as const).map(size => (
        <Input
          key={size}
          size={size}
          defaultValue="Wireless Bluetooth Headphones"
          aria-label={`商品名稱(${SIZE_NAME[size]}尺寸)`}
          className="max-w-xs"
        />
      ))}
    </div>
  ),
}

/* @story-history: WithIcon retired per F migration 2026-05-15 — anatomy.stories.tsx auto-compile owns icon slot showcase。 */
/* ── endAction（Inline Action 宣告式 API） ── */
// 尋找列:endAction 收陣列 → 清除 × 與上一筆 / 下一筆同一套框內小鈕(inline-action.spec.md「API 設計」一顆或多顆、單顆停用;
// 0.1.0-beta.168,workspace 尋找與取代回報)。三顆都真的會動(F-S2):清除清空、上下切換目前這一筆、沒有相符結果時上下兩顆停用。
const MEETING_NOTES = '週會紀錄:Q3 預算審查延到週四;行銷預算再砍一成,廣告投放改季度結算;研發預算維持不變,招募計畫下季再議。'
function FindInNotes() {
  const [query, setQuery] = React.useState('預算')
  const [current, setCurrent] = React.useState(0)
  const pieces = query ? MEETING_NOTES.split(query) : [MEETING_NOTES]
  const total = pieces.length - 1
  const index = total > 0 ? Math.min(current, total - 1) : 0
  const step = (delta: number) => setCurrent((index + delta + total) % total)
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <Input
        startIcon={Search}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setCurrent(0) }}
        placeholder="在紀錄中尋找"
        aria-label="在週會紀錄中尋找"
        endAction={[
          ...(query ? [{ icon: X, label: '清除', onClick: () => { setQuery(''); setCurrent(0) } }] : []),
          { icon: ChevronUp, label: '上一筆', onClick: () => step(-1), disabled: total === 0 },
          { icon: ChevronDown, label: '下一筆', onClick: () => step(1), disabled: total === 0 },
        ]}
      />
      <p className="text-caption text-fg-muted" aria-live="polite">
        {!query ? '輸入要找的字' : total > 0 ? `第 ${index + 1} 筆,共 ${total} 筆` : '沒有相符的結果'}
      </p>
      <p className="rounded-md border border-border bg-surface p-[var(--layout-space-loose)] text-body">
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
    const [query, setQuery] = React.useState('Bluetooth')
    const [queryLg, setQueryLg] = React.useState('Bluetooth')

    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-sm">
        <div>
          <p className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">顯示/隱藏密碼 — 宣告式 API，Field 自動決定 icon 尺寸和 hover 背景</p>
          <Input
            type={showPwd ? 'text' : 'password'}
            defaultValue="my-secret-123"
            aria-label="密碼"
            endAction={{
              icon: showPwd ? EyeOff : Eye,
              label: showPwd ? '隱藏密碼' : '顯示密碼',
              onClick: () => setShowPwd(!showPwd),
            }}
          />
        </div>
        <div>
          <p className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">清除 — 有值時出現，清空後消失，不佔位</p>
          <Input
            startIcon={Search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="搜尋商品"
            endAction={query ? { icon: X, label: '清除搜尋', onClick: () => setQuery('') } : undefined}
          />
        </div>
        <div>
          <p className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">Size lg — endAction icon 自動放大到 20px，與 startIcon 對稱</p>
          <Input
            size="lg"
            startIcon={Search}
            value={queryLg}
            onChange={(e) => setQueryLg(e.target.value)}
            aria-label="搜尋商品（大尺寸）"
            endAction={queryLg ? { icon: X, label: '清除搜尋', onClick: () => setQueryLg('') } : undefined}
          />
        </div>
        <div>
          <p className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">尋找列 — 多顆用陣列：清除與上一筆 / 下一筆同一套尺寸、色與滑過；沒有相符結果時上下兩顆停用</p>
          <FindInNotes />
        </div>
      </div>
    )
  },
}

/* ── Error ── */
// 2026-07-04 audit Dim 24/M23(d):錯誤訊息改消費 Field + FieldError primitive(對齊 Textarea / TimePicker /
// Rating showcase idiom),不手刻 <p text-error>(重複 FieldError 內部樣式 = drift 來源)。
export const ErrorState: Story = {
  name: '錯誤狀態',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-sm">
      <p className="text-caption text-fg-muted">Error 以紅色邊框表示。錯誤訊息由 FieldError 提供，不在 input 內放狀態 icon</p>
      {/* Field invalid 自動 cascade 到 Input(useResolvedFieldInvalid),不需重複傳 error;
          standalone <Input error> 用法由 anatomy「+ error prop」section 展示 */}
      <Field invalid>
        <FieldLabel>Email</FieldLabel>
        <Input defaultValue="invalid-email@" />
        <FieldError>請輸入有效的 email 地址</FieldError>
      </Field>
    </div>
  ),
}

// @story-history: BorderStates retired 2026-05-17 per audit Dim 24/25 strict re-run —
//   anatomy.stories.tsx StateBehavior「Focus — border-primary」section 已 cover hover/focus 邊框互動
//   (同 2 inputs 同 placeholder「點擊或 Tab 觀察 focus 邊框」)。Showcase tier 展示 anatomy 已覆蓋
//   不教新原則 = retire。ErrorState 已滿足 isInputLike + hasInteractiveStates trait mandate。
