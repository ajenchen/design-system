import { useLatest, useLayoutEffect } from '@/design-system/hooks/effects'
import * as React from 'react'
import { flushSync } from 'react-dom'

// ── useTruncated — 單行文字截斷偵測引擎(SSOT)─────────────────────────────────
// 收斂 Breadcrumb TruncatedLabel / DataTable TruncateCell(兩處 module-level shared ResizeObserver 引擎
// **逐字重複**,僅變數名不同)+ Tag(原 per-instance `new ResizeObserver`)三處的截斷偵測 + isTruncated
// 狀態機為唯一 owner(M17 SSOT);Tag 亦收斂進共用 shared RO,行為等價。
//
// 世界級對照(M8):MUI/MUI-X 官方無第一方 primitive,社群共識 = 「hook 量測 scrollWidth>clientWidth
//   + ref + 以 Tooltip `open` prop 條件控制」(issue #37211);此 hook 即該低階量測層,
//   上層 `<TruncatedText>`(patterns/element-anatomy)對應 Ant `Typography.Text ellipsis` 高階元件。
//
// 三處變異點皆以 options 注入,**行為零漂移**:
//   - Breadcrumb / DataTable:預設 scrollWidth>clientWidth,一樣時比小數。
//   - Tag:直接比字真的排出來的寬(textOverflows)+ useLayoutEffect(避免 paint flash)+ deps=[children]
//     → 全走 options。
//
// **看的就是量的那一格**(2026-12-26):外層的寬由容器決定時,多了圖示或移除鈕只有放字的那一格變窄、外層不變,只看外層會停在舊的答案。
//   自己畫的字 → `ref` 掛在放字的那一格(提示的觸發點在外層也一樣,例 Tag);字由別人畫在裡面 → `watch: watchTruncateInside`(例 InlineEdit 的 renderRead)。

type RoCallback = () => void

let sharedRO: ResizeObserver | null = null
const sharedROCallbacks = new WeakMap<Element, RoCallback>()
// 寫在函式外面:寫在 `observeShared` 裡面的話,它跟清理那一支共用同一份區域變數,會一直拿著第一個 `el` —— 頁面上第一張表關掉後整棵都收不回來
const tellShared = (entries: ResizeObserverEntry[]) => entries.forEach((e) => sharedROCallbacks.get(e.target)?.())

/** @internal 一格只記一個人:同一個元素不能有兩處同時看 */
// 全 DS 共用單一 ResizeObserver,dispatch 到 per-element callback(2026-04-22 DataTable D3 perf audit
// 成果:10 col × 100 row = 1 RO 而非 1000)。element 卸載時 cleanup,singleton RO 本身不 disconnect。
export function observeShared(el: Element, cb: RoCallback): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {} // 產品的單元測試沒有它:那裡沒有版面,不會被截
  const obs = (sharedRO ??= new ResizeObserver(tellShared))
  sharedROCallbacks.set(el, cb)
  obs.observe(el)
  return () => {
    sharedROCallbacks.delete(el)
    obs.unobserve(el)
  }
}

/** 放字的每一格:`el` 裡面的 `.truncate`,`el` 自己就是的也算 */
const truncateIn = (el: HTMLElement) => [el, ...el.querySelectorAll<HTMLElement>('.truncate')].filter((part) => part.matches('.truncate'))

/**
 * @internal `watch` 的另一種看法:看 `el` 裡面每一個 `.truncate`,節點增減或換了字(換值、控件自己重畫)就重看一次。
 * 給字由別人畫、掛不到它身上的地方用;自己畫的字把 `ref` 掛在放字的那一格就好。
 * 不走上面共用的那一支:裡面的標籤自己也在看同一格,共用名單一格只記一個人;用的地方一欄一個(InlineEdit),不是一格一個。
 */
