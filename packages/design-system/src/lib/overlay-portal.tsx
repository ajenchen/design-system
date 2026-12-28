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

/**
 * 浮層打開的那一輪先不畫內容,畫面送出前再畫(BL-911)。`@radix-ui/react-portal` 1.2.3 自己就是這樣;1.3.1 改成第一輪就畫,兩件事會壞:
 * - **裡外同時掛上時次序反了**(對話框一打開、裡面的浮層就是開的):effect 由裡往外跑,裡面那層先登記,Radix 當它在對話框底下 → 看得到、點不到。
 *   晚一輪,外層一定先登記。閘 `scripts/gates/browser/overlay-scroll-handoff-invariant.mjs` 的 `dialog:` 各列。
 * - 內容第一次畫時,頁面上其他東西的 effect 還沒跑,讀不到它們登記的資料(TreeView 列選單的搬移項整組不見;閘 `tree-view-move-menu-invariant.mjs` D-reason)。
 * 放在 Radix 的 Presence 裡面:沒打開的浮層不掛、不多畫。指定了 `container` 的照 1.2.3 不等。ref 與 props 原樣轉給子元素。
 */
const NextPass = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement> & { layerRef: LayerRef }>(({ layerRef, ...props }, ref) => {
  const [ready, setReady] = React.useState(false)
  const refs = useComposedRefs(ref, layerRef)
  useLayoutEffect(() => setReady(true), [])
  return ready ? <Slot ref={refs} {...props} /> : null
})
NextPass.displayName = "OverlayPortalNextPass"

// 只有一個子元素時照樣給一個元素、不包成陣列:Popover / 選單 / Tooltip 的 Portal 以 asChild 接它,陣列會被當成無效的子元素丟錯
const mapChildren = (children: React.ReactNode, wrap: (child: React.ReactNode) => React.ReactNode) =>
  React.isValidElement(children) ? wrap(children) : React.Children.map(children, wrap)
type LayerRef = ((layer: Element | null) => void) | null
type PortalProps = { children?: React.ReactNode; container?: Element | DocumentFragment | null }
const onNextPass = (child: React.ReactNode, { container }: PortalProps, layerRef: LayerRef) => (!React.isValidElement(child) ? child : container ? <Slot ref={layerRef}>{child}</Slot> : <NextPass layerRef={layerRef}>{child}</NextPass>)

function CopyAwarePortal<P extends PortalProps>({ Portal, covered, portalProps, layerRef }: { Portal: React.ComponentType<P>; covered: boolean; portalProps: P; layerRef: LayerRef }) {
  const [drawn, setDrawn] = React.useState(0)
  const report = React.useCallback((delta: 1 | -1) => setDrawn((count) => count + delta), [])
  if (covered && drawn === 0) return null
  const probe = (child: React.ReactNode) => (React.isValidElement(child) ? onNextPass(<DrawnProbe report={report}>{child}</DrawnProbe>, portalProps, layerRef) : child)
  return <Portal {...portalProps}>{mapChildren(portalProps.children, probe)}</Portal>
}

/**
 * 把 Radix 的 `*.Portal` 包成 DS 的傳送門(參數、型別不變)。
 * `layerRef` 掛在內容元素上:給 `ignoreHeldPress`(lib/overlay-held-key.ts)—— 打開、關掉它的那顆鍵還按著時,重複的不算。
 * 必填,新浮層才不會漏;只有提示給 `null`:焦點從不進去,用不到,而每顆按鈕都帶著提示,不該跟著多帶那一支。
 */
export function createOverlayPortal<P extends PortalProps>(Portal: React.ComponentType<P>, layerRef: LayerRef): React.FC<P> {
  const OverlayPortal: React.FC<P> = (props) => {
    const covered = React.useContext(CoveredCopyContext)
    const CopyPortal = React.useContext(CopyPortalContext)
    // Esc 交給各層之前先請它們重判誰是最上層(lib/overlay-escape.ts):所有浮層都經過這裡,掛一次就全部涵蓋
    React.useEffect(() => rejudgeLayersOnEscape(document), [])
    const portal = CopyPortal && covered !== null
      ? <CopyPortal Portal={Portal} covered={covered} portalProps={props} layerRef={layerRef} />
      : <Portal {...props}>{mapChildren(props.children, (child) => onNextPass(child, props, layerRef))}</Portal>
    // 從工具列打開的浮層不在工具列的 DOM 裡,裡面的單選分段照它自己的鍵盤(lib/toolbar-radios-context.ts)
    return <ToolbarRadiosContext.Provider value={null}>{portal}</ToolbarRadiosContext.Provider>
  }
  OverlayPortal.displayName = Portal.displayName ?? "OverlayPortal"
  return OverlayPortal
}
