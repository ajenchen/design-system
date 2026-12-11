#!/usr/bin/env node
// Isolated meta-test: never mutates the working tree it is validating.
// 2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑。
//
// @gate-contract
//   保證: audit-failure-class-coverage.mjs 該綠時綠、該紅時紅 —— 全在 mkdtemp 夾具裡:複製 canonical registry 與它的防線宣告的紅燈證明檔
//         (配對 meta-test / 閘原始碼 / hook 測試;旁邊另放一份空的 .claude 投影當干擾)→ 必須 exit 0;
//         把第一類的 status 改成 bogus / 把 registry 換成指到夾具外的 symlink → 必須非 0;
//         G8(2026-12-07)兩面:刪掉某個 protected 類唯一一道會紅的防線 / 拿掉那道防線的紅燈證明檔 / catches 寫不存在的類 /
//         judgment 類沒有任何防線列它 → 必須非 0 且輸出指名那一類(或那一道防線)
//   紅: 任一斷言不成立 → node:assert 丟例外,exit 非 0 並印出是哪一條
//   綠: 全部成立時 exit 0 並印出 ✅;不寫入受驗的工作樹,夾具在 finally 刪掉,不讀時間,重複跑結果相同
//       (本測試不跑真 repo 的現況 —— 那一半由 ci.yml 同一步先跑的主判定負責)
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defenseInstruments } from '../../../lib/failure-class-coverage.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
const GATE = join(ROOT, 'scripts/gates/static/audit-failure-class-coverage.mjs')
const RELATIVE = 'packages/design-system/ds-canonical/references/failure-class-registry.json'
const SOURCE = join(ROOT, RELATIVE)
const canonical = JSON.parse(readFileSync(SOURCE, 'utf8'))

function run(root) {
  const result = spawnSync(process.execPath, ['--', GATE, '--root', root, '--check'], { encoding: 'utf8' })
  return { status: result.status, output: `${result.stdout}${result.stderr}` }
}

function copyRelative(root, relative) {
  const from = join(ROOT, relative)
  if (!existsSync(from)) return
  mkdirSync(dirname(join(root, relative)), { recursive: true })
  copyFileSync(from, join(root, relative))
}

/** 夾具 = registry + 每道宣告 catches 的防線的紅燈證明檔(配對 meta-test、閘原始碼、hook 測試)。 */
function fixtureWith(mutate = (registry) => registry) {
  const root = mkdtempSync(join(tmpdir(), 'failure-class-gate-'))
  const registry = mutate(structuredClone(canonical))
  mkdirSync(dirname(join(root, RELATIVE)), { recursive: true })
  writeFileSync(join(root, RELATIVE), `${JSON.stringify(registry, null, 1)}\n`)
  for (const row of canonical.defenses.filter((item) => Array.isArray(item.catches))) {
    for (const instrument of defenseInstruments(row, canonical.hookCiCopies)) {
      const path = instrument.split(/\s+/)[0]
      copyRelative(root, path)
      // 配對 meta-test 住 scripts/tests/<閘的子資料夾>/(scripts/lib/script-placement.mjs 的住處規則)
      const m = /^scripts\/((?:[A-Za-z0-9_-]+\/)*)([^/]+)\.mjs$/.exec(path)
      if (m && existsSync(join(ROOT, `scripts/tests/${m[1]}test-${m[2]}.mjs`))) copyRelative(root, `scripts/tests/${m[1]}test-${m[2]}.mjs`)
    }
  }
  return root
}

const ONLY_DEFENSE = 'check:gate/header-tabs-slot-invariants'
const ITS_CLASS = 'arbitrary-variant-contract-broken-by-wrapper'
const JUDGMENT = 'avatar-anatomy-misuse'
assert.ok(canonical.defenses.some((row) => row.id === ONLY_DEFENSE && row.catches?.includes(ITS_CLASS)), `夾具前提:${ONLY_DEFENSE} 宣告抓 ${ITS_CLASS}`)
assert.equal(canonical.defenses.filter((row) => row.catches?.includes(ITS_CLASS)).length, 1, `夾具前提:${ITS_CLASS} 只有一道防線`)

