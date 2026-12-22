#!/usr/bin/env node
// Canonical static TypeScript analyzers used by the TSX governance hooks.
// The helper resolves TypeScript from the governed project so consumers use
// their pinned parser dependency instead of a provider-specific installation.

import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const [mode, ...extra] = process.argv.slice(2)
const modes = new Set([
  'header-with-tabs-border',
  'app-shell-primary-header',
  'chrome-header-handcraft',
  'item-list-gap',
  'page-block-header-mask',
  'consumer-separator',
  'consumer-ui',
  'consumer-menu-shadow',
  'consumer-layer-motion',
])
const consumer = mode.startsWith('consumer-')
if (extra.length !== (consumer ? 1 : 0) || !modes.has(mode)) process.exit(2)

// 被管專案的 TypeScript:從專案資料夾往上找 node_modules/typescript,只找到專案所在的 repository 根為止(最近一層有 .git 的資料夾,
// 含專案自己;一路都沒有 .git 就只看專案自己)。monorepo 把 TypeScript 提升到 repo 根、在子資料夾開 session 的使用端照樣找得到;
// repository 外面(暫存目錄上層、家目錄)剛好有的那一份不算 —— 那不是這個專案鎖的版本,而且會把「專案裡沒有 parser」(量具壞了 → 70)
// 讀成照常放行(0.1.0-beta.167:hook 測試夾具在暫存目錄,上層有別人的 node_modules,「專案裡沒有 typescript → 70」本機紅)。
// 同一段也在 spec-default-alignment.mjs(DS repo 專用,不出貨)(兩支是各自獨立的腳本、出貨範圍不同,沒有共用模組可 import;改一支要改另一支,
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
function loadProjectParser() {
  const typescriptBase = projectTypescriptBase(process.cwd())
  if (!typescriptBase) {
    process.stderr.write('tsx-governance-analysis: 專案(到它的 repository 根為止)的 node_modules 裡沒有 typescript\n')
    process.exit(1)
  }
  const requireFromProject = createRequire(join(typescriptBase, 'package.json'))
  if (consumer) {
    const entry = realpathSync(join(typescriptBase, 'node_modules/typescript/lib/typescript.js'))
    if (requireFromProject.resolve('typescript') !== entry) throw new Error('unexpected TypeScript entry')
  }
  return requireFromProject('typescript')
}

