#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 瀏覽器 job 放回工作樹的建置,就是這一格簽出的 HEAD 建的、三棵樹逐檔完整(每個檔的大小等於打包時的清單、沒有多也沒有少;清單本身以「路徑 + 位元組數」整份算的 sha256 自我核對,不是逐檔內容雜湊);
 *         參考 Storybook 另驗它記的 commit 就是這一輪要比的那一個(--expect-commit,CI 傳 git merge-base HEAD origin/main);
 *         不是的話不放回工作樹、印 STALE-BUILD / INSTRUMENT-FAIL / MISSING-BUILD 並 exit 2,那一格紅(打包端:建置不是 HEAD 的就不打包,exit 1)
 *   紅: scripts/tests/lib/test-browser-build-artifact.mjs 對臨時 git repo 逐格造:舊 commit 的 artifact、stamp 對但 build-info 被換成舊 commit、
 *       截斷一個檔、多一個檔、少一棵樹、沒有 stamp、工作樹已有建置,各自指名紅且工作樹沒有被放進任何東西;
 *       參考 Storybook 拿成候選自己建的、或沒拿到要比的 commit,也各自紅;
 *       --lib=<弄壞的副本>(拿掉 stamp 比對 / 拿掉新鮮度守衛 / 兩者都拿掉)各自 exit 1(2026-12-14 實跑)
 *   綠: 同一份夾具「對的 artifact」必綠且內容逐位元組相同、還原後 mtime 是現在;判定只讀 git 與檔案,不看時間先後、不連網,重跑結果相同
 *
 * scripts/lib/browser-build-artifact.mjs —— CI 瀏覽器 job 共用的建置(build:lib + Storybook):一個 job 建一次,其餘從 artifact 取
 *
 * 0.1.0-beta.164(BL-499;研究 governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md §4 C8 / §8 T7)。
 * 以前 30 個瀏覽器 job(matrix 展開 60 格)每格各自跑 `npm run build:lib` + `npm run build-storybook`,同一個 commit 建 60 次
 *(三次完整 CI 的步驟計時:每次約 64–65 機器分鐘花在這兩步)。現在 ci.yml 的 build-browser-artifact job 建一次,
 * 每個瀏覽器 job `needs` 它、下載同一份 artifact,經本檔核對後才放回工作樹。
 *
 *   建置 job: node scripts/lib/browser-build-artifact.mjs --pack="$RUNNER_TEMP/browser-build"
 *             把三棵建置樹(ARTIFACT_TREES)複製進暫存區,寫 browser-build-artifact.json(commit + 每棵樹的檔案清單)
 *   瀏覽器 job:node scripts/lib/browser-build-artifact.mjs --restore="$RUNNER_TEMP/browser-build"
 *             核對 → 搬回工作樹 → 把還原出來的檔時間設成現在
 *
 * 還原前要成立的(任一不成立就不放回工作樹,這一格紅):
 *   1. 暫存區的 commit = 這個 job 簽出的 HEAD(舊 artifact / 別的 commit 的 artifact → STALE-BUILD exit 2);
 *   2. 每棵樹逐檔大小與建置時的清單相同、沒有多出來的檔(下載不完整 / 混了別的東西 → INSTRUMENT-FAIL exit 2);
 *   3. storybook-static 的 build-info.json 也經新鮮度守衛(scripts/lib/launch-browser.mjs requireFreshStorybookBuild,requireCommit:
 *      一定要核得到 commit = HEAD,不走 mtime 退路)—— 全部瀏覽器閘開頭呼叫的是同一支判定;
 *   4. 工作樹裡還沒有這三棵樹(有 = 這一格已經有別的建置,不混在一起 → exit 1)。
 * 搬回之後把每個還原的檔時間設成現在:身分已經由 commit 核過,這一步讓仍以時間判新舊的舊寫法(閘裡自帶的 mtime 守衛、
 * dist 比原始碼舊的檢查、requireFreshStorybookBuild 的 mtime 退路)看到的時間順序跟「簽出之後在這一格建置」完全一樣 ——
 * 不論 artifact 下載有沒有保留原本的檔案時間(沒有實測過,兩種情形都不影響判定)。之後才改的原始碼照樣比建置新。
 *
 * 參考 Storybook(合併基底的那一份,DataTable 逐像素基準的六片與兩個比值檢查共用;2026-12-22 前各建一次):
 *   --pack-reference=<暫存區> / --restore-reference=<暫存區> --expect-commit=<這一輪要比的 main commit>,一棵樹 tmp/ref-storybook,逐檔大小照同一套清單核對。
 *   stamp 的 commit 是它自己 build-info.json 的 commit,不跟 HEAD 比(本來就是別的 commit);放回之前跟 --expect-commit 比,不是就 STALE-BUILD、不放回。
 *   CI 傳的是合併基底,與 scripts/tools/data-table-baseline-invariant.mjs 同一個算法。在這裡比,是因為兩個比值檢查自己不看參考是
 *   哪一版:參考若拿成候選自己,比值永遠接近 1、永遠綠(2026-12-23)。由呼叫端算好傳進來,是因為淺簽出的 job 也載入本檔,本檔不讀歷史。
 *
 * 結束碼:0 成立;2 + 標記(MISSING-BUILD / STALE-BUILD / INSTRUMENT-FAIL,lib/browser-gate-markers.mjs)= 建置不能用;1 = 用法 / 工作樹狀態錯。
 * 兩面對照(舊 artifact 必紅、對的 artifact 必綠、缺檔必紅):scripts/tests/lib/test-browser-build-artifact.mjs。
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, MISSING_BUILD_MARKER, STALE_BUILD_MARKER } from './browser-gate-markers.mjs'
import { isDirectRun } from './direct-run.mjs'
import { buildFileManifest, StorybookBuildNotStableError, verifyBuildManifest } from './storybook-static-snapshot.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
/** artifact 裡的三棵建置樹(repo 相對):瀏覽器閘讀的 Storybook,與 build:lib 的兩份 dist(閘與測試直接讀,Storybook 也建自它們) */
export const ARTIFACT_TREES = Object.freeze(['storybook-static', 'packages/design-system/dist', 'packages/storybook-config/dist'])
/** 參考 Storybook 的 artifact 只有這一棵樹 */
export const REFERENCE_TREE = 'tmp/ref-storybook'
export const STAMP_FILE = 'browser-build-artifact.json'
/** 還原時新鮮度守衛看的建置輸入(Storybook 與兩份 dist 都由它們建出) */
export const BUILD_INPUTS = Object.freeze(['packages/design-system/src', 'packages/storybook-config', '.storybook', 'apps', 'src'])

