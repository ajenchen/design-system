#!/usr/bin/env node
// meta-test for public-surface-invariant —— 現況必綠 + 對照組(--selftest:合成新舊樹十二類各破一處只指名那一處、登記齊全綠;
// 帳本九種紅;146→147 真實資料;發版說明涵蓋那一段的合成資料與 148→149 真實資料)必紅 / 必綠,外加「真的有人跑它」:package.json 的入口與 ci.yml 的呼叫
// (寫了閘卻沒有執行面呼叫它 = 假保護,AGENTS.md 失敗記憶索引)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

const GATE = 'scripts/gates/static/public-surface-invariant.mjs'
const pkg = JSON.parse(readFileSync('package.json', 'utf8')).scripts
// 2026-12-11 BL-429:同一支 npm script 接著跑 DS 開發提醒代號的閘(代號是消費端認領檔讀的對外約定;ci.yml 待 ci2 合回後另列一行,見 valign 報告)
assert.equal(pkg['test:public-surface'], `node ${GATE} && node ${GATE} --selftest && node scripts/gates/static/ds-dev-warning-invariant.mjs && node scripts/gates/static/ds-dev-warning-invariant.mjs --selftest`, 'package.json 的 test:public-surface 必須同時跑判定與對照組(含 ds-dev-warning-invariant)')
const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
assert.match(ci, /\n\s+npm run test:public-surface\n/, 'ci.yml 必須呼叫 npm run test:public-surface(註解不算)')
const ds = JSON.parse(readFileSync('packages/design-system/package.json', 'utf8'))
assert.ok(ds.files.includes('ds-changes.json') && ds.exports['./ds-changes.json'] === './ds-changes.json', '變更帳本必須隨 npm 出貨(files + exports)')
console.log('✓ 入口、CI 呼叫、帳本出貨都在')

runGateSelftestMeta(GATE)
