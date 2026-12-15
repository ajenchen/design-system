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
//
// 共用前提檢查(同一個問題的第二半,唯一一份判斷):放對地方之後,repo 缺某個套件時解析仍會一路往上、借到 repo 上層的那一份
//(這台機器 repo 副本在 /tmp/claude-501 底下,上層正好就是那份汙染的 node_modules)。所以凡是打包或解析探針的量具,量完都把
// 實際載入的檔交給 foreignModuleFiles:路徑含 node_modules、實際位置卻不在 repo 裡 = 前提「新舊兩邊 / 探針與 DS 原始碼用同一份
// 依賴」不成立 → 量具失效(呼叫端丟自己的儀器失效錯並指名檔),不當通過、也不當差異。TypeScript program 給 source file 名,
// esbuild 給 metafile(foreignModulesInMetafile)。原本 public-surface 自己有一份(BL-534 govdocs d9988963),收來這裡。
// 兩面對照組:scripts/tests/lib/test-repo-scratch.mjs(暫存目錄上層放一份別的 react → os.tmpdir() 那一側解析到它、這一側解析到 repo 的;
// 前提檢查的判定表;哪些閘要守由程式從原始碼算,新寫的閘用 os.tmpdir() 開探針就紅)。
import { mkdirSync, mkdtempSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'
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

const realOrSelf = (p) => { try { return realpathSync(p) } catch { return p } }
const isInside = (file, root) => file === root || file.startsWith(root.endsWith(sep) ? root : root + sep)

/**
 * 共用前提檢查(純讀):files(量具實際載入的檔,絕對路徑)裡,路徑含 node_modules、實際位置卻不在 root(repo)裡的那幾個(實際路徑)。
 * 空 = 前提成立。root 的 node_modules 是捷徑時,它指到的實際位置也算 repo 裡;allow = 另外准許的根(例:TypeScript 自己的 lib 資料夾)。
 */
export function foreignModuleFiles(files, { root = REPO_ROOT, allow = [] } = {}) {
  const roots = [root, join(root, 'node_modules'), ...allow].map(realOrSelf)
  return [...new Set(files)].filter((name) => /[\\/]node_modules[\\/]/.test(name)).map(realOrSelf)
    .filter((real) => !roots.some((base) => isInside(real, base)))
}

/**
 * 同一個前提檢查給 esbuild 用:讀 --metafile 寫出的 JSON,inputs 的鍵(相對 esbuild 的工作目錄 cwd;別的 namespace 帶「ns:」前綴,
 * 那不是檔、跳過)換成絕對路徑後交給 foreignModuleFiles。讀不到 metafile = 量不到,丟錯(不當成前提成立)。
 */
export function foreignModulesInMetafile(metafile, { cwd, root = REPO_ROOT, allow = [] } = {}) {
  return foreignModulesInMeta(JSON.parse(readFileSync(metafile, 'utf8')), { cwd, root, allow, label: metafile })
}
/** 同上,給 esbuild JS API(build({ metafile: true }) 的 result.metafile)。 */
export function foreignModulesInMeta(meta, { cwd, root = REPO_ROOT, allow = [], label = 'metafile' } = {}) {
  if (!meta?.inputs || typeof meta.inputs !== 'object') throw new Error(`${label} 不是 esbuild metafile(沒有 inputs)`)
  const files = Object.keys(meta.inputs).filter((key) => !/^[a-z][\w-]*:/i.test(key) || isAbsolute(key)).map((key) => resolve(cwd, key))
  return foreignModuleFiles(files, { root, allow })
}
