/**
 * 靜態檢查列「要看哪些檔」的共用寫法(BL-1551)。
 *
 * 保證的性質:檢查說「沒有問題」之前,它說要看的每一個資料夾都真的有檔可看。
 * 以前每支各寫一份,夾不見或改名就略過:2027-01-01 把 components/ 與 patterns/ 整個拿掉,
 * 焦點框、滑過回饋、焦點抑制、手刻選項組這幾支照樣印 ✓。
 *
 * 資料夾要在呼叫端逐字寫 repo 相對路徑:ci-steps-for-changes.mjs 從那些字面判斷改到哪裡要跑哪一支。本檔不寫任何路徑。
 * 測試:scripts/tests/lib/test-source-files.mjs(真的把夾拿掉、逐支跑的那一段在 gate-control-group-invariant.mjs --selftest)。
 */
import { existsSync, globSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fileURLToPath(new URL('../..', import.meta.url))
const SKIP = new Set(['node_modules', '.git'])

export class NothingToCheckError extends Error { name = 'NothingToCheckError' }

/** 每個夾至少要有一個:entries = [[名稱, 幾個], …];有 0 個的就丟錯並寫明少哪一個。 */
export function requireSubjects(entries) {
  const empty = entries.filter(([, count]) => !(count > 0)).map(([name]) => name)
  if (empty.length) throw new NothingToCheckError(`沒有東西可檢查:${empty.join('、')} 一個符合的檔都沒有(夾不見、改名,或副檔名換了)—— 不是通過`)
}

/**
 * 列出 dirs 底下符合 match 的檔(repo 相對、正斜線、排序過)。
 * @param {string|string[]} dirs  每一個都至少要有一個符合的檔;也可以寫 glob(`夾/**\/*.spec.md`),只有某種檔才算它的輸入時用,改別種檔就不會選到它
 * @param {RegExp|((path: string) => boolean)} match  比整條相對路徑
 * @param {{ root?: string, inside?: string[], skip?: Iterable<string> }} [options]
 *   inside = 第一個夾底下、各自也至少要有一個的子夾(只剩別的子夾有檔,不算看過);skip = 另外不進去的夾名('.*' = 點開頭的全部)。沒寫的都看,包含點開頭的夾與連結
 */
export function sourceFiles(dirs, match = () => true, { root = REPO, inside = [], skip = [] } = {}) {
  const globs = [dirs].flat().filter((dir) => /[*{]/.test(dir))
  const folderOf = (glob) => glob.slice(0, glob.search(/[*{]/)).replace(/\/[^/]*$/, '')
  const roots = [dirs].flat().map((dir) => (globs.includes(dir) ? folderOf(dir) : dir))
  const skipped = new Set([...SKIP, ...skip])
  const wanted = typeof match === 'function' ? match : (path) => match.test(path)
  const files = new Set()
  const passes = (name) => !skipped.has(name) && !(skipped.has('.*') && name.startsWith('.'))
  const walk = (dir) => {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (!passes(entry.name)) continue
      const path = `${dir}/${entry.name}`
      if (entry.isSymbolicLink() ? statSync(join(root, path)).isDirectory() : entry.isDirectory()) walk(path)
      else if (wanted(path)) files.add(path)
    }
  }
  for (const path of globs.flatMap((glob) => globSync(glob, { cwd: root }))) if (path.split('/').every(passes) && wanted(path)) files.add(path)
  for (const dir of [dirs].flat()) if (!globs.includes(dir))
    // 只有宣告的那個夾不在才當成空的;走到一半讀不到(例:斷掉的連結)照樣丟出去,訊息有路徑 —— 吞掉就會只看一半還說沒問題
    if (existsSync(join(root, dir))) walk(dir)
  const list = [...files].sort()
  requireSubjects([...roots, ...inside.map((name) => `${roots[0]}/${name}`)].map((dir) => [dir, list.filter((path) => path.startsWith(`${dir}/`)).length]))
  return list
}
