#!/usr/bin/env node
/**
 * 虛擬游標:框只在鍵盤模態下畫,而且游標一律是框、不上底色(2026-09-08 / 2026-09-09)
 * + 會搶反白的浮層選單:反白只有一個主人,滑鼠與鍵盤搶的是同一個東西(2026-09-09 下午)
 *
 * 2026-09-08 user 抓到:滑鼠點開 Select,已選項立刻出現鍵盤焦點框 ——「我明明都還沒開始碰鍵盤」。
 * 根因:cmdk 開啟時把游標放在已選項上,而「已選 + 游標」的畫框規則沒有模態條件。
 * 2026-09-09 user 拍板:「就是基本上都是畫框,唯一不畫框的例外就是…單一狀態控制項」「都不需要上底色」——
 * 未選中的游標列先前用 hover 同色底當游標(舊 D 類),那是 AI 推導不是 user 決定,整類撤回。
 * 2026-09-09 user 再問:「滑鼠會搶反白的元件,搶完之後,那鍵盤是否可以再搶回?且搶回去之後原本滑鼠的 hover 樣式
 * 即會消失直到滑鼠又搶回來才會再出現,且滑鼠的搶應該是包括鍵盤焦點一起搶吧?」—— 三題答案(SSOT:focus-canonical.md
 * 規則一「兩類元件」+ 規則二疊加表):會搶反白的元件裡**反白就是唯一的游標**,誰最後搬動它就用誰的畫法
 *(滑鼠移過 → 底色;鍵盤 → 框),兩種畫法永遠不同時出現;滑鼠停著不算搶(pointer move 才算)。
 * 常駐清單(TreeView / Sidebar / Tabs / DataTable / TimePicker 欄)不搶反白:hover 底色與鍵盤框是兩個獨立狀態,可同時出現。
 *
 * 機械載體:hooks/use-input-modality.ts 的 `useCursorMover` + `markPointerGrab`(反白來歷,給 cmdk / Radix Menu)。
 * 常駐清單的「這次要不要畫框」:TreeView 2026-09-25 起(待辦總帳 B9 路線乙)改成列上的 roving tabindex 真焦點,
 * 交給瀏覽器的 `:focus-visible`(與 Sidebar / Tabs / DataTable 同一種);在那之前是 aria-activedescendant 虛擬游標 +
 * 同檔 `useInputModality`(WICG 啟發式)。TreeView 段因此改量「真焦點所在的那一列」,斷言本身一條不變。
 *
 * 五段(原有)+ 兩組(2026-09-09 下午)都驗,缺一不可:
 *   (A)  真滑鼠點開 → 已選項**不得**有框
 *   (A2) 指標模態下滑鼠停在未選中列 → **有底色、無框**(底色只屬於 hover)
 *   (B)  接著用鍵盤把游標移開再移回已選項 → **必須**有框(否則就是把框整個殺掉換綠燈)
 *   (B2) 鍵盤模態下游標停在未選中列 → **有框,而且底色 = 其他未選中列**(游標不上底色)
 *   (C)  純鍵盤開啟(Tab 到觸發器、ArrowDown)→ 已選項**立刻**有框
 *   (D)  會搶反白的元件「搶來搶去」四步(Select / SelectMenu / Combobox / PeoplePicker / Command inline+dialog /
 *        DropdownMenu 四種項目 / AgentPanel 歷史):滑鼠移到 A(底色)→ ↓ 到 B(B 框、B 無底色、**A 底色消失**)
 *        → 滑鼠移到 C(**B 框消失**、C 底色無框)→ 滑鼠停在 C 不動再按 ↑(**C 底色消失**、B 框)
 *   (E)  常駐清單(TreeView / Sidebar / Tabs / DataTable / TimePicker 欄):鍵盤框在時滑鼠 hover → **底色與框同時存在**
 *   (F)  在文字輸入框裡打字不算搬游標(2026-09-10 user 抓到「滑鼠點輸入框、輸入 a、Backspace → 選單出現鍵盤焦點框」):
 *        滑鼠點進搜尋列 → 打一個字 → Backspace → 自動落點的反白**無框**(底色 = 開啟那一下的指標來歷);接著 ↓ → **有框**(對照:儀器看得到框)
 *   (G)  Field 家族關閉觸發器只用邊框轉色、不畫外框(2026-09-10 下午 user:「Combobox 和 select 這兩大類的鍵盤焦點是否設計不一致?」):
 *        Select / SelectMenu / PeoplePicker 選完後輸入框卸載、焦點回觸發器 —— ↓ Enter 選完 → 觸發器**無外框、邊框轉主色**;滑鼠點選項選完 → 同樣無外框、邊框主色
 *   (H)  同一條規則的其他成員:DatePicker / TimePicker / Combobox 的 div 觸發器,Tab 進來(鍵盤模態)→ **無外框、邊框轉主色**
 *   (I)  滑鼠移到停用項上清掉反白(2026-12-19,BL-134):SelectMenu / Command 從可選列移到停用列(一般 / 有原因)→ 沒有反白、
 *        上一列底色消失、aria-activedescendant 移除、Enter 不選、指標移回可選列就跟到它;接著 ↓ 從第一項、↑ 從最後一項開始
 *        (Command 自己的搜尋框另量 Home / End,以及大寫鎖定時的 Ctrl+N / Ctrl+P;SelectMenu 的觸發欄位只轉 ↑ ↓ Enter)。DropdownMenu 兩則是對照組
 * 量 outline 前等過渡跑完(transition-colors 含 outline-color,立刻量會抓到過渡值)。TreeView 段與 (E) 常駐清單段 2026-09-26 起
 * 改用 lib/launch-browser.mjs 的 settleAfterInteraction(影格靜止 + 沒有進行中的過渡,等不到 = 儀器失效 exit 2);
 * 其餘段仍是固定睡眠(待辦總帳 C5 殘項)。
 *
 * `--selftest` 對照組(M32「儀器要先有對照組」):每頁載入後注入一段 CSS,把游標列釘回舊行為
 *(底色當游標、不畫框;會搶反白的列另外保留獨立的 :hover 底色與「鍵盤留下的框」;常駐清單 hover 時抹掉框),
 * 所有 tag='new' 的斷言就該整批變紅;沒變紅代表這支閘量的不是它宣稱的東西。
 *
 * `--static=<dir>`:不讀 repo 根的 storybook-static,改讀指定目錄(給不想覆蓋主 build 的旁支驗證用)。
 *
 * 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
 * Storybook 回報渲染完成(含 play)+ render-health + 被量 / 被點的元素本身出現 → 對照組注入(beforeSettle)→ 版面連續 10 影格靜止。
 * 取代原本「load + 等元素 15 秒(逾時被 `.catch(() => {})` 吞掉)+ 固定睡 300ms」:舊寫法在 story 開不起來時
 * 各段以「前提」紅(讀起來像產品壞了),而 TreeView 段連前提都沒有 —— 找不到列就**整段靜靜跳過**,全綠(M37:沒量到被當成沒這回事)。
 * 現在任何一則開不起來 = 儀器失效:點名 story、附同源 404、exit 2 —— 不是產品裁決,`--selftest` 下也不算「對照組如預期紅」。
 * TreeView 段原本用 id 前綴挑到的是 `…-展示--docs`(docs 項目不是 story,沒有 story 的渲染完成訊號),改挑 type = story 的第一則。
 * @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#A11y 預設 「typeable 變體焦點在真 `<input>`(插入點控件)、非 typeable 在 wrapper,兩者同樣只有邊框轉色」
 * @implements packages/design-system/ds-canonical/references/focus-canonical.md#一句話 「**會搶反白的浮層選單(cmdk / Radix Menu)裡,反白就是唯一的游標:滑鼠與鍵盤搶的是同一個東西,誰最後搬動它就用誰的畫法」
 * @implements packages/design-system/ds-canonical/references/focus-canonical.md#規則二 「游標長什麼樣 —— 一律畫框,不上底色」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「**滑鼠移到停用項上:清掉反白**(0.1.0-beta.168,BL-134):指標從可選項移到停用項(沒有原因的、帶 `disabledReason` 的都算)→ **沒有任何一項反白**:上一項的滑過底色消失、搜尋框與清單(以及觸發欄位內的搜尋框)的 `aria-activedescendant` 移除,這時 `Enter` 不選任何一項;接著 ↓ / Home 從第一項、↑ / End 從最後一項開始(帶原因的停用項照樣停得到),」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「指標移回可選項就跟到那一項。」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「停用項本身照上一條:滑過不移游標、不畫底色。」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「清掉的反白不補,直到反白真的回來(方向鍵、指標移回可選項,由 cmdk 自己選那一項)或搜尋字變了」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#邊界案例 「滑鼠從可選項移到停用項(兩種都算)→ 沒有任何一項反白、`Enter` 不選」
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const SELFTEST = process.argv.includes('--selftest')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = staticArg ? staticArg.slice('--static='.length) : join(process.cwd(), 'storybook-static')
// stale-build 守衛(同 focus-indicator-invariants):build 比被驗的原始碼舊 = 驗到舊 CSS/JS(假綠)
const SRCS = [
  'packages/design-system/src/hooks/use-input-modality.ts',
  'packages/design-system/src/components/Command/command.tsx',
  'packages/design-system/src/components/Command/command-pointer-release.ts',
  'packages/design-system/src/components/DropdownMenu/dropdown-menu.tsx',
  'packages/design-system/src/components/Menu/menu-item.tsx',
  'packages/design-system/src/components/TreeView/tree-view.tsx',
  // 「列上有小按鈕的一串」按鍵判定的共用零件(2026-09-26 由側欄 / 檔案清單 / 樹 / Command 四份合一):樹與側欄段都吃它
  'packages/design-system/src/lib/roving-list-keyboard.ts',
  'packages/design-system/src/components/Sidebar/sidebar.tsx',
  'packages/design-system/src/components/TimePicker/time-columns.tsx',
]
// 建置存在、且不比被驗的原始碼舊:lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)。
// 原本 `existsSync(f) && …`:SRCS 裡任一檔改名,守衛就靜靜關掉(M37);現在原始碼不存在是閘設定錯、直接紅。
requireFreshStorybookBuild(STATIC, SRCS, { hint: '先 build storybook(或用 --static=<dir>)' })

// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const sv = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
// 失敗(非零結束或拋錯)一律附上同源 404 帳本:「儀器沒拿到檔」不得被讀成「游標沒畫框」
process.once('exit', (code) => { if (code && sv.notFound.length) console.error('同源 404:', [...new Set(sv.notFound)].join(', ')) })
// story 清單(TreeView 段用)也從同一份快照讀,不回頭讀活目錄 —— 否則供檔與清單可能來自兩份建置
const SERVED = sv.snapshot?.dir ?? STATIC
const story = (id) => `${sv.origin}/iframe.html?id=` + encodeURIComponent(id) + '&viewMode=story'

const out = []; let fail = 0; let controlled = 0; let controlledTotal = 0
// (I) 段另記:總數門檻 80 在 (I) 整段停在前提時照樣過(2026-12-20 menus 包實測:cmdk 三則全停在前提、selftest 仍綠),所以 (I) 要自己跑滿、全紅
let inDisabledSection = false; let controlledI = 0; let controlledITotal = 0
/** tag='new' 的斷言是對照組要弄壞的那幾條(鍵盤游標的長相 / 反白唯一主人 / 常駐清單框不被 hover 抹掉);其餘(前提、指標模態)對照組不動。 */
const ck = (t, p, d = '', tag = '') => {
  out.push(`${p ? '✓' : '✗'} ${t}${d ? ' | ' + d : ''}`)
  if (!p) fail++
  if (SELFTEST && tag === 'new') { controlledTotal++; if (!p) controlled++; if (inDisabledSection) { controlledITotal++; if (!p) controlledI++ } }
}

