#!/usr/bin/env node
// meta-test for overlay-placement-ssot-invariant —— 現況必綠 + 對照組(--selftest:HoverCard collisionPadding 改回 12、DropdownMenu align 預設改回 'start'、
// 子選單拿掉 collisionPadding、Tooltip side 沒有預設值、內容元素沒接 useOverlayPlacement / 多掛一次、元件直接呼叫擺放算式、新檔匯入 Radix 錨定浮層、
// DatePicker 拿掉 FieldMenuAlignScope、使用處新寫死 side / align 沒登記、使用處寫死 sideOffset / 看不出來源的 collisionPadding、寫死的值表過期列 / 次數不符 必紅;
// 讀 overlay-geometry 常數、轉傳參數、常數物件表、範例檔 必綠;overlay-geometry 匯出不見 / 規格表標記不見 → 量具失效 —— 條數以閘自己印的為準)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/overlay-placement-ssot-invariant.mjs')
