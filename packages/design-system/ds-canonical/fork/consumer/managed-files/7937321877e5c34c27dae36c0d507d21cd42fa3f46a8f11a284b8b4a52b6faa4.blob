#!/usr/bin/env node
// @implements packages/design-system/src/tokens/elevation/elevation.spec.md#產品怎麼寫疊放(2026-12-22) 「外層容器加 `isolate`,裡面幾層、多大的數字都行。沒有 `isolate` 就用 20 以內」
// @implements packages/design-system/ds-canonical/references/scenario-definition.md#Scenario B 「import `@qijenchen/design-system/src/**` 或 `/dist/**`」
// @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#列的上下留白 「又寫死上下留白、有分隔線卻用沒有分隔線的公式、左右借 `--field-px`、名單裡有說明的列頭像不是 `mode="block"`」
// @implements packages/design-system/src/tokens/token-system.spec.md#產品可以改到 DS 元件的哪裡(2026-12-22) 「(a) 它靠 `data-*` 或 `role` 選,而且已安裝的 DS 會寫這個屬性、你的程式沒有;或 (b) class 掛在 DS 元件上,用標籤名往下選,而你沒有放任何元素進去。」
// @implements packages/design-system/src/tokens/token-system.spec.md#產品可以改到 DS 元件的哪裡(2026-12-22) 「(去掉這類套話後至少要剩 6 個不同的字,英文一個詞算 3 個)」
// @implements packages/design-system/src/components/Button/button.spec.md#Variant — 視覺強調等級 「關閉、Close 只給離開用」
// scripts/lint-ds-internal-imports.mjs — guard against importing DS internal paths
//
// Rule: consumer apps should only import from public DS surface:
//   ✓ '@qijenchen/design-system'(top barrel)
//   ✓ '@qijenchen/design-system/styles/tokens'(CSS aggregator)
//   ✓ '@qijenchen/design-system/components/<Name>'、'@qijenchen/design-system/patterns/<name>'
//   ✓ '@qijenchen/design-system/hooks/<name>'
//   ✓ '@qijenchen/design-system/tokens/...'
//   ✗ '@qijenchen/design-system/src/...'(internal source path)
//   ✗ '@qijenchen/design-system/dist/...'(internal build output)
//
// Pre-commit guard / CI check. Exits 1 on violation.

