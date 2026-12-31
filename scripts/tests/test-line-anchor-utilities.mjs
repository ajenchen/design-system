#!/usr/bin/env node
/**
 * 「第一行中線」的兩份底層寫法(styles/base.css `@utility line-slot` / `line-bleed-*`,0.1.0-beta.168 BL-599):
 *
 * (1) Tailwind 展開值 = 換寫法前各處手寫的式子(逐處:表格第一行槽、浮層標題列兩處、表格 Tag 區檢視 / 編輯 × 三尺寸、
 *     DescriptionList Tag 值、清單一行高格子)—— 換寫法不換畫面的靜態證據(瀏覽器那一半由各元件既有閘量位置 0 差)。
 * (2) 單一屬性的 class 排在 line-slot 後面:呼叫處加 `items-start` / `h-*` / `hidden` 就蓋過格子的那一個屬性。
 * (3) tailwind-merge(lib/utils.ts)登記:`cn('my-2', line-bleed)` 只留後者、反過來只留 my-2;`cn('flex items-center h-[1lh]', 'line-slot')` 只留格子;
 *     line-slot 與 line-slot-[…] 互蓋;先寫格子後寫單一屬性兩個都留。
 * (4) Badge / OverflowIndicator 的 10px 數字:不寫 leading-*,行高跟著外層,也不隨產品裝到哪一版 tailwind-merge 而變(畫出來的位置由 scripts/gates/browser/global-body-font-invariant.mjs 的 C1 量)。
 * (5) 同一條用在全部元件:cn / cva 裡字級(text-body 等)那一串前面已寫過 leading-* 的,字級自己那一串要把 leading-* 寫在後面(2026-12-22,Steps 步驟名稱)。
 * (6) 自己會捲的元素的底(tokens/color/semantic.css `@utility bg-scroller-*`,BL-896):展開 = 透明底色 + 同一個顏色的底圖,
 *     `bg-scroller-surface` 只有深色這樣畫、淺色是一般底色(直角的框開始捲動才不用等網頁程式);
 *     Textarea 三種底(編輯 / 唯讀 / 停用)後面接產品自己的 `bg-*` 時整個被取代,不留一層底圖蓋在產品的底色上;用 `style` 動到底、
 *     寫帶條件的 `bg-*`(`hover:bg-…`)、帶 `!` 的或 `bg-none` 時改用一般底色,底圖一張都不留。
 * (7) 每一個字級(typography.css `@utility text-*`)跟每一個語意色(semantic.css `--color-*`)前後兩種順序都兩個都留,兩個顏色相遇只留後寫的 ——
 *     lib/utils.ts 只登記字級、不列顏色,新增顏色不用動它;新增字級忘了登記這裡就紅。
 *
 * 對照組:
 *   (a) 沒有擴充的 tailwind-merge(套件預設)跑 (3) 的第一格必紅(兩個都留)—— 證明是登記讓它過,不是預設行為剛好對;
 *   (b) 把 base.css 的 line-bleed 改成少除 2 的式子再展開,(1) 必紅 —— 證明 (1) 真的在比式子,不是比空字串;
 *   (c) 放回 leading-none(字級後面、前面或另一串)或寫死別的行高,(4) 必紅;
 *   (d) leading-compact 與字級拆成前後兩串,(5) 必紅;
 *   (e) 底直接寫成 `bg-transparent bg-[image:…]` 兩個 class,(6) 必紅(底圖留著,產品的底色被蓋住);(f) `style` 換底色時仍畫底圖,(6) 必紅;(g) 有 `hover:bg-*` 仍畫底圖,(6) 必紅;(h) 淺色也畫成底圖,(6) 必紅;
 *   (i) 沒有登記字級的 tailwind-merge(套件預設)跑 (7) 必紅(字級被當成顏色刪掉)。
 * 純運算(esbuild + Tailwind 編譯器),不開瀏覽器。
 *
 * @gate-contract
 *   保證: 「第一行中線」的兩份底層寫法(line-slot / line-bleed-*)展開後的 CSS 與換寫法前各處手寫的式子逐處相等、
 *        呼叫處寫在後面的單一屬性 class 蓋得過格子、tailwind-merge 把它們與舊寫法 / 同族互蓋登記好 —— 換寫法不換畫面的靜態證據。
 *   紅: (1)(2)(3) 任一格不符即 exit 1(期望值是換寫法前各處的原式,不是抄展開結果);對照組 (a) 用套件預設的 tailwind-merge、
 *        (b) 把 line-bleed 改成少除 2 的式子,兩組都必須讓對應那一格紅,沒紅 = 量具沒在比 → exit 1。
 *   綠: 全部相符時綠;純運算(固定輸入的 esbuild + Tailwind 編譯),無網路、無時鐘、無亂數、無瀏覽器,重複跑結果恆等。
 *
 * @implements packages/design-system/ds-canonical/rules/ui-development.md#Tailwind 5 條核心 「**自訂 utility 必在 `lib/utils.ts` 註冊 group**(單純的顏色不用,預設就當顏色)」
 * @implements packages/design-system/src/components/Badge/badge.spec.md#字體例外：`text-[10px]`（documented micro-indicator 例外） 「**行高跟著外層,不另寫 `leading-*`**」
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「`bg-scroller-*` 把同一個顏色畫成底圖、`background-color` 留透明,瀏覽器就改看 `color-scheme`」
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「`bg-scroller-surface` 只有深色這樣畫:淺色的 `--surface` 不透明,瀏覽器判得對,照舊是一般底色」
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「`Textarea` 的 `style` 兩種寫法都可以」
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「`Textarea` 寫帶條件的 `bg-*`(`hover:bg-…`、`data-[…]:bg-…`)也可以,那一顆的底改回一般底色」
 * @implements packages/design-system/src/patterns/element-anatomy/element-anatomy.spec.md#第一行中線 「`line-slot` —— 一行高格子:高 = 錨線,裡面的東西置中,比錨線高的溢出」
 * @implements packages/design-system/src/patterns/element-anatomy/element-anatomy.spec.md#第一行中線 「`line-bleed-[<子層高>]` —— 往外溢出一半:上下外距各 (錨線 − 子層高) ÷ 2」
 */
