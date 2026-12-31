import path from 'node:path'
import { commentRanges } from '../../scripts/lib/source-comments.mjs'

/** 打包工具要讀的標記(沒有副作用、不要處理的動態匯入)與授權聲明:留著 */
const KEPT = /^\/\*[*!]?\s*(?:[@#]__\w+__|@vite-ignore)|^\/\*!|@license|@preserve/

/** 註解換成同樣長度的空白(換行留著),程式的行號與欄位不變 */
export function stripComments(code, file) {
  let out = ''
  let last = 0
  for (const [start, end] of commentRanges(code, { path: file })) {
    const text = code.slice(start, end)
    if (KEPT.test(text)) continue
    out += code.slice(last, start) + text.replace(/[^\n]/g, ' ')
    last = end
  }
  return out + code.slice(last)
}

/** 樣式檔沒有對照表,行號不必留:註解拿掉後空出來的行一起拿掉(CSS 的字串不能換行,不會動到內容) */
export function stripCssComments(code, file) {
  return stripComments(code, file).replace(/[^\S\n]+$/gm, '').replace(/\n{2,}/g, '\n').trimStart()
}

/**
 * 出貨的 JS 與樣式檔不帶註解:那是寫給改元件庫的人看的,產品打包時也會丟掉,留著只讓安裝的檔變大。
 * 要讀的話,.js.map 裡有完整原始碼,.d.ts 的說明也都在,樣式檔的原始碼在套件的 src。在解析之前就換成空白,所以對照表的位置照樣準。
 */
export function stripCommentsPlugin(root) {
  return {
    name: 'qijenchen-strip-comments',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0]
      const css = file.endsWith('.css') // 別的套件併進來的樣式(react-day-picker)也算;授權聲明照 KEPT 留著
      if (!css && (!file.startsWith(path.join(root, 'src')) || !/\.tsx?$/.test(file))) return null
      const next = css ? stripCssComments(code, file) : stripComments(code, file)
      return next === code ? null : { code: next, map: null }
    },
  }
}

const PURE_MARK = '/* @__PURE__ */ '

/**
 * 「沒用到可以丟」的標記只有寫在最外層才有用(產品打包時決定整個 `forwardRef(…)`、`createContext(…)` 要不要留)。
 * 編譯器替每個 `new Map()`、`new Set()` 也各加一個,函式裡面的那些跟著函式一起留或一起丟,拿掉不改變產品打包的結果。
 * 同一行裡標記後面的字往前移,行數不變。
 */
export function dropInnerPureMarks(code, parse) {
  if (!code.includes(PURE_MARK)) return code
  const functions = []
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (typeof node?.type !== 'string') return
    if (/Function/.test(node.type)) functions.push([node.start, node.end]) // 裡面再有函式也都在這一段裡
    else Object.values(node).forEach((child) => child && typeof child === 'object' && walk(child))
  }
  walk(parse(code))
  let out = ''
  let last = 0
  for (const [start, end] of commentRanges(code, { path: 'chunk.js' })) {
    if (code.slice(start, end + 1) !== PURE_MARK || !functions.some(([from, to]) => start > from && end < to)) continue
    out += code.slice(last, start)
    last = end + 1
  }
  return out + code.slice(last)
}

export function dropInnerPureMarksPlugin() {
  return {
    name: 'qijenchen-drop-inner-pure-marks',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) if (chunk.type === 'chunk') chunk.code = dropInnerPureMarks(chunk.code, (code) => this.parse(code))
    },
  }
}
