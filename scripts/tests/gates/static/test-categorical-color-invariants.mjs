#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: categorical-color-invariants 這支閘在該紅的時候真的會紅(不是恆綠),且現行檔案下是綠的。
 *   紅: 閘對「色相偷換」或「深色 step-2 退回舊公式」任一種注入沒有紅 → 印出哪一組對照失效並 exit 1。
 *   綠: 現況綠、兩組注入都紅、還原後綠。不是抽籤 —— 注入是固定字串替換(色相注入寫回原檔並在 finally 還原;
 *       色階注入寫在暫存目錄、用環境變數指過去,不動 repo 檔),重複跑結果恆等。
 */
// meta-test for categorical-color-invariants — 注入已知違規 → gate 必 exit 1 → 還原(PNG P4.3 gate-meta-test 家族)
// 驗 I1 名實一致(零 offset):map 的 key X 值只能引用 --color-X-*;把 CAT_SUBTLE.blue 的
// bg token 從 --color-blue-1 偷換成 --color-red-1(categorical-vs-semantic 混淆的真實故障模式)
// → gate I1 應抓「引用了 --color-red-*(應為 --color-blue-*)」→ exit 1。finally 還原原檔。
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const run = () => spawnSync(process.execPath, ['--', 'scripts/gates/static/categorical-color-invariants.mjs'], { stdio: 'pipe' }).status ?? 1
let ok = true

// 1) 現況必 PASS
if (run() !== 0) { console.error('✗ baseline run 應 PASS 卻 FAIL'); process.exit(1) }
console.log('✓ baseline PASS')

// 2) 注入違規 → 必 FAIL → 還原
const target = 'packages/design-system/src/tokens/categorical-color.ts'
const NEEDLE = "blue: 'bg-[var(--color-blue-1)] text-[var(--color-blue-7)]',"
const POISON = "blue: 'bg-[var(--color-red-1)] text-[var(--color-blue-7)]',"
const orig = readFileSync(target, 'utf8')
try {
  const mutated = orig.replace(NEEDLE, POISON)
  if (mutated === orig) { console.error('✗ 注入 no-op(NEEDLE 未命中,injection 失效)'); process.exit(1) }
  writeFileSync(target, mutated)
  const code = run()
  if (code === 0) { console.error('✗ 注入違規後 gate 未 FAIL(I1 detection 失效)'); ok = false }
  else console.log('✓ 注入違規被抓(exit ' + code + ')')
} finally {
  writeFileSync(target, orig)
}

// 3) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }
console.log('✓ 還原後 PASS')

