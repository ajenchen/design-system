import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { maskComments } from '../../scripts/lib/source-comments.mjs'

/** 整行的 `X.displayName = …`、`;(X as …).displayName = …`;`named()` 自己那一行(右邊是參數 `displayName`)不算 */
const ASSIGNMENT = /^(\s*;?)((?:\w+|\(\w+ as [^\n]+?\))\.displayName = (?!displayName$)(.*))$/gm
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
      const next = code
        .replace(ASSIGNMENT, (line, before, assign, value) => (
          keep.has(value.match(/^['"](\w+)['"]/)?.[1]) ? line : `${before}if (process.env.NODE_ENV !== 'production') ${assign}`))
        .replace(NAMED, (call, quote, name) => (keep.has(name) ? call : `named(process.env.NODE_ENV !== 'production' ? '${name}' : undefined`))
      return next === code ? null : { code: next, map: null } // 只在同一行加字,行號不變,沿用原本的對照表
    },
  }
}
