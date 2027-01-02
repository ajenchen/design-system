/**
 * @internal DropdownMenuContent / DropdownMenuSubContent 的內容區(`MenuBody`),與 `virtualScroll`:選單的列只畫看得到的(BL-505)。
 *
 * 規則與取捨:`dropdown-menu.spec.md`「長選單只畫看得到的列(`virtualScroll`)」;畫哪幾列、空白與讀屏的「第幾項」在
 * `lib/windowed-rows.tsx`。本檔只做選單自己的兩件事:
 *  - 把 children 分成「一段一段的列」與「不是列的東西」(標題、分隔線、群組):群組往裡面再分,其餘原樣畫,
 *    所以 DropdownMenuGroup 的自動分隔(相鄰兩組之間才有線)照舊成立。
 *  - 打字跳到項目:Radix 只在 DOM 裡現有的項目裡找,沒畫的找不到 → 先把真正的下一個符合者畫出來,再交給 Radix 走原本那一步。
 */
// @story-baseline: packages/design-system/src/components/DropdownMenu/dropdown-menu.stories.tsx#ThousandsOfItems
// ── 消費的 SSOT ──
// - 捲動容器:../ScrollArea/scroll-area.tsx;列的尺寸與頭像大小:patterns/element-anatomy/item-anatomy.tsx
// - 只畫看得到的列:lib/windowed-rows.tsx;變矮時的監看:lib/watch-scrollable.ts;Field 尺寸不往選單裡傳:../Field/field-context.ts
// - 設計規則:./dropdown-menu.spec.md
import * as React from 'react'
import { flushSync } from 'react-dom'
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu'
import { useLatest, useLayoutEffect } from '@/design-system/hooks/effects'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { FieldSurfaceSizeBoundary } from '@/design-system/components/Field/field-context'
import { RowAvatarScope, RowSizeProvider, useRowSize, type RowSize } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { WindowedRowContext, WindowedRows, rowsOf, scrollAreaOf, widestTextIndex } from '@/design-system/lib/windowed-rows'
import { watchScrollable } from '@/design-system/lib/watch-scrollable'

// 用 dropdown-menu.tsx 自己寫死的 displayName 認(Radix 2.2.4 起不再給 displayName,不能從它抄),不 import 那一支 —— 它 import 本檔,會成環。
// RadioGroup 直接就是 Radix 那一個,認元件本身。
const NOT_ROWS = new Set(['DropdownMenuLabel', 'DropdownMenuSeparator'])
const nameOf = (type: unknown) => (type as { displayName?: string } | null)?.displayName ?? ''
const isContainer = (type: unknown) => type === DropdownMenuPrimitive.RadioGroup || nameOf(type) === 'DropdownMenuGroup'

/** 量到之前先用的列高(`--field-height-*` 的 md 密度值;說明那一行另加一行 caption)。畫出第一列之後就換成實量。 */
const ROW_HEIGHT_ESTIMATE = { sm: 28, md: 32, lg: 36 } as const

type RowElement = React.ReactElement<{
  children?: React.ReactNode
  description?: React.ReactNode
  textValue?: string
  disabled?: boolean
  disabledReason?: string
}>
type Part = { rows: RowElement[] } | { other: React.ReactNode }

/** Radix Menu 拿來比對的字(dist/index.mjs MenuItemImpl:`textValue`,沒給就讀 DOM 的字);自訂元件讀不到 → 空字串 */
const textOf = (row: RowElement) => row.props.textValue ?? (typeof row.props.children === 'string' ? row.props.children : '')

/**
 * 主選單與子選單共用的內容區。
 * body 恆在 flex-1 ScrollArea 內:超過 clamped 高度即跨-OS 一致捲動(不吃寬度);短選單 flex-1 貼內容不塌(同 HoverCard / Popover)。
 * py-2 在內層,整 padded 區可捲。
 * RowAvatarScope:同一份選單只用一種頭像大小(item-anatomy.spec.md「Avatar 尺寸選擇」),子選單是另一份清單、自己算。
 * FieldSurfaceSizeBoundary:外面區域(清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)給的預設尺寸不往選單裡傳(field-context.ts)。
 * WindowedRowContext 歸零:子選單在 React 樹裡住在上一層的某一列底下,不能沿用那一列的「第幾項」。
 */
