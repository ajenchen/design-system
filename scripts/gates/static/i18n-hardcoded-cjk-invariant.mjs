#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/ui-development.md#i18n:出貨元件畫面上的中文 「出貨的 DS 原始碼裡,畫面看得到或讀屏念得到的中文(可見文字、`aria-label`、`title`、`placeholder`)一律是某個 `I18nProvider` 鍵的 DS 預設 —— 寫在 `t('<componentKey>', '<鍵>', 預設)` 的第三個參數,或寫在交給 `resolveI18nLabels` / `useI18nLabels` 的預設字物件裡;給寫程式的人看的字(`console.*`、丟出的錯誤、開發模式區塊)不算。」
 * @gate-contract
 *   保證: 出貨的 DS 原始碼(從套件入口經 import 走得到的檔;stories / stories-helpers / `_` 開頭的 demo 與探針 / 只有 stories 引用的量測面板都走不到)
 *         裡,畫面看得到或讀屏念得到的中文(字串、模板片段、JSX 文字 —— aria-label / title / placeholder / 可見文字都在內)一律是某個
 *         I18nProvider 鍵的 DS 預設:寫在 t('<componentKey>', '<鍵>', 預設) 的第三個參數裡,或寫在交給 resolveI18nLabels / useI18nLabels
 *         的預設字物件裡(lib/i18n/README.md「Fallback chain」)。修前 357 處 P / H 類(研究 158 第 1 節)沒有任何換字管道或只能每個呼叫點傳參數,
 *         英文產品畫面默默出現中文(BL-087 (b),0.1.0-beta.158)。
 *         給寫程式的人看的字不算:console.* 的參數(含只轉交給 console 的包裝函式)、throw / new XxxError(…)、`if (process.env.NODE_ENV !== 'production')`
 *         區塊、`xxxMeta = { component: … }`;語法位置判不出的以同行或上一行 `i18n-dev-only: <理由>` 標記(理由必填,每次執行印出全部標記數)。
 *   紅: 出貨檔裡任何一處不在預設字範圍、也不是開發者訊息的中文 → 指名 檔:行 與字並紅;鍵讀不出來(動態鍵、型別衝突)→ 紅。
 *       `--selftest` 在暫存合成樹上逐一造:元件 aria-label 寫死中文、title 寫死、JSX 可見文字寫死、預設字物件沒交給解析函式、
 *       i18n-dev-only 沒寫理由 —— 每一種都必須紅;並造該綠的:t() 預設、交給 useI18nLabels 的預設字物件(含 `...` 展開別檔的)、console / Error / 開發模式區塊 /
 *       只轉交 console 的包裝函式、componentMeta、stories 檔、沒有出貨檔 import 的 `_demo` 檔、有理由的 i18n-dev-only —— 每一種都必須綠。
 *         預設字裡的數字參數直接插進句子(`已選 ${n} 項`,沒經 lib/format-count.ts `formatCount`)→ 紅:四位數起會沒有千分位逗號(lib/i18n/README.md
 *         「帶參數的句子 = 函式」;user 2026-12-23「加，現在做一做」,BL-875)。編號(週數)不加,寫 `String(…)` → 綠。對照組:t() 預設與預設字物件各一種直接插 → 紅,經 formatCount → 綠。
 *   綠: 現行原始碼 0 處寫死、0 個讀不出的鍵、0 個沒加千分位的數字。
 *
 * 用法:
 *   node scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs                       判定(全部出貨檔)
 *   node scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs --files=<片段>,<片段>   只看路徑含這些片段的檔(開發時自查用;CI 不帶)
 *   node scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs --selftest            對照組
 */
import { DS_ROOT, bareNumbersInDefaults, collectCatalog, devMarkerReason, loadProgram, makeSyntheticDs, scanHardcodedCjk, shippedFiles } from '../../lib/i18n-catalog.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

