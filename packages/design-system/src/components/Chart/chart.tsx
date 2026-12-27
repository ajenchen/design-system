import * as React from 'react'
import * as RechartsPrimitive from 'recharts'
import { cn } from '@/lib/utils'
import { CATEGORICAL_HUES, CAT_SOLID_TOKENS, type CategoricalHue } from '@/design-system/tokens/categorical-color'
import { dsDevWarn, useDevEffect } from '@/design-system/lib/dev-warnings'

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
 * Axis tick: text-fg-secondary / text-caption
 * 資料標籤(ChartLabelList):站在色塊上 = 那個色塊的 on-emphasis 配對色 / 旁邊 「text-foreground」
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

/** 提示的標題取哪一條軸的值,看圖表的方向(Recharts 3.11.3 `state/selectors/selectTooltipAxisType.js`) */
const TITLE_AXIS = { horizontal: 'XAxis', vertical: 'YAxis', centric: 'PolarAngleAxis', radial: 'PolarRadiusAxis' }

/** 這條軸有沒有寫 `dataKey`。沒寫,或沒有這條軸,Recharts 拿第幾筆當軸的值(同版 `state/selectors/axisSelectors.js` computeDomainOfTypeCategory) */
function hasKeyedAxis(node: unknown, axis: string): boolean {
  if (Array.isArray(node)) return node.some((child) => hasKeyedAxis(child, axis))
  if (!React.isValidElement<{ dataKey?: unknown; children?: unknown }>(node)) return false
  return ((node.type as { displayName?: string }).displayName === axis && node.props.dataKey != null) || hasKeyedAxis(node.props.children, axis)
}

/** `keyed`:哪幾種方向的標題軸寫了 `dataKey` */
type ChartContextProps = { config: ChartConfig; keyed: string }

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
const isRawColorKey = (key: string) => new RegExp(`^(?:white|black|(?:neutral|${CATEGORICAL_HUES.join('|')})-\\d+(?:-opaque)?)$`).test(key)

// ── ChartContainer ─────────────────────────────────────────────────────────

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

/**
 * 兩次畫的內容一不一樣:逐項比到底,每次畫都重新組的資料、寫在行內的設定只要值一樣就算一樣。
 * 函式不算(每次畫都是新的,也不決定滑鼠底下是哪一格);看不懂的物件、太深的當成不一樣。
 */
function sameContent(a: unknown, b: unknown, depth = 0): boolean {
  if (Object.is(a, b) || (typeof a === 'function' && typeof b === 'function')) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || depth > 6) return false
  if (React.isValidElement(a)) return React.isValidElement(b) && a.type === b.type && sameContent(a.props, b.props)
  if (!Array.isArray(a) && Object.getPrototypeOf(a) !== Object.prototype) return Object.is(a.valueOf(), b.valueOf())
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => sameContent(a[key as never], b[key as never], depth + 1))
}

type Chart = React.ReactElement<{ onMouseEnter?: (...args: unknown[]) => void }> | undefined

/**
 * 滑鼠停著不動、換了資料或座標軸的範圍:提示改寫滑鼠底下現在那一格。Recharts 只在滑鼠進來、移動時算「停在第幾格」、存起來
 * (3.11.3 `state/mouseEventsMiddleware.js`),換了不重算,提示就留在舊的那一格。這裡換完之後,照最後的位置再送一次「滑鼠進來」給它。
 * 送的是進來、不是移動:產品的 `onMouseMove` 不會收到,在那裡換資料的(停在最右邊就載入更多)才不會自己一直換下去。
 */
function useTooltipFollowsData(ref: React.RefObject<HTMLDivElement | null>, chart: Chart, onMouseOut: ChartContainerProps['onMouseOut']) {
  const mouse = React.useRef<{ last?: MouseEvent | null; replay?: Event; drawn: Chart }>({ drawn: chart }).current
  React.useEffect(() => {
    const host = ref.current
    if (!host) return
    const keep = (e: MouseEvent) => { mouse.last = e }
    // 手指點開的提示沒有 mouseleave,碰到圖表外面才收(同 Recharts `chart/RechartsWrapper.js` releaseTap);不跟著忘掉,收掉的提示會自己跑回來
    const drop = (e: Event) => { if (e.target === host || !host.contains(e.target as Node)) mouse.last = null }
    const outside = ['pointerdown', 'pointermove']
    host.addEventListener('mousemove', keep)
    host.addEventListener('mouseleave', drop)
    for (const type of outside) document.addEventListener(type, drop, true)
    return () => {
      host.removeEventListener('mousemove', keep)
      host.removeEventListener('mouseleave', drop)
      for (const type of outside) document.removeEventListener(type, drop, true)
    }
  }, [ref, mouse])
  React.useEffect(() => {
    const was = mouse.drawn, plot = ref.current?.querySelector('.recharts-wrapper')
    mouse.drawn = chart
    if (!mouse.last || !plot || sameContent(was, chart)) return
    const { clientX, clientY } = mouse.last
    // React 的 onMouseEnter 由「離開外面那一層、進到這一層」的 mouseout 算出來,只有圖表自己收到
    plot.parentElement?.dispatchEvent((mouse.replay = new MouseEvent('mouseout', { bubbles: true, clientX, clientY, relatedTarget: plot })))
  })
  const heard = chart?.props?.onMouseEnter
  return {
    chart: heard ? React.cloneElement(chart, { onMouseEnter: (...args) => { if ((args[args.length - 1] as React.MouseEvent).nativeEvent !== mouse.replay) heard(...args) } }) : chart,
    onMouseOut: (e: React.MouseEvent<HTMLDivElement>) => { if (e.nativeEvent === mouse.replay) e.stopPropagation(); else onMouseOut?.(e) },
  }
}

