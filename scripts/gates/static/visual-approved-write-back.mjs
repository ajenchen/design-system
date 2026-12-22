#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 已核准基準寫回分支(BL-309;user 2026-12-08 授權 bl309-impl.md 第 4 段的 (A))只寫 approved.json 列出、
 *        位元組 sha256 逐張再驗過的 infra/governance/baseline/visual/curated/<檔>,其他任何檔都不碰。寫之前全部驗完:
 *        (1) approved.json 形狀對(kind / schemaVersion / approvals.path)、approvals.commit = 這裡簽出的 HEAD(重拍那一輪驗的就是這棵樹);
 *        (2) HEAD 的核准清單 sha256 = approved.json 記的那一份;
 *        (3) 每張:artifact 裡的位元組 sha256 = approved.json 的 afterSha256 = 核准清單那一筆的 reviewedAfterSha256,
 *            approved.json 的 beforeSha256 = 清單那一筆的 reviewedBeforeSha256 = HEAD 已提交的那張(新增場景兩邊都是 null);
 *        (4) artifact 的 curated/ 只有 applied 列的那幾張(多一張就拒寫);
 *        (5) 寫之前工作區乾淨、寫完逐張讀回 sha256,而且工作區的改動恰好是那幾張。
 *   紅: 任一條對不上 → exit 1、::error 逐條指名那張(或那個欄位)、工作區不動(先全部驗完才寫)
 *   綠: 全對 → 只寫那幾張、印 notice;--paths-out 寫出這幾個路徑、--message-out 寫出 commit 訊息(commit / push 在 workflow 那一步)。
 *       判定只比 sha256 與 git 樹,不碰網路、不依機器速度
 *
 * @implements AGENTS.md#自主執行 canonical 「**Visual baseline**:user 對 exact image set／UI／UX 語意說「可以改」即拍板;Agent 自動 apply/generate/test/commit/PR/CI/merge,禁再核准或簽章。」
 *
 * 為什麼另一支、而且只用 node 內建模組 + closed git:寫回 job 是這條 workflow 唯一有 contents: write 的 job
 *(.github/workflows/visual-regression.yml 的 write-back-approved),它不裝 npm 依賴、不跑任何第三方程式碼;
 * scripts/gates/static/visual-approved-baselines.mjs 要 pngjs / pixelmatch(重拍 job 的容器裡才有),所以寫回的驗證住在這支,
 * 那支從這裡拿共用常數(APPROVALS_PATH / APPROVED_KIND …),它的 --selftest 也把 --apply 的輸出直接餵給這裡的驗證(格式兩邊一致)。
 *
 * 權限範圍(ci-workflow-scope.test.mjs「PR 分支重拍路徑」斷言):workflow 層 contents: read;只有 write-back-approved 有
 * contents: write;不讀任何 secret,只用 github.token;只在 push、且重拍 job 的 approved 輸出 = 'true' 時跑;
 * 推回被推上來的那條分支,只准快轉(遠端分支 ≠ 重拍的 commit 就紅,git push 不帶 force)。
 *
 * 用法:
 *   node scripts/gates/static/visual-approved-write-back.mjs --write --approved <已核准基準目錄> [--paths-out <檔>] [--message-out <檔>] [--repo <repo 根>]
 *   node scripts/gates/static/visual-approved-write-back.mjs --selftest
 */
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runClosedGit } from '../../../packages/governance/src/closed-tool-execution.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { ANNOTATION_MESSAGE_LIMIT, escapeData, escapeProperty, messageBytes } from './ci-tail-keep-annotations.mjs'

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)))

export const APPROVALS_PATH = 'infra/governance/baseline/visual/approvals.json'
export const APPROVED_KIND = 'visual-baselines-approved'
export const APPROVED_SCHEMA_VERSION = 1
// 與 scripts/gates/static/visual-baseline-review-package.mjs 的 CURATED_DIR 同一個字串 —— 這支不 import 那支(那支要 pngjs,寫回 job 不裝依賴);
// scripts/gates/static/visual-approved-baselines.mjs --selftest 斷言兩者相等
export const CURATED_DIR = 'infra/governance/baseline/visual/curated'
export const SHA256 = /^[0-9a-f]{64}$/
export const FLAT_PNG = /^[A-Za-z0-9][A-Za-z0-9._-]*\.png$/

