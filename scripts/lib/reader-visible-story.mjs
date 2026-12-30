// ═══════════════════════════════════════════════════════════════════════════
// story 檔裡「讀者看得到的部分」(BL-097,2026-12-03)
// ═══════════════════════════════════════════════════════════════════════════
//
// 發版同意綁的是「user 在預覽看得到的內容」(scripts/tools/release-orchestrator.mjs productContentDigest)。
// 先前 story 檔整檔算進指紋,於是只改 `tags: ['test-only']` 的量測範例 —— 預覽站側欄與 Autodocs 都不列出它
// (packages/storybook-config/preview.tsx#sharedParameters docs filter、addons/ds-devmode/manager.tsx:23 側欄;
//  story-rules.md「Technical probe visibility」)—— 也讓 user 的同意失效、要他再說一次發版。
// 2026-11-30 PR #182 實例,user 逐字:「但是那個東西按照工作流程你本來就不會給我看吧？因為那個判斷不是要給我看的？」
// 那是 M37:拿「檔案位置」代替「user 看得到的內容有沒有變」。
//
// 判定(機械、照 Storybook 自己讀 tags 的方式 —— CSF 的 tags 是靜態宣告,索引器不執行檔案):
//   1. 頂層 `export const X = { … tags: [..., 'test-only', ...] … }`(含 `: Story` / `satisfies` / `as`)= test-only story;
//      `X.tags = [...]` / `X.parameters = …` 這類掛在它身上的頂層指派算同一則。
//   2. default export(meta)的 tags 含 'test-only' → 整檔都不是讀者看得到的 → 回 { hidden: true }。
//   3. 其餘頂層敘述是根;頂層宣告(函式 / 變數 / 類別 / 型別 / import 綁定)只要從任何根「連得到」
//      (以識別字名稱比對,寧可多連不可少連)就保留;只被 test-only story 用到的場景函式與 import 綁定拿掉。
//      讀者看得到的 story 反過來用到 test-only story(`{ ...Probe.args }`)→ 那則 test-only 也照算。
//   4. 保留的敘述連同前導註解一起算(Autodocs 會把 story 上方的 JSDoc 當說明顯示)。
// 檔裡根本沒有 'test-only' 字樣 → 回 null,呼叫端照舊用整檔 blob(與改前指紋逐位元相同)。
// 解析有語法錯誤 → 回 null(保守:整檔照算,user 看得到的東西一定不會漏算)。

import { readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
let tsModule

function typescript() {
  if (tsModule === undefined) {
    try {
      tsModule = require('typescript')
    } catch {
      tsModule = null
    }
  }
  return tsModule
}

const TEST_ONLY = 'test-only'

/** 這份原始碼需不需要解析(有 'test-only' 字樣)。不需要的照整檔 blob 算。 */
export const mayContainTestOnlyStory = (sourceText) => String(sourceText ?? '').includes(TEST_ONLY)

/** 解析器(typescript)載不載得到。載不到時呼叫端必須回「算不出指紋」,不得默默退回整檔 —— 兩台機器會算出不同指紋。 */
export const readerVisibleParserAvailable = () => Boolean(typescript())

function unwrapExpression(ts, node) {
  let current = node
  while (current && (ts.isAsExpression(current) || ts.isSatisfiesExpression?.(current)
    || ts.isParenthesizedExpression(current) || ts.isTypeAssertionExpression?.(current))) {
    current = current.expression
  }
  return current
}

function tagsContainTestOnly(ts, objectLiteral) {
  if (!objectLiteral || !ts.isObjectLiteralExpression(objectLiteral)) return false
  for (const property of objectLiteral.properties) {
    if (!ts.isPropertyAssignment(property)) continue
    const name = property.name && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) ? property.name.text : ''
    if (name !== 'tags') continue
    const value = unwrapExpression(ts, property.initializer)
    if (value && ts.isArrayLiteralExpression(value)) {
      return value.elements.some((element) => ts.isStringLiteralLike(element) && element.text === TEST_ONLY)
    }
  }
  return false
}

function hasExportModifier(ts, statement) {
  return Boolean(statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))
}

/** 頂層敘述宣告了哪些名字(import 綁定另外處理)。 */
function declaredNames(ts, statement) {
  if (ts.isVariableStatement(statement)) {
    const names = []
    for (const declaration of statement.declarationList.declarations) collectBindingNames(ts, declaration.name, names)
    return names
  }
  if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement) || ts.isInterfaceDeclaration(statement)
    || ts.isTypeAliasDeclaration(statement) || ts.isEnumDeclaration(statement)) && statement.name) {
    return [statement.name.text]
  }
  return []
}

function collectBindingNames(ts, name, out) {
  if (ts.isIdentifier(name)) out.push(name.text)
  else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
    for (const element of name.elements) if (element.name) collectBindingNames(ts, element.name, out)
  }
}

