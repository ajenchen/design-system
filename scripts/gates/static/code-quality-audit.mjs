#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/skills/code-quality-audit/SKILL.md#6 個 check 「| 1 | `any` 使用 | P0 | grep `: any` / `as any` / `<any>` / `any[]` / `Record<X, any>`;支援 `// any-allow: {rationale}` 逃生口(同行或上一行)」
// @implements packages/design-system/ds-canonical/skills/code-quality-audit/SKILL.md#6 個 check 「| 2 | File size(.tsx)| P0 > 800 / P1 > 500 |」
/**
 * Code quality audit — scans packages/design-system/src/ (and optionally src/) for code
 * hygiene violations that are orthogonal to design canonical audits.
 *
 * Checks:
 *   1. `any` type usage (not escape-hatched via `// any-allow: {rationale}`)
 *   2. Dead exports (`export` that no other file imports)
 *   3. `.tsx` file size budget (≤ 500 lines default, 800 transition cap)
 *   4. Long functions (naive: any function body > 80 lines flagged)
 *   5. Circular-dep hints (import cycles detected via static scan)
 *   6. Magic numbers in .tsx — not checked here (code-quality-audit SKILL「6 個 check」says who does)
 *
 * Usage:
 *   node scripts/gates/static/code-quality-audit.mjs             # report all
 *   node scripts/gates/static/code-quality-audit.mjs --check     # exit 1 if P0 violations (CI gate)
 *   node scripts/gates/static/code-quality-audit.mjs --scope=component:Button
 *   node scripts/gates/static/code-quality-audit.mjs --scope=changed  # 跟 origin/main 的共同起點之後改到的檔(已提交、工作樹、暫存、還沒 git add 的新檔)
 *   node scripts/gates/static/code-quality-audit.mjs --selftest  # 對照組:同一棵樹有沒有建置產物,dead-export 筆數都一樣(BL-799);scope=changed 看得到哪些檔、範例檔不算
 *
 * Exit codes:
 *   0 = no P0 violations
 *   1 = P0 violations present(要 --check),或 scope=changed 找不到比對的基準(INSTRUMENT-FAIL)
 *
 * @gate-contract
 *   保證: (PR CI 跑 --scope=all --check,BL-279)設計系統原始碼沒有新的 P0:未豁免的 any、超過 800 行過渡上限的 tsx
 *         (凍結名單 FILE_SIZE_FROZEN 的三支只准縮)、值 import 的循環相依(import type / export type 不算,編譯後不存在)
 *   紅: 新增一支超過 800 行的 tsx、凍結檔變長、凍結檔已縮或已移除卻沒改名單、兩個檔互相值 import → 指名該檔並 exit 1
 *       (2026-12-06 在合成樹逐格做過:真循環紅、純型別互引不報、815 > 814 紅、縮成 958 要求改數字、不在樹上要求移除)
 *   綠: 現況 P0 0 → exit 0;只讀檔案內容與 import 文字,行數照 wc -l 算(結尾換行不多算一行),重複跑結果相同
 */

import fs from 'node:fs'
import path from 'node:path'
import { globSync } from 'node:fs'
import { execFileSync, execSync, spawnSync } from 'node:child_process'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { realMarkers } from '../../lib/real-marker.mjs'
import { changedFiles } from '../../lib/git-changed-files.mjs'

