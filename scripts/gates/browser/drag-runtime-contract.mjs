#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「外層帶原物那一區的主題與密度兩軸,拖影長相與修前就地渲染時相同」 sha:b1a09cc5f017
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「**無意圖不得 commit**：沒有合法 target、仍在 source、等價相鄰位置或未跨越 column midpoint」 sha:b1a09cc5f017
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「**讀屏播報念名稱 + 位置;沒有名稱只念種類 + 位置;永不念內部 id**」 sha:b1a09cc5f017
// @implements packages/design-system/src/components/TreeView/tree-view.spec.md#Drag and Drop 「`draggable` prop 啟用後整列可拖(無 grip handle,整列就是把手),`PointerSensor` 移動超過 `lib/drag-visual.ts` 的 `DRAG_ACTIVATION_DISTANCE_PX` 才算拖曳,區分 click / drag。」 sha:e002fa7369c0
// @implements packages/design-system/src/components/TreeView/tree-view.spec.md#Drag and Drop 「**落點 = 指標底下、看得見的那一列**:被捲動容器裁掉的列不當落點(拖到容器外放開 = 不搬);指標不在任何一列上時看拖影蓋到哪一列,一樣要看得見」 sha:e002fa7369c0
// @implements packages/design-system/src/components/TreeView/tree-view.spec.md#Drag and Drop 「位置隨指標每一步重算,指示線、播報、`onDragEnd` 三者同一個目標(BL-178)」 sha:e002fa7369c0
// ═══════════════════════════════════════════════════════════════════════════
// 拖曳的執行期契約 —— 真滑鼠、真播報
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`lib/drag-announcements.ts`(播報)+ `lib/drag-visual.ts`(啟動門檻)
//        + `ds-canonical/references/drag-canonical.md` 共同 invariant 2「無意圖不得 commit」
//
// 這支閘用**真的滑鼠事件**驗三件先前只能靠靜態掃描的事:
//
//   (C4) **零位移不得啟動拖曳**。按下不動就啟動的話,使用者只想點一下核取方塊,
//        卻會收到 aria-pressed=true 與兩則 assertive 播報。
//        根因是那兩個面板的 DndContext 從來沒傳 `sensors`,吃了 dnd-kit 的零距離預設。
//        **同時驗反面**:超過門檻後拖曳仍要能啟動 —— 否則「修好」只是把功能鎖死。
//
//   (C1) **放回原位必須說「未變更順序」**。dnd-kit 從自己的生命週期播報,
//        不知道我們的守衛已經 return、根本沒重排 —— 那會對螢幕閱讀器宣稱假結果。
//        這是整組拖曳播報最關鍵的一條,而且**只有跑起來才驗得到**。
//
//   (C5) **拖曳中的 ghost 不得進無障礙樹**。overlay 是 source 的 outerHTML 完整複製,
//        連 role 一起複製 → 7 欄的表格在拖曳中會查到 8 個 columnheader。
//
//   (C6) **拖影掛到 body 之後長相跟原物一樣**(2026-12-20,BL-023;drag-canonical.md「共同 invariant」第 1 條):
//        拖影經 lib/drag-overlay-portal.tsx portal 到 body,CSS 繼承改從 <html> 起算,原物那一區的主題與密度拿不到 ——
//        那一支在外層補上 data-theme / data-ui-size / data-layout-space。量法:對話框那一區設成深色 + 寬鬆(兩軸),
//        表格重排後拖起一列,拖影外層帶著三個屬性、拖影列高與字色等於被拖那一列,三個密度變數(--table-row-md 跟 data-ui-size、
//        --field-height-md 跟 data-ui-size、--layout-space-tight 跟 data-layout-space)也等於被拖那一列。
//        同一趟兩面對照:把外層的屬性拿掉,字色與三個密度變數都必須跟著變(否則量具看不出有沒有帶,綠燈是零證據),量完還原。
//        對照組不比列高:拖影那一列的高是表格在 JS 裡量好寫進去的,同一幀拿掉屬性不會變(2026-12-20 第一次跑時讀到 61 → 61);
//        列高照舊比「拖影 = 被拖那一列」。
//
//   (C3) **鍵盤一次按鍵跨一格**,而且**播報要跟真實順序一致**。
//        dnd-kit 預設每按一次只移 25px,欄寬 100–240px → 移一格要按 11 次。
//        第二條抓的是「說已移動但其實沒動」——受控 columnOrder 漏列某一欄時就會這樣。
//
//   (C2b) **拖進另一個資料夾要念那個資料夾**(2026-12-03,BL-184):TreeView 最外層的一項拖進展開的資料夾,
//        放下句 =「已移動項目『Settings』到『Docs』底下,第 3 項,共 3 項」(DragOutcome.destination 的 `{ parent }`;tree-view.tsx treeDropDestination;
//        2026-12-06 BL-250 乙起與鍵盤移入 / 移出、DataTable 樹狀搬移同一句 movedToParent,修前念「到『Docs』」)。
//
//   (C7) **TreeView 的落點 = 指標底下、看得見的那一列**(BL-178;drag-canonical.md「共同 invariant」第 5 條):
//        (a) 樹放在會捲動的容器裡,拖到容器下緣外放開 → 沒有落點、順序不變(修前落在被裁掉、看不到的那一列,指示線也畫在容器外);
//        (b) 由上往下拖到資料夾列的正中 → 放進去(修前只在換列那一刻算一次位置,往下進來永遠停在「之前」);
//        (c) 拖到展開資料夾最後一項的下半、指標收到最外層 → 落在資料夾之後(指示線、播報與真的落點同一個)。
//        對照組:同一趟把捲動容器放開(看得到那一列)再拖到同一個位置,必須有落點 —— 否則 (a) 的綠燈可能只是拖曳沒啟動。
//
// 為什麼用「播報有沒有出現」當拖曳啟動的證明,而不用 `aria-pressed`:
// 那個屬性在拖曳結束後就被清掉,拿它做事後斷言會量到 null 而誤判(2026-09-07 踩過)。
//
// 抓拖曳目標時注意:DataTable 第一顆表頭是**鎖定欄**(`data-column-locked`,不可拖),
// 必須抓有 `aria-roledescription` 的那種,否則「拖了沒事」會被誤判成通過(也踩過)。
//
// **story 沒渲染出來 = 儀器失效(exit 1,訊息標 INSTRUMENT-FAIL),不是產品裁決**(2026-09-25,M37):
// 每則 story 經 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)開啟 —— 等 Storybook 回報渲染完成、
// 通過 render-health、要操作的元素出現、版面連續靜止 SETTLE_FRAMES 個影格,才開始拖。取代原本的 networkidle + 固定睡
// 500–600ms。等不到 → 點名 story、附同源 404,exit 1(不用 2:gate meta-test 的約定裡 2 = 缺前置 → 略過)。
// 面板也一樣:原本點開後固定睡 500ms 再找拖曳把手,找不到就印「略過」放行 —— 慢的機器上欄位顯示面板那 6 條會整組
// 靜默不驗。現在先等面板本身出現;欄位顯示面板沒有把手 = 紅。排序面板在這則 story 沒有任何排序條件(只有「加排序」鈕,
// 2026-09-25 實測 0 個把手),所以它的 0 個把手是**確定的**,照舊不驗,但會印出理由(不是「沒量到」)。
//
// Run: `node scripts/gates/browser/drag-runtime-contract.mjs`

