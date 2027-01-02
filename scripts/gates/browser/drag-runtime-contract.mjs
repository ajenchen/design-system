#!/usr/bin/env node
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「左右、區間與編輯中的 `Tab` 都照畫面上的欄走(左凍結 → 中間 → 右凍結),不照欄序」
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「外層帶原物那一區的主題與密度兩軸,拖影長相與修前就地渲染時相同」
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#Collision canonical 「**線畫在哪裡,放開就換到哪裡;沒有線,放開就不換。**」
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「**無意圖不得 commit**：沒有合法 target、仍在 source、等價相鄰位置或未跨越 column midpoint」
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「提起句照這一趟怎麼提起的念:用鍵盤提起才教移動與放下的鍵;用指標提起,只念放開放下、Esc 取消(拖著的時候那些鍵沒有作用)。」
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「後兩種只有指標拖曳,永遠是後者;`'grab'` 兩種都行,由呼叫端用 `pickedUpByPointer` 告訴它」
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「一個 `DndContext` 只有一份操作說明:裡面有只能用指標拖的把手(DataTable 的列)時,那顆把手不掛操作說明。」
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「**讀屏播報念名稱 + 位置;沒有名稱只念種類 + 位置;永不念內部 id**」
// @implements packages/design-system/src/components/TreeView/tree-view.spec.md#Drag and Drop 「`draggable` prop 啟用後整列可拖(無 grip handle,整列就是把手),`PointerSensor` 移動超過 `lib/drag-visual.ts` 的 `DRAG_ACTIVATION_DISTANCE_PX` 才算拖曳,區分 click / drag。」
// @implements packages/design-system/src/components/TreeView/tree-view.spec.md#Drag and Drop 「**落點 = 指標底下、看得見的那一列**:被捲動容器裁掉的列不當落點(拖到容器外放開 = 不搬);指標不在任何一列上時看拖影蓋到哪一列,一樣要看得見」
// @implements packages/design-system/src/components/TreeView/tree-view.spec.md#Drag and Drop 「位置隨指標每一步重算,指示線、播報、`onDragEnd` 三者同一個目標(BL-178)」
// @implements packages/design-system/src/components/TreeView/tree-view.spec.md#Drag and Drop 「**拖到一半、來源那一項被刪掉了**(別人刪了它)→ 不搬:不發事件、念「未變更順序」,拖影與指示線跟著收(同 `SortableList`、DataTable)。只是它的資料夾收起來(停住自動展開了別的、產品又一次只開一個)不算,照樣搬」
// @implements packages/design-system/src/components/SortableList/sortable-list.spec.md#A11y 預設 「| 空白鍵 / `Enter` | 把手 | 提起(抓取模式)→ `↑` `↓` 按一下移一格(要捲動才到得了的也是;跳過鎖定的列)→ 空白鍵 / `Enter` 放下;`Esc` 取消(drag-canonical.md invariant 7「小型可排序清單的把手」列) |」
// @implements packages/design-system/ds-canonical/references/drag-canonical.md#共同 invariant 「**拖曳中的 `Esc` 只取消拖曳,不關外層浮層、不動容器自己的 `Esc`**」
// @implements packages/design-system/src/patterns/resize-handle/resize-handle.spec.md#a11y 「拖到一半按 `Esc` = 取消:回到開始拖的尺寸、不發 `onValueCommit`,外層浮層不關;放開前再移也不動」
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
//   (C5b) **表格的欄:線畫在哪裡,放開就換到哪裡;沒有線,放開就不換**(drag-canonical.md「欄的落點」)。
//        修前放開比的是拖影中心、畫線沒有同一道條件:往左拖線一直都在,放開卻多半不換(拖影的左上角貼著指標,中心永遠在指標右邊半欄);
//        C5 只往右拖、也沒有看欄的順序,所以抓不到。凍結的欄夾在欄序中間時另外看有沒有送出換位(換到別區畫面不動)。這裡往左、往右都拖,停在過半與沒過半的地方,每一格比三件事:線在哪一欄哪一側、
//        放開後欄的順序、線有出現 = 順序有變。鍵盤也量(會橫捲的表格往右、往左各移一格,再連按三下):下一欄要捲才到得了時,瀏覽器自己的捲動會打斷換欄,平滑捲會讓連按少移。同 C3b 用 DS 原始碼現場打包,同一趟帶對照組(COLUMN_MUTANTS),各自必須紅。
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
//   (C3b) **小型可排序清單(`SortableList`)同一條:按一下 = 移一格**(sortable-list.spec.md「鍵盤」表)。
//        量四個面:清單本身(含鎖定的列、按 ↓ 再按 ↑ 回原位、頭尾不動)、會捲動的長清單、Tabs「專案檢視分頁」⌄ 面板、DataTable 欄位顯示面板。
//        讀的是每按一下之後「被拖那一列的中心落在原本第幾列」,不讀播報字(停在原位時播報不換字)。
//        不看 storybook-static:DS 原始碼現場打包(scripts/lib/ds-source-harness.mjs)。同一趟帶對照組(SORTABLE_MUTANTS:感測器不給座標函式
//        = 修前 dnd-kit 一下 25px、捲動時不擋瀏覽器預設、原位不算一格、鎖定的列也當落點)—— 各自必須紅,否則這一段的綠燈是零證據。
//
//   (C9) **提起句照這一趟怎麼提起的念**(2026-12-28;drag-canonical.md「共同 invariant」第 7 點):用滑鼠提起念「拖到要放的位置後放開」,用鍵盤提起才教方向鍵、空白鍵、Enter。
//        修前用滑鼠拖列、欄、清單、樹都教鍵盤的鍵,拖著的時候那些鍵沒有作用;列的把手還掛著「按空白鍵或 Enter 提起」,按了沒有反應。
//        量表格的列與欄、可排序清單、樹,中英各一次;同一趟帶對照組(PICKUP_MUTANTS),各自剛好紅它的格。同 C3b 用 DS 原始碼現場打包。
//
//   (C10) **拖到一半、來源那一列被拿掉 → 不搬**(tree-view.spec.md「Drag and Drop」):別人刪了它、放開時還通知產品搬一筆不存在的,拖影也改寫成內部編號。
//        修前樹兩樣都有;SortableList 與 DataTable 本來就不搬。真滑鼠拖樹的一列、從外面拿掉它、放開,看送出什麼、念什麼、拖影與落點線收了沒;
//        同一趟帶「來源還在」與「只是資料夾收起來」(照樣搬一次)那幾格,以及對照組(GONE_MUTANTS)。同 C3b 用 DS 原始碼現場打包。
//
//   (C2b) **拖進另一個資料夾要念那個資料夾**(2026-12-03,BL-184):TreeView 最外層的一項拖進展開的資料夾,
//        放下句 =「已移動項目『Settings』到『Docs』底下，第 3 項，共 3 項」(DragOutcome.destination 的 `{ parent }`;tree-view.tsx treeDropDestination;
//        2026-12-06 BL-250 乙起與鍵盤移入 / 移出、DataTable 樹狀搬移同一句 movedToParent,修前念「到『Docs』」)。
//
//   (C8) **取消之後才放開的那一下不算點擊**(2026-12-25;drag-canonical.md「共同 invariant」第 8 點):拖一列、Esc、隔 200ms 放開,那一列不被選取、不開合。
//        修前(0.1.0-beta.167 也是)會被選取。
//   (C10) **拖到一半按 `Esc` 只取消拖曳**(2026-12-28,BL-1450;drag-canonical.md「共同 invariant」第 8 點):不經拖曳套件、自己追指標的
//        調寬把手(欄寬、側板、AI 面板)與入口鈕,加上走套件的搬欄、分頁、樹、清單。修前調寬不理 Esc、外面的對話框或面板卻關掉;其餘是兩個一起。
//        焦點一律留在拖曳的東西外面(把手不接焦點;Safari 點按鈕也不移焦點,這裡擋掉 mousedown 的預設動作來模擬)。對照組在同一趟。
//   (C7) **TreeView 的落點 = 指標底下、看得見的那一列**(BL-178;drag-canonical.md「共同 invariant」第 5 條):
//        (a) 樹放在會捲動的容器裡,拖到容器下緣外放開 → 沒有落點、順序不變(修前落在被裁掉、看不到的那一列,指示線也畫在容器外);
//        (b) 由上往下拖到資料夾列的正中 → 放進去(修前只在換列那一刻算一次位置,往下進來永遠停在「之前」);
//        (c) 拖到展開資料夾最後一項的下半、指標收到最外層 → 落在資料夾之後(指示線、播報與真的落點同一個)。
//        對照組:同一趟把捲動容器放開(看得到那一列)再拖到同一個位置,必須有落點 —— 否則 (a) 的綠燈可能只是拖曳沒啟動。
//        (d) 拖回原位 → 沒有指示線、順序不變、念「未變更順序」(修前有指示線,還念「已移動」);對照組:多拖半列就會換。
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
//      `--sortable-only [--root=<dir>]`:只跑 (C3b),不需要 storybook 建置(本機改 SortableList / lib/drag-sortable-list.ts 時用;
//      範圍內最新依賴的 lane 用 `--root` 量那棵樹;CI 另跑完整的)
//      `--columns-only [--root=<dir>]`:只跑 (C5b),同樣不需要 storybook 建置(本機改欄拖曳時用)
//      `--escape-only [--root=<dir>]`:只跑 (C10),同樣不需要 storybook 建置(本機改調寬把手、入口鈕、Esc 時用)
//      `--pickup-only [--root=<dir>]`:只跑 (C9),同樣不需要 storybook 建置(本機改播報時用)

