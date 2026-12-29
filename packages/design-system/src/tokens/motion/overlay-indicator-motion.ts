/**
 * 打開浮層的觸發點箭頭(規則見 `overlay-motion.ts` 檔頭與 motion.spec.md)。獨立一檔:字串是組出來的,跟浮層的動畫放在同一檔時,
 * 打包工具不敢丟 —— 每顆 Button 都帶提示,就都多帶這兩串用不到的。元件直接從這裡拿,不繞 `overlay-motion.ts`。
 */
// 時長與 overlayMotion 同一個 token;曲線與 EASING 同一組 token(打開 = 進場減速、收起 = 出場加速)。
// 過渡只宣告在 motion-safe 底下(同「何時播」):要求減少動態時箭頭直接換角度,不轉。
const OVERLAY_INDICATOR = 'motion-safe:transition-transform [--tw-duration:var(--motion-duration-overlay)]'
const OVERLAY_INDICATOR_OPEN = `${OVERLAY_INDICATOR} [--tw-ease:var(--motion-easing-enter)]`
const OVERLAY_INDICATOR_CLOSED = `${OVERLAY_INDICATOR} [--tw-ease:var(--motion-easing-exit)]`

/**
 * 打開浮層的觸發點箭頭(Select / Combobox / AgentPanel 歷史 …)— 與浮層同一個時長(150ms)與曲線。
 * `open` 傳觸發點自己的開關狀態;旋轉角度由消費端寫(例:`cn(overlayIndicatorMotion(open), open && 'rotate-180')`)。
 * CSS 過渡用的是「變化之後」那一組曲線,所以打開那一轉吃進場曲線、收起那一轉吃出場曲線,與浮層本體相同。
 */
export const overlayIndicatorMotion = (open: boolean) => (open ? OVERLAY_INDICATOR_OPEN : OVERLAY_INDICATOR_CLOSED)
