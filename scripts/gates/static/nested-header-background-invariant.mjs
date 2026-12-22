#!/usr/bin/env node
/**
 * @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#6. Background ownership 「**核心原則**:Header 自身**不該畫 bg**。bg 永遠屬於「header 所在 surface 層」的職責。」
 * @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#6. Background ownership 「**transparent**(不傳 bg className,繼承 parent)」
 * @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#6. Background ownership 「**Overlay header**(Dialog / Sheet / Popover)| **transparent**」
 * nested-header-background-invariant — 設計系統元件裡的巢狀標頭不自畫底色
 *
 * @gate-contract
 *   保證: packages/design-system/src/{components,patterns}/** 的元件原始碼(不含 *.stories.tsx、*.test.tsx 與 _demo / stories-helpers
 *         範例輔助)裡,<ChromeHeader> / <SurfaceHeader> 的 className 不帶任何 bg-* 底色 utility —— 含帶前綴的寫法(dark:、data-[…]:、
 *         md: 等,BL-200 正是只在深色出現的病;也含強制優先的 !bg-* / bg-*!);只有兩種不算:互動前綴(hover / focus / focus-visible /
 *         focus-within / active,及 group- / peer- 版)是互動回饋、不是這一層的面;子孫前綴(*: / **: / [&_x]: / [&>x]: 這類)畫的是
 *         標頭裡的子元素、不是標頭本身。元件內建的標頭一律坐在元件
 *         自己的面上(巢狀),底色屬於那一層(header-canonical.spec.md「6. Background ownership」nested / overlay = transparent)。
 *         例外只准「標頭本身就是那一層」(例:FileViewer 的 chrome 坐在透明的全螢幕浮層上):同一個開標籤內寫
 *         `@header-bg-owner: <理由>` 註解,理由至少 12 字。
 *   紅: 任一元件的 ChromeHeader / SurfaceHeader 開標籤 className 含 bg-*(含 cn(...) 內的字串、條件式字串)而沒有例外註解,
 *       或例外註解沒寫理由 → 逐筆指名 檔:行 → exit 1。selftest 注入「AgentPanel 標頭 bg-surface」(BL-200 修前原樣)等合成違規必須被抓到。
 *   綠: 現況 0 筆;selftest 的合格案例(無底色、互動前綴的底色、子元素的底色、註解裡的字、帶理由的例外)不得誤報 → exit 0。
 *
 * 為什麼(BL-200,2026-12-02):AgentPanel 標頭自畫 bg-surface、疊在已是 bg-surface(並排)/ bg-surface-raised(浮層)的面板上;
 * dark 的 --surface 是半透明 white-a08 → 兩層疊起來,標頭比內容亮。規則 6 早在 2026-05-20 寫好(app-shell aside 同一病),
 * 但沒有機械面,同一病在 AgentPanel 再犯(meta-patterns「同一條規則重犯 → 補強制面」)。
 * 頁面最上層的標頭(坐在 canvas 上)要自畫 bg-surface 是合法的,但那是產品 / 範例組出來的(stories、_demo-helpers、apps),
 * 不在本閘範圍 —— 設計系統元件內建的標頭沒有坐在 canvas 上的。
 *
 * 用法: node scripts/gates/static/nested-header-background-invariant.mjs [--selftest]
 */
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const ROOT = path.resolve(import.meta.dirname, '../../..')
const SCOPE = ['packages/design-system/src/components', 'packages/design-system/src/patterns']
const TAGS = ['ChromeHeader', 'SurfaceHeader']
const ESCAPE = /@header-bg-owner:\s*(\S.*)/
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「現有唯一一條例外的理由 60 字以上,門檻 12 字」
const MIN_REASON = 12

/** 開標籤:從 `<Tag` 起,配對 {} 與字串,讀到屬於這個標籤的 `>` 為止(className 常是多行 cn(...))。 */
function openingTags(src, tag) {
  const out = []
  const re = new RegExp(`<${tag}\\b`, 'g')
  let m
  while ((m = re.exec(src))) {
    let depth = 0
    let quote = null
    let i = m.index + 1
    for (; i < src.length; i++) {
      const c = src[i]
      if (quote) {
        if (c === '\\') { i++; continue }
        if (c === quote) quote = null
        continue
      }
      if (c === '"' || c === "'" || c === '`') { quote = c; continue }
      if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth === 0) break
    }
    out.push({ index: m.index, text: src.slice(m.index, i + 1) })
  }
  return out
}

