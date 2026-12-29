/**
 * 浮層並存 primitive —— 讓一個浮層在開著時,**指定的區域仍然可用**。
 *
 * ── 為什麼需要它 ──────────────────────────────────────────────────────
 * agent 原則 v14 條 A:「內部內容以自己的 URL 取得協作資格」;條 B:「寬螢幕讓具資格的
 * 內容與 agent **並列可操作**」。Radix Dialog 的 modal 分支寫死三件事,三件都擋住它:
 *   `hideOthers(content)` 只保留 content(`react-dialog` 的 modal 分支,無法傳白名單)
 *   `trapFocus: true` + `onFocusOutside: preventDefault`(焦點出不去)
 *   `disableOutsidePointerEvents: true`(body 不可點)
 * 而 `modal={false}` 是另一個極端:三件全關,**連 Overlay 都不渲染**。
 * 兩個預設都不是 v14 要的「其餘 inert、但這幾塊仍可用」。
 *
 * ── 這支做什麼 ────────────────────────────────────────────────────────
 * `inertOutside([...保留節點])`(本檔下方)—— 保留節點以外的整棵樹設原生 `inert`(一次處理鍵盤、指標、無障礙樹),
 * 保留節點自己完全不受影響;頁面上**不屬於任何控件**的播報區(`[aria-live]`,例:Toast 區、DS 的 polite / assertive 播報)也保留,
 * 和 Radix 一般 modal 用的 `hideOthers` 同一個目的。
 * 為什麼自己記帳、不借別人的鎖:見 `inertOutside` 的說明。
 *
 * ── 刻意不做的事 ──────────────────────────────────────────────────────
 * - **不合成跨區的 Tab 循環**。v14 只要求「並列**可操作**」,沒要求兩區之間 Tab 連續;
 *   鍵盤往返是 user 2026-09-07 明確裁示的 backlog,不在這裡偷偷升級成前置條件。
 * - **不碰預設路徑**。沒有傳保留節點時這支不做任何事,Dialog 的 modal 行為一個位元不變。
 * - **不認識 agent**。它只知道「保留這些節點」,誰是 agent 由呼叫端決定 —— DS 元件不被產品概念汙染。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { createPortal, flushSync } from 'react-dom'
import { cn } from '@/lib/utils'
import { whenLaidOut } from '@/design-system/lib/when-laid-out'
import { maskShape, yieldStrips, type MaskHole, type MaskRect, type MaskShape } from './overlay-mask-geometry'
import { attrValue } from '@/design-system/lib/attr-value'
import { MODAL_MASK_ATTR } from '@/design-system/lib/overlay-modal-mask'
import { mountedLayers } from '@/design-system/lib/overlay-held-key'

export type CoexistenceTargets = () => Element[]
/** 此刻真的在畫面上的保留節點(使用端給的清單可能含還沒掛上或已卸下的) */
const mountedOf = (keep: CoexistenceTargets): Element[] => keep().filter((el) => el?.isConnected)

/**
 * 「保留這些節點、其餘全部 inert」的唯一實作,**自己記帳**,不跟 Radix 或產品的鎖共用計數。
 *
 * ── 為什麼自己記帳(2026-10-07 根因;閘 scripts/gates/browser/agent-url-registry-demo-invariant.mjs S5 / S7 殘留抑制兩列)──
 * 當時這裡跟 Radix 借同一個 `aria-hidden` 套件:一個節點只有一份「被幾個鎖蓋著」的計數,不分是 `inert`(這裡)還是 `aria-hidden`(Radix 的 modal)。
 * 誰把它減到 0,就只拿掉**它自己**的屬性,所以兩種鎖蓋住同一個節點、又不是後進先出地解開時,先解的那一方永遠留著:
 *   並存的任務對話框 `inert` 了 `<main>`(計數 1)→ 疊上的確認框也蓋到 `<main>`(計數 2)
 *   → 確認刪除,兩個一起卸載,先跑並存對話框的清理(2→1,`inert` **沒拿掉**)→ 再跑確認框的(1→0,拿掉的是 `aria-hidden`)
 *   → `<main>` 永遠 inert,清單連結點不到;順序反過來則是 `aria-hidden` 永遠留著,讀屏讀不到主內容。
 * Radix 後來改用自己包裡的那一份(`@radix-ui/utils/dist/aria-hidden.mjs`),現在碰不到了(2026-12-26 BL-1365 起這裡也不帶那個套件);
 * 再跟別人共用計數,就會再發生。
 *
 * ── 不屬於控件的播報區保留(同族,2026-10-07)──
 * Radix 的 modal 刻意保留頁面上所有 `[aria-live]`(同一檔 `EXCLUDED_SELECTOR`),這裡也要保留:不保留的話,一般 modal 開著時 Toast 照常念得到,
 * **並存**浮層(並存對話框、AI agent 浮層、FileViewer)開著時卻全部靜音(inert = 從無障礙樹拿掉)。
 * 保留的是播報區連同它到 body 的祖先鏈(鏈上其他兄弟照樣 inert)。
 * **但只保留不在任何控件裡的播報區**:`aria-hidden` 只影響讀屏,`inert` 還會擋鍵盤與指標 —— 保留一條祖先鏈就等於把鏈上每個節點
 * 都放出來,鏈上若有可操作的控件(例:可搜尋 Select 的欄位外框,裡面常駐「已移除『X』」播報區),那個被蓋住的控件就變回可聚焦,
 * 違反「被蓋住的宿主不得留下可聚焦控件」(scripts/agent-panel-invariants.mjs B;scripts/gates/browser/agent-url-registry-demo-invariant.mjs S9,2026-10-07 實測抓到)。
 * 控件自己的播報區跟著控件一起被擋是對的:那個控件此刻不能操作,它的播報也沒有對象。
 * 播報區**自己裡面**的互動元素(例:Toast 的「復原」)保持可用,與一般 modal 下 Toast 仍可點的行為相同。
 *
 * ── 這份怎麼記 ──
 * 只數**本實作**自己的鎖(`inertLocks`),只控制 `inert`;Radix 的 `aria-hidden` 鎖由它自己數,兩邊互不相干,
 * 解鎖順序怎麼交錯都各自歸零。同一個節點被多個並存浮層(並存對話框 + AI agent 浮層)同時 inert 時,最後一個解開才拿掉。
 * 第一次上鎖時節點**已經**是 inert(不是本實作設的)→ 記下來,歸零時不拿掉(不碰別人的屬性)。
 * 回傳的解鎖函式**冪等**:呼叫第二次什麼都不做(不會把別的鎖的計數多減一次)。
 */
