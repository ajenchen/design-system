/**
 * Motion — hover 開 / 關延遲三檔的**唯一住處**(2026-11-15 起)。
 *
 * Radix primitive props(`delayDuration` / `openDelay` / `closeDelay`)期望 number ms,
 * 不認 CSS var —— Tooltip / HoverCard / Avatar / OverflowIndicator 一直讀這三個常數。
 * 2026-11-15 前 motion.css 另有一份 `--motion-delay-*` CSS 鏡像,執行期沒有任何 CSS 讀者、產品也不讀,
 * 已退場(稽核 P09;tokens/orphan-tokens.spec.md 原 §8「JS literal mirror」保留理由同日撤掉),
 * scripts/gates/static/audit-motion-delay-invariants.mjs 的「CSS 對 JS」那一半跟著拿掉。改值只改這裡。
 * (進出場動畫 token 為純 CSS 驅動,由 tw-animate-css 消費,不需 JS 鏡像。)
 *
 * SSOT:本檔(值)+ `motion.spec.md`「三層 tier 系統」(各檔用途與為什麼)。
 */

/** 純文字提示(Tooltip)— passive hint。2026-05-20 200→500ms 對齊 Material 3 / Apple HIG(shadcn 預設 0ms、Radix 700ms,見 motion.spec.md「世界級對照」) */
export const MOTION_DELAY_PLAIN_MS = 500

/** 內容預覽(HoverCard / ProfileCard)— rich preview。2026-05-20 300→700ms 避免列表掃視誤觸發 fetch */
export const MOTION_DELAY_RICH_MS = 700

/** 滑過才開的浮層與名片的關閉延遲 — accidental-hover 容錯(哪些元件用見 motion.spec.md) */
export const MOTION_DELAY_CLOSE_MS = 200

/**
 * 純文字提示的掃描窗口(Tooltip `skipDelayDuration`)— 離開一個提示後這段時間內滑到下一個,不再等 `MOTION_DELAY_PLAIN_MS` 直接出
 * (tooltip.spec.md「出現時機」第 2、3 點)。值 300 = Radix Tooltip 預設(`@radix-ui/react-tooltip` `TooltipProvider` 的
 * `skipDelayDuration = 300`),2026-12-01 前 DS 不帶、全靠它;改由這裡給,畫面與行為不變(BL-148)。
 */
export const MOTION_DELAY_SKIP_MS = 300
