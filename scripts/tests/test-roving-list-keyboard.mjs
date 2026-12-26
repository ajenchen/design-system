#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#列上有小按鈕的一串 「按鍵判定 + 落點 + Tab 停靠點 + 真焦點宿主的執行 = `src/lib/roving-list-keyboard.ts`」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#列上有小按鈕的一串 「| `Tab` / `Shift+Tab` | **一下就離開這一串**(往下 / 往上一站) |」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#列上有小按鈕的一串 「焦點在它上面時,`↑` `↓`、`Home` / `End`、`PageUp` / `PageDown` 歸它調值;`←` `→` 照上表在這一項的東西之間走,`Tab` 照樣一下離開」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#列上有小按鈕的一串 「插入點已在字尾、沒有選取、不在輸入法組字中,按 `→` 走到後面那一個」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#工具列:整條一站 「**至少 3 顆才是工具列**」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#工具列:整條一站 「| `→` / `←` | 下一顆 / 上一顆;到頭尾停住,**不繞回**」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#工具列:整條一站 「- **單選分段(`SegmentedControl`)放在工具列裡**」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#工具列:整條一站 「= 不當工具列**:跟少於 3 顆同一個做法(`role="group"`、每顆一站、不接方向鍵)」
 * @gate-contract
 *   保證: 「列上有小按鈕的一串」的共用鍵盤判定(lib/roving-list-keyboard.ts `resolveRovingKey` / `pickRovingTarget` /
 *        `pickRovingTabStop` / `applyRovingAction`)對四個宿主(側欄、檔案清單、樹、Command)的每一種狀態都回
 *        keyboard-model-canonical.md「列上有小按鈕的一串」按鍵表寫的那個動作;X4(按鈕上 Home / End 換到頭尾項)、
 *        X6(列上選單鈕按 ↓ 換下一項)、X7(按鈕上 Shift+Tab 一下離開)三處統一成側欄做法。
 *        決定來源:governance/planning/2026-09-25-interaction-and-hover-remediation.md B9 + 〇節「09-26 同意清單回覆」。
 *   紅: 判定表任一格與輸出不符即 exit 1(判定表列的是**期望值**,不是抄輸出);呼叫端(四個宿主)任一個沒有真的呼叫
 *        共用判定、或舊的平行實作(TreeView/tree-keyboard-route.ts)還在 → exit 1;
 *        `--selftest` 用合併前三處不一致的舊行為當對照組(樹:按鈕上 Home / End 不處理、選單鈕 ↓ 讓給按鈕、Shift+Tab 交給瀏覽器),
 *        判定表必須抓到 ≥ 5 格不符,抓不到 = 判定表沒在驗 X4 / X6 / X7 → exit 1。
 *   綠: 全部相符時綠;純函式與假元素(只有 focus / preventDefault 兩個方法),無時鐘、無隨機、無瀏覽器,重複跑結果恆等。
 *   2026-09-29 加(待辦總帳 N46):(1) `typeahead` 宿主(樹)項目上打字 → `typeahead`,平面清單照舊不處理;
 *        (2)「isTextEntryElement 的消費者」段:判斷式本身的判定表 + carousel.tsx 根容器方向鍵必先問它(修前形狀 = 沒那一行,同段自帶對照組必紅)。
 *   2026-12-19 加(BL-633):「工具列」段 —— `resolveToolbarKey` 判定表(keyboard-model-canonical.md「工具列:整條一站 + ← →」按鍵表:
 *        → / ← 換控件、Home / End、Tab / Shift+Tab 一下離開、↑↓ / Enter / 空白鍵 / 修飾鍵不處理、文字輸入與巢狀組合元件讓出方向鍵);
 *        同段自帶對照組 = 改前的工具列(沒有任何按鍵處理,每顆一站)必須被抓到 ≥ 4 格;宿主(Toolbar、Calendar 工具列;BulkActionBar 的根就是 Toolbar)真的接
 *        共用的 useToolbarKeyboard、而 useToolbarKeyboard 真的呼叫 resolveToolbarKey;3 顆門檻 = APG 原文的 3。
 *   0.1.0-beta.168 起 useToolbarKeyboard 住 lib/toolbar-keyboard.ts、ToolbarRadiosContext 住 lib/toolbar-radios-context.ts(用到 React 的部分搬出判定檔,
 *        Dialog 等只 import 判定函式的元件不再帶 React import 進打包):宿主 import 與 hook 本體讀那一支;判定與 DOM 小工具照舊讀 lib/roving-list-keyboard.ts,
 *        另加一格「判定檔不 import React」。
 *
 *   BL-246 加「複合元件停靠點」段:`pickCompositeTabStop` 判定表 7 格 + 兩個呼叫端都用同一支 `compositeTabStopOf`。
 *
 * 樹專屬的格(展開 / 收合 / 回上一層 / 重排)另在 scripts/tests/test-tree-keyboard-route.mjs(同一支純函式,以樹的輸入形狀驗)。
 * 瀏覽器實按:scripts/gates/browser/sidebar-menu-keyboard-invariant.mjs / scripts/gates/browser/tree-view-keyboard-route-invariant.mjs。
 *
 * Run: `node scripts/tests/test-roving-list-keyboard.mjs`(`--selftest` 跑對照組)
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  adjustsWithVerticalKeys,
  applyRovingAction,
  isCaretAtEnd,
  isTextEntryElement,
  pickCompositeTabStop,
  pickRovingTabStop,
  pickRovingTarget,
  releasesArrowRight,
  resolveRovingKey,
  resolveToolbarKey,
  TOOLBAR_MIN_CONTROLS,
} from '../../packages/design-system/src/lib/roving-list-keyboard.ts'
import { ROW_OWN_CLICK, ROW_OWN_CLICK_TAKES_POINTER } from '../../packages/design-system/src/lib/pointer-press.ts'
import { maskComments } from '../lib/source-comments.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const SELFTEST = process.argv.includes('--selftest')
// --selftest 只跑判定表對照組就結束(既有行為);消費者段的對照組在正常跑時一併驗(它是純字串比對,不依賴任何環境)
const SELFTEST_CONSUMERS = !SELFTEST

