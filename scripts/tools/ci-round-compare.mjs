#!/usr/bin/env node
/**
 * 更早一輪的 head 跟現在這顆,各自併進同一個 main 之後差哪些檔、哪些瀏覽器檢查要跑(BL-1506)。
 * release:auto 合併前用它在本機重算沿用(release-orchestrator.mjs compareRounds);推送前也可以手動看要不要整輪、能不能取消更早的輪。
 * 用法(工作樹要是新的那個 commit、沒有未提交的改動):node scripts/tools/ci-round-compare.mjs --old=<更早一輪的 head> --base=<main> [--json]
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as selector from '../gates/static/ci-steps-for-changes.mjs'
import { expectedCiJobNames } from '../lib/ci-full-suite.mjs'
import { mergedChanges, notRecords, selectionForRound } from '../lib/ci-round-reuse.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'

if (isDirectRun(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
  if (!arg('old') || !arg('base')) { console.error('✗ ci-round-compare:要 --old=<更早一輪的 head> --base=<main>'); process.exit(2) }
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 })
  if (git('status', '--porcelain', '--untracked-files=no').trim()) { console.error('✗ ci-round-compare:追蹤中的檔有未提交的改動,選法讀的是工作樹,算出來不算數'); process.exit(2) }
  const oid = (ref) => git('rev-parse', '--verify', `${ref}^{commit}`).trim()
  const compared = mergedChanges({ base: oid(arg('base')), from: oid(arg('old')), to: oid('HEAD'), gitRun: git })
  if (!compared) { console.log(process.argv.includes('--json') ? JSON.stringify({ full: '併進 main 時有衝突或讀不到', compared: null, selection: null }) : '要整輪:併進 main 時有衝突或讀不到'); process.exit(0) }
  const yaml = createRequire(join(root, 'package.json'))('yaml')
  const doc = yaml.parse(readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8'))
  const readFile = (ref, path) => { try { return ref ? git('show', `${ref}:${path}`) : readFileSync(join(root, path), 'utf8') } catch { return null } }
  const selection = selectionForRound({ selector, doc, yaml, compared, readFile, snapshotRegenerated: () => selector.snapshotRegeneratedInWorktree({}) })
  const expected = expectedCiJobNames(doc)
  const count = (keys) => keys.reduce((n, k) => n + expected.jobs[k].names.length, 0)
  const every = Object.keys(expected.jobs).filter((k) => !selector.selectableJobs(doc).includes(k))
  const other = notRecords(selection)
  const full = selection.fullReasons[0] ?? (other.length ? `不只改帳或說明(${other.length} 個檔,例 ${other[0]})` : null)
  const result = { old: compared.from, base: compared.base, files: compared.files.length, full, every: count(every), run: full ? count(selector.selectableJobs(doc)) : count(selection.run), reusable: full ? 0 : count(Object.keys(selection.skip)) }
  // release:auto 重算時讀 compared / selection(它不 import 選法那支,理由見 lib/ci-job-names.mjs 檔頭)
  if (process.argv.includes('--json')) process.stdout.write(`${JSON.stringify({ ...result, compared, selection }, null, 1)}\n`)
  else console.log(full ? `要整輪:${full}\n推送前可以取消更早的輪` : `合併後的內容差 ${result.files} 個檔:每輪照跑 ${result.every} 格、另外要跑 ${result.run} 格、可沿用 ${result.reusable} 格${result.reusable ? '\n更早那一輪還在跑的話不要取消' : ''}`)
}
