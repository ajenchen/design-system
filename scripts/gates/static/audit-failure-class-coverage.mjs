#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/failure-class-registry.json#_meta.invariant 「status 三態:protected(已有 MECHANICAL_CONSUMER / DS_API_FIXED 防線)/ remediating(必帶 plan 指標)/ judgment(regex 不可判,必帶 auditDim 兜底)」 sha:e8109ba3f448
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「是 user 要的產出,不是防線」 sha:202847d1006e
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**觸發必須是機械條件**」 sha:202847d1006e
/**
 * audit-failure-class-coverage.mjs — 「每類病根必有防線」常設閘(deep-audit dim 91)
 *
 * 2026-07-10 user verbatim「以後其他 Consumer 來做 WM 一樣的設計的時候,是否可以被好好治理
 * 避免發生不該發生的問題?…這應該是建立治理的基本原則吧?且稽核應該也會確認這個基本原則吧?」
 *
 * Registry SSOT:packages/design-system/ds-canonical/references/failure-class-registry.json
 * 規則(fail-closed):
 *   1. 每 class 必有 status ∈ {protected, remediating, judgment}
 *   2. remediating 必帶 plan(具體指標,禁空泛)
 *   3. judgment 必帶 auditDim(regex 不可判 → audit dim 兜底,不可裸放)
 *   4. 類別 ↔ 防線由欄位相連(2026-12-07 G8,取代「protected 必帶 note > 10 字」):每道防線在 defenses[].catches 宣告它抓哪幾類,
 *      每一類的防線由這個欄位反算(note 只是說明,機器不讀)。protected 至少一道有紅燈證明的防線(配對 meta-test / --selftest / hook 測試),
 *      judgment 的判斷那一半要有觸發是機械條件的判斷者(ai-mechanical / human),沒有就在 classes[].gaps 照實登記;catches 指到不存在的類、
 *      on-demand / service 的列(user 主動叫的服務,不是防線)寫 catches、gaps 形狀不對 = 違規(0.1.0-beta.168 BL-714 (b))。
 *      算法唯一住處 = scripts/lib/failure-class-coverage.mjs。刪一道防線讓某個 protected 類變成 0 道會紅的防線 → 違規並指名那一類。
 *   5. registry 本身必存在且 ≥ 1 class(防「刪 registry 繞閘」)
 *
 * 用法:
 *   node scripts/gates/static/audit-failure-class-coverage.mjs          # report
 *   node scripts/gates/static/audit-failure-class-coverage.mjs --check  # exit 1 on violation(preflight / dim 91)
 *   node scripts/gates/static/audit-failure-class-coverage.mjs --table  # 另印「失效類別 × 儀器 × 紅燈證明」逐類表
 *
 * @gate-contract
 *   保證: canonical registry packages/design-system/ds-canonical/references/failure-class-registry.json 存在、是單一 regular file、
 *         JSON 可解析、至少一類;每一類有不重複的 id / name,status ∈ {protected, remediating, judgment},
 *         remediating 帶具體 plan、judgment 帶 auditDim 且至少一道機械觸發的判斷者(ai-mechanical / human)的 catches 列它或照實登記 gaps、
 *         protected 至少一道有紅燈證明的防線的 catches 列它;on-demand / service 的列沒有 catches;每筆 gaps 有 id 與 what、id 不重複
 *   紅: --check 下任一條不成立 → 逐類列出「❌ 違規」並 exit 1;registry 不存在、是 symlink / hard link、或解析不了 → 不論有沒有 --check 都 exit 1;
 *       配對測試在隔離夾具裡把 status 改成 bogus、把 registry 換成指到外面的 symlink、刪掉某個 protected 類唯一一道會紅的防線、
 *       把那道防線的紅燈證明檔拿掉、catches 寫一個不存在的類、judgment 類既沒有判斷者也沒有 gaps(含只剩確定性檢查列它)、
 *       on-demand 服務寫回 catches、gaps 缺欄或 id 重複,本閘都必須紅並指名
 *   綠: 現行 registry 全部合格時 exit 0 並印出各 status 的類數;只讀這一個檔,不讀時間,重複跑結果相同
 */

import fs from 'node:fs'
import path from 'node:path'
import { computeFailureClassCoverage } from '../../lib/failure-class-coverage.mjs'

function valueOf(flag) {
  const index = process.argv.indexOf(flag)
  if (index < 0) return null
  if (!process.argv[index + 1] || process.argv[index + 1].startsWith('--')) {
    console.error(`❌ ${flag} requires a value`)
    process.exit(2)
  }
  return process.argv[index + 1]
}

const ROOT = fs.realpathSync(path.resolve(valueOf('--root') || process.cwd()))
const CHECK = process.argv.includes('--check')
const REGISTRY_RELATIVE = 'packages/design-system/ds-canonical/references/failure-class-registry.json'
const REG = path.resolve(ROOT, REGISTRY_RELATIVE)

