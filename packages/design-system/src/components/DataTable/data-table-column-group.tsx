/**
 * dataTableColumnGroup — 表格標頭分組(兩層以上的表頭;BL-1580)。規則 → data-table-header.spec.md「標頭分組」。
 *
 * 用法:`columns={[customer, dataTableColumnGroup<Row>({ id: 'thisQuarter', header: '本季', columns: [target, actual] })]}`。
 *
 * **為什麼是一支函式,不是直接寫 `{ header, columns }`**:分組要的全部程式(群組列、整組拖、整組改寬、拖曳範圍)都掛在這支函式建出來的
 * 欄定義上,DataTable 主體只認得接點。沒有用分組的產品不會 import 這一檔,打包時整塊拿掉、表格也完全走原本的路 ——
 * 同 TanStack Table v9 的功能註冊(`./lib/table-features.ts`):用到才帶進來。
 *
 * ── 消費的 SSOT ──
 * - 欄位群組的結構與切法:TanStack `getStart / getCenter / getEndHeaderGroups`(釘選或欄序把一組切開時,每一段各自一格)
 * - 列高 / 內距 / 字級 / 短線:與欄名那一列同一組 class 與 token(`data-table.tsx` 傳進來),這裡不另訂
 * - 改寬:`patterns/resize-handle`(與欄寬把手同一顆);拖曳:DataTable 的 `DraggableHeaderCell`
 *
 * ── 對照(AG Grid 37.0.0,本機實跑 + 讀原始碼)──
 * - 群組標題靠左、橫捲時黏在左邊(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/headerRendering/cells/columnGroup/groupStickyLabelFeature.ts );這裡用 CSS sticky,不必跟著捲動跑程式
 * - 釘選把一組切成兩段時兩邊各寫一次標題;拉群組右邊的線依目前寬度比例分給底下的欄(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/columnResize/groupResizeFeature.ts )
 * - 欄只在自己那一組裡換位 = AG 的 `marryChildren`(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/columnMove/columnMoveUtils.ts );MUI X 預設同樣不讓欄離開群組(https://mui.com/x/react-data-grid/column-groups/ )
 */
import * as React from 'react'
import { flexRender, type Column, type Header, type HeaderGroup, type RowData, type Table } from '@tanstack/react-table'
import { cn } from '@/lib/utils'
import { dropIndicatorColumn } from '@/lib/drag-visual'
import { ResizeHandle } from '@/design-system/patterns/resize-handle/resize-handle'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { columnAllowsResize } from './lib/column-menu'
import { resolveColumnName } from './lib/column-meta'
import { distributeGroupWidth } from './lib/group-width'
import type { DataTableFeatures } from './lib/table-features'
import type { DataTableColumnDef } from './data-table'

type GroupTable<TData extends RowData> = Table<DataTableFeatures, TData>
type GroupColumn<TData extends RowData> = Column<DataTableFeatures, TData, unknown>
type GroupHeader<TData extends RowData> = Header<DataTableFeatures, TData, unknown>
type Zone = 'start' | 'center' | 'end'

/** 可以一起搬的一塊:一欄,或一組裡連在一起的那一段 */
interface ColumnUnit {
  /** 欄 = 欄 id;群組 = 那一段標頭的 id(同一組被切成兩段時兩段各一個) */
  id: string
  /** 只有同一個 scope 的才能互相換位:最外層 = 所在的凍結區,組裡的 = 那一段群組的 id */
  scope: string
  zone: Zone
  /** 產品認得的 id(群組 = `dataTableColumnGroup` 的 `id`) */
  columnId: string
  name: string
  /** 這一塊底下全部的欄(含藏起來的:搬一組時一起走,再打開才不會散掉) */
  leaves: string[]
  locked: boolean
}

type Titled = { header?: Parameters<typeof resolveColumnName>[0]; meta?: Parameters<typeof resolveColumnName>[1] }
const nameOf = (def: Titled, fallback: string) => resolveColumnName(def.header, def.meta, fallback)
const titleOf = <TData extends RowData>(h: GroupHeader<TData>) => flexRender(h.column.columnDef.header, h.getContext())
const isLocked = (column: { columnDef: { meta?: unknown } }) => (column.columnDef.meta as { locked?: boolean } | undefined)?.locked

