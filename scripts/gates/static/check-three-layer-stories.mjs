#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「| 3 設計原則 | `*.principles.stories.tsx` | 何時選它？」 sha:056ed8b2f4ab
// @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「| 2 設計規格 | `*.anatomy.stories.tsx` | 如何復刻？」 sha:056ed8b2f4ab
// @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「| 1 展示 | `*.stories.tsx` | 怎麼用？」 sha:056ed8b2f4ab
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group D — Story layer (designer-facing, P1 priority) 「| 11 | **Story 層 coverage — category-aware** | 依 `src/story-governance/category-matrix.json` 的 `requiredStories` 核對各類別。」 sha:936ea98426d1
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group D — Story layer (designer-facing, P1 priority) 「**Component → 三層**(展示/設計規格/設計原則)，內部元件只需提供組合參考。 |」 sha:936ea98426d1
// @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「| 1 展示 | `*.stories.tsx`」 sha:056ed8b2f4ab
// @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「| 2 設計規格 | `*.anatomy.stories.tsx`」 sha:056ed8b2f4ab
// @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「| 3 設計原則 | `*.principles.stories.tsx`」 sha:056ed8b2f4ab
// @implements packages/design-system/ds-canonical/rules/story-rules.md#規格與範例雙向檢閱 「內部元件」 sha:fa386ca790bf
// @implements packages/design-system/ds-canonical/skills/new-component/SKILL.md#Phase 5 — 建立 Storybook 文件 「內部元件依 `src/story-governance/category-matrix.json` 提供參考。」 sha:dded8247175a
// @implements packages/design-system/ds-canonical/rules/story-rules.md#規格與範例雙向檢閱 「公開元件的展示、設計規格、設計原則與主規格使用相同檔名前綴。」 sha:fa386ca790bf
// @implements-reviewed 2026-12-20: 「依 `src/story-governance/category-matrix.json`」重申分類，仍按主規格和檔名前綴檢查。「從規格找證據」說明另需操作檢閱，不改檔案判定。
/**
 * check-three-layer-stories.mjs — Deterministic 三層 stories 存在性閘(2026-07-16)。
 *
 * 為何存在(user verbatim 2026-07-15「確保Storybook的內容都符合規範」+ dim-11 假證據事件):
 *   deep-audit dim-11 residue 曾**由 AI 重放冒充機械證據**宣稱「全元件三層齊備」——**但 InlineEdit
 *   是全 64 元件唯一缺 anatomy + principles 兩層的**。AI 自評不可靠 → 本 script = 機械真相:
 *   enumerate 全 public component,任一缺 anatomy/principles → exit 1 BLOCK,冒充不了。
 *
 * 三層 canonical(story-rules.md):
 *   1 展示 `<name>.stories.tsx`  2 設計規格 `<name>.anatomy.stories.tsx`  3 設計原則 `<name>.principles.stories.tsx`
 *
 * Scope:`packages/design-system/src/components/<Name>/`。依 category-matrix.json 的 requiredStories 檢查公開元件與內部參考(不是對所有分類套三層，
 *   內部 primitive 只需同名參考檔，偵測 spec.md `internal: true` / `- isInternal`)。
 *
 * 用法:
 *   node scripts/gates/static/check-three-layer-stories.mjs          # 報告
 *   node scripts/gates/static/check-three-layer-stories.mjs --check   # CI 模式(缺層 → exit 1)
 *
 * @gate-contract
 *   保證: 公開元件的主規格和三層故事使用同一檔名前綴。不能拿同目錄的補充文件補位。
 *   紅: 移除任一層、遺失或混淆主規格、用另一份範例檔頂替、只在正文寫 internal，--check 均 exit 1。
 *   綠: 主規格與三層齊備或內部零件有同名參考檔，exit 0。
 */
import fs from 'node:fs'
import path from 'node:path'
import { prepareRuntimeEvidenceFile } from '../../lib/governance-runtime-evidence.mjs'
import { resolveUnitOwnSpec } from '../../lib/unit-own-spec.mjs'

const ROOT = process.cwd()
const CHECK = process.argv.includes('--check')
const COMPONENTS_DIR = path.join(ROOT, 'packages/design-system/src/components')

// 檔案組合由分類矩陣選擇。未支援的判準或公開元件意外降為內部參考都不能略過。
const matrix = JSON.parse(fs.readFileSync(path.join(COMPONENTS_DIR, '../story-governance/category-matrix.json'), 'utf8'))
const layouts = new Map([['three-layer', ['', '.anatomy', '.principles']], ['reference', ['']]])
const missing = []
let references = 0
let scanned = 0
for (const name of fs.readdirSync(COMPONENTS_DIR).sort()) {
  const dir = path.join(COMPONENTS_DIR, name)
  if (!fs.statSync(dir).isDirectory()) continue
  const files = fs.readdirSync(dir)
  const { spec, reason } = resolveUnitOwnSpec(name, files)
  const hasStories = files.some(f => f.endsWith('.stories.tsx'))
  if (!spec) {
    if (hasStories) missing.push({ component: name, missing: [reason === 'ambiguous' ? '主規格不明' : '主規格'] })
    continue
  }
  const source = fs.readFileSync(path.join(dir, spec), 'utf8')
  const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] ?? ''
  if (!hasStories && !/^component:\s*\S/m.test(header)) continue // 工具或單純的補充文件
  const internal = /^internal:[ \t]*true\b|^[ \t]*-[ \t]+isInternal\b/m.test(header)
  const category = internal ? 'internal' : 'component'
  const mode = matrix.categories?.[category]?.requiredStories
  const layers = layouts.get(mode)
  if (!layers || (!internal && mode === 'reference')) {
    missing.push({ component: name, missing: [category + '.requiredStories (' + mode + ')'] })
    continue
  }
  if (internal) references++
  else scanned++
  const stem = spec.slice(0, -'.spec.md'.length)
  const required = layers.map(suffix => stem + suffix + '.stories.tsx')
  const gaps = required.filter(f => !files.includes(f))
  if (gaps.length) missing.push({ component: name, missing: gaps })
}

if (!CHECK) {
  const reportPath = prepareRuntimeEvidenceFile({ repoRoot: ROOT, relativePath: 'audit/three-layer-stories.json' })
  fs.writeFileSync(reportPath, JSON.stringify({ scanned, references, missing }, null, 2))
}

console.log('═════════════════════════════════════════════════')
console.log('▶ Three-Layer Stories 存在性閘(展示 / 設計規格 / 設計原則)')
console.log(`   Public 元件掃描: ${scanned}，內部參考: ${references}`)
console.log(`   缺層元件: ${missing.length}`)
console.log('═════════════════════════════════════════════════')

if (missing.length) {
  console.error('\n❌ 分類判準或故事檔案缺漏:')
  for (const m of missing) console.error(`   ${m.component}: 缺 ${m.missing.join(' + ')}`)
  console.error('\n每個 public component 必備 <name>.anatomy.stories.tsx + <name>.principles.stories.tsx(story-rules.md 三層 canonical)。')
  if (CHECK) process.exit(1)
} else {
  console.log('\n✅ 公開元件三層與內部參考齊備(機械證據,非 AI 自評)')
}
process.exit(0)
