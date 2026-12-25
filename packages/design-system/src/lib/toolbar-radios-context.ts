import * as React from 'react'

/**
 * @internal — 工具列宿主(Toolbar、Calendar 工具列)此刻的 role;不在工具列裡 = null(keyboard-model-canonical.md「工具列:整條一站 + ← →」)。
 * 裡面的單選分段(SegmentedControl)收到 `toolbar`:Tab 停點全交出來(外框不停、每一項先 -1),外框標 `data-toolbar-radios`,每一項改當工具列的控件 ——
 * 停點與 ← → / Home / End 歸工具列、↑ ↓ 在同一組裡繞(`resolveToolbarKey` 的 radioIndex;工具列在捕獲階段先處理並擋掉預設,Radix 自己的方向鍵就不動作)。
 * 照 W3C APG Toolbar 範例:「because Left Arrow and Right Arrow are needed by the parent toolbar, they are not captured by the radio group.」
 *(https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/examples/toolbar/)。收到 `group`(每顆一站)時分段照它自己的鍵盤(每組一站、← → 在組裡)。
 * 兩種身分只換停點、不換結構:結構一換,整組重掛、焦點掉到頁面。
 *
 * React 的 context 會穿過傳送門,DOM 不會:從工具列打開的浮層(`lib/overlay-portal.tsx`)一律設回 null,否則浮層裡的分段把停點交給管不到它的工具列,
 * 鍵盤走不到。獨立成一檔是因為每個浮層都 import 傳送門,不該連工具列的鍵盤一起帶進打包。
 */
export const ToolbarRadiosContext = React.createContext<'toolbar' | 'group' | null>(null)
