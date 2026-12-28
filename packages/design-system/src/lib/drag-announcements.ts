// ═══════════════════════════════════════════════════════════════════════════
// Drag announcements — 拖曳的螢幕閱讀器播報 SSOT
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼有這個檔**(2026-09-07):
// 全 DS 有 4 個 `DndContext`(TreeView、DataTable 列/欄、排序面板、欄位顯示面板),
// 先前**沒有任何一個**傳過 `accessibility` prop(grep 排除 stories = 0 命中),
// 於是四處全部吃 dnd-kit 的英文預設播報(`core.esm.js:44-72`),而且是從它自己的
// 生命週期發的 —— **不知道我們的守衛已經 return、根本沒重排**,會播假的成功訊息。
//
// 這一份是四處共用的播報 SSOT。措辭沿用 DS 既有的 reorder 播報 canonical
// (`TreeView` 的 `DEFAULT_REORDER_ANNOUNCEMENTS`,tree-view.tsx)的句型,
// 不另創語氣。
//
// **念什麼:名稱 + 位置,沒有名稱只念種類 + 位置,永不念內部 id**(2026-12-01,BL-085;研究 158 D2 甲 ——
// user 2026-12-01 決策頁「決策頁其他的部分照你建議」(協調者轉述),取代 BL-085 原建議「沒給才退回 id」)。
// 修前四處都念 dnd-kit 的 `active.id`(例「已提起列『row_8f3a』」),對使用者沒有意義。
// 名稱與位置由呼叫端從自己的資料找(`describe` 與 `DragOutcome`),這裡不碰 id。
// 句型同 TreeView 鍵盤重排「…，第 n 項，共 m 項」(tree-view.tsx `DEFAULT_REORDER_ANNOUNCEMENTS` 註解:
// 「非視覺使用者靠『第 n 項，共 m 項』建立位置模型」);MUI X 的欄重排播報同型(「Column ${columnName} moved to position
// ${formatNumber(position)} of ${formatNumber(total)}.」,https://github.com/mui/mui-x/blob/136da894f25ed817b34982ef745fa0a0600483d8/packages/x-data-grid/src/constants/localeTextConstants.ts#L326-L327 )。
//
// **字經 I18nProvider 換**(componentKey `drag-announcements`;2026-12-01,BL-085):句子是函式鍵(參數 = 種類字、名稱、位置),
// 種類字(列 / 欄位 / 排序條件 / 項目)與操作說明也是鍵;不傳 = 下方預設(繁中)。
//
// **誠實回報結果是本模組的核心契約**:`onDragEnd` 必須由呼叫端提供「有沒有真的
// commit」的判定,沒 commit 就播「未變更」。dnd-kit 的 dispatch 順序是
// `handler?.(event)` 先跑、`dispatchMonitorEvent`(播報)後跑(`core.esm.js:3166-3170`
// 實查),所以呼叫端在自己的 `onDragEnd` 內設 ref,這裡讀它即可 —— 不重算一次
// 判定,避免兩份邏輯漂移。
//
// **契約邊界(必須知道)**:這裡的「已移動」意思是**元件已經送出重排、而且自己的守衛
// 全部通過**。它**看不到**消費者的 handler 有沒有真的把新順序寫回 state ——
// 播報是同步回傳的字串,那時 React 還沒 re-render,量不到結果。
// 所以受控的 `columnOrder` / 資料順序**必須列全**;漏列的那一欄會讓消費者的
// handler 靜默 `return prev`,而螢幕閱讀器仍聽到「已移動」。
// 2026-09-07 錨:ColumnReorder story 的 columnOrder 漏了 `seller`(畫面 7 欄、state 6 個),
// 拖到該欄時就是這個情況;已修 story,並由 `scripts/gates/browser/drag-runtime-contract.mjs` 守著。
//
// **播報的禮貌等級 = polite,不是 assertive**(2026-09-27,待辦總帳 OE10):
// dnd-kit 6.3.1 自己的 live region 寫死 `aria-live="assertive"`
// (`@dnd-kit/accessibility` LiveRegion 的 `ariaLiveType = "assertive"`,`DndContext` 沒有任何 prop 能改),
// 拖曳中每移到一個落點就打斷螢幕閱讀器正在唸的句子。WAI-ARIA 1.2 對 `assertive` 的定義:
// "Indicates that updates to the region have the highest priority and should be presented to the user immediately."
// 並明文 "don't use the assertive value unless the interruption is imperative"
// (<https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-live>,
// 轉述 <https://www.w3.org/TR/wai-aria-1.2/#aria-live>)。拖曳的落點回饋不是「必須打斷」的事 ——
// DS 內自己的先例也是這麼判的:TreeView 鍵盤重排的區域是 polite(tree-view.tsx)、Toast 只有 error / warning
// 才 assertive(toast.tsx)、Alert 同(alert.tsx)。所以 `useDragAccessibility` 把文字寫進**本檔自己的 polite 區域**,
// 交給 dnd-kit 的那份永遠是空字串(它的 assertive 區域因此一個字都不會唸)。
// 世界級並非一致(react-beautiful-dnd 的 announcer 是 assertive),這裡依 DS 內既有 canonical(M23)取 polite。
//
// **操作說明也一併改掉**:dnd-kit 預設的 `screenReaderInstructions.draggable`
// ("To pick up a draggable item, press the space bar…")會被掛到每一顆把手的 `aria-describedby`,
// 四個 DndContext 先前全部唸英文。
//
// **提起與操作說明講同一組鍵**(2026-12-01,BL-085 part miss158-10):修前提起時說「放開或按 Enter 放下」、操作說明說
// 「再按空白鍵放下」。dnd-kit 6.3.1 KeyboardSensor 的預設鍵:`start: [Space, Enter]`、`cancel: [Esc]`、`end: [Space, Enter, Tab]`
// (`@dnd-kit/core` 6.3.1 dist/core.esm.js `defaultKeyboardCodes`;DS 的感測器都沒改 `keyboardCodes`)→ 兩句都寫「空白鍵或 Enter」
// 【AI 推導 2026-12-01】(Tab 也會放下,但它同時移走焦點,不當成操作方式教)。

