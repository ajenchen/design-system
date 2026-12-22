#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/scenario-definition.md#Scenario B 「兩者出自同一個 mirror 產生器,同版本逐位元相同(`package-lock.json` 除外)」 sha:480ed6c4c496
 * test-product-template-init.mjs — 產品 repo 兩個入口的等價閘(clean-room 差分比對)
 *
 * @gate-contract
 *   保證: 用 release 的同一個打包方式(`npm pack ./packages/design-system --ignore-scripts`)打出套件、解開,執行**解出來的**
 *         cli-init.mjs(bin qijenchen-ds-init)寫出樹 B;它與 GitHub 範本 repo 的產生器 buildPublishedTemplateMirror()
 *         寫出的樹 A 路徑、位元組、執行位逐檔相同,檔數不低於 MIN_FILES;唯一多的 package-lock.json 逐位元等於相依鎖正本產出的那一份(BL-592);B 的 scaffold 樹雜湊(release 的
 *         product-template-scaffold-lock.mjs 以嚴格模式盤點 B 算出的 staticTreeSha256)等於 A 的。
 *         init 的輸出(不帶 --setup)印「在專案資料夾重開 Claude Code、選信任」的提示(BL-119)。
 *         --setup(BL-119):PATH 只放記錄呼叫的 git / npm 替身(真的 git / npm 找不到、不連網)——
 *           新資料夾:替身依序收到 git init → npm install --package-lock-only --no-audit --no-fund → npm run setup:all、
 *           三步都在目標資料夾裡跑、exit 0、寫出的樹仍與 A 相同、也印重開提示;只有 .git 的資料夾:跳過 git init,只收到後兩步。
 *   紅: 打包後的 payload 與 mirror 不同(漏檔 / 多檔 / 內容或執行位不同,逐檔指名)、init 非 0 結束、檔數低於下限、
 *       沒印重開提示、--setup 的步驟順序 / 資料夾 / 結束碼 / 樹不對 → exit 1。
 *       對照組每次都跑,任一面沒有照預期紅 = 這支閘量不到它要量的事 → exit 1:
 *         (a) 解出的套件裡改壞一個 blob → init 非 0 結束,事先建好的空資料夾維持空、還不存在的資料夾沒有被建立;
 *         (b) 目標資料夾不是空的 → init 拒絕,原有的檔逐位元不變、沒有多出任何檔;
 *         (c) init 成功後刪掉 B 的 .npmrc(npm pack 會丟掉的 dotfile)並拿掉一個檔的執行位 → 比對恰好指名這兩項;
 *         (d) --setup 時替身讓第 2 步(npm install --package-lock-only)回 23 → init 以 23 結束、npm run setup:all 沒有被呼叫、
 *             輸出指名卡在第 2/3 步並列出從這一步接著跑的指令;
 *         (e) 解出的套件放進消費端 node_modules 後多放一個 lock 沒登記的檔 → setup 盤點以「not exactly closed by its lock」擋。
 *         消費端 setup:all 的治理 corpus 盤點(setup-governance.mjs materializeInstalledCheckerClosure)直接對解出來的套件跑、必過
 *         (BL-196:0.1.0-beta.158 的 CI 全綠,消費端 setup:all 卻一律 GOV-SETUP-001 —— 這段從沒對真正的套件跑過)。
 *   綠: 主比對 0 差異、只有 .git 的資料夾可以 init 且結果與 A 相同、--setup 兩種資料夾都照上面、消費端 setup 盤點對真套件通過、
 *       五個對照組都照預期紅 → exit 0。
 *   儀器失效(exit 2): npm pack 沒有恰好產出一個 tgz、解開後缺 cli-init.mjs 或 product-template/manifest.json —— 不讀成通過。
 *
 * 不需網路、不需 storybook;有 dist 就一起打包(CI 在 build:lib 之後跑,與 release 同形),沒有也不影響判定。
 * --setup 的替身是 /bin/sh 小腳本(只用 shell 內建指令),所以這幾項只在 macOS / Linux 跑得起來(CI 與發版都是 Linux)。
 * 也是夜間 harness governance-script-remainder 套件的成員(infra/governance/providers/harness-source-inventory.json):
 * 子行程只用 Node(`--` 之後接出處可審的腳本路徑),tgz 以 Node 內建 zlib 解開、不呼叫系統 tar —— harness 只放行審過的執行檔。
 * 用法:node scripts/tests/test-product-template-init.mjs
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { buildMirrorQuietly, inventoryPayloadTree, productTemplateDependencyLockText } from '../generators/build-product-template-payload.mjs'
import { buildProductTemplateScaffoldLock, scaffoldTreeSha256 } from '../product-template-scaffold-lock.mjs'
import { materializeInstalledCheckerClosure } from '../setup-governance.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const NPM_CLI = join(REPO_ROOT, 'node_modules/npm/bin/npm-cli.js')
// 現況 162 檔(0.1.0-beta.156)。下限只擋「兩邊一起變空 / 少一大塊仍相等」的假綠;正常增刪不必動它。
const MIN_FILES = 120
const INSTRUMENT_FAIL = 2
const PACKAGE_LOCK = 'package-lock.json'
// init 建好時一定要印的提示(cli-init.mjs printReopenNotice)裡的固定字串。
const REOPEN_NOTICE = '在專案資料夾重開 Claude Code'
// --setup 依序要跑的三步(cli-init.mjs setupSteps;只有 .git 的資料夾沒有第一步)。
const SETUP_GIT_INIT = 'git init'
const SETUP_LOCK = 'npm install --package-lock-only --no-audit --no-fund'
const SETUP_ALL = 'npm run setup:all'
// git / npm 的替身:記下「目前資料夾<TAB>名字 參數…」,不做任何事;DS_INIT_STANDIN_FAIL 指名的那一步回 23。
// 只用 shell 內建指令(printf / pwd / [),PATH 只放替身資料夾也跑得起來 —— 真的 git / npm 因此找不到。
const STANDIN_FAIL_STATUS = 23
const STANDIN_SCRIPT = [
  '#!/bin/sh',
  'step="${0##*/} $*"',
  'printf \'%s\\t%s\\n\' "$(pwd -P)" "$step" >> "$DS_INIT_STANDIN_LOG"',
  `if [ "$step" = "$DS_INIT_STANDIN_FAIL" ]; then exit ${STANDIN_FAIL_STATUS}; fi`,
  'exit 0',
  '',
].join('\n')

