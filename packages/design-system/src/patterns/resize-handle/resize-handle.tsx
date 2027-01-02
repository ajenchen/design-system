import { useLatest } from '@/design-system/hooks/effects'
import * as React from 'react'
import { cn } from '@/lib/utils'
import { hasModifier } from '@/design-system/lib/modifier-keys'
import { holdEscapeForDrag } from '@/design-system/lib/overlay-escape'

/**
 * ResizeHandle — drag-to-resize **完整 window-splitter widget**(2026-05-21 v1 視覺 primitive;
 * 2026-09-02 v2 升級為 value-driven:user 2026-09-02 19:44「我認為你仔細研究看雙方的使用是否是全然一致，若是的話務必變成同一個元件才能確保SSOT避免未來偏移才對」)。
 *
 * ── 定位 ──
 * 統一 DataTable 欄寬 / AppShell 四區(Menu、Right panel、AI agent,含兩種浮層)的命中區、cursor、視覺 line、
 * pointer 拖拉、鍵盤(←/→ 或 ↑/↓、Home/End)與 ARIA `separator` 契約。consumer 只持有尺寸 state,
 * 把 `value / min / max` 交進來,接 `onValueChange`(拖拉中 live + 鍵盤每步)/ `onValueCommit`(一次調整結束:
 * 放開且按下到放開有位移、鍵盤每步;**只點一下不 commit** —— AppShell「版面規則」§7)。
 *
 * ── 消費的 SSOT ──
 * - tokens: [--border-hover, --divider, --primary, --ring, --table-cell-py(只 DataTable consumer 用)]
 * - 幾何:7px 命中區(-3 外推)/ 1px line 距外緣 3px — 抽自 DataTable v11 既有 canonical
 * - a11y:WAI-ARIA window splitter(role=separator + aria-valuenow/min/max/valuetext + 方向鍵/Home/End)
 *
 * ── World-class 對照 ──
 * - VS Code sash(拖曳感應區預設 4px,`workbench.sash.size` 可調;鍵盤走 view 命令)(來源:https://github.com/microsoft/vscode/blob/d1a91b3af8869c37d4757aa959f0859b59c33265/src/vs/workbench/contrib/sash/browser/sash.contribution.ts#L36-L41 https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/windowsplitter/windowsplitter-pattern.html#L54-L67 https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/windowsplitter/windowsplitter-pattern.html#L92-L95)
 * - react-resizable-panels PanelResizeHandle(role=separator + 鍵盤 step)
 * - APG Window Splitter:Left/Right Arrow 移動垂直 splitter、Home/End 到極限(來源:https://github.com/microsoft/vscode/blob/d1a91b3af8869c37d4757aa959f0859b59c33265/src/vs/workbench/contrib/sash/browser/sash.contribution.ts#L36-L41 https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/windowsplitter/windowsplitter-pattern.html#L54-L67 https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/windowsplitter/windowsplitter-pattern.html#L92-L95)
 *
 * 方向語意:`position` 決定把手貼哪一緣,拖拉 delta 與方向鍵正負隨之——「箭頭往哪、邊緣就往哪」:
 * `end`(右緣/下緣)→ 往右/下 = 變大;`start`(左緣/上緣)→ 往左/上 = 變大。
 */
