import * as React from 'react'
import { flushSync } from 'react-dom'
import * as RechartsPrimitive from 'recharts'
import { cn } from '@/lib/utils'
import { CATEGORICAL_HUES, CAT_SOLID_TOKENS, type CategoricalHue } from '@/design-system/tokens/categorical-color'
import { dsDevWarn, useDevEffect } from '@/design-system/lib/dev-warnings'
import { hasModifier } from '@/design-system/lib/modifier-keys'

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
 * 軸標題: 「text-foreground」 / font-medium / text-caption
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

/** Recharts 每個元件都帶的名字。拿元件本身來比會把它整套帶進來:沒有座標軸的圓環圖也要多下載 7 kB */
const nameOf = (node: React.ReactElement) => (node.type as { displayName?: string }).displayName

type Paint = { fill?: string; stroke?: string }
/**
 * 走一遍圖表時記下來、給提示框用的兩件事:
 * - 元件名 → 有沒有寫 `dataKey`。標題那條軸不在裡面 = 沒寫,或沒有這條軸:Recharts 拿第幾筆當軸的值
 *   (3.11.3 `state/selectors/axisSelectors.js` computeDomainOfTypeCategory)
 * - 圖形的 id → 它的每一個 `<Cell>` 寫了什麼
 */
type Marks = Record<string, true | Paint[]>

type AxisTitle = { fill?: unknown; fontWeight?: unknown; style?: React.CSSProperties }
/** 記號的值寫哪幾項由圖表給:`fill`、`weight`。產品自己給了的那一項不寫 */
const axisTitle = ({ fill = '', fontWeight = '', style }: AxisTitle) => ({ 'data-axis-title': `${fill || style?.fill ? '' : 'fill'} ${fontWeight ? '' : 'weight'}` })

/**
 * 走一遍圖表的子元素,做兩件事:
 *
 * 一、記下 `Marks`。Recharts 3.11.3 畫的時候把 `<Cell>` 併到那一條上,交給提示框的顏色卻沒有(`cartesian/Scatter.js` 開頭的說明);
 * 提示框只拿得到圖形的 id,所以照 id 記。有 `<Cell>` 的圖形自己沒寫 id 就給一個,`id` 開頭,同一頁不重複。`<Cell>` 寫在迴圈、
 * Fragment 裡的也算(同 `util/ReactUtils.js` findAllByType);圖形包在產品自己的元件裡時看不到,色點照系列色。
 *
 * 二、替 `<XAxis>`、`<YAxis>` 的標題做記號,`AXIS_TEXT` 靠它認。Recharts 3.11.3 把每一種 `<Label>` 都搬到同一層(`zIndex/ZIndexLayer.js`),
 * 軸標題、參考線的字、圓環中央的字在畫面上一模一樣,樣式分不出來,只能在交給它之前先記。自己畫的標題(函式、別的元件)不動;
 * 軸包在產品自己的元件裡時看不到,那個標題留次要文字色。沒有標題、沒有 `<Cell>` 的圖原樣傳回,不多做一份。
 */
