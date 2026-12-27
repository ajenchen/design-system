/**
 * Overlay 進出場動畫 — 共用 何時播 / 時長 / 曲線 / 收尾 / reduced-motion SSOT(2026-07-11;2026-10-07 收進「何時播」與「收尾」)。
 *
 * 消費 `motion.css` 的 `--motion-*` 動畫 token,經 tw-animate-css 的 `--tw-duration` / `--tw-ease`
 * 變數綁定 → 7 浮層時長/曲線/無障礙守衛單一 SSOT,改 token 一處傳播全部(M17)。
 *
 * 幾何(fade / zoom / slide 距離方向)per-prototype 各自帶:
 *   - 輕量浮層(Tooltip/Popover/HoverCard/DropdownMenu):fade + 縮到 95% + slide-side-2(8px),四支共用 `lib/anchored-geometry.ts`
 *   - 模態面板置中(Dialog/FileViewer):fade + 縮到 95%,**不位移**(2026-09-09 修:shadcn v3 的 slide-center 在 Tailwind v4 下與置中
 *     translate 相加,變成從左上角飛入;canonical 見 dialog.spec.md「動畫」)
 *   - 邊緣抽屜(Sheet):slide-edge(100%),正當地無 zoom;Sheet 的遮罩與 Dialog / FileViewer 的遮罩同樣吃 surfaceMotion
 * 本 module 統一「何時播 + 時長 + 曲線 + 收尾 + reduced-motion」,不管幾何原型(對齊世界級 tier 分層)。
 * 消費端**只寫幾何**(`data-[state=closed]:fade-out-0` 這類設定 `--tw-enter-*` / `--tw-exit-*` 變數的 class),
 * 不得自己寫 `data-[state=…]:animate-*` —— 閘 `scripts/tools/motion-ssot-invariant.mjs`。
 *
 * **播哪一個 keyframe(2026-12-13,BL-481)**:`animate-overlay-enter` / 「animate-overlay-exit」(motion.css),不是 tw-animate-css 的
 * 進場(in)/ 出場(out)那兩個。外掛那份 keyframe 帶 `filter: blur(…)`,Chromium 因此不把動畫交給合成器;DS 這份逐字相同、只少 filter,
 * 時長 / 曲線 / 幾何變數照讀同一組 `--tw-*`,畫面不變。外掛那份不動(消費端的模糊進場還靠它)。規則:motion.spec.md「進出場只動不透明度與位移」。
 *
 * Easing:進場減速(--motion-easing-enter)/ 出場加速(--motion-easing-exit),由 data-state gate。
 *
 * **「打開」的判準 = 不是 closed(`not-data-[state=closed]`,2026-10-13,待辦總帳 T10)**:Radix 浮層關閉時一律是 `closed`,
 * 打開時卻不一定叫 `open` —— Tooltip 是 `delayed-open`(停留等待後打開)/ `instant-open`(焦點、或剛關掉另一個 Tooltip
 * 隨即移到下一個)(@radix-ui/react-tooltip dist/index.mjs:103-104),其餘(Popover / HoverCard / DropdownMenu / Dialog /
 * Sheet / FileViewer)是 `open`。原本寫 `data-[state=open]`,Tooltip 兩種打開都對不上,進場動畫從來沒播過。
 * 改成「不是 closed」一個判準涵蓋全部打開狀態,權重與原本相同(屬性選擇器一級)。消費端的**進場幾何**(fade-in / 「zoom-in」 /
 * slide-in-from)也用同一個判準(`not-data-[state=closed]:fade-in-0`)—— 否則動畫播了、起點變數沒設,看起來還是不動;
 * 閘 `scripts/tools/motion-ssot-invariant.mjs` M1c 擋 `data-[state=open]:` 開頭的進場幾何。
 * 世界級:shadcn Tooltip 進場無條件宣告(`「animate-in」 … fade-in-0 「zoom-in-95」`,只有收起看 `data-[state=closed]`),
 * 每次打開都播 —— <https://github.com/shadcn-ui/ui/blob/c257f688cf4de7ec10cc1be84cad29cd4631182c/apps/v4/registry/new-york-v4/ui/tooltip.tsx#L44>(2026-10-13 開檔核對;2026-11-21 釘 SHA 時重核:className 那一行在 L44,原連結的行號 L29-L33 對不到)。
 *
 * **打開浮層的觸發點箭頭(2026-10-13,motion.spec.md「開合動畫」同族另見 (3),AI 建議「乙」、user 2026-10-07 採納,原話見 motion.spec.md)**:Select / Combobox / AgentPanel
 * 歷史等觸發點上的展開箭頭,跟它打開的浮層同一個時長(`--motion-duration-overlay`)與同一組曲線 —— 打開那一轉走進場曲線、
 * 收起那一轉走出場曲線,與浮層本體一起開始、一起停(`overlayIndicatorMotion(open)`)。旋轉角度(rotate-180)是幾何,消費端寫。
 *
 * **何時播(2026-10-07,待辦總帳 T7)**:動畫本身只宣告在 `motion-safe:` 底下(= 使用者沒有要求減少動態)。
 * 原本是「動畫無條件宣告 + `motion-reduce:animate-none` 守衛」,守衛的權重 (0,1,0) 永遠輸給
 * 「open 時才進場」那條 class 的 (0,2,0)(屬性選擇器多一級),不論先後 —— 減少動態設定對全部浮層從來沒有生效過
 * (修前實測:Dialog / Sheet / FileViewer / Popover / HoverCard / DropdownMenu / Tooltip 在 reduce 下照播)。
 * 改成動畫只在 motion-safe 下存在,就沒有權重輸贏可比;reduce 下 Radix Presence 讀到 animation-name: none,當下卸載。
 *
 * **收尾(2026-10-07,待辦總帳 T6)**:關閉狀態保持收起動畫的最後一格(`closed-end-state.ts`),不靠 Radix Presence 的執行期補丁。
 *
 */
