#!/usr/bin/env node
/**
 * 結構圖色塊:同一列裡**不同的色名**,畫出來必須是**不同的顏色**。
 *
 * 為什麼要這支(2026-10-21,r1b fields 複驗 D2):Combobox 設計規格「元件總覽」結構圖補上「搜尋框(searchIn='trigger')」色塊時用了 `primary`,
 * 理由寫「這張圖沒用過的顏色」—— 但 semantic.css 的 `--primary` 與 `--info` 都是 `--color-blue-6`(`-subtle` 都是 `--color-blue-1`),
 * 畫出來與同一列的 chevron(`info`)一模一樣,讀者分不出兩個零件。換了名字不等於換了顏色(M37:拿「名字不同」當「顏色不同」的代理)。
 *
 * 判準:packages/design-system/src 底下 *.stories.tsx 裡,用 `.map(...)` 畫成色塊、而且 callback 以 `var(--${x.color}…)` 取色的陣列 = 一列;
 * 每一項是 `{ name, color }`,或 `{ name, hue }`(categorical 色相,callback 經 tokens/categorical-color.ts 的 CAT_SUBTLE_TOKENS 取色)。
 * 每一項照 callback 實際用到的 token(`var(--${x.color})`、`var(--${x.color}-subtle)`…;hue 取 CAT_SUBTLE_TOKENS 的 text / bg)
 * 在 semantic.css + primitives.css 裡展開到底(淺色 = `:root` 各段;深色 = 再疊 `[data-theme="dark"]`)後比較:
 *   - 色名(或色相)不同、淺色或深色任一個展開結果相同 → 紅(作者用了兩個名字,畫面上只有一個顏色)
 *   - 同一個色名重複(例:兩個 Tag 都是 error)→ 不判(刻意同色)
 *   - callback 自己特判的色名(例:`s.color === 'neutral' ? 'var(--border)' : …`)→ 該名自成一色
 *   - token 檔裡沒定義的色名 → 畫面上 var() 失效(字色、框色照繼承,底透明),兩個不同的未定義色名彼此算同色 —— 畫出來確實一樣
 * 檢閱器另有 BpZone 結構圖。比對同一容器內並列的區塊，讀本檔或 anatomy-utils 的色表。
 * 互斥的 JSX 分支不互比。各條件分別比對分支內部與同列常駐區塊，不推測獨立條件能否同時成立。
 *
 * 同一支另外守說明頁的字色與色票(2026-12-22 視覺稽核:淺色 1.43:1 的狀態色字、深色 1.33:1 的檢閱器標籤、空白色票):
 *   - 字色跟主題走:設計規格頁(檔名含 anatomy)與 anatomy-utils 的 `text:` / `color:` 不得是寫死的色值(#…、rgb()、hsl()、oklch())→ 紅。
 *     值取 anatomy-utils.tsx 的 ZONE_COLORS
 *   - 填色不當字色:同一個樣式物件裡,底是 `var(--X-subtle)`、字是 `var(--X)`(沒有 `-text`)→ 紅(color.spec.md:淡底配 `-text`)。
 *     模板字串、三元分支、先存成 const 再用的都追
 *   - 色票有顏色:說明頁裡寫成字串的 `--token` 必須在 src 的 css 有定義;給 TokenCell `token` / Swatch `value` 的還必須展開成顏色 → 否則紅
 *   KNOWN_UNFIXED 是登記在案、還沒修的檔(只收寫死字色;數量只准縮,修好就刪掉那一列)。
 * 量不了的寫法(色名不是字面字串、hue 列的 callback 沒經 CAT_SUBTLE_TOKENS)→ 儀器失效,exit 2,不是通過。
 *
 * @implements packages/design-system/ds-canonical/skills/story-writing/references/anatomy-standard.md#設計規格品質規則 「淺色與深色展開到底都必須是不同的顏色」
 * @gate-contract
 *   保證: 結構圖同一列裡,作者用不同色名(或色相)標的零件,畫出來的字色與底色真的不同(淺色、深色都是)
 *   紅: 任一列有兩個不同色名在淺色或深色展開成同一組顏色 → 指名檔案:行號、兩個色名與展開結果,exit 1;
 *       複驗前的 combobox.anatomy.stories.tsx「搜尋框(primary)」vs「chevron(info)」紅
 *       設計規格頁寫死字色、`-subtle` 底配同名填色字、色票引用不存在或不是顏色的 token → 指名檔案:行號,exit 1
 *   綠: 每一列的不同色名都展開成不同的顏色;--selftest 的對照組(以 cases 為準:primary 對 info 紅 / 色相對 info 綠 / 同名重複綠 /
 *       兩個未定義色名紅 / callback 特判的色名對未定義色名綠 / 不經 var(--${x.color}) 取色的陣列不判)每次都跑,
 *       兩種來源都要讀到，合計至少 MIN_ROWS 列色塊
 *
 * 用法:node scripts/gates/static/anatomy-chip-palette-invariant.mjs [--selftest]
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { maskComments } from '../../lib/source-comments.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const SRC = join(ROOT, 'packages/design-system/src')
const TOKEN_CSS = ['tokens/color/primitives.css', 'tokens/color/semantic.css'].map((p) => join(SRC, p))
const CATEGORICAL_TS = join(SRC, 'tokens/categorical-color.ts')
const ANATOMY_UTILS = join(SRC, 'stories-helpers/anatomy/anatomy-utils.tsx')
const MIN_ROWS = 15
/** 登記在案、還沒修的寫死字色:檔案 → 處數上限(超過就紅;少於上限會提醒把數字改小或刪列) */
const KNOWN_UNFIXED = {
  'packages/design-system/src/components/Combobox/combobox.anatomy.stories.tsx': 6,
  'packages/design-system/src/components/Select/select.anatomy.stories.tsx': 7,
}

