#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「由 Radix `data-state`(open / closed)驅動的開合動畫,只有三份 SSOT 可以宣告」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「**何時播 —— 只在 `motion-safe:` 底下宣告動畫**」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「**怎麼收尾 —— 關閉後的樣子由 CSS 保持**」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「**減少動態時,浮層收起後多留看不見的一格才卸載**(`overlay-exit-hold`,BL-1473)」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「只宣告在 `motion-safe:` 時,要求減少動態的人根本沒有這個動畫,開與關照常完成。」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#展開箭頭跟它打開的東西同步 「**規則**:會跟著開合狀態旋轉的箭頭,旋轉的**時長與曲線**跟它打開的那個東西相同,兩者一起開始、一起停。」
 * @implements packages/design-system/src/tokens/motion/motion.spec.md#在畫面上變化:側欄收合 「**規則**:在畫面上開始、也在畫面上結束的尺寸變化,一律吃上一段那一顆兩頭緩曲線 `--motion-easing-standard`(開始慢、中間快、結束慢),時長照各自原本的值不變;只宣告在 `motion-safe:` 底下」
 * @gate-contract
 *   保證: 全 DS 的開合動畫(data-state 驅動的浮層進出場與原地展開收合)只由 tokens/motion 底下的 SSOT 宣告,而且
 *         (M1)任何會提高權重的變體(data-[state=…]、group-*、aria-*、hover、[&…] 等)上的 animate-* 都包在 motion-safe: 底下
 *             —— 減少動態不再靠 `motion-reduce:animate-none` 去跟它比權重(待辦總帳 T7);data-state 開合動畫只准住在 SSOT;
 *         (M2)SSOT 裡宣告了關閉動畫的常數,一定帶「關閉狀態保持最後一格」(holdClosedEndState,待辦總帳 T6);
 *         (M3)DS 自己的 CSS 不重宣告 tw-animate-css 已有的同名 keyframe / animate-* 工具類(兩份宣告各寫各的值,待辦總帳 T8),
 *             沒有例外 —— 同名覆寫外掛的 enter / exit 會改到消費端自己寫的 `animate-in blur-in`(2026-12-13 規格核對抓到 343c3763 那版);
 *         (M2b)浮層的 SSOT 常數在減少動態時多留一格才拿掉,那一格從頭到尾看不見(BL-1473);
 *         (M3b)DS 播的進出場動畫只動 opacity / transform(keyframes 有 filter,Chromium 不把動畫交給合成器,compositeFailed 4096;BL-481):
 *             motion.css 有自己那份 overlay-enter / overlay-exit,與外掛的 enter / exit 逐字相同、只少 filter(外掛改了其他值就比對不等 → 紅);
 *             它們的工具類(@utility animate-overlay-enter / -exit 的 animation)與外掛 --animate-in / -out 逐字相同、只換 keyframe 名;對外彙總檔有匯入 motion.css;
 *             DS 原始碼(story 除外)與 SSOT 不再用外掛的 animate-in / animate-out(那份帶 filter);
 *         (M4)每個 SSOT 常數的時長綁 motion.css 的 `--motion-duration-*` token,不吃外掛預設;
 *         (M5)規格裡「`--motion-duration-X` N ms」這種寫法的 N 必須等於 motion.css 的值(規格與 token 不得各寫各的);
 *         (M1c)「打開」的判準只有一個 = 不是 closed:`data-[state=open]:` 開頭的進場動畫 / 進場幾何(animate-in、fade-in、zoom-in、
 *             slide-in-from、spin-in、blur-in)一律紅 —— Radix Tooltip 打開是 delayed-open / instant-open,那樣寫對它永遠不成立(待辦總帳 T10);
 *         (M6)跟著開合狀態旋轉的箭頭,時長與曲線跟它打開的東西是同一份(motion.spec.md「展開箭頭跟它打開的東西同步」,AI 建議「乙」、user 2026-10-07 採納,原話見 motion.spec.md):
 *             M6a 會轉的那個元素的 class 消費 disclosureIndicatorMotion / overlayIndicatorMotion;M6b 同一處不得再寫字面的
 *             transition / duration / ease(會蓋掉 SSOT);M6c 旋轉寫在會轉的元素本身,不從父層用 `[&…>svg]:rotate-*` 去轉別人
 *             (過渡跟旋轉分住兩個元素,閘就看不到它們是不是同一份),而且角度看自己那顆觸發鈕的狀態 —— 不用「任一層祖先」
 *             (`[[data-state=open]_&]`、`in-*`、不具名 `group-*`;Sidebar 群組箭頭原本這樣寫,住進 SheetContent 就被轉成朝上);M6d SSOT 裡箭頭常數的時長 / 曲線與內容常數逐項相等
 *             (原地展開:disclosureIndicatorMotion ≡ disclosureMotion;浮層:overlayIndicatorMotion 打開 / 收起 ≡ overlayMotion 進場 / 出場);
 *             M6e 每處箭頭用的是 motion.spec.md 該段消費者表替它登記的那一組(表上每列一組常數 + 各消費者的 `檔案#頂層宣告名`;
 *             以「檔案 + 箭頭所在的頂層宣告(元件 / 函式)」對應 —— 2026-10-20 前用 `file:line`、同一檔取最近一行不比距離,8 筆登記 7 筆過期
 *             照樣綠(獨立驗證 OV-05,M37:用「這個檔有箭頭」代替「登記的那一行是箭頭」))—— 用了另一組、沒登記(新箭頭或宣告改名)、
 *             登記的宣告裡沒有箭頭(登記過期)、用行號登記,都紅
 *         (M7)在畫面上變化(開始與結束都在畫面上的尺寸變化)一律兩頭緩曲線 --motion-easing-standard、只在 motion-safe: 底下過渡(motion.spec.md「在畫面上變化」,
 *             BL-071 / BL-083):原地展開 SSOT 的內容與箭頭曲線;DS 原始碼(story 除外)每一種會過渡寬 / 高 / 內距的寫法(`transition-[…]`、
 *             `[transition:…]`、`transition-all`、`[transition-property:…]`、inline style、DS CSS;BL-164 前只認前兩種)同一行吃這顆曲線、
 *             過渡寫在 motion-safe: 底下;規格「不在此段」的三處(AgentPanel 入口鈕、進度條填色、開關的圓)登記在 EXEMPT 附理由與逐字依據句,
 *             一筆只涵蓋一處、登記了卻找不到 = 過期、依據句不在規格裡了,都紅
 *         (M8)元件庫整包在「有 IntersectionObserver 與 ResizeObserver、沒有 document」的環境(伺服器端、補了這兩個的 node 測試)載入不丟錯 ——
 *             載入時就碰 document(例:在最外層掛監聽)的都會被抓到(BL-1406)
 *   紅: --selftest 對 M1–M6 各注入一個舊形狀(TreeView 修前那串 `data-[state=closed]:animate-collapsible-up … motion-reduce:animate-none`、
 *       少了 holdClosedEndState 的 SSOT 常數、舊 base.css 的 `@utility animate-collapsible-up { … 150ms … }`、motion.css 覆寫 enter 卻改了起點透明度與 343c3763 那版「外掛那份去掉 filter」的同名覆寫(M3)、0.1.0-beta.162 的 motion.css(沒有自己那份)、自己那份帶 filter、時長變數與外掛不同、SSOT 常數播外掛的 animate-in、AgentPanel 修前的 `animate-in fade-in-0`(M3b)、不綁時長的 SSOT 常數、
 *       規格寫錯的毫秒數、Tooltip 修前的 `data-[state=open]:fade-in-0`、1ef86547 的三種箭頭寫法(TreeView `transition-transform duration-150`、
 *       Select 裸 `transition-transform`、Accordion 父層 `[&[data-state=open]>svg]:rotate-180`)、時長 150ms 的箭頭常數、
 *       側欄群組形狀的箭頭登記在原地展開那一列卻吃 `overlayIndicatorMotion(true)`、未登記的新箭頭、登記了卻沒有箭頭的宣告、用行號登記的一筆、
 *       宣告改名後還用舊名登記;M7:BL-083 修前的側欄寬度 `transition-[width] duration-200 ease-linear motion-reduce:duration-0` 與輪播指示點
 *       `transition-[width] motion-reduce:duration-0`,原地展開 ease-out 的箭頭常數;BL-164 加:進度條形狀的 `transition-all`、
 *       `[transition:all_…]`、`[transition-property:max-height] … ease-out`、inline style transition、CSS transition、同檔第二處吃同一筆例外、
 *       依據句不在規格裡的例外;M8:載入時就掛監聽、沒先看有沒有 document),每條各自必須紅在注入的那一筆;
 *       少一條沒紅 → exit 1。`--root=<修前的樹>` 直接跑:M1 / M2 / M3 / M4 紅(待辦總帳 T6–T8);`--root=<1ef86547>`:M1c / M6a / M6b / M6c / M6d / M6e 紅
 *   綠: 沒弄壞時必須綠;每一條都要先證明有東西可驗(掃到的檔案數、SSOT 常數數、外掛動畫名數、規格裡的 token 引用數、旋轉箭頭數都 > 0),
 *       掃到 0 = 儀器失效(exit 2),不是通過
 *
 * owner:`packages/design-system/src/tokens/motion/motion.spec.md`「開合動畫:何時播、怎麼收尾」;
 * 決定來源:`governance/planning/2026-09-25-interaction-and-hover-remediation.md` T6 / T7 / T8。
 * 瀏覽器那一半(真的量收起後有沒有長回來、減少動態下有沒有播):`scripts/tools/open-close-motion-invariant.mjs`。
 *
 * Run: `node scripts/tools/motion-ssot-invariant.mjs [--selftest] [--root=<repo 根>]`
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname, resolve, relative } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { splitVariants } from '../lib/class-token.mjs'
import { bundleDsHarness, InstrumentError, mutantFor, replaceOnce } from '../lib/ds-source-harness.mjs'
import { maskComments } from '../lib/source-comments.mjs'

