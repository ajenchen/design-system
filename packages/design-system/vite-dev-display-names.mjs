import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { maskComments } from '../../scripts/lib/source-comments.mjs'

/** 整行的 `X.displayName = …`、`;(X as …).displayName = …`;`named()` 自己那一行(右邊是參數 `displayName`)不算 */
const ASSIGNMENT = /^(\s*;?)((?:\w+|\(\w+ as [^\n]+?\))\.displayName = (?!displayName$)(.*))$/gm
const GUARD = "if (process.env.NODE_ENV !== 'production') "
/** 檔案最外層、已經加上判斷的那幾行(縮排的在函式裡,不算) */
const GUARDED = /^;?if \(process\.env\.NODE_ENV !== 'production'\) (.*\.displayName = .*)$/gm
/** `named('X', …)`(lib/named-component.ts)的名字 */
const NAMED = /\bnamed\((['"])(\w+)\1/g
/** 讀 `displayName` 的地方,不是寫進去的 */
const READ = /\?\.displayName\b|\.displayName\b(?! = )/

/** 原始碼裡會讀 `displayName` 的檔提到的元件名:Field 用它認標籤與錯誤訊息、選單用它認哪些不是列。這些名字正式版也要留 */
export function displayNamesReadAtRuntime(sources) {
  const read = sources.map((code) => maskComments(code)).filter((code) => READ.test(code.replace(/^.*\.displayName = .*$/gm, '')))
  return new Set(read.flatMap((code) => [...code.matchAll(/(['"])([A-Z]\w+)\1/g)].map(([, , name]) => name)))
}

/**
 * 一個檔有好幾行同樣的判斷時只寫一次:都移到最後那一行,先後不變,前面的留空行(行號不變)。
 * 中間不會有人讀到還沒給的名字:執行時會讀的那幾個不加判斷,留在原來那一行。
 */
export function guardOnce(code) {
  const assigns = [...code.matchAll(GUARDED)].map(([, assign]) => assign)
  if (assigns.length < 2 || assigns.some((assign) => assign.includes('//'))) return code // 行尾有註解的接不成一行
  let left = assigns.length
  return code.replace(GUARDED, () => (--left ? '' : `${GUARD}{ ${assigns.join('; ')} }`))
}

/**
 * 元件的 `displayName` 只在開發時給:名字只有開發工具會看,正式版每個元件都帶一份,還讓打包工具不敢丟掉同檔沒人用的元件。
 * 原始碼照寫 `X.displayName = 'X'`;這裡在打包元件庫時替那一行加上「不是正式版才做」,由使用端的打包工具整行拿掉(MUI 等同樣做法)。
 * 執行時會拿來認元件的名字不加(`displayNamesReadAtRuntime`)。
 */
export function devDisplayNamesPlugin(root) {
  let keep
  return {
    name: 'qijenchen-dev-display-names',
    apply: 'build',
    enforce: 'pre',
    buildStart() {
      keep = displayNamesReadAtRuntime(globSync('src/**/*.{ts,tsx}', { cwd: root }).filter((file) => !/\.stories\.tsx$/.test(file)).map((file) => readFileSync(path.join(root, file), 'utf8')))
    },
    transform(code, id) {
      if (!id.startsWith(path.join(root, 'src'))) return null
      const next = guardOnce(code
        .replace(ASSIGNMENT, (line, before, assign, value) => (
          keep.has(value.match(/^['"](\w+)['"]/)?.[1]) ? line : `${before}${GUARD}${assign}`))
        .replace(NAMED, (call, quote, name) => (keep.has(name) ? call : `named(process.env.NODE_ENV !== 'production' ? '${name}' : undefined`)))
      return next === code ? null : { code: next, map: null } // 只在同一行加字,行號不變,沿用原本的對照表
    },
  }
}
