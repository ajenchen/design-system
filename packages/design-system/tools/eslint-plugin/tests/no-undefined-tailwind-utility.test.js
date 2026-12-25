'use strict';

/**
 * no-undefined-tailwind-utility 的兩面對照(BL-431):
 * - 紅:workspace 回報的四個名字各紅;其他吃顏色的根與非顏色的根寫錯一樣紅;各種 class 寫法(cn / cva / clsx 鍵 / 變數 / 屬性 / template)都抓得到;
 *   編譯器載不起來 = 儀器失效紅,不默默放行。
 * - 綠:DS 既有合法顏色(fg-muted / fg-secondary / 品牌與狀態色)、字級 class(text-body)、variant / important / 透明度 / 任意值、
 *   group / peer 標記不紅;長得像 utility 但不是 class 的字串(border-box、top-right、text/csv、比較式、cva 條件)不紅。
 * - 拿掉規則:同樣四個名字,其他四條規則全綠(= 這個洞原本存在)。
 * 判定用的主題 = repo 裡這一版的 DS tokens(fixtures/ds-entry.css 直接 @import 正本)。
 */

const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const test = require('node:test');
const assert = require('node:assert');
const { Linter } = require('eslint');
const { createRuleTester } = require('./_rule-tester');
const rule = require('../rules/no-undefined-tailwind-utility');
const plugin = require('../index');

const DS_ENTRY = path.join(__dirname, 'fixtures', 'ds-entry.css');
const CONSUMER_ENTRY = path.join(__dirname, 'fixtures', 'consumer-entry.css');
const withDs = [{ cssEntry: DS_ENTRY }];

const REPORTED = ['text-fg-placeholder', 'text-fg-success', 'text-fg-link', 'text-fg-danger'];

function undefinedUtility(cls) {
  return { messageId: 'undefinedUtility', data: { cls } };
}

const ruleTester = createRuleTester();

const VALID = [
  // DS 既有合法顏色:文字階層 / 品牌 / 狀態 / 表面 / 邊框
  {
    code: `const Row = () => <p className="text-foreground text-fg-secondary text-fg-muted text-fg-disabled" />;`,
    options: withDs,
  },
  {
    code: `const Badge = () => <span className="bg-brand text-on-emphasis bg-primary text-primary bg-error text-error-text bg-success-subtle text-warning-text border-border border-divider bg-surface-raised" />;`,
    options: withDs,
  },
  // 字級 class(@utility text-body 等)與 Tailwind 自己的 text-left / text-wrap
  {
    code: `const Copy = () => <p className="text-body text-caption text-h1 text-left text-wrap" />;`,
    options: withDs,
  },
  // variant / important / 透明度 / 任意值
  {
    code: `const Btn = () => <button className="hover:bg-neutral-hover md:text-fg-muted data-[state=open]:bg-primary !text-fg-muted bg-primary/50 bg-[var(--surface)] text-[13px]" />;`,
    options: withDs,
  },
  // group / peer 標記與不像 utility 的自訂 class(不判)
  {
    code: `const Item = () => <li className="group peer group/row lucide card" />;`,
    options: withDs,
  },
  // 長得像 utility、但不是 class 的字串
  {
    code: `const s = { boxSizing: 'border-box' }; const pos = 'top-right'; const mime = 'text/csv';`,
    options: withDs,
  },
  {
    code: `test('hidden text', () => {}); const label = 'Add filter group';`,
    options: withDs,
  },
  // class 情境裡的條件不是 class(比較式、三元的條件、cva 的 defaultVariants / compoundVariants 條件)
  {
    code: `const c = cn('flex', align === 'end' && 'justify-end', position === 'top-right' && 'fixed', side === 'top-left' ? 'pt-3' : 'pb-3');`,
    options: withDs,
  },
  {
    code: `const v = cva('inline-flex', { variants: { align: { start: 'justify-start' } }, compoundVariants: [{ align: 'start', class: 'ps-2' }], defaultVariants: { align: 'start' } });`,
    options: withDs,
  },
  // template literal 緊貼 \${} 的半個 class 不判(那是 no-dynamic-tailwind-class 的事)
  {
    code: 'const cls = `h-table-row-${size} flex`;',
    options: withDs,
  },
  // 只有根沒有值的字(自訂函式 ctl('h')、messages 文案)不判
  {
    code: `ctl('h'); const messages = { dynamicClass: 'h-table-row-sm row 塌掉' };`,
    options: withDs,
  },
  // 消費者自己在入口加的 @theme 顏色、自己寫的一般 class(名字長得像 utility 的 my-card):cssEntry 指到消費者入口就認得
  {
    code: `const A = () => <span className="text-approval-accent my-card" />;`,
    options: [{ cssEntry: CONSUMER_ENTRY }],
  },
];

