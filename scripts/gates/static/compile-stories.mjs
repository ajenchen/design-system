#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group O — Storybook content quality(2026-05-15 user-mandated,gap 補) 「第 23 項的指令比對變體與尺寸的名稱。」
// @implements packages/design-system/ds-canonical/skills/new-component/SKILL.md#Phase 4 「`variants` 與 `sizes` 的名稱必須與 spec 檔頭一一對上。」
/**
 * Story Auto-Compile — Phase 4(2026-04-24)
 *
 * 讀 tsx `*Meta` export + spec.md YAML frontmatter,驗 key 一致、欄位形狀齊。只驗,不產出頁面內容。
 *
 * Usage:
 *   node scripts/gates/static/compile-stories.mjs <ComponentName>         # 只看一個元件
 *   node scripts/gates/static/compile-stories.mjs <ComponentName> --check # drift detection(exit 1 若 spec/tsx key 不齊)
 *   node scripts/gates/static/compile-stories.mjs --all                   # 全 components
 *   node scripts/gates/static/compile-stories.mjs --all --check --migration-debt-ratchet  # PR CI:另驗略過的元件正好是凍結名單(只准縮)
 *
 * Phase 4 變更 vs Phase 3:
 * - eval() → vm.runInNewContext(sandbox {}),防 arbitrary code execution
 * - 加 --check / --all flags
 * - 非 zero exit 時明確錯誤訊息,供 pre-commit hook / audit skill 消費
 *
 * @gate-contract
 *   保證: (PR CI 跑 --all --check --migration-debt-ratchet,BL-279)每個已遷移元件 tsx 的 *Meta 與 spec.md frontmatter 的 key 一致;
 *         讀不懂而略過的元件只能是凍結名單 MIGRATION_DEBT 裡「還沒遷移」的那幾支(只准縮;2026-12-07 起名單是空的 = 一支都不准略過);
 *         套件根出口(src/index.ts)的每一個公開元件在 scripts/data/visual-assertions.json 至少有一個場景(BL-757:沒有場景的元件
 *         visual-audit --scope=component:<元件> 是 INSTRUMENT-FAIL、整顆元件沒有視覺基準)。這一條在 PR CI 那一行與單一元件的 --check 判;
 *         編輯時的 hook 跑 --all --check(不帶棘輪)不判 —— 新元件寫到一半還沒有範例可以當場景
 *   紅: spec / tsx key 不齊 → 指名元件 exit 1;元件少了 componentMeta(拿掉 sortableListMeta)→ 指名 SortableList「新增未遷移」紅;
 *       公開元件一個場景都沒有 → 指名元件「沒有視覺場景」紅;根出口或場景清單讀不到 / 讀出 0 筆 → INSTRUMENT-FAIL 紅(不當成都有);
 *       名單多一支已遷移的(Button)→ 指名「已不再略過」紅;量具讀不懂同檔字面常數(Tag 的 TAG_HEIGHT_PX)→ 指名「略過原因不是遷移欠債」紅
 *       (2026-12-06 三格逐一做過再還原;2026-12-07 名單清空後前兩格重做一次)
 *   綠: 現況 69 支一致、略過 0 支(名單空)→ exit 0;不帶 --migration-debt-ratchet(hook 用)行為不變;只讀檔案,重複跑結果相同
 */

import fs from 'node:fs'
import yaml from 'js-yaml'
import { globSync } from 'node:fs'
import { readComponentMeta } from '../../lib/component-meta.mjs' // componentMeta 讀法的唯一住處(BL-710 抽出;UI 幾何對照表產生器共用)

const args = process.argv.slice(2)
const isCheck = args.includes('--check')
const isAll = args.includes('--all')
const isRatchet = args.includes('--migration-debt-ratchet')
// 還沒遷移(沒有 componentMeta / frontmatter)的元件 = 凍結名單,只准縮(BL-279)。2026-12-06 實測是 AgentPanel、SortableList 兩支;
// 0.1.0-beta.161 兩支補上 componentMeta 後清空 —— 之後任何元件被略過都紅,不得再加回名單(新元件照 /new-component Phase 3、Phase 4 補)
const MIGRATION_DEBT = []
const componentArgs = args.filter(a => !a.startsWith('--'))

