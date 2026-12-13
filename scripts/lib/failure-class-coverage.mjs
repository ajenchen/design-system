/**
 * 失效類別 ↔ 防線(G8;BL-279「增刪改」裡的「刪」與「改」):「品質 = 失效類別 × 抓它的儀器 × 紅燈證明」這張表的唯一算法。
 *
 * 宣告住 packages/design-system/ds-canonical/references/failure-class-registry.json:
 *   - classes[]     = 失效類別(id / status:protected / remediating / judgment)
 *   - defenses[]    = 每一道防線;`catches: [類別 id]` = 這道防線宣告它抓哪幾類(每一類的防線由這個欄位反算,不讀 note 散文)
 *   - hookCiCopies  = 會擋的 hook → 守同一件事的 CI 指令(hook 列的儀器另含它)
 * 「紅燈證明」= 這道防線的儀器裡至少一支有「該紅的時候會紅」的紀錄,機器讀得到的三種:
 *   (1) 閘腳本 scripts/<子資料夾>/<x>.mjs 有配對 meta-test scripts/tests/<子資料夾>/test-<x>.mjs(run-gate-meta-tests 的配對定義;紅面由誰跑歸
 *       audit-gate-meta-test-coverage.mjs 管,沒有執行面跑的配對在那裡紅)
 *   (2) 閘腳本自己帶 --selftest(原始碼裡有這個參數)
 *   (3) hook 有自己的測試 packages/design-system/ds-canonical/hooks/tests/test_<hook 去副檔名>.sh(CI 的 hooks:test 全跑)
 * 判定(純函式 computeFailureClassCoverage):
 *   - protected(已有機械防線)→ 至少一道有紅燈證明的防線;0 道 = 紅並指名那一類(刪一道防線讓某類變 0 就是這一格)
 *   - judgment(regex 不可判)→ 至少一道防線(通常是帶 auditDim 的稽核技能,AI 判斷、沒有紅燈證明 —— 表上照實印 0)
 *   - remediating → 不要求(由 audit-failure-class-coverage.mjs 驗 plan)
 *   - catches 指到不存在的類別 = 紅(改名 / 刪類沒同步)
 * 誰用:scripts/gates/static/audit-failure-class-coverage.mjs(PR CI 的閘)、release:status 防線健康(scripts/lib/defense-health.mjs 印表、
 * scripts/tools/release-orchestrator.mjs 讀)。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const REGISTRY_RELATIVE = 'packages/design-system/ds-canonical/references/failure-class-registry.json'
export const HOOK_TESTS_RELATIVE = 'packages/design-system/ds-canonical/hooks/tests'
const FINDING_KEY_PREFIX = 'defense-health/'

/** 一道防線的儀器路徑(hook 列 = 它自己的測試 + CI 那一份;其餘 = implementedBy)。純函式。 */
export function defenseInstruments(row, hookCiCopies = {}) {
  const id = String(row?.id ?? '')
  const out = []
  if (id.startsWith('hook:')) {
    const hook = id.slice('hook:'.length)
    out.push(`${HOOK_TESTS_RELATIVE}/test_${hook.replace(/\.(sh|py|mjs)$/, '')}.sh`)
    for (const target of Array.isArray(hookCiCopies?.[hook]) ? hookCiCopies[hook] : []) out.push(target)
  }
  for (const target of Array.isArray(row?.implementedBy) ? row.implementedBy : []) out.push(target)
  return [...new Set(out)]
}

/**
 * 一支儀器有沒有紅燈證明。facts = { exists(path) → bool, read(path) → string|null }(注入,方便判定表測)。
 * 回傳 { proven, via:'meta-test'|'selftest'|'hook-test'|null, evidence:路徑|null }。
 */
export function redProofOf(instrument, { exists, read }) {
  const path = String(instrument ?? '').split(/\s+/)[0]
  if (path.startsWith(`${HOOK_TESTS_RELATIVE}/`)) return exists(path) ? { proven: true, via: 'hook-test', evidence: path } : { proven: false, via: null, evidence: null }
  // 閘住 scripts/ 哪個子資料夾都行;配對 meta-test 照 scripts/lib/script-placement.mjs 的住處規則住 scripts/tests/<閘的子資料夾>/(BL-315)
  const m = /^scripts\/((?:[A-Za-z0-9_-]+\/)*)([^/]+)\.mjs$/.exec(path)
  if (!m) return { proven: false, via: null, evidence: null }
  const [, dir, script] = m
  const metaTest = [`scripts/tests/${dir}test-${script}.mjs`, `scripts/test-${script}.mjs`].find((candidate) => exists(candidate))
  if (metaTest) return { proven: true, via: 'meta-test', evidence: metaTest }
  if (String(read(path) ?? '').includes('--selftest')) return { proven: true, via: 'selftest', evidence: `${path} --selftest` }
  return { proven: false, via: null, evidence: null }
}

/**
 * 整張表(純函式)。registry = failure-class-registry.json 解析後的物件。
 * @returns {{ rows: {id,status,defenses:string[],proven:{id,via,evidence}[]}[], errors: string[], totals: object }}
 */
