#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/composition-fidelity.md#機制三層 「僅「忠實複製 replica」或「同 story 跨版本回歸」才比 render identity」 sha:66b163f84cc9
// @implements-reviewed 2026-12-22: 機制三層只改了層 1 marker 那一列(「其他 primitive 不要求 marker」與高風險名單共用同一份),本處引的層 3 那句字沒變;這支只比標了 @composition-fidelity-mode 的 mapping,判定不用改
// @implements-reviewed 2026-12-19: 機制三層只改了層 1 marker 那一列(加「引用的範例必須存在」、目標存在由寫入當下的 hook 驗),本處引的層 3 那句字沒變;這支只比標了 @composition-fidelity-mode 的 mapping,判定不用改
/**
 * composition-fidelity-visual-diff.mjs
 *
 * Composition fidelity(2026-05-27 初版 / 2026-06-02 conformance-model 修正,SSOT: packages/design-system/ds-canonical/references/composition-fidelity.md)
 * Consumer 對 DS 用法正確性「主要由靜態 conformance 驗」(對齊 Polaris/Atlassian/Carbon lint);本 script 的 pixel/DOM
 * identity diff 是「明確 opt-in」(只比標 @composition-fidelity-mode 的 mapping,用於忠實複製 replica / same-story 回歸)。
 * 單獨 @story-baseline = conformance 意圖,不做 identity diff。禁拿產品範本(內容刻意不同)pixel 比 DS showcase(反 pattern)。
 *
 * Mapping SSOT:consumer story file 的 `// @story-baseline: <DS-story-id>` marker
 *
 * @gate-contract
 *   保證: 產品樣板裡標了 @composition-fidelity-mode 的忠實複製 story,在 consumer 環境渲染出的像素與 DOM 結構
 *         和它對照的 DS 正式 story 一致(像素差 ≤ 門檻、DOM 缺 / 多各 ≤ 5、樣式差 ≤ 20)
 *   紅: DS story 改了版面而複製品沒跟上 → 指名那一組對照並 exit 1(2026-10-14 實例:903ef551 之後 DOM 缺 41 / 多 40);
 *       --require-mappings 下一組可執行的對照都沒有 / 標記寫壞 → exit 2;story 開不起來或沒渲染完 → 儀器失效 exit 2,不拿錯誤頁去比
 *   綠: 兩邊一致時 exit 0(實測 pixel 0%、DOM 缺 0 / 多 0);開 story 由共用 openStory 等渲染完成 + 字型載完 +
 *       連續 10 影格靜止才量,與機器速度無關;同一份建置重跑結果相同
 *
 * Usage:
 *   node scripts/gates/browser/composition-fidelity-visual-diff.mjs \
 *     --ds-static=packages/design-system/storybook-static \
 *     --consumer-static=/path/to/product-workspace/storybook-static \
 *     --out=visual/composition-fidelity-custom \
 *     --threshold-pct=0.5
 *
 * Or against live servers:
 *   --ds-url=http://localhost:9001 --consumer-url=http://localhost:9002
 *
 * Exit codes:
 *   0 — all diffs within threshold
 *   1 — at least one diff exceeds threshold
 *   2 — setup error (missing tool / story / baseline marker);含「story 沒量到」(儀器失效:openStory 等不到渲染完成、
 *       Storybook 錯誤頁、缺檔 404)—— 那不是產品差異,不得拿錯誤頁的截圖去比 pixel / DOM
 */
import { launchBrowser, openStory, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { existsSync, readFileSync, statSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname, extname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ensureRuntimeEvidenceDirectory,
  ensureRuntimeEvidenceRoot,
  prepareRuntimeEvidenceFile,
} from '../../lib/governance-runtime-evidence.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '../../..')
const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const i = a.indexOf('='); return i < 0 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)]
}))