/** 控件:鍵盤或指標可操作的元素。祖先鏈上有它的播報區屬於那個控件,不單獨保留(見 inertOutside「不屬於控件的播報區保留」)。 */
const CONTROL_SELECTOR = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable=""], [contenteditable="true"], [role="button"], [role="link"], [role="combobox"], [role="textbox"], [role="searchbox"], [role="listbox"], [role="option"], [role="menuitem"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="slider"], [role="spinbutton"], [role="gridcell"], [role="treeitem"]'
function insideControl(el: Element, body: Element): boolean {
  const control = el.parentElement?.closest(CONTROL_SELECTOR)
  return !!control && !control.contains(body)
}
const inertLocks = new WeakMap<Element, number>()
const inertBeforeLock = new WeakSet<Element>()
function inertOutside(targets: Element[]): (() => void) | undefined {
  const body = targets[0]?.ownerDocument.body
  const kept = targets.filter((el) => body?.contains(el))
  // 一個保留節點都沒有時什麼都不做:抑制「除了空集合以外的一切」等於抑制整頁。
  if (!body || !kept.length) return
  // 不屬於控件的播報區保留(見上方說明);在保留節點裡面的也收進來不影響:下面走到保留節點就停
  const keepAll = new Set<Element>([...kept, ...[...body.querySelectorAll('[aria-live]')].filter((el) => !insideControl(el, body))])
  const locked: Element[] = []
  // 保留節點不動;裡面還有保留節點的往下走;其餘整棵 inert
  const walk = (el: Element) => {
    if (keepAll.has(el)) return
    if ([...keepAll].some((kept) => el.contains(kept))) return [...el.children].forEach(walk)
    const count = (inertLocks.get(el) ?? 0) + 1
    inertLocks.set(el, count)
    if (count === 1) {
      if (el.hasAttribute('inert')) inertBeforeLock.add(el)
      else el.setAttribute('inert', '')
    }
    locked.push(el)
  }
  walk(body)
  return unlocker(locked)
}

/** 解鎖寫在外面、只拿著名單:寫在上面那支裡會連保留節點、播報區與它們的整條祖先一起拿著,React 18 要到元件再重畫才放掉解鎖函式,換掉的那一頁收不回記憶體。 */
const unlocker = (locked: Element[]) => () => {
  for (const el of locked.splice(0)) { // 清空 = 再叫一次也只解一次
    const count = (inertLocks.get(el) ?? 1) - 1
    if (count > 0) { inertLocks.set(el, count); continue }
    inertLocks.delete(el)
    if (!inertBeforeLock.delete(el)) el.removeAttribute('inert')
  }
}

/**
 * 保留節點裡的遮罩,它 portal 進宿主的那段也算保留(2026-12-03,BL-218)。
 * `CoexistenceMask` 傳了 `maskContainer` 時分兩段,宿主那段 portal 出去、DOM 上不在舞台那段的祖先鏈裡。保留集合只寫舞台那段
 * (例:AppShell 的 `persistentElements` = 包住 `agent` 槽位的殼,AI agent 浮層的遮罩在裡面)時,宿主那段會被**另一個**並存浮層設成 inert、
 * 點下去也被當成框外:並存 modal 與 AI agent 浮層同時開著,點被代理遮罩蓋住的平台 App Bar → 指標穿過 inert 的遮罩打到 App Bar,
 * 關掉的是對話框、AI agent 留著(實測 0.1.0-beta.159 起就是;與「點遮罩只關 AI agent、modal 留著」相反 —— 2026-09-17 a 案,
 * 同一類 user 2026-09-16:「為何點擊露出的遮罩會關閉agent panel底下的modal??」)。
 * 修在這一層,呼叫端不必知道遮罩分幾段:
 *   - 抑制(`useOverlayCoexistence`)讀保留集合時經過這裡:誰保留舞台那段,就連宿主那段一起保留(不被設成 inert)。
 *   - 框外判定(`createPersistentGuard`)用「邏輯上的傳遞路徑」(`logicalPath`):路徑經過宿主那段時,接上舞台那段的祖先鏈 ——
 *     同 React 事件穿過 portal 照元件樹冒泡。要在**按下當時**接:觸控時框外判定延到 click,那時代理遮罩(兩段)已經卸載、對應表已清掉。
 * 對應表由宿主那段登記(`CoexistenceMaskHostSegment`)。閘:scripts/gates/browser/dialog-coexistence-invariant.mjs AS9(滑鼠與觸控)。
 */
const maskHostSegments = new WeakMap<Element, Element>()
const maskStageOf = new WeakMap<Element, Element>()
/** 傳遞路徑(由目標往外)經過遮罩宿主那段時,接上舞台那段與它的祖先鏈(接在路徑後面;路徑本身不動)。 */
function logicalPath(path: readonly EventTarget[]): Element[] {
  const out = path.filter((t): t is Element => t instanceof Element)
  for (const t of [...out]) for (const el of ancestorsOf(maskStageOf.get(t) ?? null)) if (!out.includes(el)) out.push(el)
  return out
}
function withMaskHostSegments(targets: Element[]): Element[] {
  // 對應表的鍵只有舞台那段,所以節點自己直接查,不是遮罩就查不到
  return targets.flatMap((target) => [target, ...target.querySelectorAll('[data-coexistence-mask]')])
    .flatMap((stage) => [stage, maskHostSegments.get(stage)]).filter((el): el is Element => !!el?.isConnected)
}

/** @internal 此刻就停用保留節點以外的一切,回傳解除(下方 hook 用;AgentPanel 的節點不必等掛上,自己先套一次)。各自記帳,跟別的鎖怎麼交錯都行。 */
export function suppressOutside(keep: CoexistenceTargets): (() => void) | undefined {
  return inertOutside(withMaskHostSegments(mountedOf(keep)))
}

/** 每個開著的並存浮層(鍵 = 保留集合的第一個,它自己的內容)此刻另外保留的節點;按下那一刻抄一份,見 `recordPressPaths` */
const keptNow = new Map<Element | null, Element[]>()

/**
 * @param active   浮層是否開著
 * @param keep     要保留可用的節點(回傳陣列的函式,在 effect 內才呼叫 —— ref 那時才有值)
 */