export function watchTruncateInside(el: HTMLElement, onChange: () => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {}
  const sizes = new ResizeObserver(onChange)
  const collect = () => {
    sizes.disconnect()
    const parts = truncateIn(el)
    // 有得看的,觀察者下一幀會自己叫一次 onChange;一個都沒有才當場叫(不讀版面)
    parts.forEach((part) => sizes.observe(part))
    if (!parts.length) onChange()
  }
  const nodes = new MutationObserver(collect)
  nodes.observe(el, { childList: true, characterData: true, subtree: true })
  collect()
  return () => {
    nodes.disconnect()
    sizes.disconnect()
  }
}

export interface UseTruncatedOptions {
  /**
   * 偵測策略:回傳 `true` = 截斷、`false` = 未截斷、`undefined` = 本次無法量測(保留前一狀態)。
   * 預設 = `el.scrollWidth > el.clientWidth`,兩個一樣時再比小數(`textOverflows`;觀察元素自身)。元素要有自己的寬(區塊、行內方塊或 flex 子項):
   * 純行內元素這兩個值恆為 0、ResizeObserver 也不通知,永遠判成沒截斷(BL-816)。
   * Tag 直接傳 `textOverflows`。
   */
  measure?: (observedEl: HTMLElement) => boolean | undefined
  /** @internal 看哪裡的寬:回傳停止。預設 = `ref` 那一格自己;字由別人畫在裡面時傳 `watchTruncateInside`。call-site 固定值,訂閱當下讀一次。 */
  watch?: (el: HTMLElement, onChange: () => void) => () => void
  /**
   * deps 變更時 cleanup + 重新量測 / 重新訂閱(Tag 傳 `[children]`)。預設 `[]`(mount-once)。
   * 元素裡的字換了、放字的那一格換成另一個,都不必傳:hook 自己認得並重量。
   */
  deps?: React.DependencyList
  /**
   * 是否在首次 paint 後以 `requestAnimationFrame` + `setTimeout(100)` 再量一次,捕獲首幀 layout
   * 未完成 / 字型 async load 的假陰性(Breadcrumb 已採此 robust 版)。預設 `true`。
   */
  recheckAfterPaint?: boolean
  /** `'layoutEffect'` = `useLayoutEffect`(量測在 paint 前,避免 flash;Tag 與 TruncatedText 用)/ `'effect'` = `useEffect`。預設 `'effect'`。 */
  timing?: 'effect' | 'layoutEffect'
  /**
   * `false` = 先不量、不訂閱,`isTruncated` 維持 `false`;轉成 `true` 的那一次提交才開始(`TruncatedText` 等指標在那段字上動了才開)。預設 `true`。
   * 一次掛上一整批文字格(表格篩選、排序、捲動)時,沒有人滑過的字不必各量三次、也不必為了提示再重畫一輪。
   */
  enabled?: boolean
}

let textRange: Range | undefined
/**
 * @internal 字真的排出來的寬(小數)有沒有超過放它的那一格 = 畫面上有沒有「…」。
 * `scrollWidth` / `clientWidth` 都取整數,差不到 1px 時看不出來;畫布量字在瀏覽器縮放 90% / 110% 時會差到 0.14px 以上、字越長差越多。
 * 在畫面尺寸上比、內距照同一個比例換算:對話框放大動畫中、頁面縮放時,字與格一起變大變小,答案不變。
 * 0.04 = 量出來的誤差上限(頁面縮放時左右內距各進位 1/64px = 0.0313)再加一點;沒縮放時誤差是 0。
 */
export function textOverflows(el: HTMLElement): boolean {
  const cs = getComputedStyle(el)
  const inset = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth)
  const outer = parseFloat(cs.width) + (cs.boxSizing === 'border-box' ? 0 : inset)
  textRange ??= document.createRange()
  textRange.selectNodeContents(el)
  const text = textRange.getBoundingClientRect?.().width
  const box = el.getBoundingClientRect().width
  textRange.setStart(document, 0) // 不抓著量過的那一格:它卸載後才放得掉
  textRange.collapse(true)
  // 外層從 scale(0) 開始放大時掛上的:畫面尺寸是 0,比不出來,放完也不會再量 → 先用整數比
  if (!box) return el.scrollWidth > el.clientWidth
  return text + (inset * box) / outer > box + 0.04
}