import assert from 'node:assert/strict'
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import ts from 'typescript'
import { compile } from '@tailwindcss/node'
import { twMerge as defaultTwMerge } from 'tailwind-merge'
import { bundleDsHarness, mutantFor, replaceOnce } from '../lib/ds-source-harness.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
let failed = 0
const check = (name, fn) => {
  try { fn(); console.log(`✓ ${name}`) } catch (e) { failed++; console.log(`✗ ${name}\n  ${e.message.split('\n').join('\n  ')}`) }
}

// ── 載入 cn:原始碼 → esbuild → 固定檔名(scripts/.gate-bundles/README.md)──
const bundle = await build({
  entryPoints: [join(ROOT, 'packages/design-system/src/lib/utils.ts')],
  bundle: true, format: 'esm', platform: 'node', target: 'node22', write: false, logLevel: 'silent',
})
mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
writeFileSync(join(ROOT, 'scripts/.gate-bundles/lib-utils.mjs'), bundle.outputFiles[0].text)
const { cn } = await import('../.gate-bundles/lib-utils.mjs')

// ── Tailwind 展開:base.css 裡這三條 @utility 原樣拿出來編 ──
const BASE = readFileSync(join(ROOT, 'packages/design-system/src/styles/base.css'), 'utf8')
const utilityBlock = (name, css = BASE, file = 'base.css') => {
  const m = css.match(new RegExp(`@utility ${name.replace(/[*]/g, '\\*')} \\{[\\s\\S]*?\\n\\}`))
  assert.ok(m, `${file} 找不到 @utility ${name}`)
  return m[0]
}
const UTILS = ['line-slot', 'line-slot-*', 'line-bleed-*'].map((name) => utilityBlock(name)).join('\n')
const expand = async (utils, classes) => {
  const c = await compile(`@import "tailwindcss/utilities.css" layer(utilities);\n${utils}`, { base: ROOT, onDependency: () => {} })
  return c.build(classes)
}
// 某個 class 生出來的最後一筆指定屬性(兩參數的 line-bleed 有兩筆 margin-block,後一筆生效)
const lastDecl = (css, cls, prop) => {
  const esc = cls.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)
  const i = css.indexOf(`.${esc} {`)
  assert.ok(i >= 0, `沒有生出 ${cls}`)
  const block = css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i))
  const decls = [...block.matchAll(new RegExp(`${prop}:\\s*([^;]+);`, 'g'))].map((m) => m[1].trim())
  assert.ok(decls.length, `${cls} 沒有 ${prop}`)
  return decls.at(-1)
}
// 代數相等:兩組彼此無關的數值代進去算(式子寫法可以不同,例如 (A − 2B − C) / 2 與 (calc(A − 2B) − C) / 2)
const VALUES = [
  { lh: 21, '--surface-chrome-slot-h': 24, '--font-body-lg-size': 16, '--field-height-sm': 28, '--tag-height-sm': 20, '--tag-height-md': 24, '--tag-height-lg': 24, '--table-first-line': 23, '--field-border-width': 1 },
  { lh: 18.2, '--surface-chrome-slot-h': 31, '--font-body-lg-size': 17, '--field-height-sm': 32, '--tag-height-sm': 19, '--tag-height-md': 26, '--tag-height-lg': 29, '--table-first-line': 25.5, '--field-border-width': 2 },
]
// 只算數字、+ − × ÷ 與括號(不執行動態程式碼:harness 清單禁 Function / eval,harness-source-inventory.mjs「dynamic-code:Function」)
const arithmetic = (src) => {
  const tokens = src.match(/\d*\.?\d+|[-+*/()]/g) ?? []
  let i = 0
  const peek = () => tokens[i]
  const take = () => tokens[i++]
  const primary = () => {
    const t = take()
    if (t === '(') { const v = sum(); if (take() !== ')') throw new Error(`括號沒對上:${src}`); return v }
    if (t === '-') return -primary()
    if (t === '+') return primary()
    const n = Number(t)
    if (t === undefined || !Number.isFinite(n)) throw new Error(`算不了:${src}`)
    return n
  }
  const product = () => { let v = primary(); while (peek() === '*' || peek() === '/') v = take() === '*' ? v * primary() : v / primary(); return v }
  const sum = () => { let v = product(); while (peek() === '+' || peek() === '-') v = take() === '+' ? v + product() : v - product(); return v }
  const v = sum()
  if (i !== tokens.length) throw new Error(`算不了:${src}`)
  return v
}
const evaluate = (expr, v) => {
  let e = expr
  for (let k = 0; k < 10 && e.includes('var('); k++) {
    e = e.replace(/var\(\s*(--[\w-]+)\s*(?:,[^()]*(?:\([^()]*\))?[^()]*)?\)/g, (m, name) => {
      if (!(name in v)) throw new Error(`沒給值:${name}`)
      return String(v[name])
    })
  }
  e = e.replace(/(\d*\.?\d+)lh/g, (m, n) => `(${n}*${v.lh})`).replace(/calc\(/g, '(')
  if (!/^[\d\s+\-*/().]+$/.test(e)) throw new Error(`算不了:${expr} → ${e}`)
  return arithmetic(e)
}
const same = (a, b) => VALUES.every((v) => Math.abs(evaluate(a, v) - evaluate(b, v)) < 1e-9)

// 換寫法前的手寫式子(0.1.0-beta.167 原文)↔ 換寫法後的 class
const CHROME = 'var(--surface-chrome-slot-h,calc(var(--font-body-lg-size)*1.5))'
// 浮層標題列的兩條住 overlay-surface.css:直接讀那裡 @apply 的字,不在這裡抄一份(抄一份的話,那邊寫壞也不會紅)
const OVERLAY_CSS = readFileSync(join(ROOT, 'packages/design-system/src/patterns/overlay-surface/overlay-surface.css'), 'utf8')
const overlayApplied = (name) => {
  const hit = OVERLAY_CSS.match(new RegExp(`@utility ${name} \\{[^@]*@apply ([^;\\s]+);`))
  assert.ok(hit, `overlay-surface.css 找不到 @utility ${name} 的 @apply`)
  return hit[1]
}
const PAIRS = [
  ['表格第一行槽', 'line-slot-[var(--table-first-line)]', 'height', 'h-[var(--table-first-line)]', 'height'],
  ['清單一行高格子', 'line-slot', 'height', 'h-[1lh]', 'height'],
  ...[['無框鈕', 'surface-unbounded-slot'], ['右側操作區', 'surface-actions-slot']].map(([who, name]) => (
    [`浮層標題列 ${who}`, overlayApplied(name), 'margin-block', `my-[calc((${CHROME}-var(--field-height-sm))/2)]`, 'margin-block']
  )),
  ['DescriptionList Tag 值', 'line-bleed-[var(--tag-height-md)]', 'margin-block', 'my-[calc((1lh-var(--tag-height-md))/2)]', 'margin-block'],
  ...['sm', 'md', 'lg'].flatMap((s) => [
    [`表格 Tag 區檢視 ${s}`, `line-bleed-[var(--tag-height-${s})]/[var(--table-first-line)]`, 'margin-block', `my-[calc((var(--table-first-line)_-_var(--tag-height-${s}))_/_2)]`, 'margin-block'],
    [`表格 Tag 區編輯 ${s}`, `line-bleed-[var(--tag-height-${s})]/[calc(var(--table-first-line)_-_2_*_var(--field-border-width))]`, 'margin-block', `my-[calc((var(--table-first-line)_-_2_*_var(--field-border-width)_-_var(--tag-height-${s}))_/_2)]`, 'margin-block'],
  ]),
]
const compareAll = async (utils) => {
  const css = await expand(utils, PAIRS.flatMap(([, a, , b]) => [a, b]))
  return PAIRS.map(([name, a, pa, b, pb]) => ({ name, now: lastDecl(css, a, pa), before: lastDecl(css, b, pb) }))
}

const rows = await compareAll(UTILS)
for (const r of rows) check(`(1) ${r.name}:展開值 = 換寫法前的式子(兩組數值代入相等)`, () => assert.ok(same(r.now, r.before), `${r.now}  ≠  ${r.before}`))
{
  const css = await expand(UTILS, ['line-slot', 'line-slot-[var(--table-first-line)]'])
  check('(1) 兩種格子都是 flex + 置中', () => {
    for (const c of ['line-slot', 'line-slot-[var(--table-first-line)]']) {
      assert.equal(lastDecl(css, c, 'display'), 'flex')
      assert.equal(lastDecl(css, c, 'align-items'), 'center')
    }
  })
}
{
  const css = await expand(UTILS, ['line-slot', 'items-start', 'hidden', 'shrink-0', 'flex-1'])
  check('(2) 單一屬性的 class 排在 line-slot 後面(呼叫處加 items-start / hidden 蓋得過)', () => {
    const at = (c) => css.indexOf(`.${c} {`)
    for (const c of ['items-start', 'hidden']) assert.ok(at('line-slot') >= 0 && at(c) > at('line-slot'), `${c} 在 line-slot 前面`)
  })
}

check('(3) cn:先 my-2 後 line-bleed → 只留 line-bleed', () => assert.equal(cn('my-2', 'line-bleed-[var(--tag-height-md)]'), 'line-bleed-[var(--tag-height-md)]'))
check('(3) cn:先 line-bleed(帶錨線)後 my-2 → 只留 my-2', () => assert.equal(cn(`line-bleed-[var(--field-height-sm)]/[${CHROME}]`, 'my-2'), 'my-2'))
check('(3) cn:手寫格子後寫 line-slot → 只留 line-slot', () => assert.equal(cn('flex items-center h-[1lh]', 'line-slot'), 'line-slot'))
check('(3) cn:line-slot 與 line-slot-[…] 互蓋', () => {
  assert.equal(cn('line-slot', 'line-slot-[var(--table-first-line)]'), 'line-slot-[var(--table-first-line)]')
  assert.equal(cn('line-slot-[var(--table-first-line)]', 'line-slot'), 'line-slot')
})
check('(3) cn:先格子後單一屬性兩個都留(靠 CSS 先後蓋過)', () => {
  assert.equal(cn('line-slot shrink-0', 'items-start'), 'line-slot shrink-0 items-start')
  assert.equal(cn('line-slot', 'h-auto'), 'line-slot h-auto')
})

// (4) 10px 小數字(Badge / OverflowIndicator sm;badge.spec.md「字體例外」「行高跟著外層,不另寫 leading-*」):寫在字級前面,多數版本的 tailwind-merge 會刪掉
//     (3.7.1 例外)、行高看產品裝到哪一版;寫在字級後面,行高就跟外層不一致。這兩支元件檔的 class 字串裡一個 leading-* 都不寫。
const tenPxProblems = (src) => {
  const strings = [...src.matchAll(/'([^'\n]*)'/g)].map((m) => m[1])
  assert.ok(strings.some((s) => /(?:^| )text-\[10px\](?: |$)/.test(s)), '找不到 text-[10px] 那一串(儀器失效)')
  return strings.filter((s) => /(?:^|[ :])leading-/.test(s))
}
for (const rel of ['Badge/badge.tsx', 'OverflowIndicator/overflow-indicator.tsx']) {
  check(`(4) ${rel}:10px 數字不寫行高,跟著外層`, () => assert.deepEqual(tenPxProblems(readFileSync(join(ROOT, 'packages/design-system/src/components', rel), 'utf8')), []))
}

// (5) 全部元件:一次 cn / cva 呼叫裡,前面的字串寫了 leading-*、後面的字串寫字級而沒有自己在字級後面補 leading-* → 行高留不留得住要看合併工具的版本
const SIZE = /^text-(?:h[1-6]|body|body-lg|caption|footnote|\[\d+px\])$/
const splitLeading = (file, src) => {
  const found = []
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const visit = (node) => {
    if (ts.isCallExpression(node) && /^(?:cn|cva)$/.test(node.expression.getText(sf))) {
      let leadingBefore = false
      const read = (part) => {
        if (ts.isStringLiteralLike(part)) {
          const tokens = part.text.split(/\s+/)
          const size = tokens.findLastIndex((t) => SIZE.test(t))
          const leading = tokens.findLastIndex((t) => t.startsWith('leading-'))
          if (size >= 0 && leading < size && (leading >= 0 || leadingBefore)) found.push(`${file}:${sf.getLineAndCharacterOfPosition(part.getStart(sf)).line + 1} ${tokens[size]}`)
          leadingBefore ||= leading >= 0
        } else ts.forEachChild(part, read)
      }
      node.arguments.forEach(read)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}
check('(5) 全部元件:行高寫在字級後面、同一串', () => {
  const files = globSync('packages/design-system/src/**/*.tsx', { cwd: ROOT }).filter((f) => !f.endsWith('.stories.tsx'))
  assert.ok(files.length > 100, `掃到的檔太少(儀器失效):${files.length}`)
  assert.deepEqual(files.flatMap((f) => splitLeading(f, readFileSync(join(ROOT, f), 'utf8'))), [])
})

// (6) 自己會捲的元素的底:展開值、兩個主題的畫法、產品寫在後面的底色整個取代它
const SEMANTIC = readFileSync(join(ROOT, 'packages/design-system/src/tokens/color/semantic.css'), 'utf8')
const scrollerFills = async (semantic) => {
  const bridge = semantic.match(/@theme inline \{\n\s*--scroller-surface:[^}]*\}/)?.[0]
  assert.ok(bridge, 'semantic.css 找不到 --scroller-surface 的 @theme 段')
  const css = await expand(`@theme inline { --color-surface: var(--surface); --color-readonly: var(--bg-readonly); }\n${bridge}\n${utilityBlock('bg-scroller-*', semantic, 'semantic.css')}`, ['bg-scroller-surface', 'bg-scroller-readonly'])
  return {
    surface: lastDecl(css, 'bg-scroller-surface', 'background'),
    themes: [...semantic.matchAll(/^\s*--surface-scroller:\s*([^;]+);/gm)].map((m) => m[1]),
    readonly: [lastDecl(css, 'bg-scroller-readonly', 'background-color'), lastDecl(css, 'bg-scroller-readonly', 'background-image'), /\.bg-scroller-readonly \{[^}]*\sbackground:/.test(css)],
  }
}
const SCROLLER_FILLS = {
  surface: 'var(--surface-scroller)',
  themes: ['var(--surface)', 'linear-gradient(var(--surface), var(--surface))'],
  readonly: ['transparent', 'linear-gradient(var(--bg-readonly), var(--bg-readonly))', false],
}
const scrollerNow = await scrollerFills(SEMANTIC)
check('(6) bg-scroller-surface:淺色 = 一般底色、深色 = 同一個顏色的底圖;其他顏色兩個主題都是透明底色 + 底圖', () => assert.deepEqual(scrollerNow, SCROLLER_FILLS))
const backgroundsLeft = (classes) => cn(classes, 'bg-muted').split(/\s+/).filter((c) => c.startsWith('bg-'))
check('(6) Textarea 三種底:後面接產品的 bg-* 只剩產品那一個', () => {
  const strings = [...readFileSync(join(ROOT, 'packages/design-system/src/components/Field/field-wrapper.tsx'), 'utf8').matchAll(/'([^'\n]*\bbg-scroller-[^'\n]*)'/g)].map((m) => m[1])
  assert.equal(strings.length, 3, `field-wrapper.tsx 該有三種底(編輯 / 唯讀 / 停用),找到 ${strings.length}`)
  for (const s of strings) assert.deepEqual(backgroundsLeft(s), ['bg-muted'], s)
})

// 打包好的 harness 寫成固定檔名再載入;`load` 的 import() 只准字面字串(scripts/.gate-bundles/README.md)
const runBundle = async (file, code, load) => {
  mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
  writeFileSync(join(ROOT, 'scripts/.gate-bundles', file), code)
  await load()
}
// 使用端用 style 動到底(底色、底圖、大小):改用一般底色,style 照原樣;沒動到底的照舊畫底圖
const styleOf = async (mutate) => {
  const code = await bundleDsHarness({ root: ROOT, harnessName: 'textarea-own-fill-harness.tsx', mutate, harness: `
import { renderToStaticMarkup } from 'react-dom/server'
import { Textarea } from '@/design-system/components/Textarea/textarea'
globalThis.__textareaStyles = [undefined, { backgroundColor: 'pink' }, { backgroundImage: 'url(dots.svg)' }, { background: 'pink' }, { backgroundSize: '50% 50%' }, { color: 'red' }].map((style) => {
  const html = renderToStaticMarkup(<Textarea aria-label="備註" style={style} />)
  return html.match(/bg-[a-z-]*surface/)?.[0] + ' ' + (html.match(/ style="([^"]*)"/)?.[1] ?? '')
})` })
  mutate?.assertApplied()
  await (mutate
    ? runBundle('textarea-own-fill-mutant.mjs', code, () => import('../.gate-bundles/textarea-own-fill-mutant.mjs'))
    : runBundle('textarea-own-fill.mjs', code, () => import('../.gate-bundles/textarea-own-fill.mjs')))
  return globalThis.__textareaStyles
}
const OWN_FILLS = ['bg-scroller-surface ', 'bg-surface background-color:pink', 'bg-surface background-image:url(dots.svg)', 'bg-surface background:pink', 'bg-surface background-size:50% 50%', 'bg-scroller-surface color:red']
const ownFills = await styleOf()
check('(6) Textarea 用 style 動到底(底色、底圖、簡寫、大小)→ 改用一般底色,style 照原樣;沒動到底的照舊畫底圖', () => assert.deepEqual(ownFills, OWN_FILLS))

// 使用端寫帶條件的 bg-*(hover: / data-[…]:)或帶 ! 的:底圖一直在就永遠蓋住那一刻的底色 → 三種狀態都改用同一個顏色的一般底色;沒寫條件的照舊畫底圖
const fillsOf = async (mutate) => {
  const code = await bundleDsHarness({ root: ROOT, harnessName: 'textarea-conditional-fill-harness.tsx', mutate, harness: `
import { renderToStaticMarkup } from 'react-dom/server'
import { Textarea } from '@/design-system/components/Textarea/textarea'
const CLASSES = [undefined, 'w-60', 'hover:bg-muted', 'data-[invalid=true]:!bg-muted', '!bg-muted', 'bg-muted!', 'bg-none', 'bg-[color:var(--muted)]']
globalThis.__textareaFills = CLASSES.flatMap((className) => ['edit', 'readonly', 'disabled'].map((mode) =>
  (renderToStaticMarkup(<Textarea aria-label="備註" defaultValue="已出貨" mode={mode as any} className={className} />).match(/class="([^"]*\\bbg-[^"]*)"/)?.[1] ?? '').split(' ').filter((c) => c.includes('bg-')).join(' ')))` })
  mutate?.assertApplied()
  await (mutate
    ? runBundle('textarea-conditional-fill-mutant.mjs', code, () => import('../.gate-bundles/textarea-conditional-fill-mutant.mjs'))
    : runBundle('textarea-conditional-fill.mjs', code, () => import('../.gate-bundles/textarea-conditional-fill.mjs')))
  return globalThis.__textareaFills
}
const each = (rest, prefix) => ['surface', 'readonly', 'disabled'].map((name) => [`${prefix}${name}`, rest].filter(Boolean).join(' '))
const CONDITIONAL_FILLS = [...each('', 'bg-scroller-'), ...each('', 'bg-scroller-'), ...each('hover:bg-muted', 'bg-'), ...each('data-[invalid=true]:!bg-muted', 'bg-'), ...each('!bg-muted', 'bg-'), ...each('bg-muted!', 'bg-'), ...each('bg-none', 'bg-'), ...Array(3).fill('bg-[color:var(--muted)]')]
const fills = await fillsOf()
check('(6) Textarea 寫 hover:bg-* / data-[…]:bg-* / 帶 ! 的 bg-* / bg-none → 改用一般底色,那一刻換得了;沒動到底的照舊畫底圖', () => assert.deepEqual(fills, CONDITIONAL_FILLS))

// ── 對照組 ──
const stillImage = await fillsOf(mutantFor(ROOT, 'components/Textarea/textarea.tsx', (src) => replaceOnce(src, /bg-\|\\\[background\//, 'no-such-class/')))
check('對照組 (g):寫了 hover:bg-* 仍畫底圖 → (6) 必紅(滑過看不到產品的底色)', () => assert.notDeepEqual(stillImage, CONDITIONAL_FILLS))
const keptImage = await styleOf(mutantFor(ROOT, 'components/Textarea/textarea.tsx', (src) => replaceOnce(src, /key\.startsWith\('background'\)/, 'false')))
check('對照組 (f):style 換底色時仍畫底圖 → (6) 必紅(產品的底色被蓋住)', () => assert.notDeepEqual(keptImage, OWN_FILLS))
const imageInLight = await scrollerFills(SEMANTIC.replace(/^(\s*--surface-scroller:\s*)var\(--surface\);/m, '$1linear-gradient(var(--surface), var(--surface));'))
check('對照組 (h):淺色也畫成底圖 → (6) 必紅(直角的多行輸入框開始捲動又要等網頁程式)', () => assert.notDeepEqual(imageInLight, SCROLLER_FILLS))
// (7) 字級 × 語意色:名單從樣式檔讀,不另抄一份
const TOKENS = join(ROOT, 'packages/design-system/src/tokens')
const sizes = [...readFileSync(join(TOKENS, 'typography/typography.css'), 'utf8').matchAll(/^@utility (text-[\w-]+)/gm)].map((m) => m[1])
const colors = [...new Set([...readFileSync(join(TOKENS, 'color/semantic.css'), 'utf8').matchAll(/^\s+--color-([\w-]+):/gm)].map((m) => `text-${m[1]}`))]
const sizeColorProblems = (merge) => colors.flatMap((color, i) => [
  ...sizes.flatMap((size) => [`${size} ${color}`, `${color} ${size}`]).filter((both) => merge(both) !== both),
  ...[`${colors[(i + 1) % colors.length]} ${color}`].filter((two) => merge(two) !== color),
])
check(`(7) ${sizes.length} 個字級 × ${colors.length} 個語意色:字級與顏色都留,兩個顏色留後寫的`, () => {
  assert.ok(sizes.length >= 10 && colors.length >= 30, '樣式檔讀不到字級或語意色')
  assert.deepEqual(sizeColorProblems(cn), [])
})
check('對照組 (i):沒有登記字級的 tailwind-merge → (7) 必紅,每一對字級 × 顏色都紅', () => {
  assert.equal(sizeColorProblems(defaultTwMerge).length, sizes.length * colors.length * 2)
})

check('對照組 (e):底寫成 bg-transparent + bg-[image:…] 兩個 class → (6) 必紅(底圖留著)', () => {
  assert.deepEqual(backgroundsLeft('bg-transparent bg-[image:linear-gradient(var(--surface),var(--surface))]'), ['bg-[image:linear-gradient(var(--surface),var(--surface))]', 'bg-muted'])
})
check('對照組 (d):行高與字級拆成前後兩串 → (5) 必紅;同一串行高在後 → 不紅', () => {
  assert.equal(splitLeading('probe.tsx', "cn('font-medium leading-compact', lg ? 'text-body-lg' : 'text-body')").length, 2)
  assert.equal(splitLeading('probe.tsx', "cn('font-medium', lg ? 'text-body-lg leading-compact' : 'text-body leading-compact')").length, 0)
})
check('對照組 (c):10px 數字放回 leading-none(後面、前面、另一串)或寫死 1.5 → (4) 必紅;不寫 → 不紅', () => {
  for (const src of ["'px-1 text-[10px] leading-none font-medium'", "'leading-none text-[10px]'", "'rounded-full leading-none', { false: 'px-1 text-[10px]' }", "'text-[10px] leading-[1.5]'"]) assert.equal(tenPxProblems(src).length, 1, src)
  assert.deepEqual(tenPxProblems("'px-1 text-[10px] font-medium'"), [])
})
check('對照組 (a):沒擴充的 tailwind-merge 兩個都留(是登記讓 (3) 第一格過)', () => {
  assert.equal(defaultTwMerge('my-2', 'line-bleed-[var(--tag-height-md)]'), 'my-2 line-bleed-[var(--tag-height-md)]')
})
{
  const broken = UTILS.replace('calc((--modifier([*]) - --value([*])) / 2)', 'calc(--modifier([*]) - --value([*]))')
  assert.notEqual(broken, UTILS, '對照組 (b) 要改的片段找不到')
  const bad = (await compareAll(broken)).filter((r) => !same(r.now, r.before)).length
  check(`對照組 (b):line-bleed 少除 2 → (1) 帶錨線的 8 格必紅(實紅 ${bad})`, () => assert.equal(bad, 8))
}

if (failed) { console.log(`\n${failed} 項失敗`); process.exit(1) }
console.log('\n全部通過')
// 明寫結束碼:本程序裡跑過 react-dom/server,React 19 的那一份留著事件迴圈裡的東西,印完不結束(同 field-label-binding-invariant.mjs)
process.exit(0)
