// @internal — DS-internal 單元(viewport 覆蓋 paint layer,只被 data-table.tsx 內部消費);不隨 index.ts re-export 進 npm public surface。
/**
 * DataTableInteractionLayer — Slice D Step 1A scaffold(per `governance/planning/datatable-spreadsheet-rfc.md`)
 *
 * Singleton overlay root inside DataTable(M21 private,不抽 global pattern)。
 * Sub-layer children(2026-07-04 對齊實作;原 RFC 5-layer 清單含未實作元件):
 *   - HoverCellRect(z 1):hover 邊框,「one geometry owner, two paint owners」(Contract 8)
 *   - SelectionRing(z 2):spreadsheet mode 格游標 = DS 焦點框 `focus-ring-inset`(CELL_RING_STYLES.selected;
 *     2026-09-26 起取代原 1px `--primary`,且為試算表模式唯一的焦點指示 —— 有格游標時表格根節點不畫)
 *   - ActiveEditorHost(z 3):portal active edit Field(Slice C wire-up)
 *   -(range 視覺 = CSS [data-range-cell] cell-bg,非 layer 元件;nested popup 走 Radix idiom
 *     見 active-editor-controller.ts — RangeRect / NestedPortalRegistry 元件不存在)
 *
 * Slice D Step 1A scope:
 *   - getCellRect(cellId)geometry source(per Contract 8)
 *   - HoverCellRect 1 layer 先做(Contract 8 / Contract 15 hover predicate;2026-11-10 起名 cellShowsEditableHover)
 *   - 默認 disabled via `experimentalSpreadsheetOverlay` flag,不破現有 outline
 *   - 後續 Step 1B/C/D 漸進切換 + 拆 outline
 */

import * as React from 'react'
import { originFromInsetLayer, toLocalRect, VIEWPORT_ORIGIN } from '@/design-system/lib/fixed-layer-origin'
import { watchShift } from './lib/watch-shift'
import { POINTER_FOCUS_ATTR } from '@/design-system/lib/pointer-focus-guard'
import { cellRowHasDivider, rowDividerAttr } from './lib/row-divider'

type CellId = string

interface CellRect {
  x: number
  y: number
  width: number
  height: number
}

/** 試算表浮層編輯框的位置 + 它所在那一列有沒有下分隔線(2026-12-12 BL-447;編輯框宿主帶同一個旗標,內距才跟格子同一個值) */
interface ActiveEditorRect extends CellRect {
  divider: boolean
}

interface DataTableInteractionLayerProps {
  /** Flag default false:不破現有 outline。enable 後 hover/editor 走 overlay。 */
  enabled: boolean
  /** Container ref;geometry source(getCellRect 由此 query cell DOM)。layer root 本身是
   *  position:fixed inset:0(見 render),非 container-origin absolute;定位基準不一定是視窗 —— 祖先帶 transform 等時是那個祖先,
   *  量到的視窗座標經 lib/fixed-layer-origin.ts 換算(2026-11-26,F3) */
  containerRef: React.RefObject<HTMLDivElement | null>
  /**
   * Per Contract 15:hover overlay 顯示與否 = 這格**可以編輯**(field.spec.md L4;data-table.tsx 格上的 `cellShowsEditableHover` 同一條)。
   * 2026-11-10 前叫 `cellClickEntersEdit`,把「點了會進編輯」當成外框的意思 —— 有連結的可編輯網址格點了開連結、卻也可以編輯,兩者在這裡分開
   *(user 2026-11-10「…這樣不是跟輸入框一致？」)。
   */
  cellShowsEditableHover?: (cellId: CellId) => boolean
  /**
   * Active editor cell id。null = 無 active editor。
   * 已接線(Slice D Step 5 完成,2026-07-14 docblock 對齊):activeEditorEnabled +
   * activeEditorCellId + activeEditorRender 齊 → ActiveEditorHost(z 3)portal render
   * 真 edit Field(per Contract 8「two paint owners」)。
   */
  activeEditorCellId?: CellId | null
  /**
   * Slice D Step 3.x flag:啟用 ActiveEditorHost dashed scaffold rect rendering。
   * 2026-05-10 bug fix(user 圖1 雙 ring 同時顯示):dashed scaffold 之前綁
   * `enabled`(= experimentalSpreadsheetOverlay)→ 任何 cell 進 edit mode 就 leak
   * 出 dashed rect。改 gate 給 `experimentalActiveEditorController`(Step 3.3 真
   * portal Field 工作),hover overlay scope 不會看到 dashed scaffold。
   */
  activeEditorEnabled?: boolean
  /**
   * Slice D Step 4(spreadsheet semantics,2026-05-10 user 圖1 ask + RFC Contract 5):
   * 試算表式選取的 cell ID。Click 1 select / Click 2 enter edit。
   * Layer renders solid border SelectionRect(per user:不要 dash 直接實的就好(轉述))。
   */
  selectedCellId?: CellId | null
  /**
   * Slice D Step 5(D.3 portal Field,2026-05-10 user 拍板:在乎完美乾淨(轉述)+ codex Q6.1
   * 撤回 defer):active editor render callback。當 activeEditorEnabled + activeEditorCellId
   * truthy → layer call this 拿 React node(已 bind value/onCommit/onCancel from controller),
   * 在 ActiveEditorHost portal(z 3,float rect)render 之。
   *
   * Per codex Q6.2 outline:cell 永遠 mode="view"(SSOT preserved);portal host 渲
   * mode="edit" 同 registry component;float pass-through + z-index 3 cover view below。
   */
  activeEditorRender?: (cellId: CellId, rect: CellRect) => React.ReactNode
}

