// code-quality-allow: file-size — foundational composite(Steps + StepItem + orientation/state/connector 邏輯緊密耦合,拆檔會讓 props drilling 複雜化超過可讀 gain)
import * as React from 'react'
import { Check, X } from 'lucide-react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { ItemPrefix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { STACK_GAP_PX } from '@/design-system/tokens/uiSize/stack-gap'
import { STEP_STATUS_TEXT } from './step-status-text'
import { useI18n, useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { flattenChildren } from '@/design-system/lib/flatten-children'

// ── 消費的 SSOT ──
// - patterns/element-anatomy/item-anatomy(ItemPrefix):indicator 欄 h-[1lh] 對齊 label 第一行
// - patterns/element-anatomy/truncated-text(TruncatedText):水平版步驟名單行截斷 + 截斷才顯 tooltip
//   (steps.spec.md「水平版步驟名放不下」;與 Breadcrumb / DataTable / TreeView 步驟導覽樹同一套,不另寫)
// - tokens/uiSize/stack-gap(STACK_GAP_PX):焦點外環與圓之間的縫
// - spec: steps.spec.md(本元件)/ steps-state-visuals.spec.md(狀態視覺)

// ── Types ─────────────────────────────────────────────────────────────────

export type StepsSize = 'sm' | 'md' | 'lg'
// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export type StepsOrientation = 'vertical' | 'horizontal'
export type StepContentState = 'upcoming' | 'reachable' | 'current' | 'completed' | 'error'

// ── Constants ─────────────────────────────────────────────────────────────

const INDICATOR_SIZE: Record<StepsSize, number> = {
  sm: 8,
  md: 24,
  lg: 32,
}

const INDICATOR_ICON_SIZE: Record<StepsSize, number> = {
  sm: 0,
  md: 16,
  lg: 20,
}

// sm 的 8px 圓點放在一個 24×24 的**排版盒**裡,讓 sm 的 indicator 欄與 md 同為 24px(lg 為 32px)、label 起點對齊
//(md 24 / lg 32 的圓本身就是那個盒,只有 sm 的圓比盒小)。
//
// ⚠️ 這個常數 2026-09-24 之前叫 `SM_HIT_AREA`,那個名字是錯的,而且錯得會誤導:
// 這個盒掛在 `aria-hidden` 的裝飾 `<span>` 上,**它不是任何東西的命中區** —— Steps 可點的是整列
// header(本檔 `StepItemHeader` 的 `role="button"`),圓點只是那一列裡的一個裝飾。叫它 HIT_AREA
// 會讓後來的人以為「視覺 8、命中 24」是一條刻意的外擴,於是去 hit-area-canonical 找例外理由,
// 但根本沒有外擴這回事(M37:別拿一個當時剛好成立的觀察量當那個性質本身)。
// 命中區與可視形狀的關係見 `steps.spec.md`「指示點不是命中目標」。
const SM_INDICATOR_BOX = 24

const INDICATOR_BOX_WIDTH: Record<StepsSize, number> = {
  sm: SM_INDICATOR_BOX,
  md: INDICATOR_SIZE.md,
  lg: INDICATOR_SIZE.lg,
}

// 連接線幾何(`steps.spec.md`「Connector 幾何」;2026-09-29 待辦總帳 N52;水平最短寬 2026-11-26 E12w):
// - 圓到線的縫兩端各 8px:MUI StepLabel vertical `padding: '8px 0'`(每側 8)/ Ant `marginXXS × 1.5` = 6 / Chakra gutter 12 的區間正中,
//   與 DS 列內 prefix / suffix 的 `gap-2` 同一個數。
// - 線最短 = 一個步間距(規格「線至少一個步間距」)。兩個方向的步間距本來就不同,所以是兩個常數、同一條規則:
//   · 垂直 24 = 步與步之間的 `pb-6`。一手明文地板也剛好是 24:MUI StepConnector vertical `minHeight: 24`,只寫在垂直那一組
//     (https://github.com/mui/material-ui/blob/9f8fe586afb3d81f4108a96f3b943a0990ee3f08/packages/mui-material/src/StepConnector/StepConnector.js#L84-L96)。
//   · 水平 12 = 水平版的步間距 `gap-3`(字 → 線、線 → 下一步的圓都是 12,見下方 HorizontalLayout 註解「等距保證」)。
//     世界級的水平線都沒有地板數字,空間不夠時可縮到 0:MUI 水平那一組只有 `borderTopWidth: 1`(同上連結)、
//     Ant 6 水平線明寫 `minWidth: 0`(https://github.com/ant-design/ant-design/blob/6a3a64141af825983b418f81f2ed1ce97f015c5c/components/steps/style/horizontal.ts#L16-L25)、
//     Chakra 分隔線 `width: "100%"` 加左右 margin、沒有最短寬(https://github.com/chakra-ui/chakra-ui/blob/f8694afccec28694c1940c55f06d6f56d30987eb/packages/react/src/theme/recipes/steps.ts#L101-L105)
//     —— 沒有外部數字可依,以 DS 既有規則為準(meta-patterns M23)。
//     在此之前水平也吃 24:那是把 MUI 垂直的地板外推到水平,沒有一手依據(M8 跨類別外推);user 定 12(steps.spec.md「Connector 幾何」來源)。
// 線長原本是「列高的餘數」(li 高 − 2r − 16):沒有說明文字時 md 只剩 2.2px、lg 是 0 —— 而規格說指示欄節奏是元件本體、
// 不得隨說明有無變動。所以非末項的垂直 li 給最小高度 = 圓 + 兩端縫 + 垂直線地板(sm 48 / md 64 / lg 72;有說明時自然更高、不受影響)。
// 水平版放不下時先縮步驟名(單行截斷),線停在水平最短寬、不再被擠出去壓到下一步的圓(steps.spec.md「水平版步驟名放不下」)。
// 要調最短寬只改對應的那一行(垂直列高 verticalItemMinHeight 讀垂直、水平線外層 minWidth 讀水平)。
// 閘:`scripts/gates/browser/steps-connector-geometry-invariant.mjs`。
const CONNECTOR_GAP_PX = 8
const CONNECTOR_MIN_VERTICAL_PX = 24
const CONNECTOR_MIN_HORIZONTAL_PX = 12
const verticalItemMinHeight = (size: StepsSize) => INDICATOR_SIZE[size] + 2 * CONNECTOR_GAP_PX + CONNECTOR_MIN_VERTICAL_PX

// ── Outer ring(outline + offset,不佔排版)─────────────────────────────────
//
// 2026-09-26 由 box-shadow 改成 outline(待辦總帳 N48 / L14;steps-state-visuals.spec.md「為什麼外環與圓之間要有一圈間隙」)。
// 舊寫法是兩層陰影:先用一圈 `var(--surface)` 的**實心**陰影假裝間隙,再疊環色。深色主題的 `--surface`
// 是白 8% 半透明,底下那層環色透上來 —— 實測深色間隙 #58A5FF(應為頁面底 #0A0A0A),整顆看起來是一個大藍圓,
// 淺色卻是「圓 + 白色間隙 + 外環」,兩主題長得不一樣。
// outline-offset 那一圈本來就是透明的,露出的是**真正的背景**(不論放在頁面、卡片還是對話框上),
// 兩主題同一個長相;而且這正是全 DS 焦點框的畫法(styles/base.css 全域 `:focus-visible` 的
// outline 2px + offset 2px),粗細與間隙逐字相同。outline 與 box-shadow 一樣不佔排版,連接線幾何不動。
const RING_GAP_PX = STACK_GAP_PX // 「疊在一起的兩樣東西」之間的縫,全 DS 同一個值(tokens/uiSize/stack-gap.ts)
const RING_WIDTH_PX = 2

function getOuterRingStyle(ringColor: string, focused: boolean): React.CSSProperties {
  return {
    // 顏色恆寫、只切 outline-style:若只在 focused 時才給顏色,外環出現的那一刻會從預設的 currentColor
    // 過渡到環色(MdLgIndicator 的顏色過渡清單不含 outline-color,見該處註解;這裡是第二道保險)。
    outlineColor: ringColor,
    outlineStyle: focused ? 'solid' : 'none',
    outlineWidth: RING_WIDTH_PX,
    outlineOffset: RING_GAP_PX,
  }
}

function resolveRingColor(state: StepContentState, linear: boolean): string {
  if (state === 'error') return 'var(--error-hover)'
  if (state === 'current' && !linear) return 'var(--border-hover)'
  return 'var(--info-hover)'
}

// ── Contexts ──────────────────────────────────────────────────────────────

interface StepsContextValue {
  value: string | undefined
  completedValues: Set<string>
  errorValues: Set<string>
  reachableValues: Set<string>
  linear: boolean
  readOnly: boolean
  size: StepsSize
  orientation: StepsOrientation
  setValue: (value: string) => void
  total: number
}

const StepsContext = React.createContext<StepsContextValue | null>(null)

function useStepsContext(): StepsContextValue {
  const ctx = React.useContext(StepsContext)
  if (!ctx) throw new Error('Steps compound components must be rendered inside <Steps>')
  return ctx
}

interface StepItemContextValue {
  value: string
  state: StepContentState
  focused: boolean
  disabled: boolean
  /** 點下去會發生事(跳到這一步)→ 是按鈕、進 Tab 序、手形游標 */
  clickable: boolean
  /** 還到不了(linear 未解鎖)或停用 → 禁止游標;「目前那一步」不可點但**不是**鎖住,見 isLocked */
  locked: boolean
  isLast: boolean
  activate: () => void
}

const StepItemContext = React.createContext<StepItemContextValue | null>(null)

function useStepItemContext(): StepItemContextValue {
  const ctx = React.useContext(StepItemContext)
  if (!ctx) throw new Error('StepLabel / StepDescription / StepContent must be inside <StepItem>')
  return ctx
}

const StepIndexContext = React.createContext<number>(0)

// ── Pure helpers ──────────────────────────────────────────────────────────

function computeState(
  itemValue: string,
  value: string | undefined,
  completedValues: Set<string>,
  errorValues: Set<string>,
  reachableValues: Set<string>,
  linear: boolean,
  override: StepContentState | undefined,
): StepContentState {
  if (override) return override
  if (errorValues.has(itemValue)) return 'error'
  if (completedValues.has(itemValue)) return 'completed'
  if (itemValue === value) return 'current'
  if (linear && reachableValues.has(itemValue)) return 'reachable'
  return 'upcoming'
}

// 鎖住 = 使用者現在還不能去這一步(停用,或 linear 下尚未解鎖的 upcoming)。
// 規則 owner:steps.spec.md「Linear vs Non-linear」點擊規則表。
function isLocked(
  state: StepContentState,
  linear: boolean,
  disabled: boolean,
): boolean {
  if (disabled) return true
  return linear && state === 'upcoming'
}

// 可點 = 點下去真的會發生事。除了鎖住的,還有一種不會發生事:
// value 指到的那一步 —— 點它只會 setValue(同一個值),內容又只跟著 value 走(2026-09-30 起內容區沒有自己的開合狀態),
// 畫面 0 變化(待辦總帳 N44 實測:點了 DOM 0 變化)。它不可點,但也**不是鎖住**:游標是一般箭頭、不是禁止符號。
// 規則 owner:steps.spec.md「內容跟著目前那一步」的「目前那一步可不可以點」。
function isClickable(
  state: StepContentState,
  linear: boolean,
  disabled: boolean,
  focused: boolean,
): boolean {
  if (isLocked(state, linear, disabled)) return false
  return !focused
}

function computeReachableValues(
  childValues: string[],
  completedValues: string[],
): Set<string> {
  const completed = new Set(completedValues)
  const reachable = new Set(completed)
  for (const v of childValues) {
    if (!completed.has(v)) {
      reachable.add(v)
      break
    }
  }
  return reachable
}

// ── Steps root ────────────────────────────────────────────────────────────

const stepsRootVariants = cva('list-none p-0 m-0', {
  variants: {
    orientation: {
      vertical: 'flex flex-col',
      horizontal: 'flex flex-row items-start gap-3',
    },
  },
  defaultVariants: { orientation: 'vertical' },
})

/**
 * 攤平成一步一個:條件渲染的 `false` / `null` 由 toArray 丟掉,Fragment 展開(同 Tabs `flattenTabTriggers`、Toolbar `flattenChildren`)——
 * 序號與總數只數真的會畫出來的步驟。key 帶外層 Fragment 的,兩段 Fragment 才不會撞。
 */
function flattenSteps(children: React.ReactNode): React.ReactNode[] {
  return React.Children.toArray(children).flatMap((child) =>
    React.isValidElement<{ children?: React.ReactNode }>(child) && child.type === React.Fragment
      ? flattenSteps(child.props.children).map((inner) => (React.isValidElement(inner) ? React.cloneElement(inner, { key: `${child.key}/${inner.key}` }) : inner))
      : [child])
}

export interface StepsProps
  extends Omit<React.HTMLAttributes<HTMLOListElement>, 'onChange' | 'defaultValue'>,
    VariantProps<typeof stepsRootVariants> {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  completedValues?: string[]
  errorValues?: string[]
  linear?: boolean
  /**
   * 純追蹤:只顯示進度,使用者不能點步驟換到那一步(物流追蹤、文件裡的進度示意)。
   * 開啟時每一步的 header 都不是按鈕 —— 不進 Tab 序、一般箭頭游標、不呼叫 `onValueChange`;狀態視覺不變(仍照 linear / completedValues 推導)。
   * 「沒傳 `onValueChange`」不代表純追蹤,要明說(steps.spec.md「Linear vs Non-linear」;user 2026-10-21 F7「好，照你建議」)。
   * @default false
   */
  readOnly?: boolean
  size?: StepsSize
  orientation?: StepsOrientation
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const Steps = React.forwardRef<HTMLOListElement, StepsProps>(
  (
    {
      value: valueProp,
      defaultValue,
      onValueChange,
      completedValues = [],
      errorValues = [],
      linear = true,
      readOnly = false,
      size = 'md',
      orientation = 'vertical',
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const [internalValue, setInternalValue] = React.useState<string | undefined>(defaultValue)
    const isControlled = valueProp !== undefined
    const value = isControlled ? valueProp : internalValue

    const setValue = React.useCallback(
      (next: string) => {
        if (!isControlled) setInternalValue(next)
        onValueChange?.(next)
      },
      [isControlled, onValueChange],
    )

    const items = React.useMemo(() => flattenSteps(children), [children])

    const childValues = React.useMemo(() => {
      const vals: string[] = []
      items.forEach(child => {
        if (
          React.isValidElement(child) &&
          typeof child.props === 'object' &&
          child.props &&
          'value' in child.props
        ) {
          vals.push(String((child.props as { value: string }).value))
        }
      })
      return vals
    }, [items])

    const reachableValues = React.useMemo(
      () => computeReachableValues(childValues, completedValues),
      [childValues, completedValues],
    )

    const stepCount = items.filter(child => React.isValidElement(child)).length

    const ctxValue = React.useMemo<StepsContextValue>(
      () => ({
        value,
        completedValues: new Set(completedValues),
        errorValues: new Set(errorValues),
        reachableValues,
        linear,
        readOnly,
        size,
        orientation,
        setValue,
        total: stepCount,
      }),
      [value, completedValues, errorValues, reachableValues, linear, readOnly, size, orientation, setValue, stepCount],
    )

    // Interleave horizontal connectors between items
    const itemsWithIndex: React.ReactNode[] = []
    let position = 0

    items.forEach((child) => {
      if (!React.isValidElement(child)) {
        itemsWithIndex.push(child)
        return
      }
      position += 1
      const isLast = position === stepCount
      const cloned = React.cloneElement(
        child as React.ReactElement<StepItemInjectedProps>,
        { __isLast: isLast },
      )
      itemsWithIndex.push(
        <StepIndexContext.Provider key={child.key} value={position}>
          {cloned}
        </StepIndexContext.Provider>,
      )
      // Horizontal connectors are now INSIDE each StepItem,
      // not between items. No interleaving needed.
    })

    return (
      <StepsContext.Provider value={ctxValue}>
        <ol
          ref={ref}
          data-orientation={orientation}
          data-size={size}
          className={cn(stepsRootVariants({ orientation }), className)}
          {...props}
        >
          {itemsWithIndex}
        </ol>
      </StepsContext.Provider>
    )
  },
)
Steps.displayName = 'Steps'

// ── StepItem ──────────────────────────────────────────────────────────────

// Steps 內部 cloneElement 注入用的私有 props — 刻意「不」併入公開 StepItemProps:
// dunder 內部欄位不進 root API(consumer 無合法理由手動控制末項 connector / 間距),
// 也就不會被 barrel 匯出成公開型別。StepItem render body 以 intersection cast 內部讀取。
interface StepItemInjectedProps {
  __isLast?: boolean
}

export interface StepItemProps
  extends Omit<React.HTMLAttributes<HTMLLIElement>, 'value'> {
  value: string
  state?: 'error'
  disabled?: boolean
}

// @focus-suppress N — 不適用(不可操作 → 問題一);承擔者:li 根節點不可聚焦(可點的是裡面的 header)
const stepItemVariants = cva('group/step-item outline-none', {
  variants: {
    orientation: {
      // pb-6 on li provides spacing for next item; connector is absolute within li
      vertical: 'relative flex flex-col',
      // flex-1 等寬;Connector 在 item 內部(不是 items 之間的獨立元素)。
      // 最後一步 = 跟前面每一步一起分寬、但最多長到自己的自然寬(`last:max-w-max`):
      // - 寬度夠時:分到的寬 > 自然寬 → 夾在自然寬,多出來的由前面每一步(連接線)吃掉 = 修前 `last:flex-none` 的畫面,一模一樣;
      // - 放不下時:最後一步也縮、和前面每一步一樣寬,步驟名一起截斷。修前是 `last:flex-none last:shrink-0`(不准縮),
      //   最後一步名字長時前面每一步都被擠成「…」(steps.spec.md「水平版步驟名放不下」;user 2026-11-26 E12「照你建議」)。
      horizontal: 'flex-1 min-w-0 last:max-w-max',
    },
    size: {
      sm: 'text-body',
      md: 'text-body',
      lg: 'text-body-lg',
    },
  },
  defaultVariants: { orientation: 'vertical', size: 'md' },
})

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const StepItem = React.forwardRef<HTMLLIElement, StepItemProps>(
  ({ value, state: stateOverride, disabled = false, children, className, ...restProps }, ref) => {
    // __isLast 由 Steps root 經 cloneElement 私下注入(見 StepItemInjectedProps);以 intersection
    // cast 從 rest 讀出後解構掉,確保 dunder 不落到 DOM li,也不必污染公開 StepItemProps。
    const { __isLast = false, ...props } = restProps as typeof restProps & StepItemInjectedProps
    const steps = useStepsContext()
    const state = computeState(
      value,
      steps.value,
      steps.completedValues,
      steps.errorValues,
      steps.reachableValues,
      steps.linear,
      stateOverride,
    )
    const focused = value === steps.value
    // 純追蹤(readOnly):每一步都不可點、也都不是「鎖住」—— 沒有任何一步是使用者可以去的,禁止游標無從談起
    const locked = !steps.readOnly && isLocked(state, steps.linear, disabled)
    const clickable = !steps.readOnly && isClickable(state, steps.linear, disabled, focused)

    const activate = React.useCallback(() => {
      if (!clickable) return
      // 點 header 只做一件事:把 value 移到這一步;內容區跟著 value 走,沒有第二個狀態要切
      steps.setValue(value)
    }, [clickable, steps, value])

    const itemCtx = React.useMemo<StepItemContextValue>(() => ({
      value,
      state,
      focused,
      disabled,
      clickable,
      locked,
      isLast: __isLast,
      activate,
    }), [value, state, focused, disabled, clickable, locked, __isLast, activate])

    const isVertical = steps.orientation === 'vertical'
    // 這一步底下現在有沒有畫出內容區(垂直 + 目前那一步 + 寫了 <StepContent>;同 VerticalLayout 的 showContent)
    const showsContent = isVertical && focused && flattenChildren(children).some(
      (child) => React.isValidElement(child) && child.type === StepContent,
    )

    return (
      <StepItemContext.Provider value={itemCtx}>
        <li
          ref={ref}
          data-state={state}
          data-focused={focused || undefined}
          data-disabled={disabled || undefined}
          data-clickable={clickable || undefined}
          aria-current={focused ? 'step' : undefined}
          aria-disabled={disabled || undefined}
          className={cn(
            stepItemVariants({ orientation: steps.orientation, size: steps.size }),
            // 這一步 → 下一步(非末項):平常 24(pb-6,同垂直連接線地板 CONNECTOR_MIN_VERTICAL_PX);展開內容的那一步 = bottom 48 ——
            // 這一步的內容就是一塊 body 的收尾(layoutSpace.spec.md token 表 `--layout-space-bottom`「結論留白」;user 2026-10-21 A3「照你建議」= 甲)。
            // 最後一步不給,交給外層容器(否則放在 Dialog 裡會跟 body 底的 48 疊成 96)。閘 steps-content-follows-current (4)
            isVertical && !__isLast && (showsContent ? 'pb-[var(--layout-space-bottom)]' : 'pb-6'),
            // 禁止游標只給「鎖住」的步;目前那一步不可點但不是鎖住(isClickable 註解),而且它的內容區就在這個 li 裡,
            // 若用 !clickable 判,表單欄位上方會出現禁止符號(待辦總帳 N44)
            locked && 'cursor-not-allowed',
            className,
          )}
          {...props}
          // 垂直非末項的最小高度 = 圓 + 兩端縫 + 垂直線地板(見 CONNECTOR_MIN_VERTICAL_PX 註解);consumer 傳的 style 仍保留
          style={isVertical && !__isLast
            ? { minHeight: verticalItemMinHeight(steps.size), ...(props as { style?: React.CSSProperties }).style }
            : (props as { style?: React.CSSProperties }).style}
        >
          <StepItemLayout>{children}</StepItemLayout>
        </li>
      </StepItemContext.Provider>
    )
  },
)
StepItem.displayName = 'StepItem'

// ── StepItem internal layout ─────────────────────────────────────────────

function StepItemLayout({ children }: { children: React.ReactNode }) {
  const steps = useStepsContext()
  const item = useStepItemContext()

  let labelNode: React.ReactNode = null
  let descNode: React.ReactNode = null
  let contentNode: React.ReactNode = null
  // Fragment 包起來的名稱 / 說明 / 內容跟直接寫一樣(lib/flatten-children.ts)
  flattenChildren(children).forEach(child => {
    if (!React.isValidElement(child)) return
    if (child.type === StepLabel) labelNode = child
    else if (child.type === StepDescription) descNode = child
    else if (child.type === StepContent) contentNode = child
  })

  if (steps.orientation === 'horizontal') {
    return <HorizontalLayout label={labelNode} description={descNode} />
  }
  return (
    <VerticalLayout label={labelNode} description={descNode} content={contentNode} isLast={item.isLast} />
  )
}

// ── Clickable header ─────────────────────────────────────────────────────

// SR-only 狀態文字(2026-06-01 #25 a11y:indicator 是 aria-hidden 純視覺,故「第 N 步/共 M 步/狀態」
// 需經 sr-only span 給螢幕報讀器)住 ./step-status-text.ts,與 TreeView 步驟結果共用一份;換語言經 I18nProvider(見 StepItemHeader)

function StepItemHeader({ children, className, style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const item = useStepItemContext()
  const steps = useStepsContext()
  const index = React.useContext(StepIndexContext)
  // sr-only 讀屏文字:I18nProvider `steps.stepPosition`(句子)與 `steps.status<狀態>`(狀態字)→ DS 預設
  const { t } = useI18n()
  const statusText = useI18nLabels('steps', STEP_STATUS_TEXT, undefined, { keyPrefix: 'status' })
  const stepPosition = t('steps', 'stepPosition', (step: number, total: number, status: string) => `第 ${step} 步,共 ${total} 步,${status}`)
  // 「你就在這裡」= 不可點但不是鎖住(目前那一步;見 isClickable)。純追蹤(readOnly)沒有「跳過來」這件事,不需要持有焦點
  const isHere = !steps.readOnly && !item.clickable && !item.locked
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!item.clickable) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      item.activate()
    }
  }
  return (
    <div
      role={item.clickable ? 'button' : undefined}
      // 目前那一步 tabIndex=-1(不是 undefined):不進 Tab 序,但仍可持有焦點 ——
      // 鍵盤使用者在某一步按 Enter 跳過去時,焦點所在的這一列正好變成「目前那一步」;若它同時變成不可聚焦,
      // 瀏覽器依 HTML focus fixup 會把焦點丟回頁首,Tab 得從頭來。-1 讓焦點留在原地、下一個 Tab 照常往下走
      //(steps.spec.md「目前那一步可不可以點」;待辦總帳 N44)。
      tabIndex={item.clickable ? 0 : isHere ? -1 : undefined}
      onClick={item.clickable ? item.activate : undefined}
      onKeyDown={item.clickable ? onKeyDown : undefined}
      aria-disabled={item.disabled || undefined}
      // 沒有 aria-expanded / aria-controls(2026-09-30 拿掉,2026-07-05 `7e69aad7` 加的):header 不是開合鈕 ——
      // 點它是「跳到那一步」(value 移過去、內容跟著 value 走),不是切換一塊內容的顯示;WAI-ARIA disclosure 的
      // trigger 語意套在它身上會讓讀屏把導覽念成開合。目前那一步由 li 的 aria-current="step" 說出來
      // (出處在 steps.spec.md「A11y 預設」)。
      className={cn(
        // leading-compact:scanning-family header 行高 = 1.3(item-anatomy.spec.md「兩種閱讀模式」掃描模式 label 行高)。
        // 設在 header 而非 li 根 → prefix h-[1lh] + 水平 connector h-[1lh] + label(StepLabel 亦 leading-compact)
        // 全用 1.3 對齊;li 根 text-body(1.5,`stepItemVariants` 的 size 變體)留給 StepContent 的 reading 行高,不被
        // scanning 波及(避免 改A壞B)。對齊 MenuItem 把 leading-compact 放 row 容器之原則(item-anatomy.tsx `ROW_PADDING_BY_SIZE`)。
        'leading-compact',
        // 2026-09-07 修 WCAG 2.4.7:原本這裡是**無條件** `outline-none`,而下一行的
        // `focus-visible:outline-2` 只設寬度、樣式吃 `var(--tw-outline-style)` —— 被上面那個
        // outline-none 設成 none 之後,**那三個 focus-visible class 從寫下起就沒畫過任何東西**。
        // 可點的 header 有 role="button" + tabIndex={0} + onClick + onKeyDown(上方同一個 div 的四個屬性)= 可操作,
        // 依 focus-canonical「可操作就必須有可見焦點指示」必須畫。
        // 修法是把 outline-none 收進「不可點」那一支,並刪掉本地那三個 class —— 全域
        // `styles/base.css` 全域 `:focus-visible` 的 `outline: 2px solid var(--ring); outline-offset: 2px`
        // 與它們逐字等價,本地重寫一份只是把全域抄一遍(同 H1c 那類冗餘)。
        item.clickable
          ? 'cursor-pointer rounded-md'
          // 純追蹤(readOnly):不可聚焦、一般箭頭游標,沒有任何焦點框要畫
          : steps.readOnly
            ? undefined
          : isHere
            // 目前那一步:一般箭頭游標 —— 它不是被禁止,只是「你就在這裡」
            //(待辦總帳 N44;出處在 steps.spec.md「目前那一步可不可以點」)。
            // 不抑制焦點框:鍵盤跳過來時焦點停在這一列(見上方 tabIndex 註解),框照全域 :focus-visible 畫、rounded-md 給框圓角。
            ? 'rounded-md'
            // @focus-suppress N — 不適用(不可操作 → 問題一);承擔者:鎖住的步驟(停用 / linear 未解鎖)不可聚焦 → 問題一
            : 'outline-none cursor-not-allowed',
        className,
      )}
      style={style}
    >
      <span className="sr-only">{stepPosition(index, steps.total, statusText[item.state])}</span>
      {children}
    </div>
  )
}

// ── Vertical layout ──────────────────────────────────────────────────────

function VerticalLayout({
  label,
  description,
  content,
  isLast,
}: {
  label: React.ReactNode
  description: React.ReactNode
  content: React.ReactNode
  isLast: boolean
}) {
  const steps = useStepsContext()
  const item = useStepItemContext()
  // 內容區只跟著目前那一步(steps.spec.md「內容跟著目前那一步」):寫了 <StepContent> 的其他步不渲染,
  // header 也沒有任何開合狀態可切(沒有 chevron、沒有 aria-expanded)。
  const showContent = !!content && item.focused
  const indicatorBox = INDICATOR_BOX_WIDTH[steps.size]

  return (
    <>
      <StepItemHeader className="flex items-start gap-3">
        {/* Row prefix slot — 消費 item-anatomy <ItemPrefix>(h-[1lh] 對齊 label 第一行 SSOT);
            width = INDICATOR_BOX_WIDTH 固定欄寬,base justify-center 讓 sm dot 在欄內置中 */}
        <ItemPrefix style={{ width: indicatorBox }}>
          <StepIndicator />
        </ItemPrefix>
        <div className="flex-1 min-w-0 flex flex-col">
          {label}
          {description}
        </div>
      </StepItemHeader>
      {showContent && (
        // 步驟標題區 → 內容 = loose(md 16 / lg 24):標題 + 說明是這一步整組內容的標題,不是第一個內容的小標(user 2026-10-21 A4 甲)。
        // 每一步寫死同一個 loose、刻意不照塊數分支:同一個精靈每一步同一個距離,某一步剛好只有一個欄位也不改 tight
        // (layoutSpace.spec.md 規則 3「標題區 → 內容」第 1 題;user 2026-11-17 對 r12 第 1 題回「都照你建議，你的理由合理」= 選乙)。
        // 已發布版寫死 mt-3(md、lg 都 12);閘 steps-content-follows-current (3)。
        <div className="flex items-start gap-3 mt-[var(--layout-space-loose)]">
          <div className="shrink-0" style={{ width: indicatorBox }} />
          <div className="flex-1 min-w-0">{content}</div>
        </div>
      )}
      {!isLast && <VerticalConnectorLine />}
    </>
  )
}

// ── Vertical connector ───────────────────────────────────────────────────

function VerticalConnectorLine() {
  const steps = useStepsContext()
  const item = useStepItemContext()
  const isBlue = item.state === 'completed'
  const radius = INDICATOR_SIZE[steps.size] / 2
  const gap = CONNECTOR_GAP_PX

  return (
    <div
      aria-hidden
      data-steps-connector="vertical"
      className={cn(
        // leading-compact:connector 的 0.5lh 須跟 scanning label 同行高(1.3)→ 起點對齊 circle 中心
        // (circle 對齊 label 第一行;label 已 leading-compact)。否則 connector 繼承 li 根 1.5 → 0.5lh 偏大 → 起點偏低。
        'absolute w-px leading-compact',
        isBlue ? 'bg-info' : 'bg-border',
      )}
      style={{
        left: INDICATOR_BOX_WIDTH[steps.size] / 2,
        top: `calc(0.5lh + ${radius}px + ${gap}px)`,
        bottom: `calc(${radius}px - 0.5lh + ${gap}px)`,
      }}
    />
  )
}

// ── Horizontal layout ──────────────────────────────
//
// Connector 在 **item 內部**(不是 items 之間的獨立元素):
//   Step (flex-1): [indicator][gap][label][gap][──connector──]
//   Last step:     [indicator][gap][label]  (無 connector)
//
// Root: flex-row gap-3 → gap 只在 step items 之間
// Step items: flex-1 等寬(最後一步 flex-none 自然寬度)
//
// 等距保證:
//   label→connector gap = item 內 flex gap-3 = 12px
//   connector→next circle = root gap-3 = 12px
//   兩邊都是 12px ✓
//
// Description 在 step item 內(connector 下方),wrap 到 item 寬度 = 最長到連結線尾段 ✓
//
// **Description 也在可點的 header 裡**(2026-09-26,待辦總帳 N51):先前第二列放在 header 外面,
// 滑到描述上游標不是手形、點了也不會跳到那一步;垂直版的描述本來就在 header 裡 → 兩種排列不一致。
// 規格「指示點不是命中目標 —— 命中區 = 整列 header」的「整列」包含描述(steps.spec.md「Orientation」表下方)。
// 做法:header 改成直向兩列(第一列 indicator + label + connector,第二列 description),不另包一層可點的東西。

function HorizontalLayout({
  label,
  description,
}: {
  label: React.ReactNode
  description: React.ReactNode
}) {
  const item = useStepItemContext()
  const steps = useStepsContext()
  const isBlue = item.state === 'completed'
  const indicatorBox = INDICATOR_BOX_WIDTH[steps.size]

  return (
    <StepItemHeader className="flex flex-col">
      {/* Row 1: indicator + label + connector(在同一個 flex row) */}
      <div className="flex items-start gap-3">
        {/* Row prefix slot — 消費 item-anatomy <ItemPrefix>(h-[1lh] 對齊 label 第一行 SSOT)*/}
        <ItemPrefix>
          <StepIndicator />
        </ItemPrefix>
        {/* 步驟名:不長(多的寬給連接線)、可縮 —— 放不下時先縮它(StepLabel 在水平版單行截斷),連接線停在 CONNECTOR_MIN_HORIZONTAL_PX、圓不縮。
            修前這裡是 `shrink-0`(不准縮):字照原寬撐出去,連接線被推到下一步的圓上(2026-11-26 E12 480 寬實測)。 */}
        <div className="min-w-0">{label}</div>
        {/* Connector 在 item 內部,flex-1 填滿剩餘寬度 */}
        {!item.isLast && (
          // 一行高格子(styles/base.css `line-slot`):1px 的線置中在步驟名第一行;撐滿剩餘寬(flex-1)是這裡自己的版面
          <div className="line-slot flex-1" style={{ minWidth: CONNECTOR_MIN_HORIZONTAL_PX }} aria-hidden>
            <div data-steps-connector="horizontal" className={cn('h-px w-full', isBlue ? 'bg-info' : 'bg-border')} />
          </div>
        )}
      </div>
      {/* Row 2: description — 在 item 寬度內 wrap(含 connector 佔的空間);左緣對齊 label(indicator 欄寬 + gap-3)。
          `leading-normal`(1.5)= 搬進 header 之前這一列從 li 根(text-body / text-body-lg,皆 1.5)繼承的行高;
          header 自己是 leading-compact(StepItemHeader),不寫這一行這列會矮一截 —— N51 只改點擊範圍,畫面不變 */}
      {description && (
        <div className="min-w-0 leading-normal" style={{ paddingLeft: indicatorBox + 12 }}>
          {description}
        </div>
      )}
    </StepItemHeader>
  )
}

// ── StepIndicator ────────────────────────────────────────────────────────

function StepIndicator() {
  const steps = useStepsContext()
  const item = useStepItemContext()
  const { size, linear } = steps
  const { state, focused, disabled } = item

  if (size === 'sm') return <SmIndicator state={state} focused={focused} disabled={disabled} linear={linear} />
  return <MdLgIndicator size={size} state={state} focused={focused} disabled={disabled} linear={linear} />
}

// ── sm indicator: 8px dot in 24px 排版盒(SM_INDICATOR_BOX,不是命中區)──────

function SmIndicator({
  state,
  focused,
  disabled,
  linear,
}: {
  state: StepContentState
  focused: boolean
  disabled: boolean
  linear: boolean
}) {
  // sm current (linear) and reachable: hollow ring
  const isHollow = (state === 'current' && linear) || state === 'reachable'

  let dotStyle: React.CSSProperties
  if (isHollow) {
    dotStyle = {
      width: INDICATOR_SIZE.sm,
      height: INDICATOR_SIZE.sm,
      background: 'transparent',
      border: '2px solid var(--info-hover)',
      ...getOuterRingStyle(resolveRingColor(state, linear), focused),
    }
  } else {
    const dotBg =
      state === 'completed' ? 'var(--info)'
        : state === 'error' ? 'var(--error)'
          : state === 'current' && !linear ? 'var(--fg-disabled)'
            : 'var(--fg-disabled)' // upcoming + non-linear fallback

    dotStyle = {
      width: INDICATOR_SIZE.sm,
      height: INDICATOR_SIZE.sm,
      background: dotBg,
      ...getOuterRingStyle(resolveRingColor(state, linear), focused),
    }
  }

  return (
    <span
      aria-hidden
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: SM_INDICATOR_BOX, height: SM_INDICATOR_BOX }}
    >
      <span
        data-steps-indicator="sm"
        className={cn('block rounded-full', disabled && 'opacity-disabled')}
        style={dotStyle}
      />
    </span>
  )
}

