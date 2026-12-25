#!/usr/bin/env node
// DS repository only. Parse proposed text as data, never as an executable argument.
import { readFileSync } from 'node:fs'
import { readerHiddenLineRanges, readerVisibleStorySource } from './reader-visible-story.mjs'

const [mode, ...extra] = process.argv.slice(2)
if (extra.length) process.exit(2)

if (mode === 'hidden-exports') {
  const result = readerVisibleStorySource(readFileSync(0, 'utf8'))
  console.log(result?.hidden ? "*" : (result?.testOnlyStories ?? []).join(" "))
} else if (mode === 'open-snapshot') {
  const { default: ts } = await import('typescript')
  const file = ts.createSourceFile("story.tsx", readFileSync(0, 'utf8'), ts.ScriptTarget.Latest, true)
  const exported = n => n.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)
  const isTrue = n => n?.kind === ts.SyntaxKind.TrueKeyword
  const opening = n => ["open", "defaultOpen"].includes(n.name.text)
  function visit(n, states = new Set()) {
    if (ts.isFunctionLike(n)) states = new Set()
    if (ts.isFunctionDeclaration(n) && exported(n) && n.name?.text === "OpenSnapshot") return true
    if (ts.isVariableDeclaration(n)) {
      if (n.name.text === "OpenSnapshot" && exported(n.parent.parent)) return true
      const init = n.initializer
      if (ts.isArrayBindingPattern(n.name) && init && ts.isCallExpression(init)
        && (init.expression.name ?? init.expression).text === "useState" && isTrue(init.arguments[0])) {
        const key = n.name.elements[0]?.name?.text
        if (key) states.add(key)
      }
    }
    if (ts.isJsxAttribute(n) && opening(n)) {
      const value = n.initializer?.expression
      if (!n.initializer || isTrue(value) || (value && ts.isIdentifier(value) && states.has(value.text))) return true
    }
    if (ts.isPropertyAssignment(n) && opening(n) && isTrue(n.initializer)
      && ts.isPropertyAssignment(n.parent.parent) && n.parent.parent.name.text === "args") return true
    return ts.forEachChild(n, child => visit(child, states))
  }
  if (visit(file)) console.log("open")
} else if (mode === 'reader-shows') {
  // 讀者看得到的範例真的畫了什麼,不看範例叫什麼名字:
  //   group = 同資料夾匯入的 …Group(例:CheckboxGroup);說明版面用的 ExampleGroup 不是元件,不算
  //   error = 畫了 FieldError,或操作步驟驗到欄位標成錯誤(aria-invalid 是 true)
  const { default: ts } = await import('typescript')
  const text = readFileSync(0, 'utf8')
  const unseen = readerHiddenLineRanges(text)
  const file = ts.createSourceFile("story.tsx", text, ts.ScriptTarget.Latest, true)
  const line = n => file.getLineAndCharacterOfPosition(n.getStart(file)).line + 1
  const seen = unseen?.hidden ? [] : file.statements.filter(n => !unseen?.ranges.some(([from, to]) => line(n) >= from && line(n) <= to))
  const groups = new Set(file.statements
    .filter(n => ts.isImportDeclaration(n) && n.moduleSpecifier.text.startsWith("./"))
    .flatMap(n => (n.importClause?.namedBindings?.elements ?? []).map(e => e.name.text))
    .filter(name => name.endsWith("Group")))
  const shows = new Set()
  const marksInvalid = n => ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
    && n.expression.name.text === "toHaveAttribute" && n.expression.expression.name?.text !== "not"
    && n.arguments[0]?.text === "aria-invalid" && n.arguments[1]?.text === "true"
  const visit = n => {
    if (ts.isJsxOpeningLikeElement(n)) {
      const tag = n.tagName.getText(file)
      if (groups.has(tag)) shows.add("group")
      if (tag === "FieldError") shows.add("error")
    } else if (marksInvalid(n)) shows.add("error")
    ts.forEachChild(n, visit)
  }
  seen.forEach(visit)
  console.log([...shows].sort().join(" "))
} else if (mode === 'spec-traits') {
  const { load } = await import('js-yaml')
  const header = readFileSync(0, 'utf8').match(/^---[ \t]*\r?\n([\s\S]*?)\n---[ \t]*\r?(?:\n|$)/)?.[1]
  const spec = load(header ?? "") ?? {}
  const traits = spec.traits ?? []
  if (!Array.isArray(traits) || traits.some(t => typeof t !== "string")) throw new Error("traits 必須是字串清單")
  console.log(spec.internal === true ? "isInternal" : traits.join(" "))
} else {
  process.exit(2)
}
