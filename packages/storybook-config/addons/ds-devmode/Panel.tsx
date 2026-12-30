/** @jsxRuntime classic */
// Use the manager's React instance across Storybook installations.
import React from 'react'
import type { InspectionState } from './panel-state'
import { NoteText } from './NoteText'
import { useTheme } from 'storybook/theming'
import {
  EVENTS,
  LAYER_PAGE_SIZE,
  type InspectPayload,
  type DevmodeMode,
  type LayerCommand,
  type Layer,
  type LayerContext,
  type PickMode,
} from './constants'
import { isLayoutProperty } from './utils/computed-style'

import { panelStyles as css } from './panel-styles'

const paths = {
  layer: 'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  box: 'M3 4h18v16H3zM7 8h10v8H7z',
  up: 'M12 20V4M5 11l7-7 7 7',
  down: 'M6 9l6 6 6-6',
  text: 'M4 8V5h16v3M12 5v14m-4 0h8',
  image: 'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M16 8h.1',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  copy: 'M9 9h11v12H9zM5 15H3V3h11v2',
  pin: 'M14 3l7 7-3 1-4 5-1 4-9-9 4-1 5-4 1-3ZM9 15l-6 6',
  cursor: 'M4 3 20 13l-7 1 4 6-3 2-4-7-5 5L4 3Z',
  layout: 'M3 5h18v14H3zM10 5v14M14 10h3m-3 4h3',
  paint: 'M5 3h13v7H5zM18 6h3v7h-9v3M10 16h4v5h-4z',
  vector: 'M5 16c6 0 8-8 14-8M2 14h4v4H2zm16-8h4v4h-4z',
  check: 'm5 12 5 5 9-10',
}
function Glyph({ name, size = 14 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      <path d={paths[name]} />
    </svg>
  )
}
const symbolFor = (tag: string) =>
  tag === 'svg' || tag === 'img'
    ? 'image'
    : tag === 'path'
      ? 'vector'
      : ['span', 'p', 'label'].includes(tag)
        ? 'text'
        : 'layer'

const fmt = (n: number) => String(Number(n.toFixed(2)))
const size = (box: { width: number; height: number }) => fmt(box.width) + ' × ' + fmt(box.height)
type Edges = InspectPayload['padding']
const edges = (v: Edges) => ['↑ ' + fmt(v.top), '→ ' + fmt(v.right), '↓ ' + fmt(v.bottom), '← ' + fmt(v.left)]
const Band = ({
  label,
  values,
  children,
  color,
}: {
  label: string
  values: Edges
  children: React.ReactNode
  color: string
}) => (
  <div
    className="box"
    style={{
      color,
      background: 'color-mix(in srgb, currentColor 6%, var(--paper))',
    }}
    aria-label={label}
  >
    <small>{label}</small>
    <span className={values.top === 0 ? 'zero' : undefined}>{fmt(values.top)}</span>
    <span />
    <span className={values.left === 0 ? 'zero' : undefined}>{fmt(values.left)}</span>
    {children}
    <span className={values.right === 0 ? 'zero' : undefined}>{fmt(values.right)}</span>
    <span />
    <span className={values.bottom === 0 ? 'zero' : undefined}>{fmt(values.bottom)}</span>
    <span />
  </div>
)

const directions = {
  top: '上',
  right: '右',
  bottom: '下',
  left: '左',
  horizontal: '水平',
  vertical: '垂直',
  overlap: '重疊',
}

function distance(side: keyof typeof directions, value: number) {
  const text = fmt(value)
  return (
    <span key={side} data-side={side} data-value={text}>
      {directions[side]} {text} px
    </span>
  )
}

function Notes({ p, emit }: { p: InspectPayload; emit: Emit }) {
  if (!p.notes?.length) return null
  return (
    <section className="notes" aria-label="這張畫面的備註">
      {p.notes.map(({ number, text, on }) => (
        <div key={number} data-on={on}>
          <button aria-label={'選取備註 ' + number + ' 說明的元素'} aria-pressed={on} onClick={() => emit(EVENTS.NOTE, number)}>
            <b>{number}</b>
          </button>
          <div>
            <NoteText text={text} />
          </div>
        </div>
      ))}
    </section>
  )
}

const boxless = (p: InspectPayload) => p.layers?.path.at(-1)?.box === null

const guideRows = [
  { kind: 'peer', label: '距相鄰元件', hint: '從選取框到該方向最近的元件邊緣' },
  { kind: 'parent', label: '距容器外框', hint: '從選取框到容器外緣，包含容器的邊框與內距' },
]