class InstrumentError extends Error {}

/** A 與 B 逐檔比對:回傳 [{ kind, path }](空 = 相同)。kind:缺 / 多 / 內容 / 執行位。 */
export function compareTrees(expectedEntries, actualEntries) {
  const actual = new Map(actualEntries.map((entry) => [entry.path, entry]))
  const expected = new Map(expectedEntries.map((entry) => [entry.path, entry]))
  const drift = []
  for (const [path, entry] of expected) {
    const seen = actual.get(path)
    if (!seen) drift.push({ kind: '缺', path })
    else if (seen.sha256 !== entry.sha256) drift.push({ kind: '內容', path })
    else if (seen.mode !== entry.mode) drift.push({ kind: '執行位', path })
  }
  for (const path of actual.keys()) if (!expected.has(path)) drift.push({ kind: '多', path })
  return drift
}

/**
 * npm pack 打出的 tgz 解到 destination:只收一般檔與資料夾,路徑一律在 package/ 底下;
 * symlink / hardlink / 其他型別 / 跑出 package/ 的路徑 → 儀器失效(release BOM 同樣不收這些)。
 * ustar 的 prefix 欄與 pax 的 path 記錄都認(長路徑);不呼叫系統 tar。
 */
export function extractNpmTarball(tarballBytes, destination) {
  const archive = gunzipSync(tarballBytes)
  const field = (block, start, length) => block.subarray(start, start + length).toString('utf8').replace(/\0[\s\S]*$/, '')
  const octal = (block, start, length) => Number.parseInt(field(block, start, length).trim() || '0', 8)
  let offset = 0
  let paxPath = null
  let files = 0
  while (offset + 512 <= archive.length) {
    const header = archive.subarray(offset, offset + 512)
    offset += 512
    if (header.every((byte) => byte === 0)) break
    const size = octal(header, 124, 12)
    const type = header[156] === 0 ? '0' : String.fromCharCode(header[156])
    const body = archive.subarray(offset, offset + size)
    offset += Math.ceil(size / 512) * 512
    if (type === 'x' || type === 'g') {
      const record = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))
      if (type === 'x' && record) paxPath = record[1]
      continue
    }
    const prefix = field(header, 345, 155)
    const name = field(header, 0, 100)
    const path = paxPath ?? (prefix ? `${prefix}/${name}` : name)
    paxPath = null
    const parts = path.replace(/\/$/, '').split('/')
    if (parts[0] !== 'package' || parts.some((part) => !part || part === '.' || part === '..')) {
      throw new InstrumentError(`tgz 有不安全的路徑:${JSON.stringify(path)}`)
    }
    const target = join(destination, ...parts)
    if (type === '5') {
      mkdirSync(target, { recursive: true })
      continue
    }
    if (type !== '0') throw new InstrumentError(`tgz 有一般檔以外的項目(type ${type}):${path}`)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, body, { flag: 'wx', mode: octal(header, 100, 8) & 0o777 })
    files += 1
  }
  if (files === 0) throw new InstrumentError('tgz 解不出任何檔')
  return files
}