export function useOverlayCoexistence(active: boolean, keep: CoexistenceTargets | undefined) {
  const applied = React.useRef<{ stay: Element[]; page: Element[]; undo: () => void } | undefined>(undefined)
  /** 產品自己掛的浮層(不經 DS 的傳送門,名單上沒有) */
  const [shown] = React.useState<Element[]>([])
  React.useEffect(() => {
    if (!active || !keep) return
    // **等一個影格再套用**。保留集合通常含「浮層自己的 Content」,而 Content 走 Portal、
    // 又可能被 Radix 的 Presence 包住延後掛載 —— effect 跑的當下它不一定在 DOM 裡。
    // 少了它,`inertOutside` 就會把**浮層自己**一起 inert 掉:實測 Dialog 的
    // `role="dialog"` 節點自己帶上 inert=true,框內按鈕完全 focus 不進去(2026-09-08)。
    // rAF 之後版面已經 commit 完,保留集合才是完整的。
    const apply = () => {
      const kept = mountedOf(keep), last = applied.current
      // 比自己晚打開的每一層照樣留著,不管它掛在哪裡(body、這個對話框的容器、整頁外框):DS 的浮層打開時都登記在同一份名單、照先後排,遮罩與本體都在裡面。
      // 從自己的遮罩算起 —— 自己的遮罩被停用的話,按下去會穿過它打到頁面(`lib/press-run.ts`)。沒登記的(就地畫的 AI 面板)= 此刻開著的都比它早,`>>> 0` 讓找不到變成一層都不算
      const layers = mountedLayers().flatMap((body) => [body.matches(`:is(${MODAL_MASK}, ${COEXIST_MASK}) + *`) ? body.previousElementSibling! : body, body]), later = layers.slice(layers.indexOf(kept[0]?.previousElementSibling as Element) >>> 0)
      // 產品自己掛的浮層不在名單上:第一次套用之後才在 body 出現的,也當成後來疊上來的;別處的看 `shown`,其餘新長出來的(換頁、上面多一條橫幅)是頁面,跟著停用
      const around = [...document.body.children, ...layers, ...shown]
      const page = last?.page ?? around.filter((el) => !later.includes(el)), stay = [...kept, ...around.filter((el) => !page.includes(el))]
      // 先上新的、再解舊的:本來就停用的節點屬性不動,重做一次也不閃
      const undo = suppressOutside(() => stay)
      last?.undo()
      keptNow.set(kept[0], kept.slice(1))
      applied.current = { stay, page, undo: () => { undo?.(); keptNow.delete(kept[0]) } }
    }
    // 開著時頁面換了一塊 → 再套一次;保留節點與疊上來的層裡面怎麼變(打字、捲動)都不管
    const changed = (rows: MutationRecord[]) => rows.filter(({ target, addedNodes }) => {
      if (applied.current?.stay.some((el) => el.contains(target))) return false
      // 沒停用的地方多出一塊不佔版面的(`fixed`、`absolute`)= 產品自己的浮層,照樣能用;佔版面的才是頁面。已經停用的那幾塊裡面長出來的不算(虛擬清單的列也是 `absolute`)
      if (!(target as Element).closest('[inert]')) shown.push(...[...addedNodes as NodeListOf<Element>].filter((el) => el instanceof Element && /^[af]/.test(getComputedStyle(el).position)))
      return true
    }).length
    const watch = new MutationObserver((rows) => { if (changed(rows) && applied.current) apply() })
    watch.observe(document.body, { childList: true, subtree: true })
    const frame = requestAnimationFrame(apply)
    // 保留節點寫成行內函式時,每次重畫都換一個觀察的:還沒處理的先收下,同一下出現的小層才不會漏
    return () => { cancelAnimationFrame(frame); changed(watch.takeRecords()); watch.disconnect() }
  }, [active, keep, shown])
  // 解鎖綁在開著的那一段(浮層關閉 / 卸載),而且只解自己上的鎖 —— 別人的鎖(Radix 的 aria-hidden、
  // 另一個並存浮層的 inert)不受解鎖順序影響(inertOutside 的說明)
  const on = active && !!keep
  React.useEffect(() => () => { applied.current?.undo(); applied.current = undefined; shown.length = 0 }, [on, shown])
}

// 遮罩一定緊排在自己的本體前面(`lib/overlay-portal.tsx` `Layer`),所以選擇器用 `+` 認。並存遮罩的宿主那段不算:它後面接的是別人
const MODAL_MASK = `[${MODAL_MASK_ATTR}]`, COEXIST_MASK = '[data-coexistence-mask]:not([data-coexistence-mask-host])'
const openAfter = (mask: string) => mountedLayers().some((body) => body.matches(`${mask} + [data-state="open"]`))
/** 已經掛上、還開著的裡面:有一般對話框或側板 → 2;只有掛在 `body` 的並存對話框 → 1;都沒有 → 0 */
const below = () => (openAfter(MODAL_MASK) ? 2 : openAfter(`body > ${COEXIST_MASK}`) ? 1 : 0)

/**
 * @internal 並存浮層(Dialog、FileViewer)打開的那一刻,底下已經有別的對話框時怎麼開(`dialog.spec.md`「並存」)。`over` =
 * - `2`(底下有一般對話框或側板)→ 這一次照一般對話框開。常駐區已經被底下那個擋住,沒有東西可以並存;照並存的層級(`z-40`)開,會整個被它(`z-50`)蓋住。
 * - `1`(只有掛在 `body` 的並存對話框)→ 照舊並存,但也掛 `body`、不看 `portalContainer`:那個容器在頁面裡,已經被底下那個蓋住、停用。
 * - `0` / `undefined` → 照自己寫的開(並存 / 一般)。
 * 一次打開只判一次,到收完為止不改判:後來在上面打開的確認框不算;收起動畫播到一半又打開的接著用同一個掛載單位(重判的話,跟它一起再打開的上面那層會被算成在底下);
 * `persistentElements` 中途變成沒傳(AI 面板收掉)當作沒有東西要保留,不換成一般對話框 —— 換了內容整個重掛,打到一半的字不見。
 * 回傳的 `keep` = 這一次照並存開時的保留節點;沒有 = 照一般的開。`open` = 交給 Radix 的開關。同一下把底下那個關掉、換這一個打開的:重畫時它還開著,所以內容掛上之前(還沒畫出來)再看一次,那時它已經在收了,當作沒有。
 * 打開本身不晚一次提交:晚的話,同一下打開、並排寫在後面的確認框會先掛上,反而被這一個蓋住;跟 AI 面板浮層同時打開時,掛上的先後也要照舊。一進頁面就兩層都開著的,底下那個這時還沒掛上 → `look`(給遮罩當 `ref`):自己掛上那一刻(還沒畫出來)再看一次。
 * 那一刻同一下打開的都已經在頁面裡了,要分誰先誰後:只認已經登記的(`mountedLayers`,每一層掛上時照先後登記)。寫在自己裡面、或並排在後面的確認框(打開就問「還原上次的草稿?」)還沒輪到,不算底下。
 */
