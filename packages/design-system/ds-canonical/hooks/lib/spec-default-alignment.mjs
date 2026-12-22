#!/usr/bin/env node
// check_canonical_propagation.sh E.3「spec 寫的預設 ≠ 同元件 tsx 的預設」的唯一判定(2026-12-06 收窄,D6-B02)。
//
// 用法:node -- spec-default-alignment.mjs <spec 檔路徑>
//   stdin = 這次寫入改到的 spec 文字(呼叫端算好:Edit 的 new_string 扣掉 old_string 原有的行;Write 扣掉磁碟原檔已有的行)。
//   cwd = 專案根(TypeScript 從那裡的 node_modules 解析,與 tsx-governance-analysis.mjs 同一種做法)。
// 輸出:每個不一致一行 TSV —— prop \t spec 寫的值 \t tsx 的預設(多個用「 / 」接)\t tsx 位置 \t spec 那一句(截 160 字)。沒有輸出 = 一致或無從比較。
// 退出碼:0 判完;2 參數錯;3 TypeScript 不在或 tsx 解析失敗(呼叫端以 GOVERNANCE_INTEGRITY 名義 exit 70,不得讀成「一致」)。
//
// 另判「固定 Npx」:同資料夾的程式與樣式裡任何寫法(Npx、N、Tailwind 的 N/4)都沒有這個數字 → 一行,prop 欄寫「固定尺寸」。註解不算(日期 -11 會被當成 44px)。
// 判什麼(兩邊都要有,缺一邊 = 無從比較,不判):
//   spec 句型(只認 prop 與值都在反引號裡、而且緊貼「預設 / default」的寫法):
//     (1) `prop` + 至多 8 個字 + 預設(值)/ default + 連接字(為 / 是 / = / : / 空白 / 括號 / 粗體)+ `值`
//         例:`size` 預設 `md`、`flush`(預設 `false`)、`variant`(選填):預設 `neutral`
//     (2) 預設(值)+ 連接字 + `prop = 值` / `prop="值"` / `prop={值}`(只認中文,理由見 STATEMENT_2)
//         例:預設 `filterOption = true`、預設 `variant="text"`
//     不算:前面 8 個字內有 原 / 舊 / 前 / 曾 / 改 / 不 / 非 / 沒 / 無 / 從(歷史或否定:「原本預設 `primary`」)、
//           值後面緊接(只隔空白或逗號)→ / -> / 改 / 變(「預設 `md` → `sm`」是改動紀錄)、
//           同一行在那句前面 40 字內提到別家(Radix / Ant / MUI / Material / … / HTML / 瀏覽器 / 原生 / 上游 —— 講的是別家的預設)、
//           值不是字面量(元件、運算式、路徑)。
//   tsx 預設(同一個資料夾裡的 .tsx / .ts,排除 .stories / .test / .d.ts):
//     cva(…, { defaultVariants }) 的每一鍵;解構預設 `{ size = 'md' }`(函式參數與 const 解構);`prop ?? 字面量`。
//   比較:同名 prop 在 tsx 有預設、spec 的值不在那些預設裡 → 不一致。prop 是 cva variant 而 spec 的值根本不是它的選項
//     (例:別家的 `size` 預設 `middle`)→ 不判。同資料夾多個元件同名 prop 預設不同時,spec 的值等於其中任一個就算一致。
// 不判(收窄後會放行的真違規;commit 與 check_canonical_propagation.sh E.3 段照實寫):
//   不是以 prop 字面量表達的預設 —— 例 2026-05-04 SelectMenu「width 預設跟 trigger 同寬」被 PopoverContent `w-72` 蓋掉
//   (那一類由各元件的瀏覽器閘量,SelectMenu 寬度 = scripts/gates/browser/overlay-height-cap-invariant.mjs W 列);
//   預設寫在表格欄位(| prop | 型別 | 預設 |)或沒有反引號的散文;預設由具名常數 / 運算式決定;tsx 不在同一個資料夾。

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve, relative } from 'node:path'
import { maskComments } from '../../../../../scripts/lib/source-comments.mjs'

const args = process.argv.slice(2)
if (args.length !== 1 || !args[0].endsWith('.spec.md')) process.exit(2)
const specPath = args[0]
const changed = readFileSync(0, 'utf8')

const IDENT = '[A-Za-z_$][A-Za-z0-9_$]*'
const DEFAULT_WORD = '(?:預設值?|默認值?|[Dd]efault)'
const CONNECT = '(?:值|為|是|=|:|：|\\s|\\(|（|\\*\\*)*'
const BEFORE_PROP = '[^`\\n]{0,8}?'
const STATEMENT_1 = new RegExp(`\`(${IDENT})\`(${BEFORE_PROP})${DEFAULT_WORD}${CONNECT}\`([^\`\\n]{1,40})\``, 'g')
// (2) 只認中文「預設」:英文 default 在本 repo 的 spec 常是 variant 名(「View×default `mode='view'`」= default 那個 variant 的 view 模式,
//     不是說 mode 預設 view;2026-12-06 全樹重放唯一的誤判就是這句)。(1) 的 `prop`(default `值`)沒有這個歧義,照收。
const STATEMENT_2 = new RegExp(`預設值?${CONNECT}\`(${IDENT})\\s*=\\s*([^\`\\n]{1,40})\``, 'g')
const HISTORY_OR_NEGATION = /原|舊|前|曾|改|不|非|沒|無|從|old|previous|was/i
const CHANGE_AFTER = /^\s*[,，]?\s*(→|->|改|變)/
const OTHER_LIBRARY = /Radix|Ant(?:\s|\b|D)|antd|MUI|Material|Polaris|Carbon|Atlassian|Chakra|Mantine|shadcn|Fluent|Spectrum|Headless|rc-[a-z]+|react-[a-z-]+|cmdk|vaul|sonner|HTML|W3C|WAI|ARIA|瀏覽器|原生|上游|upstream/