export function MenuBody({ size, Rows, children }: { size: RowSize; /** 只畫看得到的列要用的那一套;沒給 = 每一列都畫 */ Rows?: typeof MenuRows | false; children?: React.ReactNode }) {
  const body = React.useRef<HTMLDivElement>(null)
  // 開著時變矮(視窗、手機鍵盤):目前那一項(子選單開著時 = 開它的那一項)變矮前看得到,變矮後也要看得到;自己捲走的不拉回(dropdown-menu.spec.md「浮層規格」)
  useLayoutEffect(() => {
    const viewport = scrollAreaOf(body.current)
    let height = 0
    return watchScrollable(viewport, () => {
      const row = viewport!.querySelector('[role=menuitem][data-state=open],[data-highlighted]'), top = row?.getBoundingClientRect().top! - viewport!.getBoundingClientRect().top // 沒有那一項 = NaN,下面兩個比較都不成立
      if (top > -1 && top < height) row!.scrollIntoView({ block: 'nearest' })
      height = viewport!.clientHeight
    })
  }, [])
  return (
    <RowSizeProvider value={size}>
      <RowAvatarScope>
        <WindowedRowContext.Provider value={null}>
          <ScrollArea className="flex-1 min-h-0" viewportTabIndex={null}>
            <div ref={body} className="py-2"><FieldSurfaceSizeBoundary>{Rows ? <Rows>{children}</Rows> : children}</FieldSurfaceSizeBoundary></div>
          </ScrollArea>
        </WindowedRowContext.Provider>
      </RowAvatarScope>
    </RowSizeProvider>
  )
}

/** 停用又沒有說明原因 = 鍵盤到不了(dropdown-menu-disabled-reason.tsx:有原因的停得到) */
const isSkipped = (row: RowElement) => Boolean(row.props.disabled && !row.props.disabledReason)

/** `virtualScroll`:只畫看得到的列 */
export function MenuRows({ children }: { children?: React.ReactNode }) {
  const parts: Part[] = []
  let total = 0
  for (const child of flattenChildren(children)) {
    const name = React.isValidElement(child) ? nameOf(child.type) : ''
    if (React.isValidElement(child) && isContainer(child.type)) {
      const group = child as RowElement
      parts.push({ other: React.cloneElement(group, undefined, <MenuRows>{group.props.children}</MenuRows>) })
    } else if (!React.isValidElement(child) || NOT_ROWS.has(name)) parts.push({ other: child })
    else {
      total += 1
      const last = parts[parts.length - 1]
      if (last && 'rows' in last) last.rows.push(child as RowElement)
      else parts.push({ rows: [child as RowElement] })
    }
  }
  let before = 0
  return (
    <>
      {parts.map((part, i) => {
        if ('other' in part) return <React.Fragment key={i}>{part.other}</React.Fragment>
        const offset = before
        before += part.rows.length
        return <MenuRowRun key={i} rows={part.rows} positionOffset={offset} setSize={total} />
      })}
    </>
  )
}