import { useLatest } from '@/design-system/hooks/effects'
import * as React from 'react'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { claimEscape, escapeLayerProps, type EscapeLayerProps } from '@/design-system/lib/overlay-escape'
import { formatCount } from './format-count'

/**
 * 被拖的東西是什麼:DS 認得的五種(字經 I18nProvider `drag-announcements.kindRow` / `kindColumn` / `kindSort` / `kindItem` / `kindTab` 換),
 * 或產品自己的種類字 `{ text }`(已經是使用者的語言,原樣念;例:Tabs 範例的「檢視」)。
 * `'tab'` = 分頁列上直接拖曳的分頁(TabsList `enableReorder`,2026-12-01 BL-061)。
 */
export type DragItemKind = 'row' | 'column' | 'sort' | 'item' | 'tab' | { text: string }

/** 拖曳結果。`null` = 沒有真的重排(被守衛擋下 / 使用者放在原位)。 */
export interface DragOutcome {
  /** 被移動的東西是什麼(同 `DragAnnouncementArgs.kind`) */
  kind: DragItemKind
  /** 被移動者的可讀名稱(產品給的名字);沒有就不給 —— 播報只念種類與位置,**不得填內部 id** */
  name?: string
  /** 放下後在同一層的位置(1-based);算不出來(例:放進收合的資料夾,子項還沒掛上)時不給 */
  position?: number
  /** 同一層的總數(與 `position` 一起給) */
  count?: number
  /**
   * 放到哪裡 —— 換了容器 / 上層才給;同一個容器裡重排不給(不給 = 只念名稱與位置)。**不得填內部 id**。兩種寫法:
   * - **字串** = 放下到另一個容器時那個容器的可讀名稱(看板的欄名;2026-12-03,BL-184 下游回報
   *   「Moved P9-4 to In progress」)→ 念 `moved`「…到『X』」。容器沒有名字就不給。
   * - **`{ parent }`** = 樹狀搬移換了上層(DataTable `onRowMove` 2026-12-04 BL-084;TreeView 指標放下 2026-12-06 BL-250 乙)→ 念 `movedToParent`:
   *   `parent: { name }` = 放到那一列底下(`name` 是產品給的名字,沒有就不給)、`parent: null` = 放到最上層。
   * `position` / `count` 是放下之後那一層(新容器 / 新上層底下)的位置與總數。
   */
  destination?: string | { parent: { name?: string } | null }
}

