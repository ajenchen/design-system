#!/usr/bin/env node
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#關閉不等於卸載 「但捲到哪、展開了哪些、面板內部的狀態全部留著」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#4. AgentMessage 「間距、項目符號、引用線由代理那一側給,產品不自己加。」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#4. AgentMessage 「我方氣泡不套這組(使用者打的字照原樣顯示)」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#Esc 與關閉語意 「**開啟時焦點進面板**(同 Dialog / Sheet;落在輸入盒),並排與浮層、鍵盤與指標同一條」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#Esc 與關閉語意 「**一載入就是浮層也一樣**:主畫面與底下壓著的對話框都不能操作,焦點留在那裡會掉到 body」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#Esc 與關閉語意 「**已開著、因版面變窄由並排變成浮層 → 焦點也進面板**」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#Esc 與關閉語意 「**產品程式打開並排面板、焦點正在頁面的文字欄位裡 → 不搶**」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#動畫總表 「外層把整塊藏起來再切回來(分頁、收合的區塊),面板、遮罩、標誌、訊息都直接在定位,不重播;使用者關掉再打開照樣滑入」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#3. AgentConversation(訊息卷軸區) 「對話區變矮時(輸入框長成多行、面板或視窗變矮)都捲到底」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#3. AgentConversation(訊息卷軸區) 「還在往上捲的時候也不貼底(慢慢捲、按 ↑ 都離得開)」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#3. AgentConversation(訊息卷軸區) 「判準是上次畫出來的訊息一則都沒留下」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#3. AgentConversation(訊息卷軸區) 「只認自己送出;代理的訊息、回覆變長、補載更早的訊息照舊不搶捲」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#7. AgentPromptInput 「這些還是在按「送出」,不算停止;重新按一次才停」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#7. AgentPromptInput 「同一次連點、按住 Enter 都不會把草稿送出去;重新按一次才送」
// @font-independent: Range 只取段落 / 清單 / 引用第一個行框的左緣,比的是字左緣離代理那一則左緣的距離與段距;字靠左排,左緣不隨字寬變,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
// ═══════════════════════════════════════════════════════════════════════════
// AgentPanel 關閉後再打開:狀態必須還在(spec E 條「閱讀位置保存」/ F 條「初始化為關閉」)
// 另守 L 系列(對話停在最新訊息時跟到底、往上捲時不拉回、自己送出與換對話捲到最新,原始碼段)、S 系列(按「送出」不會順手停掉回覆,原始碼段)、H 系列(面板的上一層整塊藏起來再打開、從上一頁回來,原始碼段)、N30(入口鈕殼重掛的第一格,見檔尾)與 P 系列(代理回覆的內文,見下一段)
// ═══════════════════════════════════════════════════════════════════════════
//
// ── P 系列(2026-11-26,第六輪決策卡 E1)── 代理回覆的內文
// SSOT:`components/AgentPanel/agent-panel.spec.md`「4. AgentMessage」的「代理回覆的內文」(user 2026-11-26 選 A)。
// 量展示「回覆內文:段落、清單與引用」裡含 blockquote 的那一則代理回覆,標準 / 寬鬆密度各一次:
//   P1 直接子節點之間的距離 = 規格段距(一般 12 / 大 16),頁面上的 --layout-space-tight 也是這個值
//   P2 ul / ol 有項目符號:li 是 list-item、圓點 / 數字、標記在外,標記那一格截圖真的有非底色的像素;字左緣離代理那一則左緣 20
//   P3 清單項目之間 4
//   P4 第一個子節點頂 = 代理那一則頂、最後一個底 = 代理那一則底(首尾不留外距)
//   P5 我方氣泡不受影響:在氣泡裡暫放兩段 p + 一個 ul,段距 0、沒有項目符號、沒有縮排
//   P6 引用:左線 1px、線色 = --divider、字色 = --fg-secondary、不斜體、線到字 12
//   P7 帶 class 的清單不受影響:在代理那一則暫放一個帶 class 的 ul → 沒有項目符號、沒有縮排、項目之間 0
// `--selftest`(對照組,只跑 P 系列):先量一次不動的頁面必須全綠,再逐一注入舊病,每一種都必須讓指定的那一條紅 ——
//   拿掉這組樣式(回到只管連結的舊版)→ P1 / P2 / P3 / P6;把樣式套到我方氣泡 → P5;第一段加 8px 上外距 → P4;
//   段距改回範例舊值 8 → P1;樣式不分有沒有 class 套到所有清單 → P7。任一種沒紅 = 量具瞎了,exit 1。
//
// SSOT:`components/AgentPanel/agent-panel-fab.spec.md`「放置與互斥」段(2026-09-27 自 agent-panel.spec.md 拆出)。
//
// 2026-09-07 之前 `AgentPanelDock` 是 `if (open) return children` —— 關閉的瞬間整個面板
// 連同它的 state 一起卸載。改成一直渲染、關閉時 `display:none` 之後,又發現第二層問題:
// **祖先被 display:none 時瀏覽器會把捲動位置歸零**,而且 ResizeObserver 會以 0×0 觸發一次,
// 那一刻量到的數字全是 0,拿去更新「使用者剛剛在哪」就會被洗成「貼在底部」。
//
// 兩個測試設計上的坑,都踩過,寫在這裡免得下次再踩:
//
//   1. **不要拿受控的草稿當證據**。`AgentPromptInput` 是完全受控的,值住在消費端的 state,
//      面板卸載也不會掉 —— 它測的是 story 不是面板。第一版拿它當證據,結果注入舊行為
//      測試照樣全綠。
//   2. **不要捲到底**。聊天會自動捲到底,所以「捲到底 → 關 → 開」在有沒有保存的兩種
//      實作下都會得到同一個數字。必須捲到中間,而且捲動範圍要夠大(第一版 max=60 太小)。
//      本檔用「前提斷言」把這兩件事鎖住:範圍不夠或停在最底就當場 FAIL,不會靜靜空轉。
//
// 對抗驗證:把 `AgentPanelDock` 改回 `{open && children}` 後,本檔實測
// 「關前 63 → 開回 180」而失敗;改回來則 63 → 63 通過。
//
// 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
// Storybook 回報渲染完成(含 play)+ render-health + 字型 + 版面連續 10 影格靜止,才開始造狀態。
// 取代原本的「networkidle + 固定睡 800ms」(那只是「已渲染」的代理,M37)。story 開不起來(不存在的 id、
// story 檔 404、錯誤頁、空畫面、頁面例外)= 儀器失效:點名 story、附同源 404、exit 2 —— 不是產品裁決;
// 舊寫法在這種情況下會落到「G2 前提:這個 story 有面板」並 exit 1,把「沒量到」讀成「story 沒有面板」。
//
// Run: `node scripts/gates/browser/agent-panel-reopen-state.mjs`

