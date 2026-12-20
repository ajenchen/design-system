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
//         BL-714 (b)(0.1.0-beta.168)兩面:on-demand 服務(skill:prototype;skill:product-ui-audit 自 BL-714 (a) 起是 ai-mechanical、不再是服務)
//         寫回 catches → 紅並指名那一列;judgment 類(always-edit-cell)在夾具裡拿掉機械觸發的判斷者、只剩確定性檢查列它 —— 沒有 gaps → 紅、
//         補一筆 gaps → 綠、補一道 ai-mechanical 判斷者 → 綠(判斷者與 gaps 兩種前提都在夾具裡造,不靠真實 registry 剛好長那樣);
//         有機械觸發判斷者的(spacing-tier-semantic 有 skill:design-system-audit)沒有 gaps → 綠;
//         gaps 空陣列 / 缺 what / id 重複 → 紅;缺口逐筆成為防線健康發現(failure-class-gap 鍵)並印在 release:status 行
//         BL-518 (1) 兩面:「下游裝不起來」那一類唯一的紅燈證明(共用安裝驗證判定的配對測試)拿掉 → 紅並指名那一類
//   紅: 任一斷言不成立 → node:assert 丟例外,exit 非 0 並印出是哪一條
//   綠: 全部成立時 exit 0 並印出 ✅;不寫入受驗的工作樹,夾具在 finally 刪掉,不讀時間,重複跑結果相同
//       (本測試不跑真 repo 的現況 —— 那一半由 ci.yml 同一步先跑的主判定負責)
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeFailureClassCoverage, defenseInstruments, failureClassFindings, failureClassGapKey, formatFailureClassCoverageLines, JUDGE_TRIGGERS } from '../../../lib/failure-class-coverage.mjs'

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
const SERVICE = 'skill:prototype'
const HOOK_ONLY_JUDGMENT = 'always-edit-cell'
const JUDGED = 'spacing-tier-semantic'
const INSTALL_CLASS = 'downstream-install-upgrade-broken'
const INSTALL_PROOF = 'scripts/tests/lib/test-registry-install-verification.mjs'
const classOf = (registry, id) => registry.classes.find((cls) => cls.id === id)
/** 夾具裡造前提:拿掉某一類所有機械觸發的判斷者(catches 列它、觸發是 JUDGE_TRIGGERS 的列),只留確定性檢查;拿空的列整列刪(catches 不准空陣列)。 */
function withoutJudges(registry, cls) {
  for (const row of registry.defenses) if (Array.isArray(row.catches) && JUDGE_TRIGGERS.includes(row.trigger)) row.catches = row.catches.filter((id) => id !== cls)
  registry.defenses = registry.defenses.filter((row) => !Array.isArray(row.catches) || row.catches.length)
  assert.ok(registry.defenses.some((row) => row.catches?.includes(cls)), `夾具前提:${cls} 還有確定性檢查列它`)
  assert.ok(registry.defenses.filter((row) => row.catches?.includes(cls)).every((row) => !JUDGE_TRIGGERS.includes(row.trigger)), `夾具前提:${cls} 只剩確定性檢查列它`)
  return registry
}
const SYNTHETIC_GAP = { id: 'product-judgment', what: '合成:產品端判斷那一半沒有機械觸發的判斷者' }
assert.ok(canonical.defenses.some((row) => row.id === SERVICE && row.trigger === 'on-demand' && row.reason === 'service' && row.catches === undefined), `夾具前提:${SERVICE} 是 on-demand / service 且沒有 catches`)
assert.ok(canonical.defenses.some((row) => row.catches?.includes(JUDGED) && row.trigger === 'ai-mechanical'), `夾具前提:${JUDGED} 有 ai-mechanical 判斷者`)
assert.ok(!classOf(canonical, JUDGED)?.gaps?.length, `夾具前提:${JUDGED} 沒有 gaps(有判斷者就不必登記)`)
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

  // judgment 類沒有任何防線列它、也沒有登記 gaps → 紅並指名
  const orphanJudgment = fixtureWith((registry) => {
    for (const row of registry.defenses) if (Array.isArray(row.catches)) row.catches = row.catches.filter((cls) => cls !== JUDGMENT)
    registry.defenses = registry.defenses.filter((row) => !Array.isArray(row.catches) || row.catches.length)
    delete classOf(registry, JUDGMENT).gaps
    return registry
  }); made.push(orphanJudgment)
  const orphanRun = run(orphanJudgment)
  assert.notEqual(orphanRun.status, 0, 'judgment 類沒有防線也沒有 gaps 卻沒紅')
  assert.ok(orphanRun.output.includes(`${JUDGMENT}(judgment):判斷那一半沒有機械觸發的判斷者(沒有任何一道防線的 catches 列它)`), orphanRun.output)

  // BL-714 (b):user 主動叫的服務寫回 catches → 紅並指名那一列與「不是防線」
  const service = fixtureWith((registry) => { registry.defenses.find((row) => row.id === SERVICE).catches = [JUDGMENT, HOOK_ONLY_JUDGMENT]; return registry }); made.push(service)
  const serviceRun = run(service)
  assert.notEqual(serviceRun.status, 0, 'on-demand 服務寫回 catches 卻沒紅')
  assert.ok(serviceRun.output.includes(`${SERVICE}:觸發 on-demand(理由 service)是 user 主動叫的服務,不是防線`), serviceRun.output)
  assert.ok(serviceRun.output.includes(`卻在 catches 列了 ${JUDGMENT}、${HOOK_ONLY_JUDGMENT}`), serviceRun.output)
  // 而且它不算進那一類:那一類拿掉機械觸發的判斷者、沒有 gaps 時,服務列也兜不綠(錯誤裡同時指名那一類沒有判斷者)
  const serviceOnly = fixtureWith((registry) => { withoutJudges(registry, JUDGMENT); registry.defenses.find((row) => row.id === SERVICE).catches = [JUDGMENT]; delete classOf(registry, JUDGMENT).gaps; return registry }); made.push(serviceOnly)
  const serviceOnlyRun = run(serviceOnly)
  assert.notEqual(serviceOnlyRun.status, 0)
  assert.ok(serviceOnlyRun.output.includes(`${JUDGMENT}(judgment):判斷那一半沒有機械觸發的判斷者`), '服務列被算成判斷者了:' + serviceOnlyRun.output)
  // 理由寫 service、觸發寫成別的(繞過觸發欄)也一樣紅
  const disguised = fixtureWith((registry) => { const row = registry.defenses.find((item) => item.id === SERVICE); row.trigger = 'ai-mechanical'; row.catches = [JUDGMENT]; return registry }); made.push(disguised)
  const disguisedRun = run(disguised)
  assert.notEqual(disguisedRun.status, 0, '理由 service 的列換觸發寫 catches 卻沒紅')
  assert.match(disguisedRun.output, /user 主動叫的服務,不是防線/, disguisedRun.output)

  // 判斷類只剩確定性檢查列它(夾具裡拿掉判斷者)、又沒有 gaps → 紅(確定性檢查只管機械那一半)
  const hookOnly = fixtureWith((registry) => { withoutJudges(registry, HOOK_ONLY_JUDGMENT); delete classOf(registry, HOOK_ONLY_JUDGMENT).gaps; return registry }); made.push(hookOnly)
  const hookOnlyRun = run(hookOnly)
  assert.notEqual(hookOnlyRun.status, 0, '判斷類只有確定性檢查、沒有 gaps 卻沒紅')
  assert.ok(hookOnlyRun.output.includes(`${HOOK_ONLY_JUDGMENT}(judgment):判斷那一半沒有機械觸發的判斷者(列它的 hook:check_story_invariants.sh 都不是 ai-mechanical / human`), hookOnlyRun.output)
  // 同一個夾具只差一筆 gaps → 綠(照實登記缺口就過);只差一道 ai-mechanical 判斷者 → 綠(兩面:紅的那一格只因少了這兩者之一)
  const hookOnlyGap = fixtureWith((registry) => { withoutJudges(registry, HOOK_ONLY_JUDGMENT); classOf(registry, HOOK_ONLY_JUDGMENT).gaps = [{ ...SYNTHETIC_GAP }]; return registry }); made.push(hookOnlyGap)
  const hookOnlyGapRun = run(hookOnlyGap)
  assert.equal(hookOnlyGapRun.status, 0, hookOnlyGapRun.output)
  const hookOnlyJudge = fixtureWith((registry) => { withoutJudges(registry, HOOK_ONLY_JUDGMENT); delete classOf(registry, HOOK_ONLY_JUDGMENT).gaps; registry.defenses.find((row) => row.trigger === 'ai-mechanical' && Array.isArray(row.catches)).catches.push(HOOK_ONLY_JUDGMENT); return registry }); made.push(hookOnlyJudge)
  const hookOnlyJudgeRun = run(hookOnlyJudge)
  assert.equal(hookOnlyJudgeRun.status, 0, hookOnlyJudgeRun.output)

  // 對照:有機械觸發判斷者的判斷類沒有 gaps → 綠(規則判的是判斷者,不是「有沒有寫 gaps」)
  const judged = fixtureWith((registry) => { delete classOf(registry, JUDGED).gaps; return registry }); made.push(judged)
  const judgedRun = run(judged)
  assert.equal(judgedRun.status, 0, judgedRun.output)

  // gaps 形狀:空陣列 / 缺 what / id 重複 → 紅並指名那一類
  for (const [label, gaps, pattern] of [
    ['空陣列', [], 'gaps 必須是非空陣列'],
    ['缺 what', [{ id: 'product-judgment' }], 'gaps 每一筆要有 id'],
    ['id 重複', [{ id: 'product-judgment', what: '合成:第一筆缺口的說明文字' }, { id: 'product-judgment', what: '合成:第二筆缺口的說明文字' }], 'gaps 的 id「product-judgment」重複'],
  ]) {
    const bad = fixtureWith((registry) => { classOf(registry, JUDGMENT).gaps = gaps; return registry }); made.push(bad)
    const badRun = run(bad)
    assert.notEqual(badRun.status, 0, `gaps ${label}卻沒紅`)
    assert.ok(badRun.output.includes(`${JUDGMENT}:${pattern}`), badRun.output)
  }

  // BL-518 (1):「下游裝不起來」那一類唯一的紅燈證明拿掉 → 紅並指名那一類
  const install = fixtureWith(); made.push(install)
  assert.ok(existsSync(join(install, INSTALL_PROOF)), `夾具前提:${INSTALL_PROOF} 被複製進夾具`)
  assert.equal(run(install).status, 0)
  rmSync(join(install, INSTALL_PROOF))
  const installRun = run(install)
  assert.notEqual(installRun.status, 0, '下游裝不起來那一類的紅燈證明拿掉卻沒紅')
  assert.match(installRun.output, new RegExp(`${INSTALL_CLASS}\\(protected\\):沒有任何一道有紅燈證明的防線.*check:gate/verify-registry-install`), installRun.output)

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

