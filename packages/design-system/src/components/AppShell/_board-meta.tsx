// 看板檢視頁範例:工作項目的類型圖示、狀態、優先級、人員、日期(`_` 前綴 = 示範用的私有 helper,不進 index)。
// 照抄下游 Tasks `components/work-item-meta.tsx` 看板用到的部分;平台日期格式 / 名片「傳訊息」等平台依賴換成範例內的寫法。
// 唯一刻意不同:進行中 / 完成兩種狀態圖示照 user 2026-12-05 改(下方 STARTED_VISUAL / DONE_VISUAL),下游待同步。
// ── 消費的 SSOT ──
// - 分類色:../../tokens/categorical-color.ts CAT_SOLID_TOKENS —— 類型方塊的底與前景
// - 圖示尺寸:../../patterns/element-anatomy/item-anatomy.tsx ICON_SIZE(16 / 16 / 20)
// - 語意文字色:text-info-text / text-fg-muted(color.spec.md 用途表)
// - 完成的實心圓:--success(Alert / ProgressBar 實心成功同一個底)+ --on-emphasis(實心勾選框同一個前景)
// - 自繪圖示:createLucideIcon(同 ../AgentPanel/agent-panel.tsx StopFilled 的做法)
// - Tag 顏色值:../Select/select.tsx SelectOption['tagVariant']
// - 人員:../PeoplePicker/person-display.tsx PersonData + stories-helpers/scene/person-card.tsx 名冊
import type { LucideIcon } from 'lucide-react'
import { CircleDashed, CircleFadingCheck, CircleX, FileText, RefreshCw, Target, createLucideIcon } from 'lucide-react'
import { CAT_SOLID_TOKENS } from '@/design-system/tokens/categorical-color'
import { ICON_SIZE } from '@/design-system/patterns/element-anatomy/item-anatomy'
import type { SelectOption } from '@/design-system/components/Select/select'
import type { PersonData } from '@/design-system/components/PeoplePicker/person-display'
import { demoPersonData, type DemoPersonName } from '@/design-system/stories-helpers/scene/person-card'
import type { Member, Priority, Status, StatusCategory, WorkItemType } from './_board-data'

interface StatusVisual {
  icon: LucideIcon
  /** 線稿圖示的顏色 = 語意文字色(進行中 info-text,其餘 fg-muted);完成的實心圓自帶顏色,這裡留空 */
  colorClass: string
}

/**
 * 完成 = 實心成功色圓 + 白勾(user 2026-12-05:「done type改用solid成功色的底加白勾」)。
 * 圓的外緣與 lucide CircleCheck 同大(r 10 + 線寬 2 的一半 = 11),勾沿用 CircleCheck 的路徑 —— 換圖示時大小與位置不跳。
 */
const CircleCheckSolid = createLucideIcon('CircleCheckSolid', [
  ['circle', { cx: '12', cy: '12', r: '11', fill: 'var(--success)', stroke: 'none', key: 'disc' }],
  ['path', { d: 'm16 9-5.5 5.5L8 12', stroke: 'var(--on-emphasis)', key: 'check' }],
])

/** 進行中 = 半圈實線、半圈虛點的勾(lucide CircleFadingCheck;user 2026-12-05 指定換掉 CircleDot) */
const STARTED_VISUAL: StatusVisual = { icon: CircleFadingCheck, colorClass: 'text-info-text' }
const DONE_VISUAL: StatusVisual = { icon: CircleCheckSolid, colorClass: '' }

const STATUS_VISUAL_BY_NAME: Record<string, StatusVisual> = {
  'To do': { icon: CircleDashed, colorClass: 'text-fg-muted' },
  Pending: { icon: RefreshCw, colorClass: 'text-info-text' },
  'In progress': STARTED_VISUAL,
  Completed: DONE_VISUAL,
  Cancelled: { icon: CircleX, colorClass: 'text-fg-muted' },
}

const STATUS_VISUAL_BY_CATEGORY: Record<StatusCategory, StatusVisual> = {
  unstarted: { icon: CircleDashed, colorClass: 'text-fg-muted' },
  started: STARTED_VISUAL,
  done: DONE_VISUAL,
  cancelled: { icon: CircleX, colorClass: 'text-fg-muted' },
}

function statusVisual(status: Status): StatusVisual {
  return STATUS_VISUAL_BY_NAME[status.name] ?? STATUS_VISUAL_BY_CATEGORY[status.category]
}

/** 狀態分類的名稱與順序(看板的欄) */
export const STATUS_CATEGORIES: ReadonlyArray<{ key: StatusCategory; label: string }> = [
  { key: 'unstarted', label: 'Unstarted' },
  { key: 'started', label: 'Started' },
  { key: 'done', label: 'Done' },
  { key: 'cancelled', label: 'Cancelled' },
]

export function statusCategoryVisual(category: StatusCategory): StatusVisual {
  return STATUS_VISUAL_BY_CATEGORY[category]
}

/** 狀態 = 圖示 + 名稱(看板卡片用 compact:圖示 → 字 4) */
export function StatusIndicator({ status, className, compact = false }: { status: Status; className?: string; compact?: boolean }) {
  const visual = statusVisual(status)
  const Icon = visual.icon
  const iconGap = compact ? 'gap-1' : 'gap-2' // @layout-space-magic-ok: 圖示 → 字是列內微距(預設 8 = item-anatomy;看板卡片 4 = 下游 Tasks 照抄,2026-12-05)
  return (
    <span className={`inline-flex min-w-0 items-center ${iconGap} ${className ?? ''}`}>
      <Icon aria-hidden size={16} className={`shrink-0 ${visual.colorClass}`} />
      <span className="truncate">{status.name}</span>
    </span>
  )
}

export const PRIORITY_TAG_VARIANT: Record<Priority, NonNullable<SelectOption['tagVariant']>> = {
  Urgent: 'red',
  High: 'orange',
  Medium: 'blue',
  Low: 'neutral',
}

export const PRIORITIES: Priority[] = ['Urgent', 'High', 'Medium', 'Low']

const TYPE_GLYPH: Record<string, LucideIcon> = {
  'task-group': Target,
  task: FileText,
  subtask: FileText,
}

/** 方塊邊長 → 圖案大小(16 → 12、20 → 16,都在圖示刻度上) */
const TYPE_TILE_GLYPH_SIZE: Record<number, number> = { 16: 12, 20: 16 }

/** 類型圖示 = 分類色實心圓角方塊(底 / 前景 = CAT_SOLID_TOKENS 配好的一組) */
export function TypeIcon({ type, size = 'md', className }: { type: WorkItemType; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const px = ICON_SIZE[size]
  const Glyph = TYPE_GLYPH[type.level] ?? FileText
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-md ${className ?? ''}`}
      style={{ width: px, height: px, background: CAT_SOLID_TOKENS[type.color].bg, color: CAT_SOLID_TOKENS[type.color].text }}
    >
      <Glyph size={TYPE_TILE_GLYPH_SIZE[px] ?? TYPE_TILE_GLYPH_SIZE[16]} />
    </span>
  )
}

/** 成員 → DS 人員資料(照片與名片欄位用 DS 範例共用的名冊) */
export function toPersonValue(member: Member): PersonData {
  return demoPersonData(member.name as DemoPersonName, 40)
}

/** 日期顯示 2026/12/12(下游 Tasks 的平台日期格式) */
export function formatDate(iso?: string): string {
  return iso ? iso.slice(0, 10).replace(/-/g, '/') : ''
}