/** 被拖的東西 / 拖到的落點的可讀資訊(`describe` 回傳;任一欄位沒有就不給,播報就不念它)。 */
export interface DragItemInfo {
  /** 產品給的名字(不得填內部 id) */
  name?: string
  /** 此刻在同一層的位置(1-based) */
  position?: number
}

/** dnd-kit 傳給播報的 active / over 形狀(只取我們用得到的部分)。 */
export interface DragItemRef {
  id: string | number
  data?: { current?: Record<string, unknown> }
}

/**
 * 播報與操作說明的字(I18nProvider componentKey `drag-announcements`;不傳 = 下方 `DRAG_ANNOUNCEMENT_DEFAULT_LABELS`)。
 * 句子的參數:`kind` = 已解析的種類字(`kindRow` 等,或產品的 `{ text }`)、`name` = 名稱(沒有就是 undefined)、
 * `position` / `count` = 1-based 位置與同層總數(算不出來就是 undefined)。
 */
export interface DragAnnouncementLabels {
  /** 種類字:表格的列 */
  kindRow: string
  /** 種類字:表格的欄(表頭拖曳、欄位顯示面板) */
  kindColumn: string
  /** 種類字:排序面板的一條排序 */
  kindSort: string
  /** 種類字:其他可拖的項目(TreeView) */
  kindItem: string
  /** 種類字:分頁列上的分頁(TabsList `enableReorder`) */
  kindTab: string
  /** 用鍵盤提起(抓取模式 `keyboard: 'grab'`):教移動與放下的鍵 */
  pickedUp: (args: { kind: string; name?: string }) => string
  /**
   * 用指標提起(`keyboard: 'tab-list'` / `'none'`,或這一趟 `pickedUpByPointer`)—— 只念放開放下、Esc 取消,不教抓取模式的鍵
   *(2026-12-01 規格核對:分頁列沒有 dnd-kit 鍵盤抓取模式,念「用方向鍵移動,按空白鍵或 Enter 放下」= 內容不實)
   */
  pickedUpPointer: (args: { kind: string; name?: string }) => string
  /**
   * 拖到某一項上(`name` = 那一項的名字,沒有時用 `position`)。`placement` = 放下後會在那一項之前 / 之後
   *(只有可排序清單 `sortable: true` 算得出來;其他情境不給,念「的位置」)。2026-12-01 前念「上方」,水平清單與往下拖都不對(BL-171)。
   */
  movedOver: (args: { name?: string; position?: number; placement?: 'before' | 'after' }) => string
  /** 拖到不能放的地方 */
  notOverTarget: string
  /** 放下了但沒有重排(守衛擋下 / 放回原位) */
  unchanged: string
  /** 放下、已重排(`destination` = `DragOutcome.destination` 是字串時那個容器的名字,同一個容器裡重排是 undefined;BL-184) */
  moved: (args: { kind: string; name?: string; destination?: string; position?: number; count?: number }) => string
  /**
   * 放下、換了上層(`DragOutcome.destination` 是 `{ parent }`:樹狀搬移,DataTable `onRowMove`,2026-12-04 BL-084)。
   * `parent` = 新上層的名字(沒有名字就是 undefined)、`topLevel` = 放到最上層;`position` / `count` = 新上層底下第幾項、共幾項。
   */
  movedToParent: (args: { kind: string; name?: string; parent?: string; topLevel: boolean; position?: number; count?: number }) => string
  /** 取消(Esc) */
  canceled: (args: { kind: string; name?: string }) => string
  /** 每顆把手 `aria-describedby` 指到的操作說明(抓取模式:dnd-kit KeyboardSensor,`keyboard: 'grab'`) */
  instructions: string
  /** 分頁列的操作說明(`keyboard: 'tab-list'`:Ctrl+Shift+Page Up / Page Down 每按一下移一格;drag-canonical.md「情境 → 鍵位」) */
  tabListInstructions: string
  /**
   * 只有指標拖曳的操作說明(`keyboard: 'none'`:鍵盤沒有拖曳操作,改走產品自己的另一條路,例:看板卡片「⋯」選單裡的「移到…」;
   * drag-canonical.md「情境 → 鍵位」)—— 只說指標怎麼拖,不教任何鍵(2026-12-05,下游回報:看板只能用指標拖,前兩種說明都不對)
   */
  pointerInstructions: string
}