function normalizeSpecValue(raw) {
  let v = raw.trim()
  if (v.startsWith('{') && v.endsWith('}')) v = v.slice(1, -1).trim()
  if ((v.startsWith("'") && v.endsWith("'")) || (v.startsWith('"') && v.endsWith('"'))) v = v.slice(1, -1)
  return /^-?[A-Za-z0-9_.-]+$/.test(v) ? v : null
}

function statementsOf(text) {
  const out = []
  for (const line of text.split('\n')) {
    for (const m of line.matchAll(STATEMENT_1)) {
      const lead = line.slice(Math.max(0, m.index - 40), m.index)
      const tail = line.slice(m.index + m[0].length)
      if (HISTORY_OR_NEGATION.test(m[2]) || CHANGE_AFTER.test(tail) || OTHER_LIBRARY.test(lead)) continue
      const value = normalizeSpecValue(m[3])
      if (value !== null) out.push({ prop: m[1], value, line })
    }
    for (const m of line.matchAll(STATEMENT_2)) {
      const lead = line.slice(Math.max(0, m.index - 40), m.index)
      const near = line.slice(Math.max(0, m.index - 8), m.index)
      const tail = line.slice(m.index + m[0].length)
      if (HISTORY_OR_NEGATION.test(near) || CHANGE_AFTER.test(tail) || OTHER_LIBRARY.test(lead)) continue
      const value = normalizeSpecValue(m[2])
      if (value !== null) out.push({ prop: m[1], value, line })
    }
  }
  return out
}

// 「固定 20px」這種寫死的數字,程式裡任何寫法都找不到就是寫錯了(2026-12-22 BL-842)。只比「有沒有這個數字」,不猜它講的是哪一段。
const FIXED_PX = /(?:固定|一律|恆為|永遠)(?:是|為)?\s?\**(\d+(?:\.\d+)?)\s?px/g
function fixedSizesOf(text) {
  return text.split('\n').flatMap((line) => [...line.matchAll(FIXED_PX)].filter((m) => {
    const lead = line.slice(Math.max(0, m.index - 40), m.index)
    return !OTHER_LIBRARY.test(lead) && !/VS Code|GitHub|Primer|Google|Figma|Notion|Slack|世界級對照/.test(line.slice(0, m.index)) && !HISTORY_OR_NEGATION.test(lead.slice(-8)) && !CHANGE_AFTER.test(line.slice(m.index + m[0].length))
  }).map((m) => ({ px: Number(m[1]), said: m[0], line })))
}

const statements = statementsOf(changed), fixedSizes = fixedSizesOf(changed)
if (!statements.length && !fixedSizes.length) process.exit(0)

const dir = dirname(specPath)
let sources = []
try {
  if (existsSync(dir) && statSync(dir).isDirectory()) {
    sources = readdirSync(dir)
      .filter((name) => /\.(tsx|ts)$/.test(name) && !/\.(stories|test)\.tsx?$|\.d\.ts$/.test(name))
      .map((name) => join(dir, name))
  }
} catch {
  process.exit(3)
}
if (!sources.length) process.exit(0)
if (fixedSizes.length) {
  const code = [...sources, ...readdirSync(dir).filter((name) => name.endsWith('.css')).map((name) => join(dir, name))].map((file) => maskComments(readFileSync(file, 'utf8'), { path: file })).join('\n')
  for (const { px, said, line } of fixedSizes) {
    const step = String(px / 4).replace('.', '\\.')
    if (new RegExp(`-${step}(?![\\d.])|(?<![\\d.])${String(px).replace('.', '\\.')}(?:px)?(?![\\d.])`).test(code) || (px === 1 && /-px\b|\bborder\b/.test(code))) continue
    console.log(['固定尺寸', said, '沒有這個數字', relative(process.cwd(), dir) || '.', line.trim().slice(0, 160)].join('\t'))
  }
}
if (!statements.length) process.exit(0)