function packAndExtract(packDir, extractDir) {
  mkdirSync(packDir)
  mkdirSync(extractDir)
  if (!existsSync(NPM_CLI)) throw new InstrumentError(`找不到 repo 內的 npm:${NPM_CLI}(先 npm ci)`)
  // npm 不讀使用者設定、不寫使用者快取(BL-189):使用者設定指向暫存的空檔、快取指向暫存資料夾。
  // 真實發版打包(release.yml「Pack the exact three-package release train」經 run-verified-npm.mjs)同樣不讀 ~/.npmrc;
  // 不明設時本機沙箱讀 ~/.npmrc 得 EPERM、寫 ~/.npm 也被擋,本閘一律 INSTRUMENT-FAIL —— 量的是使用者環境,不是套件。
  // 環境裡原有的同名變數(大小寫不拘,npm 兩種都認)先拿掉,免得蓋過這裡的值。
  const npmHome = join(dirname(packDir), 'npm-isolated')
  mkdirSync(join(npmHome, 'cache'), { recursive: true })
  writeFileSync(join(npmHome, 'userconfig'), '')
  const inherited = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^npm_config_(?:userconfig|cache)$/i.test(name)))
  const pack = spawnSync(process.execPath, ['--', NPM_CLI, 'pack', './packages/design-system', '--pack-destination', packDir, '--json', '--ignore-scripts'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...inherited, NPM_CONFIG_USERCONFIG: join(npmHome, 'userconfig'), NPM_CONFIG_CACHE: join(npmHome, 'cache') },
  })
  if (pack.status !== 0) throw new InstrumentError(`npm pack 失敗(exit ${pack.status}):${pack.stderr}`)
  const tarballs = readdirSync(packDir).filter((name) => name.endsWith('.tgz'))
  if (tarballs.length !== 1) throw new InstrumentError(`npm pack 應產出恰好一個 tgz,實得 ${tarballs.length}`)
  const tarball = join(packDir, tarballs[0])
  extractNpmTarball(readFileSync(tarball), extractDir)
  for (const required of ['cli-init.mjs', 'package.json', 'product-template/manifest.json']) {
    if (!lstatSync(join(extractDir, 'package', required), { throwIfNoEntry: false })?.isFile()) {
      throw new InstrumentError(`解出的套件缺 ${required} —— package.json files 沒有帶到它`)
    }
  }
  return { tarballName: tarballs[0], tarballBytes: statSync(tarball).size }
}