// 4) I5 色階順序對照組(2026-09-26):把深色 step-2 換回舊公式(往純黑退 l×0.28)的 primitives 副本
//    —— 寫在暫存目錄、用環境變數指過去,不動 repo 檔 → I5 必紅;原檔 → I5 必綠(上面第 1 步已含)
{
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const prim = readFileSync('packages/design-system/src/tokens/color/primitives.css', 'utf8')
  const darkAt = prim.indexOf('[data-theme="dark"] {'), light = prim.slice(0, darkAt), dark = prim.slice(darkAt)
  const dir = mkdtempSync(join(tmpdir(), 'cat-color-'))
  try {
    for (const [label, from, to, expect] of [
      ['深色 step-2 退回舊公式', '--_c2: l c h / calc(0.18 / l);', '--_c2: calc(l * 0.28) calc(c * 0.65) h;', /✗ I5 \| dark /],
      ['深色漏寫 step-2 公式(接到淺色那一份)', '--_c2: l c h / calc(0.18 / l);', '', /✗ I5 \| dark /],
      ['深色單獨重寫一個色相的 step-2', '--color-blue-6:', '--color-blue-2: oklch(from var(--color-blue-6) calc(l * 0.28) calc(c * 0.65) h);\n  --color-blue-6:', /✗ I5 \| dark blue /],
    ]) {
      if (dark.split(from).length !== 2) { console.error(`✗ I5 注入 no-op(${label}:深色區找不到剛好一處)`); process.exit(1) }
      const file = join(dir, 'primitives.css')
      writeFileSync(file, light + dark.replace(from, to))
      const r = spawnSync(process.execPath, ['--', 'scripts/gates/static/categorical-color-invariants.mjs'], { stdio: 'pipe', env: { ...process.env, CATEGORICAL_COLOR_PRIMITIVES: file } })
      const out = String(r.stdout) + String(r.stderr)
      if ((r.status ?? 1) === 0 || !expect.test(out)) { console.error(`✗ ${label} 後 I5 未紅(色階順序 detection 失效)`); ok = false }
      else console.log(`✓ ${label} → I5 紅`)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// 5) I4 實心底字色原則對照組(2026-11-26):原則是「白字對比不低於綠色 → 白,低於 → 深」,門檻由 primitives 現算。
//    每一組都要「紅」而且「點名對的那一格」;門檻那一行每次都會印,用它證明門檻是現算的(綠色一動,門檻跟著動)。
const { mkdtempSync, rmSync } = await import('node:fs')
const { join } = await import('node:path')
const { tmpdir } = await import('node:os')
const runOut = (env = {}) => {
  const r = spawnSync(process.execPath, ['--', 'scripts/gates/static/categorical-color-invariants.mjs'], { stdio: 'pipe', env: { ...process.env, ...env } })
  return { status: r.status ?? 1, out: String(r.stdout) + String(r.stderr) }
}
const thresholdLine = (out) => (out.match(/^I4 門檻 = .*$/m) ?? [''])[0]
const baselineThreshold = thresholdLine(runOut().out)
if (!/淺 \d\.\d\d \/ 深 \d\.\d\d/.test(baselineThreshold)) { console.error(`✗ 現況印不出門檻行(拿到「${baselineThreshold}」)`); process.exit(1) }

// 2b) 由色相清單產生的兩張表(`perHue`):閘讀的是算出來的值,寫錯一樣要紅 —— 換成別的色相、token 不存在、產生出第三張前景表
for (const [label, needle, poison, expect] of [
  ['產生的淡底表全部接到紅色', '`var(--color-${hue}-1)`', "'var(--color-red-1)'", /✗ I1 \| CAT_SUBTLE_TOKENS\.blue/],
  ['產生的互動表 token 打錯字', '`var(--${hue}-hover)`', '`var(--${hue}-hovr)`', /✗ I3 \| 引用 token --blue-hovr/],
  ['產生出第三張前景表', '/** Avatar style 物件用', "export const CAT_SOLID_INDICATOR = perHue(() => 'var(--on-emphasis-dark)')\n/** Avatar style 物件用", /✗ I4 \| 單一來源.*CAT_SOLID_INDICATOR/],
]) {
  const before = readFileSync(target, 'utf8')
  try {
    const mutated = before.replace(needle, () => poison)
    if (mutated === before) { console.error(`✗ ${label}:注入 no-op(NEEDLE 未命中)`); process.exit(1) }
    writeFileSync(target, mutated)
    const r = runOut()
    if (r.status === 0 || !expect.test(r.out)) { console.error(`✗ ${label} 後閘沒有紅在那一格`); ok = false }
    else console.log(`✓ ${label} → 紅並點名`)
  } finally {
    writeFileSync(target, before)
  }
}

// 5a/5b) 字色放錯桶:turquoise 放回深字(2026-07-16 的錯)、amber 改白字 —— 寫回原檔、finally 還原
for (const [label, needle, poison, expect] of [
  ['turquoise 放回深字', "turquoise: 'bg-[var(--color-turquoise-6)] text-on-emphasis',", "turquoise: 'bg-[var(--color-turquoise-6)] text-on-emphasis-dark',", /✗ I4 \| CAT_SOLID\.turquoise 字色 = 白字/],
  ['amber 改白字', "amber: 'bg-[var(--color-amber-6)] text-on-emphasis-dark',", "amber: 'bg-[var(--color-amber-6)] text-on-emphasis',", /✗ I4 \| CAT_SOLID\.amber 字色 = 深字/],
]) {
  const before = readFileSync(target, 'utf8')
  try {
    const mutated = before.replace(needle, poison)
    if (mutated === before) { console.error(`✗ ${label}:注入 no-op(NEEDLE 未命中)`); process.exit(1) }
    writeFileSync(target, mutated)
    const r = runOut()
    if (r.status === 0 || !expect.test(r.out) || !/user 決定的原則/.test(r.out)) { console.error(`✗ ${label} 後 I4 沒有紅在那一格(或訊息沒寫明是 user 決定的原則)`); ok = false }
    else console.log(`✓ ${label} → I4 紅並點名那一格`)
  } finally {
    writeFileSync(target, before)
  }
}

// 5c/5d) primitives 副本(暫存目錄 + 環境變數,不動 repo 檔)
const primSrc = readFileSync('packages/design-system/src/tokens/color/primitives.css', 'utf8')
const shiftL = (css, hue, delta) => css.replace(new RegExp(`(--color-${hue}-6:\\s*oklch\\()([\\d.]+)`, 'g'), (_, head, l) => `${head}${(+l + delta).toFixed(2)}`)
const tmp = mkdtempSync(join(tmpdir(), 'cat-solid-'))
try {
  // 5c) 綠色調暗到比橘色暗(兩個模式 L −0.10)、橘色仍白 → 門檻上移、orange 該換桶 → 紅,門檻行與現況不同
  const greenDarker = shiftL(primSrc, 'green', -0.10)
  if (greenDarker === primSrc) { console.error('✗ 綠色注入 no-op'); process.exit(1) }
  writeFileSync(join(tmp, 'green.css'), greenDarker)
  const g = runOut({ CATEGORICAL_COLOR_PRIMITIVES: join(tmp, 'green.css') })
  const moved = thresholdLine(g.out)
  if (g.status === 0 || moved === baselineThreshold || !/✗ I4 \| CAT_SOLID\.orange /.test(g.out) || !/✗ I4 \| orange 換桶檢查/.test(g.out)) {
    console.error(`✗ 綠色調暗後門檻沒跟著移或 orange 沒紅(現況「${baselineThreshold}」→ 注入後「${moved}」)`); ok = false
  } else console.log(`✓ 綠色調暗 → 門檻跟著移(「${baselineThreshold}」→「${moved}」),orange 換桶並紅`)

  // 5d) 某色相自己變暗跨過門檻(amber 兩個模式 L −0.25)→ 換桶格紅並寫明需 user 確認(閘不自動換)
  const amberDarker = shiftL(primSrc, 'amber', -0.25)
  writeFileSync(join(tmp, 'amber.css'), amberDarker)
  const a = runOut({ CATEGORICAL_COLOR_PRIMITIVES: join(tmp, 'amber.css') })
  if (a.status === 0 || !/✗ I4 \| amber 換桶檢查[^\n]*需 user 確認/.test(a.out)) { console.error('✗ amber 調暗跨過門檻後換桶格沒紅(或沒寫「需 user 確認」)'); ok = false }
  else console.log('✓ amber 調暗跨過門檻 → 換桶格紅並寫明需 user 確認')

  // 5e) semantic.css 的系列色、警示色換了色相,chart.tsx 沒跟 → I7 紅並點名那一個;只換深色也要紅
  const semSrc = readFileSync('packages/design-system/src/tokens/color/semantic.css', 'utf8')
  for (const [label, from, to, token] of [
    ['第四個系列色(淺)換成藍', /(--chart-4:\s*var\(--color-)yellow-7/, '$1blue-6', 'chart-4'],
    ['第四個系列色(深)換成藍', /(--chart-4:\s*var\(--color-)yellow-6/, '$1blue-6', 'chart-4'],
    ['警示色換成橘', /(--warning:\s*var\(--color-)yellow-6/, '$1orange-6', 'warning'],
  ]) {
    const changed = semSrc.replace(from, to)
    if (changed === semSrc) { console.error(`✗ ${label}:注入 no-op`); process.exit(1) }
    writeFileSync(join(tmp, 'semantic.css'), changed)
    const c = runOut({ CATEGORICAL_COLOR_SEMANTIC: join(tmp, 'semantic.css') })
    const reds = c.out.match(/^✗ .*$/gm) ?? []
    if (c.status === 0 || !reds.some((line) => line.startsWith(`✗ I7 | chart.tsx SOLID_HUES 的 ${token} `)) || reds.some((line) => /^✗ I\d/.test(line) && !line.startsWith('✗ I7'))) { console.error(`✗ ${label} 後 I7 沒有只紅在 ${token} 那一格`); ok = false }
    else console.log(`✓ ${label} → I7 紅並點名 ${token}`)
  }

  // 6) I6 寫死實心底字色:暫存檔寫死 orange-6 底配 text-white → 紅並點名;同一行帶 @cat-solid-ok: 理由 → 不點名
  const fixture = join(tmp, 'hardcoded-solid.tsx')
  writeFileSync(fixture, [
    'export const Bad = () => <span className="bg-[var(--color-orange-6)] text-white">設計</span>',
    'export const Ok = () => <span className="bg-[var(--color-lime-6)] text-black">設計</span> // @cat-solid-ok: 對照組',
  ].join('\n'))
  const h = runOut({ CATEGORICAL_COLOR_SCAN_EXTRA: fixture })
  if (h.status === 0 || !new RegExp(`✗ I6 \\|[^\\n]*hardcoded-solid\\.tsx:1`).test(h.out) || /hardcoded-solid\.tsx:2/.test(h.out)) { console.error('✗ 寫死 orange-6 底配 text-white 沒被 I6 點名(或帶特例記號的那一行也被點名)'); ok = false }
  else console.log('✓ 寫死 orange-6 底配 text-white → I6 紅並點名檔:行;帶 @cat-solid-ok 的那一行放行')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

// 6b) I4 前景單一來源(2026-12-01,BL-127;user 否決勾號另立 3:1 表):
//     (1) 在 categorical-color.ts 塞回一張像 CAT_SOLID_INDICATOR 的「色相 → 白 / 深」表 → 單一來源格必紅並點名那張表(寫回原檔、finally 還原);
//     (2) checkbox.tsx 的勾號改成自己判色(green / orange 改深)→ 勾號接線格必紅(寫在暫存檔、用 CATEGORICAL_COLOR_CHECKBOX 指過去,不動 repo 檔)。
{
  const before = readFileSync(target, 'utf8')
  const anchor = before.indexOf('/** solid 互動(dismiss hover/active)')
  try {
    if (anchor === -1) { console.error('✗ 第三張表注入:找不到 CAT_INTERACT 的說明行當插入點'); process.exit(1) }
    const thirdTable = [
      "export const CAT_SOLID_INDICATOR: Record<CategoricalHue, { light: 'white' | 'dark'; dark: 'white' | 'dark' }> = {",
      "  blue: { light: 'white', dark: 'white' },",
      "  green: { light: 'dark', dark: 'dark' },",
      "  orange: { light: 'dark', dark: 'dark' },",
      "  turquoise: { light: 'white', dark: 'dark' },",
      '}',
      '',
    ].join('\n')
    writeFileSync(target, before.slice(0, anchor) + thirdTable + before.slice(anchor))
    const r = runOut()
    if (r.status === 0 || !/✗ I4 \| 單一來源[^\n]*CAT_SOLID_INDICATOR/.test(r.out)) { console.error('✗ 塞回第三張「色相 → 白 / 深」表後 I4 單一來源格沒紅(或沒點名那張表)'); ok = false }
    else console.log('✓ 塞回第三張「色相 → 白 / 深」表(CAT_SOLID_INDICATOR 形狀)→ I4 單一來源格紅並點名')
  } finally {
    writeFileSync(target, before)
  }
  const cbBefore = readFileSync('packages/design-system/src/components/Checkbox/checkbox-box.tsx', 'utf8')
  const NEEDLE_FG = "'--checkbox-accent-fg': CAT_SOLID_TOKENS[color].text,"
  const ownJudgement = cbBefore.replace(NEEDLE_FG, "'--checkbox-accent-fg': color === 'green' || color === 'orange' ? 'var(--on-emphasis-dark)' : CAT_SOLID_TOKENS[color].text,")
  if (ownJudgement === cbBefore) { console.error('✗ checkbox-box.tsx 勾號自己判色:注入 no-op(找不到現行接線)'); process.exit(1) }
  const cbTmp = mkdtempSync(join(tmpdir(), 'cat-checkbox-'))
  try {
    writeFileSync(join(cbTmp, 'checkbox.tsx'), ownJudgement)
    const r = runOut({ CATEGORICAL_COLOR_CHECKBOX: join(cbTmp, 'checkbox.tsx') })
    if (r.status === 0 || !/✗ I4 \| 勾號接線/.test(r.out)) { console.error('✗ checkbox-box.tsx 勾號自己判色後 I4 勾號接線格沒紅'); ok = false }
    else console.log('✓ checkbox-box.tsx 勾號自己判色(green / orange 改深)→ I4 勾號接線格紅')
  } finally {
    rmSync(cbTmp, { recursive: true, force: true })
  }
}

// 7) 全部還原後必 PASS
if (runOut().status !== 0) { console.error('✗ 對照組還原後應 PASS'); process.exit(1) }
console.log('✓ 對照組還原後 PASS')

console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
