#!/usr/bin/env node
/**
 * meta-test for layout-space-story-coherence — 注入 story-vs-CSS drift → 必紅而且只指名那一格;沒 drift → 必綠。
 * @gate-contract
 *   保證: layoutSpace 說明頁寫的 md / lg 數字等於 layoutSpace.css 的真值,CSS 宣告的每一個 --layout-space-* 都有一列。
 *   紅: story 或 CSS 任一邊改一個數字、少一列、多一列 → 工具 exit 1,而且只指名那一個 token 的那一格;讀不到東西 → exit 2。
 *   綠: 現行 story 與 CSS 必綠,屬性換個順序寫、註解掉的舊列也綠。只讀兩支檔,同一份輸入永遠同一個結果,不是抽籤。
 *
 * 每一格都在暫存資料夾裡弄壞,不動 repo 的檔:CI 這一段同時跑好幾支,改 repo 的檔會讓別支讀到壞的那一份。
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '../../..')
const DIR = 'packages/design-system/src/tokens/layoutSpace'
const CSS = 'layoutSpace.css'
const STORY = 'layoutSpace.stories.tsx'
const source = Object.fromEntries([CSS, STORY].map((name) => [name, readFileSync(join(ROOT, DIR, name), 'utf8')]))
const TIGHT = '<SpaceRow utility="--layout-space-tight" mdValue="12px" lgValue="16px"'
const INSET = '<SpaceRow utility="--layout-space-viewport-inset" mdValue="48px" lgValue="48px"'

/** [說明, 哪支檔, 原字, 改成, 結束碼, 必須指名的(一個不多、一個不少)] */
const CASES = [
  ['現況', STORY, TIGHT, TIGHT, 0, []],
  ['2026-06-15 的舊錯例:tight 寫 8px,CSS 是 12px', STORY, TIGHT, TIGHT.replace('12px', '8px'), 1, ['--layout-space-tight md']],
  ['只有 lg 寫錯', STORY, TIGHT, TIGHT.replace('16px', '20px'), 1, ['--layout-space-tight lg']],
  ['第 4 列 viewport-inset 寫錯', STORY, INSET, INSET.replace('mdValue="48px"', 'mdValue="40px"'), 1, ['--layout-space-viewport-inset md']],
  ['改了 CSS 的 lg,story 沒跟', CSS, '--layout-space-tight:  16px;', '--layout-space-tight:  20px;', 1, ['--layout-space-tight lg']],
  ['改了不隨密度變的 token,story 兩格都沒跟', CSS, '--layout-space-bottom: 48px;', '--layout-space-bottom: 32px;', 1, ['--layout-space-bottom md', '--layout-space-bottom lg']],
  ['CSS 多一個 token,story 沒有那一列', CSS, '--layout-space-bottom: 48px;', '--layout-space-bottom: 48px; --layout-space-extra: 4px;', 1, ['--layout-space-extra']],
  ['story 有一列,CSS 沒有那個 token', STORY, INSET, INSET.replace('viewport-inset', 'gone'), 1, ['--layout-space-viewport-inset', '--layout-space-gone']],
  ['合法:lgValue 寫在 mdValue 前面', STORY, TIGHT, '<SpaceRow utility="--layout-space-tight" lgValue="16px" mdValue="12px"', 0, []],
  ['合法:註解掉的舊列不算', STORY, TIGHT, `{/* <SpaceRow utility="--layout-space-tight" mdValue="8px" lgValue="12px" /> */}\n${TIGHT}`, 0, []],
  ['讀不到任何一列 = 儀器失效,不是綠', STORY, /<SpaceRow /g, '<OtherRow ', 2, []],
]

const dir = mkdtempSync(join(tmpdir(), 'layout-space-story-'))
let failed = 0
try {
  mkdirSync(join(dir, DIR), { recursive: true })
  for (const [name, file, from, to, exit, want] of CASES) {
    if (typeof from === 'string' && source[file].split(from).length !== 2) {
      console.error(`✗ ${name}:${file} 裡找不到剛好一處「${from}」—— 寫法變了,請更新這支測試`)
      failed += 1
      continue
    }
    for (const each of [CSS, STORY]) writeFileSync(join(dir, DIR, each), each === file ? source[each].replace(from, () => to) : source[each])
    const run = spawnSync(process.execPath, ['--', join(ROOT, 'scripts/tools/layout-space-story-coherence.mjs'), `--root=${dir}`], { encoding: 'utf8' })
    const named = [...run.stderr.matchAll(/^ {2}- (--layout-space-[\w-]+(?: md| lg)?):/gm)].map((m) => m[1])
    const ok = run.status === exit && JSON.stringify([...named].sort()) === JSON.stringify([...want].sort())
    if (!ok) failed += 1
    console[ok ? 'log' : 'error'](`${ok ? '✓' : '✗'} ${name}:exit ${run.status}${named.length ? `,指名 ${named.join('、')}` : ''}${ok ? '' : `(期望 exit ${exit},指名 ${want.join('、') || '無'})\n${run.stderr}`}`)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
console.log(failed ? `❌ meta-test FAIL(${failed} 格)` : `✅ meta-test PASS(${CASES.length} 格)`)
process.exit(failed ? 1 : 0)