// G2:關閉面板後再打開,閱讀位置與草稿必須還在
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { EXPECTED_CHANGE_CAP_MS, FOCUS_FRAMES, InstrumentError, WAIT_CAP_MS, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'
import { holdForKey, listenNow, mustBeHeld } from '../../lib/key-in-gap.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { launchBrowserOrSkip, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError, waitForFocusStable } from '../../lib/launch-browser.mjs'
// ── W 系列(原始碼段,2026-12-22;`--source` 只跑這段,不需要 storybook 建置):拖曳調寬時面板邊緣跟著指標,不起寬度過渡 ──
// 修前進場動畫的 duration-* 同時給了 transition-duration,寬度每次改都滑 0.25 秒。`--selftest` 還原那個寫法,兩列都必須紅。
const WIDTH_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { AgentPanel, AgentConversation, AgentMessage, AgentPromptInput } from '@/design-system/components/AgentPanel/agent-panel'
import { AgentFabDock, AgentPanelDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { AgentLogo } from '@/design-system/components/AgentPanel/agent-panel-logo'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
import { CommandDialog, CommandInput, CommandItem, CommandList } from '@/design-system/components/Command/command'

// 給突變用的 class(樣式照這份來源編):duration-[var(--motion-duration-surface)]
function Case() {
  const [width, setWidth] = React.useState(400)
  return <div style={{ position: 'relative', display: 'flex', width: 1180, height: 600 }}><div style={{ flex: 1 }}>工單清單</div><AgentPanel data-t="panel" width={width} onWidthChange={setWidth} onClose={() => {}}><p>面板內容</p></AgentPanel></div>
}
// 開關:入口鈕 ↔ 面板(並排放得下);寬度可以縮到變成浮層
const keepDock = () => [...document.querySelectorAll('[data-t="dock"]')]
function DockCase({ defaultOpen, loaded = false }: { defaultOpen: boolean; loaded?: boolean }) { // loaded:一載入就是浮層、底下壓著一個並存的對話框
  const [draft, setDraft] = React.useState('')
  const [narrow, setNarrow] = React.useState(loaded)
  const [hidden, setHidden] = React.useState(false)
  const [open, setOpen] = React.useState(defaultOpen)
  const [palette, setPalette] = React.useState(false) // 指令面板
  const [gone, setGone] = React.useState(false)
  const [asking, setAsking] = React.useState(false) // 頁面上的篩選浮層
  const [sorting, setSorting] = React.useState(false), [confirming, setConfirming] = React.useState(false) // 有觸發鈕的排序浮層、從裡面開的確認框
  const [task, setTask] = React.useState(false) // 工單詳情:跟面板並存的對話框
  const own = (e: Event) => { e.preventDefault(); document.querySelector<HTMLElement>('[data-t="field"]')?.focus() } // 產品自己還焦點
  Object.assign(window as any, { __openAgent: () => setOpen(true), __narrow: setNarrow, __dropField: () => setGone(true), __ask: () => setAsking(true), __task: setTask }) // 產品程式自己打開;版面自己變窄變寬(沒有人按)
  return <div data-t="host" style={{ position: 'relative', display: 'flex', width: narrow ? 420 : 1180, height: 600 }}>
    <div style={{ flex: 1 }}><button type="button" data-t="outside" onClick={() => setNarrow((v) => !v)}>切換寬度</button><button type="button" data-t="area" onClick={() => setHidden((v) => !v)}>藏起右側</button><button type="button" data-t="ask" onMouseDown={(e) => { if ((window as any).__keepField) e.preventDefault() }} onClick={() => setOpen(true)}>{open ? <b key="on">代理開著</b> : <i key="off">問代理</i>}</button>{!gone && <input data-t="field" aria-label="搜尋工單" onKeyDown={(e) => { if (e.ctrlKey && e.key === 'j') { e.preventDefault(); setOpen(true) } if (e.ctrlKey && e.key === 'k') { e.preventDefault(); setPalette(true) } }} />}</div>
    <Popover open={asking} onOpenChange={setAsking}><PopoverAnchor><span>篩選</span></PopoverAnchor><PopoverContent aria-label="篩選"><button type="button" data-t="filter">只看我的</button></PopoverContent></Popover>
    <Popover open={sorting} onOpenChange={setSorting}><PopoverTrigger asChild><button type="button" data-t="sort">排序</button></PopoverTrigger><PopoverContent aria-label="排序"><button type="button" data-t="reset" onClick={() => setConfirming(true)}>清除排序</button></PopoverContent></Popover>
    <Dialog open={confirming} onOpenChange={setConfirming}><DialogContent height="hug" aria-describedby={undefined} onCloseAutoFocus={own}><DialogHeader><DialogTitle>清除排序?</DialogTitle></DialogHeader><DialogBody><button type="button" data-t="confirm">清除</button></DialogBody></DialogContent></Dialog>
    <CommandDialog open={palette} onOpenChange={setPalette} title="指令"><CommandInput placeholder="搜尋指令" /><CommandList><CommandItem onSelect={() => { setPalette(false); if (!(window as any).__openAfter) setOpen(true) }}>問智慧代理</CommandItem></CommandList></CommandDialog>
    {loaded && <Dialog defaultOpen persistentElements={keepDock}><DialogContent data-t="issue" height="hug" aria-describedby={undefined}><DialogHeader><DialogTitle>工單 1042</DialogTitle></DialogHeader><DialogBody><button type="button">指派</button></DialogBody></DialogContent></Dialog>}
    <Dialog open={task} onOpenChange={setTask} persistentElements={() => [...document.querySelectorAll('[data-t="dock"]')]}><DialogContent height="hug" aria-describedby={undefined}><DialogHeader><DialogTitle>工單詳情</DialogTitle></DialogHeader><DialogBody><button type="button" data-t="task">指派</button></DialogBody></DialogContent></Dialog>
    <div data-t="dock" style={{ display: hidden ? 'none' : 'contents' }}><AgentPanelDock open={open} onOpenChange={(next) => { ((window as any).__told ??= []).push(next); setOpen(next) }}>{({ close }) => <AgentPanel data-t="panel" hostMinWidth={500} onClose={close}><button type="button" data-t="close" onClick={close}>關閉</button><AgentLogo state="attract" /><AgentPromptInput value={draft} onValueChange={setDraft} onSubmit={() => {}} onRemoveAttachment={() => {}} onAddAttachment={() => {}} /></AgentPanel>}</AgentPanelDock></div>
  </div>
}
// 對話停在最新訊息(L 系列)
function LogCase({ hidden = false }: { hidden?: boolean }) { // hidden:放面板的那一格一開始就藏著
  const [draft, setDraft] = React.useState(''), [count, setCount] = React.useState(30), [first, setFirst] = React.useState(0), [busy, setBusy] = React.useState(false)
  ;(window as any).__draft = setDraft; (window as any).__count = setCount; (window as any).__first = setFirst // __first:第一則的 id;換一個大的 = 換到另一段對話
  return <div data-t="outer" style={{ height: 600 }}><div data-t="host" style={{ width: 400, height: 600, display: hidden ? 'none' : undefined }}><AgentPanel onClose={() => {}}>
    <AgentConversation>{Array.from({ length: count }, (_, i) => <AgentMessage key={first + i} role={i % 2 ? 'agent' : 'user'}>{'第 ' + (first + i + 1) + ' 則'}{i === 29 && <div data-t="grow" />}</AgentMessage>)}</AgentConversation>
    <AgentPromptInput value={draft} onValueChange={setDraft} busy={busy} onSubmit={() => { ;(window as any).__sends = ((window as any).__sends ?? 0) + 1; setDraft(''); setBusy(true) }} onStop={() => { (window as any).__stops = ((window as any).__stops ?? 0) + 1; setBusy(false) }} /></AgentPanel></div></div>
}
const w = window as any
const root = createRoot(document.getElementById('root')!)
// 先清空、等兩格再掛下一列:上一列還在收起的對話框,卸載時會把焦點交給畫面上的下一站;直接換上新的一列,那一站就落在新的一列裡
w.__show = async (id: string) => { root.render(null); await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); w.__n = (w.__n ?? 0) + 1; root.render(<TooltipProvider key={w.__n}><div data-case={id}>{id.startsWith('log') ? <LogCase hidden={id === 'log-hidden'} /> : id === 'shell' ? <div data-t="outer" style={{ height: 480 }}><div data-t="host" style={{ position: 'relative', display: 'none', width: 700, height: 480 }}><AgentFabDock /></div></div> : id.startsWith('dock') ? <DockCase defaultOpen={id === 'dock-open' || id === 'dock-loaded'} loaded={id === 'dock-loaded'} /> : <Case />}</div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`
const dragWidth = async ({ page }) => {
  const edge = () => page.evaluate(() => document.querySelector('[data-t="panel"]').getBoundingClientRect().left)
  const handle = await page.locator('[data-t="panel"] [role="separator"]').boundingBox()
  await page.evaluate(() => { window.__widthRuns = 0; document.querySelector('[data-t="panel"]').addEventListener('transitionrun', (e) => { if (e.propertyName === 'width') window.__widthRuns++ }) })
  const from = await edge(), x = handle.x + handle.width / 2, y = handle.y + handle.height / 2
  await page.mouse.move(x, y); await page.mouse.down()
  await page.mouse.move(x - 4, y); const lags = []
  for (const dx of [-30, -60, -90]) {
    await page.mouse.move(x + dx, y)
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    lags.push(Math.round((await edge() - from - dx) * 10) / 10)
  }
  await page.mouse.up()
  // 過渡有沒有起動比「兩格後落後多少」可靠:機器很忙時兩格可能就夠它滑完
  const runs = await page.evaluate(() => window.__widthRuns)
  return [runs === 0 && lags.every((l) => Math.abs(l) <= 1), `每拖 30px、兩格後邊緣離指標 ${lags.join(' / ')}px;寬度過渡起動 ${runs} 次`]
}
// ── F 系列(原始碼段):並排面板打開後焦點在輸入框(agent-panel.spec.md「Esc 與關閉語意」焦點段)──
const panelState = (page) => page.evaluate(() => {
  const a = document.activeElement, panel = document.querySelector('[data-t="panel"]')
  return { mode: panel?.getAttribute('data-agent-panel-mode') ?? null, shown: (panel?.clientWidth ?? 0) > 0, at: a === document.body || !a ? 'body' : panel?.contains(a) ? a.tagName.toLowerCase() : a.getAttribute('data-t') ?? a.tagName.toLowerCase() }
})
const DOCK_FAB = 'button[aria-label="開啟智慧代理"]'
const openDock = (how) => async ({ page }) => {
  await page.waitForSelector(DOCK_FAB)
  if (how === 'keyboard') { await page.focus(DOCK_FAB); await page.keyboard.press('Enter') } else await page.click(DOCK_FAB)
  await page.waitForFunction(() => (document.querySelector('[data-t="panel"]')?.clientWidth ?? 0) > 0 && document.querySelector('[data-t="panel"]').hasAttribute('data-agent-panel-mode'))
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  const s = await panelState(page)
  return [s.mode === 'side-by-side' && s.at === 'textarea', JSON.stringify(s)]
}
// 在頁面的欄位裡打字時打開:program = 產品程式打開、shortcut = 使用者從欄位裡按快捷鍵、palette = 從欄位裡叫出指令面板,Enter 選「問智慧代理」(-after = 面板收掉、焦點回到欄位之後才打開)、entry = 打完字去按入口鈕、swap = 去按頁面上不收焦點的「問代理」(觸控與 Safari 的按鈕本來就不收),按到的字在打開時換掉
const openWhileTyping = (how, narrow) => async ({ page }) => {
  await page.waitForSelector(DOCK_FAB)
  if (narrow) { await page.click('[data-t="outside"]'); await page.waitForFunction(() => document.querySelector('[data-t="host"]').clientWidth === 420) }
  await page.click('[data-t="field"]'); await page.keyboard.type('ab')
  if (how === 'program') await page.evaluate(() => window.__openAgent()); else if (how === 'shortcut') await page.keyboard.press('Control+j'); else if (how.startsWith('palette')) {
    await page.evaluate((after) => { window.__openAfter = after }, how === 'palette-after')
    await page.keyboard.press('Control+k'); await page.waitForSelector('[role="option"][aria-selected="true"]'); await page.keyboard.press('Enter')
    if (how === 'palette-after') { await page.waitForFunction(() => document.activeElement === document.querySelector('[data-t="field"]')); await page.evaluate(() => window.__openAgent()) }
  } else if (how === 'swap') { await page.evaluate(() => { window.__keepField = true }); await page.click('[data-t="ask"] i') } else await page.click(DOCK_FAB)
  await page.waitForFunction(() => (document.querySelector('[data-t="panel"]')?.clientWidth ?? 0) > 0 && document.querySelector('[data-t="panel"]').hasAttribute('data-agent-panel-mode'))
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  await page.keyboard.type('cd')
  const s = { ...await panelState(page), field: await page.inputValue('[data-t="field"]') }
  const stays = how === 'program' && !narrow
  return [s.mode === (narrow ? 'overlay' : 'side-by-side') && s.at === (stays ? 'field' : 'textarea') && s.field === (stays ? 'abcd' : 'ab'), JSON.stringify(s)]
}
const twoFrames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))))
/** 關掉一層、點完或按完之後要讀焦點:等焦點離開頁面本身(換手途中會短暫停在那裡)、再連續幾格不動才讀。固定等三格在很忙的機器上會讀到換手途中;一直沒有落點就等滿上限,照樣讀到頁面本身、判紅 */
const landed = async (page) => {
  await page.waitForFunction(() => document.activeElement !== document.body, null, { timeout: EXPECTED_CHANGE_CAP_MS }).catch(() => {})
  const r = await waitForFocusStable(page, { frames: FOCUS_FRAMES, capMs: WAIT_CAP_MS })
  if (!r.ok) throw new InstrumentError(`焦點 ${WAIT_CAP_MS}ms 內一直在跳`)
}
const atMode = async (page, mode) => { await page.waitForFunction((m) => document.querySelector('[data-t="panel"]')?.getAttribute('data-agent-panel-mode') === m, mode); await twoFrames(page) }
const setNarrow = async (page, narrow) => { await page.evaluate((v) => window.__narrow(v), narrow); await atMode(page, narrow ? 'overlay' : 'side-by-side') }
/** 面板並排、焦點在頁面欄位 → 版面變窄成浮層(這時焦點要在輸入框)→ 再做 after */
const coveredRow = (id, what, after) => ({ id, group: 'dock', show: 'dock-open', what, run: async ({ page }) => {
  await atMode(page, 'side-by-side'); await page.click('[data-t="field"]'); await setNarrow(page, true)
  const covered = await panelState(page), ok = await after(page)
  return [covered.at === 'textarea' && ok, JSON.stringify({ covered, then: await panelState(page) })]
} })
// 浮層剛打開、焦點還沒進面板就按 Esc(BL-1396)。真的按鍵;入口鈕一卸下頁面就通知外面按、忙到 Esc 排進來(`lib/key-in-gap.mjs`),再核對 Esc 到的那一刻焦點真的還沒進面板
const escJustOpened = (withTask) => async ({ page }) => {
  await page.waitForSelector(DOCK_FAB)
  await page.evaluate(() => window.__narrow(true)); await page.waitForFunction(() => document.querySelector('[data-t="host"]').clientWidth === 420)
  if (withTask) { await page.evaluate(() => window.__task(true)); await page.waitForSelector('[data-t="task"]'); await twoFrames(page) }
  await page.focus(DOCK_FAB)
  const fabGone = await listenNow(page)
  await page.evaluate(`window.__holdForKey = ${holdForKey}`)
  await page.evaluate(({ fab, capMs }) => {
    window.__sawPanel = false; window.__held = false; window.__focusAtEsc = null
    window.addEventListener('keydown', function seen(e) { if (e.key !== 'Escape') return; window.removeEventListener('keydown', seen, true); window.__focusAtEsc = document.activeElement === document.body ? 'body' : document.activeElement.tagName }, true)
    const gone = new MutationObserver(() => { if (document.querySelector(fab)) return; gone.disconnect(); window.__sawPanel = (document.querySelector('[data-t="panel"]')?.clientWidth ?? 0) > 0; window.__holdForKey(capMs) })
    gone.observe(document.body, { childList: true, subtree: true })
  }, { fab: DOCK_FAB, capMs: WAIT_CAP_MS })
  // 只按下、還不放開:放開也是一筆輸入,會讓頁面誤以為 Esc 到了
  const opening = page.keyboard.down('Enter')
  await fabGone()
  await page.keyboard.press('Escape'); await opening; await page.keyboard.up('Enter')
  await mustBeHeld(page, '面板打開時')
  const at = await page.evaluate(() => window.__focusAtEsc)
  if (at !== 'body') throw new InstrumentError(`Esc 到的時候焦點已經在 ${at},不是還沒進面板的那一段`)
  await page.waitForFunction(() => (document.querySelector('[data-t="panel"]')?.clientWidth ?? 0) === 0, null, { timeout: 3000 }).catch(() => {})
  await twoFrames(page)
  const s = { ...await panelState(page), opened: await page.evaluate(() => window.__sawPanel), task: await page.evaluate(() => !!document.querySelector('[data-t="task"]')) }
  return [s.opened && !s.shown && s.task === withTask, JSON.stringify(s)]
}
const FOCUS_ROWS = [
  { id: 'esc-just-opened', group: 'esc', show: 'dock-esc', what: 'E 浮層剛打開就按 Esc → 面板關', run: escJustOpened(false) },
  { id: 'esc-over-dialog', group: 'esc', show: 'dock-esc', what: 'E 底下有並存的對話框,浮層剛打開就按 Esc → 面板關、對話框留著', run: escJustOpened(true) },
  { id: 'dock-typing-program', group: 'dock', show: 'dock-typing-program', what: 'F 並排:正在頁面欄位打字、產品程式打開 → 不搶,接著打的字留在原欄位', run: openWhileTyping('program') },
  { id: 'dock-typing-shortcut', group: 'dock', show: 'dock-typing-shortcut', what: 'F 並排:從欄位裡按快捷鍵打開 → 焦點在輸入框', run: openWhileTyping('shortcut') },
  { id: 'dock-typing-palette', group: 'dock', show: 'dock-typing-palette', motion: 'no-preference', what: 'F 並排:從欄位裡叫出指令面板、Enter 選打開 → 焦點在輸入框', run: openWhileTyping('palette') },
  { id: 'dock-typing-palette-after', group: 'dock', show: 'dock-typing-palette-after', motion: 'no-preference', what: 'F 並排:同上,指令面板收掉、焦點回到欄位後才打開 → 焦點在輸入框', run: openWhileTyping('palette-after') },
  { id: 'dock-typing-entry', group: 'dock', show: 'dock-typing-entry', what: 'F 並排:打完字按入口鈕 → 焦點在輸入框', run: openWhileTyping('entry') },
  { id: 'dock-typing-swap', group: 'dock', show: 'dock-typing-swap', what: 'F 並排:打完字按頁面上不收焦點的按鈕,按到的字在打開時換掉 → 焦點在輸入框', run: openWhileTyping('swap') },
  { id: 'dock-typing-overlay', group: 'dock', show: 'dock-typing-overlay', what: 'F 浮層:正在頁面欄位打字、產品程式打開 → 照搬(底下的欄位不能用)', run: openWhileTyping('program', true) },
  { id: 'dock-key', group: 'dock', show: 'dock-key', what: 'F 並排:鍵盤打開 → 焦點在輸入框', run: openDock('keyboard') },
  { id: 'dock-mouse', group: 'dock', show: 'dock-mouse', what: 'F 並排:滑鼠打開 → 焦點在輸入框', run: openDock('mouse') },
  { id: 'dock-loaded-open', group: 'dock', show: 'dock-open', what: 'F 並排:載入時就開著 → 不搶焦點', run: async ({ page }) => {
    await atMode(page, 'side-by-side'); const s = await panelState(page)
    return [s.at === 'body', JSON.stringify(s)]
  } },
  coveredRow('dock-covered', 'F 並排變浮層:焦點原本在頁面欄位 → 進輸入框;變回並排不動', async (page) => {
    await setNarrow(page, false); return (await panelState(page)).at === 'textarea'
  }),
  coveredRow('dock-covered-escape', 'F 並排變浮層之後按 Esc 關掉 → 焦點回原本那個欄位', async (page) => {
    await page.keyboard.press('Escape'); await landed(page); return (await panelState(page)).at === 'field'
  }),
  coveredRow('dock-covered-scrim', 'F 並排變浮層之後點遮罩關掉 → 同上', async (page) => {
    const box = await page.locator('[data-t="host"]').boundingBox(); await page.mouse.click(box.x + 8, box.y + 300); await landed(page); return (await panelState(page)).at === 'field'
  }),
  coveredRow('dock-covered-gone', 'F 並排變浮層之後,原本那個欄位不見了 → 按 Esc 關掉,焦點回入口鈕', async (page) => {
    await page.evaluate(() => window.__dropField()); await page.waitForSelector('[data-t="field"]', { state: 'detached' }) // 等畫面真的拿掉它才按:先按到的話,焦點會還給它、它再跟著不見
    await page.keyboard.press('Escape'); await landed(page); return page.evaluate((fab) => document.activeElement?.matches(fab), DOCK_FAB)
  }),
  coveredRow('dock-covered-widened', 'F 並排變浮層又變回並排,再用鍵盤按 × 的那條路關掉 → 焦點回入口鈕', async (page) => {
    await setNarrow(page, false); await page.locator('[data-t="close"]').focus(); await page.keyboard.press('Enter'); await landed(page); return page.evaluate((fab) => document.activeElement?.matches(fab), DOCK_FAB)
  }),
  { id: 'dock-covered-above', group: 'dock', show: 'dock-open', what: 'F 並排變浮層時,頁面上開著一層疊在面板上面的浮層、焦點在裡面 → 留在那裡、那一層不收;它關掉後進輸入框', run: async ({ page }) => {
    await atMode(page, 'side-by-side'); await page.click('[data-t="field"]'); await page.evaluate(() => window.__ask()); await page.focus('[data-t="filter"]')
    await setNarrow(page, true)
    const during = (await panelState(page)).at
    // 那一層關掉後,開它的那一顆已經被蓋住 → 進輸入框;再關掉面板 → 還給頁面上那一顆
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('[data-t="filter"]')); await landed(page)
    const closed = (await panelState(page)).at
    await page.keyboard.press('Escape'); await landed(page); const back = (await panelState(page)).at
    return [during === 'filter' && closed === 'textarea' && back === 'field', JSON.stringify({ during, closed, back })]
  } },
  // 收起的那一刻就要接到:還沒從畫面拿掉就打的字要進輸入框(拿掉才接的話,這段時間焦點在頁面本身,打的字不見)。減少動態時多留看不見的一格,也走這條(BL-1473)。
  // 產品把動畫關掉:當下就卸載,Radix 卸載後的下一輪才還焦點 → 只看落點
  ...[['still', 'reduce', '產品把動畫關掉):按 Esc 收起 → 進輸入框'], ['reduce', 'reduce', '減少動態):按 Esc 收起 → 進輸入框'], ['motion', 'no-preference', '有收起動畫):按 Esc 收起、馬上打字 → 字進輸入框']].map(([id, motion, name]) => ({ id: `dock-covered-above-${id}`, group: 'above', show: 'dock-open', motion, what: `F 同上,那一層有觸發鈕(${name}`, run: async ({ page }) => {
    await atMode(page, 'side-by-side'); await page.focus('[data-t="sort"]'); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.activeElement?.matches('[data-t="reset"]'))
    await setNarrow(page, true)
    if ((await panelState(page)).at !== 'reset') return [false, `變窄時焦點沒有留在上面那一層:${JSON.stringify(await panelState(page))}`]
    const off = id === 'still' && await page.addStyleTag({ content: '* { animation: none !important }' })
    await page.keyboard.press('Escape'); if (id === 'motion') await page.keyboard.type('hi'); await page.waitForFunction(() => !document.querySelector('[data-t="reset"]')); await landed(page)
    if (off) await off.evaluate((el) => el.remove())
    const s = { ...await panelState(page), typed: await page.inputValue('[data-t="panel"] textarea') }
    return [s.at === 'textarea' && s.typed === (id === 'motion' ? 'hi' : ''), JSON.stringify(s)]
  } })),
  { id: 'dock-covered-above-next', group: 'above', show: 'dock-open', what: 'F 同上,蓋住之後才從那一層開出確認框(產品自己還焦點,還的那一顆也被蓋住)→ 確認框關掉後進輸入框', run: async ({ page }) => {
    await atMode(page, 'side-by-side'); await page.focus('[data-t="sort"]'); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.activeElement?.matches('[data-t="reset"]'))
    await setNarrow(page, true)
    if ((await panelState(page)).at !== 'reset') return [false, `變窄時焦點沒有留在上面那一層:${JSON.stringify(await panelState(page))}`]
    await page.keyboard.press('Enter'); await page.waitForSelector('[data-t="confirm"]'); await twoFrames(page)
    const during = (await panelState(page)).at
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('[data-t="confirm"]')); await landed(page)
    const closed = (await panelState(page)).at
    return [closed === 'textarea', JSON.stringify({ during, closed })]
  } },
  { id: 'shown-inert', group: 'shown', show: 'dock-open', what: 'F 浮層整塊藏起來再切回來 → 真正畫出來的每一格,背後有遮罩就已經不能操作', run: async ({ page }) => {
    await atMode(page, 'side-by-side'); await setNarrow(page, true)
    // 每一格畫完才讀(requestAnimationFrame 排的訊息在這一格畫完之後才到)
    const seen = await page.evaluate(async () => {
      const host = document.querySelector('[data-t="host"]'), off = () => document.querySelector('[data-t="field"]').closest('[inert]')
      const read = () => (document.querySelector('[data-agent-panel-scrim]')?.getClientRects().length ? '遮罩' : '沒遮罩') + (off() ? '、不能操作' : '、能操作')
      const painted = () => new Promise((done) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = done; c.port2.postMessage(0) }))
      const before = read(); host.style.display = 'none'
      // 藏著時會放開背後;放開了才切回來,不然量的是沒放開過。在兩格之間切:在同一格裡切的話,切回來的第一格已經畫完,看不到
      for (let i = 0; off() && i < 120; i++) await painted()
      if (off()) return { before, shown: ['藏起來沒有放開背後,量不到'] }
      host.style.display = 'flex'
      const out = []
      for (let i = 0; i < 12; i++) { await painted(); const now = read(); if (out.at(-1) !== now) out.push(now) }
      return { before, shown: out }
    })
    return [seen.before === '遮罩、不能操作' && seen.shown.join() === '遮罩、不能操作', JSON.stringify(seen)]
  } },
  { id: 'shown-enter-once', group: 'shown', show: 'dock-open', motion: 'no-preference', what: 'F 浮層整塊藏起來再切回來 → 面板、遮罩、面板裡的東西都不重播進場;之後關掉再打開(含藏著時關掉的)→ 照樣滑進來', run: async ({ page }) => {
    const own = await page.addStyleTag({ path: join(process.cwd(), 'packages/design-system/src/components/AgentPanel/agent-panel.css') }) // 標誌的進場寫在元件自己的樣式檔,量具沒有帶
    await atMode(page, 'side-by-side'); await setNarrow(page, true)
    await page.waitForFunction(() => document.getAnimations().every((a) => !/-enter$/.test(a.animationName ?? '') || a.playState === 'finished')) // 第一次進場播完了:量的是之後有沒有再播
    const seen = await page.evaluate(async () => {
      const host = document.querySelector('[data-t="host"]'), frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)) }
      const during = async (act) => {
        const played = new Set(), on = ({ target, animationName }) => { if (/^(overlay|agent-logo)-enter$/.test(animationName)) played.add(target.matches('[data-t="panel"]') ? '面板' : target.closest('[data-agent-panel-scrim]') ? '遮罩' : target.closest('svg') ? '標誌' : '裡面') }
        document.addEventListener('animationstart', on, true); act(); await frames(10); document.removeEventListener('animationstart', on, true); return [...played].sort().join()
      }
      host.style.display = 'none'; await frames(6)
      const shown = await during(() => { host.style.display = 'flex' })
      const close = () => document.querySelector('[data-t="close"]').click()
      close(); await frames(6)
      const reopened = await during(() => window.__openAgent()); await new Promise((done) => setTimeout(done, 400)) // 固定等待:同上,等進場播完
      host.style.display = 'none'; await frames(6); close(); await frames(6); host.style.display = 'flex'; await frames(6)
      return { shown, reopened, closedHidden: await during(() => window.__openAgent()) }
    })
    await own.evaluate((el) => el.remove())
    return [seen.shown === '' && seen.reopened === '標誌,裡面,遮罩,面板' && seen.closedHidden === '標誌,裡面,遮罩,面板', JSON.stringify(seen)]
  } },
  { id: 'shown-loaded', group: 'shown', show: 'dock-loaded', what: 'F 一載入就是浮層、底下壓著開著的對話框 → 焦點在輸入框,不掉到頁面', run: async ({ page }) => {
    await atMode(page, 'overlay'); await page.locator('[data-t="issue"]').waitFor()
    await page.evaluate(async () => { for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done)) })
    const s = await panelState(page), covered = await page.evaluate(() => !!document.querySelector('[data-t="issue"]').closest('[inert]'))
    return [covered && s.at === 'textarea', JSON.stringify({ covered, ...s })]
  } },
  { id: 'dock-revealed-later', group: 'dock', show: 'dock-hidden', what: 'F 並排:藏著的時候打開 → 之後露出來不搶焦點', run: async ({ page }) => {
    const frames = () => page.evaluate(() => new Promise((done) => { let n = 6; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() }))
    const press = (t) => page.evaluate((name) => { const b = document.querySelector(`[data-t="${name}"]`); b.focus(); b.click() }, t)
    await press('area'); await frames(); await press('ask'); await frames(); await press('area')
    await page.waitForFunction(() => document.querySelector('[data-t="panel"]')?.getAttribute('data-agent-panel-mode') === 'side-by-side' && document.querySelector('[data-t="panel"]').clientWidth > 0)
    await frames()
    const s = await panelState(page)
    return [s.at === 'area', JSON.stringify(s)]
  } },
]
// ── L 系列(原始碼段):對話區變矮時最新的訊息還看得到(agent-panel.spec.md「自動捲到最新」;BL-1349)──
const logShrinks = (readUp) => async ({ page }) => {
  const at = (step) => page.evaluate(async ({ step, up }) => {
    const v = document.querySelector('[role="log"]').closest('[data-radix-scroll-area-viewport]'), frames = async () => { for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done)) }
    await frames()
    if (step === 'open' && up) { v.scrollTop -= up; await frames() }
    if (step === 'draft') window.__draft('一\n二\n三\n四\n五\n六')
    if (step === 'panel') document.querySelector('[data-t="host"]').style.height = '450px'
    await frames()
    return { top: Math.round(v.scrollTop), below: Math.round(v.scrollHeight - v.scrollTop - v.clientHeight), high: v.clientHeight }
  }, { step, up: readUp })
  const open = await at('open'), draft = await at('draft'), panel = await at('panel')
  if (!(open.high > draft.high && draft.high > panel.high) || open.top < 100) throw new Error(`情境沒造出來:${JSON.stringify({ open, draft, panel })}`)
  return [readUp ? draft.top === open.top && panel.top === open.top : [open, draft, panel].every((m) => m.below <= 1), JSON.stringify({ open, draft, panel })]
}
// 變化趕在「我們自己貼底那一下」的捲動事件之前(下一格才到):拖視窗、串流一次長出好幾行時每一格都是這樣。使用者往上捲用同一格改 scrollTop 造,事件跟滾輪、↑、觸控的一樣
const logLive = (act) => async ({ page }) => {
  const seen = await page.evaluate(async (act) => {
    const v = document.querySelector('[role="log"]').closest('[data-radix-scroll-area-viewport]'), host = document.querySelector('[data-t="host"]'), block = document.querySelector('[data-t="grow"]')
    const tick = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done))), below = () => Math.round(v.scrollHeight - v.scrollTop - v.clientHeight), out = {}
    let tall = 0; const grow = (px) => { block.style.height = `${tall += px}px` }, still = async () => { for (let i = 0; i < 6; i++) await tick() }
    await still(); out.open = below()
    if (act === 'follow') {
      for (let high = 550; high >= 350; high -= 50) { host.style.height = `${high}px`; await tick() }
      await still(); out.shorter = below()
      for (let i = 0; i < 8; i++) { grow(80); await tick() }
      await still(); out.longer = below(); grow(60); await still(); out.next = below()
      return { ok: Object.values(out).every((px) => px <= 1), out }
    }
    // 看得見的高變多時位置被瀏覽器夾小,內容一長它又自己把位置補回去:都不是使用者捲的
    if (act === 'send') { // 送出:輸入框縮回一行,同一次更新加進我方訊息,下一格來一段回覆
      window.__draft('一\n二\n三\n四\n五\n六'); await still(); out.draft = below(); const high = v.clientHeight
      window.__draft(''); window.__count(31); await tick(); window.__count(32); grow(120); await still(); out.sent = below(); grow(60); await still(); out.next = below()
      return { ok: v.clientHeight > high && Object.values(out).every((px) => px <= 1), out }
    }
    if (act === 'taller') {
      host.style.height = '400px'; await still(); out.short = below()
      host.style.height = '600px'; await tick(); grow(300); await still(); out.tall = below()
      host.style.height = '400px'; await still(); host.style.height = '600px'; below() // 當場量版面:位置馬上被夾小,捲動事件比尺寸回報早到
      await new Promise((done) => setTimeout(done, 100)); grow(100); await new Promise((done) => setTimeout(done, 200)); out.read = below(); grow(60); await still(); out.next = below() // 固定等待:100 毫秒落在「正在往上捲」的 150 毫秒內、200 毫秒落在外,兩邊都要照樣貼底
      return { ok: Object.values(out).every((px) => px <= 1), out }
    }
    if (act === 'no-anchor') { // 沒有捲動錨定的瀏覽器(Safari):變高、當場量過版面,同一格又長一段,之後每格照長
      v.style.overflowAnchor = 'none'; host.style.height = '480px'; await still(); out.short = below()
      host.style.height = '600px'; below(); grow(30); for (let i = 0; i < 12; i++) { await tick(); grow(30) }
      await still(); out.tall = below(); grow(60); await still(); out.next = below()
      return { ok: Object.values(out).every((px) => px <= 1), out }
    }
    if (act === 'up-shrink') { // 往上滾 120 的同一格,最後一則收起 60
      grow(300); await still(); out.long = below()
      const top = v.scrollTop - 120
      v.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true })); v.scrollTop = top; grow(-60); await still(); out.stay = Math.round(v.scrollTop - top)
      grow(60); await still(); out.next = Math.round(v.scrollTop - top)
      return { ok: Object.values(out).every((px) => Math.abs(px) <= 1), out }
    }
    const from = v.scrollTop
    for (let i = 0; i < 8; i++) { v.scrollTop -= 18; grow(6); await tick() }
    grow(60); await still(); out.up = Math.round(from - v.scrollTop) // 往上捲了 144,留在那裡
    v.scrollTop = v.scrollHeight; await still(); grow(60); await still(); out.back = below() // 捲回最底又開始跟
    v.scrollTop -= 12; await new Promise((done) => setTimeout(done, 400)); out.nudge = below(); grow(20); await still(); out.after = below() // 固定等待:過了「正在往上捲」的 150 毫秒才算停手;離底沒超過 40,停手後照樣跟
    return { ok: Math.abs(out.up - 144) <= 1 && out.back <= 1 && out.nudge === 12 && out.after <= 1, out }
  }, act)
  return [seen.ok, JSON.stringify(seen.out)]
}
// 在讀舊訊息時清單變了。other:換到另一段一樣長的對話;trimmed:最後兩則不見;own:自己送出、代理接著回;reply:只有代理的訊息進來;older:上面補載 10 則
const logChanged = (how) => async ({ page }) => {
  const seen = await page.evaluate(async (how) => {
    const v = document.querySelector('[role="log"]').closest('[data-radix-scroll-area-viewport]'), still = async () => { for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done)) }
    const at = () => ({ top: Math.round(v.scrollTop), below: Math.round(v.scrollHeight - v.scrollTop - v.clientHeight) })
    if (how === 'reply') window.__count(31); await still(); v.scrollTop -= 900; await still(); const read = at()
    if (how === 'other') window.__first(1000); else if (how === 'older') { window.__first(-10); window.__count(40) } else window.__count({ trimmed: 28, own: 31, reply: 32 }[how])
    await still(); const now = at(); if (how === 'other' || how === 'own') { window.__count(32); await still() }
    return { read, now, next: at() }
  }, how)
  if (seen.read.below < 800) throw new Error(`情境沒造出來:${JSON.stringify(seen)}`)
  return [how === 'other' || how === 'own' ? seen.now.below <= 1 && seen.next.below <= 1 : how === 'older' ? Math.abs(seen.now.below - seen.read.below) <= 1 : seen.now.top === seen.read.top, JSON.stringify(seen)]
}
const LOG_ROWS = [
  { id: 'log-latest', group: 'log', show: 'log-latest', what: 'L 停在最新訊息:輸入框長成六行、面板再變矮 → 還是停在最底', run: logShrinks(0) },
  { id: 'log-reading', group: 'log', show: 'log-reading', what: 'L 往上捲在讀舊訊息:同上 → 停在原處不動', run: logShrinks(200) },
  { id: 'log-fast', group: 'log', show: 'log-fast', what: 'L 停在最新訊息:面板一格矮 50、最後一則一格長 80 → 都停在最底,之後再長照樣跟', run: logLive('follow') },
  { id: 'log-slow-up', group: 'log', show: 'log-slow-up', what: 'L 回覆一直長時每格往上捲 18 → 留在捲到的地方不被拉回;捲回最底、離底沒超過 40 都照樣跟', run: logLive('up') },
  { id: 'log-send', group: 'log', show: 'log-send', what: 'L 停在最新訊息,送出六行的字:輸入框縮回、我方訊息與回覆緊接著來 → 停在最底,之後再長照樣跟', run: logLive('send') },
  { id: 'log-taller', group: 'log', show: 'log-taller', what: 'L 停在最新訊息,面板變高後馬上又長一段 → 停在最底,之後再長照樣跟', run: logLive('taller') },
  { id: 'log-no-anchor', group: 'log', show: 'log-no-anchor', what: 'L 沒有捲動錨定的瀏覽器:面板變高的同一格回覆又長一段,之後一直長 → 停在最底', run: logLive('no-anchor') },
  { id: 'log-up-shrink', group: 'log', show: 'log-up-shrink', what: 'L 往上滾的同一格最後一則收起 → 留在捲到的地方,之後再長也不動', run: logLive('up-shrink') },
  { id: 'log-other', group: 'log', show: 'log-other', what: 'L 往上捲在讀舊訊息,換到另一段一樣長的對話 → 停在最底,之後再長照樣跟', run: logChanged('other') },
  { id: 'log-trimmed', group: 'log', show: 'log-trimmed', what: 'L 往上捲在讀舊訊息,最後兩則不見(其他都還在)→ 停在原處', run: logChanged('trimmed') },
  { id: 'log-own', group: 'log', show: 'log-own', what: 'L 往上捲在讀舊訊息,自己送出一則 → 捲到最底,代理接著回也照樣跟', run: logChanged('own') },
  { id: 'log-reply', group: 'log', show: 'log-reply', what: 'L 往上捲在讀舊訊息,只有代理的訊息進來 → 停在原處', run: logChanged('reply') },
  { id: 'log-older', group: 'log', show: 'log-older', what: 'L 往上捲在讀舊訊息,上面補載 10 則(也有我方的)→ 看著的那一段不動', run: logChanged('older') },
]
// ── S 系列(原始碼段):「送出」同一格換成「停止」,按「送出」的那一下不能順手停掉(agent-panel.spec.md「送出↔停止」)──
const sendOnce = (how) => async ({ page }) => {
  await page.evaluate(() => { window.__stops = 0; window.__draft('幫我排下一輪') })
  const send = page.getByRole('button', { name: '送出' }), stop = page.getByRole('button', { name: '停止生成' })
  if (how === 'twice') await send.dblclick(); else { await send.focus(); for (let i = 0; i < 4; i++) await page.keyboard.down('Enter'); await page.keyboard.up('Enter') }
  await twoFrames(page)
  const during = { stops: await page.evaluate(() => window.__stops), going: await stop.count() }
  if (!during.stops && !during.going) throw new Error('沒有送出去,量不到')
  if (during.going) { if (how === 'twice') { await page.waitForTimeout(600); await stop.click() } else await page.keyboard.press('Enter') } // 固定等待:過了系統的雙擊間隔,才是重新按的一下
  await twoFrames(page)
  const again = { stops: await page.evaluate(() => window.__stops), going: await stop.count() }
  return [during.stops === 0 && during.going === 1 && again.stops === 1 && again.going === 0, JSON.stringify({ during, again })]
}
const stopOnce = (how) => async ({ page }) => {
  await page.evaluate(() => { window.__stops = 0; window.__draft('幫我排下一輪') })
  const send = page.getByRole('button', { name: '送出' }), stop = page.getByRole('button', { name: '停止生成' })
  const now = async () => { await twoFrames(page); return { ...await page.evaluate(() => ({ stops: window.__stops, sends: window.__sends, draft: document.querySelector('textarea').value })), going: await stop.count() } }
  await send.click(); await stop.waitFor(); await page.evaluate(() => { window.__sends = 0; window.__draft('再加一條') }); await page.waitForTimeout(600) // 固定等待:過了系統的雙擊間隔,下面才是新的一次
  if (how === 'twice') await stop.dblclick(); else { await stop.focus(); for (let i = 0; i < 4; i++) await page.keyboard.down('Enter'); await page.keyboard.up('Enter') }
  const during = await now()
  if (!during.going) { if (how === 'twice') { await page.waitForTimeout(600); await send.click() } else await page.keyboard.press('Enter') } // 固定等待:同上
  const again = await now()
  return [during.stops === 1 && during.sends === 0 && during.draft === '再加一條' && during.going === 0 && again.sends === 1 && again.going === 1, JSON.stringify({ during, again })]
}
const SEND_ROWS = [
  { id: 'send-twice', group: 'send', show: 'log-twice', what: 'S 雙擊「送出」→ 回覆照常進行;重新按一次「停止」才停', run: sendOnce('twice') },
  { id: 'send-held', group: 'send', show: 'log-held', what: 'S 焦點在「送出」按住 Enter 不放 → 同上', run: sendOnce('held') },
  { id: 'stop-twice', group: 'send', show: 'log-stop-twice', what: 'S 框裡有草稿時雙擊「停止」→ 停下來、草稿留著;重新按一次「送出」才送', run: stopOnce('twice') },
  { id: 'stop-held', group: 'send', show: 'log-stop-held', what: 'S 框裡有草稿時焦點在「停止」按住 Enter 不放 → 同上', run: stopOnce('held') },
]
// ── H 系列(原始碼段):面板直接放在會被藏起來的那一格(分頁、收合的區塊);從上一頁回來(BL-1450)──
const HOST_ROWS = [
  ...[['host-hidden', 'log-host', '藏起來再打開三次'], ['host-hidden-first', 'log-hidden', '一開始就藏著,之後才打開']].map(([id, show, how]) => ({ id, group: 'host', show, what: `H 面板的上一層就是被藏起來的那一格:${how} → 頁面收到 0 次「ResizeObserver loop」錯誤;之後那一格變寬、改成不佔位(contents),面板都照樣跟著`, run: async ({ page }) => {
    const seen = await page.evaluate(async (first) => {
      const host = document.querySelector('[data-t="host"]'), outer = document.querySelector('[data-t="outer"]'), frames = async () => { for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done)) }
      const wide = () => Math.round(host.querySelector('[data-agent-panel-mode]')?.getBoundingClientRect().width ?? 0), at = async (el, px) => { el.style.width = `${px}px`; await frames(); return wide() }
      let loops = 0; const hear = (e) => { if (/ResizeObserver loop/.test(e.message)) loops++ }; addEventListener('error', hear)
      host.style.width = '330px'; await frames()
      for (let i = first ? 1 : 0; i < 3; i++) { host.style.display = 'none'; await frames(); host.style.display = ''; await frames() }
      if (first) { host.style.display = ''; await frames() }
      const got = [wide(), await at(host, 700)]; outer.style.width = '330px'; host.style.display = 'contents'; await frames(); got.push(wide(), await at(outer, 700)); removeEventListener('error', hear)
      return { loops, got }
    }, id === 'host-hidden-first')
    return [seen.loops === 0 && seen.got.join() === '282,400,282,400', JSON.stringify(seen)]
  } })),
  { id: 'shell-hidden-first', group: 'shell', show: 'shell', what: 'H 入口鈕的定位殼單獨用,一開始就藏著,之後才打開 → 頁面收到 0 次「ResizeObserver loop」錯誤;之後那一格變矮,拖曳用的貼邊帶離底一樣遠', run: async ({ page }) => {
    const seen = await page.evaluate(async () => {
      const host = document.querySelector('[data-t="host"]'), at = async (act) => { act(); for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done)); return Math.round(host.getBoundingClientRect().height - Math.max(...[...host.querySelectorAll('[data-agent-fab-zone]')].map((zone) => zone.getBoundingClientRect().bottom - host.getBoundingClientRect().top))) }
      let loops = 0; const hear = (e) => { if (/ResizeObserver loop/.test(e.message)) loops++ }; addEventListener('error', hear)
      const left = [await at(() => { host.style.display = '' }), await at(() => { host.style.height = '300px' })]; removeEventListener('error', hear)
      return { loops, left }
    })
    return [seen.loops === 0 && seen.left[0] === seen.left[1], JSON.stringify(seen)]
  } },
  { id: 'back-to-page', group: 'back', show: 'dock-back', what: 'H 從上一頁回來(pageshow persisted):面板開著 → 關回去、通知一次;本來就關著 → 不通知', run: async ({ page }) => {
    const back = () => page.evaluate(async () => { window.__told = []; window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done)); return window.__told })
    await page.waitForSelector(DOCK_FAB); const closed = await back()
    await page.click(DOCK_FAB); await page.waitForFunction(() => document.querySelector('[data-t="panel"]')?.clientWidth > 0)
    const open = await back(); await page.waitForSelector(DOCK_FAB)
    return [closed.length === 0 && open.join() === 'false', JSON.stringify({ 本來就關著: closed, 開著: open })]
  } },
]
const PANEL_FILE = 'components/AgentPanel/agent-panel.tsx'
const ABOVE = ['dock-covered-above-still', 'dock-covered-above-reduce', 'dock-covered-above-motion', 'dock-covered-above-next']
const COVERED = ['dock-covered', 'dock-covered-escape', 'dock-covered-scrim', 'dock-covered-gone', 'dock-covered-widened']
const ESCAPE_FILE = 'lib/overlay-escape.ts'
const LOG_MUTANTS = [
  { id: 'esc-region-not-waiting', group: 'esc', what: '焦點還沒進面板就不算這一區的(修前:底下沒有對話框時沒有反應)', file: ESCAPE_FILE, red: ['esc-just-opened'], apply: (s) => replaceOnce(s, /if \(active === document\.body\) setTimeout\(/, 'if (false) setTimeout(') },
  { id: 'esc-focus-not-waited', group: 'esc', what: '焦點還在頁面本身就把這一下交出去(修前:關掉底下的對話框)', file: ESCAPE_FILE, red: ['esc-over-dialog'], apply: (s) => replaceOnce(s, /if \(event\.isTrusted && doc\.activeElement === doc\.body/, 'if (false && doc.activeElement === doc.body') },
  { id: 'log-content-only', group: 'log', what: '只看內容高度(修前)', file: PANEL_FILE, red: ['log-latest', 'log-fast', 'log-send', 'log-taller', 'log-no-anchor'], apply: (s) => replaceOnce(s, /\n {6}ro\.observe\(viewport\)/, '\n') },
  { id: 'log-always-bottom', group: 'log', what: '不管是不是在讀舊訊息都捲到底', file: PANEL_FILE, red: ['log-reading', 'log-slow-up', 'log-up-shrink', 'log-trimmed', 'log-reply', 'log-older'], apply: (s) => replaceOnce(s, /if \(wasNearBottomRef\.current\) \{/, 'if (true) {') },
  { id: 'log-own-scroll', group: 'log', what: '自己貼底那一下也當成使用者捲的(修前)', file: PANEL_FILE, red: ['log-fast'], apply: (s) => replaceOnce(s, / \|\| top === was/, '') },
  { id: 'log-pull-back', group: 'log', what: '使用者正在往上捲、還沒離底 40 就貼回去(修前)', file: PANEL_FILE, red: ['log-slow-up'], apply: (s) => replaceOnce(s, / \|\| scrollingUp\)/, ')') },
  { id: 'log-clamped', group: 'log', what: '位置被瀏覽器夾小也當成使用者往上捲', file: PANEL_FILE, red: ['log-taller', 'log-no-anchor'], apply: (s) => replaceOnce(s, / \|\| \(performance\.now\(\) - upAt > 150 && was - 1 > viewport\.scrollHeight - viewport\.clientHeight\)/, '') },
  { id: 'log-user-clamped', group: 'log', what: '使用者往上捲的那一下也當成被瀏覽器夾小,拉回最底', file: PANEL_FILE, red: ['log-up-shrink'], apply: (s) => replaceOnce(s, /performance\.now\(\) - upAt > 150 && /, '') },
  // log-send 不紅:自己送出本來就捲到最底,補位置判錯也會被拉回來;送出之外的由 log-taller 抓
  { id: 'log-anchored', group: 'log', what: '瀏覽器往下補位置也當成使用者捲的(修前)', file: PANEL_FILE, red: ['log-taller'], apply: (s) => replaceOnce(s, /top > was \|\| /, '') },
  { id: 'log-other-keeps', group: 'log', what: '換了對話不管(修前):停在上一段對話捲到的高度', file: PANEL_FILE, red: ['log-other'], apply: (s) => replaceOnce(s, /if \(replaced \|\| justSent\)/, 'if (justSent)') },
  { id: 'log-any-gone', group: 'log', what: '少一則就當成換了對話', file: PANEL_FILE, red: ['log-trimmed'], apply: (s) => replaceOnce(s, /shownRef\.current\.every\(/, 'shownRef.current.some(') },
  { id: 'log-own-stays', group: 'log', what: '自己送出也不捲(修前)', file: PANEL_FILE, red: ['log-own'], apply: (s) => replaceOnce(s, /if \(replaced \|\| justSent\)/, 'if (replaced)') },
  { id: 'log-reply-own', group: 'log', what: '代理的訊息也當成自己送出的', file: PANEL_FILE, red: ['log-reply'], apply: (s) => replaceOnce(s, /lastAgentIndex = index\n\s*else \{/, 'lastAgentIndex = index\n      {') },
  { id: 'log-older-own', group: 'log', what: '我方變多就算,不看是不是最後那一則換了', file: PANEL_FILE, red: ['log-older'], apply: (s) => replaceOnce(s, / && sent\.last !== sentRef\.current\.last/, '') },
]
const SEND_MUTANTS = [
  { id: 'send-second-stops', group: 'send', what: '雙擊的第二下當成按「停止」(修前)', file: PANEL_FILE, red: ['send-twice'], apply: (s) => replaceOnce(s, /\.\.\.onePress\(onStop\)\}/, '...onePress(onStop)} onClick={() => onStop?.()}') },
  { id: 'stop-second-sends', group: 'send', what: '雙擊「停止」的第二下當成按「送出」(修前)', file: PANEL_FILE, red: ['stop-twice'], apply: (s) => replaceOnce(s, /\.\.\.onePress\(submit\)\}/, '...onePress(submit)} onClick={submit}') },
  { id: 'send-repeat-stops', group: 'send', what: '按住 Enter 的重複當成按換上來的那一顆(修前)', file: PANEL_FILE, red: ['send-held', 'stop-held'], apply: (s) => replaceOnce(s, /if \(e\.repeat && e\.key === 'Enter'\) e\.preventDefault\(\)/, '') },
  { id: 'send-never-stops', group: 'send', what: '停止鈕按了沒反應', file: PANEL_FILE, red: ['send-twice', 'send-held', 'stop-twice', 'stop-held'], apply: (s) => replaceOnce(s, / \{\.\.\.onePress\(onStop\)\}/, '') },
]
const HOST_MUTANTS = [
  { id: 'host-path-unwatched', group: 'host', what: '中間藏著的那一層沒有一開始就看著', file: PANEL_FILE, red: ['host-hidden-first'], apply: (s) => replaceOnce(s, /if \(!seen\.has\(el\)\) \{ seen\.add\(el\)/, "if (!seen.has(el) && (el === host || getComputedStyle(el).display !== 'none')) { seen.add(el)") },
  { id: 'host-watched-at-once', group: 'host', what: '沒看過的宿主當場就開始看(修前)', file: PANEL_FILE, red: ['host-hidden'], apply: (s) => replaceOnce(s, /late = requestAnimationFrame\(watchPath\)/, 'watchPath()') },
  { id: 'host-never-watched', group: 'host', what: '沒看過的宿主一直不看:之後變寬,面板不跟', file: PANEL_FILE, red: ['host-hidden'], apply: (s) => replaceOnce(s, /late = requestAnimationFrame\(watchPath\)/, '') },
  { id: 'shell-watched-at-once', group: 'shell', what: '重試時當場就開始看舞台(修前)', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['shell-hidden-first'], apply: (s) => replaceOnce(s, /if \(late\) frame = [^\n]*\n\s*else /, '') },
  { id: 'shell-never-watched', group: 'shell', what: '重試之後一直不看舞台:之後變矮,貼邊帶不跟', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['shell-hidden-first'], apply: (s) => replaceOnce(s, /if \(late\) frame = [^\n]*\n\s*else /, 'if (!late) ') },
  { id: 'back-tells-closed', group: 'back', what: '本來就關著也通知一次「關」(修前)', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['back-to-page'], apply: (s) => replaceOnce(s, /event\.persisted && open/, 'event.persisted') },
]
const FOCUS_MUTANTS = [
  { id: 'dock-steals-typing', group: 'dock', what: '產品程式打開也搶走正在打的字(修前)', file: PANEL_FILE, red: ['dock-typing-program'], apply: (s) => replaceOnce(s, /if \(!isOverlay && isTypingInPage\(\)\) return/, '') },
  { id: 'dock-shortcut-stays', group: 'dock', what: '分不出快捷鍵與打字', file: PANEL_FILE, red: ['dock-typing-shortcut'], apply: (s) => replaceOnce(s, /return !last\.shortcut/, 'return true') },
  { id: 'dock-pressed-part-gone', group: 'dock', what: '按到的那一小塊已經換掉,就當成不是按在按鈕上(修前)', file: PANEL_FILE, red: ['dock-typing-swap'], apply: (s) => replaceOnce(s, /!last\.path\.some\(\(\{ el \}\) => el\.matches\('button, a\[href\], \[role="button"\], \[role\^="menuitem"\]'\)\)/, `!(last.target instanceof Element && last.target.closest('button, a[href], [role="button"], [role^="menuitem"]'))`) },
  { id: 'dock-palette-closed', group: 'dock', what: '指令面板收掉後,當成還在原欄位打字(修前)', file: PANEL_FILE, red: ['dock-typing-palette', 'dock-typing-palette-after'], apply: (s) => replaceOnce(s, /if \(last\.target !== active && /, 'if (false && ') },
  { id: 'dock-overlay-stays', group: 'dock', what: '浮層也不移', file: PANEL_FILE, red: ['dock-typing-overlay', ...COVERED], apply: (s) => replaceOnce(s, /if \(!isOverlay && isTypingInPage\(\)\) return/, 'if (isTypingInPage()) return') },
  { id: 'dock-no-focus', group: 'dock', what: '並排不移焦(修前)', file: PANEL_FILE, red: ['dock-key', 'dock-mouse', 'dock-typing-shortcut', 'dock-typing-palette', 'dock-typing-palette-after', 'dock-typing-entry', 'dock-typing-swap'], apply: (s) => replaceOnce(s, /if \(!isOverlay && !justOpened\) return/, 'if (!isOverlay) return') },
  { id: 'dock-steals-on-load', group: 'dock', what: '看得到就搶焦點,不分是不是剛打開', file: PANEL_FILE, red: ['dock-loaded-open', 'dock-revealed-later'], apply: (s) => replaceOnce(s, /if \(!isOverlay && !justOpened\) return/, '') },
  { id: 'dock-covered-not-moved', group: 'dock', what: '並排變浮層不移焦(修前)', file: PANEL_FILE, red: [...COVERED, 'dock-covered-above'], apply: (s) => replaceOnce(s, /\(was\.visible && !justCovered\)/, 'was.visible') },
  { id: 'dock-covered-not-returned', group: 'dock', what: '關掉浮層不還給原本那一顆', file: PANEL_FILE, red: ['dock-covered-escape', 'dock-covered-scrim', 'dock-covered-above'], apply: (s) => replaceOnce(s, /if \(effectiveOpen\) return(?=\n\s+const covered = )/, 'return') },
  { id: 'dock-covered-released-late', group: 'dock', what: '關閉時主畫面晚一輪才放開(焦點還不回去)', file: PANEL_FILE, red: ['dock-covered-escape', 'dock-covered-scrim', 'dock-covered-above'], apply: (s) => replaceOnce(s, /isOverlay && visible && effectiveOpen/, 'isOverlay && visible') },
  { id: 'dock-covered-never-forgets', group: 'dock', what: '變回並排還記得', file: PANEL_FILE, red: ['dock-covered-widened'], apply: (s) => replaceOnce(s, /if \(!isOverlay\) coveredFocusRef\.current = null/, '') },
  { id: 'dock-covered-steals-above', group: 'dock', what: '不看焦點是不是在沒被蓋住的地方', file: PANEL_FILE, red: ['dock-covered-above'], apply: (s) => replaceOnce(s, /if \(\[\.\.\.keepPanel\(\), \.\.\.partsAbove\(root\)\]\.some\([^\n]*/, '') },
  { id: 'dock-covered-layer-closed', group: 'dock', what: '上面那一層關掉後沒人接焦點(修前)', file: PANEL_FILE, red: ['dock-covered-above'], apply: (s) => replaceOnce(s, /\n {6}listen\(\)\n/, '\n') },
  { id: 'above-layer-closed', group: 'above', what: '同上,有觸發鈕的與再開出來的那一層', file: PANEL_FILE, red: ABOVE, apply: (s) => replaceOnce(s, /\n {6}listen\(\)\n/, '\n') },
  { id: 'above-layer-late', group: 'above', what: '收起動畫播完、那一層卸載了才接(修前)', file: PANEL_FILE, red: ['dock-covered-above-motion'], apply: (s) => replaceOnce(s, /of FOCUS_RETURN_EVENTS\)/, 'of FOCUS_RETURN_EVENTS.slice(1))') },
  { id: 'above-layer-still', group: 'above', what: '只聽收起那一刻:沒有收起動畫的那一層沒人接', file: PANEL_FILE, red: ['dock-covered-above-still'], apply: (s) => replaceOnce(s, /of FOCUS_RETURN_EVENTS\)/, 'of FOCUS_RETURN_EVENTS.slice(0, 1))') },
  { id: 'above-layer-first-only', group: 'above', what: '只聽蓋住那一刻開著的:從那一層再開出來的確認框關掉後沒人接', file: PANEL_FILE, red: ['dock-covered-above-next'], apply: (s) => replaceOnce(s, /if \(listen\(\) \|\| /, 'if (layersAbove(layer).some(({ body }) => body?.matches(\'[data-state="open"]\')) || ') },
  { id: 'shown-inert-late', group: 'shown', what: '等下一格才停用背後(修前)', file: PANEL_FILE, red: ['shown-inert', 'shown-loaded'], apply: (s) => replaceOnce(s, /const undo = suppressOutside\([^\n]*/, 'const undo = undefined as (() => void) | undefined') },
  { id: 'shown-replays', group: 'shown', what: '藏起來時不標(修前):切回來從頭播一次', file: PANEL_FILE, red: ['shown-enter-once'], apply: (s) => replaceOnce(s, /effectiveOpen \? 'none' : ''/, "''") },
  { id: 'shown-replays-logo', group: 'shown', what: '漏標標誌', file: PANEL_FILE, red: ['shown-enter-once'], apply: (s) => replaceOnce(s, /, \.agent-logo-enter/, '') },
  { id: 'shown-replays-scrim', group: 'shown', what: '遮罩重新掛上照樣給進場(修前)', file: PANEL_FILE, red: ['shown-enter-once'], apply: (s) => replaceOnce(s, /!resumedRef\.current && 'animate/, "'animate") },
  { id: 'shown-never-again', group: 'shown', what: '藏著時關掉的不拿掉標記:再打開就沒有進場', file: PANEL_FILE, red: ['shown-enter-once'], apply: (s) => replaceOnce(s, /if \(root && \(!effectiveOpen \|\| hiding\)\)/, 'if (root && hiding)') },
  { id: 'dock-open-never-expires', group: 'dock', what: '藏著時打開的那一次不作廢(修前)', file: PANEL_FILE, red: ['dock-revealed-later'], apply: (s) => replaceOnce(s, /if \(!rootRef\.current\?\.clientWidth\) justOpenedRef\.current = false/, '') },
]

const widthExit = await runSourceRows({
  name: 'agent-panel-reopen-state', harness: WIDTH_HARNESS, selftest: process.argv.includes('--selftest'), viewport: { width: 1240, height: 700 },
  lanes: lanesFromArgs(process.argv), // 大半在等動畫與版面停下來(一個瀏覽器時整機 CPU 約一成),各列各自重新載入
  rows: ['no-preference', 'reduce'].map((motion) => ({ id: `width-${motion}`, group: 'width', show: `width-${motion}`, motion, what: `W 拖曳調寬(${motion === 'reduce' ? '減少動態' : '一般設定'}):邊緣兩格內到指標`, run: dragWidth })).concat(FOCUS_ROWS, LOG_ROWS, SEND_ROWS, HOST_ROWS),
  mutants: [{ id: 'width-slides', group: 'width', what: '進場時長寫成 duration-*(連帶開了寬度過渡)', file: 'components/AgentPanel/agent-panel.tsx', red: ['width-no-preference', 'width-reduce'],
    apply: (s) => replaceOnce(s, /(slide-in-from-right-4 )\[--tw-duration:var\(--motion-duration-surface\)\]/, '$1duration-[var(--motion-duration-surface)]') }, ...FOCUS_MUTANTS, ...LOG_MUTANTS, ...SEND_MUTANTS, ...HOST_MUTANTS],
})
if (widthExit || process.argv.includes('--source')) process.exit(widthExit)

const S=join(process.cwd(),'storybook-static')
// 沒有建置 → MISSING-BUILD exit 2(缺前置;lib/launch-browser.mjs 的共用標記)。原本下一段 statSync 直接 ENOENT 崩掉(2026-09-25,待辦總帳 C5)
// 建置存在、且不比被驗的原始碼舊:lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
requireFreshStorybookBuild(S, ['packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx',
                               'packages/design-system/src/components/AgentPanel/agent-panel.tsx',
                               'packages/design-system/src/components/AgentPanel/agent-panel.stories.tsx'])
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const sv=await startA11yStaticServer({rootDirectory:S,defaultFile:'iframe.html'})
process.once('exit',(code)=>{ if(code&&sv.notFound.length) console.error('同源 404:', [...new Set(sv.notFound)].join(', ')) })
const B=sv.origin
// 啟動參數與「起不來 → SKIPPED-ENV」行為沿用共用實作(M17:不再各自寫一份 --single-process --no-sandbox)
const br = await launchBrowserOrSkip()
// 視窗壓矮,讓對話一定超出可視高度 —— 否則「閱讀位置保存」這條會空轉
// 視窗壓到很矮,對話才會有足夠的捲動範圍 —— 範圍太小的話「捲到中間」與「自動捲到底」
// 會落在同一個值,測試就分不出有沒有回歸(2026-09-07 踩過:max=60 時兩者都是 60)
const pg=await br.newPage({viewport:{width:1600,height:300}})
// 互動之後等版面真的停了(lib/launch-browser.mjs settleAfterInteraction);等不到 = 儀器失效 exit 2,不是產品裁決
const settle=async(what)=>{
  const r=await settleAfterInteraction(pg,{frames:10})
  if(r.ok)return
  console.error(`✗ INSTRUMENT-FAIL ${what}:互動之後 ${r.framesWaited} 格內版面沒有靜止(變動 ${r.lateChanges} 次)—— 儀器失效,不是產品裁決`)
  await br.close(); await sv.stop(); process.exit(2)
}

// ── P 系列:代理回覆的內文(檔頭「P 系列」;規格值住 agent-panel.spec.md「代理回覆的內文」那張表)──
const PROSE_STORY_ID = 'design-system-components-agentpanel-展示--reply-prose'
const PROSE_SPEC = { gap: { md: 12, lg: 16 }, indent: 20, liGap: 4, quoteInset: 12, quoteBorder: 1 }
const near = (a, b) => Number.isFinite(a) && Math.abs(a - b) <= 0.5
async function openProse(density) {
  await pg.setViewportSize({ width: 1600, height: 900 })
  const url = `${B}/iframe.html?id=${encodeURIComponent(PROSE_STORY_ID)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
  try {
    await openStory(pg, url, { waitFor: '[role="log"] blockquote', settleFrames: 10, notFound: sv.notFound })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.error(`✗ ${error.message}`); console.error(`✗ agent-panel-reopen-state P 系列:儀器失效 —— 「回覆內文」範例開不起來(@${density})`)
    await br.close(); await sv.stop(); process.exit(2)
  }
}
/** 頁面上量一次(先把那一則捲到畫面中間再量:截圖要量標記那一格,座標必須是捲完之後的 —— M32 儀器錨例 (f)) */
async function measureProse() {
  const scrolled = await pg.evaluate(() => { const q = document.querySelector('[role="log"] blockquote'); q?.parentElement?.scrollIntoView({ block: 'center' }); return !!q })
  if (!scrolled) return { err: '找不到含 blockquote 的代理那一則(範例沒有畫出來)' }
  await settle('捲到代理回覆')
  const m = await pg.evaluate(() => {
    const round = (n) => Math.round(n * 10) / 10
    const rect = (e) => e.getBoundingClientRect()
    // 字的左緣:元素裡第一個有寬度的行框(Range 量的是字,不是盒子 —— 縮排在盒子的內距裡)
    const firstLine = (el) => { const range = document.createRange(); range.selectNodeContents(el); return [...range.getClientRects()].find((x) => x.width > 0) ?? null }
    const textLeft = (el) => firstLine(el)?.left ?? NaN
    const log = document.querySelector('[role="log"]')
    const quote = log.querySelector('blockquote')
    const body = quote.parentElement
    const kids = [...body.children]
    const listOf = (l, originLeft) => {
      const lis = [...l.children]; const cs = getComputedStyle(l); const line = firstLine(lis[0])
      return { tag: l.tagName.toLowerCase(), type: cs.listStyleType, position: cs.listStylePosition, display: getComputedStyle(lis[0]).display,
        indent: round(textLeft(lis[0]) - originLeft), liGaps: lis.slice(1).map((li, i) => round(rect(li).top - rect(lis[i]).bottom)),
        markerClip: line ? { x: rect(l).left, y: line.top, width: Math.max(0, line.left - rect(l).left - 2), height: line.height } : null }
    }
    const out = { tight: parseFloat(getComputedStyle(body).getPropertyValue('--layout-space-tight')) }
    out.gaps = kids.slice(1).map((k, i) => ({ pair: `${kids[i].tagName.toLowerCase()}→${k.tagName.toLowerCase()}`, gap: round(rect(k).top - rect(kids[i]).bottom) }))
    out.edges = { top: round(rect(kids[0]).top - rect(body).top), bottom: round(rect(body).bottom - rect(kids.at(-1)).bottom) }
    out.lists = kids.filter((k) => k.matches('ul, ol')).map((l) => listOf(l, rect(body).left))
    const qs = getComputedStyle(quote)
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden;color:var(--fg-secondary);border-inline-start:1px solid var(--divider)'
    document.body.appendChild(probe)
    const want = { color: getComputedStyle(probe).color, border: getComputedStyle(probe).borderInlineStartColor }
    probe.remove()
    const bw = parseFloat(qs.borderInlineStartWidth)
    out.quote = { borderWidth: bw, borderColor: qs.borderInlineStartColor, color: qs.color, fontStyle: qs.fontStyle, inset: round(textLeft(quote) - rect(quote).left - bw), want }
    // P5:我方氣泡(有底色的那一個訊息內層)暫放兩段 p + 一個 ul,量完拿掉
    const bubble = [...log.children].map((msg) => msg.firstElementChild).find((x) => x && getComputedStyle(x).backgroundColor !== 'rgba(0, 0, 0, 0)')
    if (!bubble) { out.user = { err: '找不到我方氣泡' } } else {
      const added = ['<p>甲</p>', '<p>乙</p>', '<ul><li>丙</li><li>丁</li></ul>'].map((html) => { const t = document.createElement('template'); t.innerHTML = html; const n = t.content.firstElementChild; bubble.appendChild(n); return n })
      const [p1, p2, ul] = added
      out.user = { pGap: round(rect(p2).top - rect(p1).bottom), list: listOf(ul, rect(ul).left) }
      added.forEach((n) => n.remove())
    }
    // P7:代理那一則暫放一個帶 class 的 ul(DS 元件內部的清單都帶 class),量完拿掉
    const classed = document.createElement('ul'); classed.className = 'p7-probe'; classed.innerHTML = '<li>戊</li><li>己</li>'
    body.appendChild(classed)
    out.classed = listOf(classed, rect(classed).left)
    classed.remove()
    return out
  })
  // 標記那一格截圖:數跟底色差很多的像素(有圓點 / 數字才會有;沒有標記 = 全是底色)
  for (const list of m.lists) {
    const c = list.markerClip
    if (!c || c.width < 1 || c.height < 1) { list.markerInk = 0; continue }
    const png = PNG.sync.read(await pg.screenshot({ clip: { x: c.x, y: c.y, width: c.width, height: c.height } }))
    const counts = new Map()
    for (let i = 0; i < png.data.length; i += 4) { const k = `${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`; counts.set(k, (counts.get(k) ?? 0) + 1) }
    const bg = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)
    let ink = 0
    for (let i = 0; i < png.data.length; i += 4) if (Math.max(Math.abs(png.data[i] - bg[0]), Math.abs(png.data[i + 1] - bg[1]), Math.abs(png.data[i + 2] - bg[2])) > 60) ink++
    list.markerInk = ink
  }
  return m
}
/** 純判定:量到的數字 → 不符合的條目([{ id, msg }]);主判定與 --selftest 共用這一份 */
function judgeProse(m, density) {
  const bad = []
  const fail = (id, msg) => bad.push({ id, msg: `${id} @${density}:${msg}` })
  if (m.err) { fail('P0', m.err); return bad }
  const gap = PROSE_SPEC.gap[density]
  if (m.gaps.length < 5 || m.lists.length < 2) fail('P0', `前提:範例要有段落、ul、ol、引用至少 6 個子節點(量到 ${m.gaps.length + 1} 個、清單 ${m.lists.length} 個)`)
  if (!near(m.tight, gap)) fail('P1', `--layout-space-tight = ${m.tight},規格 ${gap}`)
  for (const g of m.gaps) if (!near(g.gap, gap)) fail('P1', `${g.pair} 距離 ${g.gap},應 ${gap}`)
  for (const l of m.lists) {
    const want = l.tag === 'ol' ? 'decimal' : 'disc'
    if (l.type !== want || l.position !== 'outside' || l.display !== 'list-item') fail('P2', `${l.tag} 項目符號 ${l.type} / ${l.position} / li ${l.display},應 ${want} / outside / list-item`)
    if (!(l.markerInk >= 3)) fail('P2', `${l.tag} 標記那一格沒有畫出東西(非底色像素 ${l.markerInk})`)
    if (!near(l.indent, PROSE_SPEC.indent)) fail('P2', `${l.tag} 字左緣離代理那一則左緣 ${l.indent},應 ${PROSE_SPEC.indent}`)
    for (const g of l.liGaps) if (!near(g, PROSE_SPEC.liGap)) fail('P3', `${l.tag} 項目之間 ${g},應 ${PROSE_SPEC.liGap}`)
  }
  if (!near(m.edges.top, 0) || !near(m.edges.bottom, 0)) fail('P4', `首段頂離代理那一則頂 ${m.edges.top}、末段底離底 ${m.edges.bottom},都應 0`)
  if (m.user.err) fail('P5', m.user.err)
  else if (!near(m.user.pGap, 0) || m.user.list.type !== 'none' || !near(m.user.list.indent, 0) || m.user.list.liGaps.some((g) => !near(g, 0))) fail('P5', `我方氣泡被套到內文樣式:段距 ${m.user.pGap}、ul ${m.user.list.type}、縮排 ${m.user.list.indent}、項目之間 ${m.user.list.liGaps.join('/')}(都應 0 / none)`)
  const q = m.quote
  if (!near(q.borderWidth, PROSE_SPEC.quoteBorder) || q.borderColor !== q.want.border || q.color !== q.want.color || q.fontStyle !== 'normal' || !near(q.inset, PROSE_SPEC.quoteInset)) fail('P6', `引用 左線 ${q.borderWidth}px ${q.borderColor}(應 1px ${q.want.border})、字色 ${q.color}(應 ${q.want.color})、${q.fontStyle}(應 normal)、線到字 ${q.inset}(應 ${PROSE_SPEC.quoteInset})`)
  const c = m.classed
  if (c.type !== 'none' || !near(c.indent, 0) || c.liGaps.some((g) => !near(g, 0))) fail('P7', `帶 class 的 ul 被套到內文樣式:${c.type}、縮排 ${c.indent}、項目之間 ${c.liGaps.join('/')}(應 none / 0 / 0)`)
  return bad
}

if (process.argv.includes('--selftest')) {
  // 對照組(檔頭 P 系列最後一段):mutate 在頁面裡執行,必須自足(不能引用本檔的變數)
  const MUTANTS = [
    { name: '不動的頁面', expect: [] },
    { name: '拿掉這組樣式(回到只管連結的舊版)', expect: ['P1', 'P2', 'P3', 'P6'], mutate: () => {
      const b = document.querySelector('[role="log"] blockquote').parentElement
      for (const c of [...b.classList]) if (c.startsWith('[&') && !c.startsWith('[&_a')) b.classList.remove(c)
    } },
    { name: '樣式套到我方氣泡', expect: ['P5'], mutate: () => {
      const log = document.querySelector('[role="log"]'); const b = log.querySelector('blockquote').parentElement
      const bubble = [...log.children].map((msg) => msg.firstElementChild).find((x) => x && getComputedStyle(x).backgroundColor !== 'rgba(0, 0, 0, 0)')
      for (const c of b.classList) if (c.startsWith('[&')) bubble.classList.add(c)
    } },
    { name: '第一段加 8px 上外距', expect: ['P4'], mutate: () => { document.querySelector('[role="log"] blockquote').parentElement.firstElementChild.style.marginTop = '8px' } },
    { name: '段距改回範例舊值 8', expect: ['P1'], mutate: () => { [...document.querySelector('[role="log"] blockquote').parentElement.children].slice(1).forEach((k) => { k.style.marginTop = '8px' }) } },
    { name: '樣式不分有沒有 class 套到所有清單', expect: ['P7'], mutate: () => {
      const s = document.createElement('style'); s.textContent = '[role="log"] ul { list-style-type: disc; padding-inline-start: 20px } [role="log"] ul > li + li { margin-top: 4px }'; document.head.appendChild(s)
    } },
  ]
  let blind = 0
  for (const mu of MUTANTS) {
    await openProse('md')
    if (mu.mutate) { await pg.evaluate(mu.mutate); await settle(`注入:${mu.name}`) }
    const got = judgeProse(await measureProse(), 'md')
    const ids = new Set(got.map((f) => f.id))
    const ok = mu.expect.length === 0 ? got.length === 0 : mu.expect.every((id) => ids.has(id)) && !ids.has('P0')
    if (!ok) blind++
    console.log(`${ok ? '✓' : '✗'} selftest「${mu.name}」應紅 [${mu.expect.join(', ') || '無'}],實際紅 [${[...ids].join(', ') || '無'}]`)
    if (!ok) got.forEach((f) => console.log(`    ${f.msg}`))
  }
  console.log(blind ? `\n✗ selftest:${blind} 種情況量具沒有照預期紅 / 綠` : '\n✓ selftest:每一種舊病都被指名紅、不動的頁面全綠')
  await br.close(); await sv.stop(); process.exit(blind ? 1 : 0)
}

const st={id:'design-system-components-agentpanel-展示--task-assistant'}
console.log('story:', st.id)
try {
  // 聊天捲動範圍是渲染後量寬 / 自動捲到底一格一格長出來的 → 等版面連續靜止再造狀態(量的是穩態,不是過渡中的值)。
  // **不 waitFor 面板**:渲染完成且畫面健康之後仍找不到面板,是 story / 元件層的事實,交給下面「G2 前提」判紅(產品面)。
  await openStory(pg, `${B}/iframe.html?id=${encodeURIComponent(st.id)}&viewMode=story`, { settleFrames: 10, notFound: sv.notFound })
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  // 沒量到 ≠ 沒問題:儀器失效(exit 2),不是產品裁決,也絕不算通過;同源 404 帳本由上方 exit 監聽印出
  console.error(`✗ ${error.message}`)
  console.error('✗ agent-panel-reopen-state:儀器失效 —— 這次什麼都沒量到')
  await br.close(); await sv.stop(); process.exit(2)
}
const out=[]; let fail=0
// 逐條結果到最後才印;中途以「沒量到」停下的每一條路也要先印已經判過的(產品紅不得被蓋掉)
let printed = false
const printOut = () => { if (printed) return; printed = true; if (out.length) console.log(out.join('\n')) }
process.once('exit', printOut)
const ck=(t,p,d='')=>{out.push(`${p?'✓':'✗'} ${t}${d?' | '+d:''}`); if(!p)fail++}
const state = () => pg.evaluate(()=>{
  const panel=document.querySelector('[role="complementary"]')
  const scroller=panel?[...panel.querySelectorAll('*')].find(e=>e.scrollHeight>e.clientHeight+4)||null:null
  const ta=panel?.querySelector('textarea')
  return { hasPanel: !!panel, scrollTop: scroller?Math.round(scroller.scrollTop):null,
    scrollable: scroller?scroller.scrollHeight>scroller.clientHeight:false,
    draft: ta?ta.value:null, panelVisible: panel?panel.getBoundingClientRect().width>0:false,
    fab: !!document.querySelector('button[aria-haspopup="menu"]') }
})
const s0 = await state()
if (!s0.hasPanel) { ck('G2 前提:這個 story 有面板(沒有的話以下全部空轉)', false, JSON.stringify(s0)) }
else {
  // 造出可辨識的狀態:捲動 + 打字
  // 用**真鍵盤**打字 —— 直接設 .value 不會進 React state,那樣測到的是我自己的假動作
  const ta = await pg.$('[role="complementary"] textarea')
  if (ta) { await ta.click(); await pg.keyboard.type('寫到一半的草稿') }
  // 捲動也用真的滾輪
  const scrollerBox = await pg.evaluate(()=>{
    const p=document.querySelector('[role="complementary"]')
    const cands=[...p.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+4)
    if(!cands.length) return null
    const e=cands[0]; const max=e.scrollHeight-e.clientHeight
    // **捲到中間,不是捲到底** —— 聊天會自動捲到底,捲到底的話重新掛載後也會是那個值,
    // 兩種行為給出同一個數字,測試就永遠是綠的(假綠)。
    e.scrollTop = Math.round(max * 0.35)
    return { cls:String(e.className).slice(0,40), max, now:Math.round(e.scrollTop) }
  })
  console.log('捲動容器:', JSON.stringify(scrollerBox))
  // 等 scroll 事件派發、面板的捲動處理器記下「使用者剛剛在哪」(元素早已在畫面上,這段等的是事件 → 狀態,不是渲染)。
  // 2026-09-25 起三處都改成「等版面連續 10 影格靜止」(settleAfterInteraction,待辦總帳 C5)取代固定睡 250 / 500 / 600ms ——
  // scroll 事件在下一個影格派發,關閉 / 重開的過渡是有限長度動畫,靜止判定都會等到;慢的機器只會等久一點。
  await settle('捲到中間')
  const before = await state()
  // 按關閉
  const closed = await pg.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/關閉/.test(x.getAttribute('aria-label')||'')); if(b){b.click();return true} return false })
  // 等關閉的過渡走完、入口鈕掛上(祖先 display:none 讓捲動歸零 / ResizeObserver 0×0 那一刻也在這段裡)
  await settle('關閉面板')
  const mid = await state()
  // 再打開
  await pg.evaluate(()=>{ const f=document.querySelector('button[aria-haspopup="menu"]'); f?.click() })
  // 等重新打開的過渡走完、面板把閱讀位置還原(還原發生在重新顯示之後的版面回呼裡)
  await settle('重新打開面板')
  const after = await state()
  ck('G2 找得到關閉鈕', closed)
  ck('G2 關閉後面板不可見', !mid.panelVisible, `寬度>0=${mid.panelVisible}`)
  ck('G2 關閉後入口鈕出現', mid.fab)
  // 前提:捲動範圍要夠大,而且不能停在最底(否則自動捲到底會偽裝成「保住了」)
  ck('G2 前提:捲動範圍足夠且沒停在最底(否則這條測不出東西)',
     !!scrollerBox && scrollerBox.max >= 60 && scrollerBox.now > 4 && scrollerBox.now < scrollerBox.max - 4,
     JSON.stringify(scrollerBox))
  ck('G2 重新打開後**閱讀位置**還在', after.scrollTop === before.scrollTop, `關前 ${before.scrollTop} → 開回 ${after.scrollTop}`)
  // 草稿這條**故意不當作 G2 的證據**:AgentPromptInput 是完全受控的,值住在消費端的 state,
  // 面板卸載也不會掉 —— 它測的是 story 不是面板(2026-09-07 訂正:先前拿它當證據是錯的)。
  ck('G2 附帶:受控草稿當然還在(這條不構成 G2 的證據)', after.draft === before.draft, `「${before.draft}」→「${after.draft}」`)
}
// ── N30(2026-09-29,待辦總帳):面板關回來時入口鈕殼是全新掛載 —— 第一格就要在合法範圍,而且不能靠量測 ──
// SSOT:agent-panel-fab.spec.md「遮擋與貼邊」(貼邊 y 合法範圍 = 中線 … 家頂上方一個 loose)。
// 舊版 `placementStyle` 在舞台高還是 0 的第一次 commit 放行未夾的 y、家的內距用 fallback 16,靠 layout effect 同步重繪蓋掉;
// 改後靜止位置全由 CSS 對舞台的百分比 clamp,任何一格都不依賴量測。
// 量法:殼重掛時用 MutationObserver(attributeOldValue)收下 style 屬性**每一個被覆寫掉的舊值**,逐一套到探針元素上量成像素;
// 舊版第一格會量到 700(舞台 400 高時合法上界 300)→ 紅;另以 rAF 逐格量畫出來的位置。
const FAB_STORY = `${B}/iframe.html?id=design-system-components-agentpanel-展示--fab&viewMode=story`
try {
  await pg.setViewportSize({ width: 1400, height: 800 })
  await openStory(pg, FAB_STORY, { waitFor: 'button[aria-label="開啟智慧代理"]', settleFrames: 10, notFound: sv.notFound })
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  console.error(`✗ ${error.message}`); console.error('✗ agent-panel-reopen-state N30:儀器失效 —— 入口鈕 story 開不起來')
  await br.close(); await sv.stop(); process.exit(2)
}
const FAB = 'button[aria-label="開啟智慧代理"]'
const shellTop = () => pg.evaluate(() => { const s = document.querySelector('[data-placement]'); const st = s?.offsetParent; return s && st ? Math.round((s.getBoundingClientRect().top - st.getBoundingClientRect().top) * 10) / 10 : null })
await pg.focus(FAB); await pg.keyboard.press('ArrowRight'); await settle('鍵盤貼邊')
const docked = await pg.evaluate(() => {
  const s = document.querySelector('[data-placement]'); const st = s.offsetParent; const H = st.clientHeight
  const loose = parseFloat(getComputedStyle(s).getPropertyValue('--layout-space-loose'))
  return { placement: s.dataset.placement, top: s.getBoundingClientRect().top - st.getBoundingClientRect().top, expect: H - 2 * loose - 68, H, loose }
})
ck('N30 前提:鍵盤 → 貼邊停在帶底(y = 舞台高 − 2·loose − 68)', docked.placement === 'dock' && Math.abs(docked.top - docked.expect) <= 1, JSON.stringify(docked))
await pg.click(FAB); await settle('開面板')
await pg.setViewportSize({ width: 1400, height: 400 }); await settle('視窗變矮')
await pg.evaluate(() => {
  const panel = document.querySelector('[role="complementary"]')
  let host = panel.parentElement; while (host && getComputedStyle(host).display === 'contents') host = host.parentElement
  window.__n30 = { old: [], frames: [] }
  new MutationObserver((ms) => { for (const m of ms) if (m.type === 'attributes' && m.target.matches?.('[data-placement]') && m.oldValue != null) window.__n30.old.push(m.oldValue) })
    .observe(host, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['style'] })
  const raf = (n) => { if (n <= 0) return; requestAnimationFrame(() => { const s = document.querySelector('[data-placement]'); const st = s?.offsetParent; if (s && st) window.__n30.frames.push(Math.round((s.getBoundingClientRect().top - st.getBoundingClientRect().top) * 10) / 10); raf(n - 1) }) }
  raf(8)
  document.querySelector('[role="complementary"] button[aria-label="關閉面板"]').click()
})
await settle('關面板(殼重掛)')
const n30 = await pg.evaluate(() => {
  const s = document.querySelector('[data-placement]'); const st = s.offsetParent; const H = st.clientHeight
  const loose = parseFloat(getComputedStyle(s).getPropertyValue('--layout-space-loose'))
  const minY = Math.floor(H / 2 - 14), maxY = Math.max(minY, H - 2 * loose - 68)
  const values = [...window.__n30.old, s.getAttribute('style') ?? '']
  const probe = document.createElement('div'); st.appendChild(probe)
  const tops = values.map((v) => { probe.setAttribute('style', `position:absolute;width:1px;height:1px;pointer-events:none;visibility:hidden;${/top:\s*[^;]+/.exec(v)?.[0] ?? ''}`); return Math.round((probe.getBoundingClientRect().top - st.getBoundingClientRect().top) * 10) / 10 })
  probe.remove()
  return { H, loose, minY, maxY, values, tops, frames: window.__n30.frames, finalTop: Math.round((s.getBoundingClientRect().top - st.getBoundingClientRect().top) * 10) / 10, finalStyleTop: s.style.top, finalStyleRight: s.style.right }
})
const inRange = (t) => t >= n30.minY - 1 && t <= n30.maxY + 1
ck('N30 殼重掛後寫進 DOM 的每一個 top(含被覆寫掉的第一格)都在合法範圍(舊版第一格 = 未夾的 700)', n30.values.length > 0 && n30.tops.every(inRange), JSON.stringify({ range: [n30.minY, n30.maxY], tops: n30.tops, values: n30.values }))
ck('N30 畫出來的每一格都在合法範圍', n30.frames.length > 0 && n30.frames.every(inRange), JSON.stringify({ range: [n30.minY, n30.maxY], frames: n30.frames }))
ck('N30 視窗變矮後貼邊 y 被夾到帶底', Math.abs(n30.finalTop - n30.maxY) <= 1, `top ${n30.finalTop} / maxY ${n30.maxY}`)
ck('N30 靜止位置不是量出來的 px 代理:top 是對舞台的 clamp() 表達式', /^clamp\(/.test(n30.finalStyleTop), `top="${n30.finalStyleTop}" right="${n30.finalStyleRight}"`)
// 家 ↔ 貼邊的位置過渡仍在(calc / clamp 之間要能內插):按 Home 回家,逐幀記位置,要有一幀落在兩端之間(固定等 100ms 只取一次,機器忙就讀到終點、誤紅)
await pg.focus(FAB); const fromTop = await shellTop()
await pg.evaluate(() => {
  const tops = window.__homeTops = []
  const read = () => { const s = document.querySelector('[data-placement]'); if (s) tops.push(s.getBoundingClientRect().top - s.offsetParent.getBoundingClientRect().top); if (window.__homeTops === tops) requestAnimationFrame(read) }
  requestAnimationFrame(read)
})
await pg.keyboard.press('Home'); await settle('回家')
const homeFrames = await pg.evaluate(() => { const tops = window.__homeTops; window.__homeTops = null; return tops })
const homeTop = await shellTop()
const homeMids = homeFrames.filter((top) => top > Math.min(fromTop, homeTop) + 2 && top < Math.max(fromTop, homeTop) - 2)
const homeExpect = n30.H - n30.loose - 40
ck('N30 貼邊 → 回家:過渡中有一幀的位置落在兩端之間(calc / clamp 之間仍有內插)', fromTop != null && homeTop != null && homeMids.length > 0, `貼邊 ${fromTop} → 中間 ${homeMids.length} / ${homeFrames.length} 幀 → 家 ${homeTop}`)
ck('N30 回家後 top = 舞台高 − loose − 40(right / top 都由 CSS 變數錨定,不吃 fallback 16)', homeTop != null && Math.abs(homeTop - homeExpect) <= 1 && (await pg.evaluate(() => document.querySelector('[data-placement]').style.right)) === 'var(--layout-space-loose)', `top ${homeTop} / 應 ${homeExpect}`)

// ── P 系列(檔頭):代理回覆的內文,標準 / 寬鬆密度各量一次 ──
for (const density of ['md', 'lg']) {
  await openProse(density)
  const m = await measureProse()
  const got = judgeProse(m, density)
  for (const id of ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']) {
    const mine = got.filter((f) => f.id === id)
    if (id === 'P0' && !mine.length) continue
    ck(`${id} @${density} 代理回覆的內文${id === 'P0' ? '(前提)' : ''}`, mine.length === 0, mine.map((f) => f.msg).join(';') || (id === 'P1' ? `段距 ${m.gaps?.map((g) => g.gap).join(' / ')}` : ''))
  }
}

printOut(); console.log(fail?`\n✗ ${fail} 項未通過`:'\n✓ 全部通過')
await br.close(); await sv.stop(); process.exit(fail?1:0)