/** 敘述裡出現過的識別字(含 JSX 標籤名、型別參照;寧可多算)。 */
function referencedNames(ts, node) {
  const names = new Set()
  const visit = (child) => {
    if (ts.isIdentifier(child)) names.add(child.text)
    ts.forEachChild(child, visit)
  }
  visit(node)
  return names
}

/** `X.tags = …` / `X.args = …` 這類頂層指派掛在哪一則 story 上。 */
function assignmentTarget(ts, statement) {
  if (!ts.isExpressionStatement(statement)) return null
  const expression = statement.expression
  if (!ts.isBinaryExpression(expression) || expression.operatorToken.kind !== ts.SyntaxKind.EqualsToken) return null
  const left = expression.left
  if (ts.isPropertyAccessExpression(left) && ts.isIdentifier(left.expression)) {
    return { story: left.expression.text, property: left.name.text, value: expression.right }
  }
  return null
}

/**
 * @returns {null | { hidden: true } | { hidden: false, source: string, testOnlyStories: string[] }}
 */
function analyzeReaderVisibility(sourceText, fileName) {
  const text = String(sourceText ?? '')
  if (!text.includes(TEST_ONLY)) return null
  const ts = typescript()
  if (!ts) return null
  const sourceFile = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true,
    fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  if (sourceFile.parseDiagnostics?.length) return null

  const statements = [...sourceFile.statements]
  // meta(default export)整份標 test-only → 整檔不給讀者看
  for (const statement of statements) {
    if (ts.isExportAssignment(statement) && !statement.isExportEquals) {
      const value = unwrapExpression(ts, statement.expression)
      if (tagsContainTestOnly(ts, value)) return { hidden: true }
      if (value && ts.isIdentifier(value)) {
        const metaName = value.text
        const meta = statements.find((candidate) => ts.isVariableStatement(candidate)
          && candidate.declarationList.declarations.some((declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === metaName))
        const declaration = meta?.declarationList.declarations.find((candidate) => candidate.name.text === metaName)
        if (declaration && tagsContainTestOnly(ts, unwrapExpression(ts, declaration.initializer))) return { hidden: true }
      }
    }
  }

  // 1. test-only story(物件字面量帶 tags,或頂層 `X.tags = [..., 'test-only']`)
  const testOnly = new Set()
  for (const statement of statements) {
    if (ts.isVariableStatement(statement) && hasExportModifier(ts, statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && tagsContainTestOnly(ts, unwrapExpression(ts, declaration.initializer))) {
          testOnly.add(declaration.name.text)
        }
      }
    }
    const assigned = assignmentTarget(ts, statement)
    if (assigned?.property === 'tags') {
      const value = unwrapExpression(ts, assigned.value)
      if (value && ts.isArrayLiteralExpression(value)
        && value.elements.some((element) => ts.isStringLiteralLike(element) && element.text === TEST_ONLY)) {
        testOnly.add(assigned.story)
      }
    }
  }
  if (testOnly.size === 0) return null

  // 一則 export 敘述宣告多個名字、其中只有部分是 test-only → 不拆(整句保留,寧可多算)
  const isTestOnlyStatement = (statement) => {
    if (ts.isVariableStatement(statement) && hasExportModifier(ts, statement)) {
      const names = declaredNames(ts, statement)
      return names.length > 0 && names.every((name) => testOnly.has(name))
    }
    const assigned = assignmentTarget(ts, statement)
    return Boolean(assigned && testOnly.has(assigned.story))
  }

  // 2. 圖:名字 → 宣告它的敘述;根 = 非 test-only、且不是「純宣告」的敘述,加上所有非 test-only 的 export
  const declarers = new Map()
  const importBindings = new Map()
  const assignmentsByStory = new Map()
  statements.forEach((statement, index) => {
    const assigned = assignmentTarget(ts, statement)
    if (assigned) {
      if (!assignmentsByStory.has(assigned.story)) assignmentsByStory.set(assigned.story, [])
      assignmentsByStory.get(assigned.story).push(index)
    }
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause
      if (clause?.name) importBindings.set(clause.name.text, index)
      const bindings = clause?.namedBindings
      if (bindings && ts.isNamespaceImport(bindings)) importBindings.set(bindings.name.text, index)
      if (bindings && ts.isNamedImports(bindings)) for (const element of bindings.elements) importBindings.set(element.name.text, index)
      return
    }
    for (const name of declaredNames(ts, statement)) {
      if (!declarers.has(name)) declarers.set(name, [])
      declarers.get(name).push(index)
    }
  })

  const isPureDeclaration = (statement) => !hasExportModifier(ts, statement) && declaredNames(ts, statement).length > 0
  const reachable = new Set()
  const reachableNames = new Set()
  const queue = []
  statements.forEach((statement, index) => {
    if (isTestOnlyStatement(statement)) return
    if (ts.isImportDeclaration(statement)) {
      if (!statement.importClause) queue.push(index) // 副作用 import(css 等)一律算
      return
    }
    if (isPureDeclaration(statement)) return
    queue.push(index)
  })
  while (queue.length) {
    const index = queue.pop()
    if (reachable.has(index)) continue
    reachable.add(index)
    const statement = statements[index]
    if (ts.isImportDeclaration(statement)) continue
    for (const name of referencedNames(ts, statement)) {
      if (reachableNames.has(name)) continue
      reachableNames.add(name)
      // 讀者看得到的敘述用到了某則 test-only story(例:`args: { ...Probe.args }`)→ 那則也算(它的內容會出現在畫面上)
      for (const declarer of declarers.get(name) || []) queue.push(declarer)
      for (const assignment of assignmentsByStory.get(name) || []) queue.push(assignment)
      if (importBindings.has(name)) reachable.add(importBindings.get(name))
    }
  }

  return { hidden: false, ts, sourceFile, statements, reachable, reachableNames, testOnly }
}