function walk(dir, out = [], ext = '.stories.tsx') {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e)
    if (statSync(p).isDirectory()) { if (e !== 'node_modules') walk(p, out, ext) } else if (e.endsWith(ext)) out.push(p)
  }
  return out
}

/** primitives.css + semantic.css → 淺色 / 深色兩張「--token → 原始值」表(`@theme` / `@utility` 不是 token 宣告,略過) */
export function parseTokenThemes(cssSources) {
  const light = new Map()
  const darkOnly = new Map()
  for (const css of cssSources) {
    for (const m of maskComments(css, { kind: 'css' }).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = m[1].trim()
      if (selector.startsWith('@')) continue
      const target = /\[data-theme="dark"\]/.test(selector) ? darkOnly : /^:root\b/.test(selector) ? light : null
      if (!target) continue
      for (const d of m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) target.set(d[1], d[2].trim())
    }
  }
  return { light, dark: new Map([...light, ...darkOnly]) }
}

/** 把值裡的 var(--x) 一路展開;沒定義的 token → UNRESOLVED(畫面上該屬性失效) */
export function expand(value, table, depth = 0) {
  if (depth > 20) return 'CYCLE'
  return value.replace(/var\((--[\w-]+)\)/g, (_, name) => (table.has(name) ? expand(table.get(name), table, depth + 1) : 'UNRESOLVED'))
}

/** CAT_SUBTLE_TOKENS(categorical 淡底配對)→ { hue: { bg, text } } */
export function parseCatSubtle(tsSource) {
  const block = tsSource.match(/export const CAT_SUBTLE_TOKENS[^=]*=\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''
  const out = {}
  for (const m of block.matchAll(/'?([\w-]+)'?\s*:\s*\{\s*bg:\s*'([^']+)'\s*,\s*text:\s*'([^']+)'\s*\}/g)) out[m[1]] = { bg: m[2], text: m[3] }
  return out
}

const unwrap = (n) => { while (n && (ts.isAsExpression(n) || ts.isParenthesizedExpression(n) || ts.isSatisfiesExpression(n))) n = n.expression; return n }
const literal = (n) => { n = unwrap(n); return n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null }
const prop = (obj, key) => obj.properties.find((p) => ts.isPropertyAssignment(p) && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && p.name.text === key)

// BpZone 使用同檔色表，或匯入共用色表（含別名）。只認能追到物件字面值的配色。
function palettes(sf, shared) {
  const result = new Map()
  for (const stmt of sf.statements) {
    if (ts.isVariableStatement(stmt) && (stmt.declarationList.flags & ts.NodeFlags.Const)) {
      for (const d of stmt.declarationList.declarations) {
        const value = unwrap(d.initializer)
        if (ts.isIdentifier(d.name) && value && ts.isObjectLiteralExpression(value)) result.set(d.name.text, value)
      }
    }
    if (!shared || !ts.isImportDeclaration(stmt) || !stmt.moduleSpecifier.text.endsWith('/anatomy-utils')) continue
    for (const e of stmt.importClause?.namedBindings?.elements ?? []) {
      result.set(e.name.text, shared.get((e.propertyName ?? e.name).text))
    }
  }
  return result
}

function zoneParts(row) {
  const parts = []
  const collect = (child, branch) => {
    const n = unwrap(child)
    if (!n) return
    if (ts.isJsxSelfClosingElement(n) && /^BpZoneH?$/.test(n.tagName.text)) parts.push({ el: n, branch })
    else if (ts.isJsxFragment(n)) n.children.forEach(c => collect(c, branch))
    else if (ts.isJsxExpression(n)) collect(n.expression, branch)
    else if (ts.isConditionalExpression(n)) {
      collect(n.whenTrue, n.whenTrue)
      collect(n.whenFalse, n.whenFalse)
    } else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) collect(n.right, n.right)
  }
  row.children.forEach(c => collect(c))
  return parts
}