const base = {
  key: '', focus: 'item', controlCount: 0, controlIndex: -1, defaultPrevented: false,
  metaKey: false, ctrlKey: false, altKey: false, shiftKey: false,
}
const item = (key, extra = {}) => ({ ...base, key, ...extra })
const ctl = (key, controlIndex, controlCount, extra = {}) => ({ ...base, key, focus: 'control', controlIndex, controlCount, ...extra })
const tree = (hasChildren, expanded, hasParent = true) => ({ tree: { hasChildren, expanded, hasParent } })
const show = (a) => (a.type === 'control' ? `control#${a.index}` : a.type === 'reorder' ? `reorder:${a.key}` : a.type === 'typeahead' ? `typeahead:${a.char}` : a.type)

// [名稱, 輸入, 期望] —— 期望值照 keyboard-model-canonical.md「列上有小按鈕的一串」與各宿主 spec 的按鍵表逐格寫
const TABLE = [
  // ── 平面清單(側欄 / 檔案清單):焦點在項目上 ──
  ['項目上 ↓ → 下一項', item('ArrowDown'), 'item-next'],
  ['項目上 ↑ → 上一項', item('ArrowUp'), 'item-prev'],
  ['項目上 Home → 第一項(X2)', item('Home'), 'item-first'],
  ['項目上 End → 最後一項(X2)', item('End'), 'item-last'],
  ['項目上 → → 進第一顆按鈕', item('ArrowRight', { controlCount: 2 }), 'control#0'],
  ['項目上 →(沒有按鈕)→ 不動', item('ArrowRight'), 'consume'],
  ['平面清單項目上 ← → 不動', item('ArrowLeft', { controlCount: 2 }), 'consume'],
  ['項目上 Tab → 一下離開', item('Tab', { controlCount: 2 }), 'leave'],
  ['項目上 Shift+Tab → 一下離開', item('Tab', { shiftKey: true }), 'leave'],
  ['項目上 Enter → 項目自己的預設動作', item('Enter'), 'activate-item'],
  ['項目上空白鍵 → 項目自己的預設動作', item(' '), 'activate-item'],
  ['項目上 Alt+↓ → 不搶', item('ArrowDown', { altKey: true }), 'none'],
  ['項目上 Ctrl+↓ → 不搶(修飾鍵層留給瀏覽器 / 輔助科技)', item('ArrowDown', { ctrlKey: true }), 'none'],
  ['外層已 preventDefault → 不搶', item('ArrowDown', { defaultPrevented: true }), 'none'],
  ['項目上打字 → 不處理(平面清單:側欄 / 檔案清單沒有打字跳位)', item('a'), 'none'],
  ['typeahead 宿主(樹)項目上打字 → 打字跳位(2026-09-29 N46;W3C APG Tree View "Type a character")', item('a', { typeahead: true }), 'typeahead:a'],
  ['typeahead 宿主項目上空白鍵 → 仍是預設動作', item(' ', { typeahead: true }), 'activate-item'],
  ['typeahead 宿主項目上 Ctrl+a → 不搶', item('a', { typeahead: true, ctrlKey: true }), 'none'],
  ['typeahead 宿主按鈕上打字 → 不處理', ctl('a', 0, 2, { typeahead: true }), 'none'],
  // ── 焦點在這一項的按鈕上 ──
  ['第 1 顆(共 2 顆)按 → → 第 2 顆', ctl('ArrowRight', 0, 2), 'control#1'],
  ['最後一顆按 → → 不動', ctl('ArrowRight', 1, 2), 'consume'],
  ['第 2 顆按 ← → 第 1 顆', ctl('ArrowLeft', 1, 2), 'control#0'],
  ['第 1 顆按 ← → 回項目', ctl('ArrowLeft', 0, 2), 'item'],
  ['按鈕上 ↓ → 下一項(X3)', ctl('ArrowDown', 0, 2), 'item-next'],
  ['按鈕上 ↑ → 上一項(X3)', ctl('ArrowUp', 1, 2), 'item-prev'],
  ['按鈕上 Home → 第一項(X4 統一成側欄做法)', ctl('Home', 1, 2), 'item-first'],
  ['按鈕上 End → 最後一項(X4 統一成側欄做法)', ctl('End', 0, 2), 'item-last'],
  ['選單鈕(aria-haspopup)上 ↓ → 下一項,不開選單(X6 統一成側欄做法)', ctl('ArrowDown', 0, 2, { actionHasPopup: true }), 'item-next'],
  ['按鈕上 Tab → 一下離開(先回項目,不擋預設)', ctl('Tab', 0, 2), 'leave'],
  ['按鈕上 Shift+Tab → 一下離開(X7 統一成側欄做法)', ctl('Tab', 1, 2, { shiftKey: true }), 'leave'],
  ['按鈕上 Enter → 那顆按鈕自己的動作', ctl('Enter', 0, 2), 'activate-control'],
  ['按鈕上空白鍵 → 那顆按鈕自己的動作', ctl(' ', 0, 2), 'activate-control'],
  ['按鈕上 Alt+↓ → 不搶', ctl('ArrowDown', 0, 2, { altKey: true }), 'none'],
  ['按鈕上 Cmd+Shift+↑ → 不重排(重排只從項目上發動)', ctl('ArrowUp', 0, 2, { metaKey: true, shiftKey: true, reorderable: true }), 'none'],
  ['列裡的輸入框上 ← → 屬於插入點', ctl('ArrowLeft', 0, 2, { controlIsTextEntry: true }), 'none'],
  ['列裡的輸入框、插入點在字尾按 → → 走到後面那一個', ctl('ArrowRight', 0, 2, { controlIsTextEntry: true, caretAtEnd: true }), 'control#1'],
  ['列裡的輸入框、插入點不在字尾按 → → 移插入點', ctl('ArrowRight', 0, 2, { controlIsTextEntry: true, caretAtEnd: false }), 'none'],
  ['列裡的輸入框、沒說插入點在哪 → 不搶', ctl('ArrowRight', 0, 2, { controlIsTextEntry: true }), 'none'],
  ['列裡的輸入框、字尾按 Shift+→ → 不搶', ctl('ArrowRight', 0, 2, { controlIsTextEntry: true, caretAtEnd: true, shiftKey: true }), 'none'],
  ['列裡的輸入框是最後一個、字尾按 → → 不動,照舊歸它', ctl('ArrowRight', 1, 2, { controlIsTextEntry: true, caretAtEnd: true }), 'none'],
  ['列裡的輸入框、字尾按 End → 屬於它自己', ctl('End', 0, 2, { controlIsTextEntry: true, caretAtEnd: true }), 'none'],
  ['列裡的輸入框上 ↓ → 屬於它自己', ctl('ArrowDown', 0, 2, { controlIsTextEntry: true }), 'none'],
  ['列裡的輸入框上 空白鍵 → 打字', ctl(' ', 0, 2, { controlIsTextEntry: true }), 'none'],
  ['列裡的輸入框上 Tab → 仍一下離開', ctl('Tab', 0, 2, { controlIsTextEntry: true }), 'leave'],
  // ── 列裡的滑桿、可打分的評分(BL-1236:↑ ↓ 留給它調值,← → 照舊在這一列的東西之間走)──
  ['滑桿上 ↑ → 屬於它自己', ctl('ArrowUp', 0, 2, { controlAdjustsVertically: true }), 'none'],
  ['滑桿上 ↓ → 屬於它自己', ctl('ArrowDown', 0, 2, { controlAdjustsVertically: true }), 'none'],
  ['滑桿上 Home → 屬於它自己(最小值)', ctl('Home', 0, 2, { controlAdjustsVertically: true }), 'none'],
  ['滑桿上 End → 屬於它自己(最大值)', ctl('End', 0, 2, { controlAdjustsVertically: true }), 'none'],
  ['滑桿上 PageUp → 屬於它自己', ctl('PageUp', 0, 2, { controlAdjustsVertically: true }), 'none'],
  ['滑桿上 → → 走到後面那顆鈕(⋯ 到得了)', ctl('ArrowRight', 0, 2, { controlAdjustsVertically: true }), 'control#1'],
  ['滑桿上 ← → 第一顆回項目', ctl('ArrowLeft', 0, 2, { controlAdjustsVertically: true }), 'item'],
  ['滑桿上 Tab → 仍一下離開', ctl('Tab', 0, 2, { controlAdjustsVertically: true }), 'leave'],
  // ── 樹(只列跟平面清單不同的格;完整樹表在 test-tree-keyboard-route.mjs)──
  ['收著的資料夾按 → → 先展開', item('ArrowRight', { controlCount: 2, ...tree(true, false) }), 'expand'],
  ['展開的資料夾按 → → 進第一顆按鈕', item('ArrowRight', { controlCount: 2, ...tree(true, true) }), 'control#0'],
  ['展開的資料夾按 ← → 收合', item('ArrowLeft', tree(true, true)), 'collapse'],
  ['葉節點按 ← → 回上一層', item('ArrowLeft', tree(false, false)), 'parent'],
  ['最外層葉節點按 ← → 不動', item('ArrowLeft', tree(false, false, false)), 'consume'],
  ['可拖曳的樹:項目上 Ctrl+Shift+↓ → 重排', item('ArrowDown', { ctrlKey: true, shiftKey: true, reorderable: true }), 'reorder:ArrowDown'],
  ['不可拖曳的樹:項目上 Cmd+Shift+↓ → 不處理', item('ArrowDown', { metaKey: true, shiftKey: true }), 'none'],
  // ── Command(焦點在 home = 搜尋框,反白在這一列)──
  ['搜尋框、插入點在字尾按 → → 進反白列的第一個東西', item('ArrowRight', { itemIsTextEntry: true, caretAtEnd: true, controlCount: 2 }), 'control#0'],
  ['搜尋框、插入點不在字尾按 → → 移插入點', item('ArrowRight', { itemIsTextEntry: true, caretAtEnd: false, controlCount: 2 }), 'none'],
  ['搜尋框 Shift+→ → 選取文字', item('ArrowRight', { itemIsTextEntry: true, caretAtEnd: true, controlCount: 2, shiftKey: true }), 'none'],
  ['搜尋框、反白列沒有東西按 → → 照舊', item('ArrowRight', { itemIsTextEntry: true, caretAtEnd: true }), 'none'],
  ['搜尋框 ← → 移插入點', item('ArrowLeft', { itemIsTextEntry: true, controlCount: 2 }), 'none'],
  ['搜尋框 Home → 屬於搜尋框 / 清單函式庫', item('Home', { itemIsTextEntry: true }), 'none'],
  ['搜尋框空白鍵 → 打字', item(' ', { itemIsTextEntry: true }), 'none'],
  ['搜尋框 ↓ → 換項(cmdk 自己搬反白)', item('ArrowDown', { itemIsTextEntry: true }), 'item-next'],
]