// 誰畫的元素(BL-844):`data-*` / `role` 由已安裝的 DS 寫、產品自己沒寫過 → 那個元素是 DS 畫的。
// 兩邊都從檔案現讀,不抄名單;只有檔裡真的有這種選擇器才會讀(都是用到才算)。
function elementOwner(file, current, dsSource, loadParser) {
  const read = (dir, keep) => {
    const out = []
    for (const entry of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []) {
      if (entry.name.startsWith('.') || /^(?:node_modules|dist|build|storybook-static|coverage)$/.test(entry.name)) continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) out.push(...read(full, keep))
      else if (keep.test(entry.name) && !/\.(?:stories|test|spec)\.\w+$/.test(entry.name)) out.push({ full, text: readFileSync(full, 'utf8') })
    }
    return out
  }
  const once = make => { let value; return () => value ??= make() }
  const quote = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const ds = once(() => read(dsSource, /\.tsx?$/))
  const product = once(() => [...(/\.css$/.test(file) ? [] : [current]), ...['apps', 'packages', 'src'].flatMap(dir => read(join(process.cwd(), dir), /\.(?:[jt]sx?|html)$/)).map(f => f.text)])
  const written = ({ name, value }) => product().some(text => {
    if (!text.includes(name) && !text.includes('dataset.')) return false
    const camel = name.replace(/^data-/, '').replace(/-(\w)/g, (_, c) => c.toUpperCase())
    if (name.startsWith('data-') && new RegExp(`dataset\\.${camel}\\s*=[^=]`).test(text)) return true
    if (!text.includes(name)) return false
    const ts = loadParser(), tree = ts.createSourceFile('product.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    let hit = false
    ;(function visit(n) {
      if (hit) return
      const own = (ts.isJsxAttribute(n) ? n.name.getText(tree) : ts.isPropertyAssignment(n) && (ts.isStringLiteral(n.name) || ts.isIdentifier(n.name)) ? n.name.text
        : ts.isCallExpression(n) && /(?:^|\.)setAttribute$/.test(n.expression.getText(tree)) && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0]) ? n.arguments[0].text : '') === name
      if (own) {
        const words = []
        ;(function look(c) { if (ts.isStringLiteralLike(c)) words.push(c.text); ts.forEachChild(c, look) })(ts.isJsxAttribute(n) || ts.isPropertyAssignment(n) ? n.initializer ?? n.name : n.arguments[1] ?? n)
        // 值寫死而且跟選擇器要的不同,就不是這個元素。算出來的值一律當成可能是(role 例外:每一頁都有 role={role} 這種轉手)。
        if (value === undefined || words.includes(value) || (!words.length && name !== 'role')) hit = true
      }
      ts.forEachChild(n, visit)
    })(tree)
    return hit
  })
  const memo = (make, key = JSON.stringify) => { const seen = new Map(); return hook => { const k = key(hook); if (!seen.has(k)) seen.set(k, make(hook)); return seen.get(k) } }
  const drawers = memo(({ name, value }) => {
    const mark = new RegExp(name === 'role' ? `\\brole[=:]\\s*\\{?[^\\n]*["']${quote(value ?? '')}["']` : `(?<![\\w-])${quote(name)}(?![\\w-])`)
    return ds().filter(f => mark.test(f.text))
  })
  return {
    drawn: hook => /^(?:data-radix-|cmdk-)/.test(hook.name) || drawers(hook).length > 0,
    // 只有一個元件寫這個屬性才說得出是誰。
    partOf: hook => { const names = new Set(drawers(hook).map(f => /[\\/]components[\\/]([^\\/]+)/.exec(f.full)?.[1]).filter(Boolean)); return names.size === 1 ? [...names][0] : '' },
    /** 「Avatar 畫的,參數有 size、shape…」:參數從已安裝的 DS 讀;太多就只給規格檔名。 */
    describe(part) {
      if (!part) return ''
      const home = ds().find(f => new RegExp(`export (?:interface|type)\\s+${quote(part)}Props\\b`).test(f.text)) ?? ds().find(f => new RegExp(`[\\\\/]${quote(part)}[\\\\/][^\\\\/]+$`).test(f.full))
      if (!home) return `${part} 畫的`
      const ts = loadParser(), tree = ts.createSourceFile('ds.tsx', home.text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), names = new Set()
      const keep = m => m.name && !ts.getJSDocTags(m).some(tag => tag.tagName.text === 'internal') && !/^(?:on[A-Z]|children$|className$|id$|style$|ref$|asChild$|aria|["'])/.test(m.name.getText(tree))
      ;(function visit(n) {
        if (ts.isInterfaceDeclaration(n) && n.name.text === `${part}Props`) for (const m of n.members) if (keep(m)) names.add(m.name.getText(tree))
        if (ts.isPropertyAssignment(n) && n.name.getText(tree) === 'variants' && ts.isObjectLiteralExpression(n.initializer) && ts.isCallExpression(n.parent.parent)) for (const m of n.initializer.properties) if (keep(m)) names.add(m.name.getText(tree))
        ts.forEachChild(n, visit)
      })(tree)
      const spec = readdirSync(dirname(home.full)).find(name => name.replace(/-/g, '') === `${part.toLowerCase()}.spec.md`)
      return `${part} 畫的${names.size > 0 && names.size <= 20 ? `,參數有 ${[...names].join('、')}` : ''}${spec ? `,見 ${spec}` : ''}`
    },
    written: memo(written),
    // `.mc-g-band` 在程式裡可能是 `mc-g-${style}` 或 'mc-g-' + style 組出來的。
    known: memo(name => product().some(text => text.includes(name) ||
      name.split('-').some((_, i, all) => i > 0 && new RegExp(`(?<![\\w-])${quote(all.slice(0, i).join('-'))}-(?:\\$\\{|["'\`])`).test(text))), String),
  }
}

const source = readFileSync(0, 'utf8')
if (consumer) {
  // Only the runner's authenticated corpus supplies executable policy. The
  // product supplies its installed TypeScript as for the other modes above.
  const script = join(process.env.GOVERNANCE_CORPUS_ROOT, 'scripts/lint-ds-internal-imports.mjs')
  const { findConsumerUiIssues, findLayerMotionIssues, findPlainMistakes } = await import(pathToFileURL(script).href)
  if (mode === 'consumer-layer-motion') {
    // 時長只認已安裝的 DS 出貨的值,不抄一份:值改了,判準跟著改。
    const css = readFileSync(join(process.env.R3_DS_SRC, 'tokens/motion/motion.css'), 'utf8')
    const durations = [...css.matchAll(/^\s*--motion-duration-[\w-]+:\s*(\d+)ms/gm)].map(m => Number(m[1]))
    if (!durations.length) throw new Error('DS 動畫時長讀不到')
    const owner = elementOwner(extra[0], source, process.env.R3_DS_SRC, loadProjectParser)
    const issues = findLayerMotionIssues(extra[0], source, loadProjectParser, { durations, owner })
    await new Promise(resolve => process.stdout.write(issues.map(i => [i.kind, i.line, i.kind === 'ds-inside' ? [owner.describe(i.detail), i.weak && `寫的「${i.weak.replace(/[\t\\]/g, ' ').slice(0, 30)}」看不出改什麼,不算理由`].filter(Boolean).join(';') || '-' : i.detail, i.text].join('\t') + '\n').join('') || 'clean', resolve))
    process.exit(0)
  }
  if (mode === 'consumer-separator') {
    const [hit] = findConsumerUiIssues(extra[0], source, loadProjectParser, { separatorsOnly: true })
    await new Promise(resolve => process.stdout.write(hit ? 'violation:' + hit.line : 'clean', resolve))
    process.exit(0)
  }
  if (mode === 'consumer-menu-shadow') {
    const shadowedMenuTags = []
    findConsumerUiIssues(extra[0], source, loadProjectParser, { includeAdvisories: false, shadowedMenuTags })
    if (shadowedMenuTags.length) {
      const masked = source.split('')
      for (const offset of shadowedMenuTags) masked[offset] = '_'
      await new Promise(resolve => process.stdout.write(masked.join(''), resolve))
    }
    process.exit(0)
  }
  const issues = [...findConsumerUiIssues(extra[0], source, loadProjectParser, { includeAdvisories: false }), ...findPlainMistakes(extra[0], source, loadProjectParser)]
  for (const issue of issues) {
    console.log(`[${issue.rule}] L${issue.line} ${issue.fix}`)
  }
  // Flush diagnostics before exiting without running a second analyzer.
  await new Promise(resolve => process.stdout.write('', resolve))
  process.exit(0)
}
const ts = loadProjectParser()

const hasLeadingLineEscape = (marker) => {
  let offset = source.charCodeAt(0) === 0xfeff ? 1 : 0
  while (offset < source.length) {
    while (offset < source.length && /\s/.test(source[offset])) offset += 1
    if (source.startsWith('//', offset)) {
      const end = source.indexOf('\n', offset)
      const lineEnd = end < 0 ? source.length : end
      const line = source.slice(offset, lineEnd)
      const match = line.match(new RegExp(`^//\\s*@${marker}:\\s*(\\S(?:.*\\S)?)\\s*$`))
      if (match) return true
      offset = lineEnd + (end < 0 ? 0 : 1)
      continue
    }
    if (source.startsWith('/*', offset)) {
      const end = source.indexOf('*/', offset + 2)
      if (end < 0) return false
      offset = end + 2
      continue
    }
    return false
  }
  return false
}

const sourceFile = ts.createSourceFile(
  'governance.tsx',
  source,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
)
if (sourceFile.parseDiagnostics.length) process.exit(3)

const openingOf = (node) => (
  ts.isJsxElement(node)
    ? node.openingElement
    : ts.isJsxSelfClosingElement(node) ? node : null
)

function analyzeHeaderWithTabsBorder() {
  if (hasLeadingLineEscape('header-tabs-slot-allow')) {
    process.stdout.write('ESCAPE')
    return
  }

  const nameText = (tag) => {
    const text = tag.getText(sourceFile)
    return text.includes('.') ? text.slice(text.lastIndexOf('.') + 1) : text
  }
  const isHeader = (opening) => {
    const name = nameText(opening.tagName)
    return name === 'Header' || /^[A-Z][A-Za-z]*Header$/.test(name)
  }
  const isTabs = (opening) => (
    ['Tabs', 'TabsList', 'TabsTrigger'].includes(nameText(opening.tagName))
  )
  // 只認這個 header 自己 opening 上的 tabsSlot(JsxAttribute → JsxAttributes → opening);
  // 別的元素上叫 tabsSlot 的屬性不是合法位置。
  const isOwnTabsSlot = (node, headerOpening) => (
    ts.isJsxAttribute(node)
    && node.name.getText(sourceFile) === 'tabsSlot'
    && node.parent?.parent === headerOpening
  )
  // 掃 header 底下(不進巢狀 header —— 它自己判)找 Tabs;skipSlot = true 時跳過 header 自己的 tabsSlot 值。
  const findTabs = (header, headerOpening, skipSlot) => {
    let found = false
    const visit = (node) => {
      if (found) return
      if (skipSlot && isOwnTabsSlot(node, headerOpening)) return
      const opening = openingOf(node)
      if (opening && isHeader(opening)) return
      if (opening && isTabs(opening)) { found = true; return }
      ts.forEachChild(node, visit)
    }
    ts.forEachChild(header, visit)
    return found
  }

  let applicable = 0
  let violations = 0
  const visit = (node) => {
    const opening = openingOf(node)
    if (opening && isHeader(opening) && findTabs(node, opening, false)) {
      applicable += 1
      if (findTabs(node, opening, true)) violations += 1
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  process.stdout.write(`${applicable}|${violations}`)
}

function analyzeAppShellPrimaryHeader() {
  if (hasLeadingLineEscape('app-shell-primary-header-allow')) {
    process.stdout.write('ESCAPE')
    return
  }

  const tagText = (tag) => tag.getText(sourceFile)
  const named = (tag, name) => {
    const text = tagText(tag)
    return text === name || text.endsWith(`.${name}`)
  }
  const effectiveAttribute = (opening, name) => {
    const properties = opening.attributes.properties
    for (let index = properties.length - 1; index >= 0; index -= 1) {
      const item = properties[index]
      if (ts.isJsxSpreadAttribute(item)) return { known: false, item: null }
      if (ts.isJsxAttribute(item) && item.name.getText(sourceFile) === name) {
        return { known: true, item }
      }
    }
    return { known: true, item: null }
  }
  const unwrap = (expression) => {
    let current = expression
    while (ts.isParenthesizedExpression(current)) current = current.expression
    return current
  }
  const staticString = (expression) => {
    const current = unwrap(expression)
    if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current)) {
      return { known: true, value: current.text }
    }
    if (
      ts.isBinaryExpression(current)
      && current.operatorToken.kind === ts.SyntaxKind.PlusToken
    ) {
      const left = staticString(current.left)
      const right = staticString(current.right)
      if (left.known && right.known) return { known: true, value: left.value + right.value }
    }
    return { known: false, value: '' }
  }
  const staticLayout = (opening) => {
    const resolved = effectiveAttribute(opening, 'layout')
    if (!resolved.known || !resolved.item || !resolved.item.initializer) {
      return { known: resolved.known, value: '' }
    }
    if (ts.isStringLiteral(resolved.item.initializer)) {
      return { known: true, value: resolved.item.initializer.text }
    }
    if (!ts.isJsxExpression(resolved.item.initializer) || !resolved.item.initializer.expression) {
      return { known: false, value: '' }
    }
    return staticString(resolved.item.initializer.expression)
  }
  const globalHeaderMissing = (opening) => {
    const resolved = effectiveAttribute(opening, 'globalHeader')
    if (!resolved.known) return false
    if (!resolved.item) return true
    if (!resolved.item.initializer) return false
    if (ts.isStringLiteral(resolved.item.initializer)) return false
    if (!ts.isJsxExpression(resolved.item.initializer) || !resolved.item.initializer.expression) {
      return true
    }
    const expression = unwrap(resolved.item.initializer.expression)
    if (
      expression.kind === ts.SyntaxKind.NullKeyword
      || expression.kind === ts.SyntaxKind.FalseKeyword
      || (ts.isIdentifier(expression) && expression.text === 'undefined')
    ) return true
    if (
      ts.isVoidExpression(expression)
      && ts.isNumericLiteral(unwrap(expression.expression))
      && unwrap(expression.expression).text === '0'
    ) return true
    return false
  }
  // 正向「這一份畫在 Menu 浮層裡」條件(2026-10-15 起;app-shell.spec.md 兩條「浮層精修」= 只補在浮層那一份,
  // sidebar.spec.md「同一份內容、畫兩份」):`useSidebarSurface() === 'overlay'`(或反過來寫),或檔內 const 識別字、
  // 初始值就是這個判斷式(或是 `useSidebarSurface()` 本身、再拿去比 'overlay')。只認內容、不認名字(M37)。
  // 不再豁免:2026-10-14 版的 `<x>.menu === 'overlay'`(讀整個 Menu 的 `useAppShell().display.menu`,兩份同時成立 →
  // 被蓋住的細列那一份也長出標頭,2026-10-15 r1b 複驗 F4)與「名叫 menuIsOverlay」(名字不保證內容);
  // 2026-10-14 前的 `isMobile`(768 斷點)隨斷點退場。
  const constInitializers = new Map()
  const indexConsts = (node) => {
    if (
      ts.isVariableDeclaration(node)
      && ts.isIdentifier(node.name)
      && node.initializer
      && (node.parent.flags & ts.NodeFlags.Const) !== 0
    ) {
      const name = node.name.text
      constInitializers.set(name, constInitializers.has(name) ? null : node.initializer)
    }
    ts.forEachChild(node, indexConsts)
  }
  indexConsts(sourceFile)
  const constValue = (node) => {
    const current = unwrap(node)
    return ts.isIdentifier(current) ? constInitializers.get(current.text) ?? null : null
  }
  const isOverlayLiteral = (node) => ts.isStringLiteral(unwrap(node)) && unwrap(node).text === 'overlay'
  const isSurfaceCall = (node) => {
    const current = unwrap(node)
    if (!ts.isCallExpression(current)) return false
    const callee = unwrap(current.expression)
    return (ts.isIdentifier(callee) && callee.text === 'useSidebarSurface')
      || (ts.isPropertyAccessExpression(callee) && callee.name.text === 'useSidebarSurface')
  }
  const isSurfaceValue = (node) => {
    if (isSurfaceCall(node)) return true
    const init = constValue(node)
    return Boolean(init && isSurfaceCall(init))
  }
  const isSurfaceOverlayComparison = (node) => {
    const current = unwrap(node)
    return ts.isBinaryExpression(current)
      && current.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken
      && ((isSurfaceValue(current.left) && isOverlayLiteral(current.right)) || (isOverlayLiteral(current.left) && isSurfaceValue(current.right)))
  }
  const positiveMenuOverlay = (expression) => {
    if (isSurfaceOverlayComparison(expression)) return true
    const init = constValue(expression)
    return Boolean(init && isSurfaceOverlayComparison(init))
  }
  const isWithin = (node, container) => (
    node.pos >= container.pos && node.end <= container.end
  )
  const isNestedAppShell = (node) => {
    const opening = openingOf(node)
    return Boolean(opening && named(opening.tagName, 'AppShell'))
  }
  const menuOverlayGuarded = (node, boundary) => {
    for (let current = node.parent; current && current !== boundary; current = current.parent) {
      if (
        ts.isBinaryExpression(current)
        && current.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
        && positiveMenuOverlay(current.left)
        && isWithin(node, current.right)
      ) return true
      if (
        ts.isConditionalExpression(current)
        && positiveMenuOverlay(current.condition)
        && isWithin(node, current.whenTrue)
      ) return true
    }
    return false
  }

  let v1 = 0
  let v2 = 0
  let v3 = 0
  const inspectAppShell = (appShell) => {
    const opening = openingOf(appShell)
    if (!opening || !named(opening.tagName, 'AppShell')) return
    const layout = staticLayout(opening)
    if (!layout.known || layout.value !== 'primary-header') return
    if (globalHeaderMissing(opening)) v1 += 1
    const visitDescendant = (node) => {
      if (node !== appShell) {
        if (isNestedAppShell(node)) return
        const childOpening = openingOf(node)
        if (
          childOpening
          && named(childOpening.tagName, 'SidebarHeader')
          && !menuOverlayGuarded(node, appShell)
        ) v2 += 1
        if (childOpening && named(childOpening.tagName, 'SidebarFooter')) v3 += 1
      }
      ts.forEachChild(node, visitDescendant)
    }
    ts.forEachChild(appShell, visitDescendant)
  }
  const visit = (node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) inspectAppShell(node)
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  process.stdout.write(`${v1}|${v2}|${v3}`)
}

function analyzeChromeHeaderHandcraft() {
  if (hasLeadingLineEscape('chrome-header-handcraft-allow')) {
    process.stdout.write('ESCAPE')
    return
  }

  const variables = new Map()
  const indexVariables = (node) => {
    if (
      ts.isVariableDeclaration(node)
      && ts.isIdentifier(node.name)
      && node.initializer
      && (node.parent.flags & ts.NodeFlags.Const) !== 0
    ) {
      const name = node.name.text
      variables.set(name, variables.has(name) ? null : node.initializer)
    }
    ts.forEachChild(node, indexVariables)
  }
  indexVariables(sourceFile)

  const unwrap = (expression) => {
    let current = expression
    while (
      ts.isParenthesizedExpression(current)
      || ts.isAsExpression(current)
      || ts.isTypeAssertionExpression(current)
      || ts.isNonNullExpression(current)
      || ts.isSatisfiesExpression(current)
    ) current = current.expression
    return current
  }
  const fragments = (expression, seen = new Set()) => {
    const current = unwrap(expression)
    if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current)) {
      return [current.text]
    }
    if (ts.isTemplateExpression(current)) {
      return [
        current.head.text,
        ...current.templateSpans.flatMap((span) => [
          ...fragments(span.expression, new Set(seen)),
          span.literal.text,
        ]),
      ]
    }
    if (
      ts.isIdentifier(current)
      && variables.has(current.text)
      && variables.get(current.text)
      && !seen.has(current.text)
    ) {
      const nextSeen = new Set(seen)
      nextSeen.add(current.text)
      return fragments(variables.get(current.text), nextSeen)
    }
    if (ts.isBinaryExpression(current)) {
      if (current.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
        return fragments(current.right, new Set(seen))
      }
      if (current.operatorToken.kind === ts.SyntaxKind.PlusToken) {
        return [
          ...fragments(current.left, new Set(seen)),
          ...fragments(current.right, new Set(seen)),
        ]
      }
      return []
    }
    if (ts.isConditionalExpression(current)) {
      return [
        ...fragments(current.whenTrue, new Set(seen)),
        ...fragments(current.whenFalse, new Set(seen)),
      ]
    }
    if (ts.isCallExpression(current)) {
      const calleeFragments = (
        ts.isIdentifier(current.expression)
        && variables.has(current.expression.text)
        && variables.get(current.expression.text)
        && !seen.has(current.expression.text)
      )
        ? (() => {
            const nextSeen = new Set(seen)
            nextSeen.add(current.expression.text)
            return fragments(variables.get(current.expression.text), nextSeen)
          })()
        : []
      return [
        ...calleeFragments,
        ...current.arguments.flatMap((argument) => fragments(argument, new Set(seen))),
      ]
    }
    if (ts.isArrayLiteralExpression(current)) {
      return current.elements.flatMap((element) => fragments(element, new Set(seen)))
    }
    if (ts.isObjectLiteralExpression(current)) {
      return current.properties.flatMap((property) => {
        if (ts.isPropertyAssignment(property)) {
          const name = property.name
          const nameFragments = (
            ts.isStringLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name)
          )
            ? [name.text]
            : ts.isIdentifier(name) ? [name.text] : []
          return [
            ...nameFragments,
            ...fragments(property.initializer, new Set(seen)),
          ]
        }
        return []
      })
    }
    return []
  }
  const effectiveClassName = (opening) => {
    const properties = opening.attributes.properties
    for (let index = properties.length - 1; index >= 0; index -= 1) {
      const item = properties[index]
      if (ts.isJsxSpreadAttribute(item)) return null
      if (ts.isJsxAttribute(item) && item.name.getText(sourceFile) === 'className') return item
    }
    return null
  }
  const tokensFor = (attribute) => {
    if (!attribute || !attribute.initializer) return new Set()
    let values = []
    if (ts.isStringLiteral(attribute.initializer)) values = [attribute.initializer.text]
    else if (ts.isJsxExpression(attribute.initializer) && attribute.initializer.expression) {
      values = fragments(attribute.initializer.expression)
    }
    return new Set(values.flatMap((value) => value.split(/\s+/)).filter(Boolean))
  }
  const signature = [
    'h-[var(--chrome-header-height)]',
    'border-b',
    'border-divider',
  ]
  let hit = false
  const visit = (node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      const tokens = tokensFor(effectiveClassName(opening))
      if (signature.every((token) => tokens.has(token))) hit = true
    }
    if (!hit) ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  process.stdout.write(hit ? 'HIT' : 'CLEAN')
}