/** 預設字(繁中)。2026-12-01 前寫死在 `createDragAnnouncements` 裡、念內部 id;句子結構改成「名稱 + 位置」【AI 推導 2026-12-01,依 D2 甲】。 */
export const DRAG_ANNOUNCEMENT_DEFAULT_LABELS: DragAnnouncementLabels = {
  kindRow: '列', // i18n-allow: DS 預設(I18nProvider drag-announcements 可換)
  kindColumn: '欄位', // i18n-allow: DS 預設
  kindSort: '排序條件', // i18n-allow: DS 預設
  kindItem: '項目', // i18n-allow: DS 預設
  kindTab: '分頁', // i18n-allow: DS 預設
  pickedUp: ({ kind, name }) => `已提起${kind}${name ? `『${name}』` : ''}，用方向鍵移動，按空白鍵或 Enter 放下，按 Esc 取消`, // i18n-allow: DS 預設
  pickedUpPointer: ({ kind, name }) => `已提起${kind}${name ? `『${name}』` : ''}，拖到要放的位置後放開，按 Esc 取消`, // i18n-allow: DS 預設
  // 「之前 / 之後」同 React Aria 中文字表 insertBefore「插入至「{itemText}」之前」/ insertAfter「…之後」(與方向無關,水平 / 垂直都對);
  // 算不出前後時念「的位置」【AI 推導 2026-12-01,BL-171】
  movedOver: ({ name, position, placement }) => {
    const where = placement === 'before' ? '之前' : placement === 'after' ? '之後' : '的位置' // i18n-allow: DS 預設
    return name ? `移到『${name}』${where}` : position ? `移到第 ${formatCount(position)} 項${where}` : '移到可放置的位置' // i18n-allow: DS 預設
  },
  notOverTarget: '目前不在可放置的位置', // i18n-allow: DS 預設
  unchanged: '未變更順序', // i18n-allow: DS 預設
  // 放到另一個容器念「到『X』」(BL-184);同 React Aria 中文字表 dropOnItem「放置在「{itemText}」上」以落點容器名稱為句子的受詞
  //(https://github.com/adobe/react-spectrum/blob/cdffc68fd13db922ddbf497d94d1c6d83e0bb1c5/packages/react-aria/intl/dnd/zh-TW.json#L21)【AI 推導 2026-12-03】
  moved: ({ kind, name, destination, position, count }) =>
    `已移動${kind}${name ? `『${name}』` : ''}${destination ? `到『${destination}』` : ''}${position && count ? `，第 ${formatCount(position)} 項，共 ${formatCount(count)} 項` : ''}`, // i18n-allow: DS 預設
  // 換了上層才念上層:放到某一列底下念它的名字(沒有名字念「另一列底下」)、放到最上層念「最上層」【AI 推導 2026-12-04,BL-084】
  movedToParent: ({ kind, name, parent, topLevel, position, count }) =>
    `已移動${kind}${name ? `『${name}』` : ''}到${topLevel ? '最上層' : parent ? `『${parent}』底下` : '另一列底下'}${position && count ? `，第 ${formatCount(position)} 項，共 ${formatCount(count)} 項` : ''}`, // i18n-allow: DS 預設
  canceled: ({ kind, name }) => `已取消移動${kind}${name ? `『${name}』` : ''}，回到原位`, // i18n-allow: DS 預設
  instructions: '按空白鍵或 Enter 提起，用方向鍵移動，再按空白鍵或 Enter 放下；按 Esc 取消。', // i18n-allow: DS 預設
  tabListInstructions: '按 Ctrl+Shift+Page Up 把分頁往左移，按 Ctrl+Shift+Page Down 往右移。', // i18n-allow: DS 預設
  // 句型照 pickedUpPointer「拖到要放的位置後放開」;不念 Esc —— 取消在提起句裡念,那一刻才用得到【AI 推導 2026-12-05】
  pointerInstructions: '按住拖到要放的位置後放開。', // i18n-allow: DS 預設
}

/** 操作說明念哪一組鍵(`DragAnnouncementArgs.keyboard`;每種情境的鍵位 → drag-canonical.md「情境 → 鍵位」) */
type DragKeyboardMode = 'grab' | 'tab-list' | 'none'