const errors = []
const warns = []

if (path.relative(ROOT, REG).startsWith(`..${path.sep}`) || !fs.existsSync(REG)) {
  console.error(`❌ canonical failure-class registry 不存在:${REGISTRY_RELATIVE}(刪 registry 繞閘 = fail-closed)`)
  process.exit(1)
}

const registryInfo = fs.lstatSync(REG)
if (!registryInfo.isFile() || registryInfo.isSymbolicLink() || registryInfo.nlink !== 1) {
  console.error(`❌ canonical failure-class registry 必須是單一 regular file:${REGISTRY_RELATIVE}`)
  process.exit(1)
}

let reg
try {
  reg = JSON.parse(fs.readFileSync(REG, 'utf8'))
} catch (e) {
  console.error(`❌ registry JSON parse fail: ${e.message}`)
  process.exit(1)
}

if (!reg || typeof reg !== 'object' || Array.isArray(reg) || !Array.isArray(reg.classes)) {
  console.error('❌ registry root 必須是含 classes array 的 object')
  process.exit(1)
}

const classes = reg.classes
if (classes.length < 1) errors.push('registry 空(≥1 class 必要)')

const VALID = new Set(['protected', 'remediating', 'judgment'])
const counts = { protected: 0, remediating: 0, judgment: 0 }
const seenIds = new Set()

for (const c of classes) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) {
    errors.push('(invalid row): class row 必須是 object')
    continue
  }
  const tag = c.id || c.name || '(unnamed)'
  if (typeof c.id !== 'string' || !c.id.trim() || typeof c.name !== 'string' || !c.name.trim()) {
    errors.push(`${tag}: 缺有效 id / name`)
  } else if (seenIds.has(c.id)) {
    errors.push(`${tag}: id 重複`)
  } else {
    seenIds.add(c.id)
  }
  if (!VALID.has(c.status)) {
    errors.push(`${tag}: status "${c.status}" 不在 {protected, remediating, judgment}`)
    continue
  }
  counts[c.status]++
  if (c.status === 'remediating' && !(c.plan && c.plan.trim().length > 10)) {
    errors.push(`${tag}: remediating 必帶具體 plan 指標(現況缺/太空泛)`)
  }
  if (c.status === 'judgment' && !(c.auditDim && String(c.auditDim).trim())) {
    errors.push(`${tag}: judgment 必帶 auditDim 兜底(regex 不可判 ≠ 可裸放)`)
  }
}

// 類別 ↔ 防線(G8):每一類的防線由 defenses[].catches 反算,紅燈證明讀 --root 底下的檔(配對 meta-test / --selftest / hook 測試)
const coverage = computeFailureClassCoverage(reg, {
  exists: (relative) => fs.existsSync(path.resolve(ROOT, relative)),
  read: (relative) => { try { return fs.readFileSync(path.resolve(ROOT, relative), 'utf8') } catch { return null } },
})
errors.push(...coverage.errors)

console.log('=== Failure-class coverage(dim 91)===')
console.log(`classes: ${classes.length} — protected ${counts.protected} / remediating ${counts.remediating} / judgment ${counts.judgment}`)
const t = coverage.totals
console.log(`品質 = 失效類別 × 儀器 × 紅燈證明:protected ${t.protected} 類裡 ${t.protectedProven} 類有會紅的防線;judgment ${t.judgment} 類裡 ${t.judgmentJudged} 類有機械觸發的判斷者(另有會紅的機械半邊 ${t.judgmentProven} 類);宣告 catches 的防線 ${t.defensesDeclaringCatches} 道、有紅燈證明 ${t.provenDefenses} 道;照實登記的缺口 ${t.gaps} 個(${t.classesWithGaps} 類,防線健康逐項點名)`)
if (process.argv.includes('--table')) {
  for (const row of coverage.rows) {
    console.log(`  ${row.id}(${row.status}):防線 ${row.defenses.length} 道 ${row.defenses.join('、') || '—'};紅燈證明 ${row.proven.length} 道 ${row.proven.map((proof) => `${proof.id}[${proof.via}: ${proof.evidence}]`).join('、') || '—'}${row.status === 'judgment' ? `;判斷者 ${row.judges.join('、') || '—'}` : ''}${row.gaps.length ? `;缺口 ${row.gaps.map((gap) => gap.id).join('、')}` : ''}`)
  }
}
if (warns.length) warns.forEach((w) => console.log(`  ⚠️  ${w}`))
if (errors.length) {
  console.error('\n❌ 違規:')
  errors.forEach((e) => console.error(`  - ${e}`))
  if (CHECK) process.exit(1)
} else {
  console.log('✅ protected 都有紅燈證明的防線 / remediating 有具體 plan / judgment 有機械觸發的判斷者或照實登記缺口(缺口由防線健康逐項點名)')
}
process.exit(0)
