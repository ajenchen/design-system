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
const controlRows = new Set(['SidebarMenuButton', 'TreeItem'])
const requireTool = createRequire(import.meta.url)

export function findConsumerUiIssues(file, content) {
  if (!/\.[jt]sx$/.test(file) || !/primary|truncate|data-density|renderRead|asChild|\bz-\d|\bz-\[|zIndex|transition|duration-|animate-|animation/.test(content)) return []
  const ts = requireTool('typescript')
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
    if (ts.isIdentifier(tag)) return imports.get(tag.text)
    if (!ts.isPropertyAccessExpression(tag) || !ts.isIdentifier(tag.expression)) return
    const ns = imports.get(tag.expression.text)
    if (ns === '$ds') return tag.name.text
    if (ns === '$icons') return '$icon'
  }
  // Only follow unambiguous imported bindings. A local binding wins even in an inner block.
  const helpers = new Set()
  const locals = new Set()
  let hasTruncationHook = false
  function bindings(n) {
    if (ts.isIdentifier(n) && n.text === 'useTruncated') hasTruncationHook = true
    if (ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n) ||
        ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isFunctionExpression(n)) {
      const id = n.name && ts.isIdentifier(n.name) && n.name.text
      if (id) {
        imports.delete(id)
        const init = n.initializer
        if (!locals.has(id) && init && ts.isCallExpression(init) &&
            imported(init.expression) === 'createDataTableColumnHelper') helpers.add(id)
        else helpers.delete(id)
        locals.add(id)
      }
    }
    ts.forEachChild(n, bindings)
  }
  if (imports.size) bindings(source)
  function cell(n) {
    if (!ts.isMethodDeclaration(n) && !(ts.isPropertyAssignment(n) &&
        (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)))) return false
    if (n.name.text !== 'cell' || !ts.isObjectLiteralExpression(n.parent)) return false
    const call = n.parent.parent
    if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression) ||
        !helpers.has(call.expression.expression.text) || !['display', 'accessor'].includes(call.expression.name.text)) return false
    const meta = n.parent.properties.find(p => p.name?.text === 'meta')
    if (meta && (!meta.initializer || !ts.isObjectLiteralExpression(meta.initializer) ||
        meta.initializer.properties.some(p => !p.name || ts.isComputedPropertyName(p.name) || p.name.text === 'type' ||
          (p.name.text === 'wrap' && p.initializer?.kind !== ts.SyntaxKind.FalseKeyword)))) return false
    return !n.parent.properties.some(p => ts.isSpreadAssignment(p) || ts.isComputedPropertyName(p.name))
  }
  const opening = n => ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null
  const name = n => imported(opening(n)?.tagName)
  const prop = (n, key) => {
    const attrs = opening(n)?.attributes.properties
    const a = attrs?.findLast(p => ts.isJsxSpreadAttribute(p) || p.name.text === key)
    if (!a || ts.isJsxSpreadAttribute(a)) return
    return a.initializer && ts.isJsxExpression(a.initializer) ? a.initializer.expression : a.initializer ?? a
  }
  const str = n => n && ts.isStringLiteralLike(n) ? n.text : null
  const findings = []
  function add(node, rule, fix, advisory = false) {
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1
    findings.push({ file, line, rule, fix, advisory })
  }
  function primaryButtons(n) {
    // Shorthand fragments are transparent. Never merge conditional branches.
    return n.children.flatMap(c => {
      if (ts.isJsxFragment(c)) return primaryButtons(c)
      return name(c) === 'Button' && str(prop(c, 'variant')) === 'primary' ? [c] : []
    })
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
      if (inRow && tag === '$icon' && ((size && (ts.isNumericLiteral(size) || /^\d+$/.test(str(size) ?? ''))) || /(?:^|\s)size-\d+(?:\s|$)/.test(cls))) {
        add(n, 'row-icon', '自組列的前綴圖示用 ItemIcon，讓列尺寸決定圖示大小。')
      }
      if (tag === 'TruncatedText' || tag === 'Tooltip' || tag === 'TooltipTrigger') inCell = false
      if (inCell && ['span', 'div', 'p'].includes(opening(n).tagName.text) &&
          /(?:^|\s)truncate(?:\s|$)/.test(cls) && !prop(n, 'ref') && !hasTruncationHook) {
        add(n, 'truncated-label', '自訂儲存格截斷時要能讀到全文。純文字直接回傳值，或用 TruncatedText。')
      }
      if (tag === 'InlineEdit') {
        const render = prop(n, 'renderRead')
        if (render && (ts.isArrowFunction(render) || ts.isFunctionExpression(render))) {
          let date, view = false
          function inspect(x) {
            if (ts.isJsxAttribute(x) && /^on[A-Z]/.test(x.name.text)) return // event handler, not read text
            if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && x.expression.name.text === 'toLocaleDateString') date = x
            if (ts.isNewExpression(x) && x.expression.getText(source) === 'Intl.DateTimeFormat' &&
                !(ts.isPropertyAccessExpression(x.parent) && x.parent.name.text === 'resolvedOptions')) date = x
            if (name(x) === 'DatePicker' && str(prop(x, 'mode')) === 'view') view = true
            ts.forEachChild(x, inspect)
          }
          inspect(render.body)
          if (date && !view) add(date, 'inline-date', '日期檢視沿用 DatePicker 的 mode="view"。')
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
      if (uiIssues && !/\.(?:spec|test|stories)\.[jt]sx$/.test(file)) {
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