// ── md/lg indicator: filled circle with number/icon ──────────────────────

function MdLgIndicator({
  size,
  state,
  focused,
  disabled,
  linear,
}: {
  size: StepsSize
  state: StepContentState
  focused: boolean
  disabled: boolean
  linear: boolean
}) {
  const diameter = INDICATOR_SIZE[size]
  const iconPx = INDICATOR_ICON_SIZE[size]

  let fillBg: string
  let contentColor: string

  switch (state) {
    case 'error':
      fillBg = 'var(--error)'
      contentColor = 'var(--on-emphasis)'
      break
    case 'completed':
      fillBg = 'var(--info)'
      contentColor = 'var(--on-emphasis)'
      break
    case 'current':
      if (linear) {
        fillBg = 'var(--info)'
        contentColor = 'var(--on-emphasis)'
      } else {
        fillBg = 'var(--secondary)'
        contentColor = 'var(--foreground)'
      }
      break
    case 'reachable':
      fillBg = 'var(--info)'
      contentColor = 'var(--on-emphasis)'
      break
    default: // upcoming
      if (linear) {
        fillBg = 'var(--muted)'
        contentColor = 'var(--fg-disabled)'
      } else {
        fillBg = 'var(--secondary)'
        contentColor = 'var(--foreground)'
      }
      break
  }

  return (
    <span
      aria-hidden
      data-steps-indicator={size}
      className={cn(
        'relative inline-flex items-center justify-center shrink-0 rounded-full',
        // 狀態切換(upcoming → current → completed)時的填色 / 數字色過渡;**不含 outline-color** ——
        // `transition-colors` 的清單含 outline-color(失敗記憶索引「量 focus 顏色不等 transition」),外環換色會拖 150ms。
        'font-medium leading-none transition-[color,background-color]',
        disabled && 'opacity-disabled',
      )}
      style={{
        width: diameter,
        height: diameter,
        background: fillBg,
        color: contentColor,
        // 2026-06-11 R2:對齊 spec canonical「indicator 數字與 label 同級」(steps.spec.md 狀態表 md=14/lg=16;spec 明文「之前寫小一號(md=12,lg=14)是錯的」)
        fontSize: size === 'lg' ? 'var(--font-body-lg-size)' : 'var(--font-body-size)', // @token-registry-ok: 值就是字級 token(steps.spec.md 狀態表 md 14 / lg 16),跟這個圓的幾何同一個 style 物件
        ...getOuterRingStyle(resolveRingColor(state, linear), focused),
      }}
    >
      <IndicatorContent state={state} iconPx={iconPx} />
    </span>
  )
}