/** `isSystem` = 勾選、拖曳把手、列操作那幾欄:不能搬,也不算進「第幾欄」 */
function columnUnits<TData extends RowData>(table: GroupTable<TData>, isSystem: (id: string) => boolean) {
  const units = new Map<string, ColumnUnit>()
  const region = (zone: Zone, groups: HeaderGroup<DataTableFeatures, TData>[], inZone: GroupColumn<TData>[]) => {
    const ids = new Set(inZone.map((c) => c.id))
    const walk = (list: GroupHeader<TData>[], scope: string) => {
      for (const h of list) {
        // 沒有分組的欄在上面幾層是占位格,欄本身在最下面一層
        if (h.isPlaceholder) { walk(h.subHeaders, scope); continue }
        const leaves = h.column.getLeafColumns().filter((c) => ids.has(c.id))
        units.set(h.id, {
          id: h.id, scope, zone, columnId: h.column.id,
          name: nameOf(h.column.columnDef, ''),
          leaves: leaves.map((c) => c.id), locked: leaves.some(isLocked),
        })
        walk(h.subHeaders, h.id)
      }
    }
    walk(groups[0]?.headers ?? [], zone)
  }
  region('start', table.getStartHeaderGroups(), table.getStartLeafColumns())
  region('center', table.getCenterHeaderGroups(), table.getCenterLeafColumns())
  region('end', table.getEndHeaderGroups(), table.getEndLeafColumns())
  const within = (scope: string | undefined) => [...units.values()].filter((u) => u.scope === scope && !isSystem(u.id))
  return {
    get: (id: string) => units.get(id),
    /** 同一個範圍裡搬得動的每一塊,照畫面由左到右 */
    movable: (id: string) => within(units.get(id)?.scope).filter((u) => !u.locked).map((u) => u.id),
    /** 拖曳播報念的名字與位置:在自己那一組(或最外層)裡的第幾個 —— 跨組換不了位,念整張表的位置會對不上 */
    describe(id: string) {
      const list = within(units.get(id)?.scope), at = list.findIndex((u) => u.id === id)
      return { name: list[at]?.name || undefined, position: at + 1 || undefined, count: list.length }
    },
    /** 指標底下那一格換算成跟 `sourceId` 同一個範圍的那一塊(拖沒分組的欄經過一組的子欄 → 那一組);沒有 = undefined */
    lift(id: string, sourceId: string): string | undefined {
      const scope = units.get(sourceId)?.scope
      let unit = units.get(id)
      while (unit && unit.scope !== scope) unit = units.get(unit.scope)
      return unit?.id
    },
    /** 搬欄只看指標在哪一欄的左右範圍、不看在第幾層:指標在群組列時,換成同一個左右位置的欄名那一列(沒有分組的欄上面留空,不換就沒有落點) */
    onNames<P extends { x: number; y: number } | null>(pointer: P, rects: ReadonlyMap<string | number, { top: number }>): P {
      const tops = [...units.keys()].flatMap((id) => rects.get(id)?.top ?? [])
      const names = Math.max(...tops)
      return pointer && pointer.y >= Math.min(...tops) && pointer.y < names ? { ...pointer, y: names + 1 } : pointer
    },
    /** 落點線要畫在哪幾格:目標是一組時,標題和那一側最外面的欄名各畫一段,線才從上到下連著 */
    edge(id: string, side: 'before' | 'after'): string[] {
      const out = [id]
      for (let kids = within(id); kids.length; kids = within(id)) {
        id = kids[side === 'before' ? 0 : kids.length - 1].id
        out.push(id)
      }
      return out
    },
  }
}