const INVALID = [
  // 1-4. workspace 0.1.0-beta.161 回報的四個名字(BL-431),各自紅
  ...REPORTED.map((cls) => ({
    code: `const Row = () => <span className="text-caption ${cls}" />;`,
    options: withDs,
    errors: [undefinedUtility(cls)],
  })),
  // 5. 吃顏色的每一個根寫錯都紅(text / bg / border 各邊 / ring / outline / divide / fill / stroke / placeholder / caret / accent / decoration / shadow / from / via / to)
  {
    code: `const X = () => <div className="bg-fg-link border-fg-link border-t-fg-link border-x-fg-link border-s-fg-link ring-fg-link outline-fg-link divide-fg-link fill-fg-link stroke-fg-link placeholder-fg-link caret-fg-link accent-fg-link decoration-fg-link shadow-fg-link from-fg-link via-fg-link to-fg-link" />;`,
    options: withDs,
    errors: [
      'bg-fg-link', 'border-fg-link', 'border-t-fg-link', 'border-x-fg-link', 'border-s-fg-link', 'ring-fg-link',
      'outline-fg-link', 'divide-fg-link', 'fill-fg-link', 'stroke-fg-link', 'placeholder-fg-link', 'caret-fg-link',
      'accent-fg-link', 'decoration-fg-link', 'shadow-fg-link', 'from-fg-link', 'via-fg-link', 'to-fg-link',
    ].map(undefinedUtility),
  },
  // 6. 非顏色的根一併涵蓋(編譯器實測):不存在的字級 / 高度 token、v4 沒有的 ring-dashed
  {
    code: `const Y = () => <div className="text-body-xl h-table-row-xl ring-dashed" />;`,
    options: withDs,
    errors: [undefinedUtility('text-body-xl'), undefinedUtility('h-table-row-xl'), undefinedUtility('ring-dashed')],
  },
  // 7. variant / important / 透明度修飾一樣抓
  {
    code: `const Z = () => <a className="md:text-fg-link !text-fg-link text-fg-link/50 hover:bg-fg-danger" />;`,
    options: withDs,
    errors: [
      undefinedUtility('md:text-fg-link'), undefinedUtility('!text-fg-link'),
      undefinedUtility('text-fg-link/50'), undefinedUtility('hover:bg-fg-danger'),
    ],
  },
  // 8. 各種 class 寫法:cn 參數 / clsx 物件鍵 / cva 基底、變體值、compoundVariants 的 class / tv slots
  {
    code: `const a = cn('flex', isLink && 'text-fg-link'); const b = clsx({ 'text-fg-success': ok });`,
    options: withDs,
    errors: [undefinedUtility('text-fg-link'), undefinedUtility('text-fg-success')],
  },
  {
    code: `const v = cva('text-fg-placeholder', { variants: { tone: { danger: 'text-fg-danger' } }, compoundVariants: [{ tone: 'danger', class: 'bg-fg-danger' }] }); const t = tv({ slots: { base: 'text-fg-link' } });`,
    options: withDs,
    errors: [
      undefinedUtility('text-fg-placeholder'), undefinedUtility('text-fg-danger'),
      undefinedUtility('bg-fg-danger'), undefinedUtility('text-fg-link'),
    ],
  },
  // 9. 名字表示 class 的變數 / 屬性 / 查表 / xxxClassName 屬性 / template literal
  {
    code: `const linkClass = 'text-fg-link'; const opts = { className: 'text-fg-success' }; const c = cn({ sm: 'text-fg-danger' }[size]);`,
    options: withDs,
    errors: [undefinedUtility('text-fg-link'), undefinedUtility('text-fg-success'), undefinedUtility('text-fg-danger')],
  },
  {
    code: 'const P = () => <Field labelClassName="text-fg-placeholder" className={`flex ${gap} text-fg-link`} />;',
    options: withDs,
    errors: [undefinedUtility('text-fg-placeholder'), undefinedUtility('text-fg-link')],
  },
  // 10. class 情境以外、但明顯是一串 class(每個字都是 utility、至少一個產生得出樣式)
  {
    code: `function linkStyle() { return 'inline-flex group/avatar text-fg-link'; }`,
    options: withDs,
    errors: [undefinedUtility('text-fg-link')],
  },
  // 11. 消費者自加的顏色 / 一般 class,只用 DS 入口判 → 紅(訊息提示把 cssEntry 指到自己的入口)
  {
    code: `const A = () => <span className="text-approval-accent my-card" />;`,
    options: withDs,
    errors: [undefinedUtility('text-approval-accent'), undefinedUtility('my-card')],
  },
  // 12. 編譯器載不起來 = 儀器失效:每個檔紅一次並寫原因,不默默放行
  {
    code: `const Row = () => <span className="text-fg-link" />;`,
    options: [{ cssEntry: path.join(__dirname, 'fixtures', 'missing-entry.css') }],
    errors: [{ messageId: 'oracleUnavailable' }],
  },
];