/**
 * 每一種 `keyboard` 念哪一句提起句、哪一段操作說明(唯一對照;`createDragAnnouncements` 與 `useDragAccessibility` 都查這張表)。
 * 只有抓取模式(`'grab'`)用鍵盤提起時,提起句才教移動 / 放下鍵;其餘兩種都只有指標拖曳,提起句只念放開放下、Esc 取消。
 */
const KEYBOARD_WORDING = {
  grab: { pickedUp: 'pickedUp', instructions: 'instructions' },
  'tab-list': { pickedUp: 'pickedUpPointer', instructions: 'tabListInstructions' },
  none: { pickedUp: 'pickedUpPointer', instructions: 'pointerInstructions' },
} as const satisfies Record<DragKeyboardMode, { pickedUp: keyof DragAnnouncementLabels; instructions: keyof DragAnnouncementLabels }>

/** 種類 → 已解析的種類字 */
function kindText(kind: DragItemKind, labels: DragAnnouncementLabels): string {
  if (typeof kind === 'object') return kind.text
  switch (kind) {
    case 'row': return labels.kindRow
    case 'column': return labels.kindColumn
    case 'sort': return labels.kindSort
    case 'item': return labels.kindItem
    case 'tab': return labels.kindTab
  }
}

/** 名字只收非空字串(空字串 = 沒有名字) */
const textOf = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)
const nameOf = (info: DragItemInfo | undefined) => textOf(info?.name)

export interface DragAnnouncementArgs {
  /**
   * 讀取「這一趟到底有沒有 commit」。由呼叫端在自己的 onDragEnd 內設定。
   * `'pending'` = 寫回還沒有結果(產品的寫回回呼回了 Promise):放下那一刻不念,結果出來後呼叫端用 `announceMoved` / `announceUnchanged` 念
   * (2026-12-06 BL-257 (b),DataTable `onRowMove` / `onRowReorder`)。
   */
  getOutcome: () => DragOutcome | null | 'pending'
  /**
   * 被拖曳者的種類,用於 onDragStart / onDragCancel 的措辭。
   *
   * 同一個 `DndContext` 可能拖不只一種東西(DataTable 的列與欄共用一個),
   * 所以也接受一個函式,由 `active.data.current.type` 決定當下該說什麼。
   * 2026-09-07 錨:寫死字串時 DataTable 起始說「已提起**項目**」、結束說「已移動**欄位**」,
   * 同一趟拖曳用了兩個名字。
   */
  kind: DragItemKind | ((active: DragItemRef) => DragItemKind)
  /**
   * 被拖的東西 / 拖到的落點叫什麼、此刻在第幾項(提起、移過、取消時念;2026-12-01,BL-085)。
   * 呼叫端從自己的資料找(列名、欄名、項目名);沒有就回 undefined 或不給 —— 播報只念種類(與位置)。**永不念 dnd-kit 的 id**。
   */
  describe?: (item: DragItemRef) => DragItemInfo | undefined
  /**
   * dnd-kit 讀屏節點(操作說明 + 它自己的播報區)要掛的位置(dnd-kit `accessibility.container`);不傳 = dnd-kit 預設就地接在
   * DndContext 子節點之後。DataTable 傳表格外框之前的浮層宿主,讓這些不佔版面的節點不變成容器自判底距看到的「最後一個東西」
   * (2026-11-27,PR #174 CI layout-body-edges;經這裡傳而不是在呼叫端拆開 accessibility,`drag-announcement-invariant` 認得的是整份交給 dnd-kit)。
   */
  container?: HTMLElement | null
  /**
   * 這是一條可排序清單(`@dnd-kit/sortable` `useSortable`:移過某一項 = 搶它的位置)—— 移過時依兩者此刻的位置念「之前 / 之後」
   *(`describe` 要給 `position`)。不傳 = 樹 / 表格這類落點另有規則的情境,念「的位置」(2026-12-01,BL-171)。
   */
  sortable?: boolean
  /**
   * 操作說明念哪一組鍵(`drag-canonical.md`「情境 → 鍵位」):`'grab'`(預設)= dnd-kit KeyboardSensor 抓取模式(`instructions`);
   * `'tab-list'` = 分頁列,Ctrl+Shift+Page Up / Page Down 每按一下移一格(`tabListInstructions`;TabsList `enableReorder`);
   * `'none'` = 鍵盤沒有拖曳操作、只能用指標拖(`pointerInstructions`;例:看板卡片,鍵盤走卡片選單的「移到…」,感測器只掛指標)。
   * 後兩種的提起句都念 `pickedUpPointer`(只念放開放下、Esc 取消)。
   */
  keyboard?: DragKeyboardMode
  /**
   * 這一趟是不是用指標提起的(提起那一刻問一次;呼叫端在 DndContext 的 `onDragStart` 記:`'clientX' in event.activatorEvent`)。
   * 是 → 提起句念 `pickedUpPointer`:用指標拖著時方向鍵、空白鍵、Enter 都沒有作用。操作說明不受影響。不傳 = 只看 `keyboard`。
   */
  pickedUpByPointer?: () => boolean
}

