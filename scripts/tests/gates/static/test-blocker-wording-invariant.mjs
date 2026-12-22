#!/usr/bin/env node
// meta-test for blocker-wording-invariant —— 現況必綠 + 對照組(--selftest)必過,外加 ci.yml 真的有呼叫它。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

const GATE = 'scripts/gates/static/blocker-wording-invariant.mjs'
const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
assert.match(ci, new RegExp(`\\n\\s+node ${GATE}\\n`), 'ci.yml 必須呼叫這支閘(註解不算)')
runGateSelftestMeta(GATE)
