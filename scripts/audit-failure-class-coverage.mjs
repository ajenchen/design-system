#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/failure-class-registry.json#_meta.invariant 「status 三態:protected(已有 MECHANICAL_CONSUMER / DS_API_FIXED 防線)/ remediating(必帶 plan 指標)/ judgment(regex 不可判,必帶 auditDim 兜底)」 sha:e8109ba3f448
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
 *   4. protected 必帶 note(> 10 字的防線 cite);缺 = 違規(2026-11-20 照程式更正:原寫「建議帶、缺只 warn」,程式其實記成違規)
 *   5. registry 本身必存在且 ≥ 1 class(防「刪 registry 繞閘」)
 *
 * 用法:
 *   node scripts/audit-failure-class-coverage.mjs          # report
 *   node scripts/audit-failure-class-coverage.mjs --check  # exit 1 on violation(preflight / dim 91)
 *
 * @gate-contract
 *   保證: canonical registry packages/design-system/ds-canonical/references/failure-class-registry.json 存在、是單一 regular file、
 *         JSON 可解析、至少一類;每一類有不重複的 id / name,status ∈ {protected, remediating, judgment},
 *         remediating 帶具體 plan、judgment 帶 auditDim、protected 帶具體 note
 *   紅: --check 下任一條不成立 → 逐類列出「❌ 違規」並 exit 1;registry 不存在、是 symlink / hard link、或解析不了 → 不論有沒有 --check 都 exit 1;
 *       配對測試在隔離夾具裡把 status 改成 bogus、或把 registry 換成指到外面的 symlink,本閘都必須紅
 *   綠: 現行 registry 全部合格時 exit 0 並印出各 status 的類數;只讀這一個檔,不讀時間,重複跑結果相同
 */

import fs from 'node:fs'
import path from 'node:path'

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
  if (c.status === 'protected' && !(typeof c.note === 'string' && c.note.trim().length > 10)) {
    errors.push(`${tag}: protected 必帶具體 note(防線 cite)`)
  }
}

console.log('=== Failure-class coverage(dim 91)===')
console.log(`classes: ${classes.length} — protected ${counts.protected} / remediating ${counts.remediating} / judgment ${counts.judgment}`)
if (warns.length) warns.forEach((w) => console.log(`  ⚠️  ${w}`))
if (errors.length) {
  console.error('\n❌ 違規:')
  errors.forEach((e) => console.error(`  - ${e}`))
  if (CHECK) process.exit(1)
} else {
  console.log('✅ 每類病根都有防線 / 具體 plan / audit-dim 兜底')
}
process.exit(0)