const SELF_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const ROOT = resolve(SELF_ROOT, arg('root', '.'))
const SELFTEST = process.argv.includes('--selftest')
const DS = join(ROOT, 'packages/design-system/src')
const MOTION_DIR = join(DS, 'tokens/motion')
const TW_ANIMATE = [join(ROOT, 'node_modules/tw-animate-css/dist/tw-animate.css'), join(SELF_ROOT, 'node_modules/tw-animate-css/dist/tw-animate.css')].find(existsSync)

const SKIP_DIRS = new Set(['node_modules', 'dist', 'storybook-static', '.git'])
const walk = (dir, re, out = []) => {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) walk(p, re, out) }
    else if (re.test(entry.name)) out.push(p)
  }
  return out
}
const rel = (p) => relative(ROOT, p)
const instrument = []
const results = []
const ck = (id, ok, msg, detail = []) => { results.push({ id, ok, msg, detail }) }

// keyframe / --animate-* 讀取工具(M3 / M3b 判定與 selftest 注入共用;說明見下方「M3 / M3b 共用」)
const keyframesBody = (text, name) => {
  const m = new RegExp(String.raw`@keyframes\s+${name}\s*\{`).exec(text)
  if (!m) return null
  let depth = 0
  for (let i = m.index + m[0].length - 1; i < text.length; i++) {
    if (text[i] === '{') depth++
    else if (text[i] === '}' && --depth === 0) return text.slice(m.index + m[0].length, i)
  }
  return null
}
const norm = (body) => body.replace(/\s+/g, '').replace(/;}/g, '}')
const stripFilter = (body) => body.replace(/filter\s*:[^;}]*;?/g, '')
const animateValue = (text, name) => { const m = new RegExp(String.raw`--animate-${name}\s*:\s*([^;]+);`).exec(text); return m ? m[1] : null }
// DS 自己那份以 @utility 宣告(不開整頁 --animate-* 變數,token-creation-invariant C9),讀 animation 的值
const utilityAnimation = (text, name) => { const m = new RegExp(String.raw`@utility\s+animate-${name}\s*\{\s*animation\s*:\s*([^;]+);\s*\}`).exec(text); return m ? m[1] : null }

// ── 讀進來的東西(selftest 在這裡注入舊形狀,判定邏輯完全不分支) ─────────────────────────
// 會被 Tailwind 掃到的程式碼:DS 原始碼 + DS 內部 dev 入口 + 產品端(src/globals.css 與 .storybook/storybook.css 的 @source)
const codeFiles = [join(DS), join(ROOT, 'src'), join(ROOT, 'apps')].flatMap((d) => walk(d, /\.(tsx?|jsx?)$/))
  .filter((p) => !/\.d\.ts$/.test(p))
  .map((p) => ({ path: rel(p), text: readFileSync(p, 'utf8') }))
const cssFiles = walk(DS, /\.css$/).map((p) => ({ path: rel(p), text: readFileSync(p, 'utf8') }))
const motionTs = walk(MOTION_DIR, /\.ts$/).filter((p) => !/\.stories\./.test(p)).map((p) => ({ path: rel(p), text: readFileSync(p, 'utf8') }))
const motionCss = existsSync(join(MOTION_DIR, 'motion.css')) ? readFileSync(join(MOTION_DIR, 'motion.css'), 'utf8') : ''
const specFiles = walk(DS, /\.spec\.md$/).map((p) => ({ path: rel(p), text: readFileSync(p, 'utf8') }))
const twAnimate = TW_ANIMATE ? readFileSync(TW_ANIMATE, 'utf8') : ''
// M3b 的量測對象:對外彙總檔(決定外掛與 motion.css 的匯入先後)+ motion.css;selftest 追加注入的組合,判定照常逐組讀
const TOKENS_CSS = join(DS, 'styles/tokens.css')
const composite = [{ path: rel(MOTION_DIR) + '/motion.css', tokens: existsSync(TOKENS_CSS) ? readFileSync(TOKENS_CSS, 'utf8') : '', motion: motionCss }]
// M6e 的登記簿:motion.spec.md「展開箭頭跟它打開的東西同步」的消費者表
const MOTION_SPEC = 'packages/design-system/src/tokens/motion/motion.spec.md'
// M7 的例外登記(selftest 在這裡追加注入的登記;判定照常讀 EXEMPT,不分支)
const SELFTEST_EXEMPT = []