/** While two layers are compared, the payload only has the distance between them. The selected layer is still
 * where it was, so its other rows stay. The first row takes the new text at its old height, and nothing below moves. */
function Spacing({ p }: { p: InspectPayload }) {
  const [alone, keep] = React.useState(p)
  const { siblingDistance: gap } = p
  if (!gap && alone !== p) keep(p)
  const key = p.layers?.path.at(-1)?.key
  const known = !gap || (key && key === alone.layers?.path.at(-1)?.key)
  const guides = (known && (gap ? alone : p).guides) || []
  const rows: { label: string; hint: string; values: React.ReactNode[]; held?: React.ReactNode[] }[] = guideRows
    .map(({ kind, label, hint }) => ({ label, hint, values: guides.filter(g => g.kind === kind).map(g => distance(g.side, g.to - g.from)) }))
    .filter(({ values }) => values.length)
  if (gap)
    rows.splice(0, 1, {
      label: '兩者距離',
      hint: '從選取框到比較對象的邊緣',
      values: [
        ...(gap.overlap ? [distance('overlap', 0)] : []),
        ...(gap.horizontal !== null ? [distance('horizontal', gap.horizontal)] : []),
        ...(gap.vertical !== null ? [distance('vertical', gap.vertical)] : []),
      ],
      held: rows[0]?.values,
    })
  if (!rows.length || boxless(p)) return null
  return (
    <section data-ds-spacing="" aria-label="間距">
      {rows.map(({ label, hint, values, held }) => (
        <div key={label} className="fact" title={hint}>
          <span>{label}</span>
          {held && <div aria-hidden="true">{held}</div>}
          <div>{values}</div>
        </div>
      ))}
    </section>
  )
}

const vector = (p: InspectPayload) => ['path', 'line', 'polyline'].includes(p.tag)
/** The size of the whole element, in the top right corner of the first section in both views. */
const Size = ({ p }: { p: InspectPayload }) => (
  <span className="dims" title={'整個元素的寬 × 高' + (vector(p) ? '' : '，包含內距和邊框')}>
    <span className="unseen">整個元素的尺寸 </span>
    {boxless(p) ? '無獨立外框' : size(p.rect) + ' px'}
  </span>
)

function BoxModel({ p }: { p: InspectPayload }) {
  return (
    <section>
      <div className="head">
        <span>
          <Glyph name="box" />
          Layer properties
        </span>
        <Size p={p} />
      </div>
      {boxless(p) ? (
        <div className="note">此層為 display: contents，沒有獨立外框。請點子層查看尺寸。</div>
      ) : vector(p) ? (
        p.computed['stroke-width'] && (
          <div className="fact">
            <span>描邊寬度</span>
            <div>{p.computed['stroke-width']}</div>
          </div>
        )
      ) : (
        <div title="由外至內為外距、邊框、內距與內容尺寸，單位為 px">
          <Band label="Margin" values={p.margin} color="var(--sub)">
            <Band label="Border" values={p.border} color="var(--token)">
              <Band label="Padding" values={p.padding} color="var(--link)">
                <div className="inside" title="內容尺寸">
                  <i>內容</i>
                  {p.contentRect ? size(p.contentRect) : '—'}
                </div>
              </Band>
            </Band>
          </Band>
        </div>
      )}
      {!boxless(p) && p.distancesToParent && (
        <div className="fact" title="從選取框到父層內容邊界，扣除父層邊框、內距與捲軸">
          <span>距父層內容區</span>
          <div>
            {edges(p.distancesToParent).map(v => (
              <span key={v}>{v}</span>
            ))}
          </div>
        </div>
      )}
      {!boxless(p) && p.position.type !== 'static' && (
        <div className="fact">
          <span>{p.position.type}</span>
          <div>{[p.position.top, p.position.right, p.position.bottom, p.position.left].join(' / ')}</div>
        </div>
      )}
    </section>
  )
}

type Entry = [string, string]
const priority = [
  'display',
  'height',
  'padding',
  'padding-inline',
  'padding-block',
  'gap',
  'width',
  'min-width',
  'position',
  'background-color',
  'color',
  'fill',
  'stroke',
  'border-radius',
  'font-size',
  'font-weight',
  'line-height',
]
const rank = (k: string) => (priority.includes(k) ? priority.indexOf(k) : priority.length)
const declarations = (entries: Entry[]) => entries.map(([key, value]) => key + ': ' + value + ';').join('\n')
const rule = (entries: Entry[]) => '.element {\n  ' + declarations(entries).replaceAll('\n', '\n  ') + '\n}'

