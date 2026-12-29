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
