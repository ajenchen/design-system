/**
 * @internal — 只給 dropdown-menu.tsx 的 DropdownMenuItem `asChild` 用,不進元件出口(gen-component-indexes 看檔頭 10 行的這個記號排除)。
 * 選單項就是使用端傳的那個元素(`<a href>`、router Link,BL-669):角色、反白、鍵盤合到它身上,圖示、字、行尾那一列放進它裡面。
 * 本檔決定三件事:哪個元素能當選單項、補哪些樣子才跟一般選單項一樣、那一列怎麼放進去。規則 dropdown-menu.spec.md「Item 類型」。
 * 2026-12-24 從 dropdown-menu.tsx 拆出(該檔已在 scripts/gates/static/code-quality-audit.mjs 的 800 行上限)。
 *
 * ── 消費的 SSOT ──
 * - patterns/element-anatomy(`ROW_TEXT_PADDING`)與 `--item-px`:一列的上下留白、字級、左右留白(MenuItem 用的同一組)
 * - ./dropdown-menu-disabled-reason(`blockDisabledSelect`):停用的項目按了不做事
 */
import * as React from 'react'
import { cn } from '@/lib/utils'
import { ROW_TEXT_PADDING, type RowSize, type RowTextKind } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { blockDisabledSelect } from './dropdown-menu-disabled-reason'

export interface OwnElementProps {
  /**
   * 選單項就是包進來的那個元素(`<a href>`、router Link、按鈕):點它、反白後按 Enter 都由它自己做。換頁交給連結,`onSelect` 裡再換一次會換兩次。
   * 列高、留白與整列寬跟一般選單項一樣。自己畫字、不收 `children` 的元件(`<NavItem label="設定" />`)裝不下那一列:圖示、說明與行尾由它自己畫。
   */
  asChild?: boolean
}

type OwnElement = React.ReactElement<{ children?: unknown }>

/** 能當選單項的元素。不是元素、或是 Fragment(收不到角色與事件)→ null,照一般選單項畫。 */
export function ownElementOf(asChild: boolean | undefined, children: React.ReactNode): OwnElement | null {
  return asChild && React.isValidElement(children) && children.type !== React.Fragment ? (children as OwnElement) : null
}

/** 自己畫字、沒有收 children 的元件(`<NavItem label="設定" />`):列放不進去。原生標籤一定放得進去。 */
const drawsItself = (own: OwnElement) => typeof own.type !== 'string' && own.props.children == null

/**
 * 一般選單項是 div,本來就整列寬、字靠左;`<a>` 不佔整列、`<button>` 只有字那麼寬而且置中,兩樣都要寫出來。
 * 自己畫字的元件裡面沒有那一列,留白與字級補在它身上。不整組搬 `menuItemVariants`:它帶 `focus-visible` 的框,鍵盤開選單後滑鼠滑過會多一圈
 * (選單項的框由 dropdown-menu.tsx `radixCursorClass` 判)。
 */
export function ownElementClass(own: OwnElement | null, size: RowSize, readingMode: RowTextKind = 'scanning') {
  return own && cn('block w-full text-start', drawsItself(own) && ['px-[var(--item-px,var(--field-px))]', ROW_TEXT_PADDING[readingMode][size]])
}

/**
 * 把那一列放進使用端的元素:字是函式的(React Router `<NavLink>{({ isActive }) => …}</NavLink>`)照樣交函式,列包在它回的字外面。
 * 停用時元素自己的 onClick 不跑、連結不換頁 —— Radix 合併事件時元素自己的先跑,選單項那一層擋不到。
 */
export function fillOwnElement(own: OwnElement, disabled: boolean | undefined, rowOf: (label: React.ReactNode) => React.ReactElement) {
  const { children: label } = own.props
  const guard = (disabled ? { onClick: blockDisabledSelect } : undefined) as OwnElement['props'] | undefined
  if (drawsItself(own)) return React.cloneElement(own, guard)
  const filled = typeof label === 'function' ? (...args: unknown[]) => rowOf((label as (...a: unknown[]) => React.ReactNode)(...args)) : rowOf(label as React.ReactNode)
  return React.cloneElement(own, { ...guard, children: filled })
}
