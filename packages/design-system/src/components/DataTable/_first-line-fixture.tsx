// 「每一格第一行同一條線」量測夾具(test-only;data-table.stories.tsx「第一行對齊夾具」渲染它)。
// 只服務自動量測:scripts/gates/browser/data-table-invariants.mjs I14(第一行中線 / 單行列高)與 I1–I4(進編輯第一行位移);
// 2026-12-01 起也給 I50–I52(標準列高 standardRowHeight、整列置中 verticalAlign,BL-159):含表格格子裡的表格(`c_inner` / `c_inner48`,
// 量內外兩張表各自的 x)與放在 Dialog 裡(`inDialog`,量進場縮放時的虛擬捲動估計值)。
// 2026-12-08 起也給 I58(BL-362:不限高的表外框縮窄後捲軸凹槽要重量)與 scripts/gates/browser/data-table-header-scroll-sync.mjs A5
// (BL-360:只用 Tab 與方向鍵捲到最右欄與最後一列;`headerControls: false` = 表頭沒有可聚焦控件)。
// 2026-12-14 起也給 I63(BL-512:cell 函式回傳純文字 / 數字的自訂格單行截斷)與 I15「字型晚到」(BL-513:畫好之後才載入的字型換上時三區重量)。
// 一張表、設定可換:量測腳本經網址參數 `tblcfg`(JSON)或 `window.__tblSet(cfg)` 換組合,不必每個組合各寫一則 story。
// 規則出處:data-table.spec.md「四、行高模式」的第一行規則。
//
// ── 消費的 SSOT ──
// - DataTable / DataTableCellContent(本資料夾 data-table.tsx;第一行規則 = data-table.spec.md「四、行高模式」)
// - Dialog / DialogContent / DialogHeader / DialogTitle / DialogBody(components/Dialog;只當表格的容器,量進場縮放)
// - ItemPrefix(patterns/element-anatomy/item-anatomy.tsx;比一行字高的東西放 h-[1lh] 槽 = item-anatomy.spec.md「Prefix 垂直對齊」)
// - Button / Tag / Avatar / Badge / ProgressBar / Checkbox / Switch / LinkInput(各自元件 SSOT;只當格子內容,不改樣式)
// - demoPersonPhoto(stories-helpers/scene/person-card;範例頭像)
import React from 'react'
import { Pencil, Trash2, MoreVertical, CircleDashed } from 'lucide-react'
import { DataTable, DataTableCellContent, dataTableStandardRowHeight, type DataTableColumnDef } from './data-table'
import { Button } from '@/design-system/components/Button/button'
import { Empty } from '@/design-system/components/Empty/empty'
import { Tag } from '@/design-system/components/Tag/tag'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { Badge } from '@/design-system/components/Badge/badge'
import { ProgressBar } from '@/design-system/components/ProgressBar/progress-bar'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Select } from '@/design-system/components/Select/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody } from '@/design-system/components/Dialog/dialog'
import { ItemPrefix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import type { PersonData } from '@/design-system/components/PeoplePicker/person-display'
import './column-types'

interface FixtureRow {
  id: string
  name: string
  note: string
  qty: number
  price: number
  date: string
  time: string
  category: string
  tags: string[]
  owner: PersonData
  reviewers: PersonData[]
  flag: boolean
  flag2: boolean
  url: string
  email: string
  subRows?: FixtureRow[]
}

export interface FirstLineFixtureConfig {
  size?: 'sm' | 'md' | 'lg'
  /** 0.1.0-beta.160 列高合成一套(BL-168 (3))後不再影響畫面(表格沒有 rowHeight 參數了);留著是讓基準對照的鍵(matrix / edit 的 hug | fixed)
   *  對得到合成前那兩組 —— 合成後兩組畫同一張表,「固定」那一組 = 合成前的固定表變成什麼樣子。 */
  hug?: boolean
  density?: 'md' | 'lg' | null
  cols?: string[]
  editable?: boolean
  editableCols?: string[] | null
  inlineEdit?: boolean
  spreadsheet?: boolean
  overlay?: boolean
  selectable?: false | 'multi' | 'single'
  drag?: boolean
  nested?: boolean
  pinLeft?: string[]
  pinRight?: string[]
  actions?: 0 | 1 | 2 | 3
  rows?: 'single' | 'mixed' | 'multi'
  rowCount?: number
  /** I61 搭配 rowCount: 0，量沒有分頁也沒有高度上限的載入狀態。 */
  loading?: boolean
  /** 搭配 rowCount: 0,空狀態裡放一顆按鈕(量 Tab 走得到,data-table-invariants I32 步驟 11) */
  emptyAction?: boolean
  /** 第一列的多行文字留空(空的多行文字格不得塌成比單行列矮) */
  emptyNote?: boolean
  errors?: boolean
  width?: number
  /** 每一欄都鎖成這個寬(px;寬 / 最小 / 最大同值,不被分配撐開)。量窄欄單行省略號(I54,BL-203)、凍結欄解凍門檻(I55,BL-005) */
  colWidth?: number
  /** 標準列高(px;DataTable `standardRowHeight`,BL-159) */
  standardRowHeight?: number
  /** 垂直對齊(DataTable `verticalAlign`,BL-159) */
  verticalAlign?: 'top' | 'middle'
  /** 高度上限(px;不給 = "none")。給了且列數 > 30 → 虛擬捲動(量估計值,BL-159) */
  maxHeight?: number
  /** 把表格放進打開的 Dialog(掛載時正在進場縮放;量虛擬捲動估計值,BL-159) */
  inDialog?: boolean
  /** 藏起的欄(DataTable `columnVisibility`;給了才受控。執行期用 __tblPatch 改,量三區等高全量重量,BL-176) */
  hide?: string[]
  /** 指定的 cellErrors(`列 id:欄 id` → 訊息;給了就取代 errors 那組固定錯誤。執行期用 __tblPatch 改,BL-176) */
  errorMap?: Record<string, string>
  /** 表格下面放一列產品自組的「+ 新增」列(高 = dataTableStandardRowHeight(size, standardRowHeight);量它與資料列等高,BL-168 (1)) */
  composedRow?: boolean
  /** 產品條件內容(BL-168 (9)):這些列 id 的 c_span 格多一行產品自己的提示(DataTableCellContent 第二行)。執行期用 __tblPatch 改 */
  extraRows?: string[]
  /** 有 extraRows 時是否用 getRowHasExtraContent 宣告(不寫 = 宣告;false = 長出內容卻沒宣告,規格「垂直對齊」邊角 ④ / 閘的對照組) */
  extraDeclared?: boolean
  /** 表頭可聚焦控件(排序區、⌄ 欄位選單)。不寫 = DataTable 預設(有);false = 全欄不排序 + `enableColumnMenu={false}`,表頭沒有任何 Tab 停點
   *  (BL-360 鍵盤捲動閘的「表頭沒有可聚焦控件」那一組,scripts/gates/browser/data-table-header-scroll-sync.mjs A5) */
  headerControls?: boolean
  /** 換行欄 t_wrapclamp 的行數上限(`meta.maxLines`;不寫 = 2)。BL-428:上限 2 + 每一列都三行的 c_threeline = 列高不變(明寫置中照做、0 則提醒);
   *  放寬到 4 再讓某一列的字變長(longNoteRows)= 有一列比別列高(必提醒、指名那一列與換行欄;data-table-invariants I52) */
  wrapMaxLines?: number
  /** 這幾列的 note 換成長字(其他列照 rows 的規則)。BL-428:只讓指定那一列的換行欄撐高 */
  longNoteRows?: string[]
  /** 名字、數量、金額換成長值(最窄欄寬放不下;量「省略號 + 滑過看全文」,overlay-header-title-area-invariant 第 (3) 層,BL-816) */
  longValues?: boolean
  /** 表格的 aria-label —— DS 開發提醒記下的「哪一個」就是這個名字(BL-429 認領檔的兩面對照) */
  label?: string
}

/** extraRows 的列 id(c_span 格讀它;用 context 傳,改它時欄定義不換身分,量的才是那個輸入本身) */
const ExtraRowsContext = React.createContext<ReadonlySet<string> | null>(null)
function SpanCell({ row }: { row: FixtureRow }) {
  const extra = React.useContext(ExtraRowsContext)
  if (!extra?.has(row.id)) return <span>{row.name}</span>
  return (
    <DataTableCellContent>
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{row.name}</span>
        <span data-extra-hint="" className="mt-[var(--item-gap-label-desc-scanning)] text-caption text-fg-secondary">邀請已寄出,等待接受</span>
      </span>
    </DataTableCellContent>
  )
}

const PEOPLE: PersonData[] = [
  { name: 'Alice Chen', avatarUrl: demoPersonPhoto('Alice Chen', 48), description: 'Design', id: 'AC001', employeeNumber: 'EMP-1001' },
  { name: 'Bob Lin', avatarUrl: demoPersonPhoto('Bob Lin', 48), description: 'Engineering', id: 'BL002', employeeNumber: 'EMP-1002' },
  { name: 'Charlie Wu', avatarUrl: demoPersonPhoto('Charlie Wu', 48), description: 'Product', id: 'CWU003', employeeNumber: 'EMP-1003' },
  { name: 'Diana Huang', avatarUrl: demoPersonPhoto('Diana Huang', 48), description: 'Marketing', id: 'DH004', employeeNumber: 'EMP-1004' },
]
const LONG = 'This product requires special packaging for international shipping. Please verify customs documentation before dispatch.'
// longNoteRows 用的更長備註(BL-428 夾具):換行欄 220px 寬時約四到五行 —— 上限兩行時被截成兩行(撐不過三行的 c_threeline),
// 上限放寬到四行就畫滿四行、比別列高(LONG 在這個寬度只有兩行,兩種上限都撐不過三行的格,量不到列高變)
const LONG_NOTE_ROW = `${LONG} Fragile items must be double-boxed and labelled on every side; lithium batteries ship separately under the carrier's dangerous-goods rules.`
const LONG_NAME = '結帳流程改版:信用卡分期與行動支付'
const SHORT = 'Standard delivery.'
/** 沒有空白、也沒有連字號的長字(訂單編號;160px 的欄放不下) */
const UNBROKEN = 'ORD20250312CHECKOUTSAFARI17TW000482913'
const CATEGORY_OPTIONS = [
  { value: 'Electronics', label: 'Electronics' },
  { value: 'Furniture', label: 'Furniture' },
  { value: 'Food', label: 'Food' },
]
const ROLE_OPTIONS = [
  { value: 'admin', label: '管理員' },
  { value: 'editor', label: '編輯者' },
  { value: 'viewer', label: '檢視者' },
]
const TAG_OPTIONS = [
  { value: 'urgent', label: '緊急' },
  { value: 'review', label: '待審' },
  { value: 'archived', label: '已封存' },
  { value: 'frontend', label: 'Frontend' },
  { value: 'backend', label: 'Backend' },
]

function makeRows(kind: 'single' | 'mixed' | 'multi', count: number, nested: boolean, emptyNote: boolean): FixtureRow[] {
  const rows: FixtureRow[] = []
  for (let i = 0; i < count; i++) {
    const long = kind === 'multi' ? true : kind === 'single' ? false : i % 2 === 0
    const row: FixtureRow = {
      id: `PRD-${String(i + 1).padStart(3, '0')}`,
      name: ['To do', 'In progress', 'Done', 'Blocked', 'Review', 'Shipped'][i % 6],
      note: emptyNote && i === 0 ? '' : long ? LONG : SHORT,
      qty: 100 + i * 12,
      price: 2490 + i * 310,
      date: `2025-0${(i % 9) + 1}-15`,
      time: `0${(i % 9) + 1}:30`,
      category: CATEGORY_OPTIONS[i % 3].value,
      tags: long ? ['urgent', 'review', 'archived', 'frontend', 'backend'] : i % 3 === 0 ? ['urgent'] : ['review', 'urgent'],
      owner: PEOPLE[i % 4],
      reviewers: [PEOPLE[(i + 1) % 4], PEOPLE[(i + 2) % 4]],
      flag: i % 2 === 0,
      flag2: i % 3 === 0,
      url: `https://sonic.example.com/item/${i + 1}`,
      email: `${PEOPLE[i % 4].name.toLowerCase().replace(' ', '.')}@example.com`,
    }
    if (nested && i % 2 === 0) {
      row.subRows = [
        { ...row, id: `${row.id}-a`, name: `${row.name} / child A`, note: SHORT, subRows: undefined },
        { ...row, id: `${row.id}-b`, name: `${row.name} / child B`, note: long ? LONG : SHORT, subRows: undefined },
      ]
    }
    rows.push(row)
  }
  return rows
}

type Col = DataTableColumnDef<FixtureRow>
const W = 150

function buildColumn(key: string, editable: boolean, opts: { wrapMaxLines?: number } = {}): Col {
  const e = editable
  switch (key) {
    // ── 註冊的欄型(cell-registry 12 型、14 種畫法;title 2026-11-29 加)──
    case 't_string': return { id: key, accessorKey: 'name', header: 'T string', meta: { type: 'string', editable: e, width: W } }
    case 't_wrap': return { id: key, accessorKey: 'note', header: 'T wrap', meta: { type: 'string', editable: e, wrap: true, width: 260 } }
    // 換行欄有行數上限(BL-428 夾具;上限 = cfg.wrapMaxLines,不寫 2):長字最多畫兩行、短字一行
    case 't_wrapclamp': return { id: key, accessorKey: 'note', header: 'T wrap clamp', meta: { type: 'string', editable: e, wrap: true, maxLines: opts.wrapMaxLines ?? 2, width: 220 } }
    // 同一份長字、同寬,只差沒標 wrap(BL-168 (2) 逐欄換行:跟內容長的表裡也單行截斷;data-table-invariants I56)
    case 't_nowrap': return { id: key, accessorKey: 'note', header: 'T no wrap', meta: { type: 'string', editable: e, width: 260 } }
    case 't_number': return { id: key, accessorKey: 'qty', header: 'T number', meta: { type: 'number', editable: e, width: 110 } }
    case 't_currency': return { id: key, accessorKey: 'price', header: 'T currency', meta: { type: 'currency', prefix: '$', editable: e, width: 120 } }
    case 't_date': return { id: key, accessorKey: 'date', header: 'T date', meta: { type: 'date', editable: e, width: 140 } }
    case 't_time': return { id: key, accessorKey: 'time', header: 'T time', meta: { type: 'time', editable: e, width: 120 } }
    case 't_select': return { id: key, accessorKey: 'category', header: 'T select', meta: { type: 'select', options: CATEGORY_OPTIONS, editable: e, width: W } }
    case 't_selecttag': return { id: key, accessorKey: 'category', header: 'T select tag', meta: { type: 'select', display: 'tag', options: CATEGORY_OPTIONS, editable: e, width: W } }
    case 't_multi': return { id: key, accessorKey: 'tags', header: 'T multi', meta: { type: 'multiSelect', options: TAG_OPTIONS, editable: e, width: 180 } }
    case 't_multiwrap': return { id: key, accessorKey: 'tags', header: 'T multi wrap', meta: { type: 'multiSelect', options: TAG_OPTIONS, editable: e, wrap: true, width: 180 } }
    case 't_person': return { id: key, accessorKey: 'owner', header: 'T person', meta: { type: 'person', people: PEOPLE, editable: e, width: 160 } }
    case 't_multiperson': return { id: key, accessorKey: 'reviewers', header: 'T persons', meta: { type: 'multiPerson', people: PEOPLE, editable: e, width: 160 } }
    case 't_bool': return { id: key, accessorKey: 'flag', header: 'T bool', meta: { type: 'boolean', editable: e, width: 90 } }
    case 't_switch': return { id: key, accessorKey: 'flag2', header: 'T switch', meta: { type: 'boolean', control: 'switch', editable: e, width: 100 } }
    case 't_url': return { id: key, accessorKey: 'url', header: 'T url', meta: { type: 'url', editable: e, width: 180 } }
    case 't_title': return { id: key, accessorKey: 'name', header: 'T title', meta: { type: 'title', onRowOpen: () => {}, editable: e, width: W } }
    // 換行的可開啟標題(BL-755):唯讀時走 LinkInput 不包外殼那一支,兩行時第一行要跟同列別格同高(I14;修前那一支沒有上下透明框,−1.00)
    case 't_titlewrap': return { id: key, accessorKey: 'note', header: 'T title wrap', meta: { type: 'title', onRowOpen: () => {}, wrap: true, maxLines: 2, editable: e, width: 220 } }
    // ── 自訂格(沒有 meta.type):今天消費端直接放的寫法 ──
    case 'c_prim': return { id: key, accessorKey: 'name', header: 'C prim', meta: { width: W } }
    case 'c_primnum': return { id: key, accessorKey: 'qty', header: 'C primnum', meta: { width: 100, align: 'right' } }
    case 'c_span': return { id: key, header: 'C span', meta: { width: W }, cell: ({ row }) => <SpanCell row={row.original} /> }
    case 'c_flex': return { id: key, header: 'C flex', meta: { width: W }, cell: ({ row }) => (
      <span className="inline-flex items-center gap-2 min-w-0"><CircleDashed size={16} className="shrink-0" /><span className="truncate">{row.original.name}</span></span>
    ) }
    case 'c_wsspan': return { id: key, header: 'C ws span', meta: { width: W }, cell: ({ row }) => (
      <span tabIndex={-1} className="rounded-md"><span className="inline-flex items-center gap-2 min-w-0"><CircleDashed size={16} className="shrink-0" /><span className="truncate">{row.original.name}</span></span></span>
    ) }
    case 'c_itemprefix': return { id: key, header: 'C ItemPrefix', meta: { width: W }, cell: ({ row }) => (
      <span className="flex items-start gap-2 min-w-0"><ItemPrefix><CircleDashed size={16} /></ItemPrefix><span className="truncate">{row.original.name}</span></span>
    ) }
    case 'c_tag': return { id: key, header: 'C tag', meta: { width: 130 }, cell: ({ row }) => <Tag>{row.original.category}</Tag> }
    case 'c_avatar': return { id: key, header: 'C avatar', meta: { width: 170 }, cell: ({ row }) => (
      <span className="inline-flex items-center gap-2 min-w-0"><Avatar size={24} src={row.original.owner.avatarUrl} alt={row.original.owner.name} /><span className="truncate">{row.original.owner.name}</span></span>
    ) }
    case 'c_avatar32': return { id: key, header: 'C avatar32', meta: { width: 170 }, cell: ({ row }) => (
      <span className="inline-flex items-center gap-2 min-w-0"><Avatar size={32} src={row.original.owner.avatarUrl} alt={row.original.owner.name} /><span className="truncate">{row.original.owner.name}</span></span>
    ) }
    case 'c_twoline': return { id: key, header: 'C two-line', meta: { width: 220 }, cell: ({ row }) => (
      <span className="flex items-center gap-2 min-w-0">
        <Avatar size={32} src={row.original.owner.avatarUrl} alt={row.original.owner.name} />
        {/* @item-gap-exempt: 量測探針 = 產品不包 DataTableCellContent、自己手寫兩行字的格(I14 量格子保證第一行;scripts/gates/browser/data-table-invariants.mjs I57 註明不在範圍;BL-409) */}
        <span className="flex flex-col min-w-0"><span className="truncate">{row.original.owner.name}</span><span className="truncate text-caption text-fg-secondary">{row.original.email}</span></span>
      </span>
    ) }
    // 每一列都三行的自訂格(BL-428 夾具):名字 + email + 部門。同一欄每一列一樣高,列高由它決定 ——
    // 換行欄上限兩行撐不過它 = 列高不因內容而變(產品可以明寫 verticalAlign="middle",DS 照做、實量不提醒)
    case 'c_threeline': return { id: key, header: 'C three-line', meta: { width: 200 }, cell: ({ row }) => (
      <DataTableCellContent>
        <span className="flex min-w-0 flex-col">
          <span className="truncate">{row.original.owner.name}</span>
          <span className="mt-[var(--item-gap-label-desc-scanning)] truncate text-caption text-fg-secondary">{row.original.email}</span>
          <span className="truncate text-caption text-fg-secondary">{row.original.owner.description}</span>
        </span>
      </DataTableCellContent>
    ) }
    case 'c_link': return { id: key, header: 'C link', meta: { width: W }, cell: ({ row }) => <a href={row.original.url} className="text-primary hover:text-primary-hover truncate">{row.original.id}</a> }
    case 'c_linkinput': return { id: key, header: 'C LinkInput', meta: { width: 170 }, cell: ({ row }) => <LinkInput mode="view" value={row.original.url} label={row.original.id} /> }
    case 'c_badge': return { id: key, header: 'C badge', meta: { width: 90 }, cell: ({ row }) => <Badge count={row.original.qty % 20} /> }
    case 'c_progress': return { id: key, header: 'C progress', meta: { width: 160 }, cell: ({ row }) => <ProgressBar value={row.original.qty % 100} affix="value" /> }
    case 'c_btnxs': return { id: key, header: 'C btn xs', meta: { width: 110 }, cell: () => <Button variant="tertiary" size="xs">重試</Button> }
    case 'c_btnsm': return { id: key, header: 'C btn sm', meta: { width: 110 }, cell: () => <Button variant="tertiary" size="sm">重試</Button> }
    case 'c_checkbox': return { id: key, header: 'C checkbox', meta: { width: 90 }, cell: ({ row }) => <Checkbox checked={row.original.flag} aria-label="flag" /> }
    case 'c_switch': return { id: key, header: 'C switch', meta: { width: 100 }, cell: ({ row }) => <Switch checked={row.original.flag2} aria-label="flag2" /> }
    case 'c_num': return { id: key, header: 'C num', meta: { width: 110, align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{row.original.price.toLocaleString()}</span> }
    case 'c_multiline': return { id: key, header: 'C multiline', meta: { width: 240 }, cell: ({ row }) => <span className="whitespace-normal break-words">{row.original.note}</span> }
    // cell 寫成函式、回傳純文字 / 數字(BL-512,workspace 回報的最小重現:沒有 meta.type、寬 148、`cell: () => '2026/11/23 09:20'`):
    // DataTable 看回傳值,照純文字單行截斷 + 截斷才出提示(data-table.spec.md「十一、Cell 單行截斷原則」;data-table-invariants I63)
    case 'c_fnstr': return { id: key, header: 'C fn string', meta: { width: 148 }, cell: () => '2026/11/23 09:20' }
    case 'c_fnnum': return { id: key, header: 'C fn number', meta: { width: 148, align: 'right' }, cell: ({ row }) => row.original.price * 1234567890 }
    // 只寫 accessorKey、沒寫 cell(TanStack 的預設 cell 也是函式,BL-512 修前同樣永不截斷):純文字,單行截斷(I63)
    case 'c_acc': return { id: key, accessorKey: 'note', header: 'C accessor', meta: { width: 148 } }
    // 讀整張表的自訂格:第幾 / 共幾、佔比、父列名稱(別列變了這一格要跟著更新;data-table-invariants I67)
    case 'c_pos': return { id: key, header: 'C position', meta: { width: 110 }, cell: ({ row, table }) => { const all = table.getRowModel().rows; return `${all.indexOf(row) + 1} / ${all.length}` } }
    case 'c_share': return { id: key, header: 'C share', meta: { width: 110 }, cell: ({ row, table }) => { const total = table.getRowModel().rows.reduce((sum, r) => sum + r.original.qty, 0); return `${Math.round((row.original.qty / total) * 100)}%` } }
    case 'c_parent': return { id: key, header: 'C parent', meta: { width: 170 }, cell: ({ row }) => row.getParentRow()?.original.name ?? '-' }
    // 同一段字、cell 回傳元素(使用端自己排版,DataTable 不截斷):字型較寬時自己換成兩行、把列撐高(I63 ③);
    // 也是「表格畫好之後才載入的字型」換上時列高要重量的那一格(BL-513;data-table-invariants I15「字型晚到」)
    case 'c_fnel': return { id: key, header: 'C fn element', meta: { width: 148 }, cell: () => <span>2026/11/23 09:20</span> }
    // 標了 wrap 的自訂格放沒有空白的長字(data-table-invariants I56 之二):回傳字串 / 元素 / DataTableCellContent 圖示旁的字、圖示旁的元素;
    // w_pair = 並排的短字配長句、w_nested = 圖示旁那一塊裡面又並排兩段(短字不在字中斷開);w_words = 圖示配一般句子(只在空白處換行)
    case 'w_str': return { id: key, header: 'W string', meta: { wrap: true, width: 160 }, cell: () => UNBROKEN }
    case 'w_el': return { id: key, header: 'W element', meta: { wrap: true, width: 160 }, cell: () => <span>{UNBROKEN}</span> }
    case 'w_content': return { id: key, header: 'W content', meta: { wrap: true, width: 160 }, cell: () => <DataTableCellContent><ItemPrefix><Pencil size={16} aria-hidden /></ItemPrefix>{UNBROKEN}</DataTableCellContent> }
    case 'w_contentel': return { id: key, header: 'W content element', meta: { wrap: true, width: 160 }, cell: () => <DataTableCellContent><ItemPrefix><Tag>POST</Tag></ItemPrefix><span>{UNBROKEN}</span></DataTableCellContent> }
    case 'w_pair': return { id: key, header: 'W pair', meta: { wrap: true, width: 160 }, cell: () => <DataTableCellContent><span data-short="">Pending</span><span>{LONG}</span></DataTableCellContent> }
    case 'w_nested': return { id: key, header: 'W nested pair', meta: { wrap: true, width: 180 }, cell: () => <DataTableCellContent><ItemPrefix><Pencil size={16} aria-hidden /></ItemPrefix><span className="flex gap-2"><span data-short="">Pending</span><span>{LONG}</span></span></DataTableCellContent> }
    case 'w_words': return { id: key, header: 'W words', meta: { wrap: true, width: 160 }, cell: () => <DataTableCellContent><ItemPrefix><Pencil size={16} aria-hidden /></ItemPrefix>{LONG}</DataTableCellContent> }
    // ── 自訂格的公開「第一行」寫法(DataTableCellContent;比一行字高的東西放 ItemPrefix)──
    case 'f_assignee': return { id: key, header: 'F assignee', meta: { width: 240 }, cell: ({ row }) => (
      <DataTableCellContent>
        <ItemPrefix><Avatar size={24} src={row.original.owner.avatarUrl} alt={row.original.owner.name} /></ItemPrefix>
        {/* @item-gap-exempt: 對照組 = 使用端手寫 24 的頭像 + 兩行字(scripts/gates/browser/data-table-invariants.mjs I57 必判錯、指名大小與中線),刻意不經 avatar + description;BL-409 */}
        <span className="flex flex-col min-w-0"><span className="truncate">{row.original.owner.name}</span><span className="truncate text-caption text-fg-secondary">{row.original.email}</span></span>
      </DataTableCellContent>
    ) }
    // 頭像 + 兩行字的公開寫法(BL-168 (10)):頭像大小由整張表的對齊決定(I57 量 sm / md / lg;f_assignee 是使用端手寫 24 的那一種,當對照組);
    // f_person1 = 同一個寫法只有一行字(沒有 description):不受影響、恆為 inline
    case 'f_person': return { id: key, header: 'F person', meta: { width: 240 }, cell: ({ row }) => (
      <DataTableCellContent avatar={{ src: row.original.owner.avatarUrl, alt: row.original.owner.name }} description={row.original.email}>{row.original.owner.name}</DataTableCellContent>
    ) }
    case 'f_person1': return { id: key, header: 'F person 1', meta: { width: 170 }, cell: ({ row }) => (
      <DataTableCellContent avatar={{ src: row.original.owner.avatarUrl, alt: row.original.owner.name }}>{row.original.owner.name}</DataTableCellContent>
    ) }
    case 'f_avatar': return { id: key, header: 'F avatar', meta: { width: 170 }, cell: ({ row }) => (
      <DataTableCellContent>
        <ItemPrefix><Avatar size={24} src={row.original.owner.avatarUrl} alt={row.original.owner.name} /></ItemPrefix>
        <span className="truncate">{row.original.owner.name}</span>
      </DataTableCellContent>
    ) }
    case 'f_tag': return { id: key, header: 'F tag', meta: { width: 130 }, cell: ({ row }) => (
      <DataTableCellContent><ItemPrefix><Tag>{row.original.category}</Tag></ItemPrefix></DataTableCellContent>
    ) }
    case 'f_btn': return { id: key, header: 'F btn xs', meta: { width: 110 }, cell: () => (
      <DataTableCellContent><ItemPrefix><Button variant="tertiary" size="xs">重試</Button></ItemPrefix></DataTableCellContent>
    ) }
    // ── 比一行高的自訂格(BL-159:自訂格高度 = 內容高 + 同一組上下內距)──
    case 'c_select32': return { id: key, header: 'C select 32', meta: { width: 170 }, cell: ({ row }) => (
      <Select size="md" options={CATEGORY_OPTIONS} value={row.original.category} aria-label="類別" />
    ) }
    // 成員表的角色欄:擁有者那一列是純文字(不能改自己的角色)、其他列是 32 的角色下拉 —— 只有部分列比一行高的**單一控件**,
    // 置中列裡控件中線 = 同列文字中線,第一行沒有錯開;開發提醒不得報(data-table-invariants I52「部分列 32 下拉」對照組)
    case 'c_role': return { id: key, header: '角色', meta: { width: 150 }, cell: ({ row }) => (
      row.index === 0
        ? <span>擁有者</span>
        : <Select size="md" options={ROLE_OPTIONS} value={ROLE_OPTIONS[row.index % ROLE_OPTIONS.length].value} aria-label={`${row.original.owner.name} 的角色`} />
    ) }
    // ── 表格格子裡的表格(BL-159:每張表各自的標準列高,內層不繼承外層的 x;c_inner48 = 內層自己傳 48)──
    case 'c_inner': case 'c_inner48': return { id: key, header: key === 'c_inner' ? 'C inner' : 'C inner 48', meta: { width: 280 }, cell: ({ row }) => (
      <InnerTable parent={row.original} standardRowHeight={key === 'c_inner48' ? 48 : undefined} />
    ) }
    // 格子裡的表格自己也可勾選、要捲、每列有按鈕(量 Tab 走一遍,data-table-invariants I32 步驟 11)
    case 'c_inner_tabs': return { id: key, header: 'C inner tabs', meta: { width: 360 }, cell: ({ row }) => <InnerTable parent={row.original} tabs /> }
    default: return { id: key, accessorKey: 'name', header: key, meta: { width: W } }
  }
}

// 格子裡的表格:兩列固定列高(列高 = 它自己的 x;外層傳了 x 也不跟著變)。量測腳本以 data-first-line-inner 找它
interface InnerRow { id: string; name: string }
const INNER_COLUMNS: DataTableColumnDef<InnerRow>[] = [{ accessorKey: 'name', header: 'Inner name', meta: { width: 220 } }]
function InnerTable({ parent, standardRowHeight, tabs }: { parent: FixtureRow; standardRowHeight?: number; tabs?: boolean }) {
  const rows = React.useMemo<InnerRow[]>(() => [{ id: `${parent.id}-x`, name: `${parent.name} / X` }, { id: `${parent.id}-y`, name: `${parent.name} / Y` }], [parent])
  return (
    <div data-first-line-inner="" className="w-full">
      <DataTable<InnerRow> columns={INNER_COLUMNS} data={rows} getRowId={(r) => r.id} size="md" maxHeight={tabs ? 72 : 'none'} standardRowHeight={standardRowHeight}
        selectable={tabs} rowActions={tabs ? (r) => <Button variant="text" size="xs" iconOnly startIcon={Pencil} aria-label={`編輯 ${r.name}`} /> : undefined} />
    </div>
  )
}

const DEFAULT_CONFIG: FirstLineFixtureConfig = { size: 'md', hug: true, cols: ['t_string', 'c_span'], rows: 'single', rowCount: 4 }

function readInitialConfig(): FirstLineFixtureConfig {
  try {
    const raw = new URLSearchParams(window.location.search).get('tblcfg')
    if (raw) return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as FirstLineFixtureConfig) }
  } catch { /* 網址參數壞掉 → 用預設組合 */ }
  return DEFAULT_CONFIG
}