if (SELFTEST) {
  // M1:TreeView 修前那一串(權重 (0,2,0) 的開合動畫 + 輸給它的 (0,1,0) 守衛,寫在元件裡)
  codeFiles.push({ path: '__selftest__/tree-view-before.tsx', text: 'const x = <Content className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none" />' })
  // M2:SSOT 常數宣告了關閉動畫,卻沒有保持最後一格
  motionTs.push({ path: '__selftest__/tokens/motion/no-hold.ts', text: "export const noHoldMotion = '[--tw-duration:var(--motion-duration-overlay)] motion-safe:data-[state=closed]:animate-out'" })
  // M3:舊 base.css 的同名重宣告
  cssFiles.push({ path: '__selftest__/styles/base-before.css', text: '@utility animate-collapsible-up {\n  animation: collapsible-up 150ms ease-out;\n}\n@keyframes collapsible-up { from { height: var(--radix-collapsible-content-height); } to { height: 0; } }' })
  // M3:motion.css 覆寫 enter 並改了起點透明度;343c3763 那版「外掛那份逐字、只去掉 filter」的同名覆寫(會改到消費端的 blur-in)—— 都照同名重宣告紅
  cssFiles.push({ path: '__selftest__/tokens/motion/motion.css', text: '@keyframes enter {\n  from { opacity: 0.5; transform: none; }\n}' })
  cssFiles.push({ path: '__selftest__/tokens/motion/motion-343c3763.css', text: `@keyframes enter {${stripFilter(keyframesBody(twAnimate, 'enter') ?? '')}}` })
  // M3b:(1)0.1.0-beta.162 的 motion.css —— 沒有自己那份;(2)自己那份帶 filter(把外掛那份原樣改名);(3)時長變數與外掛不同
  composite.push({ path: '__selftest__/motion-without-own-keyframes.css', tokens: composite[0].tokens, motion: ':root { --motion-duration-overlay: 150ms; }' })
  composite.push({ path: '__selftest__/own-keyframes-with-filter.css', tokens: composite[0].tokens, motion: motionCss.replace(/@keyframes\s+overlay-enter\s*\{/, '@keyframes overlay-enter-was {') + `\n@keyframes overlay-enter {${keyframesBody(twAnimate, 'enter') ?? ''}}\n` })
  composite.push({ path: '__selftest__/own-animate-timing-drift.css', tokens: composite[0].tokens, motion: motionCss.replace(/(animation:\s*overlay-exit )var\(--tw-animation-duration,var\(--tw-duration,\.15s\)\)/, '$1.15s') })
  // M3b:(4)SSOT 常數播外掛那份;(5)AgentPanel 修前直接寫外掛的 animate-in(不是 data-state 動畫,M1b 管不到)
  motionTs.push({ path: '__selftest__/tokens/motion/plugin-keyframe.ts', text: "export const pluginKeyframeMotion = '[--tw-duration:var(--motion-duration-overlay)] motion-safe:not-data-[state=closed]:animate-in'" })
  codeFiles.push({ path: '__selftest__/agent-panel-before.tsx', text: 'const s = <div className="absolute z-[42] animate-in fade-in-0 duration-[var(--motion-duration-surface)] motion-reduce:animate-none" />' })
  // M2b:多留的那一格是淡出(看得見);SSOT 常數沒有多留那一格(修前)
  composite.push({ path: '__selftest__/hold-visible.css', tokens: composite[0].tokens, motion: motionCss.replace(/(@keyframes overlay-hold \{\s*)from, to/, '$1to') })
  motionTs.push({ path: '__selftest__/tokens/motion/exit-without-hold.ts', text: "import { holdClosedEndState } from './closed-end-state'\nexport const exitWithoutHoldMotion = `[--tw-duration:var(--motion-duration-overlay)] motion-safe:data-[state=closed]:animate-overlay-exit ${holdClosedEndState}`" })
  // M4:SSOT 常數不綁時長(吃外掛預設)
  motionTs.push({ path: '__selftest__/tokens/motion/no-duration.ts', text: "import { holdClosedEndState } from './closed-end-state'\nexport const noDurationMotion = `motion-safe:data-[state=closed]:animate-collapsible-up ${holdClosedEndState}`" })
  // M5:規格寫錯毫秒數
  specFiles.push({ path: '__selftest__/agent-panel.spec.md', text: '| 思考塊開合 | disclosureMotion | `--motion-duration-disclosure` 150ms |' })
  // M1c:Tooltip 修前的進場幾何(1ef86547 tooltip.tsx:105)
  // M2b:名片照抄 overlayMotion、沒有拿掉多留的那一格
  codeFiles.push({ path: '__selftest__/hover-card.tsx', text: 'const h = cn(overlayMotion, "z-50")' })
  codeFiles.push({ path: '__selftest__/tooltip-before.tsx', text: 'const t = cn(overlayMotion, "data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:fade-out-0")' })
  // M6a / M6b:1ef86547 的 TreeView 與 Select 箭頭(字面時長 / 裸 transition-transform,沒消費 SSOT)
  codeFiles.push({ path: '__selftest__/tree-chevron-before.tsx', text: "const a = <ItemInlineActionButton icon={ChevronRight} iconClassName={cn('transition-transform duration-150 motion-reduce:duration-0', isExpanded && 'rotate-90')} />" })
  codeFiles.push({ path: '__selftest__/select-chevron-before.tsx', text: "const b = <ChevronDown size={iconSize} className={cn('text-fg-muted transition-transform motion-reduce:duration-0', open && 'rotate-180')} aria-hidden />" })
  // M6c:1ef86547 的 Accordion —— 旋轉寫在父層、轉的是子元素;Sidebar —— 角度看任一層祖先(就算已消費 SSOT 也紅)
  codeFiles.push({ path: '__selftest__/accordion-trigger-before.tsx', text: 'const c = <Trigger className={cn("flex flex-1", "[&[data-state=open]>svg]:rotate-180", className)} />' })
  codeFiles.push({ path: '__selftest__/sidebar-chevron-ancestor.tsx', text: 'const e = <ItemInlineActionButton icon={ChevronDown} iconClassName={cn(disclosureIndicatorMotion, "[[data-state=open]_&]:rotate-180")} />' })
  // M6d:箭頭常數的時長跟內容不同(1ef86547 AgentPanel 思考塊箭頭 150ms、內容 200ms)
  motionTs.push({ path: '__selftest__/tokens/motion/indicator-150.ts', text: "export const disclosureIndicatorMotion = 'motion-safe:transition-transform [--tw-duration:var(--motion-duration-overlay)] [--tw-ease:ease-out]'" })
  // M6e:(1)側欄群組的形狀,登記在消費者表「原地展開」那一列,卻吃浮層常數(150ms)—— M6a–M6d 全綠也必須紅;
  //      (2)未登記的新箭頭;(3)表上登記了、程式裡卻沒有箭頭的一行(登記過期)。登記是改表的文字,判定照常從表讀
  codeFiles.push({ path: '__selftest__/sidebar-chevron-wrong-set.tsx', text: 'const g = <ItemInlineActionButton icon={ChevronDown} iconClassName={cn(overlayIndicatorMotion(true), "[[data-state=open]>&]:rotate-180")} />' })
  codeFiles.push({ path: '__selftest__/unregistered-chevron.tsx', text: "const h = <ChevronDown className={cn(disclosureIndicatorMotion, expanded && 'rotate-180')} aria-hidden />" })
  //      (4)用行號登記(2026-10-20 前的寫法,行號一改檔就過期);(5)宣告改名後表上還是舊名(舊名 = 登記過期、新名 = 未登記)
  codeFiles.push({ path: '__selftest__/line-registered.tsx', text: "const k = <ChevronDown className={cn(disclosureIndicatorMotion, expanded && 'rotate-180')} aria-hidden />" })
  codeFiles.push({ path: '__selftest__/renamed-chevron.tsx', text: "const renamedRow = <ChevronDown className={cn(disclosureIndicatorMotion, expanded && 'rotate-180')} aria-hidden />" })
  // M7:BL-083 修前的側欄寬度(等速、motion-reduce 守衛)與輪播指示點(Tailwind 預設曲線);原地展開的曲線由上面 M6d 那支
  //     indicator-150.ts(`[--tw-ease:ease-out]`)一併當注入
  codeFiles.push({ path: '__selftest__/sidebar-width-before.tsx', text: 'const s = cn("group peer", panel?.resizing ? "transition-none" : "transition-[width] duration-200 ease-linear motion-reduce:duration-0")' })
  codeFiles.push({ path: '__selftest__/carousel-dot-before.tsx', text: "const d = cn('h-1.5 rounded-full transition-[width] motion-reduce:duration-0', active ? 'w-4' : 'w-1.5')" })
  // 字串裡有註解記號(image/*),違規寫在它後面:看不到後面的程式 = 量具瞎了
  codeFiles.push({ path: '__selftest__/after-comment-mark-in-string.tsx', text: "const accept = 'image/*'\nconst v = cn('transition-[width] duration-200 ease-linear')\n/* 說明 */" })
  // M7 的其他寫法(BL-164,0.1.0-beta.162 前 M7 只認 `transition-[…]` 與 `[transition:…]`):進度條那種 `transition-all`、
  // arbitrary 的 `[transition:all_…]` 與 `[transition-property:…]`、inline style 物件的 transition、DS CSS 檔的 transition 宣告
  codeFiles.push({ path: '__selftest__/progress-fill-before.tsx', text: "const p = <Indicator className={cn('h-full rounded-full transition-all duration-300 motion-reduce:duration-0', fill)} style={{ width: `${v}%` }} />" })
  codeFiles.push({ path: '__selftest__/arbitrary-all-before.tsx', text: "const q = cn('motion-safe:[transition:all_200ms_ease-in-out]', open ? 'h-40' : 'h-0')" })
  codeFiles.push({ path: '__selftest__/arbitrary-property-before.tsx', text: "const r = cn('motion-safe:[transition-property:max-height] duration-200 ease-out', open ? 'max-h-96' : 'max-h-0')" })
  codeFiles.push({ path: '__selftest__/inline-style-before.tsx', text: "const u = <div style={{ transition: 'height 200ms ease', height: open ? h : 0 }} />" })
  cssFiles.push({ path: '__selftest__/styles/panel-before.css', text: '.panel {\n  transition: max-height 200ms ease;\n}' })
  // 例外登記本身:一筆只涵蓋一處(同檔第二處不吃同一筆登記)、依據句不在規格裡 = 例外要重判
  codeFiles.push({ path: '__selftest__/exempt-twice.tsx', text: "const w1 = cn('transition-all duration-300')\nconst w2 = cn('transition-all duration-300')" })
  codeFiles.push({ path: '__selftest__/exempt-no-basis.tsx', text: "const w3 = cn('transition-all duration-300')" })
  SELFTEST_EXEMPT.push(
    { file: '__selftest__/exempt-twice.tsx', base: 'transition-all', why: 'selftest:一筆登記只涵蓋一處', basis: { file: MOTION_SPEC, quote: '進度條填色寬度(`ProgressBar` 的 `transition-all duration-300`)這一題沒有判,維持現狀' } },
    { file: '__selftest__/exempt-no-basis.tsx', base: 'transition-all', why: 'selftest:依據句不在規格裡', basis: { file: MOTION_SPEC, quote: '這一句不在 motion.spec.md 裡(selftest 注入)' } },
  )
  const spec = specFiles.find((f) => f.path === MOTION_SPEC)
  if (spec) {
    spec.text = spec.text
      .replace(/^(\|[^|\n]*\|[^|\n]*`disclosureIndicatorMotion`[^\n]*?)(\s*\|\s*)$/m, '$1、selftest(`__selftest__/sidebar-chevron-wrong-set.tsx#g`、`__selftest__/line-registered.tsx:1`、`__selftest__/renamed-chevron.tsx#oldRow`)$2')
      .replace(/^(\|[^|\n]*\|[^|\n]*`overlayIndicatorMotion\(open\)`[^\n]*?)(\s*\|\s*)$/m, '$1、selftest(`__selftest__/removed-chevron.tsx#removed`)$2')
  }
}

// ── 小工具:把一行 class 字串切成 class token(含變體鏈;切法住 lib/class-token.mjs)────────
// 抓所有含 `animate-` 的 class token;變體鏈 = 最後一個括號外的 `:` 之前
// 一段變體(含 arbitrary 變體裡再一層中括號,例 `[[data-state=open]_&]:`、`group-data-[state=open]/agent-thinking:`)
const VARIANT = String.raw`(?:[\w-]*(?:\[(?:[^\[\]\s]|\[[^\]\s]*\])*\])?(?:\/[\w-]+)?:)`
const ANIMATE_TOKEN = /(?<![\w-])((?:[\w-]+:|[\w-]*\[[^\]\s]*\]:)*!?animate-[\w-]+!?)/g
// 不提高權重的變體:媒體查詢類(含 motion-safe / motion-reduce / print / 斷點 / contrast)
const NON_SPECIFIC = /^(motion-safe|motion-reduce|print|sm|md|lg|xl|2xl|max-sm|max-md|max-lg|max-xl|max-2xl|contrast-more|contrast-less|portrait|landscape|forced-colors)$/
const STATE_GATED_OPEN_CLOSE = /^animate-(in|out|overlay-(enter|exit)|collapsible-(up|down)|accordion-(up|down))$/

// 註解不算宣告:檔頭說明「修前長什麼樣」不該被當成宣告(Tailwind 雖然也會掃到註解,但沒有元素掛它)。
// 註解換成等長空白(保留行號),字串與 JSX 內文裡的註解記號不算(lib/source-comments.mjs)。
const codeOf = (f) => maskComments(f.text, { path: f.path })

// ── M1 ──────────────────────────────────────────────────────────────────────
{
  const unsafe = []
  const outsideSsot = []
  let animateTokens = 0
  for (const f of codeFiles) {
    const lines = codeOf(f).split('\n')
    lines.forEach((line, i) => {
      for (const m of line.matchAll(ANIMATE_TOKEN)) {
        const token = m[1]
        const { variants, utility } = splitVariants(token)
        const u = utility.replace(/!/g, '')
        if (u === 'animate-none') continue
        animateTokens++
        const raising = variants.filter((v) => !NON_SPECIFIC.test(v))
        if (raising.length && variants[0] !== 'motion-safe') unsafe.push(`${f.path}:${i + 1} ${token}`)
        const inSsot = /^packages\/design-system\/src\/tokens\/motion\/[^/]+\.ts$/.test(f.path) || f.path.startsWith('__selftest__/tokens/motion/')
        if (STATE_GATED_OPEN_CLOSE.test(u) && variants.some((v) => /data-\[state=/.test(v)) && !inSsot) outsideSsot.push(`${f.path}:${i + 1} ${token}`)
      }
    })
  }
  if (codeFiles.length === 0 || animateTokens === 0) instrument.push(`M1 掃到 ${codeFiles.length} 個程式檔、${animateTokens} 個 animate-* —— 什麼都沒驗到`)
  ck('M1a', unsafe.length === 0, `提高權重的變體上的 animate-* 都包在 motion-safe: 底下(掃 ${codeFiles.length} 檔、${animateTokens} 個 animate-*;motion-reduce:animate-none 的 (0,1,0) 贏不了它們,待辦總帳 T7)`, unsafe)
  ck('M1b', outsideSsot.length === 0, 'data-state 開合動畫(animate-overlay-enter / -exit、animate-in / -out、-collapsible-* / -accordion-*)只住在 tokens/motion 的 SSOT(元件只寫幾何)', outsideSsot)
}

// ── M1c ─────────────────────────────────────────────────────────────────────
// 進場動畫 / 進場幾何的打開判準不得寫 data-[state=open](Radix Tooltip 打開是 delayed-open / instant-open)
{
  const ENTER = /^-?(animate-in|animate-overlay-enter|fade-in|zoom-in|slide-in-from|spin-in|blur-in)(-|$)/
  const TOKEN = new RegExp(String.raw`(?<![\w-])(${VARIANT}+-?(?:animate-in|animate-overlay-enter|fade-in|zoom-in|slide-in-from|spin-in|blur-in)[\w-]*)`, 'g')
  const bad = []
  let enterTokens = 0
  for (const f of [...codeFiles, ...motionTs]) {
    codeOf(f).split('\n').forEach((line, i) => {
      for (const m of line.matchAll(TOKEN)) {
        const { variants, utility } = splitVariants(m[1])
        if (!ENTER.test(utility)) continue
        enterTokens++
        if (variants.some((v) => /^data-\[state=open\]$/.test(v))) bad.push(`${f.path}:${i + 1} ${m[1]}(打開判準要寫 not-data-[state=closed])`)
      }
    })
  }
  if (enterTokens === 0) instrument.push('M1c 掃不到任何帶狀態變體的進場動畫 / 進場幾何 —— 什麼都沒驗到')
  ck('M1c', bad.length === 0, `進場動畫 / 進場幾何的打開判準 = 不是 closed,沒有 data-[state=open](${enterTokens} 個;Radix Tooltip 打開是 delayed-open / instant-open,待辦總帳 T10)`, bad)
}

// ── 解析 tokens/motion/*.ts 的字串常數(含 `${NAME}` 代換)──────────────────────────────
const consts = new Map()
const exported = []
for (const f of motionTs) {
  for (const m of f.text.matchAll(/(export\s+)?const\s+(\w+)\s*=\s*(?:'([^']*)'|`([^`]*)`|"([^"]*)")/g)) {
    const name = m[2]
    consts.set(name, m[3] ?? m[4] ?? m[5] ?? '')
    if (m[1]) exported.push({ name, path: f.path })
  }
}
const expand = (value, depth = 0) => depth > 5 ? value : value.replace(/\$\{(\w+)\}/g, (_, n) => (consts.has(n) ? expand(consts.get(n), depth + 1) : `\${${n}}`))
const holdValue = consts.get('holdClosedEndState')
const ssot = exported.map((e) => ({ ...e, raw: consts.get(e.name), value: expand(consts.get(e.name)) }))
  .filter((e) => /animate-/.test(e.value))

// ── M2b ─────────────────────────────────────────────────────────────────────
// 減少動態時浮層收起要多留看不見的一格(BL-1473):沒有它,Radix 當場把內容拿掉,欄位收不到 onBlur。那一格只准「一直看不見」:畫面上照樣是直接消失
{
  const bad = ssot.filter((e) => /:animate-overlay-exit(?![\w-])/.test(e.value) && !/(^|\s)data-\[state=closed\]:overlay-exit-hold(\s|$)/.test(e.value)).map((e) => `${e.path} ${e.name} 缺 data-[state=closed]:overlay-exit-hold`)
  // 名片反過來:不准留(拿掉那一刻才還焦點,多留一格瀏覽器會先把焦點收走)
  for (const f of codeFiles) if (/hover-?card(-[\w-]+)?\.tsx$/.test(f.path) && !/\.stories\.tsx$/.test(f.path) && /\boverlayMotion\b/.test(f.text) && !f.text.includes("overlayMotion.replace('data-[state=closed]:overlay-exit-hold', '')")) bad.push(`${f.path} 名片沒有拿掉 data-[state=closed]:overlay-exit-hold`)
  for (const c of composite) {
    const css = c.motion.replace(/\/\*[\s\S]*?\*\//g, '')
    if (norm(keyframesBody(css, 'overlay-hold') ?? '') !== 'from,to{opacity:0;visibility:hidden}') bad.push(`${c.path} @keyframes overlay-hold 不是「從頭到尾透明而且隱藏」`)
    if (!/@utility\s+overlay-exit-hold\s*\{\s*@media \(prefers-reduced-motion: reduce\) \{\s*animation:\s*overlay-hold 1ms var\(--tw-animation-fill-mode, none\);\s*\}\s*\}/.test(css)) bad.push(`${c.path} overlay-exit-hold 要只在減少動態時、只留 1ms、保持最後一格`)
  }
  ck('M2b', bad.length === 0, '減少動態時,浮層收起後多留一格才拿掉,而且那一格從頭到尾看不見(BL-1473)', bad)
}

// ── M2 ──────────────────────────────────────────────────────────────────────
{
  if (ssot.length === 0) instrument.push('M2 tokens/motion 底下找不到任何宣告動畫的 SSOT 常數')
  // 共用的「關閉保持」本身不存在 / 被改掉 = 收尾沒有住所 → M2 紅(不是儀器失效:這正是要守的東西)
  const holdBroken = !holdValue || !/data-\[state=closed\]:fill-mode-forwards/.test(holdValue)
    ? [`tokens/motion/closed-end-state.ts holdClosedEndState 不存在或不是「data-[state=closed]:fill-mode-forwards」(${holdValue ?? '缺'})`] : []
  const missing = ssot.filter((e) => /data-\[state=closed\]:animate-/.test(e.value) && !(holdValue && e.value.includes(holdValue)))
    .map((e) => `${e.path} ${e.name}`)
  const unsafeInSsot = ssot.flatMap((e) => [...e.value.matchAll(ANIMATE_TOKEN)].map((m) => m[1]).filter((t) => !t.startsWith('motion-safe:') && !/animate-none/.test(t)).map((t) => `${e.path} ${e.name}: ${t}`))
  ck('M2', holdBroken.length === 0 && missing.length === 0 && unsafeInSsot.length === 0, `SSOT 常數(${ssot.map((e) => e.name).join(' / ') || '0 個'})宣告關閉動畫就帶 holdClosedEndState,動畫一律 motion-safe:(待辦總帳 T6 / T7)`, [...holdBroken, ...missing.map((m) => `${m} 缺 holdClosedEndState`), ...unsafeInSsot])
}

// ── M3 / M3b 共用:DS 播的進出場 keyframes 只動 opacity / transform(BL-481)────────────────────────────
// tw-animate-css 1.5.0 的 enter / exit 帶 `filter: blur(var(--tw-*-blur))`;keyframes 有 filter,Chromium 就不把動畫交給合成器
// (compositeFailed 4096 = kFilterRelatedPropertyMayMovePixels)。DS 播 motion.css 自己那份 overlay-enter / overlay-exit:與外掛那份逐字相同、
// 只少 filter;外掛的 enter / exit 不動 —— 同名覆寫會改到消費端自己寫的 `animate-in blur-in`(模糊靠的就是那行 filter)。
// 「逐字相同、只少 filter」用比對寫死:外掛哪天改了 enter / exit 的其他值,這裡比對不相等 → M3b 紅,DS 那份要跟著重抄。
const OVERLAY_KEYFRAMES = [
  { mine: 'overlay-enter', plugin: 'enter', pluginAnimate: 'in' },
  { mine: 'overlay-exit', plugin: 'exit', pluginAnimate: 'out' },
]

// ── M3 ──────────────────────────────────────────────────────────────────────
{
  const pluginAnimations = new Set([...twAnimate.matchAll(/--animate-([\w-]+)\s*:/g)].map((m) => m[1]))
  const pluginKeyframes = new Set([...twAnimate.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]))
  if (!twAnimate || pluginAnimations.size === 0) instrument.push('M3 讀不到 tw-animate-css 的動畫清單(node_modules/tw-animate-css/dist/tw-animate.css)')
  const dup = []
  for (const f of cssFiles) {
    f.text.split('\n').forEach((line, i) => {
      const u = line.match(/@utility\s+animate-([\w-]+)/)
      if (u && pluginAnimations.has(u[1])) dup.push(`${f.path}:${i + 1} @utility animate-${u[1]}(tw-animate-css 已有 --animate-${u[1]})`)
      const k = line.match(/@keyframes\s+([\w-]+)/)
      if (k && pluginKeyframes.has(k[1])) dup.push(`${f.path}:${i + 1} @keyframes ${k[1]}(tw-animate-css 已有同名 keyframe;要不同的影格就取 DS 自己的名字,例 motion.css 的 overlay-enter)`)
    })
  }
  ck('M3', dup.length === 0, `DS 的 CSS 不重宣告 tw-animate-css 已有的動畫(外掛 ${pluginAnimations.size} 個 animate-* / ${pluginKeyframes.size} 個 keyframe;掃 ${cssFiles.length} 個 CSS)`, dup)
}

// ── M3b ─────────────────────────────────────────────────────────────────────
// 量性質本身:DS 播的那份不含 filter、與外掛逐字相同只少 filter、時長變數與外掛相同、對外彙總檔拿得到;DS 不再播外掛那份。
{
  const bad = []
  for (const k of OVERLAY_KEYFRAMES) {
    const plugin = keyframesBody(twAnimate, k.plugin)
    const pluginAnim = animateValue(twAnimate, k.pluginAnimate)
    if (plugin == null || pluginAnim == null) { instrument.push(`M3b 外掛裡讀不到 @keyframes ${k.plugin} 或 --animate-${k.pluginAnimate}`); continue }
    for (const c of composite) {
      if (!c.tokens.includes("@import './../tokens/motion/motion.css'")) { bad.push(`${c.path} styles/tokens.css 沒有匯入 motion.css(消費端拿不到 ${k.mine})`); continue }
      const mine = keyframesBody(c.motion, k.mine)
      if (mine == null) { bad.push(`${c.path} 沒有 @keyframes ${k.mine}(浮層會沒有自己那份可播)`); continue }
      if (/filter\s*:/.test(mine)) bad.push(`${c.path} @keyframes ${k.mine} 帶 filter(Chromium 不交給合成器)`)
      else if (norm(mine) !== norm(stripFilter(plugin))) bad.push(`${c.path} @keyframes ${k.mine} 與外掛 ${k.plugin} 去掉 filter 後不相等(外掛改了值就要重抄)`)
      const mineAnim = utilityAnimation(c.motion, k.mine)
      const expected = pluginAnim.trim().replace(new RegExp(`^${k.plugin}(?=\\s|var)`), k.mine)
      if (mineAnim == null || norm(mineAnim) !== norm(expected)) bad.push(`${c.path} @utility animate-${k.mine} 的 animation 與外掛 --animate-${k.pluginAnimate} 只換 keyframe 名後不相等(${mineAnim ?? '缺'})`)
    }
  }
  // DS 不再播外掛那份(帶 filter):SSOT 常數與 DS 原始碼(story 除外;story 不出貨)
  let scanned = 0
  // codeFiles 已含 tokens/motion 底下的 .ts,與 motionTs(含 selftest 注入)以路徑去重,同一行不報兩次
  for (const f of new Map([...codeFiles, ...motionTs].map((x) => [x.path, x])).values()) {
    if (!(f.path.startsWith('packages/design-system/src/') || f.path.startsWith('__selftest__/')) || /\.stories\.[jt]sx?$/.test(f.path)) continue
    scanned++
    codeOf(f).split('\n').forEach((line, i) => {
      for (const m of line.matchAll(ANIMATE_TOKEN)) {
        const u = splitVariants(m[1]).utility.replace(/!/g, '')
        if (u === 'animate-in' || u === 'animate-out') bad.push(`${f.path}:${i + 1} ${m[1]}(播的是外掛帶 filter 的 ${u === 'animate-in' ? 'enter' : 'exit'};改 animate-overlay-${u === 'animate-in' ? 'enter' : 'exit'})`)
      }
    })
  }
  if (scanned === 0) instrument.push('M3b DS 原始碼掃到 0 檔')
  const consumers = ssot.filter((e) => /animate-overlay-(enter|exit)/.test(e.value)).map((e) => e.name)
  if (consumers.length === 0) bad.push('tokens/motion 底下沒有任何 SSOT 常數播 animate-overlay-enter / -exit')
  ck('M3b', bad.length === 0, `DS 播的進出場動畫只動 opacity / transform:motion.css 的 overlay-enter / overlay-exit = 外掛 enter / exit 去掉 filter、時長變數同外掛;SSOT(${consumers.join(' / ') || '0 個'})與 DS 原始碼不播外掛那份(BL-481)`, bad)
}

// ── M4 ──────────────────────────────────────────────────────────────────────
const tokenValues = new Map([...motionCss.matchAll(/(--motion-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
{
  if (tokenValues.size === 0) instrument.push('M4 motion.css 讀不到任何 --motion-* token')
  const bad = []
  for (const e of ssot) {
    const d = e.value.match(/\[--tw-duration:var\((--motion-duration-[\w-]+)\)\]/)
    if (!d) bad.push(`${e.path} ${e.name} 沒有綁 [--tw-duration:var(--motion-duration-*)](= 吃 tw-animate-css 的預設時長)`)
    else if (!tokenValues.has(d[1])) bad.push(`${e.path} ${e.name} 綁的 ${d[1]} 不在 motion.css`)
  }
  ck('M4', bad.length === 0, `每個 SSOT 常數的時長綁 motion.css 的 --motion-duration-* token(${ssot.length} 個常數)`, bad)
}

// ── M5 ──────────────────────────────────────────────────────────────────────
{
  let refs = 0
  const bad = []
  for (const f of specFiles) {
    f.text.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(/`(--motion-(?:duration|delay)-[\w-]+)`\s*(?:=\s*)?(\d+(?:\.\d+)?)\s*(ms|s)\b/g)) {
        refs++
        const declared = tokenValues.get(m[1])
        const written = `${m[2]}${m[3]}`
        const toMs = (v) => (v?.endsWith('ms') ? parseFloat(v) : v?.endsWith('s') ? parseFloat(v) * 1000 : NaN)
        if (declared == null) bad.push(`${f.path}:${i + 1} ${m[1]} 不在 motion.css`)
        else if (toMs(declared) !== toMs(written)) bad.push(`${f.path}:${i + 1} ${m[1]} 寫 ${written},motion.css 是 ${declared}`)
      }
    })
  }
  if (refs === 0) instrument.push('M5 規格裡找不到任何「`--motion-*` N ms」寫法 —— 什麼都沒驗到')
  ck('M5', bad.length === 0, `規格裡寫明毫秒數的 motion token 引用都與 motion.css 同值(${refs} 處)`, bad)
}

// ── M6 箭頭旋轉 ─────────────────────────────────────────────────────────────────
// owner:motion.spec.md「展開箭頭跟它打開的東西同步」。「跟著開合狀態旋轉」= rotate-* 的變體鏈含 state=open / closed / aria-expanded / expanded,
// 或 rotate-* 字串前面是 `<名字含 open / expanded> &&` / `? `。單位 = 這個 rotate 所在的那一個 `*className=` 屬性值(找不到屬性就退回該行)。
{
  const INDICATORS = /\b(disclosureIndicatorMotion|overlayIndicatorMotion)\b/
  const ROTATE = new RegExp(String.raw`(?<![\w.$-])(${VARIANT}*-?rotate-(?:\d+|\[[^\]\s]+\]))`, 'g')
  const OPEN_VARIANT = /state=(open|closed)|aria-expanded|expanded|(^|-)open$/i
  const LITERAL_TIMING = new RegExp(String.raw`(?<![\w-])(${VARIANT}*(?:transition(?:-transform|-all|-\[[^\]\s]*\])?(?![\w-])|duration-[\w.()[\]-]+|ease-[\w.()[\]-]+|\[--tw-(?:duration|ease):[^\]\s]+\]))`, 'g')
  // 從 idx 往回找最近的 `xxxClassName=` / `className=`,算出它的值的範圍;idx 落在裡面就以它為單位
  const unitAt = (text, idx) => {
    const re = /\b\w*[cC]lassName\s*=\s*/g
    let best = null
    for (const m of text.matchAll(re)) { if (m.index < idx) best = m; else break }
    if (best) {
      const start = best.index + best[0].length
      const open = text[start]
      let end = -1
      if (open === '"' || open === "'") end = text.indexOf(open, start + 1)
      else if (open === '{') {
        let depth = 0
        for (let k = start; k < text.length; k++) {
          const ch = text[k]
          if (ch === '{') depth++
          else if (ch === '}') { depth--; if (depth === 0) { end = k; break } }
        }
      }
      if (end >= idx) return text.slice(best.index, end + 1)
    }
    const ls = text.lastIndexOf('\n', idx) + 1
    const le = text.indexOf('\n', idx)
    return text.slice(ls, le === -1 ? undefined : le)
  }
  const a = [], b = [], c = []
  const chevrons = []
  /** 箭頭所在的頂層宣告名(行首的 `const X` / `function X` / `class X`,可帶 export / default)—— M6e 的登記身分 */
  const enclosingSymbol = (text, idx) => {
    let found = null
    for (const m of text.slice(0, idx).matchAll(/^(?:export\s+)?(?:default\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)) found = m[1]
    return found
  }
  let rotating = 0
  for (const f of codeFiles) {
    if (/^packages\/design-system\/src\/tokens\/motion\//.test(f.path)) continue
    const text = codeOf(f)
    const lineOf = (idx) => text.slice(0, idx).split('\n').length
    for (const m of text.matchAll(ROTATE)) {
      const token = m[1]
      const { variants } = splitVariants(token)
      const lineStart = text.lastIndexOf('\n', m.index) + 1
      const before = text.slice(lineStart, m.index)
      const conditional = /[\w.$]*(?:open|expanded)[\w.$]*\s*(?:&&|\?)\s*['"`][^'"`]*$/i.test(before)
      const stateGated = variants.some((v) => OPEN_VARIANT.test(v))
      if (!conditional && !stateGated) continue
      rotating++
      const where = `${f.path}:${lineOf(m.index)}`
      const unit = unitAt(text, m.index)
      if (!INDICATORS.test(unit)) a.push(`${where} ${token}(沒有消費 disclosureIndicatorMotion / overlayIndicatorMotion)`)
      chevrons.push({ file: f.path, line: lineOf(m.index), symbol: enclosingSymbol(text, m.index), where, token, used: new Set([...unit.matchAll(new RegExp(INDICATORS.source, 'g'))].map((x) => x[1])) })
      const literal = [...unit.matchAll(LITERAL_TIMING)].map((x) => x[1])
      if (literal.length) b.push(`${where} ${token} 旁邊寫了字面的 ${literal.join(' ')}`)
      // 變體裡的 arbitrary 選擇器若 & 後面還有東西(`[&[data-state=open]>svg]`、`[&_svg]`)或用 `*:` → 轉的是別的元素
      if (variants.some((v) => (/^\[.*&.+\]$/.test(v) && !/&\]$/.test(v)) || v === '*' || v === '**')) c.push(`${where} ${token}(旋轉寫在父層、轉的是子元素)`)
      // 角度的依據是「任一層祖先」:arbitrary 變體裡 & 前面是後代組合子(`_&` / 空白)、in-*、不具名的 group-*
      else if (variants.some((v) => /^\[.*[_\s]&\]$/.test(v) || /^in-/.test(v) || (/^group-/.test(v) && !/\/[\w-]+$/.test(v)))) c.push(`${where} ${token}(看的是任一層祖先的狀態,不是自己那顆觸發鈕)`)
    }
  }
  if (rotating === 0) instrument.push('M6 掃不到任何跟著開合狀態旋轉的箭頭 —— 什麼都沒驗到')
  ck('M6a', a.length === 0, `跟著開合狀態旋轉的箭頭消費 SSOT 的箭頭常數(${rotating} 處)`, a)
  ck('M6b', b.length === 0, '旋轉箭頭旁邊不另寫字面的 transition / duration / ease(會蓋掉 SSOT 的時長與曲線)', b)
  ck('M6c', c.length === 0, '旋轉寫在會轉的元素本身(過渡與旋轉同一個元素,閘才看得到它們是同一份),角度看自己那顆觸發鈕的狀態(不是任一層祖先)', c)

  // M6d:SSOT 裡箭頭常數與內容常數的時長 / 曲線逐項相等
  const paths = new Map()
  for (const f of motionTs) for (const m of f.text.matchAll(/const\s+(\w+)\s*=/g)) paths.set(m[1], f.path)
  const val = (n) => (consts.has(n) ? expand(consts.get(n)) : null)
  const at = (n) => `${paths.get(n) ?? 'tokens/motion'} ${n}`
  const dur = (v) => v?.match(/(?:^|\s)\[--tw-duration:([^\]\s]+)\]/)?.[1] ?? null
  const easeBare = (v) => v?.match(/(?:^|\s)\[--tw-ease:([^\]\s]+)\]/)?.[1] ?? null
  const easeOn = (v, variant) => v?.match(new RegExp(`(?:^|\\s)${variant.replace(/[[\]]/g, '\\$&')}:\\[--tw-ease:([^\\]\\s]+)\\]`))?.[1] ?? null
  const d = []
  const same = (label, x, y, nx, ny) => { if (x == null || y == null || x !== y) d.push(`${label}:${at(nx)} = ${x ?? '缺'} / ${at(ny)} = ${y ?? '缺'}`) }
  const safeOnly = (n) => { const v = val(n); if (v == null) d.push(`${at(n)} 不存在(箭頭沒有住所)`); else if (!/(?:^|\s)motion-safe:transition-transform(?:\s|$)/.test(v) || /(?:^|\s)transition-transform(?:\s|$)/.test(v)) d.push(`${at(n)} 的旋轉過渡沒有只宣告在 motion-safe: 底下(${v})`) }
  const content = val('disclosureMotion'), ind = val('disclosureIndicatorMotion')
  safeOnly('disclosureIndicatorMotion')
  same('原地展開 時長', dur(ind), dur(content), 'disclosureIndicatorMotion', 'disclosureMotion')
  same('原地展開 曲線', easeBare(ind), easeBare(content) ?? 'ease-out', 'disclosureIndicatorMotion', 'disclosureMotion')
  const overlay = val('overlayMotion'), openI = val('OVERLAY_INDICATOR_OPEN'), closedI = val('OVERLAY_INDICATOR_CLOSED')
  safeOnly('OVERLAY_INDICATOR_OPEN'); safeOnly('OVERLAY_INDICATOR_CLOSED')
  same('浮層 時長(打開)', dur(openI), dur(overlay), 'OVERLAY_INDICATOR_OPEN', 'overlayMotion')
  same('浮層 時長(收起)', dur(closedI), dur(overlay), 'OVERLAY_INDICATOR_CLOSED', 'overlayMotion')
  same('浮層 曲線(打開 = 進場)', easeBare(openI), easeOn(overlay, 'not-data-[state=closed]') ?? easeOn(overlay, 'data-[state=open]'), 'OVERLAY_INDICATOR_OPEN', 'overlayMotion')
  same('浮層 曲線(收起 = 出場)', easeBare(closedI), easeOn(overlay, 'data-[state=closed]'), 'OVERLAY_INDICATOR_CLOSED', 'overlayMotion')
  const fn = motionTs.find((f) => /export const overlayIndicatorMotion\s*=\s*\(\s*open[^)]*\)\s*=>\s*\(?\s*open\s*\?\s*OVERLAY_INDICATOR_OPEN\s*:\s*OVERLAY_INDICATOR_CLOSED/.test(f.text))
  if (!fn) d.push('tokens/motion overlayIndicatorMotion 不是「open ? OVERLAY_INDICATOR_OPEN : OVERLAY_INDICATOR_CLOSED」(打開 / 收起各吃哪組曲線沒有住所)')
  ck('M6d', d.length === 0, 'SSOT 的箭頭常數與它打開的東西同一個時長與曲線(原地展開 ≡ disclosureMotion;浮層打開 / 收起 ≡ overlayMotion 進場 / 出場)', d)

  // M6e:每處箭頭用的是消費者表替它登記的那一組。M6a 只問「有沒有消費箭頭常數」,原地展開的箭頭吃浮層常數(150ms)它照樣綠;
  // 哪一處屬於哪一組,住在 motion.spec.md 那張表(每列一組常數 + 消費者的 `檔案#頂層宣告名`),閘從表讀,不在這裡另抄一份清單。
  // 身分 = 檔案 + 箭頭所在的頂層宣告(元件 / 函式名,行首的 const / function / class);同一檔兩種箭頭(AgentPanel 歷史 vs 思考塊)靠宣告名分開。
  // **不收行號**(2026-10-20,獨立驗證 OV-05):行號一改檔就過期,舊判定「同一檔取最近的一行、不比距離」讓 8 筆裡 7 筆過期的登記照樣綠。
  // 表上的路徑以 packages/design-system/src 為根(也接受 repo 根相對路徑)。
  // 空表不算儀器失效而是紅:上面已確保旋轉箭頭數 > 0,登記簿讀不到 → 每一處都「未登記」,不可能假綠。
  const e = []
  const reg = []
  const FAMILIES = ['disclosureIndicatorMotion', 'overlayIndicatorMotion']
  const known = new Set(codeFiles.map((f) => f.path))
  const specLines = (specFiles.find((f) => f.path === MOTION_SPEC)?.text ?? '').split('\n')
  const secStart = specLines.findIndex((l) => /^## 展開箭頭跟它打開的東西同步/.test(l))
  const secEnd = secStart < 0 ? -1 : specLines.findIndex((l, i) => i > secStart && /^## /.test(l))
  const sec = secStart < 0 ? [] : specLines.slice(secStart, secEnd < 0 ? undefined : secEnd)
  const cells = (l) => l.split('|').slice(1, -1).map((x) => x.trim())
  const hi = sec.findIndex((l) => l.startsWith('|') && l.includes('箭頭常數') && l.includes('消費者'))
  const resolveFile = (f) => [f, `packages/design-system/src/${f}`].find((p) => known.has(p)) ?? `packages/design-system/src/${f}`
  if (hi < 0) e.push(`${MOTION_SPEC} 找不到「展開箭頭跟它打開的東西同步」的消費者表(表頭含「箭頭常數」「消費者」)—— 箭頭該用哪一組沒有登記簿`)
  else {
    const head = cells(sec[hi])
    const colConst = head.findIndex((x) => x.includes('箭頭常數'))
    const colUse = head.findIndex((x) => x.includes('消費者'))
    for (let i = hi + 1; i < sec.length && sec[i].startsWith('|'); i++) {
      if (/^\|[\s:|-]+\|$/.test(sec[i])) continue
      const row = cells(sec[i])
      const family = row[colConst]?.match(new RegExp(`\\b(${FAMILIES.join('|')})\\b`))?.[1]
      if (!family) { e.push(`${MOTION_SPEC}:${secStart + i + 1} 消費者表這一列沒寫它是哪一組箭頭常數`); continue }
      for (const m of (row[colUse] ?? '').matchAll(/`([\w./-]+\.(?:tsx?|jsx?)):(\d+)`/g)) {
        e.push(`${m[1]}:${m[2]} 用行號登記:行號一改檔就過期(2026-10-20 前 8 筆裡 7 筆過期),改成 \`檔案#頂層宣告名\``)
      }
      for (const m of (row[colUse] ?? '').matchAll(/`([\w./-]+\.(?:tsx?|jsx?))#([A-Za-z_$][\w$]*)`/g)) {
        reg.push({ file: resolveFile(m[1]), symbol: m[2], family, claimed: false })
      }
    }
  }
  for (const ch of chevrons) {
    const mine = reg.filter((r) => r.file === ch.file && r.symbol === ch.symbol)
    if (mine.length === 0) { e.push(`${ch.where} 未登記:${ch.token} 所在的 ${ch.file}#${ch.symbol ?? '(找不到頂層宣告)'} 不在 motion.spec.md「展開箭頭跟它打開的東西同步」的消費者表 —— 新的旋轉箭頭(或宣告改了名)先登記它打開的是原地展開還是浮層`); continue }
    const families = new Set(mine.map((r) => r.family))
    for (const r of mine) r.claimed = true
    if (families.size > 1) { e.push(`${ch.where} 登記衝突:${ch.file}#${ch.symbol} 同時登記在兩組(${[...families].join(' / ')})`); continue }
    const family = mine[0].family
    const wrong = [...ch.used].filter((n) => n !== family)
    if (wrong.length) e.push(`${ch.where} 用錯箭頭常數:消費者表登記為 ${family}(${ch.file}#${ch.symbol}),這裡用的是 ${wrong.join(' / ')}`)
  }
  for (const r of reg) if (!r.claimed) e.push(`${r.file}#${r.symbol} 登記過期:消費者表登記了這個宣告(${r.family}),它裡面卻沒有任何跟著開合狀態旋轉的箭頭`)
  ck('M6e', e.length === 0, `每處旋轉箭頭用的是 motion.spec.md 消費者表替它登記的那一組(原地展開 → disclosureIndicatorMotion、浮層 → overlayIndicatorMotion;以 檔案#頂層宣告 登記 ${reg.length} 處,未登記、登記過期、用行號登記都紅)`, e)
}

// ── M7:在畫面上變化(開始與結束都在畫面上的尺寸變化)一律兩頭緩曲線、只在 motion-safe: 底下過渡 ─────────────
// motion.spec.md「在畫面上變化」(BL-071 對話框換寬;2026-12-01 BL-083 擴到側欄收合、原地展開、輪播指示點)。
// (a)原地展開的內容與箭頭:SSOT 常數 disclosureMotion / disclosureIndicatorMotion 的 --tw-ease = var(--motion-easing-standard);
// (b)DS 原始碼(story 除外)裡每一種會過渡寬 / 高 / 內距的寫法:同一行(CSS 為同一個規則區塊)吃 var(--motion-easing-standard),
//    而且過渡本身寫在 motion-safe: 底下(減少動態時直接換,motion.spec.md「何時播」)。寫法(BL-164 前只認前兩種,進度條的
//    `transition-all` 因此沒被掃到):Tailwind `transition-[…]`、arbitrary `[transition:…]`、`transition-all`(all 涵蓋寬高)、
//    arbitrary `[transition-property:…]`、inline style 物件的 `transition` / `transitionProperty`(寫不進 motion-safe:,一律紅)、
//    DS CSS 檔的 `transition` / `transition-property` 宣告(motion-safe = 包在 @media (prefers-reduced-motion: no-preference))。
//    不帶後綴的 `transition` 不算:Tailwind v4 它的屬性清單(color … pointer-events)不含寬高內距(node_modules/tailwindcss/dist/lib.js)。
// 量的是「寫在畫面上變化的那一行用的曲線」本身;不在範圍的登記在 EXEMPT(附理由與 motion.spec.md「不在此段」的依據句):
// 一筆只涵蓋一處(同檔第二處不吃同一筆)、登記了卻找不到 = 登記過期、依據句不在規格裡了 = 例外要重判,三者都紅。
{
  const STANDARD = 'var(--motion-easing-standard)'
  const m7 = []
  const defPath = (n) => [...motionTs].reverse().find((f) => new RegExp(`const\\s+${n}\\s*=`).test(f.text))?.path ?? 'tokens/motion'
  for (const n of ['disclosureMotion', 'disclosureIndicatorMotion']) {
    const v = consts.has(n) ? expand(consts.get(n)) : null
    if (v == null) { instrument.push(`M7 找不到 SSOT 常數 ${n} —— 原地展開的曲線沒得量`); continue }
    const ease = v.match(/(?:^|\s)\[--tw-ease:([^\]\s]+)\]/)?.[1] ?? null
    if (ease !== STANDARD) m7.push(`${defPath(n)} ${n} 的曲線是 ${ease ?? '外掛預設 ease-out'},不是 ${STANDARD}(原地展開屬「在畫面上變化」)`)
  }
  const SIZE_PROPS = new Set(['all', 'width', 'height', 'padding', 'max-width', 'min-width', 'max-height', 'min-height', 'inline-size', 'block-size'])
  const isSized = (props) => props.some((p) => SIZE_PROPS.has(p.trim()))
  // 依據句一律引 motion.spec.md「在畫面上變化:側欄收合、原地展開、輪播指示點」段的「不在此段」那一句裡的字(逐字)
  const EXEMPT = [
    { file: 'packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx', base: 'transition-[width,height,transform]',
      why: 'AgentPanel 入口鈕形態切換(家 ↔ 貼邊)150ms + 進場曲線,agent-panel-fab.spec.md「動作」2026-09-03 對照四家後另定,不在 BL-083 範圍',
      basis: { file: MOTION_SPEC, quote: 'AgentPanel 入口鈕形態切換(`../../components/AgentPanel/agent-panel-fab.spec.md`「動作」2026-09-03 另定 150ms + 進場曲線)' } },
    { file: 'packages/design-system/src/components/ProgressBar/progress-bar.tsx', base: 'transition-all',
      why: '進度條填色寬度不在 2026-12-01 Q1 選項甲的清單裡,沒有判、維持現狀(BL-164 協調者 2026-12-11 判乙:畫面不變、只補閘的盲點)',
      basis: { file: MOTION_SPEC, quote: '進度條填色寬度(`ProgressBar` 的 `transition-all duration-300`)這一題沒有判,維持現狀' } },
    { file: 'packages/design-system/src/components/Switch/switch-track.tsx', base: 'transition-all',
      why: '開關的圓寬高是尺寸檔位的固定值(style 的 spec.thumb),切換時只有 translate 位移;transition-all 帶到寬高只是寫法寬,不是尺寸變化',
      basis: { file: MOTION_SPEC, quote: '開關的圓(`Switch` 圓的 `transition-all duration-150`)寬高是尺寸檔位的固定值,切換時只有位移,不是尺寸變化' } },
    ...SELFTEST_EXEMPT,
  ]
  const exemptHits = new Map()
  let sized = 0
  // 一處會過渡寬 / 高 / 內距的宣告:例外 → 計數;否則判曲線與 motion-safe
  const judge = ({ file, where, base, label, easeProblem, safeProblem }) => {
    sized++
    const ex = EXEMPT.find((x) => x.file === file && x.base === base)
    if (ex) {
      const n = (exemptHits.get(ex) ?? 0) + 1
      exemptHits.set(ex, n)
      if (n > 1) m7.push(`${where} ${label}:例外登記只涵蓋 ${ex.file} 的一處 ${ex.base},這是同檔第 ${n} 處(新的一處要自己符合規則,或另寫一筆登記附理由)`)
      return
    }
    if (easeProblem) m7.push(`${where} ${label}:${easeProblem},應吃 ${STANDARD}`)
    if (safeProblem) m7.push(`${where} ${label}:${safeProblem}`)
  }
  for (const f of codeFiles) {
    if (!(f.path.startsWith('packages/design-system/src/') || f.path.startsWith('__selftest__/')) || /\.stories\.[jt]sx?$/.test(f.path)) continue
    codeOf(f).split('\n').forEach((line, i) => {
      const where = `${f.path}:${i + 1}`
      const literalEase = line.match(/(?:^|[\s'"`:])(ease-(?:linear|in|out|in-out))(?=[\s'"`]|$)/)?.[1]
      const lineEaseOk = line.includes(`ease-[${STANDARD}]`) || line.includes(`[--tw-ease:${STANDARD}]`)
      for (const tok of line.split(/[\s'"`]+/).filter(Boolean)) {
        const { variants, utility } = splitVariants(tok)
        const base = utility.replace(/^!|!$/g, '')
        let props = null
        let inlineEase = null
        const util = base.match(/^transition-\[([^\]]+)\]$/)
        const arb = base.match(/^\[transition:([^\]]+)\]$/)
        const arbProp = base.match(/^\[transition-property:([^\]]+)\]$/)
        if (base === 'transition-all') props = ['all']
        else if (util) props = util[1].split(',')
        else if (arb) { props = arb[1].split(',').map((p) => p.split('_')[0]); inlineEase = arb[1] }
        else if (arbProp) props = arbProp[1].split(',')
        if (!props || !isSized(props)) continue
        const easeProblem = inlineEase
          ? (inlineEase.includes(STANDARD) ? null : `曲線不是這顆(寫的是 ${inlineEase})`)
          : (!lineEaseOk || literalEase ? `曲線${literalEase ? ` ${literalEase}` : '沒有寫(吃 Tailwind 預設)'}` : null)
        judge({ file: f.path, where, base, label: tok, easeProblem,
          safeProblem: variants.includes('motion-safe') ? null : '過渡沒有寫在 motion-safe: 底下(減少動態時要直接換,不靠 motion-reduce:duration-0)' })
      }
      // inline style 物件:`transition: 'height 200ms ease'` / `transitionProperty: 'width'`
      for (const m of line.matchAll(/(?<![\w-])(transition(?:Property)?)\s*:\s*(['"`])([^'"`]*)\2/g)) {
        const props = m[3].split(',').map((p) => p.trim().split(/\s+/)[0])
        if (!isSized(props)) continue
        judge({ file: f.path, where, base: `style ${m[1]}`, label: `style ${m[1]}: '${m[3]}'`,
          easeProblem: m[3].includes(STANDARD) ? null : '曲線不是這顆',
          safeProblem: 'inline style 的過渡寫不進 motion-safe:(減少動態時要直接換),改寫成 class' })
      }
    })
  }
  // DS 的 CSS 檔:`transition` / `transition-property` 宣告;曲線看同一個規則區塊,motion-safe 看外層有沒有 no-preference 的媒體查詢
  for (const f of cssFiles) {
    const text = codeOf(f)
    for (const m of text.matchAll(/(?<![\w-])(transition(?:-property)?)\s*:\s*([^;{}]+)/g)) {
      const props = m[2].split(',').map((p) => p.trim().split(/\s+/)[0])
      if (!isSized(props)) continue
      const headers = []
      let head = 0
      for (let k = 0; k < m.index; k++) {
        if (text[k] === '{') { headers.push(text.slice(head, k).trim()); head = k + 1 }
        else if (text[k] === '}') { headers.pop(); head = k + 1 }
        else if (text[k] === ';') head = k + 1
      }
      const open = text.lastIndexOf('{', m.index)
      const close = text.indexOf('}', m.index)
      const block = text.slice(open + 1, close === -1 ? text.length : close)
      judge({ file: f.path, where: `${f.path}:${text.slice(0, m.index).split('\n').length}`, base: `css ${m[1]}`, label: `${m[1]}: ${m[2].trim()}`,
        easeProblem: block.includes(STANDARD) ? null : '曲線不是這顆',
        safeProblem: headers.some((h) => /prefers-reduced-motion\s*:\s*no-preference/.test(h)) ? null : '過渡沒有包在 @media (prefers-reduced-motion: no-preference) 底下' })
    }
  }
  for (const x of EXEMPT) {
    if (!exemptHits.has(x)) m7.push(`${x.file} 例外登記過期:找不到 ${x.base}(理由:${x.why})`)
    const basis = specFiles.find((s) => s.path === x.basis.file)
    if (!basis || !basis.text.includes(x.basis.quote)) m7.push(`${x.file} 例外的依據不在 ${x.basis.file} 了(找不到「${x.basis.quote}」)—— 規格改了,這筆例外要重判`)
  }
  if (sized === 0) instrument.push('M7 掃不到任何寬 / 高 / 內距的過渡 —— 什麼都沒驗到')
  ck('M7', m7.length === 0, `在畫面上變化一律 ${STANDARD}、只在 motion-safe: 底下過渡(原地展開 SSOT 2 個常數 + 元件裡 ${sized} 處寬 / 高 / 內距過渡,含 transition-all、inline style、CSS;例外 ${EXEMPT.length} 處附理由與規格依據句)`, m7)
}

// ── M8 ───────────────────────────────────────────────────────────────────────
{
  const file = 'tokens/motion/overlay-motion.ts'
  const mutate = SELFTEST ? mutantFor(ROOT, file, (src) => `${src}\ndocument.addEventListener('animationstart', () => {}, true)\n`) : undefined
  // 兩種觀察器都裝假的:只看有沒有觀察器、不看有沒有 document 就往下做的寫法才會被抓到
  const FAKES = ['IntersectionObserver', 'ResizeObserver']
  const had = FAKES.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)])
  try {
    const code = await bundleDsHarness({ root: ROOT, harness: `import * as DS from '@/design-system/index'\nexport const count = Object.keys(DS).length`, harnessName: 'load-without-document.ts', mutate, platform: 'node', format: 'cjs' })
    mutate?.assertApplied()
    if (typeof document !== 'undefined') throw new InstrumentError('這個環境有 document,量不到')
    for (const name of FAKES) globalThis[name] = class { observe() {} unobserve() {} disconnect() {} }
    const mod = { exports: {} }
    let thrown = null
    try { new Function('module', 'exports', 'require', code)(mod, mod.exports, createRequire(join(ROOT, 'package.json'))) } catch (error) { thrown = error }
    if (!thrown && !(mod.exports.count > 0)) instrument.push('M8 整包載入後沒有任何匯出 —— 什麼都沒驗到')
    ck('M8', !thrown, `整包在有 IntersectionObserver 與 ResizeObserver、沒有 document 的環境載入不丟錯(${mod.exports.count ?? 0} 個匯出)`, thrown ? [`${SELFTEST ? '__selftest__/' : 'packages/design-system/src/'}${file} 載入就丟:${thrown.message}`] : [])
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    instrument.push(`M8 ${error.message}`)
  } finally {
    for (const [name, own] of had) if (own) Object.defineProperty(globalThis, name, own); else delete globalThis[name]
  }
}

// ── 判定 ─────────────────────────────────────────────────────────────────────
for (const r of results) {
  console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.msg}`)
  for (const d of r.detail.slice(0, 40)) console.log(`    ${d}`)
  if (r.detail.length > 40) console.log(`    …另 ${r.detail.length - 40} 筆`)
}
if (instrument.length) {
  for (const line of instrument) console.error(`✗ INSTRUMENT-FAIL ${line}`)
  process.exit(2)
}
if (SELFTEST) {
  // 每一條都要紅在**注入的那一筆**上(__selftest__/…),不是紅在 repo 本來就有的問題上 —— 後者證明不了量具抓得到這個形狀
  // 同一條注入了好幾種舊形狀的,每一種都要點名到(只紅其中一種 = 另一種量具沒在量)
  const REQUIRED = { M3: ['styles/base-before', 'tokens/motion/motion.css', 'tokens/motion/motion-343c3763'], M3b: ['motion-without-own-keyframes', 'own-keyframes-with-filter', 'own-animate-timing-drift', 'tokens/motion/plugin-keyframe', 'agent-panel-before'], M2b: ['hold-visible', 'tokens/motion/exit-without-hold', 'hover-card.tsx'], M6a: ['tree-chevron-before', 'select-chevron-before', 'accordion-trigger-before'], M6b: ['tree-chevron-before', 'select-chevron-before'], M6c: ['accordion-trigger-before', 'sidebar-chevron-ancestor'], M6e: ['sidebar-chevron-wrong-set.tsx:1 用錯箭頭常數', 'unregistered-chevron.tsx:1 未登記', 'removed-chevron.tsx#removed 登記過期', 'line-registered.tsx:1 用行號登記', 'renamed-chevron.tsx#oldRow 登記過期', 'renamed-chevron.tsx:1 未登記'], M7: ['after-comment-mark-in-string.tsx:2 transition-[width]:曲線 ease-linear', 'sidebar-width-before.tsx:1 transition-[width]:曲線 ease-linear', 'sidebar-width-before.tsx:1 transition-[width]:過渡沒有寫在 motion-safe:', 'carousel-dot-before.tsx:1 transition-[width]:曲線沒有寫', 'tokens/motion/indicator-150.ts disclosureIndicatorMotion 的曲線是 ease-out', 'progress-fill-before.tsx:1 transition-all:曲線沒有寫', 'progress-fill-before.tsx:1 transition-all:過渡沒有寫在 motion-safe:', 'arbitrary-all-before.tsx:1 motion-safe:[transition:all_200ms_ease-in-out]:曲線不是這顆', 'arbitrary-property-before.tsx:1 motion-safe:[transition-property:max-height]:曲線 ease-out', 'inline-style-before.tsx:1 style transition: \'height 200ms ease\':曲線不是這顆', 'inline-style-before.tsx:1 style transition: \'height 200ms ease\':inline style 的過渡寫不進 motion-safe:', 'styles/panel-before.css:2 transition: max-height 200ms ease:曲線不是這顆', 'styles/panel-before.css:2 transition: max-height 200ms ease:過渡沒有包在 @media', 'exempt-twice.tsx:2 transition-all:例外登記只涵蓋', 'exempt-no-basis.tsx 例外的依據不在'] }
  const missed = ['M1a', 'M1b', 'M1c', 'M2', 'M2b', 'M3', 'M3b', 'M4', 'M5', 'M6a', 'M6b', 'M6c', 'M6d', 'M6e', 'M7', 'M8'].filter((id) => {
    const r = results.find((x) => x.id === id)
    return !r || r.ok || !r.detail.some((d) => d.includes('__selftest__/')) || (REQUIRED[id] ?? []).some((k) => !r.detail.some((d) => d.includes(`__selftest__/${k}`)))
  })
  if (missed.length === 0) { console.log('\n✓ selftest:注入的舊形狀讓 M1a / M1b / M1c / M2 / M2b / M3 / M3b / M4 / M5 / M6a / M6b / M6c / M6d / M6e / M7 / M8 全紅,量具會紅'); process.exit(0) }
  console.log(`\n✗ selftest:${missed.join(', ')} 沒有紅 —— 那幾條量具沒在量它宣稱的東西`)
  process.exit(1)
}
const failed = results.filter((r) => !r.ok)
if (failed.length) { console.log(`\n✗ 開合動畫 SSOT:${failed.length} 條不符`); process.exit(1) }
console.log('\n✓ 開合動畫 SSOT:只住在 tokens/motion、一律 motion-safe、打開判準 = 不是 closed、關閉保持最後一格、不重宣告外掛動畫、時長綁 token、規格與 token 同值、旋轉箭頭用的是消費者表登記的那一組箭頭常數(原地展開 / 浮層)且箭頭常數與內容同一份時長與曲線、沒有 document 也載得進來')
