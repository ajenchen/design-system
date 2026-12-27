/**
 * @internal — 只給 dropdown-menu.tsx 的 DropdownMenuItem `asChild` 用,不進元件出口(gen-component-indexes 看檔頭 10 行的這個記號排除)。
 * 選單項怎麼接使用端傳的元素(連結、router Link、按鈕);規則 dropdown-menu.spec.md「Item 類型」。
 * 2026-12-24 從 dropdown-menu.tsx 拆出(該檔已在 scripts/gates/static/code-quality-audit.mjs 的 800 行上限)。
 *
 * 兩條路,看那個元素裝不裝得下一列:
 *   · 裝得下 → 選單項就是它(BL-669):角色、反白、鍵盤合到它身上,圖示、字、行尾放進它裡面。
 *   · 裝不下 → 照一般選單項畫,它放在字的位置;點這一列或按 Enter 時替使用者按它。0.1.0-beta.167 所有 `asChild` 都這樣畫,
 *     但沒有替它按,連結點不到。
 * 兩條路按下去都一樣:元素自己的 onClick 一次、`onSelect` 一次、選單關;要留著選單在 `onSelect` 裡 preventDefault。
 *
 * ── 消費的 SSOT ──
 * - ./dropdown-menu-disabled-reason(`blockDisabledSelect`):停用的項目按了不做事
 */
import * as React from 'react'
import { cn } from '@/lib/utils'
import { blockDisabledSelect } from './dropdown-menu-disabled-reason'

export interface OwnElementProps {
  /**
   * 選單項是使用端的元素(`<a href>`、router Link、按鈕):點這一列、反白後按 Enter 都由它自己做。換頁交給連結,`onSelect` 裡再換一次會換兩次。
   * 列高、留白、圖示與行尾都跟一般選單項一樣。
   */
  asChild?: boolean
}

type OwnElement = React.ReactElement<{ children?: unknown; className?: unknown; style?: unknown; onClick?: React.MouseEventHandler; ref?: React.Ref<unknown> }>
type AnyFunction = (...args: unknown[]) => unknown

/** 接得到 ref 的型別:原生標籤、forwardRef、lazy;memo 看它包的那一個。函式元件(React 18)與 class 元件接不到 DOM 節點,方向鍵就停不到它。 */
const takesRef = (type: unknown): boolean =>
  typeof type === 'string' || (typeof type === 'object' && type !== null && (!('type' in type) || takesRef(type.type)))
/** 自己畫字、沒有收 children 的元件(`<NavItem label="設定" />`)裝不下那一列;原生標籤一定放得進去。 */
const holdsRow = (own: OwnElement) => takesRef(own.type) && (typeof own.type === 'string' || own.props.children != null)

/** React 19 的 ref 在 props、18 在元素上;讀錯那一邊會警告。 */
export const refOf = (own: React.ReactElement<{ ref?: React.Ref<unknown> }>) => (parseInt(React.version, 10) >= 19 ? own.props.ref : (own as { ref?: React.Ref<unknown> }).ref)
/** 值是函式(React Router `<NavLink>` 的 children / className / style)→ 仍是函式,對它回的東西做同一件事。 */
const through = (value: unknown, change: (result: unknown) => unknown) =>
  typeof value === 'function' ? (...args: unknown[]) => change((value as AnyFunction)(...args)) : change(value)

/** className / style 是函式的元素:Radix Slot 會把它們接成字串、攤成物件,函式就壞了 —— 由這一層收下 Slot 合好的,再包成函式交回去。 */
const FunctionStyled = React.forwardRef<unknown, { own: OwnElement; className?: string; style?: React.CSSProperties }>(({ own, className, style, ...merged }, ref) =>
  React.cloneElement(own, {
    ...merged,
    ref,
    className: through(own.props.className, (mine) => cn(className, mine as string)),
    style: through(own.props.style, (mine) => ({ ...style, ...(mine as React.CSSProperties) })),
  }))
FunctionStyled.displayName = 'DropdownMenuItemFunctionStyled'

/** 裡面真的要按的那一個:連結或按鈕(外面可能還包一層),找不到就是最外層那一個。 */
const pressable = (holder: HTMLElement | null) => holder?.querySelector('a[href], button') ?? holder?.firstElementChild
const blockInside = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation() }

interface OwnElementPlan {
  /** 選單項就是那個元素(交給 Radix 的 `asChild`) */
  isItem: boolean
  className?: string
  itemProps: <P extends { onClick?: React.MouseEventHandler<HTMLDivElement> }>(props: P) => P
  fill: (rowOf: (label: React.ReactNode) => React.ReactElement) => React.ReactNode
}

export function useOwnElement(asChild: boolean | undefined, children: React.ReactNode, disabled: boolean | undefined): OwnElementPlan {
  const holder = React.useRef<HTMLSpanElement>(null)
  const relaying = React.useRef(false)
  // 沒有 asChild、或傳的不是一個元素 → 一般選單項
  if (!asChild || !React.isValidElement(children)) {
    return { isItem: false, itemProps: (props) => props, fill: (rowOf) => rowOf(children) }
  }
  const own = children as OwnElement
  if (!holdsRow(own)) {
    // 按到列、或直接按到裡面那個元素(讀屏、自動測試),都替另一邊補按一次;裡面那一下不往上傳,兩邊就各只跑一次。
    // Cmd / Ctrl 等按鍵照帶,連結照樣開新分頁
    const relay = (to: Element | null | undefined, { ctrlKey, metaKey, shiftKey, altKey }: React.MouseEvent) => {
      if (relaying.current) return
      relaying.current = true
      to?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, ctrlKey, metaKey, shiftKey, altKey }))
      relaying.current = false
    }
    return {
      isItem: false,
      itemProps: (props) => ({ ...props, onClick: (e: React.MouseEvent<HTMLDivElement>) => { props.onClick?.(e); if (!e.defaultPrevented) relay(pressable(holder.current), e) } }),
      fill: (rowOf) => rowOf(
        <span ref={holder} role="presentation" className="contents" onClickCapture={disabled ? blockInside : undefined}
          onClick={(e) => { e.stopPropagation(); relay(e.currentTarget.closest('[role^="menuitem"]'), e) }}>{own}</span>),
    }
  }
  return {
    isItem: true,
    // 一般選單項是 div,本來就整列寬、字靠左;`<a>` 不佔整列、`<button>` 只有字那麼寬而且置中,兩樣都要寫出來
    className: 'block w-full text-start',
    itemProps: (props) => props,
    fill: (rowOf) => {
      // Radix 合併事件時元素自己的 onClick 先跑。停用時它不能跑、連結不換頁,選單項那一層擋不到,換掉它。
      // 沒停用時,它擋掉瀏覽器換頁(改用程式換頁)不等於不選這一項:Radix 看到 defaultPrevented 就不選、不關,所以跑完還原(瀏覽器那一份照樣是擋掉的)
      const ownClick = own.props.onClick
      const onClick = disabled ? blockDisabledSelect : ownClick && ((e: React.MouseEvent) => { ownClick(e); e.defaultPrevented = false })
      const replaced = { onClick, children: through(own.props.children, (label) => rowOf(label as React.ReactNode)) }
      return typeof own.props.className === 'function' || typeof own.props.style === 'function'
        ? <FunctionStyled {...own.props} {...replaced} own={own} ref={refOf(own)} className={undefined} style={undefined} />
        : React.cloneElement(own, replaced)
    },
  }
}
