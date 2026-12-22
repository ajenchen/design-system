#!/usr/bin/env node
/**
 * previous-release-upgrade-compat.mjs —— 上一個已發布版本的升級程式,實跑這一版的套件(升級路徑相容)
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「想得出任何一種情境,就是代理,換成直接量那個性質。」
 *   (要保證的性質 =「裝著上一版的消費端升得上這一版」;DS 自己的升級演練拿「候選版自己的交易跑得過」當代理,兩者在舊程式讀不下新資料時分開 —— 本支直接量那個性質。)
 *
 * 為什麼要有這支:消費端升級時跑的是**它已安裝的那一版**的程式,不是目標版的。
 *   - 範本 .github/workflows/sync-design-system.yml「Apply the exact upgrade transaction」跑 `npm run sync-all -- --apply --to`,
 *     註解寫明「It executes only this repository's current scripts; incoming scripts/** arrive as data in the branch diff.」
 *   - consumer BOM 的 upgradeProtocol.candidateCodeExecutionAllowed 固定 false(scripts/refresh-fork-launchers.mjs validateInstalledForkCorpus 照驗)。
 *   - 舊程式在沙箱裝好目標版之後,用**自己的** validateInstalledForkCorpus 驗目標套件(scripts/verify-upgrade-evidence.mjs reconstructExpectedUpgrade),
 *     接著 validateInstalledProviderTransition → authorizeDisposableProviderRefreshTransaction → refreshLaunchers → 暫存差異的路徑授權;
 *     sync-all 回到本體後再驗一次 validateInstalledForkCorpus + collectProviderMutationPaths。
 * 所以這一版出貨的資料(fork manifest、BOM、lock、hook 設定、範本)必須讓**上一版的程式**收得下。0.1.0-beta.164 在 fork manifest 的
 * hookViews 加了 asyncHandlerField(BL-498),163 的程式對 hookViews 做封閉比對 → workspace 163 → 164 兩次 exit 1
 * (「installed manifest.materializers.hookViews.claude-settings-json-v1 has an open or incomplete shape」)。
 * DS 自己的升級演練(scripts/lib/registry-install-runner.mjs 回合 upgrade)跑的是**候選版自己的**交易,量不到「舊程式 × 新套件」這個組合;本支補那一格。
 *
 * 做法(全在本機、不連網):
 *   上一版 P = packages/governance/canonical/provider-lifecycle.json 的 immutableHead.releaseVersion(這一版綁的就是它),
 *     或 --previous=<版號>。P 的套件取 git tag v<P>(packages/design-system 底下 npm 會打包的那幾塊),或 --previous-package=<已發布 .tgz>。
 *   候選 N = 工作樹的 packages/design-system(同上那幾塊),或 --candidate-ref=<git ref> / --candidate-package=<.tgz>。
 *   1. P 的範本(product-template manifest + blobs)實體化兩份:一份當「消費端 repo」(node_modules 放 P 的套件,git commit 當 protected base),
 *      一份當「上一版的程式」(只 import 它的 scripts/,不讓 refresh 改寫到正在執行的程式)。
 *   2. 以 P 的程式:validateInstalledForkCorpus(base)—— 驗不過 = 夾具不對,儀器失效。
 *   3. 換成 N 的套件(= 交易裡 npm install 目標版那一步的結果:相依版號、範本管的安全釘版照 P 的 alignTemplateSecurityPins 對齊、鎖檔依對齊後的 package.json
 *      重算;npm 執行環境不照 N 的宣告改,交易不改它),
 *      再以 P 的程式依交易順序跑:validateProductTemplateScaffoldLock(N 的程式產的 scaffold lock,見下)→ validateInstalledForkCorpus
 *      → validateInstalledProviderTransition → authorizeDisposableProviderRefreshTransaction
 *      → refreshLaunchers → git add → stagedUpgradeOperations / stagedWorkspaceDependencyManifests → validateUpgradeOperations
 *      → collectProviderMutationPaths。第一個丟錯的步驟就是紅,指名步驟與原訊息。
 *   出處驗證裡讀治理資料形狀的那一步也跑(BL-582 規格核對必修 1,2026-12-16):舊程式的 verifyUpgradeProvenance 用**自己的**
 *   validateProductTemplateScaffoldLock 驗目標版 GitHub Release 上的 product-template-scaffold.lock.json(v0.1.0-beta.166:
 *   d944c7adb3d5:scripts/verify-upgrade-provenance.mjs:593,一般網路路徑由 d944c7adb3d5:scripts/verify-upgrade-evidence.mjs:976 在 alignTemplateSecurityPins 之後、
 *   validateInstalledForkCorpus(incoming) 之前呼叫)。這份鎖檔發版時才由 release.yml 以**候選版自己的** buildProductTemplateScaffoldLock 產,
 *   本支照做一次(候選範本裡出貨的那支、root = 候選範本),交給舊程式驗。167 第一版把產生器字串寫成 DS 的治理版 npm,166 的這一步
 *   逐字比 `npm@11.19.0 …` → SCAFFOLD-LOCK-003;原本的 7 步不含這一步,所以量成綠。
 *   沒跑的(寫明,不冒充):npm ci / install / audit 與簽章、GitHub Release BOM 與 npm provenance 的其餘部分(發版前不存在;只看 tarball
 *   身分與簽章),以及 sync-all 套回本體的 journal。發布後的真實升級由 workspace 的升級 PR 讀回。
 *
 * 用法:
 *   node scripts/gates/static/previous-release-upgrade-compat.mjs                # P = immutableHead,N = 工作樹
 *   node scripts/gates/static/previous-release-upgrade-compat.mjs --selftest     # 對照組 + 本格(CI 跑這一行)
 *   參數:--previous=<版號> --previous-package=<tgz> --candidate-ref=<ref> --candidate-package=<tgz> --expect-red=<regex> --json
 *
 * @gate-contract
 *   保證: 上一個已發布版本(這一版的 immutableHead)的升級程式,讀得下這一版出貨的套件,而且把交易裡讀治理資料的每一步跑完不丟錯。
 *   紅: 任一步丟錯 → exit 1,指名步驟與原訊息(例:validateInstalledForkCorpus(incoming): installed manifest.materializers.hookViews.… has an open or incomplete shape)。
 *       --selftest 的對照組(163 的程式 × 已發布 0.1.0-beta.164 的套件,兩個 tag 都不再變動)沒有在那一步、以那一句紅 → exit 1。
 *       --selftest 的第二個對照組(166 的程式 × 166 自己的範本產的鎖檔、產生器改寫成 `npm@11.21.3 …` = 167 第一版的形狀)沒有在
 *       validateProductTemplateScaffoldLock 那一步以 SCAFFOLD-LOCK-003 紅 → exit 1。
 *       --selftest 的第三個對照組(167 的程式拿掉 isRuntimePinKey 的 npm 那一半 × 168 的套件(消費端契約換成 npm 11.21.3))沒有在
 *       validateInstalledForkCorpus(incoming) 以「engines/npm lock differs」紅 → exit 1(BL-582 第 (2) 點:本格 167 × 168 綠,
 *       是因為 167 的升級交易會把 devDependencies.npm 跟著範本換;拿掉那一半就該擋在下一步)。
 *   綠: 每一步都過 → exit 0。--selftest:對照組照預期紅、本格綠才 exit 0。
 *   儀器失效 exit 2:讀不到 tag / tarball、上一版套件在上一版程式下自己就驗不過(夾具不對)、參數錯。對照組量不到結果也是 2,不冒充綠。
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const DS_DIR = 'packages/design-system'
// npm 打包的 packages/design-system 裡,升級交易會讀的那幾塊(package.json files;shipped-token-files.mjs SHIPPED_TOKEN_FILES 兩份 token 檔)。
const PACKAGE_PARTS = ['package.json', 'ds-canonical', 'product-template', 'src/tokens/utility-registry.json', 'src/tokens/layoutSpace/layoutSpace.css']
// 對照組:兩個 tag 都已發布、不再變動。163 的程式讀 164 的 fork manifest,在 hookViews 封閉比對那一步紅(2026-12-15 workspace 實際停的那一句)。
export const CONTROL = Object.freeze({
  previous: '0.1.0-beta.163',
  candidateRef: 'v0.1.0-beta.164',
  step: 'validateInstalledForkCorpus(incoming)',
  message: /installed manifest\.materializers\.hookViews\.claude-settings-json-v1 has an open or incomplete shape/,
})
// 第二個對照組(BL-582 規格核對必修 1):166 的程式驗 scaffold lock 的產生器字串逐字等於 `npm@11.19.0 …`。夾具 = 166 自己的範本產的鎖檔,
// 只把產生器的 npm 改成 DS 的治理版 11.21.3(167 第一版產出的形狀;那一版沒發布,所以沒有不變的 tag 可拿)。
export const SCAFFOLD_CONTROL = Object.freeze({
  previous: '0.1.0-beta.166',
  candidateRef: 'v0.1.0-beta.166',
  generatorNpm: '11.21.3',
  step: 'validateProductTemplateScaffoldLock(release asset)',
  message: /SCAFFOLD-LOCK-003: generated path\/generator contract differs from the closed release contract/,
})
const SCAFFOLD_STEP = SCAFFOLD_CONTROL.step
// 第三個對照組(BL-582 第 (2) 點,0.1.0-beta.168):168 把消費端契約換成 npm 11.21.3,下游 167 → 168 由 167 的程式執行;
// 它的 alignTemplateSecurityPins 把 devDependencies.npm 跟著範本換(isRuntimePinKey 的 key === 'npm' 那一半),所以本格綠。
// 對照:把 167 的程式那一半拿掉(只剩修補層別名),npm 留在 11.19.0,下一步 validateInstalledForkCorpus 逐字比契約必擋。
// 候選取已發布的 v0.1.0-beta.168(不再變動);168 發布前 tag 不存在,只在工作樹就是 168 時用工作樹。
export const RUNTIME_PIN_CONTROL = Object.freeze({
  previous: '0.1.0-beta.167',
  candidateRef: 'v0.1.0-beta.168',
  candidateVersion: '0.1.0-beta.168',
  programFile: 'scripts/verify-upgrade-evidence.mjs',
  intact: "const isRuntimePinKey = (key) => key === 'npm' || NPM_RUNTIME_PIN.test(key)",
  mutated: 'const isRuntimePinKey = (key) => NPM_RUNTIME_PIN.test(key)',
  step: 'validateInstalledForkCorpus(incoming)',
  message: /consumer package engines\/npm lock differs from the installed execution runtime contract/,
})

class InstrumentError extends Error {}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...options })
  if (result.status !== 0) throw new InstrumentError(`${command} ${args.join(' ')} 失敗(exit ${result.status}):${(result.stderr || result.error?.message || '').trim().slice(-600)}`)
  return result.stdout
}
const git = (cwd, args, options = {}) => run('git', args, { cwd, ...options })
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const writeJson = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
const freshDir = (label) => {
  const dir = mkdtempSync(join(tmpdir(), `upgrade-compat-${label}-`))
  if (!dir || !existsSync(dir)) throw new InstrumentError(`mkdtemp 沒有建出資料夾(${label})`)
  // 交易的 git 呼叫要 cwd 是唯一的真實路徑(macOS 的 /tmp → /private/tmp)
  return realpathSync(dir)
}

/** 上一版的版號:這一版的 provider lifecycle 綁的那一版(immutableHead)。 */
export function boundPreviousRelease(root = ROOT) {
  const lifecycle = readJson(join(root, 'packages/governance/canonical/provider-lifecycle.json'))
  const version = lifecycle?.immutableHead?.releaseVersion
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version || '')) throw new InstrumentError('provider-lifecycle.json immutableHead.releaseVersion 讀不到')
  return version
}

