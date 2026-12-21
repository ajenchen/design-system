#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/scenario-definition.md#Scenario B 「import `@qijenchen/design-system/src/**` 或 `/dist/**`」 sha:480ed6c4c496
// scripts/lint-ds-internal-imports.mjs — guard against importing DS internal paths
//
// Rule: consumer apps should only import from public DS surface:
//   ✓ '@qijenchen/design-system'(top barrel)
//   ✓ '@qijenchen/design-system/styles/tokens'(CSS aggregator)
//   ✓ '@qijenchen/design-system/hooks/<name>'
//   ✓ '@qijenchen/design-system/tokens/...'
//   ✗ '@qijenchen/design-system/src/...'(internal source path)
//   ✗ '@qijenchen/design-system/dist/components/<X>/<x>'(deep dist path,not exported subpath)
//
// Pre-commit guard / CI check. Exits 1 on violation.

import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isCanonicalOutputRoot, readUntrackedIgnoredOutputDirectories } from './lib/consumer-output-roots.mjs'

const SCRIPT_PATH = fileURLToPath(import.meta.url)
const DEFAULT_REPO_ROOT = join(dirname(SCRIPT_PATH), '..')
const SCAN_DIRS = ['apps', 'packages']
const FORBIDDEN_PATTERNS = [
  /@qijenchen\/design-system\/src\//,
  /@qijenchen\/design-system\/dist\//,
]

// 建置輸出只在規範位置略過(workspace 根 apps/<name> / packages/<name> 的直接子資料夾,清單 = lib/consumer-output-roots.mjs;
// 2026-11-27 上游判定 B4):以前按名字略過所有叫 dist 的資料夾,原始碼放在 src/dist 也被跳過。
// 巢狀子專案的輸出(apps/<app>/<名稱>/dist)只在 git 證明整個資料夾未追蹤且被忽略時略過(BL-138,同一份清單)。
function walk(dir, workspaceRoot, nestedOutputs) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (isCanonicalOutputRoot(workspaceRoot, full) || nestedOutputs.has(resolve(full))) continue
      out.push(...walk(full, workspaceRoot, nestedOutputs))
    } else if (/\.(tsx?|jsx?|mjs)$/.test(entry.name)) out.push(full)
  }
  return out
}