const args = process.argv.slice(2)
if (args.includes('--selftest')) {
  // 從 git hook 裡跑時帶著的 GIT_DIR 會讓下面的提交落到真的 repo
  for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name]
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-quality-'))
  const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), text) }
  const count = () => Number(/\[dead-export\] (\d+)/.exec(execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--scope=component:Card'], { cwd: dir, encoding: 'utf-8' }))?.[1] ?? 0)
  try {
    execFileSync('git', ['init', '-q'], { cwd: dir })
    write('.gitignore', 'dist/\n')
    write('packages/design-system/src/components/Card/card.ts', 'export const lonelyHelper = 1\nexport const usedHelper = 2\n')
    write('packages/design-system/src/components/Card/use.ts', "import { usedHelper } from './card'\nconsole.log(usedHelper)\n")
    const clean = count()
    write('packages/design-system/dist/card.js', 'export const lonelyHelper = 1, usedHelper = 2\n')
    const built = count()
    write('packages/design-system/src/components/Card/other.ts', "import { lonelyHelper } from './card'\nconsole.log(lonelyHelper)\n")
    const used = count()
    if (clean !== 1 || built !== clean || used !== 0) { console.error(`❌ selftest:沒建 ${clean}、建過 ${built}、真的有人用 ${used}(要 1、1、0)`); process.exit(1) }
    // scope=changed:看得到哪些檔。每一格一支放了 any 的新檔,P0 有指名它才算看到
    const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: dir, stdio: 'pipe' })
    const audit = (scopeValue) => { const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--scope=${scopeValue}`, '--check'], { cwd: dir, encoding: 'utf-8' }); return { code: r.status, out: r.stdout + r.stderr } }
    const card = 'packages/design-system/src/components/Card'
    const long = Array.from({ length: 900 }, (_, i) => `// ${i}`).join('\n')
    const wrong = []
    const want = (what, ok, r) => { if (!ok) wrong.push(`${what}:結束碼 ${r.code}\n${r.out.trim()}`) }
    git('checkout', '-q', '-b', 'work'); git('add', '-A'); git('commit', '-qm', 'base')
    let r = audit('changed')
    want('找不到共同起點要 INSTRUMENT-FAIL、不准印 0 findings', r.code !== 0 && r.out.includes('INSTRUMENT-FAIL') && !r.out.includes('0 findings'), r)
    git('update-ref', 'refs/remotes/origin/main', 'HEAD')
    r = audit('changed')
    want('沒有改動是 0 findings', r.code === 0 && r.out.includes('0 findings'), r)
    write(`${card}/pushed-later.ts`, 'const a: any = 1\nconsole.log(a)\n'); git('add', '-A'); git('commit', '-qm', 'not pushed')
    r = audit('changed')
    want('已提交還沒推的要看到', r.code === 1 && r.out.includes('pushed-later.ts'), r)
    write(`${card}/brand-new.ts`, 'const b: any = 1\nconsole.log(b)\n')
    r = audit('changed')
    want('還沒 git add 的新檔要看到', r.code === 1 && r.out.includes('brand-new.ts'), r)
    write(`${card}/card.stories.tsx`, long); write(`${card}/card-long.tsx`, long)
    for (const scopeValue of ['changed', 'component:Card']) {
      r = audit(scopeValue)
      want(`${scopeValue}:超長的範例檔不報、超長的元件檔照報`, r.code === 1 && !r.out.includes('card.stories.tsx') && r.out.includes('card-long.tsx'), r)
    }
    if (wrong.length) { console.error(`❌ selftest:${wrong.length} 格不對\n${wrong.join('\n')}`); process.exit(1) }
    console.log('✅ selftest:沒建 1、建過 1(產物不算有人用)、真的有人用 0;scope=changed 看得到已提交與新檔、找不到起點會紅、範例檔不算')
    process.exit(0)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}
const CHECK = args.includes('--check')
const scopeArg = args.find((a) => a.startsWith('--scope='))
const scope = scopeArg?.split('=')[1] ?? 'all'

const DS_ROOT = 'packages/design-system/src'
// @value-source: packages/design-system/ds-canonical/skills/code-quality-audit/SKILL.md 「File size(.tsx)| P0 > 800 / P1 > 500」
const FILE_SIZE_BUDGET_TSX = 500
// @value-source: packages/design-system/ds-canonical/skills/code-quality-audit/SKILL.md 「File size(.tsx)| P0 > 800 / P1 > 500」
const FILE_SIZE_TRANSITION_CAP = 800
// @value-source: packages/design-system/ds-canonical/skills/code-quality-audit/SKILL.md 「Long function | P1 > 80 行」
const FUNCTION_LENGTH_BUDGET = 80
// 既有超過 transition cap 的 tsx = 凍結名單(鍵 = components/ 底下的相對路徑;2026-12-06 實測,`wc -l` 口徑;
// BL-279 把 scope=all 搬進 PR CI 時記下):不得變長;縮了就把數字改成新行數,降到 cap 以下就移除 —— 名單只准縮,
// 與實際行數不一致即 P0。與寫入當下的 hook(hooks/lib/_code_quality.sh:超過 800 行又變長才擋、沒變長列成既有)
// 同一條政策,這裡是 CI 那一份。
// 2026-12-08 select-menu.tsx 拆出 select-menu-unrestricted.ts 後 787 行,降到 cap 以下移除(名單只准縮)。
const FILE_SIZE_FROZEN = {
  'AppShell/app-shell.tsx': 816, // 2026-12-28 820 → 816(登記寬度的兩份更新共用一支);2026-12-28 829 → 820(重複的寫法收成一份);2026-12-27 831 → 829(重畫當下不再寫 ref);2026-12-27 832 → 831(Menu 細列的登記不用收回);2026-12-22 838 → 832(⌘. 的登記拆成 app-shell-aside-shortcut.ts);2026-12-22 844 → 838(版面改兩列格線與共用 ref 合成後變短);2026-12-12 846 → 844(BL-382 M-01:標頭外層那段 4 行註解縮成 2 行,改寫成整頁只有一個 banner);2026-12-11 847 → 846(BL-429:多一行 import;一處開發提醒的 if 外層併成同一行 if (process.env.NODE_ENV !== 'production') dsDevWarn(…))
  'AgentPanel/agent-panel-fab.tsx': 893, // 2026-12-29 895 → 893(收起後焦點給誰併成一個記號);2026-12-28 920 → 895(重複的寫法收成一份)
}
const frozenKey = (f) => path.relative(`${DS_ROOT}/components`, f).split(path.sep).join('/')
const seenFrozen = new Set()

// ── Resolve target files ────────────────────────────────────────────────────

function resolveTargets() {
  // 範例檔不判:三種範圍同一條,本機才不會報出 CI 沒有的 P0
  const isSource = (f) => !['.stories.', '.anatomy.', '.principles.'].some((part) => f.includes(part))
  if (scope === 'changed') {
    try {
      return changedFiles({ cwd: process.cwd(), untracked: true }).files
        .filter((l) => l.endsWith('.tsx') || l.endsWith('.ts'))
        .filter((l) => l.startsWith('src/') || l.startsWith('packages/'))
        .filter((l) => fs.existsSync(l))
        .filter(isSource)
    } catch (e) {
      console.error(`[code-quality-audit] INSTRUMENT-FAIL:${e.message}`)
      process.exit(1)
    }
  }
  if (scope.startsWith('component:')) {
    const name = scope.slice('component:'.length)
    return globSync(`${DS_ROOT}/components/${name}/*.tsx`).concat(
      globSync(`${DS_ROOT}/components/${name}/*.ts`),
    ).filter(isSource)
  }
  // all
  return globSync(`${DS_ROOT}/**/*.{tsx,ts}`).filter(isSource)
}

const TARGETS = resolveTargets()

// ── Check 1: `any` usage ──────────────────────────────────────────────────

const P0 = []
const P1 = []

function checkAny(f) {
  const content = fs.readFileSync(f, 'utf-8')
  const lines = content.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    // Skip comments at line start / line-allow marker present
    if (/^\s*\/\//.test(line) || /^\s*\*/.test(line)) continue
    if (/any-allow/.test(realMarkers(line))) continue
    // Look 1 line above for any-allow marker
    if (i > 0 && /any-allow/.test(realMarkers(lines[i - 1]))) continue

    // Patterns: `: any` or `as any` or `<any>` or `any[]` or `Record<string, any>`
    const matches = [
      /:\s*any\b/,
      /\bas\s+any\b/,
      /<any>/,
      /\bany\[\]/,
      /Record<[^,]+,\s*any>/,
    ]
    for (const re of matches) {
      if (re.test(line)) {
        // Exclude common FPs:
        if (/\/\/ ?@ts-/.test(line)) continue
        if (/\.\.\.any/.test(line)) continue // spread
        if (/\bany\.keys\b|\bany\.values\b/.test(line)) continue
        if (/'(any|many)'/i.test(line)) continue // string literal
        // React children typing: React.ReactNode etc common but `any` still bad
        P0.push({ check: 'any', file: f, line: i + 1, snippet: line.trim().slice(0, 100) })
        break
      }
    }
  }
}

// ── Check 2: tsx file size budget ──────────────────────────────────────

function checkFileSize(f) {
  if (!f.endsWith('.tsx')) return
  const content = fs.readFileSync(f, 'utf-8')
  // Exemption marker:前 20 行有 `// code-quality-allow: file-size {rationale}` → skip
  const head = content.split('\n').slice(0, 20).join('\n')
  if (/code-quality-allow:\s*file-size/i.test(realMarkers(head))) return
  // `wc -l` 口徑(SKILL 表列 2):以換行結尾的檔,split 會多出最後一個空字串 —— 舊寫法把剛好 800 行的檔算成 801(量具差一)
  const lineCount = content.split('\n').length - (content.endsWith('\n') ? 1 : 0)
  const key = frozenKey(f)
  const frozen = Object.hasOwn(FILE_SIZE_FROZEN, key) ? FILE_SIZE_FROZEN[key] : undefined
  if (frozen !== undefined) seenFrozen.add(key)
  if (lineCount > FILE_SIZE_TRANSITION_CAP && lineCount === frozen) {
    P1.push({ check: 'file-size', file: f, line: 1, snippet: `${lineCount} lines > ${FILE_SIZE_TRANSITION_CAP} transition cap(凍結名單既有欠債,不得變長)` })
  } else if (lineCount > FILE_SIZE_TRANSITION_CAP) {
    P0.push({
      check: 'file-size', file: f, line: 1,
      snippet: frozen === undefined
        ? `${lineCount} lines > ${FILE_SIZE_TRANSITION_CAP} transition cap`
        : lineCount > frozen
          ? `${lineCount} lines > 凍結值 ${frozen}(凍結名單只准縮,不得變長)`
          : `已縮到 ${lineCount} 行(凍結值 ${frozen})—— 把 FILE_SIZE_FROZEN 的數字改成 ${lineCount}`,
    })
  } else if (frozen !== undefined) {
    P0.push({ check: 'file-size', file: f, line: 1, snippet: `已降到 ${lineCount} 行(≤ cap ${FILE_SIZE_TRANSITION_CAP})—— 從 FILE_SIZE_FROZEN 移除` })
  } else if (lineCount > FILE_SIZE_BUDGET_TSX) {
    P1.push({ check: 'file-size', file: f, line: 1, snippet: `${lineCount} lines > ${FILE_SIZE_BUDGET_TSX} budget (cap ${FILE_SIZE_TRANSITION_CAP})` })
  }
}

// ── Check 3: long functions(naive)──

function checkLongFunctions(f) {
  const content = fs.readFileSync(f, 'utf-8')
  const lines = content.split('\n')
  // Naive: find function declarations + count lines until matching closing brace
  const fnStartRe = /^(\s*)(export\s+)?(async\s+)?(function|const)\s+(\w+)\s*[=(<]/
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(fnStartRe)
    if (!m) continue
    const indent = m[1]
    const name = m[5]
    // Exemption: check 20 lines above for `code-quality-allow: long-function` marker
    // (2026-05-18 widened from 3 → 20 per codex Phase B F6: Tabs marker:242 命中:247 distance 5+ /
    //  Chip marker:220 命中:225 distance 5+ — 原 3-line window 漏抓)
    const exemptWindow = lines.slice(Math.max(0, i - 20), i).join('\n')
    if (/code-quality-allow:\s*long-function/i.test(realMarkers(exemptWindow))) continue
    // Look for opening { on this line or within next 5 lines
    let openLine = -1
    for (let j = i; j < Math.min(lines.length, i + 5); j++) {
      if (/\{\s*$/.test(lines[j])) { openLine = j; break }
    }
    if (openLine === -1) continue
    // Find matching close at same indent
    const closeRe = new RegExp('^' + indent + '\\}')
    let closeLine = -1
    for (let j = openLine + 1; j < lines.length; j++) {
      if (closeRe.test(lines[j])) { closeLine = j; break }
    }
    if (closeLine === -1) continue
    const bodyLen = closeLine - openLine
    if (bodyLen > FUNCTION_LENGTH_BUDGET) {
      P1.push({
        check: 'long-function',
        file: f,
        line: i + 1,
        snippet: `${name}() body=${bodyLen} lines > ${FUNCTION_LENGTH_BUDGET} budget`,
      })
    }
    i = closeLine
  }
}

// ── Check 4: dead exports ──────────────────────────────────────────────

function checkDeadExports() {
  // Build export map: file → exported names
  const exportMap = new Map()
  for (const f of TARGETS) {
    const content = fs.readFileSync(f, 'utf-8')
    const names = new Set()
    // export const X = ... / export function X / export class X / export { X, Y }
    for (const m of content.matchAll(/export\s+(?:const|let|function|class|type|interface|enum)\s+(\w+)/g)) {
      names.add(m[1])
    }
    for (const m of content.matchAll(/export\s*\{([^}]+)\}/g)) {
      for (const part of m[1].split(',')) {
        const n = part.trim().split(/\s+as\s+/).pop()?.trim()
        if (n && /^\w+$/.test(n)) names.add(n)
      }
    }
    exportMap.set(f, names)
  }

  // Build import search corpus(src/ + packages/ 的原始碼)。BL-799:用 git 認得的檔(追蹤 + 未忽略的新檔),不用整棵樹 glob ——
  // glob 會讀到建過的 dist/,自己的產物裡有每一個匯出名,本機建過就少報(同一個 commit:沒建 145 筆、建過 76 筆)。
  const allSrc = execSync('git ls-files -z --cached --others --exclude-standard -- src packages', { encoding: 'utf-8', maxBuffer: 256 * 1024 * 1024 })
    .split('\0').filter((f) => /\.(?:tsx?|mjs|js)$/.test(f) && fs.existsSync(f))
  const corpus = allSrc.map((f) => ({ f, content: fs.readFileSync(f, 'utf-8') }))

  for (const [f, names] of exportMap.entries()) {
    const content = fs.readFileSync(f, 'utf-8')
    for (const name of names) {
      // Skip ubiquitous conventional names
      if (['default'].includes(name)) continue
      // API-surface types:convention-library,不算 dead 即使 consumer 用 inference
      if (/Props$|Options$|Config$|Args$|Context$|Variants$|Value$/.test(name)) continue
      // shadcn compound component pattern + public API type suffix
      if (/(Portal|Overlay|Close|Trigger|Content|Action|Input|Header|Footer|Body|Description|Title|Label|Item|Group|Separator)$/.test(name)) continue
      if (/(View|Direction|Layout|Range|Meta|LayerClass|Types|Mode|Size|Placement|Orientation|State|Status|Kind|Type)$/.test(name)) continue
      // Exemption: `// code-quality-allow: dead-export {rationale}` within 3 lines before the export
      const lines = content.split('\n')
      let exempted = false
      for (let i = 0; i < lines.length; i++) {
        if (/code-quality-allow:\s*dead-export/i.test(realMarkers(lines[i]))) {
          for (let j = i; j < Math.min(lines.length, i + 4); j++) {
            if (new RegExp(`export[^\\n]*\\b${name}\\b`).test(lines[j])) {
              exempted = true
              break
            }
          }
          if (exempted) break
        }
      }
      if (exempted) continue
      // Check if name appears in ANY other file (naive but avoids multi-line import blindspot).
      // FP tolerance:typo-match on string literals rare; accept for audit layer. For strict,
      // enhance with TS AST later.
      const useRe = new RegExp(`\\b${name}\\b`)
      let found = false
      for (const { f: f2, content } of corpus) {
        if (f2 === f) continue
        if (useRe.test(content)) {
          found = true
          break
        }
      }
      if (!found) {
        // May be used only within same file — skip if type
        P1.push({
          check: 'dead-export',
          file: f,
          line: 1,
          snippet: `export \`${name}\` not imported by any other file`,
        })
      }
    }
  }
}

// ── Check 5: circular-dep hint ─────────────────────────────────────────

function checkCircular() {
  // Build import graph (file → imported file paths)
  const graph = new Map()
  for (const f of TARGETS) {
    const content = fs.readFileSync(f, 'utf-8')
    const deps = []
    // `import type` / `export type … from` 編譯後整句消失,不是執行期相依,不算邊
    //(舊寫法把 Field field-context ↔ field-count、Steps steps ↔ step-status-text 兩組純型別互引報成 P0 循環 —— 量具誤報)
    for (const m of content.matchAll(/\b(import|export)(\s+type)?\b[^'";]*?\bfrom\s+['"](\.\.?\/[^'"]+)['"]/g)) {
      if (m[2]) continue
      let resolved = path.resolve(path.dirname(f), m[3])
      // Try common extensions
      for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
        if (fs.existsSync(resolved + ext)) { resolved = resolved + ext; break }
      }
      deps.push(resolved)
    }
    graph.set(path.resolve(f), deps)
  }

  // Find cycles via DFS
  const cycles = new Set()
  function dfs(node, stack) {
    if (stack.includes(node)) {
      const cycleStart = stack.indexOf(node)
      const cycle = stack.slice(cycleStart).concat(node).map((p) => path.relative(process.cwd(), p)).join(' → ')
      cycles.add(cycle)
      return
    }
    const deps = graph.get(node) ?? []
    for (const d of deps) dfs(d, [...stack, node])
  }
  for (const node of graph.keys()) dfs(node, [])

  for (const cycle of cycles) {
    P0.push({ check: 'circular-dep', file: cycle.split(' → ')[0], line: 1, snippet: cycle })
  }
}

// ── Run all checks ─────────────────────────────────────────────────────

for (const f of TARGETS) {
  checkAny(f)
  checkFileSize(f)
  checkLongFunctions(f)
}
checkDeadExports()
checkCircular()
// 全樹掃描時,凍結名單裡掃不到的檔(改名 / 搬走 / 刪掉)也要移除 —— 否則名單只會變長不會縮
if (scope === 'all') {
  for (const key of Object.keys(FILE_SIZE_FROZEN)) {
    if (!seenFrozen.has(key)) P0.push({ check: 'file-size', file: `${DS_ROOT}/components/${key}`, line: 1, snippet: '凍結名單有、樹上沒有(改名 / 搬走 / 刪掉)—— 從 FILE_SIZE_FROZEN 移除' })
  }
}

// ── Report ─────────────────────────────────────────────────────────────

console.log(`\n━━━ Code Quality Audit(scope=${scope},${TARGETS.length} files scanned)━━━\n`)

const groupByCheck = (arr) => {
  const g = new Map()
  for (const r of arr) {
    if (!g.has(r.check)) g.set(r.check, [])
    g.get(r.check).push(r)
  }
  return g
}

if (P0.length === 0 && P1.length === 0) {
  console.log('✅ 0 findings\n')
  process.exit(0)
}

console.log(`🔴 P0: ${P0.length}`)
for (const [check, items] of groupByCheck(P0)) {
  console.log(`\n  [${check}] ${items.length}`)
  for (const r of items.slice(0, 10)) {
    console.log(`    ${r.file}:${r.line}  ${r.snippet}`)
  }
  if (items.length > 10) console.log(`    ... +${items.length - 10} more`)
}

console.log(`\n🟡 P1: ${P1.length}`)
for (const [check, items] of groupByCheck(P1)) {
  console.log(`\n  [${check}] ${items.length}`)
  for (const r of items.slice(0, 10)) {
    console.log(`    ${r.file}:${r.line}  ${r.snippet}`)
  }
  if (items.length > 10) console.log(`    ... +${items.length - 10} more`)
}

console.log('\n─────────────────')
console.log(`Total: ${P0.length + P1.length}(P0=${P0.length} / P1=${P1.length})`)

if (CHECK && P0.length > 0) {
  console.log('\n❌ P0 violations present — exit 1')
  process.exit(1)
}
process.exit(0)