ruleTester.run('no-undefined-tailwind-utility', rule, { valid: VALID, invalid: INVALID });

test('拿掉這條規則:四個回報的名字在其他四條 recommended 規則下全綠(洞原本存在)', () => {
  const linter = new Linter();
  const code = `const Row = () => <span className="${REPORTED.join(' ')}" />;`;
  const languageOptions = { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } };
  const recommended = plugin.configs.recommended;
  const withoutRule = Object.fromEntries(
    Object.entries(recommended.rules).filter(([name]) => name !== 'design-system/no-undefined-tailwind-utility')
  );
  assert.equal(Object.keys(withoutRule).length, 4);
  const greenWithout = linter.verify(code, [{ plugins: recommended.plugins, languageOptions, rules: withoutRule }]);
  assert.deepEqual(greenWithout, []);
  const redWith = linter.verify(code, [
    {
      plugins: recommended.plugins,
      languageOptions,
      rules: { ...withoutRule, 'design-system/no-undefined-tailwind-utility': ['error', { cssEntry: DS_ENTRY }] },
    },
  ]);
  assert.deepEqual(
    redWith.map((m) => m.message.match(/^"([^"]+)"/)[1]),
    REPORTED
  );
});

test('消費端 governance:check 走的 TypeScript 路徑(scanSourceText)與這條規則逐格同結果:上面每個 valid / invalid 案例的 class、行、欄都一樣', () => {
  const ts = require('typescript');
  const { getOracle, combineJudges, scanSourceText } = require('../lib/ds-tailwind-utility');
  const linter = new Linter();
  const languageOptions = { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } };
  let compared = 0;
  for (const testCase of [...VALID, ...INVALID]) {
    const cssEntry = testCase.options?.[0]?.cssEntry;
    if (cssEntry && !fs.existsSync(cssEntry)) continue; // 儀器失效那一格兩邊各自有測(規則 = oracleUnavailable;checker = test-consumer-governance)
    const viaEslint = linter
      .verify(testCase.code, [{ plugins: { 'design-system': plugin }, languageOptions, rules: { 'design-system/no-undefined-tailwind-utility': ['error', ...(testCase.options || [])] } }])
      .map((m) => `${m.line}:${m.column} ${m.message.match(/^"([^"]+)"/)[1]}`);
    const judge = combineJudges([getOracle(process.cwd(), cssEntry).judge]);
    const viaTypescript = scanSourceText({ ts, text: testCase.code, fileName: 'case.tsx', judge })
      .map((finding) => `${finding.line}:${finding.column + 1} ${finding.cls}`);
    assert.deepEqual(viaTypescript, viaEslint, testCase.code);
    compared += 1;
  }
  assert.equal(compared, VALID.length + INVALID.length - 1);
});