export function checkSource(file, source, themes, catSubtle, shared) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const bad = []
  const blind = []
  let rows = 0
  const at = (n) => `${file}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`
  const colors = source.includes('<BpZone') ? palettes(sf, shared) : null
  let zoneRows = 0
  const compare = (items) => {
    let compared = false
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i]
        const b = items[j]
        if (a.id === b.id || (a.branch && b.branch && a.branch !== b.branch)) continue
        compared = true
        const theme = a.light === b.light ? '淺色' : a.dark === b.dark ? '深色' : null
        if (theme) bad.push(`${at(b.el)} 「${b.name}」(${b.id})與「${a.name}」(${a.id})在${theme}畫成同一個顏色:${theme === '淺色' ? a.light : a.dark}`)
      }
    }
    return compared
  }
  const visit = (node) => {
    if (colors && ts.isJsxElement(node)) {
      const zones = zoneParts(node)
      if (zones.length > 1) {
        const items = []
        for (const { el, branch } of zones) {
          const attr = el.attributes.properties.find(a => a.name?.text === 'color')
          const ref = unwrap(attr?.initializer?.expression)
          const palette = ref && ts.isPropertyAccessExpression(ref) && colors.get(ref.expression.text)
          let value = palette && unwrap(prop(palette, ref.name.text)?.initializer)
          // 色表的一格再指到共用色表(`pad: ZONE_COLORS.lime`)→ 追一層
          if (value && ts.isPropertyAccessExpression(value)) {
            const base = colors.get(value.expression.text) ?? shared?.get(value.expression.text)
            value = base && unwrap(prop(base, value.name.text)?.initializer)
          }
          const channels = value && ts.isObjectLiteralExpression(value) && ['bg', 'text', 'border'].map(k => literal(prop(value, k)?.initializer))
          if (!channels || channels.some(v => !v)) { blind.push(`${at(el)} 無法解析 BpZone 的底色、文字或邊框`); continue }
          const key = table => channels.map(c => expand(c, table)).join(' ')
          items.push({ el, branch, name: ref.name.text, id: ref.getText(sf), light: key(themes.light), dark: key(themes.dark) })
        }
        if (compare(items)) zoneRows += 1
      }
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'map') {
      const arr = unwrap(node.expression.expression)
      const cb = node.arguments[0]
      const cbText = cb ? cb.getText(sf) : ''
      const suffixes = [...new Set([...cbText.matchAll(/var\(--\$\{\s*\w+\.color\s*\}([\w-]*)\)/g)].map((m) => m[1]))]
      if (arr && ts.isArrayLiteralExpression(arr) && suffixes.length) {
        rows += 1
        const special = new Set([...cbText.matchAll(/\.color\s*===\s*'([\w-]+)'/g)].map((m) => m[1]))
        const viaCat = /CAT_SUBTLE_TOKENS\s*\[/.test(cbText)
        const items = []
        for (const el of arr.elements) {
          const obj = unwrap(el)
          if (!obj || !ts.isObjectLiteralExpression(obj)) { blind.push(`${at(el)} 色塊項不是物件字面值`); continue }
          const name = literal(prop(obj, 'name')?.initializer) ?? '(無名)'
          const color = literal(prop(obj, 'color')?.initializer)
          const hue = literal(prop(obj, 'hue')?.initializer)
          if (hue) {
            if (!viaCat || !catSubtle[hue]) { blind.push(`${at(el)} 「${name}」的 hue '${hue}' 量不了(callback 沒經 CAT_SUBTLE_TOKENS 取色,或色相不在 CAT_SUBTLE_TOKENS)`); continue }
            const key = (t) => `fg=${expand(catSubtle[hue].text, t)} bg=${expand(catSubtle[hue].bg, t)}`
            items.push({ el, name, id: `hue:${hue}`, light: key(themes.light), dark: key(themes.dark) })
          } else if (color) {
            if (special.has(color)) { items.push({ el, name, id: `color:${color}`, light: `special:${color}`, dark: `special:${color}` }); continue }
            const key = (t) => suffixes.map((s) => `${s || 'base'}=${expand(`var(--${color}${s})`, t)}`).join(' ')
            items.push({ el, name, id: `color:${color}`, light: key(themes.light), dark: key(themes.dark) })
          } else {
            blind.push(`${at(el)} 「${name}」沒有字面的 color / hue`)
          }
        }
        compare(items)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return { rows: rows + zoneRows, zoneRows, bad, blind }
}

const LITERAL_COLOR = /^(#[0-9a-f]{3,8}\b|(rgb|hsl)a?\(|oklch\(|oklab\()/i
const IS_COLOR = /^(#[0-9a-f]{3,8}\b|(rgb|hsl)a?\(|oklch\(|oklab\(|color\(|color-mix\(|white$|black$|transparent$|currentcolor$)/i

/** 運算式可能的字串值(三元兩邊、`??` / `||` 兩邊、指到同檔 const 的識別字都追);模板字串保留原樣文字 */
function stringLeaves(node, consts, depth = 0) {
  const n = unwrap(node)
  if (!n || depth > 5) return []
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return [n.text]
  if (ts.isTemplateExpression(n)) return [n.getText().slice(1, -1)]
  if (ts.isConditionalExpression(n)) return [n.whenTrue, n.whenFalse].flatMap((x) => stringLeaves(x, consts, depth + 1))
  if (ts.isBinaryExpression(n)) return [n.left, n.right].flatMap((x) => stringLeaves(x, consts, depth + 1))
  if (ts.isJsxExpression(n)) return stringLeaves(n.expression, consts, depth + 1)
  if (ts.isIdentifier(n) && consts.has(n.text)) return stringLeaves(consts.get(n.text), consts, depth + 1)
  return []
}

/** 說明頁的字色與色票(檔頭「同一支另外守」那一段)。hardcoded 另外回傳,給 KNOWN_UNFIXED 對數量。 */
export function checkTextAndTokens(file, source, tokens) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const at = (n) => `${file}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`
  const hardcoded = []
  const bad = []
  let swatches = 0
  const consts = new Map()
  const collect = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) consts.set(n.name.text, n.initializer)
    ts.forEachChild(n, collect)
  }
  collect(sf)
  const isAnatomy = /anatomy/.test(file.split('/').pop())
  const pick = (obj, names) => names.flatMap((k) => stringLeaves(prop(obj, k)?.initializer, consts))
  const visit = (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      if (isAnatomy) {
        for (const k of ['text', 'color']) {
          const v = literal(prop(node, k)?.initializer)
          if (v && LITERAL_COLOR.test(v)) hardcoded.push(`${at(prop(node, k))} 字色寫死 ${v},不跟深淺主題換(值取 anatomy-utils.tsx 的 ZONE_COLORS)`)
        }
      }
      const fills = new Set(pick(node, ['backgroundColor', 'background', 'bg']).map((v) => v.match(/^var\(--(.+)-subtle\)$/)?.[1]).filter(Boolean))
      for (const v of pick(node, ['color', 'text'])) {
        const name = v.match(/^var\(--(.+)\)$/)?.[1]
        if (name && fills.has(name)) bad.push(`${at(node)} 淡底 --${name}-subtle 上的字用了填色 --${name},幾乎看不見(改 --${name}-text)`)
      }
    }
    const isPropName = node.parent && ts.isPropertyAssignment(node.parent) && node.parent.name === node
    if (ts.isStringLiteral(node) && !isPropName && /^--[a-z][\w-]*$/.test(node.text) && !tokens.has(node.text)) {
      bad.push(`${at(node)} 引用的 token ${node.text} 不存在(色票會是空白)`)
    }
    if (ts.isJsxAttribute(node)) {
      const tag = node.parent.parent.tagName.getText(sf)
      if ((tag === 'TokenCell' && node.name.text === 'token') || (tag === 'Swatch' && node.name.text === 'value')) {
        for (const v of stringLeaves(node.initializer, consts)) {
          swatches += 1
          if (v.startsWith('--') && tokens.has(v) && !IS_COLOR.test(expand(tokens.get(v), tokens).trim())) bad.push(`${at(node)} ${tag} 的 ${v} 不是顏色(${tokens.get(v)}),色票會是空白 —— 只寫 token 名就好`)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return { hardcoded, bad, swatches }
}

/** src 底下所有 css 宣告過的 token → 值(同名多次宣告取 semantic / primitives 的淺色值,其餘取第一次) */
function allTokens(light) {
  const out = new Map()
  for (const f of walk(SRC, [], '.css')) {
    for (const m of maskComments(readFileSync(f, 'utf8'), { kind: 'css' }).matchAll(/(--[\w-]+)\s*:\s*([^;}]+)[;}]/g)) if (!out.has(m[1])) out.set(m[1], m[2].trim())
  }
  return new Map([...out, ...light])
}

function loadInputs() {
  return {
    shared: palettes(ts.createSourceFile(ANATOMY_UTILS, readFileSync(ANATOMY_UTILS, 'utf8'), ts.ScriptTarget.Latest, true)),
    themes: parseTokenThemes(TOKEN_CSS.map((p) => readFileSync(p, 'utf8'))),
    catSubtle: parseCatSubtle(readFileSync(CATEGORICAL_TS, 'utf8')),
  }
}

function selftest() {
  const { themes, catSubtle, shared } = loadInputs()
  const head = "import { CAT_SUBTLE_TOKENS } from '@/design-system/tokens/categorical-color'\n"
  const row = (items, cb = '(s) => <span style={{ borderColor: `var(--${s.color})`, backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color})` }}>{s.name}</span>') =>
    `${head}export const X = () => <div>{[${items}].map(${cb})}</div>\n`
  const catCb = '(s) => { const fg = s.hue ? CAT_SUBTLE_TOKENS[s.hue].text : `var(--${s.color})`; const bg = s.hue ? CAT_SUBTLE_TOKENS[s.hue].bg : `var(--${s.color}-subtle)`; return <span style={{ borderColor: fg, backgroundColor: bg, color: fg }}>{s.name}</span> }'
  const neutralCb = "(s) => <span style={{ color: s.color === 'neutral' ? 'var(--fg-muted)' : `var(--${s.color})`, backgroundColor: s.color === 'neutral' ? 'var(--neutral-hover)' : `var(--${s.color}-subtle)` }}>{s.name}</span>"
  const zones = (body) => `const P = {
    one: { bg: 'var(--info)', text: '#000', border: '#111' },
    two: { bg: 'var(--primary)', text: '#000', border: '#111' },
    other: { bg: '#fff', text: '#000', border: '#111' },
  }; const X = <div>${body}</div>`
  const cases = [
    { why: '結構圖同列兩個色名指向同一顏色', src: zones('<BpZone color={P.one}/>{shown && <><BpZone color={P.two}/></>}'), expectBad: true },
    { why: '互斥分支不互比', src: zones('<BpZone color={P.other}/>{shown ? <BpZone color={P.one}/> : <BpZone color={P.two}/>}'), expectBad: false },
    { why: '同列重用同一個區塊顏色', src: zones('<BpZone color={P.one}/><BpZone color={P.other}/><BpZone color={P.one}/>'), expectBad: false },
    { why: '結構圖找不到色表不能視為通過', src: zones('<BpZone color={P.one}/><BpZone color={unknown}/>'), expectBad: false, expectRows: 0, expectBlind: 1 },
    { why: '讀取共用色表別名', src: "import { INPUT_ZONES as P } from '@/design-system/stories-helpers/anatomy/anatomy-utils'; const X = <div><BpZone color={P.pad}/><BpZone color={P.input}/></div>", expectBad: false },

    { why: 'primary 與 info 是同一個藍(複驗 D2 的形狀)→ 必須紅', src: row("{ name: '搜尋框', color: 'primary' }, { name: 'chevron', color: 'info' }"), expectBad: true },
    { why: 'categorical 色相(CAT_SUBTLE_TOKENS)對 info → 綠', src: row("{ name: '搜尋框', hue: 'purple' as const }, { name: 'chevron', color: 'info' }", catCb), expectBad: false },
    { why: '同一個色名重複(兩個 Tag 都是 error)= 刻意同色 → 綠', src: row("{ name: 'Tag', color: 'error' }, { name: 'Tag', color: 'error' }, { name: '+N', color: 'warning' }"), expectBad: false },
    { why: '兩個不同的未定義色名(var() 都失效、畫出來一樣)→ 必須紅', src: row("{ name: 'clear', color: 'zz-missing-a' }, { name: 'chevron', color: 'zz-missing-b' }"), expectBad: true },
    { why: 'callback 特判的色名(neutral)自成一色,對未定義色名 → 綠', src: row("{ name: 'Label', color: 'neutral' }, { name: 'clear', color: 'zz-missing-a' }", neutralCb), expectBad: false },
    { why: '色相未經 CAT_SUBTLE_TOKENS 取色', src: row("{ name: '搜尋框', hue: 'purple' as const }, { name: 'chevron', color: 'info' }"), expectBad: false, expectBlind: 1 },
    { why: '不經 var(--${x.color}) 取色的陣列(人員資料)→ 不判', src: `export const X = () => <div>{[{ name: 'Ada', color: 'primary' }, { name: 'Ben', color: 'info' }].map((p) => <span key={p.name}>{p.name}</span>)}</div>\n`, expectBad: false, expectRows: 0 },
  ]
  let ok = true
  const tokens = allTokens(themes.light)
  const page = (jsx, head2 = '') => `${head2}\nexport const X = () => <div>${jsx}</div>\n`
  const textCases = [
    { why: '設計規格頁寫死深字色(深色主題 1.33:1 的形狀)→ 必須紅', src: page('', "const Z = { pad: { bg: 'var(--color-lime-2)', border: 'var(--color-lime-6)', text: '#5a7a2e' } }"), hard: 1, bad: 0 },
    { why: '字色取會跟主題換的 token → 綠', src: page('', "const Z = { pad: { bg: 'var(--color-lime-2)', border: 'var(--color-lime-6)', text: 'var(--color-lime-8)' } }"), hard: 0, bad: 0 },
    { why: '非設計規格頁的資料色不判', file: 'demo.stories.tsx', src: page('', "const rows = [{ color: '#5a7a2e' }]"), hard: 0, bad: 0 },
    { why: '淡底配同名填色字(warning 1.43:1 的形狀)→ 必須紅', src: page("<span style={{ backgroundColor: 'var(--warning-subtle)', color: 'var(--warning)' }}>x</span>"), hard: 0, bad: 1 },
    { why: '模板字串的淡底配填色字 → 必須紅', src: page('<span style={{ backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color})` }}>x</span>'), hard: 0, bad: 1 },
    { why: '先存成 const、三元裡的填色字 → 必須紅', src: page('<span style={{ backgroundColor: bg, color: fg }}>x</span>', "const fg = h ? 'red' : `var(--${s.color})`; const bg = h ? 'white' : `var(--${s.color}-subtle)`"), hard: 0, bad: 1 },
    { why: '淡底配 -text → 綠', src: page('<span style={{ borderColor: `var(--${s.color})`, backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color}-text)` }}>x</span>'), hard: 0, bad: 0 },
    { why: 'TokenCell 引用不存在的 token → 必須紅', src: page('<TokenCell token="--fg" display="text-foreground" />'), hard: 0, bad: 1 },
    { why: '三元裡的不存在 token → 必須紅', src: page("<TokenCell token={off ? '--disabled' : '--surface'} />"), hard: 0, bad: 1 },
    { why: '色票引用尺寸 token(不是顏色)→ 必須紅', src: page('<TokenCell token="--field-height-md" />'), hard: 0, bad: 1 },
    { why: '存在的顏色 token、transparent、直接給色值 → 綠', src: page('<TokenCell token="--foreground" /><Swatch value="transparent" /><Swatch value="--neutral-hover" />'), hard: 0, bad: 0 },
  ]
  for (const c of textCases) {
    const r = checkTextAndTokens(c.file ?? 'selftest.anatomy.stories.tsx', c.src, tokens)
    const pass = r.hardcoded.length === c.hard && r.bad.length === c.bad
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} ${c.why}（預期寫死 ${c.hard} / 其他 ${c.bad}，實得 ${r.hardcoded.length} / ${r.bad.length}）`)
  }
  for (const c of cases) {
    const r = checkSource('selftest.stories.tsx', c.src, themes, catSubtle, shared)
    const got = r.bad.length > 0
    const rowsOk = c.expectRows === undefined ? r.rows === 1 : r.rows === c.expectRows
    const pass = got === c.expectBad && rowsOk && r.blind.length === (c.expectBlind ?? 0)
    if (!pass) ok = false
    const expected = c.expectBlind ? '量不了' : c.expectBad ? '違規' : '通過'
    const actual = r.blind.length ? '量不了' : got ? '違規' : '通過'
    console.log(`${pass ? '✓' : '✗'} ${c.why}（預期${expected}，實得${actual}，讀到 ${r.rows} 列）`)
  }
  return ok
}

function main() {
  const { themes, catSubtle, shared } = loadInputs()
  if (!themes.light.has('--info') || Object.keys(catSubtle).length === 0) {
    console.error('✗ anatomy-chip-palette:讀不到 token 表(semantic.css --info / CAT_SUBTLE_TOKENS)—— 儀器失效,不是通過')
    return 2
  }
  let rows = 0
  let zoneRows = 0
  const bad = []
  const blind = []
  const textBad = []
  const notes = []
  let swatches = 0
  const tokens = allTokens(themes.light)
  for (const file of [...walk(SRC), ANATOMY_UTILS]) {
    const rel = relative(ROOT, file)
    const t = checkTextAndTokens(rel, readFileSync(file, 'utf8'), tokens)
    const known = KNOWN_UNFIXED[rel] ?? 0
    swatches += t.swatches
    textBad.push(...t.bad)
    if (t.hardcoded.length > known) textBad.push(...t.hardcoded)
    else if (t.hardcoded.length < known) notes.push(`  ℹ ${rel} 只剩 ${t.hardcoded.length} 處寫死字色(登記 ${known})→ 把 KNOWN_UNFIXED 改小或刪列`)
  }
  for (const file of walk(SRC)) {
    const r = checkSource(relative(ROOT, file), readFileSync(file, 'utf8'), themes, catSubtle, shared)
    rows += r.rows
    zoneRows += r.zoneRows
    bad.push(...r.bad)
    blind.push(...r.blind)
  }
  if (blind.length) {
    console.error(`✗ anatomy-chip-palette:${blind.length} 個色塊量不了(儀器失效,不是通過)`)
    for (const b of blind) console.error(`  ${b}`)
    return 2
  }
  const counts = `${rows - zoneRows} 列色塊、${zoneRows} 列 BpZone`
  if (rows < MIN_ROWS || !zoneRows || rows === zoneRows) {
    console.error(`✗ anatomy-chip-palette:只讀到 ${counts}（兩種都要讀到，合計至少 ${MIN_ROWS} 列）—— 量具沒在讀(儀器失效,不是通過)`)
    return 2
  }
  if (!swatches) {
    console.error('✗ anatomy-chip-palette:一個色票都沒讀到 —— 量具沒在讀(儀器失效,不是通過)')
    return 2
  }
  if (textBad.length) {
    console.error(`✗ anatomy-chip-palette:${textBad.length} 處說明頁字色 / 色票有問題`)
    for (const b of textBad) console.error(`  ${b}`)
  }
  if (bad.length) {
    console.error(`✗ anatomy-chip-palette:${bad.length} 處不同色名畫成同一個顏色(換一個這一列沒用過、展開後真的不同的色;零件分類用 categorical 色相,tokens/categorical-color.ts)`)
    for (const b of bad) console.error(`  ${b}`)
  }
  if (textBad.length || bad.length) return 1
  for (const n of notes) console.log(n)
  const owed = Object.values(KNOWN_UNFIXED).reduce((a, b) => a + b, 0)
  console.log(`✓ anatomy-chip-palette:${counts}，不同色名都畫成不同的顏色(淺色、深色)；${swatches} 個色票的 token 都存在且是顏色；字色都跟主題走(登記未修 ${owed} 處)`)
  return 0
}

if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1)
process.exit(main())