export class WriteBackRefused extends Error {
  constructor(errors) {
    super(`✗ 已核准基準不寫回:${errors.length} 個問題\n${errors.map((e) => `  · ${e}`).join('\n')}`)
    this.errors = errors
  }
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

function git(repoRoot, args, { output = 'capture' } = {}) {
  const result = runClosedGit(args, { cwd: repoRoot, output, maxOutputBytes: 64 * 1024 * 1024, timeoutMs: 30_000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} 失敗(exit ${String(result.status)}):${String(result.stderr || '').trim().split('\n')[0]}`)
  return result
}

/** git HEAD 裡某個檔的位元組;沒有這個檔 → null。 */
function committedBytes(repoRoot, path) {
  const [listed] = splitNulPaths(git(repoRoot, ['ls-tree', '-z', '--name-only', 'HEAD', '--', path]).stdout)
  if (listed !== path) return null
  return Buffer.from(git(repoRoot, ['show', `HEAD:${path}`], { output: 'buffer' }).stdout)
}

/** 工作區相對 HEAD 有改動的路徑(含未追蹤檔),排序後回傳。 */
function changedPaths(repoRoot) {
  const raw = String(git(repoRoot, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).stdout)
  const parts = raw.split('\0').filter(Boolean)
  const paths = []
  for (let i = 0; i < parts.length; i += 1) {
    const status = parts[i].slice(0, 2)
    paths.push(parts[i].slice(3))
    if (status.includes('R') || status.includes('C')) i += 1 // 改名 / 複製多帶一個來源路徑
  }
  return paths.sort()
}

function readApproved(approvedDir) {
  const path = join(approvedDir, 'approved.json')
  if (!existsSync(path)) throw new WriteBackRefused([`已核准基準目錄沒有 approved.json:${path}`])
  let approved
  try { approved = JSON.parse(readFileSync(path, 'utf8')) } catch (error) { throw new WriteBackRefused([`approved.json 不是合法 JSON:${error.message}`]) }
  if (approved?.kind !== APPROVED_KIND || approved.schemaVersion !== APPROVED_SCHEMA_VERSION) {
    throw new WriteBackRefused([`approved.json 的 kind 必須是 ${APPROVED_KIND}、schemaVersion ${APPROVED_SCHEMA_VERSION}(得到 ${approved?.kind} / ${approved?.schemaVersion})`])
  }
  return approved
}

/**
 * 寫回前的全部驗證(不寫任何檔)。回傳 { head, files: [{ file, beforeSha256, afterSha256 }] };不合格 → WriteBackRefused(逐條指名)。
 */
export function verifyWriteBack({ repoRoot, approvedDir }) {
  const approved = readApproved(approvedDir)
  const errors = []
  const head = String(git(repoRoot, ['rev-parse', '--verify', 'HEAD^{commit}']).stdout).trim()
  if (approved.approvals?.path !== APPROVALS_PATH) errors.push(`approved.json 的 approvals.path 必須是 ${APPROVALS_PATH}(得到 ${approved.approvals?.path})`)
  if (approved.approvals?.commit !== head) errors.push(`approved.json 是 ${approved.approvals?.commit} 那一輪驗的,這裡簽出的是 ${head} —— 不是同一棵樹,不寫回`)
  const listBytes = committedBytes(repoRoot, APPROVALS_PATH)
  const entries = new Map()
  if (!listBytes) errors.push(`${APPROVALS_PATH} 不在 HEAD —— 沒有核准清單就沒有可寫回的圖`)
  else {
    if (sha256(listBytes) !== approved.approvals?.sha256) errors.push(`HEAD 的核准清單 sha256 ${sha256(listBytes)} ≠ approved.json 記的 ${approved.approvals?.sha256} —— 不是重拍那一輪驗的那一份`)
    let list = null
    try { list = JSON.parse(listBytes.toString('utf8')) } catch (error) { errors.push(`${APPROVALS_PATH} 不是合法 JSON:${error.message}`) }
    for (const entry of Array.isArray(list?.approvals) ? list.approvals : []) {
      if (typeof entry?.file !== 'string') continue
      if (entries.has(entry.file)) errors.push(`${entry.file}:核准清單重複列`)
      entries.set(entry.file, entry)
    }
  }
  const applied = Array.isArray(approved.applied) ? approved.applied : []
  if (!applied.length) errors.push('approved.json 的 applied 是空的 —— 沒有要寫回的圖')
  const seen = new Set()
  for (const item of applied) {
    const file = item?.file
    if (typeof file !== 'string' || !FLAT_PNG.test(file)) { errors.push(`applied 有不合格的檔名 ${JSON.stringify(file)}(只收 curated/ 下一層的 .png)`); continue }
    if (seen.has(file)) { errors.push(`${file}:applied 重複列`); continue }
    seen.add(file)
    const after = item.afterSha256
    const before = item.beforeSha256 ?? null
    if (!SHA256.test(after ?? '')) errors.push(`${file}:approved.json 的 afterSha256 不是 64 碼小寫十六進位`)
    if (before !== null && !SHA256.test(before)) errors.push(`${file}:approved.json 的 beforeSha256 不是 64 碼小寫十六進位或 null`)
    const artifactPath = join(approvedDir, 'curated', file)
    const bytes = existsSync(artifactPath) && lstatSync(artifactPath).isFile() ? readFileSync(artifactPath) : null
    if (!bytes) errors.push(`${file}:已核准基準的 curated/ 沒有這張`)
    else if (sha256(bytes) !== after) errors.push(`${file}:已核准基準裡這張的 sha256 ${sha256(bytes)} ≠ approved.json 的 after ${after} —— 拒寫`)
    const entry = entries.get(file)
    if (listBytes && !entry) errors.push(`${file}:核准清單沒有這一筆 —— 拒寫`)
    if (entry && entry.reviewedAfterSha256 !== after) errors.push(`${file}:核准的新圖 sha256 ${entry.reviewedAfterSha256} ≠ approved.json 的 after ${after} —— 拒寫`)
    if (entry && (entry.reviewedBeforeSha256 ?? null) !== before) errors.push(`${file}:核准前那張 sha256 ${entry.reviewedBeforeSha256 ?? 'null'} ≠ approved.json 的 before ${before ?? 'null'} —— 拒寫`)
    const committed = committedBytes(repoRoot, `${CURATED_DIR}/${file}`)
    const committedSha = committed ? sha256(committed) : null
    if (committedSha !== before) errors.push(`${file}:分支上這張(${committedSha ?? '沒有'})不是核准前那張(${before ?? '沒有'})—— 拒寫`)
  }
  const curatedOut = join(approvedDir, 'curated')
  for (const name of existsSync(curatedOut) ? readdirSync(curatedOut).sort() : []) {
    if (!seen.has(name)) errors.push(`已核准基準的 curated/ 多了 ${name}(approved.json 的 applied 沒列)—— 拒寫`)
  }
  if (errors.length) throw new WriteBackRefused(errors)
  return { head, approvalsSha256: approved.approvals.sha256, files: applied.map((item) => ({ file: item.file, beforeSha256: item.beforeSha256 ?? null, afterSha256: item.afterSha256 })) }
}

/** 驗完才寫:只寫那幾張,寫完逐張讀回,工作區的改動必須恰好是那幾張。回傳 verifyWriteBack 的結果加 paths。 */
export function writeBack({ repoRoot, approvedDir }) {
  const verified = verifyWriteBack({ repoRoot, approvedDir })
  const dirty = changedPaths(repoRoot)
  if (dirty.length) throw new WriteBackRefused([`寫回前工作區已有改動(${dirty.join(', ')})—— 分不清哪些是寫回的,不寫`])
  for (const { file, afterSha256 } of verified.files) {
    const target = join(repoRoot, CURATED_DIR, file)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(approvedDir, 'curated', file), target)
    if (sha256(readFileSync(target)) !== afterSha256) throw new WriteBackRefused([`${file}:寫進工作區後讀回的 sha256 不是 ${afterSha256}`])
  }
  const paths = verified.files.map(({ file }) => `${CURATED_DIR}/${file}`).sort()
  const changed = changedPaths(repoRoot)
  if (JSON.stringify(changed) !== JSON.stringify(paths)) throw new WriteBackRefused([`寫回後工作區的改動(${changed.join(', ')})≠ 要寫回的(${paths.join(', ')})`])
  return { ...verified, paths }
}

export function commitMessage(result, runId = '') {
  return [
    `套用已核准視覺基準 ${result.files.length} 張(BL-309:CI 用這一輪重拍驗過 sha256 後寫回)`,
    '',
    `核准清單 ${APPROVALS_PATH} sha256 ${result.approvalsSha256}(重拍的 commit ${result.head}${runId ? `,run ${runId}` : ''})`,
    ...result.files.map(({ file, beforeSha256, afterSha256 }) => `- ${file} ${beforeSha256 ? beforeSha256.slice(0, 12) : '(新增)'} -> ${afterSha256.slice(0, 12)}`),
    '',
  ].join('\n')
}

const annotation = (level, title, message) => `::${level} title=${escapeProperty(title)}::${escapeData(message)}`

/** 依 UTF-8 位元組裁到一則註解放得下;全文在 stderr。 */
function clip(text) {
  const max = ANNOTATION_MESSAGE_LIMIT - 64
  if (messageBytes(text) <= max) return text
  const suffix = '…(全文見步驟日誌)'
  let kept = ''
  for (const char of text) {
    if (messageBytes(kept + char + suffix) > max) break
    kept += char
  }
  return kept + suffix
}

function main(argv) {
  const valueOf = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null }
  if (argv.includes('--selftest')) return selftest()
  if (!argv.includes('--write') || !valueOf('--approved')) {
    console.error('用法:--write --approved <已核准基準目錄> [--paths-out <檔>] [--message-out <檔>] [--repo <repo 根>] | --selftest')
    return 2
  }
  const repoRoot = valueOf('--repo') ? realpathSync(resolve(valueOf('--repo'))) : ROOT
  let result
  try {
    result = writeBack({ repoRoot, approvedDir: resolve(valueOf('--approved')) })
  } catch (error) {
    if (!(error instanceof WriteBackRefused)) throw error
    console.log(annotation('error', '已核准基準不寫回(BL-309)', clip(error.errors.join('\n'))))
    console.error(error.message)
    return 1
  }
  if (valueOf('--paths-out')) writeFileSync(valueOf('--paths-out'), `${result.paths.join('\n')}\n`)
  if (valueOf('--message-out')) writeFileSync(valueOf('--message-out'), commitMessage(result, process.env.GITHUB_RUN_ID || ''))
  console.log(annotation('notice', `已核准基準寫回工作區 ${result.files.length} 張`, clip(result.files.map(({ file, afterSha256 }) => `${file} -> ${afterSha256}`).join('\n'))))
  console.log(`✓ 已核准基準寫回工作區 ${result.files.length} 張:${result.paths.join(', ')}`)
  return 0
}

// ── --selftest ─────────────────────────────────────────────────────────────────

function selftest() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'visual-approved-write-back-')))
  const faces = []
  let failed = 0
  const face = (name, fn) => {
    try { fn(); faces.push(`✓ ${name}`) } catch (error) { failed += 1; console.error(`✗ ${name}\n${error.stack}`) }
  }
  const expect = (condition, message) => { if (!condition) throw new Error(message) }
  const expectRefused = (fn, pattern) => {
    let caught = null
    try { fn() } catch (error) { caught = error }
    expect(caught instanceof WriteBackRefused, `應拒寫,得到 ${caught ? `${caught.constructor.name}:${caught.message}` : '放行'}`)
    expect(pattern.test(caught.message), `拒寫訊息沒有指名(期望 ${pattern}):${caught.message}`)
  }
  try {
    const home = join(base, 'home')
    mkdirSync(home)
    const env = { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', LC_ALL: 'C', GIT_AUTHOR_NAME: 'f', GIT_AUTHOR_EMAIL: 'f@example.invalid', GIT_COMMITTER_NAME: 'f', GIT_COMMITTER_EMAIL: 'f@example.invalid' }
    const gitIn = (cwd, args) => {
      const r = spawnSync('git', args, { cwd, encoding: 'utf8', env })
      if (r.status !== 0) throw new Error(`fixture git ${args.join(' ')}:${r.stderr}`)
      return r.stdout.trim()
    }
    const write = (root, rel, bytes) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), bytes) }
    // 位元組不必是真 PNG:寫回只比 sha256
    const img = (name) => Buffer.from(`png-bytes:${name}`)
    const committed = { 'a.png': img('a-old'), 'b.png': img('b-old') }
    const fresh = { 'b.png': img('b-new'), 'n.png': img('n-new') }
    let count = 0
    /**
     * 夾具:repo(HEAD 有 a、b 與核准清單)+ 已核准基準目錄(--apply 的輸出版面)。
     * tweak(ctx) 在寫完正常版面之後改它,造各種不合格。
     */
    const fixture = ({ files = ['b.png'], tweak = () => {} } = {}) => {
      count += 1
      const repo = join(base, `repo-${count}`)
      const out = join(base, `approved-${count}`)
      mkdirSync(repo)
      gitIn(repo, ['init', '-q', '-b', 'fixture'])
      for (const [file, bytes] of Object.entries(committed)) write(repo, `${CURATED_DIR}/${file}`, bytes)
      const approvals = {
        schemaVersion: 1,
        kind: 'visual-baseline-approvals',
        approvals: files.map((file) => ({
          file,
          reviewedAfterSha256: sha256(fresh[file]),
          reviewedBeforeSha256: committed[file] ? sha256(committed[file]) : null,
          userVerbatim: '可以改',
          approvedAt: '2026-12-08T12:00:00+08:00',
        })),
      }
      const listText = `${JSON.stringify(approvals, null, 2)}\n`
      write(repo, APPROVALS_PATH, listText)
      gitIn(repo, ['add', '-A'])
      gitIn(repo, ['commit', '-q', '-m', 'fixture'])
      const head = gitIn(repo, ['rev-parse', 'HEAD'])
      const approved = {
        schemaVersion: APPROVED_SCHEMA_VERSION,
        kind: APPROVED_KIND,
        generatedAt: '2026-12-08T12:00:00.000Z',
        approvals: { path: APPROVALS_PATH, sha256: sha256(Buffer.from(listText)), commit: head },
        landed: [],
        applied: files.map((file) => ({ file, beforeSha256: committed[file] ? sha256(committed[file]) : null, afterSha256: sha256(fresh[file]), approvedBy: 'user' })),
      }
      for (const file of files) write(out, `curated/${file}`, fresh[file])
      const ctx = { repo, out, head, approved, listText }
      tweak(ctx)
      writeFileSync(join(out, 'approved.json'), `${JSON.stringify(ctx.approved, null, 2)}\n`)
      return ctx
    }
    const worktree = (repo) => Object.fromEntries(['a.png', 'b.png', 'n.png'].map((file) => {
      const path = join(repo, CURATED_DIR, file)
      return [file, existsSync(path) ? sha256(readFileSync(path)) : null]
    }))
    const untouched = (ctx) => {
      expect(changedPaths(ctx.repo).length === 0, `拒寫時工作區不得有任何改動:${changedPaths(ctx.repo).join(', ')}`)
    }

    face('綠:sha256 全對 → 只寫 b.png,位元組 = 核准的新圖,a 不動,工作區改動恰好是 b', () => {
      const ctx = fixture()
      const result = writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out })
      expect(JSON.stringify(result.paths) === JSON.stringify([`${CURATED_DIR}/b.png`]), `paths 不對:${result.paths}`)
      const now = worktree(ctx.repo)
      expect(now['b.png'] === sha256(fresh['b.png']) && now['a.png'] === sha256(committed['a.png']), `工作區不對:${JSON.stringify(now)}`)
      expect(commitMessage(result, '42').includes('b.png') && commitMessage(result, '42').includes('run 42'), 'commit 訊息要列檔名與 run')
    })
    face('綠:新增場景(before = null、HEAD 沒有這張)→ 寫進新檔', () => {
      const ctx = fixture({ files: ['n.png'] })
      writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out })
      expect(worktree(ctx.repo)['n.png'] === sha256(fresh['n.png']), '新增場景要寫進去')
    })
    face('紅:approved.json 的 after sha256 不對(與已核准基準位元組、核准清單都不符)→ 拒寫並指名 b.png,工作區不動', () => {
      const ctx = fixture({ tweak: (c) => { c.approved.applied[0].afterSha256 = sha256(img('tampered')) } })
      expectRefused(() => writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out }), /b\.png:已核准基準裡這張的 sha256[\s\S]*b\.png:核准的新圖 sha256/)
      untouched(ctx)
    })
    face('紅:已核准基準裡 b.png 的位元組被換掉(approved.json 照舊)→ 拒寫並指名 b.png', () => {
      const ctx = fixture({ tweak: (c) => { writeFileSync(join(c.out, 'curated', 'b.png'), img('swapped')) } })
      expectRefused(() => writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out }), /b\.png:已核准基準裡這張的 sha256/)
      untouched(ctx)
    })
    face('紅:approved.json 記的核准清單 sha256 ≠ HEAD 那一份 → 拒寫', () => {
      const ctx = fixture({ tweak: (c) => { c.approved.approvals.sha256 = sha256(Buffer.from('other list')) } })
      expectRefused(() => writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out }), /HEAD 的核准清單 sha256/)
    })
    face('紅:approved.json 是別的 commit 驗的 → 拒寫', () => {
      const ctx = fixture({ tweak: (c) => { c.approved.approvals.commit = 'f'.repeat(40) } })
      expectRefused(() => writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out }), /不是同一棵樹/)
    })
    face('紅:分支上 b.png 已不是核准前那張 → 拒寫並指名 b.png', () => {
      const ctx = fixture()
      write(ctx.repo, `${CURATED_DIR}/b.png`, img('b-moved'))
      gitIn(ctx.repo, ['commit', '-q', '-am', 'moved'])
      ctx.approved.approvals.commit = gitIn(ctx.repo, ['rev-parse', 'HEAD'])
      writeFileSync(join(ctx.out, 'approved.json'), `${JSON.stringify(ctx.approved, null, 2)}\n`)
      expectRefused(() => writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out }), /b\.png:分支上這張/)
    })
    face('紅:已核准基準的 curated/ 多一張沒列的 → 拒寫並指名那張', () => {
      const ctx = fixture({ tweak: (c) => { write(c.out, 'curated/a.png', img('sneak')) } })
      expectRefused(() => writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out }), /curated\/ 多了 a\.png/)
      untouched(ctx)
    })
    face('紅:applied 列核准清單沒有的那張 → 拒寫並指名', () => {
      const ctx = fixture({ tweak: (c) => {
        c.approved.applied.push({ file: 'n.png', beforeSha256: null, afterSha256: sha256(fresh['n.png']), approvedBy: 'user' })
        write(c.out, 'curated/n.png', fresh['n.png'])
      } })
      expectRefused(() => writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out }), /n\.png:核准清單沒有這一筆/)
      untouched(ctx)
    })
    face('紅:檔名帶路徑(../)→ 拒寫,不寫出 curated/ 以外', () => {
      const ctx = fixture({ tweak: (c) => { c.approved.applied[0].file = '../approvals.png' } })
      expectRefused(() => writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out }), /不合格的檔名 "\.\.\/approvals\.png"/)
      untouched(ctx)
    })
    face('紅:寫回前工作區已有改動 → 不寫', () => {
      const ctx = fixture()
      write(ctx.repo, 'stray.txt', 'x')
      expectRefused(() => writeBack({ repoRoot: ctx.repo, approvedDir: ctx.out }), /寫回前工作區已有改動\(stray\.txt\)/)
      expect(worktree(ctx.repo)['b.png'] === sha256(committed['b.png']), 'b 不得被寫')
    })
    face('CLI:紅 → exit 1、::error 指名 b.png、不寫 paths;綠 → exit 0、paths 與 commit 訊息寫出', () => {
      const bad = fixture({ tweak: (c) => { c.approved.applied[0].afterSha256 = sha256(img('tampered')) } })
      const pathsOut = join(base, 'paths.txt')
      const messageOut = join(base, 'message.txt')
      const red = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--write', '--approved', bad.out, '--paths-out', pathsOut, '--message-out', messageOut, '--repo', bad.repo], { encoding: 'utf8', env })
      expect(red.status === 1, `紅應 exit 1,得到 ${red.status}:${red.stderr}`)
      expect(/^::error title=已核准基準不寫回\(BL-309\)::.*b\.png/m.test(red.stdout), `::error 沒指名 b.png:${red.stdout}`)
      expect(!existsSync(pathsOut), '紅時不得寫 paths')
      const good = fixture()
      const green = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--write', '--approved', good.out, '--paths-out', pathsOut, '--message-out', messageOut, '--repo', good.repo], { encoding: 'utf8', env: { ...env, GITHUB_RUN_ID: '7' } })
      expect(green.status === 0, `綠應 exit 0,得到 ${green.status}:${green.stderr}`)
      expect(readFileSync(pathsOut, 'utf8') === `${CURATED_DIR}/b.png\n`, `paths 不對:${readFileSync(pathsOut, 'utf8')}`)
      expect(/run 7/.test(readFileSync(messageOut, 'utf8')), 'commit 訊息要帶 run id')
      expect(/^::notice title=已核准基準寫回工作區 1 張::b\.png/m.test(green.stdout), `notice 不對:${green.stdout}`)
    })
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
  for (const line of faces) console.log(line)
  if (failed) { console.error(`✗ visual-approved-write-back selftest:${failed} 面沒照預期`); return 1 }
  console.log(`✓ visual-approved-write-back selftest:${faces.length} 面(sha256 對得上 → 只寫那幾張;對不上 / 多一張 / 清單不是那一份 / 分支已前進 / 檔名帶路徑 / 工作區不乾淨 → 拒寫並指名、工作區不動)`)
  return 0
}

const invokedDirectly = (() => { try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false } })()
if (invokedDirectly) {
  try { process.exitCode = main(process.argv.slice(2)) } catch (error) { console.error(error.message); process.exitCode = 1 }
}
