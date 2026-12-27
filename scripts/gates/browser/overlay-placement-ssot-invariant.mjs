#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「新寫死一處沒登記 → 靜態閘紅」
 * @gate-contract
 *   保證: 錨定浮層的擺放(side / align / sideOffset / alignOffset / collisionPadding)只有一份(`packages/design-system/src/tokens/elevation/elevation.spec.md`「擺放」;
 *         常數與算式住 `tokens/elevation/overlay-geometry.ts`,量測與掛法住 `lib/overlay-placement.ts` `useOverlayPlacement`;BL-352):
 *     P1 DS 裡每一個 Radix 錨定浮層內容元素(`<X.Content>` / `<X.SubContent>`,X 從 @radix-ui/react-popover | dropdown-menu | hover-card | tooltip |
 *        context-menu | select | menubar | navigation-menu | menu | popper 匯入)交給 Radix 的 side / align / sideOffset / collisionPadding(與 alignOffset)
 *        只准從 overlay-geometry 來:匯入的常數 / 函式、`useOverlayPlacement` 的結果,或「預設值是前兩者」的參數 —— 字面值(例:HoverCard 修前的
 *        `collisionPadding = 12`、DropdownMenu 修前的 `align = 'start'`)、沒有預設值的參數(= Radix 預設)都紅;`.Content` 一定要寫出 side / align /
 *        sideOffset / collisionPadding,`.SubContent` 一定要寫出 sideOffset / collisionPadding(修前子選單沒寫 collisionPadding = Radix 預設 0)。
 *        alignOffset 例外:不寫、或寫 0(= 不位移,等同 Radix 預設)都可以。
 *     P2 實作只一份:(a) 每個內容元素的 sideOffset 要讀到 `useOverlayPlacement` 的結果(改擺真的接上;展開它的 `contentProps` 也算,P1 改追交進去的參數),而且檔裡 `useOverlayPlacement(` 呼叫數 = 內容元素數;
 *        (b) 擺放算式 sideFallbackPlacement / verticalSide / fieldMenuAlign / anchorAlign / lockedSideOffsets 只准在 `lib/overlay-placement.ts` 呼叫(定義住 overlay-geometry.ts);
 *        (c) 匯入 Radix 錨定浮層套件的 DS 檔只准是本檔 POLICY 列的那幾個,內容元素數照 POLICY(新的錨定浮層要先進本表);
 *        (d) 欄位類選單(SelectMenu / DatePicker / TimePicker)的每一個 `<PopoverContent>` 都包在 `<FieldMenuAlignScope>` 裡(擺放第 2 條「由 DS 判的」)。
 *     P3 DS 元件(範例 `*.stories.tsx`、`stories-helpers/`、測試除外)裡每個錨定浮層的使用處(PopoverContent / DropdownMenuContent / DropdownMenuSubContent /
 *        HoverCardContent / TooltipContent / SelectMenu / Coachmark / ContextMenuContent):sideOffset / alignOffset / collisionPadding 出現數字字面值或
 *        看不出來源的式子 → 紅;side / align 的字面值(JSX 屬性、條件式的分支、流進來的參數預設值、從常數物件表取的值)逐一對到 elevation.spec.md「擺放」
 *        第 4 條「寫死的值」表(標記 overlay-placement-literals)—— 表裡沒登記的紅(指名 檔:行),表裡登記了但程式裡沒有(或次數不符)的也紅(過期)。
 *        表是唯一一份:本閘只讀表,不另存清單。
 *   紅: 指名 檔:行 與哪一條,exit 1。
 *   綠: 四條 0 筆。純靜態(TypeScript 語法樹;不做型別推論),同一份 worktree 恆等,沒有取樣、不量時間。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 規格表的標記不在 / 表是空的 / 表格列寫法讀不出來、overlay-geometry.ts 少了 OVERLAY_PREFERRED_PLACEMENT /
 *       OVERLAY_COLLISION_PADDING / OVERLAY_SIDE_OFFSET 匯出、POLICY 列的檔案不存在、掃到 0 檔、一個 Radix 內容元素都沒找到 —— 沒量到不讀成綠。
 *   註: 2026-12-08 新寫(BL-352)。執行期那一半(各浮層家族小視窗左右都放不下時整塊留在視窗內、欄位類選單在容器右側時右緣 = 欄位右緣)在
 *       scripts/gates/browser/overlay-placement-invariant.mjs。高度上限的靜態閘是 scripts/gates/browser/overlay-height-ssot-invariant.mjs(同一個 overlay-geometry.ts 的另一段)。
 *       `--selftest` 用合成原始碼與真實檔案的破法證明每條各自會紅、合規寫法不誤報。
 *
 * 跑法: node scripts/gates/browser/overlay-placement-ssot-invariant.mjs [--selftest]
 *       node scripts/gates/browser/overlay-placement-ssot-invariant.mjs --list   印出程式裡每一處寫死的 side / align(填表用,不判定)
 */
