// 看板檢視頁範例的固定幾何(`_` 前綴 = 示範用的私有 helper,不進 index)。
// 照抄下游 Tasks `pages/work-items/board-layout.ts`:Tasks owner 2026-11-29 逐項指定,不隨密度變;看板的欄、格子、泳道都從這裡拿。
// 列高 = xs 按鈕高(--field-height-xs,24,不隨密度);分泳道時欄頭列 → 第一個泳道、泳道與泳道 = tight(_board-view.tsx)。
// 「固定不隨密度」是產品的客製(layoutSpace.spec.md「這些是預設;客製化」:在該行寫理由)。

/**
 * 欄寬(固定;Tasks owner 定「320 以上 336 以下找平衡」,並要 8 的倍數):
 * Tasks 實量(13 張卡片、標題平均 40 個字元)標題折成兩行的張數:320 → 8、328 → 7、336 → 6;336 = 範圍裡的 8 倍數中折行最少的。
 * 下限 308(卡片最後一列最常見的最長組合不截字)滿足。
 */
export const BOARD_COLUMN_WIDTH = 336

export const BOARD_LAYOUT = {
  /** 欄與欄(分泳道時格子與格子)的水平間距 8:跟看板裡面的 8 同一套節奏 */
  columnGap: 'gap-x-2', // @layout-space-magic-ok: 下游 Tasks owner 要欄距比 loose 小,取看板內部同一套的 8,固定不隨密度(照抄 2026-12-05)
  /** 欄 / 泳道裡的一格:淺灰底(bg-muted:靜態、不可互動的底)、一般元件圓角 */
  cell: 'flex flex-col rounded-md bg-muted',
  /** 欄頭外框:上下 8、左右 12 */
  header: 'px-3 py-2', // @layout-space-magic-ok: 下游 Tasks owner 指定看板欄頭上下 8、左右 12,固定不隨密度(照抄 2026-12-05)
  /** 欄頭那一列:高 = xs 按鈕高;圖示 16 → 字 8 */
  headerRow: 'flex h-[var(--field-height-xs)] min-w-0 items-center gap-2', // @layout-space-magic-ok: 下游 Tasks owner 指定圖示 → 字 8(照抄 2026-12-05)
  /** 格子的內容:左右下 8,卡片、卡片、新增鈕之間 8(欄頭已給上方的 8) */
  body: 'flex flex-col gap-2 px-2 pb-2', // @layout-space-magic-ok: 下游 Tasks owner 指定看板內距 8、卡片與按鈕間距 8,固定不隨密度(照抄 2026-12-05)
  /** 分泳道時的格子(欄頭在最上面那一列,格子裡沒有欄頭):四邊 8 */
  bodyAll: 'flex flex-col gap-2 p-2', // @layout-space-magic-ok: 同上,泳道的格子沒有欄頭,四邊都是 8(照抄 2026-12-05)
  /** 泳道 = 標題列 → 它底下那一列格子 8(同 layoutSpace.spec.md 規則 3「標題塊」的 8) */
  lane: 'flex flex-col gap-2', // @layout-space-magic-ok: 下游 Tasks owner 指定泳道標題列 → 格子 8(= 規則 3 標題塊;照抄 2026-12-05)
  /** 泳道標題裡可以點的那一塊(類型圖示 → 編號｜標題 8;點了打開那個 Task group 的詳情) */
  laneTitle: 'flex min-w-0 cursor-pointer items-center gap-2 text-left', // @layout-space-magic-ok: 下游 Tasks owner 指定泳道標題列裡圖示 → 字 8(照抄 2026-12-05)
  /** 泳道標題列:高 = xs 按鈕高(收合鈕);收合鈕 → 類型圖示 → 字之間 8 */
  laneHeader: 'flex h-[var(--field-height-xs)] min-w-0 items-center gap-2', // @layout-space-magic-ok: 下游 Tasks owner 指定泳道標題列高 24,列內元件之間 8(照抄 2026-12-05)
} as const

/**
 * 看板的橫向捲動區貼齊主區左右兩邊,頁面左右的 loose 放在捲動的內容裡:
 * 一開始第一欄跟上面的工具列對齊(離左邊 loose);捲動時欄一路滑到主區邊緣才被切掉;捲到最右才露出右邊的 loose。
 * 內距放在 `w-max` 的內容那一層(內容寬含左右內距),捲到最右時右邊的 loose 一定在。
 * 底部同一件事(BL-354):整頁那一層只在空狀態給下方的 loose,有看板時捲動區一路到主區底(橫向捲軸貼主區底),
 * 下方的 loose 在捲動的內容裡 —— 分泳道時接在最後一個泳道後面跟著捲;不分泳道時欄的最大高另扣掉這段(_board-view.tsx),
 * 欄最高停在離主區底 loose、看板整塊不會多出可上下捲的高。橫向捲軸浮在這段 loose 上,不蓋到欄 / 格子。
 */
export const BOARD_SCROLL_BLEED = {
  /** 捲動容器:抵掉整頁那一層的左右 loose,貼齊主區左右與底 */
  scroller: '-mx-[var(--layout-space-loose)]',
  /** 捲動的內容:左右、下 loose(跟著內容一起捲) */
  content: 'px-[var(--layout-space-loose)] pb-[var(--layout-space-loose)]',
} as const

/** 卡片裡的列內微距(卡片內距本身用 tight / loose token,鎖一般密度,見 _board-card.tsx) */
export const BOARD_CARD_LAYOUT = {
  /** 第一列(類型｜編號、頭像)→ 標題 */
  title: 'mt-1', // @layout-space-magic-ok: 下游 Tasks owner 指定卡片第一列 → 標題 4(照抄 2026-12-05)
  /** 標題 → 最後一列(狀態、優先級、到期日) */
  lastRow: 'mt-2', // @layout-space-magic-ok: 下游 Tasks owner 指定卡片標題 → 最後一列 8(照抄 2026-12-05)
  /** 圖示 → 字、優先級 Tag → 到期日 */
  inline: 'gap-1', // @layout-space-magic-ok: 下游 Tasks owner 指定卡片裡圖示 → 字、Tag → 日期 4(照抄 2026-12-05)
} as const