function Copy({
  text,
  label,
  children,
  primary = false,
}: {
  text: string
  label: string
  children: React.ReactNode
  primary?: boolean
}) {
  const [result, setResult] = React.useState('')
  React.useEffect(() => setResult(''), [text])
  React.useEffect(() => {
    if (!result) return
    const id = setTimeout(() => setResult(''), 2200)
    return () => clearTimeout(id)
  }, [result])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setResult('已複製')
    } catch {
      setResult('複製失敗，請手動選取')
    }
  }
  return (
    <button
      className={(primary ? 'copy' : '') + (result ? ' copied' : '')}
      aria-label={label}
      title={primary ? '複製這一層的 CSS' : label}
      onClick={copy}
    >
      <Glyph name={result === '已複製' ? 'check' : 'copy'} size={primary ? 14 : 13} />
      <span className="copy-text">{children}</span>
      <span role="status" className={result ? 'notice' : undefined}>
        {result}
      </span>
    </button>
  )
}

// Show the multiplier next to the pixel value. Different expressions can
// legitimately resolve from a single spacing variable.
function tokenLabel(raw: string, tokens: string[]) {
  if (/^var\(\s*--[\w-]+\s*\)$/.test(raw)) return tokens.join(' · ')
  const product = /^calc\(\s*var\(\s*(--[\w-]+)\s*\)\s*\*\s*(-?[\d.]+)\s*\)$/.exec(raw)
  if (product) return product[1] + ' × ' + product[2]
  return raw
}

// Always show design decisions and confirmed public tokens. Keep the remaining
// computed values in their own group without filtering the clipboard contents.
const names: Record<string, string> = {
  height: '高度',
  width: '寬度',
  'min-width': '最小寬度',
  'min-height': '最小高度',
  'max-width': '最大寬度',
  'max-height': '最大高度',
  'padding-inline': '行內內距',
  'padding-block': '區塊內距',
  padding: '內距',
  margin: '外距',
  gap: '間距',
  'column-gap': '欄距',
  'row-gap': '列距',
  display: '排列',
  position: '定位',
  'background-color': '背景',
  'background-image': '背景圖',
  color: '文字色',
  'border-color': '邊框色',
  'border-style': '邊框樣式',
  'border-width': '邊框寬度',
  'border-radius': '圓角',
  'box-shadow': '陰影',
  fill: '填色',
  stroke: '描邊',
  'stroke-width': '描邊寬度',
  opacity: '不透明度',
  'font-size': '字級',
  'font-weight': '字重',
  'font-family': '字型',
  'font-style': '字型樣式',
  'line-height': '行高',
  'letter-spacing': '字距',
  'text-align': '文字對齊',
  'flex-direction': '方向',
  'justify-content': '主軸對齊',
  'align-items': '交叉軸對齊',
}
const core = new Set([
  'height',
  'gap',
  'row-gap',
  'column-gap',
  'display',
  'position',
  'color',
  'background-color',
  'background-image',
  'border-radius',
  'box-shadow',
  'fill',
  'stroke',
  'stroke-width',
  'opacity',
  'font-size',
  'font-weight',
  'line-height',
  'letter-spacing',
  'font-family',
])
function Properties({
  title,
  entries,
  p,
}: {
  title: 'Layout' | 'Style' | 'Typography'
  entries: Entry[]
  p: InspectPayload
}) {
  const sources = new Map(
    p.tokenUsage
      .filter(
        t => t.source === 'author' && t.tokens.some(token => !/^--(tw|sb|radix|storybook)-/.test(token)),
      )
      .map(t => [t.property, t]),
  )
  // Some typography and radius utilities compile to literals. Keep the
  // winning class distinct from a CSS variable. Never invent a token name.
  const utilities = new Map(
    p.authorCss
      ?.filter(
        d =>
          !d.tokens.length &&
          /^\.(?:rounded|leading|tracking|font|text|bg|border)-[\w-]+$/.test(d.fromSelector),
      )
      .map(d => [d.property, d.fromSelector]),
  )
  const primary: Entry[] = []
  const secondary: Entry[] = []
  for (const entry of entries) {
    const [key, value] = entry
    const nonzeroSpacing = /^(padding|margin)/.test(key) && !/^(0px ?)+$/.test(value)
    if (
      core.has(key) ||
      nonzeroSpacing ||
      sources.has(key) ||
      (!names[key] && /^(grid-template|transform|aspect-ratio)/.test(key))
    )
      primary.push(entry)
    else secondary.push(entry)
  }
  if (!entries.length) return null
  if (!primary.length) primary.push(...secondary.splice(0, 2))
  const rows = (items: Entry[]) => (
    <div className="props">
      {items.map(([k, v]) => {
        const source = sources.get(k)
        const utility = !source && utilities.get(k)
        const color = /^(color|fill|stroke|.*-color)$/.test(k) && CSS.supports('color', v)
        const vertical = /^(vertical|sideways)-/.test(p.computed['writing-mode'] ?? '')
        const label =
          k === 'padding-inline'
            ? vertical
              ? '上下內距'
              : '左右內距'
            : k === 'padding-block'
              ? vertical
                ? '左右內距'
                : '上下內距'
              : k === 'color' && ['svg', 'path'].includes(p.tag)
                ? '目前色彩'
                : (names[k] ?? k)
        return (
          <React.Fragment key={k}>
            <span className="key" title={k}>
              {label}
            </span>
            <div className="val">
              {k === 'font-family' && v.length > 48 ? (
                <details>
                  <summary>
                    <code>{v.split(',')[0]}</code> · 完整字型
                  </summary>
                  <code>{v}</code>
                </details>
              ) : (
                <code title={k + ': ' + v}>
                  {color && <span className="swatch" style={{ backgroundColor: v }} />}
                  {v}
                </code>
              )}
              {source && (
                <span className="token" title={k + ': ' + source.raw}>
                  {tokenLabel(source.raw, source.tokens)}
                </span>
              )}
              {utility && (
                <small className="inherit" title="套用的樣式類別">
                  類別 {utility}
                </small>
              )}
              {source?.inheritedFrom && (
                <small className="inherit" title={'往上 ' + source.inheritedFrom.levels + ' 層'}>
                  繼承自 &lt;{source.inheritedFrom.tag}&gt;
                </small>
              )}
            </div>
          </React.Fragment>
        )
      })}
    </div>
  )
  return (
    <section>
      <div className="head">
        <span>
          <Glyph name={title === 'Layout' ? 'layout' : title === 'Style' ? 'paint' : 'text'} />
          {title}
        </span>
        <Copy label={'Copy ' + title} text={declarations(entries)}>
          複製
        </Copy>
      </div>
      {rows(primary)}
      {secondary.length > 0 && (
        <details className="more">
          <summary>其餘 {secondary.length} 個屬性</summary>
          {rows(secondary)}
        </details>
      )}
    </section>
  )
}

