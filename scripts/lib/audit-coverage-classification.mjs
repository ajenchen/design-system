export const AUDIT_COVERAGE_TIERS = Object.freeze([
  'DETERMINISTIC',
  'HOOK-ENFORCED',
  'PURE-JUDGMENT',
  'CI-ENFORCED',
])

export function validateAuditCoverageEntry(entry, { dim = '<unknown>' } = {}) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new Error(`coverage dimension ${dim} must be an object`)
  }
  const keys = Object.keys(entry).sort()
  if (JSON.stringify(keys) !== JSON.stringify(['mechanism', 'tier'])) {
    throw new Error(`coverage dimension ${dim} keys must be exactly mechanism,tier`)
  }
  if (!AUDIT_COVERAGE_TIERS.includes(entry.tier)) {
    throw new Error(`coverage dimension ${dim} has unsupported tier:${entry.tier}`)
  }
  if (typeof entry.mechanism !== 'string' || !entry.mechanism.trim()) {
    throw new Error(`coverage dimension ${dim} has an empty mechanism`)
  }
  return true
}

// 判定表載入之後看不出來的三件事,只能看原文:同一項寫了兩次(後寫的默默蓋掉前面)、
// 檔頭少了某一級的說明、audit-prompts 的標題自己標了另一級。回傳問題清單,空的 = 一致。
export function auditCoverageTextProblems({ matrixSource, rubric, coverage }) {
  const problems = []
  const written = [...matrixSource.matchAll(/^\s*(\d+):\s*\{\s*tier:\s*'/gm)].map(([, dim]) => dim)
  for (const dim of new Set(written)) {
    if (written.filter((value) => value === dim).length > 1) problems.push(`dimension ${dim} is classified more than once`)
  }
  for (const dim of Object.keys(coverage)) {
    if (!written.includes(dim)) problems.push(`dimension ${dim} has no readable row in the matrix source`)
  }
  for (const tier of AUDIT_COVERAGE_TIERS) {
    if (!matrixSource.includes(`- ${tier}:`)) problems.push(`the matrix header does not define ${tier}`)
  }
  for (const [, dim, tier] of rubric.matchAll(/^##\s+(\d+)\.[^\n]*?\((DETERMINISTIC|HOOK-ENFORCED|PURE-JUDGMENT|CI-ENFORCED)[^)]*\)/gm)) {
    const classified = coverage[dim]?.tier ?? 'nothing'
    if (classified !== tier) problems.push(`audit-prompts.md labels dimension ${dim} ${tier}, the matrix says ${classified}`)
  }
  return problems
}