const made = []
const outside = mkdtempSync(join(tmpdir(), 'failure-class-gate-outside-'))
try {
  // 綠面:canonical 與它的證明檔齊全,旁邊放一份壞掉的 .claude 投影也不影響
  const green = fixtureWith(); made.push(green)
  const legacy = join(green, '.claude/references/failure-class-registry.json')
  mkdirSync(dirname(legacy), { recursive: true })
  writeFileSync(legacy, '{"classes":[]}', 'utf8')
  const ok = run(green)
  assert.equal(ok.status, 0, ok.output)

  const bogus = fixtureWith((registry) => { registry.classes[0].status = 'bogus-invalid-status'; return registry }); made.push(bogus)
  assert.notEqual(run(bogus).status, 0, 'invalid canonical status was accepted')

  // 刪一道防線讓某個 protected 類變成 0 道會紅的防線 → 紅並指名那一類
  const deleted = fixtureWith((registry) => { registry.defenses = registry.defenses.filter((row) => row.id !== ONLY_DEFENSE); return registry }); made.push(deleted)
  const deletedRun = run(deleted)
  assert.notEqual(deletedRun.status, 0, '刪掉唯一一道防線卻沒紅')
  assert.match(deletedRun.output, new RegExp(`${ITS_CLASS}\\(protected\\):沒有任何一道有紅燈證明的防線`), deletedRun.output)

  // 防線還在,但它的紅燈證明(配對 meta-test 與 --selftest)都拿掉 → 紅並指名那一類與那道防線
  const unproven = fixtureWith(); made.push(unproven)
  rmSync(join(unproven, 'scripts/tests/gates/browser/test-header-tabs-slot-invariants.mjs'))
  writeFileSync(join(unproven, 'scripts/gates/browser/header-tabs-slot-invariants.mjs'), '// 合成:沒有對照組的閘\nprocess.exit(0)\n')
  const unprovenRun = run(unproven)
  assert.notEqual(unprovenRun.status, 0, '紅燈證明拿掉卻沒紅')
  assert.match(unprovenRun.output, new RegExp(`${ITS_CLASS}\\(protected\\).*${ONLY_DEFENSE.replace(/[/.]/g, '\\$&')}`), unprovenRun.output)

  // catches 指到不存在的類 → 紅並指名
  const ghost = fixtureWith((registry) => { registry.defenses.find((row) => row.id === ONLY_DEFENSE).catches.push('synthetic-no-such-class'); return registry }); made.push(ghost)
  const ghostRun = run(ghost)
  assert.notEqual(ghostRun.status, 0, 'catches 指到不存在的類卻沒紅')
  assert.match(ghostRun.output, /synthetic-no-such-class」不是 classes 裡的類別/, ghostRun.output)

  // judgment 類沒有任何防線列它 → 紅並指名
  const orphanJudgment = fixtureWith((registry) => {
    for (const row of registry.defenses) if (Array.isArray(row.catches)) row.catches = row.catches.filter((cls) => cls !== JUDGMENT)
    registry.defenses = registry.defenses.filter((row) => !Array.isArray(row.catches) || row.catches.length)
    return registry
  }); made.push(orphanJudgment)
  const orphanRun = run(orphanJudgment)
  assert.notEqual(orphanRun.status, 0, 'judgment 類沒有防線卻沒紅')
  assert.match(orphanRun.output, new RegExp(`${JUDGMENT}\\(judgment\\):沒有任何一道防線的 catches 列它`), orphanRun.output)

  // registry 換成指到夾具外的 symlink → 紅
  const linked = fixtureWith(); made.push(linked)
  rmSync(join(linked, RELATIVE))
  writeFileSync(join(outside, 'registry.json'), readFileSync(SOURCE))
  symlinkSync(join(outside, 'registry.json'), join(linked, RELATIVE))
  assert.notEqual(run(linked).status, 0, 'symlinked canonical registry was accepted')
} finally {
  for (const root of made) rmSync(root, { recursive: true, force: true })
  rmSync(outside, { recursive: true, force: true })
}

console.log('✅ failure-class gate uses canonical SSOT, isolated fail-closed fixtures, and class ↔ defense linkage (delete / unproven / ghost class / orphan judgment all red)')
