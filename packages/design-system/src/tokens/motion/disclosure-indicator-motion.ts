/**
 * 原地展開的時長、曲線與旋轉箭頭。說明、消費者、決定依據都在 `disclosure-motion.ts` 檔頭;要高度動畫的元件從那支一起匯入。
 * 自己一支檔:只有箭頭、沒有高度動畫的元件(DataTable、Sidebar)直接從這裡匯入,不用帶內容那一長串。
 */
/**
 * 內容與箭頭共用的時長與曲線(唯一住所)。`--tw-duration` / `--tw-ease` 由 Tailwind 註冊為 inherits:false(建置出的 CSS 有
 * `@property --tw-duration{…inherits:false}`),寫在內容容器上不會漏到裡面的子元素。
 * @internal 只給 `disclosure-motion.ts` 用
 */
export const DISCLOSURE_TIMING = '[--tw-duration:var(--motion-duration-disclosure)] [--tw-ease:var(--motion-easing-standard)]'

/**
 * 原地展開的旋轉箭頭(掛在**會轉的那個圖示本身**)— 與內容同一個時長(200ms)與曲線(--motion-easing-standard)。
 * 過渡只宣告在 motion-safe 底下:要求減少動態時箭頭直接換角度,不轉(與內容不播高度動畫一致)。
 * 用法:`cn(disclosureIndicatorMotion, isExpanded && 'rotate-90')`、`cn(disclosureIndicatorMotion, '[[data-state=open]>&]:rotate-180')`
 * (角度看自己那顆觸發鈕的狀態:直接父層 `>&` 或命名 group;不寫 `[[data-state=open]_&]` —— 任一層祖先打開都會轉)。
 */
export const disclosureIndicatorMotion = `motion-safe:transition-transform ${DISCLOSURE_TIMING}`