/** 位置 / 總數只收正整數(其他 = 算不出來,不念) */
const positiveInt = (n: number | undefined) => (typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : undefined)

/**
 * 建立一組 dnd-kit 播報(字 = `labels`,不傳 = 繁中預設;`useDragAccessibility` 傳的是經 I18nProvider 解析好的那一份)。
 *
 * 用法:
 * ```tsx
 * const outcomeRef = React.useRef<DragOutcome | null>(null)
 * const announcements = React.useMemo(
 *   () => createDragAnnouncements({ getOutcome: () => outcomeRef.current, kind: 'row', describe: (item) => ({ name: nameOfRow(item.id) }) }),
 *   [],
 * )
 * // handleDragEnd 開頭 `outcomeRef.current = null`,真的 commit 時才設值(含放下後的位置與總數)
 * <DndContext onDragEnd={handleDragEnd} accessibility={{ announcements }}>
 * ```
 */
/** 已重排的那一句(放下後與鍵盤每按即移共用) */
function movedText(outcome: DragOutcome, labels: DragAnnouncementLabels): string {
  const position = positiveInt(outcome.position)
  const count = positiveInt(outcome.count)
  const placed = position !== undefined && count !== undefined && position <= count
  const base = { kind: kindText(outcome.kind, labels), name: nameOf(outcome), position: placed ? position : undefined, count: placed ? count : undefined }
  // `destination` 一個欄位兩種寫法(見 DragOutcome):`{ parent }` = 樹狀搬移換了上層、字串 = 另一個容器的名字
  const tree = typeof outcome.destination === 'object' && outcome.destination !== null ? outcome.destination : undefined
  if (tree) return labels.movedToParent({ ...base, parent: tree.parent ? nameOf(tree.parent) : undefined, topLevel: tree.parent === null })
  return labels.moved({ ...base, destination: textOf(outcome.destination) })
}

export function createDragAnnouncements({ getOutcome, kind, describe, sortable = false, keyboard = 'grab', pickedUpByPointer, labels = DRAG_ANNOUNCEMENT_DEFAULT_LABELS }: DragAnnouncementArgs & { labels?: DragAnnouncementLabels }) {
  const kindOf = (active: DragItemRef) => kindText(typeof kind === 'function' ? kind(active) : kind, labels)
  const info = (item: DragItemRef) => describe?.(item)
  return {
    // 提起句照這一趟實際能用的操作念:用指標提起,或沒有抓取模式(`'tab-list'` / `'none'`)→ 不教方向鍵 / 空白鍵 / Enter
    onDragStart: ({ active }: { active: DragItemRef }) =>
      labels[pickedUpByPointer?.() ? 'pickedUpPointer' : KEYBOARD_WORDING[keyboard].pickedUp]({ kind: kindOf(active), name: nameOf(info(active)) }),
    /** 回傳 undefined = 這一則不念(落點是被拖的那一項自己) */
    onDragOver: ({ active, over }: { active: DragItemRef; over: DragItemRef | null }): string | undefined => {
      if (!over) return labels.notOverTarget
      // 落點 = 被拖的那一項自己(可排序清單一提起,dnd-kit 第一則 onDragOver 就是它):不念 ——
      // 修前念「移到『自己』上方」,把剛念的「已提起…,用方向鍵移動」蓋掉(BL-171 (a))
      if (String(over.id) === String(active.id)) return undefined
      const target = info(over)
      const here = sortable ? positiveInt(info(active)?.position) : undefined
      const there = positiveInt(target?.position)
      const placement = here !== undefined && there !== undefined ? (here < there ? 'after' : 'before') : undefined
      return labels.movedOver({ name: nameOf(target), position: there, placement })
    },
    onDragEnd: () => {
      const outcome = getOutcome()
      // 寫回還沒有結果 → 這一刻不念(undefined;呼叫端結果出來再念)
      if (outcome === 'pending') return undefined
      // **關鍵**:沒 commit 就誠實說沒變,不能沿用 dnd-kit 的「已放到 X」。
      if (!outcome) return labels.unchanged
      return movedText(outcome, labels)
    },
    onDragCancel: ({ active }: { active: DragItemRef }) =>
      labels.canceled({ kind: kindOf(active), name: nameOf(info(active)) }),
  }
}