function CodeView({ entries, p }: { entries: Entry[]; p: InspectPayload }) {
  return (
    <section>
      <div className="head">
        <span>
          <Glyph name="code" />
          CSS <span className="unit">{entries.length} 個屬性</span>
        </span>
        <Size p={p} />
      </div>
      <pre>
        <span className="syntax">.element</span>
        {' {\n'}
        {entries.map(([key, value]) => (
          <React.Fragment key={key}>
            {'  '}
            <span className="prop-key">{key}</span>
            {': ' + value + ';\n'}
          </React.Fragment>
        ))}
        {'}'}
      </pre>
      <div className="note">這是目前選取層的計算值。子層需分別複製，字型檔和響應式規則需另外處理。</div>
    </section>
  )
}

type Emit = (name: string, arg?: unknown) => void
const shapes = new Set(['path', 'line', 'polyline', 'polygon', 'circle', 'ellipse', 'rect', 'use'])
type Identity = Pick<Layer, 'component' | 'within' | 'icon'>
const nameOf = (name: string, { icon }: Identity) => (icon ? name + ' · ' + icon.name : name)
// The code may still import an icon by an older name, so list those as well.
const formerly = ({ icon }: Identity) => (icon?.was ? '舊名 ' + icon.was.join('、') : '')
// The public name an engineer would import. A layer inside a component says so
// instead of borrowing that component's name.
const originOf = ({ component, within }: Identity) => component ?? (within && within + ' 內')
function ComponentName({ node }: { node: Identity }) {
  const { component, within } = node
  const origin = originOf(node)
  if (!origin) return null
  return (
    <span
      className="token component"
      data-ds-component={component}
      data-ds-within={component ? undefined : within}
      title={component ? '設計系統元件 ' + component : '位於設計系統元件 ' + within + ' 內'}
    >
      {origin}
    </span>
  )
}

/** Names arrive after the first answer. Until then a missing name says nothing, so explain it, but
 * only when the wait is long enough to notice. The label beside it says what is loading. */
