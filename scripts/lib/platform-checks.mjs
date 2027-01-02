#!/usr/bin/env node
/**
 * 每天的 Mac 與 Windows 檢查(.github/workflows/a11y-and-size.yml):Linux 建一次、那兩台直接拿來用;沒變就不跑。
 *
 *   --changed --github-output <檔>   從上次那兩台都綠之後,main 有沒有改到會影響結果的東西 → 寫 run=true / false,印一行理由
 *   --pack=<暫存區>                   在 browser-build-artifact.mjs --pack 之後:再放進那兩台要的套件與先打包好的測試頁
 *   --unpack=<暫存區>                 那兩台簽出之後:把套件放到 node_modules,開一次這台裝好的瀏覽器,印是哪一版
 *
 * 為什麼不在那兩台各自安裝:要的套件只有 PACKAGES 三個,都是純 JS,Linux 上裝好的直接能用;原生的(esbuild、tailwindcss)只有打包測試頁要,
 * 在 Linux 先打包好(ds-source-harness.mjs DS_HARNESS_PAGES)。瀏覽器用 GOVERNANCE_BROWSER_CHANNEL 開那台自己裝好的。
 *
 * 「沒變」怎麼算:GitHub 上 main 最近一次真的開了那兩台的 run,每一格都綠,而且從那個 commit 到現在,INPUTS 與各檢查的程式一個字都沒改。
 * 那次紅了、讀不到、往回 RUNS_READ 次都沒開過、commit 拿不到 → 一律照跑(沒讀到 ≠ 沒變)。只有排程會略過;按按鈕、派發、分支上的請求都照跑。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUILD_INPUTS } from './browser-build-artifact.mjs'
import { isDirectRun } from './direct-run.mjs'
import { relativeRuntimeImports, runtimeDependencyCandidates } from './runtime-dependency-closure.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const WORKFLOW = '.github/workflows/a11y-and-size.yml'
/** 那兩台的檢查 import 得到的套件(playwright-core 是 playwright 自己要的) */
export const PACKAGES = Object.freeze(['playwright', 'playwright-core', 'pngjs'])
/** 測試頁要先打包的檢查(它們讀 DS 原始碼,不讀 Storybook) */
const BUNDLED = Object.freeze(['scripts/gates/browser/data-table-scrollbar-follows.mjs'])
/** 往回讀幾次 run 找「上次真的開了那兩台」的那一次;都沒有就照跑,所以連續沒變時最多隔這麼多天還是會跑一次(那兩台的系統與瀏覽器自己也會更新) */
const RUNS_READ = 30
/** 建置與瀏覽器版本由這些決定(說明文件不算:沒有進 Storybook 的畫面) */
const INPUTS = Object.freeze([...BUILD_INPUTS, WORKFLOW, '.node-version', ...['', 'packages/design-system/'].flatMap((dir) => ['package*.json', 'tsconfig*.json', '*.ts', '*.mjs'].map((name) => `:(glob)${dir}${name}`))])
const NOT_INPUTS = Object.freeze([':(exclude,glob)**/*.md'])

/** workflow 的指令列(註解不算)叫到的每一支程式,連同它們 import 到的全部檔案,與程式裡點名的 scripts/ 資料檔 */
export function checkSources(root = REPO, workflow = readFileSync(join(root, WORKFLOW), 'utf8')) {
  const commands = workflow.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
  const queue = [...new Set(commands.match(/scripts\/[\w./-]+\.mjs/g) ?? [])], seen = new Set()
  while (queue.length) {
    const file = queue.pop()
    if (seen.has(file) || !existsSync(join(root, file))) continue
    seen.add(file)
    const source = readFileSync(join(root, file), 'utf8')
    for (const data of source.match(/scripts\/data\/[\w./-]+\.json/g) ?? []) if (existsSync(join(root, data))) seen.add(data)
    for (const dependency of relativeRuntimeImports(source)) queue.push(...runtimeDependencyCandidates(file, dependency).candidates.map((path) => posix.normalize(path)))
  }
  return [...seen].sort()
}

/** Mac / Windows 那幾格 = 不是開在 Linux 上、而且真的跑了的 job(略過的沒有量到任何東西) */
const platformJobs = (jobs) => jobs.filter((job) => job.conclusion !== 'skipped' && job.labels.some((label) => /^(?:macos|windows)-/.test(label)))

/**
 * 這次要不要開那兩台。read(路徑)= 讀 GitHub API 的 JSON,讀不到就丟錯;changedSince(commit)= 從那個 commit 到現在改到的檔,拿不到就丟錯。
 * @returns {Promise<{ run: boolean, why: string }>}
 */
