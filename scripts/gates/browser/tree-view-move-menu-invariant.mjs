#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/TreeView/tree-view.spec.md#點得到的替代路徑 「開了 `draggable` 且有 `onDragEnd` 時,列的 ⋯ 選單有四個搬移項,**與上表鍵盤重排四個鍵是同一支判斷**」
 * @gate-contract
 *   保證: TreeView 拖曳的點得到的替代路徑(tree-view.spec.md「點得到的替代路徑」;2026-12-04 user 定案乙,原話在該段)——
 *         列的 ⋯ 選單四個搬移項(上移 / 下移 / 移入上一個資料夾 / 移出到上一層)用**指標點選**做出來的結果,跟鍵盤按同一個鍵
 *         (Ctrl+Shift+↑ / ↓ / → / ←)的結果逐一相同(樹的結構 + 播報句),而且真的動了;移入 / 移出的播報句逐字等於換了上層的共用句
 *         「已移動項目『X』到『Y』底下 / 到最上層,第 n 項,共 m 項」(lib/drag-announcements.ts movedToParent;2026-12-06 BL-250 乙);做不到的項停用、帶原因,原因 = 鍵盤按同一鍵念的那一句;
 *         沒有自己動作的列 DS 補一顆 ⋯,有自己 ⋯ 的列 DS 不再多補;從鍵盤操作選單搬完,焦點回到被移動那一列的 ⋯(同層搬 = 原本那顆;
 *         移出、移入換了上層、列重掛 = 搬過去之後那一列的 ⋯);在選單項上按住拖動,不會拖起那一列(選單是 portal,按下照元件樹冒到列上)。
 *   紅: 任一項點了沒動 / 動得跟鍵盤不一樣 / 移入、移出念的不是換了上層的共用句 / 停用項沒有原因或原因跟鍵盤念的不同 / DS 該補的 ⋯ 沒補、不該補的多補 / 焦點掉到別處 /
 *       在選單項上按住拖動就拖起了列。
 *       `--selftest` 在頁面上逐一注入九種壞法(四項各自「點了沒反應」、停用項的原因被拿掉、DS 補的 ⋯ 被拿掉、有自己選單的列又多一顆 DS 補的 ⋯、
 *       選單關掉後焦點被列搶走(2026-12-04 修前的實況)、選單項上的按下轉給列(修前的實況)),
 *       每一種都必須讓指定那一條紅、其他指定的條維持綠(指名);少一條 → exit 1。
 *   綠: 沒弄壞時全綠。故事經 openStory 等「那個元素本身」出現(waitFor)+ 版面靜止才量;點擊前等 ⋯ / 選單項真的出現,
 *       點完等樹的結構變了或播報出現才讀(不靠固定睡眠,M32 第四題)。
 *   儀器失效(exit 2,不算通過也不算紅):建置比原始碼舊 / 故事開不起來 / 該出現的元素等不到。
 *
 * owner:`packages/design-system/src/components/TreeView/tree-view.spec.md`「點得到的替代路徑」。
 * 讀 `<cwd>/storybook-static`(`--build=<dir>` 可換);`--selftest` 跑對照組。
 * Run: `node scripts/gates/browser/tree-view-move-menu-invariant.mjs`
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeBrowserBetweenRounds, launchBrowser, openStory, StoryRenderInstrumentError, requireFreshStorybookBuild } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = resolve(ROOT, arg('build', 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')

const DRAG = { id: 'design-system-components-treeview-展示--drag-and-drop', tree: '[role="treegrid"][aria-label="拖曳排序"]' }
// 「拖曳排序」裡只有這一列用產品自己的選單(搬移項在第二組),其他列由 DS 補 ⋯
const OWN_ROW_IN_DRAG = 'guide'
const WIKI = { id: 'design-system-components-treeview-展示--move-from-row-menu', tree: '[role="treegrid"][aria-label="團隊知識庫"]' }
const WIKI_OPEN = { id: 'design-system-components-treeview-展示--move-from-row-menu-open', tree: WIKI.tree }

requireFreshStorybookBuild(BUILD, [
  'packages/design-system/src/components/TreeView/tree-view.tsx',
  'packages/design-system/src/components/TreeView/tree-view.stories.tsx',
  'packages/design-system/src/components/DropdownMenu/dropdown-menu.tsx',
  // 搬移選單的停用項帶 disabledReason:停用原因的接法 2026-12-08 從 dropdown-menu.tsx 拆到這支,只改它也要擋住舊建置
  'packages/design-system/src/components/DropdownMenu/dropdown-menu-disabled-reason.tsx',
])

// 四項:在「拖曳排序」那棵樹上各挑一列做得到的(做完樹一定變);鍵 = 鍵盤重排同一個鍵(tree-view.spec.md「鍵盤重排」表)
const ITEMS = [
  { action: 'up', id: 'M-up', name: '上移', row: 'about', key: 'Control+Shift+ArrowUp' },
  { action: 'down', id: 'M-down', name: '下移', row: 'about', key: 'Control+Shift+ArrowDown' },
  // 換了上層的兩項另比播報句逐字:與指標拖曳、DataTable 樹狀搬移同一句(lib/drag-announcements.ts movedToParent;2026-12-06 BL-250 乙)。
  // 期望值由故事資料推出,不是抄輸出:Docs 展開、底下 2 項 → Settings 移入後第 3 項共 3 項;Pages 在最上層第 1 項、最上層 3 項 → Home 移出後第 2 項共 4 項
  { action: 'inside', id: 'M-inside', name: '移入上一個資料夾', row: 'settings', key: 'Control+Shift+ArrowRight', said: '已移動項目『Settings』到『Docs』底下,第 3 項,共 3 項' },
  { action: 'out', id: 'M-out', name: '移出到上一層', row: 'home', key: 'Control+Shift+ArrowLeft', said: '已移動項目『Home』到最上層,第 2 項,共 4 項' },
]
// 停用帶原因:每一項各挑一列做不到的(原因要等於鍵盤按同一鍵念的那一句)
const BLOCKED = [
  { action: 'up', row: 'home', key: 'Control+Shift+ArrowUp' },
  { action: 'down', row: 'contact', key: 'Control+Shift+ArrowDown' },
  { action: 'inside', row: 'about', key: 'Control+Shift+ArrowRight' },
  { action: 'out', row: 'pages', key: 'Control+Shift+ArrowLeft' },
]

// ── 對照組:九種壞法(addInitScript,每次導覽重新套用)──
const BREAKS = {
  // 那一項「點了沒反應」:在 document 捕獲階段吞掉落在它上面的按下 / 放開 / 點擊 / Enter / 空白鍵(React 的監聽在根節點,收不到)
  ...Object.fromEntries(ITEMS.map((it) => [`block-${it.action}`, { expectRed: [it.id], expectGreen: ITEMS.filter((o) => o !== it).map((o) => o.id) }])),
  'strip-reason': { expectRed: ['D-reason'], expectGreen: ITEMS.map((o) => o.id) },
  // D-reason 的停用項量在 DS 補的 ⋯ 上:⋯ 被拿掉時它也要紅(量不到原因 ≠ 有原因,不得讀成通過)
  'no-auto-menu': { expectRed: ['A-auto', 'D-reason'], expectGreen: ['A-own'] },
  'extra-auto-menu': { expectRed: ['A-auto'], expectGreen: ['A-own'] },
  'steal-focus-to-row': { expectRed: ['F-focus'], expectGreen: [] },
  'portal-press-to-row': { expectRed: ['P-drag'], expectGreen: [] },
}
const BREAK_SCRIPT = ({ which, ownRow }) => {
  // 打開選單的那一列(⋯ 觸發鈕此刻 aria-expanded="true")
  const openerRow = () => document.querySelector('[data-tree-row] [aria-haspopup="menu"][aria-expanded="true"]')?.closest('[data-tree-row]') ?? null
  if (which === 'steal-focus-to-row') {
    // 修前的實況:選單項的點擊照元件樹冒到列上 → 列搶走焦點。這裡在選了搬移項之後,焦點一回到任何列上的按鈕就搶回列
    let row = null
    document.addEventListener('click', (e) => { if (e.target?.closest?.('[data-tree-move-item]')) row = openerRow()?.dataset.treeRow ?? row }, true)
    document.addEventListener('focusin', (e) => {
      if (!row || !e.target?.closest?.('[data-tree-actions]')) return
      const target = document.querySelector(`[data-tree-row="${row}"]`)
      row = null
      target?.focus()
    }, true)
    return
  }
  if (which === 'portal-press-to-row') {
    // 修前的實況:選單項上的按下照元件樹冒到列上、列的拖曳感測器接住。這裡把按下原樣轉給打開選單的那一列
    document.addEventListener('pointerdown', (e) => {
      if (!e.isTrusted || !e.target?.closest?.('[role="menu"]')) return
      const row = openerRow()
      row?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, isPrimary: true, button: 0, buttons: 1, pointerId: e.pointerId, pointerType: e.pointerType, clientX: e.clientX, clientY: e.clientY }))
    }, true)
    return
  }
  const block = which.startsWith('block-') ? which.slice(6) : null
  if (block) {
    const swallow = (e) => {
      const hit = e.target?.closest?.(`[data-tree-move-item="${block}"]`)
      if (!hit) return
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return
      e.stopImmediatePropagation(); e.preventDefault()
    }
    for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keydown']) document.addEventListener(type, swallow, true)
    return
  }
  const apply = () => {
    if (which === 'strip-reason') {
      for (const el of document.querySelectorAll('[data-tree-move-item][aria-describedby]')) el.removeAttribute('aria-describedby')
    }
    if (which === 'no-auto-menu') for (const el of document.querySelectorAll('[data-tree-move-menu]')) el.remove()
    if (which === 'extra-auto-menu') for (const row of document.querySelectorAll(`[data-tree-row="${ownRow}"]`)) {
      if (row.querySelector('[data-tree-move-menu]')) continue
      const extra = document.createElement('button')
      extra.setAttribute('data-tree-move-menu', ''); extra.setAttribute('aria-label', '更多操作'); extra.tabIndex = -1
      row.append(extra)
    }
  }
  new MutationObserver(apply).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-describedby'] })
}