import ts from 'typescript'
import { existsSync, globSync, readFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../../..')
const DS = 'packages/design-system/src'
export const GEOMETRY_FILE = `${DS}/tokens/elevation/overlay-geometry.ts`
export const SPEC_FILE = `${DS}/tokens/elevation/elevation.spec.md`
export const PLACEMENT_LIB = `${DS}/lib/overlay-placement.ts`
const GEOMETRY_MODULE = /(?:^|\/)tokens\/elevation\/overlay-geometry(?:\.ts)?$/
const PLACEMENT_MODULE = /(?:^|\/)lib\/overlay-placement(?:\.ts)?$/
const GEOMETRY_EXPORTS = ['OVERLAY_PREFERRED_PLACEMENT', 'OVERLAY_COLLISION_PADDING', 'OVERLAY_SIDE_OFFSET']
const RADIX_POPPER = /^@radix-ui\/react-(?:popover|dropdown-menu|hover-card|tooltip|context-menu|select|menubar|navigation-menu|menu|popper)$/
/** 擺放算式(P2b):只准在 lib/overlay-placement.ts 呼叫 */
const PLACEMENT_MATH = ['sideFallbackPlacement', 'fieldMenuAlign', 'anchorAlign', 'lockedSideOffsets', 'verticalSide']
const TABLE_START = '<!-- overlay-placement-literals:start -->'
const TABLE_END = '<!-- overlay-placement-literals:end -->'

/** 匯入 Radix 錨定浮層套件的 DS 檔與它的內容元素數(P2c;elevation.spec.md「擺放」首選擺法表的程式面) */
export const POLICY = [
  { name: 'Popover', file: `${DS}/components/Popover/popover.tsx`, contents: 1 },
  { name: 'DropdownMenu(主選單 + 子選單)', file: `${DS}/components/DropdownMenu/dropdown-menu.tsx`, contents: 2 },
  { name: 'HoverCard', file: `${DS}/components/HoverCard/hover-card.tsx`, contents: 1 },
  { name: 'Tooltip', file: `${DS}/components/Tooltip/tooltip.tsx`, contents: 1 },
  // 只拿 Radix 的 RadioGroup 認「這是一組列」,自己沒有內容元素:登記 0 個,之後多出任何一個內容元素就紅
  { name: 'DropdownMenu 的列(沒有內容元素)', file: `${DS}/components/DropdownMenu/dropdown-menu-rows.tsx`, contents: 0 },
]
const POLICY_FILES = new Map(POLICY.map((p) => [p.file, p]))
/** 欄位類選單(P2d):每一個 <PopoverContent> 都包在 <FieldMenuAlignScope> 裡(min = 至少幾個) */
export const FIELD_MENUS = [
  { name: 'SelectMenu', file: `${DS}/components/SelectMenu/select-menu.tsx`, min: 1 },
  { name: 'DatePicker(單日 + 區間)', file: `${DS}/components/DatePicker/date-picker.tsx`, min: 2 },
  { name: 'TimePicker', file: `${DS}/components/TimePicker/time-picker.tsx`, min: 1 },
]
const FIELD_MENU_FILES = new Map(FIELD_MENUS.map((f) => [f.file, f]))
/** 使用處(P3)的錨定浮層元件 */
export const WRAPPERS = ['PopoverContent', 'DropdownMenuContent', 'DropdownMenuSubContent', 'HoverCardContent', 'TooltipContent', 'SelectMenu', 'Coachmark', 'ContextMenuContent']
const ATTRS = ['side', 'align', 'sideOffset', 'alignOffset', 'collisionPadding']
const STRING_ATTRS = new Set(['side', 'align'])

const parse = (rel, src) => ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
const lineOf = (sf, node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
const readRepo = (rel) => readFileSync(path.join(ROOT, rel), 'utf8')
const unwrap = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e)))) e = e.expression; return e }
const isFunctionLike = (n) => ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)

function importsOf(sf) {
  const geometry = new Map()
  const placement = new Map()
  const radix = new Map() // 本地名 → 模組(namespace 或具名)
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue
    const mod = st.moduleSpecifier.text
    const clause = st.importClause
    const named = clause?.namedBindings
    const target = GEOMETRY_MODULE.test(mod) ? geometry : PLACEMENT_MODULE.test(mod) ? placement : RADIX_POPPER.test(mod) ? radix : null
    if (!target) continue
    if (named && ts.isNamespaceImport(named)) target.set(named.name.text, target === radix ? mod : '*')
    if (named && ts.isNamedImports(named)) for (const el of named.elements) target.set(el.name.text, target === radix ? mod : (el.propertyName ?? el.name).text)
    if (clause?.name) target.set(clause.name.text, target === radix ? mod : 'default')
  }
  return { geometry, placement, radix }
}

/**
 * 內容元素上 `{...X.contentProps}` 展開的那一包,X = 同檔 `useOverlayPlacement({ … })` 的結果 → 交給它的參數(name → 式子);沒有展開 = null。
 * 那一包「不必改擺 → 使用端的值原樣」(lib/overlay-placement.ts),所以 P1 追的來源就是交進去的這些參數。
 */
function spreadPlacementOptions(el, sf, imports) {
  for (const a of el.attributes.properties) {
    if (!ts.isJsxSpreadAttribute(a)) continue
    const e = unwrap(a.expression)
    if (!ts.isPropertyAccessExpression(e) || e.name.text !== 'contentProps' || !ts.isIdentifier(unwrap(e.expression))) continue
    const call = resolveName(unwrap(e.expression), sf)?.initializer
    const callee = call && ts.isCallExpression(call) ? unwrap(call.expression) : null
    if (!callee || !ts.isIdentifier(callee) || imports.placement.get(callee.text) !== 'useOverlayPlacement') continue
    const options = unwrap(call.arguments[0])
    if (!options || !ts.isObjectLiteralExpression(options)) continue
    return new Map(options.properties.flatMap((o) => (ts.isShorthandPropertyAssignment(o) ? [[o.name.text, o.name]] : ts.isPropertyAssignment(o) && ts.isIdentifier(o.name) ? [[o.name.text, o.initializer]] : [])))
  }
  return null
}

