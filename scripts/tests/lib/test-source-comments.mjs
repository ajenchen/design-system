// scripts/lib/source-comments.mjs 的判定表與對照組(BL-817)。不連網、不起瀏覽器。
// 全庫逐段比對:檢查會掃的每一份 .ts / .tsx,註解位置跟 TypeScript 自己的剖析逐段相同,而且沒有任何一份走到慢的後備。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { commentRanges, lexComments, maskComments, typescriptCommentRanges } from '../../lib/source-comments.mjs'

const ROOT = resolve(import.meta.dirname, '../../..')
/** 改版前各支自己寫的那條正規式(對照組用) */
const oldStrip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/.*$/gm, '$1')

const flat = (code) => code.replace(/\s+/g, '')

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
  條件後的正規式: "if (ok(a)) /['\"`]/.test(s) // 是\nconst r = (a) / b / c // 是\nfor (const x of y) /\\/*/.exec(x) // 是",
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

test('檢查會掃的每一份 .ts / .tsx / .mjs:註解位置跟 TypeScript 逐段相同,沒有一份走後備', () => {
  const files = execFileSync('git', ['ls-files', '--', 'packages/*.ts', 'packages/*.tsx', 'apps/*.ts', 'apps/*.tsx', 'src/*.ts', 'src/*.tsx', 'scripts/*.mjs', 'scripts/*.cjs', 'infra/*.mjs'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n')
  assert.ok(files.length > 500, `只讀到 ${files.length} 份 —— 量具沒在讀`)
  let comments = 0
  for (const f of files) {
    const src = readFileSync(join(ROOT, f), 'utf8')
    const ts = f.endsWith('.ts')
    const mine = lexComments(src, !ts)
    if (/\.[mc]js$/.test(f) && mine && flat(maskComments(src, { path: f })) === flat(oldStrip(src))) continue // 沒有字串裡的記號,兩種剝法一樣:不必再剖析一次
    assert.ok(mine, `${f} 走到後備(逐字判讀收尾對不起來)`)
    assert.deepEqual(mine, typescriptCommentRanges(src, ts ? 'ts' : 'tsx'), `${f} 的註解位置跟 TypeScript 不同`)
    if (ts) assert.deepEqual(commentRanges(src), mine, `${f} 沒給路徑時(當 .tsx)結果不同`)
    comments += mine.length
  }
  assert.ok(comments > 10000, `只比對到 ${comments} 段註解`)
})

// ── 全庫只剩這一支(BL-817 收尾):別處再用一條正規式把註解換掉就紅 ──
// 認法不看寫法、看行為:每一條拿去 .replace / .replaceAll 的正規式(直接寫,或同一個檔裡先存成常數)真的吃一段樣本;
// 吃得掉整段註解、又不會吃掉一般文字與路徑,就是在剝註解。逐字元走的判讀、用字串組出來的正規式、只略過整行註解的過濾認不出來。
const OWN_STRIPPERS = {
  'packages/design-system/ds-canonical/hooks/lib/approval-evidence.mjs': [4, '判的是一次修改的片段,可能從字串中間開始;逐字判讀遇到這種片段會少擋,所以留著,另加認字串的第二種看法,兩種任一種看得到介面字就算'],
  'packages/design-system/ds-canonical/hooks/check_consumer_code_quality.sh': [1, '出貨的 shell 檢查,引用不到 .mjs;字串先認,註解整段拿掉(不留空白),下面有一格驗'],
  'packages/design-system/ds-canonical/hooks/lib/_comment_mask.sh': [2, 'shell 檢查共用的那一份(tsx 與 css 各一支);字串先認,下面有一格驗'],
  'packages/design-system/ds-canonical/hooks/lib/_ds_removed_names.sh': [1, 'python 內嵌在 shell 裡,只用在 .css;字串先認,test_check_ds_removed_names.sh 驗'],
  'packages/design-system/ds-canonical/hooks/tests/marker-read-sites.py': [1, '只給測試用,逐行讀 .mjs 找標記,不判違規'],
  'packages/storybook-config/addons/ds-devmode/utils/token-reverse-lookup.ts': [1, '隨套件在瀏覽器裡跑,引用不到 scripts/;字串與註解一起換掉,字串先認'],
  'packages/storybook-config/addons/third-party-notices/plugin.ts': [1, '隨套件出貨,引用不到 scripts/;字串先留著再去註解,下面有一格驗'],
  'packages/storybook-config/preview.tsx': [1, '隨套件在瀏覽器裡跑(文件頁的 Show code),引用不到 scripts/;字串先認,下面有一格驗'],
  'packages/storybook-config/ui-flow-tools/scene.test.mjs': [1, '隨套件出貨,引用不到 scripts/;只讀 flow.css 一份,下面驗它的字串裡沒有註解記號'],
  'scripts/tests/lib/test-source-comments.mjs': [3, '改版前的寫法,只當對照組'],
}
const stripsComments = (literal) => {
  const end = literal.lastIndexOf('/')
  return regexStripsComments(literal.slice(1, end), literal.slice(end + 1).replace('y', ''))
}
const regexStripsComments = (source, flags) => {
  const re = () => new RegExp(source, flags)
  const eats = (text) => re().exec(text)?.[0].includes('zq') ?? false
  return ['x; /* zq */ y', 'x; // zq\ny', '/* zq */', '// zq', '<p>{/* zq */}</p>'].some(eats) && !['x zq y', 'x/zq y', '# zq', '<p>{zq}</p>'].some(eats)
}
/** 這份原始碼裡,拿去取代的正規式有幾條是在剝註解(行號) */
function ownStrippers(path, text) {
  if (!/\.replace(?:All)?\(/.test(text) || !/\\\/(?:\\\*|\\\/|\.\*)/.test(text)) return []
  const tree = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, /\.tsx$/.test(path) ? ts.ScriptKind.TSX : /\.ts$/.test(path) ? ts.ScriptKind.TS : ts.ScriptKind.JSX)
  const consts = new Map()
  const lines = []
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && node.initializer && ts.isRegularExpressionLiteral(node.initializer) && ts.isIdentifier(node.name)) consts.set(node.name.text, node.initializer.text)
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && /^replace(?:All)?$/.test(node.expression.name.text)) {
      const by = node.arguments[0]
      const literal = by && ts.isRegularExpressionLiteral(by) ? by.text : by && ts.isIdentifier(by) ? consts.get(by.text) : undefined
      if (literal && stripsComments(literal)) lines.push(tree.getLineAndCharacterOfPosition(by.getStart(tree)).line + 1)
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return lines
}

// .sh / .py:perl 與 sed 的 s{…}{…} / s#…#…# / s/…/…/、python 的 re.sub 與先 re.compile 再 .sub、內嵌的 .replace(/…/) 與 awk 的 gsub(/…/)。
// 換成 JS 讀得懂的寫法再吃同一段樣本;sed 沒有 -E 時括號的跳脫相反,兩種都試。換不過來、裡面又有註解記號的一律算(寧可多登記)。
// 認不出來的:拆成好幾行寫的式子、變數組出來的式子、逐字元走的判讀。
const SUBSTITUTION = /(?<![\w$%.\\-])s([#{|@!,~/])/g
const PY_REGEX = String.raw`[rRbBuU]*("""|'''|"|')((?:\\[\s\S]|(?!\1)[\s\S])*)\1`
const foreignStrips = (body) => {
  const plain = body.replaceAll('[:space:]', '\\s').replaceAll('[:blank:]', ' \\t').replace(/\\h/g, '[ \\t]').replace(/\\A/g, '^').replace(/\\[zZ]/g, '$').replace(/\\Q(.*?)\\E/g, 'Q')
  const swapped = plain.replace(/\\([(){}|+?])|([(){}|+?])/g, (_, escaped, bare) => escaped ?? `\\${bare}`)
  let readable = false, basic = false // basic = 括號不成對,只可能是 sed 不帶 -E 的寫法,看反過來那一種就夠
  for (const source of [plain, swapped]) {
    try { if (regexStripsComments(source, 'gms')) return true; readable ||= source === plain } catch (error) { basic ||= source === plain && /Unmatched '\)'|Unterminated group/.test(error.message) }
  }
  return !readable && !basic && /\/\\?\*|\/\/|\\\/\\\//.test(body)
}
/** .sh / .py 裡拿去取代的式子有幾條是在剝註解(行號) */
function foreignStrippers(text) {
  const code = text.replace(/^[ \t]*#[^\n]*/gm, (m) => ' '.repeat(m.length)) // 整行的說明不是程式
  const lines = []
  const add = (at, hit) => { if (hit) lines.push(code.slice(0, at).split('\n').length) }
  for (const m of code.matchAll(SUBSTITUTION)) {
    const from = m.index + 2
    let depth = 1, end = -1
    for (let i = from; i < code.length && code[i] !== '\n'; i++) {
      if (code[i] === '\\') i++
      else if (m[1] === '{' && code[i] === '{') depth++
      else if (code[i] === (m[1] === '{' ? '}' : m[1]) && --depth === 0) { end = i; break }
    }
    if (end > from) add(m.index, foreignStrips(code.slice(from, end)))
  }
  for (const m of code.matchAll(new RegExp(String.raw`\bre\.sub\(\s*${PY_REGEX}`, 'g'))) add(m.index, foreignStrips(m[2]))
  for (const m of code.matchAll(new RegExp(String.raw`\b(?<name>\w+)\s*=\s*re\.compile\(\s*${PY_REGEX.replace('\\1)', '\\2)').replace(/\\1$/, '\\2')}`, 'g'))) add(m.index, new RegExp(String.raw`\b${m[1]}\.sub\(|\bre\.sub\(\s*${m[1]}\b`).test(code) && foreignStrips(m[3]))
  for (const m of code.matchAll(/(?:\.replace(?:All)?|\bg?sub)\(\s*\/((?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+)\//g)) add(m.index, foreignStrips(m[1]))
  return lines
}

test('守衛認得各種寫法的剝註解,也不誤認別的取代(對照組)', () => {
  const hit = (code) => ownStrippers('a.mjs', code).length
  assert.equal(hit(String.raw`const a = s.replace(/\/\*[\s\S]*?\*\//g, '')`), 1)
  assert.equal(hit(String.raw`const a = s.replace(/\/\*[^]*?\*\/|\/\/.*/g, (m) => m.replace(/[^\n]/g, ' '))`), 1)
  assert.equal(hit(String.raw`const LINE = /(^|[^:])\/\/.*$/gm; const a = s.replaceAll(LINE, '$1')`), 1, '先存成常數再用')
  assert.equal(hit(String.raw`const a = s.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/[^\n]*$/gm, '')`), 2, 'JSX 註解與整行註解')
  const shell = (code) => foreignStrippers(code).length
  assert.equal(shell(String.raw`X=$(perl -0777 -pe 's#/\*.*?\*/#(my $m = $&) =~ s/[^\n]/ /g; $m#gse')`), 1, 'perl,井字分隔(改版前的 check_tailwind_wildcard_in_docs.sh)')
  assert.equal(shell(String.raw`$src =~ s{/\*.*?\*/}{ (my $m = $&) =~ s/[^\n]//g; $m }gse;` + '\n' + String.raw`$src =~ s{^[ \t]*//[^\n]*}{}gm;`), 2, 'perl,大括號分隔(改版前的 check_pattern_invariants.sh)')
  assert.equal(shell(String.raw`sed -E 's@/\*.*\*/@@g; s@//.*@@'`), 2, 'sed -E')
  assert.equal(shell(String.raw`sed 's/\/\*\(.*\)\*\///g'`), 1, 'sed 不帶 -E,括號要跳脫')
  assert.equal(shell(String.raw`text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)`), 1, 'python re.sub')
  assert.equal(shell(String.raw`LINE = re.compile(r"\s//.*$")` + '\ntext = LINE.sub("", text)'), 1, 'python 先 compile 再 sub')
  assert.equal(shell(String.raw`LINE = re.compile(r"\s//.*$")` + '\nif LINE.search(text): pass'), 0, '只拿來找、沒有拿去取代')
  assert.equal(shell(String.raw`node -e 's.replace(/\/\*[^]*?\*\//g, "")'; awk '{ gsub(/\/\/.*/, ""); print }'`), 2, '內嵌的 node 與 awk')
  assert.equal(shell(String.raw`# s#/\*.*?\*/##g` + '\n' + String.raw`sed -E 's|https?://([^.]+)\.netlify\.app.*|\1|; s/[[:space:]]+$//; s#[^/]*/##'; sed 's/^\/\///'`), 0, '說明文字、網址、行尾空白、路徑、去掉開頭兩條斜線都不是剝註解')
  assert.equal(hit(String.raw`const a = p.replace(/\/[^/]*\/?$/, '').replace(/\*\/\s*$/, '').replace(/https?:\/\/\S+/g, '').replace(/\{[^}]*\}/g, '')`), 0, '路徑、註解結尾、網址、大括號都不是剝註解')
})

test('全庫除了 source-comments.mjs 只有登記過的幾處自己剝註解,每一處都寫得出理由', () => {
  const files = execFileSync('git', ['ls-files', '--', '*.mjs', '*.cjs', '*.js', '*.ts', '*.tsx', '*.sh', '*.py'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n')
    .filter((f) => !/(?:^|\/)(?:dist|vendor|retired|fork|template|product-template)\//.test(f)) // 產出與出貨副本由正本那一份代表
  assert.ok(files.length > 1000, `只讀到 ${files.length} 份 —— 量具沒在讀`)
  const found = {}
  for (const f of files) {
    const text = readFileSync(join(ROOT, f), 'utf8')
    const lines = /\.(?:sh|py)$/.test(f) ? foreignStrippers(text) : ownStrippers(f, text)
    if (lines.length) found[f] = lines
  }
  const unlisted = Object.entries(found).filter(([f, lines]) => (OWN_STRIPPERS[f]?.[0] ?? 0) < lines.length).map(([f, lines]) => `${f}:${lines.join('、')}`)
  assert.deepEqual(unlisted, [], '改用 scripts/lib/source-comments.mjs 的 maskComments(認得字串);真的不能引用才在 OWN_STRIPPERS 登記並寫理由')
  const gone = Object.entries(OWN_STRIPPERS).filter(([f, [n]]) => (found[f]?.length ?? 0) < n).map(([f]) => f)
  assert.deepEqual(gone, [], '這幾處已經沒有那麼多條了:把 OWN_STRIPPERS 的數字改小或拿掉')
})

test('shell 檢查共用的遮罩:字串裡的註解記號不算、後面看得到;css 沒有 // 註解;每一行長度不變', () => {
  const dir = join(ROOT, 'packages/design-system/ds-canonical/hooks')
  const mask = (fn, text) => execFileSync('bash', ['-s', '--', join(dir, 'lib/_comment_mask.sh'), fn, text], { input: 'source "$1" && printf %s "$3" | "$2"\n', encoding: 'utf8' })
  const css = '@source "../src/*.tsx";\n.a { color: red; // b\n}\n/* zq\n二 */ .b { content: \'/*\' } /* zq */ .c {}'
  assert.equal(mask('governance_mask_css_comments', css), css.replace(/\/\* zq\n二 \*\//, '     \n      ').replace('/* zq */', ' '.repeat(8)))
  const tsx = '<input accept="image/*" />\nconst bad = 1 // zq\n{/* zq */}'
  assert.equal(mask('governance_mask_comments', tsx), '<input accept="image/*" />\nconst bad = 1      \n          ')
  const quality = readFileSync(join(dir, 'check_consumer_code_quality.sh'), 'utf8').match(/^BODY=\$\(perl -0777 -pe '([^']+)'/m)?.[1].match(/^s\{(.+)\}\{defined \$1 \? \$1 : ""\}gsme$/)?.[1]
  assert.ok(quality, 'check_consumer_code_quality.sh 的剝註解那一行換了寫法,這一格要跟著改')
  // 同一條規則直接用 JS 跑(測試檔不准另外叫起 perl):比對式兩邊語法相同,旗標 gsm、第一組(字串)原樣放回
  const stripped = tsx.replace(new RegExp(quality, 'gsm'), (_, str) => str ?? '')
  assert.equal(stripped.includes('const bad = 1'), true)
  assert.equal(stripped.includes('{/*'), false)
})

test('引用不到這一支的出貨程式:註解記號在字串裡、東西在後面照樣看得到', async () => {
  const { cssImportsOf } = await import('../../../packages/storybook-config/addons/third-party-notices/plugin.ts')
  const css = '@import "tailwindcss";\n@source "../src/*.tsx";\n@plugin "@tailwindcss/typography";\n/* @plugin "no" */'
  assert.deepEqual(cssImportsOf(css), ['tailwindcss', '@tailwindcss/typography'])
  assert.deepEqual(cssImportsOf(oldStrip(css)), ['tailwindcss'], '對照組:舊正規式應該看不到後面的外掛,這個樣本才有意義(寫成 /**/*.tsx 就看得到)')
  const preview = readFileSync(join(ROOT, 'packages/storybook-config/preview.tsx'), 'utf8')
  const showCode = new RegExp(preview.match(/const COMMENTS = \/(.+)\/g\n/)[1], 'g')
  const story = "const url = 'https://a.b/*c*/d' // 給維護的人看\nconst glob = `src/**/*.tsx`\n{/* 量測用 */}\n<Link href=\"//cdn/x\" />"
  assert.equal(story.replace(showCode, (_, text) => text ?? ''), "const url = 'https://a.b/*c*/d' \nconst glob = `src/**/*.tsx`\n\n<Link href=\"//cdn/x\" />")
  const flow = readFileSync(join(ROOT, 'packages/storybook-config/addons/ui-flow/flow.css'), 'utf8')
  assert.equal(flat(maskComments(flow, { kind: 'css' })), flat(flow.replace(/\/\*[\s\S]*?\*\//g, '')), 'flow.css 的字串裡出現了註解記號,scene.test.mjs 那條會看漏')
})