// 對照組:把游標列釘回「底色當游標、不畫框」的舊行為;會搶反白的列另外保留獨立 :hover 底色(A 停留處不消失)
// 與「鍵盤留下的框」(不是反白的列也畫框 = 滑鼠搶走後框沒消失);常駐清單 hover 時抹掉框(hover 與框不能共存)。
const GRAB = '[cmdk-item], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]'
const GRAB_CURSOR = '[cmdk-item][data-selected="true"], [role="menuitem"][data-highlighted], [role="menuitemradio"][data-highlighted], [role="menuitemcheckbox"][data-highlighted]'
const GRAB_IDLE = '[cmdk-item]:not([data-selected="true"]):not(:hover), [role="menuitem"]:not([data-highlighted]):not(:hover), [role="menuitemradio"]:not([data-highlighted]):not(:hover), [role="menuitemcheckbox"]:not([data-highlighted]):not(:hover)'
const OLD_BEHAVIOUR_CSS = `
  ${GRAB_CURSOR} { outline: none !important; background-color: var(--neutral-hover) !important; }
  ${GRAB.split(', ').map((s) => s + ':hover').join(', ')} { background-color: var(--neutral-hover) !important; }
  ${GRAB_IDLE} { outline: 2px solid var(--ring) !important; outline-offset: -2px !important; }
  [data-sidebar="menu-button"]:hover, [role="tab"]:hover, [role="row"]:hover [role="checkbox"], [data-tree-row]:hover { outline: none !important; }
  [role="listbox"].group\\/listbox [role="option"]:hover { background-color: transparent !important; }`
// F 的對照組:舊行為「打字後自動落點的反白畫框」—— 把游標列釘成永遠有框(蓋過 openCase 注入的 A–E 對照 CSS,後加者勝),F 的 'new' 斷言必紅
const OLD_BEHAVIOUR_TYPING_CSS = `${GRAB_CURSOR} { outline: 2px solid var(--ring) !important; outline-offset: -2px !important; background-color: transparent !important; }`
// TreeView 的游標 = 真焦點所在的那一列(2026-09-25 起 roving tabindex,待辦總帳 B9)。對照組要把「游標那一列」釘回舊行為
// (底色當游標、不畫框);CSS 的 :focus 也選得到它,但 openCase 注入的對照 CSS 是整頁共用的,用 focusin 只動那一列最不會誤傷別段。
// 舊版(虛擬游標時代)觀察的是容器的 aria-activedescendant —— 樹上已經沒有那個屬性,留著就是永遠釘不到任何列的假對照組。
// (2026-09-26 對工作樹真元件實測:本對照組讓 TreeView B / B2 / E1 / E2 與 Sidebar E 五條 'new' 全紅;正常跑 0 紅,淺深兩色)
const TREE_ROW = '[role="treegrid"] [data-tree-row]'
const OLD_BEHAVIOUR_TREE_JS = `(() => {
  const pin = () => {
    document.querySelectorAll('[data-tree-row][data-selftest-pinned]').forEach((r) => { r.style.outline = ''; r.style.backgroundColor = ''; r.removeAttribute('data-selftest-pinned') })
    const a = document.activeElement
    const row = a && a.matches && a.matches(${JSON.stringify(TREE_ROW)}) ? a : null
    if (row) { row.style.setProperty('outline', 'none', 'important'); row.style.setProperty('background-color', 'var(--neutral-hover)', 'important'); row.setAttribute('data-selftest-pinned', '') }
  }
  document.addEventListener('focusin', pin, true)
  pin()
})()`
/**
 * 開 story:渲染完成 + 健康 + `waitSel`(被量 / 被點的元素本身)出現 → 對照組注入 → 版面連續 10 影格靜止。
 * 開不起來 = 儀器失效:印出已量到的條目、點名 story、exit 2(exit 時附同源 404)—— 不回來讓呼叫端以「前提」指控產品。
 */
const openCase = async (page, id, waitSel) => {
  try {
    await openStory(page, story(id), {
      waitFor: waitSel || null,
      beforeSettle: SELFTEST ? async (p) => { await p.addStyleTag({ content: OLD_BEHAVIOUR_CSS }); await p.addScriptTag({ content: OLD_BEHAVIOUR_TREE_JS }) } : null,
      settleFrames: 10,
      notFound: sv.notFound,
    })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.log(out.join('\n'))
    console.error(`✗ ${error.message}`)
    console.error('✗ virtual-cursor-modality:儀器失效 —— 這不是產品裁決,也不算通過(--selftest 下不算對照組如預期紅)')
    await browser.close().catch(() => {})
    await sv.stop()
    process.exit(2)
  }
}

/**
 * 互動之後等「版面真的停了」(lib/launch-browser.mjs 的 settleAfterInteraction,與 openStory 同一份靜止判定:
 * 連續 10 影格沒有 DOM 變動、沒有進行中的有限長度動畫 / 過渡 —— outline-color 的過渡也算在內)。
 * 等不到 = 儀器失效:印出已量到的條目、exit 2,不是產品裁決(與 openCase 開不起來同一條路)。
 */