/** 名字的宣告(由內往外):函式參數的解構 / 函式內的 const / 檔頂層的 const。回 { kind, initializer, node } 或 null */
function resolveName(id, sf) {
  const name = id.text
  const fromBinding = (pattern) => {
    if (!pattern) return null
    if (ts.isIdentifier(pattern)) return pattern.text === name ? { kind: 'param', initializer: null, node: pattern } : null
    if (ts.isObjectBindingPattern(pattern) || ts.isArrayBindingPattern(pattern)) {
      for (const el of pattern.elements) {
        if (ts.isOmittedExpression(el)) continue
        if (ts.isIdentifier(el.name) && el.name.text === name) return { kind: 'param', initializer: el.initializer ?? null, node: el }
        const inner = fromBinding(el.name)
        if (inner) return inner
      }
    }
    return null
  }
  const fromStatements = (statements) => {
    for (const st of statements ?? []) {
      if (!ts.isVariableStatement(st)) continue
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.name.text === name) return { kind: 'const', initializer: d.initializer ?? null, node: d }
        const b = fromBinding(d.name)
        if (b) return { ...b, kind: 'const-destructure', from: d.initializer }
      }
    }
    return null
  }
  for (let n = id.parent; n; n = n.parent) {
    if (isFunctionLike(n)) {
      for (const p of n.parameters) { const r = fromBinding(p.name); if (r) return r }
      if (n.body && ts.isBlock(n.body)) { const r = fromStatements(n.body.statements); if (r) return r }
    } else if (ts.isBlock(n) && !isFunctionLike(n.parent)) {
      const r = fromStatements(n.statements); if (r) return r
    } else if (ts.isSourceFile(n)) {
      return fromStatements(n.statements)
    }
  }
  return null
}

/**
 * 一個式子的來源。回 { literals: [{ value, node }], unknown: [node], geometry: bool, placement: bool, passthrough: [node] }
 *   literals = 字串 / 數字字面值(含條件分支、?? 兩邊、參數預設值、常數物件表取的值)
 *   geometry = 讀到 overlay-geometry 的匯入;placement = 讀到 useOverlayPlacement 的結果;passthrough = 沒有預設值的參數(使用端傳進來的)
 */
function sourceOf(expr, sf, imports, prop = null, depth = 0) {
  const out = { literals: [], unknown: [], geometry: false, placement: false, passthrough: [] }
  const merge = (r) => { out.literals.push(...r.literals); out.unknown.push(...r.unknown); out.passthrough.push(...r.passthrough); out.geometry ||= r.geometry; out.placement ||= r.placement }
  const e = unwrap(expr)
  if (!e || depth > 8) { if (e) out.unknown.push(e); return out }
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e) || ts.isNumericLiteral(e)) { out.literals.push({ value: e.text, node: e }); return out }
  if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(e.operand)) { out.literals.push({ value: `-${e.operand.text}`, node: e }); return out }
  if (ts.isConditionalExpression(e)) { merge(sourceOf(e.whenTrue, sf, imports, prop, depth + 1)); merge(sourceOf(e.whenFalse, sf, imports, prop, depth + 1)); return out }
  if (ts.isBinaryExpression(e) && (e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken || e.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
    merge(sourceOf(e.left, sf, imports, prop, depth + 1)); merge(sourceOf(e.right, sf, imports, prop, depth + 1)); return out
  }
  if (ts.isCallExpression(e)) {
    const callee = unwrap(e.expression)
    if (ts.isIdentifier(callee) && imports.geometry.has(callee.text)) { out.geometry = true; return out }
    if (ts.isIdentifier(callee) && imports.placement.get(callee.text) === 'useOverlayPlacement') { out.placement = true; return out }
    out.unknown.push(e); return out
  }
  if (ts.isIdentifier(e)) {
    if (e.text === 'undefined') return out
    if (imports.geometry.has(e.text)) { out.geometry = true; return out }
    const decl = resolveName(e, sf)
    if (!decl) { out.unknown.push(e); return out }
    if (decl.kind === 'param') {
      if (decl.initializer) merge(sourceOf(decl.initializer, sf, imports, prop, depth + 1))
      else out.passthrough.push(e)
      return out
    }
    if (decl.kind === 'const-destructure') {
      if (decl.initializer) merge(sourceOf(decl.initializer, sf, imports, prop, depth + 1))
      if (decl.from) merge(sourceOf(decl.from, sf, imports, prop, depth + 1))
      return out
    }
    if (decl.initializer) merge(sourceOf(decl.initializer, sf, imports, prop, depth + 1))
    else out.unknown.push(e)
    return out
  }
  if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) {
    const key = ts.isPropertyAccessExpression(e) ? e.name.text : (ts.isStringLiteral(unwrap(e.argumentExpression)) ? unwrap(e.argumentExpression).text : null)
    const base = sourceOf(e.expression, sf, imports, null, depth + 1)
    if (base.geometry || base.placement) { out.geometry = base.geometry; out.placement = base.placement; return out }
    // 常數物件表:`SHAPES[shape].tooltipSide` —— 底下的物件字面值裡這個鍵的每一個值
    const objects = objectLiterals(e.expression, sf, depth + 1)
    if (objects.length && key) {
      for (const obj of objects) for (const p of obj.properties) {
        if (ts.isPropertyAssignment(p) && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && p.name.text === key) merge(sourceOf(p.initializer, sf, imports, prop, depth + 1))
      }
      return out
    }
    out.unknown.push(e); return out
  }
  out.unknown.push(e)
  return out
}