export function run(dsRoot = DS_ROOT, filter = null) {
  const program = loadProgram({ dsRoot })
  const cat = collectCatalog(program, { dsRoot })
  let files = shippedFiles(program, dsRoot)
  if (filter) files = files.filter((sf) => filter.some((f) => sf.fileName.includes(f)))
  const violations = scanHardcodedCjk(program, cat.defaultRanges, { dsRoot, files, checker: cat.checker })
  const markers = []
  for (const sf of files) sf.text.split('\n').forEach((l, i) => { const reason = devMarkerReason(l); if (reason !== undefined) markers.push({ file: sf.fileName, line: i + 1, reason }) })
  const blankMarkers = markers.filter((m) => !m.reason)
  const bareNumbers = bareNumbersInDefaults(program, cat.defaultRanges, { dsRoot, files, checker: cat.checker })
  return { violations, errors: cat.errors, markers, blankMarkers, bareNumbers }
}

function selftest() {
  const ENTRY = { 'src/index.ts': "export * from './components/Foo/index'\n" }
  const tree = (fooTsx, extra = {}) => makeSyntheticDs({
    ...ENTRY,
    'src/components/Foo/index.ts': "export * from './foo'\n",
    'src/components/Foo/foo.tsx': `import { useI18n, useI18nLabels } from '@/design-system/lib/i18n/i18n-context'\n${fooTsx}\n`,
    ...extra,
  })
  const red = (name, src, extra) => ({ name, expect: 'red', root: tree(src, extra) })
  const green = (name, src, extra) => ({ name, expect: 'green', root: tree(src, extra) })
  const cases = [
    red('元件 aria-label 寫死中文', "export const A = () => <button aria-label=\"關閉\" />"),
    red('title 寫死中文', "export const A = () => <span title=\"說明\" />"),
    red('JSX 可見文字寫死中文', 'export const A = () => <p>沒有資料</p>'),
    red('模板字串寫死中文(帶參數)', 'export const A = ({ n }: { n: number }) => <p aria-label={`已選 ${n} 項`} />'),
    red('預設字物件沒交給解析函式', "const DEFAULTS = { title: '篩選' }\nexport const A = () => <p>{DEFAULTS.title}</p>"),
    red('i18n-dev-only 沒寫理由', "export const A = () => <p aria-label={'關閉' /* i18n-dev-only: */} />"),
    green('t() 第三個參數', "export const A = () => { const { t } = useI18n(); return <button aria-label={t('foo', 'close', '關閉')} /> }"),
    green('t() 第三個參數用方括號取值(鍵名有連字號)', "const DEFAULTS = { status: { 'do-not-disturb': '請勿打擾' } }\nexport const A = () => { const { t } = useI18n(); return <p>{t('foo', 'dnd', DEFAULTS.status['do-not-disturb'])}</p> }"),
    red('方括號取值但沒交給 t()', "const DEFAULTS = { status: { 'do-not-disturb': '請勿打擾' } }\nexport const A = () => <p>{DEFAULTS.status['do-not-disturb']}</p>"),
    red('t() 預設的數字直接插進句子(沒有千分位)', "export const A = ({ n }: { n: number }) => { const { t } = useI18n(); return <p>{t('foo', 'count', (c: number) => `已選 ${c} 項`)(n)}</p> }"),
    red('預設字物件的數字直接插進句子(參數型別來自介面)', "interface L { count: (n: number) => string }\nconst D: L = { count: (n) => `已選 ${n} 項` }\nexport const A = () => { const l = useI18nLabels('foo', D); return <p>{l.count(1)}</p> }"),
    green('t() 的函式預設', "const formatCount = (v: number) => v.toLocaleString('zh-TW')\nexport const A = ({ n }: { n: number }) => { const { t } = useI18n(); return <p>{t('foo', 'count', (c: number) => `已選 ${formatCount(c)} 項`)(n)}</p> }"),
    green('編號(週數)不加千分位,寫 String(…) 講明', "export const A = ({ n }: { n: number }) => { const { t } = useI18n(); return <p>{t('foo', 'week', (c: number) => `第 ${String(c)} 週`)(n)}</p> }"),
    green('交給 useI18nLabels 的預設字物件(含 ... 展開別檔)', "import { BASE } from './base'\nconst DEFAULTS = { ...BASE, title: '篩選' }\nexport const A = () => { const l = useI18nLabels('foo', DEFAULTS); return <p>{l.title}{l.close}</p> }",
      { 'src/components/Foo/base.ts': "export const BASE = { close: '關閉' }\n" }),
    green('console / Error / 開發模式區塊 / 只轉交 console 的包裝', [
      "const warn = (m: string) => console.warn(`[Foo] ${m}`)",
      "export function A(x: number) {",
      "  if (x < 0) throw new Error('x 必須是正數')",
      "  console.error('不支援')",
      "  warn('題數 1–3')",
      "  if (process.env.NODE_ENV !== 'production') { const msg = '只在開發模式'; void msg }",
      '  return null',
      '}',
    ].join('\n')),
    green('componentMeta', "export const fooMeta = { component: 'Foo', variants: { a: { purpose: '主要動作' } } }"),
    green('stories 檔', 'export const A = 1', { 'src/components/Foo/foo.stories.tsx': 'export const S = () => <p>範例文字</p>\n' }),
    green('沒有出貨檔 import 的 _demo 檔', 'export const A = 1', { 'src/components/Foo/_demo.tsx': 'export const D = () => <p>示範</p>\n' }),
    green('有理由的 i18n-dev-only', "// i18n-dev-only: 只回傳給 Error 的原因字串\nexport const reason = (): string => '寬度必須是正數'"),
  ]
  let ok = true
  for (const c of cases) {
    const r = run(c.root)
    const isRed = r.violations.length > 0 || r.errors.length > 0 || r.blankMarkers.length > 0 || r.bareNumbers.length > 0
    const pass = (c.expect === 'red') === isRed
    ok &&= pass
    console.log(`${pass ? '✅' : '❌'} ${c.expect === 'red' ? '該紅' : '該綠'}:${c.name}${pass ? '' : `(實得 ${isRed ? '紅' : '綠'}:${JSON.stringify(r.violations)})`}`)
  }
  console.log(ok ? `\n✓ selftest:${cases.length} 格全對(該紅的紅、該綠的綠)` : '\n✗ selftest 失敗')
  process.exit(ok ? 0 : 1)
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.includes('--selftest')) selftest()
  else {
    const filter = process.argv.find((a) => a.startsWith('--files='))?.slice(8).split(',').filter(Boolean) ?? null
    const r = run(DS_ROOT, filter)
    for (const e of r.errors) console.error(`✗ 鍵讀不出來:${e}`)
    for (const m of r.blankMarkers) console.error(`✗ i18n-dev-only 沒寫理由:${m.file}:${m.line}`)
    for (const v of r.violations) console.error(`✗ ${v.file}:${v.line}  ${v.text}`)
    for (const v of r.bareNumbers) console.error(`✗ ${v.file}:${v.line}  數字 ${v.text} 沒加千分位 → 改成 \${formatCount(…)}(lib/format-count.ts)`)
    if (r.violations.length || r.errors.length || r.blankMarkers.length || r.bareNumbers.length) {
      console.error(`\n✗ i18n-hardcoded-cjk:${r.violations.length} 處寫死中文、${r.errors.length} 個讀不出的鍵、${r.blankMarkers.length} 個沒寫理由的 i18n-dev-only、${r.bareNumbers.length} 個沒加千分位的數字`)
      console.error('  修法:改成 t(\'<componentKey>\', \'<鍵>\', 中文預設) 或放進交給 useI18nLabels / resolveI18nLabels 的預設字物件(lib/i18n/README.md「元件內部」)')
      process.exit(1)
    }
    console.log(`✓ i18n-hardcoded-cjk:出貨檔沒有寫死的中文(i18n-dev-only 標記 ${r.markers.length} 處,皆有理由)`)
  }
}
