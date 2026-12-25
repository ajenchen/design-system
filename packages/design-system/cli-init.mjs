#!/usr/bin/env node
// cli-init.mjs — `qijenchen-ds-init [資料夾] [--setup]`:用本套件內附的產品範本開一個新的產品 repo
//
// 產品 repo 有兩個入口,拿到的檔案逐位元相同(路徑、內容、執行權限):
//   - GitHub 範本 repo ajenchen/ds-product-template 的「Use this template」
//   - npm:`npx --package @qijenchen/design-system@<版本> qijenchen-ds-init <資料夾>`(本檔)
// 兩邊都是同一個產生器(DS repo 的 scripts/tools/build-published-template-mirror.mjs)的輸出;本套件內附它的內容定址副本
// product-template/manifest.json + blobs/<sha256>.blob(scripts/generators/build-product-template-payload.mjs 產生、governance build
// graph 驗證;CI 的 scripts/tests/test-product-template-init.mjs 以 npm pack 出來的套件實跑本檔,與 mirror 逐檔對照)。
// 唯一不同的檔:package-lock.json —— 兩邊從同一份相依鎖開始(BL-592),本套件附的那一份只缺設計系統自己的兩筆(它們的雜湊要等套件打包完
// 才有),由「下一步」的 npm install --package-lock-only 補上;範本 repo 的由發版流程補好。所以同一版不論哪一天、從哪個入口建,相依版本都相同。
//
// 順序(任一步失敗就停,不留半套):
//   1. 讀 manifest,核對 designSystemVersion = 本套件版本、每條路徑安全(相對、沒有 .. 與 .git)、權限只有 644 / 755;
//   2. 逐一驗每個 blob 的 sha256 —— 全部通過才動檔案系統;
//   3. 目標必須還不存在,或是空資料夾(只有 .git 也可以),且不是 symlink;
//   4. 先寫進目標裡的暫存子資料夾並逐檔讀回驗證,再整批搬到目標根目錄;中途失敗就刪掉暫存與已搬的,目標回到原狀。
// 不建立 symlink、不寫目標資料夾以外的任何地方。只用 Node 內建模組。
//
// 寫完之後(2026-12-01,BL-119):
//   - 不帶 --setup:不執行任何程式,只印「下一步」—— 使用者自己跑的那幾個指令。
//   - 帶 --setup:在目標資料夾裡依序執行**同一份**指令清單(SETUP_STEPS;印出來的「下一步」也由它產生,兩邊不會分岔):
//     git init(目標原本已有 .git 就跳過)→ npm install --package-lock-only → npm run setup:all。
//     git / npm 照 PATH 找、不經 shell、環境原樣傳下去 —— 與使用者自己打這幾個指令相同,簽章驗證與治理檢查照常跑、不跳過。
//     任一步非 0 結束(或執行不起來)就停在那一步、不跑後面的,以該步的結束碼結束(拿不到結束碼 = 1),
//     並印出從哪一步接著跑;已寫好的檔不刪(它們已逐檔驗過,接著跑就好)。
//   - 兩種都在最後醒目提示「在專案資料夾重開 Claude Code、第一次選信任」:在別的資料夾開,專案的規則、hooks、skills
//     都不載入、也沒有提示;資料夾沒信任時,專案的 AGENTS.md / CLAUDE.md 不載入(157 實測:技能與 SessionStart hook 仍在,
//     Claude Code 只印「workspace has not been trusted」)。重開是使用者的動作,指令不代做。
// 寫出的檔與有沒有 --setup 無關(scripts/tests/test-product-template-init.mjs 的等價比對;--setup 的步驟順序、失敗即停
// 也在同一支以記錄呼叫的 git / npm 替身驗證,不連網)。
//
// 2026-11-30 取代第一代做法(2026-05:把 node_modules 內的 ds-canonical symlink 成 .claude/design-system、
// symlink CLAUDE.design-system.md、寫一份指路的 AGENTS.md)。消費端治理自 2026-07-28 起由鎖定、以內容定址的
// ds-canonical/fork/consumer/(經 npm run sync-all 投影)提供,第一代一直沒有退場;0.x 不留舊行為
// (ds-canonical/references/props-naming.md「相容政策」),變更登記在 ds-changes.json 的 0.1.0-beta.157。

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGE_ROOT = dirname(fileURLToPath(import.meta.url))
const PAYLOAD_ROOT = join(PACKAGE_ROOT, 'product-template')
const PAYLOAD_SCHEMA_VERSION = 1
const MANIFEST_KEYS = ['designSystemVersion', 'files', 'generatedBy', 'schemaVersion']
const FILE_KEYS = ['mode', 'path', 'sha256']
const SHA256 = /^[a-f0-9]{64}$/
const MODES = new Map([['644', 0o644], ['755', 0o755]])
const STAGING_PREFIX = '.qijenchen-ds-init-'
const SETUP_FLAG = '--setup'
const USAGE = [
  `用法:qijenchen-ds-init [資料夾] [${SETUP_FLAG}]`,
  '  在還不存在、或空的資料夾(只有 .git 也可以)建立產品 repo,內容與 GitHub 範本 repo',
  '  ajenchen/ds-product-template 同版本的檔案逐位元相同。沒給資料夾 = 目前資料夾。',
  `  ${SETUP_FLAG}  寫完檔後在該資料夾依序跑 git init(已有 .git 就跳過)→ npm install --package-lock-only`,
  '           → npm run setup:all;任一步失敗就停在那一步、非 0 結束,並印出從哪一步接著跑。',
  '  建好後一定要在專案資料夾重開 Claude Code(第一次選信任),專案規則才會載入。',
  '  公司網路只連得到內部 npm 鏡像(Artifactory / Nexus):在使用者 ~/.npmrc 設 registry=<鏡像網址>(本指令與',
  '  npm install 用它),並在專案提交 governance/npm-registry.json(setup:all 與治理檢查用它),寫法見 README.md',
  '  「Company npm registry mirror」。',
].join('\n')

