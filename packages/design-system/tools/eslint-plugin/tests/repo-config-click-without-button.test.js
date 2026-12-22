'use strict';

/**
 * repo 根目錄 eslint.config.mjs「點得到卻不是按鈕」那一條的兩面對照(check:react-hooks 實跑時用的就是那份設定)。
 * 只有字或圖、又沒有鍵盤操作的元素接 onClick → 紅;真的按鈕、補了鍵盤操作、外框裡面有元件 → 綠。
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { ESLint } = require('eslint');

const ROOT = path.resolve(__dirname, '../../../../..');
const eslint = new ESLint({ cwd: ROOT });
const RED = [
  '<div className="cursor-pointer" onClick={onOpen}>{name}</div>',
  '<span onClick={onOpen}><b>{name}</b></span>',
  '<img alt="" src="a.png" onClick={onOpen} />',
  '<ul><li onClick={() => onOpen(name)}>{name}</li></ul>',
];
const GREEN = [
  '<button type="button" onClick={onOpen}>{name}</button>',
  '<div role="button" tabIndex={0} onKeyDown={onOpen} onClick={onOpen}>{name}</div>',
  '<div onClick={onOpen}><Radio />{name}</div>', // 整張選項卡放大內層單選鈕的點擊範圍
  '<div onClick={onOpen}><Menu.Item /></div>',
  '<div onClick={onOpen}><p><button type="button">{name}</button></p></div>',
  '<div onClick={onOpen}>{children}</div>',
  '<div {...props} onClick={onOpen}>{name}</div>',
  '<Radio onClick={onOpen}>{name}</Radio>',
  '<div><p>{name}</p></div>',
];

async function hits(jsx) {
  const code = `import { Radio, Menu } from './x'\nexport function Row({ name, onOpen, children, ...props }: any) { return ${jsx} }\n`;
  const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, 'packages/design-system/src/components/FileItem/lint-probe.tsx') });
  assert.equal(result.messages.filter((m) => m.fatal).length, 0, JSON.stringify(result.messages));
  return result.messages.filter((m) => m.ruleId === 'no-restricted-syntax' && m.message.includes('Check 6.2')).length;
}

for (const jsx of RED) test(`紅:${jsx}`, async () => assert.equal(await hits(jsx), 1));
for (const jsx of GREEN) test(`綠:${jsx}`, async () => assert.equal(await hits(jsx), 0));