/** 把一個來源變成「npm 打包後的 packages/design-system」那樣的資料夾,回傳它的路徑。 */
export function packageRootFrom({ ref = null, tarball = null, workingTree = null }, label) {
  const out = freshDir(label)
  if (tarball) {
    run('tar', ['-xzf', resolve(tarball), '-C', out])
    const root = join(out, 'package')
    if (!existsSync(join(root, 'package.json'))) throw new InstrumentError(`${tarball} 不是 npm tarball(沒有 package/package.json)`)
    return root
  }
  if (ref) {
    const exists = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { cwd: ROOT, encoding: 'utf8' })
    if (exists.status !== 0) throw new InstrumentError(`讀不到 git ref ${ref}(CI 的 checkout 要 fetch-depth: 0 才有 tag)`)
    const archive = spawnSync('git', ['archive', '--format=tar', ref, ...PACKAGE_PARTS.map((part) => `${DS_DIR}/${part}`)], { cwd: ROOT, maxBuffer: 1 << 30 })
    if (archive.status !== 0) throw new InstrumentError(`git archive ${ref} 失敗:${archive.stderr}`)
    const untar = spawnSync('tar', ['-x', '-C', out], { input: archive.stdout })
    if (untar.status !== 0) throw new InstrumentError(`解開 ${ref} 失敗:${untar.stderr}`)
    return join(out, DS_DIR)
  }
  const source = workingTree || join(ROOT, DS_DIR)
  for (const part of PACKAGE_PARTS) {
    if (!existsSync(join(source, part))) throw new InstrumentError(`工作樹缺 ${DS_DIR}/${part}`)
    mkdirSync(dirname(join(out, part)), { recursive: true })
    cpSync(join(source, part), join(out, part), { recursive: true, filter: (path) => !/[\\/]ds-canonical[\\/]\.claude(?:[\\/]|$)|__pycache__|\.pyc$/.test(path) })
  }
  return out
}