export function useCoexistOpen(open: boolean, keep: CoexistenceTargets | undefined) {
  // 上一次判的:開著嗎、`over`、掛上之後才改成一般對話框的次數(`turn`:內容反正要重掛,整個掛載單位跟著換、排到最後。
  // 只換內容的話,Radix 記的先後跟畫面相反,看得到的那一層按不到)
  const [[was, over, turn], see] = React.useState<[boolean, undefined | 0 | 1 | 2, number]>([false, undefined, 0])
  // 不直接拿著節點:關掉後元件還掛著,本體與開它的那一塊(整張表)要收得回記憶體
  const body = React.useRef<WeakRef<Element> | null>(null)
  // 本體還掛著 = 收起動畫播到一半又打開:接著用同一個掛載單位,不重判
  const fresh = open && !body.current?.deref()?.isConnected
  const look = React.useCallback((mask: Element | null) => {
    const next = mask?.nextElementSibling
    if (!next || next === body.current?.deref()) return
    body.current = new WeakRef(next)
    const under = mask.hasAttribute(MODAL_MASK_ATTR) ? 0 : below()
    if (under) see(([on, , n]) => [on, under, under > 1 ? n + 1 : n])
  }, [])
  if (open !== was) see([open, fresh ? keep && below() : over, turn])
  // 內容還沒掛上(傳送門晚一輪):同一下被關掉的這時已經在收,再看一次
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在打開的那一次看;`over`、`turn` 放進來,開著的時候會再判一次(2026-12-28)
  useLayoutEffect(() => { if (fresh && over) see([open, below(), turn]) }, [open])
  return { open: was, over, turn, look, keep: over === undefined || over > 1 ? undefined : keep ?? NOTHING }
}
const NOTHING: CoexistenceTargets = () => []

/** 此刻掛著的並存遮罩(舞台那段) */
const stages = new Set<Element>()
/**
 * 並存疊並存時,被蓋住的本體寫上 `data-coexistence-covered`,樣式只認它、把本體整塊變暗(`styles/base.css`)。遮罩掛上、拿掉時各重算一次(還沒畫出來),平常不做事。
 * 上面還有一個 = 同一個容器裡排在後面的,或自己放在頁面裡的容器、另一個掛在 `body`(後開的那個一定也掛 `body`,見 `useCoexistOpen`)。
 */
const markCovered = () => stages.forEach((mask) => {
  const body = mask.nextElementSibling // 遮罩緊排在自己的本體前面;AI 面板浮層的遮罩後面不是對話框(沒有 `data-state`)
  body?.toggleAttribute('data-coexistence-covered', body.matches('[data-state]') && [...stages].some((over) =>
    over.parentNode === mask.parentNode ? mask.compareDocumentPosition(over) & 4 : over.parentNode === document.body))
})

/**
 * 並存遮罩 —— modal 開著時宿主要被遮住(它仍然是 modal),但保留節點不能被遮、也不能被擋住點擊。
 * Radix 在 `modal={false}` 時不渲染 Overlay,所以這裡自己畫一層 `fixed inset-0` 的遮罩,
 * 在每個保留節點的位置**挖洞**(洞 = 元素可視形狀,含圓角;2026-09-09):洞裡沒有遮罩像素、也沒有命中區,
 * 保留節點照常可見可點;洞外(宿主)被遮、點下去是「外部點擊」→ 關閉 modal(v14 條 A 的 modal 語意)。
 * 畫洞用 `mask-image`、命中區用遮罩裡一張不畫像素的 `<svg>`(`data-coexistence-mask-hit`,外框與所有洞的一筆畫 evenodd path),遮罩本身不接指標;
 * 形狀都由 `./overlay-mask-geometry.ts` `maskShape` 算(本檔 `maskStyle` / `maskHitLayer` 照它畫)。**不用 clip-path**(2026-12-09,BL-215):
 * 下游 owner 的 Chrome 156 在並存定位框(`z-40` + `translateZ(0)`)裡把每一種 clip-path 挖洞都畫錯(入口鈕變暗),mask-image 挖洞畫對。
 * 不用 z-index 把保留節點抬上來:保留節點常是 `display:contents` 的殼或 flex 子節點,改它們的定位會破版。
 * 洞的位置跟著 ResizeObserver / 視窗 resize / 捲動更新。
 *
 * ── `maskContainer`:宿主比所在容器(舞台)大時分兩段(2026-11-29,BL-080;`../components/Dialog/dialog.spec.md`「並存」)──
 * 本節點照舊畫在所在容器 —— Dialog / FileViewer 把它放在跟本體同一個容器,所以它跟本體在同一個疊放脈絡、在本體之下;
 * 舞台以外的宿主由另一段(`CoexistenceMaskHostSegment`)portal 進 `maskContainer` 蓋,讓出本節點的盒子。
 * 為什麼不是一張:一個節點只活在一個疊放脈絡裡。0.1.0-beta.154 把一張遮罩傳到宿主:宿主與本體之間只要有一層帶 transform 的容器
 * (AppShell 的 Menu 浮層容器 —— 平台 App Bar 在 AppShell 左側時就是),遮罩 `z-30` 在宿主那一層跟**整個容器**比、疊到本體上(下游 workspace 實測)。
 * 省略 = 只有本節點(預設路徑一個位元不變);`null` = document.body。其餘屬性兩段都帶(例:FileViewer 的 `data-theme`)。
 * 層級:預設 `z-30`(全 DS 層級表第 3 列「並存遮罩」);呼叫端在 `className` 傳別的 z 值時兩段一起換(AI agent 浮層的遮罩,層級表「AI agent 浮層遮罩」那一列)。
 * 並存疊並存時,下面那個本體(`z-40`)在這張遮罩上面、蓋不到,由它自己整塊變暗(`styles/base.css`「並存對話框、檢視器疊著時」)。
 */