/**
 * `getCellRect(cellId)` geometry source(per Contract 8)。
 *
 * 從 DOM 量(per-call `getBoundingClientRect()`)而非 layoutCache,因為:
 *   1. cell DOM 是 React-rendered,getBoundingClientRect 永遠是 source of truth
 *   2. layoutCache 需另寫 invalidation logic,added complexity
 *   3. Hover overlay re-render 頻率低(per cell hover,不是 per frame)
 *
 * Float coords pass-through — no rounding / no snap(v3 fix,見下方 v3 註解;原 RFC 0.5px snap 已撤)。
 */
function getCellRect(containerEl: HTMLElement | null, cellId: CellId): ActiveEditorRect | null {
  if (!containerEl) return null
  const cellEl = containerEl.querySelector<HTMLElement>(`[data-cell-id="${cellId}"]`)
  if (!cellEl) return null
  // Page-absolute coords for viewport-fixed layer(per Step 1C bug fix:layer
  // 用 position:fixed,讓 paint owner 跟 reference frame 解耦 outer container 的 positioning)。
  // 2026-05-10 v3 fix(user 圖5 SSOT consistency):**float coords no rounding**。
  //   Cell 自身 layout 用 sub-pixel float position(CSS 不 snap to integer)— 跨 cell 累積
  //   常見 144.328 / 244.0 / 524.172 等 fractional。任何 Math.round / floor / ceil 都引入
  //   varying rounding error(visual audit verified:dx=0.17/0.5/0.83 不一致)。
  //   Float pass-through + outline + outline-offset:-1px(下方 paint)→ overlay 永遠跟
  //   cell exact pixel-perfect overlap,user verbatim「在內容起始位置不變的前提下讓
  //   overlay 的邊框直接剛好壓住 cell 邊框」達成。
  const rect = cellEl.getBoundingClientRect()
  return {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    // 這一格所在那一列有沒有下分隔線(2026-12-12 BL-447):編輯框宿主帶同一個旗標(下方 ActiveEditorHost),
    // 編輯框的上下內距才跟格子同一個值 —— 看得到的區域置中、進編輯第一行不位移(data-table.css「格子的上下內距」段)。
    divider: cellRowHasDivider(cellEl),
  }
}

/**
 * Issue 6 viewport clip(2026-05-10):cell 跟 panel(left/center/right)bounding rect 一起取,
 * layer 用 panel rect 當 clip viewport intersect cell rect → overlay 永不畫到 panel 外。
 *
 * Per codex 13-issues verdict:「getCellRect 找最近 scroll viewport;intersect(cellRect, viewportRect),
 * 空 → 不 render,部分 → clipped rect render。」
 *
 * (2026-11-06 K8 同族:原本此處列的三家對照沒有一手來源,依 M22 移除;理由以上方 DS 內部判準為準。)
 */
interface CellGeometry {
  /** Cell exact viewport rect(no rounding,float pass-through per Bug 5 SSOT) */
  rect: CellRect
  /** Nearest panel container rect(left/center/right body)— clip viewport for overlays */
  clipRect: CellRect
  /** Panel identifier(`left` / `center` / `right`)— grouped range outer ring 分段用 */
  panel: 'left' | 'center' | 'right'
}