function IndicatorContent({ state, iconPx }: { state: StepContentState; iconPx: number }) {
  if (state === 'completed') return <Check size={iconPx} strokeWidth={2.5} />
  if (state === 'error') return <X size={iconPx} strokeWidth={2.5} />
  return <StepNumber />
}

function StepNumber() {
  const index = React.useContext(StepIndexContext)
  return <span>{index}</span>
}

// ── StepLabel ────────────────────────────────────────────────────────────

export interface StepLabelProps extends React.HTMLAttributes<HTMLSpanElement> {}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const StepLabel = React.forwardRef<HTMLSpanElement, StepLabelProps>(
  ({ className, children, ...props }, ref) => {
    const { size, orientation } = useStepsContext()
    const { state, focused, disabled } = useStepItemContext()
    // 水平版單行截斷、直式折行(steps.spec.md「水平版步驟名放不下」)
    const horizontal = orientation === 'horizontal'

    return (
      <span
        ref={ref}
        data-steps-label=""
        className={cn(
          // leading-compact:scanning-family label 行高 = 1.3(item-anatomy.spec.md「兩種閱讀模式」);text-body utility
          // 自帶 lh:1.5,須顯式 leading-compact 蓋回 1.3,跟 MenuItem label(實測 14px/18px=1.3)一致。
          // 寫在字級後面、同一串:寫在前面時多數版本的 tailwind-merge 會刪掉它(同 Badge;test-line-anchor-utilities.mjs (4))
          'font-medium',
          // 水平:block 才量得到 clientWidth(同 dialog.tsx / tree-view.tsx 消費 TruncatedText 的寫法:外層留給 ref 與 props,
          // 截斷與量測在內層);直式:照舊折行
          horizontal ? 'block' : 'break-words',
          size === 'lg' ? 'text-body-lg leading-compact' : 'text-body leading-compact',
          disabled
            ? 'text-fg-disabled'
            : state === 'error'
              ? 'text-error-text'
              : focused
                ? 'text-foreground'
                : 'text-fg-secondary',
          className,
        )}
        {...props}
      >
        {/* 截斷只是畫面:完整名稱仍在 DOM 裡,header 的可及名稱念全名;提示只在真的被截斷時滑過才出現(TruncatedText 的 open 控制) */}
        {horizontal ? <TruncatedText display="block">{children}</TruncatedText> : children}
      </span>
    )
  },
)
StepLabel.displayName = 'StepLabel'

