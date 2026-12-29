/**
 * @internal — DS 所有「畫到頁面最外層」的浮層共用的傳送門。元件不直接用 Radix 的 `*.Portal`,一律經 `createOverlayPortal` 包過
 * (repo 根目錄 eslint.config.mjs 擋直接用;`npm run check:react-hooks`)。
 *
 * 為什麼要有這一層(2026-12-22):AppShell 的 Menu 變左側浮層時,Sidebar 的 children 同時畫兩份 —— 版面上被蓋住的細列與浮層裡
 * (`components/Sidebar/sidebar.spec.md`「同一份內容、畫兩份」)。開關狀態照規格放在側欄外 → 兩份的 Dialog / Sheet / Popover 收到同一個
 * `open`,同時打開:兩個對話框互相把對方標成 `aria-hidden`、搶焦點,打字進不去;Popover 被另一份搶走焦點、一打開就關。
 * 浮層逃出側欄之後,蓋住細列的那層就蓋不到它了 —— 所以要在「傳送出去」這一步擋,一處擋住、所有浮層一起涵蓋,新元件不必記得補。
 *
 * 規則:被蓋住的那一份**不把新的浮層畫出去**;另一份不在了(Menu 浮層收完、卸載)而浮層還開著,就換這一份畫。
 * 已經畫在畫面上的不拔掉:細列上開著選單時按 ⌘B 叫出 Menu 浮層,那個選單照舊自己收(焦點被移走 → Radix 關掉它、播收起動畫)。
 * 直接拔掉的話沒有人通知它關,開關狀態停在「開」,等浮層收回又冒出來。
 */

import * as React from "react"
import { useLayoutEffect } from "@/design-system/hooks/effects"
import { Slot } from "@radix-ui/react-slot"
import { useComposedRefs } from "@/design-system/lib/compose-refs"
import { rejudgeLayersOnEscape } from "@/design-system/lib/overlay-escape"
import { ToolbarRadiosContext } from "@/design-system/lib/toolbar-radios-context"
import { joinLayers, leaveLayers, MODAL_LEVEL, moveLayer, OWN_FLOAT, reopenLayer, settleLayer, takeTurn, type Opening, type OverlayLayer } from "@/design-system/lib/overlay-order"

/** `null` = 這裡只畫一份(沒有另一份會蓋住它)→ 傳送門原樣交給 Radix;`true` / `false` = 有兩份的區域,此刻這一份有沒有被蓋住 */
const CoveredCopyContext = React.createContext<boolean | null>(null)
/** 畫兩份時用的那個傳送門:由標示的人帶進來,沒有兩份的地方(例:只裝了對話框)就不打包它 */
const CopyPortalContext = React.createContext<typeof CopyAwarePortal | null>(null)

/** 包住「會被另一份蓋住」的那一份內容。目前只有 `sidebar.tsx` 版面上的那一份用;不會有第二份時傳 `null`。 */
export function CoveredCopyProvider({ covered, children }: { covered: boolean | null; children: React.ReactNode }) {
  const outer = React.useContext(CoveredCopyContext)
  return (
    <CopyPortalContext.Provider value={CopyAwarePortal}>
      <CoveredCopyContext.Provider value={covered === null ? outer : covered || outer === true}>{children}</CoveredCopyContext.Provider>
    </CopyPortalContext.Provider>
  )
}

/**
 * 我在被蓋住的那一份裡嗎?浮層**本體以外**還有跟著 `open` 走的行為(例:FileViewer 的整頁按鍵、把浮層以外設成 inert)才需要讀;
 * 只有「畫出去」的部分由 `createOverlayPortal` 處理,不必讀。
 */
export function useCoveredCopy(): boolean {
  return React.useContext(CoveredCopyContext) === true
}

/** Radix 真的把這個子元素掛上來的期間 = 它畫在畫面上(含收起動畫)。Radix 不外露開關狀態,直接量「掛著沒」。ref 與 props 原樣轉給子元素。 */
const DrawnProbe = /* @__PURE__ */ React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement> & { report: (delta: 1 | -1) => void }>(
  ({ report, ...props }, ref) => {
    useLayoutEffect(() => {
      report(1)
      return () => report(-1)
    }, [report])
    return <Slot ref={ref} {...props} />
  },
)
DrawnProbe.displayName = "OverlayPortalDrawnProbe"

