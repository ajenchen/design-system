#!/usr/bin/env node
// meta-test for audit-data-table-row-mode-ssot — 注入已知違規 → gate 必 exit 非零 → 還原(PNG P4.3 gate-meta-test 家族)
//
// 驗這支閘真能抓「第二種行高模式回流」(0.1.0-beta.160 BL-168 (3)(7) 合成一套後要守的性質),而且不會被註解裡的歷史說明誤紅:
//   (a) 在 data-table.tsx 的參數宣告 `standardRowHeight?:` 前插一行 `rowHeight?: 'hug'` → 必紅(對外模式參數回流)
//   (b) 在 cell-registry.tsx 的 StringCell 換行判斷插回 `autoRowHeight &&` → 必紅(整表模式布林回流)
//   (c) 在 data-table.tsx 插一行只含註解的 `// effectiveAutoRow rowHeight="hug"` → 必綠(註解是歷史說明,不算)
//   (d) 選取格的對齊改讀整張表(`rowMiddle ?` → `middleAligned ?`)→ 必紅(格子畫的是整張表、不是這一列;BL-168 (8))
//   (e) 列的對齊不問這一列有沒有格子錯誤(`cellError: cellErrors != null && …` → `cellError: false && …`)→ 必紅(無視列錯誤)
//   (f) 拿產品宣告的額外內容去切列高(插一行 `const rowGrows = getRowHasExtraContent?.(row.original)`)→ 必紅(訊號只決定對齊)
//   (g) 列的對齊不問產品訊號(`extraContent: getRowHasExtraContent?.(…) === true` → `extraContent: false`)→ 必紅(無視訊號;BL-168 (9))
//   (h) 浮層編輯器另寫一份 resolveRowVerticalAlign(…) → 必紅(逐列對齊只有一份推導)
//   (i) 三區重量鍵 extraContentKey 那一行改成帶列高(`r.id` → `${r.id}=72px`)→ 必紅(訊號只准觸發重量,不准帶高度;Fable 核對必修 2)
//   (j) 格子情境那一行(BL-168 (10):頭像 + 兩行字的頭像大小跟整張表的對齊)多帶一個整張表的值給格子排版(`, rowMiddle: middleAligned`)→ 必紅
//       (整張表的對齊只准以那一行原樣交給 DataTableCellContent 選頭像大小;格子的排版讀這一列的值)
//       基準(現況必綠)= 那一行原樣放行
//   (s) 列快取依賴那一行(rowEl 的每列依賴,2026-12-19 起比每一列的答案)多讀一次產品訊號 → 必紅(那一行只准「這一列的答案」那一項)
//   第三段(2026-12-12,BL-447:列的上下內距與分隔線只有一份)八個突變,各自必紅、而且輸出要有對應條號(紅的理由對):
//   (k) 第二份內距公式(data-table.css 另一個選擇器宣告 --table-cell-py: 4px)→ ①
//   (l) 退場名回流(field-wrapper.tsx 讀回 --table-cell-pb)→ ②
//   (m) 列上直接畫線(data-table.tsx 真的列 className 加回 showBorder && 'border-b border-divider',修前的寫法)→ ③
//   (n) 第二個旗標寫入處(列殼另寫 data-row-divider='')→ ④
//   (o) 列殼不帶旗標(拿掉列殼的 {...rowDividerAttr(showBorder)})→ ⑤
//   (p) 試算表浮層不讀所在列的旗標(getCellRect 的 divider 寫死 false)→ ⑥
//   (q) 公式寫死 1px(扣分隔線那一項換成 1px)→ ⑦
//   (r) 第二個線寬值(表頭列群組另宣告 --table-row-divider: 1px)→ ⑧
//
// 2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑。
//
// @gate-contract
//   保證: audit-data-table-row-mode-ssot.mjs 在該紅的時候會紅((a)(b)(d)(e)(f)(g)(h)(i)(j)(k)–(r) 各自 exit 非 0,(k)–(r) 另要印出對應條號)、只在註解裡提到時不紅((c) exit 0);
//         注入前與還原後閘都必須 exit 0
//   紅: 現況就紅、注入錨點找不到(要更新本測試)、(a)(b)(d)(e)(f)(g)(h)(i)(j)(k)–(r) 注入後閘仍 exit 0(偵測失效)、(k)–(r) 紅了但沒印出對應條號(紅錯理由)、
//       (c) 注入後閘紅(去註解失效)、或還原後不綠
//       → 印出是哪一步並 exit 1
//   綠: 都照預期時 exit 0;被注入的檔在 finally 寫回原文,只讀寫閘掃的那幾個檔,不讀時間,重複跑結果相同
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runGateBaseline } from '../../../lib/gate-selftest-meta.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DIR = join(__dirname, '../../../../packages/design-system/src/components/DataTable')
const GATE_ARGS = ['scripts/gates/static/audit-data-table-row-mode-ssot.mjs']
const GATE = join(__dirname, '../../../gates/static/audit-data-table-row-mode-ssot.mjs')
const runFull = () => { const r = spawnSync(process.execPath, ['--', GATE], { stdio: 'pipe', encoding: 'utf8' }); return { status: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}` } }
const run = () => runFull().status
let ok = true

// 1) 現況必 PASS
// CI 只跑這一支:真實原始碼的判定由下面這一次負責,閘的原文輸出照印
runGateBaseline(GATE_ARGS.slice())
console.log('✓ baseline PASS(exit 0)')

const CASES = [
  {
    name: '(a) 對外模式參數 rowHeight 回流',
    file: 'data-table.tsx',
    needle: /^(\s*)standardRowHeight\?:/m,
    inject: (src, m) => src.replace(m[0], `${m[1]}rowHeight?: 'hug'\n${m[0]}`),
    expectRed: true,
  },
  {
    name: '(a2) 註解記號在字串裡、違規在後面(BL-817 同族)',
    file: 'cell-registry.tsx',
    needle: /const wrap = meta\?\.wrap === true/,
    inject: (src, m) => src.replace(m[0], "const accept = 'image/*'; const wrap = autoRowHeight && meta?.wrap === true /* 說明 */"),
    expectRed: true,
  },
  {
    name: '(b) 整表模式布林 autoRowHeight 回流',
    file: 'cell-registry.tsx',
    needle: /const wrap = meta\?\.wrap === true/,
    inject: (src, m) => src.replace(m[0], 'const wrap = autoRowHeight && meta?.wrap === true'),
    expectRed: true,
  },
  {
    name: '(c) 只在註解裡提到(歷史說明)',
    file: 'data-table.tsx',
    needle: /^(\s*)standardRowHeight\?:/m,
    inject: (src, m) => src.replace(m[0], `${m[1]}// effectiveAutoRow rowHeight="hug" autoRowHeight(歷史說明)\n${m[0]}`),
    expectRed: false,
  },
  {
    name: '(d) 選取格讀整張表的對齊',
    file: 'data-table.tsx',
    needle: /'flex justify-center shrink-0 self-stretch', rowMiddle \?/,
    inject: (src, m) => src.replace(m[0], "'flex justify-center shrink-0 self-stretch', middleAligned ?"),
    expectRed: true,
  },
  {
    name: '(e) 列的對齊無視這一列的格子錯誤',
    file: 'data-table.tsx',
    needle: /cellError: cellErrors != null && row\.getVisibleCells\(\)\.some\(/,
    inject: (src, m) => src.replace(m[0], 'cellError: false && row.getVisibleCells().some('),
    expectRed: true,
  },
  {
    name: '(f) 拿產品訊號去切列高',
    file: 'data-table.tsx',
    needle: /^(\s*)const rowTopAligned = !rowMiddle$/m,
    inject: (src, m) => src.replace(m[0], `${m[1]}const rowGrows = getRowHasExtraContent?.(row.original)\n${m[0]}`),
    expectRed: true,
  },
  {
    name: '(g) 列的對齊無視產品宣告的額外內容',
    file: 'data-table.tsx',
    needle: /extraContent: getRowHasExtraContent\?\.\(row\.original\) === true,/,
    inject: (src, m) => src.replace(m[0], 'extraContent: false,'),
    expectRed: true,
  },
  {
    name: '(h) 浮層編輯器另寫一份逐列對齊推導',
    file: 'data-table.tsx',
    needle: /rowVerticalAlign\(row\) === 'middle' \? 'items-center' : 'items-start'/,
    inject: (src, m) => src.replace(m[0], "resolveRowVerticalAlign(middleAligned ? 'middle' : 'top', { cellError: false, extraContent: false }) === 'middle' ? 'items-center' : 'items-start'"),
    expectRed: true,
  },
  {
    name: '(i) 三區重量鍵那一行改成帶列高',
    file: 'data-table.tsx',
    needle: /rows\.filter\(\(r\) => getRowHasExtraContent\(r\.original\) === true\)\.map\(\(r\) => r\.id\)/,
    inject: (src, m) => src.replace(m[0], 'rows.filter((r) => getRowHasExtraContent(r.original) === true).map((r) => `${r.id}=72px`)'),
    expectRed: true,
  },
  {
    name: '(j) 格子情境多帶整張表的對齊給格子排版',
    file: 'data-table.tsx',
    needle: /tableAlign: middleAligned \? 'middle' : 'top' \}\), \[size, middleAligned\]\)/,
    inject: (src, m) => src.replace(m[0], "tableAlign: middleAligned ? 'middle' : 'top', rowMiddle: middleAligned }), [size, middleAligned])"),
    expectRed: true,
  },
  // ── 第三段(BL-447)八個突變:expectWhy = 輸出裡必須出現的條號 ──
  {
    name: '(k) 第二份內距公式',
    file: 'data-table.css',
    needle: /^\[data-row-divider\] \{$/m,
    inject: (src, m) => src.replace(m[0], `[data-table-size="sm"] > .dtCellGrid { --table-cell-py: 4px; }\n\n${m[0]}`),
    expectRed: true,
    expectWhy: '① 內距公式',
  },
  {
    name: '(l) 退場名 --table-cell-pb 回流',
    file: '../Field/field-wrapper.tsx',
    needle: /!pb-\[var\(--table-cell-py\)\]/,
    inject: (src, m) => src.replace(m[0], '!pb-[var(--table-cell-pb)]'),
    expectRed: true,
    expectWhy: '② 退場的下內距',
  },
  {
    name: '(m) 列上直接畫線',
    file: 'data-table.tsx',
    needle: /^(\s*)extra\?\.isDragging && 'bg-neutral-hover',$/m,
    inject: (src, m) => src.replace(m[0], `${m[0]}\n${m[1]}showBorder && 'border-b border-divider',`),
    expectRed: true,
    expectWhy: '③ 列上直接畫線',
  },
  {
    name: '(n) 第二個旗標寫入處',
    file: 'data-table.tsx',
    needle: /^(\s*)data-row-shell=""$/m,
    inject: (src, m) => src.replace(m[0], `${m[0]}\n${m[1]}data-row-divider={showBorder ? '' : undefined}`),
    expectRed: true,
    expectWhy: '④ 旗標 data-row-divider 的第二個寫入處',
  },
  {
    name: '(o) 列殼不帶旗標',
    file: 'data-table.tsx',
    needle: /(data-row-shell=""\n(?:\s*\/\/[^\n]*\n)*)\s*\{\.\.\.rowDividerAttr\(showBorder\)\}\n/,
    inject: (src, m) => src.replace(m[0], m[1]),
    expectRed: true,
    expectWhy: '⑤ 旗標只被 1 種列帶上',
  },
  {
    name: '(p) 試算表浮層不讀所在列的旗標',
    file: 'data-table-interaction-layer.tsx',
    needle: /divider: cellRowHasDivider\(cellEl\),/,
    inject: (src, m) => src.replace(m[0], 'divider: false,'),
    expectRed: true,
    expectWhy: '⑥ 試算表浮層沒有從所在列讀旗標',
  },
  {
    name: '(q) 公式寫死 1px',
    file: 'data-table.css',
    needle: /- var\(--table-row-divider\)\) \/ 2\);/,
    inject: (src, m) => src.replace(m[0], '- 1px) / 2);'),
    expectRed: true,
    expectWhy: '⑦ 內距公式要讀',
  },
  {
    name: '(r) 第二個線寬值',
    file: 'data-table.css',
    needle: /^\.dtHeaderRowGroup \{$/m,
    inject: (src, m) => src.replace(m[0], `${m[0]}\n  --table-row-divider: 1px;`),
    expectRed: true,
    expectWhy: '⑧ --table-row-divider 只准',
  },
  {
    name: '(s) 列快取依賴那一行拿產品訊號做答案以外的事',
    file: 'data-table.tsx',
    needle: /, getRowHasExtraContent\?\.\(row\.original\) === true, enableRowDrag && /,
    inject: (src, m) => src.replace(m[0], ', getRowHasExtraContent?.(row.original) === true, getRowHasExtraContent != null, enableRowDrag && '),
    expectRed: true,
  },
]

