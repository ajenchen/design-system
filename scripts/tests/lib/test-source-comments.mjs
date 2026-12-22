// scripts/lib/source-comments.mjs 的判定表與對照組(BL-817)。不連網、不起瀏覽器。
// 全庫逐段比對:檢查會掃的每一份 .ts / .tsx,註解位置跟 TypeScript 自己的剖析逐段相同,而且沒有任何一份走到慢的後備。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { commentRanges, lexComments, maskComments, typescriptCommentRanges } from '../../lib/source-comments.mjs'

const ROOT = resolve(import.meta.dirname, '../../..')
/** 改版前各支自己寫的那條正規式(對照組用) */
const oldStrip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/.*$/gm, '$1')

test('字串裡有註解記號、違規寫在後面:看得到;舊正規式對照組看不到', () => {
  const hidden = "const accept = 'image/*'\nconst bad = 'outline-none'\n/* 說明 */"
  assert.ok(maskComments(hidden, { path: 'a.tsx' }).includes('outline-none'))
  assert.ok(!oldStrip(hidden).includes('outline-none'), '對照組:舊正規式應該看不到,這個樣本才有意義')
  const url = '<a data-href="//cdn.example.com" className="bg-surface" />'
  assert.ok(maskComments(url, { path: 'a.tsx' }).includes('bg-surface'))
  assert.ok(!oldStrip(url).includes('bg-surface'))
})

test('註解裡的字拿掉;長度、換行與每一行的欄位都跟原檔一樣', () => {
  const src = "const a = 1 // outline-none\r\n/* outline-none\n  第二行 */ const b = '/*'\n"
  const out = maskComments(src, { path: 'a.ts' })
  assert.equal(out.replace(/\s+/g, ' ').trim(), "const a = 1 const b = '/*'")
  assert.equal(out.length, src.length)
  assert.ok(!out.includes('outline-none'))
  assert.deepEqual([...out.matchAll(/\n/g)].map((m) => m.index), [...src.matchAll(/\n/g)].map((m) => m.index))
})

const SHAPES = {
  泛型箭頭: "const f = <T,>(x: T) => x // a\nconst g = <T extends X>(x: T) => '/*' // b",
  型別泛型: "type A = <T>(x: T) => void // a\nconst s = '/*'",
  除號: 'const a = b / c // x\nconst d = (e) / 2 / f /* y */',
  正規式: "const r = /[/*]'\"`/g // x\nif (/\\/\\*/.test(s)) y() // z",
  巢狀樣板: "const t = `a ${b ? `/* ${c /* 真 */}` : '//'} // 不是`; // 是",
  JSX內文: "const A = () => <p>Don't /* 不是 */ https://x // 不是 {/* 是 */}{'//'}<b>x</b></p> // 是",
  JSX屬性: "const A = () => <input accept=\"image/*\" /* 是 */ data-x='//' // 是\n/>",
  片段: 'const A = () => <><i/>// 不是</> // 是',
  小於: 'const x = a < b && c > d // 是\nconst y = a! < b // 是',
  標籤泛型: 'const A = () => <Foo<Bar<X>> a={1}>/* 不是 */</Foo> // 是',
  回傳正規式: 'const f = () => { return /\\/*/.test(x) } // 是',
}
for (const [name, src] of Object.entries(SHAPES)) {
  test(`寫法「${name}」:逐字判讀 = TypeScript,不走後備`, () => {
    assert.deepEqual(lexComments(src, true), typescriptCommentRanges(src))
  })
}

test('逐字判讀收尾對不起來(標籤沒關)→ 改問 TypeScript,註解照樣找得到', () => {
  const src = "<SurfaceHeader\n  // 不用 bg-surface\n  className={cn('gap-2')}>"
  assert.equal(lexComments(src, true), null)
  assert.ok(!maskComments(src).includes('bg-surface'))
})

test('CSS 只有區塊註解;網址裡的兩條斜線與字串裡的記號不算。mdx 只認大括號包著的', () => {
  const css = ".a { background: url(https://x/y.png); content: '/*'; color: red } /* 說明 */"
  assert.equal(maskComments(css, { path: 'a.css' }), css.replace('/* 說明 */', ' '.repeat(8)))
  const mdx = '見 https://x {/* 說明 */} `image/*` 之後'
  assert.equal(maskComments(mdx, { path: 'a.mdx' }), mdx.replace('{/* 說明 */}', ' '.repeat(10)))
})

test('檢查會掃的每一份 .ts / .tsx:註解位置跟 TypeScript 逐段相同,沒有一份走後備', () => {
  const files = execFileSync('git', ['ls-files', '--', 'packages/*.ts', 'packages/*.tsx', 'apps/*.ts', 'apps/*.tsx', 'src/*.ts', 'src/*.tsx'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n')
  assert.ok(files.length > 500, `只讀到 ${files.length} 份 —— 量具沒在讀`)
  let comments = 0
  for (const f of files) {
    const src = readFileSync(join(ROOT, f), 'utf8')
    const mine = lexComments(src, f.endsWith('.tsx'))
    assert.ok(mine, `${f} 走到後備(逐字判讀收尾對不起來)`)
    assert.deepEqual(mine, typescriptCommentRanges(src, f.endsWith('.tsx') ? 'tsx' : 'ts'), `${f} 的註解位置跟 TypeScript 不同`)
    if (f.endsWith('.ts')) assert.deepEqual(commentRanges(src), mine, `${f} 沒給路徑時(當 .tsx)結果不同`)
    comments += mine.length
  }
  assert.ok(comments > 10000, `只比對到 ${comments} 段註解`)
})
