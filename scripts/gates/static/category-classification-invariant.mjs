#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/story-rules.md#規格與範例雙向檢閱 「內部元件、模式與設計代碼依所屬分類檢查。」
// category-classification-invariant.mjs — 「放對地方了嗎」機械檢查(2026-06-05 RFC P1)。
//
// Why(上一輪稽核抓到 5/68 borderline,且**沒有任何稽核在檢查分類一致性**):
//   每個 DS 單元的 category 由三訊號決定:folder / storybook title prefix / frontmatter isInternal。
//   三訊號必須**互相一致**(都指同一 category),且 reader-facing Autodocs 必符合該
//   category 的 policy。不一致 = 分類 / 文件可見性漂移。
//   SSOT = packages/design-system/src/story-governance/category-matrix.json。
//
// 注意分工:本檢查只管「三訊號一致」(deterministic)。「該單元『本質上』該不該是這 category」
//   (機械 render test 判斷,如 element-anatomy 本質是 internal)屬 judgment audit dim,不在此(P3 遷移處理)。
//
// 逃生:`// category-classify-allow: <理由>` 寫在該 unit 的 spec.md 檔首。
// Run: `node scripts/gates/static/category-classification-invariant.mjs`(deterministic audit chain)。fail → exit 1。
//
// @gate-contract
//   保證: packages/design-system/src 的 components(含 components/Internal/*)/ patterns / tokens 底下每個單元,資料夾、story 標題前綴、
//         主 spec frontmatter 的 isInternal 三個分類訊號指同一個 category(主 spec 由 lib/unit-own-spec.mjs 判,兩份以上又沒有同名 = 判不了 → 紅,不猜);
//         同單元的多個 story 不互相打架;主 story 的 Autodocs 照 category-matrix.json;共用 preview.tsx 的 storySort 照 matrix 的 sidebarOrder 排
//         (主 spec 寫了 category-classify-allow: 的單元跳過)
//   紅: 任一條不成立 → 印出單元與哪一條並 exit 1;配對測試把 Alert 標題改成 Patterns、拿掉 Autodocs、對調側欄順序、拿掉 SelectMenu 主 spec 的
//       isInternal、造一個兩份 spec 都不同名的單元,本閘都必須紅
//   綠: 全部一致時 exit 0 並印出掃了幾個單元;只讀檔,不讀時間,重複跑結果相同

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveUnitOwnSpec } from '../../lib/unit-own-spec.mjs'
import { realMarkers } from '../../lib/real-marker.mjs'
import { requireSubjects } from '../../lib/source-files.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const SRC = join(ROOT, 'packages/design-system/src')

const matrix = JSON.parse(readFileSync(join(SRC, 'story-governance/category-matrix.json'), 'utf8'))
const KNOWN = Object.keys(matrix.categories) // token/component/pattern/internal/template