export function readerVisibleStorySource(sourceText, fileName = 'story.tsx') {
  const analysis = analyzeReaderVisibility(sourceText, fileName)
  if (!analysis || analysis.hidden) return analysis
  const { ts, sourceFile, statements, reachable, reachableNames, testOnly } = analysis
  // 3. 輸出:保留的敘述連同前導註解;import 只留連得到的綁定
  const parts = []
  statements.forEach((statement, index) => {
    if (!reachable.has(index)) return
    if (ts.isImportDeclaration(statement) && statement.importClause) {
      const clause = statement.importClause
      const kept = []
      if (clause.name && reachableNames.has(clause.name.text)) kept.push(`default ${clause.name.text}`)
      const bindings = clause.namedBindings
      if (bindings && ts.isNamespaceImport(bindings) && reachableNames.has(bindings.name.text)) kept.push(`* as ${bindings.name.text}`)
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          if (reachableNames.has(element.name.text)) kept.push(`${element.propertyName ? `${element.propertyName.text} as ` : ''}${element.name.text}`)
        }
      }
      if (kept.length) parts.push(`import${clause.isTypeOnly ? ' type' : ''} [${kept.join(', ')}] from ${statement.moduleSpecifier.getText(sourceFile)}`)
      return
    }
    parts.push(statement.getFullText(sourceFile))
  })
  parts.push(sourceFile.endOfFileToken.getFullText(sourceFile))
  return { hidden: false, source: parts.join('\n'), testOnlyStories: [...testOnly].sort() }
}

/**
 * 讀者看不到的行(BL-318,2026-12-11):給要保留原檔行號的判定用(check_story_invariants.sh R5 story 名稱)。
 * 判定與 readerVisibleStorySource 同一份(analyzeReaderVisibility),只換輸出:沒保留的頂層敘述(test-only story、
 * 只被它們用到的宣告)所佔的行號區間(1 起算、含頭尾;從敘述本體起算,不含前導註解)。
 * @returns {null | { hidden: true } | { hidden: false, ranges: Array<[number, number]> }}
 *   null = 檔裡沒有 'test-only' / 解析器載不到 / 語法錯誤 → 呼叫端照整檔判(保守)。
 */
export function readerHiddenLineRanges(sourceText, fileName = 'story.tsx') {
  const analysis = analyzeReaderVisibility(sourceText, fileName)
  if (!analysis || analysis.hidden) return analysis
  const { sourceFile, statements, reachable } = analysis
  const lineOf = (position) => sourceFile.getLineAndCharacterOfPosition(position).line + 1
  const ranges = []
  statements.forEach((statement, index) => {
    if (reachable.has(index)) return
    ranges.push([lineOf(statement.getStart(sourceFile)), lineOf(statement.getEnd())])
  })
  return { hidden: false, ranges }
}

// CLI(hook 用):node scripts/lib/reader-visible-story.mjs --hidden-lines <story 檔>
//   印一行:`whole`(照整檔判)/ `hidden`(整檔讀者看不到)/ `ranges <a>-<b> …`(這些行讀者看不到)
const invokedDirectly = () => {
  try {
    return Boolean(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
  } catch {
    return false
  }
}
if (invokedDirectly()) {
  const [flag, file] = process.argv.slice(2)
  if (flag !== '--hidden-lines' || !file) {
    process.stderr.write('用法:node scripts/lib/reader-visible-story.mjs --hidden-lines <story 檔>\n')
    process.exit(2)
  }
  const result = readerHiddenLineRanges(readFileSync(file, 'utf8'), file)
  if (!result) process.stdout.write('whole\n')
  else if (result.hidden) process.stdout.write('hidden\n')
  else process.stdout.write(`ranges${result.ranges.map(([a, b]) => ` ${a}-${b}`).join('')}\n`)
}