// forwardRef(2026-09-16):AI agent 浮層要把自家遮罩放進保留集合(讓它接住指標、不被設 inert),需要拿到節點;React 18 的函式元件不會把 ref 當 prop 傳。
export const CoexistenceMask = /* @__PURE__ */ React.forwardRef<HTMLDivElement, { keep: CoexistenceTargets; maskContainer?: HTMLElement | null } & React.HTMLAttributes<HTMLDivElement>>(
function CoexistenceMask({ keep, maskContainer, className, ...rest }, forwardedRef) {
  const selfRef = React.useRef<HTMLDivElement | null>(null)
  const composedRef = useComposedRefs<HTMLDivElement>(selfRef, forwardedRef)
  const shape = useMaskShape(selfRef, keep)[0]?.shape
  useLayoutEffect(() => {
    const mask = selfRef.current!
    stages.add(mask)
    markCovered()
    return () => {
      // 收起動畫還在播時遮罩已經拿掉:自己不再算被蓋住,底下那個也馬上亮回來
      mask.nextElementSibling?.removeAttribute('data-coexistence-covered')
      stages.delete(mask)
      markCovered()
    }
  }, [])
  // 本檔是 .ts(不是 .tsx),用 createElement 而不是 JSX
  const stage = React.createElement('div', {
    ref: composedRef,
    'aria-hidden': true,
    'data-coexistence-mask': '',
    className: cn('fixed inset-0 z-30 bg-overlay', className),
    style: maskStyle(shape),
    ...rest,
  }, maskHitLayer(shape))
  if (maskContainer === undefined || typeof document === 'undefined') return stage
  return React.createElement(React.Fragment, null, stage,
    createPortal(React.createElement(CoexistenceMaskHostSegment, { keep, stageRef: selfRef, className, attrs: rest }), maskContainer ?? document.body))
})
CoexistenceMask.displayName = 'CoexistenceMask'

/** 對齊裝置像素:兩段的接縫(本節點的盒子邊、宿主那段讓出的邊)落在同一條裝置像素線上,不疊暗、不漏一條亮線。 */
function snapToDevicePixel(v: number): number {
  const dpr = window.devicePixelRatio || 1
  return Math.round(v * dpr) / dpr
}

/**
 * 宿主那段(`CoexistenceMask` 傳了 `maskContainer` 時):portal 進宿主、蓋「宿主扣掉舞台那段的盒子」。
 * 外層 = 整個宿主的盒子(`fixed inset-0`,不畫、不接指標,只當座標原點與事件的承接者);讓出舞台用**盒子幾何**:
 * 舞台盒子以外最多四條矩形(上 / 下 / 左 / 右,`./overlay-mask-geometry.ts` `yieldStrips`),每一條自己畫遮罩、自己替常駐節點挖洞(同舞台那段:mask-image + 命中層)。
 * 2026-12-03 前(BL-215)外層用 `clip-path: path(evenodd, 外框 + 舞台盒子)` 讓出、內層再挖洞:那條「外框 + 共用三邊的矩形洞、兩段都只有直線」
 * 的 path 在下游 owner 的 Chrome 156 畫不對,宿主那段整張蓋上來(對話框、AI agent、App Bar 一起被蓋);縮寬(盒子)在同一台畫對。
 * 整條都被常駐節點蓋住的那一條不畫(例:並排的 AI agent 欄 = 舞台右邊那一條)。
 * 外層帶 `data-coexistence-mask`(別的遮罩算洞時跳過它、閘認得它)與 `data-coexistence-mask-host`(閘分辨兩段);每一條帶 `data-coexistence-mask-strip`。
 * 讓出的範圍在 layout effect 算(畫出來之前),跟著兩段的大小、常駐節點、視窗 resize、捲動、過渡 / 動畫結束更新。
 */
function CoexistenceMaskHostSegment({ keep, stageRef, className, attrs }: {
  keep: CoexistenceTargets
  stageRef: React.MutableRefObject<HTMLDivElement | null>
  className?: string
  attrs: React.HTMLAttributes<HTMLDivElement>
}) {
  const outerRef = React.useRef<HTMLDivElement | null>(null)
  const strips = useMaskShape(outerRef, keep, stageRef).filter((s) => s.shape.kind !== 'covered')
  // 登記「舞台那段 ↔ 宿主那段」:保留節點裡的遮罩,它的宿主那段也算保留(`withMaskHostSegments` / `logicalPath`)。layout effect 在
  // useOverlayCoexistence 的套用(effect 之後再等一個影格)之前跑完,所以同一次 commit 掛上的兩個並存浮層也認得到。
  useLayoutEffect(() => {
    const stage = stageRef.current, host = outerRef.current
    if (!stage || !host) return
    // 不必清:兩份都是 WeakMap,讀的地方只認還在頁面上的
    maskHostSegments.set(stage, host)
    maskStageOf.set(host, stage)
  })
  // 呼叫端的其他屬性先放、這一段自己的定位後放(不被呼叫端的 style 蓋掉)
  return React.createElement('div', {
    ...attrs,
    ref: outerRef,
    'aria-hidden': true,
    'data-coexistence-mask': '',
    'data-coexistence-mask-host': '',
    // 層級預設 z-30、呼叫端的 z 值蓋過它(AI agent 浮層遮罩,兩段同一層);定位放在呼叫端 className 之後(2026-12-01,BL-100):
    // 這一段的盒子必須 = 整個宿主(讓出範圍以自己的盒子算)。AI agent 浮層的遮罩傳 `absolute`(舞台那段以 AppShell 根節點定位),
    // 不得連帶把宿主那段也改成 absolute;動畫等其他 class 照帶。外層不接指標:讓出的那一塊(舞台)點得到底下;每一條自己接。
    className: cn('z-30', className, 'pointer-events-none fixed inset-0'),
  }, ...strips.map((s) => React.createElement('div', {
    key: `${s.x1},${s.y1}`,
    'data-coexistence-mask-strip': '',
    className: 'pointer-events-auto absolute bg-overlay',
    style: { left: s.x1, top: s.y1, width: s.x2 - s.x1, height: s.y2 - s.y1, ...maskStyle(s.shape) },
  }, maskHitLayer(s.shape))))
}

/**
 * 一段遮罩照 `maskShape` 的結果畫:有洞 = `mask-*` 挖洞、本身不接指標(命中交給 `maskHitLayer`);整塊被蓋住 = 不畫也不接指標;沒有洞 = 不改。
 * 不用 clip-path(檔頭 `CoexistenceMask` 說明;閘 `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS8)。
 */
function maskStyle(shape?: MaskShape): React.CSSProperties | undefined {
  return shape?.kind === 'covered' ? { visibility: 'hidden' } : shape?.kind === 'holes' ? { ...shape.paint, pointerEvents: 'none' } : undefined
}

/**
 * 命中層:一張蓋滿遮罩盒子、不畫任何像素的 `<svg>`,只有 path 的填色範圍(外框扣掉所有洞,evenodd)接指標 ——
 * 點在洞外 = 點在這段遮罩上(事件冒泡到遮罩元素,AI agent 浮層遮罩的 onClick 照收);點在洞裡穿過遮罩落到常駐節點。
 * CSS mask 不裁命中區,所以命中不能交給 mask;形狀與 2026-12-03 起的 clip-path 相同(`maskShape` 的 `hitPath`)。
 */