function getCellGeometry(containerEl: HTMLElement | null, cellId: CellId): CellGeometry | null {
  if (!containerEl) return null
  const cellEl = containerEl.querySelector<HTMLElement>(`[data-cell-id="${cellId}"]`)
  if (!cellEl) return null
  const panelEl = cellEl.closest<HTMLElement>('[data-datatable-panel]')
  if (!panelEl) return null
  const panel = panelEl.dataset.datatablePanel as 'left' | 'center' | 'right'
  const cellR = cellEl.getBoundingClientRect()
  // 2026-12-13 BL-011 第 2 步:三個面板都在表身唯一的捲動盒(`data-datatable-hscroll`)裡,面板本身不裁切、不捲動,
  // 高度是整段虛擬高 —— 可視區改由捲動盒的 client box 給;中間再扣掉左右釘選區蓋住的兩段(2026-12-14 起是同一列裡的 sticky lane,
  // `lanes` = 列元素;F2 時是三個面板的共同父層)。
  const scroller = panelEl.closest<HTMLElement>('[data-datatable-hscroll]')
  if (scroller) {
    const sR = scroller.getBoundingClientRect()
    const kx = scroller.offsetWidth > 0 ? sR.width / scroller.offsetWidth : 1
    const ky = scroller.offsetHeight > 0 ? sR.height / scroller.offsetHeight : 1
    let x0 = sR.x + scroller.clientLeft * kx
    let x1 = x0 + scroller.clientWidth * kx
    const top = sR.y + scroller.clientTop * ky
    const y1 = top + scroller.clientHeight * ky
    // 2026-12-14 單盒結構(結構與出處見 data-table.spec.md「三、三區域架構」):表頭在捲動盒裡黏頂、佔版面的直向代理捲軸疊在盒子最右 ——
    // 列的可視區從表頭下緣開始、到代理捲軸左緣為止(main 的表頭在盒外、原生直捲軸不算 client box,兩者本來就不在可視區裡)
    const stickyHeader = scroller.querySelector<HTMLElement>(':scope > div > .dtHeaderRowGroup')
    const y0 = stickyHeader ? Math.max(top, stickyHeader.getBoundingClientRect().bottom) : top
    const vProxy = scroller.parentElement?.querySelector<HTMLElement>('[data-datatable-vscroll-proxy]:not([data-overlay])')
    if (vProxy) x1 = Math.min(x1, vProxy.getBoundingClientRect().left)
    if (panel === 'center') {
      const lanes = panelEl.parentElement
      const left = lanes?.querySelector<HTMLElement>(':scope > [data-datatable-panel="left"]')
      const right = lanes?.querySelector<HTMLElement>(':scope > [data-datatable-panel="right"]')
      if (left) x0 = Math.max(x0, left.getBoundingClientRect().right)
      if (right) x1 = Math.min(x1, right.getBoundingClientRect().left)
    } else {
      const pR = panelEl.getBoundingClientRect()
      x0 = Math.max(x0, pR.left)
      x1 = Math.min(x1, pR.right)
    }
    return {
      rect: { x: cellR.x, y: cellR.y, width: cellR.width, height: cellR.height },
      clipRect: { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) },
      panel,
    }
  }
  const panelR = panelEl.getBoundingClientRect()
  return {
    rect: { x: cellR.x, y: cellR.y, width: cellR.width, height: cellR.height },
    // 裁切視窗要的是**可視區**,所以用 client 盒而不是 border 盒:
    // `getBoundingClientRect()` 含 border 也含捲軸,而釘選區的 body panel 帶一條等同水平捲軸高的
    // 透明 `border-bottom`(見 data-table.tsx 的 `hScrollbarGutter` —— 那是讓三區可視列高一致的補償)。
    // 用 border 盒的話 clipRect 會比真正看得到的區域多 15px,已經被裁掉的最後一列若成為選取格,
    // 浮層會畫進那條邊框裡。`clientLeft/clientTop` 是 border 寬,加上去才是 padding box 的原點;
    // `clientWidth/clientHeight` 本來就不含 border 與捲軸(2026-09-04 稽核抓到,由上述補償引入)。
    clipRect: {
      x: panelR.x + panelEl.clientLeft,
      y: panelR.y + panelEl.clientTop,
      width: panelEl.clientWidth,
      height: panelEl.clientHeight,
    },
    panel,
  }
}


/**
 * Reactive rect sync hook — 確保 overlay rect 跨 RWD / scroll / resize 永遠對齊 cell(2026-05-10
 * user 拍板:所有 overlay 在各種 RWD 和捲動時都能處在正確位置上(轉述))。
 *
 * 監聽 3 source(rAF coalesce 避 frame storm):
 *   1. window scroll(capture mode 抓 nested table body scroll + page scroll)
 *   2. window resize(viewport size change → cell width 變)
 *   3. ResizeObserver on container(column resize / table dimension 變)
 * 格子自己移動、這三樣都沒變的情形由下方 `useRedrawWhenMoved` 看住。
 *
 * 每次事件 fire → 觸發 layer re-render → rect 用最新 getBoundingClientRect
 * 重算。getBoundingClientRect 本身永遠 return 當下 viewport-relative coords,沒 stale cache。
 *
 * Per codex(brief: codex-brief-rwd-future-2026-05-10):rAF coalesce 不需要 debounce,scroll
 * 跟到不延遲才對。
 */