const headOf = (root) => { try { return execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return null } }

/**
 * 暫存區裡的 artifact 能不能用(不碰工作樹;純讀檔)。回 { ok, marker, problems, fileCount }。
 * @param {string} stageDir 下載的位置
 * @param {{ head: string|null, trees?: readonly string[] }} facts 這一格簽出的 HEAD(參考建置傳它自己的 commit);trees = 應該有哪幾棵樹
 */
export function checkStagedArtifact(stageDir, { head, trees: expected = ARTIFACT_TREES }) {
  const stampPath = join(stageDir, STAMP_FILE)
  if (!existsSync(stampPath)) return { ok: false, marker: MISSING_BUILD_MARKER, problems: [`${stampPath} 不存在(artifact 沒下載到,或不是 --pack 產生的)`], fileCount: 0 }
  let stamp = null
  try { stamp = JSON.parse(readFileSync(stampPath, 'utf8')) } catch { stamp = null }
  if (!stamp || stamp.version !== 1 || typeof stamp.trees !== 'object' || stamp.trees === null) {
    return { ok: false, marker: INSTRUMENT_FAIL_MARKER, problems: [`${STAMP_FILE} 讀不懂(要 version 1 + trees)`], fileCount: 0 }
  }
  if (!head) return { ok: false, marker: STALE_BUILD_MARKER, problems: ['讀不到這一格的 HEAD —— 無法核對 artifact 是不是從它建的'], fileCount: 0 }
  if (stamp.commit !== head) return { ok: false, marker: STALE_BUILD_MARKER, problems: [`artifact 建自 ${String(stamp.commit).slice(0, 12)},這一格的 HEAD 是 ${head.slice(0, 12)}`], fileCount: 0 }
  const problems = []
  let fileCount = 0
  const listed = Object.keys(stamp.trees).sort()
  if (JSON.stringify(listed) !== JSON.stringify([...expected].sort())) problems.push(`artifact 的樹 ${listed.join(', ')} 不是 ${expected.join(', ')}`)
  for (const rel of expected) {
    const dir = join(stageDir, rel)
    if (!existsSync(dir)) { problems.push(`${rel}:不在 artifact 裡`); continue }
    try {
      const verdict = verifyBuildManifest(dir, stamp.trees[rel] ?? null)
      if (verdict.status !== 'verified') problems.push(`${rel}:沒有檔案清單`)
      else if (verdict.extras.length) problems.push(`${rel}:多了清單外的檔 ${verdict.extras.slice(0, 5).join('、')}${verdict.extras.length > 5 ? ` …另 ${verdict.extras.length - 5} 個` : ''}`)
      else fileCount += verdict.fileCount
    } catch (error) {
      if (!(error instanceof StorybookBuildNotStableError)) throw error
      problems.push(`${rel}:${error.message}`)
    }
  }
  return problems.length ? { ok: false, marker: INSTRUMENT_FAIL_MARKER, problems, fileCount } : { ok: true, marker: null, problems, fileCount }
}

