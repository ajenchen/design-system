#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: foreground-opaque-invariant 這支閘在該紅的時候真的會紅、現況是綠的(gate-meta-test 家族:注入違規 → 閘 exit ≠ 0 → 還原 → 綠)。
 *   紅: (1) 注入:semantic.css 的副本把 --foreground 改回半透明的 var(--color-neutral-9)(2026-12-01 前的值)、寫在暫存目錄,
 *           用 FOREGROUND_OPAQUE_SEMANTIC 指過去(不動 repo 檔)→ 閘主跑必須 exit ≠ 0,而且紅的格子正好是 FG1 × 三個淺色情境
 *           (root / light / light-in-dark)、沒有別的;第二種注入把 --fg-secondary 改成實色 → 紅的正好是 FG3 × 五個情境;
 *           第三種注入把深色的 --inverse-fg 改回半透明的 var(--black-a85)(BL-163 前的值)→ 紅的正好是 IF1 × 兩個深色情境(dark / dark-in-light);
 *       (2) 還原(不帶環境變數)→ 閘主跑必須綠;(3) 共用跑法 lib/gate-selftest-meta.mjs:現況綠 + 閘自己的 --selftest 綠(六種壞法各自只在預期格子紅)。
 *       任一步不照預期 → exit 1;閘輸出含 INSTRUMENT-FAIL 一律紅。
 *   綠: 上面三步都成立。起不了瀏覽器(閘印 SKIPPED-ENV)時照共用政策略過;GOVERNANCE_BROWSER_REQUIRED=1 的 lane 裡起不了 = 紅。
 *       注入是固定字串替換、量的是 CSS 計算結果,重複跑結果恆等。
 *
 * 規格:packages/design-system/src/tokens/color/color.spec.md「文字 / Icon 層級」(主要文字實色、次要以下 alpha;BL-141)與「--inverse-* namespace」(--inverse-fg 鏡射且實色;BL-163)。
 * 跑法:node scripts/tests/tools/test-foreground-opaque-invariant.mjs(ci.yml 經 npm run test:foreground-opaque 呼叫)
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { classifyGateRun, runGateSelftestMeta } from '../../lib/gate-selftest-meta.mjs'

const GATE = 'scripts/tools/foreground-opaque-invariant.mjs'
const SEMANTIC = 'packages/design-system/src/tokens/color/semantic.css'

const runGate = (env = {}) => {
  const r = spawnSync(process.execPath, [GATE], { stdio: 'pipe', encoding: 'utf8', env: { ...process.env, ...env } })
  return { status: r.status, text: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}
// 閘的紅燈格式:`✗ FG1 | root | --foreground | …` → 'FG1@root:--foreground'
const redCells = (text) => [...text.matchAll(/^✗ ((?:FG|IF)\d) \| ([\w-]+) \| (--[\w-]+) \|/gmu)].map((m) => `${m[1]}@${m[2]}:${m[3]}`).sort()

const semantic = readFileSync(SEMANTIC, 'utf8')
const INJECTIONS = [
  {
    name: '--foreground 改回半透明(var(--color-neutral-9),2026-12-01 前的值)',
    patch: (s) => s.replace(/(--foreground:\s*)var\(--color-neutral-9-opaque\);/, '$1var(--color-neutral-9);'),
    want: ['root', 'light', 'light-in-dark'].map((c) => `FG1@${c}:--foreground`),
  },
  {
    name: '--fg-secondary 改成實色(次要文字不得變不透明)',
    patch: (s) => s.replace(/(--fg-secondary:\s*)var\(--color-neutral-8\);/, '$1var(--color-neutral-8-opaque);'),
    want: ['root', 'light', 'dark', 'dark-in-light', 'light-in-dark'].map((c) => `FG3@${c}:--fg-secondary`),
  },
  {
    // BL-163:反相底上的主要文字(中性實心 Tag / Avatar)深色改回半透明的黑 85% → 只紅 IF1 × 兩個深色情境
    name: '深色 --inverse-fg 改回半透明(var(--black-a85),2026-12-01 BL-163 前的值)',
    patch: (s) => s.replace(/(--inverse-fg:\s*)color-mix\(in srgb, var\(--color-black\) 85%, var\(--color-white\)\);/, '$1var(--black-a85);'),
    want: ['dark', 'dark-in-light'].map((c) => `IF1@${c}:--inverse-fg`),
  },
]

let ok = true
let skipped = false
const dir = mkdtempSync(join(tmpdir(), 'fg-opaque-meta-'))
try {
  for (const inj of INJECTIONS) {
    if (skipped) break
    const poisoned = inj.patch(semantic)
    if (poisoned === semantic) { console.error(`✗ 注入 no-op:${inj.name}(semantic.css 的寫法變了,同步改這裡)`); ok = false; continue }
    const file = join(dir, 'semantic.css')
    writeFileSync(file, poisoned)
    const r = runGate({ FOREGROUND_OPAQUE_SEMANTIC: file })
    const verdict = classifyGateRun(r).verdict
    if (verdict === 'skip-env' || verdict === 'skip-prerequisite') { console.log(`· 略過注入步驟:閘起不了環境(exit ${r.status})`); skipped = true; break }
    const got = redCells(r.text)
    const want = [...inj.want].sort()
    const same = got.length === want.length && got.every((k, i) => k === want[i])
    if (verdict !== 'fail' || !same) {
      console.error(`✗ 注入「${inj.name}」:閘應 exit ≠ 0 且只紅 ${want.join(', ')};實得 verdict=${verdict}(exit ${r.status})、紅 ${got.join(', ') || '(無)'}\n${r.text}`)
      ok = false
    } else console.log(`✓ 注入「${inj.name}」→ 閘紅(exit ${r.status}),紅的正好是 ${got.join(', ')}`)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}

// 還原:不帶環境變數 → 閘主跑必須綠(repo 檔從頭到尾沒動,這一步證明注入只經環境變數生效)
if (!skipped) {
  const back = runGate()
  const v = classifyGateRun(back).verdict
  if (v !== 'pass') { console.error(`✗ 還原後(不帶 FOREGROUND_OPAQUE_SEMANTIC)閘應綠,實得 verdict=${v}(exit ${back.status})\n${back.text}`); ok = false }
  else console.log('✓ 還原後閘綠')
}

if (!ok) { console.error('❌ foreground-opaque meta-test FAIL'); process.exit(1) }
// 現況綠 + 閘自己的 --selftest(六種壞法、深色沒載進來判儀器失效)—— 共用判定,直接 process.exit
runGateSelftestMeta(GATE)
