#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/scenario-definition.md#Scenario B 「兩者出自同一個 mirror 產生器,同版本逐位元相同」 sha:480ed6c4c496
// scripts/generators/build-product-template-payload.mjs — 把「GitHub 範本 repo」的同一份內容打進 npm 套件(產品範本 payload)
//
// 產品 repo 有兩個入口,拿到的檔案必須逐位元相同(路徑、內容、執行權限):
//   1. GitHub 範本 repo `ajenchen/ds-product-template`(發版後 mirror-to-published-template.yml 以
//      buildPublishedTemplateMirror() 產生)
//   2. npm:`npx --package @qijenchen/design-system@<版本> qijenchen-ds-init <資料夾>`(packages/design-system/cli-init.mjs)
// 兩者共用同一個產生器 buildPublishedTemplateMirror()(scripts/tools/build-published-template-mirror.mjs),本檔不另寫第二套;
// 本檔只把它的輸出存成以內容定址的 payload:
//   packages/design-system/product-template/manifest.json   { schemaVersion, designSystemVersion, generatedBy, files:[{path, sha256, mode}] }
//   packages/design-system/product-template/blobs/<sha256>.blob
// 為什麼是 commit 進 repo 的生成物、而且不是直接放一棵樹:
//   - release 用 `npm pack ... --ignore-scripts` 打包(release.yml「Pack the exact three-package release train」),prepack 不會跑;
//   - npm pack 會丟掉 / 改名部分 dotfile(.gitignore、.npmrc),只有以雜湊命名的 blob 能原樣帶到消費端。
// payload 比 mirror 多一個檔:package-lock.json(BL-592)—— 範本相依樹的鎖,只缺設計系統自己的兩筆(它的雜湊要含住這份鎖,循環不成立)。
//   正本 = scripts/data/product-template-dependency-lock.json(scripts/tools/generate-product-template-package-lock.mjs --refresh-dependency-lock 重解);
//   init 後 `npm install --package-lock-only` 只補那兩筆,其餘版本不變;GitHub 範本 repo 的鎖由同一份補,所以兩個入口、不同天拿到同一棵樹。
//   相依宣告(範本、設計系統、storybook-config)改了而鎖沒重解 → PAYLOAD-LOCK-001 紅。
// 版本號嵌在 payload 裡(mirror 的 package.json、governance lock),升版經 release-version 階段後由
// `npm run governance:generate` 重生 —— 本檔是 governance build graph 的 product-template-payload 階段
// (scripts/data/governance-build-graph.json;protected-root-classification.json 標 generated-output,不得手改)。
// 等價證明:scripts/tests/test-product-template-init.mjs(npm pack 出來的套件跑 qijenchen-ds-init,與 mirror 逐檔對照)。
//
// 用法:
//   node scripts/generators/build-product-template-payload.mjs          產生(覆寫 manifest、補 blob、刪掉不再引用的 blob)
//   node scripts/generators/build-product-template-payload.mjs --check  重新產生到暫存資料夾比對;有漂移 exit 1,逐檔列 缺 / 多 / 不同

import { createHash } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildPublishedTemplateMirror } from '../tools/build-published-template-mirror.mjs'
import { runClosedGit } from '../lib/closed-tool-execution.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const PRODUCT_TEMPLATE_PAYLOAD_DIR = 'packages/design-system/product-template'
export const PRODUCT_TEMPLATE_PAYLOAD_SCHEMA_VERSION = 1
const GENERATED_BY = 'scripts/generators/build-product-template-payload.mjs'
const MANIFEST = 'manifest.json'
const BLOBS = 'blobs'
const BLOB_NAME = /^[a-f0-9]{64}\.blob$/
// mirror 會從這些來源整個資料夾複製(apps/template、範本資料夾)或逐檔複製(scripts)。
const MIRROR_SOURCE_ROOTS = Object.freeze(['apps/template', 'scripts', 'template/ds-product-template'])
export const PRODUCT_TEMPLATE_DEPENDENCY_LOCK = 'scripts/data/product-template-dependency-lock.json'
const PACKAGE_LOCK = 'package-lock.json'
const TEMPLATE_APP = 'apps/template'
// 設計系統自己的套件:鎖裡不留它們與巢在它們底下的那幾筆,由 npm 在 init / 發版鏡像時補。
export const PRODUCT_TEMPLATE_INTERNAL_PACKAGES = Object.freeze({
  '@qijenchen/design-system': 'packages/design-system/package.json',
  '@qijenchen/storybook-config': 'packages/storybook-config/package.json',
})
const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']
const FLATTEN_PREFIX = 'template/ds-product-template/'

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const comparePathBytes = (left, right) => Buffer.compare(Buffer.from(left, 'utf8'), Buffer.from(right, 'utf8'))

