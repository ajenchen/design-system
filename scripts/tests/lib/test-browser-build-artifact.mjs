#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: (BL-499,0.1.0-beta.164)CI 瀏覽器 job 從共用 artifact 取回的建置,一定是這一格簽出的 HEAD 建的、逐檔完整;
 *         不是的話不放回工作樹、這一格紅(STALE-BUILD / INSTRUMENT-FAIL / MISSING-BUILD,exit 2)—— 舊 artifact 不會被當成新的
 *   紅: 給舊 commit 建的 artifact → STALE-BUILD;stamp 的 commit 對、Storybook 的 build-info 被換成舊 commit → 新鮮度守衛擋(STALE-BUILD);
 *       截斷一個檔 / 多一個檔 → INSTRUMENT-FAIL;沒有 stamp → MISSING-BUILD;工作樹已有建置 → exit 1;建置不是 HEAD 的就打包 → exit 1。
 *       拒絕的每一格都斷言工作樹沒有被放進任何一棵樹
 *   紅(對照組): `--lib=<副本>` 拿另一份 browser-build-artifact 跑同一張表(副本放 $TMPDIR、相對 import 改成指向 repo 的絕對路徑)——
 *       2026-12-14 實跑三份副本,各自 exit 1:拿掉 stamp 的 commit 比對 →「stamp 記 commit A」那格紅;拿掉 restore 裡的新鮮度守衛 →
 *       「build-info 被換成 commit A」那格紅;兩道都拿掉 →「舊 artifact」也紅(共 3 格)。兩道各有一格只有它擋得到
 *       2026-12-23 參考 Storybook 另兩份副本,各自 exit 1:拿掉跟 --expect-commit 的比對 →「候選自己建的」那格紅;拿掉「沒拿到要比的 commit」→「空的」「漏帶」兩格紅
 *   綠: 暫存 git repo 兩個 commit、夾具建置樹(三棵、各有幾個小檔),消費端是同一個 repo 的本機 clone;不建真的 Storybook、不連網
 *
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「任何旗標／欄位／名稱／時間,若它**不是**那個性質本身、只是當時剛好跟它一起成立,就是代理」
 *   (要保證的是「這份建置是這一格簽出的 HEAD 建的」;artifact 名字 browser-build、下載後的 mtime 都只是代理,所以 stamp 與 build-info 各記 commit、逐一比 HEAD)
 *
 *   node scripts/tests/lib/test-browser-build-artifact.mjs               # 驗目前的 lib
 *   node scripts/tests/lib/test-browser-build-artifact.mjs --lib=<path>  # 拿另一份跑同一張表(對照組:弄壞的副本必紅)
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ARTIFACT_TREES, BUILD_INPUTS, STAMP_FILE } from '../../lib/browser-build-artifact.mjs'
import { buildFileManifest } from '../../lib/storybook-static-snapshot.mjs'

const REPO = fileURLToPath(new URL('../../..', import.meta.url))
const libArg = process.argv.find((a) => a.startsWith('--lib='))?.slice('--lib='.length)
const LIB = libArg ? resolve(libArg) : join(REPO, 'scripts/lib/browser-build-artifact.mjs')
const work = realpathSync(mkdtempSync(join(tmpdir(), 'browser-build-artifact-meta-')))

let fail = 0
const report = (ok, name, detail = '') => {
  console.log(`${ok ? '✓' : '✗'} ${name}`)
  if (!ok) { fail += 1; if (detail) console.log(String(detail).split('\n').map((l) => `   ${l}`).join('\n')) }
}
const git = (cwd, ...args) => spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' })
const write = (path, text) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text) }

// ── 夾具:來源 repo(commit A → B),每個建置輸入各一個檔 ──
const origin = join(work, 'origin')
mkdirSync(origin, { recursive: true })
git(work, 'init', '-q', origin)
write(join(origin, '.gitignore'), 'storybook-static/\ndist/\n')
for (const input of BUILD_INPUTS) write(join(origin, input, 'entry.tsx'), `export const where = ${JSON.stringify(input)}\n`)
git(origin, 'add', '-A'); git(origin, 'commit', '-q', '-m', 'A')
const A = git(origin, 'rev-parse', 'HEAD').stdout.trim()
write(join(origin, 'packages/design-system/src/entry.tsx'), 'export const where = "B"\n')
git(origin, 'add', '-A'); git(origin, 'commit', '-q', '-m', 'B')
const B = git(origin, 'rev-parse', 'HEAD').stdout.trim()
report(/^[0-9a-f]{40}$/.test(A) && /^[0-9a-f]{40}$/.test(B) && A !== B, '夾具:來源 repo 有兩個不同的 commit(拿不到就不是在驗 commit)', `A=${A} B=${B}`)