/**
 * 建好之後要跑的指令 —— 「下一步」的清單與 --setup 實際執行的是同一份。
 * command / args 直接交給 spawnSync(不經 shell);shown 是印給人看、可以照打的那一行。
 */
function setupSteps({ hasGit }) {
  const steps = []
  if (!hasGit) steps.push({ command: 'git', args: ['init'], why: 'setup:all 與治理檢查都在 git repo 裡跑' })
  steps.push({
    command: 'npm',
    args: ['install', '--package-lock-only', '--no-audit', '--no-fund'],
    why: '在內附的 package-lock.json 補上設計系統自己的兩筆,其餘版本不變',
  })
  steps.push({ command: 'npm', args: ['run', 'setup:all'], why: '照鎖檔安裝、驗簽章、跑治理檢查(README.md「First setup」)' })
  return steps.map((step) => ({ ...step, shown: [step.command, ...step.args].join(' ') }))
}

class InitError extends Error {}
const fail = (message) => { throw new InitError(message) }
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const sameKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',') === keys.join(',')

function readRegularJson(path, label) {
  const info = lstatSync(path, { throwIfNoEntry: false })
  if (!info?.isFile() || info.isSymbolicLink()) fail(`套件缺少 ${label}(請重新安裝 @qijenchen/design-system)`)
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    return fail(`${label} 不是合法 JSON:${error.message}`)
  }
}

function isSafeRelativePath(path) {
  if (typeof path !== 'string' || !path || isAbsolute(path) || /[\\\0\r\n]/.test(path)) return false
  const parts = path.split('/')
  return parts.every((part) => part && part !== '.' && part !== '..' && part !== '.git')
}

/** 讀 manifest、核對版本與形狀、驗每個 blob 的 sha256;全部在寫任何檔之前完成。 */
function loadVerifiedPayload() {
  const pkg = readRegularJson(join(PACKAGE_ROOT, 'package.json'), 'package.json')
  const manifest = readRegularJson(join(PAYLOAD_ROOT, 'manifest.json'), 'product-template/manifest.json')
  if (!sameKeys(manifest, MANIFEST_KEYS) || manifest.schemaVersion !== PAYLOAD_SCHEMA_VERSION) {
    fail(`product-template/manifest.json 的格式不是本版 CLI 認得的 schemaVersion ${PAYLOAD_SCHEMA_VERSION}`)
  }
  if (manifest.designSystemVersion !== pkg.version) {
    fail(`product-template 的版本 ${manifest.designSystemVersion} ≠ 套件版本 ${pkg.version}(套件內容不一致,請重新安裝)`)
  }
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) fail('product-template/manifest.json 沒有任何檔')
  const files = []
  const paths = new Set()
  for (const [index, entry] of manifest.files.entries()) {
    const where = `product-template/manifest.json files[${index}]`
    if (!sameKeys(entry, FILE_KEYS)) fail(`${where} 欄位不對(只能有 path / sha256 / mode)`)
    if (!isSafeRelativePath(entry.path)) fail(`${where} 路徑不安全:${JSON.stringify(entry.path)}`)
    if (!SHA256.test(entry.sha256)) fail(`${where} sha256 格式不對`)
    if (!MODES.has(entry.mode)) fail(`${where} 權限只能是 644 或 755:${JSON.stringify(entry.mode)}`)
    if (paths.has(entry.path)) fail(`${where} 路徑重複:${entry.path}`)
    paths.add(entry.path)
    files.push(entry)
  }
  for (const { path } of files) {
    const parts = path.split('/')
    for (let depth = 1; depth < parts.length; depth += 1) {
      if (paths.has(parts.slice(0, depth).join('/'))) fail(`product-template/manifest.json 的 ${parts.slice(0, depth).join('/')} 同時是檔案與資料夾`)
    }
  }
  const blobs = new Map()
  for (const { sha256: digest } of files) {
    if (blobs.has(digest)) continue
    const blobPath = join(PAYLOAD_ROOT, 'blobs', `${digest}.blob`)
    const info = lstatSync(blobPath, { throwIfNoEntry: false })
    if (!info?.isFile() || info.isSymbolicLink()) fail(`套件缺少 product-template/blobs/${digest}.blob(請重新安裝)`)
    const body = readFileSync(blobPath)
    if (sha256(body) !== digest) fail(`product-template/blobs/${digest}.blob 內容與雜湊不符(套件損毀或被改過,請重新安裝);沒有寫入任何檔`)
    blobs.set(digest, body)
  }
  return { version: pkg.version, files, blobs }
}