// ── DOM 雙軌比對(純函式;--selftest 驗)──────────────────────────────────────────────────
// 每個節點的鍵 = 祖先路徑(tag[role].class)+「同一條路徑第幾個出現」(DFS 順序)。2026-11-04(總帳 SM6)之前只用路徑當鍵:
// 缺 / 多用 Set 比「有沒有這條路徑」、樣式用 Object.fromEntries(path → 節點)比 —— 同路徑的兄弟節點只留最後一個,
// 三個兄弟少一個量不到(Set 不變)、中間那個樣式不同也量不到(拿去跟最後一個比)。拿「路徑」當「那一個節點」是代理(M37)。
export function flattenDom(node, out = [], path = '') {
  if (!node) return out
  const here = `${path}/${node.tag}${node.role ? `[role=${node.role}]` : ''}${node.class ? `.${node.class.replace(/\s+/g, '.')}` : ''}`
  out.push({ path: here, role: node.role, class: node.class, data: node.data, styles: node.styles })
  for (const c of node.children || []) flattenDom(c, out, here)
  return out
}
function keyed(nodes) {
  const seen = new Map()
  return nodes.map((x) => { const k = seen.get(x.path) ?? 0; seen.set(x.path, k + 1); return { ...x, key: `${x.path}#${k}` } })
}
export function domDiff(baselineDom, consumerDom) {
  const a = keyed(flattenDom(baselineDom))
  const b = keyed(flattenDom(consumerDom))
  const aByKey = new Map(a.map((x) => [x.key, x]))
  const bKeys = new Set(b.map((x) => x.key))
  const missingInConsumer = a.filter((x) => !bKeys.has(x.key)).map((x) => x.key)
  const extraInConsumer = b.filter((x) => !aByKey.has(x.key)).map((x) => x.key)
  const styleDrifts = []
  for (const node of b) {
    const ref = aByKey.get(node.key)
    if (!ref) continue
    for (const k of Object.keys(ref.styles)) {
      if (ref.styles[k] !== node.styles[k]) styleDrifts.push({ path: node.key, prop: k, baseline: ref.styles[k], consumer: node.styles[k] })
    }
  }
  return {
    missing: missingInConsumer.length,
    extra: extraInConsumer.length,
    styleDrifts: styleDrifts.length,
    sample: { missing: missingInConsumer.slice(0, 5), extra: extraInConsumer.slice(0, 5), styles: styleDrifts.slice(0, 10) },
  }
}
function domDiffSelftest() {
  const fails = []
  const expect = (c, m) => { if (!c) fails.push(m) }
  const el = (cls, color = 'rgb(0, 0, 0)', children = []) => ({ tag: 'div', role: null, class: cls, data: {}, styles: { color }, children })
  const tree = (kids) => el('root', 'rgb(0, 0, 0)', kids)
  const same = domDiff(tree([el('row'), el('row'), el('row')]), tree([el('row'), el('row'), el('row')]))
  expect(same.missing === 0 && same.extra === 0 && same.styleDrifts === 0, '同路徑三個兄弟、兩邊一樣 → 0 差')
  const midChanged = domDiff(tree([el('row'), el('row', 'rgb(255, 0, 0)'), el('row')]), tree([el('row'), el('row'), el('row')]))
  expect(midChanged.styleDrifts === 1 && midChanged.sample.styles[0].path.endsWith('.row#1'), `同路徑三個兄弟、中間那個樣式不同 → 1 筆並點名第 2 個(#1),實得 ${JSON.stringify(midChanged.sample.styles)}`)
  const oneMissing = domDiff(tree([el('row'), el('row'), el('row')]), tree([el('row'), el('row')]))
  expect(oneMissing.missing === 1 && oneMissing.extra === 0 && oneMissing.sample.missing[0].endsWith('.row#2'), `三個兄弟少一個 → 缺 1(#2),實得 缺 ${oneMissing.missing} / 多 ${oneMissing.extra}`)
  const oneExtra = domDiff(tree([el('row')]), tree([el('row'), el('row')]))
  expect(oneExtra.extra === 1 && oneExtra.missing === 0, '多一個兄弟 → 多 1')
  const nested = domDiff(tree([el('row', 'rgb(0, 0, 0)', [el('cell')]), el('row', 'rgb(0, 0, 0)', [el('cell', 'rgb(1, 2, 3)')])]), tree([el('row', 'rgb(0, 0, 0)', [el('cell')]), el('row', 'rgb(0, 0, 0)', [el('cell')])]))
  expect(nested.styleDrifts === 1 && nested.sample.styles[0].path.endsWith('.cell#1'), '第二列裡的格子樣式不同 → 點名第二個 cell')
  return fails
}
if (args.selftest) {
  const fails = domDiffSelftest()
  if (fails.length) { console.error(`✗ composition-fidelity DOM 比對 selftest:\n  ${fails.join('\n  ')}`); process.exit(1) }
  console.log('✓ composition-fidelity DOM 比對 selftest:同路徑兄弟逐節點比(中間那個改樣式、少一個、多一個、巢狀第二列)各點名,一樣的 0 差')
  process.exit(0)
}