/** @internal DataTable 主體畫群組列時交進來的東西(都是欄名那一列正在用的同一份) */
export interface ColumnGroupRowsProps<TData extends RowData> {
  table: GroupTable<TData>
  zone: Zone
  /** 表頭一列的高與對齊(一行高 / 有標題會換行) */
  rowProps: (wraps: boolean) => { className: string; style?: React.CSSProperties }
  /** 欄名那一列:照舊由 DataTable 自己畫,這裡只放在群組列下面 */
  children: React.ReactNode
  /** 標頭字級 */
  textClassName: string
  cellStyle: React.CSSProperties
  /** 一欄此刻的寬(均分模式讀算好的整數,可調寬模式讀欄寬狀態) */
  widthOf: (column: GroupColumn<TData>) => number
  enableResize: boolean
  enableReorder: boolean
  /** 這一區最後一欄後面還接一格列操作:最後一組的右邊也畫線,同欄名那一列 */
  actionsAfter: boolean
  minColumnWidth: number
  /** 欄寬把手共用的三個回呼(`sizes` 把新的寬換成要寫回的欄寬) */
  resizeWires: (sizes: (next: number) => Record<string, number>) => Pick<React.ComponentProps<typeof ResizeHandle>, 'onValueChange' | 'onValueCommit' | 'onDraggingChange'>
  resizeLabel: (name: string) => string
  dropSideOf: (id: string) => 'before' | 'after' | null
  DraggableCell: React.ComponentType<{ id: string; disabled: boolean; isLocked: boolean; dropIndicatorSide: 'before' | 'after' | null; carries: string[]; children: React.ReactElement }>
}

function GroupResize<TData extends RowData>({ columns, name = '', controls, showLine, props }: { columns: GroupColumn<TData>[]; name?: string; controls?: string; showLine: boolean; props: ColumnGroupRowsProps<TData> }) {
  const { widthOf, enableResize, minColumnWidth, resizeWires, resizeLabel } = props
  // 一律從開始那一刻的寬算比例:逐步用取整過的寬再分,拉遠了比例會跑掉。拖拉 = 按下時;鍵盤 = 第一下時(寬被別的操作改過就重新記)
  const startRef = React.useRef<{ from: number[]; wrote?: string } | null>(null)
  const widths = columns.map(widthOf)
  const limits = columns.map((c, i) => {
    const meta = c.columnDef.meta as { minWidth?: number; maxWidth?: number } | undefined
    return columnAllowsResize(c.columnDef) ? { min: meta?.minWidth ?? minColumnWidth, max: meta?.maxWidth } : { min: widths[i], max: widths[i] }
  })
  const total = (list: number[]) => list.reduce((a, b) => a + b, 0)
  const canResize = enableResize && columns.some((c) => columnAllowsResize(c.columnDef))
  if (!canResize && !showLine) return null
  const wires = resizeWires((next) => {
    const held = startRef.current
    const from = held && (!held.wrote || held.wrote === String(widths)) ? held.from : widths
    const sized = distributeGroupWidth(from, limits, next)
    if (!held || held.wrote) startRef.current = { from, wrote: String(sized) }
    return Object.fromEntries(columns.map((c, i) => [c.id, sized[i]]))
  })
  return (
    <ResizeHandle
      direction="horizontal"
      position="end"
      value={Math.round(total(widths))}
      min={total(limits.map((l) => l.min))}
      max={total(limits.map((l) => l.max as number)) || undefined /* 有一欄沒有上限 → 加出 NaN → 整組沒有上限 */}
      ariaLabel={resizeLabel(name)}
      ariaControls={controls}
      disabled={!canResize}
      showLine={showLine}
      lineInsetStart="var(--table-cell-py)"
      lineInsetEnd="var(--table-cell-py)"
      isolatePointerDown
      pointerOnly={!controls}
      {...wires}
      onDraggingChange={(dragging) => {
        startRef.current = dragging ? { from: widths } : null // 沒有 wrote = 拖拉中,不比對
        wires.onDraggingChange?.(dragging)
      }}
    />
  )
}

/** 不是表頭格的地方讀不到格子層的 `--table-cell-py`,用同一條算法(data-table.css「格子的上下內距」) */
const CELL_PY = { '--table-cell-py': 'calc((var(--table-header-row) - 1lh) / 2 - var(--field-border-width))' } as React.CSSProperties