test('recommended 設定裡這條是 error', () => {
  assert.equal(plugin.configs.recommended.rules['design-system/no-undefined-tailwind-utility'], 'error');
});

test('編輯器長駐:CSS 入口改了(加了 token),2 秒內重新載入,不用重開 ESLint', async () => {
  const { getOracle } = require('../lib/ds-tailwind-utility');
  // 入口要放在 repo 裡(從入口位置解析 tailwindcss);用完刪掉
  const dir = fs.mkdtempSync(path.join(__dirname, 'fixtures', '.tmp-'));
  assert.ok(dir && fs.existsSync(dir));
  const entry = path.join(dir, 'entry.css');
  try {
    fs.writeFileSync(entry, `@import "../ds-entry.css";\n`);
    const before = getOracle(process.cwd(), entry).judge(['text-fresh-token']);
    assert.equal(before.get('text-fresh-token').generates, false);
    fs.writeFileSync(entry, `@import "../ds-entry.css";\n@theme inline { --color-fresh-token: red; }\n`);
    const future = new Date(Date.now() + 5000);
    fs.utimesSync(entry, future, future);
    await new Promise((resolve) => setTimeout(resolve, 2100));
    const after = getOracle(process.cwd(), entry).judge(['text-fresh-token']);
    assert.equal(after.get('text-fresh-token').generates, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('預設入口(不帶 cssEntry)從專案根解析 DS 的兩行入口;專案根沒有 DS 時是儀器失效、寫出原因', () => {
  const { getOracle } = require('../lib/ds-tailwind-utility');
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-lint-empty-'));
  assert.ok(empty && fs.existsSync(empty));
  try {
    const oracle = getOracle(empty, undefined);
    assert.equal(oracle.judge(['text-fg-link']), null);
    assert.match(oracle.error, /@tailwindcss\/node|@qijenchen\/design-system|tailwindcss/);
  } finally {
    fs.rmSync(empty, { recursive: true, force: true });
  }
});

test('同檔候選依首次出現排序、每批至多 256 個，保留重複診斷及跨主題失效', () => {
  const ts = require('typescript');
  const { combineJudges, scanSourceText } = require('../lib/ds-tailwind-utility');
  const words = Array.from({ length: 512 }, (_, i) => 'w-' + i);
  const text = '<><i className="text-fg-link" /><i className="' + words.join(' ') + ' text-fg-link" /></>';
  const scan = (judge) => scanSourceText({ ts, text, fileName: 'Probe.tsx', judge });
  const calls = [];
  const makeJudge = (known) => (tokens) => new Map(tokens.map((t) => [
    t, { generates: known || t !== 'text-fg-link', looksLikeUtility: true, isMarker: false, hasValue: true },
  ]));
  const absent = makeJudge(false);
  const findings = scan((tokens) => { calls.push(tokens); return absent(tokens); });
  assert.deepEqual(calls.map((c) => c.length), [256, 256, 1]);
  assert.deepEqual(calls.flat(), ['text-fg-link', ...words]);
  assert.deepEqual(findings.map((v) => v.column), [text.indexOf('text-fg-link'), text.lastIndexOf('text-fg-link')]);
  assert.deepEqual(scan(combineJudges([absent, makeJudge(true)])), []);
  assert.equal(scan(combineJudges([absent, (tokens) => tokens.includes('w-300') ? null : absent(tokens)])), null);
  assert.equal(scan(() => null), null);
});
