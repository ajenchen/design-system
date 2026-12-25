#!/usr/bin/env node
// Isolated meta-test for scripts/tools/apply-approved-baselines.mjs.  Writes only to a disposable fixture repository.
//
// @gate-contract
//   保證: apply-approved-baselines 只把「user 說了可以改、sha256 與 user 看到的那張相同」的新圖寫進 curated/,
//         任何一項綁定斷掉時整批拒絕且 curated/ 零變動;夾具的審核包由正式的 buildReviewPackage 建出(與 CI 上傳的版面同一份程式)
//   紅: 在隔離 git 夾具裡逐面注入:不認得的檔名 / after sha256 對不上 / 舊圖 sha256 對不上 / 審核包的圖被換過 / 審核後基準被改 /
//       核准沒有變動的圖 / 原話是問句、否定、沒有「可以改」/ 時間沒時區、在未來 / suspicious 沒寫原因 / 量不到的歸因 /
//       拍照後已提交或工作區改了預覽看得見的檔 / 拍照後改了截圖程式 import 鏈上的 scripts/lib 檔(直接與遞移)或 package-lock.json /
//       重複條目 / 空清單 / 一批混一筆壞的;說明字那一路:證不出來、沒有這一欄、證的不是這兩張、三種核准混寫
//       → 每一面都必須拋 ApprovalRefused、指名原因,而且 curated/ 的每一張位元組都與注入前相同;
//       任何一面沒照預期,本測試就紅並指名是哪一面
//   綠: 合格核准(兩張 + 一張 suspicious 附原因)必須只換那三張、讀回 sha256 相等、其餘不動、收據含原話;--dry-run 零寫入;
//       只改治理文件(非預覽可見)或不在截圖程式 import 鏈上的 scripts/lib 檔,後續 commit 不得被誤擋;第二次套用時先前已套用的圖
//       列「已套用」、不列「未核准」;真 repo 的截圖程式範圍由原始碼算出且含 openStory 那一支;全程只寫拋棄式暫存目錄、重複跑結果相同
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { ApprovalRefused, affirmativeApproval, applyApprovedBaselines, captureProgramClosure, listsBacklogId, lockDependencyEntries } from '../../tools/apply-approved-baselines.mjs'
import { isQuestion, verbatimOnRecord } from '../../lib/user-verbatim.mjs'
import { buildReviewPackage, compareToCommitted, sha256 } from '../../gates/static/visual-baseline-review-package.mjs'
import { classifyDiff, exactChangedPixels, rgbaDigest } from '../../gates/static/visual-baseline-diff-report.mjs'