function useReactiveRect(containerRef: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const [, redraw] = React.useReducer((v: number) => v + 1, 0)
  const scrolledAtRef = React.useRef(0)
  React.useEffect(() => {
    if (!enabled) return
    let rafId: number | null = null
    const force = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        redraw()
      })
    }
    const onScroll = () => { scrolledAtRef.current = performance.now(); force() }
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener('resize', force, { passive: true })
    const container = containerRef.current
    let ro: ResizeObserver | null = null
    if (container && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(force)
      ro.observe(container)
    }
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true } as EventListenerOptions)
      window.removeEventListener('resize', force)
      if (ro) ro.disconnect()
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [enabled, containerRef])
  return { redraw, scrolledAtRef }
}

/**
 * 看住正在畫框的那幾格,跟畫的時候不在同一處了就重畫(BL-1308)。旁邊的內容變高、左邊的面板變寬、前面的欄變寬,格子都會移動,但沒有捲動、
 * 視窗與表格外框也沒有變大小,上面那支聽不到。移動由 `lib/watch-shift.ts` 看;自己變寬變窄由 ResizeObserver 看。
 * 沒有框時一個觀察者都不留;剛捲動過先不掛(每一格畫面都會重畫),停下來才掛。
 */
function useRedrawWhenMoved(
  containerRef: React.RefObject<HTMLElement | null>,
  drawn: ReadonlyArray<readonly [CellId | null | undefined, CellRect | null | undefined]>,
  { redraw, scrolledAtRef }: ReturnType<typeof useReactiveRect>,
) {
  // 刻意不給依賴:每次畫完都照這一次的位置重看
  React.useEffect(() => {
    if (!drawn.some(([, rect]) => rect)) return
    const stops: Array<() => void> = []
    const timer = setTimeout(() => {
      const table = containerRef.current
      for (const [id, was] of drawn) {
        const cell = was && table?.querySelector<HTMLElement>(`[data-cell-id="${id}"]`)
        if (!table || !cell) continue
        const check = () => {
          const now = cell.getBoundingClientRect()
          if (now.x !== was.x || now.y !== was.y || now.width !== was.width || now.height !== was.height) redraw()
        }
        // 掛上的第一次也會叫:這一次跟著表格一起重畫時,量的是改之前的位置
        const size = new ResizeObserver(check)
        size.observe(cell)
        stops.push(watchShift(cell, table, redraw), () => size.disconnect())
      }
    }, performance.now() - scrolledAtRef.current < 150 ? 150 : 0)
    return () => {
      clearTimeout(timer)
      for (const stop of stops) stop()
    }
  })
}

/**
 * Hover state hook — 監聽 container hover events,track hovered cell id。
 *
 * Implementation:event delegation on container(不 per-cell mount listeners),
 * 利用 `data-cell-id` attribute + closest()。
 */
function useHoveredCell(
  containerRef: React.RefObject<HTMLElement | null>,
  enabled: boolean,
): CellId | null {
  const [hoveredCellId, setHoveredCellId] = React.useState<CellId | null>(null)

  React.useEffect(() => {
    if (!enabled) { setHoveredCellId(null); return }
    const container = containerRef.current
    if (!container) return

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const cellEl = target?.closest<HTMLElement>('[data-cell-id]')
      const id = cellEl?.dataset.cellId ?? null
      setHoveredCellId(id)
    }
    const handleMouseLeave = () => setHoveredCellId(null)

    container.addEventListener('mouseover', handleMouseOver)
    container.addEventListener('mouseleave', handleMouseLeave)
    return () => {
      container.removeEventListener('mouseover', handleMouseOver)
      container.removeEventListener('mouseleave', handleMouseLeave)
    }
  }, [enabled, containerRef])

  return hoveredCellId
}

/**
 * Singleton interaction layer(全 sub-layer 已接線;2026-07-14 docblock 對齊實作)。
 *
 * 現況:HoverCellRect(z 1)+ SelectionRing(z 2)+ ActiveEditorHost(z 3,portal edit Field);
 * range 視覺走 cell 自身 CSS `[data-range-cell]`(RangeRect / rangeCellIds prop 已 retire)。
 * layer root = position:fixed inset:0,pointerEvents:none(僅 ActiveEditorHost 開 auto);座標換算到圖層的 fixed 定位基準
 * (視窗,或帶 transform 等的祖先 —— lib/fixed-layer-origin.ts,2026-11-26 F3)。
 */