/** 群組列(每一層一列)+ 欄名那一列 */
function ColumnGroupRows<TData extends RowData>(props: ColumnGroupRowsProps<TData>) {
  const { table, zone, rowProps, children, textClassName, cellStyle, widthOf, enableReorder, dropSideOf, DraggableCell } = props
  const zones = { start: table.getStartHeaderGroups(), center: table.getCenterHeaderGroups(), end: table.getEndHeaderGroups() }
  const groups = zones[zone]
  const idBase = React.useId()
  // 畫面由左到右(凍結區在兩側),讀屏的欄序號照這個數
  const order = Object.values(zones).flatMap((z) => z[z.length - 1]?.headers.map((h) => h.column.id) ?? [])
  const leavesOf = (h: GroupHeader<TData>) => h.getLeafHeaders().filter((l) => !l.subHeaders.length).map((l) => l.column)
  const widthOfHeader = (h: GroupHeader<TData>) => leavesOf(h).reduce((sum, c) => sum + widthOf(c), 0)
  return (
    <div className="flex flex-col">
      {groups.slice(0, -1).map((group, level) => {
        // 三區各畫各的,但同一層要一樣高:別區會換行的標題在這裡也用原寬排一次(寬 0、看不見),高度就由同一組標題決定
        const wrapping = (Object.keys(zones) as Zone[]).flatMap((z) => (zones[z][level]?.headers ?? []).filter((h) => !h.isPlaceholder && wrapsTitle(h.column)).map((h) => ({ h, z })))
        const wraps = wrapping.length > 0
        // 整列都是占位格(這一區沒有分組的欄)→ 不算一列,只留高度(axe aria-required-children,同欄名那一列)
        return (
          <div key={group.id} {...(group.headers.some((h) => !h.isPlaceholder) && { role: 'row', 'aria-rowindex': level + 1 })} {...rowProps(wraps)}>
            {wrapping.map(({ h, z }) => z !== zone && (
              <div key={h.id} aria-hidden className="w-0 invisible overflow-hidden">
                <div className={cn('break-words', textClassName)} style={{ ...cellStyle, ...CELL_PY, width: widthOfHeader(h) }}>{titleOf(h)}</div>
              </div>
            ))}
            {group.headers.map((h, i) => {
              const leaves = leavesOf(h)
              const width = widthOfHeader(h)
              // 短線畫在每一組的左右(user 2026-12-31 選「每一組左右都有上下兩段」);兩邊都是上面留空的欄就不畫。最後一格照欄名那一列:後面還接操作格才畫
              const next = group.headers[i + 1]
              const showLine = next ? !h.isPlaceholder || !next.isPlaceholder : !h.isPlaceholder && !!props.actionsAfter
              // 沒有分組的欄:欄名在最下面那一列,這裡留空。右邊是一組時那段線跟下面那條欄寬把手是同一件事,一樣拖得動;鍵盤與讀屏只認下面那一顆
              if (h.isPlaceholder) return (
                <div key={h.id} aria-hidden className={cn('relative shrink-0', textClassName)} style={{ ...CELL_PY, paddingBlock: 'var(--table-cell-py)', width }}>
                  {'\u00a0'/* 撐出跟隔壁標題一樣的高,短線才等長 */}
                  {showLine && <GroupResize columns={leaves} showLine props={props} />}
                </div>
              )
              const name = nameOf(h.column.columnDef, h.column.id)
              const locked = leaves.some(isLocked)
              const Title = wrapsTitle(h.column) ? 'span' : TruncatedText
              const drop = dropSideOf(h.id)
              const domId = `${idBase}-${level}-${i}`
              return (
                <DraggableCell key={h.id} id={h.id} disabled={!enableReorder || locked} isLocked={locked} dropIndicatorSide={null} carries={h.getLeafHeaders().map((l) => l.id)}>
                  <div
                    id={domId}
                    role="columnheader"
                    aria-label={name}
                    aria-colspan={leaves.length}
                    aria-colindex={order.indexOf(leaves[0].id) + 1}
                    data-dt-column-group={h.column.id}
                    className={cn('relative flex text-fg-secondary font-normal shrink-0 min-w-0 select-none', wraps ? 'items-start' : 'items-center', textClassName)}
                    style={{ ...cellStyle, width }}
                  >
                    {/* 橫捲時標題留在看得到的左緣,直到這一組捲完;凍結區不捲,而且它自己是裁切容器(sticky 會認成它) */}
                    <div className={cn('min-w-0 max-w-full', zone === 'center' && 'sticky')} style={{ left: 'calc(var(--dt-cover-left, 0px) + var(--table-cell-px))' }}>
                      <Title className="block min-w-0 break-words">{titleOf(h)}</Title>
                    </div>
                    {/* 標題管到哪幾欄:一條橫線,左右各內縮一個格子內距;落在這一列留給線的那 1px 上(格子在 39 高的區域裡置中,離列底 1.5 條線寬)。
                        樣式寫在這裡、不進 data-table.css:只有分組用得到,沒用到的產品不必帶 */}
                    <span aria-hidden data-dt-group-line="" className="absolute bg-divider" style={{ insetInline: 'var(--table-cell-px)', bottom: 'calc(var(--table-row-divider-width) * -1.5)', height: 'var(--table-row-divider-width)' }} />
                    {/* 落點線往下多畫兩條線寬,跨過兩列之間的空隙,跟底下欄名那一段接成一條 */}
                    {drop && <span aria-hidden className={dropIndicatorColumn[drop]} style={{ bottom: 'calc(var(--table-row-divider-width) * -2)' }} />}
                    <GroupResize columns={leaves} name={name} controls={domId} showLine={showLine} props={props} />
                  </div>
                </DraggableCell>
              )
            })}
          </div>
        )
      })}
      {/* 有欄名換行時三區等高,多出來的高給欄名那一列 */}
      <div className="flex-1 grid">{children}</div>
    </div>
  )
}