const settle = async (label) => {
  const r = await settleAfterInteraction(page, { frames: 10 })
  if (r.ok) return
  console.log(out.join('\n'))
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${label}:互動之後 ${r.framesWaited} 格內版面沒有靜止(變動 ${r.lateChanges} 次)—— 儀器失效,不是產品裁決`)
  await browser.close().catch(() => {})
  await sv.stop()
  process.exit(2)
}

// 「已選項」= 各元件語意上的選中項;「游標項」= cmdk data-selected / Radix data-highlighted
// `items` 列出所有可當游標的列;`isTrulySelected(el)` 分辨「選中」與「游標」——cmdk 把游標寫成 aria-selected,
// 真選中在內層 MenuItem 的 data-selected=""(menu-item.tsx)或 Radix 的 aria-checked。
const CMDK = { items: '[cmdk-item]', cursorAttr: '[data-selected="true"]', truly: ':scope > [data-selected=""]' } // 內層 MenuItem 的選中記號(cmdk 的游標值是 "true",不會撞);不認 role:列上有操作鈕的清單內層是 gridcell(BL-790)
const RADIX = { cursorAttr: '[data-highlighted]', truly: ':scope[aria-checked="true"]' }
const TARGETS = [
  { name: 'Select', id: 'design-system-components-select-展示--modes',
    trigger: '[role="combobox"]:not([disabled])', selectedItem: '[role="option"][aria-selected="true"], [role="option"][data-selected="true"]', ...CMDK },
  { name: 'SelectMenu', id: 'design-system-components-selectmenu-展示--single-select',
    trigger: '[role="combobox"]:not([disabled])', selectedItem: '[role="option"][aria-selected="true"], [role="option"][data-selected="true"]', ...CMDK },
  { name: 'DropdownMenu radio', id: 'design-system-components-dropdownmenu-展示--radio-items',
    trigger: 'button[aria-haspopup]:not([disabled])', selectedItem: '[role="menuitemradio"][aria-checked="true"]',
    items: '[role="menuitemradio"], [role="menuitem"], [role="menuitemcheckbox"]', ...RADIX },
]

/** (D) 會搶反白的元件:每個都做同一支「搶來搶去」舞步。`focusFirst`:inline Command 沒有觸發器,要先把焦點放進搜尋列。 */
const COMBOBOX_TRIGGER = '#storybook-root [role="combobox"]:not([disabled]):not([aria-disabled="true"])'
const GRAB_TARGETS = [
  // modes / single-select 只有 3 個選項且 1 個已選,湊不出三個相鄰未選中列 → 用 searchable 那支(多選項)
  { name: 'Select', id: 'design-system-components-select-展示--searchable', trigger: COMBOBOX_TRIGGER, ...CMDK },
  { name: 'SelectMenu', id: 'design-system-components-selectmenu-展示--searchable', trigger: COMBOBOX_TRIGGER, ...CMDK },
  { name: 'Combobox', id: 'design-system-components-combobox-展示--modes', trigger: COMBOBOX_TRIGGER, ...CMDK },
  { name: 'PeoplePicker', id: 'design-system-components-peoplepicker-展示--single', trigger: COMBOBOX_TRIGGER, ...CMDK },
  { name: 'Command inline', id: 'design-system-internal-command-展示--inline-command', focusFirst: 'input[cmdk-input]', ...CMDK },
  { name: 'Command dialog', id: 'design-system-internal-command-展示--command-palette', trigger: '#storybook-root button', ...CMDK },
  { name: 'AgentPanel 歷史', id: 'design-system-components-agentpanel-展示--history-open', focusFirst: 'input[cmdk-input]', ...CMDK },
  { name: 'DropdownMenu item', id: 'design-system-components-dropdownmenu-展示--default', trigger: 'button[aria-haspopup="menu"]:not([disabled])', items: '[role="menuitem"]:not([aria-haspopup])', ...RADIX },
  { name: 'DropdownMenu checkbox', id: 'design-system-components-dropdownmenu-展示--checkbox-items', trigger: 'button[aria-haspopup="menu"]:not([disabled])', items: '[role="menuitemcheckbox"]', cursorAttr: '[data-highlighted]', truly: ':scope[data-never]' },
  { name: 'DropdownMenu radio', id: 'design-system-components-dropdownmenu-展示--radio-items', trigger: 'button[aria-haspopup="menu"]:not([disabled])', items: '[role="menuitemradio"]', ...RADIX },
  { name: 'DropdownMenu sub-trigger', id: 'design-system-components-dropdownmenu-展示--sub-menu', trigger: 'button[aria-haspopup="menu"]:not([disabled])', items: '[role="menuitem"]', subTrigger: '[role="menuitem"][aria-haspopup="menu"]', ...RADIX },
]

const ringOf = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  if (!el) return { missing: true }
  const cs = getComputedStyle(el)
  return { w: parseFloat(cs.outlineWidth) || 0, style: cs.outlineStyle, color: cs.outlineColor, text: (el.textContent || '').trim().slice(0, 16) }
}, sel)
const drawn = (r) => !r.missing && r.style !== 'none' && r.w > 0
const centerOf = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector('#storybook-root ' + s) || document.querySelector(s); if (!el) return null
  const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}, sel)

/**
 * 量「游標列 vs 其他未選中列」:回傳游標列有沒有框、游標列底色、對照列底色。
 * 對照列 = 不是游標、不是真選中、沒停用的任一列。
 */
const cursorVsOthers = (page, t) => page.evaluate(({ items, cursorAttr, truly }) => {
  // cmdk 對**可用**的列也寫 data-disabled="false",只看屬性存在會把全部濾掉(2026-09-09 首跑抓到)
  const all = [...document.querySelectorAll(items)].filter((e) => !e.matches('[aria-disabled="true"],[data-disabled="true"],[data-disabled=""]'))
  const cursor = all.find((e) => e.matches(cursorAttr))
  if (!cursor) return { error: '找不到游標列' }
  const cursorTruly = !!cursor.querySelector(truly) || cursor.matches(truly)
  const other = all.find((e) => e !== cursor && !(e.querySelector(truly) || e.matches(truly)))
  if (!other) return { error: '找不到對照列' }
  const cs = getComputedStyle(cursor)
  return { text: (cursor.textContent || '').trim().slice(0, 16), cursorTruly,
    ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, ringDesc: `${cs.outlineStyle} ${cs.outlineWidth}`,
    bg: cs.backgroundColor, otherBg: getComputedStyle(other).backgroundColor }
}, t)

/** 找一個未選中、沒停用、且不是目前游標的列,回它的中心座標 */
const unselectedItemBox = (page, t) => page.evaluate(({ items, cursorAttr, truly }) => {
  const all = [...document.querySelectorAll(items)].filter((e) => !e.matches('[aria-disabled="true"],[data-disabled="true"],[data-disabled=""]'))
  const el = all.find((e) => !e.matches(cursorAttr) && !(e.querySelector(truly) || e.matches(truly)))
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}, t)

// ── 靜態前置:會搶反白的項目上不得有 `hover:bg-*`(反白只有一個主人;內層 MenuItem 的 `hover:!bg-transparent` 是中和,不算)──
// 這條用 grep 就能守,不必等瀏覽器;瀏覽器段負責「畫出來真的是那樣」。
const stealsHighlight = (source, path) => maskComments(source, { path }).split('\n').flatMap((code, i) => (/\bhover:bg-/.test(code) && !/hover:!bg-transparent/.test(code) ? [{ line: i + 1, text: code.trim().slice(0, 100) }] : []))
// 對照組(BL-817 同族):同一行網址後面、字串裡有註解記號的後面 → 照抓;只在註解裡提到 → 不算
// 不標 'new':'new' 的列是 --selftest 注入 CSS 後必須變紅的畫面斷言,這一條量的是字串判法、注入改不到它(標了 → 對照組 121/122,run 51069486243)
ck('靜態對照組:註解記號在字串裡、hover:bg-* 在後面也抓得到;註解裡提到不算',
  stealsHighlight(`<a href="https://x.co/a" className="hover:bg-a" />`, 'a.tsx').length === 1 && stealsHighlight("const accept = 'image/*'\ncn('hover:bg-a')\n/* 說明 */", 'a.tsx').length === 1 && stealsHighlight('{/* 說明\n hover:bg-a */}', 'a.tsx').length === 0)
for (const f of ['packages/design-system/src/components/Command/command.tsx', 'packages/design-system/src/components/DropdownMenu/dropdown-menu.tsx']) {
  if (!existsSync(f)) continue
  for (const hit of stealsHighlight(readFileSync(f, 'utf8'), f)) ck(`靜態 ${f}:${hit.line} 會搶反白的項目不得有 hover:bg-*`, false, hit.text, 'new')
}

const browser = await launchBrowser()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
await installPendingTimerLedger(page, { currentDocument: true })

for (const t of TARGETS) {
  // ── (A) 真滑鼠點開 ───────────────────────────────────────────────────
  await openCase(page, t.id, t.trigger)
  const box = await centerOf(page, t.trigger)
  if (!box) { ck(`${t.name} 前提:找得到觸發器`, false, t.trigger); continue }
  await page.mouse.click(box.x, box.y); await untilSettled(page)
  const a = await ringOf(page, t.selectedItem)
  if (a.missing) { ck(`${t.name} 前提:滑鼠點開後找得到已選項`, false, t.selectedItem); continue }
  ck(`${t.name} A 滑鼠點開:已選項**不得**有框(還沒碰鍵盤)`, !drawn(a), `「${a.text}」outline=${a.style} ${a.w}px`)

  // ── (A2) 指標模態:滑鼠停在未選中列 → 有底色、無框 ─────────────────────
  const hoverBox = await unselectedItemBox(page, t)
  if (!hoverBox) ck(`${t.name} A2 前提:找得到可 hover 的未選中列`, false)
  else {
    await page.mouse.move(hoverBox.x, hoverBox.y); await untilSettled(page)
    const h = await cursorVsOthers(page, t)
    if (h.error) ck(`${t.name} A2 前提:hover 後找得到游標列與對照列`, false, h.error)
    else {
      ck(`${t.name} A2 指標模態 hover:游標跟到滑鼠、**有底色**(≠ 其他列)`, !h.cursorTruly && h.bg !== h.otherBg, `「${h.text}」bg=${h.bg} vs ${h.otherBg}`)
      ck(`${t.name} A2 指標模態 hover:**無框**`, !h.ring, `「${h.text}」outline=${h.ringDesc}`)
    }
    // 滑鼠移回觸發器上(不在清單上),後面的鍵盤段才量得到「沒有 hover」的游標列
    await page.mouse.move(box.x, box.y); await untilSettled(page)
  }

  // ── (B) 鍵盤把游標移開再移回已選項 → 該有框 ─────────────────────────────
  // A2 已經把游標移到 hover 的那一列,先用方向鍵走回已選項(最多一輪),再做「移開再移回」。
  for (let i = 0; i < 12; i++) {
    const onSel = await page.evaluate((s) => { const el = document.querySelector(s); return !!el && el.matches('[data-selected="true"],[data-highlighted]') }, t.selectedItem)
    if (onSel) break
    await page.keyboard.press('ArrowDown'); await untilSettled(page)
  }
  await page.keyboard.press('ArrowDown'); await untilSettled(page)
  await page.keyboard.press('ArrowUp'); await untilSettled(page)
  const b = await ringOf(page, t.selectedItem)
  ck(`${t.name} B 對照組:鍵盤把游標移回已選項 → **必須**有框(沒把框整個殺掉)`, drawn(b), `「${b.text}」outline=${b.style} ${b.w}px ${b.color}`, 'new')

  // ── (B2) 鍵盤模態:游標停在未選中列 → 有框、底色 = 其他未選中列 ─────────
  await page.keyboard.press('ArrowDown'); await untilSettled(page)
  let b2 = await cursorVsOthers(page, t)
  if (!b2.error && b2.cursorTruly) { await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await untilSettled(page); b2 = await cursorVsOthers(page, t) }
  await untilSettled(page); b2 = b2.error ? b2 : await cursorVsOthers(page, t)
  if (b2.error) ck(`${t.name} B2 前提:方向鍵能把游標停在未選中列`, false, b2.error)
  else {
    ck(`${t.name} B2 鍵盤模態游標停在未選中列:**有框**`, !b2.cursorTruly && b2.ring, `「${b2.text}」truly=${b2.cursorTruly} outline=${b2.ringDesc}`, 'new')
    ck(`${t.name} B2 鍵盤模態游標列**不上底色**(底色 = 其他未選中列)`, b2.bg === b2.otherBg, `bg=${b2.bg} vs ${b2.otherBg}`, 'new')
  }

  // ── (C) 純鍵盤開啟 → 立刻有框 ───────────────────────────────────────
  await openCase(page, t.id, t.trigger)
  let onTrigger = false
  for (let i = 0; i < 25 && !onTrigger; i++) {
    await page.keyboard.press('Tab')
    onTrigger = await page.evaluate((s) => document.activeElement?.matches(s) ?? false, t.trigger)
  }
  if (!onTrigger) { ck(`${t.name} C 前提:Tab 走得到觸發器`, false); continue }
  await page.keyboard.press('ArrowDown'); await untilSettled(page)
  if ((await ringOf(page, t.selectedItem)).missing) { await page.keyboard.press('Enter'); await untilSettled(page) }
  // 游標開啟時落在哪一項是各套件自己的規則:cmdk 用 defaultValue 落在已選項;
  // Radix Menu 依 APG 落在**第一項**。所以這裡不假設落點 —— 用方向鍵把游標走到已選項上再驗
  //(最多走一輪),驗的不變式是「鍵盤模態 + 已選 + 游標 → 必有框」。
  let onSelected = false
  for (let i = 0; i < 12 && !onSelected; i++) {
    onSelected = await page.evaluate((s) => { const el = document.querySelector(s); return !!el && (el.matches('[data-selected="true"],[data-highlighted]')) }, t.selectedItem)
    if (!onSelected) { await page.keyboard.press('ArrowDown'); await untilSettled(page) }
  }
  await untilSettled(page)
  const c2 = await ringOf(page, t.selectedItem)
  ck(`${t.name} C 純鍵盤開啟並走到已選項:**必須**有框`, onSelected && drawn(c2), c2.missing ? '鍵盤開不了' : `游標在已選項=${onSelected}「${c2.text}」outline=${c2.style} ${c2.w}px`, 'new')
}

// ── (D) 會搶反白的元件:滑鼠 → 鍵盤 → 滑鼠 → 鍵盤,反白只有一個主人 ────────────
/**
 * 三個相鄰、可用、未選中的列(cmdk / Radix 的 ↓↑ 都照 DOM 順序走到下一個可用列,所以在「可用列」序列裡相鄰即可);
 * 湊不到三個(勾選項 / 單選 story 各只有 2 個可用未選中列)就退成兩個 —— C 由 A 代打、閒置參考改用透明(DS 閒置列就是透明)。
 */
const pickRun = (page, t) => page.evaluate(({ items, truly }) => {
  const all = [...document.querySelectorAll(items)].filter((e) => !e.matches('[aria-disabled="true"],[data-disabled="true"],[data-disabled=""]'))
  const isTruly = (e) => !!(e.querySelector(truly) || e.matches(truly))
  for (const size of [3, 2]) {
    for (let i = 0; i + size - 1 < all.length; i++) {
      const run = all.slice(i, i + size)
      if (run.every((e) => !isTruly(e))) return { start: i, size, count: all.length, texts: run.map((e) => (e.textContent || '').trim().slice(0, 12)) }
    }
  }
  return null
}, t)
const runState = (page, t, start, size) => page.evaluate(({ items, cursorAttr, start, size }) => {
  const all = [...document.querySelectorAll(items)].filter((e) => !e.matches('[aria-disabled="true"],[data-disabled="true"],[data-disabled=""]'))
  return [...Array(size).keys()].map((k) => {
    const e = all[start + k]; if (!e) return null
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect()
    return { cursor: e.matches(cursorAttr), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, bg: cs.backgroundColor, x: r.left + r.width / 2, y: r.top + r.height / 2, text: (e.textContent || '').trim().slice(0, 12) }
  })
}, { ...t, start, size })
const IDLE_BG = 'rgba(0, 0, 0, 0)'
const openGrabTarget = async (t) => {
  await openCase(page, t.id, t.trigger || t.items)
  if (t.trigger) {
    const box = await centerOf(page, t.trigger)
    if (!box) { ck(`${t.name} D 前提:找得到觸發器`, false, t.trigger); return false }
    await page.mouse.click(box.x, box.y)
    // 點開後等選項出現、再等浮層開啟動畫走完(選項沒出現時 pickRun 會以「前提」紅,不是被吞掉)
    await page.waitForSelector(t.items, { timeout: 5000 }).catch(() => {})
    await untilSettled(page)
  }
  if (t.focusFirst) {
    const box = await centerOf(page, t.focusFirst)
    if (!box) { ck(`${t.name} D 前提:找得到搜尋列`, false, t.focusFirst); return false }
    // 等點擊後焦點與輸入模態落定
    await page.mouse.click(box.x, box.y); await untilSettled(page)
  }
  return true
}
for (const t of GRAB_TARGETS) {
  if (!(await openGrabTarget(t))) continue
  const run = await pickRun(page, t)
  if (!run) { ck(`${t.name} D 前提:找得到至少兩個相鄰、可用、未選中的列`, false, `items=${t.items}`); continue }
  const n = t.name
  const st = () => runState(page, t, run.start, run.size)
  const three = run.size === 3
  const cIdx = three ? 2 : 0                       // 兩列時 C 由 A 代打
  const idle = (s, notIdx) => three ? s[[0, 1, 2].find((k) => k !== notIdx && k !== 1)].bg : IDLE_BG  // 閒置參考:三列時取當下沒被碰的那列
  // 1. 滑鼠移到 A → A 是反白、有底色、無框(指標搶)
  let s = await st(); await page.mouse.move(s[0].x, s[0].y); await untilSettled(page); s = await st()
  if (!s[0].cursor) { ck(`${n} D1 前提:滑鼠移到 A 後反白跟到 A`, false, `A「${s[0].text}」cursor=false`); continue }
  ck(`${n} D1 滑鼠搶到 A:有底色、無框`, s[0].bg !== idle(s, 0) && !s[0].ring, `A「${s[0].text}」bg=${s[0].bg} vs 閒置=${idle(s, 0)}${three ? '' : '(兩列 story)'}`)
  // 2. 按 ↓ → 反白到 B:B 框、B 無底色、A 的 hover 底色消失(鍵盤搶回去,滑鼠仍停在 A)
  await page.keyboard.press('ArrowDown'); await untilSettled(page); s = await st()
  if (!s[1].cursor) { ck(`${n} D2 前提:↓ 把反白搬到 B`, false, `B「${s[1].text}」cursor=false`); continue }
  ck(`${n} D2 鍵盤搶回:B(反白)**有框**`, s[1].ring, `B「${s[1].text}」`, 'new')
  ck(`${n} D2 鍵盤搶回:B **不上底色**(= 閒置)`, s[1].bg === idle(s, 0), `B=${s[1].bg} vs 閒置=${idle(s, 0)}`, 'new')
  ck(`${n} D2 鍵盤搶回:滑鼠停留處 A 的 hover 底色**消失**(= 閒置)`, s[0].bg === idle(s, 0), `A=${s[0].bg} vs 閒置=${idle(s, 0)}`, 'new')
  ck(`${n} D2 A 無框`, !s[0].ring)
  // 3. 滑鼠移到 C → 反白到 C:B 的框消失、C 有底色無框(滑鼠連鍵盤焦點一起搶)
  //    兩列 story 的 C 就是 A、滑鼠本來就停在那裡 —— 要真的「動」才是搶(座標不變的 pointermove 不算,那是捲動後瀏覽器補發的那種),
  //    所以往右挪 12px(仍在同一列上)。
  await page.mouse.move(s[cIdx].x + (three ? 0 : 12), s[cIdx].y); await untilSettled(page); s = await st()
  if (!s[cIdx].cursor) { ck(`${n} D3 前提:滑鼠移到 C 後反白跟到 C`, false, `C「${s[cIdx].text}」cursor=false`); continue }
  ck(`${n} D3 滑鼠再搶:B 的框**消失**`, !s[1].ring, `B「${s[1].text}」`, 'new')
  ck(`${n} D3 滑鼠再搶:B 無底色(= 閒置)`, s[1].bg === idle(s, cIdx), `B=${s[1].bg} vs 閒置=${idle(s, cIdx)}`)
  ck(`${n} D3 滑鼠再搶:C 有底色、無框`, s[cIdx].bg !== idle(s, cIdx) && !s[cIdx].ring, `C=${s[cIdx].bg} vs 閒置=${idle(s, cIdx)} ring=${s[cIdx].ring}`)
  // 4. 滑鼠停在 C 不動,按方向鍵把反白搬回 B(三列:↑;兩列 C=A:↓)→ C 底色消失(停著不算搶)、B 框
  await page.keyboard.press(three ? 'ArrowUp' : 'ArrowDown'); await untilSettled(page); s = await st()
  if (!s[1].cursor) { ck(`${n} D4 前提:方向鍵把反白搬回 B`, false, `B「${s[1].text}」cursor=false`); continue }
  ck(`${n} D4 滑鼠停著不算搶:C 的底色**消失**(= 閒置)`, s[cIdx].bg === idle(s, cIdx), `C=${s[cIdx].bg} vs 閒置=${idle(s, cIdx)}`, 'new')
  ck(`${n} D4 C 無框`, !s[cIdx].ring)
  ck(`${n} D4 B 有框、無底色`, s[1].ring && s[1].bg === idle(s, cIdx), `B ring=${s[1].ring} bg=${s[1].bg} vs 閒置=${idle(s, cIdx)}`, 'new')
  // SubTrigger:滑鼠移上去(子選單開)→ 有底色無框;↑ 走到上一列 → 框在上一列、SubTrigger 無框
  if (t.subTrigger) {
    const sub = await page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }, t.subTrigger)
    if (!sub) ck(`${n} D5 前提:找得到 SubTrigger`, false, t.subTrigger)
    else {
      await page.mouse.move(sub.x, sub.y); await untilSettled(page)
      const st1 = await page.evaluate((sel) => { const e = document.querySelector(sel); const cs = getComputedStyle(e); return { cursor: e.matches('[data-highlighted]'), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, bg: cs.backgroundColor, idle: getComputedStyle(document.querySelector('[role="menuitem"]:not([aria-haspopup]):not([data-highlighted])')).backgroundColor } }, t.subTrigger)
      ck(`${n} D5 滑鼠搶到 SubTrigger:有底色、無框`, st1.cursor && st1.bg !== st1.idle && !st1.ring, `bg=${st1.bg} idle=${st1.idle} ring=${st1.ring}`)
      await page.keyboard.press('ArrowUp'); await untilSettled(page)
      const st2 = await page.evaluate((sel) => { const e = document.querySelector(sel); const cs = getComputedStyle(e); const cur = document.querySelector('[role="menu"][data-state="open"] [data-highlighted]'); const cc = cur && getComputedStyle(cur); return { ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, cursorRing: !!cc && cc.outlineStyle !== 'none' && parseFloat(cc.outlineWidth) > 0, cursorIsSub: cur === e } }, t.subTrigger)
      ck(`${n} D5 ↑ 後:反白在上一列且有框、SubTrigger **無框**`, !st2.cursorIsSub && st2.cursorRing && !st2.ring, `cursorIsSub=${st2.cursorIsSub} cursorRing=${st2.cursorRing} subRing=${st2.ring}`, 'new')
    }
  }
}

// ── TreeView:常駐清單,三態都在同一頁驗 + (E) hover 與框可同時存在 ─────────
// 2026-09-25 起(待辦總帳 B9 路線乙;tree-view.spec.md「A11y 預設」):role=treegrid + 列上的 roving tabindex 真焦點。
// 「游標在哪一列」= 焦點所在的那一列(document.activeElement),「這次要不要畫框」= 瀏覽器的 :focus-visible
// (滑鼠點 → 不畫、鍵盤 → 畫;列的 focus-visible:focus-ring-inset)。斷言 A / B / B2 / E1 / E2 / C / A2 一條都不改,
// 改的只是游標怎麼找:以前讀容器的 aria-activedescendant、量外層 treeitem wrapper 與它的子孫;現在角色與框都住在列本身。
{
  const idx = JSON.parse(readFileSync(join(SERVED, 'index.json'), 'utf8'))
  // 只挑 story(type = story):id 前綴會先撞到 `…-展示--docs`,那是 docs 頁,不是 story
  const tid = Object.entries(idx.entries).find(([i, e]) => e.type === 'story' && /treeview-展示--/.test(i))?.[0]
  if (!tid) ck('TreeView 前提:找得到 story', false, '找不到 treeview-展示 story —— 沒東西可驗不能算綠')
  if (tid) {
    await openCase(page, tid, TREE_ROW)
    // 點第一列的名稱文字(列的 aria-labelledby 指到的那段)。舊寫法固定點「列左緣 + 24px」是在賭展開箭頭的寬度 ——
    // 點到箭頭是展開 / 收合、不是選取(tree-view.tsx handleChevronClick),箭頭改成共用行內小按鈕後寬度也變了(待辦總帳 L5)。
    const rowBox = await page.evaluate((sel) => {
      const row = document.querySelector(sel); if (!row) return null
      const label = document.getElementById(row.getAttribute('aria-labelledby') || '')
      const r = (label || row).getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }
    }, TREE_ROW)
    if (rowBox) {
      await page.mouse.click(rowBox.x, rowBox.y); await settle('TreeView 滑鼠點第一列')
      // 焦點必須就在列本身(不是列裡的按鈕):框畫在列上,列裡按鈕的框是另一件事(focus-canonical「一個項目一個指示器」)
      const cursorRing = () => page.evaluate((sel) => { const a = document.activeElement; if (!a || !a.matches(sel)) return null; const c = getComputedStyle(a); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0 }, TREE_ROW)
      // 游標列 vs 其他未選中列的底色(aria-selected / aria-disabled 都在列本身上)
      const cursorRowVsOthers = () => page.evaluate((sel) => {
        const a = document.activeElement
        const row = a && a.matches(sel) ? a : null
        if (!row) return { error: `焦點不在任何一列上(停在 ${a?.tagName || 'null'})` }
        const others = [...document.querySelectorAll(sel)].filter((e) => e !== row && e.getAttribute('aria-selected') !== 'true' && e.getAttribute('aria-disabled') !== 'true')
        if (!others.length) return { error: '找不到對照列' }
        const o = others[0]; const o2 = others[1] || o
        const rr = o2.getBoundingClientRect(); const cr = row.getBoundingClientRect()
        return { text: (row.textContent || '').trim().slice(0, 16), selected: row.getAttribute('aria-selected') === 'true', bg: getComputedStyle(row).backgroundColor, otherBg: getComputedStyle(o).backgroundColor,
          other2: { x: rr.left + rr.width / 2, y: rr.top + rr.height / 2, text: (o2.textContent || '').trim().slice(0, 16) }, cursorBox: { x: cr.left + cr.width / 2, y: cr.top + cr.height / 2 } }
      }, TREE_ROW)
      const ringed = await cursorRing()
      ck('TreeView A 滑鼠點列:焦點所在的那一列不得有框', ringed === false, `ring=${ringed}`)
      await page.keyboard.press('ArrowDown'); await settle('TreeView ArrowDown')
      const ringed2 = await cursorRing()
      ck('TreeView B 對照組:ArrowDown 後游標列必須有框', ringed2 === true, `ring=${ringed2}`, 'new')
      const tb2 = await cursorRowVsOthers()
      if (tb2.error) ck('TreeView B2 前提:量得到游標列與對照列', false, tb2.error)
      else {
        ck('TreeView B2 鍵盤模態游標停在未選中列:**不上底色**(底色 = 其他未選中列)', !tb2.selected && tb2.bg === tb2.otherBg, `「${tb2.text}」selected=${tb2.selected} bg=${tb2.bg} vs ${tb2.otherBg}`, 'new')
        // (E) 常駐清單不搶反白:鍵盤框在時滑鼠 hover 別列 → 那列底色、框仍在原列;hover 游標列本身 → 底色 + 框都在
        await page.mouse.move(tb2.other2.x, tb2.other2.y); await settle('TreeView E1 滑鼠移到別列')
        const e1 = await cursorRowVsOthers(); const e1ring = await cursorRing()
        const hoveredBg = await page.evaluate(({ x, y }) => { const row = document.elementFromPoint(x, y)?.closest('[data-tree-row]'); return row ? getComputedStyle(row).backgroundColor : null }, tb2.other2)
        ck('TreeView E1 常駐清單:滑鼠 hover 別列時,鍵盤游標列的框**仍在**(hover 不搶游標)', e1ring === true && !e1.error && e1.text === tb2.text, `ring=${e1ring} cursor=「${e1.error || e1.text}」`, 'new')
        ck('TreeView E1 hover 到的那一列有底色(≠ 游標列底色)', hoveredBg != null && hoveredBg !== e1.bg, `hovered=${hoveredBg} cursor=${e1.bg}`)
        await page.mouse.move(tb2.cursorBox.x, tb2.cursorBox.y); await settle('TreeView E2 滑鼠移到游標列')
        const e2 = await cursorRowVsOthers(); const e2ring = await cursorRing()
        ck('TreeView E2 常駐清單:滑鼠停在游標列上 → **底色 + 框都在**', e2ring === true && !e2.error && e2.bg !== e2.otherBg, `ring=${e2ring} bg=${e2.error || e2.bg} vs ${e2.otherBg}`, 'new')
        await page.mouse.move(5, 5); await settle('TreeView 滑鼠移開')
      }
      await page.mouse.click(rowBox.x, rowBox.y); await settle('TreeView 再用滑鼠點第一列')
      const ringed3 = await cursorRing()
      ck('TreeView C 再用滑鼠點:框必須消失(模態回到指標)', ringed3 === false, `ring=${ringed3}`)
      // (A2) 指標模態 hover 另一列:有底色、無框。排除焦點所在的那一列 —— 它剛被滑鼠點過、握有真焦點,
      // 挑到它自己就量不到「另一列」(虛擬游標時代挑第一個未選中 treeitem,剛好是點過那一列時等同量自己)
      const hoverBox = await page.evaluate((sel) => {
        const el = [...document.querySelectorAll(sel)].find((e) => e.getAttribute('aria-selected') !== 'true' && e.getAttribute('aria-disabled') !== 'true' && e !== document.activeElement)
        if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      }, TREE_ROW)
      if (!hoverBox) ck('TreeView A2 前提:找得到未選中列', false)
      else {
        await page.mouse.move(hoverBox.x, hoverBox.y); await settle('TreeView A2 滑鼠移到未選中列')
        const hv = await page.evaluate(({ x, y, sel }) => {
          const row = document.elementFromPoint(x, y)?.closest('[data-tree-row]'); if (!row) return { error: '滑鼠下沒有列' }
          const other = [...document.querySelectorAll(sel)].find((e) => e !== row && e.getAttribute('aria-selected') !== 'true' && e.getAttribute('aria-disabled') !== 'true')
          const c = getComputedStyle(row)
          return { text: (row.textContent || '').trim().slice(0, 16), bg: c.backgroundColor, otherBg: other ? getComputedStyle(other).backgroundColor : null, ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0 }
        }, { ...hoverBox, sel: TREE_ROW })
        if (hv.error) ck('TreeView A2 前提:hover 得到列', false, hv.error)
        else {
          ck('TreeView A2 指標模態 hover:**有底色**(≠ 其他列)', hv.otherBg != null && hv.bg !== hv.otherBg, `「${hv.text}」bg=${hv.bg} vs ${hv.otherBg}`)
          ck('TreeView A2 指標模態 hover:**無框**', !hv.ring, `「${hv.text}」`)
        }
      }
    } else ck('TreeView 前提:找得到列的位置', false, '渲染完成且列已出現,卻量不到它的位置 —— 整段沒驗不能算綠')
  }
}

// ── (F) 在文字輸入框裡打字不算搬游標:有搜尋列的會搶反白目標各做一次 ──
// 目標 = 有文字搜尋列的會搶反白元件(Combobox「四模式」沒有文字輸入,改用「搜尋」story);DropdownMenu 的打字跳選目標不是文字輸入框,仍算鍵盤,不在此段
const TYPING_TARGETS = [
  ...GRAB_TARGETS.filter((t) => /^(Select|SelectMenu|PeoplePicker|Command inline|Command dialog|AgentPanel 歷史)$/.test(t.name)),
  { name: 'Combobox', id: 'design-system-components-combobox-展示--searchable', trigger: COMBOBOX_TRIGGER, ...CMDK },
]
for (const t of TYPING_TARGETS) {
  if (!(await openGrabTarget(t))) continue
  if (SELFTEST) await page.addStyleTag({ content: OLD_BEHAVIOUR_TYPING_CSS })
  const n = t.name
  // 搜尋列 = 開啟後拿到焦點的文字輸入框(Select / SelectMenu 的搜尋列在觸發器裡、PeoplePicker 的輸入框就是觸發器、cmdk 的在浮層裡)
  await page.evaluate(() => { const a = document.activeElement; const isText = a instanceof HTMLTextAreaElement || (a instanceof HTMLInputElement && !/^(checkbox|radio|range|color|file|image|button|submit|reset|hidden)$/.test(a.type)); if (isText) a.setAttribute('data-f-input', '') })
  const inputBox = await centerOf(page, '[data-f-input], input[cmdk-input], input[role="combobox"]')
  if (!inputBox) { ck(`${n} F 前提:找得到搜尋列`, false, 'activeElement 不是文字輸入框,也沒有 input[cmdk-input] / input[role=combobox]'); continue }
  // 滑鼠點進搜尋列(指標來歷),打一個保得住至少一列的字(取第一個可用列的第一個字),再 Backspace
  const firstChar = await page.evaluate(({ items }) => { const el = [...document.querySelectorAll(items)].find((e) => !e.matches('[aria-disabled="true"],[data-disabled="true"],[data-disabled=""]')); return (el?.textContent || '').trim().charAt(0) }, t)
  // 搜尋列若就是觸發器(Select / SelectMenu 的搜尋列在觸發器裡、PeoplePicker 的輸入框就是觸發器),開啟時已聚焦,再點一次會把浮層收起 → 已聚焦就不再點
  const alreadyFocused = await page.evaluate(() => !!document.activeElement?.matches('[data-f-input]'))
  if (!alreadyFocused) { await page.mouse.click(inputBox.x, inputBox.y); await untilSettled(page) }
  if (firstChar) await page.keyboard.type(firstChar)
  await untilSettled(page)
  await page.keyboard.press('Backspace'); await untilSettled(page)
  const f = await cursorVsOthers(page, t)
  if (f.error) { ck(`${n} F 前提:打字 + Backspace 後找得到自動落點的反白`, false, f.error); continue }
  ck(`${n} F 滑鼠點進搜尋列、打字、Backspace → 自動落點的反白**無框**(打字不是鍵盤搬游標)`, !f.ring, `「${f.text}」ring=${f.ringDesc} bg=${f.bg}`, 'new')
  await page.keyboard.press('ArrowDown'); await untilSettled(page)
  const g = await cursorVsOthers(page, t)
  ck(`${n} F 接著 ↓ → 反白**有框**(對照:儀器看得到框)`, !g.error && g.ring, g.error || `「${g.text}」ring=${g.ringDesc}`)
}
// F 結束把滑鼠停到角落:Playwright 的指標位置跨頁保留,留在原處會讓下一段(E)的「hover 前」量到已經 hover 的底色
await page.mouse.move(2, 2)

// ── (G) Field 家族關閉觸發器:選完(Enter / 滑鼠)焦點回到觸發器 → 只有邊框轉色、沒有外框 ──
// 對照組 = 舊行為(全域 :focus-visible 外框疊在觸發器上)
const OLD_BEHAVIOUR_TRIGGER_CSS = `#storybook-root [role="combobox"]:focus-visible { outline: 2px solid var(--ring) !important; outline-offset: 2px !important; }`
const triggerFocus = () => page.evaluate(() => { const a = document.activeElement; const cs = getComputedStyle(a); return { tag: a.tagName, role: a.getAttribute('role'), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, ringDesc: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineOffset}`, border: cs.borderColor } })
const primaryColor = () => page.evaluate(() => { const d = document.createElement('div'); d.style.color = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim(); document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c })
for (const t of TYPING_TARGETS.filter((x) => /^(Select|SelectMenu|PeoplePicker)$/.test(x.name))) {
  const n = t.name
  // 鍵盤路徑:滑鼠點開 → ↓ Enter → 焦點回關閉的觸發器,鍵盤模態 → 外框 + 邊框主色
  if (!(await openGrabTarget(t))) continue
  if (SELFTEST) await page.addStyleTag({ content: OLD_BEHAVIOUR_TRIGGER_CSS })
  await page.keyboard.press('ArrowDown'); await untilSettled(page); await page.keyboard.press('Enter'); await untilSettled(page)
  const k = await triggerFocus(); const prim = await primaryColor()
  ck(`${n} G1 滑鼠點開 → ↓ Enter 選完:焦點回關閉的觸發器、鍵盤模態 → **無外框**(Field 家族只用邊框轉色;舊行為疊全域外框)`, k.role === 'combobox' && !k.ring, `${k.tag}[${k.role}] ring=${k.ringDesc}`, 'new')
  ck(`${n} G1 觸發器邊框轉主色(Field wrapper focus-within)`, k.role === 'combobox' && k.border === prim, `border=${k.border} vs primary=${prim}`)
  // 滑鼠路徑:重新點開 → 滑鼠點選項 → 焦點回觸發器但指標模態 → 無外框
  await page.mouse.move(2, 2); await untilSettled(page)
  const trig = await centerOf(page, t.trigger); if (!trig) continue
  await page.mouse.click(trig.x, trig.y); await page.waitForSelector(t.items, { timeout: 5000 }).catch(() => {}); await untilSettled(page)
  const item = await unselectedItemBox(page, t)
  if (!item) { ck(`${n} G2 前提:找得到可點的未選中列`, false, ''); continue }
  await page.mouse.click(item.x, item.y); await untilSettled(page)
  const m = await triggerFocus()
  ck(`${n} G2 滑鼠點選項選完:焦點回觸發器、指標模態 → **無外框**(邊框仍主色)`, m.role === 'combobox' && !m.ring && m.border === prim, `${m.tag}[${m.role}] ring=${m.ringDesc} border=${m.border}`)
}
await page.mouse.move(2, 2)

// ── (H) 同一條規則的其他 Field 家族成員:Tab 進 div 觸發器(鍵盤模態)→ 無外框、邊框轉主色 ──
for (const t of [
  { name: 'DatePicker', id: 'design-system-components-datepicker-展示--default' },
  { name: 'TimePicker', id: 'design-system-components-timepicker-展示--modes' },
  { name: 'Combobox(div 觸發器)', id: 'design-system-components-combobox-展示--modes' },
]) {
  await openCase(page, t.id, '#storybook-root [role="combobox"]')
  if (SELFTEST) await page.addStyleTag({ content: OLD_BEHAVIOUR_TRIGGER_CSS })
  await page.mouse.move(2, 2)
  let hit = null
  for (let i = 0; i < 8 && !hit; i++) {
    await page.keyboard.press('Tab'); await untilSettled(page)
    hit = await page.evaluate(() => { const a = document.activeElement; return a && a.matches('#storybook-root [role="combobox"]:not(input)') ? true : null })
  }
  if (!hit) { ck(`${t.name} H 前提:Tab 進得了 div 觸發器`, false, 'activeElement 不是 [role=combobox] div'); continue }
  await untilSettled(page)
  const h = await triggerFocus(); const prim = await primaryColor()
  ck(`${t.name} H Tab 進關閉的觸發器(鍵盤模態)→ **無外框**、邊框轉主色(Field 家族一致)`, !h.ring && h.border === prim, `${h.tag}[${h.role}] ring=${h.ringDesc} border=${h.border}`, 'new')
}
await page.mouse.move(2, 2)

// ── (E) 其他常駐清單:真焦點 + hover 獨立(Sidebar / Tabs / DataTable / TimePicker 欄)────────
const drawnAt = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0 }, sel)
/** Tab 到第一個符合 `match` 的元素(最多 40 次),回傳它的中心與樣式 */
const tabTo = async (match) => {
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    const hit = await page.evaluate((m) => { const a = document.activeElement; if (!a || !a.matches(m)) return null; a.setAttribute('data-vc-probe', ''); const r = a.getBoundingClientRect(); const c = getComputedStyle(a); return { x: r.left + r.width / 2, y: r.top + r.height / 2, bg: c.backgroundColor, color: c.color, text: (a.textContent || '').trim().slice(0, 16) } }, match)
    if (hit) return hit
  }
  return null
}
const probeState = () => page.evaluate(() => { const e = document.querySelector('[data-vc-probe]'); if (!e) return null; const c = getComputedStyle(e); return { ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0, bg: c.backgroundColor, color: c.color } })
/**
 * `thenKeys`:Tab 到 `match` 之後再按這幾個鍵,量的是按完之後焦點所在的那一個 —— 它必須符合 `expect`、
 * 而且跟 Tab 停下的那一個在同一個 `sameGroup` 裡(否則代表按鍵把焦點帶去了別的元件,量到的不是這一串)。
 */
const PERSISTENT = [
  // 2026-09-25 起(待辦總帳 B9 路線乙;sidebar.spec.md「鍵盤:一串 SidebarMenu = 一個 Tab 停靠點」)整串主選單只有一個 Tab 停靠點
  // = 當前頁 Dashboard(aria-current="page",選中色、hover 不變)。舊寫法 Tab 到「第一個未選中的選單鈕」會越過整串主選單、
  // 落到頁尾的帳號列 —— 照樣綠,但量的是另一個元件(M37)。改成 Tab 到當前頁 → ↓ 換到同一串的下一項(未選中,hover 底色量得到)再量。
  { name: 'Sidebar 選單鈕', id: 'design-system-components-sidebar-展示--icon-collapse', match: '[data-sidebar="menu-button"][aria-current="page"]',
    thenKeys: ['ArrowDown'], expect: '[data-sidebar="menu-button"]:not([data-active="true"])', sameGroup: '[data-sidebar="menu"]', hoverChanges: 'bg' },
  // Radix Tabs 只有當前 tab 在 Tab 順序裡(roving),而當前 tab 已是 text-foreground,hover 沒有可量的改變 → 只驗框不被 hover 抹掉
  { name: 'Tabs', id: 'design-system-components-tabs-展示--default', match: '[role="tab"]', hoverChanges: null },
]
for (const p of PERSISTENT) {
  await openCase(page, p.id, p.match.split(':')[0])
  let hit = await tabTo(p.match)
  if (!hit) { ck(`${p.name} E 前提:Tab 走得到 ${p.match}`, false); continue }
  if (p.thenKeys) {
    for (const key of p.thenKeys) await page.keyboard.press(key)
    await settle(`${p.name} 按 ${p.thenKeys.join(' ')}`)
    hit = await page.evaluate(({ expect, group }) => {
      const prev = document.querySelector('[data-vc-probe]'); const a = document.activeElement
      const where = `停在 ${a?.tagName || 'null'}「${(a?.textContent || '').trim().slice(0, 16)}」`
      if (!a || a === prev || !a.matches(expect)) return { error: where }
      if (!prev || prev.closest(group) !== a.closest(group)) return { error: `${where},離開了 Tab 停下的那一串` }
      prev.removeAttribute('data-vc-probe'); a.setAttribute('data-vc-probe', '')
      const r = a.getBoundingClientRect(); const c = getComputedStyle(a)
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, bg: c.backgroundColor, color: c.color, text: (a.textContent || '').trim().slice(0, 16) }
    }, { expect: p.expect, group: p.sameGroup })
    if (hit.error) { ck(`${p.name} E 前提:按 ${p.thenKeys.join(' ')} 後焦點落在同一串的 ${p.expect}`, false, hit.error); continue }
  }
  await settle(`${p.name} Tab 到之後`)
  const before = await probeState()
  ck(`${p.name} E 前提:Tab 到後有框`, before?.ring === true, `「${hit.text}」`)
  await page.mouse.move(hit.x - 30, hit.y - 30); await page.mouse.move(hit.x, hit.y, { steps: 4 }); await settle(`${p.name} 滑鼠移上去`)
  const after = await probeState()
  ck(`${p.name} E 常駐清單:滑鼠 hover 到鍵盤焦點所在的元素 → 框**仍在**`, after?.ring === true, `ring=${after?.ring}`, 'new')
  if (p.hoverChanges) ck(`${p.name} E hover 樣式照常出現(${p.hoverChanges} 改變)`, after && after[p.hoverChanges] !== before[p.hoverChanges], `${p.hoverChanges}: ${before?.[p.hoverChanges]} → ${after?.[p.hoverChanges]}`)
}
// DataTable:Tab 到列的核取方塊(真焦點,框在方塊上),滑鼠移到同一列 → 列有 hover 底色、方塊的框仍在
{
  const id = 'design-system-components-datatable-展示--selection-keyboard-and-shift'
  await openCase(page, id, '[role="row"]')
  // 只認資料列(data-row-index):表頭列的全選框 Tab 順序更前,而表頭沒有 hover 底色(2026-09-09 首跑抓到)
  const hit = await tabTo('[role="row"][data-row-index] [role="checkbox"], [role="row"][data-row-index] input[type="checkbox"]')
  if (!hit) ck('DataTable E 前提:Tab 走得到資料列的核取方塊', false)
  else {
    await untilSettled(page)
    const before = await probeState()
    const rowBox = await page.evaluate(() => { const row = document.querySelector('[data-vc-probe]')?.closest('[role="row"]'); if (!row) return null; const r = row.getBoundingClientRect(); return { x: r.left + r.width * 0.6, y: r.top + r.height / 2, bg: getComputedStyle(row).backgroundColor } })
    ck('DataTable E 前提:核取方塊聚焦後有框', before?.ring === true)
    if (rowBox) {
      // DataTable 的 hover 是表格層 onMouseOver 委派寫 data-hovered,要真的「移進來」(先在列外,再分段移入)才會觸發
      await page.mouse.move(rowBox.x - 40, rowBox.y - 60); await untilSettled(page)
      await page.mouse.move(rowBox.x, rowBox.y, { steps: 4 }); await untilSettled(page)
      const after = await probeState()
      const rowAfter = await page.evaluate(() => { const row = document.querySelector('[data-vc-probe]')?.closest('[role="row"]'); return row ? getComputedStyle(row).backgroundColor : null })
      ck('DataTable E 常駐清單:滑鼠 hover 同一列 → 核取方塊的框**仍在**', after?.ring === true, `ring=${after?.ring}`, 'new')
      ck('DataTable E 列的 hover 底色照常出現', rowAfter != null && rowAfter !== rowBox.bg, `${rowBox.bg} → ${rowAfter}`)
    }
  }
}
// TimePicker 欄:不搶反白(游標永遠 = 選中,滑鼠 hover 不搬它)。滑鼠停在別格 → 按 ↓ → 那格 hover 底色仍在、選中格有框
// (modes 那支的 onChange 是 no-op、值不會動;用 meeting-slot,有 state)
{
  await openCase(page, 'design-system-components-timepicker-展示--meeting-slot', COMBOBOX_TRIGGER)
  const box = await centerOf(page, COMBOBOX_TRIGGER)
  if (!box) ck('TimePicker E 前提:找得到觸發器', false)
  else {
    await page.mouse.click(box.x, box.y); await page.waitForSelector('[role="listbox"] [role="option"]', { timeout: 5000 }).catch(() => {}); await untilSettled(page)
    // 第一欄裡一個看得見、未選中、與選中格不相鄰的 option
    const pick = await page.evaluate(() => {
      const lb = document.querySelector('[role="listbox"]'); if (!lb) return null
      const vp = lb.closest('[data-radix-scroll-area-viewport]') || lb; const vr = vp.getBoundingClientRect()
      const opts = [...lb.querySelectorAll('[role="option"]')]
      const selIdx = opts.findIndex((o) => o.getAttribute('aria-selected') === 'true')
      const i = opts.findIndex((o, k) => Math.abs(k - selIdx) >= 2 && !o.disabled && (() => { const r = o.getBoundingClientRect(); return r.top >= vr.top && r.bottom <= vr.bottom })())
      if (i < 0) return null
      opts[i].setAttribute('data-vc-probe', ''); const r = opts[i].getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, idleBg: getComputedStyle(opts[i]).backgroundColor, text: opts[i].textContent }
    })
    if (!pick) ck('TimePicker E 前提:找得到可 hover 的未選中格', false)
    else {
      await page.mouse.move(pick.x, pick.y); await untilSettled(page)
      const h = await probeState()
      ck('TimePicker E 滑鼠 hover 未選中格:有底色、無框', h && h.bg !== pick.idleBg && !h.ring, `bg=${h?.bg} idle=${pick.idleBg}`)
      // ↓ 之後選中格會 scrollIntoView(center),整欄捲動、滑鼠底下換成另一格 —— 所以量「此刻滑鼠底下那一格」而不是原本那一格,
      // 並把滑鼠挪 1px 讓 :hover 重算(捲動後瀏覽器是否補發 mousemove 不能靠賭)。
      await page.keyboard.press('ArrowDown'); await untilSettled(page)
      await page.mouse.move(pick.x + 1, pick.y); await untilSettled(page)
      const selRing = await page.evaluate(() => { const lb = document.querySelector('[role="listbox"]'); const id = lb?.getAttribute('aria-activedescendant'); const e = id && document.getElementById(id); if (!e) return null; const c = getComputedStyle(e); return { ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0, isProbe: e.hasAttribute('data-vc-probe') } })
      const under = await page.evaluate(({ x, y }) => { const o = document.elementFromPoint(x, y)?.closest('[role="option"]'); if (!o) return null; const c = getComputedStyle(o); return { text: o.textContent, bg: c.backgroundColor, selected: o.getAttribute('aria-selected') === 'true', ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0 } }, { x: pick.x + 1, y: pick.y })
      ck('TimePicker E 前提:↓ 後選中格(aria-activedescendant)有框且不是滑鼠停留格', selRing?.ring === true && selRing?.isProbe === false, JSON.stringify(selRing))
      ck('TimePicker E 常駐清單:鍵盤動了之後,滑鼠底下那一格的 hover 底色**仍在**、框在選中格(兩個狀態並存)', !!under && !under.selected && under.bg !== pick.idleBg && !under.ring && selRing?.ring === true, `under=「${under?.text}」bg=${under?.bg} idle=${pick.idleBg} selected=${under?.selected} ring=${under?.ring}`, 'new')
    }
  }
}

// ── (I) 滑鼠移到停用項上:清掉反白(2026-12-19,BL-134)──────────────────────────
// 規則(command.spec.md「邊界案例」Disabled item):會搶反白的浮層選單裡,指標從可選列移到停用列(一般停用 / 有原因的停用都算)
// → 沒有任何一列反白、上一列的底色消失、讀屏不指向任何一列(aria-activedescendant 移除)、按 Enter 不選任何一項;
// 接著 ↓ 從第一項、↑ 從最後一項開始(停得到的項:可選 + 有原因的停用)。與 DropdownMenu(Radix Menu)一致 ——
// DropdownMenu 兩則是對照組(本來就對,證明量具看得到「清掉」),不標 'new';cmdk 那幾則標 'new'。
// Radix 有原因的停用項收得到滑過:反白(真焦點)移到停用項本身、不畫底色(dropdown-menu.spec.md「停用項的原因」「滑鼠移過帶來的聚焦算滑過」),
// 所以那一則只驗「看得見的反白清掉 + Enter 不選」,方向鍵從它往下 / 往上走(`onDisabledOk`);cmdk 的停用項滑過不移游標(command.spec.md 同段),一律從頭 / 尾開始。
// 修前(cmdk 原樣):反白留在上一列、Enter 選到它(實測 SelectMenu「選項狀態」:滑過「測試環境」→ 停用的「正式環境」→ Enter 選到「測試環境」)。
// `--selftest` 對照組:在 document 捕獲階段把「指標在 cmdk 停用列上」的 pointermove 擋下(Command 根收不到 = 修前行為),
// 標 'new' 的幾則必須全紅;等狀態用 waitForFunction(等那個狀態本身,逾時就照當下量),不靠固定睡眠判綠。
/** 修前:cmdk 的 Ctrl+n / p 只認小寫,大寫的當作沒按 */
const OLD_BEHAVIOUR_CAPS_LOCK_JS = `;window.addEventListener('keydown', (e) => { if (e.ctrlKey && /^[NP]$/.test(e.key)) e.stopImmediatePropagation() }, true)`
const OLD_BEHAVIOUR_DISABLED_POINTER_JS = `(() => {
  const onDisabled = (x, y) => [...document.querySelectorAll('[cmdk-item][aria-disabled="true"]')].some((el) => {
    const r = el.getBoundingClientRect(); return x >= r.left && x < r.right && y >= r.top && y < r.bottom })
  document.addEventListener('pointermove', (e) => { if (onDisabled(e.clientX, e.clientY)) e.stopPropagation() }, { capture: true })
})()`
const CMDK_NAV = '[cmdk-item]:not([aria-disabled="true"]), [cmdk-item][data-disabled-reason]'
// Radix:一般停用 = Radix disabled(data-disabled、方向鍵跳過);有原因的停用 = DS 掛的 aria-disabled + data-disabled + 原因的 aria-describedby
//(DropdownMenu/dropdown-menu-disabled-reason.tsx `useDisabledItem`;Radix 層 disabled=false,方向鍵停得到)
const RADIX_ITEM = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'
const RADIX_NAV = '[role="menuitem"]:not([data-disabled]), [role="menuitemcheckbox"]:not([data-disabled]), [role="menuitemradio"]:not([data-disabled]), [role^="menuitem"][data-disabled][aria-describedby]'
const DISABLED_TARGETS = [
  { name: 'SelectMenu 選項狀態(有原因的停用)', id: 'design-system-components-selectmenu-展示--option-states', trigger: COMBOBOX_TRIGGER, cmdk: true,
    items: '[cmdk-item]', nav: CMDK_NAV, disabled: '[cmdk-item][data-disabled-reason]', cursorAttr: '[data-selected="true"]', truly: CMDK.truly },
  { name: 'Command 滑到停用項(一般停用)', id: 'design-system-internal-command-展示--disabled-under-pointer', focusFirst: 'input[cmdk-input]', cmdk: true,
    items: '[cmdk-item]', nav: CMDK_NAV, disabled: '[cmdk-item][aria-disabled="true"]:not([data-disabled-reason])', cursorAttr: '[data-selected="true"]', truly: CMDK.truly },
  { name: 'Command 滑到停用項(有原因的停用)', id: 'design-system-internal-command-展示--disabled-under-pointer', focusFirst: 'input[cmdk-input]', cmdk: true,
    items: '[cmdk-item]', nav: CMDK_NAV, disabled: '[cmdk-item][data-disabled-reason]', cursorAttr: '[data-selected="true"]', truly: CMDK.truly },
  { name: 'DropdownMenu 單選(一般停用,對照組)', id: 'design-system-components-dropdownmenu-展示--radio-items', trigger: 'button[aria-haspopup="menu"]:not([disabled])',
    items: RADIX_ITEM, nav: RADIX_NAV, disabled: '[role^="menuitem"][data-disabled]:not([aria-describedby])', cursorAttr: '[data-highlighted]', truly: RADIX.truly },
  // 這則範例的 play 自己打開選單(dropdown-menu.stories.tsx SwitchItems):等選單項本身出現,不再點觸發器(再點一次會把它關掉)
  { name: 'DropdownMenu 開關項(有原因的停用,對照組)', id: 'design-system-components-dropdownmenu-展示--switch-items', trigger: 'button[aria-haspopup="menu"]:not([disabled])', openedByPlay: true, onDisabledOk: true,
    items: RADIX_ITEM, nav: RADIX_NAV, disabled: '[role^="menuitem"][data-disabled][aria-describedby]', cursorAttr: '[data-highlighted]', truly: ':scope[data-never]' },
]
/** 停用列與它旁邊(優先前一個)可選、未選中的列 A;回傳兩者中心點與 A 的閒置底色參考(另一列未碰過的可選列) */
const pickDisabledPair = (t) => page.evaluate(({ items, nav, disabled, truly }) => {
  const all = [...document.querySelectorAll(items)]
  const d = all.find((e) => e.matches(disabled)); if (!d) return { error: `找不到停用列 ${disabled}` }
  const di = all.indexOf(d)
  // 停用 = aria-disabled="true" 或 data-disabled 存在且不是 "false"(cmdk 每一項都掛 data-disabled="false";Radix 停用才掛 data-disabled="")
  const ok = (e) => e && e.matches(nav) && !e.matches('[aria-disabled="true"],[data-disabled]:not([data-disabled="false"])') && !(e.querySelector(truly) || e.matches(truly))
  const a = [...all.slice(0, di)].reverse().find(ok) || all.slice(di + 1).find(ok); if (!a) return { error: '停用列旁邊找不到可選、未選中的列' }
  const idleRef = all.find((e) => e !== a && e !== d && ok(e))
  const c = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
  a.setAttribute('data-vc-a', ''); d.setAttribute('data-vc-d', ''); if (idleRef) idleRef.setAttribute('data-vc-idle', '')
  return { a: c(a), d: c(d), aText: (a.textContent || '').trim().slice(0, 12), dText: (d.textContent || '').trim().slice(0, 12), hasIdle: !!idleRef }
}, t)
const disabledState = (t) => page.evaluate(({ items, nav, cursorAttr }) => {
  const all = [...document.querySelectorAll(items)]
  const cur = all.filter((e) => e.matches(cursorAttr))
  const navs = all.filter((e) => e.matches(nav))
  const bg = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e).backgroundColor : null }
  const ad = document.activeElement
  const list = document.querySelector('[cmdk-list]')
  return {
    cursorCount: cur.length, cursorText: cur.map((e) => (e.textContent || '').trim().slice(0, 12)).join('/'),
    cursorIsFirst: cur.length === 1 && cur[0] === navs[0], cursorIsLast: cur.length === 1 && cur[0] === navs[navs.length - 1],
    firstText: (navs[0]?.textContent || '').trim().slice(0, 12), lastText: (navs[navs.length - 1]?.textContent || '').trim().slice(0, 12),
    aCursor: !!document.querySelector('[data-vc-a]')?.matches(cursorAttr), dCursor: !!document.querySelector('[data-vc-d]')?.matches(cursorAttr), aBg: bg('[data-vc-a]'), idleBg: bg('[data-vc-idle]'), dBg: bg('[data-vc-d]'),
    // 讀屏指向:握焦點的輸入框 / 清單的 aria-activedescendant(cmdk);Radix 是真焦點 —— 焦點在選單本身、不在任何一項
    activeDesc: ad?.getAttribute('aria-activedescendant') || list?.getAttribute('aria-activedescendant') || null,
    focusOnItem: !!ad?.matches?.('[role^="menuitem"]'),
    // Enter 有沒有選到東西:觸發欄位的字、勾選狀態、範例的「最近執行」
    fingerprint: JSON.stringify([document.querySelector('#storybook-root [role="combobox"]')?.textContent ?? null,
      [...document.querySelectorAll('[aria-checked]')].map((e) => e.getAttribute('aria-checked')), document.querySelector('[data-vc-log]')?.textContent ?? null]),
    open: !!document.querySelector(items),
  }
}, t)
const waitDisabledState = (t, pred) => page.waitForFunction(({ items, cursorAttr, pred }) => {
  const cur = [...document.querySelectorAll(items)].filter((e) => e.matches(cursorAttr)).length
  return pred === 'none' ? cur === 0 : cur === 1
}, { ...t, pred }, { timeout: 1500 }).catch(() => {})
const releaseOnto = async (t, pair) => {
  await page.mouse.move(pair.a.x, pair.a.y); await waitDisabledState(t, 'one')
  const before = await disabledState(t)
  await page.mouse.move(pair.d.x, pair.d.y)
  // 等「上一列不再反白」本身(逾時就照當下量 —— 修前 / 對照組會逾時,斷言照實紅)
  await page.waitForFunction(({ cursorAttr }) => !document.querySelector('[data-vc-a]')?.matches(cursorAttr), t, { timeout: 1500 }).catch(() => {})
  return before
}
inDisabledSection = true
for (const t of DISABLED_TARGETS) {
  const n = `${t.name} I`
  const tag = t.cmdk ? 'new' : ''
  await openCase(page, t.id, t.trigger || t.focusFirst)
  if (SELFTEST && t.cmdk) await page.addScriptTag({ content: OLD_BEHAVIOUR_DISABLED_POINTER_JS + OLD_BEHAVIOUR_CAPS_LOCK_JS })
  if (t.openedByPlay) {
    const opened = await page.waitForSelector(t.disabled, { timeout: 8000 }).then(() => true).catch(() => false)
    if (!opened) { ck(`${n} 前提:範例的 play 打開了選單(看得到 ${t.disabled})`, false); continue }
    await untilSettled(page)
  } else if (t.trigger) {
    const box = await centerOf(page, t.trigger)
    if (!box) { ck(`${n} 前提:找得到觸發器`, false, t.trigger); continue }
    await page.mouse.click(box.x, box.y); await page.waitForSelector(t.items, { timeout: 5000 }).catch(() => {}); await untilSettled(page)
  }
  if (t.focusFirst) {
    const box = await centerOf(page, t.focusFirst)
    if (!box) { ck(`${n} 前提:找得到搜尋列`, false, t.focusFirst); continue }
    await page.mouse.click(box.x, box.y); await untilSettled(page)
  }
  const pair = await pickDisabledPair(t)
  if (pair.error) { ck(`${n} 前提:${pair.error}`, false); continue }
  if (!pair.hasIdle) { ck(`${n} 前提:找得到閒置參考列`, false); continue }
  // 1. 滑過 A 再移到停用列
  const before = await releaseOnto(t, pair)
  if (!before.aCursor) { ck(`${n}1 前提:滑鼠移到「${pair.aText}」後反白跟到它`, false, `cursor=${before.cursorText}`); continue }
  let s = await disabledState(t)
  ck(`${n}1 滑過「${pair.aText}」再移到停用的「${pair.dText}」:上一列**不再反白**`, !s.aCursor, `反白=${s.cursorText || '無'}`, tag)
  ck(`${n}1 上一列「${pair.aText}」的底色**消失**(= 閒置列)`, s.aBg === s.idleBg, `A=${s.aBg} vs 閒置=${s.idleBg}`, tag)
  ck(t.onDisabledOk ? `${n}1 反白只可能在停用列本身(Radix 收得到滑過)` : `${n}1 **沒有任何一列反白**(停用列滑過不移游標)`,
    t.onDisabledOk ? s.cursorCount === 0 || (s.cursorCount === 1 && s.dCursor) : s.cursorCount === 0, `反白=${s.cursorText || '無'}`, tag)
  if (!t.onDisabledOk) ck(`${n}1 讀屏不指向任何一列(aria-activedescendant 移除 / 焦點不在任何一項)`, !s.activeDesc && !s.focusOnItem, `activedescendant=${s.activeDesc} focusOnItem=${s.focusOnItem}`, tag)
  ck(`${n}1 停用列本身不畫底色(= 閒置列)`, s.dBg === s.idleBg, `停用列=${s.dBg} vs 閒置=${s.idleBg}`)
  // 1b. 清掉之後指標移回可選的 A → 反白跟到它(observer 不補的狀態不擋指標;修前 / 對照組本來就在 A,不標 'new');再移回停用列,回到清掉的狀態
  await page.mouse.move(pair.a.x, pair.a.y); await waitDisabledState(t, 'one'); s = await disabledState(t)
  ck(`${n}1b 清掉之後指標移回可選的「${pair.aText}」→ 反白跟到它`, s.aCursor && s.cursorCount === 1, `反白=${s.cursorText || '無'}`)
  await page.mouse.move(pair.d.x, pair.d.y)
  await page.waitForFunction(({ cursorAttr }) => !document.querySelector('[data-vc-a]')?.matches(cursorAttr), t, { timeout: 1500 }).catch(() => {})
  if (!t.onDisabledOk) {
    // 2. ↓ → 第一個停得到的項
    await page.keyboard.press('ArrowDown'); await waitDisabledState(t, 'one'); s = await disabledState(t)
    ck(`${n}2 接著 ↓ → 反白在第一項「${s.firstText}」`, s.cursorIsFirst, `反白=${s.cursorText || '無'}`, tag)
    // 3. 再滑過 A → 停用列,↑ → 最後一個停得到的項
    await releaseOnto(t, pair)
    await page.keyboard.press('ArrowUp'); await waitDisabledState(t, 'one'); s = await disabledState(t)
    ck(`${n}3 再移到停用列後 ↑ → 反白在最後一項「${s.lastText}」`, s.cursorIsLast, `反白=${s.cursorText || '無'}`, tag)
    // 2b / 3b. Home / End(cmdk 自己的鍵;只在鍵會送到 cmdk 的宿主量 —— Command 自己的搜尋框。SelectMenu 的觸發欄位只轉 ↑ ↓ Enter
    // (SelectMenu/select-menu-keyboard.ts forwardKeyToListbox),Home / End 留給欄位裡的插入點)。修前反白還在 A,Home / End 照樣到頭尾 → 不標 'new'
    if (t.focusFirst) {
      await releaseOnto(t, pair)
      await page.keyboard.press('Home'); await waitDisabledState(t, 'one'); s = await disabledState(t)
      ck(`${n}2b 再移到停用列後 Home → 反白在第一項「${s.firstText}」`, s.cursorIsFirst, `反白=${s.cursorText || '無'}`)
      // 大寫鎖定:送來的 key 是大寫,Ctrl+N 照樣往下一項、Ctrl+P 回上一項
      await page.keyboard.press('Control+N'); await untilSettled(page); const next = await disabledState(t)
      await page.keyboard.press('Control+P'); await untilSettled(page); s = await disabledState(t)
      ck(`${n}2c 大寫鎖定時 Ctrl+N → 下一項、Ctrl+P → 回到「${s.firstText}」`, next.cursorCount === 1 && !next.cursorIsFirst && s.cursorIsFirst, `Ctrl+N 後反白=${next.cursorText || '無'}、Ctrl+P 後=${s.cursorText || '無'}`, tag)
      await releaseOnto(t, pair)
      await page.keyboard.press('End'); await waitDisabledState(t, 'one'); s = await disabledState(t)
      ck(`${n}3b 再移到停用列後 End → 反白在最後一項「${s.lastText}」`, s.cursorIsLast, `反白=${s.cursorText || '無'}`)
    }
  }
  // 4. 再滑過 A → 停用列,Enter → 不選任何一項(放最後:修前會選到 A、浮層收起)
  await releaseOnto(t, pair)
  const fp = (await disabledState(t)).fingerprint
  await page.keyboard.press('Enter'); await untilSettled(page); s = await disabledState(t)
  ck(`${n}4 反白清掉後按 Enter:**不選任何一項**(觸發欄位的字 / 勾選 / 最近執行都不變)`, s.fingerprint === fp, `前=${fp} 後=${s.fingerprint}`, tag)
  await page.keyboard.press('Escape').catch(() => {})
}

await browser.close(); await sv.stop()
console.log(out.join('\n'))
if (SELFTEST) {
  // 對照組要求:每一條「鍵盤模態游標長相 / 反白唯一主人 / 常駐清單框不被 hover 抹掉」斷言都變紅,
  // 而且至少要有 80 條真的跑到(前提失敗會讓斷言沒跑,不算;2026-09-09 下午前提全過時實跑 = 12 + 66 + 1 + 4 + 4 = 87)
  const ok = controlledTotal >= 80 && controlled === controlledTotal
  // (I):每則 cmdk 目標 7 條標 'new'(1 ×4、2、3、4),Command 自己的搜尋框再一條(2c),全部要跑到、全部要紅
  const needI = DISABLED_TARGETS.filter((t) => t.cmdk).length * 7 + DISABLED_TARGETS.filter((t) => t.cmdk && t.focusFirst).length
  const okI = controlledITotal >= needI && controlledI === controlledITotal
  console.log(ok
    ? `\n✓ selftest:把游標列釘回舊行為時,${controlled}/${controlledTotal} 條游標長相斷言確實變紅`
    : `\n✗ selftest:游標列都釘回舊行為了,卻只有 ${controlled}/${controlledTotal} 條變紅(需 ≥80 條且全紅)—— 這支閘量的不是它宣稱的東西`)
  console.log(okI
    ? `✓ selftest (I):停用列不擋指標的舊行為下,${controlledI}/${controlledITotal} 條確實變紅(需 ≥${needI})`
    : `✗ selftest (I):舊行為下只有 ${controlledI}/${controlledITotal} 條變紅(需 ≥${needI} 條跑到且全紅)—— (I) 沒量到它宣稱的東西`)
  process.exit(ok && okI ? 0 : 1)
}
console.log(fail ? `\n✗ ${fail} 項未通過` : '\n✓ 全部通過')
process.exit(fail ? 1 : 0)