/** @internal 這一格的字有沒有被截(預設判法)。兩個整數一樣時才細看小數,而且只看單純的字:裡面還有別的元素(例:給讀屏的字),排到哪不等於有沒有被截 */
export const isCut = (el: HTMLElement): boolean =>
  el.scrollWidth > el.clientWidth || (el.childElementCount === 0 && el.scrollWidth === el.clientWidth && el.clientWidth > 0 && textOverflows(el))

/**
 * 偵測 ref 所指元素的文字是否被截斷,回傳 `{ ref, isTruncated }`。
 * `isTruncated` 用來驅動 Tooltip「僅截斷時顯示」(對齊 `tooltip.principles.stories.tsx`「只有名稱顯示不全時才補全文」)。
 */
export function useTruncated<E extends HTMLElement = HTMLElement>(
  options: UseTruncatedOptions = {},
): { ref: React.MutableRefObject<E | null>; isTruncated: boolean } {
  const { measure = isCut, watch = observeShared, deps = [], recheckAfterPaint = true, timing = 'effect', enabled = true } = options
  // MutableRefObject(consumer 可經 callback ref 寫入 .current 以與 forwardedRef 合併,如 Tag)。
  const ref = React.useRef<E | null>(null)
  const [isTruncated, setIsTruncated] = React.useState(false)

  // measure 每 render 可能是新 closure(consumer inline);收進 ref 讓 effect 不因它重訂閱,
  // 但 RO 回呼仍讀到最新版。
  const measureRef = useLatest(measure)
  /** 上次提交時的文字;null = 剛(重新)訂閱,那一輪自己會量 */
  const textRef = React.useRef<string | null>(null)
  const remeasureRef = React.useRef<(() => void) | null>(null)
  /** 現在看著的那一格,與怎麼停 */
  const onRef = React.useRef<{ el: E; stop: () => void } | null>(null)

  // timing 為 call-site 固定字面值(某 consumer 永遠同一值)→ 每個 component instance 每 render
  // 呼叫同一個 effect hook,符合 rules-of-hooks。
  const useIsoEffect = timing === 'layoutEffect' ? useLayoutEffect : React.useEffect

  const stop = () => { onRef.current?.stop(); onRef.current = null }
  const start = () => {
    stop()
    const el = ref.current
    if (!el || !enabled) return
    const check = () => {
      const r = measureRef.current(el)
      if (r !== undefined) setIsTruncated(r)
    }
    // 'effect'(預設)不在掛載當下同步量:浮層開啟時這個 effect 跟在點擊那一輪的提交後面同步跑,夾在 Radix 兩批
    // 整頁失效(捲動鎖寫 body、外層 pointer-events)中間讀 scrollWidth = 把一次整頁樣式重算拆成兩次
    // (2000 列背景頁開 Dialog,點擊處理中位數 117ms → 63ms;governance/planning/2026-12-13-bl481-dialog-open-close-performance.md H1)。
    // 首次量測交給共用 ResizeObserver 的首次回呼(observe 之後、下一幀版面算完才送)與下方 paint 後的 rAF;
    // isTruncated 只決定 Tooltip 給不給,晚一幀看不出來(Tooltip 本來就要停留才開)。'layoutEffect'(Tag、TruncatedText)要在 paint 前定案,照舊同步量。
    if (timing === 'layoutEffect') check()
    textRef.current = null
    let textRaf = 0
    remeasureRef.current = () => {
      if (timing === 'layoutEffect') check()
      else if (!textRaf) textRaf = requestAnimationFrame(() => { textRaf = 0; check() })
    }
    let raf = 0
    let t: ReturnType<typeof setTimeout> | undefined
    if (recheckAfterPaint) {
      raf = requestAnimationFrame(check)
      t = setTimeout(check, 100)
    }
    const cleanup = watch(el, check)
    onRef.current = { el, stop: () => {
      remeasureRef.current = null
      // 沒排過的是 0 / undefined,取消它們不做事
      cancelAnimationFrame(textRaf)
      cancelAnimationFrame(raf)
      clearTimeout(t)
      cleanup()
    } }
  }
  useIsoEffect(() => {
    start()
    return stop
    // deps 由 consumer 決定(預設 [] = 只訂閱一次;Tag / Calendar / Select 等傳文字來源);measure 走 ref 不需進 deps;
    // watch / recheckAfterPaint / timing 是 call-site 固定字面值,只在訂閱當下讀一次。exhaustive-deps 只認 useEffect /
    // useLayoutEffect 等已知名字(config 未設 additionalHooks),不檢查 `useIsoEffect` 別名 → 這裡不掛 eslint-disable。
  }, [enabled, ...deps])

  // 換字要重量:ResizeObserver 只看外框,字換了、外框沒變時不會通知。刻意不給依賴(children 是 ReactNode 時身分每次都變,
  // 放進 deps 會每次重畫都重訂閱),改成每次提交比一次 textContent —— 讀字不觸發版面計算;字真的換了才量,而且排到下一幀,
  // 同一批換字的儲存格先讀完再一起更新,只算一次版面。DOM 節點不換。
  useIsoEffect(() => {
    const el = ref.current
    if (!enabled) return
    // 放字的那一格換了一個(停用、唯讀、檢視變成可編輯時整段重畫):改看新的。不看的話一直停在舊的,滑過再也不出全文(BL-1450)
    if (el !== (onRef.current?.el ?? null)) start()
    if (!el) return // 那一格暫時不在(就地編輯進了編輯):留著上次的答案,回來那一刻焦點就停上去,等重量完就來不及出
    const text = el.textContent
    if (textRef.current !== null && textRef.current !== text) remeasureRef.current?.()
    textRef.current = text
  })

  return { ref, isTruncated }
}

