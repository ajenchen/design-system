#!/usr/bin/env node
// audit-data-table-row-mode-ssot.mjs — DataTable 列高只有一套、每一格讀自己那一列的對齊
//
// 0.1.0-beta.160(BL-168 (3)(7),規劃檔 governance/planning/2026-12-01-datatable-row-height.md 5.6 (3a)(7)):
//   「固定行高(不寫 rowHeight)」與「跟內容長(rowHeight="hug")」兩種模式合成一套 —— 每一列 = 取大者(標準列高, 內容 + 2 × 內距),
//   `rowHeight` 參數移除;「固定表裡有錯誤訊息的那一列切成自動列」(effectiveAutoRow)這個逐列行高特例跟著退場。
//   BL-168 (8)(user 2026-12-04「錯誤訊息的對齊要回到逐列」):錯誤回到逐列,但只決定**對齊**,不決定列高 ——
//   此刻有錯的那一列照第一行規則,其他列照整張表(lib/vertical-align.ts resolveRowVerticalAlign)。規則 → data-table.spec.md「四、行高模式」。
//
// 這支閘的前身(2026-05-12 Round 4.5)守的是「格子對齊要看逐列狀態、不得看整張表的模式」;合成後一度只守「沒有第二種行高模式」,
// (8) 起兩件都守:
//   一、第二種行高模式的記號(去註解後):`autoRowHeight` / `effectiveAutoRow*` / `anyAutoRow`(合成前整表模式與逐列行高特例的內部名稱)、
//       `rowHeight?:` / `rowHeight:`(參數宣告)/ `rowHeight ===`(比對模式值)、程式碼裡的 `'hug'` / `"hug"` 字串。
//   二、每一格讀自己那一列的對齊(data-table.tsx):
//       - 整張表的對齊 `middleAligned` 只准出現在三處:宣告、列快取依賴(單獨一行 `middleAligned,`)、`resolveRowVerticalAlign(middleAligned ? 'middle' : 'top', rowHasCellError(…))` 的第一個引數;
//         其他地方直接讀它(例 `middleAligned ? 'items-center' : …`)= 格子 / 列畫的是整張表、不是這一列 → 紅。
//       - 每一次呼叫 `resolveRowVerticalAlign(` 的第二個引數都要是 `rowHasCellError(`(這一列有沒有錯誤);
//         `rowHasCellError(` 也只准出現在那裡(與宣告)—— 錯誤只決定對齊,拿去切列高就是第二種行高模式。
//       - 錨點:恰好一行 `const rowMiddle = resolveRowVerticalAlign(`(列與格子共用的那個值);沒有 = 結構變了,本閘要跟著改。
//   註解裡提到這些名字是歷史說明,不算(去註解後才比對)。
//
// Run: `node scripts/audit-data-table-row-mode-ssot.mjs`
//
// @gate-contract
//   保證: data-table.tsx 與 cell-registry.tsx 的程式碼(註解已去掉)沒有第二種行高模式的記號,且 data-table.tsx 每一處對齊都讀這一列的值(上列二);
//         同一行或上一行有 `@row-mode-global-allow: <理由>` 的除外
//   紅: 出現任一記號或違規讀取 → 印出 檔名:行號 與該行並 exit 1;任一檔讀不到、去註解後程式碼少於 MIN_CODE_LINES 行、
//       找不到 `standardRowHeight` 參數或 `const rowMiddle = resolveRowVerticalAlign(` 錨點(語料塌掉時的「無違規」是零證據)→ 同樣 exit 1;
//       配對測試(test-audit-data-table-row-mode-ssot.mjs)把記號 / 違規讀取注入程式碼,本閘必須紅;注入在註解裡,本閘必須綠
//   綠: 現行兩檔 0 筆時 exit 0;只讀這兩個檔,不讀時間、不開瀏覽器,重複跑結果相同

import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DIR = join(__dirname, '..', 'packages/design-system/src/components/DataTable')
const FILES = ['data-table.tsx', 'cell-registry.tsx']
const MIN_CODE_LINES = { 'data-table.tsx': 2000, 'cell-registry.tsx': 200 }