function markChart<T>(node: T, id: string, marks: Marks, cells?: Paint[], inAxis?: boolean): T
function markChart(node: unknown, id: string, marks: Marks, cells: Paint[] = [], inAxis = false): unknown {
  if (Array.isArray(node)) {
    const next = node.map((child) => markChart(child, id, marks, cells, inAxis))
    return next.some((child, i) => child !== node[i]) ? next : node
  }
  if (!React.isValidElement<AxisTitle & { id?: string; dataKey?: unknown; label?: unknown; children?: React.ReactNode }>(node)) return node
  const name = nameOf(node)!
  if (inAxis && name === 'Label') return React.cloneElement(node, axisTitle(node.props) as object)
  if (name === 'Cell') cells.push(node.props as Paint)
  const { label, children, dataKey } = node.props
  if (dataKey != null) marks[name] = true
  const isAxis = /^[XY]Axis$/.test(name)
  const own = node.type === React.Fragment ? cells : []
  const marked = markChart(children, id, marks, own, inAxis || isAxis)
  const props: { id?: string; label?: unknown } = {}
  if (own !== cells && own[0]) marks[props.id = node.props.id || id + Object.keys(marks).length] = own
  if (isAxis) {
    if (React.isValidElement(label)) props.label = markChart(label, id, marks, own, true)
    // 物件的內容照舊,只多一個記號:Recharts 比標題時看物件裡每一項,每次都是新物件也不會讓座標軸多畫
    else if (label && typeof label === 'object') props.label = { ...axisTitle(label), ...label }
    else if (typeof label === 'number' || (label && typeof label === 'string')) props.label = { ...axisTitle({}), value: label }
  }
  // 子層一個一個傳:整串放進 props 的話,沒有 key 的子層會被 React 警告
  return marked !== children ? React.cloneElement(node, props, ...[marked].flat()) : Object.keys(props)[0] ? React.cloneElement(node, props) : node
}

type ChartContextProps = { config: ChartConfig; marks: Marks }

const ChartContext = React.createContext<ChartContextProps | null>(null)

function useChart() {
  const ctx = React.useContext(ChartContext)
  if (!ctx) throw new Error('useChart must be used within <ChartContainer>')
  return ctx
}

// ── ChartContainer ─────────────────────────────────────────────────────────