/** 依 product-template/manifest.json 把範本實體化到 dest(= init 寫給消費端的那棵樹)。 */
function materializeTemplate(packageRoot, dest) {
  const manifest = readJson(join(packageRoot, 'product-template/manifest.json'))
  for (const file of manifest.files) {
    const target = join(dest, file.path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, readFileSync(join(packageRoot, 'product-template/blobs', `${file.sha256}.blob`)))
    chmodSync(target, Number.parseInt(file.mode, 8))
  }
  return manifest
}

const forkManifest = (packageRoot) => readJson(join(packageRoot, 'ds-canonical/fork/manifest.json'))

/**
 * 消費端的 npm 鎖檔:只寫 validateInstalledForkCorpus 讀的那幾筆(根與 npm 執行環境;同 scripts/tests/test-fork-governance.mjs 夾具)。
 * executionRuntime 有給 → 先把 package.json 的 npm / engines.node 設成它(= 用那一版範本建出來的消費端);沒給 → package.json 不動,
 * 鎖檔照 package.json 重算(= 交易裡 npm install 依 package.json 重算鎖檔)。
 */
function writeConsumerLock(repo, executionRuntime = null) {
  const pkg = readJson(join(repo, 'package.json'))
  if (executionRuntime) {
    pkg.devDependencies = { ...(pkg.devDependencies || {}), npm: executionRuntime.exactNpmVersion }
    pkg.engines = { ...(pkg.engines || {}), node: `>=${executionRuntime.minimumNodeVersion}` }
    writeJson(join(repo, 'package.json'), pkg)
  }
  const npmVersion = pkg.devDependencies?.npm
  writeJson(join(repo, 'package-lock.json'), {
    name: pkg.name,
    version: pkg.version,
    lockfileVersion: 3,
    requires: true,
    packages: {
      '': { name: pkg.name, version: pkg.version, dependencies: pkg.dependencies, devDependencies: pkg.devDependencies, engines: pkg.engines },
      'node_modules/npm': {
        version: npmVersion,
        resolved: `https://registry.npmjs.org/npm/-/npm-${npmVersion}.tgz`,
        integrity: 'sha512-A3eSBeF7eSqCa3kuXymOstWCI9uLMcNxZY7glJosUTnvLJMsV9w6V8Ikirx08w6ch5bYT6BbUsQmJMyEkCfdDA==',
        dev: true,
        bin: { npm: 'bin/npm-cli.js' },
      },
    },
  })
}