const MARKERS = [
  { re: /\bautoRowHeight\b/, why: '合成前的整表模式布林(autoRowHeight)' },
  { re: /\beffectiveAutoRow\w*/, why: '合成前「固定表的錯誤列切成自動列」的逐列行高特例(effectiveAutoRow)' },
  { re: /\banyAutoRow\b/, why: '合成前「有沒有自動列」的量測開關(anyAutoRow)' },
  { re: /\browHeight\s*\??\s*:\s*['"(|A-Za-z]/, why: '行高模式參數宣告(rowHeight)' },
  { re: /\browHeight\s*[!=]==?/, why: '比對行高模式值(rowHeight ===)' },
  { re: /['"`]hug['"`]/, why: '行高模式值字串(hug)' },
]

/**
 * 把註解換成等長空白(保留行號),字串內容保留(`'hug'` 這種模式值本身就在字串裡)。
 * 逐字元走:處理 // 行註解、塊註解、'…' "…" `…` 字串(含跳脫);JSX 文字裡的 `//` 少見,誤判只會多刪不會多報。
 */
function stripComments(src) {
  let out = ''
  let i = 0
  const n = src.length
  while (i < n) {
    const c = src[i]
    const d = src[i + 1]
    if (c === '/' && d === '/') {
      while (i < n && src[i] !== '\n') { out += ' '; i += 1 }
      continue
    }
    if (c === '/' && d === '*') {
      out += '  '; i += 2
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i += 1 }
      if (i < n) { out += '  '; i += 2 }
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      const q = c
      out += c; i += 1
      while (i < n && src[i] !== q) {
        if (src[i] === '\\' && i + 1 < n) { out += src[i] + src[i + 1]; i += 2; continue }
        if (q !== '`' && src[i] === '\n') break
        out += src[i]; i += 1
      }
      if (i < n && src[i] === q) { out += q; i += 1 }
      continue
    }
    out += c; i += 1
  }
  return out
}

let instrumentFail = false
const violations = []
const scanned = []
for (const file of FILES) {
  let raw
  try { raw = readFileSync(join(DIR, file), 'utf8') } catch (e) {
    console.error(`✗ 讀不到 ${file}:${e.message}`); instrumentFail = true; continue
  }
  const rawLines = raw.split('\n')
  const code = stripComments(raw).split('\n')
  const codeLines = code.filter((l) => l.trim() !== '').length
  scanned.push(`${file} ${codeLines} 行程式碼`)
  if (codeLines < MIN_CODE_LINES[file]) {
    console.error(`✗ ${file} 去註解後只有 ${codeLines} 行程式碼(需 ≥ ${MIN_CODE_LINES[file]}):語料塌掉時的「無違規」是零證據,請檢查去註解邏輯或檔案結構`)
    instrumentFail = true
  }
  if (file === 'data-table.tsx' && !code.some((l) => /\bstandardRowHeight\s*\?\s*:/.test(l))) {
    console.error('✗ data-table.tsx 找不到 `standardRowHeight?:` 參數宣告(錨點):表格參數結構變了,請更新本閘')
    instrumentFail = true
  }
  const allowed = (i) => /@row-mode-global-allow/.test(rawLines[i]) || /@row-mode-global-allow/.test(rawLines[i - 1] ?? '')
  const flag = (i, why) => { if (!allowed(i)) violations.push({ file, ln: i + 1, why, line: rawLines[i].trim().slice(0, 140) }) }
  code.forEach((line, i) => {
    for (const m of MARKERS) if (m.re.test(line)) flag(i, m.why)
  })
  if (file === 'data-table.tsx') {
    const anchors = code.filter((l) => /\bconst rowMiddle = resolveRowVerticalAlign\(/.test(l)).length
    if (anchors !== 1) {
      console.error(`✗ data-table.tsx 的 \`const rowMiddle = resolveRowVerticalAlign(\` 有 ${anchors} 行(錨點要恰好 1 行):列對齊的結構變了,請更新本閘`)
      instrumentFail = true
    }
    // 合法的讀法:resolveRowVerticalAlign(middleAligned ? 'middle' : 'top', rowHasCellError(…)) —— 先拿掉它,剩下的 middleAligned / rowHasCellError 都是違規讀取
    const ROW_CALL = /resolveRowVerticalAlign\(middleAligned \? 'middle' : 'top', rowHasCellError\(/g
    code.forEach((line, i) => {
      const rest = line.replace(ROW_CALL, '')
      for (const call of line.matchAll(/resolveRowVerticalAlign\(/g)) {
        if (!line.slice(call.index).match(/^resolveRowVerticalAlign\(middleAligned \? 'middle' : 'top', rowHasCellError\(/)) flag(i, '逐列對齊沒有問這一列有沒有錯誤(resolveRowVerticalAlign 的引數要是整張表的對齊 + rowHasCellError(這一列))')
      }
      const isDecl = /\bconst middleAligned = /.test(line) || /\bconst rowHasCellError = /.test(line)
      const isDepsEntry = /^\s*middleAligned,\s*$/.test(line)
      if (!isDecl && !isDepsEntry && /\bmiddleAligned\b/.test(rest)) flag(i, '直接讀整張表的對齊(middleAligned):格子 / 列要讀這一列的對齊(rowMiddle,由 resolveRowVerticalAlign 決定)')
      if (!isDecl && /\browHasCellError\b/.test(rest)) flag(i, '「這一列有沒有錯誤」只決定對齊(resolveRowVerticalAlign 的引數);拿去做別的(例:切列高)= 第二種行高模式')
    })
  }
}

console.log('=== DataTable 列高只有一套、每一格讀自己那一列的對齊(row-mode SSOT)===\n')
if (instrumentFail) process.exit(1)
if (violations.length === 0) {
  console.log(`✓ 0 筆 —— 掃了 ${scanned.join('、')}(去註解後),沒有第二種行高模式的記號,每一處對齊都讀這一列的值`)
  process.exit(0)
}
console.log(`✗ ${violations.length} 筆(列高只有一套、對齊逐列,data-table.spec.md「四、行高模式」):\n`)
for (const v of violations) {
  console.log(`  ${v.file}:${v.ln} — ${v.why}`)
  console.log(`    > ${v.line}`)
}
console.log('\n  修法:列高一律 = 取大者(標準列高, 內容 + 2 × 內距);要長高的內容標 meta.wrap,錯誤訊息照同一套往下長;')
console.log('        對齊一律讀 rowMiddle(= resolveRowVerticalAlign(整張表的對齊, rowHasCellError(這一列)))。')
console.log('  真有理由的例外:同一行或上一行加 `// @row-mode-global-allow: <理由>`。')
process.exit(1)