interface ChartContainerProps extends React.ComponentProps<'div'> {
  config: ChartConfig
  children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>['children']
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

type Heard = (...args: never[]) => void
type Chart = React.ReactElement<{ onMouseEnter?: Heard; onMouseLeave?: Heard }> | undefined
/** `last`:滑鼠停在圖上的位置;`left`:在哪個位置把提示交給了鍵盤。兩個一樣 = 滑鼠還沒再動,提示歸鍵盤。`on`:滑鼠底下是哪一塊(扇形、長條、點、梯形) */
type Mouse = { ref: React.RefObject<HTMLDivElement | null>; last?: MouseEvent; left: MouseEvent | null; on?: Element | null; drawn: Chart }

/** 正在顯示的提示 */
const SHOWN = '.recharts-tooltip-wrapper[style*="visibility: visible"]'

/** 自己送的事件的記號:真的 mouseout、keydown 的 `detail` 是 0 */
const OWN = { bubbles: true, detail: -1 }

/**
 * 替滑鼠送一次「進來」或「離開」。React 的 onMouseEnter、onMouseLeave 由「離開這一層、進到那一層」的 mouseout 算出來,只有圖表自己收到。
 * `piece`:連滑鼠底下那一塊(扇形、點)也收到,圓餅、散佈這類的提示聽的是那一塊。
 */
function sendMouse({ ref, last }: Mouse, enter: boolean, piece?: boolean) {
  const { clientX, clientY } = last!
  const plot = ref.current?.querySelector('.recharts-wrapper'), around = plot?.parentElement
  ;(enter ? around : plot)?.dispatchEvent(new MouseEvent('mouseout', { ...OWN, clientX, clientY, relatedTarget: piece ? document.elementFromPoint?.(clientX, clientY) : enter ? plot : around }))
}

/**
 * 替鍵盤按一次左右鍵,回傳提示有沒有換。鍵名寫舊的那一種,React 會換成 ArrowLeft、ArrowRight;產品自己聽原生事件的只認新的,不會當成使用者按的。
 * 空的鍵名沒有作用,只用來取消前一下:圖表設了 `throttledEvents` 讓按鍵延後時,那一下還沒走,不取消就會自己多走一格。
 */
function press(tip: Element, key: 'Left' | 'Right' | '') {
  const was = tip.outerHTML
  // 焦點不在圖上就不按:一直開著的提示會被換到鍵盤那一格
  if (!tip.closest('.recharts-wrapper:focus-within')) return
  flushSync(() => { tip.dispatchEvent(new KeyboardEvent('keydown', { ...OWN, key })) })
  return was !== tip.outerHTML
}

/**
 * 提示跟著最後一個動作走。Recharts 3.11.3 有四處不會自己跟上,都沒有開關:
 * - 滑鼠停著、換了資料:只在滑鼠進來、移動時算「停在第幾格」(`state/mouseEventsMiddleware.js`)。換完照最後的位置再送一次「滑鼠進來」;
 *   不送移動,產品的 `onMouseMove` 不會收到,在那裡換資料的(停在最右邊就載入更多)才不會自己一直換下去。
 * - 滑鼠停著、底下那一塊(散佈的點、`shared={false}` 的長條)被換成新的元素:換資料時會,散佈的動畫每一格都會。瀏覽器不替拿掉的元素送「離開」,
 *   底下變成空白時就沒有人收掉提示,它一直寫拿掉的那一塊。這時替它離開再進來。底下是另一塊的話瀏覽器自己會送「進來」,不能再多送:
 *   產品在那裡存一個新物件、圖就重畫的,會一格重畫好幾次。
 * - 滑鼠停著、按左右鍵:滑鼠還在圖上就一律聽滑鼠(`state/selectors/combiners/combineTooltipInteractionState.js`)。替它送一次「滑鼠離開」;
 *   那一下沒有換格(已經在頭尾、焦點不在圖上)提示會整個不見,就再送「滑鼠進來」放回去。滑鼠真的再動,照舊聽滑鼠。
 * - 鍵盤停在某一筆、換了資料:第幾筆不變,標線的位置卻是按鍵那一刻存下來的(`state/keyboardEventsMiddleware.js`)。替它往旁邊走一格再走回來,位置由它自己重算。
 */
function useTooltipFollows(ref: React.RefObject<HTMLDivElement | null>, chart: Chart, { onMouseOut, onKeyDown }: Pick<ChartContainerProps, 'onMouseOut' | 'onKeyDown'>) {
  const mouse = React.useRef<Mouse>({ ref, left: null, drawn: chart }).current
  React.useEffect(() => {
    const host = ref.current!
    const keep = (e: MouseEvent) => { const back = mouse.last === mouse.left; mouse.last = e; if (back) sendMouse(mouse, true, true) }
    // 圖動了、滑鼠沒動,瀏覽器也會送這一個。自己聽滑鼠進出的那一塊(扇形、長條、點、梯形、桑基圖的方塊與連線)拿掉了、底下變成空白:替它離開再進來。
    // 折線的圓點不算,它的提示看滑鼠在圖上的位置;環形長條的底色也不算,它不聽滑鼠。
    // 環形長條、桑基圖的方塊與連線會把產品給的 `className` 接在後面,所以不能只看結尾
    const over = (e: MouseEvent) => {
      const was = mouse.on
      mouse.on = (e.target as Element).closest('[class$=pie-sector],[class*=bar-sector],[class*=sankey-],[class$=rectangle],[class$=symbol],[class$=trapezoid]')
      if (!was || was.isConnected || mouse.on || mouse.last === mouse.left) return
      mouse.last = e
      sendMouse(mouse, false)
      sendMouse(mouse, true)
    }
    // 手指點開的提示沒有 mouseleave,碰到圖表外面才收(同 Recharts `chart/RechartsWrapper.js` releaseTap);不跟著忘掉,收掉的提示會自己跑回來
    const drop = (e: Event) => { if (e.target === host || !host.contains(e.target as Node)) mouse.last = undefined }
    const listen = (on: 'addEventListener' | 'removeEventListener') => {
      host[on]('mousemove', keep as EventListener)
      host[on]('mouseover', over as EventListener)
      host[on]('mouseleave', drop)
      document[on]('pointerdown', drop, true)
      document[on]('pointermove', drop, true)
    }
    listen('addEventListener')
    // 圖表晚一拍才畫,換資料、動畫每一格都會重畫 → 用觀察器
    const redrawn = () => {
      // 圓餅 / 環圈的那一層不進 Tab 路:Recharts 的 `Pie` 預設 `rootTabIndex: 0`,但它沒有任何按鍵處理(3.8.1 `polar/Pie.js`),
      // 停在上面什麼都做不了;能用方向鍵看資料點的是外層圖表(`accessibilityLayer`)。不可操作的東西不該是停點(focus-canonical「問題一」)。
      // `rootTabIndex` 住在使用者自己寫的 `<Pie>` 上、圖表外框管不到,所以畫好之後改屬性
      host.querySelectorAll<SVGElement>('.recharts-pie[tabindex="0"]').forEach((pie) => { pie.tabIndex = -1 })
    }
    redrawn()
    const observer = new MutationObserver(redrawn)
    observer.observe(host, { childList: true, subtree: true, attributeFilter: ['tabindex'] })
    return () => {
      listen('removeEventListener')
      observer.disconnect()
    }
  }, [ref, mouse])
  React.useEffect(() => {
    const was = mouse.drawn
    mouse.drawn = chart
    if (sameContent(was, chart)) return
    if (mouse.last && mouse.last !== mouse.left) sendMouse(mouse, true)
    // 等這一輪畫完再走:新的資料要先寫進提示,才分得出那一步有沒有換格
    else queueMicrotask(() => {
      const tip = ref.current?.querySelector(SHOWN)
      if (!tip) return
      if (press(tip, 'Left')) press(tip, 'Right')
      else if (press(tip, 'Right')) press(tip, 'Left')
      else {
        press(tip, '')
        // 兩邊都走不動,滑鼠又還在:提示其實不歸鍵盤(手指點開的由 Recharts 釘住,不理「滑鼠離開」),或只剩一筆。照滑鼠的位置重算
        if (mouse.last) sendMouse(mouse, true)
      }
    })
  })
  // 自己送的那幾次,產品收不到:寫在圖表上的不交給它,也不傳到圖表外面。傳遞只能在外框這一層停:React 把同一次「進來」的每一層排在一起,
  // 在圖表那一層停掉,底下的扇形、點也收不到。桑基圖的參數比別的圖多,事件一律是最後一個
  const real = (heard?: Heard) => (...args: never[]) => {
    const [e]: React.UIEvent[] = args.slice(-1)
    if (e.detail >= 0) heard?.(...args)
    else if (e.currentTarget === ref.current) e.stopPropagation()
  }
  // 外框比圖表晚收到:Recharts 先換好鍵盤那一格,這裡才放掉滑鼠。按著 Alt、Ctrl、⌘ 的它不換格(瀏覽器的快捷鍵)。`/w[LR]/` = ArrowLeft、ArrowRight
  const byKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e)
    if (!mouse.last || hasModifier(e) || !/w[LR]/.test(e.key)) return
    flushSync(() => sendMouse(mouse, false))
    const shown = ref.current!.querySelector(SHOWN)
    mouse.left = shown && mouse.last
    if (!shown) sendMouse(mouse, true, true)
  }
  const { onMouseEnter, onMouseLeave } = chart?.props ?? {}
  return {
    chart: onMouseEnter || onMouseLeave ? React.cloneElement(chart!, { onMouseEnter: real(onMouseEnter), onMouseLeave: real(onMouseLeave) }) : chart,
    heard: { onMouseOut: real(onMouseOut), onKeyDown: real(byKey) },
  }
}

