/**
 * @internal — 浮層的陰影何時畫回本體(只給用 `elevation-200-apart` 的浮層;styles/base.css「浮層陰影自己一層」)。
 * 那一層是 `position: fixed` 的 `::before`,以外面的定位框為準、照抄本體的底色。產品在本體寫了別的樣子(外距、位移、百分比寬、
 * 半透明底、色條、框、模糊、陰影……),兩層就對不起來。哪些會對不起來列不完,所以反過來判:只有確定不影響的寫法
 *(`SAFE_CLASS` / `SAFE_STYLE`,跟外殼自己本來就有的 class)照舊拆兩層,其餘一律由本體自己畫,樣子跟沒拆時一樣。
 * 代價只有那一個浮層:旁邊開始捲動要等主執行緒。
 */

import type { CSSProperties } from 'react'

import { cn } from './utils'

/** 內距、固定寬、裁切、文字。帶條件前綴的(`hover:` 等)不算 */
const SAFE_CLASS = /^(?:p[xytrblse]?-\S+|(?:text|font|leading|tracking|whitespace|break)-\S+|w-(?:\d+(?:\.5)?|auto|fit|max|\[\d+(?:\.\d+)?(?:px|rem)\])|overflow-(?:hidden|auto|clip))$/
/** 固定的寬。帶 `%` 的以定位框為準,本體縮了、陰影那一層不會跟 */
const SAFE_STYLE = /^(?:width|minWidth|maxWidth)$/

/** @internal — 產品改過樣子,陰影要由本體自己畫。`surface` = 這個浮層自己的外殼 class(可以不只一份);產品照抄的那幾個不算改過 */
export function needsOwnShadow(className?: string, style?: CSSProperties, surface = ''): boolean {
  const own = new Set(surface.split(/\s+/))
  return (
    (className ?? '').split(/\s+/).some((one) => one && !own.has(one) && !SAFE_CLASS.test(one)) ||
    Object.entries(style ?? {}).some(([key, value]) => value !== undefined && !key.startsWith('--') && !(SAFE_STYLE.test(key) && !String(value).includes('%')))
  )
}

/** @internal — 陰影寫在 class 裡的浮層用這支。換完再合併一次:產品的 `shadow-*` 跟一般陰影怎麼取代,照平常的規則 */
export function withOwnShadow(classes: string, className?: string, style?: CSSProperties, surface = ''): string {
  return needsOwnShadow(className, style, surface) ? cn(classes.replace('elevation-200-apart', 'shadow-[var(--elevation-200)]')) : classes
}

/** @internal — 陰影寫在行內的浮層用這支(提示、動作選單):產品的陰影類 class 沒有作用,`style` 或帶 `!` 的才蓋得過。`style` 放在產品的 `style` 前面 */
export function inlineOwnShadow(className?: string, style?: CSSProperties): { className?: string; style?: CSSProperties } {
  return needsOwnShadow(className, style) ? { style: { boxShadow: 'var(--elevation-200)' } } : { className: 'elevation-200-apart' }
}