function maskHitLayer(shape?: MaskShape): React.ReactElement | null {
  if (shape?.kind !== 'holes') return null
  return React.createElement('svg', {
    'data-coexistence-mask-hit': '',
    className: 'pointer-events-none absolute inset-0 size-full overflow-visible',
  }, React.createElement('path', { d: shape.hitPath, fill: 'none', fillRule: 'evenodd', pointerEvents: 'fill' }))
}

/** 宿主那段的一條:盒子(相對宿主那段外層)+ 它自己的挖洞形狀。 */
type MaskPiece = MaskRect & { shape: MaskShape }

/**
 * 遮罩的形狀(`CoexistenceMask` 兩段共用一支,形狀只從 `./overlay-mask-geometry.ts` `maskShape` 算):
 * - 沒傳 `stageRef`(舞台那段):只有一片 = 外框為 `selfRef` 自己的盒子、洞 = `keep()` 每個節點底下點得到或畫得出來的盒子(含圓角);
 *   某個直角洞蓋住整個盒子時 = `covered`(一個遮罩像素都沒有)。
 * - 傳了 `stageRef`(宿主那段):`selfRef`(宿主那段外層)的盒子扣掉舞台盒子,每一條一片,各自帶自己的洞;整條被蓋住的由宿主那段略過不畫。
 * 跟著版面、捲動、保留節點的內容與動畫更新;在 layout effect 算(畫出來之前就有洞、有讓出,不閃一幀整張)。
 * 2026-12-03 前(BL-215)是 `useKeepHolesClipPath`(外框一段、每個洞各一段)+ 宿主那段另一支讓出 effect,合成這一支;2026-12-09 起洞改用 mask-image 畫。
 */
function useMaskShape(selfRef: React.MutableRefObject<HTMLDivElement | null>, keep: CoexistenceTargets, stageRef?: React.MutableRefObject<HTMLDivElement | null>): MaskPiece[] {
  const [state, setState] = React.useState<MaskPiece[]>([])
  useLayoutEffect(() => {
    let frame = 0
    let lastKey = ''
    const compute = () => {
      frame = 0
      const self = selfRef.current
      if (!self) return
      const stage = stageRef?.current
      if (stageRef && !stage) return
      // 遮罩可能被傳送進帶 transform 的畫布(fixed 以畫布為準),所以洞的座標一律相對遮罩自己的盒子算
      const base = self.getBoundingClientRect()
      // 洞 = 常駐節點底下**點得到或畫得出來**的盒子。兩種節點沒有資格自己當洞、要往下找子節點:
      //   - `display:contents` 的殼沒有自己的盒子(rect 全 0);
      //   - `pointer-events:none` 的定位圖層(rect 是全舞台、卻既不吃指標也不畫東西)。
      //     根因錨(2026-09-09 user:「到底為何關閉agent之後,原本dialog該有的遮罩就消失了？？？」):
      //     agent 關閉後,常駐殼裡換成入口鈕的 Dock,它外層是一個與舞台等大的
      //     `pointer-events-none absolute inset-0 overflow-clip` 裁切圖層(agent-panel-fab.tsx);
      //     舊判準「有盒子就是洞」把整層當成洞,evenodd 之下洞 = 外框 → 遮罩整張被挖空。
      //   例外:`<svg>` / `<img>` / `<canvas>` / `<video>` 這類自己會畫的元素即使 pointer-events:none
      //   也算(入口鈕的招喚光圈就是 pointer-events-none 的 svg,洞要把它露出來)。
      // 洞 = 元素的**可視形狀**,不是外接矩形(2026-09-09 user:「圖一為何dialog遮罩不能在視覺上沒有沿著fab的形狀？而是在視覺上切出一個正方形放fab?」):
      // 圓形入口鈕原本挖 40×40 的方洞,四個角露出沒被遮的底色 = 那個「白方塊」。四個角各讀實際 border-radius(px / %;
      // `rounded-full` 的 9999px 由 overlay-mask-geometry.ts `clampHole` 夾到邊長一半),用弧線畫子路徑;直角元素路徑與舊版相同。
      type Hole = { r: DOMRect; radii: [number, number, number, number] }
      const radiusPx = (value: string, w: number) => {
        const n = parseFloat(value) || 0 // 「a / b」橢圓角只取水平值(DS 沒有橢圓角)
        return value.split(' ')[0].endsWith('%') ? (n / 100) * w : n
      }
      const boxes = (el: Element): Hole[] => {
        // 遮罩不是洞(2026-09-16):另一層的並存遮罩(AI agent 浮層自家的遮罩住在常駐殼裡、與面板同級)雖然有盒子、
        // 也接住指標(它要把點擊擋在自己身上,不讓點擊穿到底下的 modal / 宿主),但它是「遮住」不是「保留」——
        // 把它當洞會讓本遮罩整張被挖空;它自己算洞時更不能把自己挖掉。
        if (el.hasAttribute('data-coexistence-mask')) return []
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        // 沒有大小,或不接指標、自己又不畫東西 → 往裡面找
        if (r.width <= 0 || r.height <= 0 || (cs.pointerEvents === 'none' && !el.matches('svg, img, canvas, video'))) return [...el.children].flatMap(boxes)
        const radii = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]
          .map((v) => radiusPx(v, r.width)) as [number, number, number, number]
        return [{ r, radii }]
      }
      const holesData = mountedOf(keep).flatMap(boxes)
      // 洞換成某個盒子的座標(左上 = (ox, oy));形狀(畫法、命中區、夾進外框、圓角收斂)交給 overlay-mask-geometry.ts
      const holesAt = (ox: number, oy: number): MaskHole[] => holesData.map(({ r, radii }) => ({ x1: r.left - ox, y1: r.top - oy, x2: r.right - ox, y2: r.bottom - oy, radii }))
      // 宿主那段讓出舞台的盒子;舞台那段沒有要讓的,整塊一片。讓出的邊對齊裝置像素:接縫(舞台那段的盒子邊、這一條的邊)落在同一條裝置像素線上,不疊暗、不漏一條亮線
      const r = stage?.getBoundingClientRect()
      const bx = snapToDevicePixel(base.left), by = snapToDevicePixel(base.top)
      const next: MaskPiece[] = yieldStrips(base.width, base.height, r && { x1: snapToDevicePixel(r.left) - bx, y1: snapToDevicePixel(r.top) - by, x2: snapToDevicePixel(r.right) - bx, y2: snapToDevicePixel(r.bottom) - by })
        .map((s) => ({ ...s, shape: maskShape(s.x2 - s.x1, s.y2 - s.y1, holesAt(base.left + s.x1, base.top + s.y1)) }))
      // 形狀沒變就不重畫:宿主那段也在別的遮罩的保留集合裡(AI agent 浮層),它的樣式變動會叫醒觀察者;同形狀不 setState,不會互相叫醒
      const key = JSON.stringify(next)
      if (key !== lastKey) { lastKey = key; setState(next) }
      // 保留元素正在動畫 / 過渡(入口鈕拖放後 250ms 飛回家、貼邊形態過渡)時,洞要每幀跟著算到動畫結束;
      // 否則洞停在算的那一刻的位置(2026-09-09 user:「當我把 fab推到邊緣去變成小fab之後又再拖回原本的地方,會在遮罩上挖出另一個圓形的洞？」:
      // 實測洞心停在飛行途中 1364,766、鈕心已到 1387,847)。ResizeObserver / MutationObserver 都看不到位置過渡。
      const animating = mountedOf(keep).some((el) => el.getAnimations?.({ subtree: true }).some((a) => a.playState === 'running' && a.timeline === document.timeline)) // 捲動帶的動畫(DataTable 的捲軸)不會結束,不等
      if (animating) frame = requestAnimationFrame(compute)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(compute) }
    compute()
    // 平常排到下一格算;藏起來再出現的那一次當場算完,第一格就有遮罩。已經排著的那一格先取消:留著的話多一條,保留元素在動時每切一次就多重算一輪
    const self = selfRef.current! // 兩段都一定畫出自己的盒子
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(whenLaidOut(self, schedule, () => { cancelAnimationFrame(frame); flushSync(compute) })) : null
    // 形狀上面已經算好,下一格才開始看:多半是在尺寸通知裡掛上的(整塊藏起來再出現),宿主那段比面板淺,當場看的話這一輪送不出去,
    // 瀏覽器會往頁面丟「ResizeObserver loop」錯誤,產品的錯誤監看會收到(同 DataTable/lib/row-height-watch.ts)
    const watching = requestAnimationFrame(() => {
      for (const el of [...keep(), self, stageRef?.current]) if (el) ro?.observe(el)
    })
    // 常駐殼的**內容**換掉時(面板 → 入口鈕、入口鈕 → 面板)洞也要重算:殼本身是 display:contents,
    // ResizeObserver 觀察不到它;子樹增減走 MutationObserver。
    const mo = new MutationObserver(schedule)
    for (const el of keep()) if (el) mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] })
    // 過渡 / 動畫結束再算最後一次(playState 掃描與結束事件互為保險)
    const off = new AbortController()
    for (const type of ['resize', 'scroll', 'transitionend', 'transitioncancel', 'animationend']) window.addEventListener(type, schedule, { capture: true, signal: off.signal })
    return () => {
      off.abort()
      cancelAnimationFrame(frame)
      cancelAnimationFrame(watching)
      ro?.disconnect()
      mo.disconnect()
    }
  }, [keep, selfRef, stageRef])
  return state
}

