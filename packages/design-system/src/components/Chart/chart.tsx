import * as React from 'react'
import * as RechartsPrimitive from 'recharts'
import { cn } from '@/lib/utils'
import { CATEGORICAL_HUES } from '@/design-system/tokens/categorical-color'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'

/**
 * Chart — shadcn-style wrapper over Recharts + 本 DS token(來源:https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/chart.tsx#L366-L373)
 *
 * 結構對齊 shadcn chart(ChartContainer / ChartTooltipContent / ChartLegendContent),
 * 但所有視覺(tooltip / legend / grid / axis)改用本 DS token。
 *
 * ── Color mapping ──
 * ChartConfig.{key}.color 接受 2 種形式:
 *   1. CSS var 字串('var(--chart-1)' 等)
 *   2. 任何合法 CSS color
 * 預設建議使用 --chart-1..5(本 DS 提供的 5 色類別 token)
 *
 * ── 視覺 token ──
 * Tooltip: bg-surface-raised / border-border / shadow-[var(--elevation-200)] / rounded-md(+ 記號 lifted-item:不是浮層外殼,radius.spec.md「四檔」的「其餘」)
 * Legend text: text-fg-secondary / text-caption
 * Grid: 「stroke-divider」
 * Axis tick: text-fg-muted / text-caption
 * 滑過指示(Recharts tooltip cursor):長條圖的帶 「fill-neutral-hover」 / 折線等的直線 「stroke-border」
 */

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode
    icon?: React.ComponentType
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<'light' | 'dark', string> }
  )
}

/** `axes`:圖上寫了哪幾種有欄位的軸(`readAxes`),提示標題用 */
type ChartContextProps = { config: ChartConfig; axes: string }

const ChartContext = React.createContext<ChartContextProps | null>(null)

function useChart() {
  const ctx = React.useContext(ChartContext)
  if (!ctx) throw new Error('useChart 必須在 <ChartContainer> 內使用')
  return ctx
}

// ── 系列名撞原料色(2026-11-15,稽核 P19 與反查更正)──────────────────────────
// ChartStyle 在容器上注入 `--color-<key>`(shadcn 慣例:ChartStyle 逐鍵寫 `--color-${key}: ${color};`,
// https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/chart.tsx ;
// 保留不改 —— 產品寫 var(--color-desktop)),原料色也叫 `--color-*`。
// 真的會出事的只有兩種:系列名是原料色名(圖表裡直接讀原料色的分類色被換掉),或是 white / black(帶 data-theme 的
// 子元素重算語意色時讀到被換掉的值)。兩種都是「系列名 = 原料色名」,在開發期警告,不改任何行為(chart.spec.md「邊界案例」)。
// 原料色名的色相清單消費 CATEGORICAL_HUES(加上 neutral 與 white / black),不另寫一份。
const RAW_COLOR_KEY = new RegExp(`^(?:white|black|(?:neutral|${CATEGORICAL_HUES.join('|')})-\\d+(?:-opaque)?)$`)

// ── 提示標題的軸(chart.spec.md「提示標題」)─────────────────────────────
// 圖上沒有軸時 Recharts 照樣給一個 label:第幾筆(0、1、2…)。從 label 或資料都分不出來(資料裡的編號可能剛好也是 0、1、2),
// 所以看圖上到底有沒有那條軸。隱藏的軸也算:它有欄位,只是不畫。
// 認 Recharts 元件的 displayName、不引用元件本身:引用了,沒用到軸的產品也會把四種軸打包進去(+19 kB)。
const AXES = { xAxis: 'XAxis', yAxis: 'YAxis', angleAxis: 'PolarAngleAxis', radiusAxis: 'PolarRadiusAxis' }
const TOOLTIP_AXIS: Record<string, keyof typeof AXES> = { horizontal: 'xAxis', vertical: 'yAxis', centric: 'angleAxis', radial: 'radiusAxis' }