// v2 (2026-05-27 M31 synthesis Step 5):G1-G5 fixes + 2 enhancements
// G1 hardcoded id → parse storybook-static/index.json 動態 derive
// G2 no CI gate → consumed by .github/workflows/composition-fidelity.yml
// G3 only scan App.tsx → glob *.stories.tsx + *.tsx for @story-baseline
// G4 0.5% pixel threshold too lax → per-mapping @composition-fidelity-threshold: override
// G5 no viewport/theme/density normalize → force common before screenshot
const THRESHOLD_PCT = Number(args['threshold-pct'] ?? 0.5)
// Runtime screenshots/reports are mutable evidence, never provider discovery state.
// A custom --out remains supported only when it stays below the Git-owned evidence root.
const OUT = args.out
  ? ensureRuntimeEvidenceRoot({ repoRoot: ROOT, explicitRoot: args.out })
  : ensureRuntimeEvidenceDirectory({ repoRoot: ROOT, relativePath: 'visual/composition-fidelity' })
const CONSUMER_ROOT = args['consumer-root'] || '/tmp/product-workspace'
const VIEWPORT_W = Number(args['viewport-w'] ?? 1280)
const VIEWPORT_H = Number(args['viewport-h'] ?? 720)
const FORCE_THEME = args['force-theme'] ?? 'light'
const FORCE_DENSITY = args['force-density'] ?? 'md'

for (const relativePath of ['baseline', 'consumer', 'diff']) {
  ensureRuntimeEvidenceDirectory({ repoRoot: ROOT, explicitRoot: OUT, relativePath })
}
const evidenceFile = (relativePath) => prepareRuntimeEvidenceFile({ repoRoot: ROOT, explicitRoot: OUT, relativePath })

// ── 1. Walk consumer source tree for @story-baseline markers ──
// G3 fix: glob *.stories.tsx + *.tsx + App.tsx (per-line, not just first match)
function walkSources(dir, exts = new Set(['.tsx', '.ts'])) {
  if (!existsSync(dir)) return []
  const out = []
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.git' || entry === 'storybook-static') continue
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) {
      out.push(...walkSources(full, exts))
    } else if (st.isFile() && exts.has(extname(entry))) {
      out.push(full)
    }
  }
  return out
}

// G1 fix: parse storybook-static/index.json to find real consumer story id
function loadStorybookIndex(staticDir) {
  if (!staticDir) return null
  const candidates = ['index.json', 'stories.json']
  for (const fn of candidates) {
    const p = join(staticDir, fn)
    if (existsSync(p)) {
      try { return JSON.parse(readFileSync(p, 'utf-8')) } catch {}
    }
  }
  return null
}

function findStoryIdByTitleExport(index, titlePattern, exportName) {
  if (!index || !index.entries) return null
  for (const [id, entry] of Object.entries(index.entries)) {
    const titleMatch = titlePattern instanceof RegExp ? titlePattern.test(entry.title || '') : (entry.title || '').includes(titlePattern)
    const nameMatch = entry.name === exportName || (entry.importPath || '').includes(exportName)
    if (titleMatch && (nameMatch || entry.id?.endsWith(`--${exportName.toLowerCase()}`))) return id
  }
  return null
}

const consumerStaticArg = args['consumer-static']
const consumerIndex = loadStorybookIndex(consumerStaticArg)
const dsStaticArg = args['ds-static'] || join(ROOT, 'storybook-static')
const dsIndex = loadStorybookIndex(dsStaticArg)

