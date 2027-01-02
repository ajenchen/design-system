#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「任何量測／閘在拿它的**綠燈**當證據前,必須先證明它**在該紅的時候會紅** —— 把被驗的東西弄壞一次,看它是否指名該處,再還原。」
 * @gate-contract
 *   保證: 進 required CI 的每一支閘,都明確宣告了它保證什麼、以及紅綠兩側的對照組怎麼做
 *   紅: 把任一支閘的 @gate-contract 宣告刪掉(或只留紅那一側)→ 本閘必須指名該檔並紅;閘藏在幾層 npm script 底下都算
 *   綠: 宣告齊全時必須綠;selftest 以合成腳本雙向驗(齊全→放行、缺任一鍵→抓出來),不靠關鍵字猜
 *
 * 另保證一件(BL-821):瀏覽器檢查等畫面時不睡固定毫秒。固定毫秒是「畫面已經停下來」的代理,機器忙時會提早量,
 *   沒壞也紅(或沒開到就當成沒有)。要等畫面用 scripts/lib/launch-browser.mjs 的 openStory / untilSettled,或等元素本身。
 *   紅: 在任一支瀏覽器檢查加一行沒寫理由的 `await page.waitForTimeout(300)` → 指名該檔該行並紅。
 *   綠: 真的需要固定時間的(輸入節奏、被驗的時間窗、輪詢間隔、重現舊寫法的對照組)在同一行或上一行寫「固定等待:<理由>」就放行。
 *
 * 再保證一件(BL-1021):--selftest 要改壞的那一段原始碼現在還在,而且只有一處。改了元件、沒跟著改檢查的弄壞對照,
 *   要等瀏覽器開起來才會紅(SELFTEST-STALE),而且一次只報一個:run 52985367616 一輪有 13 格紅在這件事。這裡不開瀏覽器、約 2 秒一次列完。
 *   紅: 把 data-table.tsx 裡任一支檢查要改的那一段改掉 → 指名哪一支檢查的哪一行、哪一個檔找不到。
 *   綠: 每一段都剛好一處;讀不懂的寫法只列數字(照舊由那支檢查自己量),故意對不上的要寫「刻意對不上:<理由>」。判法住 scripts/lib/mutant-anchors.mjs。
 *
 * 另保證一件(BL-1551,在 --selftest):要看的夾不見了,檢查不得說沒有問題。抄一份沒有元件與樣式夾的樹,逐支跑本夾裡列 DS 原始碼的檢查。
 *   哪些要跑從原始碼自動列,新加的不用登記。元件都在的對照樹上本來就紅的(沒有 git 歷史、沒有建置),列成沒量到、不算通過。
 *   紅: 有一支照樣綠、紅了卻沒寫明少哪個夾、或 GREEN_IS_RIGHT 的例外過期 → 指名。
 *
 * ── 為什麼有這支 ──
 *
 * 2026-09-20 盤點:進 required CI 的閘裡,**只有個位數有雙向對照組**,其餘不是只有「壞了會紅」
 * 就是兩邊都沒有。**「沒壞要綠」那一半在整個閘體系裡幾乎不存在。**
 * (確切數字不在註解硬寫 —— 本閘每次跑都會印出當下的「已宣告 / 尚未宣告」,baseline 檔才是 SSOT。
 *  這一條就是本輪 prune 抓到的:我原本寫「44 支」,修好列舉漏掉 `node scripts/…` 那條之後
 *  實際是 83 支,註解當場就過期了。)
 *
 * 那一半正是同一天三次誤報的所在:DataTable 的 branch-vs-main 比值閘在**零執行期改動**的
 * commit 上連紅三次(幀距單趟最大:同一份建置量到 215 與 311,散布 ±45%;長工合計:main
 * 自己 849–1552,1.83×),而門檻是 1.25×。**噪音比門檻寬時,紅燈和綠燈都不帶資訊。**
 * 既有的 M32「儀器要先有對照組」只寫了「弄壞它會紅嗎」,從來沒要求過反面。
 *
 * 更根本的是:今天所有問題是同一個形狀 —— **用一個「當時剛好成立的觀察值」代替它真正要
 * 保證的事,然後再也沒人問這個觀察值還代表不代表那件事**(同意閘用 commit SHA 代替「user 同意
 * 這份工作」;必過 check 用名字代替「consumer 驗證過」;出處判定用 job 名代替「誰產生了它」)。
 * 逼每支閘**用人話寫下它保證什麼**,就是逼作者當場發現自己用的是代理。
 *
 * ── 為什麼是棘輪而不是一次全要求 ──
 *
 * 絕大多數不合規,一次要求等於一面紅牆:沒人評估得了落點,最後只會被整支關掉。
 * 所以鎖 baseline:**新增或新接進 CI 的閘必須合規**,既有的逐步補、數字只准往下。
 * 與 `gate-reachability-invariant.mjs` 同一套作法。
 *
 * 用法: node scripts/gates/static/gate-control-group-invariant.mjs [--selftest] [--update-baseline]
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { availableParallelism, tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { gateMetaCommandTargets, scriptPathsByName } from '../../lib/script-placement.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { NothingToCheckError, sourceFiles } from '../../lib/source-files.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import { readWorkspaceScripts, resolveWorkflowInvocationSurface, workflowRunText } from '../../lib/workflow-invocation-surface.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const BASELINE = join(ROOT, 'scripts/data/gate-control-group-baseline.json')
const SELF = 'scripts/gates/static/gate-control-group-invariant.mjs'

/** 宣告格式:三個鍵都必須有、且不是敷衍的空話。 */
const REQUIRED_KEYS = Object.freeze(['保證', '紅', '綠'])
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「宣告裡最短的一條 14 字,門檻 12 字」
const MIN_LEN = 12

/**
 * @gate-contract 宣告**所在的那一段註解**:`/* … *\/` 讀到註解結束;`// …` 讀到連續的 `//` 行結束。
 *
 * 2026-11-11 前是「從 @gate-contract 起讀 2000 個字」—— 固定字數是「宣告範圍」的代理(M37),而且是截斷(M10「掃描不得截斷」)。
 * f40a2db1 在 data-table-multi-sort-invariant.mjs 的「保證」「紅」各補了一段(選單只列另一個方向),「綠:」被推到第 2077 字,
 * 宣告一字沒少,本閘卻報「宣告缺少:綠」。宣告越寫越完整反而被判成沒寫,這是量具壞了,不是宣告壞了。
 * 改讀到註解結束之後,全部 required CI 閘只有這一支判定改變(其餘 174 支與舊解析逐支相同,2026-11-11 實測)。
 */
export function contractBlock(source) {
  const start = source.indexOf('@gate-contract')
  if (start < 0) return null
  const lineStart = source.lastIndexOf('\n', start) + 1
  if (/^\s*\/\/\s*$/.test(source.slice(lineStart, start))) {
    const lines = []
    for (const l of source.slice(lineStart).split('\n')) { if (!/^\s*\/\//.test(l)) break; lines.push(l) }
    return lines.join('\n')
  }
  const end = source.indexOf('*/', start)
  return source.slice(lineStart, end < 0 ? source.length : end)
}

/**
 * 從腳本原始碼取出 @gate-contract 宣告。
 * 刻意只認**明確宣告**,不從行文關鍵字猜 —— 用關鍵字猜就又是一個代理,正是本閘要消滅的東西。
 * 所以鍵必須**是一行的開頭**(`* 綠:` / `// 綠:`),句子中間剛好出現「紅:」不算。
 */
export function readGateContract(source) {
  const block = contractBlock(source)
  if (block == null) return { ok: false, reason: '沒有 @gate-contract 宣告' }
  const missing = []
  const thin = []
  for (const key of REQUIRED_KEYS) {
    const m = block.match(new RegExp(`^[ \\t]*(?:\\*|//)[ \\t]*${key}\\s*[:：]\\s*(.+)`, 'm'))
    if (!m) { missing.push(key); continue }
    if (m[1].trim().length < MIN_LEN) thin.push(key)
  }
  if (missing.length) return { ok: false, reason: `宣告缺少:${missing.join('、')}` }
  if (thin.length) return { ok: false, reason: `宣告過短(像敷衍):${thin.join('、')}` }
  return { ok: true }
}

/** ci.yml 經任意層 npm script 跑到的 scripts/gates/** 檔。只展開一層時漏看 15 支閘,其中 9 支沒宣告(2026-12-23)。測試檔不在這一條,仍只看下面 (a)(b) 直接點名的。 */
export function gatesBehindNpmScripts({ ci, packageScripts, workspaceScripts = {}, pathsByName }) {
  const surface = resolveWorkflowInvocationSurface({ packageScripts, workspaceScripts, extraSurfaces: [workflowRunText(ci)] })
  return [...surface.scripts].map((file) => pathsByName.get(file)).filter((path) => path?.startsWith('scripts/gates/')).sort()
}

/** required CI 實際呼叫到的閘 → 腳本路徑。沿用「誰呼叫它」而不是「檔名像閘」。 */
function gatesInRequiredCi() {
  const ci = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8')
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts || {}
  const out = new Map(gatesBehindNpmScripts({ ci, packageScripts: pkg, workspaceScripts: readWorkspaceScripts(ROOT), pathsByName: scriptPathsByName(ROOT) }).map((path) => [path, 'ci.yml 經 npm script']))
  // (a) 經 npm script 呼叫
  for (const name of new Set([...ci.matchAll(/npm run (test:[a-z0-9-]+)/g)].map((m) => m[1]))) {
    for (const m of `${pkg[name] || ''}`.matchAll(/scripts\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9._-]+\.mjs/g)) {
      if (existsSync(join(ROOT, m[0]))) out.set(m[0], name)
    }
  }
  // (b) **在 ci.yml 裡直接 `node scripts/xxx.mjs` 呼叫**。
  // 漏掉這條的話會放過主角:今天三次誤報的 data-table-fast-scroll.mjs 就是這樣被呼叫的,
  // 只認 npm script 等於量具自己有盲點 —— 而那正是本閘要消滅的東西。
  for (const m of ci.matchAll(/node (scripts\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9._-]+\.mjs)/g)) {
    if (existsSync(join(ROOT, m[1]))) out.set(m[1], 'ci.yml 直接呼叫')
  }
  // (c) 經共用跑法點名的(`node scripts/lib/gate-selftest-meta.mjs <閘>`):上一條只看得到共用跑法那一支,被點名的閘也要有自己的宣告
  for (const gate of gateMetaCommandTargets(ci)) if (existsSync(join(ROOT, gate))) out.set(gate, 'ci.yml 經共用跑法呼叫')
  return out
}

/** 掃哪些檔:會開瀏覽器的檢查、量測工具、共用函式庫與它們的測試(讀 git 追蹤的清單,不含衍生的複本)。產品影片技能的算圖腳本不是檢查,不掃。 */
const WAIT_SCOPE = Object.freeze(['scripts/gates/browser', 'scripts/tools', 'scripts/lib', 'scripts/tests', 'packages/storybook-config/ui-flow-tools'])
/** 測試與共用函式庫裡的 `sleep` / `setTimeout` 多半是假伺服器延遲、重試間隔,不是等畫面 → 這兩區只認 `waitForTimeout(…)`。 */
const PAGE_WAIT_ONLY = /^scripts\/(?:lib|tests)\//
const WAIT_REASON = /固定等待[:\uFF1A]\s*\S{2,}/
/**
 * 一份原始碼裡沒寫理由的固定毫秒等待,回傳行號(1 起算)。認三種寫法:`waitForTimeout(…)`、`await sleep(…)`、
 * `new Promise((r) => setTimeout(r, N))`。不算的:N = 0(讓出一個工作)、`Promise.race([…])` 裡的上限、整行註解。
 */
export function unexplainedWaits(source, { pageWaitOnly = false } = {}) {
  const lines = source.split('\n')
  const masked = maskComments(source).split('\n')
  const out = []
  lines.forEach((line, i) => {
    if (/^\s*(?:\/\/|\*|\/\*)/.test(line)) return
    const code = masked[i]
    const promised = /new Promise\(\(?(\w+)\)?\s*=>.*\bsetTimeout\(\1,\s*([^)]+)\)/.exec(code)
    const sleeps = /\.waitForTimeout\(/.test(code) || (!pageWaitOnly && /await sleep\(/.test(code))
      || (!pageWaitOnly && promised && !/const sleep = /.test(code) && promised[2].trim() !== '0' && !/Promise\.race\(/.test(`${lines[i - 1] ?? ''}${lines[i - 2] ?? ''}${code}`))
    if (sleeps && !WAIT_REASON.test(line) && !(/^\s*\/\//.test(lines[i - 1] ?? '') && WAIT_REASON.test(lines[i - 1]))) out.push(i + 1)
  })
  return out
}

function browserFilesWithWaits() {
  const files = execFileSync('git', ['ls-files', '--', ...WAIT_SCOPE], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => /\.(?:mjs|cjs|js)$/.test(f) && existsSync(join(ROOT, f)))
  return files.map((path) => ({ path, source: readFileSync(join(ROOT, path), 'utf8') })).filter(({ source }) => /launch-browser|playwright|newPage\(|\.waitForTimeout\(/.test(source))
}

function selftestWaits() {
  const cases = [
    ['沒寫理由的 waitForTimeout → 抓出來', 'await page.click(x)\nawait page.waitForTimeout(300)\n', [2]],
    ['只寫一般註解、沒寫「固定等待:」→ 抓出來', 'await page.waitForTimeout(300) // 等動畫\n', [1]],
    ['`await sleep(200)` → 抓出來', '  await sleep(200)\n', [1]],
    ['頁內 `new Promise((r) => setTimeout(r, 150))` → 抓出來', 'await page.evaluate(() => new Promise((r) => setTimeout(r, 150)))\n', [1]],
    ['一行兩個等待、沒寫理由 → 抓出來', 'await a.waitForTimeout(80); await b.click(); await a.waitForTimeout(400)\n', [1]],
    ['換個名字包起來的固定等待(只有 `sleep` 這個名字不用寫)→ 抓出來', 'const settle = (ms = 200) => new Promise((r) => setTimeout(r, ms))\n', [1]],
    ['兩格之後再睡 N 毫秒 → 抓出來', 'const frames = (ms) => new Promise((r) => requestAnimationFrame(() => setTimeout(r, ms)))\n', [1]],
    ['同一行寫了理由 → 放行', 'await page.waitForTimeout(16) // 固定等待:滾輪的輸入節奏\n', []],
    ['全形冒號的理由 → 放行', 'await page.waitForTimeout(16) // 固定等待\uFF1A滾輪的輸入節奏\n', []],
    ['上一行註解寫了理由 → 放行', '// 固定等待:被驗的時間窗\nawait page.waitForTimeout(600)\n', []],
    ['「固定等待:」後面沒有理由 → 抓出來', 'await page.waitForTimeout(16) // 固定等待:\n', [1]],
    ['讓出一個工作(0)、關機上限(Promise.race)、整行註解 → 放行', 'await page.evaluate(() => new Promise((r) => setTimeout(r, 0)))\nawait Promise.race([server.stop(), new Promise((r) => setTimeout(r, 3000))])\n// 舊寫法 page.waitForTimeout(300)\n', []],
    ['`const sleep = …` 這個小工具本身 → 放行(呼叫它的那一行才要寫理由)', 'const sleep = (ms) => new Promise((r) => setTimeout(r, ms))\nawait sleep(9)\n', [2]],
    ['等畫面本身 → 放行', "await untilSettled(page)\nawait page.waitForSelector('[role=menu]')\n", []],
  ]
  let ok = true
  for (const [why, source, expected] of cases) {
    const got = unexplainedWaits(source)
    const pass = JSON.stringify(got) === JSON.stringify(expected)
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} 對照組(固定等待):${why}(實得行 ${JSON.stringify(got)})`)
  }
  return ok
}

const DS_SRC = 'packages/design-system/src'

// ── 弄壞對照要改的那一段還在不在(靜態;不開瀏覽器) ──
//
// 檢查的 --selftest 把 DS 原始碼的某一段換成壞的寫法,用 scripts/lib/ds-source-harness.mjs 的 replaceOnce 找那一段;原始碼改了、找不到
// (或找到兩處)就丟 SELFTEST-STALE。那要等瀏覽器開起來、輪到那一個突變才知道,而且一次只報一個:2026-12-31 一輪雲端檢查裡
// 13 格因此變紅(run 52985367616),改一次表格原始碼就要多等一輪。這裡直接讀檢查的程式,把每一段拿去比對現在的原始碼,一次列完。
//
// 只判看得懂的:片段是寫死的正規式(或同檔 const 指到的)、改的檔寫得出來、而且這是那個突變的第一次替換(之後幾次改的是改過的內容,
// 靜態算不出來)。看不懂的列數字,不當成過,照舊由 --selftest 自己量。
// 故意寫一段不存在的(證明對不上會紅的那一格):同一行或上一行註解寫「刻意對不上:<理由>」。
const ON_PURPOSE = /刻意對不上[:\uFF1A]\s*\S{2,}/

/** 一支檢查的程式 → [{ line, pattern: RegExp, file: string }](看得懂的)與 unread(看不懂的次數)。純函式。 */
function anchorsOf(source, ts) {
  const tree = ts.createSourceFile('gate.mjs', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  // 名字 → const 的初值;同一個名字在這支檔裡還有別的宣告(參數、let、另一個 const、解構)就不採:分不清這裡用的是哪一個
  const consts = new Map()
  const collect = (node) => {
    if ((ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isBindingElement(node)) && ts.isIdentifier(node.name)) {
      const own = ts.isVariableDeclaration(node) && node.initializer && node.parent.flags & ts.NodeFlags.Const
      consts.set(node.name.text, own && !consts.has(node.name.text) ? node.initializer : null)
    }
    ts.forEachChild(node, collect)
  }
  collect(tree)
  const resolve = (node) => (node && ts.isIdentifier(node) ? consts.get(node.text) ?? null : node ?? null)
  const text = (node) => { const value = resolve(node); return value && ts.isStringLiteralLike(value) ? value.text : null }
  const regex = (node) => {
    const value = resolve(node)
    if (!value || !ts.isRegularExpressionLiteral(value)) return null
    const [, body, flags] = /^\/([\s\S]*)\/([a-z]*)$/.exec(value.text)
    try { return new RegExp(body, `${flags.replace('g', '')}g`) } catch { return null }
  }
  /** 這個函式拿到的是檔案原文:突變物件(有 file)的屬性,或 mutantFor 的引數 */
  const takesOriginal = (fn) => (ts.isPropertyAssignment(fn.parent) && fn.parent.parent.properties.some((property) => property.name?.getText(tree) === 'file'))
    || (ts.isCallExpression(fn.parent) && fn.parent.expression.getText(tree) === 'mutantFor')
  /** 第一次替換 = 拿到的就是檔案原文:那個函式的參數名,而且函式裡沒有改過它(=、+=、&&=、解構、++ 都算) */
  const readsOriginal = (node) => {
    if (!ts.isIdentifier(node)) return false
    const names = (target) => (ts.isIdentifier(target) ? target.text === node.text : Boolean(ts.forEachChild(target, (child) => names(child) || undefined)))
    for (let up = node.parent; up; up = up.parent) {
      if (!ts.isFunctionLike(up) || !up.parameters.some((param) => names(param.name))) continue
      if (!up.parameters.some((param) => ts.isIdentifier(param.name) && param.name.text === node.text) || !takesOriginal(up)) return false
      let changed = false
      const look = (child) => {
        if (ts.isBinaryExpression(child) && child.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && child.operatorToken.kind <= ts.SyntaxKind.LastAssignment && names(child.left)) changed = true
        else if ((ts.isPrefixUnaryExpression(child) || ts.isPostfixUnaryExpression(child)) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(child.operator) && names(child.operand)) changed = true
        ts.forEachChild(child, look)
      }
      look(up.body)
      return !changed
    }
    return false
  }
  const targetOf = (node) => {
    for (let up = node.parent; up; up = up.parent) {
      if (ts.isCallExpression(up) && up.expression.getText(tree) === 'mutantFor') return text(up.arguments[1])
      if (!ts.isObjectLiteralExpression(up)) continue
      const file = up.properties.find((property) => ts.isPropertyAssignment(property) && property.name.getText(tree) === 'file')
      if (file) return text(file.initializer)
    }
    return null
  }
  const lines = source.split('\n')
  const onPurpose = (line) => ON_PURPOSE.test(lines[line - 1] ?? '') || (/^\s*\/\//.test(lines[line - 2] ?? '') && ON_PURPOSE.test(lines[line - 2]))
  const anchors = []
  let unread = 0
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'replaceOnce') {
      const pattern = regex(node.arguments[1])
      const file = pattern && readsOriginal(node.arguments[0]) ? targetOf(node) : null
      const line = tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1
      if (!file) unread += 1
      else if (!onPurpose(line)) anchors.push({ line, pattern, file })
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return { anchors, unread }
}

/** 每一支檢查的片段比對現在的 DS 原始碼。gates = 相對 root 的路徑;readGate 給對照組塞一支假的檢查。 @returns {{ problems: string[], checked: number, unread: number }} */
function staleAnchors(root, gates, readGate = (gate) => readFileSync(join(root, gate), 'utf8')) {
  const ts = createRequire(import.meta.url)('typescript')
  const sources = new Map()
  const read = (file) => {
    if (!sources.has(file)) { const path = join(root, DS_SRC, file); sources.set(file, existsSync(path) ? readFileSync(path, 'utf8') : null) }
    return sources.get(file)
  }
  const problems = []
  let checked = 0
  let unread = 0
  for (const gate of gates) {
    const source = readGate(gate)
    if (!source.includes('replaceOnce') || !/ds-source-harness\.mjs/.test(source)) continue
    const found = anchorsOf(source, ts)
    unread += found.unread
    for (const { line, pattern, file } of found.anchors) {
      checked += 1
      const target = read(file)
      const hits = target === null ? null : target.match(pattern)?.length ?? 0
      if (hits !== 1) problems.push(`${gate}:${line} 要改的那一段在 ${DS_SRC}/${file} ${hits === null ? '讀不到(檔案不在)' : `有 ${hits} 處(應為 1)`}:${pattern.source.slice(0, 160)}`)
    }
  }
  return { problems, checked, unread }
}

function selftestAnchors() {
  const wrap = (body) => `import { mutantFor, replaceOnce } from '../../lib/ds-source-harness.mjs'\n${body}\n`
  const button = 'components/Button/button.tsx'
  // 真的檔名、真的原始碼:Button 一定有的一段,和一定沒有的一段
  const cases = [
    ['要改的那一段在 → 放行', `const MUTANTS = [{ id: 'a', file: '${button}', apply: (src) => replaceOnce(src, /export const buttonVariants|const buttonVariants/, '') }]`, { checked: 1, red: 0 }],
    ['那一段已經不在 → 指名哪一行、哪個檔', `const MUTANTS = [{ id: 'a', file: '${button}', apply: (src) => replaceOnce(src, /這一段原始碼已經改掉了/, '') }]`, { checked: 1, red: 1 }],
    ['那一段有好幾處 → 抓出來', `const MUTANTS = [{ id: 'a', file: '${button}', apply: (src) => replaceOnce(src, /className/, '') }]`, { checked: 1, red: 1 }],
    ['片段與檔名寫成同檔的常數 → 照樣判', `const FILE = '${button}'\nconst GONE = /這一段原始碼已經改掉了/\nconst MUTANTS = [{ file: FILE, apply: (src) => replaceOnce(src, GONE, '') }]`, { checked: 1, red: 1 }],
    ['檔案不在了 → 抓出來', "const M = [{ file: 'components/Gone/gone.tsx', apply: (src) => replaceOnce(src, /x/, '') }]", { checked: 1, red: 1 }],
    ['mutantFor 給的檔 → 照樣判', `mutantFor(ROOT, '${button}', (src) => replaceOnce(src, /這一段原始碼已經改掉了/, ''))`, { checked: 1, red: 1 }],
    ['第二次替換(改的是改過的內容)→ 不判,列進看不懂的', `const M = [{ file: '${button}', apply: (src) => { let out = replaceOnce(src, /export const buttonVariants|const buttonVariants/, 'NEW'); out = replaceOnce(out, /NEW/, ''); return out } }]`, { checked: 1, red: 0, unread: 1 }],
    ...[
      ['參數先用 += 改過', `apply: (src) => { src += 'NEW'; return replaceOnce(src, /NEW$/, '') }`],
      ['參數先用解構改過', `apply: (src) => { ([src] = ['NEW']); return replaceOnce(src, /NEW/, '') }`],
      ['裡面那一層函式的參數也叫 src', `apply: (src) => ((src) => replaceOnce(src, /NEW/, ''))(\`\${src}NEW\`)`],
      ['片段是參數,外面剛好有同名的常數', `apply: (src) => ((GONE) => replaceOnce(src, GONE, ''))(/buttonVariants = /)`],
    ].map(([why, body]) => [`${why} → 看不懂,不誤擋`, `const GONE = /這一段原始碼已經改掉了/\nconst M = [{ file: '${button}', ${body} }]`, { checked: 0, red: 0, unread: 1 }]),
    ['寫明刻意對不上 → 放行', `const M = [{ file: '${button}', apply: (src) => replaceOnce(src, /這一段原始碼已經改掉了/, '') }] // 刻意對不上:證明會紅`, { checked: 0, red: 0 }],
    ['「刻意對不上:」後面沒有理由 → 抓出來', `const M = [{ file: '${button}', apply: (src) => replaceOnce(src, /這一段原始碼已經改掉了/, '') }] // 刻意對不上:`, { checked: 1, red: 1 }],
  ]
  let ok = true
  for (const [why, body, expected] of cases) {
    const { checked, problems, unread } = staleAnchors(ROOT, ['對照.mjs'], () => wrap(body))
    const pass = checked === expected.checked && problems.length === expected.red && (expected.unread === undefined || unread === expected.unread)
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} 對照組(弄壞對照的片段):${why}(判 ${checked} 段、紅 ${problems.length}、看不懂 ${unread})`)
  }
  return ok
}

// ── 要看的夾不見了,檢查不得說沒有問題(BL-1551)──
const GATES = 'scripts/gates/static'
/** 整個原始碼夾,或元件 / 樣式夾;只讀 tokens 某一檔的不算 */
const LISTS_UNITS = new RegExp(`${DS_SRC}(?:['"\`]|/(?:\\*|\\{|components|patterns))`)

/** 元件與樣式夾不見時,綠是對的:它要看的不在那兩個夾。例外要寫它看的是什麼。 */
const GREEN_IS_RIGHT = new Map([
  ['token-allowlist-invariant.mjs', '只看 tokens 底下的 css 與登記檔'],
  ['ds-range-latest-root.mjs', '--check 只比 package.json 與兩份鎖檔;原始碼是給瀏覽器那一趟整包複製用的'],
])

/** 列 DS 原始碼的檢查:程式(不算註解)裡寫到那個夾,而且自己列檔。本檔是量別人的那一支,不算:夾不見時上面「弄壞對照」那一段會逐檔指名讀不到。 */
function gatesListingDsSource() {
  return readdirSync(join(ROOT, GATES)).filter((name) => name.endsWith('.mjs') && `${GATES}/${name}` !== SELF).filter((name) => {
    const code = maskComments(readFileSync(join(ROOT, GATES, name), 'utf8'))
    return LISTS_UNITS.test(code) && /\b(?:readdirSync|globSync|sourceFiles|shippedFiles)\(|'ls-files'/.test(code)
  })
}

/** 共用列檔函式(scripts/lib/source-files.mjs)自己:每個夾都要有檔、少哪個寫明;點夾、連結、dist 預設都看。只寫暫存夾。 */
function selftestSourceFiles() {
  const scratch = mkdtempSync(join(tmpdir(), 'source-files-'))
  assert.ok(scratch)
  try {
    const put = (path) => { mkdirSync(dirname(join(scratch, path)), { recursive: true }); writeFileSync(join(scratch, path), '') }
    for (const path of ['a/components/x.tsx', 'a/lib/y.tsx', 'a/node_modules/z.tsx', 'b/n.md', 'd/.hooks/x.sh', 'd/dist/y.sh', 'e/z.sh']) put(path)
    const list = (...args) => sourceFiles(args[0], args[1], { root: scratch, ...args[2] })
    const missing = (name, run) => assert.throws(run, (error) => error instanceof NothingToCheckError && error.message.includes(name), name)
    assert.deepEqual(list('a', /\.tsx$/), ['a/components/x.tsx', 'a/lib/y.tsx'], '排序過、不進 node_modules')
    assert.deepEqual(list('a', /\.tsx$/, { skip: ['lib'] }), ['a/components/x.tsx'])
    assert.deepEqual(list('a/**/*.tsx'), ['a/components/x.tsx', 'a/lib/y.tsx'], 'glob 同一套規則')
    missing('b', () => list(['a/**/*.tsx', 'b/**/*.tsx']))
    symlinkSync(join(scratch, 'e'), join(scratch, 'd/linked'))
    assert.deepEqual(list('d', /\.sh$/), ['d/.hooks/x.sh', 'd/dist/y.sh', 'd/linked/z.sh'], '點夾、dist、連結預設都看')
    assert.deepEqual(list('d', /\.sh$/, { skip: ['.*', 'dist'] }), ['d/linked/z.sh'], '要略過的自己寫')
    symlinkSync(join(scratch, 'gone'), join(scratch, 'd/aa-broken'))
    assert.throws(() => list('d', /\.sh$/), (error) => error.message.includes('d/aa-broken'), '斷掉的連結:指名,不只看一半')
    missing('c', () => list(['a', 'c'], /\.tsx$/))
    missing('b', () => list(['a', 'b'], /\.tsx$/))
    missing('a/patterns', () => list('a', /\.tsx$/, { inside: ['components', 'patterns'] }))
    console.log('✓ 對照組(列檔函式):少了夾會指名、沒寫 skip 的都看')
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

// 住這裡、不做成 test-*.mjs:測試檔的登記表(infra/governance/lib/harness-source-inventory.mjs)只收寫死的腳本名,這裡要跑的名單是從 scripts/gates/static/ 自動列的。
// 所以沒有測試執行器給的獨立家目錄與時限:只在暫存複本裡跑、不經 shell,每支自己有時限。
async function selftestMissingSubjects() {
  // 從 git hook 裡跑時帶著的 GIT_DIR 會讓下面的 git add 改到真的暫存區
  for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name]
  const scratch = mkdtempSync(join(tmpdir(), 'missing-subjects-'))
  try {
    // ── 每一支檢查:在少了元件的樹上跑;元件都在的對照樹本來就紅的(缺 git 歷史、缺建置…),它的紅不算證明 ──
    const gone = new RegExp(`^${DS_SRC}/(?:components|patterns)/`)
    const tracked = splitNulPaths(execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }))
      .filter((path) => statSync(join(ROOT, path), { throwIfNoEntry: false })?.isFile() && !/\.(?:png|jpe?g|gif|mp4|woff2?)$/.test(path))
    const makeTree = (name, keep) => {
      for (const path of tracked) if (keep(path)) cpSync(join(ROOT, path), join(scratch, name, path))
      symlinkSync(join(ROOT, 'node_modules'), join(scratch, name, 'node_modules'))
      // 有些檢查用 git 列檔:複本也要是一個 repo
      for (const args of [['init', '-q'], ['add', '-A']]) execFileSync('git', args, { cwd: join(scratch, name), stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 64 * 1024 * 1024 })
      return join(scratch, name)
    }
    const gates = gatesListingDsSource()
    const run = (cwd, name) => new Promise((done) => {
      const child = spawn(process.execPath, ['--', join(GATES, name), '--check'], { cwd, timeout: 30_000 })
      let out = ''
      child.stdout.on('data', (chunk) => { out += chunk })
      child.stderr.on('data', (chunk) => { out += chunk })
      child.on('close', (code) => done({ code, out, last: out.trim().split('\n').at(-1).slice(0, 120) }))
    })
    const full = makeTree('full', () => true)
    const empty = makeTree('empty', (path) => !gone.test(path))
    const problems = [...GREEN_IS_RIGHT.keys()].filter((name) => !gates.includes(name)).map((name) => `${name}:例外過期(已經不列 DS 原始碼)`)
    const unproven = []
    const queue = [...gates]
    const worker = async () => {
      for (let name = queue.shift(); name; name = queue.shift()) {
        const { code, out, last } = await run(empty, name)
        const named = /沒有東西可檢查|ENOENT: .*packages\/design-system\/src/.test(out)
        const shared = /\b(?:sourceFiles|requireSubjects|shippedFiles)\(/.test(readFileSync(join(ROOT, GATES, name), 'utf8'))
        if (GREEN_IS_RIGHT.has(name)) { if (code !== 0) problems.push(`${name}:例外過期(已經會紅)`) }
        else if (code === 0) problems.push(`${name}:元件與樣式夾整個不見,照樣綠 —— ${last}`)
        else if (!named && (code === null || (await run(full, name)).code !== 0)) // code 是 null = 超過時限被停掉,沒量到
          unproven.push(`${name.replace('.mjs', '')}${code === null ? '(超過時限)' : ''}`)
        else if (shared && !named) problems.push(`${name}:紅了,但沒寫明少了哪一個夾 —— ${last}`)
      }
    }
    await Promise.all(Array.from({ length: availableParallelism() }, worker))
    const proven = gates.length - GREEN_IS_RIGHT.size - unproven.length
    if (gates.length < 30 || proven < 30) problems.push(`只認出 ${gates.length} 支、真的量到 ${proven} 支 —— 認法或對照樹壞了`)
    console.log(`${problems.length ? '✗' : '✓'} 對照組(要看的夾不見):${proven} 支列 DS 原始碼的檢查,元件夾拿掉後都會紅(例外 ${GREEN_IS_RIGHT.size} 支)${problems.sort().map((p) => `\n  - ${p}`).join('')}`)
    if (unproven.length) console.log(`· 沒量到 ${unproven.length} 支(在抄出來的樹上,元件都在也紅,或超過時限):${unproven.sort().join('、')}`)
    return problems.length === 0
  } finally { rmSync(scratch, { recursive: true, force: true }) }
}

function selftest() {
  const compliant = `/**\n * @gate-contract\n *   保證: 這裡寫一句夠長的人話說明它保證什麼東西\n *   紅: 把被保證的東西弄壞一次,它必須指名該處並紅\n *   綠: 沒弄壞時必須綠,而且重複跑不會抽籤\n */`
  const cases = [
    ['宣告齊全 → 放行', compliant, true],
    ['完全沒有宣告 → 抓出來', '// 一支普通的閘,沒有任何宣告\n', false],
    ['只有「紅」那一半 → 抓出來(今天三次誤報就在缺的那半)',
      `/**\n * @gate-contract\n *   保證: 這裡寫一句夠長的人話說明它保證什麼東西\n *   紅: 把被保證的東西弄壞一次,它必須指名該處並紅\n */`, false],
    ['缺「保證」→ 抓出來(不寫保證什麼,就不會發現自己用的是代理)',
      `/**\n * @gate-contract\n *   紅: 把被保證的東西弄壞一次,它必須指名該處並紅\n *   綠: 沒弄壞時必須綠,而且重複跑不會抽籤\n */`, false],
    ['宣告在但敷衍(過短)→ 抓出來', `/**\n * @gate-contract\n *   保證: 有\n *   紅: 會紅\n *   綠: 會綠\n */`, false],
    // 2026-11-11 f40a2db1 的形狀:宣告齊全,只是「保證」「紅」寫得長,「綠:」落在第 2000 字之後 —— 舊解析(固定讀 2000 字)判成缺「綠」
    ['宣告齊全但很長(「綠:」在第 2000 字之後)→ 放行',
      `/**\n * @gate-contract\n *   保證: 這裡寫一句夠長的人話說明它保證什麼東西\n${' *        續寫保證的細節,一行一行把每一組量測寫清楚。\n'.repeat(60)} *   紅: 把被保證的東西弄壞一次,它必須指名該處並紅\n *   綠: 沒弄壞時必須綠,而且重複跑不會抽籤\n */`, true],
    ['「綠:」只出現在宣告那段註解結束之後 → 抓出來(讀到註解結束為止,不往下撿)',
      `/**\n * @gate-contract\n *   保證: 這裡寫一句夠長的人話說明它保證什麼東西\n *   紅: 把被保證的東西弄壞一次,它必須指名該處並紅\n */\n/* 另一段:\n *   綠: 沒弄壞時必須綠,而且重複跑不會抽籤\n */`, false],
    ['「綠:」只出現在句子中間、不是一行的開頭 → 抓出來(只認明確宣告)',
      `/**\n * @gate-contract\n *   保證: 這裡寫一句夠長的人話說明它保證什麼東西,另外順帶一提 綠: 沒弄壞時必須綠,而且重複跑不會抽籤\n *   紅: 把被保證的東西弄壞一次,它必須指名該處並紅\n */`, false],
    ['`//` 行註解寫的宣告齊全 → 放行',
      `// @gate-contract\n//   保證: 這裡寫一句夠長的人話說明它保證什麼東西\n//   紅: 把被保證的東西弄壞一次,它必須指名該處並紅\n//   綠: 沒弄壞時必須綠,而且重複跑不會抽籤\nconst x = 1\n`, true],
  ]
  let ok = true
  for (const [why, source, expectPass] of cases) {
    const got = readGateContract(source).ok
    const pass = got === expectPass
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} 對照組:${why}(預期${expectPass ? '放行' : '抓出來'},實得${got ? '放行' : '抓出來'})`)
  }
  const found = gatesBehindNpmScripts({
    ci: 'on: pull_request\njobs:\n  a:\n    steps:\n      # npm run check:noted\n      - run: npm run check:outer\n',
    packageScripts: { 'check:outer': 'npm run check:inner && node scripts/tests/test-near.mjs', 'check:inner': 'node scripts/gates/static/deep.mjs', 'check:noted': 'node scripts/gates/static/noted.mjs' },
    pathsByName: new Map([['deep.mjs', 'scripts/gates/static/deep.mjs'], ['noted.mjs', 'scripts/gates/static/noted.mjs'], ['test-near.mjs', 'scripts/tests/test-near.mjs']]),
  })
  const nested = JSON.stringify(found) === JSON.stringify(['scripts/gates/static/deep.mjs'])
  console.log(`${nested ? '✓' : '✗'} 對照組:藏在兩層 check: 指令底下的閘 → 算進來;只在 workflow 註解裡的閘、測試檔 → 不算(實得 ${JSON.stringify(found)})`)
  return ok && nested
}

async function main() {
  const gates = gatesInRequiredCi()
  const missing = []
  for (const [path, npmScript] of gates) {
    if (path === SELF) continue
    const verdict = readGateContract(readFileSync(join(ROOT, path), 'utf8'))
    if (!verdict.ok) missing.push({ path, npmScript, reason: verdict.reason })
  }

  if (process.argv.includes('--update-baseline')) {
    writeFileSync(BASELINE, `${JSON.stringify({
      note: '進 required CI 但尚未宣告 @gate-contract 的閘。棘輪:新增的立刻紅,既有的逐步補,數字只准往下。',
      generatedBy: SELF,
      gates: missing.map((m) => m.path).sort(),
    }, null, 2)}\n`)
    console.log(`已記錄 baseline:${missing.length} 支尚未宣告`)
    return
  }

  if (process.argv.includes('--selftest')) { selftestSourceFiles(); const contracts = selftest(); const waits = selftestWaits(); const anchors = selftestAnchors(); const subjects = await selftestMissingSubjects(); process.exitCode = contracts && waits && anchors && subjects ? 0 : 1; return }

  const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')).gates || [] : []
  const known = new Set(baseline)
  const added = missing.filter((m) => !known.has(m.path))
  const fixed = baseline.filter((p) => !missing.some((m) => m.path === p))

  console.log(`required CI 呼叫到 ${gates.size} 支閘;已宣告 @gate-contract:${gates.size - missing.length} 支`)
  console.log(`尚未宣告:${missing.length} 支(baseline ${baseline.length})`)
  if (fixed.length) console.log(`✓ 這次補上了 ${fixed.length} 支:${fixed.join(', ')}(記得跑 --update-baseline 收緊棘輪)`)

  if (added.length) {
    console.error(`\n✗ ${added.length} 支新的閘沒有 @gate-contract 宣告:\n`)
    for (const m of added) console.error(`  ${m.path}(${m.npmScript}）—— ${m.reason}`)
    console.error('\n每支進 required CI 的閘都要寫清楚三件事,缺一不可:')
    console.error('  保證: 它到底保證什麼(人話一句;寫不出來,通常代表你用的是代理而不是那件事本身)')
    console.error('  紅:   把那件事弄壞一次,它必須指名該處並紅')
    console.error('  綠:   沒弄壞時必須綠 —— 而且要說明怎麼確認不是抽籤(重複跑 / 用聚合量而非尾端統計)')
    process.exitCode = 1; return
  }

  const scanned = browserFilesWithWaits()
  const waits = scanned.flatMap(({ path, source }) => unexplainedWaits(source, { pageWaitOnly: PAGE_WAIT_ONLY.test(path) }).map((line) => `${path}:${line}  ${source.split('\n')[line - 1].trim().slice(0, 150)}`))
  console.log(`會開瀏覽器的檔 ${scanned.length} 支;沒寫理由的固定毫秒等待 ${waits.length} 處`)
  if (scanned.length < 50) { console.error('✗ INSTRUMENT-FAIL:掃到的瀏覽器檔少得不合理,檔案清單沒讀到'); process.exitCode = 1; return }
  if (waits.length) {
    console.error(`\n✗ ${waits.length} 處固定毫秒等待沒寫理由:\n${waits.map((w) => `  ${w}`).join('\n')}`)
    console.error('\n改法:等畫面用 launch-browser.mjs 的 untilSettled(page)(或 openStory / 等元素);真的需要固定時間的,同一行寫「固定等待:<理由>」。')
    process.exitCode = 1; return
  }

  const programs = execFileSync('git', ['ls-files', '--', 'scripts'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => f.endsWith('.mjs') && f !== SELF && existsSync(join(ROOT, f)))
  const stale = staleAnchors(ROOT, programs)
  console.log(`弄壞對照要改的原始碼片段:判了 ${stale.checked} 段、對不上 ${stale.problems.length} 段;另有 ${stale.unread} 段寫法看不懂,由那支檢查自己量`)
  if (stale.checked < 1000) { console.error('✗ INSTRUMENT-FAIL:判到的片段少得不合理,弄壞對照的寫法可能改了'); process.exitCode = 1; return }
  if (stale.problems.length) {
    console.error(`\n✗ ${stale.problems.length} 段對不上現在的元件原始碼:\n${stale.problems.map((p) => `  ${p}`).join('\n')}`)
    console.error('\n改法:元件改了,把那支檢查的弄壞對照改成改現在的寫法(還是要造出同一個錯);不要為了過而刪掉對照。')
    process.exitCode = 1; return
  }

  if (!selftest() || !selftestWaits() || !selftestAnchors()) {
    console.error('\n✗ 對照組沒過 —— 這支量具現在的綠燈不算證據')
    process.exitCode = 1; return
  }
  console.log('✓ 沒有新增未宣告的閘,且對照組雙向都會動')
}

// 被 import 當模組時不得有副作用 —— 判定表要 import readGateContract
if (isDirectRun(import.meta.url)) await main()