/** 圖的子元素(含 Fragment)裡寫了哪幾種軸:值能直接當標題的記名字;沒帶 `dataKey`、或軸上的字是自己畫的(`tickFormatter`、自訂 `tick`:原始值不是給人看的)的前面加 `-`(`'-yAxis xAxis'`)。包在產品自己元件裡的看不到,由畫出來的刻度補(`useIsAxisValue`) */
function readAxes(chart: React.ReactNode): string {
  const found = new Set<string>()
  const walk = (nodes: React.ReactNode) => React.Children.forEach(nodes, (node) => {
    if (!React.isValidElement<{ children?: React.ReactNode; dataKey?: unknown; tickFormatter?: unknown; tick?: unknown }>(node)) return
    if (node.type === React.Fragment) walk(node.props.children)
    if (typeof node.type === 'string') return
    const { displayName } = node.type as { displayName?: string }
    for (const [name, type] of Object.entries(AXES)) if (displayName === type) found.add(node.props.dataKey == null || node.props.tickFormatter || typeof node.props.tick === 'function' || React.isValidElement(node.props.tick) ? `-${name}` : name)
  })
  if (React.isValidElement<{ children?: React.ReactNode }>(chart)) walk(chart.props.children)
  return [...found].sort().join(' ')
}

/** 數字的 label 是不是軸上的值(年份、時數,含 0):直向圖看 X 軸、橫條圖看 Y 軸、雷達看角度軸 */
function useIsAxisValue(axes: string, label: unknown, payload: RechartsTooltipPayloadItem[] | undefined): boolean {
  const layout = RechartsPrimitive.useChartLayout()
  const xTicks = RechartsPrimitive.useXAxisTicks()
  const yTicks = RechartsPrimitive.useYAxisTicks()
  if (typeof label !== 'number') return false
  const axis = TOOLTIP_AXIS[layout ?? 'horizontal']
  const written = axes.split(' ')
  if (written.includes(axis)) return true
  if (written.includes(`-${axis}`)) return false
  // 軸包在產品自己的元件裡:有畫出刻度,而且那一筆資料真的有這個值。看不到它有沒有 tickFormatter,所以時間戳記(毫秒)不當標題
  const ticks = axis === 'xAxis' ? xTicks : axis === 'yAxis' ? yTicks : undefined
  return !!ticks?.length && Math.abs(label) < 1e11 &&
    Object.entries(payload?.[0]?.payload ?? {}).some(([field, v]) => v === label && !payload?.some((p) => p.dataKey === field))
}

// ── ChartContainer ─────────────────────────────────────────────────────────

// 直接包一層 <AspectRatio ratio={n}> 時填滿那個比例框:它的內層是絕對定位的滿版盒,不會自己壓過預設的 16:9。
// 只認「唯一的直接子層」:旁邊還有標題或註解時,填滿會把整張圖擠出框外,維持 16:9。
const FILL_RATIO_BOX =
  '[:where([data-radix-aspect-ratio-wrapper]>*)>&:where(:only-child)]:aspect-auto [:where([data-radix-aspect-ratio-wrapper]>*)>&:where(:only-child)]:h-full'

/**
 * 產品自己給了高度或比例(`h-*` / `size-*` / `aspect-*` / 「[height:…]」 / 「[aspect-ratio:…]」,或 `style`)就照產品的,不填滿。
 * 不能只靠權重:只給比例(「aspect-[2/1]」)時沒有任何 class 會蓋掉填滿的高度。`h-full` 就是要填滿,照填。
 * 前綴什麼寫法都算(`md:`、`@xs:`、`min-[300px]:`、`[@media(…)]:`),只有給裡面元素的不算(「*:h-4」、「[&_svg]:h-4」)
 */
const IN_BRACKETS = String.raw`(?:[^\s[\]]|\[[^\s[\]]*\])*`
const FOR_INNER = String.raw`\*|\[${IN_BRACKETS}&${IN_BRACKETS}[_>~+]`
const OWN_HEIGHT = new RegExp(
  String.raw`(?:^|\s)(?:(?!${FOR_INNER})(?:[^\s:[\]]|\[${IN_BRACKETS}\])+:)*!?(?:(?:h|size)-(?!full!?(?:\s|$))|aspect-|\[(?:height|aspect-ratio):)`,
)