const wrapsTitle = (column: { columnDef: { meta?: unknown } }) => (column.columnDef.meta as { headerWrap?: boolean } | undefined)?.headerWrap

/** 掛在群組欄定義上、給 DataTable 主體呼叫的接點(@internal) */
const columnGroupParts = { Rows: ColumnGroupRows, units: columnUnits }
/** @internal */
export type DataTableColumnGroupParts = typeof columnGroupParts

export interface DataTableColumnGroupOptions<TData extends RowData> {
  /** 這一組的 id;拖整組時 `onColumnReorder` 的 `sourceId` / `targetId` 就是它。不可與任何欄 id 相同 */
  id: string
  /** 群組標題。不是字串時另給 `meta.headerName` */
  header: DataTableColumnDef<TData>['header']
  /** `headerName`:標題不是字串時的名字;`headerWrap`:標題放不下就換行(預設一行、「…」) */
  meta?: { headerName?: string; headerWrap?: boolean }
  /** 這一組的欄(可以再放一組;規格建議只分一層) */
  columns: ReadonlyArray<DataTableColumnDef<TData> | DataTableColumnGroupDef<TData>>
}

export interface DataTableColumnGroupDef<TData extends RowData> {
  id: string
  header: DataTableColumnDef<TData>['header']
  meta?: { headerName?: string; headerWrap?: boolean }
  columns: Array<DataTableColumnDef<TData> | DataTableColumnGroupDef<TData>>
  /** @internal */
  groupParts: DataTableColumnGroupParts
}

/**
 * 把幾欄歸在同一個標題底下。
 * 子欄的名字(`meta.headerName`)會寫成「群組名 欄名」:兩組都有「目標」時,⌄ 選單、欄寬把手、排序播報、排序 / 篩選面板與讀屏才分得出是哪一個;
 * 表頭格畫的字不變。
 */
export function dataTableColumnGroup<TData extends RowData>({ id, header, meta, columns }: DataTableColumnGroupOptions<TData>): DataTableColumnGroupDef<TData> {
  const groupName = nameOf({ header, meta }, '')
  type Def = DataTableColumnDef<TData> | DataTableColumnGroupDef<TData>
  const named = (def: Def): Def => {
    if (def.columns) return { ...def, columns: (def as DataTableColumnGroupDef<TData>).columns.map(named) } as Def
    const own = nameOf(def, '')
    return groupName && own ? ({ ...def, meta: { ...def.meta, headerName: `${groupName} ${own}` } } as Def) : def
  }
  return { id, header, meta, columns: columns.map(named), groupParts: columnGroupParts }
}