function installPackage(repo, packageRoot) {
  const target = join(repo, 'node_modules/@qijenchen/design-system')
  rmSync(target, { recursive: true, force: true }) // 夾具在本支自己 mkdtemp 的資料夾裡
  mkdirSync(dirname(target), { recursive: true })
  cpSync(packageRoot, target, { recursive: true })
}

function setDesignSystemVersion(repo, version) {
  const pkg = readJson(join(repo, 'package.json'))
  for (const field of ['dependencies', 'devDependencies']) {
    for (const name of ['@qijenchen/design-system', '@qijenchen/storybook-config']) {
      if (pkg[field]?.[name]) pkg[field][name] = version
    }
  }
  writeJson(join(repo, 'package.json'), pkg)
}

/**
 * 以 previousRoot 的程式升到 candidateRoot 的套件。回傳 { ok, step?, message?, previousVersion, candidateVersion, steps }。
 * 夾具與 import 失敗丟 InstrumentError;程式在某一步丟錯 = ok: false(紅)。
 */
export async function runPreviousProgramOnCandidate({ previousRoot, candidateRoot, rewriteScaffoldLock = null, mutateProgram = null }) {
  const previousVersion = readJson(join(previousRoot, 'package.json')).version
  const candidateVersion = readJson(join(candidateRoot, 'package.json')).version
  const work = freshDir('consumer')
  const program = join(work, 'program')
  const repo = join(work, 'repo')
  const candidateTemplate = join(work, 'candidate-template')
  materializeTemplate(previousRoot, program)
  // 對照組用:在 import 之前改上一版的程式(只改「上一版的程式」那一份,消費端 repo 那份不動)
  if (mutateProgram) mutateProgram(program)
  materializeTemplate(previousRoot, repo)
  materializeTemplate(candidateRoot, candidateTemplate)
  // payload 比 release.yml 用的鏡像多一個檔:範本相依樹的鎖(BL-592,build-product-template-payload.mjs 檔頭)。scaffold lock 記的是鏡像,這裡先拿掉。
  rmSync(join(candidateTemplate, 'package-lock.json'), { force: true })
  const old = {
    ...(await import(pathToFileURL(join(program, 'scripts/refresh-fork-launchers.mjs')).href)),
    ...(await import(pathToFileURL(join(program, 'scripts/verify-upgrade-evidence.mjs')).href)),
    ...(await import(pathToFileURL(join(program, 'scripts/product-template-scaffold-lock.mjs')).href)),
  }
  for (const name of ['validateInstalledForkCorpus', 'validateInstalledProviderTransition', 'authorizeDisposableProviderRefreshTransaction', 'refreshLaunchers',
    'collectProviderMutationPaths', 'readInstalledTemplatePackageManifest', 'alignTemplateSecurityPins', 'stagedUpgradeOperations', 'stagedWorkspaceDependencyManifests', 'validateUpgradeOperations',
    'validateProductTemplateScaffoldLock']) {
    if (typeof old[name] !== 'function') throw new InstrumentError(`${previousVersion} 的程式沒有 ${name}(這支閘要照該版交易的形狀改)`)
  }
  // 目標版 GitHub Release 上的 scaffold lock:release.yml「Build product-template scaffold lock」以候選版自己的程式產;這裡用候選範本裡出貨的同一支。
  const { buildProductTemplateScaffoldLock } = await import(pathToFileURL(join(candidateTemplate, 'scripts/product-template-scaffold-lock.mjs')).href)
  if (typeof buildProductTemplateScaffoldLock !== 'function') throw new InstrumentError(`${candidateVersion} 的範本沒有 buildProductTemplateScaffoldLock`)
  let candidateScaffoldLock
  try {
    candidateScaffoldLock = buildProductTemplateScaffoldLock({ root: candidateTemplate, releaseVersion: candidateVersion })
  } catch (error) {
    throw new InstrumentError(`${candidateVersion} 的程式產不出自己的 scaffold lock —— 不是上一版的問題:${error.message}`)
  }
  if (rewriteScaffoldLock) candidateScaffoldLock = rewriteScaffoldLock(structuredClone(candidateScaffoldLock))

  // protected base:上一版建的 repo(範本 + 上一版套件 + 鎖檔),commit。
  writeConsumerLock(repo, forkManifest(previousRoot).consumer.executionRuntime)
  installPackage(repo, previousRoot)
  git(repo, ['init', '--quiet'])
  writeFileSync(join(repo, '.git/info/exclude'), 'node_modules/\n.governance-upgrade-journal.json\n')
  git(repo, ['config', 'core.autocrlf', 'false'])
  git(repo, ['add', '-A', '--', '.'])
  git(repo, ['-c', 'user.name=upgrade-compat', '-c', 'user.email=upgrade-compat@example.invalid', 'commit', '--quiet', '--no-verify', '-m', 'protected base'])

  let previousCorpus
  let baseTemplate
  try {
    previousCorpus = old.validateInstalledForkCorpus(repo)
    baseTemplate = old.readInstalledTemplatePackageManifest(repo)
  } catch (error) {
    throw new InstrumentError(`${previousVersion} 的套件在 ${previousVersion} 自己的程式下就驗不過 —— 夾具不對,不是候選版的問題:${error.message}`)
  }

  // 交易的 npm install 目標版:換套件、相依版號、範本管的安全釘版照舊程式對齊,再依對齊後的 package.json 重算鎖檔。
  // npm 執行環境(devDependencies.npm、engines.node)**不**照目標宣告寫(BL-582,2026-12-16):真實交易的 `npm install <DS>@<版>` 不動這兩欄,
  // 只有舊程式的 alignTemplateSecurityPins 會改(0.1.0-beta.167 起才管 devDependencies.npm)。原本這裡照候選的宣告寫,
  // 等於替舊程式做了它沒做的事 —— 目標版換了消費端 npm、舊程式不跟,真實升級擋在 validateInstalledForkCorpus,本支卻量成綠。
  installPackage(repo, candidateRoot)
  setDesignSystemVersion(repo, candidateVersion)
  const steps = []
  const step = async (name, fn) => {
    try {
      const value = await fn()
      steps.push(name)
      return { value }
    } catch (error) {
      return { failed: { step: name, message: String(error?.message || error) } }
    }
  }
  const finish = (failed) => ({ ok: !failed, previousVersion, candidateVersion, steps, ...(failed || {}) })

  let r = await step('alignTemplateSecurityPins', () => {
    const consumer = readJson(join(repo, 'package.json'))
    const pins = old.alignTemplateSecurityPins({ consumer, baseTemplate, candidateTemplate: old.readInstalledTemplatePackageManifest(repo) })
    writeJson(join(repo, 'package.json'), pins.manifest)
    writeConsumerLock(repo)
  })
  if (r.failed) return finish(r.failed)
  // 舊程式的出處驗證讀 scaffold lock 的那一步(順序照 v0.1.0-beta.166 的一般網路路徑 d944c7adb3d5:scripts/verify-upgrade-evidence.mjs:870 → :976 → :990)。
  r = await step(SCAFFOLD_STEP, () => old.validateProductTemplateScaffoldLock(JSON.parse(JSON.stringify(candidateScaffoldLock))))
  if (r.failed) return finish(r.failed)
  r = await step('validateInstalledForkCorpus(incoming)', () => {
    const corpus = old.validateInstalledForkCorpus(repo)
    if (corpus.evidence.releaseVersion !== candidateVersion) throw new Error(`incoming corpus release ${corpus.evidence.releaseVersion} ≠ ${candidateVersion}`)
    return corpus
  })
  if (r.failed) return finish(r.failed)
  const incomingCorpus = r.value
  r = await step('validateInstalledProviderTransition', () => old.validateInstalledProviderTransition(previousCorpus, incomingCorpus))
  if (r.failed) return finish(r.failed)
  const providerTransition = r.value
  r = await step('authorizeDisposableProviderRefreshTransaction', () => old.authorizeDisposableProviderRefreshTransaction({ projectDir: repo, verifiedCorpus: incomingCorpus, providerTransition }))
  if (r.failed) return finish(r.failed)
  const transactionCapability = r.value
  r = await step('refreshLaunchers', () => {
    const refresh = old.refreshLaunchers(repo, { dryRun: false, verifiedCorpus: incomingCorpus, providerTransition, transactionCapability })
    if (refresh?.error || refresh?.skipped) throw new Error(`protected-base materializer did not converge:${refresh?.error || refresh?.skipped}`)
    return refresh
  })
  if (r.failed) return finish(r.failed)
  r = await step('validateUpgradeOperations', () => {
    git(repo, ['add', '-A', '--', '.'])
    const operations = old.stagedUpgradeOperations(repo)
    const workspaceDependencyManifests = old.stagedWorkspaceDependencyManifests(repo, 'HEAD', candidateVersion, operations)
    const retirementDeletes = providerTransition.retirements
      .flatMap((retirement) => retirement.surfaces.map((surface) => ({ kind: surface.kind, path: surface.path, sha256: surface.sha256 })))
      .sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0))
    // buildUpgradeAuthority 另驗 npm provenance / toolchain(發版前不存在);validateUpgradeOperations 只讀下面這幾欄,其餘兩欄照形狀放 null。
    return old.validateUpgradeOperations(operations, {
      schemaVersion: 1,
      previousCorpus: previousCorpus.evidence,
      incomingCorpus: incomingCorpus.evidence,
      provenance: null,
      toolchain: null,
      previousMaterialization: previousCorpus.manifest.consumer.materialization,
      incomingMaterialization: incomingCorpus.manifest.consumer.materialization,
      retirementDeletes,
      workspaceDependencyManifests,
    })
  })
  if (r.failed) return finish(r.failed)
  r = await step('collectProviderMutationPaths', () => old.collectProviderMutationPaths(incomingCorpus.manifest))
  return finish(r.failed)
}