export interface ResizeHandleProps
  extends Omit<
    React.HTMLAttributes<HTMLSpanElement>,
    | 'role' | 'tabIndex' | 'aria-hidden' | 'aria-label' | 'aria-orientation'
    | 'aria-valuenow' | 'aria-valuemin' | 'aria-valuemax' | 'aria-valuetext' | 'onKeyDown'
  > {
  /** 拖拉方向:`horizontal` = 左右(欄寬 / 面板寬);`vertical` = 上下(列高 / 面板高)。 */
  direction: 'horizontal' | 'vertical'
  /** 把手貼哪一緣:`end` = 右 / 下(欄寬、sidebar 右緣);`start` = 左 / 上(右側面板左緣)。 */
  position?: 'start' | 'end'
  /** 目前尺寸 px(consumer 持有)。 */
  value: number
  /** 下限 px。 */
  min: number
  /** 上限 px;省略 = 無上限(不輸出 aria-valuemax、End 停用)。 */
  max?: number
  /** 鍵盤每步 px;預設 16。 */
  step?: number
  /** 無障礙名稱(APG:separator 必有 aria-label 或 aria-labelledby)。(來源:https://github.com/microsoft/vscode/blob/d1a91b3af8869c37d4757aa959f0859b59c33265/src/vs/workbench/contrib/sash/browser/sash.contribution.ts#L36-L41 https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/windowsplitter/windowsplitter-pattern.html#L54-L67 https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/windowsplitter/windowsplitter-pattern.html#L92-L95) */
  ariaLabel: string
  /** 指向被調整的 pane id(APG 建議;欄寬場景可省)。 */
  ariaControls?: string
  /** 停用:只畫線,無 role / tabIndex / cursor / 拖拉(DataTable「不可拖但要線」分支)。 */
  disabled?: boolean
  /**
   * 是否由本元件畫 **idle** 的 1px line;`false` = consumer 已自己畫 idle 線(eg. DataTable 面板邊界欄的凍結邊界線)。
   * 只影響 idle:hover(`border-hover`)與拖拉中(`primary`)的狀態色**永遠**由本元件畫在同一個像素上
   * —— 拖拉中 = primary 是規格,不因誰畫 idle 線而消失(2026-09-10 user 抓到釘選欄位 resize 時分隔線沒有變藍:
   * 面板邊界欄 `showLine=false` 連狀態線一起不畫)。預設 true。
   */
  showLine?: boolean
  /** line 起點 inset(horizontal 為 top / vertical 為 left);DataTable 用 `var(--table-cell-py)`。 */
  lineInsetStart?: string
  /** line 終點 inset(bottom / right)。 */
  lineInsetEnd?: string
  /** 拖拉中每次移動 + 鍵盤每步(live)。 */
  onValueChange: (next: number) => void
  /**
   * 一次調整結束時一次:放開(pointerup / pointercancel)**且放開點與按下點的距離不是 0**;鍵盤每步亦視為 commit。
   * 只點一下沒有拖(或拖出去又回到原點放開、拖到一半按 `Esc`)不算調整,不發(2026-10-14 AppShell「版面規則」§7:寬度紀錄只記使用者真的調整過的寬;
   * 判準看放開點與按下點的距離,不數 pointermove —— `AGENTS.md`「失敗記憶索引」拖曳 vs 點擊)。
   */
  onValueCommit?: (final: number) => void
  /**
   * 拖拉開始 / 結束(`true` / `false`)。結束一定會發,不管這次有沒有 commit —— consumer 用它收掉「拖拉中」的暫時狀態
   * (只點一下、或拖出去又回到原點放開時不會有 commit,沒有這個訊號 consumer 會一直以為還在拖)。鍵盤調整不經過這裡。
   */
  onDraggingChange?: (dragging: boolean) => void
  /**
   * 按下把手時把 pointerdown **擋在把手這裡**,不讓祖先收到(預設 false)。只給「祖先另有 pointerdown 使用者、會把這一下當成自己的手勢」的
   * consumer 打開 —— DataTable 欄寬:表頭格掛著 dnd-kit 欄位拖曳,不擋的話拉欄寬會變成拖欄位。
   * 預設不擋(2026-10-14 審查抓到):擋下的 pointerdown 也到不了 document,Radix DismissableLayer 靠 document 上那一下把「按在層裡」的旗標歸零;
   * 旗標沒歸零,下一次點浮層外會被當成點在裡面 —— Menu 浮層拖過把手之後點外面收不起來(AppShell「版面規則」§3、D:26)。
   */
  isolatePointerDown?: boolean
  /**
   * 同一條邊界另外畫的一段:一樣拖得動,但不進 Tab、讀屏不念 —— 鍵盤與讀屏已經有主要那一顆,同一件事不念兩次。
   * 例:DataTable 標頭分組,沒有分組的欄上面留空那一段(欄名那一列已經有它的欄寬把手)。預設 false。
   */
  pointerOnly?: boolean
}

const DEFAULT_STEP = 16
const HIT_ZONE = 7
const HIT_OUTSET = 3