const ChartContainer = React.forwardRef<HTMLDivElement, ChartContainerProps>(
  ({ id, className, children, config, onMouseOut, onKeyDown, ...props }, ref) => {
    const uniqueId = React.useId()
    const innerRef = React.useRef<HTMLDivElement | null>(null)
    // 外面的 ref 拿到同一個元素;清理函式照 React 自己的規則跑
    React.useImperativeHandle(ref, () => innerRef.current as HTMLDivElement, [])
    const follow = useTooltipFollows(innerRef, children as Chart, { onMouseOut, onKeyDown })
    const chartId = `chart-${id || uniqueId.replace(/:/g, '')}`
    const [marked, marks] = React.useMemo(() => {
      const found: Marks = {}
      return [markChart(follow.chart, chartId, found), found]
    }, [follow.chart, chartId])
    // Memoize provider value(2026-04-22 D3 perf audit):避免 render 重建 wrapper object
    const ctxValue = React.useMemo(() => ({ config, marks }), [config, marks])
    // 開發期:系列名撞原料色名就警告(2026-11-15,稽核 P19 與反查更正;只印訊息,不改行為)。
    // ChartStyle 在容器上注入 `--color-<key>`(shadcn 慣例:ChartStyle 逐鍵寫 `--color-${key}: ${color};`,
    // https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/chart.tsx ;
    // 保留不改 —— 產品寫 var(--color-desktop)),原料色也叫 `--color-*`。
    // 真的會出事的只有兩種:系列名是原料色名(圖表裡直接讀原料色的分類色被換掉),或是 white / black(帶 data-theme 的
    // 子元素重算語意色時讀到被換掉的值)。兩種都是「系列名 = 原料色名」,在開發期警告,不改任何行為(chart.spec.md「邊界案例」)。
    // 原料色名的色相清單消費 CATEGORICAL_HUES(加上 neutral 與 white / black),不另寫一份。
    // 正規式寫在這裡面,不放到外層:外層的會跟著進正式版
    useDevEffect(() => {
      if (process.env.NODE_ENV === 'production') return
      const rawColor = new RegExp(`^(?:white|black|(?:neutral|${CATEGORICAL_HUES.join('|')})-\\d+(?:-opaque)?)$`)
      const hits = Object.keys(config).filter((key) => rawColor.test(key))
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
          {...follow.heard}
        >
          <ChartStyle id={chartId} config={config} />
          <RechartsPrimitive.ResponsiveContainer>
            {marked}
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
 * 參考線的字、圓環中央的字與雷達外圈的分類字(套件預設 #808080)是同一種結構標籤,同一條;軸標題另外一條(記號見 `markChart`)。長條上的數字(.recharts-label-list)不在內:
 * 它可能站在長條裡面,字色要看長條的顏色,由產品給(chart.spec.md「視覺 token」)。
 * 認 style 不認 fill 屬性:產品用 tick 的 style 給色時,屬性還是套件的灰。
 *
 * 跟著圖表放,不寫在 chart.css:頁面上只要有一條認行內樣式的規則(`[style*=…]`),每改一次行內樣式瀏覽器就多查一遍,這一條還會往下找遍整棵子樹;
 * 寫在樣式檔裡,沒有圖表的頁面也要付(4,500 個元素的表格拖一格 0.09 → 0.17ms)。前面都包在 `:where()` 裡:優先度比任何一個 class 低,產品用 class 給座標字顏色照樣蓋得過(0.1.0-beta.167 沒有這條規則,本來就是產品的)。
 */
const AXIS_TEXT = `@layer utilities {
:where(.chart-recharts) :where(.recharts-cartesian-axis-tick-value[style*="rgb(102, 102, 102)"], .recharts-polar-radius-axis-tick-value[style*="rgb(204, 204, 204)"], :not(.recharts-label-list) > [style*="rgb(128, 128, 128)"]) > tspan { fill: var(--fg-secondary) }
:where(.chart-recharts [data-axis-title~=fill]) > tspan { fill: var(--foreground) }
:where(.chart-recharts [data-axis-title~=weight]) { font-weight: 500 }
}
`

function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  // 每個主題一條規則;沒有系列給顏色就不寫
  const colors = Object.entries(THEMES).map(([theme, prefix]) => {
    const vars = Object.entries(config).map(([key, item]) => {
      const color = item.theme ? item.theme[theme as keyof typeof THEMES] : item.color
      return color ? `--color-${key}:${color};` : ''
    }).join('')
    return vars && `${prefix}[data-chart=${id}]{${vars}}`
  })

  return (
    <style
      hidden // 產品改了每個子層的 display 時,樣式的原始碼不會顯示在頁面上
      dangerouslySetInnerHTML={{
        __html: AXIS_TEXT + colors.join(''),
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
    const { config, marks } = useChart()
    const layout = RechartsPrimitive.useChartLayout()
    // 軸沒寫 dataKey 時收到的是第幾筆,不是資料。圖表包成自己的元件就看不到軸寫了什麼,值跟第幾筆不同的一定是資料
    const isRowNumber = label === Number(activeIndex) && layout && !marks[TITLE_AXIS[layout]]

    if (!active || !payload?.length) return null

    const [first] = payload
    // 標題寫滑鼠停在的那個橫軸值,0、時間戳、日期都是(同 Recharts 自己的提示,3.11.3 `component/DefaultTooltipContent.js` hasLabel);
    // 沒有橫軸的圖(圓餅)收不到這個值、軸沒寫 `dataKey` 的只收到第幾筆,才寫系列名。shadcn 只認字串,數字軸就寫成系列名(來源:https://github.com/shadcn-ui/ui/blob/6f31c22f1147ae1c48d7b2b78e8ded6b68cff2ff/apps/v4/registry/new-york-v4/ui/chart.tsx#L139-L142)
    const title = labelKey || label == null || isRowNumber
      ? getPayloadConfig(config, first, labelKey || first.dataKey || first.name)?.label
      : (typeof label === 'string' && config[label]?.label) || label
    const tooltipLabel = hideLabel || (!labelFormatter && (title == null || title === '')) ? null : (
      <div className={cn('font-medium', labelClassName)}>
        {labelFormatter ? labelFormatter(title, payload) : title instanceof Date ? String(title) : (title as React.ReactNode)}
      </div>
    )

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
        {!nestLabel && tooltipLabel}
        <div className="grid gap-1.5">
          {payload.map((item, index) => {
            const itemConfig = getPayloadConfig(config, item, nameKey || item.name || item.dataKey)
            // 逐條換色的先看 `<Cell>`,再看資料列。空心的(`fill: 'none'`)圖上看到的是框線;花紋(`url(#…)`)畫不進色點,照系列色
            const { fill, stroke } = { fill: item.color, stroke: item.stroke, ...(item.payload as Paint), ...(marks[item.graphicalItemId as string] as Paint[])?.[activeIndex as number] } as Paint
            const indicatorColor = color || (/^(no|tr)/.test(fill!) ? stroke : /^url/.test(fill!) ? 0 : fill) || item.color

            return (
              <div
                key={item.dataKey || index}
                className={cn(
                  'flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-fg-muted',
                  indicator === 'dot' && 'items-center',
                )}
              >
                {formatter && item.value !== undefined && item.name ? (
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
                        {nestLabel && tooltipLabel}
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
          const itemConfig = getPayloadConfig(config, item, nameKey || item.dataKey)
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
  const series = config[fill?.match(/^var\(--color-(.+)\)$/)?.[1] ?? '']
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

/** 這一項的設定。鍵名那一欄寫的是字串(每一筆自己的系列名)就用它;先看 Recharts 給的那一項,再看原始資料那一筆 */
function getPayloadConfig(config: ChartConfig, item: { payload?: unknown }, key: string | number | undefined) {
  const at = key || 'value'
  return config[[item[at as never], item.payload?.[at as never], at].find((value) => typeof value === 'string')!] ?? config[at]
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