/** 按下當時的傳遞路徑(並存守衛「按下當時」那一段的依據,見下方 createPersistentGuard);鍵是事件本身,事件被回收就跟著消失。 */
const pressPaths = new WeakMap<Event, { path: readonly Element[]; kept: typeof keptNow }>()
// 全頁一支、不拆:每次 pointerdown 在 window 捕獲階段(最早,任何 handler 卸載節點之前)記下這次的傳遞路徑。
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (event) => { pressPaths.set(event, { path: logicalPath(event.composedPath()), kept: new Map(keptNow) }) }, true)

/** 由自己往外的祖先鏈(含自己) */
function ancestorsOf(el: Element | null): Element[] {
  const chain: Element[] = []
  for (let cur = el; cur; cur = cur.parentElement) chain.push(cur)
  return chain
}

/** 祖先鏈上,保留區自己開出來的那個浮層(createPersistentGuard 第 2 條的三道認法;`confirmed` 記著認過的);沒有 → null */
function createKeptOverlayFinder() {
  const confirmed = new Set<string>()
  return function find(chain: readonly Element[], kept: readonly Element[], seen = new Set<Element>()): Element | null {
    for (const cur of chain) {
      // 反向關係:Radix menu content 無條件寫 `aria-labelledby` = 觸發器 id(關閉中也還在),被指向者在保留區就算(Codex R21 對照)
      const inKept = (el: Element | null) => kept.some((k) => k.contains(el))
      const id = attrValue(cur.id)
      const opener = id ? document.querySelector(`[aria-controls="${id}"], [aria-owns="${id}"]`) : null
      if (cur.getAttribute('aria-labelledby')?.split(/\s+/).some((ref) => inKept(document.getElementById(ref)))
        // 浮層裡再開的浮層(篩選面板裡的下拉)也算:開它的那一層是保留區開的
        || (opener ? inKept(opener) || (!seen.has(opener) && find(ancestorsOf(opener), kept, seen.add(opener))) : confirmed.has(cur.id))) {
        if (id) confirmed.add(cur.id)
        return cur
      }
    }
    return null
  }
}

/**
 * @internal 只給 Dialog 用。
 *
 * 並存捲動鎖准捲的那一塊(shard):目標所在的保留節點,或保留區自己開出來的浮層(下拉清單;它 portal 到 body、開關不定)。
 * 每次滾輪 / 觸控先在 window 捕獲階段當場認(浮層同並存守衛第 2 條),鎖在 document 冒泡階段讀 `current` 時就是它 ——
 * 不先存名單:入口鈕換成面板這種同一次更新就換掉的節點,存下來的是舊的,新的那塊會捲不動。
 */
export function useKeptOverlayShard(active: boolean, keep: CoexistenceTargets | undefined): React.MutableRefObject<Element | null> {
  const shard = React.useRef<Element | null>(null)
  React.useEffect(() => {
    if (!active || !keep) return
    const findKeptOverlay = createKeptOverlayFinder()
    const recognize = (event: Event) => {
      const chain = event.composedPath().filter((t): t is Element => t instanceof Element)
      const given = mountedOf(keep)
      const kept = findKeptOverlay(chain, given)
      // 鎖只在「滾到的地方 → shard」之間找捲得動的那一層;先認到的可能是捲動盒裡面的 listbox(搜尋框的 aria-controls 指著它),所以給浮層最外面的定位殼
      shard.current = given.find((el) => chain.includes(el)) ?? kept?.closest('[data-radix-popper-content-wrapper]') ?? kept
    }
    const off = new AbortController()
    for (const type of ['wheel', 'touchmove']) window.addEventListener(type, recognize, { capture: true, passive: true, signal: off.signal })
    return () => {
      off.abort()
      shard.current = null
    }
  }, [active, keep])
  return shard
}

