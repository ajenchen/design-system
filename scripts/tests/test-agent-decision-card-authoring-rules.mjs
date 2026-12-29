#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/AgentPanel/agent-decision-card.spec.md#產題守則 「題目=一句完整問句」
 * @gate-contract
 *   保證: AgentDecisionCard 開發期的產題提醒(agent-panel.tsx `warnDecisionRules`)全形、半形標點都認得(BL-1060):
 *         題目用「?」或「？」結尾都算完整問句,不提醒;選項以全形或半形標點結尾、寫了「(建議)」或「（建議）」,都各提醒一次。
 *         正式建置一則都不提醒。
 *   紅: 對照組把判斷改回只認半形(修前寫法)→ 全形那幾格必紅。
 *   綠: node --test 全過。純靜態(esbuild 打包 DS 原始碼 + react-dom/server),不開瀏覽器、不讀時間。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const option = (label, i) => ({ value: `o${i}`, label, description: '版本說明立刻寄給訂閱者' })
const question = (label, options = ['現在發布', '週五發布']) => [{ id: 'when', label, options: options.map(option) }]
/** [情況, 題目, 要提醒幾則]。選項那幾格的題目一律半形問號:對照組會連全形問號一起誤報,混在一起則數會剛好湊對。 */
const CASES = [
  ['題目以全形問號結尾', question('什麼時候發布？'), 0],
  ['題目以半形問號結尾', question('什麼時候發布?'), 0],
  ['題目不是問句', question('發布時間'), 1],
  ['選項以全形標點結尾(三種)', question('什麼時候發布?', ['現在發布，', '週五發布；', '月底發布！']), 3],
  ['選項以半形標點結尾(三種)', question('什麼時候發布?', ['現在發布,', '週五發布;', '月底發布!']), 3],
  ['選項自己寫了全形的（建議）', question('什麼時候發布?', ['現在發布（建議）', '週五發布']), 1],
  ['選項自己寫了半形的(建議)', question('什麼時候發布?', ['現在發布(建議)', '週五發布']), 1],
]
const PROBE = `import { renderToStaticMarkup } from 'react-dom/server'
import { AgentDecisionCard } from '@/design-system/components/AgentPanel/agent-panel'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
export function run(cases) {
  const real = console.warn
  try {
    return cases.map((questions) => {
      const said = []
      console.warn = (message) => { if (String(message).startsWith('[AgentDecisionCard]')) said.push(String(message)) }
      renderToStaticMarkup(<TooltipProvider><AgentDecisionCard questions={questions} onSubmit={() => {}} onCancel={() => {}} /></TooltipProvider>)
      return said
    })
  } finally { console.warn = real }
}
`
/** 修前寫法:只認半形 */
const halfWidthOnly = (source) => {
  let next = source
  for (const [now, before] of [['/[?？]$/', '/[?]$/'], ['/[,，;；.。!！]$/', '/[,;.!]$/'], ['/\\(建議\\)|（建議）|', '/\\(建議\\)|']]) {
    assert.equal(next.split(now).length, 2, `對照組錨點要剛好一處:${now}`)
    next = next.replace(now, () => before)
  }
  return next
}
async function counts(name, { mode = 'development', mutate } = {}) {
  mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
  await build({
    stdin: { contents: PROBE, resolveDir: ROOT, loader: 'tsx', sourcefile: 'agent-decision-card-authoring-probe.tsx' },
    bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', logLevel: 'silent',
    tsconfig: join(ROOT, 'tsconfig.app.json'), loader: { '.css': 'empty' }, define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
    minifyWhitespace: true, legalComments: 'none',
    banner: { js: "import { createRequire as __probeRequire } from 'node:module'; const require = __probeRequire(import.meta.url);" },
    plugins: mutate ? [{ name: 'half-width-only', setup: (b) => b.onLoad({ filter: /AgentPanel[\\/]agent-panel\.tsx$/ }, ({ path }) => ({ contents: mutate(readFileSync(path, 'utf8')), loader: 'tsx' })) }] : [],
    outfile: join(ROOT, 'scripts/.gate-bundles', `agent-decision-card-authoring-${name}.mjs`),
  })
  // import() 只准字面字串(scripts/.gate-bundles/README.md)
  const mod = name === 'dev' ? await import('../.gate-bundles/agent-decision-card-authoring-dev.mjs')
    : name === 'prod' ? await import('../.gate-bundles/agent-decision-card-authoring-prod.mjs')
      : await import('../.gate-bundles/agent-decision-card-authoring-half.mjs')
  return mod.run(CASES.map(([, questions]) => questions)).map((said) => said.length)
}

test('development: full-width and half-width punctuation are both recognised', async () => {
  const got = await counts('dev')
  CASES.forEach(([name, , want], i) => assert.equal(got[i], want, `${name}:提醒 ${got[i]} 則,應為 ${want}`))
})
test('production: no authoring reminders', async () => {
  assert.deepEqual(await counts('prod', { mode: 'production' }), CASES.map(() => 0))
})
test('control: recognising half-width only fails every full-width case', async () => {
  const got = await counts('half', { mutate: halfWidthOnly })
  const red = CASES.filter(([, , want], i) => got[i] !== want).map(([name]) => name)
  assert.deepEqual(red, ['題目以全形問號結尾', '選項以全形標點結尾(三種)', '選項自己寫了全形的（建議）'])
})