export function computeFailureClassCoverage(registry, facts) {
  const classes = Array.isArray(registry?.classes) ? registry.classes : []
  const defenses = Array.isArray(registry?.defenses) ? registry.defenses : []
  const hookCiCopies = registry?.hookCiCopies ?? {}
  const known = new Set(classes.map((c) => c?.id).filter(Boolean))
  const errors = []
  const byClass = new Map([...known].map((id) => [id, { defenses: [], proven: [] }]))
  for (const row of defenses) {
    if (row?.catches === undefined) continue
    const list = Array.isArray(row.catches) ? row.catches : []
    if (!list.length) { errors.push(`${row?.id}:catches 必須是非空的失效類別 id 陣列`); continue }
    const proofs = defenseInstruments(row, hookCiCopies).map((instrument) => redProofOf(instrument, facts)).filter((proof) => proof.proven)
    for (const cls of list) {
      if (!known.has(cls)) { errors.push(`${row.id}:catches 的「${cls}」不是 classes 裡的類別(改名 / 刪類沒同步)`); continue }
      const entry = byClass.get(cls)
      entry.defenses.push(row.id)
      if (proofs.length) entry.proven.push({ id: row.id, via: proofs[0].via, evidence: proofs[0].evidence })
    }
  }
  const rows = classes.filter((c) => c?.id).map((c) => ({ id: c.id, status: c.status, ...byClass.get(c.id) }))
  for (const row of rows) {
    if (row.status === 'protected' && !row.proven.length) {
      errors.push(`${row.id}(protected):沒有任何一道有紅燈證明的防線${row.defenses.length ? `(宣告抓它的 ${row.defenses.join('、')} 都沒有 meta-test / --selftest / hook 測試)` : '(沒有任何一道防線的 catches 列它)'} —— 補一道會紅的防線並在它的 catches 列這一類,或照實改 status`)
    }
    if (row.status === 'judgment' && !row.defenses.length) {
      errors.push(`${row.id}(judgment):沒有任何一道防線的 catches 列它 —— 至少列出跑 auditDim 的那道稽核(例 skill:product-ui-audit)`)
    }
  }
  const count = (status) => rows.filter((row) => row.status === status)
  const totals = {
    classes: rows.length,
    protected: count('protected').length,
    protectedProven: count('protected').filter((row) => row.proven.length).length,
    judgment: count('judgment').length,
    judgmentProven: count('judgment').filter((row) => row.proven.length).length,
    remediating: count('remediating').length,
    defensesDeclaringCatches: defenses.filter((row) => Array.isArray(row?.catches) && row.catches.length).length,
    provenDefenses: new Set(rows.flatMap((row) => row.proven.map((proof) => proof.id))).size,
  }
  return { rows, errors, totals }
}

/** 讀檔版:root 底下的 registry 與證明檔。讀不到 registry = { error }(不當成 0 類)。 */
export function readFailureClassCoverage(root) {
  let registry
  try { registry = JSON.parse(readFileSync(join(root, REGISTRY_RELATIVE), 'utf8')) } catch (error) { return { error: `讀不到 ${REGISTRY_RELATIVE}(${error.message})` } }
  const facts = {
    exists: (path) => existsSync(join(root, path)),
    read: (path) => { try { return readFileSync(join(root, path), 'utf8') } catch { return null } },
  }
  return computeFailureClassCoverage(registry, facts)
}

/** release:status 防線健康的那幾行(讀不到標量不到)。 */
export function formatFailureClassCoverageLines(coverage) {
  if (!coverage || coverage.error) return [`   ⚠️ 品質(失效類別 × 儀器 × 紅燈證明):量不到(${coverage?.error || '沒有讀回'})`]
  const t = coverage.totals
  const lines = [`   ⓘ 品質(失效類別 × 抓它的儀器 × 紅燈證明;failure-class-registry.json catches 反算):${t.classes} 類 —— protected ${t.protected} 類裡 ${t.protectedProven} 類有紅燈證明的防線、judgment ${t.judgment} 類由 AI 稽核兜底(其中 ${t.judgmentProven} 類另有會紅的機械半邊)、remediating ${t.remediating} 類;宣告 catches 的防線 ${t.defensesDeclaringCatches} 道,有紅燈證明 ${t.provenDefenses} 道`]
  for (const error of coverage.errors) lines.push(`   🔴 ${error}`)
  return lines
}

/** 防線健康的發現(鍵 defense-health/<種類>/<對象>,與其他發現同一格式):protected 類沒有會紅的防線、或整張表讀不到。 */
export function failureClassFindings(coverage) {
  if (!coverage || coverage.error) return [{ kind: 'unmeasured', key: `${FINDING_KEY_PREFIX}unmeasured/failure-classes`, detail: `失效類別 × 儀器:${coverage?.error || '沒有讀回'}` }]
  return coverage.rows
    .filter((row) => row.status === 'protected' && !row.proven.length)
    .map((row) => ({ kind: 'failure-class', key: `${FINDING_KEY_PREFIX}failure-class/${row.id}`, detail: `失效類別 ${row.id}(protected)沒有任何一道有紅燈證明的防線` }))
}