// 對照組:合併前三處不一致的舊行為 = 樹的 tree-keyboard-route.ts(2026-09-25 版)在按鈕上的三格。
// 判定表必須認得出它們是錯的(X4 / X6 / X7)。
const legacyResolve = (input) => {
  if (input.focus === 'control' && !input.controlIsTextEntry) {
    if (input.key === 'Home' || input.key === 'End') return { type: 'none' } // X4 前:樹不處理
    if (input.key === 'ArrowDown' && input.actionHasPopup) return { type: 'none' } // X6 前:讓給選單鈕開選單
    if (input.key === 'Tab') return { type: 'none' } // X7 前:Shift+Tab 先落回本列
  }
  return resolveRovingKey(input)
}

const run = (resolve) => TABLE.map(([name, input, expected]) => {
  const got = show(resolve(input))
  return { name, expected, got, ok: got === expected }
})

if (SELFTEST) {
  const caught = run(legacyResolve).filter((r) => !r.ok)
  for (const r of caught) console.log(`  ✗(對照組如預期被抓)${r.name} | 舊行為回 ${r.got},期望 ${r.expected}`)
  if (caught.length >= 5) {
    console.log(`\n✓ selftest:合併前的舊行為在判定表上 ${caught.length} 格不符 —— 判定表真的在驗 X4 / X6 / X7`)
    process.exit(0)
  }
  console.log(`\n✗ selftest:舊行為只被抓到 ${caught.length} 格(期望 ≥ 5)—— 判定表沒有在驗這三處統一`)
  process.exit(1)
}