function touchTree(dir, when) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) touchTree(path, when)
    else utimesSync(path, when, when)
  }
}

function move(from, to) {
  mkdirSync(dirname(to), { recursive: true })
  try { renameSync(from, to) } catch (error) {
    if (error?.code !== 'EXDEV') throw error
    cpSync(from, to, { recursive: true })
    rmSync(from, { recursive: true, force: true })
  }
}

const fail = (code, line) => { console.error(line); process.exit(code) }

/** 建置 job:三棵樹複製進 stageDir,寫 commit + 檔案清單。root 只給測試注入。 */
export function pack(stageDir, { root = REPO } = {}) {
  const head = headOf(root)
  if (!head) fail(1, '✗ 讀不到 HEAD —— 不知道這份建置是哪個 commit 的,不打包')
  if (existsSync(stageDir) && readdirSync(stageDir).length) fail(1, `✗ ${stageDir} 已經有東西 —— 不把這次的建置跟別的混在一起`)
  let built = null
  try { built = JSON.parse(readFileSync(join(root, 'storybook-static', 'build-info.json'), 'utf8')).commit ?? null } catch { built = null }
  if (built !== head) fail(1, `✗ storybook-static/build-info.json 的 commit 是 ${built ?? '(讀不到)'},不是 HEAD ${head} —— 這份 Storybook 不是這個 job 剛建的`)
  const trees = {}
  for (const rel of ARTIFACT_TREES) {
    const from = join(root, rel)
    if (!existsSync(from) || !statSync(from).isDirectory()) fail(1, `✗ 建置缺 ${rel} —— 先跑 npm run build:lib && npm run build-storybook`)
    cpSync(from, join(stageDir, rel), { recursive: true })
    trees[rel] = buildFileManifest(join(stageDir, rel))
  }
  writeFileSync(join(stageDir, STAMP_FILE), `${JSON.stringify({ version: 1, commit: head, packedAt: new Date().toISOString(), trees }, null, 2)}\n`)
  const files = Object.values(trees).reduce((sum, m) => sum + m.fileCount, 0)
  const bytes = Object.values(trees).reduce((sum, m) => sum + m.totalBytes, 0)
  console.log(`✓ browser-build artifact:commit ${head.slice(0, 12)};${ARTIFACT_TREES.length} 棵樹 ${files} 檔 / ${bytes} 位元組 → ${stageDir}`)
}

/** 瀏覽器 job:核對 → 搬回工作樹 → 檔時間設成現在。root 只給測試注入。 */
export async function restore(stageDir, { root = REPO } = {}) {
  const head = headOf(root)
  const verdict = checkStagedArtifact(stageDir, { head })
  if (!verdict.ok) fail(2, `✗ ${verdict.marker}:共用建置 artifact 不能用 —— ${verdict.problems.join(';')}(不放回工作樹)`)
  // 同一支新鮮度守衛(全部瀏覽器閘開頭呼叫的那一支),在搬之前對暫存區的 Storybook 跑;一定要核得到 commit = HEAD
  const { requireFreshStorybookBuild } = await import('./launch-browser.mjs')
  requireFreshStorybookBuild(join(stageDir, 'storybook-static'), [...BUILD_INPUTS], { requireCommit: true, repoRoot: root, hint: '這份 artifact 不是從這一格的 HEAD 建的;重跑建置 job' })
  for (const rel of ARTIFACT_TREES) if (existsSync(join(root, rel))) fail(1, `✗ 工作樹已經有 ${rel} —— 不把 artifact 跟別的建置混在一起`)
  const now = new Date()
  for (const rel of ARTIFACT_TREES) {
    move(join(stageDir, rel), join(root, rel))
    touchTree(join(root, rel), now)
  }
  console.log(`✓ browser-build artifact:commit ${head.slice(0, 12)} = HEAD;${ARTIFACT_TREES.length} 棵樹 ${verdict.fileCount} 檔逐檔大小相符,已放回工作樹(檔時間設成 ${now.toISOString()})`)
}