/** 圖層根節點上的標記:「格裡的控件此刻自己畫著焦點框」(data-table.css 據此收起格游標框) */
const CELL_CONTROL_FOCUS_ATTR = 'data-cell-control-focus'

/**
 * 格裡的控件被鍵盤聚焦、自己畫焦點框時,在圖層根節點標 `data-cell-control-focus`(一次互動只有一個指示器,data-table.spec.md「試算表模式」)。
 * 判準與全域焦點框同一個:聚焦的元素在某一格裡面,而且 `:focus-visible:not([data-pointer-focus])`(`styles/base.css`、`lib/pointer-focus-guard.ts`)。
 *
 * **不寫成 CSS `:has()`**:格與這個圖層的共同祖先是表格根節點,`:has()` 只能掛在那裡;格游標在的時候,根節點底下每插 / 拔一個節點
 * (捲動換列、頭像補名片外層)瀏覽器都要重驗、整張表重算樣式 —— 2026-12-17 追蹤:試算表模式按方向鍵把格游標移出可視範圍,
 * 每按一下兩次、各 1500 多個元素(governance/planning/2026-12-17-bl011-scroll-performance-evidence.md 第三節)。
 *
 * 焦點進出、按鍵、指標按下之後、**下一次繪製之前**重讀一次(rAF):`data-pointer-focus` 由控件自己的處理器掛上 / 拿掉,
 * React 的事件要等冒泡到它的根容器才派發,比掛在表格根節點的原生監聽晚,所以不在事件當下讀;rAF 在同一幀的樣式計算之前跑,
 * 控件的框與格游標框在同一幀換手。視窗失焦 / 回來時瀏覽器照樣對聚焦的元素送 focusout / focusin。
 */
function useCellControlFocusMark(layerRef: React.RefObject<HTMLDivElement | null>, enabled: boolean) {
  React.useEffect(() => {
    const layer = layerRef.current
    const outer = layer?.closest<HTMLElement>('[data-data-table-outer]')
    if (!enabled || !layer || !outer) return
    let raf = 0
    const read = () => {
      raf = 0
      const active = document.activeElement
      const cell = active?.parentElement?.closest('[role="gridcell"]')
      layer.toggleAttribute(
        CELL_CONTROL_FOCUS_ATTR,
        !!active && !!cell && outer.contains(cell) && active.matches(':focus-visible') && !active.hasAttribute(POINTER_FOCUS_ATTR)
      )
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(read) }
    const events = ['focusin', 'focusout', 'keydown', 'pointerdown'] as const
    for (const type of events) outer.addEventListener(type, schedule, true)
    read()
    return () => {
      for (const type of events) outer.removeEventListener(type, schedule, true)
      if (raf) cancelAnimationFrame(raf)
      layer.removeAttribute(CELL_CONTROL_FOCUS_ATTR)
    }
  }, [layerRef, enabled])
}

