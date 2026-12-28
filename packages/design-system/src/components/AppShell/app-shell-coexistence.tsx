/**
 * @internal AppShell 的並存零件(2026-11-28;`useAppShell().coexistence` 的實作,只給 `app-shell.tsx` 用,不進 index —— 型別由 app-shell.tsx 轉出)。
 * 有網址、要與 AI agent 並存的 Dialog / FileViewer 拿 `coexistence` 的三個值傳給同名參數;規則住 `./app-shell.spec.md`「Dialog / Sheet / Popover 互動」
 * 並存 modal(遮罩範圍 = 整個宿主,既有規格推得;置中範圍 = 並存定位框【AI 推導】)與 `../Dialog/dialog.spec.md`「並存」。
 * 由來:下游 Tasks 的任務詳情對話框要同時用 AI agent,AppShell 接 AI agent(2026-10-14)時沒有公開並存的定位框與常駐節點,
 * 產品端只能自己量並排面板寬、自己包一層殼(下游回報 2026-11-28)。
 *
 * ── 消費的 SSOT ──
 * - 層級:`../../tokens/elevation/elevation.spec.md`「疊放順序」第 4 列並存 modal `z-40`(`../Dialog/dialog.spec.md`「並存」層級:
 *   舞台以外那段並存遮罩 `z-30` < 並存 modal 與它的遮罩 `z-40` < AI agent 浮層遮罩 `z-[42]` < AI agent 浮層 `z-[45]`)
 * - 版面:`./app-shell-context.ts` 的面板顯示方式與此刻寬度(`AppShellPanelsContext`;本檔不算任何版面數字)
 * - 並存契約:`../../lib/overlay-coexistence.ts`(`persistentElements` / `portalContainer` 與 Dialog、FileViewer 同名同義)
 */
import * as React from 'react'
import { AppShellPanelsContext } from './app-shell-context'

/**
 * 並存的兩個值(都是穩定參照)。命名:攤平會與 AppShell 自己的 `portalContainer` prop(Menu 浮層的目的地)同字不同義,
 * 所以包在 `coexistence` 下(DS 既有用詞:`lib/overlay-coexistence.ts`、`CoexistenceMask`);兩個鍵與 DialogContent / FileViewer 的參數同名同義。
 */
export interface AppShellCoexistence {
  /** 並存定位框(對話框本體的傳送目的地,在這裡置中):AppShell 看得到的範圍扣掉並排中的 AI agent 欄寬(AI agent 浮層 / 暫藏 / 關閉 = 全寬)。第一次 commit 前是 null。 */
  portalContainer: HTMLElement | null
  /**
   * 並存的宿主(並存遮罩要蓋的範圍):AppShell 的 `coexistence.maskContainer` prop;沒傳 = AppShell 的 `portalContainer` prop
   * (AppShell 放在帶 transform 的畫布裡時就是那個畫布),再沒傳 = document.body。
   * 遮罩因此蓋整個宿主 —— 含 AppShell 外的區塊(平台的 App Bar),只替常駐節點挖洞(dialog.spec.md「並存」開頭:「它對宿主其餘部分仍然是 modal」)。
   * 平台 App Bar 在 AppShell 左側時 Menu 浮層容器(`portalContainer`)只能是 App Bar 右邊那一塊,宿主才要另外指定(2026-11-29,BL-080)。
   */
  maskContainer: HTMLElement | null
  /** 常駐節點:包住整個 `agent` 槽位的 display:contents 殼(AgentPanelDock 的面板、浮層遮罩、入口鈕);沒有 AI agent 時是空陣列。 */
  persistentElements: () => Element[]
}

/**
 * AppShell 用:並存的值 + 兩個掛點(定位框、AI agent 常駐殼)的 ref。
 * @param viewport AppShell 的 `portalContainer` prop(Menu 浮層的目的地);沒傳 = document.body
 * @param host AppShell 的 `coexistence.maskContainer` prop(並存的宿主);沒傳(undefined)= `viewport`,`null` = document.body
 */