const clippedInside = (el: HTMLElement) => truncateIn(el).some(isCut)

/** @internal 被截斷的那幾段字(一層包一層的只算裡面那層);沒有 = null。`TruncatedText` 另給了全文就用那一份 */
export function clippedTextInside(el: HTMLElement | null): string | null {
  const cut = el ? truncateIn(el).filter(isCut) : []
  return cut.filter((a) => !cut.some((b) => a !== b && a.contains(b))).map((a) => a.dataset.fullText ?? a.textContent ?? '').join(' ') || null
}

/**
 * @internal 觸發點是整個欄位、裡面的字由別人畫(人員的頭像 + 名字、日期區間的兩段字)時:第一次滑進來、鍵盤停上來的當下量好,之後一直看著(BL-1336、BL-1432、BL-1433)。
 * 沒人碰過的不量。`byOther` = 現在要不要看;不看的時候別把 `focusProps` 掛上去:掛了,第一次碰到時整個欄位會多重畫一次,連打開的清單也重畫。
 * `ref` 掛在放值的那一格,`focusProps` 掛在欄位上。在捕獲階段量,Radix 的 onFocus、onPointerMove 才看得到(同 TruncatedText 的 onFocusCapture)。
 */
export function useFieldFocusTruncated<E extends HTMLElement>(byOther: boolean, deps: React.DependencyList) {
  const [touched, setTouched] = React.useState(false)
  const { ref, isTruncated } = useTruncated<E>({ enabled: touched && byOther, timing: 'layoutEffect', measure: clippedInside, watch: watchTruncateInside, deps })
  const focusProps = {
    onFocusCapture: () => setTouched(true),
    onPointerMoveCapture: touched ? undefined : () => { if (ref.current && clippedInside(ref.current)) flushSync(() => setTouched(true)) },
  }
  return { ref, focusProps, isTruncated: touched && isTruncated }
}
