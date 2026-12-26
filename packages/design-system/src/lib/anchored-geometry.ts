/**
 * @internal — 貼在錨點旁的四種輕量浮層(Tooltip / Popover / HoverCard / DropdownMenu)進出場的幾何:淡入 + 縮到 95% + 朝觸發點方向滑 8px
 * (motion.spec.md「進出場動畫 token」幾何表「輕量浮層」列)。何時播、時長、曲線、收尾住 `tokens/motion/overlay-motion.ts`,這裡只有起點與終點。
 * 2026-12-26(BL-1365)前四支各抄一份同樣的字;數值沒有變。
 */

/** @internal 淡入 + 縮放。蓋在錨點上的 Popover 只用這一段(從自己的中心展開,沒有「從哪一側滑進來」)。 */
export const anchoredFadeZoom =
  'data-[state=closed]:fade-out-0 not-data-[state=closed]:fade-in-0 data-[state=closed]:zoom-out-95 not-data-[state=closed]:zoom-in-95'

/** @internal 朝觸發點方向滑 8px。 */
export const anchoredSlide =
  'data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2'
