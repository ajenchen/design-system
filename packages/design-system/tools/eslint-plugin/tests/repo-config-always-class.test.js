'use strict';

/**
 * repo 根目錄 eslint.config.mjs 給 no-undefined-tailwind-utility 的 alwaysClass 兩面對照(check:react-hooks 實跑時用的就是那份設定)。
 * layout-space 的名字沒有註冊成 utility:`px-loose` 產不出 CSS,欄位標題會直接貼邊(2026-06-05 user「圖一 column header 文字貼邊」,在 resize-handle 的 story)。
 * 寫在哪個字串都要紅,單字常數、查表、緊貼 `${…}` 的那一截也算;長得像的代號、合法的任意值寫法、註解不紅。
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { ESLint } = require('eslint');

const ROOT = path.resolve(__dirname, '../../../../..');
const RULE = 'design-system/no-undefined-tailwind-utility';
const eslint = new ESLint({ cwd: ROOT });
const withoutAlwaysClass = new ESLint({
  cwd: ROOT,
  overrideConfig: [{ files: ['**/*.tsx'], rules: { [RULE]: ['error', { cssEntry: '.storybook/storybook.css' }] } }],
});

async function hits(code, linter = eslint) {
  const [result] = await linter.lintText(`${code}\n`, { filePath: path.join(ROOT, 'packages/design-system/src/components/FileItem/lint-probe.stories.tsx') });
  assert.equal(result.messages.filter((m) => m.fatal).length, 0, JSON.stringify(result.messages));
  return result.messages.filter((m) => m.ruleId === RULE).map((m) => m.message.match(/^"([^"]+)"/)[1]);
}

const SPACING_RED = [
  // 2026-06-05 604ee1cad 修掉的那一行
  ['export const A = () => <div className="flex items-center px-loose py-2" />', ['px-loose']],
  ["const pad = 'px-loose'; export const A = () => <div className={pad} />", ['px-loose']],
  ["const PAD = { sm: 'gap-tight', md: 'gap-2' }; export const A = ({ size }: any) => <div className={PAD[size]} />", ['gap-tight']],
  ["export const pad = 'md:-mx-loose hover:!gap-x-tight'", ['md:-mx-loose', 'hover:!gap-x-tight']],
  ["export const pad = (on: boolean) => `pb-bottom${on ? ' is-on' : ''}`", ['pb-bottom']],
  ["export const A = (on: boolean) => <div className={`space-y-cozy${on ? ' is-on' : ''}`} />", ['space-y-cozy']],
];
const SPACING_GREEN = [
  "export const pad = 'px-[var(--layout-space-loose)]'",
  "export const users = ['m-alan', 'p-loosely', 'loose', 'tight']",
  '// px-loose 是「鬆散間距」的簡稱\nexport const pad = 1',
];

for (const [code, expected] of SPACING_RED) test(`紅:${code}`, async () => assert.deepEqual(await hits(code), expected));
for (const code of SPACING_GREEN) test(`綠:${code}`, async () => assert.deepEqual(await hits(code), []));
test('拿掉 alwaysClass:單字常數看不到(這個選項就是補這個洞)', async () => assert.deepEqual(await hits("export const pad = 'px-loose'", withoutAlwaysClass), []));
