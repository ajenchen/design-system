/**
 * @internal — 拖曳影像(dnd-kit `<DragOverlay>`)的唯一住處(2026-12-20,BL-023):TreeView、DataTable(列拖曳 / 欄位重排)
 * 與看板範例都經這一支畫拖影,不再各自寫 `<DragOverlay>`。
 *
 * ── 消費的 SSOT ──
 * - 層級:`../tokens/elevation/elevation.spec.md`「疊放順序」第 10 列「拖曳影像」(`999`)
 * - 密度:`../tokens/density/density.spec.md`「浮層跟觸發點」(小浮層跟觸發它的那一區;兩軸各自讀,不用 `data-density` 總開關)
 *   —— 解析同一支 `./overlay-density.tsx` `readRegionDensity`
 * - 拖曳:`../../ds-canonical/references/drag-canonical.md`「共同 invariant」第 1 條
 *
 * **為什麼 portal 到 body**:`<DragOverlay>` 預設就地渲染(@dnd-kit/core 6.3.1 `core.esm.js` 的 `const DragOverlay` 沒有
 * `createPortal`;官方文件「The drag overlay is not rendered in a portal by default」,https://dndkit.com/api-documentation/draggable/drag-overlay#portals,
 * 範例就是 `createPortal(<DragOverlay>…</DragOverlay>, document.body)`)。拖影是 `position: fixed`,祖先只要帶 transform / `translate`
 * (DS Dialog 進場動畫期間)、filter、contain 或 will-change,定位基準就換成那個祖先,拖影被它的 overflow 裁掉;
 * 祖先自成疊放脈絡時(`isolation`、z-index)拖影只在那一層比大小,Toast 與 Tooltip 畫在它上面。
 * 2026-12-20 修前實測(本機,最終建置 8e8fa3578):「列拖曳把手(對話框內)」拖起一列,拖影 27 個取樣點只有 15 個看得到(右半邊超出對話框的被裁掉);
 * 頁面層的同一種拖法 27 / 27。
 *
 * **為什麼要帶那一區的主題與密度**:拖影是被拖那個東西的複製品,長相要跟原物一樣。掛到 body 之後 CSS 繼承從 `<html>` 起算(M3),
 * 原物所在那一區的 `data-theme` / `data-ui-size` / `data-layout-space` 都拿不到 —— Atlassian Pragmatic drag and drop 的自訂拖影
 * 同樣是掛在 body 底下的容器,文件寫明 `dir` 與 CSS 變數取的是 body 的(https://atlassian.design/components/pragmatic-drag-and-drop/core-package/adapters/element/drag-previews)。
 * 所以在拖影外層蓋上原物那一區的屬性:密度兩軸照 `readRegionDensity`(與小浮層同一條解析順序;往外找不到宣告就不寫 = 整頁);
 * 主題取原物往外最近一個帶 `data-theme` 的祖先(不含 `<html>`,整頁主題本來就繼承得到),有才寫,而且同一層重新解析字色
 *(`text-foreground`:`color` 從外面繼承的是已解析的值,只換 `data-theme` 不換字色 —— 同 `components/HoverCard/hover-card.tsx` 檔頭)。
 * 這和一般浮層不同:浮層內容是自己的內容,主題跟整頁(`hover-card.tsx`「Portal 到 body 讓 CSS 繼承 chain 從 app root data-theme 起算」);
 * 拖影是原物的複製品,跟原物。【AI 推導 2026-12-20,BL-023】
 *
 * **什麼時候讀**:拖起那一刻(`active` 換成新的一筆),在畫面畫出來之前(layout effect 裡 setState,React 在繪製前同步重畫)——
 * 第一張畫出來的拖影就帶著屬性。拖曳中原物那一區的屬性改了不重讀(拖曳只有幾秒;要跟著變再加觀察器)。
 */

import * as React from "react"
import { useLayoutEffect } from "@/design-system/hooks/effects"
import { createPortal } from "react-dom"
import { DragOverlay, useDndContext, type DropAnimation } from "@dnd-kit/core"
import { cn } from "@/lib/utils"
import { readRegionDensity, type OverlayDensityAttrs } from "./overlay-density"

/** 蓋到拖影外層的屬性:原物那一區的密度兩軸 + 主題(有才寫)。 */
export interface DragRegionAttrs extends OverlayDensityAttrs {
  "data-theme"?: string
}

/** 原物所在那一區(見檔頭「為什麼要帶那一區的主題與密度」)。node = null → 不寫任何屬性(= 整頁)。 */
export function readDragRegion(node: Element | null): DragRegionAttrs {
  if (!node) return {}
  const out: DragRegionAttrs = { ...readRegionDensity(node) }
  const root = node.ownerDocument?.documentElement ?? null
  for (let el: Element | null = node; el && el !== root; el = el.parentElement) {
    const theme = el.getAttribute("data-theme")
    if (theme) {
      out["data-theme"] = theme
      break
    }
  }
  return out
}

export interface DragOverlayPortalProps {
  /** 照 dnd-kit `<DragOverlay dropAnimation>`;TreeView / DataTable 傳 `null`(放下不飛回),看板範例用 dnd-kit 預設 */
  dropAnimation?: DropAnimation | null
  children?: React.ReactNode
}

/**
 * 拖影本體:`<DragOverlay>` 經 portal 掛到 `document.body`,外面包一層 `display: contents` 帶原物那一區的屬性。
 * 必須放在 dnd-kit 的 DndContext 元件底下(React context 穿得過 portal)。沒有 `document`(伺服器端)時就地渲染。
 */
export function DragOverlayPortal({ dropAnimation, children }: DragOverlayPortalProps) {
  const { active, activeNode } = useDndContext()
  const activeId = active?.id ?? null
  const [region, setRegion] = React.useState<DragRegionAttrs>({})
  useLayoutEffect(() => {
    if (activeId == null) return
    const next = readDragRegion(activeNode)
    setRegion((prev) =>
      prev["data-theme"] === next["data-theme"] &&
      prev["data-ui-size"] === next["data-ui-size"] &&
      prev["data-layout-space"] === next["data-layout-space"]
        ? prev
        : next,
    )
  }, [activeId, activeNode])
  // 拖曳影像 `999`(= dnd-kit 預設,寫明):全 DS 層級表第 10 列「拖曳影像」。掛在 body 底下,跟整頁比:在 Tooltip 與 Toast 之上。
  const overlay = (
    <DragOverlay dropAnimation={dropAnimation} zIndex={999}>
      {children}
    </DragOverlay>
  )
  if (typeof document === "undefined") return overlay
  return createPortal(
    <div data-drag-overlay-portal="" {...region} className={cn("contents", region["data-theme"] && "text-foreground")}>
      {overlay}
    </div>,
    document.body,
  )
}