export async function decide({ event, repository, runId, read, changedSince }) {
  if (event !== 'schedule') return { run: true, why: `不是排程(${event}),照跑` }
  try {
    const { workflow_runs: runs } = await read(`repos/${repository}/actions/workflows/${WORKFLOW.split('/').at(-1)}/runs?branch=main&status=completed&per_page=${RUNS_READ}`)
    for (const run of runs) {
      if (String(run.id) === String(runId) || run.head_branch !== 'main') continue
      const jobs = platformJobs((await read(`repos/${repository}/actions/runs/${run.id}/jobs?per_page=100`)).jobs)
      if (!jobs.length) continue
      const red = jobs.filter((job) => job.conclusion !== 'success')
      if (red.length) return { run: true, why: `上次(${run.html_url})沒有全綠:${red.map((job) => job.name).join('、')},照跑` }
      const changed = await changedSince(run.head_sha)
      if (!changed.length) return { run: false, why: `上次兩台都綠(${run.html_url},${run.head_sha.slice(0, 9)})之後,元件、樣式、範例與這幾支檢查都沒改,這次不跑` }
      return { run: true, why: `上次兩台都綠(${run.head_sha.slice(0, 9)})之後改了 ${changed.length} 個檔(例:${changed.slice(0, 3).join('、')}),照跑` }
    }
    return { run: true, why: `main 最近 ${runs.length} 次都沒有真的開過那兩台,照跑` }
  } catch (error) {
    return { run: true, why: `讀不到上次的結果(${String(error?.message ?? error).split('\n')[0]}),不知道有沒有變,照跑` }
  }
}

async function readGitHub(path) {
  const get = (token) => fetch(`https://api.github.com/${path}`, { headers: { accept: 'application/vnd.github+json', ...(token && { authorization: `Bearer ${token}` }) }, signal: AbortSignal.timeout(30_000) })
  let response = await get(process.env.GITHUB_TOKEN)
  if ([401, 403].includes(response.status)) response = await get('') // 公開庫:token 沒有讀 Actions 的權限時改用公開讀取,不為此多開權限
  if (!response.ok) throw new Error(`HTTP ${response.status} ${path}`)
  return response.json()
}

const git = (...args) => execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
/** 從 sha 到 HEAD 改到、會影響那兩台結果的檔(本機沒有那個 commit 就先抓;抓不到就丟錯) */
export function changedSince(sha) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`commit 寫法不對:${sha}`)
  try { git('cat-file', '-e', `${sha}^{commit}`) } catch { git('fetch', '--quiet', '--no-tags', '--depth=1', 'origin', sha) }
  return git('diff', '--name-only', '--no-renames', '-z', sha, 'HEAD', '--', ...INPUTS, ...checkSources(), ...NOT_INPUTS).split('\0').filter(Boolean)
}

/** Linux 那一格:套件與測試頁放進暫存區 */
function pack(stage) {
  for (const name of PACKAGES) {
    // .local-browsers = 裝在套件底下的瀏覽器,那兩台用自己裝好的
    cpSync(join(REPO, 'node_modules', name), join(stage, 'node_modules', name), { recursive: true, dereference: true, filter: (from) => !from.includes('.local-browsers') })
  }
  const pages = join(stage, 'harness-pages')
  for (const check of BUNDLED) {
    const result = spawnSync(process.execPath, [join(REPO, check), '--bundle-only'], { cwd: REPO, stdio: 'inherit', env: { ...process.env, DS_HARNESS_PAGES: pages } })
    if (result.status !== 0) throw new Error(`${check} --bundle-only 結束碼 ${result.status}`)
  }
  console.log(`✓ 套件 ${PACKAGES.join('、')} 與測試頁 ${readdirSync(pages).length} 份 → ${stage}`)
}

/** Mac / Windows 那一格:套件放到 node_modules(這一格沒有安裝任何東西),再確認這台的瀏覽器開得起來 */
async function unpack(stage) {
  const target = join(REPO, 'node_modules')
  if (existsSync(target)) throw new Error(`已經有 ${target} —— 不把傳過來的套件跟別的混在一起`)
  mkdirSync(target)
  for (const name of PACKAGES) cpSync(join(stage, 'node_modules', name), join(target, name), { recursive: true })
  const { launchBrowser } = await import('./launch-browser.mjs')
  const browser = await launchBrowser()
  console.log(`✓ 套件 ${PACKAGES.join('、')};瀏覽器:這台裝好的 ${process.env.GOVERNANCE_BROWSER_CHANNEL} ${browser.version()}(${process.platform})`)
  await browser.close()
}

if (isDirectRun(import.meta.url)) {
  const [mode, ...rest] = process.argv.slice(2)
  if (mode === '--changed' && rest[0] === '--github-output' && rest[1] && rest.length === 2) {
    const { GITHUB_EVENT_NAME: event, GITHUB_REPOSITORY: repository, GITHUB_RUN_ID: runId } = process.env
    const { run, why } = await decide({ event, repository, runId, read: readGitHub, changedSince })
    appendFileSync(rest[1], `run=${run}\n`)
    console.log(why)
  } else if (mode?.startsWith('--pack=') && !rest.length) pack(resolve(mode.slice('--pack='.length)))
  else if (mode?.startsWith('--unpack=') && !rest.length) await unpack(resolve(mode.slice('--unpack='.length)))
  else { console.error('usage: platform-checks.mjs --changed --github-output <檔> | --pack=<暫存區> | --unpack=<暫存區>'); process.exitCode = 2 }
}