/** 一個式子底下的物件字面值(識別字 → 常數初始值;`X[k]` / `X.k` → X 的每一個值是物件字面值的屬性) */
function objectLiterals(expr, sf, depth = 0) {
  const e = unwrap(expr)
  if (!e || depth > 8) return []
  if (ts.isObjectLiteralExpression(e)) return [e]
  if (ts.isIdentifier(e)) {
    const decl = resolveName(e, sf)
    return decl?.initializer && decl.kind === 'const' ? objectLiterals(decl.initializer, sf, depth + 1) : []
  }
  if (ts.isElementAccessExpression(e) || ts.isPropertyAccessExpression(e)) {
    const out = []
    for (const obj of objectLiterals(e.expression, sf, depth + 1)) for (const p of obj.properties) {
      if (ts.isPropertyAssignment(p)) out.push(...objectLiterals(p.initializer, sf, depth + 1))
    }
    return out
  }
  return []
}

function jsxElements(sf) {
  const out = []
  const visit = (node) => { if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) out.push(node); ts.forEachChild(node, visit) }
  visit(sf)
  return out
}
const jsxAttr = (el, name) => el.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText() === name)
const attrExpr = (a) => (!a?.initializer ? null : ts.isStringLiteral(a.initializer) ? a.initializer : ts.isJsxExpression(a.initializer) ? a.initializer.expression : null)