/**
 * dnd-kit 掛在每顆把手 `aria-describedby` 上的操作說明的**預設值**(繁中;取代 dnd-kit 的英文預設)。
 * `useDragAccessibility` 交給 dnd-kit 的是經 I18nProvider `drag-announcements.instructions` 解析後的那一份。
 */
export const DRAG_SCREEN_READER_INSTRUCTIONS = /* @__PURE__ */ (() => ({
  draggable: DRAG_ANNOUNCEMENT_DEFAULT_LABELS.instructions,
}))()

type DragAnnouncements = ReturnType<typeof createDragAnnouncements>

/**
 * 四個 `DndContext` 共用的無障礙接線:**播報 + polite 區域 + 操作說明**(字經 I18nProvider `drag-announcements`)。
 *
 * 用法:
 * ```tsx
 * const drag = useDragAccessibility({ getOutcome: () => outcomeRef.current, kind: 'row', describe: (item) => ({ name: …, position: … }) })
 * <DndContext sensors={…} onDragEnd={…} accessibility={drag.accessibility}>
 *   {children}
 *   {drag.liveRegion}
 * </DndContext>
 * ```
 * `accessibility.announcements` 的四個函式把句子寫進 `liveRegion`(role=status、aria-live=polite)後
 * **回傳空字串**:dnd-kit 只在回傳值非 null 時寫進它自己的 assertive 區域,空字串寫進去也沒有東西可唸。
 * `liveRegion` 必須渲染在 DOM 裡(放在 DndContext 內外都可以);沒渲染 = 螢幕閱讀器整趟拖曳無聲,
 * 靜態閘 `scripts/gates/browser/drag-announcement-invariant.mjs` 會抓。
 *
 * **拖曳中的 `Esc` 只取消拖曳**(2026-10-01;規則 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」
 * 表的「拖曳中」列,`drag-canonical.md` invariant 8):dnd-kit 的 KeyboardSensor 把 `Esc` 當取消鍵(`@dnd-kit/core` 6.3.1 `defaultKeyboardCodes.cancel`)、
 * PointerSensor 在 document 上聽 `Esc` 取消指標拖曳 —— 它們**都不看 `defaultPrevented`**,所以拖曳一定會被取消;問題是同一下還會被外層的
 * Popover / Dialog 關掉(排序面板 / 欄位面板裡鍵盤搬條件時按 `Esc`,2026-10-01 實測一下少兩層),DataTable 自己的 `Esc`(清格游標)也會跟著動。
 * 把 `escapeLayer` spread 到裝著可拖項目的容器(排序面板的清單、欄位面板的清單、DataTable 表格根、TreeView 根):
 *   - 拖曳中(onDragStart → onDragEnd / onDragCancel 之間)它掛上 `data-escape-layer`,浮層守門(`lib/overlay-escape.ts`)看到就把這一下留住、不關;
 *   - 同時在捕獲階段把這一下標成**獨占**(`claimEscape`):容器自己的 `Esc` handler 與其他控件的 `isEscapeForControl` 都讀到 false,只有 dnd-kit 取消拖曳。
 */