interface ChartContainerProps extends React.ComponentProps<'div'> {
  config: ChartConfig
  children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>['children']
}

/**
 * 圓餅 / 環圈的那一層不進 Tab 路:Recharts 的 `Pie` 預設 `rootTabIndex: 0`,但它沒有任何按鍵處理(3.8.1 `polar/Pie.js`),
 * 停在上面什麼都做不了;能用方向鍵看資料點的是外層圖表(`accessibilityLayer`)。不可操作的東西不該是停點(focus-canonical「問題一」)。
 * `rootTabIndex` 住在使用者自己寫的 `<Pie>` 上、圖表外框管不到,所以畫好之後改屬性(圖表晚一拍才畫、換資料會重畫 → 用觀察器)。
 */
function usePieOutOfTabOrder(ref: React.RefObject<HTMLDivElement | null>) {
  React.useEffect(() => {
    const host = ref.current
    if (!host) return
    const sync = () => {
      for (const pie of host.querySelectorAll('.recharts-pie[tabindex="0"]')) pie.setAttribute('tabindex', '-1')
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(host, { childList: true, subtree: true, attributeFilter: ['tabindex'] })
    return () => observer.disconnect()
  }, [ref])
}

const ChartContainer = React.forwardRef<HTMLDivElement, ChartContainerProps>(
  ({ id, className, children, config, ...props }, ref) => {
    const uniqueId = React.useId()
    const innerRef = React.useRef<HTMLDivElement | null>(null)
    const setRef = useComposedRefs<HTMLDivElement>(innerRef, ref)
    usePieOutOfTabOrder(innerRef)
    const ownHeight = OWN_HEIGHT.test(className ?? '') || props.style?.height != null || props.style?.aspectRatio != null
    const chartId = `chart-${id || uniqueId.replace(/:/g, '')}`
    // Memoize provider value(2026-04-22 D3 perf audit):避免 render 重建 wrapper object
    const axes = readAxes(children)
    const ctxValue = React.useMemo(() => ({ config, axes }), [config, axes])
    // 開發期:系列名撞原料色名就警告(見上方 RAW_COLOR_KEY;只印訊息,不改行為)
    React.useEffect(() => {
      if (process.env.NODE_ENV === 'production') return
      const hits = Object.keys(config).filter((key) => RAW_COLOR_KEY.test(key))
      if (hits.length) {
        dsDevWarn(
          'chart/series-name-collides-raw-color',
          `[Chart] 系列名 ${hits.map((k) => `「${k}」`).join('、')} 跟原料色同名:圖表容器會把 --color-${hits[0]} 換成系列色,` +
            '圖表裡直接讀原料色的東西(分類色)與帶 data-theme 的子元素重算的語意色會跟著變。請換一個系列名(chart.spec.md「邊界案例」)。',
        )
      }
    }, [config])

    return (
      <ChartContext.Provider value={ctxValue}>
        <div
          ref={setRef}
          // 2026-07-14 audit Dim 9(passthrough 完整度):id 原被 destructure 只拿去組 data-chart,
          // native id attr 靜默吞掉 —— consumer 傳 id 期待 DOM id(anchor / aria 參照)必須落地。
          id={id}
          data-chart={chartId}
          className={cn(
            // 整體視覺套用本 DS typography + token
            // 預設 aspect-video(16:9)— Recharts ResponsiveContainer 需 parent 有高度。
            // Consumer 若需其他比例:用 className 換掉,或直接包一層 <AspectRatio>(FILL_RATIO_BOX)。
            'flex aspect-video justify-center text-caption',
            !ownHeight && FILL_RATIO_BOX,
            // recharts 內部預設樣式覆寫:grid / axis / tooltip 陰影等
            "[&_.recharts-cartesian-grid_line]:stroke-divider",
            "[&_.recharts-cartesian-axis-tick_text]:fill-fg-muted",
            "[&_.recharts-polar-grid_[stroke='#ccc']]:stroke-divider",
            "[&_.recharts-reference-line_[stroke='#ccc']]:stroke-divider",
            "[&_.recharts-dot[stroke='#fff']]:stroke-transparent",
            // 滑過指示(Recharts 叫 tooltip cursor):Recharts 3.8.1 把它寫死成 #ccc —— 長條圖的帶是
            // fill '#ccc'(getCursorRectangle.ts:22),折線 / 面積 / 散佈 / 雷達的線是 stroke '#ccc'(Cursor.tsx:107)。
            // 深色主題下是一條亮灰直條,不是 DS 的顏色。只換 Recharts 的預設值(看屬性值),consumer 自己傳的 cursor 樣式不蓋。
            // 帶 = 資料表格列的滑過色 --neutral-hover(半透明,疊在圖表所在的底上,兩個主題方向都對);
            // 線 = --border,比網格線 --divider 高一階,才看得出「這條是滑過指示、不是網格」。
            // 為什麼可以有這條帶 → hit-area-canonical.md「滑過原則」三-2 例外清單②;顏色與實測 → chart.spec.md「滑過指示」。
            "[&_.recharts-tooltip-cursor[fill='#ccc']]:fill-neutral-hover",
            "[&_.recharts-tooltip-cursor[stroke='#ccc']]:stroke-border",
            // @focus-suppress N — 不適用(不可操作 → 問題一);承擔者:SVG 內層 group,不是 tab stop(tab stop 是 .recharts-surface)
            "[&_.recharts-layer]:outline-none",
            "[&_.recharts-sector[stroke='#fff']]:stroke-transparent",
            // @focus-suppress N — 不適用(不可操作 → 問題一);承擔者:同上,SVG 扇形不是 tab stop
            "[&_.recharts-sector]:outline-none",
            // 2026-09-07 刪:recharts 3.x 的 accessibilityLayer 預設為 true,
        // RootSurface.js:54 `tabIndex = hasAccessibilityLayer ? 0 : undefined`、:59 `role = 'application'`
        // → surface 可 Tab、可用方向鍵瀏覽資料點 = 可操作,依 focus-canonical 必須有可見焦點指示。
        // 原本這行把全域 base.css `:focus-visible` 的焦點框關掉 = WCAG 2.4.7 違規。
        // 保留上一行的 .recharts-sector(扇形不可聚焦,那行是防禦性的)。
            className,
          )}
          {...props}
        >
          <ChartStyle id={chartId} config={config} />
          <RechartsPrimitive.ResponsiveContainer>
            {children}
          </RechartsPrimitive.ResponsiveContainer>
        </div>
      </ChartContext.Provider>
    )
  },
)
ChartContainer.displayName = 'ChartContainer'

// ── ChartStyle ──────────────────────────────────────────────────────────────
// 將 config 內每個 key 的 color 注入 scoped CSS variable(`--color-{key}`),
// 供 Recharts `fill={`var(--color-${key})`}` 直接消費。

const THEMES = { light: '', dark: '[data-theme=dark] ' } as const

function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  const entries = Object.entries(config).filter(([, v]) => 'color' in v || 'theme' in v)
  if (entries.length === 0) return null

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: Object.entries(THEMES)
          .map(([theme, prefix]) => {
            const vars = entries
              .map(([key, item]) => {
                const color =
                  'theme' in item ? item.theme?.[theme as keyof typeof item.theme] : item.color
                return color ? `  --color-${key}: ${color};` : null
              })
              .filter(Boolean)
              .join('\n')
            return `${prefix}[data-chart=${id}] {\n${vars}\n}`
          })
          .join('\n'),
      }}
    />
  )
}