/** 單一檔案。回傳 { violations: [{ line, rule, msg }], literals: [{ file, element, attr, value, line }], contents, placementCalls, radixImport } */
export function scanSource(src, rel) {
  const violations = []
  const literals = []
  const sf = parse(rel, src)
  const imports = importsOf(sf)
  const relDs = rel.startsWith(`${DS}/`) ? rel.slice(DS.length + 1) : rel
  let contents = 0
  let placementCalls = 0
  // P2b:擺放算式只准在 lib/overlay-placement.ts 呼叫(定義檔 overlay-geometry.ts 裡互相呼叫不算)
  const visit = (node) => {
    if (ts.isCallExpression(node)) {
      const callee = unwrap(node.expression)
      const local = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : null
      const exported = local && ts.isIdentifier(callee) ? (imports.geometry.get(local) ?? (rel === GEOMETRY_FILE ? local : null)) : (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) && imports.geometry.get(callee.expression.text) === '*' ? local : null)
      if (exported && PLACEMENT_MATH.includes(exported) && rel !== PLACEMENT_LIB && rel !== GEOMETRY_FILE) {
        violations.push({ line: lineOf(sf, node), rule: 'P2', msg: `呼叫擺放算式 ${exported}(…)—— 實作只一份:擺放由 lib/overlay-placement.ts useOverlayPlacement 判,元件不另寫一套` })
      }
      if (ts.isIdentifier(callee) && imports.placement.get(callee.text) === 'useOverlayPlacement') placementCalls++
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  for (const el of jsxElements(sf)) {
    const tagExpr = el.tagName
    const tag = tagExpr.getText(sf)
    const short = tag.split('.').pop()
    // P1:Radix 錨定浮層內容元素
    const ns = ts.isPropertyAccessExpression(tagExpr) && ts.isIdentifier(tagExpr.expression) ? tagExpr.expression.text : null
    const isRadixContent = (ns && imports.radix.has(ns) && (short === 'Content' || short === 'SubContent')) || (!ns && imports.radix.has(tag) && /(?:Sub)?Content$/.test(tag))
    if (isRadixContent) {
      contents++
      const sub = short === 'SubContent' || /SubContent$/.test(tag)
      const required = sub ? ['sideOffset', 'collisionPadding'] : ['side', 'align', 'sideOffset', 'collisionPadding']
      const spread = spreadPlacementOptions(el, sf, imports)
      for (const name of required) if (!jsxAttr(el, name) && !spread?.has(name)) violations.push({ line: lineOf(sf, el), rule: 'P1', msg: `<${tag}> 沒寫 ${name} —— 交給 Radix 的是它的預設值${name === 'collisionPadding' ? '(0,可以貼死視窗邊)' : ''},不是 overlay-geometry.ts 的值` })
      for (const name of ATTRS) for (const from of [jsxAttr(el, name) && attrExpr(jsxAttr(el, name)), spread?.get(name)]) {
        if (!from) continue
        const r = sourceOf(from, sf, imports, name)
        const lits = name === 'alignOffset' ? r.literals.filter((l) => l.value !== '0') : r.literals
        for (const l of lits) violations.push({ line: lineOf(sf, l.node), rule: 'P1', msg: `<${tag}> 的 ${name} 讀到字面值 ${JSON.stringify(l.value)}(${relDs}:${lineOf(sf, l.node)})—— 只准從 overlay-geometry.ts 的常數 / 函式或 useOverlayPlacement 的結果來` })
        for (const u of r.unknown) violations.push({ line: lineOf(sf, u), rule: 'P1', msg: `<${tag}> 的 ${name} 讀到看不出來源的式子 ${u.getText(sf).slice(0, 60)} —— 只准從 overlay-geometry.ts 的常數 / 函式或 useOverlayPlacement 的結果來` })
        if (name !== 'alignOffset') for (const p of r.passthrough) violations.push({ line: lineOf(sf, p), rule: 'P1', msg: `<${tag}> 的 ${name} 讀到沒有預設值的參數 ${p.getText(sf)} —— 使用端沒傳時交給 Radix 的是它的預設值,預設值要寫 overlay-geometry.ts 的常數` })
      }
      const so = jsxAttr(el, 'sideOffset')
      if (so ? !sourceOf(attrExpr(so), sf, imports, 'sideOffset').placement : !spread) violations.push({ line: lineOf(sf, el), rule: 'P2', msg: `<${tag}> 的 sideOffset 沒有讀 useOverlayPlacement 的結果 —— 這一層浮層沒接上擺放判定(左右都放不下不會改擺)` })
      continue
    }
    // P3:使用處
    if (!WRAPPERS.includes(tag)) continue
    for (const name of ATTRS) {
      const a = jsxAttr(el, name)
      if (!a) continue
      const r = sourceOf(attrExpr(a), sf, imports, name)
      if (STRING_ATTRS.has(name)) {
        for (const l of r.literals) literals.push({ file: relDs, element: tag, attr: name, value: l.value, line: lineOf(sf, l.node), elementLine: lineOf(sf, el) })
        for (const u of r.unknown) violations.push({ line: lineOf(sf, u), rule: 'P3', msg: `<${tag} ${name}={${u.getText(sf).slice(0, 50)}}> 看不出來源 —— 寫字面值(登記在 elevation.spec.md「擺放」寫死的值表)、讀 overlay-geometry.ts,或轉傳使用端的參數` })
      } else {
        for (const l of r.literals) violations.push({ line: lineOf(sf, l.node), rule: 'P3', msg: `<${tag}> 的 ${name} 寫死數字 ${l.value} —— 只准讀 overlay-geometry.ts 的常數(OVERLAY_SIDE_OFFSET / OVERLAY_COLLISION_PADDING / …)` })
        for (const u of r.unknown) violations.push({ line: lineOf(sf, u), rule: 'P3', msg: `<${tag}> 的 ${name} 讀到看不出來源的式子 ${u.getText(sf).slice(0, 60)} —— 只准讀 overlay-geometry.ts 的常數或轉傳使用端的參數` })
      }
    }
  }
  // P2d:欄位類選單的 PopoverContent 都包在 FieldMenuAlignScope 裡
  const field = FIELD_MENU_FILES.get(rel)
  let scoped = 0
  if (field) {
    for (const el of jsxElements(sf)) {
      if (el.tagName.getText(sf) !== 'PopoverContent') continue
      let inScope = false
      for (let n = el.parent; n; n = n.parent) if (ts.isJsxElement(n) && n.openingElement.tagName.getText(sf) === 'FieldMenuAlignScope') { inScope = true; break }
      if (inScope) scoped++
      else violations.push({ line: lineOf(sf, el), rule: 'P2', msg: `${field.name} 的 <PopoverContent> 沒包在 <FieldMenuAlignScope> 裡 —— 欄位類選單的 align 要由 DS 依欄位位置判(elevation.spec.md「擺放」第 2 條)` })
    }
  }
  return { violations, literals, contents, placementCalls, scoped, radixImport: imports.radix.size > 0 }
}

/** 規格表(唯一一份):回 { rows: [{ file, element, attr, value, count, line }], problems } */
export function readTable(spec) {
  const problems = []
  const start = spec.indexOf(TABLE_START)
  const end = spec.indexOf(TABLE_END)
  if (start < 0 || end < 0 || end < start) return { rows: null, problems: [`${SPEC_FILE} 找不到「寫死的值」表的標記(${TABLE_START} … ${TABLE_END})`] }
  const before = spec.slice(0, start).split('\n').length
  const lines = spec.slice(start, end).split('\n')
  const rows = []
  lines.forEach((raw, i) => {
    const l = raw.trim()
    if (!l.startsWith('|') || /^\|\s*-/.test(l) || /^\|\s*檔\s*\|/.test(l)) return
    const cells = l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
    if (cells.length < 4) { problems.push(`${SPEC_FILE}:${before + i} 表格列少於 4 格`); return }
    const file = cells[0].match(/^`([^`]+)`$/)?.[1]
    const element = cells[1].match(/^`([^`]+)`$/)?.[1]
    if (!file || !element) { problems.push(`${SPEC_FILE}:${before + i} 第 1、2 格要是單一個 \`檔\` 與 \`元件\``); return }
    if (!cells[3]) { problems.push(`${SPEC_FILE}:${before + i} 理由是空的`); return }
    const values = [...cells[2].matchAll(/`(side|align)="([^"]+)"`(?:\s*×\s*(\d+))?/g)]
    if (!values.length) { problems.push(`${SPEC_FILE}:${before + i} 第 3 格讀不到 \`side="…"\` / \`align="…"\``); return }
    for (const m of values) rows.push({ file, element, attr: m[1], value: m[2], count: m[3] ? Number(m[3]) : 1, line: before + i })
  })
  if (!rows.length && !problems.length) problems.push(`${SPEC_FILE}「寫死的值」表是空的(標記之間沒有任何列)`)
  return { rows, problems }
}

/** 全部檔案一起判。read(rel) / files 可替換(對照組)。 */
export function judge({ read = readRepo, files = repoFiles(), spec = null } = {}) {
  const violations = []
  const literals = []
  const perFile = new Map()
  for (const rel of files) {
    const r = scanSource(read(rel), rel)
    perFile.set(rel, r)
    for (const v of r.violations) violations.push({ ...v, file: rel })
    literals.push(...r.literals)
    if (r.radixImport && !POLICY_FILES.has(rel)) violations.push({ file: rel, line: 1, rule: 'P2', msg: '匯入 Radix 錨定浮層套件,卻不在本閘 POLICY —— 新的錨定浮層要先登記(elevation.spec.md「擺放」),並經 useOverlayPlacement' })
  }
  for (const p of POLICY) {
    const r = perFile.get(p.file)
    if (!r) continue
    if (r.contents !== p.contents) violations.push({ file: p.file, line: 1, rule: 'P2', msg: `${p.name} 應有 ${p.contents} 個 Radix 內容元素,找到 ${r.contents} 個 —— 增減要先改本閘 POLICY 與 elevation.spec.md「擺放」首選擺法表` })
    if (r.placementCalls !== r.contents) violations.push({ file: p.file, line: 1, rule: 'P2', msg: `${p.name} 有 ${r.contents} 個 Radix 內容元素,useOverlayPlacement 呼叫 ${r.placementCalls} 次 —— 每個內容元素各經一次` })
  }
  for (const f of FIELD_MENUS) {
    const r = perFile.get(f.file)
    if (r && r.scoped < f.min) violations.push({ file: f.file, line: 1, rule: 'P2', msg: `${f.name} 應有至少 ${f.min} 個包在 <FieldMenuAlignScope> 裡的 <PopoverContent>,找到 ${r.scoped} 個` })
  }
  const table = readTable(spec ?? read(SPEC_FILE))
  if (table.rows) {
    const key = (o) => `${o.file}|${o.element}|${o.attr}=${o.value}`
    const want = new Map()
    for (const row of table.rows) want.set(key(row), { ...row, count: (want.get(key(row))?.count ?? 0) + row.count })
    const got = new Map()
    for (const l of literals) { const k = key(l); if (!got.has(k)) got.set(k, []); got.get(k).push(l) }
    for (const [k, sites] of got) {
      const w = want.get(k)
      if (!w) for (const s of sites) violations.push({ file: `${DS}/${s.file}`, line: s.line, rule: 'P3', msg: `<${s.element} ${s.attr}="${s.value}">(元素在第 ${s.elementLine} 行)寫死了 ${s.attr},沒登記在 elevation.spec.md「擺放」寫死的值表 —— 照第 2 條改,或登記並寫理由` })
      else if (w.count !== sites.length) violations.push({ file: `${DS}/${sites[0].file}`, line: sites[0].line, rule: 'P3', msg: `<${sites[0].element} ${sites[0].attr}="${sites[0].value}"> 程式裡 ${sites.length} 處(第 ${sites.map((s) => s.line).join('、')} 行),表裡登記 ${w.count} 處(${SPEC_FILE}:${w.line})` })
    }
    for (const [k, w] of want) if (!got.has(k)) violations.push({ file: SPEC_FILE, line: w.line, rule: 'P3', msg: `寫死的值表登記了 \`${w.file}\` \`${w.element}\` \`${w.attr}="${w.value}"\`,程式裡沒有 —— 過期列,刪掉或改成現況` })
  }
  const contents = [...perFile.values()].reduce((n, r) => n + r.contents, 0)
  return { violations, literals, tableProblems: table.problems, contents, rows: table.rows?.length ?? 0 }
}

/** overlay-geometry.ts 的匯出還在、POLICY 檔都在。回傳問題清單(空 = 量具可用) */
export function instrumentProblems(read = readRepo) {
  const out = []
  if (!existsSync(path.join(ROOT, GEOMETRY_FILE))) return [`找不到 ${GEOMETRY_FILE}`]
  const sf = parse(GEOMETRY_FILE, read(GEOMETRY_FILE))
  const exported = new Set()
  for (const st of sf.statements) {
    if (!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
    if (ts.isFunctionDeclaration(st) && st.name) exported.add(st.name.text)
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) exported.add(d.name.text)
  }
  for (const n of [...GEOMETRY_EXPORTS, ...PLACEMENT_MATH]) if (!exported.has(n)) out.push(`${GEOMETRY_FILE} 沒有匯出 ${n}(改名 → 先改本閘與 elevation.spec.md「擺放」)`)
  for (const p of [...POLICY, ...FIELD_MENUS]) if (!existsSync(path.join(ROOT, p.file))) out.push(`${p.name} 檔 ${p.file} 不存在(搬家 → 先改本閘)`)
  if (!existsSync(path.join(ROOT, PLACEMENT_LIB))) out.push(`找不到 ${PLACEMENT_LIB}`)
  if (!existsSync(path.join(ROOT, SPEC_FILE))) out.push(`找不到 ${SPEC_FILE}`)
  return out
}

export function repoFiles() {
  return globSync(`${DS}/**/*.{ts,tsx}`, { cwd: ROOT })
    .filter((f) => !f.includes('node_modules') && !/\.stories\.tsx$/.test(f) && !/\.test\.[cm]?[jt]sx?$/.test(f) && !f.includes('/stories-helpers/'))
    .sort()
}

function selftest() {
  const files = repoFiles()
  const real = (rel, edit) => (f) => (f === rel ? edit(readRepo(f)) : readRepo(f))
  const mustChange = (before, after, what) => { if (before === after) throw new Error(`對照組注入沒有改到 ${what} —— 破法失效`); return after }
  const POP = POLICY[0].file, DD = POLICY[1].file, HC = POLICY[2].file, TT = POLICY[3].file, ROWS = POLICY[4].file
  const FAKE = `${DS}/components/Foo/foo.tsx`
  const withFake = (src) => ({ files: [...files, FAKE], read: (f) => (f === FAKE ? src : readRepo(f)) })
  const named = (rule, where) => (r) => r.violations.filter((v) => v.rule === rule && (!where || `${v.file}:${v.line}`.includes(where)))
  const reds = [
    ['P1 HoverCard 的 collisionPadding 改回 12(修前)', () => judge({ files, read: real(HC, (s) => mustChange(s, s.replace('collisionPadding = OVERLAY_COLLISION_PADDING', 'collisionPadding = 12'), 'hover-card.tsx collisionPadding 預設')) }), 'P1', HC],
    ["P1 DropdownMenu 的 align 預設改回字面值 'start'(修前)", () => judge({ files, read: real(DD, (s) => mustChange(s, s.replace('align = OVERLAY_PREFERRED_PLACEMENT.dropdownMenu.align', "align = 'start'"), 'dropdown-menu.tsx align 預設')) }), 'P1', DD],
    ['P1 子選單拿掉 collisionPadding(修前 = Radix 預設 0)', () => judge({ files, read: real(DD, (s) => mustChange(s, s.replace(/(\/\/ 碰撞邊距與主選單同一個值[^\n]*\n)\s*collisionPadding=\{collisionPadding\}\n/, '$1'), 'dropdown-menu.tsx SubContent 的 collisionPadding')) }), 'P1', DD],
    ['P1 Tooltip 的 side 改成沒有預設值的參數(= Radix 預設)', () => judge({ files, read: real(TT, (s) => mustChange(s, s.replace('side = OVERLAY_PREFERRED_PLACEMENT.tooltip.side, ', 'side, '), 'tooltip.tsx side 預設')) }), 'P1', TT],
    ['P2 Tooltip 的 sideOffset 不再讀 useOverlayPlacement 的結果(沒接上擺放判定)', () => judge({ files, read: real(TT, (s) => mustChange(s, s.replace('{...overlayPlacement.contentProps}', 'side={side} align={align} sideOffset={sideOffset} collisionPadding={collisionPadding}'), 'tooltip.tsx 的 contentProps')) }), 'P2', TT],
    ['P2 Tooltip 展開之後又寫死 sideOffset(蓋掉判定)', () => judge({ files, read: real(TT, (s) => mustChange(s, s.replace('{...overlayPlacement.contentProps}', '{...overlayPlacement.contentProps} sideOffset={sideOffset}'), 'tooltip.tsx 的 contentProps')) }), 'P2', TT],
    ['P1 HoverCard 沒有展開、也沒寫擺法參數(= Radix 預設)', () => judge({ files, read: real(HC, (s) => mustChange(s, s.replace('{...overlayPlacement.contentProps}', ''), 'hover-card.tsx 的 contentProps')) }), 'P1', HC],
    ['P1 Popover 交給 useOverlayPlacement 的 side 寫死', () => judge({ files, read: real(POP, (s) => mustChange(s, s.replace('enabled: !coverAnchor, side, align,', "enabled: !coverAnchor, side: 'bottom', align,"), 'popover.tsx 交給 useOverlayPlacement 的 side')) }), 'P1', POP],
    ['P2 HoverCard 多掛一次 useOverlayPlacement(呼叫數 ≠ 內容元素數)', () => judge({ files, read: real(HC, (s) => mustChange(s, s.replace(/(\n(\s*)const overlayPlacement = useOverlayPlacement)/, '\n$2useOverlayPlacement({ enabled: false, side: "top", align: "center", sideOffset: 0, collisionPadding: 0, reference: () => null })$1'), 'hover-card.tsx 的 useOverlayPlacement')) }), 'P2', HC],
    ['P2 Popover 另寫一套左右放不下(直接呼叫 sideFallbackPlacement)', () => judge({ files, read: real(POP, (s) => mustChange(s, s.replace('import { FieldMenuAlignContext, useOverlayPlacement } from "@/design-system/lib/overlay-placement"', 'import { FieldMenuAlignContext, useOverlayPlacement } from "@/design-system/lib/overlay-placement"\nimport { sideFallbackPlacement as fallback2 } from "@/design-system/tokens/elevation/overlay-geometry"\nexport const again = () => fallback2({ anchor: { left: 0, top: 0, width: 1, height: 1 }, size: { width: 1, height: 1 }, viewport: { width: 1, height: 1 }, side: "right", align: "start", sideOffset: 8 })'), 'popover.tsx 的匯入')) }), 'P2', POP],
    ['P2 新檔匯入 Radix 錨定浮層套件(不在 POLICY)', () => judge(withFake('import * as SelectPrimitive from "@radix-ui/react-select"\nexport const X = () => <SelectPrimitive.Content />')), 'P2', FAKE],
    ['P2 登記 0 個內容元素的選單列檔多出一個 Radix 內容元素', () => judge({ files, read: real(ROWS, (s) => `${s}\nexport const Extra = () => <DropdownMenuPrimitive.Content />\n`) }), 'P2', ROWS],
    ['P2 DatePicker 的日曆拿掉 FieldMenuAlignScope', () => judge({ files, read: real(FIELD_MENUS[1].file, (s) => mustChange(s, s.replace(/<FieldMenuAlignScope>\n/, '<>\n').replace(/<\/FieldMenuAlignScope>\n/, '</>\n'), 'date-picker.tsx 第一個 FieldMenuAlignScope')) }), 'P2', FIELD_MENUS[1].file],
    ['P3 新寫一處 <DropdownMenuContent align="end">(沒登記)', () => judge(withFake('export const X = () => <DropdownMenuContent align="end">…</DropdownMenuContent>')), 'P3', FAKE],
    ['P3 使用處寫死 sideOffset={4}', () => judge(withFake('export const X = () => <PopoverContent sideOffset={4}>…</PopoverContent>')), 'P3', FAKE],
    ['P3 使用處的 collisionPadding 讀看不出來源的式子', () => judge(withFake('const pad = window.innerWidth > 600 ? 8 : 4\nexport const X = () => <HoverCardContent collisionPadding={pad}>…</HoverCardContent>')), 'P3', FAKE],
    ["P3 參數預設值 'end' 流進 align(沒登記)", () => judge(withFake("export function X({ align = 'end' }: { align?: 'start' | 'end' }) { return <DropdownMenuContent align={align}>…</DropdownMenuContent> }")), 'P3', FAKE],
    ["P3 條件式分支寫死 side(沒登記)", () => judge(withFake("export const X = ({ narrow }: { narrow: boolean }) => <TooltipContent side={narrow ? 'bottom' : 'right'}>提示</TooltipContent>")), 'P3', FAKE],
    ['P3 寫死的值表有一列過期(程式裡沒有)', () => judge({ files, spec: readRepo(SPEC_FILE).replace(TABLE_END, `| \`components/Foo/foo.tsx\` | \`PopoverContent\` | \`align="end"\` | 過期列(對照組) |\n${TABLE_END}`) }), 'P3', SPEC_FILE],
    ['P3 程式裡多一處、表裡登記的次數不符', () => judge({ files, read: real(`${DS}/components/Chip/chip.tsx`, (s) => mustChange(s, s.replace('<DropdownMenuContent align="end">', '<DropdownMenuContent align="end"></DropdownMenuContent><DropdownMenuContent align="end">'), 'chip.tsx 的 align="end"')) }), 'P3', `${DS}/components/Chip/chip.tsx`],
  ]
  const greens = [
    ['現況(本 repo)', () => judge({ files })],
    ['使用處讀 overlay-geometry 常數、轉傳參數、讀常數物件表', () => judge(withFake("import { OVERLAY_SIDE_OFFSET, OVERLAY_PREFERRED_PLACEMENT } from '@/design-system/tokens/elevation/overlay-geometry'\nexport function X({ side, sideOffset = OVERLAY_SIDE_OFFSET }: { side?: 'top' }) { return <><PopoverContent side={side} align={OVERLAY_PREFERRED_PLACEMENT.popover.align} sideOffset={sideOffset}>…</PopoverContent><TooltipContent sideOffset={OVERLAY_SIDE_OFFSET}>提示</TooltipContent></> }"))],
    ['範例檔(*.stories.tsx)不掃:repo 裡有寫死 align 的範例檔,但不在掃描範圍', () => {
      const stories = globSync(`${DS}/**/*.stories.tsx`, { cwd: ROOT }).filter((f) => /<(?:DropdownMenuContent|PopoverContent)[^>]*\balign="/.test(readRepo(f)))
      if (!stories.length) return { violations: [{ file: '(對照組失效:repo 裡沒有寫死 align 的範例檔,這一列證明不了什麼)' }] }
      const scanned = new Set(repoFiles())
      return { violations: stories.filter((f) => scanned.has(f)).map((f) => ({ file: f })) }
    }],
  ]
  let ok = true
  for (const [n, run, rule, where] of reds) {
    let got
    try { got = run() } catch (e) { console.log(`  ✗ 該紅(${rule}):${n} —— ${e.message}`); ok = false; continue }
    const hits = named(rule, where)(got)
    const pass = hits.length > 0
    console.log(`  ${pass ? '✓' : '✗'} 該紅(${rule}):${n} —— ${pass ? `指名 ${hits[0].file}:${hits[0].line}` : `沒抓到(實得 ${got.violations.length} 筆)`}`)
    if (!pass) ok = false
  }
  for (const [n, run] of greens) {
    const got = run()
    const vs = got.violations ?? []
    console.log(`  ${vs.length === 0 ? '✓' : '✗'} 該綠:${n} —— 實得 ${vs.length} 筆${vs.length ? `:${JSON.stringify(vs[0])}` : ''}`)
    if (vs.length) ok = false
  }
  const broken = instrumentProblems((f) => (f === GEOMETRY_FILE ? readRepo(f).replace('export const OVERLAY_PREFERRED_PLACEMENT', 'const OVERLAY_PREFERRED_PLACEMENT') : readRepo(f)))
  const instrOk = broken.some((m) => m.includes('OVERLAY_PREFERRED_PLACEMENT'))
  console.log(`  ${instrOk ? '✓' : '✗'} overlay-geometry.ts 不再匯出 OVERLAY_PREFERRED_PLACEMENT → 判成量具失效(不讀成綠)`)
  const noTable = readTable(readRepo(SPEC_FILE).replace(TABLE_START, ''))
  const tableOk = noTable.rows === null && noTable.problems.length > 0
  console.log(`  ${tableOk ? '✓' : '✗'} 規格表標記不見 → 判成量具失效(不讀成綠)`)
  return ok && instrOk && tableOk
}

const files = repoFiles()
// `--list`:印出程式裡每一處寫死的 side / align(填「寫死的值」表時用;不判定、exit 0)
if (process.argv.includes('--list')) {
  for (const l of judge({ files }).literals) console.log(`${l.file}:${l.line}\t${l.element}\t${l.attr}="${l.value}"`)
  process.exit(0)
}
const broken = instrumentProblems()
if (!files.length) broken.push('掃描範圍 0 檔(glob 壞了?)')
let result = null
if (!broken.length) {
  result = judge({ files })
  broken.push(...result.tableProblems)
  if (!result.contents) broken.push('一個 Radix 錨定浮層內容元素都沒找到(匯入寫法換了?)')
}
if (broken.length) {
  const { INSTRUMENT_FAIL_MARKER } = await import('../../lib/launch-browser.mjs')
  for (const m of broken) console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${m}`)
  process.exit(2)
}

if (process.argv.includes('--selftest')) {
  console.log('overlay-placement-ssot-invariant selftest:')
  process.exit(selftest() ? 0 : 1)
}

if (result.violations.length) {
  console.error('❌ 浮層擺放不是從 overlay-geometry.ts / useOverlayPlacement 來,或寫死的 side / align 沒登記(elevation.spec.md「擺放」):')
  for (const v of result.violations) console.error(`  - ${v.file}:${v.line} [${v.rule}] ${v.msg}`)
  process.exit(1)
}
console.log(`✓ overlay-placement-ssot-invariant:${files.length} 檔(DS 元件,範例與測試除外);Radix 錨定浮層內容元素 ${result.contents} 個 P1 / P2 0 違規;寫死的 side / align ${result.literals.length} 處全部對到規格表 ${result.rows} 列`)