import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isCanonicalOutputRoot, readUntrackedIgnoredOutputDirectories } from './lib/consumer-output-roots.mjs'
import { commentRanges, maskComments } from './lib/source-comments.mjs'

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
// Title rows are recognized by their public component. A hand-written <div> or
// <header> row carries no such marker, so neither check below decides it.
const titleRows = new Set(['ChromeHeader', 'SurfaceHeader', 'DialogHeader', 'DialogPaneHeader', 'SheetHeader', 'PopoverHeader', 'Toolbar'])
const actionWrapper = /^(?:div|span|nav|section|ButtonGroup|Toolbar(?:Group|Item)?)$/
const dropdownItem = /^DropdownMenu(?:Item|CheckboxItem|RadioItem|SubTrigger)$/
const controlRows = new Set(['SidebarMenuButton', 'TreeItem'])
const requireTool = createRequire(import.meta.url)
// Hand-made controls and dialogs (2026-12-22). Cheap text filters only decide whether to parse. The AST below decides.
const handmade = [
  /<(?:div|span|p|li|section|article|img|td)\b(?:[^>]|=>)*?\bonClick=/,
  /<input\b/,
  /[*＊]\s*(?:<\/span>\s*)?<\/(?:DS\.)?FieldLabel>/,
  /DialogContent\b(?![\s\S]*(?:DialogTitle|DialogPaneHeader)\b)/,
  /role=["'{]+(?:alert)?dialog\b/,
  /\btabIndex=["'{\s]+[1-9]/,
  /<(?:button|a)\b(?:[^>]|=>)*?\boutline-none\b/,
]
const textInputs = new Set(['text', 'search', 'email', 'tel', 'url', 'password', 'number', 'date', 'time', 'datetime-local', 'month', 'week'])

/** `@layer-allow: why` / `@motion-allow: why` / `@ds-inside-allow: why` at the start of any comment line (`//`, block, JSDoc). An empty reason is no reason. */
function layerMotionReasons(comment) {
  return comment.replace(/\*\/$/, '').split('\n').flatMap((text, i) => {
    const m = /^\s*(?:\/\/|\/\*+|\*+)?\s*@(layer|motion|ds-inside)-allow:\s*(\S.*)$/.exec(text)
    return m ? [{ kind: m[1], line: i + 1, reason: m[2].trim() }] : []
  })
}

/** Does a `@ds-inside-allow` reason say what this place changes? The example copied without filling it in, filler words and repeated characters
 *  do not (token-system.spec.md「產品可以改到 DS 元件的哪裡」). Counts what is left: one Latin word = 3, one letter of any other script = 1, 6 is enough. */
const REASON_FILLER = new RegExp([
  'DS\\s*(?:元件)?\\s*(?:沒有|缺)(?:提供|這個|對應的)*參數(?:可以用|可用)?',
  '(?:設計師|設計稿|設計圖|設計|使用者|客戶|主管|產品|業務|畫面|樣式|特殊)(?:上)?(?:的)?(?:需要|需求|要求|規定)?',
  '暫時|臨時|目前|先這樣|這樣|之後|以後|再(?:改|說|處理|調整)|沒辦法|不得已|必須|必要|需要|需求|因為|所以|理由|原因|如題|同上|見上|好看|美觀|漂亮|客製化?|覆寫|調整|修正|修復|問題',
  '\\b(?:todo|fixme|tbd|hack|temp|temporary|temporarily|now|later|legacy|workaround|custom|customi[sz]ed?|styles?|styling|override|overrides|needed?|needs|required?|because|design|designer|reason|why|allow|allowed|fix|ok|none|test|just|only|must|have|it|is|as|be|for|by|the|an?|to|of|on|in|this|that|we|n/?a)\\b',
].join('|'), 'gi')
function saysWhatChanges(reason) {
  if (/<(?:哪裡|什麼|改什麼)[^<>]*>/.test(reason)) return false
  const left = new Set(reason.replace(REASON_FILLER, ' ').toLowerCase().match(/\p{Script=Latin}[\p{Script=Latin}\w-]*|\p{L}/gu) ?? [])
  return [...left].reduce((sum, unit) => sum + (/^\p{Script=Latin}/u.test(unit) ? 3 : 1), 0) >= 6
}

// `@ds-misuse-allow: why` keeps one place: the line it is on, or the next line when nothing else is on its own line. The marker opens a comment line (or follows another marker) and the reason has 8 characters or more.
const MISUSE_REASON = /^(?:\/\/|\/\*+)?[ \t]*(?:\*[ \t]*)?(?:@[a-z][a-z0-9-]*[ \t]+)*@ds-misuse-allow:\s*[^\s*](?:(?!\s*\*\/).){7,}/m

// Read real comment tokens only. A string, template, or JSX text is never a permit.
// Only the matched reasons are reported to consumers.
function uiExemptions(ts, source) {
  const markers = []
  if (!/@(?:footer-cancel-variant-ok|dropdown-item-control-ok|row-parts-ok|layer-allow|motion-allow|ds-inside-allow)/.test(source.text)) return markers
  const seen = new Set()
  function read(start, end) {
    if (seen.has(start)) return
    seen.add(start)
    const comment = source.text.slice(start, end).replace(/\*\/$/, '')
    for (const m of layerMotionReasons(comment)) for (let line = m.line; line <= comment.split('\n').length; line++) markers.push({ kind: `${m.kind}-allow`, line: source.getLineAndCharacterOfPosition(start).line + line, colon: true, reason: m.reason })
    const match = /^\s*@(footer-cancel-variant-ok|dropdown-item-control-ok|row-parts-ok)\b(.*)$/u.exec(comment.slice(2))
    if (match) markers.push({
      kind: match[1],
      line: source.getLineAndCharacterOfPosition(start).line + 1,
      colon: match[2].startsWith(':'),
      reason: match[2].startsWith(':') ? match[2].slice(1).trim() : '',
    })
  }
  function comments(n) {
    if (n.kind <= ts.SyntaxKind.LastToken) {
      if (ts.isJsxText(n)) return
      const start = n.getStart(source)
      const collect = (pos, end) => { if (end <= start) read(pos, end) }
      ts.forEachLeadingCommentRange(source.text, n.pos, collect)
      ts.forEachTrailingCommentRange(source.text, n.pos, collect)
    } else for (const child of n.getChildren(source)) comments(child)
  }
  comments(source)
  return markers
}

// ── 以零件自組的列(item-anatomy.spec.md「列的上下留白」「可以調的地方」)────────────────────────────
// 唯一的判定:DS 範例(scripts/gates/static/story-layer-drift-invariant.mjs 的 (e),擋)與產品(下面 findConsumerUiIssues 的 lint:imports,也擋)
// 都呼叫 rowPartIssues,不另寫一份。
// 列 = 直接子層(含 `{cond && <ItemAvatar />}` 這種包在運算式裡的)有頭像 / 名字零件的原生元素(div / li / a …);DS 元件(HoverCardContent)的內距
// 是卡片的,不是列的。單獨一排大頭像(不是名單,名字那一欄用 style.minHeight 撐到頭像高,同檔「前綴比兩行字高:字對前綴置中」)是個人卡的標頭,內距也是卡片的。
// 只看它的 className 字面上寫了什麼;用識別字傳進來的值看不到,ROW_TEXT_PADDING / ROW_PADDING_BY_SIZE 兩個名字除外。
//   vertical      手寫上下留白(p / py / pt / pb 的任何值;0 = 不留,合法)。列和列之間有分隔線時 --layout-space-tight 合法(同一段表格第二列)
//   divided       有分隔線的列用了沒有分隔線那一條公式
//   field-px      左右直接借欄位控件的 --field-px(BL-456)。選單吃 --item-px、預設才落回 --field-px,寫成 var(--item-px,var(--field-px)) 不算
//   avatar        名單裡(li,或 map 出來的)有說明的列,頭像不是 mode="block"(同檔「Avatar 尺寸選擇」)
// 「有分隔線」= 外層元素 divide-y,或這一列自己有上 / 下框線。看不到外層(列是元件的最外層)= 當作沒有。
const ROW_PARTS = new Set(['ItemAvatar', 'ItemContent', 'ItemLabel'])
const ROW_VERTICAL_PADDING = /^-?(?:p|py|pt|pb)-(?!0$)\S+$/
const ROW_TIGHT = /^(?:py|pt|pb)-(?:\[var\(--layout-space-tight\)\]|\(--layout-space-tight\))$/
const ROW_FIELD_PX = /^-?(?:p|px|pl|pr|ps|pe)-\[var\(--field-px\)\]$/
const ROW_FORMULA = /^ROW_(?:TEXT_PADDING|PADDING_BY_SIZE)$/

/** 去掉 `!`(前綴或 Tailwind v4 的後綴)與 variant 前綴(md: / hover: / [&>*]:),回 utility 本體。 */
export function utilityBase(word) {
  let depth = 0
  let cut = 0
  for (let i = 0; i < word.length; i++) {
    if (word[i] === '[') depth++
    else if (word[i] === ']') depth--
    else if (word[i] === ':' && depth === 0) cut = i + 1
  }
  return word.slice(cut).replace(/^!|!$/g, '')
}

/** node 是一列 → 它的問題 [{ kind, token, at }](at = 指名位置的節點)。tagOf(元素) = 元件名;產品端傳認得匯入別名的版本。 */
export function rowPartIssues(ts, node, tagOf) {
  const isElement = n => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)
  const opening = n => ts.isJsxElement(n) ? n.openingElement : n
  const native = n => ts.isJsxElement(n) && /^[a-z]/.test(n.openingElement.tagName.getText())
  if (!native(node)) return []
  const parts = []
  const collect = n => { if (isElement(n)) parts.push(n); else ts.forEachChild(n, collect) }
  for (const c of node.children) {
    if (isElement(c)) parts.push(c)
    else if (ts.isJsxExpression(c) && c.expression) collect(c.expression)
  }
  if (!parts.some(p => ROW_PARTS.has(tagOf(p)))) return []
  const attribute = (n, key) => opening(n).attributes.properties.find(a => ts.isJsxAttribute(a) && a.name.getText() === key)
  const read = n => {
    const words = []
    const names = []
    const visit = x => {
      if (ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) || ts.isTemplateHead(x) || ts.isTemplateMiddle(x) || ts.isTemplateTail(x)) words.push(...x.text.split(/\s+/).filter(Boolean))
      else if (ts.isIdentifier(x)) names.push(x.text)
      ts.forEachChild(x, visit)
    }
    const value = attribute(n, 'className')?.initializer
    if (value) visit(value)
    return { words: words.map(utilityBase), names }
  }
  let outer = node.parent
  let repeated = tagOf(node) === 'li' || opening(node).tagName.getText() === 'li'
  while (outer && !isElement(outer)) {
    if (ts.isCallExpression(outer) && ts.isPropertyAccessExpression(outer.expression) && outer.expression.name.text === 'map') repeated = true
    outer = outer.parent
  }
  const tall = p => {
    const style = attribute(p, 'style')?.initializer?.expression
    return tagOf(p) === 'ItemContent' && style && ts.isObjectLiteralExpression(style) && style.properties.some(x => x.name?.getText() === 'minHeight')
  }
  if (!repeated && parts.some(tall)) return []
  const { words, names } = read(node)
  const divided = words.some(w => /^border-[tb](?!-0$)(?:-|$)/.test(w)) || Boolean(outer && read(outer).words.some(w => /^divide-y(?!-0$)(?:-(?:\d|\[)|$)/.test(w)))
  const found = []
  for (const token of words) {
    if (ROW_VERTICAL_PADDING.test(token) && !(divided && ROW_TIGHT.test(token))) found.push({ kind: 'vertical', token, at: node })
    else if (ROW_FIELD_PX.test(token)) found.push({ kind: 'field-px', token, at: node })
  }
  const formula = divided && names.find(name => ROW_FORMULA.test(name))
  if (formula) found.push({ kind: 'divided', token: formula, at: node })
  if (repeated && parts.some(p => tagOf(p) === 'ItemContent' && attribute(p, 'description'))) {
    for (const p of parts) {
      if (tagOf(p) !== 'ItemAvatar' || opening(p).attributes.properties.some(ts.isJsxSpreadAttribute)) continue
      const mode = attribute(p, 'mode')?.initializer
      if (!mode || (ts.isStringLiteral(mode) && mode.text !== 'block')) found.push({ kind: 'avatar', token: mode ? `mode="${mode.text}"` : 'ItemAvatar', at: p })
    }
  }
  return found
}
const ROW_FIX = {
  vertical: '列的上下留白用 ROW_TEXT_PADDING[scanning | reading][sm | md | lg]；列和列之間有分隔線時用 --layout-space-tight；外層已留白的標頭用 0。',
  divided: '列和列之間有分隔線時，上下留白用 --layout-space-tight，最後一列下面不留。',
  'field-px': '列的左右用 px-[var(--layout-space-loose)]，跟頁首對齊；容器已有左右留白時用 0；選單用 --item-px。',
  avatar: '名單裡有說明的列，頭像用 <ItemAvatar mode="block">，同一份名單每一列都一樣。',
}

// Hand-made inline actions: one judgment for the DS source (scripts/gates/static/inline-action-hand-craft-invariant.mjs, blocks)
// and for products (findConsumerUiIssues below, review hint). `ts` is the caller's TypeScript.
/**
 * 行內動作由宿主宣告式渲染的元件(inline-action.spec.md「Predicate:Inline Action vs Button iconOnly(canonical)」Real case 表「Inline Action」列 + 同檔「Inline action 共用元件」已遷移清單)。
 * 子樹裡出現 icon-only 的 <Button> / 原生 <button> = 手刻。**不放** DataTable / FileItem / DialogHeader / Notice
 * —— 那些位置 spec 明寫 Button(data-table.spec.md「九、Row Actions」與「四、UI canonical」;notice.spec.md:72;inline-action.spec.md Real case 表的 Button 列)。
 */
const ROW_HOSTS = new Set([
  'MenuItem', 'DropdownMenuItem', 'DropdownMenuCheckboxItem', 'DropdownMenuRadioItem', 'DropdownMenuSubTrigger', 'ContextMenuItem',
  'TreeItem', 'SidebarMenuButton', 'SidebarMenuSubButton', 'SidebarGroupLabel', 'SelectionItem',
  'Tag', 'Chip', 'BreadcrumbItem', 'BreadcrumbEllipsis', 'PersonAvatarTag',
])

/** 框內 / 列內的宿主 slot(inline-action.spec.md「Escape hatch」):裡面的小圖示鈕用 ItemInlineAction / ItemInlineActionButton,不放 Button iconOnly。 */
const ROW_SLOTS = { endSlot: new Set(['Input', 'NumberInput']), inlineActionsSlot: new Set(['TreeItem', 'SidebarMenuButton', 'SidebarMenuSubButton']) }

/**
 * 一份 TSX 裡的行內動作鈕寫法。found 每筆:node、tag、icon(圖示名)、native(原生 <button> 只放圖示)、
 * host(往上碰到的列宿主標籤節點或 null)、slot({ host: 標籤節點, name } 或 null)。
 * nameOf(標籤節點)= 這個標籤是哪個元件;使用端有改名匯入時由呼叫端解析(預設照字面)。
 */
export function inlineActionButtons(ts, sf, nameOf = (tag) => tag.getText()) {
  const tagOf = (node) => (ts.isJsxElement(node) ? node.openingElement.tagName : node.tagName).getText()
  const attrsOf = (node) => {
    const open = ts.isJsxElement(node) ? node.openingElement : node
    const out = new Map()
    for (const a of open.attributes.properties) if (ts.isJsxAttribute(a)) out.set(a.name.getText(), a.initializer ? a.initializer.getText() : true)
    return out
  }
  const isElement = (n) => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)
  // 名字以 Icon 結尾的 PascalCase 元件,含裸的 `Icon`(primitive 把 `icon` prop 解構成 `Icon` 再 <Icon /> —— 抄它形狀的手刻也會這樣寫)
  const isPascalIconName = (name) => /^(Icon|[A-Z][A-Za-z0-9]*Icon)$/.test(name)

  /** 有效子節點:去掉純空白文字、純註解 / 空的 {} 表達式、以及純裝飾的空 <span>(primitive 的底色層形狀)。 */
  function meaningfulChildren(node) {
    if (!ts.isJsxElement(node)) return []
    return node.children.filter((c) => {
      if (ts.isJsxText(c)) return c.getText().trim() !== ''
      if (ts.isJsxExpression(c)) return c.expression !== undefined
      if (isElement(c) && tagOf(c) === 'span' && meaningfulChildren(c).length === 0) return false
      return true
    })
  }

  function lucideImports() {
    const names = new Set()
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || st.moduleSpecifier.text !== 'lucide-react') continue
      const nb = st.importClause?.namedBindings
      if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) names.add(el.name.getText())
    }
    return names
  }

  // 處理中的轉圈(CircularProgress)占的是同一顆圖示的位置,也算圖示(ItemInlineActionButton 的 loading)
  const isIconElement = (child, icons) => isElement(child) && (icons.has(tagOf(child)) || tagOf(child) === 'svg' || tagOf(child) === 'CircularProgress' || isPascalIconName(tagOf(child)))

  /** 有效子節點,外面包的 <span> 拆開看(底色圓包著圖示也是只放圖示;2026-12-23 頭像的 × 改成這個形狀後就看不到了)。 */
  const unwrapped = (node) => meaningfulChildren(node).flatMap(rendered)
  /** 一個子節點實際畫出來的東西:`{忙 ? <轉圈/> : <Icon/>}` 看兩邊,`{有 && <Icon/>}` 看後面;其他表達式照舊當成看不懂的內容。 */
  function rendered(c) {
    if (isElement(c)) return tagOf(c) === 'span' ? unwrapped(c) : [c]
    let x = ts.isJsxExpression(c) ? c.expression : c
    while (x && ts.isParenthesizedExpression(x)) x = x.expression
    if (x && ts.isConditionalExpression(x)) return [...rendered(x.whenTrue), ...rendered(x.whenFalse)]
    if (x && ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return rendered(x.right)
    if (x && x !== c && isElement(x)) return rendered(x)
    return [c]
  }

  /** (A) 形狀:原生 <button>,有效子節點 ≥ 1 且全部是圖示。回圖示名(第一顆)或 null。 */
  function nativeIconOnly(node, icons) {
    if (tagOf(node) !== 'button') return null
    const kids = unwrapped(node)
    if (kids.length === 0 || !kids.every((k) => isIconElement(k, icons))) return null
    return tagOf(kids[0])
  }

  /** icon-only 的 <Button>:有 iconOnly,或沒有子節點但有 startIcon / endIcon。回圖示表達式文字或 'iconOnly'。 */
  function buttonIconOnly(node) {
    if (nameOf(ts.isJsxElement(node) ? node.openingElement.tagName : node.tagName) !== 'Button') return null
    const attrs = attrsOf(node)
    if (attrs.has('iconOnly')) return String(attrs.get('startIcon') ?? attrs.get('endIcon') ?? 'iconOnly').replace(/^\{|\}$/g, '')
    if (meaningfulChildren(node).length === 0 && (attrs.has('startIcon') || attrs.has('endIcon'))) return String(attrs.get('startIcon') ?? attrs.get('endIcon')).replace(/^\{|\}$/g, '')
    return null
  }

  /** (E):這顆寫在哪個宿主 slot 的屬性值裡(往上第一個碰到的屬性;同名的 slot 掛在別的元件上不算)。回 { host, name } 或 null。 */
  function rowSlotOf(node) {
    for (let p = node.parent; p; p = p.parent) {
      if (!ts.isJsxAttribute(p)) continue
      const name = p.name.getText()
      const host = p.parent.parent.tagName
      return Object.hasOwn(ROW_SLOTS, name) && ROW_SLOTS[name].has(nameOf(host)) ? { host, name } : null
    }
    return null
  }

  /** (B):往上找 ROW_HOSTS;碰到 JSX 屬性就停(slot 逃生口);宿主 asChild 直接包的那顆不算。回宿主標籤節點或 null。 */
  function rowHostAncestor(node) {
    let child = node
    let p = node.parent
    while (p) {
      if (ts.isJsxAttribute(p)) return null
      if (ts.isJsxElement(p)) {
        if (ROW_HOSTS.has(nameOf(p.openingElement.tagName))) {
          const direct = p.children.filter((c) => !(ts.isJsxText(c) && c.getText().trim() === '')).length === 1 && p.children.includes(child)
          if (direct && attrsOf(p).has('asChild')) return null
          return p.openingElement.tagName
        }
      }
      if (isElement(p)) child = p
      p = p.parent
    }
    return null
  }

  const icons = lucideImports()
  const found = []
  let buttons = 0
  const visit = (node) => {
    if (isElement(node)) {
      const tag = tagOf(node)
      if (tag === 'button' || tag === 'Button') buttons++
      const native = nativeIconOnly(node, icons)
      const own = buttonIconOnly(node)
      if (native ?? own) {
        const host = rowHostAncestor(node)
        const slot = own ? rowSlotOf(node) : null
        if (native || host || slot) found.push({ node, tag, icon: native ?? own, native: native !== null, host, slot })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return { buttons, found }
}

export function findConsumerUiIssues(file, content, loadParser = () => requireTool('typescript'), { includeAdvisories = true, onFooterExemption, onMenuExemption, shadowedMenuTags, separatorsOnly = false } = {}) {
  if (!separatorsOnly && !/\.[jt]sx$/.test(file)) return []
  const menuOnly = /\.(?:spec|test|stories)\.[jt]sx$/.test(file)
  const markerPresent = content.includes('@footer-cancel-variant-ok')
  const footerUsage = markerPresent || content.includes('\\') ||
    (content.includes('@qijenchen/design-system') && /DialogFooter|SheetFooter/.test(content) && content.includes('</'))
  const localMenuReasons = content.includes('@dropdown-item-control-ok')
  const menuChecks = localMenuReasons || ((content.includes('\\') ||
    (content.includes('@qijenchen/design-system') && content.includes('DropdownMenu'))) &&
    (/\bas\b/.test(content) || content.includes('Switch') || content.includes('\\')))
  if (!separatorsOnly && menuOnly && !menuChecks && !footerUsage) return []
  // Layer and motion checks also apply to plain JSX. The other rules need a
  // public DS import. Keep escaped module specifiers on the parser path.
  const rowParts = !menuOnly && content.includes('@qijenchen/design-system') && /\bItem(?:Avatar|Content|Label)\b/.test(content)
  const standalone = rowParts || (includeAdvisories && /\btransition-(?:all|transform)|\banimate-/.test(content))
  // inline actions only need a button in the file; the other rules keep their own shortcut
  const inlineActions = includeAdvisories && !separatorsOnly && !menuOnly &&
    (/<button\b/.test(content) || (content.includes('@qijenchen/design-system') && /\bButton\b/.test(content)))
  const nothingElse = !separatorsOnly && !standalone && !menuChecks && !footerUsage && !content.includes('\\') && !handmade.some(re => re.test(content)) &&
      (!content.includes('@qijenchen/design-system') || !/primary|truncate|data-density|renderRead|asChild/.test(content))
  if (nothingElse && !inlineActions) return []
  const ts = loadParser()
  const parse = text => ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let source = parse(content)
  if (source.parseDiagnostics.length) {
    if (!separatorsOnly) return [] // compilation reports syntax errors
    // Edit and MultiEdit can supply adjacent children without their enclosing element.
    const fragment = parse('<>' + content + '</>')
    if (!fragment.parseDiagnostics.length) source = fragment
  }
  const foreign = new Set()
  const imports = new Map()
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || statement.importClause?.isTypeOnly) continue
    const pkg = statement.moduleSpecifier.text
    if (separatorsOnly && !/^@qijenchen\/design-system(?:\/|$)/.test(pkg)) {
      const clause = statement.importClause
      if (clause?.name) foreign.add(clause.name.text)
      if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const spec of clause.namedBindings.elements) foreign.add(spec.name.text)
      }
    }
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
    if (ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isEnumDeclaration(n) || ts.isModuleDeclaration(n)) bind(scope, n.name, separatorsOnly && ts.isFunctionDeclaration(n) ? n : null)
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
  if (imports.size || separatorsOnly) bindings(source, source, source)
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
  // Class names a template literal always writes. A `${...}` part is unknown, so a name glued to it does not count,
  // unless every branch is empty or starts with a space (`truncate${wide ? ' me-2' : ''}`).
  const spaced = n => ts.isConditionalExpression(n) ? spaced(n.whenTrue) && spaced(n.whenFalse) : ts.isParenthesizedExpression(n) ? spaced(n.expression) : /^(?:\s|$)/.test(str(n) ?? '-')
  const classText = n => n && ts.isTemplateExpression(n) ? n.templateSpans.reduce((text, span) => text + (spaced(span.expression) ? ' ' : '\u0000') + span.literal.text, n.head.text) : str(n)
  const findings = []
  function add(node, rule, fix, advisory = false) {
    if (advisory && !includeAdvisories) return
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1
    findings.push({ file, line, rule, fix, advisory })
  }
  if (inlineActions) {
    // Only what the spec names for any product: a button inside a DS row / in a field or row slot, and a hand-made close button.
    // A swatch, a reaction pill or a card's own icon button is a native icon-only button too, but not an inline action, so it is not listed.
    for (const { node, icon, native, host, slot } of inlineActionButtons(ts, source, tag => imported(tag) ?? tag.getText()).found) {
      if (imported(host) === 'SidebarGroupLabel') add(node, 'sidebar-group-label-button', '側欄分組標題截成一行，裡面的按鈕會被擠到下一行。改用 SidebarGroupAction，寫在 SidebarGroupLabel 後面。', true)
      else if (imported(host) || imported(slot?.host)) add(node, 'inline-action-button', '列、標籤與輸入框裡的圖示鈕用元件自己的 inlineActions、endAction 或 onRemove；要自己排就放 ItemInlineActionButton，不放 Button 或 <button>。', true)
      else if (native && /^(?:X|XIcon)$/.test(icon)) add(node, 'hand-made-close', '關閉鈕用 <Button iconOnly dismiss>，標籤與輸入框裡的用 onRemove 或 endAction。', true)
    }
    if (nothingElse) return findings
  }
  // C17 (BL-628 / BL-654). Follow rendered siblings, not button names in callbacks or overlay contents.
  if (separatorsOnly) {
    const tagName = n => {
      const tag = opening(n)?.tagName
      if (!tag) return ''
      return imported(tag) ?? tag.getText(source).replace(/^DS\./, '')
    }
    function literal(test) {
      const x = unwrapValue(test)
      if (!x) return
      if (x.kind === ts.SyntaxKind.TrueKeyword) return true
      if (x.kind === ts.SyntaxKind.FalseKeyword || x.kind === ts.SyntaxKind.NullKeyword) return false
      if (ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.ExclamationToken) {
        const base = literal(x.operand)
        if (base !== undefined) return !base
      }
      if (ts.isIdentifier(x)) {
        const decl = bindingOf(x)
        if (decl && ts.isVariableDeclaration(decl) && (decl.parent.flags & ts.NodeFlags.Const)) {
          const value = unwrapValue(decl.initializer)
          if (value?.kind === ts.SyntaxKind.TrueKeyword || value?.kind === ts.SyntaxKind.FalseKeyword) return value.kind === ts.SyntaxKind.TrueKeyword
        }
      }
    }
    const inactive = n => ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && literal(n.left) === false
    function keyOf(x) {
      if (ts.isIdentifier(x)) return x.text
      if (ts.isPropertyAccessExpression(x) && !x.questionDotToken) {
        const parent = keyOf(x.expression)
        if (parent) return parent + '.' + x.name.text
      }
    }
    function roots(n) {
      const expr = unwrapValue(n)
      if (!expr || inactive(expr) || (ts.isJsxText(expr) && !expr.text.trim()) || (ts.isStringLiteralLike(expr) && !expr.text.trim())) return []
      if (ts.isJsxFragment(expr)) return expr.children.flatMap(roots)
      if (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return roots(expr.right)
      return [expr]
    }
    function action(n, local = true, permit = () => true) {
      if (!n) return false
      if (ts.isConditionalExpression(n)) return action(unwrapValue(n.whenTrue), local) && action(unwrapValue(n.whenFalse), local)
      const tag = opening(n)?.tagName
      if (!tag) return false
      if (ts.isIdentifier(tag) && tag.text === 'button') return true
      const id = tagName(n)
      const bound = ts.isIdentifier(tag) && bindingOf(tag)
      if (bound && local) {
        let fn = ts.isFunctionDeclaration(bound) ? bound : unwrapValue(bound.initializer)
        if (fn && ts.isCallExpression(fn) && /^(?:React\.)?memo$/.test(fn.expression.getText(source))) {
          const id = ts.isIdentifier(fn.expression) ? fn.expression : fn.expression.expression
          if (bindingOf(id) !== undefined) return false
          fn = unwrapValue(fn.arguments[0])
        }
        if (fn && ts.isIdentifier(fn)) return /^(?:Button|ButtonGroup|SegmentedControl)$/.test(imported(fn) ?? '')
        if (!fn || !(ts.isFunctionDeclaration(fn) || ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) || !fn.body) return false
        let body = fn.body
        if (ts.isBlock(body)) {
          const last = body.statements.at(-1)
          if (!last || !ts.isReturnStatement(last) || !body.statements.slice(0, -1).every(s =>
            ts.isVariableStatement(s) || ts.isExpressionStatement(s) ||
            (ts.isIfStatement(s) && !s.elseStatement && ts.isReturnStatement(s.thenStatement) && s.thenStatement.expression?.kind === ts.SyntaxKind.NullKeyword))) return false
          for (const statement of body.statements) {
            if (ts.isIfStatement(statement) && !permit(statement.expression, false)) return false
          }
          body = last.expression
        }
        const value = unwrapValue(body)
        return action(value, false)
      }
      if (ts.isIdentifier(tag) && (bound !== undefined || (!local && foreign.has(id)))) return false
      if (/^(?:button|(?:[A-Z][\w$]*)?Button(?:Group)?|SegmentedControl)$/.test(id)) return true
      if (!ts.isJsxElement(n)) return false
      const kids = n.children.flatMap(roots)
      if (/^[A-Za-z]*Trigger$/.test(id)) {
        const asChild = prop(n, 'asChild')
        if (asChild?.kind === ts.SyntaxKind.FalseKeyword || (!local && !asChild)) return false
        return kids.length === 1 && action(kids[0], local)
      }
      if (!/^(?:Tooltip|InfoTooltip|HoverCard|Popover|DropdownMenu)$/.test(id)) return false
      const triggers = kids.filter(k => /Trigger$/.test(tagName(k)))
      if (triggers.length) return triggers.length === 1 && action(triggers[0], local)
      return kids.length === 1 && action(kids[0], local)
    }
    // Adjacent JSX branches may be mutually exclusive. Compare simple predicates
    // inside this one sibling list only. Never equate two calls by source text.
    function compatible(left, right, parent) {
      const predicates = new Map()
      function allow(test, yes) {
        const x = unwrapValue(test)
        if (ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.ExclamationToken) return allow(x.operand, !yes)
        if (yes && ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return allow(x.left, true) && allow(x.right, true)
        const value = literal(x)
        if (value !== undefined) return value === yes
        const key = keyOf(x)
        if (!key) return true
        if (predicates.has(key)) return predicates.get(key) === yes
        predicates.set(key, yes)
        return true
      }
      for (let child of [left, right]) {
        while (child && child !== parent) {
          const p = child.parent
          if (ts.isBinaryExpression(p) && child === p.right && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && !allow(p.left, true)) return false
          if (ts.isConditionalExpression(p) && !allow(p.condition, child === p.whenTrue)) return false
          child = p
        }
      }
      return action(left, true, allow)
    }
    function adjacent(n, sep, parent) {
      if (!n) return false
      if (ts.isConditionalExpression(n)) return adjacent(unwrapValue(n.whenTrue), sep, parent) || adjacent(unwrapValue(n.whenFalse), sep, parent)
      return compatible(n, sep, parent)
    }
    function marked(sep) {
      let child = sep
      while (child.parent && !ts.isJsxElement(child.parent) && !ts.isJsxFragment(child.parent)) child = child.parent
      const siblings = child.parent?.children
      if (!siblings) return false
      for (let i = siblings.indexOf(child) - 1; i >= 0; i--) {
        const prev = siblings[i]
        if ((ts.isJsxText(prev) && !prev.text.trim()) || (ts.isJsxExpression(prev) && str(unwrapValue(prev))?.trim() === '')) continue
        if (!ts.isJsxExpression(prev) || prev.expression) break
        if (/^\{\s*\/\*\s*@separator-geometry-ok:[ \t]*(?!\*\/)[^\s*](?:(?!\*\/)[^\n])*\*\/\s*\}$/.test(prev.getText(source))) return true
      }
      return false
    }
    const seen = new WeakSet()
    function inspect(n) {
      if (inactive(n)) return
      if (ts.isJsxElement(n)) {
        const tag = n.openingElement.tagName
        const decl = ts.isIdentifier(tag) && bindingOf(tag)
        const target = decl && (ts.isFunctionDeclaration(decl) ? decl : unwrapValue(decl.initializer))
        if (target && (ts.isFunctionLike(target) && !target.parameters.length)) return
      }
      if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
        const siblings = n.children.flatMap(roots)
        for (const [i, item] of siblings.entries()) {
          const options = ts.isConditionalExpression(item) ? [item.whenTrue, item.whenFalse].flatMap(roots) : [item]
          for (const sep of options) {
            if (tagName(sep) !== 'Separator') continue
            const tag = opening(sep).tagName
            if (ts.isIdentifier(tag) && (foreign.has(tag.text) || bindingOf(tag) !== undefined)) continue
            const attr = opening(sep).attributes.properties.findLast(a => ts.isJsxAttribute(a) && a.name.text === 'orientation')
            if (!attr || str(unwrapValue(attr.initializer)) === 'horizontal') continue
            if (seen.has(sep) || marked(sep)) continue
            if (!adjacent(siblings[i - 1], sep, n) && !adjacent(siblings[i + 1], sep, n)) continue
            seen.add(sep)
            add(sep, 'C17', 'ButtonDivider')
          }
        }
      }
      ts.forEachChild(n, inspect)
    }
    inspect(source)
    return findings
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
  // Fragments and plain layout wrappers are transparent. Never merge conditional
  // branches, or the narrow and wide copies of one action (hidden md:flex).
  function primaryButtons(n) {
    const c = unwrapValue(n)
    if (!c) return []
    if (ts.isJsxFragment(c)) return c.children.flatMap(primaryButtons)
    if (!opening(c)) return []
    const tag = name(c) ?? opening(c).tagName.text
    const cls = attr(c, 'className')
    if (prop(c, 'hidden') || /(?:^|[\s:])hidden(?:\s|$)/.test(str(prop(c, 'className')) ?? '')) return []
    if (name(c) === 'Button') return str(prop(c, 'variant')) === 'primary' ? [c] : []
    if (!ts.isJsxElement(c) || !actionWrapper.test(tag ?? '') || (cls && str(prop(c, 'className')) === null)) return []
    return c.children.flatMap(child => {
      const render = tag === 'ToolbarItem' && unwrapValue(child)
      return primaryButtons(render && ts.isArrowFunction(render) && !ts.isBlock(render.body) ? render.body : child)
    })
  }
  // A component inside the text may already provide the full text.
  const plainText = n => !ts.forEachChild(n, function other(c) {
    const tag = opening(c)?.tagName
    return Boolean(tag && !/^[a-z]/.test(tag.getText(source)) && name(c) !== '$icon') || ts.forEachChild(c, other)
  })
  // BL-712. C26 also checks unbound snippets. Here use the actual DS binding,
  // resolve visible labels and guard the default only for ordinary text buttons.
  const exemptions = uiExemptions(ts, source)
  const markers = exemptions.filter(m => m.kind === 'footer-cancel-variant-ok')
  // A hand-made field or dialog the components cannot cover (e.g. the browser's own full screen) keeps with a reason on that line or alone on the line above. An empty reason, or one for the whole file, does not count.
  const keptLines = new Set(content.includes('@ds-misuse-allow') ? exemptLines(ts, source, MISUSE_REASON) : [])
  const kept = n => keptLines.has(source.getLineAndCharacterOfPosition(n.getStart(source)).line + 1)
  const addUnlessKept = (n, rule, fix) => {
    if (!kept(n)) add(n, rule, `${fix}(有理由保留:上一行寫 @ds-misuse-allow: <理由>)`)
  }
  const cancel = /^(?:Cancel|取消)$/i
  const attr = (n, key) => opening(n).attributes.properties.findLast(p => ts.isJsxSpreadAttribute(p) || p.name.text === key)
  function inline(n) {
    return ts.isJsxElement(n) && /^(?:b|i|strong|em|span)$/.test(opening(n).tagName.text)
  }
  function caption(n) {
    n = unwrapValue(n)
    if (!n) return ''
    if (ts.isJsxText(n)) return /[\r\n]/.test(n.text) && !n.text.trim() ? '' : n.text
    if (inline(n)) {
      const attrs = opening(n).attributes.properties
      const hidden = prop(n, 'hidden')
      if (attrs.length === 1 && hidden && (ts.isJsxAttribute(hidden) || hidden.kind === ts.SyntaxKind.TrueKeyword)) return ''
      if (attrs.length) return null
    } else if (!ts.isJsxFragment(n)) return str(n)
    return captionParts(n)
  }
  function captionParts(n) {
    const parts = n.children.map(caption)
    return parts.includes(null) ? null : parts.join('')
  }
  function matches(n, label) {
    n = unwrapValue(n)
    const text = caption(n)
    if (text !== null) return label.test(text.trim())
    if (ts.isConditionalExpression(n)) return matches(n.whenTrue, label) || matches(n.whenFalse, label)
    if (ts.isBinaryExpression(n)) return matches(n.right, label) ||
      (n.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken && matches(n.left, label))
    if (ts.isCallExpression(n)) return n.arguments.some(a => matches(a, label))
    if (ts.isPropertyAccessExpression(n)) return label.test(n.name.text)
    if (ts.isElementAccessExpression(n)) return label.test(str(unwrapValue(n.argumentExpression)) ?? '')
    return (ts.isJsxElement(n) || ts.isJsxFragment(n)) && n.children.some(c => matches(c, label))
  }
  function allowed(n, expected) {
    n = unwrapValue(n)
    if (!n) return false
    if (ts.isConditionalExpression(n)) return allowed(n.whenTrue, expected) && allowed(n.whenFalse, expected)
    return expected === false ? n.kind === ts.SyntaxKind.FalseKeyword : str(n) === expected
  }
  // Pair branches only for one shared variable and two completely known labels.
  // Calling the same function twice does not guarantee the same result.
  function selectedVariant(button, variant, label) {
    if (!variant || !ts.isConditionalExpression(variant) || !ts.isIdentifier(variant.condition)) return variant
    let n = button
    do {
      const parts = n.children.filter(c => caption(c)?.trim() !== '')
      if (parts.length !== 1) return variant
      n = unwrapValue(parts[0])
    } while (ts.isJsxFragment(n) || (inline(n) && !opening(n).attributes.properties.length))
    if (!ts.isConditionalExpression(n) || !ts.isIdentifier(n.condition) || n.condition.text !== variant.condition.text) return variant
    const yes = caption(n.whenTrue)
    const no = caption(n.whenFalse)
    if (yes === null || no === null || label.test(yes.trim()) === label.test(no.trim())) return variant
    return label.test(yes.trim()) ? variant.whenTrue : variant.whenFalse
  }
  function checkFooter(button) {
    if (!ts.isJsxElement(button) || /^[a-z]/.test(opening(button).tagName.text ?? '')) return
    for (let p = button.parent; p; p = p.parent) {
      const owner = name(p)
      if (!owner || !actions.has(owner) || owner === 'BulkActionBar' || /^[a-z]/.test(opening(p).tagName.text ?? '')) continue
      const text = captionParts(button)
      const has = label => text === null ? matches(button, label) : label.test(text.trim())
      // C26's file-wide skip must never hide an unrelated second violation.
      const label = (owner === 'DialogFooter' || owner === 'SheetFooter') && has(cancel)
        ? cancel : /^(?:Cancel|取消|Back|返回|Close|關閉)$/i
      if (label !== cancel && (!markerPresent || !has(label))) continue
      if (attr(button, 'variant')) {
        if (allowed(selectedVariant(button, prop(button, 'variant'), label), 'tertiary')) return
      } else if (!attr(button, 'iconOnly') || allowed(prop(button, 'iconOnly'), false)) return
      const line = source.getLineAndCharacterOfPosition(button.getStart()).line + 1
      const marker = markers.find(m => !m.used && m.line === line) ?? markers.find(m => !m.used && m.line === line - 1)
      if (marker?.reason && !marker.used) {
        marker.used = true
        onFooterExemption?.({ line, reason: marker.reason })
      } else add(button, 'footer-cancel-variant', '頁尾的取消、返回、關閉鈕:只是離開 → 寫 variant="tertiary"(一般文字鈕也可以不寫);代表做完了(流程最後一步)→ 留著 primary,字改成「完成」「Done」「知道了」(button.spec.md「離開、做完、往前」)。例外用 @footer-cancel-variant-ok: 加具體理由,限同一行或正上方一行。')
      return
    }
  }
  // BL-654. A C25 reason covers one control, never its siblings. Look at
  // comment trivia only, so examples in strings or JSX text cannot opt out.
  const reasons = exemptions.filter(m => m.kind === 'dropdown-item-control-ok')
  function exemptMenuControl(node) {
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1
    const reason = reasons.find(r => !r.used && r.line === line) ??
      reasons.find(r => !r.used && r.line === line - 1)
    if (!reason) return false
    reason.used = true
    if (!reason.reason) return false
    onMenuExemption?.({ line, reason: reason.reason })
    return true
  }
  // A row reason covers that line (or the line below it): one row can break two of the same table's rules.
  const rowReasons = exemptions.filter(m => m.kind === 'row-parts-ok')
  function exemptRowPart(node) {
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1
    const reason = rowReasons.find(r => r.line === line) ?? rowReasons.find(r => r.line === line - 1)
    if (reason) reason.used = true
    return Boolean(reason?.reason)
  }
  // C25 owns literal tags and their product debt fingerprints. The same
  // consumer AST covers aliases and sites masked by the old file-wide escape.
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
        // A filter predicate, unlike map or a rendered closure, cannot supply a child.
        if (ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression) &&
            ['filter', 'some', 'every', 'find', 'findIndex'].includes(call.expression.name.text)) return
      }
      const owner = name(parent)
      if (owner === 'MenuItem') return
      if (!owner || !dropdownItem.test(owner)) continue
      const row = opening(parent).tagName
      if (ts.isIdentifier(row) && /^[a-z]/.test(row.text)) return
      if (localMenuReasons && exemptMenuControl(node)) return
      // This general marker cannot waive the former U2 check on nested DS switches; that takes @dropdown-item-control-ok.
      if (kept(node) && !localMenuReasons && (tag !== 'Switch' || owner === 'DropdownMenuItem')) return
      if (!localMenuReasons && !kept(node) && file.endsWith('.tsx') &&
          dropdownItem.test(row.getText(source).replace(/^DS\./, '')) &&
          /^(?:button|(?:DS\.)?(?:Switch|Checkbox|[a-zA-Z0-9]*Button))$/.test(id.getText(source)) &&
          !/<\/?(?:DS\.)?DropdownMenu(?:Item|CheckboxItem|RadioItem|SubTrigger)\b/.test(content.slice(row.end, id.pos))) return
      add(node, 'dropdown-item-control', '下拉選單每列只保留一個互動單位。開關外觀用 DropdownMenuCheckboxItem indicator="switch"。特例在該控制項同一行或正上方註明 @dropdown-item-control-ok: 與具體理由。')
      return
    }
  }
  // Can this value draw something the file does not show? Follow both sides of a condition and the result of `.map(`.
  function opaque(value) {
    const x = unwrapValue(value)
    if (!x) return false
    if (ts.isConditionalExpression(x)) return opaque(x.whenTrue) || opaque(x.whenFalse)
    if (ts.isBinaryExpression(x)) {
      const op = x.operatorToken.kind
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) return opaque(x.right)
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) return opaque(x.left) || opaque(x.right)
      return false
    }
    if (ts.isIdentifier(x)) return x.text !== 'undefined'
    if (ts.isPropertyAccessExpression(x)) return /children|content|body|render/i.test(x.name.text)
    if (ts.isElementAccessExpression(x)) return true
    if (ts.isCallExpression(x)) {
      const fn = ts.isPropertyAccessExpression(x.expression) && x.expression.name.text === 'map' ? unwrapValue(x.arguments[0]) : null
      return !fn || !ts.isArrowFunction(fn) || (!ts.isBlock(fn.body) && opaque(fn.body))
    }
    return false
  }
  // Every tag drawn below this element. null = something here cannot be read (a call, {children}, a component of the app).
  function drawnTags(n) {
    const tags = []
    let unknown = false
    ts.forEachChild(n, function walk(c) {
      if (ts.isJsxAttribute(c)) return
      if (ts.isJsxExpression(c) && c.expression) {
        if (opaque(c)) unknown = true
      }
      if (opening(c)) {
        const tag = opening(c).tagName
        if (!name(c) && !/^[a-z]/.test(tag.getText(source))) unknown = true
        tags.push(name(c) ?? tag.getText(source))
      }
      ts.forEachChild(c, walk)
    })
    return { tags, unknown }
  }
  const spread = n => opening(n).attributes.properties.some(p => ts.isJsxSpreadAttribute(p))
  const swallowOnly = /^\(?\s*(\w+)(?:\s*:\s*[\w.<>[\]|, ]+)?\s*\)?\s*=>\s*\{?\s*(?:\1\.(?:stopPropagation|preventDefault)\(\)\s*;?\s*)+\}?$/
  function checkHandmade(n, tag) {
    const raw = opening(n).tagName.getText(source)
    if (tag === 'DialogContent' && ts.isJsxElement(n) && !spread(n) && !attr(n, 'aria-label') && !attr(n, 'aria-labelledby')) {
      const { tags, unknown } = drawnTags(n)
      if (!unknown && !tags.some(t => t === 'DialogTitle' || t === 'DialogPaneHeader')) {
        add(n, 'dialog-title', '對話框要有 <DialogTitle>，讀屏才念得出它是什麼。畫面不顯示標題時用 VisuallyHidden 包住(dialog.spec.md「A11y 預設」)。')
      }
    }
    if (tag === 'FieldLabel' && ts.isJsxElement(n)) {
      const last = n.children.filter(c => !ts.isJsxText(c) || c.text.trim()).at(-1)
      const text = last && (ts.isJsxText(last) ? last.text : ts.isJsxElement(last) && opening(last).tagName.getText(source) === 'span' ? captionParts(last) ?? '' : str(unwrapValue(last)) ?? '')
      if (/[*＊]\s*$/.test(text ?? '')) add(n, 'label-required-star', '必填星號由元件畫。拿掉手打的 *，改寫 <Field required>(field.spec.md「Required 星號」)。')
    }
    if (/^\+?[1-9]\d*$/.test(prop(n, 'tabIndex')?.getText(source).replace(/["'`]/g, '') ?? '')) {
      add(n, 'positive-tab-index', '拿掉大於 0 的 tabIndex，Tab 順序照畫面順序排；只給程式聚焦時寫 tabIndex={-1}(ux-audit「Phase 1」Tab order)。')
    }
    if (tag || !/^[a-z]/.test(raw)) return
    if ((raw === 'button' || raw === 'a') && !spread(n) && !attr(n, 'style')) {
      // Any other focus, group or peer style, here or on an ancestor, may draw the replacement ring. Decide a bare removal only.
      let drawnOutside = false
      for (let p = n.parent; p; p = p.parent) if (opening(p) && /focus/.test(attr(p, 'className')?.getText(source) ?? '')) drawnOutside = true
      const classes = (str(prop(n, 'className')) ?? '').split(/\s+/)
      if (!drawnOutside && classes.some(c => /^(?:focus(?:-visible)?:)?outline-none$/.test(c)) &&
          !classes.some(c => /focus/.test(c) && !/^focus(?:-visible)?:outline-none$/.test(c)) &&
          prop(n, 'tabIndex')?.getText(source) !== '-1') {
        add(n, 'focus-ring-removed', '拿掉 outline-none，鍵盤焦點框由全域樣式畫；一般按鈕直接用 <Button>(ux-audit「Phase 1」Focus visible ring)。')
      }
    }
    // A transparent input is the typing cell of a composed control (a tag field, a document title), not a bare field.
    // An input that is always hidden (e.g. the account name a password manager reads) has no component to replace it.
    // `hidden={!editing}`, `hidden md:block` and `focus:not-sr-only` show it again, so they are judged like any other input.
    const always = name => attr(n, name) && (!attr(n, name).initializer || /^["']?true["']?$/.test(prop(n, name)?.getText(source) ?? ''))
    const inputClass = (classText(prop(n, 'className')) ?? '').split(/\s+/)
    const shownAgain = inputClass.some(c => /:(?:block|inline|inline-block|flex|inline-flex|grid|inline-grid|table|contents|flow-root|list-item|not-sr-only)$/.test(c))
    const hiddenInput = always('hidden') || (!shownAgain &&
      (inputClass.includes('hidden') || (inputClass.includes('sr-only') && always('aria-hidden'))))
    if (raw === 'input' && !hiddenInput && !spread(n) && !attr(n, 'ref') && !/(?:^|\s)bg-transparent(?:\s|$)/.test(attr(n, 'className')?.getText(source).replace(/[`"'{}]/g, ' ') ?? '') && !content.includes('fieldWrapperStyles')) {
      const type = prop(n, 'type')
      if (!attr(n, 'type') || textInputs.has(str(type))) addUnlessKept(n, 'raw-input', '文字輸入用 <Input>、<NumberInput> 或 <DatePicker>，有標籤時外面包 <Field>(build-ui-canonicals.md「Input 欄位」列)。')
    }
    if (/^(?:alert)?dialog$/.test(str(prop(n, 'role')) ?? '')) {
      for (let p = n; p; p = p.parent) {
        const cls = opening(p) ? classText(prop(p, 'className')) ?? '' : ''
        if (/(?:^|\s)fixed(?:\s|$)/.test(cls) && /(?:^|\s)inset-0(?:\s|$)/.test(cls)) {
          addUnlessKept(n, 'raw-dialog', '遮罩加對話框用 <Dialog> 與 <DialogContent>，焦點圈、Esc 與返回焦點由元件處理(build-ui-canonicals.md「確認對話框」列)。')
          break
        }
      }
    }
    const click = prop(n, 'onClick')
    if (click && /^(?:div|span|p|li|section|article|img|td)$/.test(raw) && !spread(n) &&
        !attr(n, 'role') && !attr(n, 'tabIndex') && !attr(n, 'onKeyDown') && !attr(n, 'aria-hidden') &&
        !swallowOnly.test(click.getText(source).trim())) {
      // A wrapper around real controls or app components may only widen their hit area. Decide plain text and images only.
      // `{view}` can hold anything, so a wrapper around it is not decided either.
      const { tags, unknown } = drawnTags(n)
      const text = raw === 'img' || (ts.isJsxElement(n) && n.children.some(c => ts.isJsxText(c) ? c.text.trim() : !ts.isJsxExpression(c) || c.expression))
      if (text && !unknown && tags.every(t => t === '$icon' || /^(?:b|i|em|strong|span|p|img|br|small|h[1-6])$/.test(t))) {
        add(n, 'click-without-button', '可點的東西要能用鍵盤按到。改用 <Button variant="text">，或整列可點時用 MenuItem 家族(product-ui-audit「Check 6.2」)。')
      }
    }
  }
  const reportedPrimary = new Set()
  function visit(n, inRow = false, inCell = false, inTitle = false) {
    // JSX passed as props (e.g. startIcon) has its own contract, not that of the host.
    if (ts.isJsxAttribute(n)) {
      if (!n.initializer || !ts.isJsxExpression(n.initializer)) return
      inRow = false
      inCell = false
      inTitle = false
    }
    if (cell(n)) inCell = true
    if (opening(n)) {
      const tag = name(n)
      if (footerUsage && tag === 'Button') checkFooter(n)
      if (shadowedMenuTags && !tag) {
        const id = opening(n).tagName
        const root = ts.isPropertyAccessExpression(id) ? id.expression : id
        const original = ts.isIdentifier(root) && imports.get(root.text)
        // Only neutralize a value proven to be shadowed. Unknown imports,
        // malformed edit fragments and unrelated controls keep C25's verdict.
        const member = root === id ? original : original === '$ds' && id.name.text
        if ((member === 'Switch' || dropdownItem.test(member)) && bindingOf(root) !== undefined) {
          shadowedMenuTags.push(root.getStart())
          if (ts.isJsxElement(n)) shadowedMenuTags.push(n.closingElement.tagName.getStart())
        }
      }
      if (menuChecks) checkMenuControl(n, tag)
      if (menuOnly) return ts.forEachChild(n, child => visit(child))
      checkHandmade(n, tag)
      // button.spec.md: one primary per action area. Two sibling buttons in one plain row are the same area.
      if (ts.isJsxElement(n) && !actions.has(tag) && !titleRows.has(tag) && actionWrapper.test(tag ?? opening(n).tagName.getText(source))) {
        const row = n.children.filter(c => opening(c) && name(c) === 'Button').flatMap(primaryButtons)
        if (row.length > 1 && !reportedPrimary.has(row[1]) && reportedPrimary.add(row[1])) add(row[1], 'primary-per-action', '同一操作區只保留一個主要動作，其他按鈕使用次要樣式。')
      }
      if (ts.isJsxElement(n) && (actions.has(tag) || titleRows.has(tag))) {
        const slot = titleRows.has(tag) && prop(n, 'actions')
        const primary = [...n.children, ...(slot ? [slot] : [])].flatMap(primaryButtons)
        // A Toolbar inside a title row is the same action area. Report it once.
        if (primary.length > 1 && !reportedPrimary.has(primary[1]) && reportedPrimary.add(primary[1])) add(primary[1], 'primary-per-action', '同一操作區只保留一個主要動作，其他按鈕使用次要樣式。')
      }
      if (overlays.has(tag) && str(prop(n, 'data-density'))) add(n, 'overlay-density', '浮層沿用觸發點密度，必要時只指定一個設計軸。')
      const asChild = prop(n, 'asChild')
      if (controlRows.has(tag)) inRow = Boolean(asChild && (ts.isJsxAttribute(asChild) || asChild.kind === ts.SyntaxKind.TrueKeyword))
      if (tag === 'ItemIcon' || tag === 'Button') inRow = false
      const cls = classText(prop(n, 'className')) ?? ''
      // Layers and durations are decided by findLayerMotionIssues (BL-732). Only movement without a
      // reduced-motion variant stays a hint: whether it needs one depends on how far the element moves.
      if (/(?:^|[\s:])(?:transition-(?:all|transform)|animate-(?!spin|pulse|none)\S+)(?:\s|$)/.test(cls) && !/motion-(?:safe|reduce):/.test(cls)) {
        add(n, 'motion-review', '會移動或縮放的動效，使用者要求減少動態時不播：過渡加 motion-reduce:transition-none，關鍵影格動畫寫 motion-safe:animate-…。', true)
      }
      const size = prop(n, 'size')
      if (inRow && tag === '$icon' && ((size && (ts.isNumericLiteral(size) || /^\d+$/.test(str(size) ?? ''))) || /(?:^|\s)size-(?:\d+(?:\.\d+)?|\[\d+(?:\.\d+)?(?:px|rem|em)\])(?:\s|$)/.test(cls))) {
        add(n, 'row-icon', '自組列的前綴圖示用 ItemIcon，讓列尺寸決定圖示大小。')
      }
      // A measurement in one cell must not exempt its siblings.
      if (inCell && (tag === 'TruncatedText' || tag === 'Tooltip' || tag === 'TooltipTrigger' ||
          (hasTruncationHook && prop(n, 'ref')))) inCell = false
      if (titleRows.has(tag)) inTitle = true
      else if (tag || !/^(?:div|span|section|p|h[1-6])$/.test(opening(n).tagName.text) || (hasTruncationHook && prop(n, 'ref'))) inTitle = false
      // The title is a heading element or carries a title text style. Other text in the row is out of scope.
      if (inTitle && /(?:^|\s)truncate(?:\s|$)/.test(cls) && !attr(n, 'ref') && plainText(n) &&
          (/^h[1-6]$/.test(opening(n).tagName.text) || (/^(?:div|span|p)$/.test(opening(n).tagName.text) && /(?:^|\s)(?:font-medium|text-h[1-6])(?:\s|$)/.test(cls)))) {
        add(n, 'truncated-label', '標題列的標題截斷時要能讀到全文。用 <TruncatedText display="block"> 包住標題文字(行內版放在區塊標題裡量不到有沒有截斷)。')
      }
      if (inCell && ['span', 'div', 'p'].includes(opening(n).tagName.text) &&
          /(?:^|\s)truncate(?:\s|$)/.test(cls) && !prop(n, 'ref')) {
        add(n, 'truncated-label', '自訂儲存格截斷時要能讀到全文。純文字直接回傳值，或用 TruncatedText。')
      }
      if (rowParts && ts.isJsxElement(n)) {
        for (const issue of rowPartIssues(ts, n, p => name(p) ?? '')) {
          if (!exemptRowPart(issue.at)) add(issue.at, `row-${issue.kind}`, `${ROW_FIX[issue.kind]}（item-anatomy.spec.md「列的上下留白」）特例在那一行或正上方一行註明 @row-parts-ok: 與具體理由。`)
        }
      }
      if (tag === 'InlineEdit') {
        const render = prop(n, 'renderRead')
        if (render && (ts.isArrowFunction(render) || ts.isFunctionExpression(render))) {
          const date = ts.isBlock(render.body) ? returnedDate(render.body) : readDate(render.body)
          if (date) add(date, 'inline-date', '日期檢視沿用 DatePicker 的 mode="view"。')
        }
      }
    }
    ts.forEachChild(n, child => visit(child, inRow, inCell, inTitle))
  }
  visit(source)
  for (const marker of markers) if (!marker.used) findings.push({
    file, line: marker.line, rule: 'footer-cancel-exemption', advisory: false,
    fix: '頁尾按鈕豁免需寫具體理由，並限同一行或正上方一行。已修正時請移除。',
  })
  for (const { line, used } of reasons) {
    if (!used) findings.push({ file, line, rule: 'dropdown-item-control', advisory: false,
      fix: '這處 @dropdown-item-control-ok 沒有對應到違規的控制項，請移除或移到該處。' })
  }
  if (rowParts) for (const { line, used } of rowReasons) {
    if (!used) findings.push({ file, line, rule: 'row-parts-exemption', advisory: false, fix: '這處 @row-parts-ok 沒有對應到不合規格的列，請移除或移到該列。' })
  }
  return findings
}

// Lines whose real comments match. Strings and JSX text never count.
function exemptLines(ts, source, pattern) {
  const text = source.text, comments = new Map()
  ;(function look(n) {
    if (n.kind > ts.SyntaxKind.LastToken) { for (const child of n.getChildren(source)) look(child); return }
    if (ts.isJsxText(n)) return
    const start = n.getStart(source), collect = (pos, end) => { if (end <= start) comments.set(pos, end) }
    ts.forEachLeadingCommentRange(text, n.pos, collect)
    ts.forEachTrailingCommentRange(text, n.pos, collect)
  })(source)
  let code = text
  for (let [pos, end] of comments) {
    // The braces of `{/* … */}` belong to the comment: a closing brace left on its last line is not the next line of code.
    const before = /\{\s*$/.exec(text.slice(0, pos)), after = /^\s*\}/.exec(text.slice(end))
    if (before && after) { pos = before.index; end += after[0].length }
    code = code.slice(0, pos) + text.slice(pos, end).replace(/[^\n]/g, ' ') + code.slice(end)
  }
  const raw = text.split('\n'), rows = code.split('\n'), lines = []
  for (const [pos, end] of comments) {
    const found = pattern.exec(text.slice(pos, end))
    if (!found) continue
    let row = source.getLineAndCharacterOfPosition(pos + found.index + found[0].lastIndexOf('@')).line
    // Alone on its line: it covers the next line of code, past the rest of the comment. The consumer write check reads it the same way.
    if (!/[^\s{}]/.test(rows[row])) { row++; while (row < raw.length - 1 && !rows[row].trim() && raw[row].trim()) row++ }
    lines.push(row + 1)
  }
  return lines
}

// BL-842. Mistakes that can be read from the text for certain. Every rule was run over the DS and a real product first and kept only with no wrong hit.
// The same rule in a form the text cannot settle (a hidden loading branch, a dot from another file) stays with the screen review.
const dotTone = /(?:^|\s)bg-(?:success|error|warning|info|status-[a-z-]+)(?:-(?:emphasis|text))?(?=\s|$)/
const dotSize = /(?:^|\s)(?:size-(?:1|1\.5|2|2\.5|3)|h-(?:1|1\.5|2|2\.5|3)\s+w-(?:1|1\.5|2|2\.5|3)|w-(?:1|1\.5|2|2\.5|3)\s+h-(?:1|1\.5|2|2\.5|3))(?=\s|$)/
const shownName = /^(?:label|title|name|text|children|header|content)$/ // what a reader sees when an example is written as data
const placeholder = /^(?:Option|Item|Label|Choice|選項|項目)\s?[A-Z1-9]$/
export function findPlainMistakes(file, content, loadParser = () => requireTool('typescript'), { ds = false } = {}) {
  const issues = [], story = /\.stories\.[jt]sx$/.test(file)
  if (!ds) {
    // Only the notice at the top of a file. `MIT OR GPL-3.0` lets the product take the MIT side.
    const head = (/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*\n))+/.exec(content)?.[0] ?? '').slice(0, 4000)
    const spdx = /SPDX-License-Identifier:\s*([^\n*]+)/.exec(head)?.[1]
    if ((spdx && /\bA?GPL-/.test(spdx) && !/\bOR\b/.test(spdx)) || (!spdx && /GNU (?:Affero )?General Public License/i.test(head) && !/dual[- ]licensed/i.test(head))) {
      issues.push({ file, line: head.slice(0, head.search(/\bA?GPL-|GNU (?:Affero )?General Public License/i)).split('\n').length, rule: 'copied-license', fix: '這個檔標了 GPL,放進產品會要求整個產品公開原始碼。換成 MIT、Apache、BSD 的套件,或自己重寫。' })
    }
  }
  if (!/\.[jt]sx$/.test(file)) return issues
  if (!/rounded-full|whitespace-nowrap|size=\{\d+\}|CircularProgress|<Avatar/.test(content) && !story && !(ds && content.includes('lucide-react'))) return issues
  const ts = loadParser(), source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  if (source.parseDiagnostics.length) return issues
  const allowed = new Set(content.includes('@ds-misuse-allow') ? exemptLines(ts, source, MISUSE_REASON) : [])
  const icons = new Set(source.statements.filter(n => ts.isImportDeclaration(n) && n.moduleSpecifier.text === 'lucide-react' && n.importClause?.namedBindings && ts.isNamedImports(n.importClause.namedBindings)).flatMap(n => n.importClause.namedBindings.elements.map(e => e.name.text)))
  const avatar = source.statements.filter(n => ts.isImportDeclaration(n) && /^@qijenchen\/design-system(?:\/|$)/.test(n.moduleSpecifier.text) && n.importClause?.namedBindings && ts.isNamedImports(n.importClause.namedBindings)).flatMap(n => [...n.importClause.namedBindings.elements]).find(e => (e.propertyName ?? e.name).text === 'Avatar')?.name.text
  const opening = n => ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null
  const attr = (o, name) => o.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText(source) === name)
  const words = n => { const out = []; (function look(c) { if (c && (ts.isStringLiteralLike(c) || ts.isTemplateHead(c) || ts.isTemplateMiddle(c) || ts.isTemplateTail(c))) out.push(c.text); if (c) ts.forEachChild(c, look) })(n); return out.join(' ') }
  const cls = o => words(attr(o, 'className')?.initializer)
  const tag = o => o.tagName.getText(source)
  const kids = n => (ts.isJsxElement(n) || ts.isJsxFragment(n) ? n.children : []).filter(c => !(ts.isJsxText(c) && !c.text.trim()) && !(ts.isJsxExpression(c) && !c.expression))
  const add = (n, rule, fix) => {
    const line = source.getLineAndCharacterOfPosition(n.getStart(source)).line + 1
    if (!allowed.has(line)) issues.push({ file, line, rule, fix: `${fix}(有理由保留:上一行寫 @ds-misuse-allow: <理由>)` })
  }
  const holds = (n, name) => { let hit = false; (function look(c) { if (hit) return; const o = opening(c); if (o && tag(o) === name) hit = true; else ts.forEachChild(c, look) })(n); return hit }
  const plain = n => n && (ts.isParenthesizedExpression(n) || ts.isJsxExpression(n) || ts.isAsExpression(n)) ? plain(n.expression) : n
  /** An icon's px when the text settles it; lucide draws 24 when nothing sets a size. 0 = cannot tell from the text. */
  const iconPx = o => {
    const size = plain(attr(o, 'size')?.initializer), c = cls(o)
    if (size) return ts.isNumericLiteral(size) || ts.isStringLiteral(size) ? Number(size.text) || 0 : 0
    if (o.attributes.properties.some(p => ts.isJsxSpreadAttribute(p) || /^(?:style|width|height)$/.test(p.name.getText(source)))) return 0
    const own = /(?:^|\s)!?(?:size|[wh])-(?:(\d+(?:\.\d+)?)|\[(\d+(?:\.\d+)?)px\])(?=\s|$)/.exec(c)
    if (own) return own[1] ? own[1] * 4 : Number(own[2])
    let settled = !/(?:^|[\s:!])(?:size|[wh])-/.test(c)
    ;(function look(e) { e = plain(e); if (e && ts.isCallExpression(e)) e.arguments.forEach(look); else if (e && !ts.isStringLiteralLike(e)) settled = false })(attr(o, 'className')?.initializer)
    return settled ? 24 : 0
  }
  /** A spinner with nothing else to read: no words, no other component. */
  const onlySpinner = n => {
    n = plain(n)
    const o = n && opening(n)
    if (!o) return false
    if (tag(o) === 'CircularProgress') return !attr(o, 'label')
    return /^(?:div|span|section|p)$/.test(tag(o)) && kids(n).length === 1 && onlySpinner(kids(n)[0])
  }
  const names = []
  ;(function visit(n) {
    const o = opening(n)
    if (o) {
      const c = cls(o)
      if (/^(?:span|div|i|b)$/.test(tag(o)) && !kids(n).length && /(?:^|\s)rounded-full(?=\s|$)/.test(c) && dotSize.test(c) && dotTone.test(c) &&
          !o.attributes.properties.some(p => ts.isJsxSpreadAttribute(p) || /^(?:aria-hidden|aria-label|aria-labelledby|title|role|children)$/.test(p.name.getText(source)))) {
        add(n, 'color-dot-only', '色點自己說不出狀態,看不出顏色的人和讀屏都讀不到。旁邊已經有狀態的字 → 在色點加 aria-hidden 就好;沒有 → 補上字再加;真的放不下字,在色點加 role="img" 與 aria-label。')
      }
      if (!ds && avatar && /^(?:li|div)$/.test(tag(o)) && kids(n).length > 1 && opening(kids(n)[0]) && tag(opening(kids(n)[0])) === avatar && /(?:^|\s)flex(?=\s|$)/.test(c) && /(?:^|\s)hover:!?bg-\S+/.test(c)) {
        add(n, 'hand-made-row', '自己拼的清單列(頭像、名字、滑過變色)在不同列高會對不齊。整列可點用 <MenuItem avatar={{ alt }}>;列尾有按鈕就用 <ItemAvatar>、<ItemLabel>、<ItemSuffix> 組(item-anatomy.spec.md)。')
      }
      if (ds && (icons.has(tag(o)) || /^(?:Start|End)?Icon$/.test(tag(o)))) { // <Icon>:從參數拿到的圖示元件
        const px = iconPx(o)
        if (px % 2) add(n, 'icon-odd-size', `圖示 ${px}px 是奇數,放進偶數高的列會差半個像素。一般圖示只有 16 與 20,改成其中一個;控件裡的勾、減、叉用 10 或 12(ui-dev-rules.md「Icon size 來源分層規則」)。`)
        // 一般圖示只有 16、20 兩檔;32 以上是插圖(ui-dev-rules.md「Icon size 來源分層規則」)。只管 DS 自己的檔案,產品可以用 24。
        else if (px === 18 || (px > 20 && px < 32)) add(n, 'icon-off-scale', `${/\bsize\b|\b[wh]-/.test(o.attributes.getText(source)) ? `圖示 ${px}px ` : '圖示沒寫大小就是 lucide 預設的 24px,'}不是 DS 的尺寸:一般圖示只有 16 與 20,改成其中一個。`)
      }
      if (/(?:^|\s)whitespace-nowrap(?=\s|$)/.test(c) && !/(?:^|[\s:])(?:shrink-0|min-w-0|truncate|overflow-(?:hidden|x-auto|auto|clip)|absolute|invisible|sr-only|tabular-nums|w-\S+|max-w-\S+)(?=\s|$)/.test(c) && !attr(o, 'aria-hidden') && !attr(o, 'style') && kids(n).length === 1 && ts.isJsxExpression(kids(n)[0])) {
        const text = plain(kids(n)[0]), row = ts.isJsxElement(n.parent) ? n.parent : null
        if (row && (ts.isIdentifier(text) || ts.isPropertyAccessExpression(text)) && /^(?:name|title|fileName|filename|displayName|subject)$/.test(text.name?.text ?? text.text) &&
            /(?:^|\s)(?:inline-)?flex(?=\s|$)/.test(cls(row.openingElement)) && !/(?:^|\s)flex-(?:wrap|col)(?=\s|$)/.test(cls(row.openingElement)) && kids(row).length > 1) {
          add(n, 'name-pushes-row', '名字一長就把同一列後面的東西擠出去。這一格改成 min-w-0 flex-1,名字用 <TruncatedText> 包起來。')
        }
      }
    }
    if (story) {
      const shown = ts.isJsxElement(n) && kids(n).length === 1 ? plain(kids(n)[0])
        : (ts.isPropertyAssignment(n) || ts.isJsxAttribute(n)) && shownName.test(n.name.text ?? n.name.getText(source)) ? plain(n.initializer)
        : n.parent && ts.isArrayLiteralExpression(n.parent) ? n : null
      if (shown && (ts.isJsxText(shown) || ts.isStringLiteralLike(shown)) && placeholder.test(shown.text.trim())) names.push({ n, text: shown.text.trim() })
    }
    if (ts.isConditionalExpression(n) && [[n.whenTrue, n.whenFalse], [n.whenFalse, n.whenTrue]].some(([a, b]) => onlySpinner(a) && holds(b, 'DataTable'))) add(n, 'table-loading', '表格載入中只放一個轉圈,資料回來時整塊會跳。拿掉這個條件,直接把 loading 傳給 <DataTable loading={…}>,它會先畫好表頭與骨架列。')
    if (ts.isFunctionLike(n) && n.body && ts.isBlock(n.body)) {
      const early = n.body.statements.find(s => ts.isIfStatement(s) && !s.elseStatement && (ts.isReturnStatement(s.thenStatement) ? [s.thenStatement] : ts.isBlock(s.thenStatement) ? s.thenStatement.statements.filter(ts.isReturnStatement) : []).some(r => onlySpinner(r.expression)))
      const last = n.body.statements.findLast(ts.isReturnStatement)
      if (early && last?.expression && holds(last.expression, 'DataTable')) add(early, 'table-loading', '表格載入中只放一個轉圈,資料回來時整塊會跳。拿掉這段提早回傳,直接把 loading 傳給 <DataTable loading={…}>,它會先畫好表頭與骨架列。')
    }
    ts.forEachChild(n, visit)
  })(source)
  if (names.length > 1) add(names[0].n, 'placeholder-example', `範例用了佔位字(${names.slice(0, 3).map(name => name.text).join('、')})。換成這個產品真的會出現的內容,才看得出長度、斷行與對齊對不對。`)
  return issues
}

// BL-732. Products stack freely inside one block and animate freely. Two things belong to the design system:
// which layer covers the whole page (elevation.spec.md 「產品怎麼寫疊放」) and how long a transition lasts
// (motion.spec.md 「產品怎麼寫動效」). `durations` = the values shipped in tokens/motion/motion.css, never a copy.
export const LOCAL_LAYER_MAX = 20 // elevation.spec.md: local rows stay at or below 20, page-wide rows start at 30.
const overlayContent = /^(?:Dialog|Sheet|Popover|HoverCard|DropdownMenu|DropdownMenuSub|ContextMenu|Tooltip)Content$/
// These only exist inside an overlay, so a file that starts at DialogBody or DropdownMenuItem is already contained. Coachmark takes its content as props.
const overlayPart = /^(?:Dialog|Sheet|Popover|HoverCard|DropdownMenu|ContextMenu|Tooltip)(?:Pane)?(?:Content|Header|Body|Footer|Title|Description|Close|Group|Label|Separator|Item|CheckboxItem|RadioGroup|RadioItem|Sub|SubTrigger|SubContent)$/
const overlayProps = /^Coachmark$/
const stacks = /^(?:isolate|fixed|sticky|z-.+|transform(?:-gpu)?|-?(?:translate|scale|rotate)-.+|opacity-(?!100$).+|(?:backdrop-)?(?:blur|filter).*|mix-blend-.+|will-change-.+|contain-(?:layout|paint|strict|content)|\[(?:isolation:isolate|contain:.+|transform:.+)\])$/
/** `md:hover:[&>*:hover]:!z-50` → variants `md`, `hover`, `[&>*:hover]` and the class `z-50`. Only a colon outside brackets ends a variant. */
function splitVariants(token) {
  const variants = []
  let depth = 0, cut = 0
  for (let i = 0; i < token.length; i++) {
    if (token[i] === '[' || token[i] === '(') depth++
    else if (token[i] === ']' || token[i] === ')') depth--
    else if (token[i] === ':' && depth === 0) { variants.push(token.slice(cut, i)); cut = i + 1 }
  }
  return { variants, name: token.slice(cut).replace(/^[!-]+|!$/g, '') }
}
const bare = token => splitVariants(token).name
/** `after:`, `*:`, `[&>img]:` style something inside this element, so the element's own stacking context holds it. */
const paintsInside = token => splitVariants(token).variants.some(variant => {
  if (/^(?:before|after|placeholder|marker|file|first-letter|first-line|selection|\*{1,2})$/.test(variant)) return true
  const path = variant.startsWith('[&') ? variant.slice(2, -1).replace(/\[[^\]]*\]|\([^()]*\)/g, '') : ''
  return /[_>]/.test(path) && !/[+~]/.test(path)
})
const layerOf = token => Number(/^(?:z-\[?(\d+)\]?|\[z-index:(\d+)\])$/.exec(token)?.slice(1).find(Boolean) ?? NaN)
const ms = (n, unit) => Math.round(Number(n) * (unit === 's' ? 1000 : 1))
/** First time of every comma item is the duration, the second one is the delay. A loop has no end to measure. */
function shorthandTimes(value) {
  if (/(?:^|[\s_])infinite(?![\w-])/.test(value)) return []
  // A variable before the first number may already be the duration, which makes that number the delay. The first word is the property name.
  const items = value.replace(/var\((?![^()]*eas)[^()]*(?:\([^()]*\)[^()]*)*\)/g, '?').replace(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g, '()').split(',')
  return items.flatMap(item => { const t = /(?:^|[\s_])(\d*\.?\d+)(ms|s)(?![a-zA-Z0-9%-])/.exec(item); return t && !/[\s_]\?/.test(item.slice(0, t.index).trimStart()) ? [ms(t[1], t[2])] : [] })
}
/** `.a, .b:is(.c, .d)` → two selectors. Only a comma outside brackets splits. */
function selectorList(text) {
  const out = ['']
  let depth = 0
  for (const c of text) {
    if (c === '(' || c === '[') depth++
    else if (c === ')' || c === ']') depth--
    if (c === ',' && depth === 0) out.push(''); else out[out.length - 1] += c
  }
  return out.map(part => part.trim()).filter(Boolean)
}
const nested = String.raw`\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)` // `:is(:has([data-x]), .b)`: brackets inside brackets
const compoundText = new RegExp(String.raw`((?:${nested}|\[[^\]]*\]|[^\s>+~([])+)([\s>+~]?)`, 'g')
const simpleText = new RegExp(String.raw`::?[\w-]+(?:${nested})?|\[[^\]]*\]|[.#]?[\w-]+|\*`, 'g')
/** One selector as elements, outermost first. `next` is the combinator that follows: only a space or `>` makes the element an ancestor. */
function compounds(path) {
  const out = []
  for (const [, text, next] of path.replace(/\s*([>+~])\s*/g, '$1').matchAll(compoundText)) {
    const simple = text.match(simpleText) ?? []
    // A pseudo-element is painted inside the element that owns it.
    const pseudo = simple.findIndex(part => /^(?:::|:(?:before|after|first-letter|first-line)$)/.test(part))
    if (pseudo > 0) out.push({ simple: simple.slice(0, pseudo), next: ' ' }, { simple: simple.slice(pseudo), next })
    else out.push({ simple, next })
  }
  return out
}
/** Is the last element of `self` inside an element that `root` selects? `.card__x` counts as inside `.card`. */
function holds(root, self) {
  let at = 0
  for (const [i, own] of self.entries()) {
    if (root[at].simple.every(part => own.simple.includes(part))) at++
    if (at === root.length) { if (i < self.length - 1 && /[\s>]/.test(own.next)) return true; at-- }
  }
  const block = root.length === 1 && root[0].simple.length === 1 && root[0].simple[0]
  return Boolean(block) && self.some(own => own.simple.some(part => part.startsWith(`${block}__`)))
}
const stacksInCss = (name, value) => (name === 'isolation' && value === 'isolate') || (name === 'position' && /^(?:fixed|sticky)$/.test(value)) || (name === 'z-index' && value !== 'auto') ||
  (/^(?:transform|translate|scale|rotate|filter|backdrop-filter|perspective)$/.test(name) && value !== 'none') || (name === 'opacity' && Number.parseFloat(value) < 1) || (name === 'will-change' && /transform|opacity|filter/.test(value)) || (name === 'contain' && /layout|paint|strict|content/.test(value))
function classTimes(token) {
  const plain = /^duration-(?:\[(\d*\.?\d+)(ms|s)\]|(\d+))$/.exec(token)
  if (plain) return [plain[3] ? Number(plain[3]) : ms(plain[1], plain[2])]
  const free = /^(?:animate-\[|\[(?:transition|animation)(?:-duration)?:|\[--tw-duration:)(.+)\]$/.exec(token)
  return free ? shorthandTimes(free[1]) : []
}
// BL-844. A style rule that lands on an element a DS component drew, not on one the product wrote (token-system.spec.md「產品可以改到 DS 元件的哪裡」).
// Only the last element of a selector is styled. Everything before it, and every state or `:has()` on it, is a condition and is free.
// `owner.drawn(hook)` = the installed DS writes this attribute. `owner.written(hook)` = the product writes it. `owner.known(name)` = the class exists in the product.
const stateHook = /^data-(?:state|theme|disabled|highlighted|selected|active|side|align|orientation|open|loading|mode)$/
/** The attributes that say whose element this is. `null` = a class or an id, so the product named it itself. */
function hooksOf(compound) {
  const out = []
  for (const part of compound?.simple ?? []) {
    if (/^:(?:is|where)\(/.test(part)) {
      for (const choice of selectorList(part.slice(part.indexOf('(') + 1, -1))) {
        const inner = hooksOf(compounds(choice).at(-1))
        if (!inner) return null
        out.push(...inner)
      }
    } else if (/^[.#]/.test(part)) return null
    else if (part[0] === '[') {
      const [, name, value] = /^\[\s*([\w-]+)\s*(?:[~|^$*]?=\s*["']?([^"'\]]*?)["']?\s*[is]?\s*)?\]$/.exec(part) ?? []
      if (name === 'role' || /^(?:data|cmdk)-/.test(name ?? '')) out.push({ name, value })
    }
  }
  return out
}
/** The attribute that shows this path ends on something only the DS draws, or nothing. `host` = the class sits on a DS component, so even a state attribute below it is the DS's.
 *  `alone` = that component was given no element, so it does not matter that the product writes the same attribute elsewhere. */
function reachesInside(path, owner, host = false, alone = false) {
  const chain = compounds(path)
  const classes = chain.slice(0, -1).flatMap(c => c.simple.join('').match(/\.[\w-]+/g) ?? [])
  // Every class on the way is unknown to the product: this is another library's area.
  if (classes.length && !classes.some(name => owner.known(name.slice(1)))) return undefined
  return hooksOf(chain.at(-1))?.find(hook => (host || !stateHook.test(hook.name)) && owner.drawn(hook) && (alone || !owner.written(hook)))
}
export function findLayerMotionIssues(file, content, loadParser, { durations, owner }) {
  const issues = [], seen = new Set()
  const lines = content.split('\n')
  // The reason sits on the same line, in the comment right above, or right above the element or the CSS rule. Only a real comment with a reason counts.
  const permits = new Set(), vague = new Map()
  // The second and later lines of a block comment, with or without a leading `*`.
  const inside = new Set((/-allow:/.test(content) ? commentRanges(content, { path: file }) : []).flatMap(([start, end]) => {
    const first = content.slice(0, start).split('\n').length, more = content.slice(start, end).split('\n').slice(1).map((_, i) => first + 1 + i)
    return /^[ \t]*\}?[ \t]*(?:\r?\n|$)/.test(content.slice(end)) ? more : more.slice(0, -1)
  }))
  const comment = n => inside.has(n) || /^\s*(?:\/\/|\{?\s*\/\*|\*)/.test(lines[n - 1] ?? '')
  const permit = (kind, line, reason) => {
    let whole = reason // a reason may run on into the next comment lines
    for (let next = line + 1; comment(next) && !/@[\w-]+:/.test(lines[next - 1]); next++) whole += ` ${lines[next - 1]}`
    if (kind === 'ds-inside' && !saysWhatChanges(whole)) vague.set(`${kind}:${line}`, reason); else permits.add(`${kind}:${line}`)
  }
  const beside = (kept, kind, at) => at.flatMap(line => { const keys = [`${kind}:${line}`]; for (let up = line - 1; comment(up); up--) keys.push(`${kind}:${up}`); return keys }).find(key => kept.has(key))
  const report = (kind, line, text, detail, ...near) => {
    const key = `${kind}:${line}:${text}`
    if (seen.has(key) || beside(permits, kind, [line, ...near])) return
    seen.add(key)
    const weak = vague.get(beside(vague, kind, [line, ...near]))
    issues.push({ kind, line, text, detail, ...(weak === undefined ? {} : { weak }) })
  }
  const motion = (times, line, text, ...near) => {
    for (const time of times) if (time > 1 && !durations.includes(time)) report('motion', line, text, `${time}ms`, ...near)
  }
  if (/\.css$/.test(file)) {
    // 註解認得字串:產品樣式檔的 `@source '../src/*.tsx'` 裡的 /* 不是註解開頭,它後面的樣式照樣要看(BL-817 同族)
    for (const [start, end] of commentRanges(content, { kind: 'css' })) {
      const c = content.slice(start, end), first = content.slice(0, start).split('\n').length
      for (const m of layerMotionReasons(c)) for (let line = m.line; line <= c.split('\n').length; line++) permit(m.kind, first + line - 1, m.reason)
    }
    const code = maskComments(content, { kind: 'css' })
    const lineAt = offset => content.slice(0, offset).split('\n').length
    const rules = [], stack = []
    let from = 0
    for (let i = 0, quote = ''; i < code.length; i++) {
      if (quote) { if (code[i] === quote && code[i - 1] !== '\\') quote = ''; continue }
      if (code[i] === '"' || code[i] === "'") quote = code[i]
      else if (code[i] === '{') {
        const raw = code.slice(from, i), own = raw.trim().replace(/\s+/g, ' '), parent = stack.at(-1)
        const base = parent?.paths ?? [''], rule = { selector: own, parent, decls: [], at: from + raw.length - raw.trimStart().length,
          paths: own.startsWith('@') ? base : selectorList(own).flatMap(part => base.map(up => part.includes('&') ? part.replaceAll('&', up) : `${up} ${part}`.trim())) }
        rules.push(rule); stack.push(rule); from = i + 1
      } else if (code[i] === ';' || code[i] === '}') {
        const text = code.slice(from, i), colon = text.indexOf(':')
        const at = from + text.length - text.trimStart().length
        if (stack.length && text.trim()) stack.at(-1).decls.push(text.trim().startsWith('@apply')
          ? { apply: text.trim().slice(6).trim().split(/\s+/).map(bare), at } : { name: text.slice(0, colon).trim(), value: text.slice(colon + 1).trim().replace(/\s*!important$/, ''), at })
        if (code[i] === '}') stack.pop()
        from = i + 1
      }
    }
    const roots = rules.filter(rule => rule.decls.some(d => d.apply ? d.apply.some(w => stacks.test(w)) : stacksInCss(d.name, d.value))).flatMap(rule => rule.paths.map(compounds)).filter(root => root.length && root.every(c => c.simple.length))
    for (const rule of rules) {
      const reach = owner && rule.decls.length > 0 && !rule.selector.startsWith('@') && rule.paths.map(path => ({ path, hook: reachesInside(path, owner) })).find(r => r.hook)
      if (reach) report('ds-inside', lineAt(rule.at), reach.path.slice(0, 90), owner.partOf?.(reach.hook) ?? '')
      let keyframes = false
      for (let up = rule; up; up = up.parent) keyframes ||= /^@(?:-\w+-)?keyframes/.test(up.selector)
      if (keyframes) continue
      const inside = rule.paths.every(path => { const self = compounds(path); return self.length > 0 && roots.some(root => holds(root, self)) })
      const loop = rule.decls.some(d => /^animation(?:-iteration-count)?$/.test(d.name ?? '') && /\binfinite\b/.test(d.value))
      for (const d of rule.decls) {
        const layer = d.apply ? Math.max(...d.apply.map(layerOf).filter(n => !Number.isNaN(n)), -1) : d.name === 'z-index' ? Number(d.value) : -1
        if (layer > LOCAL_LAYER_MAX && !inside) report('layer', lineAt(d.at), d.apply ? `z-${layer}` : `z-index: ${layer}`, 'page', lineAt(rule.at))
        if (d.apply) for (const t of d.apply) motion(classTimes(t), lineAt(d.at), t, lineAt(rule.at))
        else if (/^(?:-\w+-)?(?:transition|animation)(?:-duration)?$/.test(d.name) && !(loop && d.name.includes('animation'))) motion(shorthandTimes(d.value), lineAt(d.at), `${d.name}: ${d.value.replace(/\s+/g, ' ').slice(0, 60)}`, lineAt(rule.at))
      }
    }
    return issues.sort((a, b) => a.line - b.line)
  }
  const ts = loadParser()
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  if (source.parseDiagnostics.length) return [] // compilation reports syntax errors
  for (const m of uiExemptions(ts, source)) if (m.colon && m.reason) permit(m.kind.replace('-allow', ''), m.line, m.reason)
  const lineOf = n => source.getLineAndCharacterOfPosition(n.getStart(source)).line + 1
  const consts = new Map(), uses = new Map(), claimed = new Set()
  const opening = n => ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null
  const tagText = o => o.tagName.getText(source).split('.').at(-1)
  ;(function index(n) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) consts.set(n.name.text, [...(consts.get(n.name.text) ?? []), n])
    // A parameter or a destructured name hides the constant outside. Its value comes from the caller.
    if ((ts.isParameter(n) || ts.isBindingElement(n)) && ts.isIdentifier(n.name)) consts.set(n.name.text, [...(consts.get(n.name.text) ?? []), n])
    const o = opening(n)
    if (o && /^[A-Z]/.test(tagText(o))) uses.set(tagText(o), [...(uses.get(tagText(o)) ?? []), n])
    // `rows.map(badge)`, `{content}`: a render function or a piece of JSX is drawn where its name is used.
    if (ts.isIdentifier(n) && /^[a-z]/.test(n.text) && n.parent.name !== n && !ts.isJsxAttribute(n.parent) && !ts.isJsxOpeningLikeElement(n.parent) && !ts.isJsxClosingElement(n.parent)) uses.set(n.text, [...(uses.get(n.text) ?? []), n])
    ts.forEachChild(n, index)
  })(source)
  /** The declaration this name points to: the nearest scope around it wins. */
  const scopeOf = n => { let up = n.parent; while (up && !ts.isFunctionLike(up) && !ts.isBlock(up) && !ts.isSourceFile(up) && !ts.isCaseBlock(up) && !ts.isModuleBlock(up)) up = up.parent; return up }
  function declared(id) {
    const all = consts.get(id.text)
    if (!all) return undefined
    for (let up = id.parent; up; up = up.parent) { const hit = all.find(d => scopeOf(d) === up); if (hit) return hit }
    return undefined
  }
  const valueOf = id => { const d = declared(id); return d && ts.isVariableDeclaration(d) ? d.initializer : undefined }
  const key = p => p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : ''
  /** Every string an expression can produce, following constants declared in this file. */
  function strings(n, out = [], guard = new Set()) {
    if (!n || guard.has(n)) return out
    guard.add(n)
    if (ts.isStringLiteralLike(n) || n.kind === ts.SyntaxKind.TemplateHead || n.kind === ts.SyntaxKind.TemplateMiddle || n.kind === ts.SyntaxKind.TemplateTail) { out.push(n); return out }
    if (ts.isPropertyAccessExpression(n)) {
      return strings(member(n), out, guard)
    }
    if (ts.isIdentifier(n)) return strings(valueOf(n), out, guard)
    // A condition decides which class applies. Its own strings are not classes.
    if (ts.isConditionalExpression(n)) { strings(n.whenTrue, out, guard); return strings(n.whenFalse, out, guard) }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return strings(n.right, out, guard)
    if (ts.isBinaryExpression(n) && ![ts.SyntaxKind.PlusToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(n.operatorToken.kind)) return out
    ts.forEachChild(n, child => { strings(child, out, guard) })
    return out
  }
  const attr = (o, name) => o.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText(source) === name)
  const plain = n => n && (ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isParenthesizedExpression(n)) ? plain(n.expression) : n
  /** `styles.mask` → the object written under `mask` in this file. */
  function member(n) {
    const holder = plain(ts.isIdentifier(n.expression) ? valueOf(n.expression) : ts.isPropertyAccessExpression(n.expression) ? member(n.expression) : undefined)
    return holder && ts.isObjectLiteralExpression(holder) ? holder.properties.find(p => key(p) === n.name.text)?.initializer : undefined
  }
  /** Every value written out for an expression: both sides of a condition, constants of this file. A computed value gives nothing. */
  function written(n, out = [], guard = new Set()) {
    n = plain(n)
    if (!n || guard.has(n)) return out
    guard.add(n)
    if (ts.isNumericLiteral(n) || ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) out.push(n)
    else if (ts.isConditionalExpression(n)) { written(n.whenTrue, out, guard); written(n.whenFalse, out, guard) }
    else if (ts.isBinaryExpression(n) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(n.operatorToken.kind)) { written(n.left, out, guard); written(n.right, out, guard) }
    else if (ts.isIdentifier(n)) written(valueOf(n), out, guard)
    else if (ts.isPropertyAccessExpression(n)) written(member(n), out, guard)
    return out
  }
  const text = n => ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map(span => `?${span.literal.text}`).join('') : n.text
  const zValues = n => written(n).filter(v => !ts.isTemplateExpression(v) && /^\d+$/.test(v.text)).map(v => Number(v.text))
  const loops = entries => entries.some(p => /^animation(?:IterationCount)?$/.test(key(p)) && written(p.initializer).some(v => /\binfinite\b/i.test(text(v))))
  function styleEntries(n, out = [], guard = new Set()) {
    if (!n || guard.has(n)) return out
    guard.add(n)
    if (ts.isIdentifier(n)) return styleEntries(valueOf(n), out, guard)
    if (ts.isPropertyAccessExpression(n)) return styleEntries(member(n), out, guard)
    if (ts.isObjectLiteralExpression(n)) for (const p of n.properties) {
      if (ts.isPropertyAssignment(p)) out.push(p)
      else if (ts.isSpreadAssignment(p)) styleEntries(p.expression, out, guard)
    } else ts.forEachChild(n, child => { styleEntries(child, out, guard) })
    return out
  }
  const facts = new Map(), loose = []
  function read(o) {
    if (facts.has(o)) return facts.get(o)
    const words = strings(attr(o, 'className')?.initializer).flatMap(node => { claimed.add(node); return node.text.split(/\s+/).filter(Boolean).map(raw => ({ raw, node })) })
    const style = styleEntries(attr(o, 'style')?.initializer?.expression)
    const makes = words.some(w => stacks.test(w.raw)) || style.some(p => { const k = key(p); claimed.add(p)
      return k === 'isolation' || k === 'zIndex' || k === 'transform' || k === 'filter' || k === 'willChange' || (k === 'position' && /fixed|sticky/.test(p.initializer.getText(source))) })
    const fact = { words, style, makes: makes || overlayContent.test(tagText(o)) || overlayPart.test(tagText(o)) }
    facts.set(o, fact)
    return fact
  }
  /** Is this element inside a stacking context the page cannot see past? Portals leave their parents. */
  function contained(n, depth = 0) {
    let host = null
    for (let up = n.parent, from = n; up; from = up, up = up.parent) {
      if (ts.isCallExpression(up) && /(?:^|\.)createPortal$/.test(up.expression.getText(source))) return false
      const o = opening(up)
      if (o && /Portal$/.test(tagText(o))) return false
      if (o && read(o).makes) return true
      if (ts.isJsxAttributes(up) && overlayProps.test(tagText(up.parent))) return true
      if (!host && (ts.isFunctionDeclaration(up) || (ts.isVariableDeclaration(up) && from === up.initializer))) host = up
    }
    const used = host?.name && depth < 4 ? (uses.get(host.name.getText(source)) ?? []).filter(u => opening(u) || !ts.isVariableDeclaration(host) || declared(u) === host) : []
    return used.length > 0 && used.every(u => (opening(u) && read(opening(u)).makes) || contained(u, depth + 1))
  }
  const classCall = n => {
    for (let up = n.parent; up; up = up.parent) {
      if (ts.isCallExpression(up)) return /^(?:cva|cn|clsx|cx|tv|twMerge|twJoin)$/.test(up.expression.getText(source).split('.').at(-1))
      if (ts.isBinaryExpression(up) && /^[=!]==?$/.test(up.operatorToken.getText(source))) return false
      if (ts.isPropertyAssignment(up) && (up.name === n || key(up) === 'defaultVariants')) return false // a variant's name, not a class
      if (ts.isStatement(up)) return false
    }
    return false
  }
  const fromDs = new Map(source.statements.filter(n => ts.isImportDeclaration(n) && n.moduleSpecifier.text.startsWith('@qijenchen/design-system') && n.importClause?.namedBindings && ts.isNamedImports(n.importClause.namedBindings))
    .flatMap(n => n.importClause.namedBindings.elements.map(e => [e.name.text, (e.propertyName ?? e.name).text])))
  /** Certain to be words only: written text, or a lookup in a dictionary of texts. Anything else may be an element. */
  const wordsOnly = n => {
    n = plain(n)
    if (!n) return true
    if (ts.isStringLiteralLike(n) || ts.isTemplateExpression(n) || ts.isNumericLiteral(n) || [ts.SyntaxKind.NullKeyword, ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(n.kind)) return true
    if (ts.isConditionalExpression(n)) return wordsOnly(n.whenTrue) && wordsOnly(n.whenFalse)
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return wordsOnly(n.right)
    if (ts.isBinaryExpression(n)) return wordsOnly(n.left) && wordsOnly(n.right)
    if (ts.isPropertyAccessExpression(n) && n.name.text === 'length') return true
    const root = ts.isCallExpression(n) ? n.expression : n
    return (root !== n || ts.isPropertyAccessExpression(n)) && /^(?:t|tx|L|i18n|copy|texts?|strings|messages|labels)(?:\.|$)/.test(root.getText(source))
  }
  /** Nothing the product hands to this component can be an element, so whatever is below it was drawn by the DS. */
  const givesNoElement = (o, n) => o.attributes.properties.every(p => {
    if (!ts.isJsxAttribute(p)) return false // a spread can carry children
    let jsx = false
    ;(function look(c) { if (opening(c) || ts.isJsxFragment(c)) jsx = true; else ts.forEachChild(c, look) })(p)
    return !jsx && !(p.name.getText(source) === 'children' && !wordsOnly(p.initializer?.expression ?? p.initializer))
  }) && (!ts.isJsxElement(n) || n.children.every(c => ts.isJsxText(c) || (ts.isJsxExpression(c) && wordsOnly(c.expression))))
  /** `[&>span]:px-0`, `[&_[data-row-index]]:flex`, `**:data-[slot=x]:flex`: which DS component drew the element this class styles?
   *  '' = the DS did, but the source does not say which component. */
  function classReachesInside(token, o, n) {
    if (!owner) return undefined
    const { variants } = splitVariants(token), ds = o && fromDs.get(o.tagName.getText(source).split('.')[0])
    let part
    variants.some((variant, i) => {
      let hooks, path
      if (/^\*{1,2}$/.test(variant)) {
        hooks = variants.slice(i + 1).flatMap(v => { const m = /^data-(?:\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]|([\w-]+))$/.exec(v); return m ? [{ name: `data-${m[1] ?? m[3]}`, value: m[2] }] : [] })
        path = `& ${hooks.map(h => `[${h.name}${h.value === undefined ? '' : `=${h.value}`}]`).join('') || '*'}`
      } else if (variant[0] === '[' && variant.includes('&')) path = variant.slice(1, -1).replace(/\\_|_/g, c => c === '_' ? ' ' : '_')
      else return false
      return selectorList(path).some(one => {
        const flat = one.replace(/\[[^\]]*\]/g, '').replace(/\([^()]*\)/g, '')
        if (!/&[^\s>]*[\s>]/.test(flat) || /[+~]/.test(flat) || /&[^\s>]*$/.test(flat)) return false // the element itself, or a neighbour
        const alone = ds && givesNoElement(o, n)
        const hook = reachesInside(one, owner, ds, alone)
        if (hook) { part = ds || (owner.partOf?.(hook) ?? ''); return true }
        const last = compounds(one).at(-1)
        // An icon is something the product passed in.
        if (!alone || hooksOf(last)?.length !== 0 || /^(?:svg|path|img|circle|use)$/.test(last.simple[0])) return false
        part = ds
        return true
      })
    })
    return part
  }
  const near = o => { const at = [lineOf(o)]; for (const name of ['className', 'style', 'zIndex']) { const a = attr(o, name); if (a) at.push(lineOf(a)) } return at }
  ;(function visit(n) {
    const o = opening(n)
    if (o) {
      const { words, style } = read(o), own = overlayContent.test(tagText(o))
      const levels = [
        ...words.map(w => [layerOf(bare(w.raw)), w.raw, w.node]),
        ...style.filter(p => key(p) === 'zIndex').map(p => { const top = Math.max(...zValues(p.initializer), -1); return [top, `zIndex: ${top}`, p] }),
      ]
      const prop = attr(o, 'zIndex')?.initializer?.expression
      // dnd-kit's drag image already sits on its registered row (elevation.spec.md row 10).
      if (prop && ts.isNumericLiteral(prop) && !(tagText(o) === 'DragOverlay' && prop.text === '999')) levels.push([Number(prop.text), `zIndex={${prop.text}}`, prop])
      for (const [level, text, node] of levels) {
        if (!(level > LOCAL_LAYER_MAX)) continue
        if (own) report('layer', lineOf(node), text, `own:${tagText(o)}`, ...near(o))
        else if (!overlayPart.test(tagText(o)) && !(paintsInside(text) && read(o).makes) && !contained(n)) report('layer', lineOf(node), text, 'page', ...near(o))
      }
      for (const w of words) {
        const part = classReachesInside(w.raw, o, n)
        if (part !== undefined) report('ds-inside', lineOf(w.node) + w.node.getText(source).split(w.raw)[0].split('\n').length - 1, w.raw, part, ...near(o))
      }
      const loop = words.some(w => /^(?:animate-(?:spin|pulse|bounce|ping)|(?:animate-\[|\[animation).*(?<![\w-])_?infinite\b.*)$/.test(bare(w.raw).replaceAll('_', ' '))) || loops(style)
      for (const w of words) if (!loop || !bare(w.raw).startsWith('duration-')) motion(classTimes(bare(w.raw)), lineOf(w.node) + w.node.getText(source).split(w.raw)[0].split('\n').length - 1, w.raw, ...near(o))
    }
    // Class lists no element in this file consumes (exported constants). For layers only a full-page signature is certain.
    if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n)) && !ts.isImportDeclaration(n.parent) && !(ts.isJsxAttribute(n.parent) && !/class/i.test(n.parent.name.getText(source)))) {
      loose.push(() => {
        if (claimed.has(n)) return
        const words = n.text.split(/\s+/)
        // `duration-30` alone can be any id. Next to a transition or inside cva() / cn() it is a class.
        if (classCall(n) || (words.length > 1 && words.some(w => /^(?:transition|animate|ease)/.test(bare(w))))) for (const w of words) motion(classTimes(bare(w)), lineOf(n), w)
        for (const w of words) if (classReachesInside(w) !== undefined) report('ds-inside', lineOf(n), w, classReachesInside(w))
        if (words.includes('fixed')) for (const w of words) if (layerOf(bare(w)) > LOCAL_LAYER_MAX) report('layer', lineOf(n), w, 'page')
      })
    }
    if (ts.isPropertyAssignment(n) && /^(?:transition|animation)(?:Duration)?$/.test(key(n)) && !(key(n).startsWith('animation') && loops(n.parent.properties))) {
      for (const v of written(n.initializer)) if (!ts.isNumericLiteral(v)) motion(shorthandTimes(text(v)), lineOf(n), `${key(n)}: ${text(v).slice(0, 60)}`)
    }
    // A style object no element in this file consumes: `position: fixed` next to the number makes it page-wide for certain.
    if (ts.isPropertyAssignment(n) && key(n) === 'zIndex') loose.push(() => {
      const top = Math.max(...zValues(n.initializer), -1)
      if (top > LOCAL_LAYER_MAX && !claimed.has(n) && n.parent.properties.some(p => key(p) === 'position' && written(p.initializer).some(v => v.text === 'fixed'))) report('layer', lineOf(n), `zIndex: ${top}`, 'page')
    })
    ts.forEachChild(n, visit)
  })(source)
  for (const check of loose) check()
  return issues.sort((a, b) => a.line - b.line)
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
        const path = relative(repoRoot, file).replaceAll('\\', '/')
        uiIssues.push(...findConsumerUiIssues(path, content), ...findPlainMistakes(path, content))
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

  // The CSS entry check ships with the product but nothing ran it, so a missing @source passed every gate (2026-12-22).
  const entryArgs = [join(dirname(SCRIPT_PATH), 'verify-consumer-css-entry.mjs'), '--repo', resolve(parseRepoArgument(process.argv.slice(2)))]
  const entry = spawnSync(process.execPath, entryArgs, { encoding: 'utf8' })
  if (entry.status !== 0) console.error((entry.stderr || entry.error?.message || 'CSS entry check did not run').trimEnd())

  const review = new Map()
  for (const v of uiIssues.filter(issue => issue.advisory)) {
    const entry = review.get(v.rule) ?? { first: v, places: [] }
    entry.places.push(`${v.file}:${v.line}`)
    review.set(v.rule, entry)
  }
  for (const { first, places } of review.values()) {
    console.warn(`ⓘ [${first.rule}] ${places.length} 處，例 ${places.slice(0, 5).join('、')}。${first.fix} 僅提示。`)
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

  if (uiIssues.some(issue => !issue.advisory) || entry.status !== 0) process.exit(1)
  console.log(`✓ 0 DS internal import violations across apps/ + packages/`)
}