type LayerRef = ((layer: Element | null) => void) | null
type PortalProps = { children?: React.ReactNode; container?: Element | DocumentFragment | null }
/** 對話框、側板、檢視器:`blocks` = 有遮罩(預設有);`onLayer` = 輪到它掛上了,內容還沒畫 —— 這時決定層級(`lib/overlay-coexistence.ts` `useCoexistOpen`) */
type SurfaceProps = { blocks?: boolean; onLayer?: (layer: OverlayLayer) => void; opening?: Opening }
/** 元件樹裡最近的那一層(`lib/overlay-order.ts`) */
export const OverlayLayerContext = /* @__PURE__ */ React.createContext<OverlayLayer | null>(null)

/** 這一次打開的號碼。寫在元件的 Root(一直掛著):收到一半又打開時內容沒有重掛,只有這裡看得到又打開了一次。頁面在畫的時候就先看:同一下掛上的還不在 */
export function useOpening(open: boolean): Opening {
  const [opening] = React.useState<Opening>(() => ({ turn: 0 }))
  const floats = React.useMemo(() => open && typeof document !== 'undefined' ? new WeakSet(document.querySelectorAll(OWN_FLOAT)) : undefined, [open])
  // 比任何一層掛上都早(那是 layout effect)
  React.useInsertionEffect(() => {
    if (!floats) return
    opening.floats = floats
    takeTurn(opening)
  }, [floats, opening])
  useLayoutEffect(() => { if (floats) reopenLayer(opening) }, [floats, opening])
  return opening
}

/**
 * 同一個傳送門裡的東西(遮罩、本體)= **一個掛載單位**:一起掛上,一起等最後一個(本體)的收起動畫播完才拿掉。
 * 遮罩因此永遠緊排在自己本體的正前面 —— 誰先拿掉、誰重掛(收起動畫還在播就再打開)都一樣,先後由 React 排,不必事後搬。容器換掉時整個殼一起搬(`lib/overlay-order.ts`)。
 * Radix 的 `Dialog.Portal` 把每個子元素各送一次(`@radix-ui/react-dialog` 1.1.15 dist/index.mjs `DialogPortal`):遮罩先走、再回來時接在容器最後,
 * 蓋住自己的本體,整個對話框按不到。閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` `O-reopen-on-top`。
 *
 * 打開的那一輪先不畫內容,畫面送出前再畫(BL-911)。`@radix-ui/react-portal` 1.2.3 自己就是這樣;1.3.1 改成第一輪就畫,兩件事會壞:
 * - **裡外同時掛上時次序反了**(對話框一打開、裡面的浮層就是開的):effect 由裡往外跑,裡面那層先登記,Radix 當它在對話框底下 → 看得到、點不到。
 *   晚一輪,外層一定先登記。閘 `scripts/gates/browser/overlay-scroll-handoff-invariant.mjs` 的 `dialog:` 各列。
 * - 內容第一次畫時,頁面上其他東西的 effect 還沒跑,讀不到它們登記的資料(TreeView 列選單的搬移項整組不見;閘 `tree-view-move-menu-invariant.mjs` D-reason)。
 * 放在 Radix 的 Presence 裡面:沒打開的浮層不掛、不多畫。指定了 `container` 的也等:不等的話,掛在容器裡的比掛在 `body` 的早一輪,
 * 同一下打開(或一進頁面就開著)的兩層先後會跟寫的順序相反。ref 與 props 原樣轉給本體。
 */