/**
 * 並存守衛 —— 判定一個「框外事件」(Radix `onPointerDownOutside` / `onFocusOutside` / `onInteractOutside`)的目標
 * 其實屬於保留區,不該關閉並存浮層。四種情況不算點外面(Dialog 與 FileViewer 共用這一份,不得各自再寫一套):
 *   (1) 目標在保留節點子樹裡;
 *   (2) 目標在保留區**自己開出來的浮層**裡 —— 入口鈕的右鍵選單、面板裡的 Select / Popover 都 portal 到 body,
 *       不在保留區子樹;用觸發器的 `aria-controls` / `aria-owns` 找回開它的元素(Radix menu / popover / select 都會寫),
 *       觸發器在保留區 → 這個浮層算保留區(2026-09-09 user:「為何在遮罩上的fab不管大小被右鍵點擊都無法正常反應？？？」)。
 *       **關閉中也算**:Radix 只在開著時寫 `aria-controls`;滑鼠點選單項 → 選單進入關閉態、屬性已拿掉、
 *       Radix 把焦點還給選單容器 → 那一次 focus-outside 認不出來,並存框當場關掉(2026-09-10 user:
 *       「點擊展開後的選單選項…會直接關閉當前開啟的 dialog」;鍵盤 Enter 不會,因為指標不在選單上、沒有那次還焦點)。
 *       所以三道認法:觸發器的 `aria-controls` / `aria-owns`(開著時)→ 浮層自己的 `aria-labelledby` 指回觸發器(Radix menu
 *       關閉中仍在)→ 認過一次的浮層 id 記憶(其他浮層的關閉階段)。屬性還在時以屬性為準(觸發器已不在保留區 → 不算)。
 *   (3) 目標在疊在上面的另一個 dialog 裡(沒有 URL 的確認框;v14 第 9 題「取消後兩邊恢復」)—— 裝著本浮層的外層 dialog 不算(它是宿主);
 *   (4) 本浮層自己已經被疊在上面的那一層停用 —— 這一下是上面那一層的「點外面」。
 *
 * ── 前三條都以「按下當時」的目標判斷(2026-11-28 下游回報;閘 scripts/gates/browser/agent-url-registry-demo-invariant.mjs S16)──
 * 不變式:**按下當時在保留區裡的目標不算框外**。Radix 對觸控(`pointerType === 'touch'`)把框外判定延到 click 才發
 * (`@radix-ui/react-dismissable-layer` `usePointerDownOutside`:touch 分支把 handleAndDispatchPointerDownOutsideEvent 掛到 document 的 click),
 * 而 click 的 React handler 先跑(入口鈕 → 面板開、代理遮罩 → 面板收),React 在根節點 listener 之後的 microtask 提交、document listener 之前
 * 被點的節點就已卸載 —— 事後再用 `contains` 問「它在不在保留節點裡」,脫離的節點永遠不在,對話框被關掉。滑鼠左鍵也一樣延到 click(`@radix-ui/react-dialog` 1.3.6 `DialogContentImpl` 傳 `deferPointerDownOutside`)。
 * 保留節點**本身**被換掉(入口鈕 → 面板,外面沒有固定的殼)時,連保留清單都已經是新的 → 清單也在按下那一刻抄一份。
 * 修在這一層(不是延後卸載入口鈕、不是在範例加豁免):pointerdown 在 window 捕獲階段記下傳遞路徑(`composedPath()`,dispatch 結束後會變空陣列,
 * 所以要當場記),守衛拿到的是 Radix 給的原始 pointerdown 事件,用那份路徑當祖先鏈判三條;焦點事件沒有按下,照此刻的祖先鏈判。
 * @param keep     保留節點(同 useOverlayCoexistence 的 keep)
 * @param getSelf  並存浮層自己的內容節點(第 3 條要排除自己)
 * @returns 判定函式:傳 Radix 框外事件的 `detail.originalEvent`(事件本身,不是 target);也接受節點(沒有按下路徑,照此刻判)
 */
export function createPersistentGuard(keep: CoexistenceTargets, getSelf: () => Element | null) {
  const findKeptOverlay = createKeptOverlayFinder()
  return (input: Event | EventTarget | null): boolean => {
    const event = input instanceof Event ? input : null
    const node = event ? event.target : input
    if (!(node instanceof Node)) return false
    const self = getSelf()
    // 祖先鏈:按下當時的傳遞路徑(由目標往外,同 parentElement 鏈的順序);沒有記錄(焦點事件、傳節點)= 此刻的祖先鏈。
    // 兩者都是邏輯路徑:經過遮罩宿主那段時接上舞台那段的祖先鏈(`logicalPath`,BL-218)
    const pressed = event ? pressPaths.get(event) : undefined
    const chain: readonly Element[] = pressed?.path ?? logicalPath(ancestorsOf(node instanceof Element ? node : node.parentElement))
    // 保留節點**本身**在這一下被換掉(入口鈕 → 面板)時,此刻的清單已經是新的那個,所以連按下當時抄的那份一起認
    const kept = mountedOf(keep).concat(pressed?.kept.get(self) ?? [])
    // (1) 保留節點在祖先鏈上 = 目標(按下當時)在保留節點子樹裡
    if (kept.some((el) => chain.includes(el))) return true
    // 打開本浮層的那一顆在保留區裡時,本浮層自己也是「保留區開出來的」→ 在它裡面的不算,不然裡面按 `Esc` 關不掉
    if (!chain.includes(self!) && findKeptOverlay(chain, kept)) return true
    // (3)「疊在上面的」另一個 dialog —— 裝著本浮層的外層 dialog 不算(2026-11-03):`portalContainer` 指到另一個 dialog 裡面的容器時,
    // 外層 dialog 是本浮層的宿主,不是疊在上面的確認框;修前「自己以外的任何一個 dialog」連宿主也算,點宿主空白不關(與 SelectMenu
    // 「任何一個 popper 殼」同一個形狀;閘 scripts/gates/browser/overlay-nested-dismiss-invariant.mjs C 列)
    // 「最近的 dialog 祖先」從同一條祖先鏈找(= closest,但按下時已卸載的目標用按下當時的鏈)
    const other = chain.find((el) => el.getAttribute('role') === 'dialog')
    // (4) 自己已經被疊在上面的那一層停用(本檔 `inertOutside`)→ 這一下是上面那一層的「點外面」。寫在本浮層 JSX 裡的那一層 Radix 照元件樹就認得,分開寫的認不出來,兩層會一起關
    if (self?.closest('[inert]')) return true
    return !!other && other !== self && !(self && other.contains(self))
  }
}
