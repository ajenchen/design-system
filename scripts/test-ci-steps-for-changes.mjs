#!/usr/bin/env node
/**
 * scripts/ci-steps-for-changes.mjs 的兩面對照(BL-237,2026-12-05)。
 *
 * 錨:add-reciprocal-pointers.mjs 用 globSync('packages/design-system/src/**\/*.spec.md') 找 spec,ci.yml「Focus and drag invariants (static)」
 * 跑 npm run test:reciprocal-pointers;但這支工具的路徑字面遇到 `*` 就比不到,改任何 *.spec.md 都不列那一行 ——
 * 0.1.0-beta.160 bl183 第一輪本機照清單跑、漏掉,推上去才紅(7b09107f1 修)。
 *
 * @gate-contract
 *   保證: ci-steps-for-changes 把腳本裡的 glob 樣式字面當成那支腳本掃的範圍 —— 改到符合樣式的檔,呼叫它的 CI 指令行一定列出來,
 *         而且理由寫明是哪個樣式;樣式外的檔不因那個樣式被列
 *   紅: 改一份 *.spec.md 卻沒列出 npm run test:reciprocal-pointers → 紅;只拿路徑字面(拿掉 glob 那一段,即修前的量法)判同一格會判成
 *       「沒掃到」,本測試斷言這個對照組成立;樣式判讀表任一格判錯(`*` 跨資料夾、`**` 不跨、`{a,b}` / `[ab]` 不認、點檔漏掉、
 *       寫壞的樣式不退回前綴)→ 紅;真腳本 add-reciprocal-pointers.mjs 的樣式沒被收進 footprint → 紅
 *   綠: spec 改動列出那一行、理由含該樣式;只改元件 .tsx 或 ds-canonical 的規則檔(樣式外)不列那一行;純讀 repo、不寫檔,本機約 1 秒
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// 一般 import:這支是 harness 測試套件成員,harness 來源清單禁止 createRequire(harness-source-inventory.mjs forbiddenOriginName)
import yaml from 'yaml'
import { ciSteps, footprint, footprintHit, globLiteralRegExp, plan } from './ci-steps-for-changes.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let passed = 0
const check = (label, fn) => {
  try {
    fn()
    passed += 1
  } catch (error) {
    console.error(`✗ ${label}`)
    throw error
  }
}

const SPEC_GLOB = 'packages/design-system/src/**/*.spec.md'
const SPEC = 'packages/design-system/src/patterns/action-bar/action-bar.spec.md'
const COMMAND = 'npm run test:reciprocal-pointers'

// (一) 樣式判讀表:glob 慣例(`*` / `?` 不跨資料夾、`**` 跨、`{a,b}`、`[ab]`、點檔也算),比到資料夾 = 底下全部
const TABLE = [
  [SPEC_GLOB, SPEC, true],
  [SPEC_GLOB, 'packages/design-system/src/a.spec.md', true],
  [SPEC_GLOB, 'packages/design-system/src/patterns/action-bar/action-bar.tsx', false],
  [SPEC_GLOB, 'packages/design-system/srcx/a.spec.md', false],
  ['packages/design-system/src/{components,patterns}/*/*.spec.md', 'packages/design-system/src/components/Button/button.spec.md', true],
  ['packages/design-system/src/{components,patterns}/*/*.spec.md', 'packages/design-system/src/tokens/uiSize/uiSize.spec.md', false],
  ['packages/design-system/src/components/*/x.tsx', 'packages/design-system/src/components/Button/sub/x.tsx', false],
  ['packages/**/*.{tsx,ts}', 'packages/x/.hidden/a.ts', true],
  ['packages/design-system/ds-canonical/hooks/check_*.sh', 'packages/design-system/ds-canonical/hooks/check_story_invariants.sh', true],
  ['packages/design-system/ds-canonical/hooks/check_*.sh', 'packages/design-system/ds-canonical/hooks/lib/check_x.sh', false],
  ['packages/x/[ab].ts', 'packages/x/a.ts', true],
  ['packages/x/[ab].ts', 'packages/x/c.ts', false],
  ['packages/*', 'packages/design-system/src/index.ts', true],
  ['packages/<pkg>/src/**', 'packages/design-system/src/index.ts', false],
  // 寫壞的樣式(大括號沒收尾)退回萬用字元前的固定前綴:寧可多列
  ['packages/x/{a,b', 'packages/x/zzz', true],
  ['packages/x/{a,b', 'packages/y/zzz', false],
]
for (const [glob, file, want] of TABLE) {
  check(`樣式 ${glob} 對 ${file} → ${want}`, () => assert.equal(globLiteralRegExp(glob).test(file), want))
}

// (二) 真腳本:add-reciprocal-pointers.mjs 的 globSync 字面被收進 footprint
const fp = footprint(new Set(['scripts/add-reciprocal-pointers.mjs']))
check('add-reciprocal-pointers.mjs 的 glob 字面收進 footprint', () => assert.ok(fp.globs.some(({ glob }) => glob === SPEC_GLOB), JSON.stringify(fp.globs.map(({ glob }) => glob))))
check('footprint 命中 spec 的理由指名樣式', () => assert.equal(footprintHit(SPEC, fp), `原始碼寫到的樣式 ${SPEC_GLOB}`))
// 對照組:修前的量法(只有路徑字面)—— 同一格判成沒掃到。這一格要是變成命中,就是有人把 spec 路徑寫進腳本,對照組不再代表修前
check('對照組:只拿路徑字面 → spec 判成沒掃到(修前的破口)', () => assert.equal(footprintHit(SPEC, { ...fp, globs: [] }), null))

// (三) 真 ci.yml:spec 改動 → 列出 test:reciprocal-pointers;樣式外的檔 → 不列
const steps = ciSteps(yaml.parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8')))
check('ci.yml 真的有 test:reciprocal-pointers 那一行(量具拿得到資料)', () => assert.ok(steps.some((s) => s.commands.includes(COMMAND))))
const listing = (file) => plan([file], steps).picked.filter((s) => s.commands.includes(COMMAND))
check(`改 ${SPEC} → 列出 ${COMMAND}`, () => {
  const hit = listing(SPEC)
  assert.equal(hit.length, 1)
  assert.ok(hit[0].reasons.includes(`原始碼寫到的樣式 ${SPEC_GLOB}`), JSON.stringify(hit[0].reasons))
})
for (const file of ['packages/design-system/src/components/Button/button.tsx', 'packages/design-system/ds-canonical/rules/work-process.md']) {
  check(`改 ${file}(樣式外)→ 不列 ${COMMAND}`, () => assert.deepEqual(listing(file), []))
}

console.log(`✓ ci-steps-for-changes:${passed} 格全過(樣式判讀 ${TABLE.length} 格、真腳本 footprint 與修前對照、真 ci.yml spec / 樣式外兩面)`)