const CURATED = 'infra/governance/baseline/visual/curated'
const hermetic = (home) => ({ ...process.env, HOME: home, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', LC_ALL: 'C', GIT_AUTHOR_NAME: 'f', GIT_AUTHOR_EMAIL: 'f@example.invalid', GIT_COMMITTER_NAME: 'f', GIT_COMMITTER_EMAIL: 'f@example.invalid' })
const png = (paint) => { const p = new PNG({ width: 16, height: 16 }); p.data.fill(255); paint?.(p); return PNG.sync.write(p) }
const ink = (x) => (p) => { p.data[x * 4] = 0 }

const base = realpathSync(mkdtempSync(join(tmpdir(), 'apply-approved-baselines-')))
const faces = []
const tally = { green: 0, red: 0, cli: 0, table: 0 }
const face = (name, fn, kind = 'green') => {
  tally[kind] += 1
  try { fn(); faces.push(`✓ ${name}`) } catch (error) { console.error(`✗ ${name}\n${error.stack}`); process.exitCode = 1 }
}

try {
  const home = join(base, 'home')
  mkdirSync(home)
  const env = hermetic(home)
  const gitIn = (cwd, args) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', env })
    assert.equal(r.status, 0, `fixture git ${args.join(' ')}:${r.stderr}`)
    return r.stdout.trim()
  }
  const write = (root, rel, bytes) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), bytes) }

  // 已提交基準:a(不變)/ b(要換)/ s(變了但歸因 suspicious)/ d(變了但沒人核准);c 是新增場景
  const committed = { 'a.png': png(), 'b.png': png(ink(1)), 's.png': png(ink(2)), 'd.png': png(ink(3)) }
  const fresh = { 'a.png': committed['a.png'], 'b.png': png(ink(5)), 'c.png': png(ink(6)), 's.png': png(ink(7)), 'd.png': png(ink(8)) }
  const scenarios = ['a', 'b', 'c', 's', 'd'].map((stem) => ({ id: `design-system-components-${stem}--x`, file: `${stem}.png` }))
  const verdicts = { 'a.png': 'identical', 'b.png': 'approved-change-candidate', 'c.png': 'new-scenario', 's.png': 'suspicious', 'd.png': 'approved-change-candidate' }

  // 每一面用一份全新的夾具 repo + 審核包,互不污染
  let counter = 0
  const fixture = ({ verdictOverride = {} } = {}) => {
    const repo = join(base, `repo-${++counter}`)
    mkdirSync(repo)
    gitIn(repo, ['init', '-q'])
    for (const [file, bytes] of Object.entries(committed)) write(repo, `${CURATED}/${file}`, bytes)
    write(repo, 'scripts/data/visual-assertions.json', `${JSON.stringify({ scenarios })}\n`)
    write(repo, 'packages/design-system/src/components/X/x.tsx', 'export const X = 1\n')
    write(repo, 'governance/notes.md', '# notes\n')
    // 截圖程式:visual-audit.mjs → lib/launch-browser.mjs → lib/storybook-render-health.mjs(遞移);lib/unrelated.mjs 不在鏈上
    // 截圖程式住 scripts/gates/browser/,import 照它的實際位置寫(BL-315 搬檔後)
    write(repo, 'scripts/gates/browser/visual-audit.mjs', "import { openStory } from '../../lib/launch-browser.mjs'\n// capture v1\n")
    write(repo, 'scripts/lib/launch-browser.mjs', "import { health } from './storybook-render-health.mjs'\nexport const openStory = health\n")
    write(repo, 'scripts/lib/storybook-render-health.mjs', 'export const health = 1\n')
    write(repo, 'scripts/lib/unrelated.mjs', 'export const unrelated = 1\n')
    write(repo, 'package-lock.json', '{"lockfileVersion":3,"packages":{"node_modules/playwright":{"version":"1.59.1"}}}\n')
    gitIn(repo, ['add', '-A'])
    gitIn(repo, ['commit', '-q', '-m', 'fixture'])
    const commit = gitIn(repo, ['rev-parse', 'HEAD'])
    const attributionDir = join(base, `attr-${counter}`)
    mkdirSync(attributionDir)
    const report = { oldSource: 'reference', sinceRef: 'f'.repeat(40), counts: {}, scenarios: scenarios.map((s) => ({ file: s.file, id: s.id, verdict: verdictOverride[s.file] ?? verdicts[s.file], componentCommits: [] })) }
    for (const row of report.scenarios) report.counts[row.verdict] = (report.counts[row.verdict] || 0) + 1
    writeFileSync(join(attributionDir, 'report.json'), JSON.stringify(report))
    const packageDir = join(base, `pkg-${counter}`)
    const manifest = buildReviewPackage({
      scenarios,
      readCommitted: (file) => committed[file] ?? null,
      readNew: (file) => fresh[file] ?? null,
      committedFiles: Object.keys(committed),
      attribution: { dir: attributionDir, report },
      source: { repository: 'owner/repo', runId: '1', runAttempt: '1', event: 'push', ref: 'refs/heads/fix/x', commit, referenceRef: 'f'.repeat(40), request: null },
      outDir: packageDir,
      generatedAt: '2026-10-14T00:00:00.000Z',
    })
    return { repo, packageDir, manifest }
  }
  const imageOf = (manifest, file) => manifest.images.find((image) => image.file === file)
  const entry = (manifest, file, patch = {}) => ({
    file,
    reviewedAfterSha256: imageOf(manifest, file).afterSha256,
    reviewedBeforeSha256: imageOf(manifest, file).beforeSha256 ?? null,
    userVerbatim: '這三張可以改',
    approvedAt: '2026-10-14T21:40:00+08:00',
    ...patch,
  })
  const approvals = (...entries) => ({ schemaVersion: 1, kind: 'visual-baseline-approvals', approvals: entries })
  const now = new Date('2026-10-14T14:00:00Z')
  const curatedSnapshot = (repo) => Object.fromEntries(['a.png', 'b.png', 'c.png', 's.png', 'd.png'].map((file) => {
    const path = join(repo, CURATED, file)
    return [file, existsSync(path) ? sha256(readFileSync(path)) : null]
  }))
  const refused = (name, setup, pattern) => face(`拒絕:${name}`, () => {
    const ctx = fixture(setup.fixture)
    setup.mutate?.(ctx)
    const before = curatedSnapshot(ctx.repo)
    let error = null
    try { applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: setup.approvals(ctx.manifest), now }) } catch (caught) { error = caught }
    assert.ok(error instanceof ApprovalRefused, `應拋 ApprovalRefused,得到 ${error ? error.message : '放行'}`)
    assert.match(error.message, pattern)
    assert.deepEqual(curatedSnapshot(ctx.repo), before, 'curated/ 必須一個位元組都不動')
  }, 'red')

  // ── 綠:合格核准只換被核准的那幾張 ──────────────────────────────────────────
  face('合格:b(changed)+ c(added)+ s(suspicious 附原因)→ 只換這三張、讀回相等、a / d 不動、收據含原話', () => {
    const ctx = fixture()
    const before = curatedSnapshot(ctx.repo)
    const result = applyApprovedBaselines({
      repoRoot: ctx.repo,
      packageDir: ctx.packageDir,
      approvals: approvals(entry(ctx.manifest, 'b.png'), entry(ctx.manifest, 'c.png'), entry(ctx.manifest, 's.png', { attributionCause: '共用層 tokens 改了 --layout-space(commit abcdef12)' })),
      now,
    })
    const after = curatedSnapshot(ctx.repo)
    assert.equal(after['b.png'], sha256(fresh['b.png']))
    assert.equal(after['c.png'], sha256(fresh['c.png']))
    assert.equal(after['s.png'], sha256(fresh['s.png']))
    assert.equal(after['a.png'], before['a.png'])
    assert.equal(after['d.png'], before['d.png'], '沒被核准的 d 不得被換')
    const receipt = JSON.parse(readFileSync(result.receiptPath, 'utf8'))
    assert.deepEqual(receipt.applied.map((row) => row.file), ['b.png', 'c.png', 's.png'])
    assert.equal(receipt.applied[0].userVerbatim, '這三張可以改')
    assert.deepEqual(receipt.notApproved, ['d.png'])
    assert.deepEqual(receipt.alreadyApplied, [])
    assert.equal('untouched' in receipt, false, '收據不得再用「不在這次計畫裡」一概當成沒核准')
    assert.ok(result.receiptPath.includes(`${join('.git', 'governance-runtime', 'evidence', 'visual', 'baseline-apply')}`), `收據應寫在 .git/governance-runtime/evidence/visual/baseline-apply:${result.receiptPath}`)
  })
  face('合格:--dry-run 只回傳計畫,零寫入', () => {
    const ctx = fixture()
    const before = curatedSnapshot(ctx.repo)
    const result = applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: approvals(entry(ctx.manifest, 'b.png')), dryRun: true, now })
    assert.equal(result.plan.length, 1)
    assert.equal(result.receiptPath, null)
    assert.deepEqual(curatedSnapshot(ctx.repo), before)
  })
  face('合格:拍照後只改治理文件(預覽看不見)不得被誤擋', () => {
    const ctx = fixture()
    write(ctx.repo, 'governance/notes.md', '# notes v2\n')
    gitIn(ctx.repo, ['commit', '-q', '-am', 'docs'])
    applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: approvals(entry(ctx.manifest, 'b.png')), now })
    assert.equal(curatedSnapshot(ctx.repo)['b.png'], sha256(fresh['b.png']))
  })
  face('合格:拍照後改了不在截圖程式 import 鏈上的 scripts/lib 檔,不得被誤擋(範圍是算出來的鏈,不是整個 lib/)', () => {
    const ctx = fixture()
    write(ctx.repo, 'scripts/lib/unrelated.mjs', 'export const unrelated = 2\n')
    gitIn(ctx.repo, ['commit', '-q', '-am', 'unrelated lib'])
    applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: approvals(entry(ctx.manifest, 'b.png')), now })
    assert.equal(curatedSnapshot(ctx.repo)['b.png'], sha256(fresh['b.png']))
  })
  face('合格:第二次套用 —— 先前已套用的圖列「已套用」,其餘才列「未核准」', () => {
    const ctx = fixture()
    applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: approvals(entry(ctx.manifest, 'b.png')), now })
    gitIn(ctx.repo, ['commit', '-q', '-am', 'apply b'])
    const second = applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: approvals(entry(ctx.manifest, 'c.png')), now: new Date(now.getTime() + 1000) })
    assert.deepEqual(second.receipt.applied.map((row) => row.file), ['c.png'])
    assert.deepEqual(second.receipt.alreadyApplied, ['b.png'], '先前已套用的 b 必須列「已套用」')
    assert.deepEqual(second.receipt.notApproved, ['s.png', 'd.png'], '只有還是舊圖的才列「未核准」')
    // 對已套用的圖再送一次核准:指名「已經套用過了」,不是含糊的「審核之後被改過」
    let error = null
    try { applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: approvals(entry(ctx.manifest, 'b.png')), now }) } catch (caught) { error = caught }
    assert.ok(error instanceof ApprovalRefused)
    assert.match(error.message, /已經套用過了/)
  })
  face('截圖程式範圍由原始碼算出:真 repo 的 visual-audit.mjs 鏈含 openStory 那一支與其他會載入的 lib', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../..')
    const { files, missing } = captureProgramClosure((path) => { try { return readFileSync(join(repoRoot, path), 'utf8') } catch { return null } })
    assert.deepEqual(missing, [], `visual-audit.mjs 的 import 讀不到:${missing.join(', ')}`)
    for (const required of ['scripts/gates/browser/visual-audit.mjs', 'scripts/lib/launch-browser.mjs', 'scripts/lib/storybook-render-health.mjs', 'scripts/lib/a11y-static-server.mjs', 'scripts/lib/governance-visual-baselines.mjs', 'scripts/lib/governance-runtime-evidence.mjs']) {
      assert.ok(files.includes(required), `截圖程式範圍漏了 ${required}:${files.join(', ')}`)
    }
    assert.ok(files.every((file) => file === 'scripts/gates/browser/visual-audit.mjs' || /^scripts\/lib\/.+\.mjs$/.test(file)), `範圍只能是 visual-audit.mjs 與 scripts/lib:${files.join(', ')}`)
  })

  // ── 紅:每一面都整批拒絕、curated/ 零變動 ────────────────────────────────────
  refused('不認得的檔名', { approvals: (m) => approvals({ ...entry(m, 'b.png'), file: 'nope.png' }) }, /審核包裡沒有這張圖/)
  refused('核准的 after sha256 不是審核包那張', { approvals: (m) => approvals(entry(m, 'b.png', { reviewedAfterSha256: sha256(Buffer.from('other')) })) }, /核准綁的是 user 看到的那張/)
  refused('核准的舊圖 sha256 對不上', { approvals: (m) => approvals(entry(m, 'b.png', { reviewedBeforeSha256: sha256(Buffer.from('other')) })) }, /user 看到的舊圖/)
  refused('審核包下載後被換過', { mutate: (ctx) => writeFileSync(join(ctx.packageDir, 'new', 'b.png'), png(ink(9))), approvals: (m) => approvals(entry(m, 'b.png')) }, /被換過或損毀/)
  refused('審核後已提交基準被改', { mutate: (ctx) => { write(ctx.repo, `${CURATED}/b.png`, png(ink(10))); gitIn(ctx.repo, ['commit', '-q', '-am', 'rebake elsewhere']) }, approvals: (m) => approvals(entry(m, 'b.png')) }, /審核之後被改過/)
  refused('核准一張沒有變動的圖', { approvals: (m) => approvals({ ...entry(m, 'b.png'), file: 'a.png', reviewedAfterSha256: imageOf(m, 'a.png').afterSha256, reviewedBeforeSha256: imageOf(m, 'a.png').beforeSha256 }) }, /是 unchanged,沒有東西可核准/)
  refused('原話是問句', { approvals: (m) => approvals(entry(m, 'b.png', { userVerbatim: '這張可以改嗎?' })) }, /問句/)
  refused('原話是否定', { approvals: (m) => approvals(entry(m, 'b.png', { userVerbatim: '這張不可以改' })) }, /否定/)
  refused('原話沒有「可以改」', { approvals: (m) => approvals(entry(m, 'b.png', { userVerbatim: '看起來還行' })) }, /沒有「可以改」/)
  refused('時間沒有時區', { approvals: (m) => approvals(entry(m, 'b.png', { approvedAt: '2026-10-14T21:40:00' })) }, /帶時區/)
  refused('時間在未來', { approvals: (m) => approvals(entry(m, 'b.png', { approvedAt: '2026-10-15T21:40:00+08:00' })) }, /在未來/)
  refused('suspicious 沒寫原因', { approvals: (m) => approvals(entry(m, 's.png')) }, /attributionCause 必須寫出/)
  refused('歸因量不到(dimension-mismatch)', { fixture: { verdictOverride: { 'b.png': 'dimension-mismatch' } }, approvals: (m) => approvals(entry(m, 'b.png', { attributionCause: '理由寫再多也不收,量不到就是量不到' })) }, /量不到/)
  refused('拍照後已提交預覽看得見的改動', { mutate: (ctx) => { write(ctx.repo, 'packages/design-system/src/components/X/x.tsx', 'export const X = 2\n'); gitIn(ctx.repo, ['commit', '-q', '-am', 'change ui']) }, approvals: (m) => approvals(entry(m, 'b.png')) }, /決定畫面的檔已提交了變動.*x\.tsx/)
  refused('工作區有未提交、預覽看得見的改動', { mutate: (ctx) => write(ctx.repo, 'packages/design-system/src/components/X/x.tsx', 'export const X = 3\n'), approvals: (m) => approvals(entry(m, 'b.png')) }, /工作區有未提交.*x\.tsx/)
  refused('場景清單在拍照後被改', { mutate: (ctx) => { write(ctx.repo, 'scripts/data/visual-assertions.json', '{"scenarios":[]}\n'); gitIn(ctx.repo, ['commit', '-q', '-am', 'scenarios']) }, approvals: (m) => approvals(entry(m, 'b.png')) }, /visual-assertions\.json/)
  refused('截圖程式在拍照後被改', { mutate: (ctx) => { write(ctx.repo, 'scripts/gates/browser/visual-audit.mjs', '// capture v2\n'); gitIn(ctx.repo, ['commit', '-q', '-am', 'capture']) }, approvals: (m) => approvals(entry(m, 'b.png')) }, /visual-audit\.mjs/)
  refused('拍照後提交 scripts/lib/launch-browser.mjs(截圖程式直接 import)', { mutate: (ctx) => { write(ctx.repo, 'scripts/lib/launch-browser.mjs', "import { health } from './storybook-render-health.mjs'\nexport const openStory = health + 1\n"); gitIn(ctx.repo, ['commit', '-q', '-am', 'settle frames']) }, approvals: (m) => approvals(entry(m, 'b.png')) }, /決定畫面的檔已提交了變動.*launch-browser\.mjs/)
  refused('拍照後提交遞移 import 的 scripts/lib/storybook-render-health.mjs', { mutate: (ctx) => { write(ctx.repo, 'scripts/lib/storybook-render-health.mjs', 'export const health = 2\n'); gitIn(ctx.repo, ['commit', '-q', '-am', 'health']) }, approvals: (m) => approvals(entry(m, 'b.png')) }, /storybook-render-health\.mjs/)
  refused('拍照後改了 package-lock.json(依賴版本)', { mutate: (ctx) => { write(ctx.repo, 'package-lock.json', '{"lockfileVersion":3,"packages":{"node_modules/playwright":{"version":"1.60.0"}}}\n'); gitIn(ctx.repo, ['commit', '-q', '-am', 'bump']) }, approvals: (m) => approvals(entry(m, 'b.png')) }, /package-lock\.json/)
  refused('同一張出現兩次', { approvals: (m) => approvals(entry(m, 'b.png'), entry(m, 'b.png')) }, /出現兩次/)
  refused('空清單(0 筆不是全部通過)', { approvals: () => approvals() }, /核准清單是空的/)
  refused('條目多一個不認得的欄位', { approvals: (m) => approvals(entry(m, 'b.png', { force: true })) }, /不認得的欄位:force/)
  refused('一批裡混一筆壞的 → 好的那筆也不寫', { approvals: (m) => approvals(entry(m, 'b.png'), entry(m, 'c.png', { userVerbatim: '可以改嗎' })) }, /第 2 筆.*問句/)
  refused('拍照的 commit 不在本地', { mutate: (ctx) => { const manifestPath = join(ctx.packageDir, 'manifest.json'); const m = JSON.parse(readFileSync(manifestPath, 'utf8')); m.source.commit = '0'.repeat(40); writeFileSync(manifestPath, JSON.stringify(m)) }, approvals: (m) => approvals(entry(m, 'b.png')) }, /不在本地 repo/)

  // ── 已拍板決定那一路(BL-310):綁一則 done 的待辦項,變動只來自列了該項編號的 commit ──────────────────
  // 夾具歷史:R(歸因參考)→ 決定的 commit(元件 X + 共用層 tokens,編號一個在標題、一個只在內文)→ 升版(鎖檔只動 workspace 版號)
  //          → 治理文件 → [各面注入的 commit] → 待辦正本 → C(拍照)。x.png 是決定改出來的圖,v.png 由另一個元件 Y 改、走逐張原話。
  const X_DIR = 'packages/design-system/src/components/X'
  const Y_DIR = 'packages/design-system/src/components/Y'
  const SHARED = ['packages/design-system/src/tokens', 'packages/design-system/src/patterns', 'packages/design-system/src/lib', 'packages/design-system/src/stories-helpers']
  const lockText = ({ workspace = '0.1.0', dep = '1.0.0' } = {}) => `${JSON.stringify({ name: 'root', lockfileVersion: 3, packages: { '': { name: 'root', version: workspace }, 'packages/design-system': { version: workspace }, 'node_modules/@x/design-system': { resolved: 'packages/design-system', link: true }, 'node_modules/radix': { version: dep, resolved: `https://registry.example.invalid/radix-${dep}.tgz`, integrity: `sha512-${dep}` } } }, null, 2)}\n`
  const DECIDED = '箭頭跟旁邊主圖示同粗就沒問題'
  const decidedItem = (patch = {}) => ({
    id: 'BL-270', status: 'done', doneRef: '0.1.0-beta.161', title: '下拉箭頭跟主圖示同粗',
    source: [{ date: '2026-12-06', quote: `看過查證了。${DECIDED}。`, ref: '對話 2026-12-06 00:12' }],
    evidence: [
      '2026-12-06 決定:user 先問「我們不同尺寸的icon都同粗嗎？」;決策頁寫「下拉箭頭線粗維持 1.33px」;規格 button.spec.md「下拉箭頭的尺寸」同步',
    ],
    ...patch,
  })
  const dCommitted = { 'a.png': png(), 'x.png': png(ink(1)), 'v.png': png(ink(2)) }
  const dFresh = { 'a.png': dCommitted['a.png'], 'x.png': png(ink(4)), 'v.png': png(ink(5)) }
  const dScenarios = [['a', X_DIR], ['x', X_DIR], ['v', Y_DIR]].map(([stem]) => ({ id: `design-system-components-${stem}--x`, file: `${stem}.png` }))
  const dDirs = { 'a.png': X_DIR, 'x.png': X_DIR, 'v.png': Y_DIR }
  // 肉眼看不出的變動:一個像素只差 8/255 —— pixelmatch 0.1 判 0(歸因 identical),逐像素是 1
  const faint = (base, at = 200) => (p) => { base?.(p); p.data[at * 4] = 247 }
  const decisionFixture = ({ inject = [], item = decidedItem(), decisionTouches = X_DIR, sharedDecisionCommit = true, rowPatch = {}, verdicts: verdictPatch = {}, fresh: freshPatch = {}, referenceShot = {} } = {}) => {
    // fresh = 拍照 commit 的新圖;referenceShot = 參考 commit 重拍(預設 = 已提交基準,即已提交基準沒落後參考樹)
    const freshOf = { ...dFresh, ...freshPatch }
    const referenceOf = { ...dCommitted, ...referenceShot }
    const repo = join(base, `drepo-${++counter}`)
    mkdirSync(repo)
    gitIn(repo, ['init', '-q'])
    for (const [file, bytes] of Object.entries(dCommitted)) write(repo, `${CURATED}/${file}`, bytes)
    write(repo, 'scripts/data/visual-assertions.json', `${JSON.stringify({ scenarios: dScenarios })}\n`)
    write(repo, `${X_DIR}/x.tsx`, 'export const X = 1\n')
    write(repo, `${Y_DIR}/y.tsx`, 'export const Y = 1\n')
    write(repo, 'packages/design-system/src/tokens/icon-size.ts', 'export const STROKE = 4 / 3\n')
    write(repo, '.storybook/preview.tsx', 'export default {}\n')
    write(repo, 'governance/notes.md', '# notes\n')
    write(repo, 'governance/backlog/items.json', `${JSON.stringify({ schemaVersion: 1, items: [{ ...decidedItem(), status: 'open' }] })}\n`)
    write(repo, 'scripts/gates/browser/visual-audit.mjs', '// capture v1\n')
    write(repo, 'package-lock.json', lockText())
    gitIn(repo, ['add', '-A'])
    gitIn(repo, ['commit', '-q', '-m', 'reference'])
    const reference = gitIn(repo, ['rev-parse', 'HEAD'])
    // 決定的 commit:一個編號在標題、一個只在內文(要讀完整訊息,不能只看 --oneline 的標題)
    write(repo, `${decisionTouches}/${decisionTouches === X_DIR ? 'x' : 'y'}.tsx`, 'export const STROKE_FROM_DECISION = 7 / 6\n')
    gitIn(repo, ['add', '-A'])
    gitIn(repo, ['commit', '-q', '-m', 'BL-270 下拉箭頭線粗改成跟旁邊主圖示同粗'])
    if (sharedDecisionCommit) {
      write(repo, 'packages/design-system/src/tokens/icon-size.ts', 'export const STROKE = 7 / 6\n')
      gitIn(repo, ['commit', '-q', '-am', '主圖示線粗常數', '-m', '規格核對 M1(BL-270)'])
    }
    // 不擋的兩種:升版(鎖檔只動 workspace 版號)、只改治理文件
    write(repo, 'package-lock.json', lockText({ workspace: '0.1.1' }))
    gitIn(repo, ['commit', '-q', '-am', '0.1.1:升版號'])
    write(repo, 'governance/notes.md', '# notes v2\n')
    gitIn(repo, ['commit', '-q', '-am', 'docs'])
    for (const step of inject) { step(repo); gitIn(repo, ['add', '-A']); gitIn(repo, ['commit', '-q', '-m', step.message]) }
    write(repo, 'governance/backlog/items.json', `${JSON.stringify({ schemaVersion: 1, items: [item] })}\n`)
    gitIn(repo, ['commit', '-q', '-am', 'backlog'])
    const commit = gitIn(repo, ['rev-parse', 'HEAD'])
    const oneline = (paths) => gitIn(repo, ['log', '--oneline', `${reference}..${commit}`, '--', ...paths]).split('\n').filter(Boolean).slice(0, 8)
    const report = {
      oldSource: 'reference', sinceRef: reference, counts: {},
      scenarios: dScenarios.map((s) => {
        // 與 visual-baseline-diff-report.mjs 同一套量法:參考重拍 → 新圖
        const oldPng = PNG.sync.read(referenceOf[s.file]), newPng = PNG.sync.read(freshOf[s.file])
        const measured = classifyDiff(oldPng, newPng)
        const verdict = verdictPatch[s.file] ?? (measured.verdict === 'content-change' ? 'approved-change-candidate' : measured.verdict)
        return { file: s.file, id: s.id, verdict, pct: measured.pct, exactChangedPixels: exactChangedPixels(oldPng, newPng), oldRgbaSha256: rgbaDigest(oldPng), newRgbaSha256: rgbaDigest(newPng), componentDir: dDirs[s.file], componentCommits: oneline([dDirs[s.file]]), sharedLayerCommits: oneline(SHARED), ...(rowPatch[s.file] || {}) }
      }),
    }
    for (const row of report.scenarios) report.counts[row.verdict] = (report.counts[row.verdict] || 0) + 1
    const attributionDir = join(base, `dattr-${counter}`)
    mkdirSync(attributionDir)
    writeFileSync(join(attributionDir, 'report.json'), JSON.stringify(report))
    const packageDir = join(base, `dpkg-${counter}`)
    const manifest = buildReviewPackage({
      scenarios: dScenarios,
      readCommitted: (file) => dCommitted[file] ?? null,
      readNew: (file) => freshOf[file] ?? null,
      committedFiles: Object.keys(dCommitted),
      attribution: { dir: attributionDir, report },
      source: { repository: 'owner/repo', runId: '2', runAttempt: '1', event: 'push', ref: 'refs/heads/fix/x', commit, referenceRef: reference, request: null },
      outDir: packageDir,
      generatedAt: '2026-12-07T00:00:00.000Z',
    })
    return { repo, packageDir, manifest, reference, commit, report }
  }
  const step = (message, fn) => Object.assign(fn, { message })
  const decisionEntry = (manifest, file, decision = {}) => ({
    file,
    reviewedAfterSha256: imageOf(manifest, file).afterSha256,
    reviewedBeforeSha256: imageOf(manifest, file).beforeSha256 ?? null,
    decision: { backlogId: 'BL-270', userVerbatim: DECIDED, ...decision },
  })
  const dSnapshot = (repo) => Object.fromEntries(Object.keys(dCommitted).map((file) => [file, sha256(readFileSync(join(repo, CURATED, file)))]))
  const dRefused = (name, { fixture: options, approvals: build }, pattern) => face(`拒絕(決定路):${name}`, () => {
    const ctx = decisionFixture(options)
    const before = dSnapshot(ctx.repo)
    let error = null
    try { applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: (build || ((m) => approvals(decisionEntry(m, 'x.png'))))(ctx.manifest), now }) } catch (caught) { error = caught }
    assert.ok(error instanceof ApprovalRefused, `應拋 ApprovalRefused,得到 ${error ? error.message : '放行'}`)
    assert.match(error.message, pattern)
    assert.match(error.message, /照舊要 user 逐張說「可以改」|不認得的欄位/, '決定路拒絕要指明「照舊逐張給 user」')
    assert.deepEqual(dSnapshot(ctx.repo), before, 'curated/ 必須一個位元組都不動')
  }, 'red')

  face('合格(決定路):只由 BL-270 的 commit 改出來的圖 → 套用;同一份清單的逐張原話照舊;升版鎖檔與治理文件不擋;收據記決定出處', () => {
    const ctx = decisionFixture()
    const result = applyApprovedBaselines({
      repoRoot: ctx.repo,
      packageDir: ctx.packageDir,
      approvals: approvals(decisionEntry(ctx.manifest, 'x.png'), entry(ctx.manifest, 'v.png', { userVerbatim: '這張可以改', approvedAt: '2026-12-06T21:40:00+08:00' })),
      now: new Date('2026-12-07T00:00:00Z'),
    })
    const after = dSnapshot(ctx.repo)
    assert.equal(after['x.png'], sha256(dFresh['x.png']))
    assert.equal(after['v.png'], sha256(dFresh['v.png']))
    assert.equal(after['a.png'], sha256(dCommitted['a.png']))
    const receipt = JSON.parse(readFileSync(result.receiptPath, 'utf8'))
    const x = receipt.applied.find((row) => row.file === 'x.png')
    const v = receipt.applied.find((row) => row.file === 'v.png')
    assert.equal(x.approvedBy, 'decision')
    assert.equal(x.userVerbatim, DECIDED)
    assert.equal(x.approvedAt, null)
    assert.equal(x.decision.backlogId, 'BL-270')
    assert.equal(x.decision.verbatimFoundIn, 'governance/backlog/items.json BL-270.source[0].quote')
    assert.equal(x.decision.referenceCommit, ctx.reference)
    assert.deepEqual(x.decision.commits.map((c) => c.subject), ['主圖示線粗常數', 'BL-270 下拉箭頭線粗改成跟旁邊主圖示同粗'], '兩個決定的 commit 都記(編號只在內文的那個也算)')
    assert.equal(v.approvedBy, 'user-verbatim')
    assert.equal(v.decision, null)
  })
  face('合格(決定路):原話取自第二則 source[].quote 句中的一個完整子句', () => {
    const ctx = decisionFixture({ item: decidedItem({ evidence: [], source: [{ date: '2026-12-05', quote: '我先看看', ref: '對話' }, { date: '2026-12-06', quote: `好,${DECIDED},照乙做`, ref: '對話' }] }) })
    const result = applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: approvals(decisionEntry(ctx.manifest, 'x.png')), now })
    assert.equal(result.receipt.applied[0].decision.verbatimFoundIn, 'governance/backlog/items.json BL-270.source[1].quote')
  })
  face('合格(決定路):肉眼看不出的決定改動(歸因 identical = 感知門檻下 0、逐像素有變)→ 套用(規格核對必修 1)', () => {
    const faintX = png(faint(ink(1)))
    const ctx = decisionFixture({ fresh: { 'x.png': faintX } })
    const image = imageOf(ctx.manifest, 'x.png')
    const row = ctx.report.scenarios.find((candidate) => candidate.file === 'x.png')
    assert.equal(image.status, 'changed', '審核包逐像素比:有變')
    assert.equal(image.perceptualPct, 0, '感知差異 0')
    assert.equal(row.verdict, 'identical', '歸因判 identical(對照組:確實落在必修 1 那一格)')
    assert.equal(row.exactChangedPixels, 1)
    const result = applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: approvals(decisionEntry(ctx.manifest, 'x.png')), now })
    assert.equal(sha256(readFileSync(join(ctx.repo, CURATED, 'x.png'))), sha256(faintX))
    assert.equal(result.receipt.applied[0].approvedBy, 'decision')
  })

  dRefused('區間裡混一個沒列編號、改了同一個元件的 commit(歸因範圍內)', { fixture: { inject: [step('X 另一個修正', (repo) => write(repo, `${X_DIR}/x.tsx`, 'export const STROKE_FROM_DECISION = 7 / 6\nexport const OTHER = 1\n'))] } }, /歸因範圍內還有沒列 BL-270 的 commit.*X 另一個修正.*x\.tsx/)
  dRefused('區間裡混一個沒列編號、改了別的預覽看得見的檔(歸因範圍外)', { fixture: { inject: [step('preview 換佈景', (repo) => write(repo, '.storybook/preview.tsx', 'export default { theme: 1 }\n'))] } }, /區間裡還有沒列 BL-270 的 commit 改了別的決定畫面的檔.*preview\.tsx/)
  dRefused('區間裡混一個沒列編號的第三方依賴升版(鎖檔 node_modules/ 條目變了)', { fixture: { inject: [step('radix 升版', (repo) => write(repo, 'package-lock.json', lockText({ workspace: '0.1.1', dep: '2.0.0' })))] } }, /區間裡還有沒列 BL-270 的 commit.*radix 升版.*package-lock\.json/)
  dRefused('區間裡混一個沒列編號、改了 vite 設定的 commit', { fixture: { inject: [step('vite alias', (repo) => write(repo, 'vite.config.ts', 'export default {}\n'))] } }, /vite\.config\.ts/)
  dRefused('待辦項不是 done', { fixture: { item: decidedItem({ status: 'in-progress' }) } }, /BL-270 狀態是 in-progress,不是 done/)
  dRefused('原話不在案(AI 轉述,不是逐字)', { approvals: (m) => approvals(decisionEntry(m, 'x.png', { userVerbatim: '箭頭跟主圖示一樣粗就好' })) }, /原話不在該項/)
  dRefused('原話是從一句話裡截出來的半句', { approvals: (m) => approvals(decisionEntry(m, 'x.png', { userVerbatim: '同粗就沒問題' })) }, /原話不在該項/)
  dRefused('原話只在 evidence 的引號裡(決策頁的 AI 文字)', { approvals: (m) => approvals(decisionEntry(m, 'x.png', { userVerbatim: '下拉箭頭線粗維持 1.33px' })) }, /原話不在該項 source/)
  dRefused('原話只在 evidence 的「user 回「…」」裡(evidence 是 AI 寫的紀錄,一律不算原話)', { fixture: { item: decidedItem({ source: [], evidence: [`user 回「${DECIDED}」`] }) } }, /原話不在該項 source/)
  dRefused('原話是問句(即使逐字在 source)', { fixture: { item: decidedItem({ source: [{ date: '2026-12-06', quote: '我們不同尺寸的icon都同粗嗎？', ref: '對話' }] }) }, approvals: (m) => approvals(decisionEntry(m, 'x.png', { userVerbatim: '我們不同尺寸的icon都同粗嗎？' })) }, /是問句,不算拍板/)
  dRefused('原話本身不是問句,但它在 source 裡所在的那一句是(「…,對吧？」)', { fixture: { item: decidedItem({ source: [{ date: '2026-12-06', quote: `${DECIDED},對吧？`, ref: '對話' }] }) } }, /所在的那一句是問句/)
  // 不存在的編號用拼接寫:字面的三位數編號會被 scripts/generators/backlog.mjs 的單一住處掃描當成「指向不存在的待辦」
  const missingId = ['BL', '999'].join('-')
  dRefused('待辦正本裡沒有這一項', { approvals: (m) => approvals(decisionEntry(m, 'x.png', { backlogId: missingId })) }, new RegExp(`沒有 ${missingId}`))
  dRefused('決定的 commit 沒碰這張的歸因範圍(改的是別的元件)', { fixture: { decisionTouches: Y_DIR, sharedDecisionCommit: false } }, /證不出這張的變動是這個決定造成的/)
  dRefused('參考重拍 → 新圖 逐像素沒變(變動不是區間內的 commit 造成的)', { fixture: { referenceShot: { 'x.png': dFresh['x.png'] } } }, /逐像素變動數.*是 0/)
  dRefused('舊版歸因列沒有逐像素欄位', { fixture: { rowPatch: { 'x.png': { exactChangedPixels: undefined, oldRgbaSha256: undefined, newRgbaSha256: undefined } } } }, /逐像素變動數.*是 null/)
  dRefused('歸因比的新圖不是審核包這張新圖', { fixture: { rowPatch: { 'x.png': { newRgbaSha256: rgbaDigest(PNG.sync.read(dFresh['v.png'])) } } } }, /歸因比的新圖不是審核包這張新圖/)
  dRefused('歸因判 suspicious 不收(決定路不吃 attributionCause)', { fixture: { verdicts: { 'x.png': 'suspicious' } } }, /歸因判 suspicious/)
  dRefused('已提交基準落後參考樹', { fixture: { referenceShot: { 'x.png': png(ink(9)) } } }, /已提交基準與參考重拍不是逐像素相同/)
  dRefused('已提交基準只在感知門檻下落後參考樹(感知差異% 兩邊相等也擋)', { fixture: { referenceShot: { 'x.png': png(faint(ink(1))) } } }, /已提交基準與參考重拍不是逐像素相同/)
  dRefused('審核包的 attribution/report.json 被換過(與 manifest 對不上)', {
    fixture: {},
    approvals: (m) => {
      // 下載後只改報告、不改 manifest:把 x 的結論改成另一種決定路收的(夾具量出來的是 approved-change-candidate)
      const reportPath = join(base, `dattr-${counter}`, 'report.json')
      const packaged = join(base, `dpkg-${counter}`, 'attribution', 'report.json')
      const report = JSON.parse(readFileSync(reportPath, 'utf8'))
      const row = report.scenarios.find((candidate) => candidate.file === 'x.png')
      assert.equal(row.verdict, 'approved-change-candidate', '對照組:竄改前後的值要不同')
      row.verdict = 'within-budget'
      writeFileSync(packaged, JSON.stringify(report))
      return approvals(decisionEntry(m, 'x.png'))
    },
  }, /attribution\/report\.json 與 manifest 這一張的歸因對不上/)
  dRefused('歸因列的 commit 與本機 git 算的對不上', { fixture: { rowPatch: { 'x.png': { componentCommits: [] } } } }, /與本機 git 在 .* 算出來的對不上/)
  dRefused('一筆同時帶 decision 與 userVerbatim(兩種核准混用)', { approvals: (m) => approvals({ ...decisionEntry(m, 'x.png'), userVerbatim: '可以改' }) }, /不認得的欄位:userVerbatim/)
  refused('拍照後提交了路徑含非 ASCII 的預覽可見檔(git 預設會把路徑加引號跳脫)', { mutate: (ctx) => { write(ctx.repo, 'packages/design-system/src/components/X/範例.tsx', 'export const Y = 1\n'); gitIn(ctx.repo, ['add', '-A']); gitIn(ctx.repo, ['commit', '-q', '-m', 'unicode path']) }, approvals: (m) => approvals(entry(m, 'b.png')) }, /決定畫面的檔已提交了變動.*範例\.tsx/)

  face('決定路判定表:原話在案(只認 source、完整子句、所在句非問句)、感知差異% 對照組、編號比對、鎖檔只看第三方條目、問句', () => {
    const item = decidedItem()
    assert.equal(verbatimOnRecord(item, DECIDED).ok, true)
    for (const no of ['同粗就沒問題', '箭頭跟旁邊主圖示同粗', '下拉箭頭的尺寸', '', '箭頭跟旁邊主圖示同粗就沒問題啦']) assert.equal(verbatimOnRecord(item, no).ok, false, no)
    assert.equal(verbatimOnRecord({ source: [{ quote: '不可以改' }] }, '可以改').ok, false, '「不可以改」不能截成「可以改」')
    assert.equal(verbatimOnRecord({ source: [{ quote: '可以改' }] }, '可以改').ok, true)
    // evidence 是 AI 寫的紀錄:任何寫法的引號都不算 user 原話(規格核對必修 2 的探針原句 + BL-015 evidence 真例的寫法)
    for (const [text, quoted] of [
      ['AI 建議「可以改」', '可以改'],
      ['user 2026-12-06 00:12「可以改」', '可以改'],
      ['user 回「可以改」', '可以改'],
      ['user 2026-11-28 核准 C 時決策頁寫的「線粗維持 1.33px(跟主圖示同粗)」', '線粗維持 1.33px(跟主圖示同粗)'],
      ['AI 回 user「箭頭改成跟主圖示同粗」', '箭頭改成跟主圖示同粗'],
      ['user 不同意「把箭頭改細」', '把箭頭改細'],
      ['user 2026-11-29 深夜對 H7 AI 推導「按鈕不能中鍵開新分頁」', '按鈕不能中鍵開新分頁'],
    ]) assert.equal(verbatimOnRecord({ status: 'done', evidence: [text] }, quoted).ok, false, `evidence 不算原話:${text}`)
    assert.equal(verbatimOnRecord({ source: [{ quote: `${DECIDED},對吧？` }] }, DECIDED).ok, false, '所在那一句是問句')
    assert.equal(verbatimOnRecord({ source: [{ quote: `這是什麼？${DECIDED}。` }] }, DECIDED).ok, true, '別句的問號不連坐')
    assert.equal(verbatimOnRecord({ source: [{ quote: `${DECIDED}？` }] }, DECIDED).ok, false, '只問過、沒講定')
    assert.deepEqual(verbatimOnRecord({ source: [{ quote: `${DECIDED}？` }, { quote: DECIDED }] }, DECIDED), { ok: true, where: 'source[1].quote', index: 1 }, '先問後答:答的那一則算,出處指到答的那一則')
    // 感知差異% 是代理(M37):已提交基準在門檻下落後參考樹時,兩邊的感知差異% 相等 —— 舊判法會放行,所以改成直接比像素指紋
    const lagging = png(faint(ink(1)))
    assert.equal(compareToCommitted(dCommitted['x.png'], dFresh['x.png']).perceptualPct, compareToCommitted(lagging, dFresh['x.png']).perceptualPct, '對照組:門檻下的落後,感知差異% 相等')
    assert.notEqual(rgbaDigest(PNG.sync.read(dCommitted['x.png'])), rgbaDigest(PNG.sync.read(lagging)), '像素指紋分得出')
    assert.equal(listsBacklogId('合回 ui 包(BL-270 下拉箭頭、BL-272)', 'BL-270'), true)
    assert.equal(listsBacklogId('x\n\n規格核對 M1(BL-270)', 'BL-270'), true)
    // 多一碼的編號用接的:寫成完整編號會被待辦檢查當成引用不存在的項
    for (const no of [`${'BL-270'}1 別的`, 'BL-27 別的', 'XBL-270', 'BL-NEW-270', '']) assert.equal(listsBacklogId(no, 'BL-270'), false, no)
    assert.equal(listsBacklogId('BL-270', 'BL-270.*'), false, '編號不合格式不比')
    assert.deepEqual(lockDependencyEntries(lockText({ workspace: '0.1.0' })), lockDependencyEntries(lockText({ workspace: '9.9.9' })), '只改 workspace 版號 = 第三方條目相同')
    assert.notDeepEqual(lockDependencyEntries(lockText()), lockDependencyEntries(lockText({ dep: '2.0.0' })), '第三方版本變了 = 不同')
    assert.equal(lockDependencyEntries('not json'), null)
    for (const q of ['可以嗎?', '這樣對嗎', '同粗？', '你覺得呢']) assert.equal(isQuestion(q), true, q)
    assert.equal(isQuestion(DECIDED), false)
  }, 'table')

  // ── 只有說明字變那一路(BL-1033):歸因逐像素證出元件沒變 → 不用 user 看;證不出來、證的不是這兩張 → 照舊 user 逐張說 ──────
  // 沿用決定路的夾具(x.png 有參考重拍可比);證明怎麼算、怎麼會證不出來 = visual-baseline-diff-report.mjs --selftest「只有說明字變」
  const PROOF = { proven: true, blocks: [{ old: { x: 0, y: 8, w: 16, h: 8 }, new: { x: 0, y: 6, w: 16, h: 8 }, movedY: -2, floating: false }], captions: { old: [{ x: 0, y: 0, w: 16, h: 4 }], new: [{ x: 0, y: 0, w: 12, h: 4 }] }, changedPixels: 12 }
  const captionRow = (patch = {}) => ({ rowPatch: { 'x.png': { captionOnly: PROOF, ...patch } } })
  const captionEntry = (manifest, file, patch = {}) => ({ file, reviewedAfterSha256: imageOf(manifest, file).afterSha256, reviewedBeforeSha256: imageOf(manifest, file).beforeSha256 ?? null, captionOnly: true, ...patch })
  const cRefused = (name, { fixture: options = captionRow(), approvals: build, mutate }, pattern) => face(`拒絕(說明字那一路):${name}`, () => {
    const ctx = decisionFixture(options)
    mutate?.(ctx)
    const before = dSnapshot(ctx.repo)
    let error = null
    try { applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: (build || ((m) => approvals(captionEntry(m, 'x.png'))))(ctx.manifest), now }) } catch (caught) { error = caught }
    assert.ok(error instanceof ApprovalRefused, `應拋 ApprovalRefused,得到 ${error ? error.message : '放行'}`)
    assert.match(error.message, pattern)
    assert.deepEqual(dSnapshot(ctx.repo), before, 'curated/ 必須一個位元組都不動')
  }, 'red')
  face('合格(說明字那一路):歸因證出只有說明字變 → 套用;沒有 user 原話也不編一句;同一份清單的另外兩種照舊', () => {
    const ctx = decisionFixture(captionRow())
    const result = applyApprovedBaselines({ repoRoot: ctx.repo, packageDir: ctx.packageDir, approvals: approvals(captionEntry(ctx.manifest, 'x.png'), entry(ctx.manifest, 'v.png', { userVerbatim: '這張可以改', approvedAt: '2026-10-14T21:40:00+08:00' })), now })
    const after = dSnapshot(ctx.repo)
    assert.equal(after['x.png'], sha256(dFresh['x.png']))
    assert.equal(after['v.png'], sha256(dFresh['v.png']))
    assert.equal(after['a.png'], sha256(dCommitted['a.png']))
    const [x, v] = JSON.parse(readFileSync(result.receiptPath, 'utf8')).applied
    assert.deepEqual([x.approvedBy, x.userVerbatim, x.approvedAt, x.decision], ['caption-only', null, null, null])
    assert.deepEqual(x.captionOnly, PROOF, '收據記每一塊元件移了多少、哪幾段說明字變了')
    assert.deepEqual([v.approvedBy, v.captionOnly], ['user-verbatim', null])
  })
  cRefused('歸因說元件變了', { fixture: captionRow({ captionOnly: { proven: false, reason: '第 1 塊範例裡有 3 個像素不同' } }) }, /沒有證出「只有說明字變」:第 1 塊範例裡有 3 個像素不同 → 這張照舊要 user 逐張說「可以改」/)
  cRefused('舊版歸因沒有這一欄', { fixture: captionRow({ captionOnly: undefined }) }, /沒有證出「只有說明字變」:沒有這一欄/)
  cRefused('證明裡 0 塊元件(不是「元件沒變」)', { fixture: captionRow({ captionOnly: { ...PROOF, blocks: [] } }) }, /沒有列出任何一塊元件/)
  cRefused('proven 寫成字串', { fixture: captionRow({ captionOnly: { ...PROOF, proven: 'true' } }) }, /沒有證出「只有說明字變」/)
  cRefused('證明講的新圖不是審核包這張', { fixture: captionRow({ newRgbaSha256: rgbaDigest(PNG.sync.read(dFresh['v.png'])) }) }, /歸因比的新圖不是審核包這張新圖/)
  cRefused('已提交基準落後參考樹(證的是參考重拍 → 新圖)→ 拒絕並說下一步:參考版指到那張舊圖當時的版本', { fixture: { ...captionRow(), referenceShot: { 'x.png': png(ink(9)) } } }, /已提交基準與參考重拍不是逐像素相同.*reference_ref 指到這張舊圖當時的版本/)
  cRefused('歸因判 suspicious', { fixture: { ...captionRow(), verdicts: { 'x.png': 'suspicious' } } }, /歸因判 suspicious/)
  cRefused('下載後把報告改成「證得出」,manifest 沒有', {
    fixture: {},
    mutate: (ctx) => {
      const path = join(ctx.packageDir, 'attribution', 'report.json')
      const report = JSON.parse(readFileSync(path, 'utf8'))
      report.scenarios.find((row) => row.file === 'x.png').captionOnly = PROOF
      writeFileSync(path, JSON.stringify(report))
    },
  }, /attribution\/report\.json 與 manifest 這一張的歸因對不上/)
  cRefused('審核包沒有歸因報告', { mutate: (ctx) => renameSync(join(ctx.packageDir, 'attribution', 'report.json'), join(ctx.packageDir, 'attribution', 'moved-away.json')) }, /審核包沒有 attribution\/report\.json/)
  cRefused('captionOnly 不是 true', { approvals: (m) => approvals(captionEntry(m, 'x.png', { captionOnly: 'yes' })) }, /captionOnly 只收 true/)
  cRefused('一筆同時帶 captionOnly 與 userVerbatim', { approvals: (m) => approvals(captionEntry(m, 'x.png', { userVerbatim: '可以改' })) }, /不認得的欄位:userVerbatim/)
  cRefused('一筆同時帶 captionOnly 與 decision', { approvals: (m) => approvals({ ...decisionEntry(m, 'x.png'), captionOnly: true }) }, /不認得的欄位:captionOnly/)
  cRefused('一批裡混一張證不出來的 → 證得出的那張也不寫', { approvals: (m) => approvals(captionEntry(m, 'x.png'), captionEntry(m, 'v.png')) }, /v\.png.*沒有證出「只有說明字變」/)

  // ── CLI 真的會跑(被 import 時不跑的守衛若失效,CLI 會靜默 exit 0 —— 那是假綠)────────────────
  face('CLI:以路徑呼叫時真的執行,缺檔 → exit 1 並指名', () => {
    const r = spawnSync(process.execPath, ['--', 'scripts/tools/apply-approved-baselines.mjs', '--package', join(base, 'nope'), '--approvals', join(base, 'nope.json')], { cwd: join(dirname(fileURLToPath(import.meta.url)), '../../..'), encoding: 'utf8' })
    assert.equal(r.status, 1, `CLI 應 exit 1,得到 ${r.status}:${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /核准清單 不在/)
  }, 'cli')

  // ── 原話判準的判定表(同一張表兩面:肯定的放行、問句 / 否定的擋下)────────────────
  face('原話判準:肯定放行、問句 / 否定 / A-不-A 擋下', () => {
    for (const ok of ['可以改', '這三張可以改', '不錯,可以改', '1、3 可以改,2 不可以改', '可以改。', '可以改,你為什麼還沒改?']) assert.equal(affirmativeApproval(ok).ok, true, ok)
    for (const no of ['可以改嗎?', '這些都可以改?', '可以改了吧?', '不可以改', '可不可以改', '我不覺得可以改', '沒說可以改', '', 'OK 換吧']) assert.equal(affirmativeApproval(no).ok, false, no)
  }, 'table')
} finally {
  rmSync(base, { recursive: true, force: true })
}

for (const line of faces) console.log(line)
if (process.exitCode) console.error('✗ apply-approved-baselines meta-test 有面沒照預期')
else console.log(`✓ apply-approved-baselines meta-test:${faces.length} 面全照預期(綠 ${tally.green} 面 / 紅 ${tally.red} 面 / CLI ${tally.cli} 面 / 原話判定表 ${tally.table} 面)`)
