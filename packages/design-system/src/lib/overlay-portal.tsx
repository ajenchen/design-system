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
import { Slot } from "@radix-ui/react-slot"
import { recoverUnheardEscape } from "@/design-system/lib/overlay-escape"

/** `null` = 這裡只畫一份(沒有另一份會蓋住它)→ 傳送門原樣交給 Radix;`true` / `false` = 有兩份的區域,此刻這一份有沒有被蓋住 */
const CoveredCopyContext = React.createContext<boolean | null>(null)

/** 包住「會被另一份蓋住」的那一份內容。目前只有 `sidebar.tsx` 版面上的那一份用;不會有第二份時傳 `null`。 */
export function CoveredCopyProvider({ covered, children }: { covered: boolean | null; children: React.ReactNode }) {
  const outer = React.useContext(CoveredCopyContext)
  return <CoveredCopyContext.Provider value={covered === null ? outer : covered || outer === true}>{children}</CoveredCopyContext.Provider>
}

/**
 * 我在被蓋住的那一份裡嗎?浮層**本體以外**還有跟著 `open` 走的行為(例:FileViewer 的整頁按鍵、把浮層以外設成 inert)才需要讀;
 * 只有「畫出去」的部分由 `createOverlayPortal` 處理,不必讀。
 */
export function useCoveredCopy(): boolean {
  return React.useContext(CoveredCopyContext) === true
}

/** Radix 真的把這個子元素掛上來的期間 = 它畫在畫面上(含收起動畫)。Radix 不外露開關狀態,直接量「掛著沒」。ref 與 props 原樣轉給子元素。 */
const DrawnProbe = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement> & { report: (delta: 1 | -1) => void }>(
  ({ report, ...props }, ref) => {
    React.useLayoutEffect(() => {
      report(1)
      return () => report(-1)
    }, [report])
    return <Slot ref={ref} {...props} />
  },
)
DrawnProbe.displayName = "OverlayPortalDrawnProbe"

type PortalProps = { children?: React.ReactNode }

function CopyAwarePortal<P extends PortalProps>({ Portal, covered, portalProps }: { Portal: React.ComponentType<P>; covered: boolean; portalProps: P }) {
  const [drawn, setDrawn] = React.useState(0)
  const report = React.useCallback((delta: 1 | -1) => setDrawn((count) => count + delta), [])
  if (covered && drawn === 0) return null
  const probe = (child: React.ReactNode) => (React.isValidElement(child) ? <DrawnProbe report={report}>{child}</DrawnProbe> : child)
  const { children } = portalProps
  // 只有一個子元素時照樣給一個元素、不包成陣列:Popover / 選單 / Tooltip 的 Portal 以 asChild 接它,陣列會被當成無效的子元素丟錯
  return <Portal {...portalProps}>{React.isValidElement(children) ? probe(children) : React.Children.map(children, probe)}</Portal>
}

/** 把 Radix 的 `*.Portal` 包成 DS 的傳送門(參數、型別不變)。 */
export function createOverlayPortal<P extends PortalProps>(Portal: React.ComponentType<P>): React.FC<P> {
  const OverlayPortal: React.FC<P> = (props) => {
    const covered = React.useContext(CoveredCopyContext)
    // 換手的空檔沒有任何一層接到 Esc 時補派一次(lib/overlay-escape.ts):所有浮層都經過這裡,掛一次就全部涵蓋
    React.useEffect(() => recoverUnheardEscape(document), [])
    return covered === null ? <Portal {...props} /> : <CopyAwarePortal Portal={Portal} covered={covered} portalProps={props} />
  }
  OverlayPortal.displayName = Portal.displayName ?? "OverlayPortal"
  return OverlayPortal
}