const results = run(resolveRovingKey)
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ` | 得到 ${r.got},期望 ${r.expected}`}`)
let failed = results.filter((r) => !r.ok).length
const ck = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : ` | ${detail}`}`); if (!ok) failed++ }

// ── 落點:不繞回、跳過走不到的項目(X2)──
const L = ['a', 'b', 'c', 'd', 'e']
const nav = (x) => x !== 'b' && x !== 'd'
ck('pickRovingTarget:下一項跳過走不到的', pickRovingTarget('item-next', L, 'a', nav) === 'c')
ck('pickRovingTarget:最後一項再往下 → 不繞回(null)', pickRovingTarget('item-next', L, 'e', nav) === null)
ck('pickRovingTarget:第一項再往上 → 不繞回(null)', pickRovingTarget('item-prev', L, 'a', nav) === null)
ck('pickRovingTarget:目前這一項本身走不到(樹 ← 回到停用的上一層)仍從它的位置找', pickRovingTarget('item-next', L, 'b', nav) === 'c')
ck('pickRovingTarget:第一 / 最後一項只算走得到的', pickRovingTarget('item-first', ['b', 'c', 'd'], 'c', nav) === 'c' && pickRovingTarget('item-last', L, 'a', (x) => x !== 'e') === 'd')

// ── Tab 停靠點:上次停的 → 目前這一頁 / 選中 → 第一個可用項(X1)──
const cur = (x) => x === 'd'
ck('pickRovingTabStop:上次停的優先', pickRovingTabStop(L, { remembered: 'c', isCurrent: cur }) === 'c')
ck('pickRovingTabStop:沒停過 → 目前這一頁', pickRovingTabStop(L, { remembered: null, isCurrent: cur }) === 'd')
ck('pickRovingTabStop:都沒有 → 第一個可用項', pickRovingTabStop(L, { isNavigable: (x) => x !== 'a' }) === 'b')
ck('pickRovingTabStop:上次停的已被移除 → 退回下一順位', pickRovingTabStop(L, { remembered: 'z', isCurrent: cur }) === 'd')
ck('pickRovingTabStop:上次停的變成走不到 → 退回下一順位', pickRovingTabStop(L, { remembered: 'b', isCurrent: (x) => x === 'c', isNavigable: nav }) === 'c')
ck('pickRovingTabStop:canHoldFocus 恆真(樹的停用列仍拿得住焦點)', pickRovingTabStop(L, { remembered: 'b', isNavigable: nav, canHoldFocus: () => true }) === 'b')
ck('pickRovingTabStop:目前這一頁走不到時不選它', pickRovingTabStop(L, { isCurrent: (x) => x === 'b', isNavigable: nav }) === 'a')

// ── 執行器:真焦點宿主(側欄 / 檔案清單 / 樹)要不要擋預設、焦點搬到哪 ──
const fake = (name) => { const el = { name, focused: 0, focus() { el.focused++ } }; return el }
const harness = (action, extra = {}) => {
  const items = ['r1', 'r2', 'r3'].map(fake)
  const controls = ['c1', 'c2'].map(fake)
  const event = { prevented: false, preventDefault() { this.prevented = true } }
  const calls = []
  applyRovingAction(action, {
    event, item: items[1], controls, items,
    onExpand: () => calls.push('expand'), onCollapse: () => calls.push('collapse'), onParent: () => calls.push('parent'),
    ...extra,
  })
  return { items, controls, event, calls }
}
{
  const h = harness({ type: 'leave' })
  ck('leave:焦點回項目、**不擋預設**(瀏覽器接著往外走一站 = 一下離開)', h.items[1].focused === 1 && !h.event.prevented)
}
{
  const h = harness({ type: 'item-next' })
  ck('item-next:擋預設、焦點到下一項', h.event.prevented && h.items[2].focused === 1)
}
{
  const h = harness({ type: 'item-first' })
  ck('item-first:焦點到第一項', h.event.prevented && h.items[0].focused === 1)
}
{
  const h = harness({ type: 'control', index: 1 })
  ck('control:擋預設、焦點到那顆按鈕', h.event.prevented && h.controls[1].focused === 1)
}
{
  const h = harness({ type: 'consume' })
  ck('consume:擋預設、焦點不動', h.event.prevented && h.items.every((i) => i.focused === 0) && h.controls.every((c) => c.focused === 0))
}
{
  const h = harness({ type: 'activate-item' })
  ck('activate-item(項目是原生按鈕,宿主不接):不擋預設 —— 交給瀏覽器點', !h.event.prevented)
}
{
  let selected = 0
  const h = harness({ type: 'activate-item' }, { onActivateItem: () => { selected++ } })
  ck('activate-item(樹 = 選取):擋預設、呼叫宿主', h.event.prevented && selected === 1)
}
{
  const h = harness({ type: 'activate-control' })
  ck('activate-control:不擋、不代點(原生按鈕自己處理)', !h.event.prevented && h.controls.every((c) => c.focused === 0))
}
{
  const h = harness({ type: 'expand' })
  ck('expand / collapse / parent 交給宿主(樹)', h.event.prevented && h.calls.join() === 'expand')
}