// ── StepDescription ──────────────────────────────────────────────────────

export interface StepDescriptionProps extends React.HTMLAttributes<HTMLSpanElement> {}

const StepDescription = React.forwardRef<HTMLSpanElement, StepDescriptionProps>(
  ({ className, children, style, ...props }, ref) => {
    const { size } = useStepsContext()
    const { disabled } = useStepItemContext()

    return (
      <span
        ref={ref}
        className={cn(
          // Steps 跟 MenuItem 同 scanning-family:sm/md = scanning(body+caption),lg = scanning-lg(body-lg+body-compact)
          size === 'lg'
            ? 'mt-[var(--item-gap-label-desc-scanning-lg)]'
            : 'mt-[var(--item-gap-label-desc-scanning)]',
          'leading-compact break-words',
          disabled ? 'text-fg-disabled' : 'text-fg-secondary',
          className,
        )}
        style={{
          fontSize: size === 'lg' ? 'var(--font-body-size)' : 'var(--font-caption-size)', // @token-registry-ok: 值就是字級 token;寫成 class 會被 tailwind-merge 跟文字色 class 判成同一組而吃掉(同 selection-item.tsx)
          ...style,
        }}
        {...props}
      >
        {children}
      </span>
    )
  },
)
StepDescription.displayName = 'StepDescription'

