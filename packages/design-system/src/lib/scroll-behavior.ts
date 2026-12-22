/**
 * @internal 程式捲動用的 `behavior`:平常平順地捲;系統設了「減少動態」就直接到位(tokens/motion/motion.spec.md:減少動態下位移不播)。
 * 每次捲動時才讀,使用者中途改系統設定也跟得上。
 */
export function smoothUnlessReduced(): ScrollBehavior {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}