type LayerProps = { layerRef: LayerRef; host?: HTMLElement; renew?: () => void; container: PortalProps['container'] } & SurfaceProps
const Layer = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement> & LayerProps>(function OverlayPortalLayer({ layerRef, host, container, blocks, onLayer, opening, renew, children, ...props }, ref) {
  const [ready, setReady] = React.useState(false), [placed, setPlaced] = React.useState(false)
  const parent = React.useContext(OverlayLayerContext)
  // 掛著多久 = 這一次打開(Radix 的 Presence:收起動畫播完才拿掉)
  const [layer] = React.useState<OverlayLayer>(() => ({ level: MODAL_LEVEL, blocks: !!host, parent, host, container, opening, renew }))
  const bodyRef = useComposedRefs(ref, layerRef, React.useCallback((body: Element | null) => { layer.body = body }, [layer]))
  useLayoutEffect(() => {
    // 提示(沒有 `layerRef`)不排先後
    if (!layerRef) return setReady(true)
    if (blocks !== undefined) layer.blocks = blocks
    layer.show = (on) => { if (on) onLayer?.(layer); setReady(on) }
    joinLayers(layer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在掛上的那一次登記;`blocks`、`onLayer` 都只在那時用(2026-12-29)
  }, [])
  useLayoutEffect(() => moveLayer(layer, container), [layer, container])
  // 登出寫在這裡、不寫在上面:外層 `Suspense` 把它藏起來再放回來時 layout effect 會重跑,那還是同一次打開
  React.useEffect(() => {
    if (!layerRef) return
    joinLayers(layer)
    return () => leaveLayers(layer)
  }, [layer, layerRef])
  // 內容的 effect(藏起其他的、搶焦點)跑完才輪到這裡。再多畫一次才叫下一個:嚴格模式把這一輪的 effect 全部重跑,當場叫的話下一個已經在頁面上,會被這一層一起藏起來
  React.useEffect(() => { layer.placed = ready; setPlaced(ready) }, [layer, ready])
  useLayoutEffect(() => { if (placed) settleLayer(layer) }, [layer, placed])
  const parts = React.Children.toArray(children), body = parts.pop() as React.ReactElement | undefined
  return ready ? <OverlayLayerContext.Provider value={layer}>{parts}<Slot ref={bodyRef} {...props}>{body}</Slot></OverlayLayerContext.Provider> : null
})

function CopyAwarePortal<P extends PortalProps>({ Portal, covered, portalProps, layerProps }: { Portal: React.ComponentType<P>; covered: boolean; portalProps: P; layerProps: LayerProps }) {
  const [drawn, setDrawn] = React.useState(0)
  const report = React.useCallback((delta: 1 | -1) => setDrawn((count) => count + delta), [])
  if (covered && drawn === 0) return null
  return <Portal {...portalProps}><Layer {...layerProps}>{React.Children.map(portalProps.children, (child) => React.isValidElement(child) ? <DrawnProbe report={report}>{child}</DrawnProbe> : child)}</Layer></Portal>
}

/**
 * 把 Radix 的 `*.Portal` 包成 DS 的傳送門(參數、型別不變)。
 * `layerRef` 掛在內容元素上:給 `ignoreHeldPress`(lib/overlay-held-key.ts)—— 打開、關掉它的那顆鍵還按著時,重複的不算。
 * 必填,新浮層才不會漏;只有提示給 `null`:焦點從不進去,用不到,而每顆按鈕都帶著提示,不該跟著多帶那一支。
 * `surface` = 對話框、側板、檢視器:遮罩與本體住在自己的一個殼裡,容器由名單放(`lib/overlay-order.ts`)。
 */
export function createOverlayPortal<P extends PortalProps>(Portal: React.ComponentType<P>, layerRef: LayerRef, surface?: true): React.FC<P & SurfaceProps> {
  const newHost = () => {
    if (typeof document === 'undefined') return
    const el = document.createElement('div')
    el.style.display = 'contents'
    el.dataset.overlayHost = ''
    return el
  }
  const OverlayPortal: React.FC<P & SurfaceProps> = ({ blocks, onLayer, opening, ...rest }) => {
    const [host, setHost] = React.useState(surface && newHost), [renew] = React.useState(() => () => setHost(newHost))
    // 型別斷言(2026-12-29):`rest` 就是 P 去掉這一層自己的三個參數,TypeScript 對泛型的 Omit 推不回 P
    const props = (host ? { ...rest, container: host } : rest) as unknown as P, layerProps = { layerRef, host, container: rest.container, blocks, onLayer, opening, renew }
    const covered = React.useContext(CoveredCopyContext)
    const CopyPortal = React.useContext(CopyPortalContext)
    // Esc 交給各層之前先請它們重判誰是最上層(lib/overlay-escape.ts):所有浮層都經過這裡,掛一次就全部涵蓋
    React.useEffect(() => rejudgeLayersOnEscape(document), [])
    const portal = CopyPortal && covered !== null
      ? <CopyPortal Portal={Portal} covered={covered} portalProps={props} layerProps={layerProps} />
      : <Portal {...props}><Layer {...layerProps}>{props.children}</Layer></Portal>
    // 從工具列打開的浮層不在工具列的 DOM 裡,裡面的單選分段照它自己的鍵盤(lib/toolbar-radios-context.ts)
    return <ToolbarRadiosContext.Provider value={null}>{portal}</ToolbarRadiosContext.Provider>
  }
  OverlayPortal.displayName = Portal.displayName ?? "OverlayPortal"
  return OverlayPortal
}