export function DataTableInteractionLayer({
  enabled,
  containerRef,
  cellShowsEditableHover,
  activeEditorCellId,
  activeEditorEnabled = false,
  activeEditorRender,
  selectedCellId = null,
}: DataTableInteractionLayerProps) {
  const hoveredCellId = useHoveredCell(containerRef, enabled)
  // 2026-05-10 RWD/scroll sync(per user mandate:所有 overlay 在各種 RWD 和捲動時都處在正確位置(轉述)):
  // window scroll(capture)+ resize + ResizeObserver(container)→ rAF coalesced re-render → rect 重算
  const reactive = useReactiveRect(containerRef, enabled)
  // 圖層根節點:量它自己畫出來的框 = fixed 定位基準(下方 render 的 originFromInsetLayer)
  const layerRef = React.useRef<HTMLDivElement | null>(null)
  useCellControlFocusMark(layerRef, enabled)

  // Contract 14 state precedence:editing > selected > hover(per RFC §State Precedence Matrix)
  const isEditingHovered = activeEditorCellId != null && activeEditorCellId === hoveredCellId
  const isSelectedHovered = selectedCellId != null && selectedCellId === hoveredCellId
  const shouldShowHover = enabled && hoveredCellId != null && !isEditingHovered && !isSelectedHovered
    && (cellShowsEditableHover ? cellShowsEditableHover(hoveredCellId) : true)

  // Issue 6 viewport clip(2026-05-10):每個 overlay rect 都跟最近 panel(left/center/right body)
  // intersect。Cell scroll 出 panel viewport(H scroll / pinned 範圍)→ rect null → 不 render;
  // 部分 → 用 ClipMask wrap 在 panel viewport 內裁切,outline 永遠在 cell 真邊但被 mask 限制視覺。
  const hoverGeo = shouldShowHover
    ? getCellGeometry(containerRef.current, hoveredCellId!)
    : null

  // Slice D Step 3 scaffold:ActiveEditorHost rect placeholder(per Contract 8 active editor paint owner)。
  // 2026-05-10 bug fix:gate by `activeEditorEnabled` flag(Step 3.3 portal Field work)。
  // Issue 6:active editor host **不**做 viewport clip(per codex「editor 必可見」),
  // 仍走原 path 從 getCellRect 取 viewport coords。User 應將 active editor cell 滾到 viewport 內。
  const activeEditorRect = activeEditorEnabled && activeEditorCellId != null
    ? getCellRect(containerRef.current, activeEditorCellId)
    : null

  // Slice D Step 4(spreadsheet semantics):SelectionRing with viewport clip(RangeRect 已 retire — range 視覺走 CSS [data-range-cell])。
  const selectedGeo = enabled && selectedCellId != null
    ? getCellGeometry(containerRef.current, selectedCellId)
    : null

  // 2026-05-10 retire `rangeOuterRingsByPanel` calc + render(per user 抓 range 2px outer
  // ring 不需要 — cell-bg `--primary-subtle` 已給「這些 cell 在範圍內」訊號,outer ring 是
  // redundant visual)。`CellRangeOuterRing` primitive 已 retire(下方刪),getCellGeometry 仍
  // 給 hover / selected overlay 使用,保留。Future 若需 outer ring 復用,從 git history 取
  // commit `763b3ac`(Issue 6 viewport clip)的 implementation。

  useRedrawWhenMoved(containerRef, [
    [hoveredCellId, hoverGeo?.rect], [activeEditorCellId, activeEditorRect], [selectedCellId, selectedGeo?.rect],
  ], reactive)

  if (!enabled) return null

  // 圖層是 position:fixed inset:0(避 outer container 缺 position:relative 找錯 reference frame)。
  // **fixed 的基準不一定是視窗**(2026-11-26,workspace F 組 F3):表格祖先帶 transform / translate / filter(DS Dialog 的置中位移、
  // AppShell portalContainer 舞台)時,圖層的基準換成那個祖先的 padding box,上面量到的視窗座標直接拿來定位會多偏出那個祖先的原點
  //(修前實測格子在 (1051,171)、選取框畫在 (1307,201))。用圖層自己畫出來的框當原點、畫出來的寬 ÷ 版面寬當縮放換算
  //(lib/fixed-layer-origin.ts `originFromInsetLayer`,直接量、不列舉屬性 —— M37);沒有這類祖先時原點 = 視窗,rect 原物件照用、座標逐字不變。
  // 圖層掛上之前(第一次 render)讀不到它 → 視窗;之後每次 render(捲動 / resize / 選取變動都會重畫)都重量。
  const origin = layerRef.current ? originFromInsetLayer(layerRef.current) : VIEWPORT_ORIGIN
  const hoverLocal = hoverGeo && { rect: toLocalRect(origin, hoverGeo.rect), clipRect: toLocalRect(origin, hoverGeo.clipRect) }
  const selectedLocal = selectedGeo && { rect: toLocalRect(origin, selectedGeo.rect), clipRect: toLocalRect(origin, selectedGeo.clipRect) }
  const activeEditorLocal = activeEditorRect && toLocalRect(origin, activeEditorRect)
  return (
    <div
      ref={layerRef}
      aria-hidden
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1 }}
    >
      {/* HoverRing — kind=hover(1px var(--border-hover)) z 1。Wrap 在 ClipMask(panel viewport)
          內 → cell scroll 出 panel 時 outline 自動被 mask 裁切,不會 leak 到 panel 外。 */}
      {hoverLocal && (
        <ClipMask clipRect={hoverLocal.clipRect}>
          <CellRingOverlay rect={toRelRect(hoverLocal.rect, hoverLocal.clipRect)} kind="hover" />
        </ClipMask>
      )}
      {/* SelectionRing — kind=selected(DS 焦點框 `focus-ring-inset`)z 2;幾何與 hover 同一個 rect / ClipMask。
          格裡的控件被鍵盤聚焦、自己畫框時這一圈收起(上方 useCellControlFocusMark 標在圖層根節點 + data-table.css,一次只一個指示器) */}
      {selectedLocal && (
        <ClipMask clipRect={selectedLocal.clipRect}>
          <CellRingOverlay
            rect={toRelRect(selectedLocal.rect, selectedLocal.clipRect)}
            kind="selected"
            cellId={selectedCellId!}
          />
        </ClipMask>
      )}
      {/* 2026-05-10 retire RangeOuterRing(per user 抓 image 4 + verbatim「range 的 cell 本來就有顏色變化,
          那樣就夠了,不需要再有 2px 藍色的框」)。Range visual now relies purely on cell-bg
          (`--primary-subtle` via `[data-range-cell]` CSS in `data-table.css`)+ 起點格的焦點框
          (2026-09-26 起 = `focus-ring-inset`)。Outer 2px primary ring 從 Issue 6 ship 但 visual 太重 — bg-fill 已給「這些 cell 在範圍內」
          訊號,outer ring 是 redundant。calc + render 皆已 retire(變數已移除;future 若需 reinstate
          參考 git history 2026-05-10)。 */}
      {/* {rangeOuterRingsByPanel.map((group) => (
        <ClipMask key={group.panel} clipRect={group.clipRect}>
          <CellRangeOuterRing rect={toRelRect(group.bbox, group.clipRect)} />
        </ClipMask>
      ))} */}
      {/* ActiveEditorHost — z 3,float rect,pointerEvents:auto opaque host(NOT a ring)。
          Issue 6:active editor 不 clip(editor 必可見) — user 滾出 viewport 自負責。 */}
      {activeEditorLocal && (
        <ActiveEditorHost rect={activeEditorLocal}>
          {activeEditorRender ? activeEditorRender(activeEditorCellId!, activeEditorLocal) : null}
        </ActiveEditorHost>
      )}
    </div>
  )
}

