#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group A — Correctness 「**SSOT dead link** | `xxx.spec.md「HEADING」` pointers that don't resolve to a real heading」
// Dim 2 deterministic backstop — SSOT 死連結偵測（2026-05-30 從誤分 PURE-JUDGMENT 修正）。
//
// 為何存在：dim 2「SSOT dead link」原被歸 PURE-JUDGMENT「sub-agent must DS-wide 全掃 spec.md
// pointers」。但「spec.md 內引用的 X.spec.md 是否存在」是純機械可驗 fact，不需 LLM 判斷 —— 正是
// laziness-hunt 抓的反 pattern（grep-able dim 沒有 probe script → 永遠靠 agent 全掃 → 容易被跳過）。
// 本 script 把它降為 DETERMINISTIC：掃所有 spec.md 引用的 `<name>.spec.md` pointer，assert target 存在。
//
// 偵測：rename / 刪除 spec.md 後，其他 spec.md 仍用舊檔名指它 = 死指標（reader 點過去 404）。
//
// Usage:
//   node scripts/gates/static/audit-spec-deadlinks.mjs           # 印報告
//   node scripts/gates/static/audit-spec-deadlinks.mjs --check    # CI gate（有死連結 exit 1）
//
// Escape：spec.md 內該行加 `<!-- @deadlink-allow: 理由 -->`（同行或前一行）跳過該 reference。
//
// 段落層(2026-12-12 BL-378,M-04):SKILL.md 第 2 維與 audit-prompts.md「## 2. SSOT dead link」Part A 要求「檔名「段名」」指到真的段落,
// 修前本閘只驗檔名 —— 全 repo 5613 個段落指標裡 63 個指到整份檔都找不到的段(drift-verify-162.md 附錄 A),綠燈給了錯的安心感。
//
// @gate-contract
//   保證: (A) packages/design-system/src 底下每份 .spec.md 裡寫到的 `<name>.spec.md`(可帶路徑)都指到存在的 spec ——
//         只寫檔名的,檔名存在即算;帶路徑的要從那份 spec 所在資料夾解析得到,或是某份 spec 路徑的尾段(資料夾名打錯就紅);自己引用自己、同行或上一行有 @deadlink-allow: 的不算。
//         (B) packages/design-system/src、ds-canonical、AGENTS.md 裡「<檔>.md「段名」」與「<檔>.md#段名」指標的段名,在目標檔找得到:
//         正規化(去反引號 / 粗體 / 空白、全形括號換半形)後是某個 # 標題的一段(含「段名 — 後綴」只引前半、「甲 › 乙」逐段),
//         或是目標檔內文裡的原句(「」也拿來逐字引一句話)。同名不只一份的檔(AGENTS.md、SKILL.md、README.md):帶路徑的照路徑尾段認,只寫檔名的看往上每一層的同名檔、任一份有那一段就算(BL-933)。還是認不出是哪一份、或檔不存在的不判;同行或上一行 @deadlink-allow: 的不算。
//   紅: --check 下 (A) 或 (B) 任一筆 → 印出「來源檔:行號 → 指到的名字 / 段名」並 exit 1;配對測試各注入一筆:
//       overlay-surface.spec.md 加一行指向不存在的 spec(A)、加一行指向 item-anatomy.spec.md 不存在的段(B),本閘都必須紅、而且指名那一行
//   綠: 0 筆時 exit 0 並印出掃了幾份檔、幾個指標;(B) 一個段落指標都沒讀到 = 解析壞了(儀器失效,exit 2)。只讀檔,不讀時間,重複跑結果相同

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, basename, dirname, relative, resolve } from 'node:path'
import { realMarkers } from '../../lib/real-marker.mjs'

const ROOT = process.cwd()
const SCAN_ROOTS = ['packages/design-system/src']
const CHECK = process.argv.includes('--check')

// ── 1. 收集所有實際存在的 spec.md（basename + 相對路徑 suffix 兩種比對方式）──
const allSpecPaths = []
function walk(dir) {
  let entries
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const e of entries) {
    const p = join(dir, e.name)
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === 'dist' || e.name === '.git') continue
      walk(p)
    } else if (e.name.endsWith('.spec.md')) {
      allSpecPaths.push(p)
    }
  }
}
for (const r of SCAN_ROOTS) walk(join(ROOT, r))

const existingBasenames = new Set(allSpecPaths.map((p) => basename(p)))
const existingRelSuffixes = new Set(allSpecPaths.map((p) => relative(ROOT, p)))

// ── 2. 掃每個 spec.md 內的 `<name>.spec.md` reference，驗 target 存在 ──
// full-token（含大小寫，抓 uiSize.spec.md）；可帶路徑前綴。
const REF_RE = /([A-Za-z0-9_./-]*?[A-Za-z0-9_-]\.spec\.md)/g