export function useDragAccessibility(args: DragAnnouncementArgs): {
  accessibility: { announcements: DragAnnouncements; screenReaderInstructions: { draggable: string }; container?: HTMLElement }
  liveRegion: React.ReactElement
  /** 拖曳中才有東西:spread 到裝著可拖項目的容器(見上方「拖曳中的 `Esc` 只取消拖曳」)。 */
  escapeLayer: EscapeLayerProps & { onKeyDownCapture?: (event: React.KeyboardEvent) => void }
  /** 此刻是否有一趟拖曳在進行(onDragStart 之後、onDragEnd / onDragCancel 之前)。 */
  dragging: boolean
  /**
   * 不經 dnd-kit、自己的鍵盤分支每按一下就重排時念「已移動…，第 n 項，共 m 項」(句子與放下後同一句;寫進同一個 polite 區域)。
   * 例:分頁列 Ctrl+Shift+Page Up / Page Down(`keyboard: 'tab-list'`)。
   */
  announceMoved: (outcome: DragOutcome) => void
  /**
   * 念「未變更順序」(放下後同一句;寫進同一個 polite 區域)。給寫回回呼回報失敗時用:非同步的結果出來、或選單搬移沒寫進去
   * (2026-12-06 BL-257 (b),DataTable `onRowMove` / `onRowReorder`)。
   */
  announceUnchanged: () => void
} {
  const [text, setText] = React.useState('')
  const [dragging, setDragging] = React.useState(false)
  // 字:I18nProvider `drag-announcements` → 預設(lib/i18n/README.md「Fallback chain」;沒有 labels 參數,換字只經 I18nProvider)
  const labels = useI18nLabels('drag-announcements', DRAG_ANNOUNCEMENT_DEFAULT_LABELS)
  // 呼叫端幾乎都傳 inline 箭頭函式;拿它們當 memo 依賴會每次 render 重建 announcements、DndContext 也跟著拿到新物件。
  // 所以 announcements 只建一份,讀取時再經 ref 取最新的 getOutcome / kind / describe 與字。
  const argsRef = useLatest(args)
  const labelsRef = useLatest(labels)
  const announcements = React.useMemo<DragAnnouncements>(() => {
    const inner = () => createDragAnnouncements({ ...argsRef.current, labels: labelsRef.current })
    // 同一句連續兩次(例:拖曳中一直停在同一個落點)不重寫 —— 文字沒變,polite 區域本來就不會再唸;
    // 換成別句再回來則會唸(狀態真的變了)。
    const speak = (s: string) => { setText(s); return '' }
    // 播報的四個鈎子就是 dnd-kit 每趟拖曳的生命週期(鍵盤與指標都走):順手記下「拖曳中」,不另掛一份 onDragStart / onDragEnd
    return {
      onDragStart: (e) => { setDragging(true); return speak(inner().onDragStart(e)) },
      // 回傳 undefined 的那一則(落點 = 自己)不寫 —— 區域裡留著提起句
      onDragOver: (e) => { const s = inner().onDragOver(e); return s === undefined ? '' : speak(s) },
      // 回傳 undefined 的那一則(寫回還沒有結果)不寫 —— 結果出來由呼叫端 announceMoved / announceUnchanged 念
      onDragEnd: () => { setDragging(false); const s = inner().onDragEnd(); return s === undefined ? '' : speak(s) },
      onDragCancel: (e) => { setDragging(false); return speak(inner().onDragCancel(e)) },
    }
  }, [argsRef, labelsRef])
  // container 是掛上後才有的元素(呼叫端用 state 傳進來);操作說明跟著字表 —— 兩者變時才換一份物件,announcements 照舊只建一份
  const container = args.container ?? undefined
  const instructions = labels[KEYBOARD_WORDING[args.keyboard ?? 'grab'].instructions]
  const accessibility = React.useMemo(
    () => ({ announcements, screenReaderInstructions: { draggable: instructions }, ...(container ? { container } : {}) }),
    [announcements, instructions, container],
  )
  const liveRegion = React.createElement(
    'div',
    { role: 'status', 'aria-live': 'polite', 'aria-atomic': true, className: 'sr-only', 'data-drag-live-region': '' },
    text,
  )
  const escapeLayer = React.useMemo(
    () => (dragging
      ? { ...escapeLayerProps(true), onKeyDownCapture: (event: React.KeyboardEvent) => { if (event.key === 'Escape') claimEscape(event) } }
      : {}),
    [dragging],
  )
  const announceMoved = React.useCallback((outcome: DragOutcome) => { setText(movedText(outcome, labelsRef.current)) }, [labelsRef])
  const announceUnchanged = React.useCallback(() => { setText(labelsRef.current.unchanged) }, [labelsRef])
  return { accessibility, liveRegion, escapeLayer, dragging, announceMoved, announceUnchanged }
}