import { join } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { closeBrowserBetweenRounds, launchBrowserOrSkip, openStory, StoryRenderInstrumentError, requireFreshStorybookBuild, INSTRUMENT_FAIL_MARKER, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { InstrumentError, bundleDsHarness, compileDsCss, makeDriver, mountHarness, mutantFor, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

// ── (C10) 拖到一半按 Esc 只取消拖曳(見檔頭)──
const ESCAPE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { AgentPanel } from '@/design-system/components/AgentPanel/agent-panel'
import { AgentFabDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { AppShell, AppShellAside } from '@/design-system/components/AppShell/app-shell'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
import { SortableList, SortableListItem } from '@/design-system/components/SortableList/sortable-list'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { TreeItem, TreeView } from '@/design-system/components/TreeView/tree-view'
const w = window as any
const say = (what: string) => (...args: any[]) => { w.__told.push([what, ...args.filter((v) => typeof v !== 'object')].join(' ')) }
const COLS: any = ['工單', '負責人', '狀態'].map((h, i) => ({ id: 'c' + i, accessorKey: 'c' + i, header: h, size: 160 }))
const ROWS = [0, 1, 2].map((r) => ({ id: 'r' + r, c0: '工單' + r, c1: '陳小美', c2: '進行中' }))
const rowId = (r: any) => r.id
const table = () => <DataTable columns={COLS} data={ROWS} getRowId={rowId} enableColumnResize onColumnResize={say('欄寬')} />
const rowNameOfId = (id: string) => id
const buttonsOutside = () => [...document.querySelectorAll('[data-case] button')] as HTMLElement[]
const In = ({ children }: any) => { const [open, set] = React.useState(true); return <Dialog open={open} onOpenChange={(v) => { say('關對話框')(); set(v) }}><DialogContent persistentElements={buttonsOutside} onEscapeKeyDown={say('對話框收到 Esc')}><DialogHeader><DialogTitle>編輯工單</DialogTitle></DialogHeader><DialogBody><input data-focus aria-label="名稱" />{children}</DialogBody></DialogContent></Dialog> }
const CASES: any = {
  column: () => <In>{table()}</In>,
  page: table,
  move: () => <In><DataTable columns={COLS} data={ROWS} getRowId={rowId} enableColumnReorder onColumnReorder={say('搬欄')} /></In>,
  tabs: () => <In><Tabs defaultValue="全部"><TabsList aria-label="檢視" enableReorder onReorder={say('換分頁')}>{['全部', '進行中', '已結案'].map((v) => <TabsTrigger key={v} value={v}>{v}</TabsTrigger>)}</TabsList></Tabs></In>,
  tree: () => <In><TreeView aria-label="專案文件" draggable onDragEnd={say('搬項目')}>{['需求', '設計', '上線'].map((v) => <TreeItem key={v} id={v} label={v} />)}</TreeView></In>,
  list: () => <In><SortableList items={['任務', '狀態', '期限']} onReorder={say('換序')} getItemName={rowNameOfId} itemKind="column">{['任務', '狀態', '期限'].map((v) => <SortableListItem key={v} id={v} dragHandleLabel={'重排' + v}>{v}</SortableListItem>)}</SortableList></In>,
  panel: () => <div style={{ position: 'relative', display: 'flex', width: 500, height: 600 }}><div style={{ flex: 1 }}>工單清單</div><AgentPanel hostMinWidth={400} onWidthCommit={say('面板寬')} onClose={say('關面板')}><input data-focus aria-label="問助理" /></AgentPanel></div>,
  aside: () => <div style={{ width: 1200, height: 600 }}><AppShell mainMinWidth={400} asideOpen onAsideOpenChange={say('關側板')} aside={<AppShellAside title="工單細節" onWidthCommit={say('側板寬')}><input data-focus aria-label="備註" /></AppShellAside>}>工單清單</AppShell></div>,
  fab: () => <div style={{ position: 'fixed', inset: 0 }}><AgentFabDock onPlacementChange={say('入口鈕換位置')} onClick={say('開面板')} /><In /></div>,
}
const root = createRoot(document.getElementById('root')!)
let n = 0
w.__show = (id: string) => { w.__told = []; root.render(<TooltipProvider key={n++}><div data-case={id}>{CASES[id]()}</div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`
const HANDLE = '[role="separator"][aria-valuenow]', DIALOG_ESCAPE = ['對話框收到 Esc', '關對話框']
const ESCAPE_ROWS = [
  { id: 'column', what: '對話框裡拖欄寬', at: HANDLE, by: [60, 0], next: DIALOG_ESCAPE },
  { id: 'page', what: '頁面上拖欄寬', at: HANDLE, by: [60, 0], next: [], back: true },
  { id: 'panel', what: '蓋在頁面上的 AI 面板拖寬', at: HANDLE, by: [-40, 0], next: ['關面板'] },
  { id: 'aside', what: '側板拖寬', at: HANDLE, by: [-60, 0], next: [] },
  { id: 'fab', what: '對話框開著,拖 AI 入口鈕', at: '[data-case] button[aria-haspopup="menu"]', by: [-160, -160], next: DIALOG_ESCAPE },
  { id: 'move', what: '對話框裡搬欄', at: '[role="columnheader"][data-column-id="c0"]', by: [200, 0], next: DIALOG_ESCAPE },
  { id: 'tabs', what: '對話框裡搬分頁', at: '[role="tab"]', by: [60, 0], next: DIALOG_ESCAPE },
  { id: 'tree', what: '對話框裡搬樹的項目', at: '[data-tree-row]', by: [0, 40], next: DIALOG_ESCAPE },
  { id: 'list', what: '對話框裡搬清單的列', at: '[data-sortable-list-handle]', by: [0, 40], next: DIALOG_ESCAPE },
].map(({ id, what, at, by, next, back }) => ({ id, group: ['move', 'tabs', 'tree', 'list'].includes(id) ? 'drag' : 'size', show: id, what: `${what}到一半按 Esc → 回到原來的樣子、不通知,外面不關;放開前再移也不動;再按一次才輪到外面${back ? ';拖回原點放開也不通知' : ''}`,
  run: async ({ page, d }) => {
    const focus = page.locator('[data-focus]'), read = () => page.evaluate((at) => { const el = document.querySelector(at), r = el?.getBoundingClientRect(); return { is: el ? `${el.getAttribute('aria-valuenow')} ${Math.round(r.x)},${Math.round(r.y)}` : '不見了', told: window.__told.splice(0) } }, at)
    await d.settle(); if (await focus.count()) await focus.focus()
    await page.evaluate(() => { document.onmousedown = (e) => { if (!e.target.closest('input')) e.preventDefault() } })
    const was = await read(), box = await page.locator(at).first().boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2, bad = []
    const to = async (part) => { await page.mouse.move(x + by[0] * part, y + by[1] * part, { steps: 6 }); await d.settle() }
    const same = async (when, told = []) => { const now = await read(); if (now.is !== was.is || now.told.join() !== told.join()) bad.push(`${when}:${now.is}(原本 ${was.is})、收到「${now.told.join('、')}」`) }
    await page.mouse.move(x, y); await page.mouse.down(); await to(1)
    if ((await read()).is === was.is && !await page.evaluate(() => /已提起|移到|可放置/.test([...document.querySelectorAll('[data-drag-live-region]')].map((el) => el.textContent).join('')))) throw new InstrumentError(`${what}沒有拖動`)
    await page.keyboard.press('Escape'); await d.settle(); await same('按 Esc')
    await to(1.5); await same('再移')
    await page.mouse.up(); await d.settle(); await same('放開')
    await page.mouse.move(2, 2); await d.settle()
    if (back) { await page.mouse.move(x, y); await page.mouse.down(); await to(1); await to(0); await page.mouse.up(); await d.settle(); await same('拖回原點放開') }
    await page.keyboard.press('Escape'); await d.settle()
    const told = await page.evaluate(() => window.__told.splice(0)); if (told.join() !== next.join()) bad.push(`第二次 Esc 收到「${told.join('、')}」`)
    return [!bad.length, bad.join(' | ') || '都對']
  } }))
const RESIZE = 'patterns/resize-handle/resize-handle.tsx', ESCAPE = 'lib/overlay-escape.ts'
const ESCAPE_MUTANTS = [
  { id: 'drag-no-hold', group: 'drag', what: '走套件的拖曳不收下 Esc(修前:焦點在容器外就找不到)', file: 'lib/drag-announcements.ts', red: ['move', 'tabs', 'tree', 'list'], apply: (s) => replaceOnce(s, /dragging \? holdEscapeForDrag\(\) : undefined/, 'undefined') },
  { id: 'resize-ignores-escape', group: 'size', what: '調寬把手不理 Esc(修前)', file: RESIZE, red: ['column', 'page', 'panel', 'aside'], apply: (s) => replaceOnce(s, /const release = holdEscapeForDrag\(\(\) => \{/, 'const release = () => {}; void (() => {') },
  { id: 'resize-moves-on', group: 'size', what: '取消之後放開前再移,尺寸又跟著動', file: RESIZE, red: ['column', 'page', 'panel', 'aside'], apply: (s) => replaceOnce(s, / \|\| cancelled\) return\n/, ') return\n') },
  { id: 'never-released', group: 'size', what: '拖完還一直收著 Esc,對話框再也關不掉', file: RESIZE, red: ['column', 'page', 'panel', 'fab'], apply: (s) => replaceOnce(s, /release\(\); setDragging\(false\)/, 'setDragging(false)') },
  { id: 'table-keeps-width', group: 'size', what: '欄寬回到原點卻多記一筆,通知一次(修前拖回原點就會)', file: 'components/DataTable/data-table.tsx', red: ['column', 'page'], apply: (s) => replaceOnce(s, /if \(before && liveColumnResizeRef\.current\) table\.setColumnSizing\(before\)/, '') },
  { id: 'fab-own-key', group: 'size', what: '入口鈕自己聽 Esc、沒有收下(修前)', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['fab'], apply: (s) => replaceOnce(s, /release = holdEscapeForDrag\(onEscape\)/, "window.addEventListener('keydown', onEscape, { once: true })") },
  { id: 'dialog-told', group: 'size', what: '拖曳用掉的那一下,對話框還是通知產品', file: ESCAPE, red: ['column', 'fab'], apply: (s) => replaceOnce(s, /\n {4}if \(notEscapeForLayers\(event\)\) return\n {4}const content/, '\n    const content') },
  { id: 'panel-takes-it', group: 'size', what: 'AI 面板比拖曳先收到 Esc、把自己關掉', file: ESCAPE, red: ['panel'], apply: (s) => replaceOnce(s, /if \(notEscapeForLayers\(event\)\) return\n {6}const region/, "if (event.key !== 'Escape') return\n      const region") },
]
// 不在這裡開始:快按那幾格(FAST_ROWS)要先單獨量完。這一段、(C3b / C5b / C9 / C10) 各段、主段各開各的瀏覽器,同時跑;結果在檔尾照原順序收
const startEscape = () => runSourceRows({ name: 'drag-escape', harness: ESCAPE_HARNESS, rows: ESCAPE_ROWS, mutants: ESCAPE_MUTANTS, selftest: true, lanes: 4 })
if (process.argv.includes('--escape-only')) process.exit(await startEscape())

// ── (C3b) 小型可排序清單:按一下 = 移一格(見檔頭)──
const SORTABLE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { SortableList, SortableListItem } from '@/design-system/components/SortableList/sortable-list'
import { TreeItem, TreeView } from '@/design-system/components/TreeView/tree-view'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { EN_US_LABELS } from '@/design-system/lib/i18n/en-us'
import * as tabsStories from '@/design-system/components/Tabs/tabs.stories'
import * as tableStories from '@/design-system/components/DataTable/data-table.stories'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { dropIndicatorColumn } from '@/design-system/lib/drag-visual'

window.__columnLine = { before: dropIndicatorColumn.pseudoBefore.split(' '), after: dropIndicatorColumn.pseudoAfter.split(' ') }
window.__reorders = []
const NAMES = ['任務', '負責人', '截止日', '優先順序', '狀態', '標籤']
function Fields({ names, locked = [], height }) {
  const [order, setOrder] = React.useState(names)
  window.__order = order
  const lockedRow = (name) => <SortableListItem key={name} id={name} locked dragHandleLabel="拖曳重排">{name}</SortableListItem>
  return (
    <div style={{ width: 280, height, overflowY: height ? 'auto' : undefined }}>
      <SortableList items={order} onReorder={(next) => setOrder(next)} getItemName={(id) => id} itemKind="column">
        {order.map((name, i) => (
          <React.Fragment key={name}>
            {i === 2 && locked.map(lockedRow)}
            <SortableListItem id={name} dragHandleLabel="拖曳重排">{name}</SortableListItem>
          </React.Fragment>
        ))}
      </SortableList>
    </div>
  )
}
// 每欄 160px 的小表格。pinned = 前兩欄凍結(換位時釘選清單與欄序一起跟著改:凍結區的順序由釘選清單決定);wide = 放在 600px 裡,會橫捲
const PINNED_TABLE_IDS = ['number', 'task', 'owner', 'status', 'due']
const WIDE_TABLE_IDS = ['number', 'task', 'owner', 'status', 'due', 'priority', 'hours', 'team', 'updated', 'note']
const NO_WIDTHS = {}
const WIDE_FIRST = { number: 420, task: 100, owner: 100, status: 100, due: 180 }
function SmallTable({ initial, initialPins, initialEndPins = NO_PINS, widths = NO_WIDTHS, sheet = false }) {
  const [ids, setIds] = React.useState(initial)
  const [pins, setPins] = React.useState(initialPins)
  const [endPins, setEndPins] = React.useState(initialEndPins)
  const columns = React.useMemo(() => initial.map((id) => ({ id, accessorKey: id, header: id, meta: { width: widths[id] ?? 160 } })), [initial, widths])
  const state = React.useMemo(() => ({ state: { columnOrder: ids } }), [ids])
  const place = (list, source, target, side) => {
    if (!list.includes(source) || !list.includes(target)) return list
    const next = list.filter((id) => id !== source)
    next.splice(next.indexOf(target) + (side === 'after' ? 1 : 0), 0, source)
    return next
  }
  return (
    <DataTable columns={columns} data={PINNED_ROWS} pinnedLeftColumns={pins} pinnedRightColumns={endPins} tableOptions={state} enableColumnReorder={!sheet} spreadsheetMode={sheet}
      onColumnReorder={(source, target, side) => { window.__reorders.push(source + ' ' + side + ' ' + target); setIds((prev) => place(prev, source, target, side)); setPins((prev) => place(prev, source, target, side)); setEndPins((prev) => place(prev, source, target, side)) }} />
  )
}
const PINNED_LEFT = ['number', 'task']
const NO_PINS = []
const PINNED_ROWS = [{ number: 'T-1', task: '確認需求', owner: '陳小美', status: '進行中', due: '2026-12-31', priority: '高', hours: '8', team: '產品', updated: '2026-12-01', note: '待確認' }]
function StoryScene({ story }) { return story.render() }
// 提起句(C9):同一張表列、欄都能拖
const PICKUP_ROWS = ['確認需求', '畫設計稿', '串接付款'].map((task, i) => ({ id: 'row_' + i, number: 'T-' + (i + 1), task, owner: '陳小美', status: '進行中', due: '2026-12-31' }))
const PICKUP_COLUMNS = PINNED_TABLE_IDS.map((id) => ({ id, accessorKey: id, header: id, meta: { width: 160 } }))
const rowIdOf = (row) => row.id, rowNameOf = (row) => row.original?.task ?? row.task
const noop = () => {}
// 拖到一半、來源那一列被拿掉(C10):window.__remove 從外面拿掉一列
function GoneTree() {
  const [names, setNames] = React.useState(['需求', '設計', '上線', '驗收'])
  window.__remove = (name) => setNames((prev) => prev.filter((n) => n !== name))
  return <div style={{ width: 280 }}><TreeView aria-label="專案文件" draggable onDragEnd={(e) => window.__reorders.push(e.sourceId + ' ' + e.position + ' ' + e.targetId)}>{names.map((name) => <TreeItem key={name} id={'node_' + name} label={name} />)}</TreeView></div>
}
// 同上,來源在資料夾裡。one = 一次只開一個資料夾(停住自動展開「設計」,「規格」就收起來);window.__fold 從外面收起一個
function GoneFolders({ one }) {
  const [open, setOpen] = React.useState(() => new Set(one ? ['node_規格'] : ['node_規格', 'node_設計']))
  const [names, setNames] = React.useState(['需求規格', '測試計畫'])
  window.__remove = (name) => setNames((prev) => prev.filter((n) => n !== name))
  window.__fold = (name) => setOpen((prev) => new Set([...prev].filter((id) => id !== 'node_' + name)))
  return <div style={{ width: 280 }}><TreeView aria-label="專案文件" draggable expandedIds={open} onExpandedChange={(ids) => setOpen(one ? new Set([...ids].slice(-1)) : ids)} onDragEnd={(e) => window.__reorders.push(e.sourceId + ' ' + e.position + ' ' + e.targetId)}>
    <TreeItem id="node_設計" label="設計"><TreeItem id="node_首頁稿" label="首頁稿" /></TreeItem>
    <TreeItem id="node_規格" label="規格">{names.map((name) => <TreeItem key={name} id={'node_' + name} label={name} />)}</TreeItem>
  </TreeView></div>
}
const SCENES = {
  list: () => <Fields names={NAMES} />,
  locked: () => <Fields names={NAMES} locked={['編號']} />,
  scroll: () => <Fields names={Array.from({ length: 24 }, (_, i) => '欄位 ' + (i + 1))} height={200} />,
  tabs: () => <StoryScene story={tabsStories.ProjectViewsOverflow} />,
  table: () => <StoryScene story={tableStories.WithBulkActions} />,
  columns: () => <StoryScene story={tableStories.ColumnReorder} />,
  pinned: () => <SmallTable initial={PINNED_TABLE_IDS} initialPins={PINNED_LEFT} />,
  'mid-left': () => <SmallTable initial={PINNED_TABLE_IDS} initialPins={['owner']} />,
  'sheet-left': () => <SmallTable sheet initial={PINNED_TABLE_IDS} initialPins={['owner']} />,
  'sheet-right': () => <SmallTable sheet initial={PINNED_TABLE_IDS} initialPins={NO_PINS} initialEndPins={['task']} />,
  'mid-right': () => <SmallTable initial={PINNED_TABLE_IDS} initialPins={NO_PINS} initialEndPins={['owner']} />,
  'mid-both': () => <SmallTable initial={PINNED_TABLE_IDS} initialPins={['task']} initialEndPins={['status']} />,
  'pins-own-order': () => <SmallTable initial={PINNED_TABLE_IDS} initialPins={['status', 'number']} />,
  'wide-source': () => <div style={{ width: 1000 }}><SmallTable initial={PINNED_TABLE_IDS} initialPins={NO_PINS} widths={WIDE_FIRST} /></div>,
  'pickup-table': () => <div style={{ paddingLeft: 40 }}><DataTable columns={PICKUP_COLUMNS} data={PICKUP_ROWS} getRowId={rowIdOf} getRowName={rowNameOf} enableRowDrag onRowReorder={noop} enableColumnReorder onColumnReorder={noop} /></div>,
  'pickup-tree': () => <div style={{ width: 280 }}><TreeView aria-label="專案文件" draggable onDragEnd={noop}>{['需求', '設計', '上線'].map((name) => <TreeItem key={name} id={'node_' + name} label={name} />)}</TreeView></div>,
  'gone-tree': () => <GoneTree />,
  'gone-folders': () => <GoneFolders />,
  'gone-one-open': () => <GoneFolders one />,
  wide: () => <div style={{ width: 600 }}><SmallTable initial={WIDE_TABLE_IDS} initialPins={NO_PINS} /></div>,
}
function Root() {
  const [scene, setScene] = React.useState(null)
  const [english, setEnglish] = React.useState(false)
  window.__scene = setScene
  window.__english = setEnglish
  const stage = <main id="ready" style={{ minHeight: 1 }}>{scene ? <div id="stage" key={scene}>{SCENES[scene]()}</div> : null}</main>
  return english ? <I18nProvider labels={EN_US_LABELS}>{stage}</I18nProvider> : stage
}
createRoot(document.getElementById('root')).render(<TooltipProvider><Root /></TooltipProvider>)
`
/** 每格:場景、先點開什麼、從第幾列(0 起算,只數可拖的列)開始、按哪些鍵、每按一下之後應該落在第幾列 */
const SORTABLE_ROWS = [
  { id: 'list-down', scene: 'list', what: 'SortableList ↓×3', from: 0, keys: ['ArrowDown', 'ArrowDown', 'ArrowDown'], want: [1, 2, 3] },
  { id: 'list-up', scene: 'list', what: 'SortableList 由最後一列 ↑×3', from: 5, keys: ['ArrowUp', 'ArrowUp', 'ArrowUp'], want: [4, 3, 2] },
  { id: 'list-back', scene: 'list', what: 'SortableList ↓ 再 ↑ 回到原位', from: 2, keys: ['ArrowDown', 'ArrowUp'], want: [3, 2] },
  { id: 'list-end', scene: 'list', what: 'SortableList 最後一列按 ↓ 不動', from: 5, keys: ['ArrowDown', 'ArrowUp'], want: [5, 4] },
  { id: 'locked', scene: 'locked', what: '中間有鎖定的列:跳過它、不停在它上面', from: 0, keys: ['ArrowDown', 'ArrowDown', 'ArrowDown'], want: [1, 2, 3] },
  { id: 'scroll', scene: 'scroll', what: '會捲動的長清單 ↓×9', from: 0, keys: Array(9).fill('ArrowDown'), want: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { id: 'tabs-panel', scene: 'tabs', open: '#stage [aria-haspopup]:not([role="tab"])', what: 'Tabs「專案檢視分頁」⌄ 面板 ↓×3', from: 0, keys: ['ArrowDown', 'ArrowDown', 'ArrowDown'], want: [1, 2, 3] },
  { id: 'table-panel', scene: 'table', open: 'button[aria-label="欄位顯示"]', what: 'DataTable 欄位顯示面板 ↓×3', from: 0, keys: ['ArrowDown', 'ArrowDown', 'ArrowDown'], want: [1, 2, 3] },
]
const SORTABLE_LIB = 'lib/drag-sortable-list.ts'
/** 鍵盤段量哪一棵樹(`--root=<dir>`,預設本 repo;範圍內最新依賴那條 lane 用) */
const SORTABLE_ROOT = resolveSourceRoot()
const SORTABLE_MUTANTS = [
  { id: 'no-getter', what: '感測器不給座標函式(修前:dnd-kit 一下 25px)', rows: ['list-down', 'list-up', 'tabs-panel', 'table-panel'],
    make: () => mutantFor(SORTABLE_ROOT, SORTABLE_LIB, (src) => replaceOnce(src, /useSensor\(KeyboardSensor, SORTABLE_KEYBOARD_OPTIONS\)/, 'useSensor(KeyboardSensor)')) },
  { id: 'native-scroll', what: '方向鍵不擋瀏覽器預設(清單自己又捲 40px)', rows: ['scroll'],
    make: () => makeNativeScroll() },
  { id: 'no-origin', what: '原位不算一格(按 ↓ 再按 ↑ 會越過原位)', rows: ['list-back'],
    make: () => mutantFor(SORTABLE_ROOT, SORTABLE_LIB, (src) => replaceOnce(src, /active: COUNT_ORIGIN_AS_STEP/, 'active: args.active')) },
  { id: 'locked-counts', what: '鎖定的列也當落點', rows: ['locked'],
    make: () => mutantFor(SORTABLE_ROOT, SORTABLE_LIB, (src) => replaceOnce(src, /\(sortable\?\.index \?\? -1\) >= 0/, 'true')) },
]
/** 跑指定的格,回 [{ id, what, got, want, pass, dropped }] */
async function runSortable(page, css, mutate, only) {
  const code = await bundleDsHarness({ root: SORTABLE_ROOT, harness: SORTABLE_HARNESS, harnessName: 'sortable-keyboard-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  const drive = makeDriver(page)
  const results = []
  try {
    await page.addStyleTag({ content: css })
    for (const row of SORTABLE_ROWS.filter((r) => !only || only.includes(r.id))) {
      await page.evaluate(() => window.__scene(null))
      await page.waitForSelector('#stage', { state: 'detached' })
      await page.evaluate((scene) => window.__scene(scene), row.scene)
      await page.waitForSelector('#stage', { timeout: 10_000 })
      await drive.settle()
      if (row.open) await drive.click(row.open)
      // 面板的列在浮層裡;只在浮層裡找(DataTable 的欄頭也是可排序的)
      const HANDLE = `${row.open ? '[data-radix-popper-content-wrapper]' : '#stage'} [data-sortable-list-handle]:not([aria-disabled="true"])`
      const handles = page.locator(HANDLE)
      const count = await handles.count()
      if (count <= Math.max(row.from, ...row.want)) throw new InstrumentError(`${row.id}:可拖的列只有 ${count} 個`)
      // 可拖的列原本的中心(捲動容器裡的位置,捲了也比得到);被拖那一列之後的中心跟它比 = 第幾格
      await page.evaluate(({ sel, from }) => {
        const rowOf = (handle) => handle.closest('[role="presentation"]')
        const rows = [...document.querySelectorAll(sel)].map(rowOf)
        let box = rows[from].parentElement
        while (box && box !== document.body && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
        const at = (el) => { const b = el.getBoundingClientRect(); return b.top + b.height / 2 + (box?.scrollTop ?? 0) - (box?.getBoundingClientRect().top ?? 0) }
        window.__slots = rows.map(at)
        window.__slot = () => { const y = at(rows[from]); return window.__slots.findIndex((slot) => Math.abs(slot - y) <= 2) }
      }, { sel: HANDLE, from: row.from })
      await handles.nth(row.from).focus()
      await drive.press('Space')
      const got = []
      for (const key of row.keys) {
        await drive.press(key)
        got.push(await page.evaluate(() => window.__slot()))
      }
      const dragged = row.scene === 'table' || row.scene === 'tabs' ? null : await page.evaluate((i) => window.__order[i], row.from)
      await drive.press('Space')
      // 放下的結果也要是那一格(自己的清單才讀得到順序)
      const dropped = dragged === null ? row.want.at(-1) : await page.evaluate((name) => window.__order.indexOf(name), dragged)
      results.push({ ...row, got, dropped, pass: JSON.stringify(got) === JSON.stringify(row.want) && dropped === row.want.at(-1) })
      await page.keyboard.press('Escape')
      await drive.settle()
    }
  } finally { dispose() }
  return results
}
// ── (C5b) 表格的欄:線畫在哪裡,放開就換到哪裡(見檔頭)──
/** 每個場景的欄序(columns = 範例「調整欄位」,sku 鎖定;pinned = 前兩欄凍結;mid-* = 凍結的欄在欄序裡夾在中間(左 / 右 / 兩邊);pins-own-order = 凍結區的順序跟欄序相反;wide = 會橫捲)。每格:拖哪一欄、指標停在哪一欄的百分之幾(或 `key`:先捲到 `scrollLeft`,空白鍵提起、按 `times` 下(預設 1)、每下隔 `gap` 毫秒、空白鍵放下)、線應該在哪、放開後的順序(null = 沒有線、不換) */
const COLUMN_ORDER = {
  columns: ['sku', 'name', 'category', 'price', 'stock', 'updatedAt', 'seller'],
  pinned: ['number', 'task', 'owner', 'status', 'due'],
  'mid-left': ['owner', 'number', 'task', 'status', 'due'],
  'sheet-left': ['owner', 'number', 'task', 'status', 'due'],
  'sheet-right': ['number', 'owner', 'status', 'due', 'task'],
  'mid-right': ['number', 'task', 'status', 'due', 'owner'],
  'mid-both': ['task', 'number', 'owner', 'due', 'status'],
  'pins-own-order': ['status', 'number', 'task', 'owner', 'due'],
  'wide-source': ['number', 'task', 'owner', 'status', 'due'],
  wide: ['number', 'task', 'owner', 'status', 'due', 'priority', 'hours', 'team', 'updated', 'note'],
}
const COLUMN_ROWS = [
  { id: 'left-past', what: '往左拖過 Price 的一半', source: 'updatedAt', over: 'price', at: 0.25, line: 'price before', want: ['sku', 'name', 'category', 'updatedAt', 'price', 'stock', 'seller'] },
  { id: 'left-between', what: '往左整欄拖過 Stock、還沒過 Price 的一半', source: 'updatedAt', over: 'price', at: 0.75, line: 'stock before', want: ['sku', 'name', 'category', 'price', 'updatedAt', 'stock', 'seller'] },
  { id: 'left-short', what: '往左還沒過隔壁欄的一半', source: 'updatedAt', over: 'stock', at: 0.75, line: null, want: null },
  { id: 'left-wide', what: '往左拖進比自己寬的欄、過一半', source: 'category', over: 'name', at: 0.4, line: 'name before', want: ['sku', 'category', 'name', 'price', 'stock', 'updatedAt', 'seller'] },
  { id: 'right-past', what: '往右拖過 Stock 的一半', source: 'category', over: 'stock', at: 0.75, line: 'stock after', want: ['sku', 'name', 'price', 'stock', 'category', 'updatedAt', 'seller'] },
  { id: 'right-between', what: '往右整欄拖過 Price、還沒過 Stock 的一半', source: 'category', over: 'stock', at: 0.25, line: 'price after', want: ['sku', 'name', 'price', 'category', 'stock', 'updatedAt', 'seller'] },
  { id: 'right-short', what: '往右還沒過隔壁欄的一半', source: 'category', over: 'price', at: 0.25, line: null, want: null },
  { id: 'own', what: '還在自己的欄頭上', source: 'name', over: 'name', at: 0.9, line: null, want: null },
  { id: 'zone-in', scene: 'pinned', what: '凍結的欄往左換', source: 'task', over: 'number', at: 0.25, line: 'number before', want: ['task', 'number', 'owner', 'status', 'due'] },
  { id: 'zone-out', scene: 'pinned', what: '凍結的欄拖到中間那一區', source: 'task', over: 'status', at: 0.75, line: null, want: null },
  { id: 'zone-over', scene: 'pinned', what: '中間的欄拖到凍結區', source: 'owner', over: 'task', at: 0.25, line: null, want: null },
  // 凍結的欄夾在欄序中間:還沒過隔壁欄的一半 = 不換(修前線畫到凍結欄上、送出換位、念「已移動」,畫面沒動)
  { id: 'mid-left-right-short', scene: 'mid-left', what: '左凍結夾在中間,往右還沒過隔壁欄的一半', source: 'task', over: 'status', at: 0.25, line: null, want: null },
  { id: 'mid-left-left-short', scene: 'mid-left', what: '左凍結夾在中間,往左還沒過隔壁欄的一半', source: 'status', over: 'task', at: 0.75, line: null, want: null },
  { id: 'mid-left-past', scene: 'mid-left', what: '左凍結夾在中間,往右過一半', source: 'task', over: 'status', at: 0.75, line: 'status after', want: ['owner', 'number', 'status', 'task', 'due'] },
  { id: 'mid-left-between', scene: 'mid-left', what: '左凍結夾在中間,往左整欄拖過 status、還沒過 task 的一半', source: 'due', over: 'task', at: 0.75, line: 'status before', want: ['owner', 'number', 'task', 'due', 'status'] },
  { id: 'mid-right-right-short', scene: 'mid-right', what: '右凍結夾在中間,往右還沒過隔壁欄的一半', source: 'task', over: 'status', at: 0.25, line: null, want: null },
  { id: 'mid-right-left-short', scene: 'mid-right', what: '右凍結夾在中間,往左還沒過隔壁欄的一半', source: 'status', over: 'task', at: 0.75, line: null, want: null },
  { id: 'mid-both-right-short', scene: 'mid-both', what: '兩邊都有凍結,往右還沒過隔壁欄的一半', source: 'number', over: 'owner', at: 0.25, line: null, want: null },
  { id: 'mid-both-left-short', scene: 'mid-both', what: '兩邊都有凍結,往左還沒過隔壁欄的一半', source: 'due', over: 'owner', at: 0.75, line: null, want: null },
  { id: 'mid-both-past', scene: 'mid-both', what: '兩邊都有凍結,往左過一半', source: 'due', over: 'owner', at: 0.25, line: 'owner before', want: ['task', 'number', 'due', 'owner', 'status'] },
  { id: 'pins-own-order', scene: 'pins-own-order', what: '凍結區的順序跟欄序相反,凍結的欄往右換', source: 'status', over: 'number', at: 0.75, line: 'number after', want: ['number', 'status', 'task', 'owner', 'due'] },
  // 試算表模式:Tab 進來就按 Shift+→(不必先按過方向鍵),從第一格 一格一格選,選到的永遠是畫面上從左邊數來連續的幾格
  { id: 'walk-left', scene: 'sheet-left', what: '試算表,左凍結夾在中間,Shift+→ 選到最後一欄', walk: true },
  { id: 'walk-right', scene: 'sheet-right', what: '試算表,右凍結夾在中間,Shift+→ 選到最後一欄', walk: true },
  { id: 'mid-key', scene: 'mid-left', what: '左凍結夾在中間,鍵盤往右移一格', source: 'task', key: 'ArrowRight', scrollLeft: null, line: 'status after', want: ['owner', 'number', 'status', 'task', 'due'] },
  { id: 'mid-key-first', scene: 'mid-left', what: '左凍結夾在中間,鍵盤把凍結欄右邊第一欄往右移一格', source: 'number', key: 'ArrowRight', scrollLeft: null, line: 'task after', want: ['owner', 'task', 'number', 'status', 'due'] },
  { id: 'key-wide-one', scene: 'wide-source', what: '被搬的欄比旁邊寬很多,鍵盤往右移一格', source: 'number', key: 'ArrowRight', scrollLeft: null, line: 'task after', want: ['task', 'number', 'owner', 'status', 'due'] },
  { id: 'key-wide-two', scene: 'wide-source', what: '被搬的欄比旁邊寬很多,鍵盤往右連按兩下移兩格', source: 'number', key: 'ArrowRight', times: 2, gap: 300, scrollLeft: null, line: 'owner after', want: ['task', 'owner', 'number', 'status', 'due'] },
  { id: 'key-right', scene: 'wide', what: '會橫捲的表格,鍵盤往右移一格', source: 'owner', key: 'ArrowRight', scrollLeft: 0, line: 'status after', want: ['number', 'task', 'status', 'owner', 'due', 'priority', 'hours', 'team', 'updated', 'note'] },
  { id: 'key-left', scene: 'wide', what: '會橫捲的表格,鍵盤往左移一格', source: 'hours', key: 'ArrowLeft', scrollLeft: 640, line: 'priority before', want: ['number', 'task', 'owner', 'status', 'due', 'hours', 'priority', 'team', 'updated', 'note'] },
  ...[300, 120, 30].map((gap) => ({ id: `key-fast-${gap}`, scene: 'wide', what: `會橫捲的表格,每 ${gap}ms 按一下、連按三下移三格`, source: 'owner', key: 'ArrowRight', times: 3, gap, scrollLeft: 0, line: 'priority after', want: ['number', 'task', 'status', 'due', 'priority', 'owner', 'hours', 'team', 'updated', 'note'] })),
]
const COLUMN_LIB = 'components/DataTable/lib/column-drop.ts'
/** 方向鍵不擋瀏覽器預設:小型清單與表格的欄吃同一處,C3b 與 C5b 各拿它當對照組 */
const makeNativeScroll = () => mutantFor(SORTABLE_ROOT, 'lib/drag-visual.ts', (src) => replaceOnce(src, /if \(!axis \|\| hasModifier\(event\)\) return\n    event\.preventDefault\(\)/, 'if (!axis || hasModifier(event)) return'))
const COLUMN_MUTANTS = [
  { id: 'native-scroll', what: '方向鍵不擋瀏覽器預設(表格自己又橫捲 40px,快按時打斷換欄)', rows: ['key-fast-30'], make: makeNativeScroll },
  { id: 'smooth-scroll', what: '平滑捲過去(還沒停就再按,從半路算下一格)', rows: ['key-fast-120', 'key-fast-30'],
    make: () => mutantFor(SORTABLE_ROOT, 'components/DataTable/data-table.tsx', (src) => replaceOnce(src, /scrollBehavior: 'auto' as const/, "scrollBehavior: 'smooth' as const")) },
  { id: 'key-largest-cover', what: '鍵盤也比誰被拖影蓋到最多(寬欄一次蓋住好幾欄,選到最寬的那一欄)', rows: ['key-wide-one'],
    make: () => mutantFor(SORTABLE_ROOT, 'components/DataTable/data-table.tsx', (src) => replaceOnce(src, /\(args\.pointerCoordinates \? rectIntersection : closestCenter\)/, 'rectIntersection')) },
  { id: 'ghost-centre', what: '比拖影的中心,不比指標(修前放開的比法)', rows: ['left-past', 'left-wide', 'right-short'],
    make: () => mutantFor(SORTABLE_ROOT, COLUMN_LIB, (src) => replaceOnce(src, /pointerX \?\? ghostRect\.left/, 'ghostRect.left')) },
  { id: 'no-midline', what: '碰到就換,不用過一半(修前畫線的條件)', rows: ['left-short', 'right-short'],
    make: () => mutantFor(SORTABLE_ROOT, COLUMN_LIB, (src) => replaceOnce(src, /\* step >= 0\) return overId/, '* step >= -Infinity) return overId')) },
  { id: 'dead-gap', what: '整欄拖過的不算(停在下一欄的前半就不換)', rows: ['left-between', 'right-between'],
    make: () => mutantFor(SORTABLE_ROOT, COLUMN_LIB, (src) => replaceOnce(src, /passed === from \? null : order\[passed\]/, 'passed !== undefined ? null : order[passed]')) },
  { id: 'any-zone', what: '別區的欄也當落點', rows: ['zone-out', 'zone-over'],
    make: () => mutantFor(SORTABLE_ROOT, 'components/DataTable/data-table.tsx', (src) => replaceOnce(src, /String\(c\.id\) !== sourceId && columnScopeOf\(String\(c\.id\)\) === columnScopeOf\(sourceId\)/, 'String(c.id) !== sourceId')) },
  { id: 'column-order', what: '順序照欄序、不照畫面(凍結的欄夾在中間時,落點算到別區)', rows: ['mid-left-right-short', 'mid-left-left-short', 'mid-right-right-short', 'mid-right-left-short', 'mid-both-right-short', 'mid-both-left-short', 'pins-own-order'],
    make: () => mutantFor(SORTABLE_ROOT, 'components/DataTable/data-table.tsx', (src) => replaceOnce(src, /columnIdsOnScreen\(\)\.filter\(/, 'table.getVisibleLeafColumns().map((c) => c.id).filter((id) => !isSystemColumn(id)).filter(')) },
  { id: 'say-column-order', what: '播報的第幾項照欄序、不照畫面', rows: ['mid-key-first'],
    make: () => mutantFor(SORTABLE_ROOT, 'components/DataTable/data-table.tsx', (src) => replaceOnce(src, /const ids = columnIdsOnScreen\(\)/, 'const ids = table.getVisibleLeafColumns().map((c) => c.id).filter((id) => !isSystemColumn(id))')) },
  { id: 'walk-no-anchor', what: '焦點剛進表格就按 Shift+→,沒有起點', rows: ['walk-left', 'walk-right'],
    make: () => mutantFor(SORTABLE_ROOT, 'components/DataTable/data-table.tsx', (src) => replaceOnce(src, /if \(id\) \{ setSelectedCellId\(id\); setRangeAnchor\(id\) \}/, 'if (id) setSelectedCellId(id)')) },
  { id: 'walk-column-order', what: '試算表的方向鍵、選取範圍照欄序、不照畫面', rows: ['walk-left', 'walk-right'],
    make: () => mutantFor(SORTABLE_ROOT, 'components/DataTable/data-table.tsx', (src) => src.replaceAll('const allCols = columnsOnScreen(table)', 'const allCols = table.getVisibleLeafColumns()')) },
  { id: 'line-elsewhere', what: '線畫在另一側(線與放開對不上)', rows: ['left-past', 'right-past'],
    make: () => mutantFor(SORTABLE_ROOT, 'components/DataTable/data-table.tsx', (src) => replaceOnce(src, /side: columnDropSide\(columnOrderAround\(sourceId\), sourceId, targetId\)/, 'side: columnDropSide(columnOrderAround(sourceId), targetId, sourceId)')) },
]
/** 跑指定的格,回 [{ id, what, got: { line, order }, pass }] */
async function runColumns(page, css, mutate, only) {
  const code = await bundleDsHarness({ root: SORTABLE_ROOT, harness: SORTABLE_HARNESS, harnessName: 'column-drop-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  const drive = makeDriver(page)
  const results = []
  // 只看 #stage 裡的欄頭:拖影那一份掛在 body 底下
  const heads = () => page.evaluate(() => [...document.querySelectorAll('#stage [role="columnheader"][data-column-id]')]
    .map((el) => { const b = el.getBoundingClientRect(); return { id: el.dataset.columnId, x: b.left, w: b.width, y: b.top + b.height / 2 } }).sort((a, b) => a.x - b.x))
  const line = () => page.evaluate(() => [...document.querySelectorAll('#stage [role="columnheader"][data-column-id]')]
    .flatMap((el) => ['before', 'after'].filter((side) => window.__columnLine[side].every((c) => el.classList.contains(c))).map((side) => `${el.dataset.columnId} ${side}`)).join(' + ') || null)
  try {
    await page.addStyleTag({ content: css })
    for (const row of COLUMN_ROWS.filter((r) => !only || only.includes(r.id))) {
      await page.evaluate(() => window.__scene(null))
      await page.waitForSelector('#stage', { state: 'detached' })
      const initial = COLUMN_ORDER[row.scene ?? 'columns']
      await page.evaluate((scene) => { window.__reorders = []; window.__scene(scene) }, row.scene ?? 'columns')
      await page.waitForSelector(`#stage [role="columnheader"][data-column-id]${row.walk ? '' : '[aria-roledescription]'}`, { timeout: 10_000 })
      await drive.settle()
      const before = await heads()
      if (before.map((h) => h.id).join() !== initial.join()) throw new InstrumentError(`${row.id}:範例的欄序是 ${before.map((h) => h.id).join()}`)
      if (row.walk) {
        await drive.press('Shift') // 前一格可能用滑鼠:先讓瀏覽器當成在用鍵盤,焦點進來才會落在第一格
        await drive.focus('#stage [role="grid"]')
        const steps = []
        for (let i = 1; i < initial.length; i++) {
          await drive.press('Shift+ArrowRight')
          steps.push(await page.evaluate(() => { const on = new Set([...document.querySelectorAll('#stage [data-range-cell]')].map((el) => el.closest('[data-cell-id]')?.dataset.cellId.split(':').at(-1))); return [...on] }))
        }
        const pass = steps.every((got, i) => got.length === i + 2 && initial.slice(0, i + 2).every((id) => got.includes(id)))
        results.push({ ...row, line: null, got: { line: null, order: steps.map((got) => got.join('+')), sent: [] }, pass })
        continue
      }
      const source = before.find((h) => h.id === row.source)
      const started = () => page.evaluate(() => !!document.querySelector('[data-drag-overlay-portal] [aria-hidden="true"]'))
      if (row.key) {
        // scrollLeft: null = 這張表放得下、不用捲
        const scrolled = row.scrollLeft === null ? null : await page.evaluate(({ id, left }) => {
          let box = document.querySelector(`#stage [role="columnheader"][data-column-id="${id}"]`)
          while (box && !(box.scrollWidth > box.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(box).overflowX))) box = box.parentElement
          if (box) box.scrollLeft = left
          return box?.scrollLeft ?? null
        }, { id: row.source, left: row.scrollLeft })
        if (scrolled !== row.scrollLeft) throw new InstrumentError(`${row.id}:表格捲不到 ${row.scrollLeft}(${scrolled})`)
        await drive.settle()
        await drive.focus(`#stage [role="columnheader"][data-column-id="${row.source}"]`)
        await drive.press('Space')
        if (!(await started())) throw new InstrumentError(`${row.id}:拖曳沒有啟動`)
        // 平滑捲只在「沒有減少動態效果」時才看得到,這一段照一般使用者的設定按
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        for (let i = 1; i < (row.times ?? 1); i++) { await page.keyboard.press(row.key); await page.waitForTimeout(row.gap) } // 固定等待:兩下按鍵的間隔就是這一格要量的東西,不是在等畫面
        await drive.press(row.key)
      } else {
        const over = before.find((h) => h.id === row.over)
        const x = source.x + source.w / 4
        const to = over.x + over.w * row.at
        await page.mouse.move(x, source.y)
        await page.mouse.down()
        for (const f of [0.1, 0.5, 0.9, 1]) { await page.mouse.move(x + (to - x) * f, source.y, { steps: 4 }); await drive.settle() }
        if (!(await started())) throw new InstrumentError(`${row.id}:拖曳沒有啟動`)
      }
      const drawn = await line()
      await (row.key ? page.keyboard.press('Space') : page.mouse.up())
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await drive.settle()
      const order = (await heads()).map((h) => h.id)
      const moved = order.join() !== initial.join()
      // 沒有線 = 也不能送出換位(凍結的欄夾在中間時,換到別區畫面不動,只看畫面的順序看不出來);範例那一則的回呼不經這裡,只看畫面
      const sent = await page.evaluate(() => window.__reorders)
      const sentOk = !row.scene || sent.length === (row.line === null ? 0 : 1)
      // 換了位:放下那句念的「第幾項」= 它現在在畫面上第幾欄
      const said = await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((el) => /第 (\d+) 項，共 (\d+) 項/.exec(el.textContent)).find(Boolean)?.slice(1).join('/') ?? null)
      const saidOk = !moved || said === `${order.indexOf(row.source) + 1}/${order.length}`
      results.push({ ...row, got: { line: drawn, order, sent, said }, pass: sentOk && saidOk && drawn === row.line && moved === (drawn !== null) && order.join() === (row.want ?? initial).join() })
    }
  } finally { dispose() }
  return results
}
// ── (C9) 提起句照這一趟怎麼提起的念(見檔頭)──
/** 每格:場景、拖哪一個、用鍵盤還是滑鼠、念的名字。滑鼠 → 不教任何鍵;鍵盤 → 教方向鍵、空白鍵、Enter */
const PICKUP_ROWS = [
  { id: 'row-mouse', what: '表格的列,滑鼠', scene: 'pickup-table', hover: '#stage [data-cell-id="row_0:task"]', at: '[data-row-drag-handle][data-hover-row-index="0"]', says: { zh: '列『確認需求』', en: 'row 確認需求' } },
  { id: 'column-mouse', what: '表格的欄,滑鼠', scene: 'pickup-table', at: '#stage [role="columnheader"][data-column-id="owner"]', says: { zh: '欄位『owner』', en: 'column owner' } },
  { id: 'column-key', what: '表格的欄,鍵盤', scene: 'pickup-table', key: true, at: '#stage [role="columnheader"][data-column-id="owner"]', says: { zh: '欄位『owner』', en: 'column owner' } },
  { id: 'list-mouse', what: '可排序清單,滑鼠', scene: 'list', at: '#stage [data-sortable-list-handle]', says: { zh: '欄位『任務』', en: 'column 任務' } },
  { id: 'list-key', what: '可排序清單,鍵盤', scene: 'list', key: true, at: '#stage [data-sortable-list-handle]', says: { zh: '欄位『任務』', en: 'column 任務' } },
  { id: 'tree-mouse', what: '樹,滑鼠', scene: 'pickup-tree', at: '#stage [role="row"]', says: { zh: '項目『需求』', en: 'item 需求' } },
]
const PICKUP_SENTENCE = {
  zh: { mouse: (what) => `已提起${what}，拖到要放的位置後放開，按 Esc 取消`, key: (what) => `已提起${what}，用方向鍵移動，按空白鍵或 Enter 放下，按 Esc 取消` },
  en: { mouse: (what) => `Picked up ${what}. Release to drop, or press Escape to cancel.`, key: (what) => `Picked up ${what}. Use the arrow keys to move, press Space or Enter to drop, or press Escape to cancel.` },
}
const TABLE_SOURCE = 'components/DataTable/data-table.tsx', LIST_SOURCE = 'components/SortableList/sortable-list.tsx', TREE_SOURCE = 'components/TreeView/tree-view.tsx'
const pickupMutant = (file, find, replacement) => () => mutantFor(SORTABLE_ROOT, file, (src) => replaceOnce(src, find, replacement))
const PICKUP_MUTANTS = [
  { id: 'table-teaches-keys', what: '表格用滑鼠提起也教鍵盤的鍵(修前)', rows: ['row-mouse', 'column-mouse'], make: pickupMutant(TABLE_SOURCE, /pickedUpByPointer: \(\) => pointerDragRef\.current/, 'pickedUpByPointer: () => false') },
  { id: 'table-never-teaches', what: '表格的欄用鍵盤提起也不教鍵', rows: ['column-key'], make: pickupMutant(TABLE_SOURCE, /pickedUpByPointer: \(\) => pointerDragRef\.current/, 'pickedUpByPointer: () => true') },
  { id: 'list-teaches-keys', what: '清單用滑鼠提起也教鍵盤的鍵(修前)', rows: ['list-mouse'], make: pickupMutant(LIST_SOURCE, /pickedUpByPointer: \(\) => byPointerRef\.current/, 'pickedUpByPointer: () => false') },
  { id: 'list-never-teaches', what: '清單用鍵盤提起也不教鍵', rows: ['list-key'], make: pickupMutant(LIST_SOURCE, /pickedUpByPointer: \(\) => byPointerRef\.current/, 'pickedUpByPointer: () => true') },
  { id: 'tree-teaches-keys', what: '樹用滑鼠提起也教鍵盤的鍵(修前)', rows: ['tree-mouse'], make: pickupMutant(TREE_SOURCE, /kind: 'item', keyboard: 'none'/, "kind: 'item'") },
  { id: 'row-handle-describes-keys', what: '列的把手掛著教鍵盤的操作說明(修前)', rows: ['row-mouse'], make: pickupMutant(TABLE_SOURCE, /, 'aria-describedby': undefined \}/, ' }') },
]
/** 跑指定的格,回 [{ id, what, got, want, pass }] */
async function runPickup(page, css, mutate, only) {
  const code = await bundleDsHarness({ root: SORTABLE_ROOT, harness: SORTABLE_HARNESS, harnessName: 'pickup-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  const drive = makeDriver(page)
  const results = []
  try {
    await page.addStyleTag({ content: css })
    for (const row of PICKUP_ROWS.filter((r) => !only || only.includes(r.id))) for (const lang of mutate ? ['zh'] : ['zh', 'en']) {
      await page.evaluate((english) => { window.__scene(null); window.__english(english) }, lang === 'en')
      await page.waitForSelector('#stage', { state: 'detached' })
      await page.evaluate((scene) => window.__scene(scene), row.scene)
      await page.waitForSelector('#stage', { timeout: 10_000 })
      await drive.settle()
      // 提起句之後很快就換成「移到…」:每一句都記
      await page.evaluate(() => {
        const region = document.querySelector('[data-drag-live-region]')
        window.__said = []
        new MutationObserver(() => window.__said.push(region.textContent)).observe(region, { childList: true, characterData: true, subtree: true })
      })
      if (row.hover) await page.hover(row.hover)
      await drive.settle()
      const target = page.locator(row.at).first()
      // 把手上的操作說明:列的把手按鍵沒有反應,不能掛教鍵盤的那一份
      const described = await target.evaluate((el) => (el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map((id) => document.getElementById(id)?.textContent ?? '').join(' '))
      if (row.key) { await target.focus(); await drive.press('Space') } else {
        const box = await target.boundingBox()
        if (!box) throw new InstrumentError(`${row.id}:找不到要拖的東西`)
        const x = box.x + Math.min(box.width / 2, 40), y = box.y + box.height / 2
        // 按下去的那一點要真的是它:滑過才出現的把手藏著時也有位置,點會落到底下的列
        await target.evaluate((el, at) => { window.__grab = { el, ...at } }, { x, y })
        await drive.waitFor(() => { const { el, x, y } = window.__grab; return el.contains(document.elementFromPoint(x, y)) }, `${row.id}:要拖的東西露出來、按得到`)
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 4, y + 12, { steps: 6 })
      }
      await drive.settle()
      const said = (await page.evaluate(() => window.__said))[0] ?? null
      if (!said) throw new InstrumentError(`${row.id}:沒有念任何一句,拖曳沒有啟動`)
      await page.keyboard.press('Escape'); if (!row.key) await page.mouse.up()
      await drive.settle()
      const want = PICKUP_SENTENCE[lang][row.key ? 'key' : 'mouse'](row.says[lang])
      const taught = row.id === 'row-mouse' && /空白鍵|Space/.test(described)
      results.push({ ...row, what: `${row.what}(${lang === 'zh' ? '中文' : '英文'})`, got: `${said}${taught ? ` + 把手掛著「${described}」` : ''}`, want, pass: said === want && !taught })
    }
  } finally { dispose() }
  return results
}
// ── (C10) 拖到一半、來源那一列被拿掉(見檔頭)──
/** 每格:拖哪一列、拖到哪一列、什麼時候拿掉、拿掉之後指標再不再動;放開後送出什麼、念什麼 */
const GONE_ROWS = [
  { id: 'gone-control', what: '來源還在', from: '需求', to: '上線', sent: ['node_需求 after node_上線'], said: '已移動項目『需求』，第 3 項，共 4 項' },
  { id: 'gone-row-changes', what: '來源不見,底下的列往上補', from: '需求', to: '上線', gone: true },
  { id: 'gone-same-row', what: '來源不見,底下還是同一列、指標沒動', from: '驗收', to: '需求', gone: true, held: true },
  { id: 'gone-then-move', what: '來源不見之後指標又動了', from: '驗收', to: '需求', gone: true, move: true },
  { id: 'gone-in-folder', what: '來源不見,它的資料夾還開著', scene: 'gone-folders', from: '需求規格', to: '首頁稿', gone: true, move: true },
  // 收起來 ≠ 不見:它還在資料裡,照樣搬
  { id: 'fold-auto', what: '停住自動展開「設計」、一次只開一個資料夾 → 來源的資料夾收起來', scene: 'gone-one-open', from: '需求規格', to: '設計', inside: true, fold: 'auto', sent: ['node_需求規格 inside node_設計'], said: '已移動項目『需求規格』到『設計』底下，第 2 項，共 2 項' },
  { id: 'fold-outside', what: '來源的資料夾從外面收起來,指標又動了', scene: 'gone-folders', from: '需求規格', to: '首頁稿', fold: 'outside', move: true, sent: ['node_需求規格 after node_首頁稿'], said: '已移動項目『需求規格』到『設計』底下，第 2 項，共 2 項' },
]
const GONE_MUTANTS = [
  { id: 'end-ignores-gone', what: '放開時不看來源還在不在', rows: ['gone-same-row'], make: pickupMutant(TREE_SOURCE, /if \(over && getDragInfo\(sourceId\) && /, 'if (over && ') },
  { id: 'over-ignores-gone', what: '拖著時不看來源還在不在(指標一動又畫出落點線)', rows: ['gone-then-move', 'gone-in-folder'], make: pickupMutant(TREE_SOURCE, /if \(!over \|\| !getDragInfo\(sourceId\) \|\| /, 'if (!over || ') },
  { id: 'ghost-shows-id', what: '拖影留著、改寫成內部編號(修前)', rows: ['gone-row-changes', 'gone-then-move', 'gone-in-folder'], make: pickupMutant(TREE_SOURCE, /const info = getDragInfo\(draggingId\)\n\s*if \(!info\) return null/, 'const info: Partial<NodeInfo> = getDragInfo(draggingId) ?? {}') },
  { id: 'folded-is-gone', what: '收起來也當成不見', rows: ['fold-auto', 'fold-outside'], make: pickupMutant(TREE_SOURCE, /return nearest && !expandedIds\.has\(nearest\.id\) \? picked : undefined/, 'return undefined') },
  { id: 'gone-is-folded', what: '資料夾開著卻沒有它,也當成只是收起來', rows: ['gone-in-folder'], make: pickupMutant(TREE_SOURCE, /return nearest && !expandedIds\.has\(nearest\.id\) \? picked : undefined/, 'return nearest ? picked : undefined') },
]
/** 跑指定的格,回 [{ id, what, got, pass }] */
async function runGone(page, css, mutate) {
  const code = await bundleDsHarness({ root: SORTABLE_ROOT, harness: SORTABLE_HARNESS, harnessName: 'gone-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  const drive = makeDriver(page)
  const results = []
  const rowOf = (name) => page.locator(`#stage [data-tree-row="node_${name}"]`)
  // 拖影(掛在 body)寫的字、樹上畫了幾條落點線
  const drawn = () => page.evaluate(() => ({ ghost: document.querySelector('[data-drag-overlay-portal]')?.textContent.trim() ?? '', lines: document.querySelectorAll('#stage [role="treegrid"] .bg-primary').length }))
  try {
    await page.addStyleTag({ content: css })
    for (const row of GONE_ROWS) {
      await page.evaluate(() => { window.__reorders = []; window.__scene(null) })
      await page.waitForSelector('#stage', { state: 'detached' })
      await page.evaluate((scene) => window.__scene(scene), row.scene ?? 'gone-tree')
      await page.waitForSelector('#stage', { timeout: 10_000 })
      await drive.settle()
      const from = await rowOf(row.from).boundingBox(), to = await rowOf(row.to).boundingBox()
      const x = (row.inside ? to : from).x + 40, y = row.inside ? to.y + to.height / 2 : to.y + to.height - 3
      await page.mouse.move(x, from.y + from.height / 2); await page.mouse.down()
      await page.mouse.move(x, y, { steps: 8 }); await drive.settle()
      const before = await drawn()
      if (before.ghost !== row.from || before.lines !== (row.inside ? 0 : 1)) throw new InstrumentError(`${row.id}:拖曳沒有啟動,或沒有畫落點線(${JSON.stringify(before)})`)
      if (row.fold === 'outside') await page.evaluate(() => window.__fold('規格'))
      if (row.fold) { await rowOf(row.from).waitFor({ state: 'detached' }); await drive.settle() }
      if (row.gone) { await page.evaluate((name) => window.__remove(name), row.from); await rowOf(row.from).waitFor({ state: 'detached' }); await drive.settle() }
      if (row.move) { await page.mouse.move(x + 3, y - 1, { steps: 2 }); await drive.settle() }
      const after = await drawn()
      await page.mouse.up(); await drive.settle()
      const sent = await page.evaluate(() => window.__reorders)
      const said = await page.evaluate(() => document.querySelector('[data-drag-live-region]')?.textContent.trim() ?? '')
      // 指標停著、底下那一列也沒換 → 沒有新的一步可以重算,拖影與線留到下一步;放開照樣不搬
      const cleared = row.held || (row.gone ? after.ghost === '' && after.lines === 0 : after.ghost === row.from)
      results.push({ ...row, got: { sent, said, ...after }, pass: cleared && sent.join() === (row.sent ?? []).join() && said === (row.said ?? '未變更順序') })
    }
  } finally { dispose() }
  return results
}
/**
 * 快按三格與只看它們的對照組:量的就是兩下按鍵只隔 30ms,旁邊有別的在跑,間隔就拉長、弄壞的版本會過關
 * (2026-12-30 四核量:各段同時跑時 20 次漏抓 2 次)→ 整支最先做,做完才開其他段。
 */
const isFast = (id) => id.startsWith('key-fast-')
const FAST_ROWS = COLUMN_ROWS.map((r) => r.id).filter(isFast)
const FAST_MUTANTS = COLUMN_MUTANTS.filter((m) => m.rows.every(isFast))
/** `columns`:true = C5b 全部依序;'fast' = 只做快按那幾列;快按的結果 = 做其餘的,快按的列放回原來的位置
 * @returns {Promise<{ lines: string[], failed: number, instrument: string|null }>} */
async function sourceBuiltChecks({ sortable, columns, pickup, gone }) {
  const lines = []
  let failed = 0
  // 自己開、自己關一個瀏覽器:`--single-process`(launch-browser.mjs SANDBOX_ARGS)下一個瀏覽器只開得起一個 context,
  // 主段再向同一個瀏覽器要 newPage 就會「Target page, context or browser has been closed」(CI run 50999554373)
  const browser = await launchBrowserOrSkip()
  if (!browser) return { lines, failed, instrument: null } // launchBrowserOrSkip 已印判定
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' })).newPage()
    await installPendingTimerLedger(page, { currentDocument: true })
    const css = await compileDsCss({ root: SORTABLE_ROOT, extraSources: [SORTABLE_HARNESS] })
    if (sortable) for (const r of await runSortable(page, css, undefined)) {
      if (!r.pass) failed++
      lines.push(`${r.pass ? '✓' : '✗'} C3b ${r.what}:按一下移一格 | 每按一下落在第 ${JSON.stringify(r.got)} 列(應 ${JSON.stringify(r.want)}),放下後第 ${r.dropped}`)
    }
    if (sortable) for (const mutant of SORTABLE_MUTANTS) {
      const green = (await runSortable(page, css, mutant.make(), mutant.rows)).filter((r) => r.pass).map((r) => r.id)
      if (green.length) failed++
      lines.push(`${green.length ? '✗' : '✓'} C3b 對照組「${mutant.what}」→ ${mutant.rows.join(' / ')} 必須紅${green.length ? ` | 還是綠:${green.join(' / ')}` : ''}`)
    }
    if (columns) {
      const fast = typeof columns === 'object' ? columns : null
      const rows = columns === 'fast' ? FAST_ROWS : fast ? COLUMN_ROWS.map((r) => r.id).filter((id) => !isFast(id)) : undefined
      const mutants = columns === 'fast' ? FAST_MUTANTS : fast ? COLUMN_MUTANTS.filter((m) => !FAST_MUTANTS.includes(m)) : COLUMN_MUTANTS
      for (const r of await runColumns(page, css, undefined, rows)) {
        if (!r.pass) failed++
        lines.push(`${r.pass ? '✓' : '✗'} C5b ${r.what}:線在哪裡就換到哪裡 | 線 ${r.got.line ?? '沒有'}(應 ${r.line ?? '沒有'}),放開後 ${r.got.order.join()}${r.want ? '' : '(應不換)'}${r.got.sent.length ? `,送出 ${r.got.sent.join(' / ')}` : ''}${r.got.said ? `,念第 ${r.got.said} 項` : ''}`)
      }
      if (fast) { lines.push(...fast.lines); failed += fast.failed }
      for (const mutant of mutants) {
        const green = (await runColumns(page, css, mutant.make(), mutant.rows)).filter((r) => r.pass).map((r) => r.id)
        if (green.length) failed++
        lines.push(`${green.length ? '✗' : '✓'} C5b 對照組「${mutant.what}」→ ${mutant.rows.join(' / ')} 必須紅${green.length ? ` | 還是綠:${green.join(' / ')}` : ''}`)
      }
    }
    if (pickup) {
      for (const r of await runPickup(page, css, undefined)) {
        if (!r.pass) failed++
        lines.push(`${r.pass ? '✓' : '✗'} C9 ${r.what}提起 | 念「${r.got}」${r.pass ? '' : `(應「${r.want}」)`}`)
      }
      for (const mutant of PICKUP_MUTANTS) {
        const red = (await runPickup(page, css, mutant.make())).filter((r) => !r.pass).map((r) => r.id)
        const exact = red.join() === PICKUP_ROWS.map((r) => r.id).filter((id) => mutant.rows.includes(id)).join()
        if (!exact) failed++
        lines.push(`${exact ? '✓' : '✗'} C9 對照組「${mutant.what}」→ 只有 ${mutant.rows.join(' / ')} 紅${exact ? '' : ` | 實際紅:${red.join(' / ') || '沒有'}`}`)
      }
    }
    if (gone) {
      for (const r of await runGone(page, css, undefined)) {
        if (!r.pass) failed++
        lines.push(`${r.pass ? '✓' : '✗'} C10 樹,${r.what} | 送出 ${r.got.sent.join(' / ') || '沒有'},念「${r.got.said}」,放開前拖影「${r.got.ghost}」、落點線 ${r.got.lines} 條`)
      }
      for (const mutant of GONE_MUTANTS) {
        const red = (await runGone(page, css, mutant.make())).filter((r) => !r.pass).map((r) => r.id)
        const exact = red.join() === mutant.rows.join()
        if (!exact) failed++
        lines.push(`${exact ? '✓' : '✗'} C10 對照組「${mutant.what}」→ 只有 ${mutant.rows.join(' / ')} 紅${exact ? '' : ` | 實際紅:${red.join(' / ') || '沒有'}`}`)
      }
    }
    return { lines, failed, instrument: null }
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    return { lines, failed, instrument: error.message }
  } finally { await closeBrowserBetweenRounds(browser) }
}
const ONLY_PARTS = { '--sortable-only': 'C3b', '--columns-only': 'C5b', '--pickup-only': 'C9', '--gone-only': 'C10' }
const onlyFlag = Object.keys(ONLY_PARTS).find((flag) => process.argv.includes(flag))
if (onlyFlag) {
  if (onlyFlag === '--gone-only') await startEscape() // 這個參數一直連按 Esc 那一段一起跑
  const part = ONLY_PARTS[onlyFlag]
  const { lines, failed, instrument } = await sourceBuiltChecks({ sortable: part === 'C3b', columns: part === 'C5b', pickup: part === 'C9', gone: part === 'C10' })
  console.log(lines.join('\n'))
  if (instrument) console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER} ${part}:${instrument}`)
  console.log(failed || instrument ? `\n✗ ${part} ${failed} 項未通過` : `\n✓ ${part} 全部通過(${onlyFlag}:其餘各項沒有量)`)
  process.exit(failed || instrument ? 1 : 0)
}
const S=join(process.cwd(),'storybook-static')
// stale-build 守衛:量到舊 DOM = 假綠
// 建置存在、且不比被驗的原始碼舊:lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
requireFreshStorybookBuild(S, ['packages/design-system/src/lib/drag-announcements.ts','packages/design-system/src/lib/drag-visual.ts',
                               'packages/design-system/src/lib/drag-overlay-portal.tsx', // C6 拖影的住處(2026-12-20,BL-023)
                               'packages/design-system/src/lib/drag-sortable-list.ts', // 面板的感測器與把手接線(2026-11-29 收成一份)
                               'packages/design-system/src/components/SortableList/sortable-list.tsx', // 面板的清單本身(0.1.0-beta.160 收成元件,BL-078)
                               'packages/design-system/src/components/DataTable/data-table.tsx',
                               'packages/design-system/src/components/DataTable/lib/column-drop.ts',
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
/** 打包原始碼的四段,各開一個瀏覽器同時跑;照這個順序收,一段都不能少 */
const SOURCE_PARTS = Object.values(ONLY_PARTS)
// 單獨先做,旁邊什麼都不開;少一列 = 沒量,不接著往下
const fastColumns = await sourceBuiltChecks({ columns: 'fast' })
if (fastColumns.instrument || fastColumns.lines.length !== FAST_ROWS.length + FAST_MUTANTS.length || !FAST_ROWS.length || !FAST_MUTANTS.length) {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} C5b 快按:${fastColumns.instrument ?? `只量到 ${fastColumns.lines.length} 列`}`)
  process.exit(1)
}
const escapeRun = startEscape()
const partOnly = (part) => ({ sortable: part === 'C3b', columns: part === 'C5b' && fastColumns, pickup: part === 'C9', gone: part === 'C10' })
const sourceRuns = Promise.all(SOURCE_PARTS.map((part) => sourceBuiltChecks(partOnly(part))))
sourceRuns.catch(() => {}); escapeRun.catch(() => {}) // 例外留到檔尾 await 時丟,不在主段跑到一半時中斷
try {
  const pg=await br.newPage({viewport:{width:1600,height:1000}})
  await installPendingTimerLedger(pg, { currentDocument: true })
  const live = () => pg.evaluate(()=>[...document.querySelectorAll('[aria-live]')].map(n=>({l:n.getAttribute('aria-live'),t:(n.textContent||'').trim()})).filter(x=>x.t))
  // 開一則 story 並證明它真的渲染完成(見檔頭);waitFor = 接下來要操作的元素本身
  const open = (id, waitFor) => openStory(pg, `${B}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor, settleFrames: SETTLE_FRAMES, notFound: server.notFound })

  // expectHandles:這則 story 裡該面板有沒有可拖的列。排序面板 = false:story 沒設排序條件(見檔頭),0 個把手是確定的。
  for (const [panel, label, expectHandles] of [['欄位顯示','欄位顯示面板',true], ['排序','排序面板',false]]) {
    await open('design-system-components-datatable-展示--with-bulk-actions', `button[aria-label="${panel}"]`)
    const trigger = await pg.$(`button[aria-label="${panel}"]`)
    if(!trigger){ ck(`C4 ${label}:找得到觸發鈕`, false); continue }
    await trigger.click()
    // 等面板本身出現(不是固定睡眠);出現之後再等開啟動畫跑完,把手座標才是停下來的值
    const opened = await pg.waitForSelector('[role="dialog"] [data-slot="surface-body"]', { timeout: 10000 }).then(() => true, () => false)
    if(!opened){ ck(`C4 ${label}:點觸發鈕後面板有打開`, false, '10 秒內沒出現 [role=dialog] 的 surface-body'); continue }
    await untilSettled(pg)
    const handle = await pg.$('[role="dialog"] [aria-label^="拖曳重排 "]')
    if(!handle){
      if (expectHandles) ck(`C4 ${label}:面板裡有拖曳把手`, false, '面板已開啟但 0 個 [aria-label^="拖曳重排 "]')
      else out.push(`… ${label}:0 個拖曳把手 —— 這則 story 沒有排序條件,沒有可拖的列(確定性,不是沒量到)`)
      continue
    }
    const box = await handle.boundingBox()
    const cx = box.x+box.width/2, cy = box.y+box.height/2

    // (1) 零位移:按下、不動、放開 → 不得啟動拖曳、不得播報
    // 以下各段滑鼠 / 鍵盤之間的短暫等待都是「元素早已在畫面上」之後的互動節拍:讓 dnd-kit 感測器處理事件、播報寫進 live region
    await pg.mouse.move(cx, cy); await pg.mouse.down(); await untilSettled(pg) // 按住不動:感測器若(錯誤地)排了啟動計時器,會等它跑完
    const zeroPressed = await pg.evaluate(()=>document.querySelector('[aria-label^="拖曳重排 "]')?.getAttribute('aria-pressed'))
    const zeroLive = await live()
    await pg.mouse.up(); await untilSettled(pg) // 等放開後的狀態清掉
    ck(`C4 ${label}:零位移不得啟動拖曳`, zeroPressed !== 'true', `aria-pressed=${zeroPressed}`)
    ck(`C4 ${label}:零位移不得播報`, zeroLive.length === 0, JSON.stringify(zeroLive))

    // (2) 超過門檻(移 20px)→ 必須啟動,證明門檻不是把功能鎖死
    await pg.mouse.move(cx, cy); await pg.mouse.down()
    for (const dy of [3, 10, 20, 40]) { await pg.mouse.move(cx, cy+dy, {steps:3}); await untilSettled(pg) }
    const movedLive = await live()
    // 用「播報有沒有出現」當拖曳啟動的證明,不用 aria-pressed —— 那個屬性在拖曳結束後就被清掉,
    // 拿它當事後斷言會量到 null 而誤判(2026-09-07 踩過)。
    ck(`C4 ${label}:超過門檻後拖曳仍可啟動(門檻沒把功能鎖死)`,
       movedLive.some(x=>/提起|移到|不在可放置/.test(x.t)), JSON.stringify(movedLive).slice(0,140))
    ck(`C4 ${label}:播報是繁中`, movedLive.length>0 && movedLive.every(x=>/[\u4e00-\u9fff]/.test(x.t)), JSON.stringify(movedLive).slice(0,140))
    await pg.mouse.up(); await untilSettled(pg) // 等放下後的結果播報寫入
    const endLive = await live()
    ck(`C4 ${label}:放開後有結果播報`, endLive.some(x=>/已移動|未變更/.test(x.t)), JSON.stringify(endLive).slice(0,140))

    // (3) C1 的核心:拉起來又放回原位 → 必須說「未變更順序」,不得謊稱成功
    await pg.mouse.move(cx, cy); await pg.mouse.down()
    for (const dy of [3, 10, 20]) { await pg.mouse.move(cx, cy+dy, {steps:3}); await untilSettled(pg) }
    await pg.mouse.move(cx, cy, {steps:5}); await untilSettled(pg)
    await pg.mouse.up(); await untilSettled(pg) // 等「未變更順序」播報寫入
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
    for (const dx of [3,12,30,80,140]) { await pg.mouse.move(hb.x+hb.width/2+dx, hb.y+hb.height/2, {steps:4}); await untilSettled(pg) }
    const during = await pg.evaluate(()=>{
      const ov=document.querySelector('[class*="bg-surface-raised"][class*="pointer-events-none"]')
      return { started: !!ov, ah: ov?ov.getAttribute('aria-hidden'):null,
        dom: document.querySelectorAll('[role="columnheader"]').length,
        at: [...document.querySelectorAll('[role="columnheader"]')].filter(e=>!e.closest('[aria-hidden="true"]')).length }
    })
    await pg.mouse.up(); await untilSettled(pg) // 等放下後 ghost 卸載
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
    await untilSettled(pg)
    const src = await sourceLook()
    ck('C6 前提:對話框那一區改成深色 + 寬鬆後,被拖那一列的列高與字色都變了', !!(before && src && relaid && src.color !== before.color), `列高 ${before?.h} → ${src?.h};字色 ${before?.color} → ${src?.color}`)
    if (src) {
      await pg.mouse.move(src.x + Math.min(src.w, 600) / 2, src.y + src.h / 2)
      const handle = await pg.waitForSelector('[data-row-drag-handle]', { state: 'visible', timeout: 10_000 }).then((h) => h.boundingBox(), () => null)
      if (!handle) ck('C6 找得到列拖曳把手', false)
      else {
        const sx = handle.x + handle.width / 2, sy = handle.y + handle.height / 2
        await pg.mouse.move(sx, sy); await pg.mouse.down()
        for (const [dx, dy] of [[0, 4], [0, 12], [10, 30], [40, 60]]) { await pg.mouse.move(sx + dx, sy + dy, { steps: 3 }); await untilSettled(pg) }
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
        await pg.mouse.up(); await untilSettled(pg)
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
      await pg.keyboard.press('Space'); await untilSettled(pg)
      for (let i = 0; i < n; i++) { await pg.keyboard.press('ArrowRight'); await untilSettled(pg) }
      await pg.keyboard.press('Space'); await untilSettled(pg) // 等放下後的重排 commit 與結果播報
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
      for (const dy of [3, 12, 30, 60]) { await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + dy, {steps:4}); await untilSettled(pg) }
      const mid = await live()
      await pg.mouse.up(); await untilSettled(pg) // 等放下後的結果播報寫入
      const end = await live()
      // 先前的症狀:整趟拖曳下來 live region 維持空字串(繁中那份只有鍵盤路徑在寫,
      // 指標路徑走 dnd-kit 英文預設,而那份預設寫進的是 dnd-kit 自己的 region)
      ck('C2 TreeView 指標拖曳中有繁中播報', mid.some(x => /[\u4e00-\u9fff]/.test(x.t)), JSON.stringify(mid).slice(0,140))
      ck('C2 TreeView 放開後有結果播報', end.some(x => /已移動|未變更|已取消/.test(x.t)), JSON.stringify(end).slice(0,140))
    }
  }

  // ── C2b:TreeView 指標拖進另一個資料夾 → 放下句念那個資料夾(2026-12-03,BL-184;lib/drag-announcements.ts DragOutcome.destination)──
  // 「Settings」(最外層)拖到「Docs」(展開的資料夾)列的正中 = 放進去,接在 2 個子項之後:第 3 項，共 3 項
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
      for (const f of [0.05, 0.3, 0.6, 0.9, 1]) { await pg.mouse.move(from.x, from.y + (to.y - from.y) * f, { steps: 4 }); await untilSettled(pg) }
      await pg.mouse.up(); await untilSettled(pg)
      const end = await live()
      ck('C2b TreeView 拖進資料夾 → 放下句念「到『Docs』底下」與位置', end.some(x => x.t === '已移動項目『Settings』到『Docs』底下，第 3 項，共 3 項'), JSON.stringify(end).slice(0, 160))
    }
  }

  // ── C8:TreeView 拖一列、按 Esc 取消、隔 200ms 才放開 → 那一下不算點擊(拖曳套件只擋取消後 50ms 內的 click);之後真的點一下照樣選取。對照組 = 放開前先送一次按下(清掉旗標)──
  for (const cleared of [false, true]) {
    await open('design-system-components-treeview-展示--drag-and-drop', '[data-tree-row]')
    const state = () => pg.evaluate(() => [...document.querySelectorAll('[data-tree-row]')].map((r) => `${(r.closest('[role="row"]') ?? r).getAttribute('aria-selected')}/${(r.closest('[role="row"]') ?? r).getAttribute('aria-expanded')}`).join(' '))
    const at = await pg.evaluate(() => { const r = document.querySelectorAll('[data-tree-row]')[1].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
    const before = await state()
    await pg.mouse.move(at.x, at.y); await pg.mouse.down(); await pg.mouse.move(at.x + 20, at.y + 4, { steps: 6 }); await untilSettled(pg)
    const started = (await live()).some((x) => x.t)
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(200) // 固定等待:量的就是過了 50ms 才放開
    if (cleared) await pg.evaluate(({ x, y }) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), at)
    await pg.mouse.up(); await untilSettled(pg)
    const after = await state()
    if (cleared) { ck('C8 (對照組)旗標清掉 → 放開就選取了那一列', started && after !== before, `${before} → ${after}`); continue }
    ck('C8 TreeView 拖一列按 Esc 取消後才放開 → 不選取、不開合', started && after === before, `${before} → ${after}`)
    await pg.mouse.click(at.x, at.y); await untilSettled(pg)
    ck('C8 之後點一下照樣選取', (await state()) !== before, await state())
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
      for (const f of [0.05, 0.3, 0.6, 0.9, 1]) { await pg.mouse.move(from.x + (x - from.x) * f, from.y + (y - from.y) * f, { steps: 4 }); await untilSettled(pg) }
      const mid = await live()
      // 指示線 = lib/drag-visual.ts dropIndicatorRow(同 data-table-invariants.mjs 的認法)
      const line = await pg.evaluate(() => !!document.querySelector('[data-tree-id] .h-0\\.5.bg-primary'))
      await pg.mouse.up(); await untilSettled(pg)
      return { started: mid.length > 0, line, end: await live() }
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
        await pg.mouse.move(rows[0].x, rows[0].y); await pg.mouse.down(); await untilSettled(pg); const held = await live(); await pg.mouse.up(); await untilSettled(pg)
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
    // (d) 拖回原位(第一個子項拖到第二個子項的上緣):沒有指示線、順序不變、念「未變更順序」;對照組:同一項拖到它的下緣就會換
    for (const [at, want] of [[0.12, false], [0.88, true]]) {
      await open(storyId, '[data-tree-row]')
      const rows = await treeRows()
      const first = rows.findIndex((r, i) => r.level === 2 && rows[i + 1]?.level === 2)
      if (first < 0) { ck('C7 (d) 找得到相鄰的兩個子項', false, JSON.stringify(rows).slice(0, 160)); break }
      const [source, target] = [rows[first], rows[first + 1]]
      const before = await order()
      const { started, end, line } = await dragTo(source, target.x, target.top + target.h * at)
      const moved = (await order()) !== before
      ck(`C7 (d) TreeView 拖到下一項的${want ? '下緣 → 有指示線、換過去(對照組)' : '上緣(= 原位)→ 沒有指示線、不換、念「未變更順序」'}`, started && line === want && moved === want && end.some((x) => (want ? /已移動/ : /未變更順序/).test(x.t)), JSON.stringify({ started, line, moved, end }).slice(0, 200))
    }
  }
} catch (e) {
  if (!(e instanceof StoryRenderInstrumentError)) { report404(); throw e }
  instrumentFailure = e
}
finally { await closeBrowserBetweenRounds(br); await server.stop() }

const escapeCode = await escapeRun
{
  const lines = []
  for (const [i, { lines: mine, failed, instrument }] of (await sourceRuns).entries()) {
    // 一段回來卻一列都沒有 = 沒量,不讀成通過
    const lost = instrument ?? (mine.length ? null : '一列都沒量到')
    lines.push(...mine); fail += failed
    if (lost) { fail++; lines.push(`✗ ${INSTRUMENT_FAIL_MARKER} ${SOURCE_PARTS[i]}:${lost}`) }
  }
  out.unshift(...lines)
}
console.log(out.join('\n'))
// 儀器失效優先於任何判定:沒渲染出來的 story 不是「通過」也不是「產品不符」
if (instrumentFailure) {
  console.error(`\n✗ ${instrumentFailure.message}`)
  report404()
  console.error(`  上面 ${out.length} 行是量到的;主段停下之後的各項沒有量。`)
  process.exit(1)
}
if (escapeCode) fail++
console.log(fail?`\n✗ ${fail} 項未通過`:'\n✓ 全部通過')
if(fail) report404()
process.exit(fail?1:0)