function NamesNote({ names, brief }: { names: NonNullable<LayerContext['names']>; brief?: boolean }) {
  const [waited, setWaited] = React.useState(0)
  React.useEffect(() => {
    if (names !== 'loading') return
    const timers = [400, 10000].map((ms) => window.setTimeout(() => setWaited(ms), ms))
    return () => timers.forEach(clearTimeout)
  }, [names])
  if (names === 'loading' && !waited) return null
  if (brief) return <span className="note">{names === 'failed' ? '讀取失敗' : '正在載入…'}</span>
  const text =
    names === 'failed'
      ? '讀取失敗，請重新開啟 Dev Mode。'
      : waited > 400
        ? '載入較久，可重新整理頁面再試。'
        : '正在載入設計系統元件名稱…'
  return (
    <span className="note" role="status" title={text}>
      {text}
    </span>
  )
}

/** Where the selected layer comes from. Like 子層 and 同層, 元件 is only there when it has something to say. While
 * names load nobody knows yet, so the row waits for them, and goes away once if they name nothing. */
function Origin({ node, icon, names }: { node: Identity; icon: boolean; names?: LayerContext['names'] }) {
  const was = formerly(node)
  const named = originOf(node)
  return (
    <>
      {(named || names) && (
        <div className="fact">
          <span>元件</span>
          <div>{names && !named ? <NamesNote key={names} names={names} /> : <ComponentName node={node} />}</div>
        </div>
      )}
      {icon && (
        <div className="fact">
          <span>圖示來源</span>
          <div>
            {node.icon ? (
              <>
                <span className="token" title={'圖示來自 ' + node.icon.from}>{node.icon.from}</span>
                {was && <span className="note" title={was}>{was}</span>}
              </>
            ) : names ? (
              <NamesNote key={names} names={names} brief />
            ) : (
              '不在 lucide-react 裡'
            )}
          </div>
        </div>
      )}
    </>
  )
}

