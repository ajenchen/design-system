'use strict';

/**
 * repo 根目錄 eslint.config.mjs 裡 no-restricted-syntax 三條、no-undef 與 no-ref-write-in-render 的兩面對照(check:react-hooks 實跑時用的就是那份設定)。
 * 1 點得到卻不是按鈕:只有字或圖、又沒有鍵盤操作的元素接 onClick → 紅;真的按鈕、補了鍵盤操作、外框裡面有元件 → 綠。
 * 2 浮層不直接用 Radix 的 Portal:直接用、或具名匯入 → 紅;經 createOverlayPortal 包過、拖曳影像那類 createPortal → 綠。
 * 3 腳本不用沒宣告的名字(BL-1394):匯入被刪掉、用的地方還在,或忘了宣告的全小寫名字 → 紅;Node 與頁面裡真的有的名字 → 綠。
 * 4 重畫當下不寫 ref(BL-1450):元件 / hook 本體、memo / useMemo 裡、包在 if 裡 → 紅;寫在 effect、事件、ref callback,或是 null 才建一次 → 綠。
 * 5 useLayoutEffect 從 hooks/effects.ts 拿(BL-1450):直接用 React 的、或從 react 具名匯入 → 紅;從 effects 匯入 → 綠。
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { ESLint } = require('eslint');

const ROOT = path.resolve(__dirname, '../../../../..');
const eslint = new ESLint({ cwd: ROOT });
const CLICK_RED = [
  '<div className="cursor-pointer" onClick={onOpen}>{name}</div>',
  '<span onClick={onOpen}><b>{name}</b></span>',
  '<img alt="" src="a.png" onClick={onOpen} />',
  '<ul><li onClick={() => onOpen(name)}>{name}</li></ul>',
];
const CLICK_GREEN = [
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
const PORTAL_RED = [
  "import * as PopoverPrimitive from '@radix-ui/react-popover'\nexport const Panel = ({ children }: any) => <PopoverPrimitive.Portal>{children}</PopoverPrimitive.Portal>",
  "import * as DialogPrimitive from '@radix-ui/react-dialog'\nexport const DialogPortal = DialogPrimitive.Portal",
  "import * as DialogPrimitive from '@radix-ui/react-dialog'\nexport const DialogPortal = DialogPrimitive.DialogPortal",
  "import { Portal } from '@radix-ui/react-hover-card'\nexport const Card = Portal",
  "import * as PortalPrimitive from '@radix-ui/react-portal'\nexport const Layer = PortalPrimitive.Root",
];
const PORTAL_GREEN = [
  "import * as PopoverPrimitive from '@radix-ui/react-popover'\nimport { createOverlayPortal } from '../../lib/overlay-portal'\nexport const PopoverPortal = createOverlayPortal(PopoverPrimitive.Portal)",
  "import { createPortal } from 'react-dom'\nexport const Drag = ({ children }: any) => createPortal(children, document.body)",
  "import * as ReactDOM from 'react-dom'\nexport const Drag = ({ children }: any) => ReactDOM.createPortal(children, document.body)",
];

const LAYOUT_RED = [
  "import * as React from 'react'\nexport const useMeasured = (measure: () => void) => React.useLayoutEffect(measure, [measure])",
  "import { useLayoutEffect } from 'react'\nexport const useMeasured = (measure: () => void) => useLayoutEffect(measure, [measure])",
];
const LAYOUT_GREEN = [
  "import { useLayoutEffect } from '@/design-system/hooks/effects'\nexport const useMeasured = (measure: () => void) => useLayoutEffect(measure, [measure])",
];

async function hits(code, phrase) {
  const [result] = await eslint.lintText(`${code}\n`, { filePath: path.join(ROOT, 'packages/design-system/src/components/FileItem/lint-probe.tsx') });
  assert.equal(result.messages.filter((m) => m.fatal).length, 0, JSON.stringify(result.messages));
  return result.messages.filter((m) => m.ruleId === 'no-restricted-syntax' && m.message.includes(phrase)).length;
}
const clickHits = (jsx) => hits(`import { Radio, Menu } from './x'\nexport function Row({ name, onOpen, children, ...props }: any) { return ${jsx} }`, 'Check 6.2');
const portalHits = (code) => hits(code, 'createOverlayPortal');

for (const jsx of CLICK_RED) test(`紅:${jsx}`, async () => assert.equal(await clickHits(jsx), 1));
for (const jsx of CLICK_GREEN) test(`綠:${jsx}`, async () => assert.equal(await clickHits(jsx), 0));
for (const code of PORTAL_RED) test(`紅:${code.split('\n').at(-1)}`, async () => assert.ok(await portalHits(code) > 0));
for (const code of PORTAL_GREEN) test(`綠:${code.split('\n').at(-1)}`, async () => assert.equal(await portalHits(code), 0));
for (const code of LAYOUT_RED) test(`紅:${code.replace('\n', ' ')}`, async () => assert.equal(await hits(code, 'hooks/effects.ts'), 1));
for (const code of LAYOUT_GREEN) test(`綠:${code.replace('\n', ' ')}`, async () => assert.equal(await hits(code, 'hooks/effects.ts'), 0));

const UNDEF_RED = [
  ['scripts/probe.mjs', "import { validateProvenanceStatement } from './x.mjs'\nexport const check = (a) => validateProvenanceStatement(a.predicateType === provenanceType)"],
  ['scripts/probe.mjs', "export const readName = () => name"], // 瀏覽器也有 name、status,不能因此放過
  ['scripts/probe.mjs', "export const load = () => require('node:fs')"], // .mjs 沒有 require
  ['packages/storybook-config/probe.cjs', "module.exports = () => provenanceType"],
  ['packages/governance/probe.js', "module.exports = () => provenanceType"],
];
const UNDEF_GREEN = [
  ['scripts/probe.mjs', "export const run = (page) => page.evaluate(() => getComputedStyle(document.body).color + CSS.escape(location.hash))"],
  ['scripts/probe.mjs', "export const sum = async (url) => Buffer.from(await (await fetch(url)).arrayBuffer()).length + process.argv.length"],
  ['packages/storybook-config/probe.cjs', "module.exports = require('node:path').join(__dirname, __filename)"],
];
async function undefHits([file, code]) {
  const [result] = await eslint.lintText(`${code}\n`, { filePath: path.join(ROOT, file) });
  assert.equal(result.messages.filter((m) => m.fatal).length, 0, JSON.stringify(result.messages));
  return result.messages.filter((m) => m.ruleId === 'no-undef').length;
}
for (const probe of UNDEF_RED) test(`紅:${probe.join(' ')}`, async () => assert.equal(await undefHits(probe), 1));
for (const probe of UNDEF_GREEN) test(`綠:${probe.join(' ')}`, async () => assert.equal(await undefHits(probe), 0));

const REF_RED = [
  'export function Row({ value }) { const latest = useRef(value); latest.current = value; return <i>{value}</i> }',
  'export function useLatest(value) { const latest = useRef(value); latest.current = value; return latest }',
  'export const Row = memo(function ({ value }) { const latest = useRef(value); latest.current = value; return <i>{value}</i> })',
  'export const Row = React.forwardRef(({ value }, ref) => { const latest = useRef(value); if (value) latest.current = value; return <i ref={ref}>{value}</i> })',
  'export function Row({ value }) { const latest = useRef(value); useMemo(() => { latest.current = value }, [value]); return <i>{value}</i> }',
  'export function Row({ value }) { const latest = useRef(value); if (latest.current !== value) latest.current = value; return <i>{value}</i> }',
  'export function Row({ value }) { const latest = useRef(null); if (latest.current) latest.current = value; return <i>{value}</i> }',
  'export function Row({ value }) { const latest = useRef(null); if (latest.current === null) { start(); } else { latest.current = value; } return <i>{value}</i> }',
  'export function Row({ value }) { const renders = useRef(0); renders.current++; return <i>{value}</i> }',
  'export function Row({ value }) { const latest = useRef({}); return <i style={(latest.current = { opacity: value })} /> }',
]
const REF_GREEN = [
  'export function Row({ value }) { const latest = useRef(value); useInsertionEffect(() => { latest.current = value }); return <i>{value}</i> }',
  'export function Row({ value }) { const latest = useRef(value); return <button type="button" onClick={() => { latest.current = value }}>{value}</button> }',
  'export function Row({ value }) { const latest = useRef(null); return <i ref={(el) => { latest.current = el }}>{value}</i> }',
  'export function Row() { const store = useRef(null); if (store.current === null) store.current = new Map(); return <i>{store.current.size}</i> }',
  'export function Row() { const store = useRef(null); store.current ??= new Map(); return <i>{store.current.size}</i> }',
  'export function Row() { const store = useRef(null); if (!store.current) store.current = new Map(); return <i>{store.current.size}</i> }',
  'export function Row({ value }) { const latest = useRef(value); const save = () => { latest.current = value }; return <button type="button" onClick={save}>{value}</button> }',
]
async function refHits(code) {
  const [result] = await eslint.lintText(`${code}\n`, { filePath: path.join(ROOT, 'packages/design-system/src/components/FileItem/lint-probe.tsx') });
  assert.equal(result.messages.filter((m) => m.fatal).length, 0, JSON.stringify(result.messages));
  return result.messages.filter((m) => m.ruleId === 'repo/no-ref-write-in-render').length;
}
for (const code of REF_RED) test(`紅:${code}`, async () => assert.equal(await refHits(code), 1));
for (const code of REF_GREEN) test(`綠:${code}`, async () => assert.equal(await refHits(code), 0));