const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })

// 每一輪(基準 + 九種壞法)各開一次瀏覽器、一個 page 走完:launchBrowser 是 --single-process,
// 同一個瀏覽器開第二個 page / context 不穩(lib/launch-browser.mjs 檔頭);init script 也無法從 page 上拿掉。
const runAll = async (breakName) => {
  const browser = await launchBrowser()
  try {
    // 壞法只跑它指名的那幾條(該紅 + 該綠);基準跑全部
    const only = breakName ? new Set([...BREAKS[breakName].expectRed, ...BREAKS[breakName].expectGreen]) : null
    return await runOn(browser, breakName, only)
  } finally {
    await closeBrowserBetweenRounds(browser).catch(() => null)
  }
}
const runOn = async (browser, breakName, only) => {
  const want = (...ids) => !only || ids.some((id) => only.has(id))
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  if (breakName) await page.addInitScript(BREAK_SCRIPT, { which: breakName, ownRow: OWN_ROW_IN_DRAG })
  const results = []
  const ck = (id, 名, 通過, 細節 = '') => results.push({ id, 名, 通過, 細節 })

  const open = async (story, waitRow) => {
    const url = `${server.origin}/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story&globals=theme:light`
    await openStory(page, url, { waitFor: `${story.tree} [data-tree-row="${waitRow}"]`, settleFrames: 6, notFound: server.notFound })
    await page.mouse.move(0, 0)
  }
  // 樹的結構(id → 上層 / 同層序)+ 樹外兩個播報區此刻的字
  const snapshot = (story) => page.evaluate((treeSel) => {
    const tree = document.querySelector(treeSel)
    const rows = [...tree.querySelectorAll('[data-tree-id]')].map((el) => `${el.dataset.treeId}<${el.dataset.treeParentId || '-'}`)
    const said = [...tree.parentElement.querySelectorAll('[role="status"]')].map((el) => el.textContent.trim()).filter(Boolean)
    return { rows: rows.join(' '), said: said.join(' | ') }
  }, story.tree)
  const waitChange = (story, before) => page.waitForFunction(({ treeSel, before }) => {
    const tree = document.querySelector(treeSel)
    const rows = [...tree.querySelectorAll('[data-tree-id]')].map((el) => `${el.dataset.treeId}<${el.dataset.treeParentId || '-'}`).join(' ')
    const said = [...tree.parentElement.querySelectorAll('[role="status"]')].map((el) => el.textContent.trim()).filter(Boolean).join(' | ')
    return rows !== before.rows || said !== before.said
  }, { treeSel: story.tree, before }, { timeout: 2_000, polling: 'raf' }).then(() => true, () => false)
  const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

  // 指標打開某一列的 ⋯:滑到那一列(⋯ 滑過才出現)→ 等 ⋯ 有寬度 → 點 → 等選單項出現;回傳是否打開
  const openMenuByPointer = async (story, rowId) => {
    const row = page.locator(`${story.tree} [data-tree-row="${rowId}"]`)
    await row.hover()
    const trigger = row.locator('[data-tree-actions] [aria-haspopup="menu"]').first()
    const visible = await trigger.waitFor({ state: 'visible', timeout: 2_000 }).then(() => true, () => false)
    if (!visible) return false
    await trigger.click()
    return page.locator('[role="menu"][data-state="open"] [data-tree-move-item]').first().waitFor({ state: 'visible', timeout: 2_000 }).then(() => true, () => false)
  }
  const itemState = (action) => page.evaluate((action) => {
    const el = document.querySelector(`[role="menu"][data-state="open"] [data-tree-move-item="${action}"]`)
    if (!el) return null
    const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
    const reason = ids.map((id) => document.getElementById(id)?.textContent?.trim() || '').filter(Boolean).join(' ')
    return { disabled: el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled'), reason, text: el.textContent.trim() }
  }, action)

  // A:DS 補 ⋯ 的範圍
  if (want('A-auto', 'A-own')) {
    await open(DRAG, 'settings')
    const auto = await page.evaluate((treeSel) => {
      const tree = document.querySelector(treeSel)
      return [...tree.querySelectorAll('[data-tree-row]')].map((row) => {
        const menus = row.querySelectorAll('[data-tree-move-menu]')
        const triggers = row.querySelectorAll('[data-tree-actions] [aria-haspopup="menu"]').length
        return { id: row.dataset.treeRow, n: menus.length, triggers, name: menus[0]?.getAttribute('aria-label') ?? null, tab: menus[0]?.tabIndex ?? null }
      })
    }, DRAG.tree)
    ck('A-auto', 'A-auto 「拖曳排序」八列裡,沒有自己動作的七列各有一顆 DS 補的 ⋯,讀屏名「更多操作」、不在 Tab 路上;有自己選單的那一列 DS 不補,只有產品那一顆',
      auto.length === 8 && auto.filter((r) => r.id === OWN_ROW_IN_DRAG).length === 1 &&
      auto.every((r) => r.triggers === 1 && (r.id === OWN_ROW_IN_DRAG ? r.n === 0 : r.n === 1 && r.name === '更多操作' && r.tab === -1)), JSON.stringify(auto))
    await open(WIKI, 'meeting-notes')
    const own = await page.evaluate((treeSel) => {
      const tree = document.querySelector(treeSel)
      return [...tree.querySelectorAll('[data-tree-row]')].map((row) => ({
        id: row.dataset.treeRow,
        ds: row.querySelectorAll('[data-tree-move-menu]').length,
        triggers: row.querySelectorAll('[data-tree-actions] [aria-haspopup="menu"]').length,
      }))
    }, WIKI.tree)
    ck('A-own', 'A-own 有自己 ⋯ 的列(「團隊知識庫」)DS 不再多補:每列只有產品自己那一顆',
      own.length === 7 && own.every((r) => r.ds === 0 && r.triggers === 1), JSON.stringify(own))
  }

  // M:四項各自 —— 指標點選單的結果 = 鍵盤按同一鍵的結果,而且真的動了
  for (const it of ITEMS) {
    if (!want(it.id)) continue
    await open(DRAG, it.row)
    const initial = await snapshot(DRAG)
    const opened = await openMenuByPointer(DRAG, it.row)
    let menu = null
    let state = null
    if (opened) {
      state = await itemState(it.action)
      if (state && !state.disabled) {
        await page.locator(`[role="menu"][data-state="open"] [data-tree-move-item="${it.action}"]`).click()
        await waitChange(DRAG, initial)
        await settle()
      }
      menu = await snapshot(DRAG)
    }
    await open(DRAG, it.row)
    await page.locator(`${DRAG.tree} [data-tree-row="${it.row}"]`).focus()
    await page.keyboard.press(it.key)
    await waitChange(DRAG, initial)
    await settle()
    const keyboard = await snapshot(DRAG)
    ck(it.id, `${it.id} 「${it.name}」用指標點選 = 鍵盤 ${it.key} 的結果(樹的結構 + 播報),而且樹真的變了${it.said ? `;播報 =「${it.said}」` : ''}`,
      opened && !!state && !state.disabled && state.text === it.name && !!menu && menu.rows === keyboard.rows && menu.said === keyboard.said && keyboard.rows !== initial.rows && keyboard.said !== '' && (!it.said || keyboard.said === it.said),
      `選單打開=${opened} 項=${JSON.stringify(state)}\n    選單:${menu?.rows} 〔${menu?.said}〕\n    鍵盤:${keyboard.rows} 〔${keyboard.said}〕`)
  }

  // D:停用帶原因,原因 = 鍵盤按同一鍵念的那一句;點停用項樹不動
  if (want('D-reason')) {
    const reasonRows = []
    let reasonOk = true
    for (const b of BLOCKED) {
      await open(DRAG, b.row)
      const initial = await snapshot(DRAG)
      const opened = await openMenuByPointer(DRAG, b.row)
      const state = opened ? await itemState(b.action) : null
      if (state?.disabled) {
        await page.locator(`[role="menu"][data-state="open"] [data-tree-move-item="${b.action}"]`).click({ force: true })
        await settle()
      }
      const afterClick = await snapshot(DRAG)
      await open(DRAG, b.row)
      await page.locator(`${DRAG.tree} [data-tree-row="${b.row}"]`).focus()
      await page.keyboard.press(b.key)
      await waitChange(DRAG, initial)
      const keyboard = await snapshot(DRAG)
      const ok = !!state && state.disabled && state.reason !== '' && state.reason === keyboard.said && afterClick.rows === initial.rows && keyboard.rows === initial.rows
      if (!ok) reasonOk = false
      reasonRows.push(`${b.action}@${b.row}: ${JSON.stringify(state)} 鍵盤念〔${keyboard.said}〕 點了之後樹${afterClick.rows === initial.rows ? '沒動' : '動了'}`)
  }
  // 產品自己的 ⋯ 裡的 TreeItemMoveItems 同一套(選單打開快照:第一頁「上移」「移入」停用、「下移」「移出」可用)
  await open(WIKI_OPEN, 'first-week')
  const opened = await page.locator('[role="menu"][data-state="open"] [data-tree-move-item]').first().waitFor({ state: 'visible', timeout: 2_000 }).then(() => true, () => false)
  const wikiStates = {}
  for (const a of ['up', 'down', 'inside', 'out']) wikiStates[a] = opened ? await itemState(a) : null
  const wikiOk = opened && wikiStates.up?.disabled && wikiStates.up.reason === '已在最上方' && wikiStates.inside?.disabled && wikiStates.inside.reason !== '' &&
    wikiStates.down && !wikiStates.down.disabled && wikiStates.out && !wikiStates.out.disabled
  if (!wikiOk) reasonOk = false
  reasonRows.push(`團隊知識庫「第一週要做的事」:${JSON.stringify(wikiStates)}`)
  ck('D-reason', 'D-reason 做不到的項停用、帶原因(原因 = 鍵盤按同一鍵念的那一句),點了樹不動;產品自己 ⋯ 裡的 TreeItemMoveItems 同一套', reasonOk, '\n    ' + reasonRows.join('\n    '))
  }

  // F:從鍵盤操作選單搬完,焦點回到被移動那一列的 ⋯(tree-view.spec.md「點得到的替代路徑」第一點)——
  // 同層搬(上移:原本那顆還在)與換上層(移出、移入:列重掛、原本那顆不在了)
  if (want('F-focus')) {
    const focusRows = []
    let focusOk = true
    for (const c of [{ row: 'about', action: 'up' }, { row: 'home', action: 'out' }, { row: 'settings', action: 'inside' }]) {
      await open(DRAG, c.row)
      const before = await snapshot(DRAG)
      await page.locator(`${DRAG.tree} [data-tree-row="${c.row}"]`).focus()
      await page.keyboard.press('ArrowRight') // 進這一列的按鈕(⋯)
      const onTrigger = await page.evaluate(() => document.activeElement?.hasAttribute('data-tree-move-menu') ?? false)
      await page.keyboard.press('Enter')
      const item = page.locator(`[role="menu"][data-state="open"] [data-tree-move-item="${c.action}"]`)
      const menuUp = await item.waitFor({ state: 'visible', timeout: 2_000 }).then(() => true, () => false)
      let focusAfter = null
      if (menuUp) {
        // 記下原本那顆 ⋯:搬完後它還在不在文件裡(上移 = 在、移出 = 列重掛後不在 —— 後者焦點靠接力落點,不是 Radix 原樣還)
        await page.evaluate(({ treeSel, row }) => { window.__fOrig = document.querySelector(`${treeSel} [data-tree-row="${row}"] [data-tree-move-menu]`) }, { treeSel: DRAG.tree, row: c.row })
        await item.focus()
        await page.keyboard.press('Enter')
        await waitChange(DRAG, before)
        // 選單關掉(含收合動畫)、焦點落定:等到沒有選單、焦點不在 body,連續 5 格不變
        await page.waitForFunction(() => {
          const a = document.activeElement
          const key = `${!!document.querySelector('[role="menu"]')}|${a?.tagName}|${a?.closest?.('[data-tree-row]')?.dataset.treeRow}|${a?.hasAttribute?.('data-tree-move-menu')}`
          const w = window
          if (w.__fKey !== key) { w.__fKey = key; w.__fSame = 0; return false }
          return ++w.__fSame >= 5 && !document.querySelector('[role="menu"]')
        }, null, { timeout: 3_000, polling: 'raf' }).catch(() => null)
        focusAfter = await page.evaluate(() => {
          const a = document.activeElement
          const row = a?.closest?.('[data-tree-row]')
          return { menuTrigger: !!a?.hasAttribute?.('data-tree-move-menu'), row: row?.dataset.treeRow ?? null, tag: a?.tagName ?? null,
            original: window.__fOrig ? (window.__fOrig === a ? 'same' : window.__fOrig.isConnected ? 'connected-other' : 'removed') : null }
        })
      }
      const ok = onTrigger && menuUp && focusAfter?.menuTrigger === true && focusAfter.row === c.row
      if (!ok) focusOk = false
      focusRows.push(`${c.action}@${c.row}:→ 進 ⋯=${onTrigger} 選單=${menuUp} 搬完焦點=${JSON.stringify(focusAfter)}`)
    }
    ck('F-focus', 'F-focus 鍵盤打開 ⋯ 選搬移項後,焦點回到被移動那一列的 ⋯(上移:原本那顆;移出、移入:列重掛後的那顆)', focusOk, '\n    ' + focusRows.join('\n    '))
  }

  // P:在選單項上按住往下拖,不會拖起打開選單的那一列(選單畫在 body,按下照元件樹冒到列上;tree-view.tsx 拖曳 listener 只認 DOM 上落在列裡的按下)
  if (want('P-drag')) {
    await open(DRAG, 'about')
    const before = await snapshot(DRAG)
    const opened = await openMenuByPointer(DRAG, 'about')
    let said = null
    let after = null
    if (opened) {
      const item = page.locator('[role="menu"][data-state="open"] [data-tree-move-item="down"]')
      const b = await item.boundingBox()
      await page.mouse.move(b.x + 20, b.y + b.height / 2)
      await page.mouse.down()
      for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + 20, b.y + b.height / 2 + i * 8)
      await settle(); await settle()
      said = await page.evaluate((treeSel) => [...document.querySelector(treeSel).parentElement.querySelectorAll('[role="status"], [aria-live]')]
        .map((el) => el.textContent.trim()).filter(Boolean).join(' | '), DRAG.tree)
      await page.mouse.up()
      await page.keyboard.press('Escape')
      await settle()
      after = await snapshot(DRAG)
    }
    ck('P-drag', 'P-drag 在選單項「下移」上按住往下拖 100px:列沒有被拖起(沒有拖曳播報、放開後樹沒變)',
      opened && said === '' && after?.rows === before.rows, `選單打開=${opened} 拖動中播報〔${said}〕 放開後樹${after?.rows === before.rows ? '沒變' : '變了:' + after?.rows}`)
  }

  await page.close().catch(() => null)
  return results
}