function main() {
  const scratch = mkdtempSync(join(tmpdir(), 'ds-product-template-init-'))
  const extractDir = join(scratch, 'extract')
  const packageRoot = join(extractDir, 'package')
  const initEntrypoint = join(packageRoot, 'cli-init.mjs')
  // 一律跑「解出來的」cli-init.mjs;`--` 之後接腳本路徑(harness 的子行程審查只放行這個形狀)。
  const runInit = (target) => {
    const result = spawnSync(process.execPath, ['--', initEntrypoint, target], { cwd: scratch, encoding: 'utf8' })
    return { status: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}` }
  }
  // --setup:環境只給替身需要的三個變數,PATH 只有替身資料夾(真的 git / npm 找不到 → 不可能連網或動到別處)。
  const standinBin = join(scratch, 'standin-bin')
  let setupRuns = 0
  const runInitWithSetup = (target, failStep) => {
    setupRuns += 1
    const log = join(scratch, `standin-${setupRuns}.log`)
    writeFileSync(log, '')
    const env = { PATH: standinBin, DS_INIT_STANDIN_LOG: log, DS_INIT_STANDIN_FAIL: failStep }
    const result = spawnSync(process.execPath, ['--', initEntrypoint, target, '--setup'], { cwd: scratch, encoding: 'utf8', env })
    const calls = readFileSync(log, 'utf8').split('\n').filter(Boolean).map((line) => {
      const [cwd, step] = line.split('\t')
      return { cwd, step }
    })
    return { status: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}`, calls }
  }
  const failures = []
  const expectRed = (label, ok, detail) => {
    console.log(`  ${ok ? '✓' : '✗'} ${label}${ok ? '' : ` —— 沒有照預期紅:${detail}`}`)
    if (!ok) failures.push(`對照組 ${label}`)
  }
  try {
    // A:GitHub 範本 repo 的產生器
    const treeA = join(scratch, 'A')
    buildMirrorQuietly(treeA)
    const mirrorEntries = inventoryPayloadTree(treeA)
    const mirrorTreeSha256 = scaffoldTreeSha256(mirrorEntries)
    // npm 入口多附的那一個檔:相依鎖(BL-592;GitHub 範本 repo 的由發版流程從同一份補好)
    writeFileSync(join(treeA, PACKAGE_LOCK), productTemplateDependencyLockText({ mirrorRoot: treeA }), { flag: 'wx', mode: 0o644 })
    const entriesA = inventoryPayloadTree(treeA)
    console.log(`✓ A(buildPublishedTemplateMirror):${mirrorEntries.length} 檔 + ${PACKAGE_LOCK}`)

    // B:release 同形打包 → 解開 → 跑解出來的 qijenchen-ds-init
    const { tarballName, tarballBytes } = packAndExtract(join(scratch, 'pack'), extractDir)
    const version = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')).version
    const payloadEntries = readdirSync(join(packageRoot, 'product-template/blobs')).length
    console.log(`✓ npm pack --ignore-scripts:${tarballName}(${(tarballBytes / 1024 / 1024).toFixed(2)} MiB,product-template ${payloadEntries} 個 blob)`)
    const treeB = join(scratch, 'B')
    const init = runInit(treeB)
    if (init.status !== 0) {
      console.error(`❌ 解出的套件執行 qijenchen-ds-init 失敗(exit ${init.status}):\n${init.output}`)
      return 1
    }
    const entriesB = inventoryPayloadTree(treeB)
    console.log(`✓ B(解出的套件跑 qijenchen-ds-init):${entriesB.length} 檔`)
    if (!init.output.includes(REOPEN_NOTICE)) {
      console.error(`❌ init 建好後沒有印「${REOPEN_NOTICE}」的提示(BL-119):\n${init.output}`)
      return 1
    }
    console.log(`✓ init 建好時印出重開提示「${REOPEN_NOTICE}」`)

    // 主比對
    const drift = compareTrees(entriesA, entriesB)
    if (drift.length) {
      console.error(`❌ A 與 B 不同(${drift.length} 項):`)
      for (const item of drift.slice(0, 40)) console.error(`  - ${item.kind}:${item.path}`)
      console.error('   修:npm run governance:generate 重生 packages/design-system/product-template/,或檢查 package.json files / cli-init.mjs')
      return 1
    }
    if (entriesA.length < MIN_FILES) {
      console.error(`❌ 檔數 ${entriesA.length} 低於下限 ${MIN_FILES}:A 與 B 一起變小時相等不代表正確`)
      return 1
    }
    rmSync(join(treeB, PACKAGE_LOCK)) // scaffold 鎖只盤點靜態檔;package-lock.json 上面已逐位元比過
    const lockB = buildProductTemplateScaffoldLock({ root: treeB, releaseVersion: version })
    if (lockB.staticTreeSha256 !== mirrorTreeSha256) {
      console.error(`❌ scaffold 樹雜湊不同:B ${lockB.staticTreeSha256} ≠ A ${mirrorTreeSha256}`)
      return 1
    }
    console.log(`✓ A ≡ B:${entriesA.length} 檔的路徑、位元組、執行位全同(下限 ${MIN_FILES});scaffold staticTreeSha256 ${lockB.staticTreeSha256}`)

    // 只有 .git 的資料夾可以 init(git init 之後再 init 的路徑)
    const gitOnly = join(scratch, 'git-only')
    mkdirSync(join(gitOnly, '.git'), { recursive: true })
    writeFileSync(join(gitOnly, '.git/HEAD'), 'ref: refs/heads/main\n')
    const gitOnlyInit = runInit(gitOnly)
    const gitOnlyDrift = gitOnlyInit.status === 0 ? compareTrees(entriesA, inventoryPayloadTree(gitOnly, { allowRootGitMetadata: true })) : null
    const gitHeadKept = readFileSync(join(gitOnly, '.git/HEAD'), 'utf8') === 'ref: refs/heads/main\n'
    if (gitOnlyInit.status !== 0 || gitOnlyDrift.length || !gitHeadKept) {
      console.error(`❌ 只有 .git 的資料夾應可 init 且與 A 相同:exit ${gitOnlyInit.status},差異 ${gitOnlyDrift?.length ?? '-'},.git 保留 ${gitHeadKept}\n${gitOnlyInit.output}`)
      return 1
    }
    console.log('✓ 只有 .git 的資料夾:init 成功、結果與 A 相同、.git 原樣保留')

    // --setup:git / npm 換成替身,驗「依序、在目標資料夾裡、全部成功才 exit 0、寫出的樹不變」
    mkdirSync(standinBin)
    for (const name of ['git', 'npm']) writeFileSync(join(standinBin, name), STANDIN_SCRIPT, { mode: 0o755 })
    {
      const fresh = join(scratch, 'setup-fresh')
      const run = runInitWithSetup(fresh, '')
      const where = realpathSync(fresh)
      const steps = run.calls.map((call) => call.step)
      const want = [SETUP_GIT_INIT, SETUP_LOCK, SETUP_ALL]
      const drift = run.status === 0 ? compareTrees(entriesA, inventoryPayloadTree(fresh)) : null
      if (
        run.status !== 0 || JSON.stringify(steps) !== JSON.stringify(want) || run.calls.some((call) => call.cwd !== where)
        || drift.length || !run.output.includes(REOPEN_NOTICE)
      ) {
        console.error(`❌ --setup(新資料夾)應依序在 ${where} 跑 ${JSON.stringify(want)}、exit 0、樹與 A 相同、印重開提示:exit ${run.status},呼叫 ${JSON.stringify(run.calls)},差異 ${drift?.length ?? '-'}\n${run.output}`)
        return 1
      }
      console.log(`✓ --setup(新資料夾):依序 ${steps.join(' → ')},都在目標資料夾裡跑;exit 0、寫出的樹仍與 A 相同、印重開提示`)
    }
    {
      const gitOnlySetup = join(scratch, 'setup-git-only')
      mkdirSync(join(gitOnlySetup, '.git'), { recursive: true })
      writeFileSync(join(gitOnlySetup, '.git/HEAD'), 'ref: refs/heads/main\n')
      const run = runInitWithSetup(gitOnlySetup, '')
      const steps = run.calls.map((call) => call.step)
      const want = [SETUP_LOCK, SETUP_ALL]
      if (run.status !== 0 || JSON.stringify(steps) !== JSON.stringify(want)) {
        console.error(`❌ --setup(只有 .git 的資料夾)應跳過 git init、只跑 ${JSON.stringify(want)}:exit ${run.status},呼叫 ${JSON.stringify(steps)}\n${run.output}`)
        return 1
      }
      console.log(`✓ --setup(只有 .git 的資料夾):跳過 git init,只跑 ${steps.join(' → ')}`)
    }

    console.log('對照組(每一面都必須紅):')
    // (a) 改壞一個 blob
    {
      const blobDir = join(packageRoot, 'product-template/blobs')
      const victim = join(blobDir, readdirSync(blobDir).sort()[0])
      const original = readFileSync(victim)
      writeFileSync(victim, Buffer.concat([original, Buffer.from('\n')]))
      const emptyTarget = join(scratch, 'corrupt-empty')
      mkdirSync(emptyTarget)
      const missingTarget = join(scratch, 'corrupt-missing')
      const intoEmpty = runInit(emptyTarget)
      const intoMissing = runInit(missingTarget)
      writeFileSync(victim, original)
      expectRed(
        '(a) 改壞一個 blob → init 非 0、空資料夾維持空、不存在的資料夾沒被建立',
        intoEmpty.status !== 0 && intoMissing.status !== 0 && readdirSync(emptyTarget).length === 0 && !existsSync(missingTarget)
          && /雜湊不符/.test(intoEmpty.output),
        `exit ${intoEmpty.status}/${intoMissing.status},空資料夾內 ${readdirSync(emptyTarget).length} 項,不存在的資料夾 ${existsSync(missingTarget) ? '被建立了' : '沒建立'}`,
      )
    }
    // (b) 目標不是空的
    {
      const busy = join(scratch, 'busy')
      mkdirSync(busy)
      writeFileSync(join(busy, 'README.md'), '# 既有專案\n')
      const result = runInit(busy)
      const after = readdirSync(busy)
      expectRed(
        '(b) 目標資料夾不是空的 → init 拒絕、原有檔不變、沒有多寫任何檔',
        result.status !== 0 && after.length === 1 && readFileSync(join(busy, 'README.md'), 'utf8') === '# 既有專案\n',
        `exit ${result.status},資料夾內 ${after.join('、')}`,
      )
    }
    // (c) B 少一個檔、一個檔少了執行位 → 比對要指名
    {
      const executable = entriesB.find((entry) => entry.mode === '755')
      if (!executable) throw new InstrumentError('B 沒有任何可執行檔,執行位對照組量不到')
      rmSync(join(treeB, '.npmrc'))
      chmodSync(join(treeB, executable.path), 0o644)
      const found = compareTrees(mirrorEntries, inventoryPayloadTree(treeB))
      const named = found.map((item) => `${item.kind}:${item.path}`).sort()
      const want = [`執行位:${executable.path}`, '缺:.npmrc'].sort()
      expectRed(
        `(c) 刪掉 B 的 .npmrc、拿掉 ${executable.path} 的執行位 → 比對恰好指名這兩項`,
        JSON.stringify(named) === JSON.stringify(want),
        `指名 ${JSON.stringify(named)}`,
      )
    }
    // (d) --setup 第 2 步失敗 → 停在那一步、以該步的結束碼結束、後面不跑、指名卡在哪一步與接著跑的指令
    {
      const run = runInitWithSetup(join(scratch, 'setup-fail'), SETUP_LOCK)
      const steps = run.calls.map((call) => call.step)
      expectRed(
        `(d) --setup 時「${SETUP_LOCK}」回 ${STANDIN_FAIL_STATUS} → init 以 ${STANDIN_FAIL_STATUS} 結束、${SETUP_ALL} 沒有被呼叫、指名卡在第 2/3 步與接著跑的指令`,
        run.status === STANDIN_FAIL_STATUS
          && JSON.stringify(steps) === JSON.stringify([SETUP_GIT_INIT, SETUP_LOCK])
          && run.output.includes(`停在第 2/3 步:${SETUP_LOCK}`)
          && run.output.includes(`. ${SETUP_ALL}`),
        `exit ${run.status},呼叫 ${JSON.stringify(steps)}`,
      )
    }
    // 消費端 setup:all 的治理 corpus 盤點,對解出來的真套件跑(BL-196)。放在最後:要把 packageRoot 搬進消費端 node_modules。
    {
      const consumerRoot = join(scratch, 'consumer')
      mkdirSync(join(consumerRoot, 'governance'), { recursive: true })
      mkdirSync(join(consumerRoot, 'node_modules/@qijenchen'), { recursive: true })
      renameSync(packageRoot, join(consumerRoot, 'node_modules/@qijenchen/design-system'))
      const fork = join(consumerRoot, 'node_modules/@qijenchen/design-system/ds-canonical/fork')
      copyFileSync(join(fork, 'consumer/lock.json'), join(consumerRoot, 'governance/lock.json'))
      copyFileSync(join(fork, 'consumer/lock.schema.json'), join(consumerRoot, 'governance/lock.schema.json'))
      const closeOver = () => {
        try {
          materializeInstalledCheckerClosure(realpathSync(consumerRoot)).cleanup()
          return ''
        } catch (error) {
          return String(error?.message ?? error)
        }
      }
      const verdict = closeOver()
      if (verdict) {
        console.error(`❌ 消費端 setup:all 的治理 corpus 盤點對解出來的套件失敗(BL-196):${verdict}`)
        return 1
      }
      console.log('✓ 消費端 setup:all 的治理 corpus 盤點(materializeInstalledCheckerClosure)對解出來的套件通過')
      // (e) lock 沒登記的檔 → 必擋
      writeFileSync(join(fork, 'consumer/unlisted-by-lock.txt'), 'not in the corpus lock\n', { mode: 0o644 })
      const blocked = closeOver()
      expectRed(
        '(e) 消費端 node_modules 的治理 corpus 多一個 lock 沒登記的檔 → setup 盤點以「not exactly closed by its lock」擋',
        blocked.includes('installed governance corpus inventory is not exactly closed by its lock'),
        blocked || '通過了',
      )
    }
    if (failures.length) {
      console.error(`❌ 對照組失效:${failures.join('、')}`)
      return 1
    }
    console.log('✅ PASS:npm 入口(qijenchen-ds-init)與 GitHub 範本 repo 的產生器輸出逐檔相同、--setup 依序跑且失敗即停、建好時印重開提示、消費端 setup 盤點對真套件通過,五個對照組都照預期紅')
    return 0
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.length > 2) {
    console.error('usage: node scripts/tests/test-product-template-init.mjs')
    process.exit(INSTRUMENT_FAIL)
  }
  try {
    process.exitCode = main()
  } catch (error) {
    console.error(`${error instanceof InstrumentError ? 'INSTRUMENT-FAIL' : '❌'} ${error?.message ?? error}`)
    process.exitCode = error instanceof InstrumentError ? INSTRUMENT_FAIL : 1
  }
}