function workspaceFiles(top, nestedOutputs) {
  const out = []
  for (const entry of readdirSync(top, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const full = join(top, entry.name)
    if (entry.isDirectory()) out.push(...walk(full, full, nestedOutputs))
    else if (/\.(tsx?|jsx?|mjs)$/.test(entry.name)) out.push(full)
  }
  return out
}

// BL-733. Reuse the consumer source walk. Only decide literal, unambiguous cases.
// Skip computed props, mutually exclusive branches and components from other libraries.
const overlays = new Set(['DialogContent', 'SheetContent', 'PopoverContent', 'TooltipContent', 'DropdownMenuContent', 'DropdownMenuSubContent', 'ContextMenuContent'])
const actions = new Set(['DialogFooter', 'PopoverFooter', 'SheetFooter', 'SurfaceFooter', 'BulkActionBar'])
const dropdownItem = /^DropdownMenu(?:Item|CheckboxItem|RadioItem|SubTrigger)$/
const controlRows = new Set(['SidebarMenuButton', 'TreeItem'])
const requireTool = createRequire(import.meta.url)

export function findConsumerUiIssues(file, content, loadParser = () => requireTool('typescript'), { includeAdvisories = true } = {}) {
  if (!/\.[jt]sx$/.test(file)) return []
  const menuOnly = /\.(?:spec|test|stories)\.[jt]sx$/.test(file)
  const menuAliases = /\bas\b/.test(content) && (content.includes('\\') || (content.includes('@qijenchen/design-system') &&
    content.includes('DropdownMenu'))) &&
    !content.includes('@ds-misuse-allow:') && !content.includes('@dropdown-item-control-ok:')
  if (menuOnly && !menuAliases) return []
  // Layer and motion checks also apply to plain JSX. The other rules need a
  // public DS import. Keep escaped module specifiers on the parser path.
  const standalone = includeAdvisories && /\bz-\d|\bz-\[|zIndex|transition|duration-|animate-|animation/.test(content)
  if (!standalone && !menuAliases && !content.includes('\\') &&
      (!content.includes('@qijenchen/design-system') || !/primary|truncate|data-density|renderRead|asChild/.test(content))) return []
  const ts = loadParser()
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  if (source.parseDiagnostics.length) return [] // compilation reports syntax errors
  const imports = new Map()
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || statement.importClause?.isTypeOnly) continue
    const pkg = statement.moduleSpecifier.text
    if (pkg !== 'lucide-react' && !/^@qijenchen\/design-system(?:\/(?:components|patterns)\/[^/]+)?$/.test(pkg)) continue
    const names = statement.importClause?.namedBindings
    if (names && ts.isNamespaceImport(names)) imports.set(names.name.text, pkg === 'lucide-react' ? '$icons' : '$ds')
    if (names && ts.isNamedImports(names)) {
      for (const item of names.elements) if (!item.isTypeOnly) {
        imports.set(item.name.text, pkg === 'lucide-react' ? '$icon' : (item.propertyName ?? item.name).text)
      }
    }
  }
  function imported(tag) {
    if (!tag) return
    const id = ts.isPropertyAccessExpression(tag) ? tag.expression : tag
    if (!ts.isIdentifier(id)) return
    const ns = imports.get(id.text)
    if (!ns || bindingOf(id) !== undefined) return
    if (id === tag) return ns
    if (ns === '$ds') return tag.name.text
    if (ns === '$icons') return '$icon'
  }
  // Index declarations before checking uses. Shadowing is lexical, including
  // declarations later in a block. Method and property names do not bind locals.
  const scopes = new WeakMap()
  let hasTruncationHook = false
  function bind(scope, id, declaration = null) {
    if (!id) return
    if (ts.isObjectBindingPattern(id) || ts.isArrayBindingPattern(id)) {
      for (const part of id.elements) bind(scope, part.name)
    } else if (ts.isIdentifier(id)) {
      if (!scopes.has(scope)) scopes.set(scope, new Map())
      const names = scopes.get(scope)
      names.set(id.text, names.has(id.text) ? null : declaration)
    }
  }
  function bindings(n, scope, vars) {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'useTruncated') hasTruncationHook = true
    if (ts.isImportSpecifier(n) || ts.isImportClause(n) || ts.isNamespaceImport(n)) {
      if (['Intl', 'Date'].includes(n.name?.text)) bind(scope, n.name)
    }
    if (ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isEnumDeclaration(n) || ts.isModuleDeclaration(n)) bind(scope, n.name)
    if (ts.isFunctionExpression(n) || ts.isClassExpression(n)) bind(n, n.name)
    // A body var is visible throughout the function body, but not in default parameters.
    if (ts.isModuleBlock(n) || ts.isClassStaticBlockDeclaration(n) || (ts.isBlock(n) && ts.isFunctionLike(n.parent))) scope = vars = n
    else if (ts.isFunctionLike(n) || ts.isBlock(n) || ts.isCatchClause(n) || ts.isCaseBlock(n) || ts.isIterationStatement(n, false)) scope = n
    if (ts.isParameter(n)) bind(scope, n.name)
    if (ts.isVariableDeclaration(n)) {
      const lexical = ts.isCatchClause(n.parent) || (n.parent.flags & ts.NodeFlags.BlockScoped)
      bind(lexical ? scope : vars, n.name, n)
    }
    ts.forEachChild(n, child => bindings(child, scope, vars))
  }
  if (imports.size) bindings(source, source, source)
  // undefined = no local declaration, null = local with no unambiguous initializer.
  function bindingOf(id, key = id.text) {
    for (let scope = id.parent; scope; scope = scope.parent) {
      const names = scopes.get(scope)
      if (names?.has(key)) return names.get(key)
    }
  }
  function cell(n) {
    if (!ts.isMethodDeclaration(n)) {
      if (!ts.isPropertyAssignment(n)) return false
      const render = unwrapValue(n.initializer)
      if (!render || !(ts.isArrowFunction(render) || ts.isFunctionExpression(render))) return false
    }
    if (n.name.text !== 'cell' || !ts.isObjectLiteralExpression(n.parent)) return false
    const call = n.parent.parent
    if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression) ||
        !ts.isIdentifier(call.expression.expression) || !['display', 'accessor'].includes(call.expression.name.text)) return false
    const init = unwrapValue(bindingOf(call.expression.expression)?.initializer)
    if (!init || !ts.isCallExpression(init) || imported(init.expression) !== 'createDataTableColumnHelper') return false
    const meta = n.parent.properties.find(p => p.name?.text === 'meta')
    const settings = unwrapValue(meta?.initializer)
    if (meta && (!settings || !ts.isObjectLiteralExpression(settings) ||
        settings.properties.some(p => !p.name || ts.isComputedPropertyName(p.name) || p.name.text === 'type' ||
          (p.name.text === 'wrap' && unwrapValue(p.initializer)?.kind !== ts.SyntaxKind.FalseKeyword)))) return false
    return !n.parent.properties.some(p => ts.isSpreadAssignment(p) || ts.isComputedPropertyName(p.name))
  }
  const opening = n => ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null
  const name = n => imported(opening(n)?.tagName)
  // Unwrap only syntax erased at runtime. A type assertion never supplies a value.
  function unwrapValue(x) {
    while (x && (ts.isJsxExpression(x) || ts.isParenthesizedExpression(x) ||
      ts.isAsExpression(x) || ts.isNonNullExpression(x) || ts.isSatisfiesExpression(x))) x = x.expression
    return x
  }
  const prop = (n, key) => {
    const attrs = opening(n)?.attributes.properties
    const a = attrs?.findLast(p => ts.isJsxSpreadAttribute(p) || p.name.text === key)
    if (!a || ts.isJsxSpreadAttribute(a)) return
    return unwrapValue(a.initializer ?? a)
  }
  const str = n => n && ts.isStringLiteralLike(n) ? n.text : null
  const findings = []
  function add(node, rule, fix, advisory = false) {
    if (advisory && !includeAdvisories) return
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1
    findings.push({ file, line, rule, fix, advisory })
  }
  // Inspect only the value rendered in read mode. A valid DatePicker in one
  // branch says nothing about another branch, or about its event handlers.
  function localReadValue(id) {
    if (!ts.isIdentifier(id)) return id
    // Resolve a single const in the block containing this return. Never cross a callback.
    let ret = id.parent
    while (ret && !ts.isReturnStatement(ret)) {
      if (ts.isFunctionLike(ret) || ts.isBlock(ret)) return id
      ret = ret.parent
    }
    if (!ret || !ts.isBlock(ret.parent)) return id
    for (const statement of ret.parent.statements) {
      if (statement === ret) break
      if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue
      const local = statement.declarationList.declarations.find(d => ts.isIdentifier(d.name) && d.name.text === id.text)
      if (local?.initializer) return local.initializer
    }
    return id
  }
  function dateCall(x) {
    if (!ts.isCallExpression(x)) return false
    const callee = x.expression
    if (imported(callee) === 'formatDate') return true
    if (!ts.isPropertyAccessExpression(callee)) return false
    if (callee.name.text === 'toLocaleDateString') return true
    // Only the built-in Date with default formatting guarantees a date here.
    if (callee.name.text === 'toLocaleString' && x.arguments.length === 0) {
      const value = unwrapValue(callee.expression)
      return ts.isNewExpression(value) && ts.isIdentifier(value.expression) &&
        value.expression.text === 'Date' && bindingOf(value.expression) === undefined
    }
    if (bindingOf(callee, 'Intl') !== undefined || !['format', 'formatRange'].includes(callee.name.text)) return false
    const fmt = localReadValue(callee.expression)
    if (!(ts.isNewExpression(fmt) || ts.isCallExpression(fmt)) || fmt.expression.getText(source) !== 'Intl.DateTimeFormat') return false
    const options = fmt.arguments?.[1]
    if (!options) return true
    if (!ts.isObjectLiteralExpression(options)) return false
    // Locale and time zone alone leave Intl's default date fields in place.
    return options.properties.every(p => ts.isPropertyAssignment(p) &&
      ['timeZone', 'calendar', 'numberingSystem', 'localeMatcher', 'formatMatcher', 'hourCycle', 'hour12'].includes(p.name.text)) ||
      options.properties.some(p => ts.isPropertyAssignment(p) && ['year', 'month', 'day', 'dateStyle', 'weekday', 'era'].includes(p.name.text) && str(p.initializer))
  }
  const plus = x => ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.PlusToken
  function readDate(expression) {
    const x = unwrapValue(expression)
    if (!x) return
    if (ts.isIdentifier(x)) {
      const value = localReadValue(x)
      if (value !== x) return readDate(value)
    }
    if (ts.isTemplateExpression(x) && !x.head.text && x.templateSpans.length === 1 && !x.templateSpans[0].literal.text) {
      return readDate(x.templateSpans[0].expression)
    }
    if (ts.isConditionalExpression(x)) return readDate(x.whenTrue) ?? readDate(x.whenFalse)
    if (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return readDate(x.right)
    if (ts.isBinaryExpression(x) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(x.operatorToken.kind)) {
      return readDate(x.left) ?? readDate(x.right)
    }
    if (opening(x) && !/^[a-z]/.test(opening(x).tagName.text ?? '')) return
    if (ts.isJsxElement(x) || ts.isJsxFragment(x)) {
      const children = x.children.filter(c => ts.isJsxText(c) ? c.text.trim() : !ts.isJsxExpression(c) || c.expression)
      if (children.length === 1) return readDate(children[0])
      if (children.length === 3 && ts.isJsxText(children[1]) && readDate(children[0]) && readDate(children[2])) return x
      if (children.length) return
    }
    if (opening(x)) return readDate(prop(x, 'children'))
    if (dateCall(x)) return x
    // Two identifiable dates form a range. A separator or a caption alone is insufficient.
    if (plus(x) && plus(x.left) && str(x.left.right) !== null && dateCall(x.left.left) && dateCall(x.right)) return x
    if (ts.isTemplateExpression(x) && !x.head.text && x.templateSpans.length === 2 &&
        !x.templateSpans[1].literal.text && x.templateSpans.every(s => dateCall(s.expression))) return x
  }
  function returnedDate(n) {
    if (ts.isReturnStatement(n)) return readDate(n.expression)
    if (!ts.isFunctionLike(n)) return ts.forEachChild(n, returnedDate)
  }
  function primaryButtons(n) {
    // Shorthand fragments are transparent. Never merge conditional branches.
    return n.children.flatMap(child => {
      const c = unwrapValue(child)
      if (!c) return []
      if (ts.isJsxFragment(c)) return primaryButtons(c)
      return name(c) === 'Button' && str(prop(c, 'variant')) === 'primary' ? [c] : []
    })
  }
  // BL-654. C25 sees the literal tags in both stories and production. Resolve
  // renamed DS tags here, on the same tree as the other consumer checks.
  function checkMenuControl(node, tag) {
    const id = opening(node).tagName
    if (ts.isIdentifier(id) && /^[a-z]/.test(id.text)) {
      if (id.text !== 'button') return
    } else if (tag !== 'Switch' && tag !== 'Checkbox' && !tag?.endsWith('Button')) return
    for (let parent = node.parent; parent; parent = parent.parent) {
      // Values in handlers are not necessarily rendered by this item.
      if (ts.isJsxAttribute(parent) && /^on[A-Z]/.test(parent.name.text)) return
      if (ts.isFunctionLike(parent)) {
        const call = parent.parent
        if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression) ||
            !['map', 'flatMap'].includes(call.expression.name.text)) return
      }
      const owner = name(parent)
      if (owner === 'MenuItem') return
      if (!owner || !dropdownItem.test(owner)) continue
      const row = opening(parent).tagName
      if (ts.isIdentifier(row) && /^[a-z]/.test(row.text)) return
      // Keep the existing text hook's diagnostic and product debt fingerprint.
      if (dropdownItem.test(row.getText(source).replace(/^DS\./, '')) &&
          /^(?:button|(?:DS\.)?(?:Switch|Checkbox|[a-zA-Z0-9]*Button))$/.test(id.getText(source))) return
      add(node, 'dropdown-item-control', '下拉選單每列只保留一個互動單位。開關外觀用 DropdownMenuCheckboxItem indicator="switch"。')
      return
    }
  }
  function visit(n, inRow = false, inCell = false) {
    // JSX passed as props (e.g. startIcon) has its own contract, not that of the host.
    if (ts.isJsxAttribute(n)) {
      if (!n.initializer || !ts.isJsxExpression(n.initializer)) return
      inRow = false
      inCell = false
    }
    if (cell(n)) inCell = true
    if (opening(n)) {
      const tag = name(n)
      if (menuAliases) checkMenuControl(n, tag)
      if (menuOnly) return ts.forEachChild(n, child => visit(child))
      if (ts.isJsxElement(n) && actions.has(tag)) {
        const primary = primaryButtons(n)
        if (primary.length > 1) add(primary[1], 'primary-per-action', '同一操作區只保留一個主要動作，其他按鈕使用次要樣式。')
      }
      if (overlays.has(tag) && str(prop(n, 'data-density'))) add(n, 'overlay-density', '浮層沿用觸發點密度，必要時只指定一個設計軸。')
      const asChild = prop(n, 'asChild')
      if (controlRows.has(tag)) inRow = Boolean(asChild && (ts.isJsxAttribute(asChild) || asChild.kind === ts.SyntaxKind.TrueKeyword))
      if (tag === 'ItemIcon' || tag === 'Button') inRow = false
      const cls = str(prop(n, 'className')) ?? ''
      const style = prop(n, 'style')
      const inline = style && ts.isObjectLiteralExpression(style) ? style.properties : []
      // BL-732. Inventory only. A literal does not imply occlusion or a blocked control.
      if (/(?:^|[\s:])-?z-(?:\d+|\[-?\d+\])(?:\s|$)/.test(cls) ||
          inline.some(p => p.name?.text === 'zIndex' && p.initializer && ts.isNumericLiteral(p.initializer))) {
        add(n, 'layer-review', '檢視浮層是否遮住需要操作的控制項。', true)
      }
      if (/(?:^|[\s:])(?:transition(?:-[^\s]+)?|duration-\[[^\]]+\]|animate-\S+)(?:\s|$)/.test(cls) ||
          inline.some(p => ['transition', 'animation', 'transitionDuration'].includes(p.name?.text) && str(p.initializer))) {
        add(n, 'motion-review', '檢視動效結束後能否立即操作，並測試減少動態效果偏好。', true)
      }
      const size = prop(n, 'size')
      if (inRow && tag === '$icon' && ((size && (ts.isNumericLiteral(size) || /^\d+$/.test(str(size) ?? ''))) || /(?:^|\s)size-(?:\d+(?:\.\d+)?|\[\d+(?:\.\d+)?(?:px|rem|em)\])(?:\s|$)/.test(cls))) {
        add(n, 'row-icon', '自組列的前綴圖示用 ItemIcon，讓列尺寸決定圖示大小。')
      }
      // A measurement in one cell must not exempt its siblings.
      if (inCell && (tag === 'TruncatedText' || tag === 'Tooltip' || tag === 'TooltipTrigger' ||
          (hasTruncationHook && prop(n, 'ref')))) inCell = false
      if (inCell && ['span', 'div', 'p'].includes(opening(n).tagName.text) &&
          /(?:^|\s)truncate(?:\s|$)/.test(cls) && !prop(n, 'ref')) {
        add(n, 'truncated-label', '自訂儲存格截斷時要能讀到全文。純文字直接回傳值，或用 TruncatedText。')
      }
      if (tag === 'InlineEdit') {
        const render = prop(n, 'renderRead')
        if (render && (ts.isArrowFunction(render) || ts.isFunctionExpression(render))) {
          const date = ts.isBlock(render.body) ? returnedDate(render.body) : readDate(render.body)
          if (date) add(date, 'inline-date', '日期檢視沿用 DatePicker 的 mode="view"。')
        }
      }
    }
    ts.forEachChild(n, child => visit(child, inRow, inCell))
  }
  visit(source)
  return findings
}