/**
 * 一棵樹的檔案清單:{ path, sha256, mode, size },依路徑位元組排序。
 * mode 只看擁有者執行位(git 的語意):有 → '755',沒有 → '644';不看 umask 造成的 664 / 600 差異。
 * symlink、特殊檔、`.git` 一律拒絕(allowRootGitMetadata 時只略過根目錄的 `.git`)。
 */
export function inventoryPayloadTree(rootPath, { allowRootGitMetadata = false } = {}) {
  const root = resolve(rootPath)
  const rootInfo = lstatSync(root)
  if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) throw new Error(`PAYLOAD-TREE-001:根目錄必須是真的資料夾:${root}`)
  const entries = []
  const visit = (directory) => {
    for (const name of readdirSync(directory).sort(comparePathBytes)) {
      const absolute = join(directory, name)
      const path = relative(root, absolute).split('\\').join('/')
      if (name === '.git') {
        if (allowRootGitMetadata && directory === root) continue
        throw new Error(`PAYLOAD-TREE-002:樹裡不得有 git 中繼資料:${path}`)
      }
      const info = lstatSync(absolute)
      if (info.isSymbolicLink()) throw new Error(`PAYLOAD-TREE-003:樹裡不得有 symlink:${path}`)
      if (info.isDirectory()) { visit(absolute); continue }
      if (!info.isFile()) throw new Error(`PAYLOAD-TREE-003:樹裡不得有特殊檔:${path}`)
      const body = readFileSync(absolute)
      entries.push({ path, sha256: sha256(body), mode: (info.mode & 0o100) ? '755' : '644', size: body.length })
    }
  }
  visit(root)
  return entries.sort((left, right) => comparePathBytes(left.path, right.path))
}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const internalNames = Object.keys(PRODUCT_TEMPLATE_INTERNAL_PACKAGES)
const isInternalLockPath = (path) => internalNames.some((name) => `${path}/`.includes(`node_modules/${name}/`))

/** 每一份會影響解析結果的相依宣告(設計系統自己的版號不算:升版不必重解)。鍵 = 鎖裡的路徑或套件名。 */
export function productTemplateDependencyInputs({ mirrorRoot, repoRoot = REPO_ROOT }) {
  const declared = (manifest) => Object.fromEntries([...DEPENDENCY_FIELDS, 'overrides'].filter((field) => manifest[field]).map((field) => [
    field, Object.fromEntries(Object.entries(manifest[field]).filter(([name]) => !internalNames.includes(name)).sort(([left], [right]) => comparePathBytes(left, right))),
  ]))
  return {
    '': declared(readJson(join(mirrorRoot, 'package.json'))),
    [TEMPLATE_APP]: declared(readJson(join(mirrorRoot, TEMPLATE_APP, 'package.json'))),
    ...Object.fromEntries(Object.entries(PRODUCT_TEMPLATE_INTERNAL_PACKAGES).map(([name, path]) => {
      // 設計系統自己的 devDependencies 不會裝進產品
      const { devDependencies, overrides, ...installed } = declared(readJson(join(repoRoot, path)))
      return [name, installed]
    })),
  }
}

/** 完整的鎖 → 出貨的那一份:拿掉設計系統自己的套件(含巢在底下的)。 */
export function withoutInternalPackages(lock) {
  return { ...lock, packages: Object.fromEntries(Object.entries(lock.packages).filter(([path]) => !isInternalLockPath(path))) }
}

