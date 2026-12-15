// 閘的暫存資料夾放在 repo 的 tmp/ 底下,不放 os.tmpdir()(0.1.0-beta.167:BL-534 與同族)。
//
// 為什麼:Node、esbuild、TypeScript 解析裸模組(react、react-day-picker…)都從「檔案所在的資料夾」往上一層層找 node_modules,
// NODE_PATH / esbuild nodePaths 只在往上都找不到時才用。探針、打包夾具、解開的舊版 tag 放在 os.tmpdir() 底下時,暫存目錄上層
// 只要有任何一份 node_modules 就先讀到那一份 —— 2026-12-15 實例:/tmp/claude-501/node_modules 是別的 session 留下的捷徑
//(指向 0.1.0-beta.164 的 node_modules),結果 rating-field-size / link-input-url-display / button-variant R7 的探針載入兩份 React
//(Invalid hook call)、public-surface 用舊版 react-day-picker / TanStack 型別比出 24 筆假「漏寫」。CI 的暫存目錄上層沒有
// node_modules,所以只有本機紅。放在 repo 的 tmp/(.gitignore 已排除)底下,往上第一個碰到的就是 repo 自己的 node_modules。
//
// 只給「要用 repo 的套件」的暫存(探針、打包夾具、解開的 tag)。要「什麼都不准往外借」的全新消費端安裝不適用 —— 那種要的是
// 上層沒有任何 node_modules,放進 repo 反而會借到 repo 的套件。
// 兩面對照組:scripts/tests/lib/test-repo-scratch.mjs(暫存目錄上層放一份別的 react → os.tmpdir() 那一側解析到它、這一側解析到 repo 的)。
import { mkdirSync, mkdtempSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
/** repo 內的暫存根(相對 repo 根);每次呼叫在底下開一個 mkdtemp 資料夾,用完由呼叫端刪 */
export const REPO_SCRATCH_DIR = 'tmp/gate-scratch'

/** 在 repo 的 tmp/gate-scratch/ 底下開一個新的暫存資料夾(mkdtemp;prefix 同 mkdtempSync 的寫法,例 'rating-field-size-') */
export function repoScratchDir(prefix, { root = REPO_ROOT } = {}) {
  const base = join(root, REPO_SCRATCH_DIR)
  mkdirSync(base, { recursive: true })
  const dir = mkdtempSync(join(base, prefix))
  if (!dir) throw new Error(`repo 暫存資料夾建立失敗(${base})`)
  return dir
}
