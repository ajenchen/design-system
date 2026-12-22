#!/usr/bin/env node
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、行高模式 「**模型**(user 2026-12-01 定「以讓單行到多行都能符合原本規範的那個算式，就只是單純把 x 換掉而已」,BL-159):每一列的高 = 取大者(**標準列高 x**, 內容 + 由 x 推出的上下內距)」 sha:c39829da9788
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、行高模式 「**會長高的範圍決定對齊的單位**(0.1.0-beta.160 BL-168 (8)(9);0.1.0-beta.162 BL-428 起以「列高會不會因內容而變」為準):整欄都可能讓列高變(可編輯欄;換行欄在不寫的表)→ 整張表照第一行規則,只看欄定義與明寫的值(明寫 `"middle"` 的換行欄 = 產品宣告列高不變,照做置中);只有某些列在某些時候會長高 → 只有那一列照第一行規則(內容齊頂、多的往下長;勾選框、列尾操作、展開箭頭在第一行槽,拖曳把手照「Row drag」在列中心),其他列照整張表的對齊、完全不動」 sha:c39829da9788
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、行高模式 「每一格、列尾操作、浮層編輯器的對齊只讀 `resolveRowVerticalAlign`」 sha:c39829da9788
// @implements-reviewed 2026-12-10: 「四、行高模式」模型段把表頭從「表頭高與虛擬捲動估計值一起跟著 x」改成「表頭高 = 尺寸 × 密度那一檔」、不跟 standardRowHeight(0.1.0-beta.162,user 2026-12-10 要求);本檔判的是列高只有一套、每一格讀自己那一列的對齊,不量表頭,判定不用改
// @implements-reviewed 2026-12-10: 「四、行高模式」「想矮一點」段後補「**比一行高的內容(縮圖、兩行字)不用設列高**」、範例「影片素材庫」改成不傳 x(0.1.0-beta.162,user 2026-12-10「我覺得自訂列高感覺不用有範例？」);只改範例與說明字句,列高公式與對齊規則沒變,判定不用改
// @implements-reviewed 2026-12-11: 「四、行高模式」垂直對齊邊角 ④ 後補「開發時提醒」(BL-416:長出內容卻沒宣告時開發模式 console.warn 一次),同句寫明「對齊照舊只讀宣告」;機械閘段補 I52 沒宣告提醒一句。列高公式與逐列對齊沒變,本檔判定不用改;提醒那段讀整張表 middleAligned 只當前置過濾,兩處以 @row-mode-global-allow 寫明理由
// @implements-reviewed 2026-12-11: 「四、行高模式」開發時提醒的判準補「第一行真的錯開 —— 第一行(最上面那行字;沒有字才取最上面的控件)的中線離第一行盒中線超過 1px」,範圍改寫成「只在有自訂格(沒有 `meta.type`)的表量,量那張表每一個置中列的每一格」;只動開發提醒的判準,列高公式與逐列對齊沒變,本檔判定不用改
// @implements-reviewed 2026-12-11: 「四、行高模式」垂直對齊改以「列高會不會因內容而變」為準(BL-428):「明寫 `"middle"` 的換行欄 = 產品宣告列高不變,照做置中」,不寫的表遇換行欄照舊整張表靠上;開發時提醒改經「`dsDevWarn`」印並補一件「那一列比此刻置中列裡最矮的一列高」;第 3 行引文跟著換成新句。本檔判的是列高只有一套、每一格讀自己那一列的對齊 —— `rowVerticalAlign` 那一行的輸入沒變,整張表的值仍只由 `resolveVerticalAlign` 給,判定不用改
// @implements-reviewed 2026-12-11: 「四、行高模式」規格核對後協調者採乙案:提醒分兩類那段改成「開發提醒只在非正式建置跑(正式建置不帶登記表與字句)」、消費端另建開發模式建置收提醒,機械閘段 I52 提醒收集改量閘自己建的開發模式 Storybook;只動開發提醒在哪一份建置跑,列高公式與逐列對齊沒變,本檔判定不用改
// @implements-reviewed 2026-12-13: 「四、行高模式」「想矮一點」段裡範例「影片素材庫」的數字改成傳 48(每一列多 8px、列高 71 → 79、縮圖上下各 12,附 user 原話;BL-461,0.1.0-beta.162);本檔判的是模型、會長高的範圍與對齊只讀 resolveRowVerticalAlign,不讀範例的數字,判定不用改
// @implements-reviewed 2026-12-17: 0.1.0-beta.168 BL-599 把第一行中線原則收成 element-anatomy.spec.md 一份正本;本段原句不動,只在第一行規則那一句後多一句指向正本與本元件的錨線值:「第一行規則的錨線 = 第一行盒 `--table-first-line`;原則正本(含兩個例外、程式兩層寫法)= `../../patterns/element-anatomy/element-anatomy.spec.md`」「第一行中線」「,上方整列置中是它的例外 2。」;本檔宣告實作的句子一字未改,判定不用改
// @implements-reviewed 2026-12-20: data-table.spec.md「四、行高模式」第一行盒那一段的載體清單補網址(唯讀)/ 可開啟的文字 / DataTableCellContent,寫明「框只有一份 `nakedCellViewBorderY`」(0.1.0-beta.168 BL-755);本支判的列高模型、對齊單位與 resolveRowVerticalAlign 三句一字未改,判定不用改
// @implements-reviewed 2026-12-22: 加一條「跟頁首的置中基準不同,看裡面裝什麼」(BL-657,說明兩種容器的分界);列高、對齊單位與置中公式一字未改,判定不用改
// audit-data-table-row-mode-ssot.mjs — DataTable 列高只有一套、每一格讀自己那一列的對齊
//
// 0.1.0-beta.160(BL-168 (3)(7),規劃檔 governance/planning/2026-12-01-datatable-row-height.md 5.6 (3a)(7)):
//   「固定行高(不寫 rowHeight)」與「跟內容長(rowHeight="hug")」兩種模式合成一套 —— 每一列 = 取大者(標準列高, 內容 + 上下內距 + 分隔線),
//   `rowHeight` 參數移除;「固定表裡有錯誤訊息的那一列切成自動列」(effectiveAutoRow)這個逐列行高特例跟著退場。
//   BL-168 (8)(user 2026-12-04「錯誤訊息的對齊要回到逐列」):錯誤回到逐列,但只決定**對齊**,不決定列高 ——
//   此刻有錯的那一列照第一行規則,其他列照整張表(lib/vertical-align.ts resolveRowVerticalAlign)。規則 → data-table.spec.md「四、行高模式」。
//
// 這支閘的前身(2026-05-12 Round 4.5)守的是「格子對齊要看逐列狀態、不得看整張表的模式」;合成後一度只守「沒有第二種行高模式」,
// (8) 起兩件都守:
//   一、第二種行高模式的記號(去註解後):`autoRowHeight` / `effectiveAutoRow*` / `anyAutoRow`(合成前整表模式與逐列行高特例的內部名稱)、
//       `rowHeight?:` / `rowHeight:`(參數宣告)/ `rowHeight ===`(比對模式值)、程式碼裡的 `'hug'` / `"hug"` 字串。
//   二、每一格讀自己那一列的對齊(data-table.tsx;BL-168 (8)(9)):
//       - 逐列對齊只有一份推導:`resolveRowVerticalAlign(` 只准在 `const rowVerticalAlign = (row…) => resolveRowVerticalAlign(middleAligned ? 'middle' : 'top', {`
//         那一行呼叫,而且它的輸入要同時有 `cellError:`(整列的 cellErrors)與 `extraContent: getRowHasExtraContent?.(row.original) === true`(缺一 = 那個訊號被無視);
//       - 整張表的對齊 `middleAligned` 只准出現在宣告、列快取依賴(單獨一行)、rowVerticalAlign 那一行,以及交給 DataTableCellContent 的
//         `const cellLayout = …` 那一行(BL-168 (10):頭像 + 兩行字的頭像大小跟整張表的對齊,逐字比對);其他地方直接讀它 = 格子 / 列畫的是整張表 → 紅;
//       - 產品訊號 `getRowHasExtraContent` 只准出現在參數型別、參數解構、列快取依賴(rowEl 每列依賴裡「這一列的答案」那一項)、rowVerticalAlign 的 `extraContent:` 那一行 —— 拿去切列高就是第二種行高模式;
//       - 錨點:恰好一行 `const rowVerticalAlign = …` 與一行 `const rowMiddle = rowVerticalAlign(row) === 'middle'`;沒有 = 結構變了,本閘要跟著改。
//   三、列的上下內距與分隔線只有一份(2026-12-12,BL-447;user 選甲「以看得到的區域置中」後的 SSOT 防漂移):八條見下方第三段檔頭 ①–⑧
//       —— 內距公式只宣告一次、`--table-cell-pb` 不回流、列上不直接畫線、旗標只由 lib/row-divider.ts 寫且兩種列與試算表浮層都帶、
//       公式讀分隔線變數不寫死 px、非 0 線寬只寫一次。掃 data-table.css / data-table.tsx / data-table-interaction-layer.tsx /
//       lib/row-divider.ts / Field/field-wrapper.tsx / Textarea/textarea.tsx(CSS 去塊註解、其餘去註解);第三段沒有逐行例外。
//   註解裡提到這些名字是歷史說明,不算(去註解後才比對)。
//
// Run: `node scripts/gates/static/audit-data-table-row-mode-ssot.mjs`
//
// @gate-contract
//   保證: data-table.tsx 與 cell-registry.tsx 的程式碼(註解已去掉)沒有第二種行高模式的記號,且 data-table.tsx 每一處對齊都讀這一列的值(上列二);
//         同一行或上一行有 `@row-mode-global-allow: <理由>` 的除外;列的上下內距與分隔線只有一份(上列三的 ①–⑧,沒有逐行例外)
//   紅: 出現任一記號或違規讀取 → 印出 檔名:行號 與該行並 exit 1;任一檔讀不到、去註解後程式碼少於 MIN_CODE_LINES 行、
//       找不到 `standardRowHeight` 參數或 rowVerticalAlign / rowMiddle 錨點(語料塌掉時的「無違規」是零證據)→ 同樣 exit 1;
//       配對測試(test-audit-data-table-row-mode-ssot.mjs)把記號 / 違規讀取注入程式碼,本閘必須紅(第三段八個突變各自紅、印出對應條號);注入在註解裡,本閘必須綠
//   綠: 現行各檔 0 筆時 exit 0;只讀上面列的檔,不讀時間、不開瀏覽器,重複跑結果相同