export function findDsInternalImportViolations(repoRoot = DEFAULT_REPO_ROOT, uiIssues) {
  repoRoot = resolve(repoRoot)
  const violations = []
  const nestedOutputs = readUntrackedIgnoredOutputDirectories(repoRoot)
  for (const top of SCAN_DIRS) {
    const root = join(repoRoot, top)
    try { statSync(root) } catch { continue }
    for (const file of workspaceFiles(root, nestedOutputs)) {
      const content = readFileSync(file, 'utf8')
      if (uiIssues) {
        uiIssues.push(...findConsumerUiIssues(relative(repoRoot, file).replaceAll('\\', '/'), content))
      }
      for (const pattern of FORBIDDEN_PATTERNS) {
        if (pattern.test(content)) {
          violations.push({ file: relative(repoRoot, file).replaceAll('\\', '/'), pattern: pattern.source })
        }
      }
    }
  }
  return violations
}

function parseRepoArgument(args) {
  if (args.length === 0) return DEFAULT_REPO_ROOT
  if (args.length === 2 && args[0] === '--repo' && args[1]) return args[1]
  throw new Error('usage: lint-ds-internal-imports.mjs [--repo <candidate>]')
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(SCRIPT_PATH)) {
  let violations
  const uiIssues = []
  try {
    violations = findDsInternalImportViolations(parseRepoArgument(process.argv.slice(2)), uiIssues)
  } catch (error) {
    console.error(error.message)
    process.exit(2)
  }

  const review = new Map()
  for (const v of uiIssues.filter(issue => issue.advisory)) {
    const entry = review.get(v.rule) ?? { first: v, count: 0 }
    entry.count++
    review.set(v.rule, entry)
  }
  for (const { first, count } of review.values()) {
    console.warn(`ⓘ [${first.rule}] ${count} 處，例 ${first.file}:${first.line}。${first.fix} 僅提示。`)
  }
  for (const v of uiIssues.filter(issue => !issue.advisory)) console.error(`✗ ${v.file}:${v.line} [${v.rule}] ${v.fix}`)
  if (violations.length > 0) {
    console.error(`✗ ${violations.length} DS internal import violation(s):`)
    for (const v of violations) {
      console.error(`  ${v.file} — matches ${v.pattern}`)
    }
    console.error(``)
    console.error(`Rule: consumer apps must use public DS API only:`)
    console.error(`  ✓ import { Button } from '@qijenchen/design-system'`)
    console.error(`  ✓ import '@qijenchen/design-system/styles/tokens'`)
    console.error(`  ✗ import { ... } from '@qijenchen/design-system/src/...'(internal source)`)
    process.exit(1)
  }

  if (uiIssues.some(issue => !issue.advisory)) process.exit(1)
  console.log(`✓ 0 DS internal import violations across apps/ + packages/`)
}