import { holdClosedEndState } from './closed-end-state'

// enter=decelerate / exit=accelerate(對齊 Material standard-decelerate/accelerate 曲線);「打開」= 不是 closed(見檔頭)
const EASING =
  'not-data-[state=closed]:[--tw-ease:var(--motion-easing-enter)] data-[state=closed]:[--tw-ease:var(--motion-easing-exit)]'
// 何時播:只在沒有要求減少動態時宣告進出場動畫(見檔頭「何時播」);打開的判準同上
// 播的是 DS 自己那份只動 opacity / transform 的 keyframe(見檔頭「播哪一個 keyframe」)
const ENTER_EXIT = 'motion-safe:not-data-[state=closed]:animate-overlay-enter motion-safe:data-[state=closed]:animate-overlay-exit'

// 被藏起來過(`data-entered`,見檔尾)就不再播進場
const ENTER_ONCE = 'motion-safe:data-entered:not-data-[state=closed]:animate-none'

/** 輕量浮層(Tooltip / Popover / HoverCard / DropdownMenu)— 150ms */
export const overlayMotion = `[--tw-duration:var(--motion-duration-overlay)] ${EASING} ${ENTER_EXIT} ${holdClosedEndState} ${ENTER_ONCE}`

/** 模態面板(Dialog / Sheet / FileViewer,含各自的遮罩)— 250ms(面積大位移遠,慢一階) */
export const surfaceMotion = `[--tw-duration:var(--motion-duration-surface)] ${EASING} ${ENTER_EXIT} ${holdClosedEndState} ${ENTER_ONCE}`

// ── 開著的模態面板換寬(2026-11-29,0.1.0-beta.155;BL-071,user 選甲,原話見 motion.spec.md「在畫面上變化」)──────────
// 不是開合動畫(不看 data-state):對話框開著時 `width` 換檔,外框在 250ms 內從舊寬滑到新寬,中心不動(置中靠 translate -50%,
// 寬度每一格變、位移跟著變),左右同時長 / 收。時長與開合同一顆(--motion-duration-surface,同一個面板、面積大);曲線是
// 「開始與結束都在畫面上」的 --motion-easing-standard(兩頭緩),不是進場 / 出場那兩顆。
// 寫成一條 transition 簡寫、不用 Tailwind 的 「transition-[…]」 / ease-*:那兩個工具類讀寫 --tw-duration / --tw-ease,
// 而 surfaceMotion 正用這兩個變數驅動進出場動畫(打開 = 進場曲線),共用就會讓換寬吃到進場曲線、或把進場曲線改掉。
// 只動 max-width:對話框外框 `w-full` + `max-width: min(檔位寬, 所在區塊寬 − 兩側留白)`(dialog.tsx),寬度實際由 max-width 決定;
// 計算值保留百分比(視窗縮放不改計算值),所以只有換檔會過渡、拉視窗不會。
// 打開那一下不過渡:CSS 過渡只在「已經畫過的元素」的計算值改變時開始,內容第一次掛上沒有前一個值(閘量 W3)。
// 只宣告在 motion-safe 底下(同「何時播」):要求減少動態時直接換寬。高度不動畫(motion.spec.md「在畫面上變化」)。
// 閘:scripts/tools/open-close-motion-invariant.mjs W1 / W2 / W3(瀏覽器量計算後的過渡、減少動態、打開那一下)。
/** 開著的模態面板換寬(Dialog)— 250ms、兩頭緩;只在沒有要求減少動態時 */
export const surfaceResizeMotion = 'motion-safe:[transition:max-width_var(--motion-duration-surface)_var(--motion-easing-standard)]'

// 打開浮層的觸發點箭頭(見檔頭)
export { overlayIndicatorMotion } from './overlay-indicator-motion'

// 進場只播一次(motion.spec.md):浮層開著時整塊藏起來(display:none)再切回來,瀏覽器會把 CSS 動畫從頭播一次(https://drafts.csswg.org/css-animations-1/)
// → 藏起來那一刻在元素上記一筆 `data-entered`,記著就不再播;開始收起時拿掉,再打開照樣進場。整頁聽一次,七種浮層與遮罩都不必自己接。
// 看的是「看不看得到」,不看尺寸:用 ResizeObserver 看著開著的浮層,浮層自己跟著變高變矮時,瀏覽器那一輪送不完,會往頁面丟「ResizeObserver loop」錯誤(BL-1406)。
// 藏的當下整個在畫面外的不通知,那時重播也看不到。
if (typeof document !== 'undefined' && typeof IntersectionObserver !== 'undefined') {
  const hidden = new IntersectionObserver((entries) => {
    for (const { target, boundingClientRect: { width, height } } of entries) if (!width && !height) {
      target.toggleAttribute('data-entered', true)
      hidden.unobserve(target)
    }
  })
  document.addEventListener('animationstart', ({ animationName, target }) => {
    if (animationName === 'overlay-enter') hidden.observe(target as Element)
    if (animationName === 'overlay-exit') (target as Element).removeAttribute('data-entered')
  }, true)
}
