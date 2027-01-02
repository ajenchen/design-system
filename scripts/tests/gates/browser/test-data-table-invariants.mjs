#!/usr/bin/env node
// meta-test for data-table-invariants — 注入已知違規 → gate 必 exit≠0 → 還原(PNG P4.3 gate-meta-test 家族)
//
// data-table-invariants.mjs 是 Playwright runtime gate:拿 built storybook-static 起 http server,
// 量 DataTable 渲染後的 pixel 不變條件(I1-I7)。本 meta-test 針對 I6 =「@lg 全 cell/header 字級必
// 16px(text-body-lg)」注入違規:改 built CSS 的 `--font-body-lg-size` token(= text-body-lg 字級來源)
// → 全 lg 文字字級崩 → I6 FAIL,gate exit 1。
//
// 兩個 runtime-gate 專屬處理(vs 純 source-reading gate 的 meta-test):
//   1) 前置:此 gate 需 built storybook-static。gate-meta lane 裡由宣告 storybook: "lane-build" 的 lane 先建好
//      (scripts/tools/run-gate-meta-tests.mjs);這支自己不再建(2026-10-14 起,SM2)。
//   2) 注入目標 CSS 檔名帶 build hash(preview-<hash>.css)→ 動態掃 assets/*.css 找含該 token 的檔,不寫死。
//   3) **注入只寫在建置的私有複本上**(2026-09-25):閘有 `--build=<dir>` 之後,不再原地改工作樹的 storybook-static。
//      原本是改完 → 跑 → 寫回:注入期間任何人(別的閘、別的 agent)對 storybook-static 建快照,拿到的會是**重簽過清單的
//      注入版**,完整性核對擋不下來(清單是對的),量到 11px 字級卻以為是產品(M37:把「路徑」當成「建置身分」)。
//      中途被中止還會把注入版留在工作樹。複本在 os.tmpdir(),結束一律刪;工作樹的建置全程唯讀。
//   4) **元件邏輯的壞法改在原始碼上、再打包成那份複本**(2026-12-30;下方 SOURCE_BREAKS):原本是拿正規式去改壓縮後的 JS,
//      原始碼換個同義寫法(`.length > 0` → `.length`)壓出來就不同,對照組過期、要等夜間才知道。現在錨點是原始碼原文,
//      開頭就核對每一段剛好出現一次。多建一次約一分鐘;閘本身吃的仍是整份 Storybook,所以不能只打包元件。
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { repoScratchDir } from '../../../lib/repo-scratch.mjs'
import { resignBuildManifest } from '../../../lib/storybook-static-snapshot.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
const GATE = join(ROOT, 'scripts/gates/browser/data-table-invariants.mjs') // 無 --check;唯一的參數是 --build=<建置目錄>(預設 storybook-static)
// 閘分得開的兩半(PR 也是這樣拆)同時跑,合起來 = 每一條各一次;一條龍跑完再跑下一趟,兩趟就撞滿單支預算(2026-12-28)
const runGate = async (args = []) => {
  const halves = await Promise.all([0, 1].map((k) => new Promise((done) => {
    const child = spawn(process.execPath, ['--', GATE, `--shard=${k}/2`, ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
    const out = { stdout: '', stderr: '' }
    for (const name of ['stdout', 'stderr']) child[name].setEncoding('utf8').on('data', (text) => { out[name] += text })
    child.on('error', (error) => { out.stderr += `\n${error}` })
    child.on('close', (status) => done({ status: status ?? 1, text: `${out.stdout}${out.stderr}` }))
  })))
  return { status: halves.find(({ status }) => status !== 0)?.status ?? 0, text: halves.map(({ text }) => text).join('\n') }
}

// 前置:需要已 build 的 storybook-static。gate-meta lane 裡**唯一**的建置者是 lane 本身
// (pairedMeta.lanes 裡 storybook: "lane-build" 的 lane 先 build 一次再跑成員,scripts/tools/run-gate-meta-tests.mjs)。
// 2026-10-14 以前這裡會在拋棄式快照裡自己 build —— 於是排在它後面、本來「缺建置 → 略過」的瀏覽器 meta-test
// 全部變成真跑,夜間 45 分鐘上限連 7 晚被撐爆(待辦總帳 SM2)。缺建置就照實紅,不再順手建。
const STATIC = join(ROOT, 'storybook-static')
if (!existsSync(STATIC)) {
  console.error('✗ storybook-static 缺 — 先 `npm run build-storybook`(data-table-invariants 需 built artifact 才能跑;gate-meta lane 由宣告 storybook: "lane-build" 的 lane 先建好)')
  process.exit(1)
}

// 注入目標:含 `--font-body-lg-size:` 的 built CSS(檔名帶 build hash → 動態掃,禁寫死)
const TOKEN_RE = /(--font-body-lg-size:)[^;}]+/

// ── 元件邏輯的壞法:原始碼原文 → 改壞的寫法。各條為什麼、該紅哪一條,寫在下方 ㉒ ㉓ ㉘ 各段 ──
const DATA_TABLE = 'packages/design-system/src/components/DataTable/data-table.tsx'
const ROW_MOVE = 'packages/design-system/src/components/DataTable/lib/row-move.ts'
/** 只在網址帶 bl084=<趟名> 的那幾趟生效 */
const on = (tags) => `/bl084=(${tags})(&|$)/.test(decodeURIComponent(location.search))`
const SOURCE_BREAKS = [
  ['㉒', DATA_TABLE, 'for (const node of v.elementsCache.values()) {', 'for (const node of [] as Element[]) {'],
  ['㉓', DATA_TABLE, 'virtualizer.elementsCache.get(row.id) !== el) virtualizer.measureElement(el)', 'virtualizer.elementsCache.get(row.id) !== el && !(window as any).__dtFreeze) virtualizer.measureElement(el)'],
  ['⑫ 擴範圍', DATA_TABLE, 'scrollCellIntoView(toCellId, fromRowIdx + arrow[0], arrow)', `location.search.includes('focus-cell') || scrollCellIntoView(toCellId, fromRowIdx + arrow[0], arrow)`], // 只弄壞量擴範圍的那一則;量 F2 的那一則要先擴得出去
  ['⑫ 進編輯', DATA_TABLE, 'scrollCellIntoView(selectedCellId, cursorRowIndex!)\n          enterCellEdit(', 'enterCellEdit('],
  ['⑫ 進控件', DATA_TABLE, 'if (!toRoot && !cell && ++frames < 30)', 'if (!spreadsheetMode && !cell && ++frames < 30)'],
  ['⑫ 看值', DATA_TABLE, ' || (!allCols.indexOf(curColId) && row.getCanExpand())', ''],
  ['⑫ 照捲', DATA_TABLE, ': cellHasOpenTarget(meta?.type, row.getValue(curColId), meta, row.original)', ': true'],
  ['㉘ (a)', ROW_MOVE, 'current = tree.parentOf.get(current)', 'current = undefined'],
  ['㉘ (h)', DATA_TABLE, `const BLOCKED_TREE_SELECTOR = '[inert],[aria-hidden="true"]'`, `const BLOCKED_TREE_SELECTOR = '[inert]'`],
  ['㉘ (l)', DATA_TABLE, 'return !!row && getRowCanDrag(row.original)', `return ${on('T11')} || (!!row && getRowCanDrag(row.original))`],
  ['㉘ (m)', DATA_TABLE, `  if (result != null && typeof (result as PromiseLike<unknown>).then === 'function') {`, `  if (${on('T12ok|T12fail|T12drag|T12sync|T12reject')}) return true\n  if (result != null && typeof (result as PromiseLike<unknown>).then === 'function') {`],
  ['㉘ (n)', DATA_TABLE, `if (position === 'rejected') rejectedDropRef.current = rowId`, `if (position === 'rejected' && !${on('T13')}) rejectedDropRef.current = rowId`],
  ['㉘ (o)', DATA_TABLE, `if (!over && type === 'row' && rejectedTargetId != null)`, `if (!over && type === 'row' && (rejectedTargetId != null || ${on('T13out|T13home')}))`],
  ['㉘ (o2)', DATA_TABLE, 'onDragCancel={resetDrag}\n          onDragEnd={handleDragEnd}', `onDragCancel={${on('T13esc')} ? handleDragEnd : resetDrag}\n          onDragEnd={handleDragEnd}`],
  ['㉘ (p)', DATA_TABLE, 'textOrNone(row && getRowName?.(row.original))', `textOrNone(row && (${on('T14')} ? undefined : getRowName?.(row.original)))`],
  ['㉘ (q)', DATA_TABLE, `new Set(rowMoveActionsKey.split(' ')`, `new Set((${on('T15only|T15order')} ? 'up down move-to' : rowMoveActionsKey).split(' ')`],
  ['㉘ (r)', DATA_TABLE, '(rowMoveEnabled && rowMoveActions.length ? autoRowMoveActions : undefined)', `(rowMoveEnabled && (rowMoveActions.length || ${on('T15none')}) ? autoRowMoveActions : undefined)`],
  ['㉘ (s)', DATA_TABLE, `.filter((action) => action !== 'move-to' || treeMove)`, `.filter((action) => action !== 'move-to' || treeMove || ${on('T15reorder')})`],
  ['㉘ (t)', ROW_MOVE, 'isCurrent: (trip) => mounted && trip === latest,', `isCurrent: (trip) => mounted && (trip === latest || ${on('T12late')}),`],
]
/** 改壞後的原始碼:{ 絕對路徑: 全文 }。錨點不是剛好一處 = 原始碼改了、這一條要跟著改(先於任何建置與量測) */
function brokenSources() {
  const files = {}, stale = []
  for (const [name, file, from, to] of SOURCE_BREAKS) {
    const path = join(ROOT, file)
    files[path] ??= readFileSync(path, 'utf8')
    const hits = files[path].split(from).length - 1
    if (hits === 1) files[path] = files[path].replace(from, () => to)
    else stale.push(`${name} 在 ${file} 找到 ${hits} 處,要剛好 1 處:${from}`)
  }
  if (stale.length) { console.error(`✗ 原始碼裡要改壞的那段變了 —— 照現在的寫法改 SOURCE_BREAKS,meta-test 無效\n  ${stale.join('\n  ')}`); process.exit(1) }
  return files
}
const STORYBOOK = join(ROOT, 'node_modules/storybook/dist/bin/dispatcher.js')
/** 用改壞的原始碼建一份 Storybook 到 outputDir。工作樹一個字不改:另開一份設定,沿用 .storybook,只多一支換掉那幾個檔內容的外掛 */
function buildBroken(files, outputDir) {
  const config = repoScratchDir('data-table-meta-')
  const own = join(ROOT, '.storybook')
  try {
    writeFileSync(join(config, 'main.mjs'), `import { writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import base from ${JSON.stringify(join(own, 'main.ts'))}
const files = ${JSON.stringify(files)}, loaded = new Set()
export default {
  ...base,
  stories: base.stories.map((glob) => relative(${JSON.stringify(config)}, join(${JSON.stringify(own)}, glob))),
  // Storybook 以設定資料夾的上一層當專案根;這份設定不在 repo 根底下一層,兩處都指回去
  framework: { ...base.framework, options: { ...base.framework.options, builder: { ...base.framework.options?.builder, viteConfigPath: ${JSON.stringify(join(ROOT, 'vite.config.ts'))} } } },
  viteFinal: async (config, options) => {
    const next = base.viteFinal ? await base.viteFinal(config, options) : config
    return { ...next, root: ${JSON.stringify(ROOT)}, plugins: [{
      name: 'broken-sources', enforce: 'pre',
      load(id) { const path = id.split('?')[0]; if (path in files) { loaded.add(path); return files[path] } },
      closeBundle() { writeFileSync(${JSON.stringify(join(config, 'loaded.json'))}, JSON.stringify([...loaded])) },
    }, ...(next.plugins ?? [])] }
  },
}
`)
    writeFileSync(join(config, 'preview.tsx'), `import preview from ${JSON.stringify(join(own, 'preview.tsx'))}\nexport default { ...preview }\n`)
    const built = spawnSync(process.execPath, ['--', STORYBOOK, 'build', '--config-dir', config, '--output-dir', outputDir, '--quiet'],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    const loaded = existsSync(join(config, 'loaded.json')) ? JSON.parse(readFileSync(join(config, 'loaded.json'), 'utf8')) : []
    const missing = Object.keys(files).filter((path) => !loaded.includes(path))
    if (built.status === 0 && !missing.length) return
    console.error(`✗ 改壞的 Storybook ${built.status === 0 ? `沒有載入改壞的 ${missing.join('、')}` : `建不出來(exit ${built.status ?? built.signal})`} —— meta-test 無效\n${`${built.stderr}${built.stdout}`.trim().split('\n').slice(-30).join('\n')}`)
    throw new Error('改壞的 Storybook 不能用')
  } finally {
    rmSync(config, { recursive: true, force: true })
  }
}
const broken = brokenSources()

let ok = true

// 1) 現況必 PASS
if ((await runGate()).status !== 0) { console.error('✗ baseline run 應 PASS 卻 FAIL'); process.exit(1) }

// 2) 注入違規(--font-body-lg-size → 11px → text-body-lg @lg 字級崩)→ I6 必 FAIL —— 在**私有複本**上做,工作樹的建置不動
// 注入是**刻意**改建置:複本的 build-info.json 檔案清單跟著重簽(2026-09-25 起快照會逐檔核對大小),
// 否則閘會先以「建置不完整 / INSTRUMENT-FAIL」拒絕 —— 那個紅不是偵測到違規,算成「被抓」就是假證明(M37)。
const copyRoot = mkdtempSync(join(tmpdir(), 'data-table-meta-'))
try {
  const copy = join(copyRoot, 'storybook-static')
  buildBroken(broken, copy)
  copyFileSync(join(STATIC, 'build-info.json'), join(copy, 'build-info.json')) // 同一個 commit 建的;檔案清單在下面重簽
  const assetsDir = join(copy, 'assets')
  const copiedTarget = readdirSync(assetsDir).filter((f) => f.endsWith('.css')).map((f) => join(assetsDir, f)).find((p) => TOKEN_RE.test(readFileSync(p, 'utf8')))
  if (!copiedTarget) { console.error('✗ 找不到含 --font-body-lg-size token 的 built CSS — 無法注入,拒絕假綠(meta-test 無效)'); process.exit(1) }
  writeFileSync(copiedTarget, readFileSync(copiedTarget, 'utf8').replace(TOKEN_RE, (_m, p1) => `${p1}11px`))
  // 第二~四個違規(2026-09-29,I34 / I35 / I36):在複本的 iframe.html 開頭掛兩支捕獲階段的聽者(React 掛在 root 容器,document 的捕獲聽者先跑):
  //   click —— 目標**就是**選取欄的列身格容器本身(不是裡面的勾選框)時吞掉 = 2026-09-24「把整格的 onClick 拿掉」的形狀:空白處點下去沒事、
  //            勾選框自己照常。不用 CSS pointer-events:none 做這件事:那會讓 elementFromPoint 落到列上,I34 的儀器對照(落點屬於那一格)
  //            先判儀器失效,紅在錯的地方(2026-09-29 第一版就是這樣,meta-test 自己抓到)。
  //   keydown —— Shift+方向鍵、以及輸入框裡的 F2 吞掉 = 2026-09-29 前「Shift 被忽略」「編輯中 F2 無作用」的形狀;其他鍵(I32 / I33 的方向鍵、Esc、Enter)照常。
  // 第五~七個違規(2026-11-26,I40 瀏覽器那三條;select 欄依列可選項):一支 MutationObserver 把選單 / 觸發欄位改成壞掉時的長相 ——
  //   ⑤ 完成那一列的狀態選單(有「完成」、沒有「未開始」「取消」的那份)多塞一項「未開始」= getRowOptions 沒被套用、不允許的值出現;
  //   ⑥ RDM-103 狀態格的編輯觸發欄位文字換成原始值 done = 目前值沒補回、Select 只剩原值;
  //   ⑦ 五個狀態都在的那份選單(篩選值清單)把「受阻」的 role 拿掉 = 篩選被換成某一列的清單、少了值。
  //   優先級選單(I40 的儀器對照)不含這些字,不受影響 —— 對照組紅在產品斷言上,不是儀器失效。
  const BREAK = '<script>'
    // 對話框內按 Tab 到表格停點又被送回首站。只動既有 Dialog 夾具，I32 要抓到焦點移動兩次。
    // I32 步驟 11(2026-12-24):空狀態的按鈕一拿到焦點就放掉 = 不在 Tab 順序裡;內層表列動作按 Tab 送回同一張表的第一顆勾選框 = 繞圈出不去。
    + 'document.addEventListener("focusin",function(e){if(e.target.matches("[data-first-line-fixture] [data-datatable-empty] button"))e.target.blur()},true);'
    + 'document.addEventListener("keydown",function(e){if(e.key!=="Tab"||e.shiftKey||!e.target.matches("[data-first-line-inner] [data-row-actions] button"))return;e.preventDefault();e.stopImmediatePropagation();e.target.closest("[data-first-line-inner]").querySelector("[data-row-index] [role=checkbox]").focus()},true);'
    + `document.addEventListener("focusin",function(e){if(e.target.matches("[data-first-line-dialog] [data-datatable-scroll-stop]")){var d=e.target.closest('[role="dialog"]');queueMicrotask(function(){d.querySelector("button").focus()})}},true);`
    + 'document.addEventListener("click",function(e){var t=e.target;if(t&&t.getAttribute&&t.getAttribute("data-column-id")==="__select__")e.stopImmediatePropagation()},true);'
    + 'document.addEventListener("keydown",function(e){var t=e.target&&e.target.tagName;if((e.shiftKey&&/^Arrow/.test(e.key))||(e.key==="F2"&&(t==="INPUT"||t==="TEXTAREA")))e.stopImmediatePropagation()},true);'
    // 第八個違規(2026-11-27,I44):目標在 role=switch 裡的 click 一律吞掉 = 開關格不接點擊(滑鼠與空白鍵都經 click);勾選框不受影響
    + 'document.addEventListener("click",function(e){var t=e.target;if(t&&t.closest&&t.closest("[role=\\"switch\\"]"))e.stopImmediatePropagation()},true);'
    // 第十一個違規(2026-11-27,I44 選取欄):點選取欄的勾選框之後,順手點同一列的「客戶」格 = 試算表的選取欄把格游標搬走
    //   (只有訂閱範例有 customer 欄,其他範例不受影響;選取欄畫在釘選面板的同一列,用 data-row-index 配對,不靠同一個列元素)
    + 'document.addEventListener("click",function(e){var t=e.target;var k=t&&t.closest&&t.closest("[data-column-id=\\"__select__\\"] [role=\\"checkbox\\"]");if(!k)return;var r=k.closest("[data-row-index]");var c=r&&document.querySelector("[data-row-index=\\""+r.getAttribute("data-row-index")+"\\"] [data-column-id=\\"customer\\"]");if(c)setTimeout(function(){c.dispatchEvent(new MouseEvent("click",{bubbles:true}))},0)},true);'
    // ㉜(2026-12-13,I60 第 3 條;BL-483 規格核對必修 3):沒收到按下、只收到放開的那一顆列勾選框也補一次 click
    //   = 拿掉 data-table.tsx 的 armed 判斷(spaceArmedCheckboxes)的形狀 → I60「接到焦點的那一格(與其他列)不切換」必紅。
    //   按下時記下焦點那一顆,放開時焦點換了才補 —— 同一顆按下放開(I60 第 1、2 條)不受影響。
    + '(function(){var d=null;var S="[data-row-index] [data-column-id=\\"__select__\\"] [role=\\"checkbox\\"]";document.addEventListener("keydown",function(e){if(e.key===" "&&!e.repeat)d=document.activeElement},true);document.addEventListener("keyup",function(e){if(e.key!==" ")return;var t=document.activeElement;if(t&&t!==d&&t.matches&&t.matches(S))t.click();d=null},true)})();'
    // ㉛(2026-12-13,I60;BL-483):列勾選框上 Space 按下(第一下,非連發)就補一次 click = 修前「按下就切換」的形狀
    //   (修前 onKeyDown 直接 toggleRow;放開那一下修後還會再切一次,所以按住時是勾、放開後變回未勾)→ I60「按住 Space 不放不切換」必紅。
    //   只打表身列的勾選框(表頭全選框不在 [data-row-index] 裡;I44 的開關格與試算表選取欄不經 Space)。
    + 'document.addEventListener("keydown",function(e){if(e.key!==" "||e.repeat)return;var t=e.target;if(t&&t.closest&&t.closest("[data-row-index] [data-column-id=\\"__select__\\"] [role=\\"checkbox\\"]"))t.click()},true);'
    + 'new MutationObserver(function(){'
    + 'document.querySelectorAll("[cmdk-root]").forEach(function(root){var opts=[].slice.call(root.querySelectorAll("[role=\\"option\\"]"));if(!opts.length)return;var t=opts.map(function(o){return o.textContent.trim()});'
    + 'if(t.indexOf("完成")>=0&&t.indexOf("未開始")<0&&t.indexOf("取消")<0&&!root.querySelector("[data-i40-injected]")){var c=opts[0].cloneNode(false);c.setAttribute("data-i40-injected","");c.textContent="未開始";opts[0].parentNode.appendChild(c)}'
    + 'if(["未開始","進行中","受阻","完成","取消"].every(function(x){return t.indexOf(x)>=0})){opts.forEach(function(o){if(o.textContent.trim()==="受阻")o.setAttribute("role","none")})}});'
    + 'var tr=document.querySelector("[data-cell-id=\\"RDM-103:status\\"] [role=\\"combobox\\"]");if(tr&&tr.textContent.trim()!=="done")tr.textContent="done"'
    + '}).observe(document.documentElement,{childList:true,subtree:true,characterData:true});'
    // 第十二、十三個違規(2026-11-29,I45 公開的 focusCell;0.1.0-beta.155 規格核對必修「I45 缺弄壞會紅」)。只打兩則 focusCell 範例
    // (依 story id 分;其他範例不受影響),各自弄壞 focusCell 的一件事:
    //   ⑫ 試算表範例(…--focus-cell):按「前往」之後 3 秒內,焦點一進表格就被搬回 SKU 輸入框 = focusCell 沒把焦點放過去
    //      (修前的樣子:產品自己查 DOM,焦點留在輸入框)→「格游標 + 焦點在表格裡」「之後按 ↓ 從那一格走」必紅;
    //      「找不到的 SKU 回 false」「不進編輯」是對照列,照綠(注入只動焦點與按鈕位置)。
    //      同一則另外把「前往」往下推 25px(2026-12-24;= 修前的樣子:按鈕在 Field 外面,「找不到這個 SKU」把它推下去)
    //      →「找不到時『前往』仍與輸入框同一行」必紅。
    //      同一則的表格橫捲寫入(scrollLeft)吞掉(= 修前的樣子:那一列還沒掛上就只往下捲,BL-1640)→「390 寬」前兩條必紅。
    //      Shift+方向鍵擴完範圍不捲、按 F2 不先捲回起點(SOURCE_BREAKS「⑫ 擴範圍」「⑫ 進編輯」)→「按住 Shift 按」四條、「按 F2」那條必紅。
    //      起點裝控件、列已卸載時不等它掛上(「⑫ 進控件」= 焦點停在表格上,要再按一次)→ 裝控件的三條必紅;
    //      只看值、不看展開箭頭(「⑫ 看值」)→ 展開箭頭那條紅;沒有東西可進也捲(「⑫ 照捲」)→ 沒有控件的勾選格那條紅。
    //   ⑬ 一般模式量測頁(…--focus-cell-probe):表格裡的程式捲動(scrollTo / scrollTop)一律吞掉 = focusCell 沒把看不到的列捲過去
    //      (虛擬捲動下那一格永遠掛不上)→「一般模式:捲進畫面、焦點落在那一格」必紅。
    + 'var fcq=decodeURIComponent(location.search);'
    + 'if(/--focus-cell(&|$)/.test(fcq)){var fct=0;'
    + 'var fcs=document.createElement("style");fcs.textContent="form button[type=submit]{position:relative;top:25px}";document.documentElement.appendChild(fcs);'
    + 'document.addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest("button");if(b&&b.textContent.trim()==="前往")fct=Date.now()},true);'
    + 'document.addEventListener("focusin",function(e){if(!fct||Date.now()-fct>3000)return;var r=document.querySelector("[data-data-table-outer]");var i=document.querySelector("input[placeholder^=\\"例\\"]");if(r&&i&&r.contains(e.target))setTimeout(function(){i.focus()},0)},true);'
    + 'var fcSl=Object.getOwnPropertyDescriptor(Element.prototype,"scrollLeft");Object.defineProperty(Element.prototype,"scrollLeft",{configurable:true,get:fcSl.get,set:function(v){if(!(this.closest&&this.closest("[data-data-table-outer]")))fcSl.set.call(this,v)}})}'
    + 'if(/--focus-cell-probe(&|$)/.test(fcq)){var fcIn=function(el){return !!(el&&el.closest&&el.closest("[data-data-table-outer]"))};'
    + 'var fcSd=Object.getOwnPropertyDescriptor(Element.prototype,"scrollTop");Object.defineProperty(Element.prototype,"scrollTop",{configurable:true,get:fcSd.get,set:function(v){if(!fcIn(this))fcSd.set.call(this,v)}});'
    + 'var fcSo=Element.prototype.scrollTo;Element.prototype.scrollTo=function(){if(!fcIn(this))return fcSo.apply(this,arguments)}}'
    // 第十五、十六個違規(2026-12-01,I51 / I52;BL-159 整列置中):只打第一行對齊夾具裡寫了 verticalAlign="middle" 的組合(依網址 tblcfg 分),
    //   ⑮ 成員表那組(欄裡有 t_title 的只有它)把格子改回靠上 = 置中沒生效 → I51「各格內容 … 中線 = 列中線」必紅;明寫 top 的對照組不受影響。
    //      只打 t_title 那組:⑳ 要用「只有自訂格(兩行 + 32 下拉)」那組的明寫 middle 當真的置中來比,⑮ 打到它就互相遮蔽;
    //   ⑯ 該擋下的兩種表(可編輯欄 / 換行欄;cellErrors 從 BL-168 (8) 起不是表層擋因)反而整格置中 = 沒退回第一行規則 → I52「退回第一行規則」必紅。
    + 'var rhq=decodeURIComponent(location.search);'
    + 'if(/first-line-matrix/.test(rhq)&&/"verticalAlign":"middle"/.test(rhq)){var rhs=document.createElement("style");'
    + 'rhs.textContent=/"editable":true|t_wrap/.test(rhq)'
    + '?"[data-cell-id]{align-items:center!important}[data-cell-id]>span:last-child{align-self:stretch!important;align-items:center!important}"'
    + ':(/t_title/.test(rhq)?"[data-cell-id]{align-items:flex-start!important}[data-cell-id]>span:last-child{align-self:flex-start!important}":"")'
    // ⑲(2026-12-01 驗證必修,I51「置中對靠上逐列等高」):只拿掉置中那個第一行盒(FIRST_LINE_BOX_MIDDLE:self-center + 最小高)的最小高
    //   = 只有自訂文字格的表置中後變矮(md 41 → 39)→「只有自訂文字格」那幾組必紅(驗證者第三輪:帶數字欄的組抓不到這個方向)
    //   列自己也有最矮高(2026-12-28 起,欄全部釘住時中間那一區沒有格子可撐),一起拿掉才只剩盒在撐;不加 !important,三區等高寫在列上的行內 min-height 照留
    + '+"[class*=\'self-center\'][class*=\'min-h-[var(--table-first-line)]\']{min-height:0!important}[data-row-index]{min-height:0}";'
    + 'document.head.appendChild(rhs)}'
    // ⑳(2026-12-01,I51「不寫 = 自動」;預設改回靠上):第一行夾具裡跟內容長、沒寫 verticalAlign 的組,夾具讀到的網址參數補上 verticalAlign:"top"
    //   = 表格把「不寫」當成 top(resolveVerticalAlign(verticalAlign ?? 'top', …) 的樣子,不是用 CSS 仿)→
    //   「不寫 = 自動|只有自訂格(兩行 + 32 下拉):沒有擋因 = 明寫 middle」必紅;擋下的表與全部單行的表本來就畫成一樣,不受影響。
    + 'var dq=new URLSearchParams(location.search),dc=dq.get("tblcfg");'
    + 'if(/first-line-matrix/.test(dq.get("id")||"")&&dc){try{var dj=JSON.parse(dc);'
    + 'if(dj.hug===true&&!("verticalAlign" in dj)){'
    // ㉑(2026-12-01,I52「擋下的表 + 不寫 = 明寫 top」):換行欄那組(欄 = c_span + t_wrap)不寫 verticalAlign 時反而整格置中
    //   = 自動被擋卻照樣置中 → I52「有換行欄 + 不寫 verticalAlign:= 明寫 top」必紅(只打這一組;I14 等其他擋下的表不動)
    + 'if(JSON.stringify(dj.cols)===\'["c_span","t_wrap"]\'){var wfs=document.createElement("style");'
    + 'wfs.textContent="[data-cell-id]{align-items:center!important}[data-cell-id]>span:last-child{align-self:stretch!important;align-items:center!important}";'
    + 'document.head.appendChild(wfs)}'
    + 'else{dj.verticalAlign="top";dq.set("tblcfg",JSON.stringify(dj));history.replaceState(history.state,"",location.pathname+"?"+dq.toString()+location.hash)}'
    + '}}catch(e){}}'
    // ㉗(2026-12-04,BL-168 (3);規劃檔 5.6 對照組「把某一格的內容截斷(放回超出隱藏)→ 逐列對模型值必紅」):只打「自訂字 / 圖示 + 字」那一組
    //   (欄序 c_prim … t_wrap 只有它),每一列釘回標準列高、超出隱藏 = 合成前固定列的樣子 → I14「每一列框高 = 取大者(x, 內容 + 上內距 + 下內距 + 分隔線)」sm / md / lg 必紅。
    //   min-height 一併蓋掉:三區等高寫在列上的行內 min-height 會撐開被釘住的高。
    + 'if(/first-line-matrix/.test(rhq)&&/"cols":\\["c_prim","c_span","c_flex","c_itemprefix","c_num","t_wrap"\\]/.test(rhq)){var ck27=document.createElement("style");'
    + 'ck27.textContent="[data-first-line-fixture] [role=row][data-row-index]{min-height:0!important;height:var(--table-standard-row)!important;overflow:hidden!important}";document.head.appendChild(ck27)}'
    // 第十四、十七、十八個違規(I50;依網址只打第一行夾具裡傳了 x 的組合,互不遮蔽):
    //   ⑭ 一般組合:表格根元素的 --table-standard-row 被 !important 蓋成無效值 = standardRowHeight 沒生效 →「生效標準列高 = 56」「虛擬捲動估計值 = x」必紅;
    //   ⑰ 格子裡的表格(c_inner):內層根元素不自己宣告、改成繼承 = 修前內層吃到外層 x 的樣子 →「內層列高 = 40」必紅(⑭ 會把外層也蓋掉、遮住這條,所以分開);
    //   ⑱ 拖曳(drag):根元素外的影子外殼拿不到 x = 修前影子 40 的樣子 →「影子列高 = 被拖那一列」必紅。
    //   ⑭ 只打「md x=56(合成前的固定表)」那一組與有表身上限的組(虛擬捲動估計值、Dialog;2026-12-02 起收窄):其餘五組 I50 標準列高留給 ㉖ 量「往下推 1px」,
    //      不被 ⑭ 的「x 沒生效」遮住(「md x=56(合成前的固定表)」那組兩個注入都打到,㉖ 的判定對它只要求紅、不是儀器失效)。
    + 'if(/first-line-matrix/.test(rhq)&&/"standardRowHeight"/.test(rhq)){var sxs=document.createElement("style");'
    + 'var sx14=/"maxHeight"/.test(rhq)||(/"hug":false/.test(rhq)&&/"standardRowHeight":56/.test(rhq)&&/"rowCount":3/.test(rhq));'
    + 'sxs.textContent=/c_inner/.test(rhq)?"[data-first-line-inner] [data-table-size]{--table-standard-row:unset!important}"'
    // ⑱ 從 2026-12-04(BL-084)起要連影子列自己的行內 min-height 一起拿掉:影子多區分支改成淺拷貝主區那一列後,列上的 min-height(三區等高寫在列上的那個)
    //   跟著進影子,只拿掉外殼的 x 時格子縮成 39、列仍被 min-height 撐在 56,量不出來(探針實測:只拿掉 x → 影子 56;x + min-height 都拿掉 → 40)。
    + ':/"drag":true/.test(rhq)?"[data-table-size]:not([data-data-table-outer]){--table-standard-row:initial!important}[data-table-size]:not([data-data-table-outer]) [role=row]{min-height:0!important}"'
    + ':sx14?"[data-data-table-outer]{--table-standard-row:initial!important}":"";'
    // ㉖(2026-12-02,I50「每一格第一行中線」;fable-r7/framing-i50.md 第 4 節):第一行夾具裡傳了 x 的組合,每一格的直接子元素往下推 1px
    //   (translate,不動版面、不改定位方式)= 第一行往下掉 1px → I50 六組「每一格第一行中線」必紅、不是儀器失效(判定在下方「㉖ 的判定」)。
    //   舊量法(字面盒、期望值不扣分隔線)在字面盒不對稱的字型(CI)下會漏報這 1px:固定列 −1 + 1 = 0、跟內容長 −0.5 + 1 = +0.5 踩線過。
    + 'sxs.textContent+="[data-first-line-fixture] :is([role=cell],[role=gridcell])>*{translate:0 1px!important}";'
    + 'document.head.appendChild(sxs)}'
    // ㉙(2026-12-04,I50「拖曳影子:影子列高 = 被拖那一列」;BL-084):只打第一行夾具裡開了拖曳、沒傳 x 的組合(sm / lg;⑱ 打的是傳了 x 的組),
    //   影子裡的列畫了分隔線、格子卻沒扣那條線寬 = BL-084 前影子多區分支的樣子(外殼另起一個 div、只抄 className —— 線是 class 畫的,
    //   列的屬性全丟、格子不扣;有了 DS 自動補的 ⋯ 欄後每一張可拖的表都走這條)→ sm / lg 兩組必紅在「影子 33 / 49」、不是儀器失效。
    //   修前 build(build-storybook#4)實跑同一組就是 32 / 33、48 / 49;歸因探針:影子列逐一拿掉屬性,只有拿掉 data-row-divider 會變高。
    //   2026-12-12 BL-447 起線也由 data-row-divider 畫(旗標同時畫線、讓格子扣線寬),單純拿掉旗標 = 線與扣同時消失、列高不變,
    //   所以注入改成「線照畫、扣的值歸 0」= 畫線與扣線寬兩件事脫鉤的樣子(這正是單一旗標要擋的那一類)。
    + 'if(/first-line-matrix/.test(rhq)&&/"drag":true/.test(rhq)&&!/"standardRowHeight"/.test(rhq)){var dhd=document.createElement("style");'
    + 'dhd.textContent="[data-table-size]:not([data-data-table-outer]) [data-row-divider]{--table-row-divider:0px!important;border-bottom:1px solid var(--divider)!important}";document.head.appendChild(dhd)}'
    // ㉚(2026-12-13,BL-461;user「然後確保第一列真的上下邊距對稱」):只打範例「自訂標準列高:影片素材庫」,表頭的下分隔線往下伸 1px 壓進第一列
    //   (列框、格子內距都不變 = 只量列框的 STD_CASES 量不到的那一種)→ I50「有縮圖的範例:每一列縮圖到上面那條線 = 到自己的分隔線」標準 / 寬鬆兩組必紅(第 0 列上 11、下 12)。
    + 'if(/row-height-standard-thumbnails/.test(rhq)){var th30=document.createElement("style");'
    + 'th30.textContent=".dtHeaderRowGroup::after{bottom:-1px!important}";document.head.appendChild(th30)}'
    + '</script>'
  const iframeHtml = join(copy, 'iframe.html')
  const html = readFileSync(iframeHtml, 'utf8')
  if (!/<head>/.test(html)) { console.error('✗ 複本的 iframe.html 找不到 <head>,無法注入對照組(meta-test 無效)'); process.exit(1) }
  // 第九、十個違規(2026-11-27,I33 續 / I44「格的主要動作:整格是點擊範圍」):
  //   ⑨ 布林格控件的延伸區拿掉 = 修前(只有控件本身能點)—— 一般模式空白處切換 / 滑過、試算表「已選再點」必紅;
  //   ⑩ 訂閱範例(格 id 以 C- 開頭)沒選中的格也鋪延伸區 = 試算表第一下就切換 —— 「第一下只選格」必紅。
  //      ⑩ 只打訂閱範例:I33 主迴圈在 SKU 範例上用 elementFromPoint 找「不屬於控件的落點」,鋪了延伸區就找不到、紅成儀器失效,那不算被抓。
  // 第十四個違規(I50 標準列高)改在上方 BREAK 依網址注入(與 ⑰ ⑱ 互斥,免得互相遮蔽)。
  const BREAK_CSS = '<style>[data-bool-stretch]::before{display:none!important}'
    + '[data-cell-id^="C-"][data-dt-select-first] [data-bool-stretch]::before{display:block!important}'
    // ㉝(2026-12-14,I32 步驟 3b;BL-011 規格核對 B-10):拿掉根節點焦點框的疊畫層 = B fdbc7776 的形狀(黏頂表頭格畫在根節點 outline 上、
    //   頂邊只剩 1px)→ I32「Esc 之後根節點的框沿四邊逐點」必紅。疊畫層平常沒有框(照抄根節點的 outline),拿掉它不影響別的量測。
    + '[data-data-table-outer]::after{content:none!important}'
    // ㉞(2026-12-14,I32 步驟 6):停點框出現的那一刻才把列容器抬到框上面(z 5 > 框的 z 3)= main 的形狀(框是捲動盒自己的 outline,
    //   格是它有定位的子代、畫在後面)→ I32「捲動區停點的框沿四邊逐點」必紅。只在框出現時生效,其他步驟的列與表頭層級不變。
    + '[data-data-table-outer]:has(.dtScrollStopRing[data-visible]) [data-datatable-rows]{z-index:5!important}</style>'
  writeFileSync(iframeHtml, html.replace('<head>', '<head>' + BREAK + BREAK_CSS))
  // ㉒(2026-12-01,I53;BL-172):measureKeepingMountedRows「把仍掛著的列量回真實高度」那個迴圈改成空迴圈
  //   = 修前只清不量(virtualizer.measure())→ I53「寬鬆密度載入展示「自動行高」」必紅(列 0 壓到列 1)。
  // ㉓(2026-12-02,I53 (d)(e);BL-175):列的 ref 裡「節點換了才量」那一次 measureElement(data-table.tsx `elementsCache.get(row.id) !== el`)
  //   前面插一個全域旗標,iframe.html 的聽者在拖曳把手按下到放開 / Esc 之間把旗標打開 = 修前「拖曳中整個略過 measureElement」→
  //   I53「拖曳中往下捲」「拖曳中往上捲」必紅(不是儀器失效)。
  const FREEZE_JS = '<script>document.addEventListener("pointerdown",function(e){var t=e.target;if(t&&t.closest&&t.closest("[data-hover-row-index]"))window.__dtFreeze=true},true);'
    + 'document.addEventListener("pointerup",function(){window.__dtFreeze=false},true);document.addEventListener("keydown",function(e){if(e.key==="Escape")window.__dtFreeze=false},true);'
    // ㉔(2026-12-02,I15 切密度;BL-176):I15 切密度那兩趟(網址帶 dtswitch=1),盯 data-density / data-ui-size 的 MutationObserver 一律不掛
    //   = 密度訊號失效(修前三區等高從來沒接上密度)→ I15「切密度|情境 A / B」必紅(不是儀器失效)。
    //   只打這兩趟:同一則範例的參考載入與 I53「寬鬆密度載入」不打 —— 第一版打整則範例,估計值在載入時就不再更新,反而把 ㉒ 的紅遮住(2026-12-02 實測)。
    + 'if(/dtswitch=1/.test(location.search)){var mop=MutationObserver.prototype.observe;'
    + 'MutationObserver.prototype.observe=function(t,o){if(o&&o.attributeFilter&&o.attributeFilter.indexOf("data-density")>=0)return;return mop.call(this,t,o)};'
    //   同一趟也把「格子內容自己改高」那一層關掉(列容器只送寬變、內容盒與掛著的列不送;lib/row-height-watch.ts,2026-12-24):密度變了各區也會不齊,那一層會晚一個影格補量,
    //   把密度訊號失效遮住。這裡要證明的是密度訊號自己有被守住;那一層自己的對照組在 data-table-click-outside-invariant.mjs --selftest(H)。
    + 'var RO=window.ResizeObserver;window.ResizeObserver=class extends RO{constructor(cb){var w=new WeakMap();super(function(es,o){es=es.filter(function(e){var t=e.target;if(t.hasAttribute("data-dt-cell-box")||t.hasAttribute("data-row-auto"))return false;'
    + 'if(!t.hasAttribute("data-datatable-rows"))return true;var x=e.contentRect.width;if(w.get(t)===x)return false;w.set(t,x);return true});if(es.length)cb(es,o)})}}}</script>'
  const iframeNow = readFileSync(iframeHtml, 'utf8')
  writeFileSync(iframeHtml, iframeNow.replace('<head>', '<head>' + FREEZE_JS))
  // ㉕(2026-12-02,G1–G7;BL-177 列拖曳的落點):只打展示「列拖曳重排」與第一行夾具(依 story id 分;其他範例不受影響),
  //   拖曳中(浮影在)document.elementsFromPoint 一律回空 = 落點判定看不到指標底下的列 →
  //   G1 / G2 / G6 / G7(該有落點的情境)紅在「沒有落點」—— 不是儀器失效:G 組的儀器只量元素外框,不呼叫 elementsFromPoint;
  //   G3–G5(表頭上 / 表格外 / 原位放開,本來就該沒有落點)照綠,原始碼規則式照綠。判定在下方「㉕ 的判定」那一段。
  //   第一行夾具(2026-12-02 第六輪,G7 的自動行高那一半):I53 (d)(e)「落點線所在的列 = 指標底下那一列」兩條紅在「沒有落點」(不是儀器失效)。
  //   夾具其他拖曳情境(I53 (c) 拖起來 / 取消、I50 拖曳影子)只量外框與影子,不讀落點。
  const INJECT_25 = '<script>if(/--row-drag-with-virtualization(&|$)|--first-line-matrix(&|$)/.test(decodeURIComponent(location.search))){var efp25=Document.prototype.elementsFromPoint;'
    + 'Document.prototype.elementsFromPoint=function(){var g=[].some.call(document.querySelectorAll("[aria-hidden=\\"true\\"]"),function(el){return el.querySelector(":scope > [role=\\"row\\"]")&&!el.closest("[data-data-table-outer]")});'
    + 'return g?[]:efp25.apply(this,arguments)}}</script>'
  writeFileSync(iframeHtml, readFileSync(iframeHtml, 'utf8').replace('<head>', '<head>' + INJECT_25))
  // ㉘(2026-12-04,T1–T8;BL-084 樹狀搬移 + BL-029 點得到的替代路徑,派工單「每條都要有兩面對照組(弄壞會紅且指名,還原會綠)」):
  //   (a) isRowInSubtree(lib/row-move.ts)往上走的那一步改成直接停 = 子孫判斷只認自己
  //       → T4「拖到自己的子任務」有落點、T6「量測頁 SHOP-101 的上層下拉」多出三個子任務,都紅(不是儀器失效)。
  //   其餘依網址的 bl084=<趟名> 只打那一趟(閘每一趟網址帶自己的標記;同一則範例的對照組不受影響):
  //   (b) T1on:把手一律藏起來 = 開了子列把手、子任務沒有把手;(c) T1off:滑過子任務時冒出一顆它的把手 = 沒開開關、子任務卻有把手;
  //   (d) T2in:拖曳中的放開被吞、改送 Esc = 放進去沒有寫回;(e) T5move:按「移動」改成按「取消」= 選單路徑沒有寫回;
  //   (f) T6judge:「上層」下拉多塞一個子任務 = 判斷回呼擋下的上層出現在清單(同 ⑤ 的塞選項寫法);
  //   (g) T7:第一個子任務的「上移」拿掉停用與原因 = 不能移的項目可以按、也沒有原因。判定在下方「㉘ 的判定」。
  //   (h) 把手「被浮層擋住」的選擇器(data-table.tsx BLOCKED_TREE_SELECTOR)改回只認 `[inert]` = 修前的樣子
  //       → T8「移到…」(模態對話框,設的是 aria-hidden)開著時把手照畫,紅(不是儀器失效);T8 對照組照綠。
  //   (i) T9virt(bl084 核對 M3):拖曳中 elementsFromPoint 改成拿「扣掉虛擬位移的列框」找列(位移 = 列自己的 translateY,或列的定位外層的行內 top)(= BL-177 之前 dnd-kit 量法的錯:虛擬捲動的列都疊在內容最頂)
  //       → 捲到中段時指標底下找不到列,T9「虛擬捲動中段」紅在沒有落點(不是儀器失效)。
  //   (j) T9pin / T9pinR:拖曳中 elementsFromPoint 略過左右釘選區 = 釘選區的列不當落點 → T9「指標停在左側釘選欄」「指標停在右側釘選欄」各紅;T9 虛擬捲動那條照綠。
  //   (k) T10kb(2026-12-05 改寫;data-table.spec.md Handle 條「只在滑過時出現,鍵盤焦點不帶出」):鍵盤焦點(:focus-visible、不帶 data-pointer-focus)
  //       進到哪一列,就把那一列(各面板)標成滑過、被拿掉就補回 = 「鍵盤焦點帶出把手、焦點留著就不收」(12-04 BL-029 part miss158-14 那版的行為)
  //       → T10「Tab 進到列裡」紅在「鍵盤焦點帶出了把手」、「指標離開…焦點仍在那一列」紅在「鍵盤焦點留住了把手」(不是儀器失效);T10 對照組(滑過出現)照綠。
  // ㉘ (l)–(t)(2026-12-06,T11–T15;BL-257 產品自己的規則;(s)(t) 2026-12-11 BL-296):改壞的那段只在網址帶指定的 bl084=<趟名> 時生效
  //   (同一則量測頁的其他趟、對照組不受影響)。
  //   (l) T11:rowCanDrag 一律可以 = getRowCanDrag 不看 → 鎖定的列把手可用、拖得起來,⋯ 搬移項不停用、沒有原因(BL-316 起 T11 要的是停用帶原因)
  //   (m) T12ok / T12fail / T12drag:寫回回呼的結果不看、當下就算寫進去了(= 修前)→ 成功那趟念「已移動」時順序還沒換、失敗兩趟念了「已移動」
  //   (n) T13:放到判斷回呼擋下的列上不記 = 不呼叫 onRowDropRejected → 提示沒出現
  //   (o) T13out / T13home:沒有落點的放開一律呼叫(不管指標底下是不是被擋的列)→ 表格外、原位放開也跳提示
  //   (o2) T13esc:Esc 取消改走放下那條路 → 停在被擋的位置按 Esc 也跳提示
  //   (p) T14:getRowName 不看 = 列名只認標題欄 → 提起念標題、「上層」下拉列標題
  //   (q) T15only / T15order:rowMoveActions 不看 = 一律上移、下移、移到…(= 修前)→ 只留「移到…」與換順序兩趟都紅
  //   (r) T15none:一項都不放時 DS 照樣補 ⋯ → 每一列冒出空的 ⋯
  //   (m) 另打 T12sync / T12reject(2026-12-11 BL-296):同步回 false、Promise 被拒絕也當成寫進去了 → 兩趟念了「已移動」
  //   (s) T15reorder(BL-296):非樹狀模式不濾掉「移到…」= 只傳 onRowReorder 時 ['move-to'] 照留 → DS 補出 ⋯
  //   (t) T12late(BL-296):寫回結果不看是哪一趟(isCurrent 只看表格在不在,= 修前)→ 第一筆的「已移動」在下一趟拖曳中念出來
  const INJECT_28 = '<script>(function(){var q=decodeURIComponent(location.search);'
    + 'var ghost=function(){return[].some.call(document.querySelectorAll("[aria-hidden=\\"true\\"]"),function(el){return el.querySelector(":scope > [role=\\"row\\"]")&&!el.closest("[data-data-table-outer]")})};'
    + 'if(/bl084=T1on(&|$)/.test(q)){var s=document.createElement("style");s.textContent="[data-hover-row-index]{display:none!important}";document.head.appendChild(s)}'
    + 'if(/bl084=T1off(&|$)/.test(q))document.addEventListener("pointermove",function(e){var r=e.target&&e.target.closest&&e.target.closest("[role=\\"row\\"][data-sortable-row-id=\\"task-1-1\\"]");if(!r||document.querySelector("[data-t28-handle]"))return;'
    + 'var d=document.createElement("div");d.setAttribute("data-hover-row-index",r.getAttribute("data-row-index"));d.setAttribute("data-t28-handle","");d.style.cssText="position:fixed;left:0;top:0;width:12px;height:12px";document.body.appendChild(d)},true);'
    + 'if(/bl084=T2in(&|$)/.test(q))["pointerup","mouseup"].forEach(function(n){window.addEventListener(n,function(e){if(!ghost())return;e.stopImmediatePropagation();'
    + 'if(n==="pointerup")document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:true}))},true)});'
    + 'if(/bl084=T5move(&|$)/.test(q))window.addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest("[data-row-move-submit]");if(!b)return;e.stopImmediatePropagation();e.preventDefault();'
    + 'var d=b.closest("[data-row-move-dialog]");var c=d&&[].slice.call(d.querySelectorAll("button")).filter(function(x){return x.textContent.trim()==="取消"})[0];if(c)c.click()},true);'
    + 'if(/bl084=T6judge(&|$)/.test(q))new MutationObserver(function(){document.querySelectorAll("[role=\\"listbox\\"]").forEach(function(lb){var o=[].slice.call(lb.querySelectorAll("[role=\\"option\\"]"));'
    + 'if(!o.length||lb.querySelector("[data-t28-option]")||o[0].textContent.trim().indexOf("沒有上層")!==0)return;var c=o[0].cloneNode(false);c.setAttribute("data-t28-option","");c.textContent="設計付款方式選單";o[0].parentNode.appendChild(c)})}).observe(document.documentElement,{childList:true,subtree:true});'
    + 'if(/bl084=T7(&|$)/.test(q))new MutationObserver(function(){document.querySelectorAll("[role=\\"menu\\"] [data-row-move-item=\\"up\\"][aria-disabled=\\"true\\"]").forEach(function(el){el.removeAttribute("aria-disabled");el.removeAttribute("data-disabled");el.removeAttribute("aria-describedby")})})'
    + '.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["aria-disabled"]})'
    + ';if(/bl084=T9(virt|pin|pinR)(&|$)/.test(q)){var efp28=Document.prototype.elementsFromPoint;var pin28=/bl084=T9pinR?(&|$)/.test(q);'
    + 'Document.prototype.elementsFromPoint=function(x,y){var all=efp28.apply(this,arguments);if(!ghost())return all;'
    // (j) 單盒結構(2026-12-14,BL-011 照 AG 37):釘選 lane 黏在中間 lane 上面,指標在右側釘選欄時底下還有同一列的中間 lane ——
    //   只濾掉釘選 lane 的元素,落點判定照樣從中間 lane 找到同一列,弄壞不會紅。改成「指標落在釘選 lane 上 → 整個列容器
    //   ([data-datatable-rows])都不給」= 釘選區的列不當落點;三容器沒有 [data-datatable-rows],照舊只濾釘選面板(中間面板不在底下)。
    + 'if(pin28){var pinSel28="[data-datatable-panel=\\"left\\"],[data-datatable-panel=\\"right\\"]";var onPin28=all.some(function(el){return el.closest&&el.closest(pinSel28)});'
    + 'return onPin28?all.filter(function(el){return !(el.closest&&el.closest(pinSel28+",[data-datatable-rows]"))}):all}'
    + 'var c=document.querySelector("[data-data-table-outer] [data-datatable-panel=\\"center\\"]");var hit=null;'
    // (i) 虛擬位移放在哪一層隨結構換過兩次:列自己的 translateY(2026-12-14 以前)→ 列的定位外層(role="presentation")的行內 top
    //   (2026-12-14 起;2026-12-18 釘選改成每一側一整塊面板之後,列與外層都在同一個中面板裡)。三種都認;一列的位移都讀不到
    //   (結構又換了)= 這個改壞沒有作用 → 原樣回傳,讓 T9 不紅、下方 ㉘ 的判定指名「沒有紅」。不可以靠「整張表都不給落點」碰巧紅:
    //   2026-12-18 以前每一列各有自己的中面板,querySelector 拿到的第一個中面板裡沒有列,這一段一直是那樣紅的(紅在錯的原因),
    //   面板合成一整塊之後變成原樣回傳、不紅(sched 夜間 CI run 50465234538 抓到;根因與兩面實測在 governance/planning/2026-12-17-bl011-scroll-performance-evidence.md「4-15」)。
    + 'var rs28=c?c.querySelectorAll("[role=\\"row\\"][data-index]"):[];var off28=0;'
    + '[].forEach.call(rs28,function(r){var m=/translateY\\(([-0-9.]+)px\\)/.exec(r.style.transform||"");var w28=r.parentElement;var ty=m?parseFloat(m[1]):(parseFloat(r.style.top)||parseFloat(w28&&w28.style.top)||0);if(ty)off28++;var b=r.getBoundingClientRect();if(!hit&&y>=b.top-ty&&y<b.bottom-ty)hit=r});'
    + 'if(!off28)return all;'
    + 'var rest=all.filter(function(el){return !(el.closest&&el.closest("[data-data-table-outer]"))});return hit?[hit].concat(rest):rest}}'
    + ';if(/bl084=T10kb(&|$)/.test(q)){var kb10=function(){var a=document.activeElement;if(!a||!a.matches||!a.matches(":focus-visible")||a.hasAttribute("data-pointer-focus"))return;'
    + 'var r=a.closest("[data-data-table-outer] [role=\\"row\\"][data-row-index]");if(!r)return;var t=r.closest("[data-data-table-outer]");'
    + '[].forEach.call(t.querySelectorAll("[role=\\"row\\"][data-row-index=\\""+r.getAttribute("data-row-index")+"\\"]"),function(n){if(!n.hasAttribute("data-hovered"))n.setAttribute("data-hovered","")})};'
    + 'document.addEventListener("focusin",function(){setTimeout(kb10,0)},true);'
    + 'new MutationObserver(kb10).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:["data-hovered"]})}'
    + '})()</script>'
  // I61 只縮短第一行夾具的骨架帶，分頁與限高範例不受影響。共用這次反例執行。
  const shortLoading = '<style>[data-first-line-fixture] [data-row-shell-band="loading"]{height:90%!important}</style>'
  // I62:第一行夾具的每一則格子錯誤都掛回 alert = 修前「一次出現幾格就打斷幾次」「捲回來又唸一次」。
  const everyErrorAlerts = '<script>if(/first-line-matrix/.test(decodeURIComponent(location.search)))new MutationObserver(function(){document.querySelectorAll("[data-dt-cell-error]:not([role=\\"alert\\"])").forEach(function(e){e.setAttribute("role","alert")});var w=document.querySelector("[data-cell-error-live-region]");w=w&&w.closest(".sr-only");if(w&&!document.querySelector("[data-extra-hidden]")){var x=document.createElement("div");x.className="sr-only";x.setAttribute("data-extra-hidden","");w.before(x)}}).observe(document.documentElement,{childList:true,subtree:true})</script>'
  // I62:格子錯誤染回 --error(表單的錯誤訊息是 --error-text)。
  const oldErrorTint = '<style>[data-first-line-fixture] [data-dt-cell-error]{color:var(--error)!important}</style>'
  writeFileSync(iframeHtml, readFileSync(iframeHtml, 'utf8').replace('<head>', '<head>' + INJECT_28 + shortLoading + everyErrorAlerts + oldErrorTint))
  resignBuildManifest(copy)
  const { status: code, text } = await runGate([`--build=${copy}`])
  if (code === 0) { console.error('✗ 注入違規後 gate 未 FAIL(I6 font detection 失效)'); ok = false }
  else if (/INSTRUMENT-FAIL/.test(text)) { console.error('✗ 注入違規後的紅是儀器失效(沒量到),不是偵測到違規 —— 不能算被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I6 \|/.test(text)) { console.error('✗ 注入違規後有紅,但不是 I6 抓到的 —— 不能證明 I6 會紅\n' + text.slice(-1500)); ok = false }
  else if (!text.includes('✗ I61 | 無分頁且無高度上限的骨架應有 10 列，實測 9 列')) { console.error('✗ 縮短骨架後 I61 沒有量到 9 列'); ok = false }
  else if (!/✗ I62 \| 一次出現好幾格/.test(text) || !/✗ I62 \| 之後一次又多兩格/.test(text) || !/✗ I62 \| 出錯的列還沒畫出來/.test(text)) { console.error('✗ 每一格錯誤都掛 alert 後 I62「一次出現好幾格」「之後一次又多兩格」「出錯的列還沒畫出來」沒有都紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I62 \| 排序與格子錯誤三個播報區都在/.test(text)) { console.error('✗ 表格前面多塞一個隱藏節點後 I62「只多一個不佔位的節點」沒有紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I62 \| 錯誤訊息的顏色跟表單欄位的同一個/.test(text)) { console.error('✗ 格子錯誤染回 --error 後 I62「錯誤訊息的顏色」沒有紅\n' + text.slice(-1500)); ok = false }
  else if (!/✓ I62 \| 只有一格出錯/.test(text)) { console.error('✗ 只動好幾格的注入卻讓 I62「只有一格出錯」也紅'); ok = false }
  else if (!/✗ I34 \| 勾選格空白處/.test(text)) { console.error('✗ 勾選格容器不接指標後 I34「空白處點下去」那條沒有紅 —— 不能證明 I34 會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I35 \| Shift\+↓ 一下/.test(text)) { console.error('✗ 吞掉 Shift+方向鍵後 I35「Shift+↓ 一下」那條沒有紅 —— 不能證明 I35 會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I36 \| 編輯中再按 F2:編輯器關閉/.test(text)) { console.error('✗ 吞掉輸入框裡的 F2 後 I36「編輯器關閉」那條沒有紅 —— 不能證明 I36 會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I40 \| 瀏覽器\|完成的列\(RDM-103\):選單/.test(text)) { console.error('✗ 完成那一列的選單多了「未開始」後 I40「完成的列」那條沒有紅 —— 不能證明 I40 會抓到不允許的值\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I40 \| 瀏覽器\|完成的列:目前值不在該列清單也正確顯示/.test(text)) { console.error('✗ 觸發欄位換成原始值 done 後 I40「目前值正確顯示」那條沒有紅 —— 不能證明 I40 會抓到目前值被清掉\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I40 \| 瀏覽器\|篩選面板的狀態值清單/.test(text)) { console.error('✗ 篩選值清單少了「受阻」後 I40「篩選面板」那條沒有紅 —— 不能證明 I40 會抓到篩選沒列全部值\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 點開關 → 切換並存起來/.test(text)) { console.error('✗ 開關不接點擊後 I44「點開關」那條沒有紅 —— 不能證明 I44 會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 焦點在開關上按空白鍵/.test(text)) { console.error('✗ 開關不接點擊後 I44「空白鍵」那條沒有紅 —— 不能證明 I44 會抓到鍵盤切不動\n' + text.slice(-1500)); ok = false }
  else if (/✗ I44 \| 對照:點勾選框/.test(text)) { console.error('✗ 只吞開關的注入卻讓 I44 勾選框對照也紅 —— 注入打到別的東西,對照組不成立\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 一般模式 勾選格:點格裡空白處/.test(text)) { console.error('✗ 拿掉布林格延伸區後 I44「一般模式 勾選格 點空白處」那條沒有紅 —— 不能證明整格切換會被量到\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 一般模式 勾選格:滑過格裡空白處/.test(text)) { console.error('✗ 拿掉布林格延伸區後 I44「滑過空白處」那條沒有紅 —— 不能證明滑過回饋 ≡ 點擊範圍會被量到\n' + text.slice(-1500)); ok = false }
  else if (!text.split('\n').some((l) => l.startsWith('✗ I32 | Esc 之後根節點的框沿四邊逐點 2px'))) { console.error('✗ 拿掉根節點焦點框的疊畫層後 I32「Esc 之後根節點的框沿四邊逐點」那條沒有紅 —— 不能證明表頭蓋掉內側 1px 會被抓(㉝)\n' + text.slice(-1500)); ok = false }
  else if (!['空表格', '格子裡的表格'].every((name) => text.split('\n').some((l) => l.startsWith(`✗ I32 | Tab 走一遍:${name}`) && !l.includes('INSTRUMENT-FAIL')))) { console.error('✗ 空狀態的按鈕不收焦點、內層表按 Tab 繞圈後 I32「Tab 走一遍」兩組沒有都紅 —— 不能證明走不到 / 繞圈會被抓\n' + text.split('\n').filter((l) => l.includes('走一遍')).join('\n')); ok = false }
  else if (!text.split('\n').some((l) => l.startsWith('✗ I32 | Dialog 表格末端從最後勾選框按 Tab 只到捲動區') && l.includes('"events":["stop","BUTTON"]'))) { console.error('✗ Dialog 已把焦點從停點搬回按鈕，I32 未抓到同一鍵兩次移動\n' + text.slice(-1500)); ok = false }
  else if (!text.split('\n').some((l) => l.startsWith('✗ I32 | 捲動區停點的框沿四邊逐點 2px'))) { console.error('✗ 停點框出現時把列容器抬到框上面後 I32「捲動區停點的框沿四邊逐點」那條沒有紅 —— 不能證明格內容蓋過停點框會被抓(㉞)\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I33 \| 開關格已選的格再點空白處 → 切換值/.test(text)) { console.error('✗ 拿掉布林格延伸區後 I33「已選再點切換」那條沒有紅 —— 不能證明 I33 續會紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 試算表 勾選格:點空白處第一下只選格/.test(text)) { console.error('✗ 沒選中的格也鋪延伸區後 I44「第一下只選格」那條沒有紅 —— 不能證明試算表第一下切換會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 試算表 選取欄:點空白處一下就勾選這一列/.test(text)) { console.error('✗ 選取格容器吞點擊後 I44「試算表 選取欄 點空白處」那條沒有紅\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I44 \| 試算表 選取欄:點勾選框後格游標不動/.test(text)) { console.error('✗ 點選取欄勾選框後格游標被搬走,I44「格游標不動」那條沒有紅\n' + text.slice(-1500)); ok = false }
  else if (/✗ I44 \| 試算表 點勾選框本身/.test(text)) { console.error('✗ 只動延伸區的注入卻讓 I44「試算表 點勾選框本身」也紅 —— 注入打到控件本身,對照組不成立\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I60 \| 按下 Space 後焦點離開、在別處放開 → 接到焦點的那一格\(與其他列\)不切換/.test(text) || /✗ I60 \| 按下 Space 後焦點離開、在別處放開 → 接到焦點的那一格[^\n]*INSTRUMENT-FAIL/.test(text)) { console.error('✗ 只收到放開的那一顆也補 click(拿掉 armed 判斷)後 I60「接到焦點的那一格不切換」那條沒有紅、或紅在儀器失效 —— 不能證明 armed 判斷被拿掉會被抓(㉜)\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I60 \| 對照:按住 Space 不放/.test(text)) { console.error('✗ 列勾選框 Space 按下就切換後 I60「按住 Space 不放不切換」那條沒有紅 —— 不能證明 Space 時機會被抓(㉛)\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I45 \| 試算表:格游標 = PRD-0420:price/.test(text)) { console.error('✗ 焦點被搬回輸入框後 I45「格游標 + 焦點在表格裡」那條沒有紅 —— 不能證明 focusCell 沒放焦點會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I45 \| 試算表:之後按 ↓ 從那一格走/.test(text)) { console.error('✗ 焦點被搬回輸入框後 I45「之後按 ↓ 從那一格走」那條沒有紅 —— 不能證明方向鍵接不上會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I45 \| 試算表:找不到時「前往」仍與輸入框同一行/.test(text)) { console.error('✗ 「前往」被往下推 25px 後 I45「找不到時『前往』仍與輸入框同一行」那條沒有紅 —— 不能證明按鈕被錯誤字推下去會被抓\n' + text.slice(-1500)); ok = false }
  else if (!['沒掛上的遠列、畫面右邊外的欄', '捲走後同一格再叫一次'].every((k) => text.split('\n').some((l) => l.startsWith(`✗ I45 | 試算表 390 寬:${k}`) && !l.includes('INSTRUMENT-FAIL')))) { console.error('✗ 表格橫捲寫入被吞後 I45「390 寬」那兩條沒有都紅 —— 不能證明 focusCell 只往下捲、停在看不到的欄會被抓\n' + text.slice(-1500)); ok = false }
  else if (!['按住 Shift 按 → 六下', '按住 Shift 按 ← 五下', '按住 Shift 按 ↓ 三十下', '按住 Shift 按 ↑ 二十五下', '範圍擴到起點離開畫面後按 F2', '起點是網址格', '起點是勾選格', '起點是唯讀勾選格裡的展開箭頭', '起點是唯讀、沒有控件的勾選格'].every((k) => text.split('\n').some((l) => l.startsWith(`✗ I45 | 試算表 390 寬:${k}`) && !l.includes('INSTRUMENT-FAIL')))) { console.error('✗ 擴範圍不捲、按 F2 不先捲回起點後 I45「按住 Shift 按」四條、「按 F2」、「起點是」四條沒有都紅 —— 不能證明範圍的那一端停在畫面外、起點裝控件卻進不去、沒有東西可進卻捲走會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I45 \| 一般模式:捲進畫面、焦點落在那一格/.test(text)) { console.error('✗ 表格程式捲動被吞後 I45「一般模式:捲進畫面」那條沒有紅 —— 不能證明 focusCell 沒捲過去會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I50 \| md x=56\(合成前的固定表\):生效標準列高 = 56/.test(text)) { console.error('✗ 標準列高被蓋掉後 I50「生效標準列高」那條沒有紅 —— 不能證明 standardRowHeight 沒生效會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I50 \| 有縮圖的範例\(standardRowHeight=48\):每一列縮圖到上面那條線 = 到自己的分隔線/.test(text) || !/✗ I50 \| 有縮圖的範例\(standardRowHeight=48、寬鬆密度\):每一列縮圖到上面那條線 = 到自己的分隔線/.test(text)) { console.error('✗ 表頭線往下壓進第一列 1px 後 I50「有縮圖的範例:每一列縮圖到上面那條線 = 到自己的分隔線」標準 / 寬鬆沒有都紅 —— 不能證明第一列從表頭線量起的對稱會紅(㉚)\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I50 \| 虛擬捲動估計值 = x/.test(text)) { console.error('✗ 標準列高被蓋掉後 I50「虛擬捲動估計值」那條沒有紅 —— 不能證明估計值跟著 x 會被量到\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I50 \| 格子裡的表格\(外層 x=56、內層沒傳\):內層列高 = 40/.test(text)) { console.error('✗ 內層表格改成繼承外層後 I50「內層列高 = 40」那條沒有紅 —— 不能證明巢狀表格吃到外層 x 會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I50 \| 拖曳影子\(合成前的固定表 x=56\):影子列高 = 被拖那一列/.test(text)) { console.error('✗ 影子外殼拿不到 x(影子列也沒有自己的行內 min-height)後 I50「影子列高 = 被拖那一列」那條沒有紅 —— 不能證明影子不跟 x 會被抓\n' + text.slice(-1500)); ok = false }
  else if (!['sm', 'md', 'lg'].every((g) => text.split('\n').some((l) => l.startsWith(`✗ I14 | ${g} 自訂字 / 圖示 + 字:每一列框高`) && !l.includes('儀器失效')))) { console.error('✗ ㉗ 每一列釘回標準列高、超出隱藏後 I14「每一列框高 = 取大者(x, 內容 + 上內距 + 下內距 + 分隔線)」sm / md / lg 沒有都紅 —— 不能證明內容被截斷會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I51 \| 置中對靠上逐列等高\|只有自訂文字格 md\b(?! x=56)/.test(text)) { console.error('✗ 只拿掉置中盒的最小高後 I51「置中對靠上逐列等高|只有自訂文字格 md」那條沒有紅 —— 不能證明置中改列高會被抓\n' + text.slice(-1500)); ok = false }
  else if (!['sm', 'lg', 'md x=56'].every((g) => text.includes(`✗ I51 | 置中對靠上逐列等高|只有自訂文字格 ${g} |`))) { console.error('✗ 只拿掉置中盒的最小高後 I51「只有自訂文字格」sm / lg / md x=56 三組沒有全紅 —— 驗證者實量這三組都該變矮(33 → 31、49 → 47、57 → 55)\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I53 \| 寬鬆密度載入展示「自動行高」虛擬捲動表 1:已掛上的列不重疊/.test(text)) { console.error('✗ 量回仍掛著的列那段拿掉後 I53「寬鬆密度載入」那條沒有紅 —— 不能證明只清不量會被抓\n' + text.slice(-1500)); ok = false }
  else if (/✗ I53 \| 寬鬆密度載入[^\n]*儀器失效/.test(text)) { console.error('✗ ㉒ 之後 I53 紅在儀器失效,不是量到重疊 —— 不能算被抓\n' + text.slice(-1500)); ok = false }
  // 只認重疊那條(同一趟另有「落點線所在的列 = 指標底下那一列」一條,由 ㉕ 的判定管;2026-12-02 第六輪起分開記)
  else if (!['拖曳中往下捲', '拖曳中往上捲'].every((k) => text.split('\n').some((l) => l.startsWith(`✗ I53 | ${k}`) && l.includes('新掛上的列不重疊') && !l.includes('儀器失效')))) { console.error('✗ 拖曳中不量列(㉓)後 I53「拖曳中往下捲 / 往上捲」沒有都紅在重疊上 —— 不能證明拖曳中才捲進來的列重疊會被抓\n' + text.slice(-1500)); ok = false }
  else if (!['情境 A', '情境 B'].every((k) => text.split('\n').some((l) => l.startsWith(`✗ I15 | 切密度|${k}`) && !l.includes('儀器失效')))) { console.error('✗ 密度觀察失效(㉔)後 I15「切密度|情境 A / B」沒有都紅在列高上 —— 不能證明切密度沒重量會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I51 \| 不寫 = 自動\|只有自訂格\(兩行 \+ 32 下拉\):沒有擋因 = 明寫 middle/.test(text)) { console.error('✗ 預設改回靠上後 I51「不寫 = 自動|只有自訂格」那條沒有紅 —— 不能證明預設置中會被守住\n' + text.slice(-1500)); ok = false }
  else if (/✗ I51 \| 不寫 = 自動\|只有自訂格\(兩行 \+ 32 下拉\):儀器對照/.test(text)) { console.error('✗ 只改「不寫」的注入卻讓 I51「明寫 top 與明寫 middle 量得出差別」對照也紅 —— 注入打到明寫的組,對照組不成立\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I52 \| 有換行欄 \+ 不寫 verticalAlign:= 明寫 top/.test(text)) { console.error('✗ 換行欄那組不寫時反而整格置中後 I52「不寫 = 明寫 top」那條沒有紅 —— 不能證明自動被擋卻置中會被抓\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I51 \| 整列置中:各格內容/.test(text)) { console.error('✗ 置中的表改回靠上後 I51「各格內容 … 中線 = 列中線」那條沒有紅 —— 不能證明置中沒生效會被抓\n' + text.slice(-1500)); ok = false }
  else if (/✗ I51 \| 同一張表明寫 top/.test(text)) { console.error('✗ 只打 middle 組合的注入卻讓 I51 對照組也紅 —— 注入打到別的東西,對照組不成立\n' + text.slice(-1500)); ok = false }
  else if (!/✗ I52 \| 有可編輯欄 \+ verticalAlign="middle":退回第一行規則/.test(text)) { console.error('✗ 該擋下的表整格置中後 I52「退回第一行規則」那條沒有紅 —— 不能證明沒擋下會被抓\n' + text.slice(-1500)); ok = false }
  else if (/✗ I45 \| 試算表:找不到的 SKU/.test(text) || /✗ I45 \| 試算表:不進編輯/.test(text)) { console.error('✗ 只動焦點的注入卻讓 I45「找不到的 SKU」或「不進編輯」對照列也紅 —— 注入打到別的東西,對照組不成立\n' + text.slice(-1500)); ok = false }
  else console.log('✓ 注入違規被抓(I6 @lg 字級崩 + I34 勾選格空白處點不到 + I35 Shift+方向鍵被吞 + I36 編輯中 F2 被吞 + I40 選單多一項不允許的值 / 觸發欄位只剩原始值 / 篩選值少一項 + I44 開關不接點擊 + I33 / I44 布林格延伸區拿掉 / 試算表第一下就切換 / 選取欄搬走格游標 + I45 focusCell 沒放焦點 / 沒捲過去 + I50 標準列高沒生效 / 估計值沒跟上 / 格子裡的表格吃到外層 x / 拖曳影子不跟 x(連列的行內 min-height)+ I51 置中沒生效 / 置中改了列高(只有自訂文字格)/ 預設改回靠上 + I52 該擋下的表沒退回 / 不寫時被擋卻置中 + I53 清快取不量回掛著的列 / 拖曳中不量新列 + I15 切密度沒重量 + I60 列勾選框 Space 按下就切換 + I60 焦點移走後只收到放開的那一顆也補 click(㉜) + I32 焦點框沿四邊逐點:拿掉疊畫層(㉝)/ 格內容蓋過停點框(㉞),exit ' + code + ')')
  // ㉕ 的判定(獨立一段:上面那串只要有一條沒抓到就停在那裡,這段不受它影響、各自判)
  {
    const miss = []
    for (const id of ['G1', 'G2', 'G6', 'G7']) {
      if (!new RegExp(`✗ ${id} \\| [^\\n]*\\| [^\\n]*沒有落點`).test(text)) miss.push(`${id} 沒有紅在「沒有落點」`)
    }
    if (/✗ G\d \| [^\n]*\| 儀器失效/.test(text)) miss.push('G 組有一條紅在儀器失效 —— 不能算被抓')
    for (const id of ['G3', 'G4', 'G5']) {
      if (!new RegExp(`✓ ${id} \\| `).test(text) || new RegExp(`✗ ${id} \\| `).test(text)) miss.push(`${id} 不是全綠(本來就該沒有落點,注入不該影響它)`)
    }
    if (/✗ G \| 原始碼/.test(text) || !/✓ G \| 原始碼\|/.test(text)) miss.push('原始碼規則式沒有全綠(注入只改瀏覽器裡的 elementsFromPoint)')
    // 第一行夾具(I53 (d)(e) 的落點那兩條;2026-12-02 第六輪):紅在「沒有落點」、不是儀器失效。
    // 同一趟的重疊那兩條:框架原本要它們「照綠」,但同一次注入裡 ㉓(拖曳中不量列)也打在這兩趟、刻意讓它們紅在重疊上 ——
    // 這裡只要求它們不是儀器失效(拖得起來、浮影在、新列掛得上 = ㉕ 沒有弄壞量具),紅的成因由上方 ㉓ 那條認。
    const lines = text.split('\n')
    for (const k of ['拖曳中往下捲', '拖曳中往上捲']) {
      const drop = lines.filter((l) => l.startsWith(`✗ I53 | ${k}`) && l.includes('落點線所在的列 = 指標底下那一列'))
      if (drop.length !== 1 || drop[0].includes('儀器失效') || !drop[0].includes('沒有落點')) miss.push(`I53「${k}…落點線所在的列 = 指標底下那一列」沒有紅在「沒有落點」(${drop[0]?.slice(0, 160) ?? '沒有這一行或不是紅'})`)
      if (lines.some((l) => l.startsWith(`✗ I53 | ${k}`) && l.includes('新掛上的列不重疊') && l.includes('儀器失效'))) miss.push(`I53「${k}…新掛上的列不重疊」紅在儀器失效 —— ㉕ 弄壞了重疊那條的量具`)
    }
    if (miss.length) { console.error('✗ ㉕ 拖曳中 elementsFromPoint 回空:' + miss.join(';') + '\n' + text.slice(-1500)); ok = false }
    else console.log('✓ ㉕ 拖曳中 elementsFromPoint 回空 → G1 / G2 / G6 / G7 與 I53 拖曳中往下 / 往上捲的落點那兩條紅在沒有落點,G3–G5 與原始碼規則式照綠,I53 重疊那兩條沒有變成儀器失效')
  }
  // ㉖ 的判定(獨立一段):I50 六組「每一格第一行中線」都紅、不是儀器失效;⑭ 沒打到的五組,偏離的值要正好是往下推的那 1px
  // (「md x=56(合成前的固定表)」那組 ⑭ 也打到 —— x 沒生效時中線本來就偏 —— 對它只要求紅、不是儀器失效)
  {
    const miss = []
    const lines = text.split('\n')
    // 完整標籤(data-table-invariants.mjs STD_CASES),後面接「:」—— 只寫前綴會讓「md 自動行高 x=56」同時配到「… x=56 寬鬆密度(+8)」
    const groups = ['md x=56(合成前的固定表)', 'md 自動行高 x=56', 'sm 自動行高 x=48(size 不影響 x)', 'md 自動行高 x=56 寬鬆密度(+8)', 'md 自動行高 x=20(夾到下限 32)', 'lg x=20 寬鬆密度(夾到下限 40;合成前的固定表)']
    for (const g of groups) {
      // 同一條失敗在輸出裡會印不只一次(失敗清單、「I50 / I52 每一格第一行中線」那一段、FAILURES),先去重
      const hit = [...new Set(lines.filter((l) => l.startsWith(`✗ I50 | ${g}:每一格第一行中線`)))]
      if (hit.length !== 1) { miss.push(`「${g}」每一格第一行中線沒有紅(找到 ${hit.length} 行)`); continue }
      if (hit[0].includes('儀器失效')) { miss.push(`「${g}」紅在儀器失效,不能算被抓`); continue }
      if (g !== 'md x=56(合成前的固定表)') {
        const offs = [...hit[0].split(' | ').slice(2).join(' | ').matchAll(/ (-?\d+\.\d\d)(?= \||$)/g)].map((x) => Number(x[1]))
        if (!offs.length || !offs.every((v) => Math.abs(v - 1) <= 0.01)) miss.push(`「${g}」偏離的值不是 +1.00(${offs.join(' / ') || '讀不到'})`)
      }
    }
    if (miss.length) { console.error('✗ ㉖ 第一行夾具每一格內容往下推 1px:' + miss.join(';') + '\n' + text.slice(-1500)); ok = false }
    else console.log('✓ ㉖ 第一行夾具每一格內容往下推 1px → I50 六組「每一格第一行中線」都紅(不是儀器失效;⑭ 沒打到的五組偏離正好 +1.00)')
  }
  // ㉘ 的判定(獨立一段):弄壞的那幾趟各自紅、不是儀器失效;沒被打到的趟(各條的對照組、靜態掃描、判定表)照綠
  {
    const lines = text.split('\n')
    const red = (p) => [...new Set(lines.filter((l) => l.startsWith(`✗ ${p}`)))]
    const miss = []
    for (const [p, why] of [
      ['T1 | 開了子列把手', '(b) 把手藏起來'],
      ['T1 | 沒開子列把手', '(c) 子任務冒出把手'],
      ['T2 | 「串接新版金流 API」拖到', '(d) 放開被吞、改送 Esc'],
      ['T4 | 量測頁(沒有判斷回呼)', '(a) 子孫判斷只認自己'],
      ['T5 | 只用選單', '(e) 「移動」改按「取消」'],
      ['T6 | 「上層」下拉(subtask-move / SHOP-103)', '(f) 下拉多一個子任務'],
      ['T6 | 「上層」下拉(subtask-move-unrestricted / SHOP-101)', '(a) 子孫判斷只認自己'],
      ['T7 | 「上移 / 下移」', '(g) 停用與原因被拿掉'],
      ['T8 | 「移到…」對話框開著', '(h) 把手只認 inert'],
      ['T9 | 虛擬捲動中段', '(i) 落點改用扣掉虛擬位移的列框'],
      ['T9 | 指標停在左側釘選欄', '(j) 釘選區的列不當落點'],
      ['T9 | 指標停在右側釘選欄', '(j) 釘選區的列不當落點'],
      ['T10 | 鍵盤 Tab 進到列裡', '(k) 鍵盤焦點帶出把手'],
      ['T10 | 指標離開表格、焦點仍在那一列', '(k) 鍵盤焦點帶出把手'],
      ['T11 | 產品規則量測頁:已完成的', '(l) getRowCanDrag 不看'],
      ['T12 | 寫回成功', '(m) 寫回結果不看(修前)'],
      ['T12 | 寫回失敗(Promise', '(m) 寫回結果不看(修前)'],
      ['T12 | 寫回失敗(指標拖曳)', '(m) 寫回結果不看(修前)'],
      ['T12 | 寫回失敗(同步回 false', '(m) 寫回結果不看(修前)'],
      ['T12 | 寫回被拒絕', '(m) 寫回結果不看(修前)'],
      ['T12 | 結果晚到、下一趟已開始', '(t) 不看是哪一趟(修前)'],
      ['T13 | 「會員登入改用單一登入」(有子任務)', '(n) 被擋的列不記'],
      ['T13 | 對照組|同一列拖到表格外', '(o) 沒有落點一律呼叫'],
      ['T13 | 對照組|同一列拖起來在原位', '(o) 沒有落點一律呼叫'],
      ['T13 | 對照組|同一列拖到被擋的位置後按 Esc', '(o2) Esc 走放下那條路'],
      ['T14 | getRowName', '(p) getRowName 不看'],
      ["T15 | rowMoveActions={['move-to']}", '(q) rowMoveActions 不看'],
      ["T15 | rowMoveActions={['move-to', 'up', 'down']}", '(q) rowMoveActions 不看'],
      ['T15 | rowMoveActions={[]}', '(r) 一項都不放也補 ⋯'],
      ['T15 | 非樹狀模式(只傳 onRowReorder)', '(s) 非樹狀模式不濾掉「移到…」'],
    ]) {
      const r = red(p)
      if (r.length !== 1) miss.push(`「${p}…」${why}後沒有紅(找到 ${r.length} 行)`)
      else if (r[0].includes('儀器失效')) miss.push(`「${p}…」${why}後紅在儀器失效,不能算被抓`)
    }
    for (const p of ['T0 | ', 'TP | ', 'T2 | 對照組', 'T3 | ', 'T4 | 對照組', 'T5 | 對照組', 'T7 | DS 自動補的 ⋯', 'T8 | 對照組', 'T10 | 對照組', 'T11 | 對照組', 'T11 | 鎖定的列照樣', 'T14 | 對照組', 'T15 | 對照組']) {
      if (red(p).length || !lines.some((l) => l.startsWith(`✓ ${p}`))) miss.push(`「${p}…」不是全綠(注入只打指定的那一趟,這幾條不該受影響)`)
    }
    // T10 的紅要指名是鍵盤焦點(帶出 / 留住把手),不是別的原因讓把手出現
    for (const [p, name] of [['T10 | 鍵盤 Tab 進到列裡', '鍵盤焦點帶出了把手'], ['T10 | 指標離開表格、焦點仍在那一列', '鍵盤焦點留住了把手']]) {
      const r = red(p)
      if (r.length === 1 && !r[0].includes(name)) miss.push(`「${p}…」紅了但沒有指名「${name}」`)
    }
    if (miss.length) { console.error('✗ ㉘ 樹狀搬移與替代路徑:' + miss.join(';') + '\n' + text.slice(-1500)); ok = false }
    else console.log('✓ ㉘ 樹狀搬移與替代路徑 → T1 兩面 / T2 放進去 / T4 子孫 / T5 選單移動 / T6 兩張下拉 / T7 停用原因 / T8 對話框下的把手 / T9 虛擬捲動中段與左右釘選欄 / T10 鍵盤焦點帶出把手 / T11 鎖定的列 / T12 寫回結果三趟 + 同步回 false / 被拒絕 / 晚到 / T13 被擋與三個不該呼叫的放開 / T14 列名 / T15 搬移項三趟 + 非樹狀模式都紅(不是儀器失效),T0 / TP / T3 與 T2 / T4 / T5 / T8 / T10 / T11 / T14 / T15 的對照組、T7 自動 ⋯、T11 鎖定的列當落點照綠')
  }
  // ㉙ 的判定(獨立一段):影子列畫了線卻不扣線寬後,I50 拖曳影子 sm / lg(沒傳 x)兩組紅在「影子比被拖那一列高 1px」、不是儀器失效
  {
    const lines = text.split('\n')
    const miss = []
    for (const [g, src] of [['sm', 32], ['lg', 48]]) {
      const r = [...new Set(lines.filter((l) => l.startsWith(`✗ I50 | 拖曳影子(自動行高 ${g}、沒傳 x):影子列高 = 被拖那一列`)))]
      if (r.length !== 1) miss.push(`${g} 那組沒有紅(找到 ${r.length} 行)`)
      else if (r[0].includes('儀器失效')) miss.push(`${g} 那組紅在儀器失效,不能算被抓`)
      else if (!r[0].includes(`被拖那列 ${src}、影子 ${src + 1}`)) miss.push(`${g} 那組紅了但不是多 1px(${r[0].slice(-40)})`)
    }
    if (miss.length) { console.error('✗ ㉙ 影子列畫線卻不扣線寬:' + miss.join(';') + '\n' + text.slice(-1500)); ok = false }
    else console.log('✓ ㉙ 影子列畫線卻不扣線寬(畫線與扣線寬脫鉤;BL-084 前多區分支的樣子)→ I50 拖曳影子 sm / lg 兩組紅在多 1px(32 / 33、48 / 49),不是儀器失效')
  }
} finally {
  rmSync(copyRoot, { recursive: true, force: true })
}

// (原本的第 3 步「還原後必 PASS」已不需要:工作樹的建置從頭到尾沒被改過,第 1 步的 baseline 就是它的結果。)
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
