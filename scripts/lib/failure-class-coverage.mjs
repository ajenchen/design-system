/**
 * 失效類別 ↔ 防線(G8;BL-279「增刪改」裡的「刪」與「改」):「品質 = 失效類別 × 抓它的儀器 × 紅燈證明」這張表的唯一算法。
 *
 * 宣告住 packages/design-system/ds-canonical/references/failure-class-registry.json:
 *   - classes[]     = 失效類別(id / status:protected / remediating / judgment;可帶 gaps[{ id, what }] = 照實登記「哪一半沒有機械觸發的防線」)
 *   - defenses[]    = 每一道防線;`catches: [類別 id]` = 這道防線宣告它抓哪幾類(每一類的防線由這個欄位反算,不讀 note 散文)
 *   - hookCiCopies  = 會擋的 hook → 守同一件事的 CI 指令(hook 列的儀器另含它)
 * 不是防線(0.1.0-beta.168 BL-714 (b)):觸發 on-demand / 理由 service 的列 = user 主動叫的服務(rule-placement.md「觸發層級」:
 *   「是 user 要的產出,不是防線」),列在 catches = 紅並指名那一列與那幾類,而且不算進任何一類的防線(不讓它把判斷類「兜」綠)。
 *   值取自 scripts/lib/defense-trigger-model.mjs REASON_TRIGGERS.service(觸發模型的唯一實作),不另寫一份。
 * 判斷者(同上):judgment 類的判斷那一半要有**觸發是機械條件**的判斷者 —— catches 列它的防線裡至少一道是 REASON_TRIGGERS.T5(ai-mechanical)
 *   或 T1(human,由機器提出要人看);確定性檢查(pr-ci / scheduled / release)只管機械那一半,不算判斷者。沒有判斷者 → 必須在 gaps 照實登記,否則紅。
 * 缺口(同上 + BL-518 (1)):gaps 每一筆是一項發現,鍵 defense-health/failure-class-gap/<類別>/<缺口 id>;release:status 防線健康逐項印,
 *   沒有未結待辦的 evidence 整條點名它 → release:auto 合併前停(rule-placement.md「觸發層級」自我迭代的閉合,defense-health.mjs 照既有規則讀 failureClassFindings)。
 *   gaps 是人寫的登記:缺口補上了(例:產品端有了機械觸發的稽核)機器分不出,由補防線的那一包同一輪拿掉該筆並把新防線寫進 catches。
 * 「紅燈證明」= 這道防線的儀器裡至少一支有「該紅的時候會紅」的紀錄,機器讀得到的三種:
 *   (1) 閘腳本 scripts/<子資料夾>/<x>.mjs 有配對 meta-test scripts/tests/<子資料夾>/test-<x>.mjs(run-gate-meta-tests 的配對定義;紅面由誰跑歸
 *       audit-gate-meta-test-coverage.mjs 管,沒有執行面跑的配對在那裡紅)
 *   (2) 閘腳本自己帶 --selftest(原始碼裡有這個參數)
 *   (3) hook 有自己的測試 packages/design-system/ds-canonical/hooks/tests/test_<hook 去副檔名>.sh(CI 的 hooks:test 全跑)
 * 判定(純函式 computeFailureClassCoverage):
 *   - protected(已有機械防線)→ 至少一道有紅燈證明的防線;0 道 = 紅並指名那一類(刪一道防線讓某類變 0 就是這一格)
 *   - judgment(regex 不可判)→ 至少一道機械觸發的判斷者(AI 判斷、通常沒有紅燈證明 —— 表上照實印 0),或照實登記 gaps;兩者皆無 = 紅
 *   - remediating → 不要求(由 audit-failure-class-coverage.mjs 驗 plan)
 *   - catches 指到不存在的類別 = 紅(改名 / 刪類沒同步);on-demand / service 的列寫了 catches = 紅
 *   - gaps 形狀不對(不是非空陣列、缺 id / what、id 重複)= 紅
 * 誰用:scripts/gates/static/audit-failure-class-coverage.mjs(PR CI 的閘)、release:status 防線健康(scripts/lib/defense-health.mjs 印表、
 * scripts/tools/release-orchestrator.mjs 讀)。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REASON_TRIGGERS } from './defense-trigger-model.mjs'

export const REGISTRY_RELATIVE = 'packages/design-system/ds-canonical/references/failure-class-registry.json'
export const HOOK_TESTS_RELATIVE = 'packages/design-system/ds-canonical/hooks/tests'
const FINDING_KEY_PREFIX = 'defense-health/'
/** 判斷者的觸發:T5 AI 執行(觸發必須是機械條件)與 T1 人為(由機器偵測並提出);值取觸發模型,不另寫。 */
export const JUDGE_TRIGGERS = [...REASON_TRIGGERS.T5, ...REASON_TRIGGERS.T1]
const GAP_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** 這一列是不是 user 主動叫的服務(不是防線):觸發在 REASON_TRIGGERS.service 裡,或理由寫 service。純函式。 */
export function isUserRequestedService(row) {
  return REASON_TRIGGERS.service.includes(row?.trigger) || row?.reason === 'service'
}