function fromFolder(relDir) {
  if (relDir.startsWith('tokens/')) return 'token'
  if (relDir.startsWith('components/Internal/')) return 'internal'
  if (relDir.startsWith('components/')) return 'component'
  if (relDir.startsWith('patterns/')) return 'pattern'
  return null
}
function fromTitle(title) {
  if (!title) return null
  if (/Design System\/Internal Patterns\//.test(title)) return 'internal'
  if (/Design System\/Internal\//.test(title)) return 'internal'
  if (/Design System\/Components\//.test(title)) return 'component'
  if (/Design System\/Patterns\//.test(title)) return 'pattern'
  if (/Design System\/Tokens\//.test(title)) return 'token'
  if (/^['"]?Apps\//.test(title)) return 'template'
  return null
}

const failures = []
const seen = []

// storySort is a runtime projection of matrix.sidebarOrder. Keep the shared
// Storybook package in the same order without introducing a second authority.
const previewSource = readFileSync(join(ROOT, 'packages/storybook-config/preview.tsx'), 'utf8')
const storySortStart = previewSource.indexOf('storySort:')
const sidebarLabels = Object.values(matrix.categories)
  .sort((a, b) => a.sidebarOrder - b.sidebarOrder)
  .map(rule => rule.titlePrefix.split('/').at(-1))
const internalIndex = sidebarLabels.indexOf('Internal')
if (internalIndex >= 0) sidebarLabels.splice(internalIndex + 1, 0, 'Internal Patterns')
let previousSidebarPosition = storySortStart
for (const label of sidebarLabels) {
  const position = storySortStart >= 0 ? previewSource.indexOf(`'${label}'`, storySortStart) : -1
  if (position < 0 || position <= previousSidebarPosition) {
    failures.push(`✗ packages/storybook-config/preview.tsx: storySort 未依 category-matrix sidebarOrder 排列(${sidebarLabels.join(' → ')})`)
    break
  }
  previousSidebarPosition = position
}

// 列舉 unit 目錄
const unitDirs = []
for (const base of ['components', 'patterns', 'tokens']) {
  const baseDir = join(SRC, base)
  if (!existsSync(baseDir)) continue
  for (const e of readdirSync(baseDir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue
    if (base === 'components' && e.name === 'Internal') {
      for (const inner of readdirSync(join(baseDir, e.name), { withFileTypes: true })) {
        if (inner.isDirectory()) unitDirs.push(`components/Internal/${inner.name}`)
      }
    } else {
      unitDirs.push(`${base}/${e.name}`)
    }
  }
}

const storiesOf = new Map()
for (const relDir of unitDirs) {
  const absDir = join(SRC, relDir)
  const files = readdirSync(absDir)
  // 讀「這個單元自己的 spec」,不是「資料夾裡第一個 spec」(2026-10-14:SelectMenu 拆出 select-menu-unrestricted.spec.md
  // 之後,第一個 spec 變成沒有 frontmatter 的那份,isInternal 讀不到 → 7 處假的分類不一致;判準與理由見 lib/unit-own-spec.mjs)
  const own = resolveUnitOwnSpec(basename(relDir), files)
  const specFile = own.spec
  const storyFiles = files.filter((f) => f.endsWith('.stories.tsx'))
  if (own.reason === 'ambiguous') {
    // 判不了自己的 spec 是哪一份 → 紅,不挑一份猜(猜錯就是上面那 7 處的形狀)
    failures.push(`✗ ${relDir}: 有 ${own.candidates.length} 份 spec(${own.candidates.join(' / ')})卻沒有一份與資料夾同名 —— 判不了這個單元自己的 spec,isInternal 無從讀起(把主 spec 命名成 <資料夾 kebab>.spec.md)`)
    seen.push(`${relDir} (ambiguous spec)`)
    continue
  }
  if (!specFile && storyFiles.length === 0) continue // 非 unit(helper 等)
  const group = relDir.split('/')[0]
  storiesOf.set(group, (storiesOf.get(group) ?? 0) + storyFiles.length)

  const specSrc = specFile ? readFileSync(join(absDir, specFile), 'utf8') : ''
  if (/category-classify-allow:/.test(realMarkers(specSrc))) { seen.push(`${relDir} (allowlisted)`); continue }

  const isInternal = /(?:^|\n)\s*-?\s*isInternal\b|(?:^|\n)\s*internal:\s*true/.test(specSrc)
  const folderBase = fromFolder(relDir) // token / component / pattern(folder 只分大類,不分 internal)
  // resolveCategory(對齊 category-matrix.ts):isInternal frontmatter 是 internal 的權威訊號,
  // folder 是扁平的(internal 元件仍住 components/<Name>/,靠 frontmatter+title 標記,非實體 Internal/ 子夾)。
  const resolvedCat = isInternal ? 'internal' : folderBase
  // 掃**每一個** story file 的 title(同 unit 全部 story 必同 category;不可只看第一個)
  const titleCats = []
  const storySources = new Map()
  for (const sf of storyFiles) {
    const storySource = readFileSync(join(absDir, sf), 'utf8')
    storySources.set(sf, storySource)
    const m = storySource.match(/title:\s*(['"][^'"]+['"])/)
    const t = m ? fromTitle(m[1]) : null
    if (t) titleCats.push({ sf, t })
  }
  seen.push(relDir)

  // Invariant 1:每個 story title 反映的 category 必 === resolveCategory(frontmatter+folder)
  for (const { sf, t } of titleCats) {
    if (resolvedCat && t !== resolvedCat) {
      failures.push(`✗ ${relDir}/${sf}: 解析 category=[${resolvedCat}](isInternal=${isInternal}, folder=${folderBase})但 title 說 [${t}] — 訊號不一致`)
    }
    // Invariant 2:title 標 Internal 但 frontmatter 沒 isInternal = internal 權威訊號缺
    if (t === 'internal' && !isInternal) {
      failures.push(`✗ ${relDir}/${sf}: title 是 Internal/ 但 spec.md 無 frontmatter isInternal 標記(internal 權威訊號缺)`)
    }
  }
  // Invariant 3:同 unit 的多個 story 不可彼此 category 打架
  const distinct = [...new Set(titleCats.map((x) => x.t))]
  if (distinct.length > 1) {
    failures.push(`✗ ${relDir}: 同 unit 的 story titles 跨 category 不一致(${distinct.join(' vs ')})`)
  }

  // Invariant 4:public category 的 reader-facing owner story 必開 Autodocs;
  // internal/reference category 必維持關閉。Anatomy / principles 已各自是文件頁,
  // 所以 tag 只由 main `*.stories.tsx` owner 持有,避免三層各多一份重複 Docs。
  const expectedAutodocs = matrix.categories[resolvedCat]?.autodocs
  for (const sf of storyFiles.filter(name => !name.endsWith('.anatomy.stories.tsx') && !name.endsWith('.principles.stories.tsx'))) {
    const storySource = storySources.get(sf)
    const metaEnd = storySource.indexOf('export default')
    const metaSource = metaEnd >= 0 ? storySource.slice(0, metaEnd) : storySource
    const hasAutodocs = /tags:\s*\[[^\]]*['"]autodocs['"]/.test(metaSource)
    if (expectedAutodocs === true && !hasAutodocs) {
      failures.push(`✗ ${relDir}/${sf}: category=[${resolvedCat}]要求 main story 啟用 tags:['autodocs']`)
    }
    if (expectedAutodocs === false && hasAutodocs) {
      failures.push(`✗ ${relDir}/${sf}: category=[${resolvedCat}]禁止 main story 啟用 Autodocs`)
    }
  }
}

console.log('\n=== Category Classification Invariant(分類訊號 + Autodocs + sidebar order)===')
console.log(`Scanned: ${seen.length} units   FAIL: ${failures.length}\n`)
requireSubjects(['components', 'patterns', 'tokens'].map((base) => [`packages/design-system/src/${base} 的故事檔`, storiesOf.get(base)]))
if (failures.length) {
  console.log(failures.join('\n'))
  console.error(`\n✗ ${failures.length} 個單元分類訊號不一致(放錯地方 / 標記漂移)。`)
  console.error(`  修:對齊 folder + storybook title + frontmatter isInternal 三者(SSOT: story-governance/category-matrix.json 決策樹)。`)
  console.error(`  確為刻意 → spec.md 檔首加 \`<!-- category-classify-allow: <理由> -->\`。`)
  process.exit(1)
}
console.log(`✓ ${seen.length} 個單元三訊號全一致(無分類漂移).`)
process.exit(0)