function LayerNav({
  context,
  pickMode,
  emit,
  pinned,
}: {
  context: LayerContext
  pickMode: PickMode
  emit: Emit
  pinned: boolean
}) {
  const { path, children, peers, page, more, names } = context
  const current = path.at(-1)!
  // An icon is one picture. In a list its lines look alike and explain nothing, so only DOM
  // mode, which shows what the page is made of, lists them.
  const icon = current.tag === 'svg' && children.every((child) => shapes.has(child.tag))
  const parts = !children.length ? peers : icon && pickMode !== 'dom' ? [] : children
  const relation = children.length ? '子層' : '同層'
  const parent = path.at(-2)
  const [expanded, setExpanded] = React.useState(false)
  const heading = React.useRef<HTMLElement>(null)
  const trail = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    if (expanded && trail.current) trail.current.scrollTop = trail.current.scrollHeight
  }, [expanded])
  // Names that arrive later may wrap a row. A list opened before them scrolls instead of growing, so nothing below
  // moves. Each row keeps its own height, or the lines of a wrapped one would run into the next.
  React.useLayoutEffect(() => {
    const list = trail.current
    if (!expanded || names !== 'loading' || !list || list.scrollHeight > list.clientHeight + 1) return
    list.style.maxHeight = list.getBoundingClientRect().height + 'px'
    list.style.gridAutoRows = 'max-content'
  }, [expanded, names])
  const focusAfter = React.useRef(false)
  const send = (command: LayerCommand) => emit(EVENTS.LAYER, command)
  const owner = current.key
  React.useLayoutEffect(() => {
    if (focusAfter.current) heading.current?.focus()
    focusAfter.current = false
    setExpanded(false)
  }, [owner])
  React.useEffect(
    () => () => {
      emit(EVENTS.LAYER, { owner, action: 'preview', key: null })
    },
    [owner, emit],
  )
  const item = (node: Layer, label: string, body: React.ReactNode) => {
    const preview = (key: number | null) => send({ owner, action: 'preview', key })
    const name = [nameOf(node.name, node) + ' <' + node.tag + '>', originOf(node), node.icon?.from, formerly(node), node.box ? size(node.box) + ' px' : '無獨立外框']
      .filter(Boolean).join(' · ')
    return (
      <button
        type="button"
        key={node.key}
        aria-label={label + ' ' + name}
        title={name}
        onMouseEnter={() => preview(node.key)}
        onMouseLeave={() => preview(null)}
        onFocus={() => preview(node.key)}
        onBlur={() => preview(null)}
        onClick={() => {
          focusAfter.current = true
          send({ owner, action: 'select', key: node.key })
        }}
      >
        {body}
      </button>
    )
  }
  const display = (node: Layer) => nameOf(pickMode === 'dom' ? '<' + node.tag + '>' : node.name, node)
  const row = (node: Layer, note: string) => (
    <>
      <Glyph name={symbolFor(node.tag)} />
      <span className="name">{nameOf(node.name, node)}</span> <code>&lt;{node.tag}&gt;</code>
      <ComponentName node={node} />
      <small>{note}</small>
    </>
  )
  return (
    <nav
      aria-label="圖層"
      className="layers"
      onKeyDown={e => {
        // Focus moves to the layer name after a panel selection. Continue
        // walking the same DOM, including nodes beyond this page of children.
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
        if (pinned && !expanded && /^Arrow(Up|Down|Left|Right)$/.test(e.key)) {
          e.preventDefault()
          e.stopPropagation()
          focusAfter.current = true
          send({ owner, action: 'navigate', key: e.key })
          return
        }
        if (e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        if (expanded) {
          setExpanded(false)
          heading.current?.focus()
        } else if (pinned) {
          focusAfter.current = true
          send({ owner, action: 'back' })
        }
      }}
    >
      <div className="title-block">
        <div className="path">
          <Glyph name={symbolFor(current.tag)} size={17} />
          <strong
            ref={heading}
            tabIndex={-1}
            title={[nameOf(current.name, current) + ' <' + current.tag + '>', formerly(current)].filter(Boolean).join(' · ')}
          >
            {display(current)}
          </strong>
          {parent && <span className="push" />}
          {parent &&
            item(
              parent,
              '選取父層',
              <>
                <Glyph name="up" size={13} />
                父層
              </>,
            )}
          {parent && (
            <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              階層 <Glyph name="down" size={12} />
            </button>
          )}
        </div>
        {expanded && (
          <div ref={trail} className="trail" aria-label="圖層路徑">
            {path.slice(0, -1).map((node, index) =>
              item(node, '選取祖先 ' + (index + 1), row(node, node.box ? size(node.box) : '無外框')),
            )}
            <div aria-current="true">{row(current, '目前選取')}</div>
          </div>
        )}
      </div>
      <Origin node={current} icon={icon && (!!current.icon || current.name.startsWith('圖示'))} names={names} />
      {!!parts.length && (
        <div className="fact parts">
          <div className="label">
            <span>{relation}</span>
            {(page > 0 || more) && (
              <div className="pager">
                <button
                  disabled={!page}
                  aria-label="上一頁子層"
                  onClick={() => send({ owner, action: 'page', page: page - 1 })}
                >
                  ‹
                </button>
                <span>{page + 1}</span>
                <button
                  disabled={!more}
                  aria-label="下一頁子層"
                  onClick={() => send({ owner, action: 'page', page: page + 1 })}
                >
                  ›
                </button>
              </div>
            )}
          </div>
          <div className="part-list">
            {parts.map((node, i) =>
              item(
                node,
                '選取' + relation + ' ' + (page * LAYER_PAGE_SIZE + i + 1),
                <>
                  <Glyph name={symbolFor(node.tag)} />
                  <span>{display(node)}</span>
                  {node.component && <ComponentName node={node} />}
                  <small>{node.box ? size(node.box) : '無外框'}</small>
                </>,
              ),
            )}
          </div>
        </div>
      )}
    </nav>
  )
}

function PrototypeTools({ p, emit }: { p: InspectPayload; emit: Emit }) {
  const owner = p.layers?.path.at(-1)?.key
  if (owner === undefined || !p.liveState) return null
  const message = {
    idle: '查看原始樣式、模擬滑鼠操作',
    loading: '正在開啟原型…',
    changed: '原型裡找不到相符的元件。上方仍顯示畫布規格，按標題後方的外開按鈕可另開原型。',
    unavailable: '暫時無法開啟原型。上方仍顯示畫布規格，稍後可再試。',
  }[p.liveState]
  return (
    <section className="extras">
      <div className="row">
        <button
          type="button"
          title="在原型中查看原始 CSS、標示使用相同 Token 的元件，或模擬滑鼠操作"
          disabled={p.liveState === 'loading'}
          onClick={() => emit(EVENTS.REQUEST_LIVE, owner)}
        >
          檢查原型
        </button>
        <span className="note" role="status">
          {message}
        </span>
      </div>
    </section>
  )
}

