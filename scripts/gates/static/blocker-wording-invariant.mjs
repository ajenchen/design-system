#!/usr/bin/env node
/**
 * blocker-wording-invariant — 出貨檢查的擋人訊息改了字,舊新對照要登記
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**擋人訊息改字要登記舊新對照**」
 *
 *   為什麼: 產品登記內容欠債時,指紋取自檢查印出來的每一行字(scripts/governance-check.mjs contentDebtItems)。說明字一改,登記過的那幾格就
 *           「基準裡已不存在」又「多出新行」,產品升級被擋,而違規其實沒變。governance-check.mjs 的 CONTENT_DEBT_REWORDED_LINES 就是舊新對照。
 *   保證: 跟上一個發布 tag 比,會在產品 CI 重播的 hook(manifest 的 ciReplay)少掉的每一行固定說明字,都有一筆 from;每一筆的 to 是現在真的會印的一行,null(整行拿掉),或一串(拆成幾行)。
 *   紅:   改了字 / 拿掉一行卻沒登記;to 那一行現在印不出來(登記寫錯字)。
 *   綠:   字沒變,或都登記了。數字不算字(指紋把數字換成 #),只改行號不必登記。
 *   儀器失效(exit 2): 找不到上一個發布 tag、讀不到 tag 上的 hook、一行說明字都抽不出來。
 *   只看得到: hook 本體裡固定的字 —— cat 的 heredoc、echo 與單引號 printf 的字串、`X="${X}…"` / `X="  - …"` 這種累加訊息。帶變數的那一行指紋隨內容變,登記不了,只印支數;
 *             內嵌 python / perl 與 lib 裡組出來的訊息不看(靠改的人)。
 *   不看的行: 儀器失效的回報(GOVERNANCE_INTEGRITY、… without diagnostic)—— 那是檢查壞了,不會登記成欠債。
 *   修法: 照印出來的那一行,在 CONTENT_DEBT_REWORDED_LINES 加 { hook, from, to }。
 *
 *   node scripts/gates/static/blocker-wording-invariant.mjs             上一個發布 tag → 工作樹
 *   node scripts/gates/static/blocker-wording-invariant.mjs --selftest  兩面對照(合成字,不讀 repo 的判定)
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { lastReleaseTag } from './public-surface-invariant.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const HOOKS = 'packages/design-system/ds-canonical/fork/hooks'
const MANIFEST = 'packages/design-system/ds-canonical/fork/manifest.json'
const CHECKER = 'scripts/governance-check.mjs'

/** 與 scripts/governance-check.mjs normalizeContentDebtText 同一個正規化(路徑除外:說明字不帶 repo 根) */
export const normalizeWording = (text) => text.replace(/[0-9]+/g, '#').replace(/\s+/g, ' ').trim()
const unescapeShell = (text) => text.replace(/\\(["`$\\])/g, '$1')
const isDynamic = (text) => /(^|[^\\])(\$[\w({]|`)/.test(text)

/** 一支 hook 的原始碼 → { fixed: 固定的說明行(已正規化), dynamic: 帶變數、登記不了的行 } */
export function wordingOf(source) {
  const fixed = new Set(), dynamic = new Set()
  const add = (raw) => {
    if (!raw.trim()) return
    if (isDynamic(raw)) { dynamic.add(normalizeWording(raw)); return }
    const text = normalizeWording(unescapeShell(raw))
    if (text) fixed.add(text)
  }
  const lines = source.split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (/^\s*#/.test(line)) continue
    const heredoc = line.match(/^\s*(?:\{\s*)?cat\b[^|<]*<<(-?)\s*(['"]?)(\w+)\2/)
    if (heredoc) {
      for (i += 1; i < lines.length && lines[i].replace(heredoc[1] ? /^\t+/ : /^$/, '') !== heredoc[3]; i += 1) {
        // 引號界定詞('EOF')裡沒有變數也沒有跳脫
        if (heredoc[2]) { const text = normalizeWording(lines[i]); if (text) fixed.add(text) } else add(lines[i])
      }
      continue
    }
    const echo = line.match(/^\s*echo\s+(["'])(.*)\1\s*(?:>&2)?\s*$/)
    if (echo) { if (echo[1] === "'") { const text = normalizeWording(echo[2]); if (text) fixed.add(text) } else add(echo[2]); continue }
    // 寫在同一行中間的 echo(例 `[ -n "$X" ] && { echo "字" >&2; … }`):要有 >&2 才是印給人看的
    for (const m of line.matchAll(/(?:[;{&|]|\bthen|\bdo|\belse)\s*echo\s+(?:"((?:[^"\\]|\\.)*)"|'([^']*)')\s*>&2/g)) {
      if (m[2] !== undefined) { const text = normalizeWording(m[2]); if (text) fixed.add(text) } else add(m[1])
    }
    // printf '固定字\n…' 變數:%s 那一行帶變數,其餘照固定字看
    const printed = line.match(/^\s*printf\s+'([^']*)'/)
    if (printed && !/"governanceContext"/.test(printed[1])) {
      for (const part of printed[1].split('\\n')) { if (/%[sdq]/.test(part)) dynamic.add(normalizeWording(part)); else { const text = normalizeWording(part.replace(/%%/g, '%')); if (/[^\x00-\x7f]|[A-Za-z]{4}/.test(text)) fixed.add(text) } }
      continue
    }
    const piled = line.match(/^\s*([A-Z][A-Z0-9_]*)="(?:\$\{\1\})?(\s*-\s.*)"\s*(?:;;)?\s*$/)
    if (piled) for (const part of piled[2].split('\\n')) add(part)
  }
  for (const text of fixed) if (/GOVERNANCE_INTEGRITY:|without diagnostic$/.test(text)) fixed.delete(text)
  return { fixed, dynamic }
}

/** 固定字改成「變數 + 同一段字」:代進變數印得出原來那一行就算沒變(例 `DS primitive production …` → `%s production …`);變數以外要有字,整行都是變數的不算 */
const stillPrintable = (text, dynamic) => [...dynamic].some((line) => {
  const parts = line.split(/%[sdq]|\$\{[^}]*\}|\$\w+/)
  return parts.join('').trim().length >= 8 && new RegExp(`^${parts.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(text)
})

/** before / after = Map(hook 檔名 → 原始碼);rows = CONTENT_DEBT_REWORDED_LINES */
export function judgeWording({ before, after, rows }) {
  const problems = []
  let compared = 0, dynamicChanged = 0
  const added = []
  for (const [hook, source] of before) {
    const old = wordingOf(source), now = wordingOf(after.get(hook) ?? '')
    compared += old.fixed.size
    for (const text of old.fixed) {
      if (now.fixed.has(text) || stillPrintable(text, now.dynamic)) continue
      if (!rows.some((row) => row.hook === hook && row.from === text)) problems.push(`${hook}:上一版會印「${text}」,現在不印了,卻沒有登記 from`)
    }
    for (const text of now.fixed) if (!old.fixed.has(text) && !rows.some((row) => row.hook === hook && [row.to].flat().includes(text))) added.push(`${hook}:${text}`)
    dynamicChanged += [...old.dynamic].filter((text) => !now.dynamic.has(text)).length
  }
  for (const row of rows) {
    for (const to of [row.to].flat()) {
      if (to === null) continue
      if (!wordingOf(after.get(row.hook) ?? '').fixed.has(to)) problems.push(`${row.hook}:登記的 to「${to}」現在印不出來,字要跟 hook 一模一樣(數字寫 #)`)
    }
  }
  return { problems, compared, dynamicChanged, added }
}

/** 從檢查器原始碼讀出對照表(檢查器一載入就會跑,不能 import) */
export function readRewordedRows(source) {
  const start = source.indexOf('const CONTENT_DEBT_REWORDED_LINES = [')
  const end = source.indexOf('\n]\n', start)
  if (start < 0 || end < 0) throw new Error(`${CHECKER} 找不到 CONTENT_DEBT_REWORDED_LINES`)
  const rows = []
  const quoted = "'(?:[^'\\\\]|\\\\.)*'"
  const text = source.slice(start, end)
  for (const m of text.matchAll(new RegExp(`hook: (${quoted}),\\s*from: (${quoted}),\\s*to: (${quoted}|null|\\[(?:\\s*${quoted},?)*\\s*\\]),`, 'g'))) {
    const plain = (raw) => raw.slice(1, -1).replace(/\\(.)/g, '$1')
    const to = m[3] === 'null' ? null : m[3][0] === '[' ? [...m[3].matchAll(new RegExp(quoted, 'g'))].map((item) => plain(item[0])) : plain(m[3])
    rows.push({ hook: plain(m[1]), from: plain(m[2]), to })
  }
  if (rows.length !== (text.match(/\bhook:/g) ?? []).length) throw new Error(`${CHECKER} 的對照表有讀不懂的列(每列 hook / from / to,單引號字串)`)
  return rows
}

function selftest() {
  const hook = (lines) => ['#!/bin/bash', '# 註解裡的字不算', ...lines].join('\n')
  const old = hook(['cat >&2 << EOF', '  照 app-shell.spec.md L205-219 改', '  $FILE 這一行帶變數', 'EOF', 'VIOLATIONS="${VIOLATIONS}  - 手刻按鈕 → 用 <Button>\\n"', "echo '固定字'"])
  const cases = [
    ['字沒變 → 綠', old, old, [], 0],
    ['只改行號 → 綠', old, old.replace('L205-219', 'L300-310'), [], 0],
    ['只改註解與帶變數的行 → 綠', old, old.replace('註解裡的字不算', '改過').replace('這一行帶變數', '改過'), [], 0],
    ['heredoc 改字沒登記 → 紅', old, old.replace('L205-219', '「Main slot」'), [], 1],
    ['heredoc 改字有登記 → 綠', old, old.replace('L205-219', '「Main slot」'), [{ hook: 'a.sh', from: '照 app-shell.spec.md L#-# 改', to: '照 app-shell.spec.md「Main slot」 改' }], 0, true],
    ['累加訊息改字沒登記 → 紅', old, old.replace('手刻按鈕', '自己畫的按鈕'), [], 1],
    ['單引號 echo 拿掉、登記 null → 綠', old, old.replace("echo '固定字'", ''), [{ hook: 'a.sh', from: '固定字', to: null }], 0],
    ['登記在別支 hook → 紅', old, old.replace("echo '固定字'", ''), [{ hook: 'b.sh', from: '固定字', to: null }], 1],
    ['整支 hook 拿掉 → 每一行都要登記', old, null, [], 3],
    ['同一行中間的 echo 拿掉沒登記 → 紅', hook(['[ -n "$X" ] && { echo "" >&2; echo "  另有提醒" >&2; }']), hook([]), [], 1],
    ['printf 拿掉一行沒登記 → 紅', hook(["printf '固定字一\\n%s 帶變數\\n' \"$X\" >&2"]), hook([]), [], 1],
    ['開頭改成變數、代進去同一句 → 綠', hook(["echo 'DS primitive 要寫出處標記才放行'"]), hook(["printf '%s 要寫出處標記才放行\\n' \"$X\" >&2"]), [], 0],
    ['開頭改成變數、後半也改字 → 紅', hook(["echo 'DS primitive 要寫出處標記才放行'"]), hook(["printf '%s 要寫出處標記才能過\\n' \"$X\" >&2"]), [], 1],
    ['一行拆成兩行、to 寫一串 → 綠', hook(["echo '一行字'"]), hook(["echo '前半'", "echo '後半'"]), [{ hook: 'a.sh', from: '一行字', to: ['前半', '後半'] }], 0],
    ['一串裡有一行印不出來 → 紅', hook(["echo '一行字'"]), hook(["echo '前半'"]), [{ hook: 'a.sh', from: '一行字', to: ['前半', '後半'] }], 1],
    ['to 寫錯字 → 紅', old, old, [{ hook: 'a.sh', from: '更早的字', to: '現在印不出的字' }], 1],
  ]
  let bad = 0
  for (const [name, before, after, rows, expected, spaced] of cases) {
    const now = spaced ? after.replace('spec.md 「', 'spec.md「') : after
    const got = judgeWording({ before: new Map([['a.sh', before]]), after: new Map(now === null ? [] : [['a.sh', now]]), rows }).problems
    const ok = got.length === expected
    if (!ok) bad += 1
    console.log(`  ${ok ? '✓' : '✗'} ${name}${ok ? '' : `:預期 ${expected} 筆,得到 ${got.length} 筆 ${got.join(' / ')}`}`)
  }
  const rows = readRewordedRows(readFileSync(join(ROOT, CHECKER), 'utf8'))
  const readable = rows.length > 0 && rows.every((row) => row.hook.endsWith('.sh') && row.from)
  console.log(`  ${readable ? '✓' : '✗'} 讀得出檢查器現在的對照表(${rows.length} 列)`)
  return bad || !readable ? 1 : 0
}

function main() {
  if (process.argv.includes('--selftest')) return selftest()
  const tag = lastReleaseTag()
  if (!tag) throw new Error('找不到上一個發布的 tag(v*)—— CI 要 fetch-depth: 0 帶 tag')
  const show = (path) => {
    const result = spawnSync('git', ['show', `${tag}:${path}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    if (result.status !== 0) throw new Error(`讀不到 ${tag}:${path}:${String(result.stderr).trim().slice(0, 160)}`)
    return result.stdout
  }
  const hooksOf = (manifest) => [...new Set(JSON.parse(manifest).ciReplay.map((item) => String(item.command ?? item.path ?? item.hook ?? item.file).split('/').pop()))]
  const before = new Map(hooksOf(show(MANIFEST)).map((hook) => [hook, show(`${HOOKS}/${hook}`)]))
  const after = new Map(hooksOf(readFileSync(join(ROOT, MANIFEST), 'utf8')).map((hook) => [hook, readFileSync(join(ROOT, HOOKS, hook), 'utf8')]))
  const rows = readRewordedRows(readFileSync(join(ROOT, CHECKER), 'utf8'))
  const { problems, compared, dynamicChanged, added } = judgeWording({ before, after, rows })
  if (!compared) throw new Error('一行固定的說明字都抽不出來 —— hook 的寫法變了,抽字的程式要跟著改')
  console.log(`擋人訊息:${tag} → 工作樹,${before.size} 支會在產品重播的 hook、${compared} 行固定說明字;帶變數、登記不了的行有 ${dynamicChanged} 行變了`)
  if (added.length) console.log(`  多出來的固定字 ${added.length} 行(新規則不必登記;既有訊息多印了幾行,要寫進那一筆的 to,to 可以是一串):\n${added.map((text) => `    · ${text}`).join('\n')}`)
  for (const problem of problems) console.log(`  ✗ ${problem}`)
  if (problems.length) {
    console.log(`\n✗ ${problems.length} 筆。違規沒變、只是說明換字時,在 ${CHECKER} 的 CONTENT_DEBT_REWORDED_LINES 加一列;不登記,產品登記過的欠債會對不上、升級被擋`)
    return 1
  }
  console.log('✓ 改過的固定說明字都登記了')
  return 0
}

if (isDirectRun(import.meta.url)) {
  try { process.exitCode = main() } catch (error) {
    console.error(`INSTRUMENT-FAIL blocker-wording:${error?.message || error}`)
    process.exitCode = 2
  }
}