/** 正本 → 這一版要出貨的 package-lock.json 內容:核對相依宣告沒變,把根與範本 app 兩筆的設計系統版號換成現在的。 */
export function productTemplateDependencyLockText({ mirrorRoot, repoRoot = REPO_ROOT, source = readJson(join(repoRoot, PRODUCT_TEMPLATE_DEPENDENCY_LOCK)) }) {
  const refresh = '跑 node scripts/tools/generate-product-template-package-lock.mjs --refresh-dependency-lock 重解'
  const inputs = productTemplateDependencyInputs({ mirrorRoot, repoRoot })
  for (const key of new Set([...Object.keys(inputs), ...Object.keys(source.inputs ?? {})])) {
    if (JSON.stringify(source.inputs?.[key]) !== JSON.stringify(inputs[key])) throw new Error(`PAYLOAD-LOCK-001:${key || '範本 package.json'} 的相依宣告與 ${PRODUCT_TEMPLATE_DEPENDENCY_LOCK} 解析時不同;${refresh}`)
  }
  const lock = structuredClone(source.lock)
  if (lock?.lockfileVersion !== 3 || !lock.packages || Object.keys(lock.packages).some(isInternalLockPath)) throw new Error(`PAYLOAD-LOCK-002:${PRODUCT_TEMPLATE_DEPENDENCY_LOCK} 不是拿掉設計系統兩筆的 lockfileVersion 3;${refresh}`)
  for (const [key, path] of [['', ''], [TEMPLATE_APP, TEMPLATE_APP]]) {
    const manifest = readJson(join(mirrorRoot, path, 'package.json'))
    for (const field of DEPENDENCY_FIELDS) {
      for (const name of internalNames) if (lock.packages[key]?.[field]?.[name] !== undefined) lock.packages[key][field][name] = manifest[field][name]
    }
  }
  return `${JSON.stringify(lock, null, 2)}\n`
}

/** 被 git 忽略、卻被 mirror 複製進去的檔(例:apps/template/.env.local)= 本機私檔要被 commit 成 blob → 擋。 */
function ignoredFilesShippedByMirror(mirrorRoot) {
  const result = runClosedGit(
    ['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory', '--', ...MIRROR_SOURCE_ROOTS],
    { cwd: REPO_ROOT, maxOutputBytes: 32 * 1024 * 1024, timeoutMs: 30_000 },
  )
  if (result.error || result.signal !== null || result.status !== 0) {
    throw new Error(`PAYLOAD-SOURCE-001:讀不到 git 忽略清單(git ls-files 結束碼 ${result.status ?? result.signal ?? result.error?.message})`)
  }
  const leaked = []
  for (const raw of String(result.stdout).split('\0').filter(Boolean)) {
    const source = raw.replace(/\/$/, '')
    const target = source.startsWith(FLATTEN_PREFIX) ? source.slice(FLATTEN_PREFIX.length) : source
    if (existsSync(join(mirrorRoot, target))) leaked.push(source)
  }
  return leaked.sort(comparePathBytes)
}

export function buildMirrorQuietly(outDir) {
  // mirror 產生器每一步都 console.log;governance:generate / --check 一次跑三趟,只在失敗時把過程印出來。
  // console.error 不攔:產生器的錯誤訊息照常即時輸出。
  const original = console.log
  const lines = []
  console.log = (...args) => { lines.push(args.map(String).join(' ')) }
  try {
    buildPublishedTemplateMirror({ outDir })
  } catch (error) {
    console.log = original
    for (const line of lines) console.log(line)
    throw error
  } finally {
    console.log = original
  }
}