// 量測腳本換組合的入口(只在這則 test-only 夾具掛;型別在這裡宣告,不在呼叫處轉型)
declare global {
  interface Window {
    __tblSet?: (c: FirstLineFixtureConfig) => void
    /** 執行期改組合、**不重新掛載**(量「掛載後改輸入」的閘用;__tblSet 會換 key 整張重掛) */
    __tblPatch?: (p: Partial<FirstLineFixtureConfig>) => void
    /** 執行期換資料、不重新掛載(量「別列變了」的閘用) */
    __tblData?: (update: (rows: FixtureRow[]) => FixtureRow[]) => void
    __tblReady?: number
  }
}

export function FirstLineFixture() {
  const [cfg, setCfg] = React.useState<FirstLineFixtureConfig>(readInitialConfig)
  const [epoch, setEpoch] = React.useState(0)
  React.useEffect(() => {
    window.__tblSet = (c: FirstLineFixtureConfig) => { setCfg({ ...DEFAULT_CONFIG, ...c }); setEpoch((n) => n + 1) }
    window.__tblPatch = (p: Partial<FirstLineFixtureConfig>) => setCfg((c) => ({ ...c, ...p }))
    window.__tblReady = (window.__tblReady ?? 0) + 1
  }, [])
  // 每換一次組合整張表重新掛載(key = epoch):欄、資料、展開狀態都從新組合重算,不必在 effect 裡跟著 epoch 補設
  return (
    <div data-first-line-fixture="" data-fixture-epoch={epoch} data-density={cfg.density ?? undefined} style={{ width: cfg.width ?? 1100, padding: 24 }}>
      {cfg.inDialog ? (
        // 打開的 Dialog:表格跟著對話框一起掛載,掛載那一刻對話框正在進場縮放(Dialog 自己的進場動畫,不另加)。
        // 對話框 portal 到 body,不在 data-first-line-fixture 裡 → 量測腳本以 data-first-line-dialog 找表格
        <Dialog open>
          <DialogContent>
            <DialogHeader><DialogTitle>估計值夾具</DialogTitle></DialogHeader>
            <DialogBody>
              <div data-first-line-dialog="" data-density={cfg.density ?? undefined}>
                <FixtureTable key={epoch} cfg={cfg} />
              </div>
            </DialogBody>
          </DialogContent>
        </Dialog>
      ) : (
        <FixtureTable key={epoch} cfg={cfg} />
      )}
    </div>
  )
}