// ── ChartTooltip / ChartTooltipContent ─────────────────────────────────────

const ChartTooltip = RechartsPrimitive.Tooltip

type RechartsTooltipPayloadItem = {
  value?: string | number
  name?: string | number
  dataKey?: string | number
  color?: string
  payload?: unknown
  [key: string]: unknown
}

interface ChartTooltipContentProps extends Omit<React.ComponentProps<'div'>, 'color'> {
  active?: boolean
  payload?: RechartsTooltipPayloadItem[]
  label?: unknown
  labelFormatter?: (value: unknown, payload: RechartsTooltipPayloadItem[]) => React.ReactNode
  labelClassName?: string
  formatter?: (
    value: unknown,
    name: unknown,
    item: RechartsTooltipPayloadItem,
    index: number,
    payload: unknown,
  ) => React.ReactNode
  color?: string
  hideLabel?: boolean
  hideIndicator?: boolean
  indicator?: 'line' | 'dot' | 'dashed'
  nameKey?: string
  labelKey?: string
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const ChartTooltipContent = React.forwardRef<HTMLDivElement, ChartTooltipContentProps>(
  (
    {
      active,
      payload,
      className,
      indicator = 'dot',
      hideLabel = false,
      hideIndicator = false,
      label,
      labelFormatter,
      labelClassName,
      formatter,
      color,
      nameKey,
      labelKey,
    },
    ref,
  ) => {
    const { config, axes } = useChart()
    const isAxisValue = useIsAxisValue(axes, label, payload)

    const tooltipLabel = React.useMemo(() => {
      if (hideLabel || !payload?.length) return null
      const [item] = payload
      const key = `${labelKey || item.dataKey || item.name || 'value'}`
      const itemConfig = getPayloadConfig(config, item, key)
      const value =
        !labelKey && (typeof label === 'string' || isAxisValue)
          ? config[String(label)]?.label || (label as string | number)
          : itemConfig?.label
      if (labelFormatter) return <div className={cn('font-medium', labelClassName)}>{labelFormatter(value, payload)}</div>
      if (value == null || value === false || value === '') return null
      return <div className={cn('font-medium', labelClassName)}>{value}</div>
    }, [label, labelFormatter, payload, hideLabel, labelClassName, config, labelKey, isAxisValue])

    if (!active || !payload?.length) return null

    const nestLabel = payload.length === 1 && indicator !== 'dot'

    return (
      <div
        ref={ref}
        // 2026-05-31 #5:自訂 tooltip 補 role=status + aria-live,保留 Recharts 原生 SR 朗讀(spec L146 宣稱鍵盤可達+讀屏)
        role="status"
        aria-live="polite"
        // lifted-item = 記號、沒有樣式:帶浮層陰影、但不是浮層外殼(跟著指標的單一元素),圓角照「其餘」4px(radius.spec.md「機器判定」欄的意思)
        className={cn(
          'lifted-item grid min-w-32 items-start gap-1.5 rounded-md border border-border bg-surface-raised px-2.5 py-1.5 text-caption shadow-[var(--elevation-200)]',
          className,
        )}
      >
        {!nestLabel ? tooltipLabel : null}
        <div className="grid gap-1.5">
          {payload.map((item, index) => {
            const key = `${nameKey || item.name || item.dataKey || 'value'}`
            const itemConfig = getPayloadConfig(config, item, key)
            const indicatorColor = color || (item.payload as { fill?: string })?.fill || item.color

            return (
              <div
                key={item.dataKey || index}
                className={cn(
                  'flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-fg-muted',
                  indicator === 'dot' && 'items-center',
                )}
              >
                {formatter && item?.value !== undefined && item.name ? (
                  formatter(item.value, item.name, item, index, item.payload)
                ) : (
                  <>
                    {itemConfig?.icon ? (
                      <itemConfig.icon />
                    ) : (
                      !hideIndicator && (
                        <div
                          className={cn('shrink-0 rounded-sm border-(--color-border) bg-(--color-bg)', {
                            'h-2.5 w-2.5': indicator === 'dot',
                            'w-1': indicator === 'line',
                            'w-0 border-[1.5px] border-dashed bg-transparent': indicator === 'dashed',
                            'my-0.5': nestLabel && indicator === 'dashed',
                          })}
                          style={
                            {
                              '--color-bg': indicatorColor,
                              '--color-border': indicatorColor,
                            } as React.CSSProperties
                          }
                        />
                      )
                    )}
                    <div
                      className={cn(
                        'flex flex-1 justify-between leading-none',
                        nestLabel ? 'items-end' : 'items-center',
                      )}
                    >
                      <div className="grid gap-1.5">
                        {nestLabel ? tooltipLabel : null}
                        <span className="text-fg-secondary">{itemConfig?.label || item.name}</span>
                      </div>
                      {/* 2026-07-04 修:falsy check 會讓合法資料值 0 不渲染(shadcn 上游同病)→ null check(來源:https://github.com/shadcn-ui/ui/blob/6f31c22f1147ae1c48d7b2b78e8ded6b68cff2ff/apps/v4/registry/new-york-v4/ui/chart.tsx#L237) */}
                      {item.value != null && (
                        <span className="text-foreground font-mono font-medium tabular-nums">
                          {item.value.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  },
)
ChartTooltipContent.displayName = 'ChartTooltipContent'

// ── ChartLegend / ChartLegendContent ───────────────────────────────────────

const ChartLegend = RechartsPrimitive.Legend

type RechartsLegendPayloadItem = {
  value?: unknown
  dataKey?: string | number
  color?: string
  payload?: unknown
  [key: string]: unknown
}

interface ChartLegendContentProps extends React.ComponentProps<'div'> {
  payload?: RechartsLegendPayloadItem[]
  verticalAlign?: 'top' | 'middle' | 'bottom'
  hideIcon?: boolean
  nameKey?: string
}

const ChartLegendContent = React.forwardRef<HTMLDivElement, ChartLegendContentProps>(
  ({ className, hideIcon = false, payload, verticalAlign = 'bottom', nameKey }, ref) => {
    const { config } = useChart()
    if (!payload?.length) return null

    return (
      <div
        ref={ref}
        className={cn(
          'flex items-center justify-center gap-4',
          verticalAlign === 'top' ? 'pb-3' : 'pt-3',
          className,
        )}
      >
        {payload.map((item) => {
          const key = `${nameKey || item.dataKey || 'value'}`
          const itemConfig = getPayloadConfig(config, item, key)
          return (
            <div
              key={String(item.value)}
              className="flex items-center gap-1.5 text-fg-secondary [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-fg-muted"
            >
              {itemConfig?.icon && !hideIcon ? (
                <itemConfig.icon />
              ) : (
                <div className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />
              )}
              {itemConfig?.label}
            </div>
          )
        })}
      </div>
    )
  },
)
ChartLegendContent.displayName = 'ChartLegendContent'

// ── helpers ────────────────────────────────────────────────────────────────

function getPayloadConfig(
  config: ChartConfig,
  payload: unknown,
  key: string,
) {
  if (typeof payload !== 'object' || payload === null) return undefined
  const payloadPayload =
    'payload' in payload && typeof payload.payload === 'object' && payload.payload !== null
      ? payload.payload
      : undefined
  let configLabelKey: string = key
  if (key in (payload as Record<string, unknown>) && typeof (payload as Record<string, unknown>)[key] === 'string') {
    configLabelKey = (payload as Record<string, string>)[key]
  } else if (payloadPayload && key in payloadPayload && typeof (payloadPayload as Record<string, unknown>)[key] === 'string') {
    configLabelKey = (payloadPayload as Record<string, string>)[key]
  }
  return configLabelKey in config ? config[configLabelKey] : config[key]
}

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const chartMeta = {
  component: 'Chart',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  states: ['default'],
  tokens: {
    bg: ['bg-surface-raised', 'bg-transparent'],
    fg: ['text-fg-muted', 'text-fg-secondary', 'text-foreground'],
    ring: [],
  },
} as const

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
}