// ── 別人的 roving 複合元件(Radix 單選群組 / 分段 / 分頁)在 Tab 路上的那一項(BL-246:浮層開啟落點與工具列換樣子重掛兩份內嵌合成一支)──
const citem = (name, extra = {}) => ({ name, stop: false, selected: false, disabled: false, ariaDisabled: false, visible: true, ...extra })
const COMPOSITE_TABLE = [
  ['剛掛上、每一項都是 tabindex=-1、有選中的 → 選中的', [citem('日'), citem('週', { selected: true }), citem('月')], '週'],
  ['沒有選中 → 第一個可用的', [citem('日', { disabled: true }), citem('週'), citem('月')], '週'],
  ['上次停過的(tabindex=0)贏過選中的', [citem('日', { selected: true }), citem('週', { stop: true })], '週'],
  ['上次停的是給了原因的停用項(aria-disabled,停得到)→ 照停', [citem('日', { selected: true }), citem('週', { stop: true, ariaDisabled: true })], '週'],
  ['選中的是 aria-disabled → 第一個可用的', [citem('日'), citem('週', { selected: true, ariaDisabled: true })], '日'],
  ['上次停的看不見了 → 選中的', [citem('日', { stop: true, visible: false }), citem('週', { selected: true })], '週'],
  ['整組停用 → 沒有落點(往下一個控件找)', [citem('日', { disabled: true }), citem('週', { disabled: true })], null],
]
for (const [name, items, want] of COMPOSITE_TABLE) {
  const got = pickCompositeTabStop(items, (item) => item)?.name ?? null
  ck(`複合元件停靠點:${name}`, got === want, `得到 ${got},期望 ${want}`)
}
for (const host of ['packages/design-system/src/lib/focus-after-trigger.ts', 'packages/design-system/src/hooks/use-overflow-items.ts']) {
  const src = readFileSync(join(ROOT, host), 'utf8')
  ck(`${host} 用共用的 compositeTabStopOf、沒有自己再列一次項目角色`, /compositeTabStopOf\(/.test(src) && !/\[role="radio"\]/.test(src))
}

// ── 呼叫端真的消費這支共用判定(否則判定表驗的是平行實作,M37)──
const HOSTS = [
  'packages/design-system/src/components/Sidebar/sidebar.tsx',
  'packages/design-system/src/components/FileUpload/file-upload.tsx',
  'packages/design-system/src/components/TreeView/tree-view.tsx',
  'packages/design-system/src/components/Command/command-row-keys.ts',
]
for (const host of HOSTS) {
  const src = readFileSync(join(ROOT, host), 'utf8')
  const imports = /from ["']@\/design-system\/lib\/roving-list-keyboard["']/.test(src)
  const calls = /resolveRovingKey\(/.test(src)
  ck(`${host} 的按鍵處理呼叫共用的 resolveRovingKey`, imports && calls, `import=${imports} call=${calls}`)
  if (!host.includes('Sidebar')) ck(`${host} 告訴判定「列裡的輸入框此刻用不用得到 →」`, /caretAtEnd: [^\n]*releasesArrowRight\(target, \w+\.repeat\)/.test(maskComments(src)))
  // 側欄列上的滑桿自己佔一站、不歸判定管(keyboard-model-canonical.md「列上有小按鈕的一串」)
  if (!host.includes('Sidebar')) ck(`${host} 告訴判定「這顆控件用 ↑ ↓ 調值」`, /controlAdjustsVertically: [^\n]*adjustsWithVerticalKeys\(/.test(maskComments(src)))
}
// ── 側欄列尾讓哪些東西接指標 = 整列可點的共用名單(BL-1236:兩份各寫各的,滑桿軌道與輸入框點了變成點那一項)──
const sidebarCss = readFileSync(join(ROOT, 'packages/design-system/src/components/Sidebar/sidebar.css'), 'utf8')
const takesPointer = `@utility ${ROW_OWN_CLICK_TAKES_POINTER} {\n  & :is(${ROW_OWN_CLICK}, [tabindex]) {\n    pointer-events: auto;\n  }\n}`
ck('sidebar.css 裡 ROW_OWN_CLICK_TAKES_POINTER 的選擇器 = ROW_OWN_CLICK 加 [tabindex]', sidebarCss.includes(takesPointer), `應為 ${takesPointer}`)
const legacy = 'packages/design-system/src/components/TreeView/tree-keyboard-route.ts'
ck(`舊的平行實作 ${legacy} 已移除(合併進 lib/roving-list-keyboard.ts)`, !existsSync(join(ROOT, legacy)))

// ── isTextEntryElement 的消費者(2026-09-29 待辦總帳 N46「輪播投影片裡的輸入框拿回方向鍵」)──
// 「文字輸入保留自己的方向鍵」全 DS 只有 lib 這一份判斷式;輪播根容器在捕獲階段接方向鍵,必須先問它。
// (1) 判斷式本身的判定表(假元素:只有 tagName / type / isContentEditable 三個欄位);
// (2) carousel.tsx 真的呼叫它、而且在方向鍵分支**之前**(否則是平行實作或沒生效,M37)。
// 對照組(--selftest):用修前的 carousel.tsx 形狀(沒有這一行)跑同一個檢查,必須紅。
const fakeEl = (tagName, extra = {}) => ({ tagName, isContentEditable: false, ...extra })
for (const [name, el, expected] of [
  ['<input type=text> 是文字輸入', fakeEl('INPUT', { type: 'text' }), true],
  ['<input>(沒寫 type = text)是文字輸入', fakeEl('INPUT', { type: 'text' }), true],
  ['<input type=checkbox> 不是(沒有插入點)', fakeEl('INPUT', { type: 'checkbox' }), false],
  ['<input type=range> 不是', fakeEl('INPUT', { type: 'range' }), false],
  ['<textarea> 是', fakeEl('TEXTAREA'), true],
  ['<select> 是(↑↓ 換選項)', fakeEl('SELECT'), true],
  ['contenteditable 是', fakeEl('DIV', { isContentEditable: true }), true],
  ['<button> 不是', fakeEl('BUTTON'), false],
  ['<div> 不是', fakeEl('DIV'), false],
]) {
  ck(`isTextEntryElement:${name}`, isTextEntryElement(el) === expected, `得到 ${isTextEntryElement(el)}`)
}
for (const [selectorHit, el, expected] of [
  ['[role="slider"]', '滑桿把手、可打分的評分', true],
  ['input[type="range"]', '原生 range', true],
  ['[role="switch"]', '開關', false],
  ['input[type="number"]', '數字欄(文字輸入,走 isTextEntryElement)', false],
]) {
  const matches = (selector) => selector.split(', ').includes(selectorHit)
  ck(`adjustsWithVerticalKeys:${el} ${expected ? '是' : '不是'}`, adjustsWithVerticalKeys({ matches }) === expected)
}
globalThis.getComputedStyle = (el) => ({ direction: el.getAttribute('dir') ?? 'ltr' })
const caretEl = (value, at, attrs = {}, to = at) => ({ value, selectionStart: at, selectionEnd: to, getAttribute: (name) => attrs[name] ?? null })
for (const [name, el, atEnd, releases] of [
  ['插入點在字尾', caretEl('現貨', 2), true, true],
  ['空的輸入框', caretEl('', 0), true, true],
  ['插入點在字中間', caretEl('現貨', 1), false, false],
  ['整段選起來', caretEl('現貨', 0, {}, 2), false, false],
  ['讀不到插入點(type=number)', caretEl('3', null), false, false],
  ['自己的選單開著', caretEl('現貨', 2, { 'aria-expanded': 'true' }), true, false],
  ['會自動補字', caretEl('現貨', 2, { 'aria-autocomplete': 'both' }), true, false],
  ['由右到左', caretEl('שלום', 4, { dir: 'rtl' }), true, false],
  ['只列建議、選單沒開', caretEl('現貨', 2, { 'aria-autocomplete': 'list', 'aria-expanded': 'false' }), true, true],
]) {
  ck(`isCaretAtEnd / releasesArrowRight:${name}`, isCaretAtEnd(el) === atEnd && releasesArrowRight(el, false) === releases && releasesArrowRight(el, true) === false)
}
const carouselPath = 'packages/design-system/src/components/Carousel/carousel.tsx'
export function carouselGuardsTextEntry(src) {
  const imports = /from ["']@\/design-system\/lib\/roving-list-keyboard["']/.test(src)
  const guard = src.indexOf('isTextEntryElement(e.target')
  const arrows = src.indexOf("orientation === 'horizontal' ? 'ArrowLeft'")
  return imports && guard >= 0 && arrows >= 0 && guard < arrows
}
const carouselSrc = readFileSync(join(ROOT, carouselPath), 'utf8')
ck(`${carouselPath} 的根容器方向鍵先問 isTextEntryElement(投影片裡的輸入框保留自己的方向鍵)`, carouselGuardsTextEntry(carouselSrc))
if (SELFTEST_CONSUMERS) {
  // 修前的形狀:同一份原始碼拿掉那一行 —— 檢查必須紅
  const before = carouselSrc.replace(/\n\s*if \(isTextEntryElement\(e\.target as Element\)\) return\n/, '\n')
  const caught = before !== carouselSrc && !carouselGuardsTextEntry(before)
  ck('selftest:修前的 carousel.tsx(沒有 isTextEntryElement 那一行)被抓到', caught)
}

// ── 工具列(2026-12-19 BL-633;keyboard-model-canonical.md「工具列:整條一站 + ← →」)──
// 工具列只有一層:每一顆控件就是一項。判定表列的是**期望值**(規格那張按鍵表),不是抄輸出。
const tb = (key, extra = {}) => ({ key, defaultPrevented: false, metaKey: false, ctrlKey: false, altKey: false, ...extra })
const TOOLBAR_TABLE = [
  ['→ 下一顆', tb('ArrowRight'), 'item-next'],
  ['← 上一顆', tb('ArrowLeft'), 'item-prev'],
  ['Home 第一顆', tb('Home'), 'item-first'],
  ['End 最後一顆', tb('End'), 'item-last'],
  ['Tab 一下離開', tb('Tab'), 'leave'],
  ['Shift+Tab 一下離開(shift 不是擋鍵的修飾鍵)', tb('Tab', { shiftKey: true }), 'leave'],
  ['↓ 不處理(水平工具列;選單鈕自己的 ↓ 照它自己)', tb('ArrowDown'), 'none'],
  ['↑ 不處理', tb('ArrowUp'), 'none'],
  ['Enter 不處理(按鈕原生)', tb('Enter'), 'none'],
  ['空白鍵不處理(按鈕原生)', tb(' '), 'none'],
  ['Ctrl+→ 不處理(留給應用程式快捷鍵)', tb('ArrowRight', { ctrlKey: true }), 'none'],
  ['⌘+← 不處理', tb('ArrowLeft', { metaKey: true }), 'none'],
  ['Alt+Home 不處理', tb('Home', { altKey: true }), 'none'],
  ['別人已處理(defaultPrevented)不再處理', tb('ArrowRight', { defaultPrevented: true }), 'none'],
  ['文字輸入裡的 → 歸它自己', tb('ArrowRight', { controlIsTextEntry: true }), 'none'],
  ['文字輸入裡的 Home 歸它自己', tb('Home', { controlIsTextEntry: true }), 'none'],
  ['文字輸入裡 Tab 仍一下離開', tb('Tab', { controlIsTextEntry: true }), 'leave'],
  // 單選分段(交給工具列管,data-toolbar-radios):每一項是工具列的控件 —— APG Toolbar 範例的 radio group
  // 「because Left Arrow and Right Arrow are needed by the parent toolbar, they are not captured by the radio group.」;↑ ↓ 在組裡繞
  ['單選分段一項上 → 照工具列走(下一顆控件,可能是同組下一項或組外下一顆)', tb('ArrowRight', { radioIndex: 3, radioCount: 4 }), 'item-next'],
  ['單選分段一項上 ← 照工具列走', tb('ArrowLeft', { radioIndex: 0, radioCount: 4 }), 'item-prev'],
  ['單選分段一項上 Home 照工具列走(第一顆控件)', tb('Home', { radioIndex: 2, radioCount: 4 }), 'item-first'],
  ['單選分段一項上 ↓ = 同組下一項', tb('ArrowDown', { radioIndex: 1, radioCount: 4 }), 'control#2'],
  ['單選分段最後一項 ↓ 繞回同組第一項(APG「If the last radio button has focus, focus moves to the first radio button.」)', tb('ArrowDown', { radioIndex: 3, radioCount: 4 }), 'control#0'],
  ['單選分段第一項 ↑ 繞回同組最後一項', tb('ArrowUp', { radioIndex: 0, radioCount: 4 }), 'control#3'],
  ['單選分段一項上 Tab 一下離開', tb('Tab', { radioIndex: 1, radioCount: 4 }), 'leave'],
  ['單選分段一項上 Enter 不處理(按鈕原生 = 選它)', tb('Enter', { radioIndex: 1, radioCount: 4 }), 'none'],
]
const runToolbar = (resolve) => TOOLBAR_TABLE.map(([name, input, expected]) => {
  const got = show(resolve(input))
  return { name, expected, got, ok: got === expected }
})
for (const r of runToolbar(resolveToolbarKey)) ck(`工具列:${r.name}`, r.ok, `得到 ${r.got},期望 ${r.expected}`)
ck('工具列:3 顆以上才是工具列(APG「only if the group contains 3 or more controls」)', TOOLBAR_MIN_CONTROLS === 3, `得到 ${TOOLBAR_MIN_CONTROLS}`)
if (SELFTEST_CONSUMERS) {
  // 對照組:改前的工具列 = 沒有任何按鍵處理(每顆一站、← → 不動)。判定表必須認得出它是錯的
  const caught = runToolbar(() => ({ type: 'none' })).filter((r) => !r.ok).length
  ck(`selftest:改前「每顆一站、沒有方向鍵」的工具列被判定表抓到 ${caught} 格(期望 ≥ 4)`, caught >= 4)
  // 對照組:單選分段自己管(分段自己管 ← →、工具列不碰;2026-12-19 第一版的寫法)—— 單選分段那幾格必須被抓到
  const nestedRadios = (input) => input.radioIndex !== undefined && input.key !== 'Tab' ? { type: 'none' } : resolveToolbarKey(input)
  const caughtRadios = runToolbar(nestedRadios).filter((r) => !r.ok).length
  ck(`selftest:單選分段自己管(← → 歸分段)被判定表抓到 ${caughtRadios} 格(期望 ≥ 5)`, caughtRadios >= 5)
}
// 宿主真的接共用的工具列鍵盤,共用的那一份真的呼叫判定(否則判定表驗的是沒人用的函式,M37)
const libSrc = readFileSync(join(ROOT, 'packages/design-system/src/lib/toolbar-keyboard.ts'), 'utf8')
const hookBody = libSrc.slice(libSrc.indexOf('export function useToolbarKeyboard'))
ck('lib 的 useToolbarKeyboard 呼叫 resolveToolbarKey 與 applyRovingAction', libSrc.includes('export function useToolbarKeyboard') && /resolveToolbarKey\(/.test(hookBody) && /applyRovingAction\(/.test(hookBody))
for (const host of [
  'packages/design-system/src/patterns/action-bar/toolbar.tsx',
  'packages/design-system/src/components/Calendar/calendar.tsx',
]) {
  const src = readFileSync(join(ROOT, host), 'utf8')
  const imports = /from ["']@\/design-system\/lib\/toolbar-keyboard["']/.test(src)
  const calls = /useToolbarKeyboard(?:<[^>]*>)?\(/.test(src)
  const role = /role=\{(?:keyboard|toolbarKeyboard)\.role\}/.test(src)
  ck(`${host} 接共用的 useToolbarKeyboard、role 由它給`, imports && calls && role, `import=${imports} call=${calls} role=${role}`)
}
// 批次操作列的根就是 Toolbar(BL-633):鍵盤由它帶進來,自己不再接一份、也不另寫 role
{
  const rootIsToolbar = (text) => { const src = maskComments(text, { kind: 'tsx' }); return /return \(\s*<Toolbar\b/.test(src) && !/useToolbarKeyboard/.test(src) && !/(?<!\[)\brole=/.test(src) } // `[role=…]` 是選擇器裡的字,不是另寫 role
  ck('bulk-action-bar.tsx 的根是 Toolbar,自己沒有另接鍵盤或另寫 role', rootIsToolbar(readFileSync(join(ROOT, 'packages/design-system/src/components/BulkActionBar/bulk-action-bar.tsx'), 'utf8')))
  // 對照組(BL-817 同族):註解記號在字串裡、另接的鍵盤在後面 → 照抓;只在註解裡提到 → 不算
  const root = 'return (\n  <Toolbar />)'
  ck('對照組:字串裡有註解記號、另接的鍵盤在後面也抓得到', !rootIsToolbar(`${root}\nconst accept = 'image/*'\nuseToolbarKeyboard()\n/* 說明 */`) && rootIsToolbar(`${root} // 不用 useToolbarKeyboard`))
  // 2026-12-24:找表格的勾選框用到 `[role="checkbox"]`,被當成另寫 role
  ck('對照組:另寫 role 抓得到,選擇器字串裡的 [role=…] 不算', !rootIsToolbar('return (\n  <Toolbar role="group" />)') && !rootIsToolbar('return (\n  <Toolbar\n    role={role} />)') && rootIsToolbar(`${root}\nconst checked = '[role="checkbox"]'`))
}
// 會放單選分段的工具列宿主把此刻的 role 交給分段;是 toolbar 時分段交出自己的停點(否則 ← → 被分段與工具列搶,M37:有宣告沒接上)
for (const host of [
  'packages/design-system/src/patterns/action-bar/toolbar.tsx',
  'packages/design-system/src/components/Calendar/calendar.tsx',
]) {
  const src = readFileSync(join(ROOT, host), 'utf8')
  const provides = /<ToolbarRadiosContext\.Provider value=\{(?:keyboard|toolbarKeyboard)\.role\}>/.test(src)
  ck(`${host} 把此刻的 role 交給裡面的單選分段(ToolbarRadiosContext)`, provides)
}
// 自己用 ← → 的控件在工具列裡 → 整條不當工具列、每顆一站;Radix ToggleGroup 多選的根元素是 role="toolbar",同族。
// DOM 行為與弄壞對照在 scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs 的 own-arrows / segment / slider / input-* 各格
const rovSrc = readFileSync(join(ROOT, 'packages/design-system/src/lib/roving-list-keyboard.ts'), 'utf8')
ck('自己用 ← → 的控件(role="toolbar" 的 ToggleGroup 多選也算)讓整條不當工具列',
  /const NESTED_COMPOSITE_SELECTOR = '[^']*\[role="toolbar"\]/.test(rovSrc) && /controls\.some\(\(el\) => usesOwnArrows\(root, el\)\)/.test(hookBody))
// 判定檔不 import React:Dialog 等元件只為了 isTextEntryElement / pickRovingTabStop import 它,React import 與頂層 createContext 會跟著進它們的打包
//(0.1.0-beta.168 size-limit「Dialog(modal overlay)」超出上限的成因;對照組 = 改前 BL-633 那一版有 `import * as React`,這格必紅)
ck('判定檔(lib/roving-list-keyboard.ts)不 import React、沒有頂層 createContext', !/from ['"]react['"]/.test(rovSrc) && !/createContext\(/.test(rovSrc))
const segSrc = readFileSync(join(ROOT, 'packages/design-system/src/components/SegmentedControl/segmented-control.tsx'), 'utf8')
// 項目的 tabIndex 只在工具列裡才帶:不在工具列裡連鍵都不能帶 —— `tabIndex={inToolbar ? -1 : undefined}` 會在 Radix Slot 合併時(子元件的 props 後蓋)
// 把 roving 給的 -1 蓋成沒有,工具列以外的每一項都變成 Tab 停點(2026-12-19 2869f87d5 的回歸,逐狀態對照 view-switcher 抓到;
// 兩面對照是瀏覽器實測(BL-633、commit 231dc1f3a):862c14681 與修後每項 tabindex=-1、Tab 只停一次,修前 tabindex 沒有、Tab 停兩次)
ck('SegmentedControl 在工具列裡交出外框的停點、外框標 data-toolbar-radios、不開關 rovingFocus(一開關整組重掛);項目的 tabIndex 只在工具列裡才帶(不在工具列裡不帶這個鍵)',
  /useContext\(ToolbarRadiosContext\)/.test(segSrc) && !/\brovingFocus=/.test(maskComments(segSrc, { kind: 'tsx' })) && /data-toolbar-radios=\{toolbarRole === 'toolbar' \? '' : toolbarRole \?\? undefined\}/.test(segSrc) && /toolbarRole === 'toolbar' \? \{ tabIndex: undefined \} : \{\}/.test(segSrc)
  && /inToolbar \? \{ tabIndex: -1 \} : \{\}/.test(segSrc) && !/tabIndex=\{inToolbar \? -1 : undefined\}/.test(segSrc))

if (failed) { console.log(`\n✗ ${failed} 格不符`); process.exit(1) }
console.log(`\n✓ 列上有小按鈕的一串:${results.length} 格判定 + 落點 / 停靠點 / 執行器 / 四個呼叫端全部相符`)