const commitOfBuild = (dir) => { try { return JSON.parse(readFileSync(join(dir, 'build-info.json'), 'utf8')).commit ?? null } catch { return null } }

/** 參考建置 job:tmp/ref-storybook 複製進 stageDir,寫它自己的 commit + 檔案清單 */
export function packReference(stageDir, { root = REPO } = {}) {
  const from = join(root, REFERENCE_TREE)
  if (existsSync(stageDir) && readdirSync(stageDir).length) fail(1, `✗ ${stageDir} 已經有東西 —— 不把這次的建置跟別的混在一起`)
  if (!existsSync(join(from, 'index.json'))) fail(1, `✗ 沒有 ${REFERENCE_TREE}/index.json —— 參考 Storybook 還沒建`)
  const commit = commitOfBuild(from)
  if (!commit) fail(1, `✗ ${REFERENCE_TREE}/build-info.json 讀不到 commit —— 不知道這份參考是哪個 commit 的,不打包`)
  cpSync(from, join(stageDir, REFERENCE_TREE), { recursive: true })
  const manifest = buildFileManifest(join(stageDir, REFERENCE_TREE))
  writeFileSync(join(stageDir, STAMP_FILE), `${JSON.stringify({ version: 1, commit, packedAt: new Date().toISOString(), trees: { [REFERENCE_TREE]: manifest } }, null, 2)}\n`)
  console.log(`✓ 參考 Storybook artifact:commit ${commit.slice(0, 12)};${manifest.fileCount} 檔 / ${manifest.totalBytes} 位元組 → ${stageDir}`)
}

/** 要比 main 的每一格(像素基準六片、兩個比值檢查):逐檔核對 → 核對它就是這一輪要比的 commit 建的 → 搬到 tmp/ref-storybook */
export function restoreReference(stageDir, { root = REPO, expect = null } = {}) {
  const commit = commitOfBuild(join(stageDir, REFERENCE_TREE))
  if (!commit && existsSync(join(stageDir, STAMP_FILE))) fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}:artifact 裡讀不到 ${REFERENCE_TREE}/build-info.json 的 commit —— 不是參考 Storybook 的 artifact,或下載不完整(不放回工作樹)`)
  const verdict = checkStagedArtifact(stageDir, { head: commit, trees: [REFERENCE_TREE] })
  if (!verdict.ok) fail(2, `✗ ${verdict.marker}:參考 Storybook artifact 不能用 —— ${verdict.problems.join(';')}(不放回工作樹)`)
  if (!/^[0-9a-f]{40}$/.test(expect ?? '')) fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}:沒拿到這一輪要比的 main commit(--expect-commit 是「${expect ?? ''}」,要 40 碼)—— 合併基底算不出來,通常是這個 job 沒有簽出完整歷史(不放回工作樹)`)
  if (commit !== expect) fail(2, `✗ ${STALE_BUILD_MARKER}:參考 Storybook 建自 ${commit.slice(0, 12)},這一輪要比的 main commit 是 ${expect.slice(0, 12)} —— 比出來的不是跟 main 的差別(不放回工作樹)`)
  if (existsSync(join(root, REFERENCE_TREE))) fail(1, `✗ 工作樹已經有 ${REFERENCE_TREE} —— 不把 artifact 跟別的建置混在一起`)
  move(join(stageDir, REFERENCE_TREE), join(root, REFERENCE_TREE))
  console.log(`✓ 參考 Storybook artifact:commit ${commit.slice(0, 12)};${verdict.fileCount} 檔逐檔大小相符、就是這一輪要比的 commit,已放到 ${REFERENCE_TREE}`)
}

if (isDirectRun(import.meta.url)) {
  const [arg, ...rest] = process.argv.slice(2)
  const value = (name) => (arg?.startsWith(`--${name}=`) ? arg.slice(name.length + 3) : null)
  const mode = ['pack', 'restore', 'pack-reference', 'restore-reference'].find((name) => value(name))
  const expect = mode === 'restore-reference' && rest[0]?.startsWith('--expect-commit=') ? rest.shift().slice('--expect-commit='.length) : null
  if (rest.length || !mode) fail(1, 'usage: browser-build-artifact.mjs --pack=<暫存區> | --restore=<暫存區> | --pack-reference=<暫存區> | --restore-reference=<暫存區> --expect-commit=<commit>')
  if (mode === 'pack') pack(resolve(value(mode)))
  else if (mode === 'pack-reference') packReference(resolve(value(mode)))
  else if (mode === 'restore-reference') restoreReference(resolve(value(mode)), { expect })
  else await restore(resolve(value('restore')))
}