function FixtureTable({ cfg }: { cfg: FirstLineFixtureConfig }) {
  const size = cfg.size ?? 'md'
  // 依賴只列欄定義用到的欄位(不是整個 cfg):__tblPatch 改別的欄位時欄定義不換身分,量的才是那個輸入本身、不是順帶換了欄
  const columns = React.useMemo<Col[]>(() => {
    const editableSet = cfg.editableCols ? new Set(cfg.editableCols) : null
    const w = cfg.colWidth
    const noSort = cfg.headerControls === false
    return (cfg.cols ?? []).map((k) => {
      const built = buildColumn(k, editableSet ? editableSet.has(k) : cfg.editable === true, { wrapMaxLines: cfg.wrapMaxLines })
      const col = noSort ? { ...built, enableSorting: false } : built
      return w == null ? col : { ...col, meta: { ...col.meta, width: w, minWidth: w, maxWidth: w } }
    })
  }, [cfg.cols, cfg.editableCols, cfg.editable, cfg.colWidth, cfg.headerControls, cfg.wrapMaxLines])
  const [data, setData] = React.useState<FixtureRow[]>(() => {
    const made = makeRows(cfg.rows ?? 'single', cfg.rowCount ?? 4, cfg.nested === true, cfg.emptyNote === true)
    const long = new Set(cfg.longNoteRows ?? [])
    const rows = cfg.longValues ? made.map((r) => ({ ...r, name: LONG_NAME, qty: r.qty * 12_345_678, price: r.price * 12_345 })) : made
    return long.size ? rows.map((r) => (long.has(r.id) ? { ...r, note: LONG_NOTE_ROW } : r)) : rows
  })
  React.useEffect(() => { window.__tblData = setData }, [])
  const [expanded, setExpanded] = React.useState<Record<string, boolean> | true>(true)
  const actions = cfg.actions ?? 0
  const rowActions = actions > 0 ? () => (
    <>
      <Button variant="text" size="xs" iconOnly startIcon={Pencil} aria-label="編輯" />
      {actions >= 2 && <Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label="刪除" />}
      {actions >= 3 && <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label="更多" />}
    </>
  ) : undefined
  const cols = cfg.cols ?? []
  const cellErrors = cfg.errorMap ?? (cfg.errors ? { [`PRD-002:${cols[0]}`]: '此欄位必填', [`PRD-003:${cols[1] ?? cols[0]}`]: ['格式不正確', '長度需小於 20 個字'] } : undefined)
  const columnVisibility = cfg.hide ? Object.fromEntries(cfg.hide.map((k) => [k, false])) : undefined
  const extraKey = (cfg.extraRows ?? []).join('|')
  const extraSet = React.useMemo(() => (extraKey ? new Set(extraKey.split('|')) : null), [extraKey])
  const getRowHasExtraContent = React.useMemo(
    () => (extraSet && cfg.extraDeclared !== false ? (r: FixtureRow) => extraSet.has(r.id) : undefined),
    [extraSet, cfg.extraDeclared],
  )
  return (
    <ExtraRowsContext.Provider value={extraSet}>
      <DataTable<FixtureRow>
        aria-label={cfg.label}
        columns={columns}
        data={data}
        loading={cfg.loading}
        emptyState={cfg.emptyAction ? <Empty description="沒有符合的產品" action={<Button size="sm">清除篩選</Button>} /> : undefined}
        size={size}
        maxHeight={cfg.maxHeight ?? 'none'}
        standardRowHeight={cfg.standardRowHeight}
        verticalAlign={cfg.verticalAlign}
        inlineEdit={cfg.inlineEdit}
        spreadsheetMode={cfg.spreadsheet}
        experimentalSpreadsheetOverlay={cfg.overlay}
        experimentalActiveEditorController={cfg.overlay}
        selectable={cfg.selectable ? cfg.selectable : undefined}
        enableRowDrag={cfg.drag}
        onRowReorder={cfg.drag ? () => {} : undefined}
        pinnedLeftColumns={cfg.pinLeft}
        pinnedRightColumns={cfg.pinRight}
        enableColumnMenu={cfg.headerControls === false ? false : undefined}
        rowActions={rowActions}
        cellErrors={cellErrors}
        getRowHasExtraContent={getRowHasExtraContent}
        columnVisibility={columnVisibility}
        getRowId={(r) => r.id}
        tableOptions={cfg.nested
          ? { getRowId: (r) => r.id, getSubRows: (r) => r.subRows, state: { expanded }, onExpandedChange: setExpanded as never }
          : { getRowId: (r) => r.id }}
        onCellCommit={(rowId, colId, value) => {
          const col = columns.find((c) => c.id === colId) as { accessorKey?: keyof FixtureRow } | undefined
          const field = col?.accessorKey
          if (!field) return
          setData((prev) => prev.map((r) => (r.id === rowId ? { ...r, [field]: value as never } : r)))
        }}
      />
      {cfg.composedRow && (
        // 產品自組、要跟資料列同高的列(「+ 新增」列):寫法照 data-table.tsx dataTableStandardRowHeight 註解原文,傳同一組 size / standardRowHeight。
        // 量測腳本以 data-first-line-composed-row 找它(data-table-invariants.mjs I50「自組列」;BL-168 (1) 性質 ⑤)
        <div data-first-line-composed-row="" aria-hidden style={{ height: dataTableStandardRowHeight(size, cfg.standardRowHeight) }} />
      )}
    </ExtraRowsContext.Provider>
  )
}