// 缺口 → 防線健康發現(純函式):每筆一項、鍵唯一、種類 failure-class-gap(與 failure-class 前綴不相撞),release:status 行逐筆印
{
  const facts = { exists: (relative) => existsSync(join(ROOT, relative)), read: (relative) => { try { return readFileSync(join(ROOT, relative), 'utf8') } catch { return null } } }
  const coverage = computeFailureClassCoverage(canonical, facts)
  assert.deepEqual(coverage.errors, [], coverage.errors.join('\n'))
  const declared = canonical.classes.flatMap((cls) => (cls.gaps ?? []).map((gap) => failureClassGapKey(cls.id, gap.id)))
  assert.ok(declared.length > 0)
  const findings = failureClassFindings(coverage)
  const gapFindings = findings.filter((finding) => finding.kind === 'failure-class-gap')
  assert.deepEqual(gapFindings.map((finding) => finding.key).sort(), [...declared].sort())
  assert.equal(new Set(gapFindings.map((finding) => finding.key)).size, gapFindings.length, '缺口鍵重複')
  assert.ok(gapFindings.every((finding) => finding.key.startsWith('defense-health/failure-class-gap/')))
  assert.ok(!findings.some((finding) => finding.kind === 'failure-class'), '現行 registry 不該有 protected 類沒有紅燈證明')
  assert.ok(declared.includes(failureClassGapKey(INSTALL_CLASS, 'shipped-check-timeout')))
  const lines = formatFailureClassCoverageLines(coverage)
  for (const key of declared) assert.ok(lines.some((line) => line.includes(key)), `release:status 行沒印 ${key}`)
  // 沒寫 gaps 的舊形狀(合成 coverage 沒有 gaps 欄)照舊:不產生缺口發現、不炸
  assert.deepEqual(failureClassFindings({ rows: [{ id: 'x', status: 'judgment', defenses: [], proven: [] }], errors: [], totals: {} }), [])
}

console.log('✅ failure-class gate uses canonical SSOT, isolated fail-closed fixtures, and class ↔ defense linkage (delete / unproven / ghost class / orphan judgment / on-demand service as defense / hook-only judgment / bad gaps / install-class proof removed all red; hook-only judgment with a gap or an ai-mechanical judge green; judged class without gaps green; gaps become defense-health findings)')