const ChartContainer = React.forwardRef<HTMLDivElement, ChartContainerProps>(
  ({ id, className, children, config, onMouseOut, ...props }, ref) => {
    const uniqueId = React.useId()
    const innerRef = React.useRef<HTMLDivElement | null>(null)
    // 外面的 ref 拿到同一個元素;清理函式照 React 自己的規則跑
    React.useImperativeHandle(ref, () => innerRef.current as HTMLDivElement, [])
    usePieOutOfTabOrder(innerRef)
    const follow = useTooltipFollowsData(innerRef, children as Chart, onMouseOut)
    const chartId = `chart-${id || uniqueId.replace(/:/g, '')}`
    // Memoize provider value(2026-04-22 D3 perf audit):避免 render 重建 wrapper object
    const keyed = Object.entries(TITLE_AXIS).filter(([, axis]) => hasKeyedAxis(children, axis)).map(([layout]) => layout).join()
    const ctxValue = React.useMemo(() => ({ config, keyed }), [config, keyed])
    // 開發期:系列名撞原料色名就警告(見上方 isRawColorKey;只印訊息,不改行為)
    useDevEffect(() => {
      if (process.env.NODE_ENV === 'production') return
      const hits = Object.keys(config).filter((key) => isRawColorKey(key))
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
          ref={innerRef}
          // 2026-07-14 audit Dim 9(passthrough 完整度):id 原被 destructure 只拿去組 data-chart,
          // native id attr 靜默吞掉 —— consumer 傳 id 期待 DOM id(anchor / aria 參照)必須落地。
          id={id}
          data-chart={chartId}
          className={cn(
            // 整體視覺套用本 DS typography + token
            // 預設 16:9 — Recharts ResponsiveContainer 需 parent 有高度。Consumer 若需其他比例:用 className 換掉。
            // 直接放在 AspectRatio 裡:預設比例改用那個框的、寬撐滿 → 剛好填滿,不靠框是 block / flex / grid(自己不寫死高度:寫死了,
            // consumer 給的比例就沒作用)。走變數、不寫成帶條件的 class:條件 class 特異性較高,會蓋掉 consumer 的 aspect-* / w-*。
            // 變數會往下繼承,每張圖表自己先清掉:比例框裡的圖表,它的提示裡再放一張圖表時,裡面那張不跟著框。
            'flex aspect-[var(--chart-ratio,16/9)] w-[var(--chart-width,auto)] justify-center text-caption',
            '[--chart-ratio:initial] [--chart-width:initial]',
            '[[data-ds-aspect-ratio]>&]:[--chart-ratio:var(--aspect-ratio-value)] [[data-ds-aspect-ratio]>&]:[--chart-width:100%]',
            // recharts 內部預設樣式覆寫(格線、座標軸、滑過指示、不畫焦點框的兩處):每一條與理由住 chart.css
            'chart-recharts',
            // 2026-09-07 刪:recharts 3.x 的 accessibilityLayer 預設為 true,
        // RootSurface.js:54 `tabIndex = hasAccessibilityLayer ? 0 : undefined`、:59 `role = 'application'`
        // → surface 可 Tab、可用方向鍵瀏覽資料點 = 可操作,依 focus-canonical 必須有可見焦點指示。
        // 原本那一條把全域 base.css `:focus-visible` 的焦點框關掉 = WCAG 2.4.7 違規。
        // 保留 chart.css 的 .recharts-sector(扇形不可聚焦,那條是防禦性的)。
            className,
          )}
          {...props}
          onMouseOut={follow.onMouseOut}
        >
          <ChartStyle id={chartId} config={config} />
          <RechartsPrimitive.ResponsiveContainer>
            {follow.chart}
          </RechartsPrimitive.ResponsiveContainer>
        </div>
      </ChartContext.Provider>
    )
  },
)
ChartContainer.displayName = 'ChartContainer'

// ── ChartStyle ──────────────────────────────────────────────────────────────
// 將 config 內每個 key 的 color 注入 scoped CSS variable(`--color-{key}`),
// 供 Recharts `fill={`var(--color-${key})`}` 直接消費;另放一條座標字的顏色(`AXIS_TEXT`)。

const THEMES = { light: '', dark: '[data-theme=dark] ' } as const

/**
 * 座標軸與半徑刻度的字:Recharts 3 把顏色寫在 <text> 的 style 上,規則寫在 <text> 會輸;<tspan> 沒有自己的顏色,寫在它上面就蓋得過。
 * 軸標題、參考線的字與雷達外圈的分類字(套件預設 #808080)是同一種結構標籤,同一條。長條上的數字(.recharts-label-list)不在內:
 * 它可能站在長條裡面,字色要看長條的顏色,由產品給(chart.spec.md「視覺 token」)。
 * 認 style 不認 fill 屬性:產品用 tick 的 style 給色時,屬性還是套件的灰。
 *
 * 跟著圖表放,不寫在 chart.css:頁面上只要有一條認行內樣式的規則(`[style*=…]`),每改一次行內樣式瀏覽器就多查一遍,這一條還會往下找遍整棵子樹;
 * 寫在樣式檔裡,沒有圖表的頁面也要付(4,500 個元素的表格拖一格 0.09 → 0.17ms)。前面都包在 `:where()` 裡:優先度比任何一個 class 低,產品用 class 給座標字顏色照樣蓋得過(0.1.0-beta.167 沒有這條規則,本來就是產品的)。
 */
const AXIS_TEXT = `@layer utilities {
:where(.chart-recharts) :where(.recharts-cartesian-axis-tick-value[style*="rgb(102, 102, 102)"]) > tspan,
:where(.chart-recharts) :where(.recharts-polar-radius-axis-tick-value[style*="rgb(204, 204, 204)"]) > tspan,
:where(.chart-recharts) :where(:not(.recharts-label-list) > [style*="rgb(128, 128, 128)"]) > tspan { fill: var(--fg-secondary) }
}
`

function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  const entries = Object.entries(config).filter(([, v]) => 'color' in v || 'theme' in v)

  return (
    <style
      hidden // 產品改了每個子層的 display 時,樣式的原始碼不會顯示在頁面上
      dangerouslySetInnerHTML={{
        __html: AXIS_TEXT + (entries.length === 0 ? '' : Object.entries(THEMES)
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
          .join('\n')),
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
  /** 第幾筆;Recharts 自己帶進來 */
  activeIndex?: unknown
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
      activeIndex,
      labelFormatter,
      labelClassName,
      formatter,
      color,
      nameKey,
      labelKey,
    },
    ref,
  ) => {
    const { config, keyed } = useChart()
    const layout = RechartsPrimitive.useChartLayout() ?? ''
    // 軸沒寫 dataKey 時收到的是第幾筆,不是資料。圖表包成自己的元件就看不到軸寫了什麼,值跟第幾筆不同的一定是資料
    const isRowNumber = typeof label === 'number' && label === Number(activeIndex) && !keyed.includes(layout)

    const tooltipLabel = React.useMemo(() => {
      if (hideLabel || !payload?.length) return null
      const [item] = payload
      const key = `${labelKey || item.dataKey || item.name || 'value'}`
      const itemConfig = getPayloadConfig(config, item, key)
      // 標題寫滑鼠停在的那個橫軸值,0、時間戳、日期都是(同 Recharts 自己的提示,3.11.3 `component/DefaultTooltipContent.js` hasLabel);
      // 沒有橫軸的圖(圓餅)收不到這個值、軸沒寫 `dataKey` 的只收到第幾筆,才寫系列名。shadcn 只認字串,數字軸就寫成系列名(來源:https://github.com/shadcn-ui/ui/blob/6f31c22f1147ae1c48d7b2b78e8ded6b68cff2ff/apps/v4/registry/new-york-v4/ui/chart.tsx#L139-L142)
      const value = labelKey || label == null || isRowNumber ? itemConfig?.label : (typeof label === 'string' && config[label]?.label) || label
      if (labelFormatter) return <div className={cn('font-medium', labelClassName)}>{labelFormatter(value, payload)}</div>
      if (value == null || value === '') return null
      return <div className={cn('font-medium', labelClassName)}>{value instanceof Date ? String(value) : (value as React.ReactNode)}</div>
    }, [label, isRowNumber, labelFormatter, payload, hideLabel, labelClassName, config, labelKey])

    if (!active || !payload?.length) return null

    const nestLabel = payload.length === 1 && indicator !== 'dot'

    return (
      <div
        ref={ref}
        // 2026-05-31 #5:自訂 tooltip 補 role=status + aria-live,保留 Recharts 原生 SR 朗讀(chart.spec.md「A11y 預設」Tooltip 鍵盤可存取)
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

// ── ChartLabelList ─────────────────────────────────────────────────────────

/**
 * 這幾個語意色是哪個色相;白字或深字由 CAT_SOLID_TOKENS 決定,這裡不另寫一份。
 * 色相的主人是 semantic.css,執行時讀不到,所以抄在這裡;兩邊不同 → `categorical-color-invariants.mjs` I7 紅。
 */
const SOLID_HUES: Record<string, CategoricalHue> = {
  'chart-1': 'blue',
  'chart-2': 'purple',
  'chart-3': 'green',
  'chart-4': 'yellow',
  'chart-5': 'deep-orange',
  warning: 'yellow',
}

/** 站在這個填色上的字:系列色 `var(--color-<key>)` 先換回 config 給的色,再看它是哪個色相;認不出來的自訂色一律白字 */
function onFillColor(fill: string | undefined, config: ChartConfig): string {
  const key = fill?.match(/^var\(--color-(.+)\)$/)?.[1]
  const series = key ? config[key] : undefined
  const color = series?.color ?? series?.theme?.light ?? fill ?? ''
  const token = color.match(/--(?:color-)?(chart-\d|warning)(?![\w-])/)?.[1]
  const hue = token ? SOLID_HUES[token] : CATEGORICAL_HUES.find((h) => color.includes(`--color-${h}-`))
  return hue ? CAT_SOLID_TOKENS[hue].text : 'var(--on-emphasis)'
}

/** 站在色塊上的預設字色。Recharts 判定「這個字站在色塊上」時,會把主題的 `pageBackground` 當字色交過來;拿到它再依色塊的色相細分(黃色改深字) */
const ON_SHAPE = 'var(--on-emphasis)'
const LABEL_THEME: RechartsPrimitive.RechartsTheme = { graphicalItems: [], pageBackground: ON_SHAPE }

/** `ChartLabelList` 的 props:與 Recharts 的 `LabelList` 完全相同,沒有新增,也沒有必填的 */
export interface ChartLabelListProps extends RechartsPrimitive.LabelListProps {}

/**
 * 長條、扇形、漏斗上的資料標籤。用法同 Recharts 的 `LabelList`,差別只在沒給 `fill` 時的字色:
 * 站在色塊上 → 跟那個色塊配對的字色(同主要按鈕的白字;黃色用深字);在旁邊 → 主要文字色。自己給了 `fill` 或 `content` 就照自己的。
 *
 * 在色塊上還是旁邊由 Recharts 判(看 `position`),不另寫一份。它一次只肯說一件事,所以排兩份:
 * 第一份帶 `halo`,拿到每一筆色塊的顏色、不畫東西;第二份拿到在不在色塊上,畫字。長條用 `<Cell>` 或資料列的 `fill` 換色時,
 * `halo` 給的仍是系列色,那一筆自己的顏色在 `valueAccessor` 收到的那一筆裡 → 有就先用它。
 * 主題只包這一層:包到整張圖,座標軸與格線的預設值會一起不見。
 */
function ChartLabelList(props: ChartLabelListProps) {
  const { config } = useChart()
  if (props.fill || props.content) return <RechartsPrimitive.LabelList {...props} />
  const shapeColors = new Map<number | undefined, string | undefined>()
  return (
    <RechartsPrimitive.RechartsThemeProvider value={LABEL_THEME}>
      <RechartsPrimitive.LabelList
        {...props}
        id={undefined}
        background={undefined}
        halo
        dataKey={undefined}
        valueAccessor={(entry, index) => {
          shapeColors.set(index, entry.fill)
          return index
        }}
        content={({ index, fill }: RechartsPrimitive.LabelProps) => {
          if (!shapeColors.get(index)) shapeColors.set(index, fill)
          return null
        }}
      />
      <RechartsPrimitive.LabelList
        {...props}
        content={(label: RechartsPrimitive.LabelProps) => (
          <RechartsPrimitive.Label
            {...label}
            content={undefined}
            fill={label.fill === ON_SHAPE ? onFillColor(shapeColors.get(label.index), config) : 'var(--foreground)'}
          />
        )}
      />
    </RechartsPrimitive.RechartsThemeProvider>
  )
}
ChartLabelList.displayName = 'ChartLabelList'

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
  ChartLabelList,
}
