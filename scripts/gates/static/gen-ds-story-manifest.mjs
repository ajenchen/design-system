#!/usr/bin/env node
/**
 * @takes-over packages/design-system/ds-canonical/skills/delivery-handoff/SKILL.md#Phase 1 「Component / story 母集 = `node scripts/gates/static/gen-ds-story-manifest.mjs` 產出的 manifest(禁憑記憶列)」
 * @implements packages/design-system/ds-canonical/skills/delivery-handoff/SKILL.md#Phase 1 「Component / story 母集 = `node scripts/gates/static/gen-ds-story-manifest.mjs` 產出的 manifest」
 * gen-ds-story-manifest.mjs — 產生出貨的範例清單
 *
 * @gate-contract
 *   保證: 出貨的 ds-story-manifest.json 就是這次建置的 story 清單(元件 × 展示 / 設計規格 / 設計原則)
 *   紅: 加、刪、改名一則 story 沒重生 → `--check` 紅;ci.yml 建完 Storybook 後對這份檔跑 git diff --exit-code,也紅
 *   綠: 內容沒變就沿用原本的時間戳、逐字相同 → 綠,重跑也一樣
 *
 * 讀 `storybook-static/index.json`,寫 `packages/design-system/ds-story-manifest.json`(隨 npm 出貨)。
 * `npm run build-storybook` 建完就跑。
 *
 * 誰讀這份清單:
 *   - check_full_story_visual_interaction_sweep.sh:稽核報告的則數不得少於 totalStories
 *   - delivery-handoff 技能:元件與範例的母集
 *   - 產品端:套件公開路徑 `@qijenchen/design-system/ds-story-manifest.json`(範本 README 叫人讀它)
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(__dirname, '../../..')
const INDEX_FILE = join(REPO_ROOT, 'storybook-static/index.json')
const OUTPUT_FILE = join(REPO_ROOT, 'packages/design-system/ds-story-manifest.json')

const CHECK_MODE = process.argv.includes('--check')

if (!existsSync(INDEX_FILE)) {
  console.error('❌ storybook-static/index.json not found. Run `npm run build-storybook` first.')
  process.exit(2)
}

const idx = JSON.parse(readFileSync(INDEX_FILE, 'utf8'))
const components = {}

for (const [k, v] of Object.entries(idx.entries)) {
  if (v.type !== 'story') continue
  const m = k.match(/^design-system-(?:components|internal)-([^-]+(-[^-]+)?)-(展示|設計規格|設計原則)--([\w-]+)/)
  if (!m) continue
  const [, comp, , tier, variant] = m
  if (!components[comp]) {
    components[comp] = {
      tiers: { '展示': [], '設計規格': [], '設計原則': [] },
      openSnapshotIds: [],
      exception: null, // 沒有元件是例外;欄位留著,出貨檔的形狀不變
    }
  }
  components[comp].tiers[tier].push(k)
  if (/open|default-open|opensnapshot|popped/i.test(variant)) {
    components[comp].openSnapshotIds.push(k)
  }
}

const manifest = {
  _meta: {
    purpose: 'DS canonical story id SSOT for consumer visual diff and baseline validation',
    canonicalSource: 'storybook-static/index.json(npm run build-storybook 的產出)',
    consumedBy: [
      'packages/design-system/ds-canonical/hooks/check_full_story_visual_interaction_sweep.sh(totalStories)',
      'packages/design-system/ds-canonical/skills/delivery-handoff/SKILL.md(元件與範例的母集)',
      '產品端:@qijenchen/design-system/ds-story-manifest.json(範本 README「Before composing a DS component」)',
    ],
    generatedAt: new Date().toISOString(),
  },
  components,
  totalComponents: Object.keys(components).length,
  totalStories: Object.values(components).reduce(
    (s, c) => s + Object.values(c.tiers).flat().length,
    0,
  ),
}

if (CHECK_MODE) {
  if (!existsSync(OUTPUT_FILE)) {
    console.error('❌ DRIFT:', OUTPUT_FILE, 'not present. Run `node scripts/gates/static/gen-ds-story-manifest.mjs`.')
    process.exit(1)
  }
  const existing = JSON.parse(readFileSync(OUTPUT_FILE, 'utf8'))
  const ignoreKeys = ['generatedAt']
  const stringify = (m) => JSON.stringify({ ...m, _meta: { ...m._meta, generatedAt: undefined } }, null, 2)
  if (stringify(existing) !== stringify(manifest)) {
    console.error('❌ DRIFT: ds-story-manifest.json out of sync with storybook-static/index.json')
    console.error('   Run: node scripts/gates/static/gen-ds-story-manifest.mjs')
    process.exit(1)
  }
  console.log('✓ ds-story-manifest.json in sync')
  process.exit(0)
}

// 2026-06-06 fix:idempotent write —— 內容(排除 generatedAt)無變則沿用既有時戳,
// 避免每次 build 都換 generatedAt 讓 git tree 永遠顯示此檔 dirty(cosmetic churn)。
const normalize = (m) => JSON.stringify({ ...m, _meta: { ...m._meta, generatedAt: undefined } }, null, 2)
if (existsSync(OUTPUT_FILE)) {
  const existing = JSON.parse(readFileSync(OUTPUT_FILE, 'utf8'))
  if (normalize(existing) === normalize(manifest) && existing._meta?.generatedAt) {
    manifest._meta.generatedAt = existing._meta.generatedAt // 內容無變 → 沿用舊時戳,輸出 byte-identical
  }
}
writeFileSync(OUTPUT_FILE, JSON.stringify(manifest, null, 2))
console.log(`✓ ${manifest.totalComponents} components / ${manifest.totalStories} stories → ${OUTPUT_FILE}`)
