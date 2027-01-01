#!/usr/bin/env node
/**
 * 共用列檔函式(scripts/lib/source-files.mjs)自己的案例:每個夾都要有檔、少哪個寫明;點夾、連結、dist 預設都看。
 * 真的拿掉元件夾、逐支檢查跑一遍的那一段住 scripts/gates/static/gate-control-group-invariant.mjs --selftest。
 *
 * @gate-contract
 *   保證: 宣告的每一個夾(與 inside 點名的子夾)都至少有一個符合的檔,不然丟錯並寫明少哪一個;沒寫 skip 的夾都看得到
 *   紅: 夾不在、夾裡沒有符合的檔、子夾是空的,卻沒丟錯或沒寫明;或點夾、連結、dist 被悄悄略過,或遇到斷掉的連結只看一半
 *   綠: 全部照預期;只寫暫存夾,不改 repo,不讀時間
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { NothingToCheckError, sourceFiles } from '../../lib/source-files.mjs'

// ── 列檔函式自己 ──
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
  console.log('✓ 列檔函式:少了夾會指名、沒寫 skip 的都看')
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
