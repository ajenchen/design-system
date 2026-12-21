#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#Meta-Pattern 預警 「Meta-Pattern 預警(31 active M-rules)」 sha:2791591885b3
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#2026-05-10 cluster cross-link 「31 M-rules(M1-M32 + M36 + M37,M16/M21/M27/M33/M34/M35 retired)分 6 cluster」 sha:eef75cc7343f
 * @implements-reviewed 2026-12-20: 兩段(Meta-Pattern 預警 / 2026-05-10 cluster cross-link)又因 M20 那一列拿掉兩個沿革括號(「2026-05-22 prune codify per Rule-of-3 violation fix」與 Mechanism 11 退場的量測句;開場固定載入 A6 超限,0.1.0-beta.168 合回點 mp-ci5)而變;M-rule 條數與 retired 清單沒變,計數判定不用改
 * @implements-reviewed 2026-12-20: 兩段(Meta-Pattern 預警 / 2026-05-10 cluster cross-link)這版因 M20 那一列 Sub-rule M33 的 Rule 句把「WARN + next-turn inject(stop_self_audit.sh Mechanism 11;提醒寫在功能狀態、下一回合注入,不需遙測)」改成「寫的當下自查:真 prereq 寫出缺的 deliverable,否則照做」而變(機器只留 Mechanism 11b;0.1.0-beta.168 hook3b,BL-760);M-rule 條數與 retired 清單沒變,計數判定不用改
 * @implements-reviewed 2026-12-14: 兩段(Meta-Pattern 預警 / 2026-05-10 cluster cross-link)這版因 BL-494 甲把 12 句寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md、原處換成「機械面 → meta-patterns-enforcement.md」指向而變;M-rule 條數與 retired 清單沒變,計數判定不用改
 * @implements-reviewed 2026-12-14: 兩段(Meta-Pattern 預警 / 2026-05-10 cluster cross-link)這版因 M10「掃描不得截斷」加「rg 必加 `--no-ignore`(根 `.ignore` 略過的生成輸出也是讀者」而變(BL-495);M-rule 條數與 retired 清單沒變,計數判定不用改
 * @implements-reviewed 2026-12-15: 兩段(Meta-Pattern 預警 / 2026-05-10 cluster cross-link)這版因 M10「掃描不得截斷」那一句把「rg 必加 `--no-ignore`」改成「rg 必加 `-uu`」(rg 預設也不讀 .claude / .agents / .codex 等隱藏目錄,盤讀者會漏;BL-535),只換旗標、要求沒變而變;M-rule 條數與 retired 清單沒變,計數判定不用改
 * @implements-reviewed 2026-12-08: 兩段(Meta-Pattern 預警 / 2026-05-10 cluster cross-link)這版因 M7 加「接手不取代」子規則、M10 / M32 / M37 各加一句而變;M-rule 條數與 retired 清單沒變,計數判定不用改
 * @implements-reviewed 2026-12-07: 兩段(Meta-Pattern 預警 / 2026-05-10 cluster cross-link)都因 M18 列的後綴清單補「Rich / Variant)」而變;M-rule 條數與 retired 清單沒變,計數不用改
 * sync-governance-counters.mjs — Dynamic counter source for governance metrics
 *
 * 2026-05-18 D6 codify(per autonomous batch sub-agent 3 finding + codex P0-3):
 * Hardcoded counters across CLAUDE.md / SKILL.md / hook caps / audit prompts drift.
 * This script counts actual artifacts + outputs a JSON source-of-truth for both
 * audits & docs to reference instead of hardcoded N values.
 *
 * Counts:
 *   - hooks:     canonical `ds-canonical/hooks/{*.sh,*.py}` excluding retired/tests/_internal
 *   - mRules:    canonical `ds-canonical/rules/meta-patterns.md` table rows + `## M<N>` headings
 *   - auditDims: canonical `ds-canonical/skills/design-system-audit/SKILL.md` numbered table rows
 *   - traits:    `*.spec.md` frontmatter `traits:` enumeration
 *
 * Output: `generated/governance/governance-counters.json`
 *
 * Hardcoded-count drift(--check 紅):治理文件寫死的 audit dims / hooks / skills / M-rules 總數必須等於上面的實數。
 *   掃哪些檔、怎麼比 → scripts/lib/governance-count-drift.mjs;兩面對照 → scripts/tests/tools/test-sync-governance-counters.mjs。
 *   CI:ci.yml → governance-build-graph.mjs --check → generate-governance-metadata.mjs --check → 本檔 --check。
 *
 * Usage:
 *   node scripts/tools/sync-governance-counters.mjs            # write log + console
 *   node scripts/tools/sync-governance-counters.mjs --check    # exit 1 if hardcoded drift detected
 *   node scripts/tools/sync-governance-counters.mjs --quiet    # silent unless drift
 */