function Diagnostics({ p, emit }: { p: InspectPayload; emit: (name: string, arg?: unknown) => void }) {
  const [name, setName] = React.useState('')
  const author = p.authorCss ?? []
  const drifts = p.drift ?? []
  return (
    <section className="extras">
      <details>
        <summary>原始 CSS · {author.length} 個屬性</summary>
        <div className="note">
          符合條件的可讀規則，每個屬性顯示一筆。來源可能受層疊與繼承影響。箭頭右方為目前實際值。
        </div>
        <div className="row">
          <Copy label="Copy author CSS" text={declarations(author.map(d => [d.property, d.rawValue]))}>
            複製原始宣告
          </Copy>
          <code>
            {p.tag}
            {p.id && '#' + p.id} {p.className}
          </code>
        </div>
        <div className="rules">
          {author.map(d => (
            <div key={d.property}>
              <code>
                {d.property}: {d.rawValue}
              </code>
              {d.rawValue !== d.resolved && <strong> → {d.resolved}</strong>}
              <small>{d.fromSelector}</small>
            </div>
          ))}
        </div>
      </details>
      <details>
        <summary>Token 診斷 · 同值候選 {drifts.length}</summary>
        <p className="note">
          同值只供核對。標示功能優先檢查選取層及其父層，最多搜尋畫布上 500 個元素的直接引用。
        </p>
        <form
          className="row"
          onSubmit={e => {
            e.preventDefault()
            if (name.trim()) emit(EVENTS.HOTMAP_HIGHLIGHT, name.trim())
          }}
        >
          <input
            aria-label="Token name"
            placeholder="--primary"
            value={name}
            onChange={e => setName(e.target.value)}
          />
          <button type="submit">標示</button>
          <button type="button" onClick={() => emit(EVENTS.HOTMAP_CLEAR)}>
            清除
          </button>
        </form>
        {drifts.map(d => (
          <p key={d.property}>
            <code>
              {d.property}: {d.rawValue}
            </code>
            　{d.matchedTokens.join(' / ')}
          </p>
        ))}
      </details>
      <details>
        <summary>操作說明</summary>
        <div className="help">
          <div>點一下釘選元件，雙擊深入。滑過其他圖層可預覽或量距。</div>
          <div>點左上角的檢視模式可解除釘選，或模擬 hover、focus 和 active 狀態。</div>
          <div>
            <kbd>⌘</kbd> 或 <kbd>Ctrl</kbd> 點選，可直接選取 DOM 元素。
          </div>
          <div>
            <kbd>↑ ↓</kbd> 父子層　<kbd>← →</kbd> 同層　<kbd>Esc</kbd> 返回
          </div>
          <div>
            <kbd>H</kbd> 顯示標籤　<kbd>Alt + I</kbd> 切換檢視
          </div>
        </div>
      </details>
    </section>
  )
}