import { statSync } from 'node:fs'
import { join } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { launchBrowserOrSkip, openStory, StoryRenderInstrumentError, requireFreshStorybookBuild } from '../../lib/launch-browser.mjs'
const S=join(process.cwd(),'storybook-static')
// stale-build 守衛:量到舊 DOM = 假綠
// 建置存在、且不比被驗的原始碼舊:lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
requireFreshStorybookBuild(S, ['packages/design-system/src/lib/drag-announcements.ts','packages/design-system/src/lib/drag-visual.ts',
                               'packages/design-system/src/lib/drag-overlay-portal.tsx', // C6 拖影的住處(2026-12-20,BL-023)
                               'packages/design-system/src/lib/drag-sortable-list.ts', // 面板的感測器與把手接線(2026-11-29 收成一份)
                               'packages/design-system/src/components/SortableList/sortable-list.tsx', // 面板的清單本身(0.1.0-beta.160 收成元件,BL-078)
                               'packages/design-system/src/components/DataTable/data-table.tsx',
                               'packages/design-system/src/components/TreeView/tree-view.tsx',
                               'packages/design-system/src/components/DataTable/data-table-column-visibility-panel.tsx'])
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server=await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const B=server.origin
// 失敗時一併印同源 404 帳本:不讓「儀器沒拿到檔」被讀成「元件沒渲染」
const report404=()=>{ if(server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
// 起不了 Chromium → SKIPPED-ENV exit 0(行為照舊;啟動參數改由 lib/launch-browser.mjs 單一來源提供,不再自己寫一份)
const br = await launchBrowserOrSkip()
const out=[]; let fail=0
const ck=(t,p,d='')=>{out.push(`${p?'✓':'✗'} ${t}${d?' | '+d:''}`); if(!p)fail++}
// 開 story 後要求版面連續靜止幾個影格才開始量把手 / 表頭 / 樹節點的座標
const SETTLE_FRAMES = 10
let instrumentFailure = null
try {
  const pg=await br.newPage({viewport:{width:1600,height:1000}})
  const live = () => pg.evaluate(()=>[...document.querySelectorAll('[aria-live]')].map(n=>({l:n.getAttribute('aria-live'),t:(n.textContent||'').trim()})).filter(x=>x.t))
  // 開一則 story 並證明它真的渲染完成(見檔頭);waitFor = 接下來要操作的元素本身
  const open = (id, waitFor) => openStory(pg, `${B}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor, settleFrames: SETTLE_FRAMES, notFound: server.notFound })

  // expectHandles:這則 story 裡該面板有沒有可拖的列。排序面板 = false:story 沒設排序條件(見檔頭),0 個把手是確定的。
  for (const [panel, label, expectHandles] of [['欄位顯示','欄位顯示面板',true], ['排序','排序面板',false]]) {
    await open('design-system-components-datatable-展示--with-bulk-actions', `button[aria-label="${panel}"]`)
    const trigger = await pg.$(`button[aria-label="${panel}"]`)
    if(!trigger){ ck(`C4 ${label}:找得到觸發鈕`, false); continue }
    await trigger.click()
    // 等面板本身出現(不是固定睡眠);出現之後的 500ms 是等開啟動畫跑完,把手座標才是停下來的值
    const opened = await pg.waitForSelector('[role="dialog"] [data-slot="surface-body"]', { timeout: 10000 }).then(() => true, () => false)
    if(!opened){ ck(`C4 ${label}:點觸發鈕後面板有打開`, false, '10 秒內沒出現 [role=dialog] 的 surface-body'); continue }
    await pg.waitForTimeout(500)
    const handle = await pg.$('[role="dialog"] [aria-label="拖曳重排"]')
    if(!handle){
      if (expectHandles) ck(`C4 ${label}:面板裡有拖曳把手`, false, '面板已開啟但 0 個 [aria-label="拖曳重排"]')
      else out.push(`… ${label}:0 個拖曳把手 —— 這則 story 沒有排序條件,沒有可拖的列(確定性,不是沒量到)`)
      continue
    }
    const box = await handle.boundingBox()
    const cx = box.x+box.width/2, cy = box.y+box.height/2

    // (1) 零位移:按下、不動、放開 → 不得啟動拖曳、不得播報
    // 以下各段滑鼠 / 鍵盤之間的短暫等待都是「元素早已在畫面上」之後的互動節拍:讓 dnd-kit 感測器處理事件、播報寫進 live region
    await pg.mouse.move(cx, cy); await pg.mouse.down(); await pg.waitForTimeout(250) // 按住不動 250ms:給感測器(錯誤地)啟動的機會
    const zeroPressed = await pg.evaluate(()=>document.querySelector('[aria-label="拖曳重排"]')?.getAttribute('aria-pressed'))
    const zeroLive = await live()
    await pg.mouse.up(); await pg.waitForTimeout(150) // 等放開後的狀態清掉
    ck(`C4 ${label}:零位移不得啟動拖曳`, zeroPressed !== 'true', `aria-pressed=${zeroPressed}`)
    ck(`C4 ${label}:零位移不得播報`, zeroLive.length === 0, JSON.stringify(zeroLive))

    // (2) 超過門檻(移 20px)→ 必須啟動,證明門檻不是把功能鎖死
    await pg.mouse.move(cx, cy); await pg.mouse.down()
    for (const dy of [3, 10, 20, 40]) { await pg.mouse.move(cx, cy+dy, {steps:3}); await pg.waitForTimeout(70) }
    const movedLive = await live()
    // 用「播報有沒有出現」當拖曳啟動的證明,不用 aria-pressed —— 那個屬性在拖曳結束後就被清掉,
    // 拿它當事後斷言會量到 null 而誤判(2026-09-07 踩過)。
    ck(`C4 ${label}:超過門檻後拖曳仍可啟動(門檻沒把功能鎖死)`,
       movedLive.some(x=>/提起|移到|不在可放置/.test(x.t)), JSON.stringify(movedLive).slice(0,140))
    ck(`C4 ${label}:播報是繁中`, movedLive.length>0 && movedLive.every(x=>/[\u4e00-\u9fff]/.test(x.t)), JSON.stringify(movedLive).slice(0,140))
    await pg.mouse.up(); await pg.waitForTimeout(250) // 等放下後的結果播報寫入
    const endLive = await live()
    ck(`C4 ${label}:放開後有結果播報`, endLive.some(x=>/已移動|未變更/.test(x.t)), JSON.stringify(endLive).slice(0,140))

    // (3) C1 的核心:拉起來又放回原位 → 必須說「未變更順序」,不得謊稱成功
    await pg.mouse.move(cx, cy); await pg.mouse.down()
    for (const dy of [3, 10, 20]) { await pg.mouse.move(cx, cy+dy, {steps:3}); await pg.waitForTimeout(60) }
    await pg.mouse.move(cx, cy, {steps:5}); await pg.waitForTimeout(120)
    await pg.mouse.up(); await pg.waitForTimeout(300) // 等「未變更順序」播報寫入
    const noopLive = await live()
    ck(`C1 ${label}:放回原位必須說「未變更順序」,不得謊稱已移動`,
       noopLive.some(x=>/未變更順序/.test(x.t)), JSON.stringify(noopLive).slice(0,140))
  }

  // ── C5:拖曳中的 ghost 不得進無障礙樹 ──
  await open('design-system-components-datatable-展示--column-reorder', '[role="columnheader"][data-column-id][aria-roledescription]')
  const beforeN = await pg.evaluate(()=>document.querySelectorAll('[role="columnheader"]').length)
  // 第一顆是鎖定欄,要抓有 aria-roledescription 的
  const dragHdr = await pg.$('[role="columnheader"][data-column-id][aria-roledescription]')
  if (!dragHdr) ck('C5 找得到可拖曳表頭', false)
  else {
    const hb = await dragHdr.boundingBox()
    await pg.mouse.move(hb.x+hb.width/2, hb.y+hb.height/2); await pg.mouse.down()
    for (const dx of [3,12,30,80,140]) { await pg.mouse.move(hb.x+hb.width/2+dx, hb.y+hb.height/2, {steps:4}); await pg.waitForTimeout(60) }
    const during = await pg.evaluate(()=>{
      const ov=document.querySelector('[class*="bg-surface-raised"][class*="pointer-events-none"]')
      return { started: !!ov, ah: ov?ov.getAttribute('aria-hidden'):null,
        dom: document.querySelectorAll('[role="columnheader"]').length,
        at: [...document.querySelectorAll('[role="columnheader"]')].filter(e=>!e.closest('[aria-hidden="true"]')).length }
    })
    await pg.mouse.up(); await pg.waitForTimeout(200) // 等放下後 ghost 卸載
    ck('C5 前提:拖曳真的啟動了(否則以下數字是假綠)', during.started, JSON.stringify(during))
    ck('C5 ghost 掛了 aria-hidden', during.ah==='true', String(during.ah))
    ck('C5 AT 看得見的 columnheader 數量不變', during.at===beforeN, `平常 ${beforeN} / 拖曳中 AT 可見 ${during.at}(DOM 含 ghost ${during.dom})`)
  }

  // ── C6:拖影帶原物那一區的主題與密度(見檔頭)──
  {
    const ROW_SEL = '[role="dialog"] [data-datatable-hscroll] [role="row"]'
    await open('design-system-components-datatable-展示--row-drag-in-dialog', ROW_SEL)
    // 被拖那一列(第二個資料列)的列高與第二格的字色
    const sourceLook = () => pg.evaluate((sel) => {
      const rows = [...document.querySelectorAll(sel)].filter((x) => x.querySelector('[role="gridcell"],[role="cell"]'))
      const r = rows[1]; if (!r) return null
      const cell = r.querySelectorAll('[role="gridcell"],[role="cell"]')[1] ?? r
      const b = r.getBoundingClientRect()
      const cs = getComputedStyle(cell)
      return { h: Math.round(b.height), color: cs.color, vars: ['--table-row-md', '--field-height-md', '--layout-space-tight'].map((v) => cs.getPropertyValue(v).trim()), x: b.x, y: b.y, w: b.width }
    }, ROW_SEL)
    const before = await sourceLook()
    await pg.evaluate(() => { const d = document.querySelector('[role="dialog"][data-state="open"]'); d.setAttribute('data-theme', 'dark'); d.setAttribute('data-ui-size', 'lg'); d.setAttribute('data-layout-space', 'lg') })
    // 等表格照新密度重排(列高變了才往下;等不到 = 這一區的密度沒影響列高,量不到「有沒有帶密度」)
    const relaid = await pg.waitForFunction(({ sel, h }) => {
      const rows = [...document.querySelectorAll(sel)].filter((x) => x.querySelector('[role="gridcell"],[role="cell"]'))
      return rows[1] && Math.round(rows[1].getBoundingClientRect().height) !== h
    }, { sel: ROW_SEL, h: before?.h }, { timeout: 10_000, polling: 'raf' }).then(() => true, () => false)
    await pg.waitForTimeout(150)
    const src = await sourceLook()
    ck('C6 前提:對話框那一區改成深色 + 寬鬆後,被拖那一列的列高與字色都變了', !!(before && src && relaid && src.color !== before.color), `列高 ${before?.h} → ${src?.h};字色 ${before?.color} → ${src?.color}`)
    if (src) {
      await pg.mouse.move(src.x + Math.min(src.w, 600) / 2, src.y + src.h / 2)
      const handle = await pg.waitForSelector('[data-row-drag-handle]', { state: 'visible', timeout: 10_000 }).then((h) => h.boundingBox(), () => null)
      if (!handle) ck('C6 找得到列拖曳把手', false)
      else {
        const sx = handle.x + handle.width / 2, sy = handle.y + handle.height / 2
        await pg.mouse.move(sx, sy); await pg.mouse.down()
        for (const [dx, dy] of [[0, 4], [0, 12], [10, 30], [40, 60]]) { await pg.mouse.move(sx + dx, sy + dy, { steps: 3 }); await pg.waitForTimeout(60) }
        const look = await pg.evaluate(() => {
          const ghost = document.querySelector('.lifted-item[aria-hidden="true"]')
          const portal = ghost?.closest('[data-drag-overlay-portal]')
          if (!ghost || !portal) return { ghost: !!ghost, portal: !!portal }
          const read = () => {
            const row = ghost.querySelector('[role="row"]') ?? ghost
            const cell = row.querySelectorAll('[role="gridcell"],[role="cell"]')[1] ?? row
            const cs = getComputedStyle(cell)
            return { h: Math.round(row.getBoundingClientRect().height), color: cs.color, vars: ['--table-row-md', '--field-height-md', '--layout-space-tight'].map((v) => cs.getPropertyValue(v).trim()) }
          }
          const attrs = Object.fromEntries(['data-theme', 'data-ui-size', 'data-layout-space'].map((a) => [a, portal.getAttribute(a)]))
          const withAttrs = read()
          // 兩面對照:拿掉外層補上的屬性(與跟著主題重新解析的字色)→ 列高與字色都必須跟著變;量完還原
          const cls = portal.className
          for (const a of Object.keys(attrs)) portal.removeAttribute(a)
          portal.className = 'contents'
          const without = read()
          for (const [a, v] of Object.entries(attrs)) if (v != null) portal.setAttribute(a, v)
          portal.className = cls
          return { ghost: true, portal: true, underBody: portal.parentElement === document.body, attrs, withAttrs, without }
        })
        await pg.mouse.up(); await pg.waitForTimeout(200)
        ck('C6 前提:拖曳真的啟動、拖影外層 [data-drag-overlay-portal] 在', !!(look.ghost && look.portal), JSON.stringify(look).slice(0, 160))
        if (look.portal) {
          ck('C6 拖影外層掛在 body 底下', look.underBody, '')
          ck('C6 拖影外層帶原物那一區的 data-theme / data-ui-size / data-layout-space', look.attrs['data-theme'] === 'dark' && look.attrs['data-ui-size'] === 'lg' && look.attrs['data-layout-space'] === 'lg', JSON.stringify(look.attrs))
          ck('C6 拖影列高 = 被拖那一列', Math.abs(look.withAttrs.h - src.h) <= 1, `拖影 ${look.withAttrs.h} / 原列 ${src.h}`)
          ck('C6 拖影字色 = 被拖那一列', look.withAttrs.color === src.color, `拖影 ${look.withAttrs.color} / 原列 ${src.color}`)
          ck('C6 拖影的三個密度變數 = 被拖那一列(--table-row-md / --field-height-md / --layout-space-tight)', look.withAttrs.vars.join('|') === src.vars.join('|') && src.vars.every(Boolean), `拖影 ${look.withAttrs.vars.join(' / ')};原列 ${src.vars.join(' / ')}`)
          ck('C6 對照組:拿掉外層屬性時拖影的字色與三個密度變數都跟著變(量具看得出每一個屬性有沒有帶)',
            look.without.color !== src.color && look.without.vars.every((v, i) => v !== src.vars[i]),
            `拿掉後 字色 ${look.without.color}、密度變數 ${look.without.vars.join(' / ')}(原列 ${src.vars.join(' / ')});列高 ${look.without.h}(不比,見檔頭)`)
        }
      }
    }
  }

  // ── C3:鍵盤重排 —— 一次一格,而且播報要跟真實順序一致 ──
  {
    const order = () => pg.evaluate(() => [...document.querySelectorAll('[role="columnheader"][data-column-id]')]
      .filter(h => !h.closest('[aria-hidden="true"]'))   // 排除 DragOverlay 的 ghost,否則會多算一欄
      .map(h => h.dataset.columnId).join(','))
    for (const n of [1, 3]) {
      await open('design-system-components-datatable-展示--column-reorder', '[role="columnheader"][data-column-id][aria-roledescription]')
      const before = await order()
      const focused = await pg.evaluate(() => {
        // 第一顆是鎖定欄,要抓有 aria-roledescription 的
        const h = document.querySelector('[role="columnheader"][data-column-id][aria-roledescription]')
        if (!h) return null; h.focus(); return h.dataset.columnId })
      if (!focused) { ck('C3 找得到可用鍵盤拖曳的表頭', false); break }
      await pg.keyboard.press('Space'); await pg.waitForTimeout(200)
      for (let i = 0; i < n; i++) { await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(140) }
      await pg.keyboard.press('Space'); await pg.waitForTimeout(400) // 等放下後的重排 commit 與結果播報
      const after = await order()
      const endLive = await live()
      const beforeArr = before.split(','), afterArr = after.split(',')
      const moved = afterArr.indexOf(focused) - beforeArr.indexOf(focused)
      // 一次按鍵 = 跨一格。沒有這條的話,dnd-kit 預設每次只移 25px,欄寬 100–240px
      // 意味著「移一格要按 11 次」—— 能操作但沒人會用(2026-09-07 實測)。
      ck(`C3 ArrowRight×${n} 應該正好移動 ${n} 格`, moved === n, `『${focused}』移了 ${moved} 格:${after}`)
      // 播報必須與真實順序一致 —— 「說已移動但其實沒動」正是 C1 那類謊報
      const claimsMoved = endLive.some(x => /已移動/.test(x.t))
      ck(`C3 ArrowRight×${n} 播報與真實順序一致`, claimsMoved === (after !== before), JSON.stringify(endLive))
    }
  }

  // ── C2:TreeView 指標拖曳也要有繁中播報(先前實測整趟是空字串)──
  {
    await open('design-system-components-treeview-展示--drag-and-drop', '[data-tree-row]')
    const item = await pg.$('[data-tree-row]')
    if (!item) ck('C2 找得到可拖曳的樹節點', false)
    else {
      const b = await item.boundingBox()
      await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      await pg.mouse.down()
      for (const dy of [3, 12, 30, 60]) { await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + dy, {steps:4}); await pg.waitForTimeout(70) }
      const mid = await live()
      await pg.mouse.up(); await pg.waitForTimeout(300) // 等放下後的結果播報寫入
      const end = await live()
      // 先前的症狀:整趟拖曳下來 live region 維持空字串(繁中那份只有鍵盤路徑在寫,
      // 指標路徑走 dnd-kit 英文預設,而那份預設寫進的是 dnd-kit 自己的 region)
      ck('C2 TreeView 指標拖曳中有繁中播報', mid.some(x => /[\u4e00-\u9fff]/.test(x.t)), JSON.stringify(mid).slice(0,140))
      ck('C2 TreeView 放開後有結果播報', end.some(x => /已移動|未變更|已取消/.test(x.t)), JSON.stringify(end).slice(0,140))
    }
  }

  // ── C2b:TreeView 指標拖進另一個資料夾 → 放下句念那個資料夾(2026-12-03,BL-184;lib/drag-announcements.ts DragOutcome.destination)──
  // 「Settings」(最外層)拖到「Docs」(展開的資料夾)列的正中 = 放進去,接在 2 個子項之後:第 3 項,共 3 項
  {
    await open('design-system-components-treeview-展示--drag-and-drop', '[data-tree-row]')
    const rowBox = (text) => pg.evaluate((text) => {
      const row = [...document.querySelectorAll('[data-tree-row]')].find((r) => (r.textContent || '').trim() === text)
      if (!row) return null
      const b = row.getBoundingClientRect()
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    }, text)
    const from = await rowBox('Settings')
    const to = await rowBox('Docs')
    if (!from || !to) ck('C2b 找得到「Settings」與「Docs」兩列', false, JSON.stringify({ from, to }))
    else {
      await pg.mouse.move(from.x, from.y)
      await pg.mouse.down()
      for (const f of [0.05, 0.3, 0.6, 0.9, 1]) { await pg.mouse.move(from.x, from.y + (to.y - from.y) * f, { steps: 4 }); await pg.waitForTimeout(70) }
      await pg.mouse.up(); await pg.waitForTimeout(300)
      const end = await live()
      ck('C2b TreeView 拖進資料夾 → 放下句念「到『Docs』底下」與位置', end.some(x => x.t === '已移動項目『Settings』到『Docs』底下,第 3 項,共 3 項'), JSON.stringify(end).slice(0, 160))
    }
  }

  // ── C7:TreeView 的落點 = 指標底下、看得見的那一列(BL-178)──
  {
    const treeRows = () => pg.evaluate(() => [...document.querySelectorAll('[data-tree-row]')].map((r) => {
      const b = r.getBoundingClientRect()
      return { text: (r.textContent || '').trim(), id: r.dataset.treeRow, level: Number(r.getAttribute('aria-level') ?? 1), left: b.left, x: b.left + b.width / 2, top: b.top, y: b.top + b.height / 2, h: b.height }
    }))
    const order = async () => (await treeRows()).map((r) => `${r.level}:${r.text}`).join(' / ')
    const dragTo = async (from, x, y) => {
      await pg.mouse.move(from.x, from.y); await pg.mouse.down()
      for (const f of [0.05, 0.3, 0.6, 0.9, 1]) { await pg.mouse.move(from.x + (x - from.x) * f, from.y + (y - from.y) * f, { steps: 4 }); await pg.waitForTimeout(70) }
      const mid = await live()
      await pg.mouse.up(); await pg.waitForTimeout(300)
      return { started: mid.length > 0, end: await live() }
    }
    const storyId = 'design-system-components-treeview-展示--drag-and-drop'
    for (const clipped of [true, false]) {
      await open(storyId, '[data-tree-row]')
      const rows = await treeRows()
      const at = rows.length - 2
      // 外框只留到倒數第二列之前的高度;overflow: hidden 不會自動捲動,落點位置跟看得見的那一次相同
      if (clipped) await pg.evaluate((bottom) => { const box = document.querySelector('[data-tree-row]').closest('[role="treegrid"]').parentElement; box.style.boxSizing = 'border-box'; box.style.height = `${bottom - box.getBoundingClientRect().top}px`; box.style.overflow = 'hidden' }, rows[at].top - rows[at].h)
      const before = await order()
      if (!clipped) {
        await pg.mouse.move(rows[0].x, rows[0].y); await pg.mouse.down(); await pg.waitForTimeout(250); const held = await live(); await pg.mouse.up(); await pg.waitForTimeout(150)
        ck('C7 TreeView 按住不動不算拖曳', held.length === 0, JSON.stringify(held).slice(0, 140))
      }
      const { started, end } = await dragTo(rows[0], rows[at].x, rows[at].y)
      const moved = (await order()) !== before
      ck(`C7 (a) TreeView 拖到${clipped ? '被裁掉的那一列 → 沒有落點、順序不變' : '同一個位置、那一列看得見 → 有落點(對照組)'}`, started && moved === !clipped, JSON.stringify({ started, moved, end }).slice(0, 160))
    }
    await open(storyId, '[data-tree-row]')
    {
      const rows = await treeRows()
      const target = rows.map((r, i) => ({ ...r, i })).filter((r) => r.level === 1 && r.i > 0 && rows[r.i + 1]?.level === 2).at(-1)
      const source = rows.slice(0, target?.i ?? 0).filter((r, i) => rows[i + 1]?.level <= r.level).at(-1)
      if (!source || !target) ck('C7 (b) 找得到資料夾與它上面的一項', false, JSON.stringify(rows).slice(0, 160))
      else {
        const { end } = await dragTo(source, target.x, target.y)
        ck('C7 (b) TreeView 由上往下拖到資料夾正中 → 放進去', end.some((x) => x.t.includes(`到『${target.text}』底下`)), JSON.stringify(end).slice(0, 160))
      }
    }
    await open(storyId, '[data-tree-row]')
    {
      const rows = await treeRows()
      const lastChild = rows.findIndex((r, i) => r.level === 2 && (rows[i + 1]?.level ?? 0) === 1)
      const source = rows.at(-1)
      if (lastChild < 1 || source.level !== 1) ck('C7 (c) 找得到資料夾最後一項', false, JSON.stringify(rows).slice(0, 160))
      else {
        const leaf = rows[lastChild]
        await dragTo(source, leaf.left + 2, leaf.top + leaf.h * 0.8)
        const after = await treeRows()
        const landed = after.findIndex((r) => r.text === source.text)
        ck('C7 (c) TreeView 指標收到最外層 → 落在資料夾之後,跟指示線同一個', after[landed]?.level === 1 && after[landed - 1]?.text === leaf.text, JSON.stringify(after.map((r) => `${r.level}:${r.text}`)).slice(0, 200))
      }
    }
  }
} catch (e) {
  if (!(e instanceof StoryRenderInstrumentError)) { report404(); throw e }
  instrumentFailure = e
}
finally { await br.close(); await server.stop() }

console.log(out.join('\n'))
// 儀器失效優先於任何判定:沒渲染出來的 story 不是「通過」也不是「產品不符」
if (instrumentFailure) {
  console.error(`\n✗ ${instrumentFailure.message}`)
  report404()
  console.error(`  上面 ${out.length} 行是停下之前量到的;其後各項沒有量。`)
  process.exit(1)
}
console.log(fail?`\n✗ ${fail} 項未通過`:'\n✓ 全部通過')
if(fail) report404()
process.exit(fail?1:0)
