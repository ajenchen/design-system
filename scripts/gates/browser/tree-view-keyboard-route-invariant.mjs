#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/TreeView/tree-view.spec.md#鍵盤導覽 「**整棵樹在 Tab 路上只佔一站**:列上 roving tabindex —— 停靠點那一列 `tabIndex=0`,其餘列、所有列上的按鈕、展開箭頭、勾選框都是 `-1`。」
 * @implements packages/design-system/src/components/TreeView/tree-view.spec.md#展開/收合 「只做按鈕自己的事:**不選取**該列」
 * @implements packages/design-system/src/components/TreeView/tree-view.spec.md#A11y 預設 「換焦點只重畫離開與進入的那兩列,各一次(BL-819)」
 * @implements packages/design-system/src/components/TreeView/tree-view.spec.md#鍵盤導覽 「落點是收合的那個父節點」
 * @gate-contract
 *   保證: TreeView(設計規格「工程團隊樹」)用真按鍵量時,整棵樹在 Tab 路上只佔一站、列上的按鈕只能用 → / ← 走到、
 *         從列或按鈕上 Tab 一下就離開整棵樹,鍵盤焦點在列上時該列的隱藏按鈕看得到(待辦總帳 B9 路線乙),
 *         按列上的按鈕(滑鼠點、鍵盤 Enter)只做按鈕自己的事、不改選取;淺色與深色各一輪
 *   紅: --selftest 注入舊路線的四個形狀(每列主格塞一顆可 Tab 的按鈕、document capture 吞掉 → / ← 與列上的可見字元、動作格釘成 opacity 0),
 *       P1 另在按鍵當下把資料夾收合再展開(= 樹共用的 context 換了一份,每一列都重畫);A1 另在按按鈕時替它點一下那一列(= 以前按鈕也會選取);
 *       S1 / T1 / R1 / V1 / K1 / P1 / A1 在兩個主題都必須紅;少一條沒紅 → exit 1;story 開不起來或建置比原始碼舊 = exit 2(不算通過)
 *   綠: 沒弄壞時必須綠;story 經 openStory 等渲染完成 + 版面靜止才量,按鍵後等影格(rAF)再讀焦點,隱藏按鈕的透明度
 *       以 waitForFunction 等到過渡跑完才判(不量過渡中間值);Tab 次數是實按數出來的,不是從 DOM 結構推算
 *
 * 不變式:**TreeView 整棵樹在 Tab 路上只佔一站;列上的按鈕只能用 → / ← 走到;Tab 一下就離開整棵樹。**
 *
 * owner:`packages/design-system/src/components/TreeView/tree-view.spec.md`「鍵盤導覽」。
 * 決定來源:`governance/planning/2026-09-25-interaction-and-hover-remediation.md` B9
 * (user 原話「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」,附條件同意;條件已查證成立)。
 *
 * **為什麼要真瀏覽器實按**:判定表(scripts/tests/test-tree-keyboard-route.mjs)只證明「這個按鍵該做什麼」,
 * 證明不了「DOM 上真的只剩一個 Tab 停靠點」「焦點真的交給了那顆按鈕」「隱藏的按鈕真的出現了」——
 * 改動前的量測(R15 `rf/tree-rerun.json`)是「工程團隊樹」從 Engineering 出發要按 **5** 下 Tab 才出得去,
 * 走過的全是 Alice、Bob 的按鈕;那個數字只有實按量得到。
 *
 * 量什麼(設計規格「狀態行為」的「工程團隊樹」:Engineering ▸ Frontend ▸ Alice / Bob,四列各 2 顆按鈕「重新命名」「刪除」
 *(2026-12-06 BL-272 起團隊列也有,同一棵樹每列滑過出現的操作一樣;之前只有 Alice、Bob 有,S1 數 4 顆);
 * 淺色與深色各跑一輪,鍵盤一律用 Playwright 的真按鍵):
 *   S1 樹裡只有一個 tabIndex ≥ 0 的元素,而且是一列;所有動作格裡的按鈕都是 -1;容器不可聚焦
 *   S2 每顆列上按鈕都有可讀名稱
 *   T1 從樹前面按 Tab → 落在一列上;再按 **1** 下就到樹後面(改動前 = 5)
 *   T2 Shift+Tab 從列上 **1** 下就回到樹前面
 *   R1 ↓↓ 到 Alice;→ 進「重新命名」;→「刪除」;→ 不動;← 回「重新命名」;← 回到 Alice 這一列
 *   R2 焦點在 Alice 的按鈕上按 Tab → **1** 下就離開整棵樹;Shift+Tab 回到 Alice 這一列
 *   R3 焦點在 Alice 的按鈕上按 Shift+Tab → **1** 下就回到樹前面(X7,2026-09-26 前要 2 下:先落回本列)
 *   R4 按鈕上 Home → 第一列、End → 最後一列(X4,2026-09-26 前樹不處理;與側欄 / 檔案清單同一份判定 lib/roving-list-keyboard.ts)
 *   V1 焦點(鍵盤)在 Alice 列上 → Alice 的動作格看得到(opacity 1);沒被滑過、焦點不在的 Bob 看不到(opacity 0)
 *   V2 鍵盤焦點在列上 → 列畫出往內的框(outline 實線、offset < 0)
 *   V3 滑鼠點 Bob 這一列 → 焦點在 Bob、**不畫框**(:focus-visible 不成立);之後 Tab 一下就離開
 *   L1 ← 在葉節點 Alice → 回到 Frontend;← 在展開的 Frontend → 收合(aria-expanded=false);→ 再展開、焦點留在 Frontend
 *   K1 列上打字跳位(2026-09-29 N46;W3C APG Tree View "Type a character"):b → Bob、a → Alice(繞回)、f → Frontend、e → Engineering、
 *      快打「al」→ Alice、「alx」沒有 → 不動;對照組把列上的可見字元在 document 捕獲階段吞掉(= 2026-09-29 前沒有打字跳位)→ 必紅
 *   P1 列上按一次 ↓ → 只有離開與進入的兩列重畫、各一次(BL-819:焦點列與停靠點放在整棵樹共用的 context 時,每一列都重畫兩次,
 *      500 列實量 1000 次、正式建置約 103ms)。量**次數**不量毫秒:次數跟機器快慢無關,四列的樹就分得出「兩列」與「全部」。
 *      次數從 React 的 commit 通知讀(__REACT_DEVTOOLS_GLOBAL_HOOK__;正式建置也會叫),同 data-table-scroll-cost.mjs 的入口
 *
 *   A1 選著 Bob:滑鼠點 Alice 的「重新命名」、關掉之後再用鍵盤 Enter 按同一顆 → 兩次對話框都打開(按鈕自己的事有做)、選的還是 Bob
 *
 *   D-* 停用的上一層(單選、多選、會換步驟的列):從子項按 ← 走得到;按 Enter、空白鍵都不選、不勾、不換步驟,也不通知產品;← / → 照樣收合、展開。
 *   D-name / D-name-element 停用列的名稱(純文字 / 裡面放了按鈕)被截斷 → 滑過出完整名稱;產品掛在那一列的滑鼠、指標事件一個都不叫,底色不變、沒有列尾操作
 *   D-press 在停用列的名稱上點、雙擊、右鍵、中鍵、往外拖、從外面拖進來 → 產品收不到、不選、不搶焦點,名稱裡的按鈕也點不到
 *   D-press-field 正在輸入框打字時點停用列的名稱 → 輸入框離開、它的 onBlur 會來(點到別處就存的就地改名靠這個),跟點同一列的圖示一樣;停用列之後仍走得到
 *   D-press-native-drag 產品在停用列寫了瀏覽器原生的 `draggable` → 從名稱拖不起來(沒停用的列拖得起來)
 *   D-press-opened 名稱裡產品自己用 `pointer-events-auto` 開回來的鈕(例:說明為什麼停用)→ 點得到、焦點在它身上
 *   D-size  多選樹自己畫的勾選框 = 選單多選列的勾選框(sm / md / lg)
 *       不讀 story:把 DS 原始碼打包成最小的一頁來量(lib/ds-source-rows.mjs);只跑這一段給 `--source`。
 *
 * 對照組 `--selftest`(D 組另有自己的弄壞清單):注入舊路線的三個形狀 —— 在每一列的主格裡塞一顆可 Tab 的按鈕(= 別列的按鈕在 Tab 路上)、
 * 在 document 捕獲階段吞掉 → / ←(= 方向鍵進不了按鈕)、把動作格釘成 opacity 0(= 焦點在列裡時按鈕仍隱藏)。
 * S1 / T1 / R1 / V1 必須都紅;少一條沒紅 = 那條量具沒在量它宣稱的東西 → exit 1。
 *
 * story 開不起來 = 儀器失效(exit 2,點名 story、列同源 404),不是產品裁決,selftest 也不算「對照組抓到了」。
 *
 * Run: `node scripts/gates/browser/tree-view-keyboard-route-invariant.mjs`(讀 `<cwd>/storybook-static`;`--selftest` 跑對照組)
 */