/** 本機 clone 一份、簽出 commit;withBuild = 在裡面放三棵「這個 commit 建的」建置樹 */
let n = 0
function checkout(commit, { withBuild = false, builtCommit = commit } = {}) {
  const root = join(work, `clone-${n += 1}`)
  git(work, 'clone', '-q', origin, root)
  git(root, 'checkout', '-q', commit)
  if (withBuild) {
    const sb = join(root, 'storybook-static')
    for (const name of ['iframe.html', 'index.html', 'index.json']) write(join(sb, name), `${name} @ ${builtCommit}`)
    write(join(sb, 'assets', 'data-table.js'), `export const builtFrom = ${JSON.stringify(builtCommit)} // 夠長,截斷後大小一定不同\n`)
    write(join(sb, 'build-info.json'), JSON.stringify({ commit: builtCommit, version: '0.0.0', builtAt: new Date().toISOString(), dirty: [], manifest: buildFileManifest(sb) }))
    write(join(root, 'packages/design-system/dist', 'index.js'), 'export {}\n')
    write(join(root, 'packages/design-system/dist', 'components', 'field.js'), 'export const field = 1\n')
    write(join(root, 'packages/storybook-config/dist', 'index.js'), 'export {}\n')
  }
  return root
}
/** 子行程裡呼叫 LIB 的 pack / restore(它們以 process.exit 結束),回結束碼與輸出 */
function call(fn, stage, root, options = {}) {
  const probe = join(work, 'probe.mjs')
  writeFileSync(probe, `
import { ${fn} } from ${JSON.stringify(LIB)}
await ${fn}(${JSON.stringify(stage)}, ${JSON.stringify({ root, ...options })})
console.log('DONE')
`)
  const r = spawnSync(process.execPath, ['--', probe], { cwd: work, encoding: 'utf8', timeout: 60_000 })
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}
const treesIn = (root) => ARTIFACT_TREES.filter((rel) => existsSync(join(root, rel)))
let s = 0
const stageFor = (commit, { builtCommit = commit } = {}) => {
  const stage = join(work, `stage-${s += 1}`)
  const builder = checkout(commit, { withBuild: true, builtCommit })
  const r = call('pack', stage, builder)
  return { stage, r }
}

// ── 打包 ──
const good = stageFor(B)
{
  const stamp = existsSync(join(good.stage, STAMP_FILE)) ? JSON.parse(readFileSync(join(good.stage, STAMP_FILE), 'utf8')) : null
  report(good.r.status === 0 && stamp?.commit === B && JSON.stringify(Object.keys(stamp.trees).sort()) === JSON.stringify([...ARTIFACT_TREES].sort()),
    '打包:建置 = HEAD → exit 0,stamp 記 HEAD 與三棵樹的檔案清單', `exit=${good.r.status}\n${good.r.out}`)
}
{
  const stale = stageFor(B, { builtCommit: A })
  report(stale.r.status === 1 && !existsSync(join(stale.stage, STAMP_FILE)), '打包:Storybook 的 build-info 不是 HEAD(工作樹裡是舊建置)→ exit 1,不寫 stamp', `exit=${stale.r.status}\n${stale.r.out}`)
}

// ── 還原:對的 artifact 必綠 ──
{
  const consumer = checkout(B)
  const before = Date.now()
  const r = call('restore', good.stage, consumer)
  const restored = treesIn(consumer)
  const same = restored.length === ARTIFACT_TREES.length && readFileSync(join(consumer, 'storybook-static/assets/data-table.js'), 'utf8').includes(B)
  const touched = restored.length === ARTIFACT_TREES.length && statSync(join(consumer, 'storybook-static/iframe.html')).mtimeMs >= before - 1000
  report(r.status === 0 && /DONE/.test(r.out) && same && touched, '還原:對的 artifact(commit = HEAD、逐檔完整)→ exit 0,三棵樹放回工作樹、內容相同、檔時間設成現在',
    `exit=${r.status} trees=${restored.join(',')}\n${r.out}`)
  const again = call('restore', stageFor(B).stage, consumer)
  report(again.status === 1 && /工作樹已經有/.test(again.out), '還原:工作樹已經有建置 → exit 1(不混在一起)', `exit=${again.status}\n${again.out}`)
}