export function useAppShellCoexistence(viewport: HTMLElement | null | undefined, host?: HTMLElement | null) {
  const agentHostRef = React.useRef<HTMLDivElement | null>(null)
  // 定位框用 state 承接:consumer 拿到的 portalContainer 要在節點掛上那一刻跟著變(ref 不會觸發重畫)
  const [frame, setFrame] = React.useState<HTMLDivElement | null>(null)
  const persistentElements = React.useCallback((): Element[] => (agentHostRef.current ? [agentHostRef.current] : []), [])
  const maskContainer = (host !== undefined ? host : viewport) ?? (typeof document === 'undefined' ? null : document.body)
  const coexistence = React.useMemo<AppShellCoexistence>(
    () => ({ portalContainer: frame, maskContainer, persistentElements }),
    [frame, maskContainer, persistentElements],
  )
  return { coexistence, agentHostRef, frameRef: setFrame }
}

/**
 * AI agent 常駐殼:包住整個 `agent` 槽位 —— AgentPanelDock 的浮層遮罩是面板根節點的兄弟、入口鈕在 Dock 自己的圖層,只包面板會漏掉它們
 * (並存 modal 會把遮罩與入口鈕設成 inert、遮罩不替入口鈕挖洞)。`display:contents`:殼沒有盒子,面板仍是版面列的 flex 子項,
 * 入口鈕與浮層仍以 AppShell 根節點定位(它們找的是 offsetParent / 定位祖先,不是父節點)。
 */
export const AppShellAgentHost = React.forwardRef<HTMLDivElement, { children: React.ReactNode }>(function AppShellAgentHost({ children }, ref) {
  return <div ref={ref} className="contents" data-app-shell-agent-host="">{children}</div>
})

/**
 * 並存定位框(`coexistence.portalContainer`)。
 * - 範圍:AppShell 根節點看得到的範圍扣掉**並排中**的 AI agent(右緣 = 它此刻顯示的寬,拖寬時跟著);浮層 / 暫藏 / 關閉 = 全寬。
 *   AI agent 並排時殼不會水平捲(放得下才並排,「版面規則」§3 / §8),所以它就在看得到的最右邊。
 * - 住在水平捲動容器外、`absolute` 釘在根節點:殼水平捲時框不跑(§8「浮層與遮罩釘在看得到的視窗範圍」同一條)。
 * - `transform`:讓傳送進來的 `fixed` 本體(Dialog 外框)以框為準 —— 對話框在框裡置中、寬高上限以框計(dialog.spec.md「Viewport Inset」)。
 *   並存遮罩分兩段(2026-11-29,BL-080):框裡那段跟本體同一個疊放脈絡、在本體之下蓋框;框以外的宿主由 `maskContainer`(並存的宿主)那一層的另一段蓋
 *   (含 AppShell 外的 App Bar),兩段都只替常駐節點挖洞(`../../lib/overlay-coexistence.ts` `CoexistenceMask`)。
 * - 框本身 `pointer-events:none`(平常不擋 Main / Menu / Right),傳進來的直接子節點(對話框與框裡那段遮罩)照常接指標。
 * - `z-40`:框自成疊放脈絡,整塊在框外那段並存遮罩(`z-30`)之上、AI agent 浮層的遮罩(`z-[42]`,2026-12-03 BL-218)與面板(`z-[45]`)之下 ——
 *   與傳送到 body 時的先後相同(閘 scripts/gates/browser/dialog-coexistence-invariant.mjs AS 段量層級;Menu 浮層容器帶 transform、框困在它的疊放脈絡裡時,
 *   本體仍在並存遮罩之上、被 AI agent 浮層的遮罩蓋住 —— AS3 / AS5 取像素)。
 */
export const AppShellCoexistenceFrame = React.forwardRef<HTMLDivElement, object>(function AppShellCoexistenceFrame(_props, ref) {
  const agent = React.useContext(AppShellPanelsContext)?.agent
  const agentColumn = agent?.display === 'side-by-side' ? (agent.width ?? 0) : 0
  return (
    <div
      ref={ref}
      data-app-shell-coexistence=""
      className="pointer-events-none absolute inset-y-0 left-0 z-40 *:pointer-events-auto"
      style={{ right: agentColumn, transform: 'translateZ(0)' }}
    />
  )
})