function ModeMenu({ mode, emit, p }: { mode: DevmodeMode; emit: Emit; p: InspectPayload | null }) {
  const ref = React.useRef<HTMLDetailsElement>(null)
  const force = p?.forceState ?? 'none'
  function choose(channel: string, value: string) {
    const el = ref.current
    if (el) {
      el.open = false
      el.querySelector('summary')?.focus()
    }
    emit(channel, value)
  }
  const text =
    force !== 'none' ? ':' + force : mode === 'pin' ? '已釘選' : mode === 'live' ? '跟隨' : '已關閉'
  return (
    <details
      className="mode-menu"
      ref={ref}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
      }}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          e.currentTarget.open = false
          e.currentTarget.querySelector('summary')?.focus()
        }
      }}
    >
      <summary title="檢視模式與狀態模擬" aria-label={'檢視模式與狀態模擬，' + text}>
        <Glyph name={mode === 'pin' ? 'pin' : 'cursor'} />
        <span className="mode-label">{text}</span>
        <Glyph name="down" size={11} />
      </summary>
      <div className="mode-options">
        <small>檢視模式</small>
        <div className="segment" role="group" aria-label="Inspect mode">
          {(['off', 'live', 'pin'] as const).map(m => (
            <button
              key={m}
              disabled={m === 'pin' && !p}
              aria-pressed={mode === m}
              onClick={() => choose(EVENTS.TOGGLE, m)}
            >
              {{ off: '關閉', live: '跟隨', pin: '釘選' }[m]}
            </button>
          ))}
        </div>
        {mode === 'pin' && p && !p.recorded && (
          <>
            <small>模擬狀態</small>
            <div className="segment" role="group" aria-label="Force pseudo-class state">
              {(['none', 'hover', 'focus', 'active'] as const).map(s => (
                <button key={s} aria-pressed={s === force} onClick={() => choose(EVENTS.FORCE_STATE, s)}>
                  {s === 'none' ? '預設' : ':' + s}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </details>
  )
}

export const DsDevmodePanel: React.FC<{ active: boolean; session: InspectionState }> = ({
  active,
  session,
}) => {
  const {
    payload: p,
    mode,
    pickMode,
    status,
    selection: revision,
  } = React.useSyncExternalStore(session.subscribe, session.read)
  // Filling an empty panel, the name answers the click and the rest follows in
  // the next frame. Deferring only "is there a payload" keeps every
  // later payload, such as a hover, down to a single render.
  const filled = React.useDeferredValue(!!p)
  const { emit } = session
  const [view, setView] = React.useState('List')
  const theme = useTheme()
  const root = React.useRef<HTMLDivElement>(null)
  const selection = p?.layers?.path.at(-1)?.key
  const wasRecorded = React.useRef(false)
  React.useLayoutEffect(() => {
    // Keep the reader's place when the same selection gains live controls.
    const handover = wasRecorded.current && selection !== undefined && !p?.recorded
    if (root.current && mode === 'pin' && !handover) root.current.scrollTop = 0
    wasRecorded.current = !!p?.recorded
  }, [mode, selection, revision, active, p?.recorded])
  if (!active) return null
  const entries = Object.entries(p?.computed ?? {}).sort(([a], [b]) => rank(a) - rank(b))
  const typography = (key: string) =>
    /^(font-|line-height|letter-spacing|word-|white-space|text-|overflow-wrap)/.test(key)
  const styles = entries.filter(([key]) => !isLayoutProperty(key))
  return (
    <div ref={root} className="ds-devmode-root" data-dark={theme.base === 'dark'}>
      <style>{css}</style>
      <div className="bar">
        <ModeMenu p={p} mode={mode} emit={emit} />
        {mode !== 'off' && (
          <div className="segment" role="group" aria-label="畫布選取方式">
            {(['component', 'dom'] as const).map(m => (
              <button
                key={m}
                aria-pressed={pickMode === m}
                title={m === 'dom' ? '直接選取游標命中的元素' : '優先選最近的元件，雙擊深入'}
                onClick={() => emit(EVENTS.PICK_MODE, m)}
              >
                {m === 'dom' ? 'DOM' : '元件'}
              </button>
            ))}
          </div>
        )}
        {p && (
          <>
            <div className="segment push" role="group" aria-label="View">
              {['List', 'Code'].map(v => (
                <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
                  {v}
                </button>
              ))}
            </div>
            <Copy primary label="Copy all CSS" text={rule(entries)}>
              CSS
            </Copy>
          </>
        )}
      </div>
      {p?.recorded && !p.layers && (
        <div className="layers">
          <div className="title-block">
            <div className="path">
              <Glyph name={symbolFor(p.tag)} size={17} />
              <strong>{nameOf(pickMode === 'dom' ? '<' + p.tag + '>' : p.recorded, p)}</strong>
            </div>
          </div>
          <Origin node={p} icon={!!p.icon} />
        </div>
      )}
      {p?.layers && <LayerNav context={p.layers} pickMode={pickMode} emit={emit} pinned={mode === 'pin'} />}
      {status ? (
        <section className="empty" role="status">
          <strong>{status}</strong>
        </section>
      ) : !p ? (
        <section className="empty">
          <Glyph name="cursor" size={40} />
          <div>
            <strong>{mode === 'off' ? '開始檢視元件' : '在畫布選取一個元件'}</strong>
            <div className="note">
              {mode === 'off' ? (
                <>
                  按 <kbd>Alt + I</kbd> 或點選{' '}
                  <button onClick={() => emit(EVENTS.TOGGLE, 'live')}>開啟檢視</button>
                </>
              ) : (
                '點一下釘選，雙擊查看內層。移到其他元件即可量距。'
              )}
            </div>
          </div>
        </section>
      ) : !filled ? null : (
        <>
          <Notes p={p} emit={emit} />
          {(mode === 'pin' || p.recorded || p.siblingDistance) && <Spacing p={p} />}
          {view === 'List' ? (
            <div className="grid">
              <BoxModel p={p} />
              <Properties title="Layout" entries={entries.filter(([key]) => isLayoutProperty(key))} p={p} />
              <div className="appearance">
                <Properties title="Style" entries={styles.filter(([key]) => !typography(key))} p={p} />
                <Properties title="Typography" entries={styles.filter(([key]) => typography(key))} p={p} />
              </div>
            </div>
          ) : (
            <CodeView entries={entries} p={p} />
          )}
          {p.recorded ? <PrototypeTools p={p} emit={emit} /> : <Diagnostics p={p} emit={emit} />}
        </>
      )}
    </div>
  )
}
