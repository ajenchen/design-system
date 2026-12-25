/**
 * @internal — `inert` 的傳法依 React 主版本(peer range >=18),全 DS 一份(2026-12-22 由 MenuItem / Popover / Sidebar 三份合一)。
 * React 18 視 inert 為不認得的屬性 —— boolean true 會被丟掉(只有警告,屬性不落 DOM),要傳空字串;React 19 起 inert 是內建的 boolean prop ——
 * 空字串反而觸發警告而且當成 false(無障礙靜默失效)。執行期判定一次,兩版都真的落 inert 屬性(WM patch-package 吸收 2026-07-30;WM React 19 實證空字串失效)。
 */

import { version } from 'react'

export const INERT_SPREAD = (Number.parseInt(version, 10) >= 19 ? { inert: true } : { inert: '' }) as object