const deadLinks = []
let totalRefs = 0

for (const specPath of allSpecPaths) {
  const rel = relative(ROOT, specPath)
  const lines = readFileSync(specPath, 'utf8').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const prev = i > 0 ? lines[i - 1] : ''
    if (/@deadlink-allow:/.test(realMarkers(`${prev}\n${line}`))) continue
    let m
    REF_RE.lastIndex = 0
    while ((m = REF_RE.exec(line)) !== null) {
      const ref = m[1]
      const refBase = basename(ref)
      // 自我引用（檔名 == 自己）跳過
      if (refBase === basename(specPath)) continue
      totalRefs++
      const hasPath = ref.includes('/')
      let ok
      if (hasPath) {
        // 帶路徑:照讀的人點下去會到的地方判 —— 從這份 spec 所在資料夾解析得到,或(不是 ./ ../ 開頭時)是某份 spec 從資料夾邊界起算的尾段。
        // 2026-12-22 前只比檔名:`../Tags/tag.spec.md`(資料夾打錯)因為別處有 tag.spec.md 就放行,點過去是 404。
        ok = existingRelSuffixes.has(relative(ROOT, resolve(dirname(specPath), ref))) ||
          (!ref.startsWith('.') && [...existingRelSuffixes].some((s) => `/${s}`.endsWith(`/${ref.replace(/^\//, '')}`)))
      } else {
        ok = existingBasenames.has(refBase)
      }
      if (!ok) {
        deadLinks.push({ from: rel, line: i + 1, ref, text: line.trim().slice(0, 100) })
      }
    }
  }
}