/**
 * `toRelRect(cellRect, clipRect)` — Issue 6 helper(2026-05-10):
 * 把 viewport coords cell rect 轉成 ClipMask containing-block 內 relative coords。
 * ClipMask 用 panel rect 做 absolute container + overflow:hidden,內部 child absolute 定位
 * 以 mask 為 reference frame,所以 cellRect.x - clipRect.x 才對齊 cell 真實位置。
 */
function toRelRect(cellRect: CellRect, clipRect: CellRect): CellRect {
  return {
    x: cellRect.x - clipRect.x,
    y: cellRect.y - clipRect.y,
    width: cellRect.width,
    height: cellRect.height,
  }
}

// ── Private primitives(per codex unified-ring-overlay-2026-05-10 Final A')──────
//
// 三個 private primitive 各自 own 一個 paint concern(2026-07-14 對齊實作:CellRangeFill
// 不存在 — range bg 走 cell 自身 CSS `[data-range-cell]`,非 layer 元件):
//   1. CellRingOverlay  — outline ring(hover / selected / future focus / error)
//   2. ClipMask         — panel viewport 裁切 wrapper(Issue 6 partial-visibility)
//   3. ActiveEditorHost — opaque host(portal Field edit)
//
// SSOT pattern(共 3 primitives):rect float pass-through + boxSizing:border-box +
//   pointerEvents 視 kind / position:absolute on viewport-fixed layer。
//
// Token mapping 集中 `CELL_RING_STYLES`(per codex Q3 verdict 不開 global `--cell-ring-*` token,
// 在 primitive 內 kind → semantic token mapping)。
//
// 兩種 kind 的畫法不同源,刻意分開:
//   - hover:1px `--border-hover` 提示「這格可以編輯」(點下去做什麼由格的內容決定,有連結 = 開連結),不是焦點指示,由本檔寫值。
//   - selected:**格游標就是焦點指示**,一律消費 DS 焦點框 `focus-ring-inset`(2px `--ring`、往內 2px),
//     值只住 `styles/base.css` 的 `@utility focus-ring-inset`,這裡只掛 class 不寫值
//     (`ds-canonical/references/focus-canonical.md`「框怎麼畫」只准三種幾何;R21 第 5 題 (b) 的 AI 建議「格子框用 DS 焦點框」,09-26 user 未另提 → AI 判讀照建議做)。
//     原本是 1px `--primary` inline outline —— 第四種幾何,而且與表格根節點的 2px 框同時出現(兩個焦點指示)。

type CellRingKind = 'hover' | 'selected'
/** 自己寫值的線(width + color),或消費 DS utility 的 class —— 二選一,不准兩者並存(並存就是兩份幾何) */
type CellRingStyle = { zIndex: number } & (
  | { width: number; color: string; className?: never }
  | { className: string; width?: never; color?: never }
)