// 頁面內有框區塊的標頭 —— 手刻浮層標頭四支閘的共用判法(check_story_invariants.sh 規則 R9、
// scripts/fork-hook-overrides/check_story_invariants.sh 規則 R9、check_consumer_code_quality.sh 浮層段、
// lib/_overlay_handcraft.sh 規則 1)。
// SSOT:patterns/header-canonical/header-canonical.spec.md「何時不用」—— 頁面內不可關閉的有框區塊,標題由消費者用
// typography + token + item anatomy 自組,DS 不提供區塊標頭元件(user 2026-11-26 第六輪 E6)。這種標頭可能也寫成
// px-loose + border-divider,跟手刻浮層標頭同一組 class;四支閘只看 class,會把它當浮層擋下。
// 本模式只把「正向認得出是頁面區塊標頭」的那個 className 字串裡的 border-divider 換成同長度的 page-block-hdr,
// 其餘原文照印;閘拿遮過的內容跑自己原本的 regex。條件全成立才遮:
//   (a) 這個元素是 <div>,className 是純字串,含 px-[var(--layout-space-loose)] + border-divider + border-b 或 border-t;
//   (b) 它直接寫在父元素底下(中間沒有 `{…}`、條件式或 callback),而且是父元素的第一個子元素(標頭在區塊最上方);
//   (c) 父元素是原生元素、className 是純字串、含 rounded-md(radius.spec.md「不浮起來的容器(頁面上的卡片…)」)
//       且含 border 或 shadow-[var(--elevation-100)](elevation.spec.md「頁面內容層」);
//   (d) 父元素與往上所有祖先都不是浮層:元件名不含下方 OVERLAY_NAME 任一字;原生元素的 className(含條件式裡的字串)
//       不含浮層記號(rounded-lg / bg-surface-raised / elevation-200 系 / fixed / absolute;radius.spec.md
//       「rounded-lg 浮層外殼」、elevation.spec.md「層級」的 `--elevation-200` 浮層)。
//   (e) 區塊寫在具名的元件 / 變數 / 函式裡(例 `const BillingBlock = () => <div …>`)時,同一檔裡任何一處引用這個名字
//       (`<BillingBlock />`、`{block}`、`renderBlock()`)落在浮層底下(祖先照 (d) 判;或引用處本身又在另一個被浮層引用的
//       名字裡,一路往上推到不再增加)→ 不遮 = 照擋。外層每一層具名宣告都要查,任一層被浮層引用就算。
// 另有兩種也不是標頭,(a) 成立、再符合下面任一種就遮(2026-12-22 考題實測:產品頁這兩種被當成浮層標頭擋下,AI 只好把底線拆成分隔線):
//   (f) 重複的列:元素是 `.map` / `.flatMap` / `Array.from` 的 callback 回傳的那一個(同 spec「何時不用」:列表 row 不是 header)。
//   (g) 頁首下面的直排內容區(搜尋框疊篩選列、會跟著捲動的摘要):元素有 flex-col,而且同一層前面已經有 `<ChromeHeader>`
//       (中間只穿過 Fragment、`{…}`、條件式與 `<ScrollArea>`),也不在浮層裡(照 (d)(e))。單列的工具列不算:同 spec 要它用 ChromeHeader。
// 認不出(className 不是純字串、父元素是元件)一律不遮 = 照擋;解析失敗 exit 3,呼叫端改用原文 = 照擋。
// 已知限制:只看得到同一檔。區塊元件 export 出去、在別的檔放進浮層,這支判法看不到,會被放行。
function maskPageBlockHeaders() {
  const OVERLAY_NAME = /(Dialog|Sheet|Drawer|Popover|HoverCard|Menu|Tooltip|Coachmark|Toast|Surface|Overlay|Portal)/
  const FLOATING = (token) => (
    token === 'rounded-lg'
    || token === 'bg-surface-raised'
    || token === 'fixed'
    || token === 'absolute'
    || token.startsWith('shadow-[var(--elevation-200')
  )
  const classAttribute = (opening) => {
    let found = null
    for (const item of opening.attributes.properties) {
      if (ts.isJsxSpreadAttribute(item)) return { known: false, attribute: null }
      if (ts.isJsxAttribute(item) && item.name.getText(sourceFile) === 'className') found = item
    }
    return { known: true, attribute: found }
  }
  const plainClass = (opening) => {
    const { known, attribute } = classAttribute(opening)
    if (!known || !attribute || !attribute.initializer) return null
    const init = attribute.initializer
    if (ts.isStringLiteral(init)) return { literal: init, tokens: new Set(init.text.split(/\s+/).filter(Boolean)) }
    if (
      ts.isJsxExpression(init)
      && init.expression
      && (ts.isStringLiteral(init.expression) || ts.isNoSubstitutionTemplateLiteral(init.expression))
    ) {
      return { literal: init.expression, tokens: new Set(init.expression.text.split(/\s+/).filter(Boolean)) }
    }
    return null
  }
  // 祖先的浮層記號:className 底下所有字串都算(條件式裡的 'fixed' 也算 —— 寧可多擋)
  const anyClassTokens = (opening) => {
    const { attribute } = classAttribute(opening)
    const tokens = new Set()
    if (!attribute || !attribute.initializer) return tokens
    const collect = (node) => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        for (const token of node.text.split(/\s+/)) if (token) tokens.add(token)
      } else if (ts.isTemplateExpression(node)) {
        for (const token of node.head.text.split(/\s+/)) if (token) tokens.add(token)
        for (const span of node.templateSpans) {
          for (const token of span.literal.text.split(/\s+/)) if (token) tokens.add(token)
        }
      }
      ts.forEachChild(node, collect)
    }
    collect(attribute.initializer)
    return tokens
  }
  const isIntrinsic = (opening) => /^[a-z][a-z0-9]*$/.test(opening.tagName.getText(sourceFile))
  const isOverlayAncestor = (opening) => {
    if (!isIntrinsic(opening)) return OVERLAY_NAME.test(opening.tagName.getText(sourceFile))
    for (const token of anyClassTokens(opening)) if (FLOATING(token)) return true
    return false
  }
  const firstElementChild = (element) => element.children.find((child) => (
    !(ts.isJsxText(child) && child.containsOnlyTriviaWhiteSpaces)
  ))
  // 往上第一個浮層祖先(skip = 引用處自己那個 JSX 元素,不拿自己的名字判)
  const hasOverlayAncestor = (start, skip = null) => {
    for (let up = start; up; up = up.parent) {
      if (up === skip) continue
      if (ts.isJsxElement(up) && isOverlayAncestor(up.openingElement)) return true
      if (ts.isJsxSelfClosingElement(up) && isOverlayAncestor(up)) return true
    }
    return false
  }
  // 往上每一層具名宣告的名字(函式宣告、const / let 變數 —— 含 memo(…) / forwardRef(…) 包起來的)
  const enclosingNames = (node) => {
    const names = []
    for (let up = node.parent; up; up = up.parent) {
      if ((ts.isFunctionDeclaration(up) || ts.isClassDeclaration(up)) && up.name) names.push(up.name.text)
      else if (ts.isVariableDeclaration(up) && ts.isIdentifier(up.name)) names.push(up.name.text)
    }
    return names
  }
  // (e):同檔內被浮層引用的名字,推到固定點
  const usages = []
  const collectUsages = (node) => {
    if (ts.isIdentifier(node)) {
      const holder = node.parent
      const isDeclarationName = holder && holder.name === node && (
        ts.isVariableDeclaration(holder) || ts.isFunctionDeclaration(holder) || ts.isClassDeclaration(holder)
        || ts.isParameter(holder) || ts.isBindingElement(holder)
      )
      if (!isDeclarationName) {
        const ownElement = (ts.isJsxOpeningElement(holder) || ts.isJsxClosingElement(holder))
          ? holder.parent
          : ts.isJsxSelfClosingElement(holder) ? holder : null
        usages.push({ name: node.text, direct: hasOverlayAncestor(holder, ownElement), within: enclosingNames(node) })
      }
    }
    ts.forEachChild(node, collectUsages)
  }
  collectUsages(sourceFile)
  const usedInOverlay = new Set()
  for (let grew = true; grew;) {
    grew = false
    for (const usage of usages) {
      if (usedInOverlay.has(usage.name)) continue
      if (usage.direct || usage.within.some((name) => usedInOverlay.has(name))) {
        usedInOverlay.add(usage.name)
        grew = true
      }
    }
  }

  // 往上穿過不產生外框的節點(括號、條件式、`&&`、`{…}`、Fragment)
  const transparent = (node) => ts.isParenthesizedExpression(node) || ts.isConditionalExpression(node) || ts.isJsxExpression(node)
    || ts.isJsxFragment(node) || (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken)
  // (f):往上只穿過透明節點與 return,就到重複用的 callback
  const isRepeatedRow = (node) => {
    let up = node.parent
    while (up && (transparent(up) || ts.isReturnStatement(up) || ts.isBlock(up))) up = up.parent
    if (!up || !(ts.isArrowFunction(up) || ts.isFunctionExpression(up)) || !ts.isCallExpression(up.parent)) return false
    const called = up.parent.expression
    return ts.isPropertyAccessExpression(called) && (called.name.text === 'map' || called.name.text === 'flatMap'
      || (called.name.text === 'from' && called.expression.getText(sourceFile) === 'Array'))
  }
  // (g):同一層前面有沒有 <ChromeHeader>
  const followsChromeHeader = (node) => {
    for (let at = node; at.parent; at = at.parent) {
      const up = at.parent
      if (ts.isJsxElement(up) || ts.isJsxFragment(up)) {
        const before = up.children.slice(0, up.children.indexOf(at))
        if (before.some((child) => (ts.isJsxElement(child) ? child.openingElement : ts.isJsxSelfClosingElement(child) ? child : null)?.tagName.getText(sourceFile) === 'ChromeHeader')) return true
      }
      if (!transparent(up) && !(ts.isJsxElement(up) && up.openingElement.tagName.getText(sourceFile) === 'ScrollArea')) return false
    }
    return false
  }

  const masks = []
  const visit = (node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      const own = opening.tagName.getText(sourceFile) === 'div' ? plainClass(opening) : null
      const signature = own
        && own.tokens.has('px-[var(--layout-space-loose)]')
        && own.tokens.has('border-divider')
        && (own.tokens.has('border-b') || own.tokens.has('border-t'))
      const parent = node.parent
      const notHeader = signature && (isRepeatedRow(node) || (own.tokens.has('flex-col') && followsChromeHeader(node)
        && !hasOverlayAncestor(node.parent) && !enclosingNames(node).some((name) => usedInOverlay.has(name))))
      if (notHeader) masks.push(own.literal)
      else if (signature && ts.isJsxElement(parent) && firstElementChild(parent) === node) {
        const block = plainClass(parent.openingElement)
        const pageBlock = isIntrinsic(parent.openingElement)
          && block
          && block.tokens.has('rounded-md')
          && (block.tokens.has('border') || block.tokens.has('shadow-[var(--elevation-100)]'))
        const floating = hasOverlayAncestor(parent)
          || enclosingNames(parent).some((name) => usedInOverlay.has(name))
        if (pageBlock && !floating) masks.push(own.literal)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)

  let output = source
  for (const literal of masks.sort((a, b) => b.getStart(sourceFile) - a.getStart(sourceFile))) {
    const start = literal.getStart(sourceFile)
    const end = literal.getEnd()
    const masked = output.slice(start, end).replace(/(^|[\s"'`])border-divider(?=[\s"'`]|$)/g, '$1page-block-hdr')
    output = output.slice(0, start) + masked + output.slice(end)
  }
  process.stdout.write(output)
}

// FileItem 清單的外層(list wrapper)—— `check_item_list_gap.sh` 的量法。
// SSOT:components/FileItem/file-item.spec.md「List wrapper canonical」(gap 表)+「List wrapper 本身不加視覺」;
// 規則的原理在 patterns/element-anatomy/item-anatomy.spec.md「連續 item 貼邊合法性」(原 meta-patterns M16)。
// 外層 = FileItem 往上第一個 JSX 元素;中間只穿過 `{…}`、括號、條件式、`&&`、Fragment 與 `.map` / `.flatMap` 的 callback
// (穿過 callback = 這一筆會重複出現)。FileItem 寫在別的函式裡(例:renderRow 再被呼叫)→ 認不出外層,不判。
// 每個外層各自判,一行一筆:I = 認出的外層、E = 該外層有豁免標記、V = 違規(hook 只看 V);外層開頭那一行或緊接上一行有
// `@item-list-gap-allow: <理由>` → 只放行這一個外層;檔頭 leading line comment 同一標記 → 整檔放行。
function analyzeItemListGap() {
  if (hasLeadingLineEscape('item-list-gap-allow')) {
    process.stdout.write('ESCAPE')
    return
  }

  const lines = source.split('\n')
  const lineOf = (node) => sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line
  const tagName = (opening) => {
    const text = opening.tagName.getText(sourceFile)
    return text.includes('.') ? text.slice(text.lastIndexOf('.') + 1) : text
  }
  const isFileItem = (opening) => tagName(opening) === 'FileItem'
  const isFragmentTag = (opening) => tagName(opening) === 'Fragment'
  const unwrap = (expression) => {
    let current = expression
    while (
      ts.isParenthesizedExpression(current)
      || ts.isAsExpression(current)
      || ts.isNonNullExpression(current)
      || ts.isSatisfiesExpression(current)
    ) current = current.expression
    return current
  }

  // 一個 JSX 元素底下「直接」排列的 FileItem(穿過透明的運算式節點,不進其他 JSX 元素)。
  const collect = (node, repeated, out) => {
    if (!node) return
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = openingOf(node)
      if (isFileItem(opening)) { out.push({ opening, repeated }); return }
      if (ts.isJsxElement(node) && isFragmentTag(opening)) {
        for (const child of node.children) collect(child, repeated, out)
      }
      return
    }
    if (ts.isJsxFragment(node)) {
      for (const child of node.children) collect(child, repeated, out)
      return
    }
    if (ts.isJsxExpression(node)) { collect(node.expression, repeated, out); return }
    const current = unwrap(node)
    if (current !== node) { collect(current, repeated, out); return }
    if (ts.isConditionalExpression(node)) {
      collect(node.whenTrue, repeated, out)
      collect(node.whenFalse, repeated, out)
      return
    }
    if (ts.isBinaryExpression(node)) {
      const kind = node.operatorToken.kind
      if (kind === ts.SyntaxKind.AmpersandAmpersandToken) collect(node.right, repeated, out)
      else if (kind === ts.SyntaxKind.BarBarToken || kind === ts.SyntaxKind.QuestionQuestionToken) {
        collect(node.left, repeated, out)
        collect(node.right, repeated, out)
      }
      return
    }
    if (ts.isArrayLiteralExpression(node)) {
      for (const element of node.elements) collect(element, repeated, out)
      return
    }
    if (
      ts.isCallExpression(node)
      && ts.isPropertyAccessExpression(node.expression)
      && ['map', 'flatMap'].includes(node.expression.name.text)
    ) {
      const callback = node.arguments[0] && unwrap(node.arguments[0])
      if (callback && (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) {
        if (ts.isBlock(callback.body)) {
          const visitReturns = (statement) => {
            if (ts.isReturnStatement(statement)) { collect(statement.expression, true, out); return }
            if (ts.isFunctionLike(statement)) return
            ts.forEachChild(statement, visitReturns)
          }
          ts.forEachChild(callback.body, visitReturns)
        } else {
          collect(callback.body, true, out)
        }
      }
    }
  }

  const constInitializers = new Map()
  const indexConsts = (node) => {
    if (
      ts.isVariableDeclaration(node)
      && ts.isIdentifier(node.name)
      && node.initializer
      && (node.parent.flags & ts.NodeFlags.Const) !== 0
    ) {
      const name = node.name.text
      constInitializers.set(name, constInitializers.has(name) ? null : node.initializer)
    }
    ts.forEachChild(node, indexConsts)
  }
  indexConsts(sourceFile)

  // className 能靜態讀出的字串片段(字串、template、cn(…) 引數、條件式兩邊、`&&` 右邊、檔內 const)。
  // 讀不出的部分 = 不知道;不知道就不判 gap(不猜)。
  const fragments = (expression, seen) => {
    const current = unwrap(expression)
    if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current)) {
      return { known: true, values: [current.text] }
    }
    if (ts.isTemplateExpression(current)) {
      const parts = [current.head.text]
      let known = true
      for (const span of current.templateSpans) {
        const inner = fragments(span.expression, seen)
        known = known && inner.known
        parts.push(...inner.values, span.literal.text)
      }
      return { known, values: parts }
    }
    if (ts.isIdentifier(current)) {
      const init = constInitializers.get(current.text)
      if (init && !seen.has(current.text)) {
        const nextSeen = new Set(seen)
        nextSeen.add(current.text)
        return fragments(init, nextSeen)
      }
      return { known: false, values: [] }
    }
    if (ts.isConditionalExpression(current)) {
      const a = fragments(current.whenTrue, seen)
      const b = fragments(current.whenFalse, seen)
      return { known: a.known && b.known, values: [...a.values, ...b.values] }
    }
    if (ts.isBinaryExpression(current)) {
      const kind = current.operatorToken.kind
      if (kind === ts.SyntaxKind.AmpersandAmpersandToken) return fragments(current.right, seen)
      if (kind === ts.SyntaxKind.PlusToken || kind === ts.SyntaxKind.BarBarToken || kind === ts.SyntaxKind.QuestionQuestionToken) {
        const a = fragments(current.left, seen)
        const b = fragments(current.right, seen)
        return { known: a.known && b.known, values: [...a.values, ...b.values] }
      }
      return { known: false, values: [] }
    }
    if (ts.isCallExpression(current)) {
      let known = true
      const values = []
      for (const argument of current.arguments) {
        const inner = fragments(argument, seen)
        known = known && inner.known
        values.push(...inner.values)
      }
      return { known, values }
    }
    if (ts.isArrayLiteralExpression(current)) {
      let known = true
      const values = []
      for (const element of current.elements) {
        const inner = fragments(element, seen)
        known = known && inner.known
        values.push(...inner.values)
      }
      return { known, values }
    }
    if (
      current.kind === ts.SyntaxKind.FalseKeyword
      || current.kind === ts.SyntaxKind.NullKeyword
      || (ts.isIdentifier(current) && current.text === 'undefined')
    ) return { known: true, values: [] }
    return { known: false, values: [] }
  }

  // 最後一個同名屬性生效;它之後(或沒有它時)有 spread → 不知道。
  const effectiveAttribute = (opening, name) => {
    const properties = opening.attributes.properties
    for (let index = properties.length - 1; index >= 0; index -= 1) {
      const item = properties[index]
      if (ts.isJsxSpreadAttribute(item)) return { known: false, item: null }
      if (ts.isJsxAttribute(item) && item.name.getText(sourceFile) === name) return { known: true, item }
    }
    return { known: true, item: null }
  }
  const attributeFragments = (opening, name) => {
    const resolved = effectiveAttribute(opening, name)
    if (!resolved.known) return { known: false, values: [] }
    if (!resolved.item) return { known: true, values: [], absent: true }
    const init = resolved.item.initializer
    if (!init) return { known: false, values: [] }
    if (ts.isStringLiteral(init)) return { known: true, values: [init.text] }
    if (ts.isJsxExpression(init) && init.expression) return fragments(init.expression, new Set())
    return { known: false, values: [] }
  }
  // FileItem 的 mode / surface:沒寫 = 預設(file-item.tsx:mode='compact'、surface='form');
  // 讀不出(變數、spread 蓋過)= null。
  const literalProp = (opening, name, fallback) => {
    const resolved = effectiveAttribute(opening, name)
    if (resolved.known && !resolved.item) {
      // 沒有這個屬性:前面有 spread 也可能帶進來 → 不知道
      const hasSpread = opening.attributes.properties.some((item) => ts.isJsxSpreadAttribute(item))
      return hasSpread ? null : fallback
    }
    const read = attributeFragments(opening, name)
    if (!read.known || read.values.length !== 1) return null
    return read.values[0]
  }

  const baseOf = (token) => {
    const bracket = token.indexOf('[')
    const head = bracket < 0 ? token : token.slice(0, bracket)
    const colon = head.lastIndexOf(':')
    const base = colon < 0 ? token : token.slice(colon + 1)
    return base.replace(/^!/, '').replace(/!$/, '')
  }
  const isFrame = (base) => (
    base === 'border'
    || /^border-(?:[xytblrse](?:-\d+)?|[1-9]\d*)$/.test(base)
    || (/^rounded(?:-|$)/.test(base) && base !== 'rounded-none')
    || base === 'overflow-hidden'
  )
  // 垂直間距(px);gap-x 是橫向,不算。讀不出值的(var(…))記 'var'。
  const gapValue = (base) => {
    let match = base.match(/^(?:gap|gap-y|space-y)-(\d+(?:\.\d+)?)$/)
    if (match) return Number(match[1]) * 4
    if (/^(?:gap|gap-y|space-y)-px$/.test(base)) return 1
    match = base.match(/^(?:gap|gap-y|space-y)-\[(\d+(?:\.\d+)?)(px|rem)\]$/)
    if (match) return match[2] === 'rem' ? Number(match[1]) * 16 : Number(match[1])
    if (/^(?:gap|gap-y|space-y)-\[/.test(base)) return 'var'
    return null
  }
  // 冒號後要有理由:拿掉註解收尾(`*/`、`*/}`)後還有字才算
  const hasReason = (text) => {
    const match = (text || '').match(/@item-list-gap-allow:(.*)$/)
    return Boolean(match && match[1].replace(/\*\/\s*\}?\s*$/, '').trim())
  }
  const escapedAt = (lineIndex) => {
    if (hasReason(lines[lineIndex])) return true
    const previous = (lines[lineIndex - 1] || '').trim()
    return /^(?:\/\/|\{\s*\/\*|\/\*)/.test(previous) && hasReason(previous)
  }
  const PX_TO_CLASS = { 4: 'gap-1', 8: 'gap-2' }

  const results = []
  const visit = (node) => {
    if (ts.isJsxElement(node)) {
      const opening = node.openingElement
      if (!isFileItem(opening) && !isFragmentTag(opening)) {
        const items = []
        for (const child of node.children) collect(child, false, items)
        const weight = items.reduce((sum, item) => sum + (item.repeated ? 2 : 1), 0)
        if (weight >= 2) inspect(node, opening, items)
      }
    }
    ts.forEachChild(node, visit)
  }

  const inspect = (node, opening, items) => {
    const lineIndex = lineOf(opening)
    if (escapedAt(lineIndex)) {
      results.push(`E\t${lineIndex + 1}\t${tagName(opening)}`)
      return
    }
    // 每個認出來的外層都記一行 I(量具真的有在量的證據;hook 只看 V)
    results.push(`I\t${lineIndex + 1}\t${tagName(opening)}`)
    const className = attributeFragments(opening, 'className')
    const isDomTag = /^[a-z]/.test(opening.tagName.getText(sourceFile))
    // 元件當外層又沒給 className:版面由元件自己決定,這裡讀不到 → 不判
    if (!className.known || (className.absent && !isDomTag)) return
    const tokens = className.values.flatMap((value) => value.split(/\s+/)).filter(Boolean)
    const bases = tokens.map(baseOf)
    const key = (kind) => `${kind}|${opening.getText(sourceFile).replace(/\s+/g, ' ')}`
    const where = `${lineIndex + 1}\t${tagName(opening)}`

    const frame = [...new Set(bases.filter(isFrame))]
    if (frame.length) {
      results.push(`V\t${where}\tframe\t${frame.join(' ')}\t${key('frame')}`)
    }

    const surfaces = items.map((item) => literalProp(item.opening, 'surface', 'form'))
    const modes = items.map((item) => literalProp(item.opening, 'mode', 'compact'))
    if (surfaces.some((value) => value !== 'form' && value !== 'upload-manager')) return
    const values = bases.map(gapValue).filter((value) => value !== null)
    if (surfaces.every((value) => value === 'upload-manager')) {
      const positive = values.filter((value) => value === 'var' || value > 0)
      if (positive.length) {
        results.push(`V\t${where}\tgap\tupload-manager 列間要 gap-0(有 ${positive.join('/')}px)\t${key('gap-um')}`)
      }
      return
    }
    if (!surfaces.every((value) => value === 'form')) return
    // 混合 → 取最保守(item-anatomy.spec.md 公式 3);讀不出 mode 的 → rich 8 或 compact 4 都接受
    const knownModes = modes.filter((value) => value === 'rich' || value === 'compact')
    const unknownMode = modes.some((value) => value !== 'rich' && value !== 'compact')
    let required
    if (knownModes.includes('rich')) required = [8]
    else if (unknownMode) required = [4, 8]
    else required = [4]
    if (!values.some((value) => required.includes(value))) {
      const want = required.map((px) => `${PX_TO_CLASS[px]}(${px}px)`).join(' 或 ')
      const have = values.length ? values.map((value) => `${value}px`).join('/') : '沒有 gap'
      results.push(`V\t${where}\tgap\t要 ${want},現在 ${have}\t${key('gap-form')}`)
    }
  }

  visit(sourceFile)
  process.stdout.write(results.length ? `${results.join('\n')}\n` : '')
}

if (mode === 'header-with-tabs-border') analyzeHeaderWithTabsBorder()
else if (mode === 'app-shell-primary-header') analyzeAppShellPrimaryHeader()
else if (mode === 'item-list-gap') analyzeItemListGap()
else if (mode === 'page-block-header-mask') maskPageBlockHeaders()
else analyzeChromeHeaderHandcraft()