if (!isAll && componentArgs.length === 0) {
  console.error('Usage: node scripts/gates/static/compile-stories.mjs <ComponentName> [--check] | --all')
  process.exit(1)
}

const COMPONENTS_DIR = 'packages/design-system/src/components'
const ROOT_BARREL = 'packages/design-system/src/index.ts'
const VISUAL_SCENARIOS = 'scripts/data/visual-assertions.json'

/**
 * 根出口的公開元件裡,一個視覺場景都沒有的(元件資料夾名)。
 * 公開 = ROOT_BARREL 有值的出口(只有型別的 `export type` 不算);場景 = id 開頭是 `design-system-components-<元件>-`
 * (Storybook 標題「Design System/Components/<元件>/…」)。比 visual-audit.mjs filterScenarios 的 `-<元件>-` 嚴:
 * 別的元件的範例名裡剛好有這個字不算它的場景。
 */
function publicComponentsWithoutScenario() {
  const barrel = fs.readFileSync(ROOT_BARREL, 'utf-8')
  const publicNames = [...new Set([...barrel.matchAll(/^export \{[^}]*\} from '\.\/components\/([^/']+)\/index'/gm)].map((m) => m[1]))]
  const ids = (JSON.parse(fs.readFileSync(VISUAL_SCENARIOS, 'utf-8')).scenarios ?? []).filter((s) => s.id).map((s) => s.id.toLowerCase())
  if (publicNames.length === 0) throw new Error(`${ROOT_BARREL} 讀出 0 個公開元件`)
  if (ids.length === 0) throw new Error(`${VISUAL_SCENARIOS} 讀出 0 個場景`)
  return publicNames.filter((name) => !ids.some((id) => id.startsWith(`design-system-components-${name.toLowerCase()}-`)))
}

function toKebab(name) {
  return name.replace(/[A-Z]/g, (c, i) => (i === 0 ? c.toLowerCase() : `-${c.toLowerCase()}`))
}

function compileOne(componentName) {
  const lowerKebab = toKebab(componentName)
  const folderDir = `${COMPONENTS_DIR}/${componentName}`
  let specPath = `${folderDir}/${lowerKebab}.spec.md`
  let tsxPath = `${folderDir}/${lowerKebab}.tsx`

  // Multi-primitive folder convention(e.g. Menu/menu-item, SelectionControl/selection-item)—
  // spec/tsx 檔名用 primitive 而非 folder kebab。Fall back:find *.spec.md in folder
  // (exclude stories.tsx types),match same stem tsx。
  if (!fs.existsSync(specPath) && fs.existsSync(folderDir)) {
    const specFiles = fs.readdirSync(folderDir).filter(f => f.endsWith('.spec.md'))
    if (specFiles.length === 1) {
      const stem = specFiles[0].replace(/\.spec\.md$/, '')
      specPath = `${folderDir}/${specFiles[0]}`
      tsxPath = `${folderDir}/${stem}.tsx`
    }
  }

  if (!fs.existsSync(specPath) || !fs.existsSync(tsxPath)) {
    return { component: componentName, skipped: true, reason: 'spec or tsx missing' }
  }

  const specContent = fs.readFileSync(specPath, 'utf-8')
  const fmMatch = specContent.match(/^---\n([\s\S]*?)\n---\n/)
  if (!fmMatch) {
    return { component: componentName, skipped: true, reason: 'no frontmatter(Phase 2 未 migration)' }
  }
  const specMeta = yaml.load(fmMatch[1])

  const tsxContent = fs.readFileSync(tsxPath, 'utf-8')
  // Phase 4:vm 空沙箱求值(取代 eval),同檔純字面常數才給 —— 讀法住 scripts/lib/component-meta.mjs
  const read = readComponentMeta(tsxContent)
  if (!read.found) {
    return { component: componentName, skipped: true, reason: 'no componentMeta export(Phase 1 未 migration)' }
  }
  if (read.error) {
    return { component: componentName, skipped: true, reason: `componentMeta parse error: ${read.error}` }
  }
  const tsxMeta = read.meta

  // Validate keys alignment
  const errors = []
  const specVariants = Object.keys(specMeta.variants || {})
  const tsxVariants = Object.keys(tsxMeta.variants || {})
  const vMissing = specVariants.filter(k => !tsxVariants.includes(k))
  const vExtra = tsxVariants.filter(k => !specVariants.includes(k))
  if (vMissing.length) errors.push(`variants spec-only: ${vMissing.join(', ')}`)
  if (vExtra.length) errors.push(`variants tsx-only: ${vExtra.join(', ')}`)

  const specSizes = Object.keys(specMeta.sizes || {})
  const tsxSizes = Object.keys(tsxMeta.sizes || {})
  const sMissing = specSizes.filter(k => !tsxSizes.includes(k))
  const sExtra = tsxSizes.filter(k => !specSizes.includes(k))
  if (sMissing.length) errors.push(`sizes spec-only: ${sMissing.join(', ')}`)
  if (sExtra.length) errors.push(`sizes tsx-only: ${sExtra.join(', ')}`)

  // 2026-05-15 anti-false-pass invariant(per /design-system-audit --deep Dim 45+46 audit
  // finding,user verbatim「機械化產出應該有一套產出標準?驗證時應該也是要以該套標準來檢驗」):
  // Empty-vs-empty `variants:{} sizes:{}` 兩邊都空 → 原 diff = 0 false-pass。
  // 若 spec frontmatter `traits:` 包含 `hasSizes` / `hasVariants` → 必至少 1 key in
  // (a) specMeta(spec frontmatter)+(b) tsxMeta(componentMeta export)。
  // 違反 = M14 violation(canonical promised, not landed)。
  const specTraits = Array.isArray(specMeta.traits) ? specMeta.traits : []
  if (specTraits.includes('hasSizes')) {
    if (specSizes.length === 0) errors.push(`hasSizes trait declared but spec.sizes empty(M14 violation: canonical promised, not landed)`)
    if (tsxSizes.length === 0) errors.push(`hasSizes trait declared but tsx componentMeta.sizes empty(M14 violation)`)
  }
  if (specTraits.includes('hasVariants')) {
    if (specVariants.length === 0) errors.push(`hasVariants trait declared but spec.variants empty(M14 violation: canonical promised, not landed)`)
    if (tsxVariants.length === 0) errors.push(`hasVariants trait declared but tsx componentMeta.variants empty(M14 violation)`)
  }

  // 欄位的形狀(2026-12-23 前要靠產生 Markdown 時當掉才看得出來,現在指名元件與欄位)
  for (const [key, row] of Object.entries(specMeta.variants || {})) {
    if (row == null) errors.push(`spec.variants.${key} 沒有內容`)
    else if (row['world-class'] && !Array.isArray(row['world-class'])) errors.push(`spec.variants.${key}.world-class 要是清單`)
  }
  if (specMeta['禁止事項'] && !(Array.isArray(specMeta['禁止事項']) && specMeta['禁止事項'].every(Boolean))) errors.push('spec 的「禁止事項」要是清單,每一條都要有內容')
  if (tsxMeta.sizes == null) errors.push('componentMeta.sizes 沒寫(沒有尺寸就寫 {})')
  for (const [key, row] of Object.entries(tsxMeta.sizes || {})) if (row == null) errors.push(`componentMeta.sizes.${key} 沒有內容`)
  if (!Array.isArray(tsxMeta.states)) errors.push('componentMeta.states 要是清單')
  if (tsxMeta.tokens == null || Object.values(tsxMeta.tokens).some((list) => !Array.isArray(list))) errors.push('componentMeta.tokens 每一類要是清單')

  if (errors.length) {
    return { component: componentName, drift: true, errors }
  }

  return { component: componentName, ok: true }
}

// ─── Main ────────────────────────────────────────
const targets = isAll
  ? fs.readdirSync(COMPONENTS_DIR).filter(d => fs.statSync(`${COMPONENTS_DIR}/${d}`).isDirectory())
  : componentArgs

const results = targets.map(compileOne)
const drifts = results.filter(r => r.drift)
const skipped = results.filter(r => r.skipped)
const ok = results.filter(r => r.ok)

if (isCheck) {
  // A zero-migration tree would otherwise make both Dim 23 and Dim 45 pass
  // vacuously. Skipped components stay visible as migration debt; the deep-
  // audit runner additionally refuses to issue completion receipts while any
  // skipped count is non-zero.
  if (ok.length === 0) {
    console.error(`❌ 0 component(s) compiled; ${skipped.length} skipped. Refusing vacuous canonical-drift coverage.`)
    process.exit(1)
  }
  if (drifts.length > 0) {
    console.error(`❌ ${drifts.length} component(s) with spec/tsx canonical drift:\n`)
    drifts.forEach(d => {
      console.error(`  ${d.component}:`)
      d.errors.forEach(e => console.error(`    - ${e}`))
    })
    process.exit(1)
  }
  // --migration-debt-ratchet(PR CI 用;hook 不帶,它只管 drift):略過的元件必須正好是凍結名單 —— 名單只准縮。
  // 不是遷移欠債的略過(componentMeta 解析錯誤、spec / tsx 不見)= 量具讀不懂,一律紅,不得進名單。
  if (isRatchet) {
    const problems = []
    for (const item of skipped) {
      const debt = /未 migration/.test(item.reason)
      if (!debt) problems.push(`${item.component}:略過原因不是遷移欠債(${item.reason})—— 修量具或元件,不得進名單`)
      else if (!MIGRATION_DEBT.includes(item.component)) problems.push(`${item.component}:新增未遷移的元件(${item.reason})—— 補 componentMeta / frontmatter(/new-component Phase 3、Phase 4)`)
    }
    for (const name of MIGRATION_DEBT) {
      if (!skipped.some(item => item.component === name)) problems.push(`${name}:已不再略過 —— 從 scripts/gates/static/compile-stories.mjs 的 MIGRATION_DEBT 移除(名單只准縮)`)
    }
    if (problems.length) {
      console.error(`❌ 未遷移名單對不上(${problems.length}):\n${problems.map(line => `  - ${line}`).join('\n')}`)
      process.exit(1)
    }
  }
  if (isRatchet || !isAll) {
    let missing
    try {
      missing = publicComponentsWithoutScenario().filter((name) => isAll || targets.includes(name))
    } catch (error) {
      console.error(`❌ INSTRUMENT-FAIL:公開元件的視覺場景判不了(${error.message})`)
      process.exit(1)
    }
    if (missing.length) {
      console.error(`❌ ${missing.length} 個公開元件沒有視覺場景:\n${missing.map((name) => `  - ${name}:沒有視覺場景 —— 在 ${VISUAL_SCENARIOS} 至少補一個(寫法見該檔 $schema-note;基準圖照 visual-regression.yml 的 update_baseline 補拍)`).join('\n')}`)
      process.exit(1)
    }
  }
  console.log(`✅ ${ok.length} component(s) canonical aligned; ${skipped.length} skipped(migration 未做${isRatchet ? `,與凍結名單 ${MIGRATION_DEBT.length} 支相符` : ''})`)
  process.exit(0)
}

if (skipped.length > 0) {
  console.log(`ℹ️  Skipped(${skipped.length}): ${skipped.map(s => `${s.component}(${s.reason})`).join(', ')}`)
}
if (drifts.length > 0) {
  console.error(`\n❌ Drift(${drifts.length}):`)
  drifts.forEach(d => {
    console.error(`  ${d.component}:`)
    d.errors.forEach(e => console.error(`    - ${e}`))
  })
  process.exit(1)
}
console.log(`\n✅ ${ok.length} aligned / ${skipped.length} skipped / 0 drift`)
