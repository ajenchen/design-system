#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: Visual Regression 裡 visual-audit 的 `::error` / `::warning` / `::notice` 指名行一行都不被截掉(GitHub 才變得成
 *        check-run annotation),其餘輸出照 `tail -N` 只留最後 N 行;本身結束碼恆 0,上游結束碼由 pipefail 帶出。
 *   紅: --selftest 對照組:同一份輸入真的 `tail -12` 會吃掉第一行指名(條件重現);本腳本少保一行指名、指名重複、
 *        其餘行不是最後 N 行、N 不合法沒丟錯、CLI 沒保住指名,任一條即 exit 1(把行首判斷改壞 → 4 條紅)。
 *   綠: 純函式 + CLI 兩面,同一份固定輸入,無時鐘、無取樣、無網路。
 *
 * `tail -N` 的替代:GitHub workflow command(`::error` / `::warning` / `::notice` 開頭的行)一到就照原樣印,
 * 其餘的行只留最後 N 行、結束時才印。結束碼恆 0 —— 上游的結束碼由 workflow 預設的 `bash -eo pipefail` 帶出。
 *
 * 為什麼(2026-12-07,0.1.0-beta.161 vis2 包):Visual Regression 把 visual-audit 的輸出接 `2>&1 | tail -12`,
 * 第 17 步紅了兩次,check-run 註解只有「exit code 1」。visual-audit 在 GitHub Actions 下會把每個失敗項印成
 * `::error title=visual-audit::…`(scripts/lib/visual-audit-annotations.mjs),但那幾行不在最後 12 行就被 tail 吃掉,
 * GitHub 根本看不到。用法:`<指令> 2>&1 | node scripts/ci-tail-keep-annotations.mjs 12`。
 *
 * --selftest:對照組(同一份輸入,tail 會吃掉指名行、本腳本保住;其餘行只留最後 N 行;指名行不重複)。
 */
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const WORKFLOW_COMMAND = /^::(error|warning|notice)( [^:]*)?::/

/** 純函式:行陣列 → 輸出的行(指名行依原順序在前,其餘最後 n 行在後) */
export function keepAnnotationsTail(lines, n) {
  if (!Number.isInteger(n) || n < 0) throw new Error(`ci-tail-keep-annotations:N 要是非負整數,拿到 ${String(n)}`)
  const commands = []
  const rest = []
  for (const line of lines) (WORKFLOW_COMMAND.test(line) ? commands : rest).push(line)
  return [...commands, ...(n === 0 ? [] : rest.slice(-n))]
}

function selftest() {
  const problems = []
  const check = (label, ok, detail = '') => { if (!ok) problems.push(`${label}${detail ? `:${detail}` : ''}`) }
  const log = [
    '[visual-audit] 稽核 a',
    '::error title=visual-audit::chip-展示--default ChipGroup chip 間距 geometry:selectorMissing matched=0',
    ...Array.from({ length: 30 }, (_, i) => `line ${i}`),
    '::error title=visual-audit::accountmenu-展示--open-snapshot pixel-diff 0.62% > 0.5% diffPixels=812',
    'Report: x',
  ]
  // 對照組:真的 tail -12 會吃掉第一行指名(條件真的重現)
  const tail = spawnSync('tail', ['-12'], { input: log.join('\n') + '\n', encoding: 'utf8' })
  check('對照組:tail -12 吃掉第一行指名', tail.status === 0 && !tail.stdout.includes('selectorMissing'), tail.stdout.slice(0, 120))
  const out = keepAnnotationsTail(log, 12)
  check('兩行指名都保住', out.filter((l) => l.startsWith('::error')).length === 2, JSON.stringify(out.slice(0, 3)))
  check('指名行不重複', new Set(out).size === out.length)
  check('其餘行只留最後 12 行', out.filter((l) => !l.startsWith('::')).length === 12 && out.at(-1) === 'Report: x')
  check('沒有指名行時 = tail', JSON.stringify(keepAnnotationsTail(['a', 'b', 'c'], 2)) === JSON.stringify(['b', 'c']))
  check('不是行首的 ::error 不算指名', keepAnnotationsTail(['x ::error title=t::y', 'z'], 1).length === 1)
  check('::warning / ::notice 也保住', keepAnnotationsTail(['::warning::w', '::notice title=n::m', 'a', 'b'], 1).length === 3)
  let threw = false
  try { keepAnnotationsTail([], -1) } catch { threw = true }
  check('N 不合法要丟錯', threw)
  // CLI 兩面:stdin → stdout
  const cli = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '12'], { input: log.join('\n') + '\n', encoding: 'utf8' })
  check('CLI 結束碼 0 且保住指名', cli.status === 0 && cli.stdout.includes('selectorMissing') && cli.stdout.trim().split('\n').length === 14, cli.stderr || cli.stdout.slice(0, 120))
  if (problems.length) {
    console.error(`✗ ci-tail-keep-annotations selftest:${problems.length} 條失敗`)
    for (const p of problems) console.error(`  - ${p}`)
    process.exit(1)
  }
  console.log('✓ ci-tail-keep-annotations selftest:對照組(tail -12 吃掉指名行)重現、本腳本保住且不重複、其餘照 tail,CLI 兩面')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = process.argv[2]
  if (arg === '--selftest') selftest()
  else {
    const n = Number(arg)
    let buffered = ''
    const rest = []
    const keep = Number.isInteger(n) && n >= 0 ? n : (() => { console.error(`ci-tail-keep-annotations:用法 <指令> | node scripts/ci-tail-keep-annotations.mjs <N>(拿到 ${String(arg)})`); process.exit(2) })()
    const take = (line) => {
      if (WORKFLOW_COMMAND.test(line)) process.stdout.write(line + '\n')
      else { rest.push(line); if (rest.length > keep) rest.shift() }
    }
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (chunk) => {
      buffered += chunk
      const parts = buffered.split('\n')
      buffered = parts.pop()
      for (const line of parts) take(line)
    })
    process.stdin.on('end', () => {
      if (buffered) take(buffered)
      if (keep > 0 && rest.length) process.stdout.write(rest.join('\n') + '\n')
    })
  }
}