const mapping = []
const invalidMappingMarkers = []
let modeMarkerCount = 0
const sources = walkSources(CONSUMER_ROOT)
for (const file of sources) {
  const src = readFileSync(file, 'utf-8')
  // G3 + G4: support multiple markers per file + per-mapping threshold override
  const lines = src.split(/\n/)
  let currentThreshold = THRESHOLD_PCT
  let currentMode = null           // 2026-06-02: null = conformance-only(不做 identity diff);標 'pixel'|'shell-only'|'structural' = 明確 opt-in identity 比對
  let currentMaskSelector = null    // CSS selector to mask inner content (replace pixels w/ solid color before diff)
  for (let i = 0; i < lines.length; i++) {
    const tm = lines[i].match(/@composition-fidelity-threshold:\s*([\d.]+)/)
    if (tm) currentThreshold = Number(tm[1])
    const mm = lines[i].match(/@composition-fidelity-mode:\s*(pixel|shell-only|structural)/)
    if (mm) { currentMode = mm[1]; modeMarkerCount += 1 }
    const ms = lines[i].match(/@composition-fidelity-mask:\s*(.+)/)
    if (ms) currentMaskSelector = ms[1].trim()
    const bm = lines[i].match(/@story-baseline:\s*([^\n\r]+)/)
    if (!bm) continue
    const baselineRef = bm[1].trim()
    // baselineRef formats accepted:
    //   @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
    //   @qijenchen/design-system/components/Button/button.stories.tsx#Default
    //   @qijenchen/design-system/patterns/header-canonical/...
    const pathMatch = baselineRef.match(/(components|patterns|tokens)\/([A-Za-z][a-zA-Z0-9-]+)\/[^#]+#(\w+)/)
    if (!pathMatch) {
      if (currentMode !== null) invalidMappingMarkers.push(`${relative(CONSUMER_ROOT, file)}:${i + 1}: invalid @story-baseline ${baselineRef}`)
      continue
    }
    const tier = pathMatch[1]  // components / patterns / tokens
    const componentLower = pathMatch[2].toLowerCase().replace(/-/g, '')
    const exportName = pathMatch[3]
    // Convert PascalCase to kebab
    const variant = exportName.replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '')
    const tierMap = { components: 'components', patterns: 'patterns', tokens: 'tokens' }
    const titleTier = tierMap[tier] || 'components'
    // Try DS index lookup first, fall back to derived id
    let baselineStoryId = `design-system-${titleTier}-${componentLower}-展示--${variant}`
    if (dsIndex) {
      const found = findStoryIdByTitleExport(dsIndex, new RegExp(`Design System/${titleTier}/`, 'i'), exportName)
      if (found) baselineStoryId = found
    }
    // Consumer story id — derive from consumer file path relative to consumer-root
    const rel = relative(CONSUMER_ROOT, file).replace(/\\/g, '/')
    // apps/template/src/App.tsx → apps-template-appshell-dashboard--default (if App.tsx)
    // apps/template/src/*.stories.tsx → use storybook index lookup
    let consumerStoryId = null
    if (consumerIndex) {
      // Try to find by importPath relative match
      for (const [id, entry] of Object.entries(consumerIndex.entries || {})) {
        if ((entry.importPath || '').endsWith(rel.replace(/^apps\//, ''))) {
          consumerStoryId = id
          break
        }
      }
    }
    if (!consumerStoryId) {
      // Fallback: derive from file path
      if (rel.endsWith('App.tsx')) {
        consumerStoryId = 'apps-template-appshell-dashboard--default'
      } else {
        consumerStoryId = rel.replace(/\.(stories\.)?tsx?$/, '').replace(/\//g, '-').toLowerCase() + '--default'
      }
    }
    mapping.push({
      baselineRef, baselineStoryId, consumerStoryId, sourceFile: file,
      threshold: currentThreshold, sourceLine: i + 1,
      mode: currentMode, maskSelector: currentMaskSelector,
    })
  }
}

// ── 2026-06-02 conformance-model shift ──
// Per CF research(world-class benchmark:Polaris/Atlassian/Carbon 全用 static lint 驗 consumer 用法,
// 無一家用「product demo 截圖 == DS showcase 截圖」pixel-identity = 公認反 pattern)+ 專案自身
// 2026-05-27 結論(memory feedback_ai_ground_truth_unreliable_mechanical_primary:render fidelity 由架構
// 保障、template-vs-canonical pixel diff = noise 非 drift = false positive)。
// → @story-baseline 單獨 = conformance 意圖(交靜態 hook 驗:check_consumer_ds_primitive_misuse /
//   check_layout_space_magic_numbers / check_consumer_story_baseline / check_story_invariants R7/R8)。
// → pixel/DOM identity 比對改「明確 opt-in」:只有額外標 @composition-fidelity-mode 的 mapping 才比
//   (用於忠實複製 replica / same-story 跨版本回歸)。對內容刻意不同的 template 不再 false-positive。
const conformanceOnly = mapping.filter((m) => m.mode === null)
const identityMappings = mapping.filter((m) => m.mode !== null)
const requireMappings = args['require-mappings'] === true || args['require-mappings'] === 'true'

if (requireMappings && invalidMappingMarkers.length) {
  console.error('❌ Invalid composition-fidelity mapping marker(s):')
  invalidMappingMarkers.forEach((item) => console.error(`   - ${item}`))
  process.exit(2)
}
if (requireMappings && (modeMarkerCount === 0 || identityMappings.length === 0)) {
  console.error(`❌ Required composition-fidelity gate is vacuous(mode markers=${modeMarkerCount}, executable mappings=${identityMappings.length}).`)
  process.exit(2)
}

if (conformanceOnly.length) {
  console.log(`ℹ️  ${conformanceOnly.length} 個 @story-baseline = conformance-only(無 @composition-fidelity-mode)→ 由靜態 conformance hook 驗,不做 pixel/DOM identity diff:`)
  conformanceOnly.forEach((m) => console.log(`     - ${m.consumerStoryId} ⊢ ${m.baselineRef}`))
}
if (identityMappings.length === 0) {
  console.log('✅ 0 個 identity-opt-in mapping → skip pixel/DOM identity diff。')
  console.log('   Consumer 對 DS 的用法正確性由靜態 conformance 防線保證(對齊 Polaris/Atlassian/Carbon lint 模型),非 pixel-identity。')
  console.log('   要做 identity 比對請在該 consumer story 加 @composition-fidelity-mode: structural|pixel|shell-only(用於忠實複製 / same-story 回歸)。')
  process.exit(0)
}

console.log(`Found ${identityMappings.length} identity-verify mapping(s)(標 @composition-fidelity-mode):`)
identityMappings.forEach((m) => console.log(`  - ${m.consumerStoryId} → ${m.baselineStoryId} [${m.mode}]`))

// ── 2. Spin up static file servers if needed ──
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
// (原本寫死 8801 / 8802 埠;改為各自取空埠,兩邊仍是不同 origin)
const staticServer = (dir) => startA11yStaticServer({ rootDirectory: dir, defaultFile: 'iframe.html' })

let dsUrl = args['ds-url']
let consumerUrl = args['consumer-url']
let dsServer, consumerServer
process.once('exit', (code) => {
  if (!code) return
  for (const [side, server] of [['DS', dsServer], ['consumer', consumerServer]]) {
    if (server?.notFound.length) console.error(`同源 404(${side}):`, [...new Set(server.notFound)].join(', '))
  }
})
if (!dsUrl) {
  const dsStatic = args['ds-static'] || join(ROOT, 'storybook-static')
  if (!existsSync(dsStatic)) {
    console.error(`❌ DS static dir not found: ${dsStatic}`)
    process.exit(2)
  }
  dsServer = await staticServer(dsStatic)
  dsUrl = dsServer.origin
}
if (!consumerUrl) {
  const consumerStatic = args['consumer-static']
  if (!consumerStatic || !existsSync(consumerStatic)) {
    console.error(`❌ Consumer static dir not found: ${consumerStatic}`)
    await dsServer?.stop()
    process.exit(2)
  }
  consumerServer = await staticServer(consumerStatic)
  consumerUrl = consumerServer.origin
}

// ── 3. Screenshot + diff per mapping ──
const browser = await launchBrowser()
const results = []
let failCount = 0
/** story 沒量到(儀器失效)的 mapping 數 —— 不是產品差異,但一律非零結束(exit 2) */
let instrumentFailCount = 0

// G5 fix: viewport / theme / density normalization helper
async function normalizePage(page) {
  // Force light theme + md density via Storybook globalTypes URL params
  // Also set localStorage for theme stickiness
  await page.addInitScript(({ theme, density }) => {
    try {
      window.localStorage.setItem('ds-theme', theme)
      document.documentElement.setAttribute('data-theme', theme)
      document.documentElement.setAttribute('data-density', density)
    } catch {}
  }, { theme: FORCE_THEME, density: FORCE_DENSITY })
}

// Sanitize filename — story ids may contain unsafe chars
function safeName(s) { return s.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 180) }

// 整個 run 共用一個 page:沙箱的 Chromium 一律 --single-process,同一個 browser 上「關掉 page 再開下一個」會連 browser 一起帶走
// (lib/launch-browser.mjs 檔頭)。原本每個 mapping 開關一次 page,第二個 mapping 起就會崩。換 story 靠 goto(文件全新)隔離。
const page = await browser.newPage({ viewport: { width: VIEWPORT_W, height: VIEWPORT_H }, deviceScaleFactor: 1 })
await normalizePage(page)
const storyUrl = (base, id) => `${base}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=theme:${FORCE_THEME};density:${FORCE_DENSITY}`
for (const m of identityMappings) {
  const fileSafe = safeName(`${m.consumerStoryId}__vs__${m.baselineStoryId}`)
  let baselineBuf, consumerBuf
  // v3 mode-aware mask helper:overlay solid div over `<main>` (or custom selector) before screenshot
  // so inner page content (intentional differences) doesn't dominate pixel diff.
  // mode = 'shell-only' or maskSelector set → mask; default 'pixel' → no mask.
  async function snapshot(p) {
    if (m.mode === 'shell-only' || (m.maskSelector && m.maskSelector.length)) {
      const sel = m.maskSelector || 'main, [data-mask="content"]'
      await p.evaluate((s) => {
        document.querySelectorAll(s).forEach(el => {
          const r = el.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) return
          const mask = document.createElement('div')
          mask.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:#fff;z-index:99999;pointer-events:none;`
          mask.setAttribute('data-fidelity-mask', '1')
          document.body.appendChild(mask)
        })
      }, sel)
      await p.waitForTimeout(100) // 等剛插入的遮罩 div 畫上去再截圖
    }
    return await p.screenshot({ fullPage: false })
  }
  // v4 2026-05-27 dual-track: capture DOM signature alongside pixel.
  // Per user verbatim「DOM diff 不能取代 pixel diff,要雙管齊下」+ AI self-audit unreliable rule.
  // DOM diff catches structural drift(class / ARIA / data-* / computed style)pixel cannot see;
  // pixel diff catches visual rendering drift DOM cannot see. Both run, both report,
  // any layer FAIL = overall FAIL. EXPAND not REPLACE(per feedback_ai_self_audit_unreliable_*).
  async function domSignature(p) {
    return await p.evaluate(() => {
      // Capture every element's stable signature: tag + role + class set + data-* + key computed styles
      // Skip our own fidelity-mask overlay divs
      const KEY_COMPUTED = ['display', 'position', 'width', 'height', 'padding', 'margin',
                            'border-width', 'border-radius', 'background-color', 'color',
                            'font-size', 'font-weight', 'line-height', 'gap', 'grid-template-columns']
      function normalizeClass(cls) {
        // Defensive coerce — SVGAnimatedString.className is object not string;use baseVal
        let s = ''
        if (typeof cls === 'string') s = cls
        else if (cls && typeof cls === 'object' && typeof cls.baseVal === 'string') s = cls.baseVal
        // Sort class names so order doesn't matter; strip storybook auto-added
        return s.split(/\s+/).filter(c => c && !c.startsWith('sb-')).sort().join(' ')
      }
      function snapshot(el, depth = 0) {
        if (!el || el.nodeType !== 1) return null
        if (el.getAttribute('data-fidelity-mask') === '1') return null
        const cs = getComputedStyle(el)
        const styles = {}
        for (const k of KEY_COMPUTED) styles[k] = cs.getPropertyValue(k)
        const dataAttrs = {}
        for (const a of el.attributes) if (a.name.startsWith('data-')) dataAttrs[a.name] = a.value
        return {
          tag: el.tagName.toLowerCase(),
          role: el.getAttribute('role') || null,
          ariaLabel: el.getAttribute('aria-label') || null,
          class: normalizeClass(el.className),
          data: dataAttrs,
          styles,
          children: Array.from(el.children).map(c => snapshot(c, depth + 1)).filter(Boolean),
        }
      }
      // 2026-06-16 root-cause fix(pre-existing ≥12-run DOM_FAIL):從 document.body 起算會把 Storybook
      // 自己的 wrapper chrome(#storybook-root 外層 + decorator div,classless 或 sb- 被 normalizeClass 剝掉)
      // 一起比;DS 自建 storybook 與 consumer npm storybook 的 wrapper 巢狀層數不同 → classless wrapper path
      // collapse 後跨 storybook 錯位 → 串聯出大量假 styleDrift(pixel=0% 完美一致卻 DOM_FAIL)。錨定 story
      // 內容根 #storybook-root(Storybook 7+;fallback #root / body)→ 只比實際 component DOM,排除 chrome。
      const storyRoot = document.querySelector('#storybook-root')
        || document.getElementById('root')
        || document.body
      return snapshot(storyRoot)
    })
  }
  let baselineDom, consumerDom
  // 開 story:原本 domcontentloaded + 固定睡 800ms 當「已渲染」的代理 —— story 檔缺檔時截到的是 Storybook 錯誤頁,
  // 被拿去跟另一邊比成 42.8% 的 pixel 差 + DOM 差(BOTH_FAIL),把「沒量到」寫成「consumer 偏離 DS」。
  // 現在由共用的 openStory 證明:Storybook 回報渲染完成(含 play)→ 畫面健康 → 字型載完 → 連續 10 影格靜止,才取 DOM 與截圖。
  try {
    await openStory(page, storyUrl(dsUrl, m.baselineStoryId), { settleFrames: 10, notFound: dsServer?.notFound })
    baselineDom = await domSignature(page)  // v4 dual-track: capture DOM BEFORE mask injection
    baselineBuf = await snapshot(page)
    writeFileSync(evidenceFile(`baseline/${fileSafe}.png`), baselineBuf)

    await openStory(page, storyUrl(consumerUrl, m.consumerStoryId), { settleFrames: 10, notFound: consumerServer?.notFound })
    consumerDom = await domSignature(page)  // v4 dual-track
    consumerBuf = await snapshot(page)
    writeFileSync(evidenceFile(`consumer/${fileSafe}.png`), consumerBuf)
  } catch (e) {
    if (e instanceof StoryRenderInstrumentError) {
      // 沒量到 ≠ 有差異:記成儀器失效(點名 story、附 Storybook 錯誤原文與 404),不做 pixel / DOM 比對
      results.push({ ...m, status: 'INSTRUMENT_FAIL', error: e.message })
      instrumentFailCount++
      console.log(`✗ ${m.consumerStoryId} ← ${m.baselineStoryId}  INSTRUMENT_FAIL\n    ${e.message}`)
    } else {
      results.push({ ...m, status: 'ERROR', error: e.message.slice(0, 200) })
      failCount++
      console.log(`✗ ${m.consumerStoryId} ← ${m.baselineStoryId}  ERROR ${e.message.split('\n')[0].slice(0, 200)}`)
    }
    continue
  }

  // Pixel diff
  const png1 = PNG.sync.read(baselineBuf)
  const png2 = PNG.sync.read(consumerBuf)
  const { width, height } = png1
  if (png2.width !== width || png2.height !== height) {
    results.push({ ...m, status: 'SIZE_MISMATCH', baselineSize: `${width}x${height}`, consumerSize: `${png2.width}x${png2.height}` })
    failCount++
    console.log(`✗ ${m.consumerStoryId} ← ${m.baselineStoryId}  SIZE_MISMATCH ${width}x${height} vs ${png2.width}x${png2.height}`)
    continue
  }
  const diff = new PNG({ width, height })
  // G4 fix: per-mapping threshold + perceptual threshold for typography regions
  const pmThreshold = m.perceptual ? 0.2 : 0.1  // 0.2 = more lenient for anti-aliased text
  const diffPx = pixelmatch(png1.data, png2.data, diff.data, width, height, { threshold: pmThreshold, includeAA: false })
  writeFileSync(evidenceFile(`diff/${fileSafe}.png`), PNG.sync.write(diff))

  const totalPx = width * height
  const diffPct = (diffPx / totalPx) * 100
  const effectiveThreshold = m.threshold ?? THRESHOLD_PCT
  const pixelPassed = diffPct <= effectiveThreshold

  // dual-track: pixel + DOM signature(EXPAND not REPLACE pixel layer)
  //   - pixel diff = visual ground truth;DOM diff = structural ground truth(catches drift pixel cannot see)
  //   - 預設 union(任一 layer FAIL = overall FAIL);**例外:shell-only 模式 skip DOM diff**(2026-06-03,
  //     見下方 — DOM 仍含被遮內容會 false-positive,故 shell-only 只由 masked pixel 決定 verdict)
  //   - identity diff 整體是 opt-in(只跑標 @composition-fidelity-mode 的 mapping;單獨 @story-baseline = conformance)
  let domVerdict = { status: 'SKIP', reason: 'no DOM snapshot captured' }
  if (m.mode === 'shell-only') {
    // 2026-06-03 修:shell-only 只在 pixel 層遮罩 inner content(白 div overlay),DOM 仍含被遮的內容元素 →
    // DOM signature diff 會對 by-design 不同的內容 false-positive(等於遮罩沒生效到 DOM)。shell-only 語意 =
    // 只比遮罩後的視覺殼,故 DOM diff 在此模式無意義 → SKIP,只由 masked pixel 決定 verdict。
    domVerdict = { status: 'SKIP', reason: 'shell-only mode: DOM diff skipped (content masked at pixel layer only; DOM-diff would false-positive on intentionally-different inner content)' }
  } else if (baselineDom && consumerDom) {
    const dd = domDiff(baselineDom, consumerDom)
    // Threshold:0 missing/extra/style drift = clean。Any > 0 = potential drift。
    // For template-vs-canonical scope: missing/extra > 5 OR styleDrifts > 20 = FAIL
    const domThreshold = m.domThreshold || { missing: 5, extra: 5, styleDrifts: 20 }
    const domPassed = dd.missing <= domThreshold.missing && dd.extra <= domThreshold.extra && dd.styleDrifts <= domThreshold.styleDrifts
    domVerdict = {
      status: domPassed ? 'PASS' : 'FAIL',
      missing: dd.missing,
      extra: dd.extra,
      styleDrifts: dd.styleDrifts,
      sample: dd.sample,
      threshold: domThreshold,
    }
    writeFileSync(evidenceFile(`diff/${fileSafe}.dom.json`), JSON.stringify({ baselineDom, consumerDom, diff: dd }, null, 2))
  }

  // Overall verdict: UNION fail (any layer fail = overall fail), per AI-self-audit-unreliable canonical
  const overallPassed = pixelPassed && (domVerdict.status === 'PASS' || domVerdict.status === 'SKIP')
  const overallStatus = overallPassed ? 'PASS' : (pixelPassed ? 'DOM_FAIL' : (domVerdict.status === 'FAIL' ? 'BOTH_FAIL' : 'PIXEL_FAIL'))

  results.push({
    ...m,
    status: overallStatus,
    pixel: { passed: pixelPassed, diffPx, totalPx, diffPct: diffPct.toFixed(4), threshold: effectiveThreshold },
    dom: domVerdict,
  })
  if (!overallPassed) failCount++

  const pixelIcon = pixelPassed ? '✓' : '✗'
  const domIcon = domVerdict.status === 'PASS' ? '✓' : domVerdict.status === 'SKIP' ? '○' : '✗'
  console.log(`pixel:${pixelIcon} dom:${domIcon} ${m.consumerStoryId} ← ${m.baselineStoryId}  pixel=${diffPct.toFixed(4)}% dom=missing/${domVerdict.missing ?? '?'} extra/${domVerdict.extra ?? '?'} styles/${domVerdict.styleDrifts ?? '?'}${overallPassed ? '' : '  FAIL('+overallStatus+')'}`)
}

await browser.close()
await dsServer?.stop()
await consumerServer?.stop()

const report = { generatedAt: new Date().toISOString(), threshold: THRESHOLD_PCT, mapping: identityMappings, conformanceOnly, results, summary: { total: results.length, fail: failCount, instrumentFail: instrumentFailCount, pass: results.length - failCount - instrumentFailCount } }
const reportPath = evidenceFile('report.json')
writeFileSync(reportPath, JSON.stringify(report, null, 2))

console.log('\n=== Composition fidelity report ===')
console.log(JSON.stringify(report.summary, null, 2))
console.log(`Full report: ${reportPath}`)

if (instrumentFailCount) console.log(`\n✗ ${instrumentFailCount} 個 mapping 沒有量到(儀器失效,不是產品差異)—— 這次不能算通過(exit 2)`)
process.exit(instrumentFailCount ? 2 : failCount === 0 ? 0 : 1)