const CELL_RING_STYLES: Record<CellRingKind, CellRingStyle> = {
  hover:    { width: 1, color: 'var(--border-hover)', zIndex: 1 },
  selected: { className: 'focus-ring-inset',          zIndex: 2 },
  // future kinds(per codex Q6 outline,加 entry 即可擴展):
  // error:  { width: 1, color: 'var(--error)',        zIndex: 2 },
}

function rectStyle(rect: CellRect): React.CSSProperties {
  return {
    position: 'absolute',
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
  }
}

/**
 * CellRingOverlay — paint owner for hover / selected(格游標)/ future error rings。
 *
 * 共用 SSOT(per Bug 5 fix + codex Q2 unified primitive):
 *   - Float pass-through rect(getCellRect 不 round)
 *   - 自己寫值的線(hover):outline + outline-offset:`-${width}px` paint 在 cell 既有 border 上 in-place
 *   - 消費 utility 的框(selected):只掛 class(`focus-ring-inset` = 2px `--ring` 往內),不寫任何 outline 值
 *   - boxSizing:border-box(避免 outline 影響 layout)
 *   - pointerEvents:none(透視點擊穿透)
 *   - transition:none(避 fade flash)
 */
function CellRingOverlay({ rect, kind, cellId }: {
  rect: CellRect
  kind: CellRingKind
  cellId?: CellId
}) {
  const ring = CELL_RING_STYLES[kind]
  const dataAttr = kind === 'selected' && cellId ? { 'data-selected-cell-id': cellId } : {}
  return (
    <div
      aria-hidden
      className={ring.className}
      style={{
        ...rectStyle(rect),
        ...(ring.width != null ? { outline: `${ring.width}px solid ${ring.color}`, outlineOffset: `-${ring.width}px` } : {}),
        boxSizing: 'border-box',
        pointerEvents: 'none',
        transition: 'none',
        zIndex: ring.zIndex,
      }}
      {...dataAttr}
    />
  )
}

// `CellRangeOuterRing` primitive retired 2026-05-10(per user 「range cell 本來就有顏色變化
// 那樣就夠了,不需要再有 2px 藍色的框」)。Source 留 git history commit `763b3ac`(Issue 6
// viewport clip ship)若需 reinstate。

/**
 * ClipMask — Issue 6 primitive(2026-05-10):panel viewport 裁切容器。
 *
 * 用在 hover / selected / range outer ring overlay,避免 cell 滾出 panel viewport(H scroll /
 * pinned 範圍)時 overlay 仍漂浮在 panel 外。Layer 是 `position: fixed` viewport-anchor,
 * ClipMask 用 panel rect 當 absolute container + `overflow: hidden` mask;child overlay 用
 * `toRelRect(cellRect, clipRect)` 算出 mask-relative 座標,在 mask 內精準定位但被 mask 邊緣裁切。
 *
 * (2026-11-06 K8 同族:原本此處列的三家對照沒有一手來源,依 M22 移除;理由以上方 DS 內部判準為準。)
 */
function ClipMask({ clipRect, children }: { clipRect: CellRect; children: React.ReactNode }) {
  return (
    <div
      aria-hidden
      style={{
        position: 'absolute',
        left: clipRect.x,
        top: clipRect.y,
        width: clipRect.width,
        height: clipRect.height,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      {children}
    </div>
  )
}

/**
 * ActiveEditorHost — opaque host for portal Field edit(D.3,Slice D Step 5)。
 *
 * Per codex Q2 verdict:不該進 CellRingOverlay primitive — 它是 host 不是 ring。
 *   - pointerEvents:auto(child Field 接收 click / keyboard)
 *   - background:var(--canvas)(opaque cover view Field below;Cell SSOT 保留)
 *   - z-index 3(above hover / selected / range)
 *   - children = activeEditorRender 的回傳 React node
 *
 * Empty children fallback = dashed debug indicator(no portal Field provided)。
 */
function ActiveEditorHost({ rect, children }: { rect: ActiveEditorRect; children: React.ReactNode }) {
  if (!children) {
    return (
      <div
        aria-hidden
        style={{
          ...rectStyle(rect),
          pointerEvents: 'none',
          zIndex: 3,
          border: '1px dashed var(--primary)',
          boxSizing: 'border-box',
        }}
        data-active-editor-host-scaffold
      />
    )
  }
  return (
    <div
      style={{
        ...rectStyle(rect),
        pointerEvents: 'auto',
        zIndex: 3,
        boxSizing: 'border-box',
        background: 'var(--canvas)',
      }}
      data-active-editor-host
      // 帶它所在那一列的分隔線旗標(只改內距的輸入,不畫線 —— 畫線的選擇器只管 role=row;lib/row-divider.ts)
      {...rowDividerAttr(rect.divider)}
    >
      {children}
    </div>
  )
}