/** 目標:不存在,或是空資料夾(只有 .git 也可以);不得是 symlink 或檔案。 */
function inspectTarget(target) {
  const info = lstatSync(target, { throwIfNoEntry: false })
  if (!info) return { existed: false, hasGit: false }
  if (info.isSymbolicLink()) fail(`目標是 symlink,不寫入:${target}`)
  if (!info.isDirectory()) fail(`目標已存在而且不是資料夾:${target}`)
  const names = readdirSync(target)
  const others = names.filter((name) => name !== '.git')
  if (others.length) {
    const listed = others.sort().slice(0, 5).join('、')
    fail(`目標資料夾不是空的(只允許已有 .git),沒有寫入任何檔:${target}\n  已有:${listed}${others.length > 5 ? ` 等 ${others.length} 項` : ''}`)
  }
  return { existed: true, hasGit: names.includes('.git') }
}

function materialize(target, payload, { existed }) {
  if (!existed) mkdirSync(target, { recursive: true })
  const staging = mkdtempSync(join(target, STAGING_PREFIX))
  const topLevel = [...new Set(payload.files.map(({ path }) => path.split('/')[0]))].sort()
  const moved = []
  const inside = (root, path) => {
    const destination = join(root, ...path.split('/'))
    const rel = relative(root, destination)
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) fail(`路徑跑出目標資料夾:${path}`)
    return destination
  }
  try {
    for (const file of payload.files) {
      const destination = inside(staging, file.path)
      mkdirSync(dirname(destination), { recursive: true })
      // wx:路徑已存在(含 symlink)就失敗,不覆寫、不跟隨連結;chmod 補回被 umask 拿掉的位元。
      writeFileSync(destination, payload.blobs.get(file.sha256), { flag: 'wx', mode: MODES.get(file.mode) })
      chmodSync(destination, MODES.get(file.mode))
    }
    for (const file of payload.files) {
      const destination = inside(staging, file.path)
      const info = lstatSync(destination)
      const executable = (info.mode & 0o100) !== 0
      if (!info.isFile() || executable !== (file.mode === '755') || sha256(readFileSync(destination)) !== file.sha256) {
        fail(`寫入後讀回驗證失敗:${file.path}`)
      }
    }
    for (const name of topLevel) {
      const destination = join(target, name)
      if (lstatSync(destination, { throwIfNoEntry: false })) fail(`寫入期間目標多了 ${name},停止`)
      renameSync(join(staging, name), destination)
      moved.push(destination)
    }
    rmdirSync(staging)
  } catch (error) {
    for (const path of moved) rmSync(path, { recursive: true, force: true })
    rmSync(staging, { recursive: true, force: true })
    if (!existed) {
      try { rmdirSync(target) } catch { /* 目標原本不存在;刪不掉代表有別的行程寫進去,不碰它 */ }
    }
    throw error
  }
}

/** 目標在目前資料夾底下才印相對路徑;在外面就印絕對路徑(避免一長串 ../)。回傳 cd 那一行(目標就是目前資料夾 = null)。 */
function cdLine(target) {
  const fromCwd = relative(process.cwd(), target)
  const shown = !fromCwd ? '.' : fromCwd.startsWith('..') || isAbsolute(fromCwd) ? target : fromCwd
  return shown === '.' ? null : `cd ${/\s/.test(shown) ? JSON.stringify(shown) : shown}`
}