// ── 還原:舊 artifact 必紅(兩面對照的另一面)──
function refused(name, stage, marker) {
  const consumer = checkout(B)
  const r = call('restore', stage, consumer)
  const leaked = treesIn(consumer)
  report(r.status === 2 && r.out.includes(marker) && !/DONE/.test(r.out) && leaked.length === 0, `${name} → ${marker} exit 2,工作樹沒有被放進任何一棵樹`, `exit=${r.status} leaked=${leaked.join(',')}\n${r.out}`)
}
refused('還原:舊 artifact(commit A 建的,這一格是 B)', stageFor(A).stage, 'STALE-BUILD')
{
  // stamp 說 B(打包時 HEAD = B),但 Storybook 的 build-info 被換成 A —— 第二道(新鮮度守衛,requireCommit)要擋
  const { stage } = stageFor(B)
  const infoPath = join(stage, 'storybook-static', 'build-info.json')
  const info = JSON.parse(readFileSync(infoPath, 'utf8'))
  writeFileSync(infoPath, JSON.stringify({ ...info, commit: A }))
  refused('還原:stamp 是 HEAD、Storybook 的 build-info 卻是 commit A', stage, 'STALE-BUILD')
}
{
  // 反過來:Storybook 的 build-info 是 B,stamp 卻記 A —— 第一道(stamp 的 commit)要擋;兩棵 dist 沒有 build-info,只有這道守得到它們
  const { stage } = stageFor(B)
  const stampPath = join(stage, STAMP_FILE)
  writeFileSync(stampPath, JSON.stringify({ ...JSON.parse(readFileSync(stampPath, 'utf8')), commit: A }))
  refused('還原:Storybook 的 build-info 是 HEAD、stamp 卻記 commit A', stage, 'STALE-BUILD')
}
{
  const { stage } = stageFor(B)
  truncateSync(join(stage, 'storybook-static', 'assets', 'data-table.js'), 0)
  refused('還原:artifact 裡一個檔被截成 0 位元組', stage, 'INSTRUMENT-FAIL')
}
{
  const { stage } = stageFor(B)
  write(join(stage, 'packages/design-system/dist', 'index 2.js'), 'export {}\n')
  refused('還原:artifact 裡多一個清單外的檔', stage, 'INSTRUMENT-FAIL')
}
{
  const { stage } = stageFor(B)
  rmSync(join(stage, 'packages/storybook-config/dist'), { recursive: true, force: true })
  refused('還原:artifact 少一棵樹', stage, 'INSTRUMENT-FAIL')
}
refused('還原:沒有 stamp(沒下載到)', join(work, 'no-such-stage'), 'MISSING-BUILD')

// ── 參考 Storybook(要比 main 的每一格共用):commit 要等於這一輪要比的那一個(--expect-commit;夾具裡要比 A、HEAD = B);檔案不完整照樣紅、不放回 ──
{
  const REF = 'tmp/ref-storybook'
  const refStage = (built = A) => {
    const stage = join(work, `ref-stage-${s += 1}`)
    const builder = checkout(B)
    for (const name of ['index.json', 'iframe.html']) write(join(builder, REF, name), `${name} @ ${built}`)
    write(join(builder, REF, 'build-info.json'), JSON.stringify({ commit: built }))
    return { stage, r: call('packReference', stage, builder) }
  }
  const ok = refStage()
  const consumer = checkout(B)
  const r = call('restoreReference', ok.stage, consumer, { expect: A })
  report(ok.r.status === 0 && r.status === 0 && existsSync(join(consumer, REF, 'iframe.html')), '參考:commit A 的參考、這一輪要比的就是 A,在 HEAD = B 的工作樹打包 → 還原都過', `${ok.r.out}\n${r.out}`)
  const again = call('restoreReference', refStage().stage, consumer, { expect: A })
  report(again.status === 1, '參考:工作樹已經有一份 → exit 1,不混在一起', again.out)
  const refusedRef = (name, stage, marker, expect = A) => {
    const target = checkout(B); const got = call('restoreReference', stage, target, { expect })
    report(got.status === 2 && got.out.includes(marker) && !existsSync(join(target, REF)), name, `exit=${got.status}\n${got.out}`)
  }
  const cut = refStage().stage; truncateSync(join(cut, REF, 'iframe.html'), 0)
  refusedRef('參考:一個檔被截成 0 位元組 → 紅、不放回', cut, 'INSTRUMENT-FAIL')
  const more = refStage().stage; write(join(more, REF, 'x.js'), 'x')
  refusedRef('參考:多一個清單外的檔 → 紅、不放回', more, 'INSTRUMENT-FAIL')
  refusedRef('參考:沒下載到 → 紅', join(work, 'no-ref-stage'), 'MISSING-BUILD')
  refusedRef('參考:拿到的是候選建置的 artifact → 紅', stageFor(B).stage, 'INSTRUMENT-FAIL')
  refusedRef('參考:檔案完整、卻是候選自己(HEAD = B)建的 → 紅、不放回', refStage(B).stage, 'STALE-BUILD')
  refusedRef('參考:要比的 commit 是空的(git merge-base 算不出來)→ 紅、不放回', refStage().stage, 'INSTRUMENT-FAIL', '')
  refusedRef('參考:呼叫端漏帶要比的 commit → 紅、不放回', refStage().stage, 'INSTRUMENT-FAIL', null)
  const empty = call('packReference', join(work, 'ref-empty'), checkout(B))
  report(empty.status === 1, '參考:還沒建就打包 → exit 1', empty.out)
}

rmSync(work, { recursive: true, force: true })
console.log(fail ? `\n✗ browser-build-artifact:${fail} 項不符${libArg ? `(lib = ${LIB})` : ''}` : '\n✅ browser-build-artifact PASS(打包只收 HEAD 的建置;還原:對的 artifact 必綠、舊 / 被換 / 截斷 / 多檔 / 少樹 / 沒下載到必紅且不放回工作樹)')
process.exit(fail ? 1 : 0)