/** 呼叫同一個 mirror 產生器到暫存資料夾,回傳 payload 模型 { manifest, manifestText, blobs: Map<sha256, Buffer> }。 */
export function buildProductTemplatePayloadModel() {
  const scratch = mkdtempSync(join(tmpdir(), 'ds-product-template-payload-'))
  try {
    const mirrorRoot = join(scratch, 'mirror')
    buildMirrorQuietly(mirrorRoot)
    const leaked = ignoredFilesShippedByMirror(mirrorRoot)
    if (leaked.length) {
      throw new Error(`PAYLOAD-SOURCE-002:這些被 git 忽略的本機檔會被 mirror 打進 payload(commit 進 repo、隨 npm 出貨),先移走再產生:\n${leaked.map((path) => `  - ${path}`).join('\n')}`)
    }
    writeFileSync(join(mirrorRoot, PACKAGE_LOCK), productTemplateDependencyLockText({ mirrorRoot }), { flag: 'wx', mode: 0o644 })
    const entries = inventoryPayloadTree(mirrorRoot)
    if (!entries.length) throw new Error('PAYLOAD-TREE-004:mirror 是空的')
    const designSystemVersion = JSON.parse(readFileSync(join(REPO_ROOT, 'packages/design-system/package.json'), 'utf8')).version
    const mirrorPackage = JSON.parse(readFileSync(join(mirrorRoot, 'package.json'), 'utf8'))
    if (mirrorPackage.dependencies?.['@qijenchen/design-system'] !== designSystemVersion) {
      throw new Error(`PAYLOAD-VERSION-001:mirror 釘的 DS 版本 ${mirrorPackage.dependencies?.['@qijenchen/design-system']} ≠ packages/design-system/package.json ${designSystemVersion}`)
    }
    const blobs = new Map()
    for (const entry of entries) {
      if (!blobs.has(entry.sha256)) blobs.set(entry.sha256, readFileSync(join(mirrorRoot, entry.path)))
    }
    const manifest = {
      schemaVersion: PRODUCT_TEMPLATE_PAYLOAD_SCHEMA_VERSION,
      designSystemVersion,
      generatedBy: GENERATED_BY,
      files: entries.map(({ path, sha256: digest, mode }) => ({ path, sha256: digest, mode })),
    }
    return { manifest, manifestText: `${JSON.stringify(manifest, null, 2)}\n`, blobs }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

function writePayload(model, payloadRoot) {
  mkdirSync(join(payloadRoot, BLOBS), { recursive: true })
  // payload 資料夾整個歸本檔所有:只准 manifest.json 與 blobs/,其他一律清掉。
  for (const name of readdirSync(payloadRoot)) {
    if (name !== MANIFEST && name !== BLOBS) rmSync(join(payloadRoot, name), { recursive: true, force: true })
  }
  let written = 0
  let removed = 0
  for (const [digest, body] of model.blobs) {
    const target = join(payloadRoot, BLOBS, `${digest}.blob`)
    const info = lstatSync(target, { throwIfNoEntry: false })
    if (info?.isFile() && !info.isSymbolicLink() && sha256(readFileSync(target)) === digest) continue
    if (info) rmSync(target, { recursive: true, force: true })
    writeFileSync(target, body, { mode: 0o644 })
    written += 1
  }
  for (const name of readdirSync(join(payloadRoot, BLOBS))) {
    const digest = BLOB_NAME.test(name) ? name.slice(0, 64) : null
    if (digest && model.blobs.has(digest)) continue
    rmSync(join(payloadRoot, BLOBS, name), { recursive: true, force: true })
    removed += 1
  }
  writeFileSync(join(payloadRoot, MANIFEST), model.manifestText, { mode: 0o644 })
  return { written, removed }
}

/** 已 commit 的 payload 與重新產生的模型逐項比對;回傳漂移清單(空 = 一致)。 */
export function payloadDrift(model, payloadRoot) {
  const drift = []
  if (!existsSync(payloadRoot)) return [`payload 資料夾不存在:${relative(REPO_ROOT, payloadRoot)}`]
  for (const name of readdirSync(payloadRoot)) {
    if (name !== MANIFEST && name !== BLOBS) drift.push(`多:payload 根目錄不該有 ${name}`)
  }
  let committed = null
  const manifestPath = join(payloadRoot, MANIFEST)
  const manifestInfo = lstatSync(manifestPath, { throwIfNoEntry: false })
  if (!manifestInfo?.isFile() || manifestInfo.isSymbolicLink()) drift.push(`缺:${MANIFEST}`)
  else {
    const text = readFileSync(manifestPath, 'utf8')
    try { committed = JSON.parse(text) } catch (error) { drift.push(`${MANIFEST} 不是合法 JSON:${error.message}`) }
    if (committed && text !== model.manifestText) {
      const before = drift.length
      for (const key of ['schemaVersion', 'designSystemVersion', 'generatedBy']) {
        if (committed[key] !== model.manifest[key]) drift.push(`不同:${MANIFEST} ${key} = ${JSON.stringify(committed[key])},應為 ${JSON.stringify(model.manifest[key])}`)
      }
      const actual = new Map((Array.isArray(committed.files) ? committed.files : []).map((file) => [file?.path, file]))
      const expected = new Map(model.manifest.files.map((file) => [file.path, file]))
      for (const [path, file] of expected) {
        const seen = actual.get(path)
        if (!seen) drift.push(`缺:${path}`)
        else if (seen.sha256 !== file.sha256) drift.push(`不同(內容):${path}`)
        else if (seen.mode !== file.mode) drift.push(`不同(權限 ${seen.mode} → ${file.mode}):${path}`)
      }
      for (const path of actual.keys()) if (!expected.has(path)) drift.push(`多:${path}`)
      if (drift.length === before) drift.push(`不同:${MANIFEST} 的位元組與產生結果不同(排序或格式)`)
    }
  }
  const blobRoot = join(payloadRoot, BLOBS)
  const blobNames = existsSync(blobRoot) ? readdirSync(blobRoot) : []
  for (const digest of model.blobs.keys()) {
    const target = join(blobRoot, `${digest}.blob`)
    const info = lstatSync(target, { throwIfNoEntry: false })
    if (!info) drift.push(`缺:${BLOBS}/${digest}.blob`)
    else if (!info.isFile() || info.isSymbolicLink() || sha256(readFileSync(target)) !== digest) drift.push(`不同:${BLOBS}/${digest}.blob 內容與檔名雜湊不符`)
  }
  for (const name of blobNames) {
    const digest = BLOB_NAME.test(name) ? name.slice(0, 64) : null
    if (!digest || !model.blobs.has(digest)) drift.push(`多:${BLOBS}/${name}(沒有被 manifest 引用)`)
  }
  return drift
}

export function generateProductTemplatePayload({ payloadRoot = join(REPO_ROOT, PRODUCT_TEMPLATE_PAYLOAD_DIR) } = {}) {
  const model = buildProductTemplatePayloadModel()
  const result = writePayload(model, payloadRoot)
  return { model, ...result }
}

export function checkProductTemplatePayload({ payloadRoot = join(REPO_ROOT, PRODUCT_TEMPLATE_PAYLOAD_DIR) } = {}) {
  const model = buildProductTemplatePayloadModel()
  return { model, drift: payloadDrift(model, payloadRoot) }
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) {
    console.error('usage: node scripts/generators/build-product-template-payload.mjs [--check]')
    process.exit(2)
  }
  try {
    if (args[0] === '--check') {
      const { model, drift } = checkProductTemplatePayload()
      if (drift.length) {
        console.error(`❌ product-template payload 與 buildPublishedTemplateMirror 的輸出不一致(${drift.length} 項):`)
        for (const line of drift) console.error(`  - ${line}`)
        console.error('   修:npm run governance:generate(不得手改 packages/design-system/product-template/)')
        process.exit(1)
      }
      console.log(`✓ product-template payload 與 buildPublishedTemplateMirror 輸出一致:${model.manifest.files.length} 檔 / ${model.blobs.size} blob(@qijenchen/design-system ${model.manifest.designSystemVersion})`)
    } else {
      const { model, written, removed } = generateProductTemplatePayload()
      console.log(`✓ product-template payload:${model.manifest.files.length} 檔 / ${model.blobs.size} blob(新寫 ${written}、移除 ${removed});@qijenchen/design-system ${model.manifest.designSystemVersion}`)
    }
  } catch (error) {
    console.error(`❌ ${error.message}`)
    process.exit(1)
  }
}