export const ResizeHandle = React.forwardRef<HTMLSpanElement, ResizeHandleProps>(
  (
    {
      direction,
      position = 'end',
      value,
      min,
      max,
      step = DEFAULT_STEP,
      ariaLabel,
      ariaControls,
      disabled,
      showLine = true,
      lineInsetStart,
      lineInsetEnd,
      onValueChange,
      onValueCommit,
      onDraggingChange,
      isolatePointerDown = false,
      pointerOnly,
      className,
      style: extraStyle,
      onPointerDownCapture,
      ...restProps
    },
    ref,
  ) => {
    const isHorizontal = direction === 'horizontal'
    const sign = position === 'end' ? 1 : -1
    const [dragging, setDragging] = React.useState(false)
    const latest = useLatest({ value, min, max, onValueChange, onValueCommit, onDraggingChange })

    const clamp = React.useCallback((next: number) => {
      const upper = latest.current.max
      return Math.max(latest.current.min, upper == null ? next : Math.min(upper, next))
    }, [latest])

    const handlePointerDownCapture = (e: React.PointerEvent<HTMLSpanElement>) => {
      onPointerDownCapture?.(e)
      if (disabled || e.button !== 0) return
      // stopPropagation 只在 consumer 要求時(`isolatePointerDown`:DataTable 欄寬,不讓 dnd-kit 欄位拖曳搶到 pointerdown);
      // 一律擋會連 document 都收不到這一下,Radix 浮層的「按在層裡」旗標就不歸零(見 prop 說明)。preventDefault:防選字 / 捲動。
      if (isolatePointerDown) e.stopPropagation()
      e.preventDefault()
      const target = e.currentTarget
      const { pointerId } = e
      const start = isHorizontal ? e.clientX : e.clientY
      const startValue = latest.current.value
      let emitted = false
      let cancelled = false
      try {
        target.setPointerCapture(pointerId)
      } catch {
        /* 舊瀏覽器無 pointer capture:仍靠 window 事件 */
      }
      setDragging(true)
      latest.current.onDraggingChange?.(true)
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId || cancelled) return
        const current = isHorizontal ? ev.clientX : ev.clientY
        emitted = true
        latest.current.onValueChange(clamp(startValue + (current - start) * sign))
      }
      const finish = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', finish)
        window.removeEventListener('pointercancel', finish)
        try {
          target.releasePointerCapture(pointerId)
        } catch {
          /* noop */
        }
        if (cancelled) return
        const current = isHorizontal ? ev.clientX : ev.clientY
        if (current !== start) {
          // 有位移 = 一次調整:最後一格 live + commit
          const final = clamp(startValue + (current - start) * sign)
          latest.current.onValueChange(final)
          latest.current.onValueCommit?.(final)
        } else if (emitted) {
          // 拖出去又回到原點放開:畫面回到起點,但不算調整、不 commit(「版面規則」§7)
          latest.current.onValueChange(startValue)
        }
        end()
      }
      const end = () => { release(); setDragging(false); latest.current.onDraggingChange?.(false) }
      // Esc = 取消:回到開始拖的尺寸、不 commit。手指還按著,監聽與 pointer capture 留到放開 —— 先放掉的話,放開那一下會點到旁邊的東西
      const release = holdEscapeForDrag(() => {
        cancelled = true
        if (emitted) latest.current.onValueChange(startValue)
        end()
      })
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', finish)
      window.addEventListener('pointercancel', finish)
    }

    const onKeyDown = (e: React.KeyboardEvent<HTMLSpanElement>) => {
      if (disabled || hasModifier(e)) return
      const decrease = isHorizontal ? 'ArrowLeft' : 'ArrowUp'
      const increase = isHorizontal ? 'ArrowRight' : 'ArrowDown'
      let next: number | null = null
      // 「箭頭往哪、邊緣就往哪」:end 把手 → 往右/下 = 變大;start 把手 → 往左/上 = 變大。
      if (e.key === decrease) next = clamp(value - step * sign)
      else if (e.key === increase) next = clamp(value + step * sign)
      else if (e.key === 'Home') next = min
      else if (e.key === 'End' && max != null) next = max
      if (next == null) return
      e.preventDefault()
      e.stopPropagation()
      onValueChange(next)
      onValueCommit?.(next)
    }

    // 命中區用 inline style(7px 是 primitive constant 非 token;避免 Tailwind v4 arbitrary class dev quirk)。
    // `z-1`(2026-09-10,class 而不是 inline style,消費端 className 的 z-* 仍可覆寫):外側 3px 跨到鄰居的盒子上,
    // 鄰居若是 DOM 順序在後的 positioned 元素(DataTable 的每個 header cell 都是 `relative`)會蓋住它 → 把手只剩自己這側 4px
    // 可點;disabled 把手沒有行為,不該攔截鄰居的點擊 → pointer-events-none。世界級同做法:AG Grid
    // `.ag-header-cell-resize{position:absolute;z-index:2;width:8px;right:-3px}`(https://unpkg.com/ag-grid-community/styles/ag-grid.css)、
    // MUI X `columnSeparator` `position:'absolute', zIndex:30, right:-5`(https://github.com/mui/mui-x/blob/master/packages/x-data-grid/src/components/containers/GridRootStyles.ts)、
    // VS Code `.monaco-sash{position:absolute;z-index:35}`(https://github.com/microsoft/vscode/blob/main/src/vs/base/browser/ui/sash/sash.css)。
    // 消費端另要保證容器不用 `overflow:hidden` 裁掉這 3px(見 DataTable header cell)。
    const hitZoneStyle: React.CSSProperties = isHorizontal
      ? {
          position: 'absolute',
          top: 0,
          bottom: 0,
          width: HIT_ZONE,
          ...(position === 'end' ? { right: 0, marginRight: -HIT_OUTSET } : { left: 0, marginLeft: -HIT_OUTSET }),
          cursor: disabled ? undefined : 'col-resize',
          touchAction: disabled ? undefined : 'none',
        }
      : {
          position: 'absolute',
          left: 0,
          right: 0,
          height: HIT_ZONE,
          ...(position === 'end' ? { bottom: 0, marginBottom: -HIT_OUTSET } : { top: 0, marginTop: -HIT_OUTSET }),
          cursor: disabled ? undefined : 'row-resize',
          touchAction: disabled ? undefined : 'none',
        }

    // 1px line:idle divider / hover border-hover / dragging primary(disabled 恆 divider)。
    // showLine=false:idle 透明(消費端自己畫 idle 線),hover / 拖拉的狀態色仍畫在同一個像素上;disabled + showLine=false 才完全不畫。
    const lineColorClass = dragging
      ? 'bg-primary'
      : disabled
        ? 'bg-divider'
        : showLine
          ? 'bg-divider group-hover/resize:bg-[var(--border-hover)]'
          : 'bg-transparent group-hover/resize:bg-[var(--border-hover)]'

    const lineStyle: React.CSSProperties = isHorizontal
      ? {
          position: 'absolute',
          width: 1,
          top: lineInsetStart ?? 0,
          bottom: lineInsetEnd ?? 0,
          ...(position === 'end' ? { right: HIT_OUTSET } : { left: HIT_OUTSET }),
        }
      : {
          position: 'absolute',
          height: 1,
          left: lineInsetStart ?? 0,
          right: lineInsetEnd ?? 0,
          ...(position === 'end' ? { bottom: HIT_OUTSET } : { top: HIT_OUTSET }),
        }

    return (
      <span
        ref={ref}
        {...restProps}
        {...(disabled || pointerOnly ? { 'aria-hidden': true } : {
          role: 'separator',
          'aria-orientation': isHorizontal ? 'vertical' : 'horizontal',
          'aria-label': ariaLabel,
          'aria-controls': ariaControls,
          'aria-valuenow': Math.round(value),
          'aria-valuemin': min,
          'aria-valuemax': max,
          'aria-valuetext': `${Math.round(value)}px`,
          tabIndex: 0,
        })}
        data-resizing={dragging ? '' : undefined}
        onPointerDownCapture={handlePointerDownCapture}
        onKeyDown={onKeyDown}
        style={{ ...hitZoneStyle, ...extraStyle }}
        className={cn(
          'group/resize',
          !disabled && 'z-1 select-none focus-visible:focus-ring-inset',
          disabled && 'pointer-events-none',
          className,
        )}
      >
        {/* hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板;SSOT = tokens/motion/motion.spec.md) */}
        {(showLine || !disabled) && <span aria-hidden className={cn(lineColorClass)} style={lineStyle} />}
      </span>
    )
  },
)
ResizeHandle.displayName = 'ResizeHandle'