/** 第三個對照組的候選:已發布的 v0.1.0-beta.168;tag 還不存在時(168 發布前)只收「工作樹就是 168」。 */
function runtimePinControlCandidate() {
  const tagged = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${RUNTIME_PIN_CONTROL.candidateRef}^{commit}`], { cwd: ROOT, encoding: 'utf8' })
  if (tagged.status === 0) return packageRootFrom({ ref: RUNTIME_PIN_CONTROL.candidateRef }, 'runtime-pin-control-candidate')
  const working = readJson(join(ROOT, DS_DIR, 'package.json')).version
  if (working !== RUNTIME_PIN_CONTROL.candidateVersion) {
    throw new InstrumentError(`讀不到 ${RUNTIME_PIN_CONTROL.candidateRef},工作樹又是 ${working} 不是 ${RUNTIME_PIN_CONTROL.candidateVersion}(CI 的 checkout 要 fetch-depth: 0 才有 tag)`)
  }
  return packageRootFrom({ workingTree: join(ROOT, DS_DIR) }, 'runtime-pin-control-candidate')
}

function parseArgs(argv) {
  const opts = { selftest: false, json: false }
  for (const arg of argv) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(arg)
    if (!m) throw new InstrumentError(`看不懂的參數:${arg}`)
    const [, key, value] = m
    if (key === 'selftest' || key === 'json') opts[key] = true
    else if (['previous', 'previous-package', 'candidate-ref', 'candidate-package', 'expect-red'].includes(key) && value) opts[key] = value
    else throw new InstrumentError(`看不懂的參數:${arg}`)
  }
  return opts
}

const describe = (result) => (result.ok
  ? `✅ ${result.previousVersion} 的升級程式 × ${result.candidateVersion} 的套件:${result.steps.length} 步全過(${result.steps.join(' → ')})`
  : `❌ ${result.previousVersion} 的升級程式 × ${result.candidateVersion} 的套件:停在 ${result.step}\n   ${result.message}`)

async function main(argv) {
  const opts = parseArgs(argv)
  const results = []
  if (opts.selftest) {
    // 對照組:已發布的 164 套件給 163 的程式,必須在 hookViews 封閉比對那一步紅(換掉這一步的判定、或夾具變弱都會在這裡露出)。
    const control = await runPreviousProgramOnCandidate({
      previousRoot: packageRootFrom({ ref: `v${CONTROL.previous}` }, 'control-previous'),
      candidateRoot: packageRootFrom({ ref: CONTROL.candidateRef }, 'control-candidate'),
    })
    console.log(`對照組 ${describe(control)}`)
    if (control.ok || control.step !== CONTROL.step || !CONTROL.message.test(control.message)) {
      console.error(`❌ 對照組沒有照預期紅(預期停在 ${CONTROL.step}、訊息符合 ${CONTROL.message})—— 這支閘量不到它要量的東西`)
      return 1
    }
    results.push({ control: true, ...control })
    // 第二個對照組:產生器寫成治理版 npm 的鎖檔,166 的程式必須在 scaffold lock 那一步以 SCAFFOLD-LOCK-003 紅。
    const scaffoldControl = await runPreviousProgramOnCandidate({
      previousRoot: packageRootFrom({ ref: `v${SCAFFOLD_CONTROL.previous}` }, 'scaffold-control-previous'),
      candidateRoot: packageRootFrom({ ref: SCAFFOLD_CONTROL.candidateRef }, 'scaffold-control-candidate'),
      rewriteScaffoldLock: (lock) => {
        lock.generatedEntries = lock.generatedEntries.map((entry) => ({ ...entry, generator: entry.generator.replace(/^npm@\S+ /, `npm@${SCAFFOLD_CONTROL.generatorNpm} `) }))
        return lock
      },
    })
    console.log(`對照組 ${describe(scaffoldControl)}`)
    if (scaffoldControl.ok || scaffoldControl.step !== SCAFFOLD_CONTROL.step || !SCAFFOLD_CONTROL.message.test(scaffoldControl.message)) {
      console.error(`❌ 第二個對照組沒有照預期紅(預期停在 ${SCAFFOLD_CONTROL.step}、訊息符合 ${SCAFFOLD_CONTROL.message})—— 這支閘量不到 scaffold lock 那一步`)
      return 1
    }
    results.push({ control: true, ...scaffoldControl })
    // 第三個對照組:167 的程式拿掉 isRuntimePinKey 的 npm 那一半 × 168 的套件 → 必須擋在 validateInstalledForkCorpus(incoming)。
    const runtimePinControl = await runPreviousProgramOnCandidate({
      previousRoot: packageRootFrom({ ref: `v${RUNTIME_PIN_CONTROL.previous}` }, 'runtime-pin-control-previous'),
      candidateRoot: runtimePinControlCandidate(),
      mutateProgram: (program) => {
        const file = join(program, RUNTIME_PIN_CONTROL.programFile)
        const source = readFileSync(file, 'utf8')
        if (source.split(RUNTIME_PIN_CONTROL.intact).length !== 2) throw new InstrumentError(`${RUNTIME_PIN_CONTROL.previous} 的 ${RUNTIME_PIN_CONTROL.programFile} 找不到唯一一行「${RUNTIME_PIN_CONTROL.intact}」—— 對照組改不到它要改的地方`)
        writeFileSync(file, source.replace(RUNTIME_PIN_CONTROL.intact, RUNTIME_PIN_CONTROL.mutated))
      },
    })
    console.log(`對照組 ${describe(runtimePinControl)}`)
    if (runtimePinControl.ok || runtimePinControl.step !== RUNTIME_PIN_CONTROL.step || !RUNTIME_PIN_CONTROL.message.test(runtimePinControl.message)) {
      console.error(`❌ 第三個對照組沒有照預期紅(預期停在 ${RUNTIME_PIN_CONTROL.step}、訊息符合 ${RUNTIME_PIN_CONTROL.message})—— 這支閘量不到 devDependencies.npm 跟範本換的那一步`)
      return 1
    }
    results.push({ control: true, ...runtimePinControl })
  }
  const previousVersion = opts.previous || boundPreviousRelease()
  const previousRoot = packageRootFrom(opts['previous-package'] ? { tarball: opts['previous-package'] } : { ref: `v${previousVersion}` }, 'previous')
  const actualPrevious = readJson(join(previousRoot, 'package.json')).version
  if (actualPrevious !== previousVersion) throw new InstrumentError(`上一版套件是 ${actualPrevious},不是 ${previousVersion}`)
  const candidateRoot = packageRootFrom(
    opts['candidate-package'] ? { tarball: opts['candidate-package'] } : opts['candidate-ref'] ? { ref: opts['candidate-ref'] } : { workingTree: join(ROOT, DS_DIR) },
    'candidate',
  )
  const result = await runPreviousProgramOnCandidate({ previousRoot, candidateRoot })
  results.push(result)
  console.log(describe(result))
  if (opts.json) console.log(`UPGRADE-COMPAT-RESULT ${JSON.stringify(results)}`)
  if (opts['expect-red']) {
    const expected = new RegExp(opts['expect-red'])
    if (!result.ok && expected.test(`${result.step}: ${result.message}`)) return 0
    console.error(`❌ 預期紅且符合 /${opts['expect-red']}/,實際 ${result.ok ? '綠' : `紅在 ${result.step}`}`)
    return 1
  }
  if (!result.ok && /GOV-UPGRADE-SKIPPED-RELEASE/.test(result.message)) {
    // 逐版升級(consumer-control-plane-policy.mjs SKIPPED_RELEASE_RULE)是安全不變量:只有 --previous 指定的不是這一版綁的那一版才會走到這裡。
    console.error(`   ${result.previousVersion} 不是這一版綁的上一版(provider-lifecycle immutableHead = ${boundPreviousRelease()});升級只能一版一版走,這不是資料形狀的問題。`)
  } else if (!result.ok) {
    console.error('   這一版出貨的資料,上一版的程式讀不下 —— 消費端從上一版升上來會停在同一步。')
    console.error('   改法:新欄位先讓上一版的程式收得下(讀法隨一版出貨),下一版才放進出貨的資料;fork manifest 的 materializers 五組照 refresh-fork-launchers.mjs CONSUMER_MATERIALIZER_KEYS 投影(projectConsumerMaterializers)。')
  }
  return result.ok ? 0 : 1
}

if (isDirectRun(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (error) => {
    console.error(`${error instanceof InstrumentError ? '儀器失效' : '執行錯誤'}:${error?.stack || error}`)
    process.exit(2)
  })
}
