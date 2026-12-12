// 規範位置的建置輸出(2026-11-27,上游判定 B4)—— 產品 repo 的「哪些資料夾是建置輸出、掃原始碼時略過」只住這一份。
//
// 規範位置 = 每個 workspace 根(repo 根、apps/<name>,DS repo 另有 packages/<name>)的**直接子資料夾**,而且名字在下面清單裡。
// 不按名字到處略過:原始碼放在 apps/x/src/dist 或 apps/x/src/build 照樣要掃(按名字略過 = 取個像輸出的資料夾名就能躲過檢查)。
//
// 巢狀子專案的輸出(BL-138,2026-12-03;例 apps/<app>/<名稱>/dist):規範位置以外的資料夾,**兩個條件都由機器證明**才略過 ——
// 名字在同一份清單裡,而且 git 把**整個資料夾**列為「未追蹤且被 .gitignore 忽略」(`git ls-files --others --ignored
// --exclude-standard --directory`;資料夾裡只要有一個追蹤中的檔,git 就只逐檔列、不列整個資料夾)。所以:
//   · 追蹤中的檔永遠照掃(提交進 repo 的原始碼,取什麼資料夾名都躲不掉);未追蹤但沒被忽略的新檔照掃;
//   · CI 的乾淨 checkout 在建置前沒有未追蹤的東西,結果不變;
//   · 不是這個 repo 的 git 頂層(沒有 git、在外層 repo 裡、git 跑不起來)→ 一個巢狀資料夾都不略過(照舊全掃)。
// 判定:untrackedIgnoredOutputDirectories(純函式)。git 由呼叫端跑:governance-check.mjs 用 runClosedGit,
// lint-ds-internal-imports.mjs / consumer-source-harness.mjs 用本檔的 readUntrackedIgnoredOutputDirectories,
// hook 端 _micro_geometry.sh 以 python 跑同一組參數(逐字相同由 scripts/tests/test-setup-governance.mjs 守)。
//
// 使用端:
//   - scripts/lint-ds-internal-imports.mjs、scripts/consumer-source-harness.mjs —— import 本檔(兩支與本檔都以受管檔出貨給產品 repo)
//   - scripts/governance-check.mjs —— 以單一檔出貨給產品 repo(不能 import),同一份清單寫成字面值
//   - packages/design-system/ds-canonical/hooks/lib/_micro_geometry.sh —— hook 端(shell + python)同一份清單寫成字面值
//   後兩處與本檔逐字相同由 scripts/tests/test-setup-governance.mjs 的「consumer output roots」測試守(漂移就紅)。
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'

export const CONSUMER_OUTPUT_DIRECTORY_NAMES = Object.freeze([
  'node_modules', 'dist', 'build', 'coverage', 'storybook-static', '.next', '.turbo', '.cache', '.vite',
])

/** directory 是不是 workspaceRoot 的規範位置建置輸出(直接子資料夾 + 名字在清單裡) */
export function isCanonicalOutputRoot(workspaceRoot, directory) {
  const dir = resolve(directory)
  return dirname(dir) === resolve(workspaceRoot) && CONSUMER_OUTPUT_DIRECTORY_NAMES.includes(basename(dir))
}

/** 在 repo 根跑的 git 參數(hook 端 python 寫同一組字面值) */
export const UNTRACKED_IGNORED_GIT_ARGS = Object.freeze(['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory'])

/** 純函式:上面那條 git 的輸出(-z)→ 整個資料夾未追蹤且被忽略、名字在清單裡的資料夾(repoRoot 底下的絕對路徑) */
export function untrackedIgnoredOutputDirectories(repoRoot, lsFilesOutput) {
  const root = resolve(repoRoot)
  const directories = new Set()
  for (const entry of String(lsFilesOutput ?? '').split('\0')) {
    if (!entry.endsWith('/')) continue
    const parts = entry.slice(0, -1).split('/')
    if (parts.some((part) => part === '' || part === '.' || part === '..')) continue
    if (!CONSUMER_OUTPUT_DIRECTORY_NAMES.includes(parts.at(-1))) continue
    directories.add(resolve(root, ...parts))
  }
  return directories
}

// git 只用來讀狀態:關掉 fsmonitor(repo 設定可以讓 ls-files 執行任意指令)、不讀系統 / 使用者設定、環境只留 PATH。
function runPlainGit(args, cwd) {
  const result = spawnSync('git', ['-c', 'core.fsmonitor=false', ...args], {
    cwd,
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', LC_ALL: 'C' },
    maxBuffer: 64 * 1024 * 1024,
    shell: false,
    timeout: 15_000,
    windowsHide: true,
  })
  return { ok: !result.error && result.status === 0, stdout: String(result.stdout ?? '') }
}

/**
 * repoRoot 是 git 頂層時讀出巢狀輸出資料夾;不是(或 git 跑不起來)→ 空集合 = 不略過任何巢狀資料夾。
 * 回傳的路徑接在呼叫端給的 repoRoot 上(不換成 realpath),與呼叫端走訪時組出的路徑同一個形式。
 */
export function readUntrackedIgnoredOutputDirectories(repoRoot, { runGit = runPlainGit } = {}) {
  const given = resolve(repoRoot)
  let real
  try { real = realpathSync(given) } catch { return new Set() }
  const topLevel = runGit(['rev-parse', '--show-toplevel'], real)
  if (!topLevel.ok) return new Set()
  try {
    if (realpathSync(topLevel.stdout.trim()) !== real) return new Set()
  } catch { return new Set() }
  const listed = runGit([...UNTRACKED_IGNORED_GIT_ARGS], real)
  return listed.ok ? untrackedIgnoredOutputDirectories(given, listed.stdout) : new Set()
}