import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DIR = join(__dirname, '../../../packages/design-system/src/components/DataTable')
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
    // 錨點:唯一的逐列對齊 helper(rowVerticalAlign)與列共用的值(rowMiddle);各恰好一行,沒有 = 結構變了,本閘要跟著改
    const declRe = /\bconst rowVerticalAlign = \(row\b[^)]*\)[^=]*=> resolveRowVerticalAlign\(middleAligned \? 'middle' : 'top', \{\s*$/
    const decls = code.flatMap((l, i) => (declRe.test(l) ? [i] : []))
    const rowMiddles = code.filter((l) => /\bconst rowMiddle = rowVerticalAlign\(row\) === 'middle'\s*$/.test(l)).length
    if (decls.length !== 1 || rowMiddles !== 1) {
      console.error(`✗ data-table.tsx 的逐列對齊錨點:\`const rowVerticalAlign = (row…) => resolveRowVerticalAlign(middleAligned ? 'middle' : 'top', {\` 有 ${decls.length} 行、\`const rowMiddle = rowVerticalAlign(row) === 'middle'\` 有 ${rowMiddles} 行(都要恰好 1 行):列對齊的結構變了,請更新本閘`)
      instrumentFail = true
    } else {
      const d = decls[0]
      let e = d + 1
      while (e < code.length && !/^\s*\}\)\s*$/.test(code[e])) e += 1
      const body = code.slice(d + 1, e)
      // 兩個逐列訊號都要進同一支函式(BL-168 (8)(9)):缺一 = 那個訊號被無視
      if (!body.some((l) => /^\s*cellError: cellErrors != null && row\.getVisibleCells\(\)\.some\(/.test(l))) flag(d, '逐列對齊沒有問這一列有沒有格子錯誤(rowVerticalAlign 的 cellError 要讀整列的 cellErrors)')
      if (!body.some((l) => /^\s*extraContent: getRowHasExtraContent\?\.\(row\.original\) === true,\s*$/.test(l))) flag(d, '逐列對齊沒有問產品宣告的額外內容(rowVerticalAlign 的 extraContent 要是 getRowHasExtraContent?.(row.original) === true)')
      const inHelper = (i) => i >= d && i <= e
      code.forEach((line, i) => {
        // 唯一的推導:resolveRowVerticalAlign 只准在 rowVerticalAlign 宣告那一行呼叫
        if (/\bresolveRowVerticalAlign\(/.test(line) && i !== d) flag(i, '第二份逐列對齊推導:resolveRowVerticalAlign 只准在 rowVerticalAlign 裡呼叫一次,其他地方讀 rowVerticalAlign(row)')
        // 例外只有一行:DataTableCellContent 的情境(BL-168 (10))—— 「頭像 + 兩行字」的頭像大小跟整張表的對齊,不是拿來排版這一列
        const isMiddleOk = /\bconst middleAligned = /.test(line) || /^\s*middleAligned,\s*$/.test(line) || i === d
          || /^\s*const cellLayout = React\.useMemo<DataTableCellLayout>\(\(\) => \(\{ size, tableAlign: middleAligned \? 'middle' : 'top' \}\), \[size, middleAligned\]\)\s*$/.test(line)
        if (!isMiddleOk && /\bmiddleAligned\b/.test(line)) flag(i, '直接讀整張表的對齊(middleAligned):格子 / 列要讀這一列的對齊(rowMiddle / rowVerticalAlign(row))')
        const isSignalOk = /^\s*getRowHasExtraContent\?: \(row: TData\) => boolean\s*$/.test(line)
          // 列快取依賴(2026-12-19 起比每一列的答案、不比函式身分):rowEl 的每列依賴那一行,而且只准是「=== true」的答案那一種寫法
          || (/^\s*const deps: unknown\[\] = \[row\.original, idx, /.test(line) && line.split('getRowHasExtraContent').length === 2 && line.includes(', getRowHasExtraContent?.(row.original) === true, '))
          || /^\s*columns, data, size = 'md', standardRowHeight, verticalAlign, getRowHasExtraContent, /.test(line)
          || (inHelper(i) && /^\s*extraContent: getRowHasExtraContent\?\.\(row\.original\) === true,\s*$/.test(line))
          // 三區等高的重量鍵(Fable 核對必修 2):只把「此刻宣告的列 id」串成字串,給全量重量當依賴 —— 只觸發重量、不切列高
          || /^\s*const extraContentKey = React\.useMemo\(\(\) => \(getRowHasExtraContent \? rows\.filter\(\(r\) => getRowHasExtraContent\(r\.original\) === true\)\.map\(\(r\) => r\.id\)\.join\('\\u0000'\) : ''\), \[rows, getRowHasExtraContent\]\)\s*$/.test(line)
        if (!isSignalOk && /\bgetRowHasExtraContent\b/.test(line)) flag(i, '產品宣告的額外內容只決定對齊(rowVerticalAlign 的輸入)與觸發三區重量(extraContentKey);拿去做別的(例:切列高)= 第二種行高模式')
      })
    }
  }
}

// ── 三、列的上下內距與分隔線只有一份(2026-12-12,BL-447;data-table.spec.md「四、行高模式」垂直內距公式那一段)──
// 公式只宣告一次、旗標同時畫線與扣線寬、線寬只寫一次。八條(各對應配對測試的一個突變):
//   ① `--table-cell-py:` 只在 data-table.css 宣告恰好一次(別的檔、別的選擇器再宣告一份 = 第二份公式);
//   ② 退場的下內距 `--table-cell-pb` 不得回流(六個檔的程式碼);
//   ③ data-table.tsx 列上不得直接寫 `border-b`(線只由 CSS 的 [role="row"][data-row-divider] 畫,畫線就一定扣線寬);
//   ④ 旗標 `data-row-divider` 的寫入只准一處,在 lib/row-divider.ts(rowDividerAttr);別處寫屬性 = 第二個開關;
//   ⑤ 真的列與快速捲動的列殼都經 rowDividerAttr 帶旗標(data-table.tsx 至少兩處 `...rowDividerAttr(`);
//   ⑥ 試算表浮層從所在列讀旗標並帶上:interaction layer 呼叫 cellRowHasDivider( 並 `...rowDividerAttr(`,
//      lib/row-divider.ts 的讀法是 hasAttribute('data-row-divider');
//   ⑦ 內距公式讀 --table-row-height / --table-first-line / --table-row-divider,不寫死 px;
//   ⑧ 非 0 線寬只宣告一次(`--table-row-divider-width`);`--table-row-divider:` 只准 0px 或 var(--table-row-divider-width);
//      列的線、表頭偽元素的高讀同一個值;表頭列底部留的線寬是 `pb-[var(--table-row-divider-width)]`(data-table.tsx 不准 `pb-px`)。
const SSOT3 = { css: 'data-table.css', tsx: 'data-table.tsx', layer: 'data-table-interaction-layer.tsx', lib: 'lib/row-divider.ts', field: '../Field/field-wrapper.tsx', ta: '../Textarea/textarea.tsx' }
const stripCss = (src) => src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
const raw3 = {}; const code3 = {}
for (const [k, f] of Object.entries(SSOT3)) {
  try { raw3[k] = readFileSync(join(DIR, f), 'utf8').split('\n') } catch (e) { console.error(`✗ 讀不到 ${f}:${e.message}`); instrumentFail = true; continue }
  code3[k] = (k === 'css' ? stripCss : stripComments)(raw3[k].join('\n')).split('\n')
}
if (Object.keys(code3).length === Object.keys(SSOT3).length) {
  const at = (k, re) => code3[k].flatMap((l, i) => (re.test(l) ? [i] : []))
  const v3 = (k, i, why) => violations.push({ file: SSOT3[k], ln: i + 1, why, line: (raw3[k][i] ?? '').trim().slice(0, 140) })
  const v3file = (k, why) => violations.push({ file: SSOT3[k], ln: 0, why, line: '' })
  // ①
  const pyDecl = at('css', /--table-cell-py\s*:/)
  if (pyDecl.length !== 1) (pyDecl.length ? pyDecl : [0]).forEach((i) => v3('css', i, `① 內距公式 --table-cell-py 宣告 ${pyDecl.length} 處(應恰好 1 處,格子層那一條)`))
  for (const k of ['tsx', 'layer', 'lib', 'field', 'ta']) for (const i of at(k, /--table-cell-py\s*:/)) v3(k, i, '① 內距公式 --table-cell-py 只准在 data-table.css 宣告(這裡是第二份)')
  // ②
  for (const k of Object.keys(SSOT3)) for (const i of at(k, /--table-cell-pb\b/)) v3(k, i, '② 退場的下內距 --table-cell-pb 回流(上下內距只讀 --table-cell-py 一個值)')
  // ③
  for (const i of at('tsx', /\bborder-b\b/)) v3('tsx', i, '③ 列上直接畫線(border-b):分隔線只由 data-row-divider 旗標畫,畫了線就一定扣線寬')
  // ④
  const FLAG_W = /data-row-divider['"]?\s*[=:]|setAttribute\(\s*['"]data-row-divider/
  const libW = at('lib', FLAG_W)
  if (libW.length !== 1) v3file('lib', `④ lib/row-divider.ts 的旗標寫法應恰好 1 處,得 ${libW.length} 處`)
  for (const k of ['tsx', 'layer', 'css', 'field', 'ta']) for (const i of at(k, FLAG_W)) v3(k, i, '④ 旗標 data-row-divider 的第二個寫入處:一律經 lib/row-divider.ts 的 rowDividerAttr')
  // ⑤
  const spreads = at('tsx', /\.\.\.rowDividerAttr\(/)
  if (spreads.length < 2) v3file('tsx', `⑤ 旗標只被 ${spreads.length} 種列帶上(真的列與快速捲動的列殼都要 \`{...rowDividerAttr(showBorder)}\`)`)
  // ⑥
  if (!at('layer', /\bcellRowHasDivider\(/).length || !at('layer', /\.\.\.rowDividerAttr\(/).length) v3file('layer', '⑥ 試算表浮層沒有從所在列讀旗標並帶上(getCellRect 要 cellRowHasDivider(cellEl)、編輯框宿主要 {...rowDividerAttr(rect.divider)})')
  if (!at('lib', /hasAttribute\(\s*['"]data-row-divider['"]\s*\)/).length) v3file('lib', '⑥ cellRowHasDivider 沒有讀所在列的 data-row-divider')
  // ⑦
  for (const i of pyDecl) {
    const l = code3.css[i]
    if (!/var\(--table-row-height\)/.test(l) || !/var\(--table-first-line\)/.test(l) || !/var\(--table-row-divider\)/.test(l) || /\d(?:\.\d+)?px/.test(l)) v3('css', i, '⑦ 內距公式要讀 --table-row-height、--table-first-line、--table-row-divider,不准寫死 px')
  }
  // ⑧
  const NONZERO = /(?:^|[^\d.])(?:0*[1-9]\d*(?:\.\d+)?|0*\.\d*[1-9]\d*)px/
  const widthDecl = at('css', /--table-row-divider-width\s*:/)
  const widthNonZero = widthDecl.filter((i) => NONZERO.test(code3.css[i].split(/--table-row-divider-width\s*:/)[1] ?? ''))
  if (widthDecl.length !== 1 || widthNonZero.length !== 1) (widthDecl.length ? widthDecl : [0]).forEach((i) => v3('css', i, `⑧ 線寬 --table-row-divider-width 宣告 ${widthDecl.length} 處、非 0 的 ${widthNonZero.length} 處(都應恰好 1 處)`))
  for (const i of at('css', /--table-row-divider\s*:/)) {
    const val = (code3.css[i].split(/--table-row-divider\s*:/)[1] ?? '').split(/[;}]/)[0].trim()
    if (val !== '0px' && val !== 'var(--table-row-divider-width)') v3('css', i, `⑧ --table-row-divider 只准 0px 或 var(--table-row-divider-width),這裡是「${val}」(第二個線寬值)`)
  }
  for (const k of ['tsx', 'layer', 'lib', 'field', 'ta']) for (const i of at(k, /--table-row-divider(?:-width)?\s*:/)) v3(k, i, '⑧ 線寬 / 這一列的分隔線只准在 data-table.css 宣告')
  if (!at('css', /border-bottom\s*:\s*var\(--table-row-divider\)\s/).length) v3file('css', '⑧ 列的下分隔線沒有讀 var(--table-row-divider)')
  const afterAt = at('css', /\.dtHeaderRowGroup::after\s*\{/)
  const afterBody = afterAt.length ? code3.css.slice(afterAt[0], afterAt[0] + 15).join('\n').split('}')[0] : ''
  if (!/height\s*:\s*var\(--table-row-divider-width\)/.test(afterBody)) v3file('css', '⑧ 表頭的下分隔線(.dtHeaderRowGroup::after)高度沒有讀 var(--table-row-divider-width)')
  for (const i of at('tsx', /\bpb-px\b/)) v3('tsx', i, '⑧ 表頭列底部留的線寬寫死 pb-px:要讀 pb-[var(--table-row-divider-width)]')
  if (!at('tsx', /pb-\[var\(--table-row-divider-width\)\]/).length) v3file('tsx', '⑧ 表頭列沒有在底部留線寬(pb-[var(--table-row-divider-width)])')
  scanned.push('列內距與分隔線六個檔')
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
console.log('\n  修法:列高一律 = 取大者(標準列高, 內容 + 上下內距 + 分隔線);要長高的內容標 meta.wrap,錯誤訊息照同一套往下長;')
console.log('        對齊一律讀 rowMiddle / rowVerticalAlign(row)(= resolveRowVerticalAlign(整張表的對齊, { 這一列的格子錯誤, 產品宣告的額外內容 }))。')
console.log('        上下內距只讀 --table-cell-py(data-table.css 格子層一條公式);分隔線只由 lib/row-divider.ts 的 rowDividerAttr 帶旗標、CSS 畫線並扣線寬。')
console.log('  真有理由的例外(只限一、二段):同一行或上一行加 `// @row-mode-global-allow: <理由>`。')
process.exit(1)