// ── 3. 段落層(B):「<檔>.md「段名」」/「<檔>.md#段名」 ──
const SECTION_ROOTS = ['packages/design-system/src', 'packages/design-system/ds-canonical']
const SECTION_FILES = ['AGENTS.md']
const SECTION_EXT = /\.(md|tsx?|mjs|sh|json|css)$/
const SECTION_SKIP = /\/(fork|retired|node_modules|dist)\//
const allMd = []
const listFiles = (dir, pred, out) => {
  let entries
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const e of entries) {
    const p = join(dir, e.name)
    if (e.isDirectory()) { if (!['node_modules', 'dist', '.git', 'storybook-static', 'tmp', 'coverage'].includes(e.name) && !e.name.startsWith('.')) listFiles(p, pred, out) } else if (pred(e.name)) out.push(relative(ROOT, p))
  }
  return out
}
listFiles(ROOT, (n) => n.endsWith('.md'), allMd)
const mdByBase = new Map()
for (const f of allMd) { const b = basename(f); if (!mdByBase.has(b)) mdByBase.set(b, []); mdByBase.get(b).push(f) }
const normSection = (s) => s.replace(/[`*_「」『』“”"]/g, '').replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')').replace(/：/g, ':').replace(/，/g, ',').toLowerCase()
const headCache = new Map()
function outlineOf(path) {
  if (!headCache.has(path)) {
    const txt = readFileSync(join(ROOT, path), 'utf8')
    headCache.set(path, { hs: txt.split('\n').filter((l) => /^#{1,6}\s/.test(l)).map((l) => normSection(l.replace(/^#+\s*/, ''))), body: normSection(txt) })
  }
  return headCache.get(path)
}
/** 純判定:段名在目標檔找得到嗎 —— 標題的一段 / 「段名 — 後綴」的前半 / 「甲 › 乙」(甲是標題,乙是標題或甲之後的內文)/
 *  「甲 / 乙」並列兩個標題 / `#slug`(GitHub 錨點:去掉連字號與標點後是標題的一段)/ 內文原句 */
function sectionResolves({ hs, body }, quote, { slug = false } = {}) {
  const nq = normSection(quote)
  const nqHead = normSection(quote.split(/\s[—–-]\s|（|\(/)[0])
  const inHeading = (x) => hs.some((h) => h.includes(x))
  if (inHeading(nq) || (nqHead.length >= 3 && inHeading(nqHead))) return true
  const path = quote.split(/\s*›\s*/).map(normSection).filter(Boolean)
  if (path.length > 1 && inHeading(path[0]) && path.slice(1).every((sg) => inHeading(sg) || body.includes(sg))) return true
  const pair = quote.split(/\s+\/\s+/).map(normSection).filter(Boolean)
  if (pair.length > 1 && pair.every(inHeading)) return true
  if (slug) { const bare = (x) => x.replace(/[-\p{P}\p{S}]/gu, ''); if (hs.some((h) => bare(h).includes(bare(nq)))) return true }
  // 「甲……乙」/「甲…乙」:省略號兩邊依序都在內文
  const parts = quote.split(/…+|\.{3,}/).map(normSection).filter(Boolean)
  if (parts.length > 1) { let at = 0; for (const part of parts) { const k = body.indexOf(part, at); if (k < 0) return false; at = k + part.length } return true }
  return body.includes(nq)
}
const SECTION_RE = /([\w./-]*?([\w-]+\.(?:spec\.md|md)))`?\s*(?:「([^」\n]{2,120})」|#([^\s)）`'"「」,;:。、]{2,80}))/g
const deadSections = []
let sectionRefs = 0
const sectionScan = [...SECTION_ROOTS.flatMap((r) => listFiles(join(ROOT, r), (n) => SECTION_EXT.test(n), [])), ...SECTION_FILES.filter((f) => existsSync(join(ROOT, f)))]
  .filter((f) => !SECTION_SKIP.test(`/${f}`))
for (const f of sectionScan) {
  const lines = readFileSync(join(ROOT, f), 'utf8').split('\n')
  lines.forEach((line, i) => {
    if (/@deadlink-allow:/.test(realMarkers(`${lines[i - 1] ?? ''}\n${line}`))) return
    for (const m of line.matchAll(SECTION_RE)) {
      const [, ref, base, quote, hash] = m
      let q = quote
      if (q === undefined) { try { q = decodeURIComponent(hash ?? '') } catch { q = hash ?? '' } }
      if (!q || /^L\d+/.test(q) || /^\d/.test(q)) continue
      let target = null
      const relPath = resolve('/', dirname(f), ref).slice(1)
      if (relPath.endsWith('.md') && existsSync(join(ROOT, relPath))) target = relPath
      else if (mdByBase.has(base)) {
        const all = mdByBase.get(base)
        // 隨套件出貨的副本(ds-canonical/fork/)與歸檔不是正本,不當目標
        const own = all.filter((p) => !SECTION_SKIP.test(`/${p}`))
        // 帶路徑 = 照路徑尾段認是哪一份;只寫檔名 = 這個檔往上每一層的同名檔(references/ 裡的 SKILL.md、元件規格裡的 AGENTS.md),任一份有那一段就算
        const tail = ref.replace(/^(?:\.{0,2}\/)+/, '')
        const named = ref.includes('/') ? own.filter((p) => p === tail || p.endsWith(`/${tail}`)) : own.filter((p) => dirname(p) === '.' || f.startsWith(`${dirname(p)}/`))
        const pk = own.filter((p) => p.startsWith('packages/'))
        target = named.length === 1 || (named.length && !ref.includes('/')) ? named.find((p) => sectionResolves(outlineOf(p), q, { slug: quote === undefined })) ?? named[0] : pk.length === 1 ? pk[0] : own.length === 1 ? own[0] : null
      }
      if (!target) continue
      sectionRefs++
      if (!sectionResolves(outlineOf(target), q, { slug: quote === undefined })) deadSections.push({ from: f, line: i + 1, target, quote: q })
    }
  })
}

// ── 4. 報告 ──
console.log(`[spec-deadlinks] 掃 ${allSpecPaths.length} spec.md，${totalRefs} 個 .spec.md cross-ref pointer;段落層掃 ${sectionScan.length} 個檔、${sectionRefs} 個段落指標`)
if (sectionRefs === 0) {
  console.log('INSTRUMENT-FAIL 段落指標一個都沒讀到 —— 解析壞了,不讀成通過')
  process.exit(2)
}
if (deadSections.length) {
  console.log(`\n❌ ${deadSections.length} 個段落指標指到目標檔找不到的段(標題與內文都沒有):\n`)
  for (const d of deadSections) console.log(`  ${d.from}:${d.line} → ${d.target}「${d.quote}」`)
  console.log('\n修法:改指那段現在的標題(段落搬家 / 改名後漏改的指標);只寫檔名、指的是別處同名的那一份 → 寫出完整路徑;或同行 / 上一行加 @deadlink-allow: 理由。')
}
if (deadLinks.length === 0) {
  if (deadSections.length === 0) console.log('✅ 0 死連結 — 所有 spec.md pointer 都指向存在的檔、段落指標都找得到段')
  process.exit(deadSections.length && CHECK ? 1 : 0)
}

console.log(`\n❌ ${deadLinks.length} 個死連結（pointer 指向不存在的 spec.md）：\n`)
for (const d of deadLinks) {
  console.log(`  ${d.from}:${d.line}`)
  console.log(`    → ${d.ref}（target 不存在）`)
  console.log(`    "${d.text}"`)
}
console.log(`\n修法：rename/刪 spec.md 後同步改引用它的 pointer；或加 <!-- @deadlink-allow: 理由 --> 豁免。`)

if (CHECK) process.exit(1)
process.exit(0)
