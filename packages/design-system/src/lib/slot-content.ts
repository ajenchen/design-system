/**
 * @internal — 「這個位置有沒有東西要畫」的唯一判準(2026-12-20 BL-766;0.1.0-beta.168 BL-370 規格核對必修 2 在 menu-item.tsx 先立,本檔收成共用)。
 *
 * 不進 root barrel:只給 DS 元件內部用;產品照常傳 ReactNode,不需要讀它。
 *
 * `null` / `undefined` / `false` 都算沒有 —— `badge={n > 0 && <Badge/>}` 這種常見寫法,條件不成立時傳進來的是 `false`。
 * 元件判「要不要組這個位置、要不要包容器 / 分隔線 / 預留空間、要不要切版面模式」只用這一個判準;
 * 用 `x != null` 判的話 `false` 會被當成有東西,多包出一個空的容器(Button / Chip / Tabs 的行尾容器 `inline-flex gap-1`、
 * 標頭的分隔線、整列換成分頁欄模式…)。傳 `false` 的 DOM 必須等於沒傳(`scripts/tests/test-slot-content-false.mjs` 逐元件比)。
 *
 * 讀者:MenuItem / DropdownMenuItem 行尾、Button / Chip / Tabs / SegmentedControl 的字與行尾、DataTableCellContent 說明、
 * ChromeHeader / SurfaceHeader 的插槽、Notice 分隔線、AppShell 的 agent / 右側面板底部區 / 標頭操作、Calendar 行事曆來源列操作、
 * Command 快捷鍵、AgentPanel 進行中步驟、SelectMenu 底部區、Checkbox / Switch / RadioGroup 的字(全部清單由上面那支測試的型別掃描列出)。
 */

import type * as React from 'react'

/** 這個位置有沒有東西要畫:`null` / `undefined` / `false` 都算沒有。 */
export function hasSlotContent(node: React.ReactNode): boolean {
  return node != null && node !== false
}
