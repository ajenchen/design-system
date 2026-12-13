#!/usr/bin/env node
// meta-test for ds-dev-warning-invariant —— 現況必綠 + 對照組(--selftest:合成樹 W1–W6 逐條一紅一綠、真實 button.tsx 換回 console.warn 與
// 登記表加孤兒代號兩面)必紅 / 必綠,外加「真的有人跑它」:package.json 的 test:public-surface 入口(ci.yml 已呼叫 npm run test:public-surface)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

const GATE = 'scripts/gates/static/ds-dev-warning-invariant.mjs'
const pkg = JSON.parse(readFileSync('package.json', 'utf8')).scripts
assert.ok(pkg['test:public-surface'].includes(`node ${GATE} && node ${GATE} --selftest`), 'package.json 的 test:public-surface 必須同時跑判定與對照組')
const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
assert.match(ci, /\n\s+npm run test:public-surface\n/, 'ci.yml 必須呼叫 npm run test:public-surface(註解不算)')
console.log('✓ 入口與 CI 呼叫都在')

runGateSelftestMeta(GATE)