function printCommands(lines, write = console.log) {
  lines.forEach(([command, why], index) => write(`  ${index + 1}. ${command}${why ? `   # ${why}` : ''}`))
}

/** 不論有沒有 --setup、成功或停在半路,最後都印:專案規則只在「專案資料夾 + 已信任」的 session 載入,重開要使用者自己做。 */
function printReopenNotice(target) {
  const cd = cdLine(target)
  const bar = '═'.repeat(64)
  console.log('')
  console.log(bar)
  console.log('⚠️  最後一步要你自己做:在專案資料夾重開 Claude Code')
  console.log(`    ${cd ? `${cd},再` : '在這個資料夾'}開 Claude Code(Codex 也一樣在這個資料夾開)。`)
  console.log('    第一次會問要不要信任這個資料夾 → 選信任。')
  console.log('    在別的資料夾開:專案的規則(AGENTS.md / CLAUDE.md)、hooks、skills 都不會載入,也沒有提示;')
  console.log('    沒選信任:專案的 AGENTS.md / CLAUDE.md 不會載入。指令不能替你重開。')
  console.log('    之後照 README.md「First setup」第 3 步之後做。')
  console.log(bar)
}

/**
 * --setup:依序執行 steps,任一步非 0 結束(或執行不起來)就停。
 * 回傳 0 = 全部完成;否則回傳該步的結束碼(拿不到 = 1),並印出卡在哪一步、從哪一步接著跑。
 */
function runSetup(target, steps) {
  console.log('')
  console.log(`═══ ${SETUP_FLAG}:在 ${target} 依序跑 ${steps.length} 步 ═══`)
  for (const [index, step] of steps.entries()) {
    const label = `${index + 1}/${steps.length}`
    console.log('')
    console.log(`▶ ${label} ${step.shown}   # ${step.why}`)
    const result = spawnSync(step.command, step.args, { cwd: target, stdio: 'inherit' })
    if (!result.error && result.status === 0) {
      console.log(`✓ ${label} ${step.shown}`)
      continue
    }
    const reason = result.error
      ? `執行不起來:${result.error.code ?? result.error.message}`
      : result.status === null ? `被訊號 ${result.signal} 中止` : `結束碼 ${result.status}`
    const rest = steps.slice(index)
    const cd = cdLine(target)
    console.error('')
    console.error(`❌ ${SETUP_FLAG} 停在第 ${label} 步:${step.shown}(${reason})—— 後面的步驟沒有跑。`)
    console.error(`   檔案已寫好、逐檔驗過,不會刪;照上面的訊息修好之後,從這一步接著跑:`)
    printCommands([...(cd ? [[cd, '']] : []), ...rest.map((s) => [s.shown, s.why])], console.error)
    console.error('   常見卡點(例:台灣本機卡在簽章驗證)與解法:@qijenchen/design-system 的 README「從零開一個產品」。')
    return Number.isInteger(result.status) && result.status > 0 ? result.status : 1
  }
  console.log('')
  console.log(`✅ ${SETUP_FLAG} 完成:${steps.map((s) => s.shown).join(' → ')}`)
  return 0
}

function main(argv) {
  if (argv.some((arg) => arg === '-h' || arg === '--help')) {
    console.log(USAGE)
    return 0
  }
  const setup = argv.includes(SETUP_FLAG)
  const unknown = argv.filter((arg) => arg.startsWith('-') && arg !== SETUP_FLAG)
  const folders = argv.filter((arg) => !arg.startsWith('-'))
  if (unknown.length || folders.length > 1 || argv.filter((arg) => arg === SETUP_FLAG).length > 1) {
    console.error(`${unknown.length ? `不認得的選項:${unknown.join(' ')}` : folders.length > 1 ? '只能給一個資料夾' : `${SETUP_FLAG} 只能給一次`}\n${USAGE}`)
    return 2
  }
  const target = resolve(folders[0] ?? '.')
  console.log('═══ @qijenchen/design-system:建立產品 repo ═══')
  const payload = loadVerifiedPayload()
  console.log(`✓ 套件內附的產品範本驗證通過:${payload.files.length} 個檔 / ${payload.blobs.size} 個 blob(sha256 全數相符,@qijenchen/design-system ${payload.version})`)
  const state = inspectTarget(target)
  materialize(target, payload, state)
  console.log(`✅ 已建立產品 repo:${target}`)
  console.log(`   ${payload.files.length} 個檔,與 GitHub 範本 repo ajenchen/ds-product-template 的 @qijenchen/design-system ${payload.version} 版逐位元相同(package-lock.json 還缺設計系統自己的兩筆,由下面的步驟補上)。`)
  const steps = setupSteps({ hasGit: state.hasGit })
  let status = 0
  if (setup) {
    status = runSetup(target, steps)
  } else {
    const cd = cdLine(target)
    console.log('')
    console.log(`下一步(下次也可以在 init 時加 ${SETUP_FLAG},寫完檔就由它依序跑完):`)
    printCommands([...(cd ? [[cd, '']] : []), ...steps.map((s) => [s.shown, s.why])])
  }
  printReopenNotice(target)
  return status
}

try {
  process.exitCode = main(process.argv.slice(2))
} catch (error) {
  console.error(`❌ ${error instanceof InitError ? error.message : error?.stack || error}`)
  process.exitCode = 1
}