// 被管專案的 TypeScript:從專案資料夾往上找 node_modules/typescript,只找到專案所在的 repository 根為止(最近一層有 .git 的資料夾,
// 含專案自己;一路都沒有 .git 就只看專案自己)。monorepo 把 TypeScript 提升到 repo 根、在子資料夾開 session 的使用端照樣找得到;
// repository 外面(暫存目錄上層、家目錄)剛好有的那一份不算 —— 那不是這個專案鎖的版本,而且會把「專案裡沒有 parser」(量具壞了 → 70)
// 讀成照常放行(0.1.0-beta.167:hook 測試夾具在暫存目錄,上層有別人的 node_modules,「專案裡沒有 typescript → 70」本機紅)。
// 同一段也在 tsx-governance-analysis.mjs(隨 fork 出貨)(兩支是各自獨立的腳本、出貨範圍不同,沒有共用模組可 import;改一支要改另一支,
// test_check_item_list_gap.sh 與 test_check_canonical_propagation.sh 各有「沒有 → 70」「提升到 repo 根 → 找得到」兩面守著)。
function projectTypescriptBase(start) {
  let stop = start
  for (let dir = start; ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) { stop = dir; break }
    if (dirname(dir) === dir) break
  }
  for (let dir = start; ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'node_modules', 'typescript', 'package.json'))) return dir
    if (dir === stop || dirname(dir) === dir) return null
  }
}
let ts
try {
  const typescriptBase = projectTypescriptBase(process.cwd())
  if (!typescriptBase) process.exit(3)
  ts = createRequire(join(typescriptBase, 'package.json'))('typescript')
} catch {
  process.exit(3)
}

const defaults = new Map() // prop → [{ value, at }]
const cvaOptions = new Map() // prop → Set(option keys)
const add = (prop, value, at) => {
  if (!defaults.has(prop)) defaults.set(prop, [])
  defaults.get(prop).push({ value, at })
}
const literalText = (node) => {
  if (!node) return null
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isNumericLiteral(node)) return node.text
  if (node.kind === ts.SyntaxKind.TrueKeyword) return 'true'
  if (node.kind === ts.SyntaxKind.FalseKeyword) return 'false'
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) return `-${node.operand.text}`
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return literalText(node.expression)
  return null
}
const keyText = (name, sf) => name.getText(sf).replace(/^['"]|['"]$/g, '')

for (const file of sources) {
  let text
  try { text = readFileSync(file, 'utf8') } catch { process.exit(3) }
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  if (sf.parseDiagnostics.length) process.exit(3)
  const fromRoot = relative(process.cwd(), file)
  const rel = fromRoot.startsWith('..') ? file : fromRoot
  const at = (node) => `${rel}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`
  const bindingNames = new Set()
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'cva'
      && node.arguments[1] && ts.isObjectLiteralExpression(node.arguments[1])) {
      for (const p of node.arguments[1].properties) {
        if (!ts.isPropertyAssignment(p) || !ts.isObjectLiteralExpression(p.initializer)) continue
        const section = keyText(p.name, sf)
        if (section === 'variants') {
          for (const v of p.initializer.properties) {
            if (!ts.isPropertyAssignment(v) || !ts.isObjectLiteralExpression(v.initializer)) continue
            const prop = keyText(v.name, sf)
            if (!cvaOptions.has(prop)) cvaOptions.set(prop, new Set())
            for (const o of v.initializer.properties) if (o.name) cvaOptions.get(prop).add(keyText(o.name, sf))
          }
        } else if (section === 'defaultVariants') {
          for (const d of p.initializer.properties) {
            if (!ts.isPropertyAssignment(d)) continue
            const value = literalText(d.initializer)
            if (value !== null) add(keyText(d.name, sf), value, at(d))
          }
        }
      }
    }
    if (ts.isBindingElement(node) && !node.dotDotDotToken && ts.isObjectBindingPattern(node.parent)) {
      const prop = node.propertyName ? keyText(node.propertyName, sf) : ts.isIdentifier(node.name) ? node.name.text : null
      if (prop) {
        if (ts.isIdentifier(node.name)) bindingNames.add(node.name.text)
        const value = node.initializer ? literalText(node.initializer) : null
        if (value !== null) add(prop, value, at(node))
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  // `prop ?? 字面量` / `props.prop ?? 字面量`:左邊是解構出來的名字,或某個物件的同名屬性
  const fallback = (node) => {
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
      const value = literalText(node.right)
      const left = node.left
      const prop = ts.isIdentifier(left) && bindingNames.has(left.text) ? left.text
        : ts.isPropertyAccessExpression(left) ? left.name.text : null
      if (prop && value !== null) add(prop, value, at(node))
    }
    ts.forEachChild(node, fallback)
  }
  fallback(sf)
}

const seen = new Set()
for (const { prop, value, line } of statements) {
  const found = defaults.get(prop)
  if (!found || !found.length) continue
  const values = [...new Set(found.map((f) => f.value))]
  if (values.includes(value)) continue
  const options = cvaOptions.get(prop)
  if (options && options.size && !options.has(value)) continue
  const key = `${prop}\t${value}`
  if (seen.has(key)) continue
  seen.add(key)
  const where = [...new Set(found.map((f) => f.at))].join(' / ')
  const clipped = line.trim().replace(/\t/g, ' ').slice(0, 160)
  process.stdout.write(`${prop}\t${value}\t${values.join(' / ')}\t${where}\t${clipped}\n`)
}
process.exit(0)