import { existsSync, statSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, StoryRenderInstrumentError, requireFreshStorybookBuild } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = resolve(ROOT, arg('build', 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
const STORY = 'design-system-components-treeview-設計規格--state-behavior'
const TREE = '[role="treegrid"][aria-label="工程團隊樹"]'

// ── D 組:停用的上一層(原始碼段)──
const LONG_NAME = '十二月北區門市開幕活動的場地租借與佈置報價單(含稅)最終版.pdf'
const POINTER_PROPS = ['onClick', 'onClickCapture', 'onDoubleClick', 'onAuxClick', 'onContextMenu', 'onMouseDown', 'onMouseUp', 'onMouseEnter', 'onMouseLeave', 'onMouseOver', 'onMouseOut', 'onMouseMove', 'onPointerDown', 'onPointerUp', 'onPointerEnter', 'onPointerLeave', 'onPointerOver', 'onPointerMove', 'onPointerMoveCapture', 'onWheel', 'onDragOver', 'onDrop']
const LOCKED_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { TreeView, TreeItem } from '@/design-system/components/TreeView/tree-view'
import { MenuItem } from '@/design-system/components/Menu/menu-item'
import { Folder, Trash2 } from 'lucide-react'
// 弄壞對照 opened-part-blocked 用到的 class,寫在這裡樣式才編得到: [&_*]:pointer-events-none
const told = (name: string) => () => { (window as any).__told.push(name) }
const POINTER = Object.fromEntries(${JSON.stringify(POINTER_PROPS)}.map((name) => [name, told(name)]))
function Locked({ element }: any) {
  const [picked, setPicked] = React.useState(new Set(['other'])), name = '${LONG_NAME}'
  return <><input data-field="" aria-label="名稱" onBlur={told('離開輸入框')} /><div data-source="" draggable>外面的檔案</div><TreeView aria-label="樹" selectedIds={picked} onSelectedChange={setPicked}>
    <TreeItem id="locked" icon={Folder} disabled draggable inlineActions={[{ icon: Trash2, label: '刪除', onClick: told('刪除') }]} {...POINTER} label={element === 'opened' ? <><button type="button" className="pointer-events-auto" onClick={told('為什麼停用')}>為什麼停用</button>{name}</> : element ? <><button type="button" tabIndex={-1} onClick={told('名稱裡的按鈕')}>星號</button>{name}</> : name} />
    <TreeItem id="other" label="基本資料" draggable /></TreeView><output>{[...picked].join('+')}</output></>
}
const Sizes = () => <>{(['sm', 'md', 'lg'] as const).map((size) => <div key={size} data-size={size}><TreeView aria-label={size} size={size} selectionMode="multiple"><TreeItem id="a" label="甲" /></TreeView><MenuItem size={size} checkbox checked={false}>甲</MenuItem></div>)}</>
function Box({ mode, step, open }: any) {
  const [picked, setPicked] = React.useState(new Set(['other']))
  const [told, setTold] = React.useState(0)
  return <><TreeView aria-label="樹" selectionMode={mode} stepNavigation={step} selectedIds={picked} onSelectedChange={(ids) => { setTold((n) => n + 1); setPicked(ids) }} defaultExpandedIds={['parent', 'rest']}>
    <TreeItem id="parent" label="付款設定" disabled={!open} selectable={!step}><TreeItem id="child" label="收款帳戶" /><TreeItem id="child-2" label="撥款週期" /></TreeItem>
    <TreeItem id="rest" label="店家資料" selectable={!step}><TreeItem id="other" label="基本資料" /></TreeItem>
  </TreeView><output>{[...picked].sort().join('+') + ' / 通知 ' + told}</output></>
}
function Fold() {
  const [open, setOpen] = React.useState(new Set(['a', 'a2', 'b']))
  ;(window as any).__fold = (ids: string[]) => flushSync(() => setOpen((now) => new Set([...now].filter((id) => !ids.includes(id)))))
  return <TreeView aria-label="樹" expandedIds={open} onExpandedChange={setOpen}><TreeItem id="a" label="甲"><TreeItem id="a1" label="甲一" /><TreeItem id="a2" label="甲二"><TreeItem id="a21" label="甲二一" /></TreeItem></TreeItem><TreeItem id="b" label="乙" disabled><TreeItem id="b1" label="乙一" /></TreeItem></TreeView>
}
const CASES: any = { fold: () => <Fold />, locked: () => <Locked />, 'locked-element': () => <Locked element />, 'locked-opened': () => <Locked element="opened" />, sizes: () => <Sizes />, single: () => <Box mode="single" />, multi: () => <Box mode="multiple" />, step: () => <Box mode="single" step />, 'single-open': () => <Box mode="single" open />, 'multi-open': () => <Box mode="multiple" open />, 'step-open': () => <Box mode="single" step open /> }
const root = createRoot(document.getElementById('root')!)
;(window as any).__show = (name: string) => flushSync(() => root.render(<TooltipProvider><div key={name} data-case={name} style={{ width: 240 }}>{CASES[name]()}</div></TooltipProvider>))
flushSync(() => root.render(<div data-harness-ready="">ready</div>))
`
const lockedRow = (show, what, open) => ({
  id: `D-${show}`, group: 'locked', show, control: Boolean(open), what: open ? `對照:沒停用的上一層(${what})按 Enter 有反應` : `停用的上一層(${what}):← 走得到,Enter、空白鍵沒反應、不通知產品,← / → 照樣收合、展開`,
  run: async ({ page, d }) => {
    const now = () => page.evaluate(() => ({ at: document.activeElement?.getAttribute('data-tree-row') ?? null, picked: document.querySelector('output').textContent, expanded: document.querySelector('[data-tree-row="parent"]').getAttribute('aria-expanded') }))
    const press = async (key) => { await page.keyboard.press(key); await d.settle(); return now() }
    await page.locator('[data-tree-row="child"]').focus()
    const before = await now(), up = await press('ArrowLeft'), enter = await press('Enter')
    if (open) return [up.at === 'parent' && enter.picked !== before.picked, JSON.stringify({ before, up, enter })]
    const space = await press('Space'), shut = await press('ArrowLeft'), back = await press('ArrowRight')
    return [before.picked === 'other / 通知 0' && up.at === 'parent' && [enter, space, shut, back].every((s) => s.at === 'parent' && s.picked === before.picked) && shut.expanded === 'false' && back.expanded === 'true', JSON.stringify({ before, up, enter, space, shut, back })]
  },
})
const ON_NAME = { x: 150 } // 名稱中段;放了按鈕的那一則,按鈕在最前面
const lockedAt = async (page) => { const box = await page.locator('[data-tree-row="locked"]').boundingBox(); return { x: box.x + ON_NAME.x, y: box.y + box.height / 2, left: box.x } }
const lockedNow = (page) => page.evaluate(() => ({ told: [...new Set(window.__told)].join(), picked: document.querySelector('output').textContent, at: document.activeElement?.getAttribute('data-tree-row') ?? null, ground: getComputedStyle(document.querySelector('[data-tree-row="locked"]')).backgroundColor, actions: document.querySelectorAll('[data-tree-row="locked"] [data-tree-actions]').length }))
const nameRow = (id, show, what) => ({ id, group: 'name', show, what: `停用列的名稱(${what})被截斷 → 滑過出完整名稱;產品收不到滑鼠、指標事件,底色不變、沒有列尾操作`,
  run: async ({ page, d }) => {
    await page.evaluate(() => { window.__told = [] }); await page.mouse.move(5, 5); await d.settle()
    const before = await lockedNow(page), at = await lockedAt(page)
    await page.mouse.move(at.x, at.y, { steps: 4 }); await page.mouse.move(at.x + 4, at.y)
    const tip = await page.waitForSelector('[role=tooltip]', { state: 'attached', timeout: 3000 }).then((el) => el.textContent(), () => null)
    const now = await lockedNow(page)
    return [Boolean(tip?.includes(LONG_NAME)) && now.told === '' && now.ground === before.ground && now.actions === 0, `提示 ${tip};產品收到「${now.told}」;底色 ${before.ground} → ${now.ground};列尾操作 ${now.actions}`]
  } })
const pressRow = { id: 'D-press', group: 'name', show: 'locked-element', what: '停用列的名稱上點、雙擊、右鍵、中鍵、往外拖、從外面拖進來 → 產品收不到、不選、不搶焦點;名稱裡的按鈕也點不到',
  run: async ({ page, d }) => {
    await page.locator('[data-tree-row="other"]').focus(); await page.evaluate(() => { window.__told = [] })
    const at = await lockedAt(page), star = await page.evaluate(() => { const box = document.querySelector('[data-tree-row="locked"] button[tabindex="-1"]').getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 } })
    await page.mouse.click(at.x, at.y); const kept = (await lockedNow(page)).at
    await page.mouse.dblclick(at.x, at.y); await page.mouse.click(at.x, at.y, { button: 'right' }); await page.mouse.click(at.x, at.y, { button: 'middle' }); await page.mouse.click(star.x, star.y)
    await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.mouse.move(at.x + 20, at.y + 60, { steps: 4 }); await page.mouse.up()
    const from = await page.locator('[data-source]').boundingBox()
    await page.mouse.move(from.x + 10, from.y + 8); await page.mouse.down(); await page.mouse.move(from.x + 40, from.y + 14, { steps: 3 }); await page.mouse.move(at.x, at.y, { steps: 5 }); await page.mouse.up(); await d.settle()
    const now = await lockedNow(page)
    return [now.told === '' && now.picked === 'other' && kept !== 'locked' && now.at !== 'locked', JSON.stringify({ ...now, kept })]
  } }
const pressFieldRow = { id: 'D-press-field', group: 'name', show: 'locked', what: '正在輸入框打字時點停用列的名稱 → 輸入框離開(onBlur 會來),跟點同一列的圖示一樣;停用列還放得了焦點',
  run: async ({ page, d }) => {
    const at = await lockedAt(page), seen = []
    for (const x of [at.left + 12, at.x]) { // 圖示那一段(列不接滑鼠)、名稱
      await page.locator('[data-field]').focus(); await page.evaluate(() => { window.__told = [] })
      await page.mouse.click(x, at.y); await d.settle()
      seen.push(await page.evaluate(() => `${window.__told.filter((name) => name === '離開輸入框').join()} → ${document.activeElement?.tagName}`))
    }
    const tab = await page.evaluate(() => document.querySelector('[data-tree-row="locked"]').getAttribute('tabindex'))
    return [seen[0] === seen[1] && seen[1].startsWith('離開輸入框') && tab === '-1', `點圖示「${seen[0]}」、點名稱「${seen[1]}」;tabindex ${tab}`]
  } }
const nativeDragRow = { id: 'D-press-native-drag', group: 'name', show: 'locked', what: '產品寫了瀏覽器原生的 draggable → 停用列從名稱拖不起來,沒停用的列拖得起來',
  run: async ({ page, d }) => {
    await page.evaluate(() => { window.__drags = []; document.addEventListener('dragstart', (e) => window.__drags.push(e.target.dataset?.treeRow ?? '其他')) })
    for (const id of ['locked', 'other']) {
      const box = await page.locator(`[data-tree-row="${id}"]`).boundingBox(), x = box.x + 70, y = box.y + box.height / 2
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 20, y + 40, { steps: 4 }); await page.mouse.move(x + 30, y + 90, { steps: 4 }); await page.mouse.up(); await d.settle()
    }
    const drags = await page.evaluate(() => window.__drags.join())
    return [drags === 'other', `拖得起來的列:${drags || '沒有'}`]
  } }
const pressOpenedRow = { id: 'D-press-opened', group: 'name', show: 'locked-opened', what: '停用列的名稱裡,產品自己開回來的鈕點得到、焦點在它身上',
  run: async ({ page, d }) => {
    await page.evaluate(() => { window.__told = [] })
    const box = await page.locator('[data-tree-row="locked"] button.pointer-events-auto').boundingBox() // 用座標點:外層標了 aria-disabled,locator.click 會等到逾時
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await d.settle()
    const now = await page.evaluate(() => ({ told: window.__told.includes('為什麼停用'), at: document.activeElement?.textContent ?? '' }))
    return [now.told && now.at === '為什麼停用', JSON.stringify({ ...now, at: now.at.slice(0, 12) })]
  } }
const sizeRow = { id: 'D-size', group: 'size', show: 'sizes', what: '多選樹的勾選框 = 選單多選列的勾選框,大尺寸比小尺寸大',
  run: async ({ page }) => {
    const sizes = await page.evaluate(() => [...document.querySelectorAll('[data-size]')].map((box) => {
      const width = (root) => [...root.querySelectorAll('*')].find((el) => { const w = el.getBoundingClientRect().width; return w >= 12 && w <= 24 && parseFloat(getComputedStyle(el).borderTopWidth) > 0 })?.getBoundingClientRect().width ?? null
      return [width(box.querySelector('[role=treegrid]')), width(box.lastElementChild)]
    }))
    return [sizes.length === 3 && sizes.every(([tree, menu]) => tree !== null && tree === menu) && sizes[2][0] > sizes[0][0], `樹 / 選單:${sizes.map((s) => s.join(' / ')).join('、')}`]
  } }
const foldRow = { id: 'D-fold', group: 'fold', show: 'fold', what: '焦點在子列、產品從外面把上層收起 → 焦點到收起的那一列(停用的也是);好幾層一起收 → 最外面那一層',
  run: async ({ page, d }) => {
    const got = {}
    for (const ids of [['a2'], ['a'], ['a2', 'a'], ['b']]) {
      const from = `[data-tree-row="${ids[0] === 'b' ? 'b1' : 'a21'}"]`
      await page.evaluate(() => { window.__show('sizes'); window.__show('fold') }); await d.settle()
      await page.locator(from).focus(); await page.evaluate((x) => window.__fold(x), ids)
      await page.waitForSelector(from, { state: 'detached' }); await d.settle()
      got[ids] = await page.evaluate(() => document.activeElement?.getAttribute('data-tree-row') ?? document.activeElement?.tagName)
    }
    return [JSON.stringify(got) === JSON.stringify({ a2: 'a2', a: 'a', 'a2,a': 'a', b: 'b' }), JSON.stringify(got)]
  } }
const TREE_VIEW = 'components/TreeView/tree-view.tsx'
const LOCKED_GUARD = /if \(isRowEnabled\(row\)\) activateFromKeyboard\(id\)/
const lockedExit = await runSourceRows({
  name: 'tree-view-keyboard-route', harness: LOCKED_HARNESS, selftest: SELFTEST,
  rows: [...[['single', '單選'], ['multi', '多選'], ['step', '會換步驟的列']].flatMap(([show, what]) => [lockedRow(show, what), lockedRow(`${show}-open`, what, true)]), nameRow('D-name', 'locked', '純文字'), nameRow('D-name-element', 'locked-element', '裡面放了按鈕'), pressRow, pressFieldRow, nativeDragRow, pressOpenedRow, sizeRow, foldRow],
  mutants: [
    { id: 'keyboard-ignores-disabled', group: 'locked', what: '鍵盤不看停用(修前)', file: TREE_VIEW, red: ['D-single', 'D-multi', 'D-step'], apply: (s) => replaceOnce(s, LOCKED_GUARD, 'activateFromKeyboard(id)') },
    { id: 'steps-ignore-disabled', group: 'locked', what: '只有步驟導覽樹沒看停用', file: TREE_VIEW, red: ['D-step'], apply: (s) => replaceOnce(s, LOCKED_GUARD, 'if (stepTree || isRowEnabled(row)) activateFromKeyboard(id)') },
    { id: 'name-ignores-pointer', group: 'name', what: '停用列的名稱不接滑鼠(修前)', file: TREE_VIEW, red: ['D-name', 'D-name-element'], apply: (s) => replaceOnce(s, /'pointer-events-auto \[:where\(&_\*\)\]:pointer-events-none'/, "'pointer-events-none'") },
    { id: 'hover-reaches-product', group: 'name', what: '滑入、移開照樣傳給產品', file: TREE_VIEW, red: ['D-name', 'D-name-element', 'D-press'], apply: (s) => replaceOnce(s, /\|Mouse\|Pointer\|/, '|MouseDown|MouseUp|PointerDown|PointerUp|') },
    { id: 'drop-reaches-product', group: 'name', what: '從外面拖進來照樣傳給產品', file: TREE_VIEW, red: ['D-press'], apply: (s) => replaceOnce(s, /\|Drag\|Drop\|Wheel\)/, '|Wheel)') },
    { id: 'press-takes-focus', group: 'name', what: '按下停用列搶走焦點', file: TREE_VIEW, red: ['D-press', 'D-press-field'], apply: (s) => replaceOnce(s, /disabled \? passFocusOver : props\.onMouseDown/, 'disabled ? undefined : props.onMouseDown') },
    { id: 'press-holds-focus', group: 'name', what: '按下時誰都不動:輸入框不離開,開回來的鈕也拿不到焦點', file: TREE_VIEW, red: ['D-press-field', 'D-press-opened'], apply: (s) => replaceOnce(s, /disabled \? passFocusOver : props\.onMouseDown/, 'disabled ? (e) => e.preventDefault() : props.onMouseDown') },
    { id: 'press-drops-tabindex', group: 'name', what: '按過之後 tabindex 沒放回:← 再也停不到停用的上一層', file: TREE_VIEW, red: ['D-press-field'], apply: (s) => replaceOnce(s, /  setTimeout\(\(\) => \{ if \(!row\.hasAttribute\('tabindex'\)\) row\.tabIndex = tabIndex \}\)\n/, '  void tabIndex\n') },
    { id: 'native-drag-starts', group: 'name', what: '只濾事件,原生的 draggable 還掛著:停用列拖得起來', file: TREE_VIEW, red: ['D-press-native-drag'], apply: (s) => replaceOnce(s, /draggable\$\|on\(\?:/, 'on(?:') },
    { id: 'opened-part-blocked', group: 'name', what: '名稱裡的東西一律擋掉,產品自己開回來的也點不到', file: TREE_VIEW, red: ['D-press-opened'], apply: (s) => replaceOnce(s, /\[:where\(&_\*\)\]:pointer-events-none/, '[&_*]:pointer-events-none') },
    { id: 'inner-button-works', group: 'name', what: '名稱裡的按鈕點得到', file: TREE_VIEW, red: ['D-press'], apply: (s) => replaceOnce(s, /pointer-events-auto \[:where\(&_\*\)\]:pointer-events-none/, 'pointer-events-auto') },
    { id: 'locked-row-hover-ground', group: 'name', what: '停用列滑過也換底色', file: TREE_VIEW, red: ['D-name', 'D-name-element'], apply: (s) => replaceOnce(s, /!disabled && 'hover:bg-neutral-hover hover:text-foreground'/, "'hover:bg-neutral-hover hover:text-foreground'") },
    { id: 'fold-goes-next', group: 'fold', what: '收起後焦點跑到下一列(修前)', file: TREE_VIEW, red: ['D-fold'], apply: (s) => replaceOnce(s, /const folded = !isInOpenBranch\(row\)/, 'const folded = false') },
    { id: 'fold-skips-disabled', group: 'fold', what: '收起的那一列停用時跳過它', file: TREE_VIEW, red: ['D-fold'], apply: (s) => replaceOnce(s, /folded \|\| isRowEnabled\(r\)/, 'isRowEnabled(r)') },
    { id: 'checkbox-ignores-size', group: 'size', what: '勾選框沒跟著樹的尺寸(修前)', file: TREE_VIEW, red: ['D-size'], apply: (s) => replaceOnce(s, /<Checkbox size=\{size\} checked=\{isSelected\}/, '<Checkbox checked={isSelected}') },
  ],
})
if (lockedExit || process.argv.includes('--source')) process.exit(lockedExit)

// stale-build 守衛:建置比被驗的原始碼舊 = 驗到舊的 JS(假綠 / 假紅都有可能)——
// lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)。
// 原本 `existsSync(p) && …`:原始碼改名守衛就靜靜關掉(M37);現在原始碼不存在是閘設定錯、直接紅。
// 判定住在 lib/roving-list-keyboard.ts(2026-09-26 由 TreeView/tree-keyboard-route.ts 併入四宿主共用零件)
requireFreshStorybookBuild(BUILD, ['packages/design-system/src/components/TreeView/tree-view.tsx', 'packages/design-system/src/lib/roving-list-keyboard.ts'])

// 對照組:舊路線的三個形狀(見檔頭)。addInitScript 會在每次導覽重新套用;
// 主格裡的按鈕不在 TreeItem 的 MutationObserver 範圍(它只管動作格),所以不會被元件改回 -1。
const BREAK_BACK_TO_OLD_ROUTE = () => {
  const apply = () => {
    // init script 在新文件剛建立時就跑,那一刻連 <html> 都還沒有:先不掛,等下面的 MutationObserver 在文件長出來後再呼叫
    //(直接 appendChild 到 null 會丟頁面例外,openStory 的 render-health 把它當成儀器失效 —— 對照組就從來沒量到東西)
    const host = document.head || document.documentElement
    if (!host) return
    if (!document.getElementById('__selftest_tree_route')) {
      const style = document.createElement('style')
      style.id = '__selftest_tree_route'
      style.textContent = '[data-tree-actions]{opacity:0 !important;transition:none !important}'
      host.appendChild(style)
    }
    for (const row of document.querySelectorAll('[data-tree-row]')) {
      const cell = row.querySelector('[role="gridcell"]')
      if (cell && !cell.querySelector('[data-selftest-tab-stop]')) {
        const b = document.createElement('button')
        b.type = 'button'
        b.textContent = '舊路線的按鈕'
        b.setAttribute('data-selftest-tab-stop', '')
        cell.appendChild(b)
      }
    }
  }
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target?.closest?.('[data-tree-row]')) e.stopImmediatePropagation()
    // K1 的舊形狀(2026-09-29 前):列上打字沒有任何處理 —— 把可見字元吞掉,焦點不動
    if (e.key.length === 1 && e.key !== ' ' && e.target?.closest?.('[data-tree-row]')) e.stopImmediatePropagation()
  }, true)
  // A1 的舊形狀:按列上的按鈕同時選取那一列(替它點一下主格)
  document.addEventListener('click', (e) => {
    const row = e.target?.closest?.('[data-tree-actions]')?.closest('[data-tree-row]')
    if (row) row.querySelector('[role="gridcell"]').click()
  }, true)
  new MutationObserver(apply).observe(document, { childList: true, subtree: true })
  apply()
}

// P1 的計數器:每次 commit 走一遍這次動到的 fiber,數 TreeItem 真的跑過 render 的次數。
// 判定同 React DevTools:fiber 跟它的 alternate 是不同一份、而且 flags 帶 PerformedWork(1)才算重畫;child 沒換 = 那棵子樹整個跳過,不往下走。
const COUNT_TREE_ITEM_RENDERS = () => {
  const PERFORMED_WORK = 1
  window.__treeItemRenders = {}
  const walk = (fiber) => {
    for (let f = fiber; f; f = f.sibling) {
      const prev = f.alternate
      if (f.type?.displayName === 'TreeItem' && prev && (f.flags & PERFORMED_WORK) !== 0) {
        const id = f.memoizedProps.id
        window.__treeItemRenders[id] = (window.__treeItemRenders[id] ?? 0) + 1
      }
      if (!prev || f.child !== prev.child) walk(f.child)
    }
  }
  const hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__ ??= { supportsFiber: true, renderers: new Map(), inject: () => 1, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {} }
  const previous = hook.onCommitFiberRoot
  hook.onCommitFiberRoot = function (...args) { previous?.apply(this, args); walk(args[1].current.child) }
}

const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const browser = await launchBrowser()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
await page.addInitScript(COUNT_TREE_ITEM_RENDERS)
if (SELFTEST) await page.addInitScript(BREAK_BACK_TO_OLD_ROUTE)

let instrumentFailure = null
const results = []
const ck = (名, 通過, 細節 = '') => { results.push({ 名, 通過, 細節 }) }

// 焦點在哪:回傳 'before' / 'after' / 'row:<id>' / 'action:<id>:<aria-label>' / 其他
const where = () => page.evaluate((treeSel) => {
  const a = document.activeElement
  if (!a || a === document.body) return 'body'
  if (a.id === '__tv_before') return 'before'
  if (a.id === '__tv_after') return 'after'
  const tree = document.querySelector(treeSel)
  if (!tree || !tree.contains(a)) return `outside:${a.tagName}`
  const row = a.closest('[data-tree-row]')
  if (a === row) return `row:${row.dataset.treeRow}`
  if (row && a.closest('[data-tree-actions]')) return `action:${row.dataset.treeRow}:${a.getAttribute('aria-label')}`
  return `inside:${a.tagName}:${a.textContent?.trim().slice(0, 12)}`
}, TREE)
const press = async (key, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(key) }
// 焦點移到某處後,等被量的樣式穩定(opacity 有 150ms 過渡;量過渡中間值 = 假紅,見 AGENTS.md 失敗記憶「量 focus 顏色不等 transition」)
const settled = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
const cellOpacity = (id) => page.evaluate(({ treeSel, id }) => {
  const cell = document.querySelector(treeSel)?.querySelector(`[data-tree-row="${id}"] > [data-tree-actions]`)
  return cell ? Number(getComputedStyle(cell).opacity) : null
}, { treeSel: TREE, id })
const waitOpacity = async (id, target) => {
  const ok = await page.waitForFunction(({ treeSel, id, target }) => {
    const cell = document.querySelector(treeSel)?.querySelector(`[data-tree-row="${id}"] > [data-tree-actions]`)
    return !!cell && Math.abs(Number(getComputedStyle(cell).opacity) - target) < 0.01 && cell.getAnimations().length === 0
  }, { treeSel: TREE, id, target }, { timeout: 2_000, polling: 'raf' }).then(() => true, () => false)
  return { ok, value: await cellOpacity(id) }
}
const ring = () => page.evaluate(() => {
  const a = document.activeElement
  if (!a) return null
  const c = getComputedStyle(a)
  return { fv: a.matches(':focus-visible'), style: c.outlineStyle, width: parseFloat(c.outlineWidth), offset: parseFloat(c.outlineOffset) }
})

const runTheme = async (theme) => {
  const url = `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story&globals=theme:${theme}`
  await openStory(page, url, { waitFor: `${TREE} [data-tree-row="bob"]`, settleFrames: 10, notFound: server.notFound })
  const tag = `[${theme}]`
  // 樹前後各插一顆哨兵,「離開了」在兩個方向都量得到(同 R15 tree-leave-probe)
  await page.evaluate((treeSel) => {
    const tree = document.querySelector(treeSel)
    for (const [id, where] of [['__tv_before', 'beforebegin'], ['__tv_after', 'afterend']]) {
      if (document.getElementById(id)) continue
      const b = document.createElement('button')
      b.id = id; b.type = 'button'; b.textContent = id
      tree.insertAdjacentElement(where, b)
    }
  }, TREE)
  await page.mouse.move(0, 0)

  // S1 / S2 靜態
  const s = await page.evaluate((treeSel) => {
    const tree = document.querySelector(treeSel)
    const stops = [...tree.querySelectorAll('*')].filter((el) => el.tabIndex >= 0 && !el.hasAttribute('disabled'))
    const actions = [...tree.querySelectorAll('[data-tree-actions] button, [data-tree-actions] a[href], [data-tree-actions] [tabindex]')]
    return {
      containerTab: tree.getAttribute('tabindex'),
      stops: stops.map((el) => el.matches('[data-tree-row]') ? `row:${el.dataset.treeRow}` : `${el.tagName}:${el.textContent?.trim().slice(0, 10)}`),
      actions: actions.length,
      actionTabbable: actions.filter((el) => el.tabIndex >= 0).length,
      unnamed: actions.filter((el) => !(el.getAttribute('aria-label')?.trim() || el.textContent?.trim())).length,
    }
  }, TREE)
  ck(`S1${tag} 樹裡只有一個 Tab 停靠點,而且是一列;動作格按鈕全是 -1;容器不可聚焦`,
    s.stops.length === 1 && s.stops[0].startsWith('row:') && s.actions === 8 && s.actionTabbable === 0 && s.containerTab == null,
    `停靠點 ${JSON.stringify(s.stops)} / 按鈕 ${s.actions} 顆,可 Tab ${s.actionTabbable} / 容器 tabindex=${s.containerTab}`)
  ck(`S2${tag} 每顆列上按鈕都有可讀名稱`, s.actions > 0 && s.unnamed === 0, `${s.unnamed} 顆沒有名稱`)

  // T1 / T2 Tab 進出
  await page.focus('#__tv_before')
  await press('Tab')
  const landed = await where()
  let presses = 0
  const path = [landed]
  while (presses < 12) {
    await press('Tab'); presses++
    const w = await where(); path.push(w)
    if (!w.startsWith('row:') && !w.startsWith('action:') && !w.startsWith('inside:')) break
  }
  ck(`T1${tag} Tab 進樹落在一列,再按 1 下就離開整棵樹(改動前 = 5)`, landed === 'row:eng' && presses === 1 && path.at(-1) === 'after', path.join(' → '))
  await press('Shift+Tab')
  const back = await where()
  await press('Shift+Tab')
  const out = await where()
  ck(`T2${tag} Shift+Tab 回到列,再 1 下就回到樹前面`, back === 'row:eng' && out === 'before', `${back} → ${out}`)

  // R1 方向鍵路線 + V1 / V2
  await press('Tab') // 回到停靠點(Engineering)
  await press('ArrowDown', 2)
  const onAlice = await where()
  await settled()
  const aliceRing = await ring()
  const aliceShown = await waitOpacity('alice', 1)
  const bobHidden = await waitOpacity('bob', 0)
  const seq = []
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']) { await press(k); seq.push(await where()) }
  ck(`R1${tag} ↓↓ 到 Alice;→ 重新命名 → 刪除 → 不動;← 重新命名 ← 回到列`,
    onAlice === 'row:alice' && JSON.stringify(seq) === JSON.stringify(['action:alice:重新命名', 'action:alice:刪除', 'action:alice:刪除', 'action:alice:重新命名', 'row:alice']),
    [onAlice, ...seq].join(' → '))
  ck(`V1${tag} 鍵盤焦點在 Alice 列 → Alice 的按鈕看得到、Bob 的看不到`, aliceShown.ok && bobHidden.ok, `Alice opacity=${aliceShown.value} / Bob opacity=${bobHidden.value}`)
  ck(`V2${tag} 鍵盤焦點在列上 → 列畫往內的框`, !!aliceRing && aliceRing.fv && aliceRing.style !== 'none' && aliceRing.width > 0 && aliceRing.offset < 0,
    JSON.stringify(aliceRing))

  // R2 從按鈕上 Tab 一下就離開;Shift+Tab 回到那一列
  await press('ArrowRight')
  const onButton = await where()
  await press('Tab')
  const left = await where()
  await press('Shift+Tab')
  const returned = await where()
  ck(`R2${tag} 在按鈕上 Tab 1 下離開整棵樹,Shift+Tab 回到那一列`, onButton === 'action:alice:重新命名' && left === 'after' && returned === 'row:alice',
    `${onButton} → Tab → ${left} → Shift+Tab → ${returned}`)

  // R3 從按鈕上 Shift+Tab 也是 1 下就離開(X7:2026-09-26 前要兩下 —— 先落回本列;統一成側欄做法)
  await press('ArrowRight', 2)
  const onDelete = await where()
  await press('Shift+Tab')
  const leftBack = await where()
  ck(`R3${tag} 在按鈕上 Shift+Tab 1 下就回到樹前面(X7)`, onDelete === 'action:alice:刪除' && leftBack === 'before',
    `${onDelete} → Shift+Tab → ${leftBack}`)

  // R4 按鈕上 Home / End = 換到第一 / 最後一列(X4:2026-09-26 前樹不處理;統一成側欄做法)
  await press('Tab') // 回到停靠點(Alice)
  await press('ArrowRight')
  const onRename = await where()
  await press('Home')
  const home = await where()
  await press('ArrowDown', 2)
  await press('ArrowRight')
  await press('End')
  const end = await where()
  ck(`R4${tag} 按鈕上 Home → 第一列、End → 最後一列(X4)`, onRename === 'action:alice:重新命名' && home === 'row:eng' && end === 'row:bob',
    `${onRename} → Home → ${home};Alice 的按鈕 → End → ${end}`)
  // 焦點放回 Alice,後面 L1 從這裡起算(與改動前相同的起點)
  await press('ArrowUp')

  // L1 ← 的樹語意
  await press('ArrowLeft')
  const toParent = await where()
  await press('ArrowLeft')
  const collapsed = await page.evaluate((treeSel) => document.querySelector(treeSel)?.querySelector('[data-tree-row="frontend"]')?.getAttribute('aria-expanded'), TREE)
  await press('ArrowRight')
  const expanded = await page.evaluate((treeSel) => document.querySelector(treeSel)?.querySelector('[data-tree-row="frontend"]')?.getAttribute('aria-expanded'), TREE)
  const stay = await where()
  ck(`L1${tag} ← 葉節點回上一層;← 展開的資料夾收合;→ 再展開、焦點不動`,
    toParent === 'row:frontend' && collapsed === 'false' && expanded === 'true' && stay === 'row:frontend',
    `${toParent} / 收合後 aria-expanded=${collapsed} / 展開後=${expanded} / 焦點 ${stay}`)

  // K1 打字跳位(2026-09-29 待辦總帳 N46;tree-view.spec.md「鍵盤導覽」打字列;W3C APG Tree View "Type a character")
  // 從 Frontend 起(L1 之後焦點在這裡;樹全開:Engineering / Frontend / Alice / Bob):
  //   b → Bob;a → Alice(從 Bob 往後找,到底繞回:Engineering、Frontend、Alice);f → Frontend(繞回);e → Engineering;
  //   快速連打 a、l → 「al」→ Alice(從 Engineering 往後:Frontend 不合,Alice 合);再打 x(沒有名字以「alx」開頭)→ 不動。
  // 每一下都等 rAF×2 再讀焦點。單字之間**刻意隔 1.1 秒**:元件的累積窗是 1 秒(tree-view.tsx TYPEAHEAD_WINDOW_MS),
  // 1 秒內連打的字算同一串(「ba」→ 沒有名字以 ba 開頭 → 不動),這裡要驗的是四個**獨立**的單字跳位;這不是「等版面穩定」的固定睡眠,
  // 是被驗的性質本身有時間窗(M37:量測必須照性質的定義,不是照機器速度)。快打那一步反過來用 30ms 間隔,證明累積真的成串。
  const typed = []
  for (const k of ['b', 'a', 'f', 'e']) { await page.waitForTimeout(1100); await press(k); await settled(); typed.push(await where()) } // 固定等待:被驗的就是打字累積的 1 秒窗
  await page.waitForTimeout(1100) // 固定等待:同上
  await page.keyboard.type('al', { delay: 30 })
  await settled()
  typed.push(await where())
  await press('x')
  await settled()
  typed.push(await where())
  ck(`K1${tag} 列上打字跳位:b → Bob;a → Alice(繞回);f → Frontend;e → Engineering;快打「al」→ Alice;「alx」沒有 → 不動`,
    JSON.stringify(typed) === JSON.stringify(['row:bob', 'row:alice', 'row:frontend', 'row:eng', 'row:alice', 'row:alice']),
    typed.join(' → '))
  // 焦點放回 Alice 之後的狀態不影響 V3(V3 用滑鼠點 Bob)

  // V3 滑鼠點列:焦點給列、不畫框;之後 Tab 一下離開
  // 點之前先等「那一點真的點得到 Bob 那一列」,不是只等元素 visible(M32「量測值受動畫影響 → 等穩態再量」):
  // L1 剛用 → 把 Frontend 重新展開,展開動畫期間子列的版面盒已在最終位置、畫面卻還被裁掉,elementFromPoint 落在
  // <html> / 容器上 —— 這時點下去是點到空白,焦點掉到 body,被讀成「點列不給焦點」= 指控不存在的產品問題
  //(2026-09-26 實測:→ 之後約 100ms 內命中 html / 容器,之後命中 Bob;閘原本點在那 100ms 裡,淺深兩輪都假紅)。
  // 等不到(3 秒內那一點一直不屬於 Bob,或樹裡還有動畫在跑)= 儀器失效,不是產品裁決。
  const bobPoint = await page.waitForFunction((treeSel) => {
    const tree = document.querySelector(treeSel)
    const cell = tree?.querySelector('[data-tree-row="bob"] [role="gridcell"]')
    if (!cell) return null
    if (tree.getAnimations({ subtree: true }).some((a) => a.playState === 'running')) return null
    const r = cell.getBoundingClientRect()
    const x = r.x + 40
    const y = r.y + r.height / 2
    return document.elementFromPoint(x, y)?.closest('[data-tree-row]')?.getAttribute('data-tree-row') === 'bob' ? { x, y } : null
  }, TREE, { timeout: 3_000, polling: 'raf' }).then((handle) => handle.jsonValue(), () => null)
  if (!bobPoint) {
    throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'dom-not-settled',
      reason: `${tag} V3:3 秒內 Bob 那一列的點擊點一直不屬於 Bob(展開動畫沒停或被別的東西蓋住),點下去量到的不是「點列」` })
  }
  await page.mouse.click(bobPoint.x, bobPoint.y)
  await settled()
  const clicked = await where()
  const clickRing = await ring()
  await page.mouse.move(0, 0)
  await press('Tab')
  const afterClick = await where()
  ck(`V3${tag} 滑鼠點 Bob → 焦點在 Bob、不畫框;Tab 1 下離開`,
    clicked === 'row:bob' && !!clickRing && !clickRing.fv && (clickRing.style === 'none' || clickRing.width === 0) && afterClick === 'after',
    `${clicked} ${JSON.stringify(clickRing)} → Tab → ${afterClick}`)

  // A1 列上的按鈕只做自己的事。放在 P1 前面:P1 的對照組會把 Frontend 收起來,之後就沒有 Alice 可以按
  const selectedRow = () => page.evaluate((treeSel) => [...document.querySelectorAll(`${treeSel} [data-tree-row][aria-selected="true"]`)].map((r) => r.dataset.treeRow).join(','), TREE)
  const opened = () => page.waitForFunction(() => !!document.querySelector('[role="dialog"]')?.contains(document.activeElement), null, { timeout: 5_000 }).then(() => true, () => false)
  const escaped = async () => {
    await press('Escape')
    const gone = await page.waitForSelector('[role="dialog"]', { state: 'detached', timeout: 5_000 }).then(() => true, () => false)
    await settled()
    return gone
  }
  await page.click(`${TREE} [data-tree-row="bob"] [role="gridcell"]`)
  const picked = await selectedRow()
  await page.hover(`${TREE} [data-tree-row="alice"]`)
  await page.click(`${TREE} [data-tree-row="alice"] [data-tree-actions] [aria-label="重新命名"]`)
  const byMouse = { opened: await opened(), selected: await selectedRow(), closed: await escaped() }
  const returnedTo = await where()
  await press('Enter')
  const byKey = { opened: await opened(), selected: await selectedRow(), closed: await escaped() }
  ck(`A1${tag} 選著 Bob,按 Alice 的「重新命名」(滑鼠、鍵盤 Enter)→ 對話框打開、選的還是 Bob`,
    picked === 'bob' && returnedTo === 'action:alice:重新命名' && [byMouse, byKey].every((r) => r.opened && r.selected === 'bob' && r.closed),
    `先選 ${picked} / 滑鼠 ${JSON.stringify(byMouse)} / 關掉後焦點 ${returnedTo} / 鍵盤 ${JSON.stringify(byKey)}`)

  // P1 換焦點只重畫兩列(BL-819)。焦點先放好、等畫面靜下來才歸零,只數這一下 ↓ 造成的
  await page.evaluate((treeSel) => document.querySelector(treeSel).querySelector('[data-tree-row="eng"]').focus(), TREE)
  await settled()
  await page.evaluate(({ treeSel, selftest }) => {
    window.__treeItemRenders = {}
    if (!selftest) return
    // 對照組:這一下按鍵同時把 Frontend 收合再展開 —— 展開狀態住在整棵樹共用的 context,等於回到「每一列都重畫」
    document.addEventListener('keydown', () => {
      for (let i = 0; i < 2; i++) document.querySelector(treeSel)?.querySelector('[data-tree-row="frontend"] [data-tree-chevron]')?.click()
    }, { capture: true, once: true })
  }, { treeSel: TREE, selftest: SELFTEST })
  await press('ArrowDown')
  await settled()
  const movedTo = await where()
  const renders = await page.evaluate(() => window.__treeItemRenders)
  ck(`P1${tag} 按一次 ↓ 只重畫離開與進入的兩列、各一次`,
    movedTo === 'row:frontend' && Object.keys(renders).length === 2 && renders.eng === 1 && renders.frontend === 1,
    `${movedTo} / 重畫次數 ${JSON.stringify(renders)}`)
}

try {
  await runTheme('light')
  await runTheme('dark')
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  instrumentFailure = error
} finally {
  await page.close().catch(() => null)
  await browser.close().catch(() => null)
  await Promise.race([server.stop(), new Promise((r) => setTimeout(r, 3_000).unref?.())]).catch(() => null)
}

for (const r of results) console.log(`${r.通過 ? '✓' : '✗'} ${r.名}${r.細節 ? ' | ' + r.細節 : ''}`)
if (instrumentFailure) {
  console.error(`\n✗ ${instrumentFailure.message}`)
  console.error(`✗ TreeView 鍵盤路線${SELFTEST ? '(selftest)' : ''}:儀器失效 —— 這次沒有量完(exit 2,不是產品裁決,也不算通過)`)
  process.exit(2)
}
const 失敗 = results.filter((r) => !r.通過)

if (SELFTEST) {
  // 對照組要紅在對的地方:S1(多出停靠點)、T1(Tab 出不去)、R1(方向鍵進不了按鈕)、V1(按鈕仍隱藏)、A1(按按鈕也選取),兩個主題都要
  const mustFail = ['S1', 'T1', 'R1', 'V1', 'K1', 'P1', 'A1']
  const missed = []
  for (const theme of ['light', 'dark']) {
    for (const id of mustFail) {
      const r = results.find((x) => x.名.startsWith(`${id}[${theme}]`))
      if (!r || r.通過) missed.push(`${id}[${theme}]`)
    }
  }
  if (missed.length === 0) { console.log(`\n✓ selftest:舊路線的形狀讓 ${mustFail.length * 2} 條該紅的全紅了,量具會紅`); process.exit(0) }
  console.log(`\n✗ selftest:${missed.join(', ')} 沒有紅 —— 那幾條量具沒在量它宣稱的東西,綠燈不能當證據`)
  process.exit(1)
}
if (失敗.length > 0) { console.log(`\n✗ ${失敗.length} 條不符`); process.exit(1) }
console.log('\n✓ TreeView 鍵盤路線:整棵樹一個 Tab 停靠點、→ / ← 走列上的按鈕、Tab 一下離開(淺色 / 深色)')
process.exit(0)