let instrumentFailure = null
const runs = {}
try {
  // selftest 不重跑基準:package.json / meta-test 都先跑一次不帶 --selftest 的本閘(現行原始碼必綠)
  if (SELFTEST) for (const name of Object.keys(BREAKS)) runs[name] = await runAll(name)
  else runs.base = await runAll(null)
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  instrumentFailure = error
} finally {
  await Promise.race([server.stop(), new Promise((r) => setTimeout(r, 3_000).unref?.())]).catch(() => null)
}

if (instrumentFailure) {
  console.error(`✗ ${instrumentFailure.message}`)
  console.error(`✗ TreeView 列選單搬移${SELFTEST ? '(selftest)' : ''}:儀器失效 —— 這次沒有量完(exit 2,不是產品裁決,也不算通過)`)
  process.exit(2)
}
const print = (rs) => { for (const r of rs) console.log(`${r.通過 ? '✓' : '✗'} ${r.名}${r.通過 && r.id !== 'F-focus' ? '' : ` | ${r.細節}`}`) }

if (SELFTEST) {
  const problems = []
  for (const [name, spec] of Object.entries(BREAKS)) {
    const rs = runs[name]
    const red = spec.expectRed.filter((id) => rs.find((r) => r.id === id)?.通過 !== false)
    const green = spec.expectGreen.filter((id) => rs.find((r) => r.id === id)?.通過 !== true)
    console.log(`── 壞法 ${name}:該紅 ${spec.expectRed.join(', ')}${red.length ? `(沒紅:${red.join(', ')})` : ' ✓'};該綠 ${spec.expectGreen.join(', ')}${green.length ? `(沒綠:${green.join(', ')})` : ' ✓'}`)
    for (const r of rs.filter((x) => spec.expectRed.includes(x.id))) console.log(`   實得 ${r.id}:${r.細節.split('\n')[0].slice(0, 160)}`)
    if (red.length) problems.push(`${name}:${red.join(', ')} 沒紅`)
    if (green.length) problems.push(`${name}:${green.join(', ')} 沒維持綠(指名不準)`)
  }
  if (problems.length === 0) { console.log(`\n✓ selftest:${Object.keys(BREAKS).length} 種壞法各自紅了該紅的那一條、其他維持綠(基準不在這一趟:由不帶 --selftest 的那一趟判)`); process.exit(0) }
  console.log(`\n✗ selftest:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
print(runs.base)
const 失敗 = runs.base.filter((r) => !r.通過)
if (失敗.length > 0) { console.log(`\n✗ ${失敗.length} 條不符`); process.exit(1) }
console.log(`\n✓ TreeView 列選單搬移:${runs.base.length} 條全綠(四項各與鍵盤同一鍵結果相同、停用帶原因、DS 補 ⋯ 的範圍、搬完焦點、選單項上按住不拖列)`)
process.exit(0)
