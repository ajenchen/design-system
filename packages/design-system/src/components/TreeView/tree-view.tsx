// code-quality-allow: file-size — foundational composite(TreeView owns tree logic + TreeItem + drag-drop + keyboard;拆 sub-component 會把 register/unregister 跨檔傳 ref 複雜化超過可讀性 gain)
import * as React from 'react'
import { useLatest, useLayoutEffect } from '@/design-system/hooks/effects'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { dsDevWarn, useDevEffect, type DsDevWarningCode } from '@/design-system/lib/dev-warnings'
import { ROW_OWN_CLICK, createDragReleaseGuard, pressLandedInDom, pressLandedOnInner } from '@/design-system/lib/pointer-press'
import { focusableContainer, removalRelayTarget } from '@/design-system/lib/collection-removal-focus'
import { hasProductRemovedOpenerReplacement, isFocusLost, isGivenBackByPointer, noteDetachingFocus, relayRemovedFocus, replaceRemovedOpener, restingFocusOf } from '@/design-system/lib/overlay-focus-return'
import * as CollapsiblePrimitive from '@radix-ui/react-collapsible'
import {
  DndContext,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
  rectIntersection,
  type CollisionDetection,
  type DragStartEvent,
  type DragMoveEvent,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core'
import { ChevronRight, MoreVertical } from 'lucide-react'
import { cva } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { dragSourceClass, dragGhostClass, dropIndicatorRow, dropIndicatorInside, DRAG_ACTIVATION_DISTANCE_PX } from '@/design-system/lib/drag-visual'
import { DragOverlayPortal } from '@/design-system/lib/drag-overlay-portal'
import { DRAG_ANNOUNCEMENT_DEFAULT_LABELS, type DragItemInfo, type DragOutcome, useDragAccessibility } from '@/design-system/lib/drag-announcements'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { cn } from '@/lib/utils'
import { disclosureMotion, disclosureIndicatorMotion } from '@/design-system/tokens/motion/disclosure-motion'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
// 列的 ⋯ 搬移選單(tree-view.spec.md「點得到的替代路徑」):選單 = DropdownMenu(停用項帶 disabledReason),
// 觸發鈕 = ItemInlineActionButton + Tooltip(同 tree-view.stories.tsx「列上的動作」的 ⋯)
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
// 步驟結果的圖示與顏色和 FileItem 同一份(user 2026-10-06 第 4 點照 AI 建議採用,原話全文見待辦總帳 T4;tree-view.spec.md「步驟結果」)
import { STATUS_ICON } from '@/design-system/patterns/element-anatomy/status-icon'
import { STEP_STATUS_TEXT } from '@/design-system/components/Steps/step-status-text'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { useI18n, useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
// 步驟導覽樹的判定(點大步驟的文字、Enter / 空白鍵、連點保護、列尾結果、灰底)—— 純函式,判定表 scripts/tests/test-tree-step-navigation.mjs
import {
  isRepeatClick,
  pagelessStepContext,
  resolveStepActivation,
  stepMarker,
  stepRowResult,
  type StepActivation,
  type StepClick,
  type StepNode,
  type StepResult,
} from './tree-step-navigation'
// 「列上有小按鈕的一串」鍵盤路線的唯一判定與執行(與 Sidebar / FileUpload / Command 共用;判定表 scripts/tests/test-roving-list-keyboard.mjs
// + 樹專屬格 scripts/tests/test-tree-keyboard-route.mjs;SSOT tree-view.spec.md「鍵盤導覽」,總帳 B9 + 〇節「按鍵規則合併」)
import {
  ROVING_CONTROL_SELECTOR,
  applyRovingAction,
  isTextEntryElement,
  listRovingControls,
  pickRovingTabStop,
  releasesArrowRight,
  removeRovingControlsFromTabOrder,
  keyStateOf,
  resolveRovingKey,
  type RovingReorderKey,
} from '@/design-system/lib/roving-list-keyboard'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
// Row primitive 共用常數——單一 source of truth
import {
  ICON_SIZE,
  RowSizeProvider,
  ItemIcon,
  ItemPrefix,
  ItemSuffix,
  ItemInlineAction,
  ItemInlineActionButton,
  ROW_PADDING_BY_SIZE,
  type InlineActionConfig,
} from '@/design-system/patterns/element-anatomy/item-anatomy'
import { formatCount } from '@/design-system/lib/format-count'
import { attrValue } from '@/design-system/lib/attr-value'

/**
 * TreeView — 階層結構的遞迴元件
 *
 * 一個 TreeItem 就是一個 node——有 children 就可展開,沒有就是 leaf。
 * 沒有第二個概念(沒有 TreeGroup)。
 *
 * TreeView 負責:
 *   1. 遞迴渲染 + indent
 *   2. 展開/收合狀態管理
 *   3. 鍵盤導覽 + ARIA 樹狀表格(treegrid;2026-09-25 由 tree 改,總帳 B9)
 *   4. 步驟導覽樹(`stepNavigation`)的點擊判斷與步驟結果的畫法(2026-10-07;./tree-step-navigation.ts)
 *
 * 它不管 node 裡面長什麼樣——icon、badge 等由 consumer 透過 props / slots 決定。
 * 例外是步驟導覽樹(`stepNavigation`)的「步驟結果」:consumer 只給每一頁的結果(`status`),
 * 列尾圖示、收起的大步驟替子步驟代顯什麼由本元件決定(與 FileItem「consumer 給 status、元件畫圖示」同一種分工)。
 *
 * 詳見 tree-view.spec.md。
 */

// ═══════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════

type SizeKey = 'sm' | 'md' | 'lg'
type SelectionMode = 'single' | 'multiple' | 'none'
/**
 * TreeView 的使用脈絡,決定 item 的水平 padding:
 * - `'sidebar'`:頁面側邊欄,用 `--layout-space-loose` token(md=16px / lg=24px,跟 density 連動)
 * - `'menu'`:浮層選單 / dropdown,取 `--item-px`(預設 12px),**對齊 MenuItem / DropdownMenu**
 */
type TreeContext = 'sidebar' | 'menu'

// Base horizontal padding per context — 用 CSS variable 注入到 TreeView 容器,
// TreeItem 用 calc(var(--tree-view-px) + indent) 算出最終 paddingLeft。
// 元件內變數用主人開頭(2026-11-15 前叫 --tree-px,跟共用刻度 --tree-indent-* 同一個開頭;稽核 P20 反查)。
const CONTEXT_PX_VAR: Record<TreeContext, string> = {
  sidebar: 'var(--layout-space-loose)',  // md=16px, lg=24px(density 連動)
  // 2026-09-17:原本是字面值 `'12px'` + 一句「對齊 MenuItem」的註解 —— 那是第二份,
  // 註解自己就是「它遲早會漂」的自白。改讀同一顆 token(預設 var(--field-px) = 12px,零視覺改動)。
  menu: 'var(--item-px, var(--field-px))', // 對齊 MenuItem / DropdownMenu(owner: item-anatomy.spec.md「Token: --item-px」)
}

/** Drag drop position — 拖放目標的三種位置 */
// code-quality-allow: dead-export — public event/state type — consumer event handler parameter type
export type TreeDropPosition = 'before' | 'after' | 'inside'

/** onDragEnd callback 的參數 */
// code-quality-allow: dead-export — public event/state type — consumer event handler parameter type
export interface TreeDragEndEvent {
  /** 被拖曳的 node id */
  sourceId: string
  /** 目標 node id */
  targetId: string
  /** 放置位置:before(同層上方)/ after(同層下方)/ inside(成為子 node) */
  position: TreeDropPosition
}

/**
 * 列的 ⋯ 選單裡的搬移項(拖曳的點得到的替代路徑;tree-view.spec.md「點得到的替代路徑」),與鍵盤重排四個鍵一一對應:
 * `up` 同層上移(Cmd/Ctrl+Shift+↑)/ `down` 同層下移(↓)/ `inside` 移入上一個資料夾(→)/ `out` 移出到上一層(←)。
 * `inside` 與 `TreeDropPosition` 的 `inside` 同義(成為子 node),`out` 與播報鍵 `movedOut` 同一個字。
 * @public
 */
// code-quality-allow: dead-export — public prop type — consumer 寫 `moveActions` 陣列的元素型別(2026-12-04;tree-view.spec.md「點得到的替代路徑」)
export type TreeMoveAction = 'up' | 'down' | 'inside' | 'out'
/** 預設四項全放,順序同鍵盤重排表(tree-view.spec.md「鍵盤重排」) */
const DEFAULT_MOVE_ACTIONS: readonly TreeMoveAction[] = ['up', 'down', 'inside', 'out']
const NO_MOVE_ACTIONS: readonly TreeMoveAction[] = []
const MOVE_ACTION_KEY: Record<TreeMoveAction, RovingReorderKey> = { up: 'ArrowUp', down: 'ArrowDown', inside: 'ArrowRight', out: 'ArrowLeft' }
// 搬移項與 ⋯ 鈕的字:I18nProvider `tree-view.<鍵>` 可換(鍵要寫成字面值,目錄 lib/i18n/i18n-label-catalog.ts 由原始碼的 t() 機械讀出)。
// 四項的字 = user 2026-12-04 定案乙那張選項表的字(tree-view.spec.md「點得到的替代路徑」);⋯ 的讀屏名同本元件範例「列上的動作」的「更多操作」
// (= 全 DS 的 ⋯ 預設讀屏名:Calendar `toolbarMore`、DataTable `rowMoreActions`;英文同為 More actions)。
function useMoveMenuText(): { items: Record<TreeMoveAction, string>; more: string } {
  const { t } = useI18n()
  return React.useMemo(() => ({
    items: {
      up: t('tree-view', 'moveUp', '上移'), // i18n-allow: DS 預設選單字
      down: t('tree-view', 'moveDown', '下移'), // i18n-allow: DS 預設選單字
      inside: t('tree-view', 'moveInside', '移入上一個資料夾'), // i18n-allow: DS 預設選單字
      out: t('tree-view', 'moveOut', '移出到上一層'), // i18n-allow: DS 預設選單字
    },
    more: t('tree-view', 'moreActions', '更多操作'), // i18n-allow: DS 預設讀屏名 / Tooltip
  }), [t])
}

/**
 * 一次搬移此刻的結果(鍵盤重排與列選單共用同一支判斷 `planMove`):
 * `blocked` = 這一步做不到,值是原因(鍵盤念它、選單項停用時當原因);`run` = 做得到,呼叫就搬(發 `onDragEnd` + 播報)。
 */
type TreeMovePlan = { blocked: string } | { run: () => void }

/**
 * 鍵盤重排(`Cmd/Ctrl+Shift+方向鍵`,2026-07-14 v1)的 SR 播報文案 — zh-TW 預設,
 * per-key merge 覆寫;沒給的鍵看 I18nProvider `tree-view.<鍵>`(2026-12-01 起,BL-087)。詳 tree-view.spec.md「鍵盤重排」。
 * 名字(`label` / `targetLabel` / …)是那一列畫出來的字,沒有任何字時是空字串(不是 id;研究 158 D2「永不念 id」)。
 * @public
 */
// code-quality-allow: dead-export — public prop type — consumer 覆寫播報文案的參數型別
export interface TreeReorderAnnouncements {
  /** 同層上/下移完成。`index` / `count` = 移動後在同層的 1-based 序數 / 同層總數 */
  moved?: (args: { label: string; targetLabel: string; position: 'before' | 'after'; index: number; count: number }) => string
  /** 移入 folder 完成。folder 原本收合(children 尚未 mount)時序數不可知 → `index` / `count` 為 undefined */
  movedInside?: (args: { label: string; folderLabel: string; index?: number; count?: number }) => string
  /**
   * 移出到上層完成(接在原本那個 folder 之後)。`parentLabel` = 原本那個 folder、`level` = 移動後所在層(1-based,同 aria-level 語意);
   * `newParentLabel` = 新的上層(最外層時是空字串,`topLevel` 為 true)、`index` / `count` = 移動後在新的上層裡的 1-based 序數 / 總數
   *(後四個 2026-12-06 BL-250 加:預設句改念「到『新的上層』底下 / 到最上層，第 n 項，共 m 項」)
   */
  movedOut?: (args: { label: string; parentLabel: string; level: number; newParentLabel: string; topLevel: boolean; index: number; count: number }) => string
  /** 邊界 no-op:top(已在最上方)/ bottom(已在最下方)/ not-folder(無可移入的 folder)/ root(已在最外層) */
  blocked?: (args: { reason: 'top' | 'bottom' | 'not-folder' | 'root'; label: string; targetLabel?: string }) => string
  /** sr-only 操作說明(tree 容器 `aria-describedby` 指向;僅 `draggable` 時渲染) */
  instructions?: string
}

// ═══════════════════════════════════════════════════════════════════════════
// Constants
// ═══════════════════════════════════════════════════════════════════════════

// Icon / chevron 尺寸——從 item-layout pattern module 引入(在檔頂 import),
// 這裡本地不再宣告。所有 row primitives 共用同一個常數。

// indentStep = chevronSize + gap-2(8px)。值 {24,24,28} 與 CSS token `--tree-indent-{sm,md,lg}`
// (`tokens/uiSize/uiSize.css`)**完全一致、必須同步維護**(改一處要兩處一起改;非「token 取代 literal」)。
// 為何兩源並存:本元件 render 用此 JS literal 算 `indentPx`(TreeItem inline calc 需 number)+ drop-indicator
// pointer 數學(handleDragOver px 命中判斷,CSS var 在 JS 計算層拿不到);DataTable nested rows
// 則走 CSS token 的 Tailwind class(跨元件視覺一致)。結構對齊:子 chevron 對齊父 icon,子 icon 對齊父 label。
const INDENT_STEP: Record<SizeKey, number> = { sm: 24, md: 24, lg: 28 }

// 鍵盤重排 SR 播報預設文案(zh-TW)。取值 `reorderAnnouncements` prop(逐鍵)→ I18nProvider `tree-view.<鍵>` → 這裡
// (2026-12-01 起也讀 I18nProvider,BL-087;`useI18nLabels`)。
// 格式 =「結果 + 序數位置」— 非視覺使用者靠「第 n 項，共 m 項」建立位置模型
// (世界級 cite 詳 tree-view.spec.md「鍵盤重排」段,M22)。
// 名字是空字串(那一列沒有任何字)時不念『』、改念「項目」(2026-12-01;研究 158 D2 甲「沒有名稱只念種類 + 位置,永不念 id」——
// 修前 `getNodeLabelText` 此時退回 id)【AI 推導】。
// i18n-allow-block: DS default SR-only 播報文案,prop / I18nProvider 可覆寫(同 command.tsx CommandEmptyStatus 先例)
const DEFAULT_REORDER_ANNOUNCEMENTS: Required<TreeReorderAnnouncements> = {
  moved: ({ label, targetLabel, position, index, count }) =>
    `已將${label ? `『${label}』` : '項目'}移到${targetLabel ? `『${targetLabel}』` : '項目'}${position === 'before' ? '之前' : '之後'}，第 ${formatCount(index)} 項，共 ${formatCount(count)} 項`,
  // 換了上層(移入 / 移出)念的句子 = 指標拖曳與 DataTable 樹狀搬移的同一句(lib/drag-announcements.ts movedToParent:
  // 「已移動項目『X』到『Y』底下 / 到最上層，第 n 項，共 m 項」),不另寫一份(2026-12-06 BL-250 乙,user「可以，TreeView 和
  // drag-announcements 的 BL-250 照乙進 160」;修前念「已將『X』移入『Y』」/「已將『X』移出到『Y』之後,第 n 層」)
  movedInside: ({ label, folderLabel, index, count }) =>
    DRAG_ANNOUNCEMENT_DEFAULT_LABELS.movedToParent({ kind: DRAG_ANNOUNCEMENT_DEFAULT_LABELS.kindItem, name: label, parent: folderLabel || undefined, topLevel: false, position: index, count }),
  movedOut: ({ label, newParentLabel, topLevel, index, count }) =>
    DRAG_ANNOUNCEMENT_DEFAULT_LABELS.movedToParent({ kind: DRAG_ANNOUNCEMENT_DEFAULT_LABELS.kindItem, name: label, parent: newParentLabel || undefined, topLevel, position: index, count }),
  blocked: ({ reason, targetLabel }) => {
    switch (reason) {
      case 'top': return '已在最上方'
      case 'bottom': return '已在最下方'
      case 'not-folder': return targetLabel ? `無法移入：『${targetLabel}』不是資料夾` : '無法移入'
      case 'root': return '已在最外層'
    }
  },
  instructions: '按 Cmd(Ctrl)+Shift+方向鍵可重新排列項目',
}

// ── 樹狀表格的 DOM 查詢(2026-09-25 總帳 B9:由虛擬焦點改為列上的 roving tabindex)──
// 每個 node = 外層 wrapper(`data-tree-id`,無角色)+ 直屬子節點 `role="row"`(`data-tree-row`)
// + 子項容器(`data-tree-children`,Radix Collapsible Content)。列不得包住子列(treegrid 的 row 只能擁有格),
// 所以 aria-level / aria-expanded / aria-selected 都住在 row 上,wrapper 只是結構。
const ROW_SELECTOR = '[data-tree-row]'
/** 打字跳位:兩次按鍵相隔在這之內算同一串(AI 推導;見 TreeView 內 typeahead) */
const TYPEAHEAD_WINDOW_MS = 1000
const rowSelector = (id: string) => `[data-tree-row="${attrValue(id)}"]`
/** node wrapper 的那一列(直屬子節點) */
const rowOf = (wrapper: Element | null | undefined) => wrapper?.querySelector<HTMLElement>(':scope > [data-tree-row]') ?? null
/**
 * 看得到 = 不在收合中的子樹裡。Radix Collapsible 關閉動畫期間 Content 仍掛著、`data-state="closed"`,
 * 那段時間裡的列不能再被方向鍵走到(舊查詢 `:not([hidden])` 對列本身永遠成立,擋不到)。
 */
const isInOpenBranch = (el: Element) => !el.closest('[data-tree-children][data-state="closed"], [hidden]')
/** 靠滑鼠、指標、觸控、拖放才有作用的 prop(含瀏覽器原生的 `draggable`);停用列不傳給產品、也不掛 */
const POINTER_PROP = /^(?:draggable$|on(?:Click|DoubleClick|AuxClick|ContextMenu|Mouse|Pointer|GotPointer|LostPointer|Touch|Drag|Drop|Wheel))/
/**
 * 在停用列的名稱上按下:焦點去哪由瀏覽器決定,跟整列不接滑鼠時一樣(正在打字的輸入框照樣離開、列外能拿焦點的容器照樣拿到),只是不能停到停用列。
 * 列要留著 tabindex 給 ← 用,所以只在這一下按下拿掉;瀏覽器在事件跑完後才搬焦點,下一個工作再放回。
 */
const passFocusOver = (e: React.MouseEvent<HTMLElement>) => {
  const row = e.currentTarget
  const { tabIndex } = row
  row.removeAttribute('tabindex')
  setTimeout(() => { if (!row.hasAttribute('tabindex')) row.tabIndex = tabIndex })
}
const isRowEnabled = (row: Element) => row.getAttribute('aria-disabled') !== 'true'
/**
 * 動作格裡可以走到的東西 —— 全部 tabIndex=-1,只用 → / ← 走到(總帳 B9;tree-view.spec.md「鍵盤導覽」)。
 * 候選與過濾 = lib/roving-list-keyboard.ts(四個宿主同一份);動作格裡的輸入框 / 可編輯區保留自己的方向鍵,
 * 那一格由共用判定的 `controlIsTextEntry` 處理(2026-09-26 前這裡另有一份 isButtonLike)。
 */
const getRowActions = (row: Element): HTMLElement[] => {
  const cell = row.querySelector<HTMLElement>(':scope > [data-tree-actions]')
  return cell ? listRovingControls(cell) : []
}
/** 動作格裡的按鈕與連結,停用的、平常藏著要滑過才出現的也數 —— 搬到別層後在新的那一列找「同一顆」用,位置不能因此錯開 */
const getActionButtons = (row: Element) => Array.from(row.querySelectorAll<HTMLElement>(':scope > [data-tree-actions] :is(button, a[href])'))
const hasAccessibleName = (el: Element) =>
  Boolean(
    el.getAttribute('aria-label')?.trim() ||
      el.getAttribute('aria-labelledby')?.trim() ||
      el.getAttribute('title')?.trim() ||
      el.textContent?.trim(),
  )
const warnedUnnamedAction = new WeakSet<Element>()
/** 開發模式警告只發一次(同一個訊息鍵) */
const warnedStepMisuse = new Set<string>()
const warnStepOnce = (key: string, code: DsDevWarningCode, message: string) => {
  if (process.env.NODE_ENV === 'production' || warnedStepMisuse.has(key)) return
  warnedStepMisuse.add(key)
  dsDevWarn(code, message)
}

// 步驟結果的讀屏文字(列的 aria-describedby 指過去;tree-view.spec.md「步驟結果」)。
// 自己的結果直接讀 Steps 那一份(`../Steps/step-status-text.ts`,兩處同一組字 —— I18nProvider 也是同一組鍵 `steps.statusCompleted` /
// `steps.statusError`,同字同義共用);代顯的兩句是 AI 推導,只有 TreeView 有(I18nProvider `tree-view.stepProxyCompleted` / `stepProxyError`)。
// 由 TreeItem 用 `useStepResultText` 解析(2026-12-01 前是寫死的 module 常數,BL-087)。
function useStepResultText(): Record<'own' | 'proxy', Record<StepResult, string>> {
  const { t } = useI18n()
  return React.useMemo(() => ({
    own: { completed: t('steps', 'statusCompleted', STEP_STATUS_TEXT.completed), error: t('steps', 'statusError', STEP_STATUS_TEXT.error) },
    proxy: {
      completed: t('tree-view', 'stepProxyCompleted', '全部已完成'), // i18n-allow: DS 預設 SR-only 文案
      error: t('tree-view', 'stepProxyError', '其中有錯誤'), // i18n-allow: DS 預設 SR-only 文案
    },
  }), [t])
}

// ═══════════════════════════════════════════════════════════════════════════
// Context
// ═══════════════════════════════════════════════════════════════════════════

interface TreeViewContextValue {
  size: SizeKey
  context: TreeContext
  selectionMode: SelectionMode
  expandOnSelect: boolean
  /** 步驟導覽樹 = 單選 + `stepNavigation`(tree-view.spec.md「步驟導覽樹」):灰底代顯、列尾結果、aria-current="step" 只在這種樹 */
  stepTree: boolean
  draggable: boolean
  /** 列的 ⋯ 選單裡此刻要放的搬移項(沒開 `draggable` 或沒有 `onDragEnd` = 空:DS 不補 ⋯、`TreeItemMoveItems` 不畫) */
  moveActions: readonly TreeMoveAction[]
  /** 這一列做這一項此刻的結果(與鍵盤重排同一支判斷);這一列不存在 / 停用 → null */
  planMove: (action: TreeMoveAction, id: string) => TreeMovePlan | null
  expandedIds: Set<string>
  selectedIds: Set<string>
  /** 焦點列與 Tab 停靠點(值會隨每一下方向鍵變,所以只放 store 的參照;列用 `useRowFocus` 讀自己那一份) */
  rowFocus: RowFocusStore
  /** 目前拖曳中的 node id(null = 沒在拖) */
  draggingId: string | null
  /** 目前 drop indicator 的位置 + depth(用於 line indent) */
  dropTarget: { id: string; position: TreeDropPosition; depth: number } | null
  toggleExpand: (id: string) => void
  /** 只展開、永不收合(步驟導覽樹點大步驟的文字;tree-view.spec.md「步驟導覽樹」) */
  expandIds: (ids: readonly string[]) => void
  select: (id: string) => void
  setFocusedId: (id: string | null) => void
  /** 把 DOM 焦點放到某一列(不捲動;捲動由該列的 isFocused effect 以 block:nearest 處理) */
  focusRow: (id: string) => void
  /** 焦點要去的列可能還沒掛載(剛展開的子樹)→ 這一輪 commit 之後再放(A2 帶到第一個子步驟時用) */
  requestFocus: (id: string) => void
  /**
   * 點在列的文字上(連點保護;tree-step-navigation.ts isRepeatClick):這一下是同一列的連點 → 把上一下的紀錄交給 resolve,
   * 由它決定這一下做什麼;再記下這一下與它把焦點留在哪(同一串連點被擋下的那幾下沿用第一下的落點)
   */
  clickRowText: (id: string, detail: number, resolve: (repeatOf: StepClick | null) => StepActivation) => StepActivation
  /** 點了展開箭頭:箭頭每點一下就開合一次(tree-view.spec.md「Chevron 的特殊性」),也讓下一次點文字不被當成連點 */
  noteChevronClick: () => void
  /** 列卸載時通知(它若是 Tab 停靠點或焦點所在,要重新選一站,否則整棵樹 Tab 不到) */
  onRowUnmount: (id: string) => void
  /** 列掛上、或停用 / 選中改變時通知(列可能由子元件自己晚一步畫出來,那時 TreeView 不重畫;沒有停靠點時要補選一站) */
  onRowChange: (id: string, state: { selected: boolean; disabled: boolean }) => void
  registerNode: (id: string, parentId: string | null, hasChildren: boolean, label?: React.ReactNode, icon?: LucideIcon, step?: NodeStepInfo) => void
  getNodeInfo: (id: string) => NodeInfo | undefined
  unregisterNode: (id: string) => void
}

// ── 焦點列與 Tab 停靠點的 store(BL-819)──
// 這兩個值每按一下方向鍵就變。放進 TreeViewContext 時整棵樹的列都訂閱同一個值 → 每一列都重畫,而且焦點、停靠點分兩次改 = 重畫兩次。
// 這裡改成按列 id 訂閱:一次寫入兩個值,只通知「離開」與「進入」的那兩列。
interface RowFocusState {
  /** 焦點最後停在哪一列(真 DOM 焦點,由容器 onFocus 同步) */
  readonly focusedId: string | null
  /** 整棵樹在 Tab 路上唯一的那一站(roving tabindex;總帳 B9) */
  readonly tabStopId: string | null
}

interface RowFocusStore {
  get: () => RowFocusState
  set: (next: RowFocusState) => void
  /** 這一列的焦點或停靠點狀態變了才叫 */
  subscribe: (id: string, listener: () => void) => () => void
}

function createRowFocusStore(): RowFocusStore {
  let state: RowFocusState = { focusedId: null, tabStopId: null }
  const listeners = new Map<string, Set<() => void>>()
  return {
    get: () => state,
    set: (next) => {
      const prev = state
      state = next
      const changed = new Set<string | null>()
      if (prev.focusedId !== next.focusedId) changed.add(prev.focusedId).add(next.focusedId)
      if (prev.tabStopId !== next.tabStopId) changed.add(prev.tabStopId).add(next.tabStopId)
      for (const id of changed) if (id !== null) listeners.get(id)?.forEach((listener) => listener())
    },
    subscribe: (id, listener) => {
      const own = listeners.get(id) ?? new Set()
      listeners.set(id, own.add(listener))
      return () => {
        own.delete(listener)
        if (own.size === 0 && listeners.get(id) === own) listeners.delete(id)
      }
    },
  }
}

/**
 * 這一列是不是焦點列 / Tab 停靠點。
 * 用 layout effect 訂閱、不用 useSyncExternalStore:後者在 passive 階段才訂閱,而 TreeView 在 layout 階段算出第一個停靠點 ——
 * 首次渲染會先畫出一格沒有任何 Tab 停靠點的樹。子列的 layout effect 先跑,所以 TreeView 寫入時列已經訂閱好、畫面出來前就更新。
 */
function useRowFocus(store: RowFocusStore, id: string): { isFocused: boolean; isTabStop: boolean } {
  const [isFocused, setIsFocused] = React.useState(() => store.get().focusedId === id)
  const [isTabStop, setIsTabStop] = React.useState(() => store.get().tabStopId === id)
  useLayoutEffect(() => {
    const sync = () => {
      const { focusedId, tabStopId } = store.get()
      setIsFocused(focusedId === id)
      setIsTabStop(tabStopId === id)
    }
    sync()
    return store.subscribe(id, sync)
  }, [store, id])
  return { isFocused, isTabStop }
}

const TreeViewContext = React.createContext<TreeViewContextValue | null>(null)

function useTreeView(): TreeViewContextValue {
  const ctx = React.useContext(TreeViewContext)
  if (!ctx) throw new Error('TreeItem must be used within TreeView')
  return ctx
}

// TreeItem depth context(遞迴 depth tracking)
const DepthContext = React.createContext(0)
// 列的動作格包這一層:放在 ⋯ 選單裡的 TreeItemMoveItems 自己知道是哪一列(選單內容經 Portal 出去,React context 照樣傳得到)
const TreeItemIdContext = React.createContext<string | null>(null)

// ═══════════════════════════════════════════════════════════════════════════
// Node registry — 追蹤所有 node 的 parent/children 關係,用於鍵盤導覽
// ═══════════════════════════════════════════════════════════════════════════

/** 步驟導覽要從列外面找到的東西:這一列有沒有自己的頁面、Enter / 空白鍵要走的同一支判斷 */
interface NodeStepInfo {
  selectable: boolean
  /** 鍵盤「選取這一列」改走 TreeItem 自己的步驟判斷(它才讀得到收起子樹的結構);指標點擊在 TreeItem 內直接呼叫同一支 */
  activate: (source: 'pointer' | 'keyboard') => void
}

interface NodeInfo {
  id: string
  parentId: string | null
  hasChildren: boolean
  /** 用於 DragOverlay ghost 渲染 */
  label?: React.ReactNode
  icon?: LucideIcon
  step?: NodeStepInfo
}

function useNodeRegistry() {
  const nodesRef = React.useRef(new Map<string, NodeInfo>())

  const registerNode = React.useCallback(
    (id: string, parentId: string | null, hasChildren: boolean, label?: React.ReactNode, icon?: LucideIcon, step?: NodeStepInfo) => {
      nodesRef.current.set(id, { id, parentId, hasChildren, label, icon, step })
    },
    []
  )

  const unregisterNode = React.useCallback((id: string) => {
    nodesRef.current.delete(id)
  }, [])

  const getNodeInfo = React.useCallback((id: string) => nodesRef.current.get(id), [])

  return { nodesRef, registerNode, unregisterNode, getNodeInfo }
}

// ═══════════════════════════════════════════════════════════════════════════
// TreeView
// ═══════════════════════════════════════════════════════════════════════════

export interface TreeViewProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onDragEnd'> {
  /** 元件尺寸,影響 node 高度、icon 大小、indent 寬度 */
  size?: SizeKey
  /**
   * 使用脈絡,決定 item 的水平 padding:
   * - `'sidebar'`(預設):頁面側邊欄,`--layout-space-loose`(md=16px / lg=24px,隨 density 連動)
   * - `'menu'`:浮層選單 / dropdown,px-3(12px),對齊 MenuItem
   */
  context?: TreeContext
  /** 選取模式。預設 'single'(sidebar nav / stepper) */
  selectionMode?: SelectionMode
  /**
   * 點擊 label 時是否同時展開 children。預設 false(chevron 是展開的唯一控件)。
   * 開了之後:點會換選取的列 → 選它並只展開(永不收合);點了什麼都不會變的列 → 開 ↔ 合,同一列的連點只算一下。
   */
  expandOnSelect?: boolean
  /**
   * **步驟導覽樹**(tree-view.spec.md「步驟導覽樹」;只用在單選):樹當成多步驟流程的導覽 —— 包含 `expandOnSelect` 的點文字展開,
   * 另外打開沒有自己頁面的大步驟(`TreeItem selectable={false}`:點了去第一個子步驟)、灰底代顯、列尾結果(`TreeItem status`)
   * 與 `aria-current="step"`;鍵盤 Enter / 空白鍵只「到那一步」。預設 false:一般的樹(檔案樹、側欄樹)開了 `expandOnSelect` 也不會變成步驟導覽。
   * @default false
   */
  stepNavigation?: boolean
  /** 受控:展開的 node id 集合 */
  expandedIds?: Set<string>
  /** 受控:展開狀態變更 callback */
  onExpandedChange?: (ids: Set<string>) => void
  /** 受控:選取的 node id 集合 */
  selectedIds?: Set<string>
  /** 受控:選取狀態變更 callback */
  onSelectedChange?: (ids: Set<string>) => void
  /** 非受控:預設展開的 node id 陣列 */
  defaultExpandedIds?: string[]
  /** 非受控:預設選取的 node id 陣列 */
  defaultSelectedIds?: string[]
  /**
   * 啟用拖曳排序。預設 false。
   * 啟用後整列可拖(無 grip handle;靠移動距離(`DRAG_ACTIVATION_DISTANCE_PX`)區分 click vs drag),
   * 拖曳時顯示 drop indicator(before / after / inside 三種位置)。
   * Consumer 透過 `onDragEnd` callback 接收 reorder 事件,自行更新 data。
   */
  draggable?: boolean
  /** Drag 結束時觸發,提供 sourceId、targetId、position。Consumer 負責 reorder。 */
  onDragEnd?: (event: TreeDragEndEvent) => void
  /**
   * 列的 ⋯ 選單裡放哪幾個搬移項、什麼順序(拖曳的點得到的替代路徑,WCAG 2.2 2.5.7;tree-view.spec.md「點得到的替代路徑」)。
   * 預設 `['up', 'down', 'inside', 'out']`(上移 / 下移 / 移入上一個資料夾 / 移出到上一層,與鍵盤重排四個鍵同一套判斷)。
   * 只在 `draggable` 且有 `onDragEnd` 時有作用;只管選單,鍵盤重排與指標拖曳照舊。
   * - 沒有自己動作(`inlineActions` / `inlineActionsSlot`)的列:DS 補一顆只放這些項的 ⋯。
   * - 有自己 ⋯ 的列:在自己的選單裡放 `<TreeItemMoveItems />`(照這裡的項目與順序);要不要放由產品決定,DS 不檢查。
   * - `[]` = 不放任何搬移項,DS 也不補 ⋯。
   */
  moveActions?: readonly TreeMoveAction[]
  /**
   * 鍵盤重排(`Cmd/Ctrl+Shift+方向鍵`)的 SR 播報文案覆寫(per-key merge;zh-TW 預設)。
   * 僅在 `draggable` 時生效;含 `instructions`(sr-only 操作說明)。
   * @public
   */
  reorderAnnouncements?: TreeReorderAnnouncements
  /** ARIA label */
  'aria-label'?: string
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const TreeView = React.forwardRef<HTMLDivElement, TreeViewProps>(
  (
    {
      size = 'md',
      context = 'sidebar',
      selectionMode = 'single',
      expandOnSelect: expandOnSelectProp = false,
      stepNavigation = false,
      draggable = false,
      onDragEnd: onDragEndProp,
      moveActions: moveActionsProp = DEFAULT_MOVE_ACTIONS,
      reorderAnnouncements: reorderAnnouncementsProp,
      expandedIds: controlledExpanded,
      onExpandedChange,
      selectedIds: controlledSelected,
      onSelectedChange,
      defaultExpandedIds = [],
      defaultSelectedIds = [],
      className,
      children,
      ...props
    },
    ref
  ) => {
    // ── Accessible name dev-warn(2026-07-18:兌現 spec「Accessible name 必填契約」段承諾 —
    //    原 spec 宣稱有此 console.warn 但 code 缺,spec-code drift;補上使兩者一致)──
    //    role="treegrid" 名稱無法從子節點推導,缺 aria-label / aria-labelledby → SR 只讀出角色名。
    //    對齊 Button / Tag 的 dev-only 誤用警告 idiom(經 dsDevWarn 印);production 不觸發、不進 bundle。
    const ariaLabel = props['aria-label']
    const ariaLabelledby = props['aria-labelledby']
    useDevEffect(() => {
      if (
        process.env.NODE_ENV !== 'production' &&
        ariaLabel == null &&
        ariaLabelledby == null
      ) {
        dsDevWarn(
          'tree-view/missing-accessible-name',
          '[DS] TreeView:role="treegrid" 缺 accessible name — 請傳 aria-label(直接字串)或 aria-labelledby(指向可見標題 id)其一。' +
            '兩者皆缺時螢幕閱讀器只讀出角色名、無法辨識用途(WAI-ARIA 要求 treegrid 具 accessible name)。',
        )
      }
    }, [ariaLabel, ariaLabelledby])

    // ── Expand / Selection state(受控 / 非受控) ──
    // 走 useControllable:callback 在事件當下叫一次。2026-12-22 前寫在 setState 的 updater 裡 —— updater 必須是純函式,
    // React 開發模式的 StrictMode 會把它跑兩次,非受控時 onSelectedChange / onExpandedChange 每次都多叫一次。
    // `?? undefined`:傳 null 當成沒傳(useControllable 只認 undefined;型別不收 null,但沒開型別檢查的產品會傳進來,整棵樹不能因此畫不出來)。
    const [initialExpanded] = React.useState(() => new Set(defaultExpandedIds))
    const [expandedIds, setExpandedIds] = useControllable({ value: controlledExpanded ?? undefined, defaultValue: initialExpanded, onChange: onExpandedChange })
    const [initialSelected] = React.useState(() => new Set(defaultSelectedIds))
    const [selectedIds, setSelectedIds] = useControllable({ value: controlledSelected ?? undefined, defaultValue: initialSelected, onChange: onSelectedChange })

    // ── Focus state(2026-09-25 總帳 B9:虛擬焦點 → 列上的 roving tabindex)──
    // 真 DOM 焦點落在列(role="row")或列裡的按鈕上;focusedId 由容器 onFocus 同步。
    // 為何改:樹狀表格要讓 → 把焦點**真的**交給列裡的按鈕、← 再交回列 —— 這一步本來就是真焦點,
    // 列若維持虛擬焦點,同一棵樹就有兩種焦點模型。W3C 樹狀表格範例與 Adobe 的樹都是列上真焦點(Adobe:「By default, TreeView uses arrow key navigation to move focus into rows.」https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/dev/s2-docs/pages/s2/TreeView.mdx#L391)
    // (來源見 tree-view.spec.md「A11y 預設」)。
    // 值住 rowFocus store、不是 state:換焦點時 TreeView 不重畫,只有換焦點的那兩列重畫(BL-819;見 createRowFocusStore)。
    const [rowFocus] = React.useState(createRowFocusStore)
    const treeRef = React.useRef<HTMLDivElement>(null)
    // 打字跳位的累積字串(見下方 typeahead)
    const typeaheadRef = React.useRef({ buffer: '', at: 0 })
    React.useImperativeHandle(ref, () => treeRef.current!)
    const focusRow = React.useCallback((id: string) => {
      treeRef.current?.querySelector<HTMLElement>(rowSelector(id))?.focus({ preventScroll: true })
    }, [])

    // ── 唯一的 Tab 停靠點(roving tabindex)──
    // 順序:焦點最後停的那一列(仍看得到)→ 選中的第一列 → 第一個可用列
    // (W3C keyboard-interface「進入組合元件時落在選中項,沒有就第一項」;來源見 spec)。
    // 從真 DOM 算:答案只看列的存在 / 開合 / aria-selected / aria-current / aria-disabled 與焦點停過的那一列。
    // 寫入有四處:換焦點(setFocusedId,焦點與停靠點一次寫)、列的 DOM 變了(下方 layout effect)、列卸載(onRowUnmount)、列晚到或自己變了(onRowChange)。
    const setFocusedId = React.useCallback((focusedId: string | null) => {
      const tree = treeRef.current
      if (!tree) return
      const rows = Array.from(tree.querySelectorAll<HTMLElement>(ROW_SELECTOR)).filter(isInOpenBranch)
      // 判定與 Sidebar / FileUpload 同一份(X1;lib/roving-list-keyboard.ts `pickRovingTabStop`)。
      // 焦點停過的列即使停用也還拿得住焦點(← 回上一層可能落在停用列),所以 canHoldFocus 恆真;「選中」「第一列」只算可用列。
      const stop = pickRovingTabStop(rows, {
        remembered: focusedId != null ? rows.find((row) => row.dataset.treeRow === focusedId) ?? null : null,
        canHoldFocus: () => true,
        isNavigable: isRowEnabled,
        // 步驟導覽樹:目前那一步藏在收起的、沒有自己頁面的大步驟裡時,代顯的那一列(aria-current="step")就是「選中的列」
        //(W3C「落在選中項」的那一項;tree-view.spec.md「步驟結果」的「灰底(「你在哪」)與代顯」)。其他樹沒有 aria-current,行為不變。
        isCurrent: (row) => row.getAttribute('aria-selected') === 'true' || row.getAttribute('aria-current') === 'step',
      })
      rowFocus.set({ focusedId, tabStopId: stop?.dataset.treeRow ?? null })
    }, [rowFocus])
    useLayoutEffect(() => {
      setFocusedId(rowFocus.get().focusedId)
      // 相依 = 會改變「哪些列存在 / 在開著的分支裡 / aria-selected / aria-current / aria-disabled」的 render 輸入:
      // children(節點增刪 / disabled)、expandedIds(子樹掛載與開合)、selectedIds + selectionMode + stepNavigation(aria-selected / aria-current)。
      // 列 DOM 只會因這幾個輸入而變,其餘 render(拖曳落點 / 播報文字 / 無關 prop)重算結果必相同,跳過不改行為。
      // 日後新增會影響列 DOM 的輸入時要一併列進來。
    }, [children, expandedIds, selectedIds, selectionMode, stepNavigation, rowFocus, setFocusedId])
    // 列被卸載(例:consumer 收合了焦點所在列的上一層,關閉動畫結束後子樹才卸載 —— 那一刻 TreeView 本身不會 re-render)
    // → 若它是停靠點或焦點所在,重算一次,否則整棵樹會從 Tab 路上消失。
    const onRowUnmount = React.useCallback((id: string) => {
      const { focusedId, tabStopId } = rowFocus.get()
      if (id === tabStopId || id === focusedId) setFocusedId(focusedId)
    }, [rowFocus, setFocusedId])

    // 列晚一步才出現(例:列由子元件讀完資料才畫,樹一開始是空的)或停用狀態在子元件裡改變:TreeView 本身不會 re-render
    // → 還沒有停靠點而這一列可用、這一列就是停靠點、或選中的列到了而使用者還沒走進來過,就重算一次,否則整棵樹 Tab 不進去(BL-840)。
    // 同一輪只算一次:重算要掃整棵樹,全選 2000 列時每列各掃一遍會慢四倍。microtask 在這次 commit 之後、畫面出來之前跑。
    // 首次渲染時子列先通知、treeRef 還沒接上 → 不排,由上方 layout effect 算那一次。
    const rowChangeQueuedRef = React.useRef(false)
    const onRowChange = React.useCallback((id: string, { selected, disabled }: { selected: boolean; disabled: boolean }) => {
      if (rowChangeQueuedRef.current || !treeRef.current) return
      const { focusedId, tabStopId } = rowFocus.get()
      if (id !== tabStopId && (disabled || (tabStopId !== null && !(selected && focusedId === null)))) return
      rowChangeQueuedRef.current = true
      queueMicrotask(() => {
        rowChangeQueuedRef.current = false
        setFocusedId(rowFocus.get().focusedId)
      })
    }, [rowFocus, setFocusedId])

    // ── DOM id prefix(重排操作說明節點的 id)──
    // useId 確保多棵 TreeView 同頁時 DOM id 不撞。
    const idPrefix = React.useId()

    // ── 鍵盤重排 SR 播報(2026-07-14 v1;詳 spec「鍵盤重排」)──
    // 單一 polite live region 覆寫式更新(textContent 替換非 append → 快速連按天然只播最新)。
    // 不可借 dnd-kit DndContext 內建 live region — 它只播 dnd-kit 管理的 drag session,
    // 自建鍵盤路徑觸不到。照 command.tsx CommandEmptyStatus role="status" 先例。
    const [reorderAnnouncement, setReorderAnnouncement] = React.useState('')
    // reorderAnnouncements prop(逐鍵)→ I18nProvider `tree-view` → 預設(lib/i18n/README.md「Fallback chain」;BL-087)
    const announcements = useI18nLabels('tree-view', DEFAULT_REORDER_ANNOUNCEMENTS, reorderAnnouncementsProp)
    // sr-only 操作說明節點 id(tree 容器 aria-describedby 指向;僅 draggable 渲染)
    const reorderInstructionsId = `${idPrefix}tree-reorder-instructions`

    // ── Drag state ──
    const [draggingId, setDraggingId] = React.useState<string | null>(null)
    const [dragRelease] = React.useState(createDragReleaseGuard)
    const [dropTarget, setDropTarget] = React.useState<{ id: string; position: TreeDropPosition; depth: number } | null>(null)
    const autoExpandTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
    const autoExpandIdRef = React.useRef<string | null>(null)
    // 2026-05-16 audit codex Round 6:unmount cleanup(原 cleanup 只在 dragEnd/dragCancel,unmount-during-drag 漏 cancel)
    const cancelAutoExpand = React.useCallback(() => {
      if (autoExpandTimerRef.current) clearTimeout(autoExpandTimerRef.current)
      autoExpandTimerRef.current = null
    }, [])
    React.useEffect(() => cancelAutoExpand, [cancelAutoExpand])
    // Ref for toggleExpand — handleDragOver 定義在 toggleExpand 之前(hook 順序限制),
    // 用 ref 打斷 temporal dead zone。
    const toggleExpandRef = React.useRef<(id: string) => void>(() => {})
    // 放開後還在原位?(下方 treeDropPlacement 算;同上用 ref 打斷順序)原位不算落點:不畫指示線、放開不發事件(drag-canonical.md 共同 invariant 2)
    const staysInPlaceRef = React.useRef<(sourceId: string, dt: { id: string; position: TreeDropPosition }) => boolean>(() => false)

    // ── Node registry ──(2026-07-14 上移至 drag handlers 之前:isInSubtree 消費 getNodeInfo,
    // 而 handleDragOver / handleDragEnd / 鍵盤 reorder 都消費 isInSubtree)
    const { nodesRef, registerNode, unregisterNode, getNodeInfo } = useNodeRegistry()

    // 子樹判定:candidate 是否位於 rootId 的子樹內(含相等)。沿 registry parentId 鏈上溯。
    // 雙路共用 SSOT:pointer 路徑 descendant drop guard(2026-07-14 R6 修:原 handleDragOver 只擋
    // `over.id === active.id` 未擋 descendants → 可發出 targetId ∈ source 子樹的非法事件,
    // consumer 按 remove→insert 實作會讓整個子樹靜默消失)+ 鍵盤 reorder commit 前防禦 assert。
    const isInSubtree = React.useCallback(
      (candidateId: string, rootId: string): boolean => {
        let cur: string | null = candidateId
        while (cur != null) {
          if (cur === rootId) return true
          cur = getNodeInfo(cur)?.parentId ?? null
        }
        return false
      },
      [getNodeInfo]
    )

    // 拿起那一刻:被拖的那一項,後面接它的每一層上層(由近到遠)
    const pickedUpRef = React.useRef<NodeInfo[]>([])
    // 同 getNodeInfo,多認一種:拖著的那一項因為上層收起來而沒畫(停住自動展開了別的、產品又一次只開一個)—— 資料還在,照拿起時記下的。
    // 跟「被刪掉」的分法:往上找還畫著的最近一層,收著 = 只是藏起來;展開著卻沒有它 = 被刪掉了
    const getDragInfo = React.useCallback(
      (id: string): NodeInfo | undefined => {
        const now = getNodeInfo(id)
        const [picked, ...parents] = pickedUpRef.current
        if (now || picked?.id !== id) return now
        const nearest = parents.find((parent) => getNodeInfo(parent.id))
        return nearest && !expandedIds.has(nearest.id) ? picked : undefined
      },
      [expandedIds, getNodeInfo]
    )

    const sensors = useSensors(
      // 2026-09-07:5 → DRAG_ACTIVATION_DISTANCE_PX(8)。全 DS 原本三個值(8/5/8)加一處沒設,
      // 收斂到單一來源;8 是原本的多數,其中 AgentFab 那個 8 還是 user 實際用過調出來的。
      useSensor(PointerSensor, { activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE_PX } })
    )

    const handleDragStart = React.useCallback((event: DragStartEvent) => {
      pickedUpRef.current = []
      for (let info = getNodeInfo(String(event.active.id)); info; info = info.parentId === null ? undefined : getNodeInfo(info.parentId)) pickedUpRef.current.push(info)
      setDraggingId(String(event.active.id))
      dragRelease.dragStarted()
    }, [dragRelease, getNodeInfo])

    // 落點 = 畫面上指標底下那一列(BL-178,同 DataTable 列重排 BL-177 的做法)。dnd-kit 預設只比矩形相交、不看裁切:
    // 樹放在會捲動的容器裡、拖出容器下緣時,指示線與落點會落在被裁掉、看不到的那一列。
    // 指標不在任何一列上(樹的空白處、樹外緣)時照舊看拖影蓋到哪一列,但那一列要真的看得到。
    const dragGhostRef = React.useRef<HTMLDivElement | null>(null)
    // 指標此刻在畫面上的座標。事件帶的 delta 另加了容器捲動的距離,拖到邊緣自動捲動後拿它算位置會差掉捲動量
    const dragPointerRef = React.useRef<{ x: number; y: number } | null>(null)
    const dropCollisionDetection: CollisionDetection = React.useCallback((args) => {
      const tree = treeRef.current
      const pointer = args.pointerCoordinates
      dragPointerRef.current = pointer
      if (!tree || !pointer) return rectIntersection(args)
      const ghost = dragGhostRef.current
      const rowIdAt = (x: number, y: number) => {
        // 拖影 = 複製品 + dnd-kit 包在外面的定位層(不擋指標事件的只有裡面那層)
        const top = tree.ownerDocument.elementsFromPoint?.(x, y).find((el) => !ghost || !(ghost.contains(el) || (el.contains(ghost) && !el.contains(tree))))
        return top && tree.contains(top) ? top.closest<HTMLElement>('[data-tree-row]')?.dataset.treeRow : undefined
      }
      const id = rowIdAt(pointer.x, pointer.y)
      const row = id === undefined ? undefined : args.droppableContainers.find((c) => String(c.id) === id)
      if (row) return [{ id: row.id, data: { droppableContainer: row, value: 1 } }]
      return rectIntersection(args).filter((hit) => {
        const box = tree.querySelector(rowSelector(String(hit.id)))?.getBoundingClientRect()
        return !!box && rowIdAt((box.left + box.right) / 2, (box.top + box.bottom) / 2) === String(hit.id)
      })
    }, [])

    // ── Drop detection(X + Y 雙軸:Y 決定前 / 中 / 後,X 決定層級）──
    //
    // Y 軸:決定在哪個 item 附近
    //   - item 上 25% = before
    //   - item 中 50% = inside(只有 folder)
    //   - item 下 25% = after
    //
    // X 軸:決定 nesting 深度(拖到越左放越淺,不必另開「移到上一層」)
    //   - 滑鼠越左 = 越淺層(放在 parent 層級)
    //   - 滑鼠越右 = 越深層(放進 folder)
    //   - 用 pointer X 相對於 tree 左邊界計算 indent level
    //
    // 每一步移動都算(onDragMove),不只換列那一刻(onDragOver):同一列裡從上段移到中段,位置要跟著從「之前」變成「放進去」。
    const handleDragOver = React.useCallback((event: DragOverEvent | DragMoveEvent) => {
      const { over, active } = event
      // 2026-07-14 R6 descendant guard:over 是 active 自己「或其子樹內節點」→ 無效目標,
      // 不設 dropTarget(拖 folder 進自己子樹會發出非法 TreeDragEndEvent;guard SSOT = isInSubtree,
      // 鍵盤 reorder 路徑共用同一 helper)。
      // 拖到一半、來源那一項被刪掉了 → 哪裡都不是落點
      if (!over || !getDragInfo(String(active.id)) || isInSubtree(String(over.id), String(active.id))) {
        cancelAutoExpand()
        setDropTarget(null)
        return
      }

      // 只在自己這棵樹裡找:同一頁可以有兩棵 id 相同的樹(搬移頁的來源 / 目的)
      const rowEl = treeRef.current?.querySelector<HTMLElement>(rowSelector(String(over.id)))
      const targetEl = rowEl?.closest<HTMLElement>('[data-tree-id]')
      if (!rowEl || !targetEl) { setDropTarget(null); return }

      // 實際指標位置
      const pointer = dragPointerRef.current
      if (!pointer) { setDropTarget(null); return }
      const { x: currentX, y: currentY } = pointer

      const rect = rowEl.getBoundingClientRect()
      const offsetY = currentY - rect.top
      const height = rect.height || 32
      const ratio = Math.max(0, Math.min(1, offsetY / height))

      const hasChildren = targetEl.dataset.treeHasChildren === 'true'
      const acceptsChildren = targetEl.dataset.treeAcceptsChildren === 'true'
      // 2026-09-25:aria-level 從 wrapper 搬到列(role="row")上(樹狀表格的層級屬性住在列)
      const targetDepth = Number(rowEl.getAttribute('aria-level') ?? 1) - 1

      // ── X 軸:計算指標在哪個 indent level ──
      const treeEl = treeRef.current
      const treeLeft = treeEl?.getBoundingClientRect().left ?? 0
      const indentStep = INDENT_STEP[size]
      const pointerIndentLevel = Math.max(0, Math.floor((currentX - treeLeft) / indentStep))

      let position: TreeDropPosition
      let finalDepth = targetDepth

      if (acceptsChildren) {
        // Folder node(含宣告 acceptsChildren 的空資料夾)
        if (ratio < 0.25) {
          position = 'before'
        } else if (ratio > 0.75) {
          // after folder: 如果指標在 folder 層級或更淺 = after(同層)
          // 如果指標更深 = inside(放進 folder)
          position = pointerIndentLevel > targetDepth ? 'inside' : 'after'
        } else {
          position = 'inside'
        }
      } else {
        // Leaf node
        if (ratio < 0.5) {
          position = 'before'
        } else {
          position = 'after'
          // X 軸:如果指標在比 target 更淺的層級,提升 drop depth
          // 例:Contact(depth 1)的 after,如果滑鼠在 depth 0 → 變成「after Pages」
          if (pointerIndentLevel < targetDepth) {
            // 找 parent 來放(2026-09-25:原本沿 role="group" / role="treeitem" 上溯,treegrid 沒有這兩個角色 → 改讀 wrapper 記的 parent id)
            const parentId = targetEl.dataset.treeParentId || null
            const parentRow = parentId ? treeEl?.querySelector<HTMLElement>(rowSelector(parentId)) ?? null : null
            if (parentId && parentId !== String(active.id)) {
              const parentDepth = Number(parentRow?.getAttribute('aria-level') ?? 1) - 1
              finalDepth = parentDepth
              if (staysInPlaceRef.current(String(active.id), { id: parentId, position: 'after' })) { setDropTarget(null); return }
              setDropTarget(prev => prev && prev.id === parentId && prev.position === 'after' && prev.depth === parentDepth ? prev : { id: parentId, position: 'after', depth: parentDepth })
              return
            }
          }
        }
      }

      // 2026-07-06 D3 perf:bail-out — drop target 未變(每 dragOver 跨 row 才變)時回傳 prev,
      // React 對相同 reference bail out,避免每次 over 事件重建 contextValue → 全樹 TreeItem re-render。
      const inPlace = staysInPlaceRef.current(String(active.id), { id: String(over.id), position })
      setDropTarget(prev => {
        if (inPlace) return null
        const id = String(over.id)
        return prev && prev.id === id && prev.position === position && prev.depth === finalDepth ? prev : { id, position, depth: finalDepth }
      })

      // Auto-expand collapsed folder after 500ms hover (lets users drop into deep levels without releasing first)
      if (position === 'inside' && hasChildren && !expandedIds.has(String(over.id))) {
        // 已經在等同一個資料夾 → 不重新計時(每一步移動都會走到這裡,手微微抖動不該讓它永遠不展開)
        if (autoExpandTimerRef.current && autoExpandIdRef.current === String(over.id)) return
        cancelAutoExpand()
        autoExpandIdRef.current = String(over.id)
        autoExpandTimerRef.current = setTimeout(() => {
          autoExpandTimerRef.current = null
          toggleExpandRef.current(String(over.id))
        }, 500)
      } else {
        cancelAutoExpand()
      }
    }, [cancelAutoExpand, expandedIds, getDragInfo, isInSubtree, size])

    const dropTargetRef = useLatest(dropTarget)

    // C2/B2 修(2026-09-07):TreeView 自有的繁中播報只有**鍵盤重排**那條路在寫,
    // 滑鼠拖曳走的是 dnd-kit 的英文預設 —— 實測整趟拖曳下來自有播報區維持空字串。
    // 這裡把指標路徑也接上,並誠實回報結果:守衛擋下(不合法 target / 子樹內)
    // 就播「未變更」而不是假的成功。共用 SSOT 見 `lib/drag-announcements.ts`。
    const dragOutcomeRef = React.useRef<DragOutcome | null>(null)
    // 拖曳播報念的名稱與位置(2026-12-01,BL-085;研究 158 D2 甲:名稱 + 位置,永不念 id):
    // 名稱 = 項目 label(字串直接用;是元素就取那一列畫出來的字;都沒有 = 沒有名字),位置 = 同一層(同一個父項)第幾項(畫面上展開的那幾項)。
    // 跟鍵盤重排的 `getNodeLabelText` 差在最後一步:那一支沒有字時退回 id,這裡不退。
    // 某一層(`parentId`;null = 最外層)此刻畫面上的項目 id(DOM 序,收合的分支不算)
    const openSiblingIds = React.useCallback((parentId: string | null): string[] => {
      const tree = treeRef.current
      if (!tree) return []
      return Array.from(tree.querySelectorAll<HTMLElement>('[data-tree-id]'))
        .filter(isInOpenBranch)
        .filter((el) => (el.dataset.treeParentId || null) === parentId)
        .map((el) => el.dataset.treeId ?? '')
    }, [])
    const parentIdOf = React.useCallback((id: string): string | null =>
      treeRef.current?.querySelector<HTMLElement>(`[data-tree-id="${attrValue(id)}"]`)?.dataset.treeParentId || null, [])
    const dragItemInfo = React.useCallback((id: string): DragItemInfo => {
      const info = getDragInfo(id)
      const text = typeof info?.label === 'string' ? info.label : treeRef.current?.querySelector<HTMLElement>(rowSelector(id))?.textContent?.trim()
      const index = openSiblingIds(parentIdOf(id)).indexOf(id)
      return { name: text || undefined, position: index >= 0 ? index + 1 : undefined }
    }, [getDragInfo, openSiblingIds, parentIdOf])
    // 放下後的位置(同鍵盤重排 `movedIndex` 的算法:拿掉被拖的那一項再插入):before / after = 目標那一層;
    // inside = 接在資料夾子項尾端(consumer 對 inside 的慣例,同鍵盤重排「移入」);資料夾收合時子項沒掛上、算不出來 → 不給位置。
    const treeDropPlacement = React.useCallback((sourceId: string, dt: { id: string; position: TreeDropPosition }): { position?: number; count?: number } => {
      if (dt.position === 'inside') {
        if (!expandedIds.has(dt.id)) return {}
        const children = openSiblingIds(dt.id).filter((id) => id !== sourceId)
        return { position: children.length + 1, count: children.length + 1 }
      }
      const order = openSiblingIds(parentIdOf(dt.id)).filter((id) => id !== sourceId)
      const targetIndex = order.indexOf(dt.id)
      if (targetIndex < 0) return {}
      return { position: (dt.position === 'before' ? targetIndex : targetIndex + 1) + 1, count: order.length + 1 }
    }, [expandedIds, openSiblingIds, parentIdOf])
    // 換了上層時念新的上層(`DragOutcome.destination` 的 `{ parent }` 寫法 → 放下句「到『X』底下 / 到最上層」,與 DataTable 樹狀搬移、
    // 鍵盤重排的移入 / 移出同一句;2026-12-06 BL-250 乙,user「可以，TreeView 和 drag-announcements 的 BL-250 照乙進 160」;
    // 2026-12-03 BL-184 起原本給字串、念「到『X』」)。新的父項 = inside 的那個資料夾 / before・after 那一項的父項;
    // 跟原本的父項相同(同一層裡重排)→ 不給;變成最外層 → `parent: null`(念「到最上層」)
    const treeDropDestination = React.useCallback((sourceId: string, dt: { id: string; position: TreeDropPosition }): DragOutcome['destination'] => {
      const nextParent = dt.position === 'inside' ? dt.id : parentIdOf(dt.id)
      if (nextParent === (getDragInfo(sourceId)?.parentId ?? null)) return undefined
      if (nextParent === null) return { parent: null }
      return { parent: { name: dragItemInfo(nextParent).name } }
    }, [parentIdOf, dragItemInfo, getDragInfo])
    React.useInsertionEffect(() => {
      staysInPlaceRef.current = (sourceId, dt) => {
        // 已經畫著線的落點上一次判過了:每一步移動都會問,不必每次重掃整棵樹
        if (dropTargetRef.current?.id === dt.id && dropTargetRef.current.position === dt.position) return false
        if (treeDropDestination(sourceId, dt) !== undefined) return false
        const { position } = treeDropPlacement(sourceId, dt)
        return position !== undefined && position === dragItemInfo(sourceId).position
      }
    })
    // 指標拖曳的播報走 polite 區域 + 操作說明(2026-09-27 OE10;先前交給 dnd-kit 寫死的 assertive 區域)
    // 只有指標拖曳走 dnd-kit(感測器只掛指標);鍵盤重排另有自己的操作說明與播報
    const drag = useDragAccessibility({ getOutcome: () => dragOutcomeRef.current, kind: 'item', keyboard: 'none', describe: (item) => dragItemInfo(String(item.id)) })

    const handleDragEnd = React.useCallback((event: DragEndEvent) => {
      dragOutcomeRef.current = null
      cancelAutoExpand()
      const { active, over } = event
      const dt = dropTargetRef.current
      // descendant guard 同 handleDragOver(dt 已由 dragOver guard 保證為 null,此為 belt-and-braces)
      // 來源那一項被刪掉了 → 不發事件、念「未變更順序」;指標停著沒動時 handleDragOver 不會再跑,這裡也要看
      if (over && getDragInfo(String(active.id)) && !isInSubtree(String(over.id), String(active.id)) && dt) {
        dragOutcomeRef.current = { kind: 'item', name: dragItemInfo(String(active.id)).name, destination: treeDropDestination(String(active.id), dt), ...treeDropPlacement(String(active.id), dt) }
        onDragEndProp?.({
          sourceId: String(active.id),
          // 跟指示線與播報同一個目標:指標往左收到上一層時,目標是那個資料夾(X 軸),不是指標底下的那一列
          targetId: dt.id,
          position: dt.position,
        })
      }
      setDraggingId(null)
      setDropTarget(null)
    }, [cancelAutoExpand, onDragEndProp, getDragInfo, isInSubtree, dragItemInfo, treeDropPlacement, treeDropDestination, dropTargetRef])

    const handleDragCancel = React.useCallback(() => {
      cancelAutoExpand()
      setDraggingId(null)
      setDropTarget(null)
    }, [cancelAutoExpand])

    // ── Actions ──
    const toggleExpand = React.useCallback(
      (id: string) => {
        setExpandedIds((prev) => {
          const next = new Set(prev)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      },
      [setExpandedIds]
    )
    React.useInsertionEffect(() => { toggleExpandRef.current = toggleExpand })

    // ── 步驟導覽樹(tree-view.spec.md「步驟導覽樹」;判定 = ./tree-step-navigation.ts)──
    // 由明確的 `stepNavigation` 打開(2026-10-27 前是「單選 + expandOnSelect」這個組合自動成立 —— 一般的樹開了 expandOnSelect 就被連帶改成步驟導覽,
    // 拿組合當「這是步驟樹」的代理,M37;NJ-12)。步驟導覽樹包含 expandOnSelect 的點文字展開。
    const stepTree = stepNavigation && selectionMode === 'single'
    const expandOnSelect = expandOnSelectProp || stepTree
    if (process.env.NODE_ENV !== 'production' && stepNavigation && selectionMode !== 'single') {
      warnStepOnce(`step-mode:${ariaLabel ?? ariaLabelledby ?? ''}`, 'tree-view/step-navigation-needs-single-selection', '[DS] TreeView:stepNavigation 只用在單選的樹(selectionMode="single";tree-view.spec.md「步驟導覽樹」),其他選取模式不會變成步驟導覽。')
    }
    // 只展開、永不收合:點大步驟的文字「會換位置」時用(2026-10-07 前這裡一律 toggleExpand —— 從別處點已展開的大步驟會選它又把它收起,總帳 T5)
    const expandIds = React.useCallback(
      (ids: readonly string[]) => {
        if (ids.length === 0) return
        setExpandedIds((prev) => {
          if (ids.every((id) => prev.has(id))) return prev
          const next = new Set(prev)
          for (const id of ids) next.add(id)
          return next
        })
      },
      [setExpandedIds]
    )
    // 連點保護:記下最近一次「點在列的文字上」是哪一列、什麼時候、焦點留在哪(tree-step-navigation.ts isRepeatClick;時間用單調遞增的 performance.now)
    const lastRowClickRef = React.useRef<StepClick | null>(null)
    const clickRowText = React.useCallback(
      (id: string, detail: number, resolve: (repeatOf: StepClick | null) => StepActivation) => {
        const at = performance.now()
        const previous = lastRowClickRef.current
        const action = resolve(isRepeatClick(previous, id, at, detail) ? previous : null)
        // 每一下都更新(從**上一下**量起):連續快點幾下都算同一串,跟系統數「第幾下」一樣;
        // 被擋下的那一下 action.focus = 第一下的落點,所以整串都沿用它
        lastRowClickRef.current = { rowId: id, at, focus: action.focus }
        return action
      },
      []
    )
    const noteChevronClick = React.useCallback(() => { lastRowClickRef.current = null }, [])
    // 焦點要去的列可能是這一下才展開出來的(A2 帶到第一個子步驟):等這一輪 commit,子樹掛上之後再放(下方 layout effect)
    const pendingFocusRef = React.useRef<string | null>(null)
    const requestFocus = React.useCallback((id: string) => {
      pendingFocusRef.current = id
      setFocusedId(id)
      const row = treeRef.current?.querySelector<HTMLElement>(rowSelector(id))
      if (row) { row.focus({ preventScroll: true }); pendingFocusRef.current = null }
    }, [setFocusedId])
    useLayoutEffect(() => {
      const pending = pendingFocusRef.current
      if (pending == null) return
      const row = treeRef.current?.querySelector<HTMLElement>(rowSelector(pending))
      if (!row) return
      pendingFocusRef.current = null
      row.focus({ preventScroll: true })
    })
    // 開發模式:同一棵步驟樹不混用「有自己頁面」與「沒有自己頁面」兩種大步驟(tree-view.spec.md「步驟導覽樹」指引;總帳 T3b)。
    // 只看得到已掛載的列(收起的子樹不在 registry),所以是盡力而為的提醒,不是保證。
    useDevEffect(() => {
      if (process.env.NODE_ENV === 'production' || !stepTree) return
      let pageBig = false
      let pagelessBig = false
      for (const node of nodesRef.current.values()) {
        if (!node.hasChildren || !node.step) continue
        if (node.step.selectable) pageBig = true
        else pagelessBig = true
      }
      if (pageBig && pagelessBig) {
        warnStepOnce(`mixed:${ariaLabel ?? ariaLabelledby ?? ''}`, 'tree-view/step-tree-mixed-big-steps',
          '[DS] TreeView 步驟導覽樹:同一棵樹同時有「有自己頁面」與「沒有自己頁面」(selectable={false})兩種大步驟 —— 規格要求一棵樹只用其中一種(tree-view.spec.md「步驟導覽樹」),否則灰底代顯與列尾結果在同一棵樹裡會有兩套規則。')
      }
    })
    const select = React.useCallback(
      (id: string) => {
        if (selectionMode === 'none') return
        setSelectedIds((prev) => {
          if (selectionMode === 'single') {
            return new Set([id])
          }
          // multiple
          const next = new Set(prev)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      },
      [selectionMode, setSelectedIds]
    )

    // 鍵盤 Enter / 空白鍵「選取這一列」:走那一列 TreeItem 自己的步驟判斷(它讀得到收起子樹的結構);沒有就照舊選取
    const activateFromKeyboard = (id: string) => {
      const step = getNodeInfo(id)?.step
      if (step) step.activate('keyboard')
      else select(id)
    }

    // ── Keyboard reorder(Cmd/Ctrl+Shift+方向鍵,2026-07-14 v1)──
    // 設計 SSOT:tree-view.spec.md「鍵盤重排」。與 pointer 路徑共用 TreeDragEndEvent 契約 +
    // onDragEnd prop + registry(consumer API 零改動);每按一下立即 commit(無 grab-mode /
    // 無預覽,對齊 Notion Cmd/Ctrl+Shift+Arrow 移動 block:https://www.notion.com/help/keyboard-shortcuts,
    // WebFetch 驗證紀錄 .claude/logs/treeview-keyboard-dnd-design.md#L25)。
    // 不用 dnd-kit KeyboardSensor:它是「按住 → 方向鍵搬 → 放開」的抓取模式(https://dndkit.com/api-documentation/sensors/keyboard),
    // 啟動鍵是 Enter / 空白鍵 —— 本元件那兩個鍵是「選取目前列」;每按即 commit 的語意也與抓取模式不同。
    // (2026-09-25 更正:舊理由「列不可聚焦、與虛擬焦點結構性不相容」在列改為真焦點後已不成立。)

    // 播報用 label 文字:registry label 是 ReactNode — string 直接用,否則退 DOM row textContent;都沒有 = 空字串
    // (2026-12-01 前退回 id;研究 158 D2 甲「永不念 id」,預設句遇到空字串改念「項目」,見 DEFAULT_REORDER_ANNOUNCEMENTS)。
    const getNodeLabelText = React.useCallback(
      (id: string): string => {
        const info = getNodeInfo(id)
        if (typeof info?.label === 'string') return info.label
        const rowEl = treeRef.current?.querySelector<HTMLElement>(rowSelector(id))
        return rowEl?.textContent?.trim() ?? ''
      },
      [getNodeInfo]
    )

    // 一次搬移的判斷與執行 —— 鍵盤重排(下面 handleKeyboardReorder)與列的 ⋯ 選單(TreeItemMoveItems,經 context 的 planMove)
    // 共用這一支,兩條路的語意、邊界、停用原因、播報完全同一份(tree-view.spec.md「點得到的替代路徑」)。
    // 先判斷不動資料:做不到 → `{ blocked: 原因 }`(鍵盤念它、選單項停用時當原因);做得到 → `{ run }`,呼叫才發 onDragEnd + 播報。
    // `source` 只決定搬完焦點去哪:鍵盤 = 被移動的那一列;選單 = 不搬(選單關閉時 DropdownMenu 把焦點還給這一列的 ⋯)。
    // code-quality-allow: long-function — 四鍵語意(同層上下 / 移入 / 移出)+ 邊界播報結構緊密,
    // 拆 sub-fn 會跨 fn 傳 siblings / announce state 反而複雜(同 handleKeyDownCapture 先例)
    const planReorder = React.useCallback(
      (key: RovingReorderKey, sourceId: string, source: 'keyboard' | 'menu'): TreeMovePlan | null => {
        const tree = treeRef.current
        if (!tree) return null
        const sourceEl = tree.querySelector<HTMLElement>(`[data-tree-id="${attrValue(sourceId)}"]`)
        // disabled node 不可移(鍵盤導覽本就跳過 disabled、停用列也不畫 ⋯,此為防禦 guard)
        if (!sourceEl || !isRowEnabled(rowOf(sourceEl) ?? sourceEl)) return null

        const label = getNodeLabelText(sourceId)
        // 同層 siblings(DOM 序)。focused node 可見 ⇒ 其 parent 已展開 ⇒ 全 siblings 已 mount。
        const parentId = sourceEl.dataset.treeParentId || null
        const visibleItems = Array.from(
          tree.querySelectorAll<HTMLElement>('[data-tree-id]')
        ).filter(isInOpenBranch)
        const siblings = visibleItems.filter((el) => (el.dataset.treeParentId || null) === parentId)
        const sourceIndex = siblings.findIndex((el) => el.dataset.treeId === sourceId)
        if (sourceIndex < 0) return null
        const isEnabled = (el: HTMLElement) => isRowEnabled(rowOf(el) ?? el)

        // 發出與 pointer 路徑同型的 TreeDragEndEvent,並排定 re-render 後 scrollIntoView
        // (既有 effect 只在 isFocused 變化時跑;同 id 移動不 re-fire,故此處補)。
        // 結構安全 assert:四鍵語意(sibling 間 / 進 prev sibling / 出 parent)結構上
        // 不可能移進自己子樹;防禦性仍擋(與 pointer descendant guard 共用 isInSubtree SSOT)—— 擋下 = null(不搬、不念、選單不放這一項)。
        const structurallyValid = (targetId: string) => targetId !== sourceId && !isInSubtree(targetId, sourceId)
        const commit = (targetId: string, position: TreeDropPosition) => {
          onDragEndProp?.({ sourceId, targetId, position })
          requestAnimationFrame(() => {
            const movedRow = treeRef.current?.querySelector<HTMLElement>(rowSelector(sourceId))
            movedRow?.scrollIntoView?.({ block: 'nearest' })
            // 2026-09-25(總帳 B9 改真焦點後):React 搬動 / 重掛那一列時,瀏覽器會把焦點丟到 body ——
            // 鍵盤使用者按完一下就失去位置。焦點還給被移動的那一列(虛擬焦點時代靠 aria-activedescendant 自動跟上)。
            if (source === 'keyboard' && movedRow && document.activeElement !== movedRow) movedRow.focus({ preventScroll: true })
          })
        }

        // 同層移動後的 1-based 新序數(播報用):移除 source 再插入的模擬;同層總數不變。
        const movedIndex = (targetId: string, position: 'before' | 'after'): number => {
          const order = siblings.map((el) => el.dataset.treeId).filter((id) => id !== sourceId)
          const targetIndex = order.indexOf(targetId)
          return (position === 'before' ? targetIndex : targetIndex + 1) + 1
        }

        switch (key) {
          case 'ArrowUp':
          case 'ArrowDown': {
            // disabled sibling 不可當 target 錨點(pointer useDroppable 同樣 disable)——
            // 相鄰 sibling disabled 時錨到最近 enabled sibling 並翻轉 before/after 表達同一插槽
            // (可達位置與 pointer 一致);整個方向皆無 enabled sibling → 視同邊界。
            const dir = key === 'ArrowUp' ? -1 : 1
            const boundary = dir < 0 ? ('top' as const) : ('bottom' as const)
            const adjacent = siblings[sourceIndex + dir]
            if (!adjacent) return { blocked: announcements.blocked({ reason: boundary, label }) }
            let target: HTMLElement | undefined
            let position: 'before' | 'after' = dir < 0 ? 'before' : 'after'
            if (isEnabled(adjacent)) {
              target = adjacent
            } else {
              for (let i = sourceIndex + dir; i >= 0 && i < siblings.length; i += dir) {
                if (isEnabled(siblings[i])) { target = siblings[i]; break }
              }
              position = dir < 0 ? 'after' : 'before' // 錨到最近 enabled sibling 的另一側 = 相鄰插槽
            }
            if (!target) return { blocked: announcements.blocked({ reason: boundary, label }) }
            const targetId = target.dataset.treeId!
            if (!structurallyValid(targetId)) return null
            return {
              run: () => {
                commit(targetId, position)
                setReorderAnnouncement(
                  announcements.moved({
                    label,
                    targetLabel: getNodeLabelText(targetId),
                    position,
                    index: movedIndex(targetId, position),
                    count: siblings.length,
                  })
                )
              },
            }
          }
          case 'ArrowRight': {
            // 移入:成為最近 enabled 上一 sibling 的子項(沿用 pointer「inside 限 folder」規則)
            let target: HTMLElement | undefined
            for (let i = sourceIndex - 1; i >= 0; i--) {
              if (isEnabled(siblings[i])) { target = siblings[i]; break }
            }
            if (!target) return { blocked: announcements.blocked({ reason: 'not-folder', label }) }
            const targetId = target.dataset.treeId!
            if (target.dataset.treeAcceptsChildren !== 'true') {
              return { blocked: announcements.blocked({ reason: 'not-folder', label, targetLabel: getNodeLabelText(targetId) }) }
            }
            if (!structurallyValid(targetId)) return null
            return {
              run: () => {
                const wasExpanded = expandedIds.has(targetId)
                commit(targetId, 'inside')
                // 移入 collapsed folder:允許 + 自動展開(pointer 500ms hover auto-expand 的鍵盤對應物)
                if (!wasExpanded) toggleExpand(targetId)
                // 序數:consumer 對 inside 的慣例語意 = append 到 children 尾端;
                // folder 原收合 → children 未 mount 無從計數 → 播報省略序數(誠實不猜)。
                const childCount = wasExpanded
                  ? visibleItems.filter((el) => el.dataset.treeParentId === targetId).length
                  : undefined
                setReorderAnnouncement(
                  announcements.movedInside({
                    label,
                    folderLabel: getNodeLabelText(targetId),
                    index: childCount !== undefined ? childCount + 1 : undefined,
                    count: childCount !== undefined ? childCount + 1 : undefined,
                  })
                )
              },
            }
          }
          case 'ArrowLeft': {
            // 移出:成為 parent 的下一個 sibling(outdent)
            if (!parentId) return { blocked: announcements.blocked({ reason: 'root', label }) }
            if (!structurallyValid(parentId)) return null
            return {
              run: () => {
                const parentRow = tree.querySelector<HTMLElement>(rowSelector(parentId))
                const level = Number(parentRow?.getAttribute('aria-level') ?? '1')
                // 新的上層 = 原本那個 folder 的上層;搬完接在那個 folder 之後 → 序數 = folder 的序數 + 1、總數多 1(搬之前量,BL-250)
                const newParentId = visibleItems.find((el) => el.dataset.treeId === parentId)?.dataset.treeParentId || null
                const parentSiblings = visibleItems.filter((el) => (el.dataset.treeParentId || null) === newParentId)
                const parentIndex = parentSiblings.findIndex((el) => el.dataset.treeId === parentId)
                commit(parentId, 'after')
                setReorderAnnouncement(
                  announcements.movedOut({
                    label,
                    parentLabel: getNodeLabelText(parentId),
                    level,
                    newParentLabel: newParentId ? getNodeLabelText(newParentId) : '',
                    topLevel: newParentId === null,
                    index: parentIndex + 2,
                    count: parentSiblings.length + 1,
                  })
                )
              },
            }
          }
        }
      },
      [expandedIds, toggleExpand, onDragEndProp, getNodeLabelText, isInSubtree, announcements]
    )

    // 鍵盤重排(Cmd/Ctrl+Shift+方向鍵):判斷 → 做不到就念原因,做得到就搬
    const handleKeyboardReorder = React.useCallback(
      (key: RovingReorderKey, sourceId: string) => {
        const plan = planReorder(key, sourceId, 'keyboard')
        if (!plan) return
        if ('blocked' in plan) setReorderAnnouncement(plan.blocked)
        else plan.run()
      },
      [planReorder]
    )

    // 列的 ⋯ 選單:只在開了 draggable、有 onDragEnd 時放搬移項(沒有寫回回呼的選單項做了也沒有結果)
    const moveActions = draggable && onDragEndProp ? moveActionsProp : NO_MOVE_ACTIONS
    const planMove = React.useCallback(
      (action: TreeMoveAction, id: string) => planReorder(MOVE_ACTION_KEY[action], id, 'menu'),
      [planReorder]
    )

    // ── Context value ──
    const contextValue = React.useMemo<TreeViewContextValue>(
      () => ({
        size,
        context,
        selectionMode,
        expandOnSelect,
        stepTree,
        draggable,
        moveActions,
        planMove,
        draggingId,
        dropTarget,
        expandedIds,
        selectedIds,
        rowFocus,
        toggleExpand,
        expandIds,
        select,
        setFocusedId,
        focusRow,
        requestFocus,
        clickRowText,
        noteChevronClick,
        onRowUnmount,
        onRowChange,
        registerNode,
        unregisterNode,
        getNodeInfo,
      }),
      [
        size,
        context,
        selectionMode,
        expandOnSelect,
        stepTree,
        draggable,
        moveActions,
        planMove,
        draggingId,
        dropTarget,
        expandedIds,
        selectedIds,
        rowFocus,
        toggleExpand,
        expandIds,
        select,
        setFocusedId,
        focusRow,
        requestFocus,
        clickRowText,
        noteChevronClick,
        onRowUnmount,
        onRowChange,
        registerNode,
        unregisterNode,
        getNodeInfo,
      ]
    )

    // ── Keyboard handler(2026-09-25 總帳 B9:樹狀表格路線;2026-09-26 判定與執行併入共用零件)──
    // 判定 = lib/roving-list-keyboard.ts `resolveRovingKey`(與 Sidebar / FileUpload / Command 同一份按鍵表),
    // 執行 = 同檔 `applyRovingAction`;這裡只讀樹自己的 DOM 狀態(哪一列、展開與否、上一層),以及重排。
    // 用 capture(同 Sidebar):方向鍵整串歸樹,搶在列上按鈕自己的處理之前 —— 列上的選單鈕按 ↓ 換下一列、
    // 不開選單(X6「統一成側欄做法」;開選單用 Enter / 空白鍵)。2026-09-26 之前在冒泡階段,選單鈕的 ↓ 讓給 Radix 開選單。
    // 不包 useCallback:它只掛在一個 DOM 節點上,每次 render 讀最新的 props.onKeyDownCapture / expandedIds(同下方 onFocus)
    const handleKeyDownCapture = (e: React.KeyboardEvent<HTMLDivElement>) => {
      ;(props as React.HTMLAttributes<HTMLDivElement>).onKeyDownCapture?.(e)
      const tree = treeRef.current
      if (!tree) return
      const target = e.target as HTMLElement
      // React 合成事件會穿過 portal 傳遞(例:列上選單鈕打開的選單),DOM 上不在這棵樹裡的一律不管
      if (!tree.contains(target)) return
      const row = target.closest<HTMLElement>(ROW_SELECTOR)
      const id = row?.dataset.treeRow
      if (!row || !id) return
      const onRow = target === row
      const actions = getRowActions(row)
      // 列裡不在動作格的東西(展開箭頭、勾選框:都是 tabIndex=-1 的視覺件):交給它自己
      if (!onRow && !actions.includes(target)) return

      const wrapper = row.closest<HTMLElement>('[data-tree-id]')
      const parentId = wrapper?.dataset.treeParentId || null
      const action = resolveRovingKey({
        ...keyStateOf(e),
        focus: onRow ? 'item' : 'control',
        controlCount: actions.length,
        controlIndex: onRow ? -1 : actions.indexOf(target),
        controlIsTextEntry: !onRow && isTextEntryElement(target),
        caretAtEnd: !onRow && !isImeComposing(e) && releasesArrowRight(target, e.repeat),
        tree: { hasChildren: wrapper?.dataset.treeHasChildren === 'true', expanded: expandedIds.has(id), hasParent: parentId != null },
        // 打字跳位只在列上(按鈕上打字沒有意義;動作格裡的輸入框由 controlIsTextEntry 保住自己的打字)
        typeahead: onRow,
        // 未啟用拖曳 → 重排組合整組 no-op(modifier 組合不落入導覽)
        reorderable: draggable,
      })
      if (action.type === 'reorder') {
        e.preventDefault() // 阻止瀏覽器原生行為(捲動 / 文字選取)
        if (draggingId !== null) return // pointer 拖曳進行中 → 互斥,忽略鍵盤重排
        handleKeyboardReorder(action.key, id)
        return
      }
      // 看得到的列(DOM 序)。停用列不是方向鍵的落點(既有規則),但焦點可能經 ← 停在停用的上一層,
      // 所以相鄰列以 DOM 序從目前這一列往前 / 往後找第一個可用列(pickRovingTarget)。
      applyRovingAction(action, {
        event: e,
        item: row,
        controls: actions,
        items: Array.from(tree.querySelectorAll<HTMLElement>(ROW_SELECTOR)).filter(isInOpenBranch),
        isNavigable: isRowEnabled,
        focusOptions: { preventScroll: true },
        onExpand: () => toggleExpand(id),
        onCollapse: () => toggleExpand(id),
        onParent: () => { if (parentId) focusRow(parentId) },
        // 選取 = 「到那一步」:步驟導覽樹走 TreeItem 自己的判斷(A2 帶到第一個子步驟時一併展開;原地開合仍是 → / ←)
        // 停用的上一層經 ← 走得到,按了沒有反應(同滑鼠;tree-view.spec.md「鍵盤導覽」)
        onActivateItem: () => { if (isRowEnabled(row)) activateFromKeyboard(id) },
        onTypeahead: (char) => typeahead(char, row),
      })
    }

    // ── 打字跳位(typeahead;2026-09-29 待辦總帳 N46)──
    // keyboard-model-canonical.md 五條判準第 2 條把「打字前導」列為樹必備的鍵盤模型;規格 tree-view.spec.md「鍵盤導覽」。
    // W3C APG Tree View 逐字:"Type a character: focus moves to the next node with a name that starts with the typed character." /
    // "Type multiple characters in rapid succession: focus moves to the next node with a name that starts with the string of
    // characters typed."(https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)。
    // 名字 = 列的 accessible name(aria-labelledby 指到的 label 文字),比對折疊大小寫;候選 = 看得到、沒停用的列,
    // 從目前這一列的**下一列**往後找、到底再從頭(繞回一圈,最後才是自己 → 只有自己符合就不動)。
    // 連打同一個字母(「bb」)而沒有名字以「bb」開頭時退回單字循環(連按同一鍵 = 在同字母的列之間輪流)。
    // 字串累積窗 1000ms(AI 推導,無外部出處;超過就當重新開始)。判定在 lib/roving-list-keyboard.ts(`typeahead` 格),
    // 這裡只做「找哪一列、搬焦點」。
    const typeahead = (char: string, row: HTMLElement) => {
      const tree = treeRef.current
      if (!tree) return
      const now = Date.now()
      const state = typeaheadRef.current
      const buffer = now - state.at <= TYPEAHEAD_WINDOW_MS ? state.buffer + char : char
      typeaheadRef.current = { buffer, at: now }
      const rows = Array.from(tree.querySelectorAll<HTMLElement>(ROW_SELECTOR)).filter((r) => isInOpenBranch(r) && isRowEnabled(r))
      const nameOf = (r: HTMLElement) => {
        const labelledBy = r.getAttribute('aria-labelledby')
        const label = labelledBy ? document.getElementById(labelledBy) : null
        return (label?.textContent ?? '').trim().toLocaleLowerCase()
      }
      const start = rows.indexOf(row)
      const ordered = [...rows.slice(start + 1), ...rows.slice(0, start + 1)]
      const find = (prefix: string) => ordered.find((r) => nameOf(r).startsWith(prefix))
      const lower = buffer.toLocaleLowerCase()
      const sameChar = lower.length > 1 && [...lower].every((c) => c === lower[0])
      const target = find(lower) ?? (sameChar ? find(lower[0]) : undefined)
      target?.focus({ preventScroll: true })
    }

    const treeEl = (
      <div
        // {...props} 在最前:內部 role/style(--tree-view-px)/onKeyDownCapture 必須勝過 consumer
        // 誤傳(原 spread 在最後 → consumer style 會整組蓋掉 --tree-view-px、鍵盤 handler 蓋掉鍵盤導覽);
        // consumer 的 onKeyDownCapture 由 handleKeyDownCapture 先呼叫再接手(同 SidebarMenu)
        {...props}
        ref={treeRef}
        onPointerDownCapture={(e) => { dragRelease.pressed(); props.onPointerDownCapture?.(e) }}
        // 拖過之後放開的那一下:列、展開箭頭、勾選框、列上按鈕都不動作
        onClickCapture={(e) => { if (dragRelease.isRelease(e)) { e.preventDefault(); e.stopPropagation() } else props.onClickCapture?.(e) }}
        // 2026-09-25 總帳 B9:tree → treegrid。W3C 只在樹狀表格定義了「列上的按鈕」怎麼走
        // (來源見 tree-view.spec.md「A11y 預設」);容器本身不再可聚焦,唯一的 Tab 停靠點是 tabStopId 那一列。
        role="treegrid"
        aria-multiselectable={selectionMode === 'multiple' || undefined}
        // 選好的列可能收在資料夾裡、沒畫出來 → 樹自己說有沒有選到東西(BulkActionBar 認它服務的是哪一份清單)
        data-has-selection={(selectionMode === 'multiple' && selectedIds.size > 0) || undefined}
        // 鍵盤重排操作說明(sr-only,僅 draggable;與 consumer 傳入的 aria-describedby 合併)
        aria-describedby={
          [props['aria-describedby'], draggable ? reorderInstructionsId : undefined]
            .filter(Boolean)
            .join(' ') || undefined
        }
        className={cn(
          // TreeView root 不加任何 py——呼吸空間由外層容器負責:
          //   - 在 SidebarGroup 內: SidebarGroup py-2 提供
          //   - 在 DropdownMenuContent 內: content py-2 提供
          //   - 獨立使用(story demo): consumer 自己加 py-2
          // 這樣才能跟 DropdownMenu / MenuGroup 的結構一致(group 是容器,row 是內容)。
          // 2026-09-25:原本這裡的「有 aria-activedescendant 才抑制容器外框」(@focus-suppress A)隨虛擬焦點一起拿掉 ——
          // 容器已不可聚焦,框由拿到真焦點的那一列自己畫(TreeItem 列的 focus-visible:focus-ring-inset)。
          'flex flex-col',
          className,
        )}
        style={{
          ['--tree-view-px' as string]: CONTEXT_PX_VAR[context],
          ...props.style,
        } as React.CSSProperties}
        onKeyDownCapture={handleKeyDownCapture}
        // 焦點落在任何一列或列裡的按鈕 → 記下是哪一列(它就是下一次 Tab 進來的落點;總帳 B9)
        onFocus={(e) => {
          ;(props as React.HTMLAttributes<HTMLDivElement>).onFocus?.(e)
          const tree = treeRef.current
          const target = e.target as HTMLElement
          // React 合成的 focus 事件也會穿過 portal 冒泡;只認 DOM 上在這棵樹裡的
          if (!tree || !tree.contains(target)) return
          const id = target.closest<HTMLElement>(ROW_SELECTOR)?.dataset.treeRow
          if (id && id !== rowFocus.get().focusedId) setFocusedId(id)
        }}
      >
        {children}
      </div>
    )

    return (
      <TreeViewContext.Provider value={contextValue}>
        {/* RowSizeProvider:讓 TreeView 子樹內任何 <ItemIcon> / <ItemAvatar> /
            <ItemInlineAction> 自動讀到對的 size,跟 SidebarProvider 同一條規則。
            inlineActions API 也吃這個 context。 */}
        <RowSizeProvider value={size}>
        {/* 永遠包 DndContext(hooks 不能 conditional call)。不 draggable 時無 sensors = 不可拖 */}
        <DndContext
          sensors={draggable ? sensors : undefined}
          collisionDetection={dropCollisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragMove={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
          accessibility={drag.accessibility}
        >
          {treeEl}
          {/* 指標拖曳播報的 polite 區域(sr-only;lib/drag-announcements.ts useDragAccessibility);鍵盤重排另有下方自有區域 */}
          {drag.liveRegion}
          {draggable && (
            <>
              {/* 鍵盤重排 SR 播報 — TreeView 自有 sr-only polite live region(單一節點覆寫式更新;
                  照 command.tsx CommandEmptyStatus 先例)。渲染在 role="treegrid" 之外
                  (treegrid 的合法 children 只有 row / rowgroup);dnd-kit DndContext 內建 live region
                  只播 dnd-kit drag session,自建鍵盤路徑觸不到,故必須自有。 */}
              <div role="status" aria-live="polite" className="sr-only">
                {reorderAnnouncement}
              </div>
              {/* 鍵盤重排操作說明 — tree 容器 aria-describedby 指向(對齊 dnd-kit
                  screenReaderInstructions 慣例:https://dndkit.com/guides/accessibility) */}
              <div id={reorderInstructionsId} className="sr-only">
                {announcements.instructions}
              </div>
            </>
          )}
          {draggable && (
            // 拖影經 `lib/drag-overlay-portal.tsx` portal 到 body(2026-12-20,BL-023;修前就地渲染,樹放在 Dialog / Sheet / FileViewer /
            // Popover / AI agent 浮層裡時被那一層封頂),外層帶這棵樹所在那一區的主題與密度;層級 `999` 收在那一支
            // (tokens/elevation/elevation.spec.md「疊放順序」第 10 列)。
            <DragOverlayPortal dropAnimation={null}>
              {draggingId ? (() => {
                const info = getDragInfo(draggingId)
                if (!info) return null // 來源那一項被刪掉了:拖影跟著收,不露出 id
                const IconComp = info.icon
                return (
                  <div ref={dragGhostRef} className={cn(
                    // 外殼(底色 / 邊框 / 圓角 / 陰影)只住 lib/drag-visual.ts dragGhostClass;這裡只排裡面
                    dragGhostClass,
                    'flex items-center gap-2 pointer-events-none',
                    size === 'lg' ? 'text-body-lg leading-compact px-4 py-2' : 'text-body leading-compact px-3 py-1.5',
                  )}>
                    {IconComp && <IconComp size={ICON_SIZE[size]} className="shrink-0" aria-hidden />}
                    <span className="text-foreground truncate max-w-[200px]">{info.label ?? draggingId}</span>
                  </div>
                )
              })() : null}
            </DragOverlayPortal>
          )}
        </DndContext>
        </RowSizeProvider>
      </TreeViewContext.Provider>
    )
  }
)
TreeView.displayName = 'TreeView'

// ═══════════════════════════════════════════════════════════════════════════
// TreeItem variants
// ═══════════════════════════════════════════════════════════════════════════

const treeItemVariants = cva(
  [
    // items-start:多行 label 時 prefix 留在第一行(item-layout 規則)
    'flex items-start gap-2 w-full',
    'cursor-pointer select-none',
    // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
    // 2026-09-07 刪 `outline-none`。2026-09-25 起這一列就是真焦點(roving tabindex,總帳 B9),
    // 焦點框由下方 TreeItem 的 `focus-visible:focus-ring-inset` 畫,更不能加 outline-none。
    // Label 字重 500(跟 SidebarMenuButton 一致)
    'font-medium',
  ],
  {
    variants: {
      // 消費 ROW_PADDING_BY_SIZE SSOT(item-anatomy.tsx)— drift risk 消除
      size: ROW_PADDING_BY_SIZE,
    },
    defaultVariants: {
      size: 'md',
    },
  }
)

// ═══════════════════════════════════════════════════════════════════════════
// TreeItem
// ═══════════════════════════════════════════════════════════════════════════

export interface TreeItemProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'id'> {
  /** 唯一 id。必填,用於 expand / select / keyboard 追蹤 */
  id: string
  /** 主要文字 */
  label: React.ReactNode
  /** 左側 icon(chevron 之後)。LucideIcon 型別,尺寸由 TreeView size 決定 */
  icon?: LucideIcon
  /**
   * Checkbox(多選模式,label 前方)。傳入 ReactNode(Checkbox 元件)。
   * 位置:在 chevron 之後、indicator/icon 之前。
   * 此 slot 僅是列 selection 的視覺鏡像；有效 React element 會由 TreeItem
   * 強制正規化為 `aria-hidden` + `tabIndex=-1`，不形成第二個 Tab 停靠點。
   * 單選模式通常不需要(用 bg-neutral-selected 表達選中)。
   */
  checkbox?: React.ReactNode
  /**
   * 右側 inline actions(suffix slot,宣告式 API)。對齊 `patterns/element-anatomy/inline-action.spec.md`
   * 與 `SidebarMenuButton.inlineActions` 的同一條規格——TreeItem / SidebarMenuButton /
   * 未來的 row primitive 全部用同一個 declarative API。
   *
   * Consumer 只宣告 intent,TreeItem 用 `<ItemInlineAction>` 自動渲染:
   * - Icon 尺寸 = `ICON_SIZE[treeViewSize]`(自動)
   * - Hover bg、tooltip、aria-label、cursor-pointer 自動處理
   * - **不可以**手刻 button JSX(canonical 實作在 `patterns/element-anatomy/item-anatomy.tsx` `ItemInlineAction`)
   * - 鍵盤:按鈕不在 Tab 路上;焦點在列上按 → 進第一顆、→ / ← 在按鈕間走、第一顆再 ← 回列(tree-view.spec.md「鍵盤導覽」)
   *
   * ```tsx
   * <TreeItem
   *   id="inbox"
   *   icon={Inbox}
   *   label="Inbox"
   *   inlineActions={[
   *     { icon: MoreVertical, label: '更多', onClick: handleMore },
   *     { icon: Plus,           label: '新增', onClick: handleAdd },
   *   ]}
   *   actionsReveal="hover"
   * />
   * ```
   *
   * 若需要永遠可見的 suffix(如 badge 計數),放在 `label` 內:
   * ```tsx
   * <TreeItem label={<>Inbox <Badge count={3} /></>} />
   * ```
   */
  inlineActions?: InlineActionConfig[]
  /**
   * 右側 actions slot(ReactNode)— escape hatch 供 consumer 放自訂元素
   * (如 DropdownMenu trigger / 自訂 popover / 多 tier 動作)。
   *
   * 跟 `inlineActions` 互斥(同時傳 `inlineActionsSlot` 會優先,`inlineActions` 被忽略)。
   * slot 裡每一個可聚焦的元素都會被設成 `tabIndex=-1`、改由 → / ← 走到,而且**每一個都必須有可讀名稱**
   * (aria-label / 可見文字;缺的話 dev 模式 console.warn)。
   *
   * 規則對齊 Input.endSlot canonical:90% case 用 `inlineActions` 宣告式 API,
   * 10% config 表達不出時走 slot。slot 裡的列內小鈕用公開的 `ItemInlineAction` / `ItemInlineActionButton`、不傳 size
   * (列的 RowSizeProvider 給尺寸,跟宣告式那幾顆同一套);`RowSizeProvider` 等接線零件 app-code 不 import
   * (`check_canonical_propagation.sh` E.2;規則 inline-action.spec.md「Escape hatch」)。
   */
  inlineActionsSlot?: React.ReactNode
  /**
   * Inline actions 的顯示模式:
   * - `"hover"`(預設):列被滑過、或鍵盤焦點在這一列(列本身或列裡的按鈕)時才出現,瞬間出現、不淡入
   *   (待辦總帳 L9;規則住 ItemSuffix `hoverReveal`,見 tree-view.spec.md「Hover-only Inline Actions」)
   * - `false`:常駐顯示
   *
   * 對齊 `SidebarMenuButton.actionsReveal`,同一套規則。
   */
  actionsReveal?: false | "hover"
  /**
   * 取代 icon 的位置,consumer 自訂的前方記號。設定後 icon 不渲染、改渲染 indicator;chevron 永遠保留(expandable=旋轉箭頭 / leaf=placeholder)。
   * **步驟結果不走這裡**(2026-10-07 起):成功 / 失敗用 `status`,畫在列尾(tree-view.spec.md「步驟結果」)。
   */
  indicator?: React.ReactNode
  /**
   * 這一列能不能被選(預設 true)。步驟導覽樹裡 `selectable={false}` = **沒有自己頁面的大步驟**:它只是把子步驟分組,
   * 本身永遠不會是「目前那一步」;點它的文字(或按 Enter / 空白鍵)會到它底下第一個能前往的子步驟並展開,
   * 目前那一步已在裡面時只展開或開合(tree-view.spec.md「步驟導覽樹」)。
   * 命名對齊 Ant Design TreeNode `selectable`、PrimeReact TreeNode `selectable`(Ant https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tree/index.en-US.md#L104;PrimeReact https://github.com/primefaces/primereact/blob/5cd9b145ce7d8b498e745002624ba958f307897e/components/lib/treenode/treenode.d.ts#L59-L61)。
   * 只用在有子步驟的列;同一棵樹不要混用兩種大步驟(開發模式會警告)。
   */
  selectable?: boolean
  /**
   * 步驟導覽樹:這一列**自己那一頁**做完的結果 —— `'completed'`(成功)/ `'error'`(失敗);不給 = 還沒有結果,不畫。
   * 畫在列尾(圖示與顏色與 FileItem 同一份),讀屏從列的說明念「已完成」/「錯誤」。
   * 只給有自己頁面的列;沒有自己頁面的大步驟(`selectable={false}`)沒有自己的結果,給了會被忽略(開發模式警告),
   * 它收起時由本元件替藏起來的子步驟代顯(tree-view.spec.md「步驟結果」)。命名與 FileItem `status` 同一組字。
   */
  status?: StepResult
  /** 是否停用 */
  disabled?: boolean
  /**
   * 這一列可以收子項(例:空資料夾)。目前沒有 `children` 時,拖曳落在列中間、鍵盤 `→` 重排與列選單「移入上一個資料夾」都能放進來;
   * 不畫展開箭頭(裡面還沒有東西可展開)。有 `children` 的列本來就可以,不用傳。
   */
  acceptsChildren?: boolean
  /** 子 TreeItem(有 children = expandable,沒有 = leaf) */
  children?: React.ReactNode
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const TreeItem = React.forwardRef<HTMLDivElement, TreeItemProps>(
  ({ id, label, icon: Icon, checkbox, inlineActions, inlineActionsSlot, actionsReveal = 'hover', indicator, selectable = true, status, disabled, acceptsChildren = false, children, className, style, onClick, ...props }, ref) => {
    const ctx = useTreeView()
    const depth = React.useContext(DepthContext)
    // 列上的讀屏字(展開鈕、步驟結果;I18nProvider `tree-view` / `steps`,BL-087)
    const { t } = useI18n()
    const stepResultText = useStepResultText()
    // 這一列的所有上層都展開著(這一列看得到);收起動畫期間的子列不算(步驟導覽樹的灰底不會同時出現在兩列)
    const branchOpen = React.useContext(BranchOpenContext)
    const {
      size,
      selectionMode,
      expandOnSelect,
      stepTree,
      draggable,
      moveActions,
      expandedIds,
      selectedIds,
      rowFocus,
      draggingId,
      dropTarget,
      toggleExpand,
      expandIds,
      select,
      setFocusedId,
      focusRow,
      requestFocus,
      clickRowText,
      noteChevronClick,
      onRowUnmount,
      onRowChange,
      registerNode,
      unregisterNode,
    } = ctx

    // 條件渲染沒成立的子項(false / null / 只包著它們的 Fragment)不算有子項 = 葉節點
    const hasChildren = flattenChildren(children).length > 0
    const isExpanded = expandedIds.has(id)
    // 沒有自己頁面的大步驟(selectable={false})永遠不是「選中的列」—— consumer 誤把它放進 selectedIds 也不算
    const isSelected = selectable && selectedIds.has(id)
    // isTabStop = 整棵樹唯一的 Tab 停靠點(roving tabindex;總帳 B9)
    const { isFocused, isTabStop } = useRowFocus(rowFocus, id)

    // ── 步驟導覽樹(tree-view.spec.md「步驟導覽樹」「步驟結果」;判定 = ./tree-step-navigation.ts)──
    // 沒有自己頁面的大步驟要知道收起來的子樹裡有誰(收起的子樹不掛載、不在 registry),所以從 children 讀;
    // 只有這種列會讀,檔案樹 / 側欄樹完全不走這段。
    const pageless = !selectable && hasChildren
    const stepChildren = React.useMemo(() => (pageless ? readStepNodes(children, id) : null), [pageless, children, id])
    const currentId = selectionMode === 'single' ? (selectedIds.values().next().value ?? null) : null
    const pagelessContext = stepChildren ? pagelessStepContext(id, stepChildren, currentId, (x) => expandedIds.has(x)) : null
    // 灰底(「你在哪」)畫在哪一列:步驟導覽樹走 stepMarker(含收起時代顯);其他樹與 2026-10-07 前逐字相同(單選選中的列)
    const marker = stepTree
      ? stepMarker({ selectable, hasChildren, isCurrent: isSelected, currentInside: pagelessContext?.currentInside ?? false, expanded: isExpanded, branchOpen })
      : null
    const showsCurrent = stepTree ? marker !== null : isSelected && selectionMode === 'single'
    const mutedText = stepTree ? marker === null : !isSelected || selectionMode === 'multiple'
    const rowResult = stepTree
      ? stepRowResult({ selectable, hasChildren, expanded: isExpanded, ownResult: status, descendantResults: pagelessContext?.descendantResults ?? [] })
      : null
    const statusTextId = React.useId()
    if (process.env.NODE_ENV !== 'production') {
      if (!selectable && !hasChildren) warnStepOnce(`inert:${id}`, 'tree-view/unselectable-leaf-step', `[DS] TreeItem「${id}」:selectable={false} 用在沒有子步驟的列 —— 沒有自己頁面、底下也沒有步驟可去,點了不會有任何反應(tree-view.spec.md「步驟導覽樹」)。`)
      if (!selectable && !stepTree) warnStepOnce(`scope:${id}`, 'tree-view/unselectable-outside-step-tree', `[DS] TreeItem「${id}」:selectable={false} 只用在步驟導覽樹(TreeView stepNavigation;tree-view.spec.md「步驟導覽樹」)。`)
      if (pageless && status !== undefined) warnStepOnce(`pageless-status:${id}`, 'tree-view/status-on-pageless-step', `[DS] TreeItem「${id}」:沒有自己頁面的大步驟沒有自己的結果,status 被忽略 —— 它收起時由 TreeView 替子步驟代顯(tree-view.spec.md「步驟結果」)。`)
      if (status !== undefined && !stepTree) warnStepOnce(`status-scope:${id}`, 'tree-view/status-outside-step-tree', `[DS] TreeItem「${id}」:status 只在步驟導覽樹(TreeView stepNavigation)畫出來(tree-view.spec.md「步驟結果」)。`)
    }

    // 點列的文字 / 按 Enter / 空白鍵:一支判斷(resolveStepActivation),指標與鍵盤只差 source
    const activate = (source: 'pointer' | 'keyboard', repeatOf: StepClick | null) => {
      const action = resolveStepActivation({
        source,
        selectionMode,
        expandOnSelect,
        id,
        hasChildren,
        selectable,
        isCurrent: isSelected,
        expanded: isExpanded,
        currentInside: pagelessContext?.currentInside ?? false,
        collapsedOnPathToCurrent: pagelessContext?.collapsedOnPathToCurrent ?? [],
        firstTarget: pagelessContext?.firstTarget ?? null,
        repeatOf,
      })
      if (action.select !== null) select(action.select)
      expandIds(action.expand)
      if (action.toggle) toggleExpand(id)
      return action
    }
    const activateRef = useLatest(activate)
    const isDragging = draggingId === id
    const isDropTarget = dropTarget?.id === id
    // 列名只取 label(aria-labelledby 指過來)。用 useId 而非 node id 組:node id 可能含空白,會把 IDREF 清單拆開
    const labelId = React.useId()
    // 沿用舊的真值判斷(slot 傳 false / '' 視同沒傳,改走 inlineActions)
    const hasSlot = Boolean(inlineActionsSlot)
    const hasOwnActions = hasSlot || (inlineActions?.length ?? 0) > 0
    // 拖曳的點得到的替代路徑(tree-view.spec.md「點得到的替代路徑」):沒有自己動作的列,DS 補一顆只放搬移項的 ⋯
    // (同 DataTable 沒傳 rowActions 時自動補 ⋯);有自己動作的列由產品在自己的 ⋯ 裡放 TreeItemMoveItems
    const autoMoveMenu = !hasOwnActions && moveActions.length > 0
    const hasActionCell = !disabled && (hasOwnActions || autoMoveMenu)
    const visualCheckbox = checkbox && React.isValidElement<Record<string, unknown>>(checkbox)
      ? React.cloneElement(checkbox, { 'aria-hidden': true, tabIndex: -1 })
      : checkbox

    const iconPx = ICON_SIZE[size]
    const indentPx = depth * INDENT_STEP[size]

    // ── Drag hooks ──
    // 整列可拖(不用 grip handle,整列就是把手),靠移動距離(`DRAG_ACTIVATION_DISTANCE_PX`)區分 click vs drag
    const { attributes: dragAttrs, listeners: dragListeners, setNodeRef: setDragRef } = useDraggable({
      id, disabled: !draggable || disabled,
    })
    const { setNodeRef: setDropRef } = useDroppable({
      id, disabled: !draggable || disabled,
    })

    // ── 找 parent id(from depth context chain)──
    const parentId = React.useContext(ParentIdContext)

    // ── Register / unregister ──
    React.useEffect(() => {
      registerNode(id, parentId, hasChildren, label, Icon, {
        selectable,
        // 鍵盤 Enter / 空白鍵經 TreeView 的 onActivateItem 回到這裡,走與指標點擊同一支判斷(activateRef 永遠是最新一輪 render 的)
        activate: (source) => {
          const action = activateRef.current(source, null)
          if (action.focus !== null) requestFocus(action.focus)
        },
      })
      return () => unregisterNode(id)
    }, [id, parentId, hasChildren, label, Icon, selectable, registerNode, unregisterNode, requestFocus, activateRef])

    // 卸載時通知 TreeView 重選 Tab 停靠點(總帳 B9;見 TreeView onRowUnmount)
    React.useEffect(() => () => onRowUnmount(id), [id, onRowUnmount])
    // 掛上 / 停用或選中改變時通知(見 TreeView onRowChange);layout 階段 = 畫面出來前就補好
    useLayoutEffect(() => onRowChange(id, { selected: isSelected, disabled: Boolean(disabled) }), [id, disabled, isSelected, onRowChange])

    // ── Refs ──
    const itemRef = React.useRef<HTMLDivElement | null>(null)
    const composedItemRef = useComposedRefs<HTMLDivElement>(itemRef, ref)
    const rowRef = React.useRef<HTMLDivElement | null>(null)
    const actionsRef = React.useRef<HTMLSpanElement | null>(null)

    // ── Focus scroll into view ──(捲的是列本身;原本捲 wrapper,展開的資料夾 wrapper 含整個子樹)
    // 滑鼠按了別處(批次動作列的「清除選取」「移除」)、焦點才還給這一列 → 不捲:清單不自己跳走(DataTable、自己組的清單也不捲;2026-12-24)。
    // 焦點落到的列若在**正在展開**的子樹裡(步驟導覽樹點大步驟一下就展開、並把焦點帶進新的子樹;鍵盤 → 之後馬上 ↓ 也是),
    // commit 當下量到的是展開動畫起點的位置(子樹高度還在 0 附近),捲完列仍在框外 → 等上層每一層正在跑的展開動畫結束,
    // 焦點還在這一列就再捲一次(2026-10-07 複審:捲動框裡點大步驟,被帶到的子步驟留在框外)。
    // 只讀動畫、不改動畫(收合動畫的 CSS 與卸載時機不在這裡);沒有動畫(減少動態效果、子樹本來就展開著)時第一次捲動就是終點。
    // 等的是「沒有正在跑的展開動畫」而不是某一個動畫物件:實測剛掛上的子樹的動畫會被換掉一次(舊的 finished 以 AbortError 結束、
    // 新的那個才真的跑完),所以每次有動畫結束(或被換掉)就重新查一次。
    // 整塊藏起再打開(React `Activity`)也會重跑:這一次停留已經捲過 → 不再捲,留在使用者捲到的地方。
    const revealedRef = React.useRef(false)
    React.useEffect(() => {
      const row = rowRef.current, seen = revealedRef.current
      revealedRef.current = isFocused
      if (!isFocused || !row || isGivenBackByPointer(row)) return
      if (!seen) row.scrollIntoView?.({ block: 'nearest' })
      let current = true
      const afterOpening = (first: boolean) => {
        if (!current) return
        const opening = openingAnimations(row)
        if (opening.length > 0) {
          Promise.allSettled(opening.map((animation) => animation.finished)).then(() => afterOpening(false))
          return
        }
        if (!first && row.isConnected && row.contains(row.ownerDocument.activeElement)) row.scrollIntoView?.({ block: 'nearest' })
      }
      afterOpening(true)
      return () => { current = false }
    }, [isFocused])

    // ── 列被刪掉時焦點去下一列(2026-09-29 待辦總帳 N46「刪除 / 消失後焦點去下一項」)──
    // consumer 從資料裡拿掉這個節點時,焦點若在這一列或它的按鈕上,搬到**下一列**;沒有下一列 → **上一列**(上一列可能就是父節點);刪到一個不剩 → **樹本身**(2026-12-23;修前掉到 body)。
    // 落點順序 = 全 DS 共用的 `removalRelayTarget`(下一個 → 上一個 → 退路)。用 layout effect 的 cleanup:它在 React 把這棵子樹從 DOM
    // 拆掉之前跑,鄰列都還在、焦點還在列上;passive effect 的 cleanup 跑的時候節點已不在 DOM、焦點早掉到 body。真正搬焦點放到 microtask
    //(commit 同步結束之後):那時列真的不在 DOM 了才搬 —— StrictMode 開發模式會多跑一次 cleanup 再 re-mount,那一次列還在,不搬。
    // 收合中的分支(Collapsible 關閉動畫結束後才卸載、期間 data-state="closed")不算候選:整段子樹都在拆,落點是收合的那個父節點。
    // 從列上的 ⋯ 選單 / 確認框刪除(2026-12-23;修前每次都掉到 body):焦點此刻在浮層裡,以浮層關閉後要回去的那一顆為準;浮層還握著焦點就交給
    // 浮層關閉那一步(同 DataTable 內建接力);產品自己登記了落點 → 照產品的。這一列只是搬到別層(⋯ 選單的移入 / 移出、產品自己的「移到…」對話框)、
    // 連同按鈕重掛 → 還給搬過去之後那一列的同一顆按鈕,沒有就那一列。Atlassian:「focus should move to the original trigger element whenever possible」
    //(https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines/ ;tree-view.spec.md「點得到的替代路徑」)。
    // 整棵樹一起卸載時樹與目標都已離線,focus() 是 no-op;產品在清空後另外畫空狀態的,自己把焦點放到空狀態的主要動作(下面「有人已經接走」不搶)。
    useLayoutEffect(() => () => {
      const row = rowRef.current
      const resting = row && restingFocusOf(document.activeElement, row)
      if (!row || !resting) return
      const tree = row.closest<HTMLElement>('[role="treegrid"]')
      if (!tree) return
      // 此刻只記下整串列與這一列的位置;落點等真正搬焦點時才挑,一起被移除的鄰列(一次刪好幾列、刪掉整個父節點)那時已不在,自動跳過
      const rows = Array.from(tree.querySelectorAll<HTMLElement>(ROW_SELECTOR))
      const index = rows.indexOf(row)
      const { element, layers } = resting
      const buttonIndex = getActionButtons(row).indexOf(element)
      const movedRow = () => tree.querySelector<HTMLElement>(rowSelector(row.dataset.treeRow ?? ''))
      // 只是搬到別層 = 不算移除 → 搬過去之後那一列的同一顆;真的拿掉才接力
      // 上層收起、跟著一起拆 → 只往上找:照畫面順序,最近一個還看得到的就是收起的那一列(好幾層一起收 = 最外面那一層;停用的也算,同 ← 回上一層)
      const folded = !isInOpenBranch(row)
      const landing = () => {
        const to = movedRow()
        if (to && isInOpenBranch(to) && isRowEnabled(to)) return getActionButtons(to)[buttonIndex] ?? to
        return removalRelayTarget((folded ? rows.slice(0, index + 1) : rows).map((r) => (isInOpenBranch(r) && (folded || isRowEnabled(r)) ? r : null)), index, null) ?? focusableContainer(tree)
      }
      if (layers.length === 0) noteDetachingFocus(element)
      // 焦點在浮層裡 → 這一刻就登記,不等下面的 microtask:同一次更新裡收起的浮層,還焦點那一步可能排在 microtask 前面
      //(同 data-table-removal-focus.ts「拆列的那一刻就登記」)。是移除還是搬走、焦點有沒有被別處接走,用到時才看
      if (layers.length > 0) {
        const handOver = () => {
          const now = document.activeElement
          if (!isFocusLost(now, tree) && !layers.some((layer) => layer.contains(now))) return null
          return landing()
        }
        replaceRemovedOpener([element, ...layers], handOver, 'builtin')
      }
      queueMicrotask(() => {
        if (row.isConnected || !tree.isConnected) return
        if (layers.length > 0 && (movedRow() || hasProductRemovedOpenerReplacement(element))) return
        // 沒掉 = 還在浮層裡(上面登記過了),或有人(consumer 的對話框等)已經接走焦點
        relayRemovedFocus(resting, tree, landing, { preventScroll: true })
      })
    }, [])

    // ── 列上的按鈕不在 Tab 路上(總帳 B9;tree-view.spec.md「鍵盤導覽」)──
    // 動作格裡每一個可聚焦的東西都設 tabIndex=-1,改由 → / ← 走到。用 DOM 設而不是逐一傳 prop:
    // inlineActionsSlot 是 consumer 的任意 ReactNode(選單觸發鈕、連結…),拿不到它們的 props;
    // MutationObserver 接住 slot 內容之後才掛上 / 自己改回 tabindex 的情況。
    useLayoutEffect(() => {
      const cell = actionsRef.current
      if (!cell) return
      const enforce = () => {
        const controls = cell.querySelectorAll<HTMLElement>(ROVING_CONTROL_SELECTOR)
        removeRovingControlsFromTabOrder(controls)
        // 每顆列上按鈕都要有可讀名稱(總帳 B9 驗收;inlineActions 由 ItemInlineAction 的 aria-label 保證,這裡管 slot)
        if (process.env.NODE_ENV === 'production') return
        controls.forEach((el) => {
          if (!hasAccessibleName(el) && !warnedUnnamedAction.has(el)) {
            warnedUnnamedAction.add(el)
            dsDevWarn('tree-view/inline-action-unnamed', `[DS] TreeItem「${id}」:inlineActionsSlot 裡有一個可聚焦元素沒有可讀名稱 —— 請加 aria-label 或可見文字。`, { detail: el })
          }
        })
      }
      enforce()
      const observer = new MutationObserver(enforce)
      observer.observe(cell, { subtree: true, childList: true, attributes: true, attributeFilter: ['tabindex'] })
      return () => observer.disconnect()
    }, [hasActionCell, id])

    // ── Handlers ──
    // 不包 useCallback:每次 render 都要讀最新的選取 / 展開 / 子步驟結構(activate 讀的是同一輪的值),
    // 它只掛在這一列的一個 DOM 節點上(同 TreeView 的 handleKeyDownCapture)。
    const handleRowClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (disabled) return
      // 展開箭頭自己開合(handleChevronClick),列略過它 —— 2026-12-04 前箭頭與列都擋冒泡,擋了頁面上別的非 modal 浮層「點外面關閉」會失效(BL-214)
      if (pressLandedOnInner(e, '[data-tree-chevron]')) return
      onClick?.(e)
      // 列上 ⋯ 打開的選單畫在 body(portal),它的點擊照元件樹冒到這一列 —— 不是點這一列:不選、不搬焦點
      //(不擋的話選單關閉時焦點被搶到列上,Radix 還不了觸發鈕;判準全 DS 共用 lib/pointer-press.ts `pressLandedInDom`)
      if (e.defaultPrevented || !pressLandedInDom(e)) return
      // 焦點:點在列上 → 列拿到焦點(roving tabindex 的停靠點跟著搬);
      // 點在列上的按鈕(或對它按 Enter 合成的 click)→ 焦點留在那顆按鈕上,不搶(總帳 B9)。
      const fromActionCell = (e.target as HTMLElement).closest('[data-tree-actions]')
      if (fromActionCell) {
        // 列上的按鈕只做自己的事:不選取這一列、不開合、不跳步(tree-view.spec.md「展開/收合」;
        // 通則 item-anatomy.spec.md「suffix 可以塞什麼」:列的 click 略過落在按鈕上的點擊)。
        // 動作格裡只給人看的東西(筆數、時間、標記、箭頭)與鈕之間的空隙不是按鈕(同一張表:「不搶 row click target」)→ 照舊選取這一列;
        // 開合與跳步只屬於點列的文字,這裡一樣不做。
        setFocusedId(id)
        if (selectable && !pressLandedOnInner(e, ROW_OWN_CLICK)) select(id)
        return
      }
      // 點列的文字(含 icon / 空白):步驟判斷 + 連點保護(同一列的連點只處理選取、不開合;tree-step-navigation.ts isRepeatClick)
      const action = clickRowText(id, e.detail, (repeatOf) => activateRef.current('pointer', repeatOf))
      if (action.focus !== null) {
        // A2 帶到第一個子步驟:焦點跟過去(讀屏念得出被帶到哪一步;它可能是這一下才展開出來的,requestFocus 等 commit 後再放)。
        // 同一串連點被擋下的那一下也走這裡:第二下的按下讓這一列搶走了焦點,還給第一下帶到的那一步(雙擊 = 單擊)
        requestFocus(action.focus)
      } else {
        focusRow(id)
        setFocusedId(id)
      }
    }

    const handleChevronClick = React.useCallback(
      () => {
        if (disabled) return
        // 箭頭每點一下就開合一次(spec「Chevron 的特殊性」);也讓緊接著點文字不被當成同一列的連點
        noteChevronClick()
        // 滑鼠點展開箭頭時瀏覽器會把焦點給這顆(tabIndex=-1)按鈕 —— 還給列,鍵盤接著從這一列走
        focusRow(id)
        setFocusedId(id)
        toggleExpand(id)
      },
      [id, disabled, focusRow, setFocusedId, toggleExpand, noteChevronClick]
    )

    // dnd-kit PointerSensor listener 與 consumer DOM callback 必安全 compose：consumer 先收到
    // event，可用 preventDefault 取消 drag；未取消才執行 internal listener。`...props` 會先
    // spread，這份 composed map 隨後覆蓋同名 pointer listener，避免任一方被靜默吃掉。
    const composedDragListeners = dragListeners
      ? Object.fromEntries(
          Object.entries(dragListeners).map(([eventName, internalHandler]) => [
            eventName,
            (event: React.SyntheticEvent<HTMLElement>) => {
              const consumerHandler = (props as Record<string, unknown>)[eventName]
              if (typeof consumerHandler === 'function') {
                ;(consumerHandler as (event: React.SyntheticEvent<HTMLElement>) => void)(event)
              }
              // 列上 ⋯ 打開的選單(portal)裡按下也照元件樹冒到這一列:不是按在列上,不起拖曳
              //(實測:按住選單項往下移,讀屏念「移到『Docs』的位置」—— 拖的是整列;同上 handleRowClick)
              if (!event.defaultPrevented && pressLandedInDom(event)) {
                ;(internalHandler as (event: React.SyntheticEvent<HTMLElement>) => void)(event)
              }
            },
          ])
        ) as typeof dragListeners
      : undefined

    // ── Chevron(永遠存在:expandable = 旋轉箭頭;leaf = placeholder 佔位) ──
    // 消費 `<ItemPrefix>` SSOT — 永遠 h-[1lh] 對齊 label 第一行中線(item-anatomy 對應)。
    // forced width 透過 style 鎖 chevron 槽寬,讓 sibling label 起點水平對齊(無 chevron leaf 佔位同寬;縮排不變)。
    // 箭頭本身 = 共用行內小按鈕 `ItemInlineActionButton`(2026-09-26,待辦總帳 L5:user 問箭頭是不是該改成行內小按鈕;
    // 依據 inline-action.spec.md「尺寸對照」TreeItem 列 + hit-area-canonical.md:滑過底色 18(lg 22)= 點得到的範圍,
    // 盒與排版佔位仍是圖示尺寸 16 / 20,多出的 1px 靠溢出;按下多一階 neutral-active)。與 DataTable 巢狀列的展開箭頭同一顆
    //(data-table.tsx nestedPrefix)。2026-09-26 之前這裡手刻一顆 16×16 的 <button>,滑過底色與點擊範圍都只有 16。
    // 鍵盤用 → / ← 展開收合(列上的 aria-expanded),箭頭本身不在 Tab 路上(tabIndex -1),**但保留名字與角色、不 aria-hidden**
    //(2026-09-29 待辦總帳 N46):語音控制使用者喊「展開」才按得到、讀屏在列裡也叫得到它;與 DataTable 巢狀列的展開箭頭同一種寫法
    //(data-table.tsx nestedPrefix:aria-label 展開 / 收合 + aria-expanded)。2026-09-29 前寫 aria-hidden,一顆能聚焦的按鈕對讀屏隱藏
    // 也是 axe aria-hidden-focus 那一族。
    const chevronSlot = (
      <ItemPrefix style={{ width: iconPx }}>
        {hasChildren ? (
          <ItemInlineActionButton
            icon={ChevronRight}
            tabIndex={-1}
            aria-label={isExpanded ? t('tree-view', 'collapse', '收合') : t('tree-view', 'expand', '展開')} // i18n-allow: DS 預設(I18nProvider tree-view 可換)
            aria-expanded={isExpanded}
            data-tree-chevron=""
            onClick={handleChevronClick}
            // 展開 / 收合的旋轉是狀態切換的動畫,不是滑過回饋 → 保留(motion.spec.md「hover 回饋不做過渡」只管滑過;
            // 滑過底色與圖示色由 ItemInlineActionButton 瞬間切換)。時長與曲線跟子項的高度動畫同一份(disclosureIndicatorMotion,
            // motion.spec.md「展開箭頭跟它打開的東西同步」):箭頭與子項一起開始、一起停
            iconClassName={cn(disclosureIndicatorMotion, isExpanded && 'rotate-90')}
            className={disabled ? 'text-fg-disabled pointer-events-none' : undefined}
          />
        ) : (
          // Leaf placeholder
          <span style={{ width: iconPx }} aria-hidden />
        )}
      </ItemPrefix>
    )

    // 停用列只有名稱那段字接滑鼠,為了截斷時看得到全名。事件會從那段字冒到列上 → 滑鼠與指標事件一個都不傳給產品,跟整列不接滑鼠時一樣
    const rowProps = disabled ? Object.fromEntries(Object.entries(props).filter(([name]) => !POINTER_PROP.test(name))) : props

    return (
      <ParentIdContext.Provider value={id}>
        <div
          ref={composedItemRef}
          // node wrapper(2026-09-25 總帳 B9):無角色 —— 樹狀表格的列不得包住子列,角色與 aria-* 都搬到下面的 row。
          // data-tree-* 留在這裡給內部查詢 / 拖曳 / 閘使用。
          data-tree-id={id}
          data-tree-parent-id={parentId ?? ''}
          data-tree-has-children={hasChildren}
          data-tree-accepts-children={hasChildren || acceptsChildren}
          className={cn('w-full min-w-0 relative', isDragging && dragSourceClass)}
        >
          {/* Drop indicator — before:水平 2px primary line(指 SSOT drag-visual.ts);
              indent 跟隨 depth(left 由 inline style override class 的 left-0)*/}
          {isDropTarget && dropTarget?.position === 'before' && (
            <div
              className={dropIndicatorRow.before}
              style={{ left: `calc(var(--tree-view-px) + ${indentPx}px)` }}
            />
          )}

          {/* Row: draggable + droppable 都在這一行(合併 ref),確保碰撞偵測只看行高 */}
          <div
            {...rowProps}
            onMouseDown={disabled ? passFocusOver : props.onMouseDown}
            ref={(node) => {
              // 合併 drag + drop + 本地 ref 到同一個 element
              rowRef.current = node
              if (draggable) setDragRef(node)
              setDropRef(node)
            }}
            // ── 樹狀表格的列(2026-09-25 總帳 B9)──
            // role / aria-* / tabIndex 放在 {...props} 之後:內部語意必須勝過 consumer 誤傳。
            role="row"
            aria-level={depth + 1}
            aria-expanded={hasChildren ? isExpanded : undefined}
            // 沒有自己頁面的大步驟不能選 → 不帶 aria-selected(W3C:不能選的列不給這個屬性,否則念成「未選取」)
            aria-selected={selectionMode !== 'none' && selectable ? isSelected : undefined}
            // 步驟導覽樹:灰底那一列(目前那一步,或收起時替它代顯的大步驟)= aria-current="step"(tree-view.spec.md「步驟結果」的「灰底(「你在哪」)與代顯」)
            aria-current={marker !== null ? 'step' : undefined}
            aria-disabled={disabled || undefined}
            // 列的名稱只取 label —— 不讓動作按鈕的 aria-label 併進列名(否則念成「Alice 重新命名 刪除」)
            aria-labelledby={labelId}
            // 步驟結果念成列的說明(「已完成」/「錯誤」;代顯念「全部已完成」/「其中有錯誤」),與 consumer 傳的合併
            aria-describedby={[props['aria-describedby'], rowResult?.result ? statusTextId : undefined].filter(Boolean).join(' ') || undefined}
            // 2026-07-05 D4 修:aria-roledescription 放在有角色的元素上(原 treeitem,現 row)—
            // 供 AT 提示此 node 可拖曳;值消費 dnd-kit attributes SSOT(預設 'draggable')。
            aria-roledescription={draggable && !disabled ? dragAttrs['aria-roledescription'] : undefined}
            // roving tabindex:整棵樹只有停靠點那一列是 0,其餘列與所有列上按鈕都是 -1(總帳 B9)
            tabIndex={isTabStop ? 0 : -1}
            data-tree-row={id}
            className={cn(
              'group/tree-item',
              treeItemVariants({ size }),
              // 2026-05-26 SSOT lock(user 指出多選已有勾選框這個強信號,文字不該再變色;原話不在決定登記簿,這裡是轉述):
              // ── Single mode ──
              //   - default text 預設 fg-secondary muted(hierarchy navigation 慣例,跟 Sidebar 一致)
              //   - selected → text-foreground emphasis + bg-neutral-selected(無 checkbox,需 text+bg 雙信號)
              // ── Multi mode ──
              //   - default text 維持 fg-secondary muted(跟 single 對齊 hierarchy)
              //   - selected → 視覺信號只在 checkbox(auto-render below),text 不變、bg 不變
              //   - 對齊 SelectMenu multi pattern(menu-item.tsx#MenuItem selected → bg only(`bg-neutral-selected`);multi → checkbox only)
              // multi-selected 也維持 fg-secondary(上方註解「text 不變」;原 !isSelected 條件讓 multi-selected 掉到繼承色)
              // 灰底那一列(單選選中的列;步驟導覽樹另含收起時代顯的大步驟,見 stepMarker)= text-foreground,其餘 muted
              !disabled && mutedText && 'text-fg-secondary',
              !disabled && showsCurrent && 'text-foreground',
              !disabled && 'hover:bg-neutral-hover hover:text-foreground',
              // 2026-08-11 修偏移(SSOT = item-anatomy「選中 × 互動疊加」):先前 hover:bg-neutral-hover
              //(0,2,0)蓋掉無修飾的 bg-neutral-selected(0,1,0)→ 選中列 hover 反而變淺 = bug。
              // 釘住 hover 不變(twMerge 同組後者勝)。鍵盤焦點不改底色,只畫框(focus-canonical 規則二)。
              !disabled && showsCurrent && 'bg-neutral-selected hover:bg-neutral-selected',
              // 落點底色排在所有其他 `bg-*` 之後 —— twMerge 同組後者勝。
              // 2026-09-06 修:原本排在 `hover:bg-neutral-hover` 與 `bg-neutral-selected` **之前**,
              // 造成兩個都會發生的 bug —— (1) 已選中的列 twMerge 直接把 `bg-drop-target` 刪掉,
              // 實跑 tailwind-merge 3.5.0 輸出只剩 `hover:text-foreground bg-neutral-selected
              // hover:bg-neutral-selected`;(2) 未選中的列兩個 class 都留著,但 hover 特異性較高、
              // 游標又必然停在該列上,落點底色一樣看不到。`dropIndicatorInside` 自帶 `hover:` 同色治 (2),
              // 這行的位置治 (1)。
              isDropTarget && dropTarget?.position === 'inside' && dropIndicatorInside,
              // 焦點框(2026-09-25 總帳 B9:虛擬游標 showRing → 真焦點 focus-visible):
              // 這一列現在是真 DOM 焦點,「這次要不要畫」交給瀏覽器的 :focus-visible(滑鼠點 → 不畫、鍵盤 → 畫),
              // 與 Sidebar 選單鈕同一種寫法(focus-canonical「真焦點用 focus-visible:」)。
              // 往內畫(outline 通道,base.css @utility):列撐滿容器寬,往外會被裁。
              // 只在列**本身**是焦點時畫;焦點在列上的按鈕時由那顆按鈕自己畫框,列不再多畫一個。
              'focus-visible:focus-ring-inset',
              disabled && 'pointer-events-none text-fg-disabled cursor-default',
              className,
            )}
            style={{
              ...style,
              // Structural indent 由 TreeView SSOT 最終擁有，consumer style 不得抹掉。
              paddingLeft: indentPx > 0
                ? `calc(var(--tree-view-px) + ${indentPx}px)`
                : 'var(--tree-view-px)',
              paddingRight: 'var(--tree-view-px)',
            }}
            // 2026-07-05 D4 修:只 spread listeners,不 spread dnd-kit attributes —
            // useDraggable 預設 attributes 注入 role="button" + tabIndex=0 + aria-pressed +
            // aria-describedby(鍵盤拖曳指示):role=button 會蓋掉列的語意、tabIndex=0 會讓每一列都變成
            // Tab 停靠點(破壞整棵樹只佔一站);sensors 僅 PointerSensor(無 KeyboardSensor),這些 attrs 換不到鍵盤拖曳能力;
            // 鍵盤重排(2026-07-14 v1)走容器 handleKeyDownCapture 的 Cmd/Ctrl+Shift+Arrow 分支,非 dnd-kit sensor。
            // aria-roledescription 保留在上方列元素(有 role 才合法)。
            {...(draggable ? composedDragListeners : {})}
            onClick={handleRowClick}
          >
            {/* 第一格:chevron / checkbox / indicator 或 icon / label(樹狀表格 row 只能擁有格,2026-09-25 總帳 B9) */}
            <div role="gridcell" className="flex flex-1 min-w-0 items-start gap-2">
              {chevronSlot}

              {/* Checkbox 在 icon 前——消費 `<ItemPrefix>` 對齊第一行
                * 2026-05-26 SSOT lock(user 要多選跟選單一樣出現勾選框;原話不在決定登記簿,這裡是轉述):
                *   - selectionMode='multiple' + 無 consumer checkbox prop → auto-render `<Checkbox>` reflect selectedIds
                *     (對齊 SelectMenu multi pattern;consumer 不用手寫 checkbox)
                *   - selectionMode='multiple' + consumer 傳 checkbox → 用 consumer 的(parent-child cascade 等 advanced)
                *   - selectionMode='single' / 'none' → 不 render checkbox(text-foreground + bg 雙信號表 selected)
                * 對齊 cite:menu-item.tsx#MenuItem(selected → `bg-neutral-selected`)+ select-menu.tsx#SelectMenu(multi = `checkbox={multiple}`) */}
              {(checkbox || selectionMode === 'multiple') && (
                <ItemPrefix className="pointer-events-none">
                  {/* 2026-07-05 D4 修:auto-render Checkbox 補 tabIndex={-1} — 勾選框的 root 是原生 button
                    * (預設可聚焦),aria-hidden + 可聚焦 = axe aria-hidden-focus,且會多出 Tab 停靠點
                    * (tree-view.spec.md「A11y 預設」Focus 段);ItemPrefix pointer-events-none 只擋滑鼠不擋鍵盤。
                    * 選取語意由列的 aria-selected 承載,checkbox 純視覺反映。 */}
                  {visualCheckbox || <Checkbox size={size} checked={isSelected} disabled={disabled} aria-hidden="true" tabIndex={-1} />}
                </ItemPrefix>
              )}

              {/* indicator 取代 icon 的位置;h-[1lh] 對齊第一行
                  indicator = consumer 自訂的前方記號,消費 `<ItemPrefix>` 鎖 chevron 槽寬;步驟結果不走這裡(走 `status`、畫在列尾,tree-view.spec.md 禁止事項;2026-10-21 前這句還把 indicator 寫成畫步驟狀態的地方,r1b TV-03);
                  Icon 走 canonical `<ItemIcon>` helper——自動標 data-prefix-type="icon",
                  讓 SidebarProvider 的全域 :has() prefix-mix 偵測能命中。 */}
              {indicator ? (
                <ItemPrefix style={{ width: iconPx }}>
                  {indicator}
                </ItemPrefix>
              ) : Icon ? (
                <ItemIcon icon={Icon} className={disabled ? 'text-fg-disabled' : undefined} />
              ) : null}

              {/* 標籤放不下 → 單行截斷,只有真的被截斷時滑過出完整名稱(TruncatedText;user 2026-09-02「所有溢出的地方若hover無其他顯詳情的交互都必須要有tooltip顯示完整溢出內容」,
                  item-anatomy.spec.md 單行截斷必配「僅實際截斷時顯示」的 tooltip;稽核 M062)。外層 span 留著給列的 aria-labelledby 指(名稱 = 完整文字),
                  截斷與量測在內層。2026-10-27 前只有 truncate、沒有 tooltip,截掉的字看不到。 */}
              <span id={labelId} className={cn('flex-1 min-w-0', disabled && 'text-fg-disabled')}>
                {/* 停用列:名稱這一段接滑鼠(截斷時出全名),裡面放的按鈕、連結照舊點不到;產品自己用 pointer-events-auto 開回來的照舊點得到(`:where` 權重 0) */}
                <TruncatedText display="block" className={disabled ? 'pointer-events-auto [:where(&_*)]:pointer-events-none' : undefined}>{label}</TruncatedText>
              </span>

              {/* 步驟結果(步驟導覽樹才有;tree-view.spec.md「步驟結果」):列尾常駐、不隨滑過隱藏,與滑過才出現的按鈕並排(同段「位置」)。
                  槽一律保留(寬 = 這一列的圖示尺寸,與列上行內按鈕同一個盒),步驟從「還沒有結果」變成完成 / 失敗時,標題的截斷位置不跳。
                  圖示與顏色 = FileItem 同一份(STATUS_ICON);停用的列照 M24 一律停用色。讀屏文字掛在列的 aria-describedby。 */}
              {stepTree && (
                // 列的右端後綴(有它時它是最左那一個):與標籤的最小距離 = 列的右內距 --tree-view-px(列 style 的 paddingRight 同一顆;
                // 2026-11-29 user,row-suffix.spec.md「列的右端後綴與內容的最小距離」)。寬 = 圖示尺寸的槽照舊(content-box,距離長在槽外)
                <ItemSuffix data-tree-status={rowResult?.result ?? ''} data-tree-status-proxy={rowResult?.proxy ? '' : undefined} rowPaddingEnd="var(--tree-view-px)" style={{ width: iconPx }}>
                  {rowResult?.result && (() => {
                    const { icon: ResultIcon, color } = STATUS_ICON[rowResult.result === 'completed' ? 'success' : 'error']
                    return (
                      <>
                        <ResultIcon size={iconPx} className={cn('shrink-0', disabled ? 'text-fg-disabled' : color)} aria-hidden />
                        <span id={statusTextId} className="sr-only">{stepResultText[rowResult.proxy ? 'proxy' : 'own'][rowResult.result]}</span>
                      </>
                    )
                  })()}
                </ItemSuffix>
              )}
            </div>

            {/* 第二格:Suffix inline actions——宣告式 API,用 `<ItemInlineAction>` 渲染。
                消費 `<ItemSuffix hoverReveal hoverGroup="tree-item">` SSOT(2026-05-05 v8 group selector 參數化後)。
                actionsReveal="hover"(預設):列被滑過、或鍵盤焦點在這一列(列本身 / 列裡的按鈕)才顯示;
                actionsReveal=false:常駐顯示。跟 SidebarMenuButton 共用同一條規則,行為一致。
                inlineActionsSlot escape hatch 優先(consumer 自控 JSX,reveal 一樣套外層 group)。
                2026-06-12 R2(同 sidebar.tsx 修):宿主 disabled 時 render 層擋 inline actions —
                inline-action.spec.md「宿主 disabled | 不渲染」;row pointer-events 蓋不住
                actionsReveal=false 常駐顯示的視覺暗示,必須 render 層 guard。 */}
            {/* 動作格的 hover-reveal 另加 `group-focus-visible/tree-item`:ItemSuffix 內建的
                group-has-[:focus-visible] 只看**子孫**,列自己拿到鍵盤焦點時抓不到(總帳 B9:
                滑過才出現的按鈕,焦點在這一列裡時必須看得到)。掛的是 「hover-reveal-expanded」(出現 = 回到內容寬 + 不透明;
                收起時寬 0、不佔位,BL-221),只掛 opacity-100 會是一顆寬 0 的透明鈕。 */}
            {hasActionCell && (
              <ItemSuffix
                ref={actionsRef}
                role="gridcell"
                data-tree-actions=""
                // 沒有步驟結果槽時,動作格就是列的右端後綴:與標籤的最小距離 = 列的右內距;有結果槽時距離由結果槽負責,兩者之間維持 gap-2
                rowPaddingEnd={stepTree ? undefined : 'var(--tree-view-px)'}
                hoverReveal={actionsReveal === 'hover'}
                hoverGroup="tree-item"
                className={actionsReveal === 'hover' ? 'group-focus-visible/tree-item:hover-reveal-expanded' : undefined}
              >
                <TreeItemIdContext.Provider value={id}>
                  {hasSlot
                    ? inlineActionsSlot
                    : autoMoveMenu
                      ? <TreeAutoMoveMenu />
                      : inlineActions!.map((action, i) => (
                          <ItemInlineAction key={action.label + i} action={action} />
                        ))}
                </TreeItemIdContext.Provider>
              </ItemSuffix>
            )}
          </div>

          {/* Drop indicator — after:同 before mirror 到 bottom edge(SSOT drag-visual.ts)*/}
          {isDropTarget && dropTarget?.position === 'after' && (
            <div
              className={dropIndicatorRow.after}
              style={{ left: `calc(var(--tree-view-px) + ${indentPx}px)` }}
            />
          )}

          {/* Children: Collapsible 展開/收合。
              2026-09-25:子項容器不再是 role="group"(樹狀表格裡 row 之間不允許 group);
              data-tree-children 讓鍵盤查詢認得「關閉動畫中(data-state=closed)的子樹」並跳過。
              高度動畫 / 收尾 / 減少動態 = disclosureMotion(tokens/motion/disclosure-motion.ts;與 Accordion、AgentPanel 思考塊同一份)。 */}
          {hasChildren && (
            <CollapsiblePrimitive.Root open={isExpanded}>
              <CollapsiblePrimitive.Content
                data-tree-children=""
                className={disclosureMotion}
              >
                <DepthContext.Provider value={depth + 1}>
                  <BranchOpenContext.Provider value={branchOpen && isExpanded}>
                    <div className="flex flex-col w-full">
                      {children}
                    </div>
                  </BranchOpenContext.Provider>
                </DepthContext.Provider>
              </CollapsiblePrimitive.Content>
            </CollapsiblePrimitive.Root>
          )}
        </div>
      </ParentIdContext.Provider>
    )
  }
)
TreeItem.displayName = 'TreeItem'

// ═══════════════════════════════════════════════════════════════════════════
// 列的 ⋯ 搬移選單 —— 拖曳的點得到的替代路徑(WCAG 2.2 2.5.7;tree-view.spec.md「點得到的替代路徑」,2026-12-04 user 定案乙)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * 列的搬移項 ——「上移 / 下移 / 移入上一個資料夾 / 移出到上一層」,與鍵盤重排四個鍵同一支判斷(TreeView `planReorder`):
 * 做不到的項停用、帶原因(原因的字 = 鍵盤按同一個鍵時念的那一句),選了就發 `onDragEnd` 並播報(同鍵盤)。
 *
 * 放進列自己的 ⋯ `DropdownMenuContent`(`inlineActionsSlot`);自己知道是哪一列,不用傳參數。放哪幾項、什麼順序照 TreeView `moveActions`。
 * 沒有自己動作的列不用放 —— DS 補一顆只放這幾項的 ⋯。要不要放由產品決定,DS 不檢查。
 * 沒開 `draggable`、沒有 `onDragEnd`、`moveActions={[]}`,或不在 TreeItem 的動作格裡 → 什麼都不畫。
 *
 * ```tsx
 * <TreeItem id={doc.id} label={doc.title} inlineActionsSlot={
 *   <DropdownMenu>
 *     <DropdownMenuTrigger asChild><ItemInlineActionButton icon={MoreVertical} aria-label="更多操作" /></DropdownMenuTrigger>
 *     <DropdownMenuContent align="end">
 *       <DropdownMenuItem onSelect={() => copyLink(doc)}>複製連結</DropdownMenuItem>
 *       <TreeItemMoveItems />
 *     </DropdownMenuContent>
 *   </DropdownMenu>
 * } />
 * ```
 */
function TreeItemMoveItems() {
  const ctx = React.useContext(TreeViewContext)
  const id = React.useContext(TreeItemIdContext)
  const text = useMoveMenuText()
  if (!ctx || id == null || ctx.moveActions.length === 0) return null
  // 選單內容只在打開時掛上(Radix Menu Content),這時才判斷每一項(讀的是此刻畫出來的樹)
  return (
    <>
      {ctx.moveActions.map((action) => {
        const plan = ctx.planMove(action, id)
        if (!plan) return null
        const reason = 'blocked' in plan ? plan.blocked : undefined
        return (
          <DropdownMenuItem
            key={action}
            data-tree-move-item={action}
            disabled={reason !== undefined}
            disabledReason={reason}
            // 選定那一刻再判斷一次才搬(選單開著時樹被別的方式改過,照當下的樹)
            // 搬完焦點回到這一列的 ⋯(Radix 關選單照常還給觸發鈕);移入 / 移出換了上層、列連同 ⋯ 重掛時,由那一列卸載時的接力還(上面 TreeItem「列被刪掉時焦點去下一列」)
            onSelect={() => {
              const now = ctx.planMove(action, id)
              if (now && 'run' in now) now.run()
            }}
          >
            {text.items[action]}
          </DropdownMenuItem>
        )
      })}
    </>
  )
}

/**
 * DS 補的列 ⋯(開了 `draggable`、有 `onDragEnd`、`moveActions` 不是空的,而這一列沒有自己的 `inlineActions` / `inlineActionsSlot`)。
 * 觸發鈕與選單的組法同本元件範例「列上的動作」的 ⋯:ItemInlineActionButton + Tooltip,TooltipTrigger 放最內側
 * (放外側時它的 data-state 蓋掉 DropdownMenuTrigger 的 open;lib/toggle-under-tooltip.tsx 檔頭)。
 */
function TreeAutoMoveMenu() {
  const text = useMoveMenuText()
  return (
    <DropdownMenu>
      <Tooltip>
        <DropdownMenuTrigger asChild>
          <TooltipTrigger asChild>
            <ItemInlineActionButton icon={MoreVertical} aria-label={text.more} data-tree-move-menu="" />
          </TooltipTrigger>
        </DropdownMenuTrigger>
        <TooltipContent>{text.more}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <TreeItemMoveItems />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// Parent ID context for keyboard navigation (← to parent)
const ParentIdContext = React.createContext<string | null>(null)

// 這一層的所有上層都展開著(步驟導覽樹的灰底只畫在看得到的列;tree-step-navigation.ts stepMarker 的 branchOpen)
const BranchOpenContext = React.createContext(true)

/** 這一列的上層子樹裡,正在跑的**展開**動畫(收起中的子樹不算;給「焦點列等展開動畫結束再捲一次」用,見 TreeItem 的 Focus scroll into view) */
function openingAnimations(row: HTMLElement): Animation[] {
  const out: Animation[] = []
  for (let el = row.parentElement; el && el.getAttribute('role') !== 'treegrid'; el = el.parentElement) {
    if (!el.hasAttribute('data-tree-children') || typeof el.getAnimations !== 'function') continue
    // 有一層正在收起 → 這一列馬上就看不到,不必等也不必捲
    if (el.getAttribute('data-state') !== 'open') return []
    for (const animation of el.getAnimations()) if (animation.playState !== 'finished') out.push(animation)
  }
  return out
}

/**
 * 從沒有自己頁面的大步驟的 children 讀出子步驟結構(收起的子樹不掛載,只能從 React element 讀;tree-view.spec.md「步驟導覽樹」)。
 * 認得:TreeItem、Fragment、陣列(map 出來的)、null / false(條件渲染)。其他(包了一層元件、文字)讀不到裡面的步驟 ——
 * 被包起來的失敗子步驟會看不到,大步驟就可能錯畫成綠勾,所以開發模式警告(規格「禁止事項」:children 只接受 TreeItem)。
 */
function readStepNodes(children: React.ReactNode, ownerId: string): StepNode[] {
  const nodes: StepNode[] = []
  flattenChildren(children).forEach((child) => {
    if (React.isValidElement<TreeItemProps>(child) && child.type === TreeItem) {
      const p = child.props
      nodes.push({
        id: p.id,
        selectable: p.selectable !== false,
        disabled: Boolean(p.disabled),
        status: p.status,
        children: readStepNodes(p.children, p.id),
      })
      return
    }
    // 呼叫端也要包判斷:warnStepOnce 內部的開頭 return 擋不住這裡組好的字句與代號進正式建置
    if (process.env.NODE_ENV !== 'production') {
      warnStepOnce(`unknown-child:${ownerId}`, 'tree-view/step-child-not-tree-item',
        `[DS] TreeItem「${ownerId}」:步驟導覽樹的子步驟要直接寫成 <TreeItem>(可用 Fragment / 陣列 / 條件渲染)—— 包了一層的子項讀不到,` +
          '它的結果不會算進收起時的代顯,點大步驟也找不到它(tree-view.spec.md「禁止事項」)。')
    }
  })
  return nodes
}

// ═══════════════════════════════════════════════════════════════════════════
// Exports
// ═══════════════════════════════════════════════════════════════════════════

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const treeViewMeta = {
  component: 'TreeView',
  family: 1, // Family 1(Menu item layout)消費者 — 對齊 tree-view.spec.md frontmatter family: 1
  variants: {

  },
  sizes: {
    // 對齊 tree-view.spec.md frontmatter(compile-stories --check 驗 key 一致)
    sm: { typography: 'body', indent: 24 },
    md: { typography: 'body', indent: 24 }, // default
    lg: { typography: 'body-lg', indent: 28 },
  },
  // 'selected' = single-selection 持續選中(bg-neutral-selected + aria-selected);'active' 移除 —
  // 全檔無 Tailwind 按壓 utility,無按壓專屬視覺態(2026-07-07 詞彙統一對抗稽核補修)。
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-neutral-hover', 'bg-neutral-selected', 'bg-surface'],
    fg: ['text-fg-disabled', 'text-fg-muted', 'text-fg-secondary', 'text-foreground', 'text-success', 'text-error'],
    ring: ['focus-ring-inset'],
  },
  defaultSize: 'md',
} as const

export { TreeView, TreeItem, TreeItemMoveItems, treeItemVariants }