function MenuRowRun({ rows, positionOffset, setSize }: { rows: RowElement[]; positionOffset: number; setSize: number }) {
  const size = useRowSize()
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [typed, setTyped] = React.useState(-1)
  // 提交才換(useLatest):打字跳項拿畫面上的列號來找,重畫時就換的話,資料換到一半(還沒換上)時對不起來,跳不過去
  const rowsRef = useLatest(rows)
  useLayoutEffect(() => {
    const menu = containerRef.current?.closest('[role="menu"]')
    if (!menu) return
    return typeaheadOf(menu).add({ rows: () => rowsRef.current, container: containerRef, draw: setTyped })
  }, [rowsRef])
  const widest = React.useMemo(() => widestTextIndex(rows.length, (i) => textOf(rows[i])), [rows])
  const alwaysDrawn = React.useMemo(() => [widest, typed], [widest, typed])
  return (
    <WindowedRows
      containerRef={containerRef}
      count={rows.length}
      rowKey={(i) => rows[i].key ?? i}
      renderRow={(i) => rows[i]}
      rowKind={(i) => (rows[i].props.description ? 'described' : 'single')}
      estimatedRowHeight={ROW_HEIGHT_ESTIMATE[size]}
      isUnreachable={(i) => isSkipped(rows[i])}
      alwaysDrawn={alwaysDrawn}
      positionOffset={positionOffset}
      setSize={setSize}
    />
  )
}

// ── 打字跳到項目 ──────────────────────────────────────────────────────────

interface TypeaheadRun {
  rows: () => RowElement[]
  container: React.RefObject<HTMLElement | null>
  /** 把第幾列畫出來 */
  draw: (index: number) => void
}
interface Typeahead { add: (run: TypeaheadRun) => () => void }
const TYPEAHEADS = new WeakMap<Element, Typeahead>()

/** Radix 的 1 秒(`@radix-ui/react-menu` dist/index.mjs handleTypeaheadSearch:`window.setTimeout(() => updateSearch(''), 1e3)`) */
const TYPEAHEAD_RESET_MS = 1000

/** 同一個字連打 = 逐項往下走;否則找開頭符合整串的(同 Radix getNextMatch)。回傳要跳到第幾個,-1 = 沒有。純函式。 */
export function nextTypeaheadMatch(texts: string[], search: string, current: number): number {
  const repeated = search.length > 1 && Array.from(search).every((char) => char === search[0])
  const wanted = (repeated ? search[0] : search).toLowerCase()
  const start = Math.max(current, 0)
  for (let step = 0; step < texts.length; step++) {
    const index = (start + step) % texts.length
    if (wanted.length === 1 && current >= 0 && texts[index] === texts[current]) continue
    if (texts[index].toLowerCase().startsWith(wanted)) return index === current ? -1 : index
  }
  return -1
}

/** 一個選單一份:攔在選單節點的 capture(早於 Radix 掛在 React 上的 onKeyDown),把符合的那一列先畫出來。 */
function typeaheadOf(menu: Element): Typeahead {
  const known = TYPEAHEADS.get(menu)
  if (known) return known
  const runs: TypeaheadRun[] = []
  let search = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  const onKeyDown = (event: Event) => {
    const { key, ctrlKey, altKey, metaKey } = event as KeyboardEvent
    if (key.length !== 1 || ctrlKey || altKey || metaKey) return
    search += key
    clearTimeout(timer)
    timer = setTimeout(() => { search = '' }, TYPEAHEAD_RESET_MS)
    const rows = runs.flatMap((run) => run.rows().map((row, index) => ({ run, index, row }))).filter(({ row }) => !isSkipped(row))
    const focused = menu.ownerDocument.activeElement?.closest<HTMLElement>('[data-windowed-row]')
    const current = focused
      ? rows.findIndex(({ run, index }) => run.container.current === rowsOf(focused) && index === Number(focused.dataset.windowedRow))
      : -1
    const match = rows[nextTypeaheadMatch(rows.map(({ row }) => textOf(row)), search, current)]
    if (match) flushSync(() => match.run.draw(match.index))
  }
  const typeahead: Typeahead = {
    add: (run) => {
      if (runs.length === 0) menu.addEventListener('keydown', onKeyDown, true)
      runs.push(run)
      return () => {
        runs.splice(runs.indexOf(run), 1)
        if (runs.length === 0) { menu.removeEventListener('keydown', onKeyDown, true); clearTimeout(timer) }
      }
    },
  }
  TYPEAHEADS.set(menu, typeahead)
  return typeahead
}