for (const c of CASES) {
  const target = join(DIR, c.file)
  const orig = readFileSync(target, 'utf8')
  const m = orig.match(c.needle)
  if (!m) { console.error(`✗ ${c.name}:注入錨點不存在(${c.needle})— 需更新 meta-test`); process.exit(1) }
  try {
    const injected = c.inject(orig, m)
    if (injected === orig) { console.error(`✗ ${c.name}:注入沒有改到任何字(錨點的替換空轉)— 需更新 meta-test`); process.exit(1) }
    writeFileSync(target, injected)
    const { status: code, out } = runFull()
    const red = code !== 0
    const whyOk = !c.expectWhy || out.includes(c.expectWhy)
    if (red === c.expectRed && whyOk) console.log(`✓ ${c.name}:${red ? `被抓(exit ${code}${c.expectWhy ? `,理由含「${c.expectWhy}」` : ''})` : '不誤紅(exit 0)'}`)
    else if (red === c.expectRed) { console.error(`✗ ${c.name}:紅了但理由不對(輸出沒有「${c.expectWhy}」):\n${out.slice(-800)}`); ok = false }
    else { console.error(`✗ ${c.name}:預期${c.expectRed ? '紅' : '綠'},實得 exit ${code}`); ok = false }
  } finally {
    writeFileSync(target, orig)
  }
}

// 3) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