// ── StepContent ──────────────────────────────────────────────────────────

export interface StepContentProps extends React.HTMLAttributes<HTMLDivElement> {}

const StepContent = React.forwardRef<HTMLDivElement, StepContentProps>(
  ({ className, children, ...props }, ref) => {
    const { orientation } = useStepsContext()
    if (orientation === 'horizontal') return null
    return (
      <div
        ref={ref}
        className={cn('text-body text-foreground min-w-0', className)}
        {...props}
      >
        {children}
      </div>
    )
  },
)
StepContent.displayName = 'StepContent'

// ── Exports ──────────────────────────────────────────────────────────────

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const stepsMeta = {
  component: 'Steps',
  family: 2,
  variants: {},
  sizes: {
    sm: { px: 8, when: 'Sidebar / 緊湊 onboarding;indicator 8px dot' },
    md: { px: 24, when: '預設 — wizard / checkout / 註冊主流程;indicator 24px circle' },
    lg: { px: 32, when: 'Marketing 流程展示 / 重要 onboarding;indicator 32px circle' },
  },
  states: ['upcoming', 'reachable', 'current', 'completed', 'error'], // 2026-06-11 R2:content-state 模型(spec 狀態表),非 Phase-1 boilerplate 互動 states,
  tokens: {
    bg: ['bg-info'],
    fg: ['--fg-disabled', '--foreground', '--on-emphasis', 'text-error-text', 'text-fg-disabled', 'text-fg-secondary', 'text-foreground'],
    ring: [],
  },
} as const

export { Steps, StepItem, StepLabel, StepDescription, StepContent, stepsRootVariants, stepItemVariants }