import fs from 'node:fs'
import path from 'node:path'
import { globSync } from 'node:fs'
import { load as loadYaml } from 'js-yaml'
import { resolveLiveCountFiles, scanCountDrift, SCOPE_LEFTOVER_ROOTS, scopeLeftoverScanned } from '../lib/governance-count-drift.mjs'
import { runClosedGit } from '../lib/closed-tool-execution.mjs'

const ROOT = process.cwd()
const CHECK = process.argv.includes('--check')
const QUIET = process.argv.includes('--quiet')

// ── Counts ───────────────────────────────────────────────────────────

// 1) Hooks(對齊 session_start_governance_check.sh「Check 7」的 hook 數 find 判斷式:排除 retired/、tests/ 與 `_*` helper)
const CANONICAL = 'packages/design-system/ds-canonical'
const hookFiles = globSync(`${CANONICAL}/hooks/**/*.{sh,py}`, { cwd: ROOT })
  .filter(f => !f.includes('/retired/'))
  .filter(f => !f.includes('/tests/'))
  .filter(f => !path.basename(f).startsWith('_'))
const hookCount = hookFiles.length

// 2) M-rules(支援 table-row + heading 兩種,對齊 audit-preflight.mjs P0-2 fix)
const metaPath = path.join(ROOT, CANONICAL, 'rules/meta-patterns.md')
const metaContent = fs.existsSync(metaPath) ? fs.readFileSync(metaPath, 'utf-8') : ''
const mRuleSet = new Set()
for (const m of metaContent.matchAll(/\|\s*\*\*M(\d+)\*\*\s*\|/g)) mRuleSet.add(parseInt(m[1]))
for (const m of metaContent.matchAll(/^##\s+M(\d+)\b/gm)) mRuleSet.add(parseInt(m[1]))
const mRules = [...mRuleSet].sort((a, b) => a - b)
const mRuleCount = mRules.length

// 3) Audit dims(讀 design-system-audit SKILL.md「## The audit dimensions」底下各 Group 表,grep numbered rows)
const skillPath = path.join(ROOT, CANONICAL, 'skills/design-system-audit/SKILL.md')
const skillContent = fs.existsSync(skillPath) ? fs.readFileSync(skillPath, 'utf-8') : ''
const dimRows = [...skillContent.matchAll(/^\|\s*(\d+)\s*\|\s*\*\*([^*]+)\*\*/gm)]
const dimNums = dimRows.map(m => parseInt(m[1]))
const dimCount = dimNums.length
const dimMin = dimNums.length ? Math.min(...dimNums) : 0
const dimMax = dimNums.length ? Math.max(...dimNums) : 0

// 4) Spec traits(frontmatter traits enumeration)
const specFiles = globSync('packages/design-system/src/**/*.spec.md', { cwd: ROOT })
const traitSet = new Set()
for (const f of specFiles) {
  const c = fs.readFileSync(path.join(ROOT, f), 'utf-8')
  const fm = c.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!fm) continue
  const tr = fm[1].match(/traits:\s*\n((?:\s+-\s+\w+\s*\n)+)/)
  if (!tr) continue
  for (const m of tr[1].matchAll(/-\s+(\w+)/g)) traitSet.add(m[1])
}
const traitCount = traitSet.size

// ── Drift detection (against well-known hardcoded SSOT lines) ─────────
// SSOT canonical reference points(每加新 SSOT-pointer-hardcode 必加 entry):
const drifts = []

// session_start_governance_check.sh「Check 7」的 hard cap(`HOOK_COUNT" -gt N`)
const sessStartPath = path.join(ROOT, CANONICAL, 'hooks/session_start_governance_check.sh')
if (fs.existsSync(sessStartPath)) {
  const c = fs.readFileSync(sessStartPath, 'utf-8')
  const m = c.match(/HOOK_COUNT"\s*-gt\s*(\d+)/)
  if (m) {
    const cap = parseInt(m[1])
    if (hookCount > cap) drifts.push(`session_start_governance_check.sh hard cap ${cap} < actual ${hookCount}`)
  }
}

// Bootstrap hooks-text (loose: extract "Hooks **N soft / M hard**")。PNG 2026-07-16:治理核心
// 遷 AGENTS.md(CLAUDE.md = @import 薄殼)→ 先讀 AGENTS.md,fallback CLAUDE.md。
const claudeMdPath = ['AGENTS.md', 'CLAUDE.md'].map((f) => path.join(ROOT, f)).find((f) => fs.existsSync(f) && /Hooks\s+\*\*/.test(fs.readFileSync(f, 'utf-8'))) || path.join(ROOT, 'AGENTS.md')
if (fs.existsSync(claudeMdPath)) {
  const c = fs.readFileSync(claudeMdPath, 'utf-8')
  const m = c.match(/Hooks\s+\*\*(\d+)\s+soft\s+\/\s+(\d+)\s+hard\*\*/)
  if (m) {
    const claudeHard = parseInt(m[2])
    if (hookCount > claudeHard) drifts.push(`CLAUDE.md hard cap ${claudeHard} < actual ${hookCount}`)
  }
}

// SKILL.md "The N audit dimensions" header
const skillDimHeaderMatch = skillContent.match(/^##\s+The\s+(\d+)\s+audit\s+dimensions/m)
if (skillDimHeaderMatch) {
  const declared = parseInt(skillDimHeaderMatch[1])
  if (declared !== dimCount) drifts.push(`SKILL.md "The ${declared} audit dimensions" != actual table rows ${dimCount}`)
}

// 2026-05-23 codex 抓 detector 漏 title pattern `# Design System Audit (N dimensions, ...)`:
// 廣 capture 任何 SKILL.md / hook / spec.md 含「N dimensions」/「N audit dims」/「N M-rules」 hardcoded stale
const titlePattern = /^#\s+Design System Audit\s*\((\d+)\s+dimensions/m
const titleMatch = skillContent.match(titlePattern)
if (titleMatch) {
  const declared = parseInt(titleMatch[1])
  if (declared !== dimCount) drifts.push(`SKILL.md title "${declared} dimensions" != actual ${dimCount}`)
}

// Hook session_start text drift(per codex finding 2026-05-23):
const sessStartContent = fs.existsSync(sessStartPath) ? fs.readFileSync(sessStartPath, 'utf-8') : ''
for (const m of sessStartContent.matchAll(/(\d+)\s+audit\s+dims/g)) {
  const declared = parseInt(m[1])
  if (declared !== dimCount) drifts.push(`session_start_governance_check.sh text "${m[0]}" != actual ${dimCount}`)
}
// 與下方多檔掃描同寬(broad-vs-narrow gap,M7/M34):可抓「N active M-rules」與「N 條 M-rules」
for (const m of sessStartContent.matchAll(/(\d+)\s*(?:active|條)?\s*M-rules(?!-)/g)) {
  const declared = parseInt(m[1])
  if (declared !== mRuleCount) drifts.push(`session_start_governance_check.sh text "${m[0]}" != actual ${mRuleCount}`)
}

// 2026-05-23 升級:M-rule count text drift 跨多 file
// SSOT pattern:`N active M-rules` 或 `N M-rules`(loose match,排 historical / planning / scratch / tmp)
const mRuleTextFiles = [
  'AGENTS.md',
  'CLAUDE.md',
  `${CANONICAL}/rules/README.md`,
  `${CANONICAL}/rules/meta-patterns.md`,
  `${CANONICAL}/skills/codex-collab/references/brief-template.md`,
  `${CANONICAL}/skills/deep-audit-cross-codex/references/phase-a-workflow.md`,
  `${CANONICAL}/skills/deep-audit-cross-codex/references/phase-b-codex-brief.md`,
  '.claude-plugin/plugin.json',
  '.claude-plugin/marketplace.json',
]
for (const rel of mRuleTextFiles) {
  const p = path.join(ROOT, rel)
  if (!fs.existsSync(p)) continue
  const c = fs.readFileSync(p, 'utf-8')
  const matches = [...c.matchAll(/(\d+)\s*(?:active|條)?\s*M-rules(?!-)/g)]
  for (const m of matches) {
    const declared = parseInt(m[1])
    if (declared !== mRuleCount) {
      drifts.push(`${rel} states "${m[0]}" but actual = ${mRuleCount}`)
    }
  }
}

// 2026-05-23:npm scope leftover detection(qijenchen SSOT — your-org 應 0 references)
// 掃描範圍的判定住 scripts/lib/governance-count-drift.mjs scopeLeftoverScanned(build graph 用同一個宣告輸入)。
const scopeLeftovers = []
const scopeScanned = new Set()
for (const root of SCOPE_LEFTOVER_ROOTS) {
  if (!fs.existsSync(path.join(ROOT, root))) continue
  const files = globSync(`${root}/**/*.{json,md,ts,tsx,mjs,yml,yaml}`, { cwd: ROOT })
  for (const f of files) {
    if (!scopeLeftoverScanned(f)) continue
    scopeScanned.add(f)
    const c = fs.readFileSync(path.join(ROOT, f), 'utf-8')
    // 2026-06-08 fix:原 regex 大小寫敏感 → 漏抓 scaffold 佔位 `Your-Org DS Owner`(大寫)。
    // 加 `i` flag,catch Your-Org / your-org / YOUR-ORG 全形,防 placeholder 殘留無聲漂移。
    if (/@your-org\//i.test(c) || /your-org\b/i.test(c)) {
      scopeLeftovers.push(f)
    }
  }
}
// git 列出、範圍內、這裡卻沒掃到的檔 ≠ 沒有殘留(M37;2026-12-15 規格核對必修):以前在治理重產的暫存工作區裡少放一個檔就
// 靜默少掃一個。刪掉的檔請連同刪除一起暫存;工作區裡缺,代表 build graph 的 scope-leftover-scan 宣告漏了它。
{
  const listed = runClosedGit(['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...SCOPE_LEFTOVER_ROOTS], { cwd: ROOT, maxOutputBytes: 16 * 1024 * 1024, timeoutMs: 30_000 })
  if (listed.error || listed.signal !== null || listed.status !== 0) throw new Error(`git ls-files failed (${listed.status ?? listed.signal ?? listed.error?.message})`)
  const unscanned = String(listed.stdout).split('\0').filter(Boolean).filter((f) => scopeLeftoverScanned(f) && !scopeScanned.has(f)).sort()
  if (unscanned.length) throw new Error(`your-org 殘留掃描:git 列出、在掃描範圍內的檔沒掃到(讀不到 ≠ 沒有殘留):\n  ${unscanned.join('\n  ')}`)
}
if (scopeLeftovers.length) {
  drifts.push(`@qijenchen scope drift — your-org leftover in ${scopeLeftovers.length} file(s):\n  ${scopeLeftovers.join('\n  ')}`)
}

// 2026-05-23:Plugin manifest consistency (.claude-plugin/plugin.json + marketplace.json)
const pluginJsonPath = path.join(ROOT, '.claude-plugin/plugin.json')
const marketplaceJsonPath = path.join(ROOT, '.claude-plugin/marketplace.json')
if (fs.existsSync(pluginJsonPath) && fs.existsSync(marketplaceJsonPath)) {
  try {
    const plugin = JSON.parse(fs.readFileSync(pluginJsonPath, 'utf-8'))
    const market = JSON.parse(fs.readFileSync(marketplaceJsonPath, 'utf-8'))
    const marketPlugin = market.plugins?.find(p => p.name === plugin.name)
    if (!marketPlugin) {
      drifts.push(`marketplace.json plugins[] missing entry for "${plugin.name}"`)
    } else if (marketPlugin.version !== plugin.version) {
      drifts.push(`plugin.json version "${plugin.version}" != marketplace.json plugins[].version "${marketPlugin.version}"`)
    }
  } catch (e) {
    drifts.push(`Plugin manifest JSON parse error: ${e.message}`)
  }
}

// 2026-05-23:npm workspace package version consistency vs root changeset
const rootPkgPath = path.join(ROOT, 'package.json')
const dsPkgPath = path.join(ROOT, 'packages/design-system/package.json')
const sbPkgPath = path.join(ROOT, 'packages/storybook-config/package.json')
if (fs.existsSync(dsPkgPath) && fs.existsSync(sbPkgPath)) {
  try {
    const dsPkg = JSON.parse(fs.readFileSync(dsPkgPath, 'utf-8'))
    const sbPkg = JSON.parse(fs.readFileSync(sbPkgPath, 'utf-8'))
    if (dsPkg.name !== '@qijenchen/design-system') {
      drifts.push(`packages/design-system/package.json name="${dsPkg.name}" != "@qijenchen/design-system"`)
    }
    if (sbPkg.name !== '@qijenchen/storybook-config') {
      drifts.push(`packages/storybook-config/package.json name="${sbPkg.name}" != "@qijenchen/storybook-config"`)
    }
  } catch (e) {
    drifts.push(`Package JSON parse error: ${e.message}`)
  }
}

// ── 2026-05-30 comprehensive count-drift scan(per user「該 SSOT 就 SSOT,避免更新 A 卻忘 B」)──
// 原 detector 只查特定 hardcoded 點(session_start / CLAUDE.md header)→ 漏 plugin.json / marketplace /
// brief-template / fork CLAUDE.md 的「82 audit dims」drift(本 session 踩過)。改全掃 curated live-count 檔。
// SSOT = 上面算出的 computed count;任一 hardcoded 不符 → drift → --check fail-closed。新增 live-count 檔加進 list。
const skillDirs = globSync(`${CANONICAL}/skills/*/`, { cwd: ROOT }).filter(d => !path.basename(d.replace(/\/+$/, '')).startsWith('_'))
const skillCount = skillDirs.length

// 掃哪些檔、怎麼比都在 scripts/lib/governance-count-drift.mjs(純函式,scripts/tests/tools/test-sync-governance-counters.mjs 直接測)。
// 2026-11-21 WP-10 起範圍含 AGENTS.md、canonical skills 的 SKILL.md / references、rules 全部(排除歷史檔),
// 並納管「數字 + dim」—— 取代已刪除的 PreToolUse hook check_dim_count_drift.sh(只在 stderr 警告、不擋任何東西)。
const liveCountFiles = resolveLiveCountFiles(ROOT)
const liveCounts = { auditDims: dimCount, hooks: hookCount, skills: skillCount, mRules: mRuleCount }
for (const rel of liveCountFiles) {
  drifts.push(...scanCountDrift(rel, fs.readFileSync(path.join(ROOT, rel), 'utf-8'), liveCounts))
}

// ── Exact post-publish dispatch mirror trigger contract ──
// Raw push mirroring can publish an unverified commit and make DS source self-certifying. Every
// allowlisted source change instead rides the next published GitHub Release.
const mirrorSrcPath = path.join(ROOT, 'scripts/tools/build-published-template-mirror.mjs')
const mirrorWfPath = path.join(ROOT, '.github/workflows/mirror-to-published-template.yml')
if (fs.existsSync(mirrorSrcPath) && fs.existsSync(mirrorWfPath)) {
  const src = fs.readFileSync(mirrorSrcPath, 'utf-8')
  const wf = fs.readFileSync(mirrorWfPath, 'utf-8')
  const am = src.match(/const ALLOWLIST = \[([\s\S]*?)\n\]/)
  if (!am || [...am[1].matchAll(/'([^']+)'/g)].length === 0) {
    drifts.push('mirror ALLOWLIST 缺失或為空，無法產生封閉的 immutable-release mirror')
  }
  try {
    const parsed = loadYaml(wf)
    const releaseOnly = parsed?.on?.push === undefined
      && parsed?.on?.workflow_dispatch === undefined
      && parsed?.on?.workflow_run === undefined
      && parsed?.on?.release === undefined
      && JSON.stringify(parsed?.on?.repository_dispatch?.types) === JSON.stringify(['mirror-published-release'])
    if (!releaseOnly) {
      drifts.push('mirror workflow 必須只接受 release readback 後的 mirror-published-release repository_dispatch；raw push/release/workflow_dispatch/workflow_run 禁止')
    }
  } catch (error) {
    drifts.push(`mirror workflow YAML 無法解析:${error.message}`)
  }
}

// ── Output ───────────────────────────────────────────────────────────

const report = {
  schemaVersion: 1,
  counts: {
    hooks: hookCount,
    mRules: mRuleCount,
    auditDims: dimCount,
    auditDimMin: dimMin,
    auditDimMax: dimMax,
    skills: skillCount,
    specTraits: traitCount,
  },
  mRulesList: mRules.map(n => `M${n}`),
  hookFiles: hookFiles.sort(),
  drifts,
}

const outputDir = path.join(ROOT, 'generated/governance')
const outPath = path.join(outputDir, 'governance-counters.json')
const serialize = (r) => `${JSON.stringify(r, null, 2)}\n`
// 最終位元組必須與產生器相同，合法 JSON 的 null / false 也不能當成未讀取。
if (CHECK && !fs.existsSync(outPath)) {
  drifts.push('governance-counters.json 缺失；請明示執行 npm run sync-counters 後提交')
} else if (CHECK) {
  const existing = fs.readFileSync(outPath, 'utf8')
  if (existing !== serialize(report)) {
    try {
      JSON.parse(existing)
      drifts.push('governance-counters.json 與即時計數不一致；--check 僅比較、不修改，請明示執行 npm run sync-counters')
    } catch {
      drifts.push('governance-counters.json 非法 JSON；--check 不會自動重寫')
    }
  }
}
if (!CHECK) {
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true })
  fs.writeFileSync(outPath, serialize(report))
}

if (!QUIET || drifts.length) {
  console.log('=== Governance Counters ===')
  console.log(`Hooks:       ${hookCount}`)
  console.log(`M-rules:     ${mRuleCount}(${report.mRulesList.join(', ')})`)
  console.log(`Audit dims:  ${dimCount}(range ${dimMin}-${dimMax})`)
  console.log(`Spec traits: ${traitCount}`)
  console.log('')
  if (drifts.length) {
    console.log('⚠️  Hardcoded drift detected:')
    drifts.forEach(d => console.log(`  - ${d}`))
  } else {
    console.log('OK no hardcoded drift detected.')
  }
  console.log('')
  console.log(`Log: ${outPath}`)
}

if (CHECK && drifts.length) process.exit(1)
process.exit(0)