/** 缺口的發現鍵(與防線健康其他發現同一格式)。 */
export const failureClassGapKey = (classId, gapId) => `${FINDING_KEY_PREFIX}failure-class-gap/${classId}/${gapId}`

/** 一類的 gaps → [{ id, what, key }];形狀不對的推進 errors、不收。沒寫 gaps = []。純函式。 */
function gapsOf(cls, errors) {
  if (cls?.gaps === undefined) return []
  if (!Array.isArray(cls.gaps) || !cls.gaps.length) { errors.push(`${cls.id}:gaps 必須是非空陣列(沒有缺口就不寫這個欄位)`); return [] }
  const seen = new Set()
  const out = []
  for (const gap of cls.gaps) {
    const id = gap?.id
    const what = typeof gap?.what === 'string' ? gap.what.trim() : ''
    if (typeof id !== 'string' || !GAP_ID.test(id) || what.length < 10) { errors.push(`${cls.id}:gaps 每一筆要有 id(小寫英數與 -)與 what(哪一半沒有機械觸發的防線、為什麼,至少 10 字),實得 ${JSON.stringify(gap)}`); continue }
    if (seen.has(id)) { errors.push(`${cls.id}:gaps 的 id「${id}」重複`); continue }
    seen.add(id)
    out.push({ id, what, key: failureClassGapKey(cls.id, id) })
  }
  return out
}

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
 * @returns {{ rows: {id,status,defenses:string[],judges:string[],proven:{id,via,evidence}[],gaps:{id,what,key}[]}[], errors: string[], totals: object }}
 */
