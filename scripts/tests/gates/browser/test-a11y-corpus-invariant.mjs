#!/usr/bin/env node
// meta-test for a11y-corpus-invariant —— 現況必綠(沒有 storybook-static 時共用跑法認 MISSING-BUILD 略過)+ 對照組(--selftest)必紅 / 必綠,
// 外加「真的有人跑它」:package.json 的入口與 ci.yml 的呼叫。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

const GATE = 'scripts/gates/browser/a11y-corpus-invariant.mjs'
const pkg = JSON.parse(readFileSync('package.json', 'utf8')).scripts
assert.equal(pkg['test:a11y-corpus'], `node ${GATE} && node ${GATE} --selftest`, 'package.json 的 test:a11y-corpus 必須同時跑判定與對照組')
const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
assert.match(ci, /\n\s+npm run test:a11y-corpus\n/, 'ci.yml 必須呼叫 npm run test:a11y-corpus(註解不算)')
console.log('✓ 入口與 CI 呼叫都在')

// --index-only(推送前本機用):不讀建置也列得出跟基線一樣的整份清單。清單對不上會紅由同一支的 --selftest 證明(比對是同一支函式)
const quick = spawnSync(process.execPath, [GATE, '--index-only'], { encoding: 'utf8' })
assert.equal(quick.status, 0, `--index-only:${quick.stderr}`)
const listed = Number(quick.stdout.match(/story 清單相同\((\d+) 則\)/)?.[1])
assert.ok(listed > 0, `--index-only 沒有列出任何 story:${quick.stdout}`)
console.log(`✓ --index-only 不讀建置,列出 ${listed} 則`)

runGateSelftestMeta(GATE)