/**
 * 底色 utility:一個 class 字(可帶任意變體前綴,例 dark:bg-surface、data-[state=open]:bg-surface-raised、md:bg-[var(--x)];
 * 可帶強制優先的 !,前 !bg-x 或後 bg-x!);bg-transparent 不算;前綴裡有互動變體(INTERACTIVE)或子孫變體(DESCENDANT)的不算 ——
 * 前者是滑過 / 聚焦 / 按下時的回饋,後者畫在標頭裡的子元素上,都不是這一層的面。
 * 2026-12-02 前只認沒有前綴的 bg-*(規格核對抓到:dark:bg-surface 0 筆,而 BL-200 正是深色才看得到的病);
 * 第二輪核對再抓到 !bg-surface 漏、[&_svg]:bg-surface 誤報,一併補上。
 */
const BG = /(?:^|[\s'"`])((?:[^\s'"`:]+:)*!?bg-(?!transparent\b)[\w[\]()\-/.%]+)/g
const INTERACTIVE = /^(?:group-|peer-)?(?:hover|focus|focus-visible|focus-within|active)$/
const DESCENDANT = /^(?:\*{1,2}|\[&[_>~+].*\])$/
/** 依最外層冒號切變體(方括號裡的冒號不算,例 [&:hover]),最後一段是 utility 本身。 */
function variantsOf(cls) {
  const parts = []
  let depth = 0
  let cur = ''
  for (const ch of cls) {
    if (ch === '[') depth++
    else if (ch === ']') depth--
    if (ch === ':' && depth === 0) { parts.push(cur); cur = '' } else cur += ch
  }
  return parts
}
const isSurfaceBg = (cls) => !variantsOf(cls).some((variant) => INTERACTIVE.test(variant) || DESCENDANT.test(variant))

export function checkSource(src, file = '<source>') {
  const issues = []
  for (const tag of TAGS) {
    for (const { index, text } of openingTags(src, tag)) {
      const line = src.slice(0, index).split('\n').length
      // 註解裡提到的 class(「不用 bg-surface」這類說明)不是 className;只看去掉註解後的開標籤。
      if (!text.includes('bg-')) continue
      const code = maskComments(src, { path: file }).slice(index, index + text.length)
      const bgs = [...code.matchAll(BG)].map((m) => m[1]).filter(isSurfaceBg)
      if (!bgs.length) continue
      const escape = ESCAPE.exec(text)
      if (escape) {
        if (escape[1].trim().length < MIN_REASON) issues.push(`${file}:${line} <${tag}> 的 @header-bg-owner 例外沒寫理由(至少 ${MIN_REASON} 字)`)
        continue
      }
      issues.push(`${file}:${line} <${tag}> 自畫底色 ${bgs.join(' ')} —— 元件內建標頭是巢狀,底色屬於所在的那一層(header-canonical.spec.md「6. Background ownership」);標頭本身就是那一層才加 @header-bg-owner: <理由>`)
    }
  }
  return issues
}

function scopeFiles() {
  const listed = splitNulPaths(execFileSync('git', ['ls-files', '-z', '--', ...SCOPE], { cwd: ROOT, encoding: 'utf8' }))
  return listed.filter((f) => f.endsWith('.tsx')
    && !/\.(stories|test)\.tsx$/.test(f)
    && !/(^|\/)_demo[-\w]*\.tsx$/.test(f)
    && !f.includes('/stories-helpers/'))
}

function selftest() {
  const cases = [
    { n: 'BL-200 修前原樣:cn(\'… bg-surface\', className)= 該抓', src: `<ChromeHeader ref={ref} className={cn('gap-[var(--layout-space-loose)] bg-surface', className)} {...props}>`, e: 1 },
    { n: '多行 cn 裡的 bg-surface-raised = 該抓', src: `<SurfaceHeader\n  className={cn(\n    'px-4',\n    'bg-surface-raised',\n  )}\n>`, e: 1 },
    { n: '條件式 bg-[var(--x)] = 該抓', src: `<ChromeHeader className={open ? 'bg-[var(--surface)]' : ''}>`, e: 1 },
    { n: '只在深色畫的 dark:bg-surface = 該抓(BL-200 那種病的另一種寫法)', src: `<ChromeHeader className={cn('gap-2 dark:bg-surface', className)}>`, e: 1 },
    { n: '狀態前綴 data-[state=open]:bg-surface-raised = 該抓', src: `<SurfaceHeader className="px-4 data-[state=open]:bg-surface-raised">`, e: 1 },
    { n: '斷點前綴 md:bg-[var(--surface)] = 該抓', src: `<ChromeHeader className="md:bg-[var(--surface)]">`, e: 1 },
    { n: '強制優先 !bg-surface / dark:!bg-surface / bg-surface! = 該抓', src: `<ChromeHeader className="!bg-surface">`, e: 1 },
    { n: '深色強制優先 dark:!bg-surface = 該抓', src: `<SurfaceHeader className="px-4 dark:!bg-surface">`, e: 1 },
    { n: 'Tailwind v4 後綴 bg-surface! = 該抓', src: `<ChromeHeader className="bg-surface!">`, e: 1 },
    { n: '屬性字串裡有註解記號(網址、image/*),底色寫在它後面 = 該抓', src: `<ChromeHeader data-href="https://example.com" data-accept="image/*" className="bg-surface" />\n/* 說明 */`, e: 1 },
    { n: '例外沒寫理由 = 該抓', src: `<ChromeHeader\n  // @header-bg-owner: 短\n  className="bg-surface-raised" />`, e: 1 },
    { n: '無底色 = 合格', src: `<ChromeHeader ref={ref} className={cn('gap-[var(--layout-space-loose)]', className)} {...props}>`, e: 0 },
    { n: '互動回饋 hover:bg-* / focus-visible:bg-* / group-hover:bg-* = 合格', src: `<ChromeHeader className="hover:bg-neutral-hover focus-visible:bg-neutral-hover group-hover:bg-neutral-hover">`, e: 0 },
    { n: '深色的互動回饋 dark:hover:bg-* = 合格', src: `<ChromeHeader className="dark:hover:bg-neutral-hover">`, e: 0 },
    { n: '子孫前綴 [&_svg]:bg-* / *:bg-* 畫的是子元素 = 合格', src: `<ChromeHeader className="[&_svg]:bg-surface *:bg-surface [&>button]:bg-surface">`, e: 0 },
    { n: 'bg-transparent / !bg-transparent = 合格', src: `<SurfaceHeader className="!bg-transparent">`, e: 0 },
    { n: 'bg-transparent = 合格', src: `<SurfaceHeader className="bg-transparent px-4">`, e: 0 },
    { n: '子元素的 bg-* 不算標頭底色 = 合格', src: `<ChromeHeader className="gap-2"><span className="bg-surface" /></ChromeHeader>`, e: 0 },
    { n: '註解裡提到 bg-surface 不算 className = 合格', src: `<ChromeHeader\n  // 不用 bg-surface(dark 半透明)\n  className={cn('gap-2' /* 也不用 bg-canvas */)} />`, e: 0 },
    { n: '帶理由的例外 = 合格', src: `<ChromeHeader\n  // @header-bg-owner: 全螢幕浮層外層透明,這一列 chrome 本身就是 raised 那一層\n  className={cn('bg-surface-raised')} />`, e: 0 },
  ]
  let bad = 0
  for (const t of cases) {
    const got = checkSource(t.src).length
    if (got !== t.e) { bad++; console.error(`❌ selftest「${t.n}」期望 ${t.e} 得 ${got}`) }
  }
  return { ok: bad === 0, total: cases.length }
}

if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  if (args.some((a) => a !== '--selftest')) {
    console.error('usage: node scripts/gates/static/nested-header-background-invariant.mjs [--selftest]')
    process.exit(2)
  }
  const { ok, total } = selftest()
  if (args.includes('--selftest')) {
    if (!ok) process.exit(1)
    console.log(`✅ nested-header-background-invariant selftest ${total}/${total}(合成違規全被抓到、合格案例不誤報)`)
    process.exit(0)
  }
  if (!ok) process.exit(2)
  const files = scopeFiles()
  if (files.length < 50) {
    console.error(`INSTRUMENT-FAIL nested-header-background-invariant:範圍內只收到 ${files.length} 個元件檔(< 50),git ls-files 沒拿到資料`)
    process.exit(2)
  }
  const issues = files.flatMap((f) => checkSource(readFileSync(path.join(ROOT, f), 'utf8'), f))
  if (issues.length) {
    console.error(`❌ nested-header-background-invariant:${issues.length} 筆`)
    for (const i of issues) console.error(`   - ${i}`)
    process.exit(1)
  }
  console.log(`✅ nested-header-background-invariant PASS(${files.length} 個元件檔,ChromeHeader / SurfaceHeader 無自畫底色;selftest ${total}/${total})`)
}