export function computeFailureClassCoverage(registry, facts) {
  const classes = Array.isArray(registry?.classes) ? registry.classes : []
  const defenses = Array.isArray(registry?.defenses) ? registry.defenses : []
  const hookCiCopies = registry?.hookCiCopies ?? {}
  const known = new Set(classes.map((c) => c?.id).filter(Boolean))
  const errors = []
  const byClass = new Map([...known].map((id) => [id, { defenses: [], judges: [], proven: [] }]))
  for (const row of defenses) {
    if (row?.catches === undefined) continue
    const list = Array.isArray(row.catches) ? row.catches : []
    if (!list.length) { errors.push(`${row?.id}:catches 必須是非空的失效類別 id 陣列`); continue }
    // user 主動叫的服務不是防線:指名、而且不算進任何一類(否則判斷類會被它「兜」綠,BL-714 就是這一格)
    if (isUserRequestedService(row)) {
      errors.push(`${row.id}:觸發 ${row.trigger}(理由 ${row.reason})是 user 主動叫的服務,不是防線(rule-placement.md「觸發層級」:「是 user 要的產出,不是防線」),卻在 catches 列了 ${list.join('、')} —— 從 catches 拿掉;那幾類沒有機械觸發的那一半照實寫進 classes[].gaps`)
      continue
    }
    const proofs = defenseInstruments(row, hookCiCopies).map((instrument) => redProofOf(instrument, facts)).filter((proof) => proof.proven)
    for (const cls of list) {
      if (!known.has(cls)) { errors.push(`${row.id}:catches 的「${cls}」不是 classes 裡的類別(改名 / 刪類沒同步)`); continue }
      const entry = byClass.get(cls)
      entry.defenses.push(row.id)
      if (JUDGE_TRIGGERS.includes(row.trigger)) entry.judges.push(row.id)
      if (proofs.length) entry.proven.push({ id: row.id, via: proofs[0].via, evidence: proofs[0].evidence })
    }
  }
  const rows = classes.filter((c) => c?.id).map((c) => ({ id: c.id, status: c.status, ...byClass.get(c.id), gaps: gapsOf(c, errors) }))
  for (const row of rows) {
    if (row.status === 'protected' && !row.proven.length) {
      errors.push(`${row.id}(protected):沒有任何一道有紅燈證明的防線${row.defenses.length ? `(宣告抓它的 ${row.defenses.join('、')} 都沒有 meta-test / --selftest / hook 測試)` : '(沒有任何一道防線的 catches 列它)'} —— 補一道會紅的防線並在它的 catches 列這一類,或照實改 status`)
    }
    if (row.status === 'judgment' && !row.judges.length && !row.gaps.length) {
      errors.push(`${row.id}(judgment):判斷那一半沒有機械觸發的判斷者${row.defenses.length ? `(列它的 ${row.defenses.join('、')} 都不是 ${JUDGE_TRIGGERS.join(' / ')},確定性檢查只管機械那一半)` : '(沒有任何一道防線的 catches 列它)'},也沒有照實登記 gaps —— 補一道機械觸發的 AI / 人判斷並在它的 catches 列這一類,或在 classes[].gaps 寫明哪一半沒有防線`)
    }
  }
  const count = (status) => rows.filter((row) => row.status === status)
  const totals = {
    classes: rows.length,
    protected: count('protected').length,
    protectedProven: count('protected').filter((row) => row.proven.length).length,
    judgment: count('judgment').length,
    judgmentJudged: count('judgment').filter((row) => row.judges.length).length,
    judgmentProven: count('judgment').filter((row) => row.proven.length).length,
    remediating: count('remediating').length,
    defensesDeclaringCatches: defenses.filter((row) => Array.isArray(row?.catches) && row.catches.length && !isUserRequestedService(row)).length,
    provenDefenses: new Set(rows.flatMap((row) => row.proven.map((proof) => proof.id))).size,
    gaps: rows.reduce((sum, row) => sum + row.gaps.length, 0),
    classesWithGaps: rows.filter((row) => row.gaps.length).length,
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
  const lines = [`   ⓘ 品質(失效類別 × 抓它的儀器 × 紅燈證明;failure-class-registry.json catches 反算):${t.classes} 類 —— protected ${t.protected} 類裡 ${t.protectedProven} 類有紅燈證明的防線、judgment ${t.judgment} 類裡 ${t.judgmentJudged ?? 0} 類有機械觸發的判斷者(${t.judgmentProven} 類另有會紅的機械半邊)、remediating ${t.remediating} 類;宣告 catches 的防線 ${t.defensesDeclaringCatches} 道,有紅燈證明 ${t.provenDefenses} 道`]
  const gaps = (coverage.rows ?? []).flatMap((row) => (row.gaps ?? []).map((gap) => ({ ...gap, cls: row.id })))
  if (gaps.length) {
    lines.push(`   ⚠️ 照實登記的缺口(沒有機械觸發的防線;user 叫才跑的服務不算):${gaps.length} 個、${t.classesWithGaps ?? new Set(gaps.map((gap) => gap.cls)).size} 類 —— 每個鍵要有未結待辦的 evidence 整條點名,否則 release:auto 合併前停`)
    for (const gap of gaps) lines.push(`      · ${gap.key}:${gap.what}`)
  }
  for (const error of coverage.errors) lines.push(`   🔴 ${error}`)
  return lines
}

/**
 * 防線健康的發現(鍵 defense-health/<種類>/<對象>,與其他發現同一格式):protected 類沒有會紅的防線、照實登記的缺口(每筆一項)、或整張表讀不到。
 * 缺口的種類是 failure-class-gap(鍵 defense-health/failure-class-gap/<類別>/<缺口 id>),與 failure-class 分開,前綴不相撞。
 */
export function failureClassFindings(coverage) {
  if (!coverage || coverage.error) return [{ kind: 'unmeasured', key: `${FINDING_KEY_PREFIX}unmeasured/failure-classes`, detail: `失效類別 × 儀器:${coverage?.error || '沒有讀回'}` }]
  const rows = Array.isArray(coverage.rows) ? coverage.rows : []
  return [
    ...rows
      .filter((row) => row.status === 'protected' && !row.proven.length)
      .map((row) => ({ kind: 'failure-class', key: `${FINDING_KEY_PREFIX}failure-class/${row.id}`, detail: `失效類別 ${row.id}(protected)沒有任何一道有紅燈證明的防線` })),
    ...rows.flatMap((row) => (row.gaps ?? []).map((gap) => ({ kind: 'failure-class-gap', key: gap.key, detail: `失效類別 ${row.id}(${row.status})照實登記的缺口 ${gap.id}:${gap.what}` }))),
  ]
}
