// @story-baseline: packages/design-system/src/components/ProgressBar/progress-bar.stories.tsx#InlineTableCell — 表格裡的負責人欄照同款「DataTable + 自訂 cell」寫法
import type { Meta, StoryObj } from '@storybook/react-vite'
import { OverflowIndicator } from './overflow-indicator'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { Avatar, AVATAR_STACK_CLASS, AVATAR_STACK_ITEM_CLASS, avatarStackItemStyle } from '@/design-system/components/Avatar/avatar'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import { samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { DEMO_PERSON_PHOTO, type DemoPersonName } from '@/design-system/stories-helpers/data/people'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

/** Person avatar hover canonical helper — 對齊 avatar.spec.md DS-wide rule:
 *  person avatar 必 hover → ProfileCard,必含 status / statusMessage / fields / actions / onViewMore
 *  (profile-card.spec.md 重要資訊 canonical;consumer 的 person 資料全備則全 render) */
const personHoverCard = (p: { name: string; role?: string; empId?: string; avatarUrl?: string }) =>
  // 人員名片樣本 = stories-helpers/scene/person-card.tsx(全 DS story 一份);有員工編號就讓副標與欄位用同一個值
  samplePersonCard({
    name: p.name,
    avatarSrc: p.avatarUrl,
    employeeNumber: p.empId,
    subtitle: p.role ? `${p.role}｜${p.empId ?? 'EMP-0000'}` : undefined,
  })

const meta: Meta<typeof OverflowIndicator> = {
  title: 'Design System/Internal/OverflowIndicator/展示',
  component: OverflowIndicator,
  tags: ['!dev'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          '用 +N 表示一列中還有幾項未顯示。滑過或聚焦數字即可預覽，若需要從中選取，改用選單。',
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof OverflowIndicator>

/* ═══════════════════════════════════════════════════════════════════════════
   Story 1:Combobox 多選標籤溢出(shape="tag")
   ═══════════════════════════════════════════════════════════════════════════ */

const labelTags = [
  { value: 'bug', label: 'bug' },
  { value: 'p0', label: 'P0' },
  { value: 'performance', label: '效能改善' },
  { value: 'auth', label: '登入驗證' },
  { value: 'frontend', label: '前端' },
]

export const ComboboxTagOverflow: Story = {
  name: 'Combobox 標籤溢出',
  render: () => (
    <ExampleGroup className="max-w-sm">
      <ExampleCaption>任務標籤</ExampleCaption>
      {/* 消費真的 Combobox(唯讀單行):欄位外框、Tag 內距(tag.spec.md「圓角與間距」fieldTagInsetX/Y)與
          放不下就折成 +N 的量測都由元件負責(combobox.tsx 單行模式內建 OverflowIndicator),不手排。
          w-40 = 側欄窄欄位,5 個 label 放得下前 2 個 → +3。 */}
      <div className="w-40">
        <Combobox
          mode="readonly"
          size="sm"
          options={labelTags}
          value={labelTags.map((t) => t.value)}
          aria-label="任務標籤"
        />
      </div>
    </ExampleGroup>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   Story 2:Avatar 人員 stack +N(shape="circle")
   ═══════════════════════════════════════════════════════════════════════════ */

// 真實人像走照片名冊(stories-helpers/data/people.ts,2026-11-11):同一個人全 DS 同一張臉
// (對齊 hover-card.stories / selection-item.stories 同名人物)
const reviewers = [
  { name: 'Ada Chen', color: 'indigo' as const, avatarUrl: demoPersonPhoto('Ada Chen', 48) },
  { name: '張美真', color: 'magenta' as const, avatarUrl: demoPersonPhoto('張美真', 48) },
  { name: '林伯彥', color: 'green' as const, avatarUrl: demoPersonPhoto('林伯彥', 48) },
  { name: '黃怡君', color: 'turquoise' as const, avatarUrl: demoPersonPhoto('黃怡君', 48) },
  { name: '王文彬', color: 'purple' as const, avatarUrl: demoPersonPhoto('王文彬', 48) },
  { name: '李思妤', color: 'yellow' as const, avatarUrl: demoPersonPhoto('李思妤', 48) },
]

export const AvatarStackOverflow: Story = {
  name: '人員頭像疊合與 +N',
  render: () => (
    <ExampleGroup className="max-w-sm">
      <ExampleCaption>程式碼審查人員</ExampleCaption>
      {/* 頭像堆疊消費 Avatar 的堆疊 SSOT(avatar.spec.md「頭像堆疊(疊在一起時)」):每項一層 item、
          第一顆在最上面、+N 是最後一項;疊在一起的地方挖空,不手刻負 margin / 外圈。 */}
      <div className={`flex items-center ${AVATAR_STACK_CLASS}`}>
        {reviewers.slice(0, 3).map((p, i) => (
          <span key={p.name} className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(i, 4)}>
            <Avatar src={p.avatarUrl} alt={p.name} color={p.color} size={24} stacked hoverCard={personHoverCard(p)} />
          </span>
        ))}
        <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(3, 4)}>
          <OverflowIndicator count={reviewers.length - 3} shape="circle" size="md">
            {/* 每人一列(頭像 + 名字,頭像接名片)—— 同 HoverCard 展示「溢出清單」;浮層家族範例契約 R15「深色溢出清單每人一列」量的就是這一則 */}
            {/* @layout-space-magic-ok: +N 浮層內人員列之間 4px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
            <div className="flex flex-col gap-1 min-w-[160px] text-caption">
              {reviewers.slice(3).map((p) => (
                // @layout-space-magic-ok: 人員列內 頭像 ↔ 姓名 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d))
                <div key={p.name} className="flex items-center gap-2">
                  <Avatar src={p.avatarUrl} alt={p.name} color={p.color} size={20} hoverCard={personHoverCard(p)} />
                  <span>{p.name}</span>
                </div>
              ))}
            </div>
          </OverflowIndicator>
        </span>
      </div>
    </ExampleGroup>
  ),
}

// @story-history: Shapes(形狀對照)retired 2026-06-11 per audit Dim 24/25 —
//   shape × size 全矩陣已由 anatomy ShapeMatrix「Shape × Size 視覺矩陣」+ SizeMatrix
//   (overflow-indicator.anatomy.stories.tsx)完整覆蓋,展示層只留真實業務場景;
//   principles UsageGuidance 對應 LinkTo 已同步移除。

// @story-history: BreadcrumbCollapse(Breadcrumb 中段收合)retired 2026-07-16 per
//   deep-audit A.1b — DS Breadcrumb 收合 canonical = BreadcrumbEllipsis + DropdownMenu(click 開選單,
//   breadcrumb.spec.md「BreadcrumbEllipsis」段),Breadcrumb 全庫零 OverflowIndicator 消費;
//   本 story 示範與 canonical 相左的 hover +N 收合 = 誤導 consumer,故 retire;
//   principles UsageGuidance 對應 LinkTo 已同步移除。

/* ═══════════════════════════════════════════════════════════════════════════
   Story 3:DataTable row 的指派人員溢出
   ═══════════════════════════════════════════════════════════════════════════ */

const rows = [
  {
    title: '登入頁改版',
    assignees: [
      { name: 'Ada Chen', color: 'indigo' as const, avatarUrl: demoPersonPhoto('Ada Chen', 48) },
      { name: '張美真', color: 'magenta' as const, avatarUrl: demoPersonPhoto('張美真', 48) },
    ],
  },
  {
    title: 'Stripe 金流串接',
    assignees: [
      { name: '林伯彥', color: 'green' as const, avatarUrl: demoPersonPhoto('林伯彥', 48) },
      { name: '黃怡君', color: 'turquoise' as const, avatarUrl: demoPersonPhoto('黃怡君', 48) },
      { name: '王文彬', color: 'purple' as const, avatarUrl: demoPersonPhoto('王文彬', 48) },
      { name: '李思妤', color: 'yellow' as const, avatarUrl: demoPersonPhoto('李思妤', 48) },
      { name: '吳冠霆', color: 'red' as const, avatarUrl: demoPersonPhoto('吳冠霆', 48) },
    ],
  },
  {
    title: '行銷活動著陸頁',
    assignees: [
      { name: '蔡佳芸', color: 'blue' as const, avatarUrl: demoPersonPhoto('蔡佳芸', 48) },
      { name: '陳俊宇', color: 'purple' as const, avatarUrl: demoPersonPhoto('陳俊宇', 48) },
      { name: '周思涵', color: 'magenta' as const, avatarUrl: demoPersonPhoto('周思涵', 48) },
    ],
  },
]

// 2026-07-14 audit(R1 A.2):手刻 table markup → 消費真 <DataTable>(對齊 ProgressBar
// InlineTableCell 同款 consumer-自訂-cell 模式;columns 不設 meta.type 走自訂 cell)。

type AssigneeRow = (typeof rows)[number]

const assigneeColumns: DataTableColumnDef<AssigneeRow>[] = [
  {
    id: 'title',
    header: '任務',
    cell: ({ row }) => row.original.title,
  },
  {
    id: 'assignees',
    header: '負責人',
    meta: { width: 180 },
    cell: ({ row }) => {
      const visible = row.original.assignees.slice(0, 2)
      const hidden = row.original.assignees.slice(2)
      const stackCount = visible.length + (hidden.length > 0 ? 1 : 0)
      return (
        <div className={`flex items-center ${AVATAR_STACK_CLASS}`}>
          {visible.map((p, i) => (
            <span key={p.name} className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(i, stackCount)}>
              <Avatar src={p.avatarUrl} alt={p.name} color={p.color} size={20} stacked hoverCard={personHoverCard(p)} />
            </span>
          ))}
          {hidden.length > 0 && (
            <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(visible.length, stackCount)}>
              <OverflowIndicator count={hidden.length} shape="circle" size="sm">
                {/* 每人一列 —— 同上一則「人員頭像疊合與 +N」 */}
                {/* @layout-space-magic-ok: +N 浮層內人員列之間 4px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
                <div className="flex flex-col gap-1 min-w-[140px]">
                  {hidden.map((p) => (
                    // @layout-space-magic-ok: 人員列內 頭像 ↔ 姓名 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d))
                    <div key={p.name} className="flex items-center gap-2">
                      <Avatar src={p.avatarUrl} alt={p.name} color={p.color} size={20} hoverCard={personHoverCard(p)} />
                      <span>{p.name}</span>
                    </div>
                  ))}
                </div>
              </OverflowIndicator>
            </span>
          )}
        </div>
      )
    },
  },
]

export const TableRowAssignees: Story = {
  name: 'DataTable 人員欄位',
  render: () => (
    <div className="max-w-2xl">
      <DataTable columns={assigneeColumns} data={rows} getRowId={(r) => r.title} maxHeight="none" />
    </div>
  ),
}

// 只給量測閘用(test-only):收起十人以上 —— 頭像後面接幾個、欄位窄到只放得下一兩顆。
// scripts/gates/browser/overflow-indicator-containment.mjs 量「恆為正圓、最多寫 9+」與「單獨那顆不缺一塊」(最窄那一欄連一顆頭像都放不下)。
const WATCHERS = (Object.keys(DEMO_PERSON_PHOTO) as DemoPersonName[]).slice(0, 16).map((name) => ({ name, avatarUrl: demoPersonPhoto(name, 48) }))
export const TenOrMoreProbe: Story = {
  name: '收起十人以上',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col items-start gap-[var(--layout-space-tight)]">
      {(['sm', 'md'] as const).map((size) => (
        <div key={size} className="flex items-center gap-[var(--layout-space-loose)]">
          {[9, 10, 12, 128].map((count) => (
            <div key={count} className={`flex items-center ${AVATAR_STACK_CLASS}`}>
              <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(0, 2)}>
                <Avatar src={WATCHERS[0].avatarUrl} alt={WATCHERS[0].name} size={size === 'sm' ? 20 : 24} stacked />
              </span>
              <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(1, 2)}>
                <OverflowIndicator count={count} shape="circle" size={size}>{`其他 ${count} 人`}</OverflowIndicator>
              </span>
            </div>
          ))}
        </div>
      ))}
      {[52, 96, 128].map((width) => (
        <div key={width} style={{ width }}>
          <PeoplePicker mode="readonly" value={WATCHERS} aria-label={`關注者(寬 ${width})`} />
        </div>
      ))}
    </div>
  ),
}
