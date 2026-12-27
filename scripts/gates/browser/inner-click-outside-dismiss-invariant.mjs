#!/usr/bin/env node
/**
 * @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#結構:四個獨立 slot 「列的 click 略過落在它上面的點擊(`lib/pointer-press.ts` `pressLandedOnInner`);**不用 `stopPropagation`**(2026-12-04 BL-214:擋了冒泡,頁面上別的非 modal 浮層「點外面關閉」會失效)」
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#A11y 預設 「**延後判的那一下不准弄丟(2026-12-05 BL-261)**:同一下點擊在 click 冒泡到 document 之前就掛上蓋全頁的層」
 * @implements packages/design-system/src/components/SortableList/sortable-list.spec.md#行為 「點後綴裡的按鈕、連結、開關、輸入框只做那個控件的事,⋯ 選單裡的選項也一樣 —— 由列略過落在它們上面的點擊(`../../lib/pointer-press.ts`,同 `FileItem`),產品的按鈕不必、也不要自己擋冒泡(item-anatomy.spec.md「suffix 可以塞什麼」Inline Action 列)。」
 * @implements packages/design-system/src/components/TreeView/tree-view.spec.md#鍵盤導覽 「焦點在**列上的滑桿或可打分的評分**上:`↑` `↓`、`Home` / `End` 調值、不換列」
 *   Inline Action 那一列「不用 stopPropagation、宿主略過」一字未改,本閘判定不用改
 *   不再自己寫死「放列尾」(那一節的判斷表多了第 1 題);Inline Action 那一列一字未改,本閘判定不用改
 * @implements packages/design-system/src/components/Field/field-interaction.spec.md#點欄位開關浮層、清除 ×、打開時焦點去哪(2026-12-09;本段是唯一住所) 「欄位自己跳出的提示(放不下的全文、按鈕的名稱),按下不開不關、不搶焦點。」
 * @implements packages/design-system/src/components/Input/input.spec.md#點外框 = 點輸入處(2026-09-26,待辦總帳 N53③) 「欄位自己跳出的提示(放不下的全文、動作鈕的名稱)、`endSlot` 裡的選單與彈出框不算外框:點它們,焦點不搬進來;正在這一欄打字的照舊留著。」
 * @implements packages/design-system/src/components/Breadcrumb/breadcrumb.spec.md#Single-line + Overflow / 長路徑處理(2026-05-10 升級) 「點提示不算點連結(`href` 與 `asChild` 同一條):不換頁、不觸發它的 `onClick`」
 * @gate-contract
 *   保證: 頁面上有一個非 modal 浮層開著(例:行事曆工具列的「來源」)時,點元件裡「另有自己動作的零件」—— 欄位裡的 Tag / 頭像 ×、一鍵清空 ×、
 *        Combobox 欄位內的搜尋框(有字時)、LinkInput 的鉛筆、FileItem 的滑過動作鈕與 `actions`、FileUpload 的移除 ×、TreeView 的展開箭頭與列、列尾動作格、
 *        DataTable 的勾選框 / 單選鈕 / 選取格空白處 / 表頭全選框 / 巢狀列展開箭頭、AgentPanel 歷史列的改名 / 刪除、SortableList 可點的列的列尾後綴 —— 那個浮層照「點外面關閉」關掉;
 *        同時零件與宿主的分工不變:零件自己的動作剛好做一次,宿主不跟著再做一次(欄位不開關選單、整列不開檔、樹不選列、勾選不切兩次、
 *        格子不進編輯 / 不放格游標、歷史列不選那一段對話)。
 *        每一列直接量 Radix 判「外面的點擊有沒有被攔下」的那幾個事件 —— pointerup / mousedown / mouseup / click 都冒泡到 document
 *        (`@radix-ui/react-dismissable-layer` 1.2.1 `usePointerDownOutside`:其中任一個在 document 冒泡階段沒收到 = 被攔下、不關;
 *        `@radix-ui/react-popover` 1.3.1 起 PopoverContent 開 `deferPointerDownOutside`)。浮層實際有沒有關另外直接量。
 *        規則:`patterns/element-anatomy/item-anatomy.spec.md`「suffix 可以塞什麼」Inline Action 列(不用 stopPropagation,宿主略過)、
 *        `lib/pointer-press.ts` `pressLandedOnInner`(判準)、`patterns/overlay-surface/overlay-surface.spec.md`「Esc / 點外面關閉」。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造回一個根因突變(MUTANTS):零件擋冒泡(2026-12-04 前的寫法)、
 *        宿主不略過落在零件上的點擊;每個突變必須**剛好**紅它負責的那幾列;契約列每一條都要被某個突變宣告會紅(靜態,分片也算得出)。
 *   綠: 現行原始碼每列都量到且符合;對照列(點整列開檔、點歷史列選對話、點資料格進編輯 —— 修前就對)在現行原始碼與每個突變上都綠。
 *        harness 載不起來 / 目標找不到或被蓋住 / 浮層一開始就沒開 / 前置動作沒做到 = 儀器失效(INSTRUMENT-FAIL,exit 1)。
 *   版本: 每一趟印出這棵樹解析到的 @radix-ui/react-popover / react-dismissable-layer 版本。DS 鎖檔(1.1.15 / 1.1.11)上「浮層有沒有關」擋冒泡也會關
 *        (按下就關),所以契約以「事件到得了 document」為準、兩版都會紅;CI 另在範圍內最新依賴上跑一次判定(`scripts/gates/static/ds-range-latest-root.mjs`)。
 *   註: 2026-12-04 新增(BL-214 同族,M10「同族全修」:2026-12-03 修了月曆,規格核對必修 5 在範圍內最新 Radix 上實測 Tag × / TreeView 列同病)。
 *        逐個呼叫點的判定(哪些改、哪些照留與理由)在 `lib/pointer-press.ts` `pressLandedOnInner` 註解與本批交接報告。
 *        2026-12-24 加「從欄位長出來、畫在 body 的東西」九列:事件照元件樹冒到欄位,唯讀文字欄的全文提示點下去焦點會跳進那一欄,`endSlot` 裡的選單點了選項沒有作用。
 *        不需要 storybook(DS 原始碼打包進空白頁,`scripts/lib/ds-source-harness.mjs`)。
 *
 * ── 判定表(列名 = <家族>-<點哪裡>;每列都另驗「來源」關、四個事件到 document)──
 *   F-tag-x / F-people-x           Combobox Tag × / PeoplePicker 頭像 × → 移除那一個(onChange 1 次)、欄位選單不開
 *   F-combobox-clear / F-select-clear / F-date-clear / F-range-clear / F-time-clear   一鍵清空 × → 清空(onChange 1 次)、欄位浮層不開
 *   F-combobox-input               選單開著、框裡有字時點欄位內的搜尋框 → 選單仍開著(2026-12-09 起點搜尋框 = 點欄位:能打字的多選有字不關、沒字切換)
 *   F-tip-readonly                 唯讀文字欄滑過出現的全文 → 焦點不跳進那一欄
 *   F-tip-typing                   LinkInput 打到一半,點 × 的提示 → 焦點留在打字處、不變紅框、不提交
 *   F-tip-date / F-tip-range / F-tip-time / F-tip-select   點 × 的提示 → 欄位浮層不開、不清空
 *   F-tip-label                    欄位標籤裡放不下的字:點它的提示 → 焦點不搬進欄位、選單不開
 *   F-tip-search-one / F-tip-search-many   可搜尋的 Select / Combobox 打字到一半:點 × 的提示 → 焦點留在搜尋框,接著打的字進得去、不清空
 *   F-tip-prompt                   助理輸入盒打字到一半:點 + 的提示 → 焦點留在輸入盒
 *   D-tip-sort / N-tip-item        可排序的表頭、側欄項目,字放不下:點它的全文提示 → 不排序 / 不執行那一項
 *   B-tip-element / B-tip-button / B-tip-link   麵包屑放不下的名稱(產品自己的元素,像 React Router 的 Link / 按鈕;一般連結):點它的全文提示 → 不換頁、不動作
 *   F-slot-menu / F-slot-popover   Input `endSlot` 裡的選單、彈出框:滑鼠點選項 → 做 1 次、焦點回到那顆鈕;點裡面的按鈕 → 做 1 次、不收起
 *   L-link-edit                    LinkInput 檢視態的鉛筆 → 進編輯 1 次
 *   I-file-hover / I-file-action   FileItem 滑過動作(下載)/ `actions` 裡的鈕 → 該動作 1 次、整列 onClick 0 次
 *   I-file-text / I-file-gap   `actions` 裡只給人看的字、兩顆鈕中間的空隙 → 開檔 1 次(BL-1048)
 *   I-file-disabled / I-file-loading / I-file-field-off / I-file-field-read   同一處停用的評分、載入中的評分、停用與唯讀欄位的外框 → 不開檔(BL-1048)
 *   U-remove                       FileUpload 清單的移除 × → onRemove 1 次
 *   T-chevron / T-row              TreeView 展開箭頭 → 展開(callback 1 次)、不選列;點列 → 選那一列 1 次(--react19-strict 那一趟抓得到「callback 寫在 updater 裡、叫兩次」)
 *   T-end-count / T-end-gap / T-end-expand   TreeView 列尾動作格裡只給人看的東西:點筆數、點兩顆鈕中間的空隙(多選)、點了要展開的樹點筆數 → 選那一列 1 次、不展開
 *   T-end-button / T-end-field     同一格裡的鈕、輸入框外框 → 只做它自己的事、不選那一列(2026-12-24:只看「點在動作格裡」的寫法,筆數與空隙點了沒反應)
 *   T-end-star / T-end-track / T-end-drag   列尾放可打分的評分、滑桿:點星星、點軌道、拖把手拖到滑桿外面放開 → 值變、不選那一列(BL-1048)
 *   T-key-slider / T-key-star      列尾的滑桿、評分拿到焦點時按 ↑ / ↓ → 調值、焦點不換列(BL-1236)
 *   T-key-input / U-key-input / M-key-input   樹、檔案清單、指令清單列尾的「輸入框 + ⋯」:插入點在字尾按 → 走到 ⋯
 *   T-key-input-mid / T-key-input-hold / T-key-input-rtl / T-key-input-ime   在字中間、按住不放、由右到左的輸入框、輸入法組字中 → 照舊歸輸入框
 *   M-key-home / M-key-enter       指令清單列裡的輸入框:Home 移到字首、Enter 不選那一列
 *   M-key-shortcut                 指令清單列裡的輸入框:⌘K 這類快捷鍵,包在外面的產品照樣收得到
 *   N-end-star / N-end-track / N-end-field / N-end-off   側欄列尾放評分、滑桿、輸入框、停用的滑桿:點星星、點軌道、點欄位外框 → 只做控件的事;點停用的 → 不點那一項(BL-1236)
 *   N-end-text                     [對照] 側欄列尾只給人看的筆數 → 點到那一項 1 次
 *   T-null                         TreeView 的 expandedIds / selectedIds 傳 null = 沒傳:樹畫得出來、點展開箭頭照樣展開(2026-12-24)
 *   D-check / D-cell / D-header / D-radio   DataTable 勾選框 / 選取格空白處 / 表頭全選框 / 單選鈕 → 選取剛好變一次
 *   D-expander-edit / D-expander-sheet      巢狀列展開箭頭 → 展開;點格即編輯的表不進編輯、試算表不放格游標
 *   A-rename / A-delete            AgentPanel 歷史列的改名 / 刪除 → 開對應對話框、不選那一段對話
 *   S-sortable-end / S-sortable-hover   SortableList 可點的列:點列尾的鈕(一直在的 / 滑過才出現的)→ 該動作 1 次、不選那一列
 *   S-sortable-star / S-sortable-track   同一種列的列尾放評分、滑桿 → 值變、不選那一列(BL-1048)
 *   C-sortable-row                 [對照] 點 SortableList 的列名 → 選那一列 1 次
 *   C-file-row / C-agent-row / C-dt-edit-cell   [對照] 點整列開檔 1 次 / 點歷史列選對話 1 次 / 點一般資料格進編輯(修前就對;證明量具看得到「關」與宿主動作)
 *
 * 用法:
 *   node scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs                判定(現行原始碼)
 *   node scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs --selftest     對照組(全部單一根因突變;基準 = 一趟完整判定)
 *   node scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs --selftest --shard=<k>/<n>   CI matrix 用:第 i 個突變在 i mod n = k 那一片;基準與宣告覆蓋只在第 0 片
 *   node scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs --selftest --version-dependent --root=<dir>   基準 + 只跑 versionDependent 的突變(該紅哪幾列由這棵樹
 *        的 Radix 行為決定;CI verify-browser-range-latest 在範圍內最新依賴的樹上跑,同 overlay-nested-dismiss-invariant.mjs)。
 *        2026-12-05(BL-261):突變 popover-dropped-press-unguarded 拿掉 PopoverContent 補回「新版 Radix 弄丟的點外關閉」那一段 ——
 *        鎖檔的 popover 1.1.15 在按下那一刻就判完、沒有這個洞,一列都不紅;延到 click 才判的 1.3.x 上紅 A-rename / A-delete。
 *        2026-12-07:洞還要 React 19 才出現 —— 同一份原始碼、popover 1.3.2 / dismissable-layer 1.2.2,React 19.3.1 的樹紅 [A-delete, A-rename],
 *        只把 react / react-dom 換成 18.3.1(本 repo 鎖檔的版本)的同一棵樹一列都不紅(兩棵樹其餘套件版本逐一相同),所以該紅哪幾列看「延到 click 才判」且 React ≥ 19。
 *        2026-12-13(0.1.0-beta.163,PR 195 第一輪 CI):只剩 A-delete 紅。洞要「點擊那一輪的提交裡有同步重繪」才出現 —— 舊的 ScrollArea
 *        在 layout effect 裡同步量 scrollHeight 再 setState(改名對話框裡有它),逼 React 在 click 冒泡前同步重繪、順手跑掉 dismissable-layer
 *        那個 effect;d57f7713(BL-481)把首次量測交給 ResizeObserver 的首次回呼後,改名那一下 Radix 自己判得到,沒有洞可補。
 *        二分實證(本機範圍內最新樹:react 19.3.1、popover 1.3.4、dismissable-layer 1.2.4):現行原始碼三趟都只紅 [A-delete];
 *        只把 components/ScrollArea/scroll-area.tsx 換回 90891756 那一份 → 紅 [A-delete, A-rename](selftest 綠);
 *        換回 use-truncated.ts 或動畫相關四支 → 仍只紅 [A-delete]。補丁照留:A-rename 的基準列照驗「來源」關,哪天同步重繪回來,
 *        這個突變會多紅 A-rename、「應剛好是」對不上 → 量具不可信,逼人回來看。
 *   node scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs --root=<dir>   改量另一棵原始碼(修改前的基準樹 / 範圍內最新依賴的樹)
 */
import { DEFAULT_BROWSER_LANES, lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, WAIT_CAP_MS, bundleDsHarness, compileDsCss, dsSourceDir, mountHarness, radixOverlayVersions, mutantFor, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'

const SELFTEST = process.argv.includes('--selftest')
/** `--shard=<k>/<n>`:突變平均分到各片(第 i 個突變在 i mod n 那一片);基準只在第 0 片 */
const SHARD = (() => {
  const raw = process.argv.find((a) => a.startsWith('--shard='))?.slice('--shard='.length)
  if (raw == null) return null
  const m = /^(\d+)\/(\d+)$/.exec(raw)
  if (!m || +m[1] >= +m[2]) { console.error(`✗ --shard=${raw} 格式錯(要 k/n、0 ≤ k < n)`); process.exit(1) }
  return { k: +m[1], n: +m[2] }
})()
/** `--version-dependent`(selftest):基準 + 只跑 versionDependent 的突變(該紅哪幾列由這棵樹量到的 Radix 行為決定)。宣告覆蓋照驗;動態覆蓋由完整 selftest 驗 */
const VERSION_DEPENDENT = process.argv.includes('--version-dependent')
if (VERSION_DEPENDENT && (!SELFTEST || SHARD)) { console.error('✗ --version-dependent 要搭 --selftest、不與 --shard 併用'); process.exit(1) }
const SOURCE_ROOT = resolveSourceRoot()
/** 這棵樹的 Radix 浮層版本與 Popover 是否延到 click 才判點外(決定 popover-dropped-press-unguarded 該紅哪幾列;解析不到 = 儀器失效,見主流程) */
const versions = radixOverlayVersions(SOURCE_ROOT)
/** PopoverContent 補的那一下(useDroppedOutsidePress)在這棵樹上有沒有洞可補:Radix 延到 click 才判點外,而且 React ≥ 19(見檔頭 2026-12-07) */
const DROPPED_PRESS_HOLE = versions.deferOutside === true && Number(String(versions.react ?? '').split('.')[0]) >= 19
const VIEWPORT = { width: 1280, height: 900 }

// ── 列的判定(s = 頁面快照 window.__snap())──
const calls = (s, k) => (s.log[k] ?? []).length
const last = (s, k) => (s.log[k] ?? []).at(-1)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const ids = (sel) => (sel?.mode === 'include' ? [...sel.ids].sort() : null)
const fieldQuiet = (s) => s.fieldOpen === 0 && s.poppers === 0

/** 滑過 `hover` 那一點之後跳出來的提示本身(提示延遲才開,runChecks 等到它畫出來才找) */
const TIP = { sel: '[data-radix-popper-content-wrapper]:has([role="tooltip"]) > *', tip: true }

/** 滑桿的軌道(把手停在 20,點靠右那一端 = 落點不在把手上) */
const SLIDER_TRACK = '[data-orientation]:has([role="slider"]) > [data-orientation]:has(> [data-orientation])'

/** 側欄的列鈕:列尾那一格不接指標時,落點會穿到它 —— 要量的就是這件事,所以照樣點下去 */
const NAV_ROW = '[data-sidebar="menu-button"]'

const ROWS = {
  'F-tag-x': { scene: 'fields', target: { sel: '[data-gate-field="tags"] [data-collection-remove]' },
    title: 'Combobox:點 Tag 的 × → 移除那一個、選單不開', ok: (s) => calls(s, 'tags') === 1 && same(last(s, 'tags'), ['b']) && fieldQuiet(s) },
  'F-people-x': { scene: 'fields', hover: { sel: '[data-gate-field="people"] .group\\/avatar' }, target: { sel: '[data-gate-field="people"] .group\\/avatar [data-collection-remove]' },
    title: 'PeoplePicker:點頭像的 × → 移除那一位、選單不開', ok: (s) => calls(s, 'people') === 1 && last(s, 'people')?.length === 1 && s.fieldOpen === 0 },
  'F-combobox-clear': { scene: 'fields', target: { sel: '[data-gate-field="tags-clear"] [data-field-clear] button' },
    title: 'Combobox:點一鍵清空 × → 清空、選單不開', ok: (s) => calls(s, 'tags2') === 1 && same(last(s, 'tags2'), []) && fieldQuiet(s) },
  'F-select-clear': { scene: 'fields', target: { sel: '[data-gate-field="owner"] [data-field-clear] button' },
    title: 'Select:點一鍵清空 × → 清空、選單不開', ok: (s) => calls(s, 'owner') === 1 && !last(s, 'owner') && fieldQuiet(s) },
  'F-date-clear': { scene: 'fields', target: { sel: '[data-gate-field="due"] [data-field-clear] button' },
    title: 'DatePicker:點一鍵清空 × → 清空、日曆不開', ok: (s) => calls(s, 'due') === 1 && !last(s, 'due') && fieldQuiet(s) },
  'F-range-clear': { scene: 'fields', target: { sel: '[data-gate-field="trip"] [data-field-clear] button' },
    title: 'DatePicker.Range:點一鍵清空 × → 清空、日曆不開', ok: (s) => calls(s, 'trip') === 1 && !(last(s, 'trip') ?? []).some(Boolean) && fieldQuiet(s) },
  'F-time-clear': { scene: 'fields', target: { sel: '[data-gate-field="at"] [data-field-clear] button' },
    title: 'TimePicker:點一鍵清空 × → 清空、面板不開', ok: (s) => calls(s, 'at') === 1 && !last(s, 'at') && fieldQuiet(s) },
  // 2026-12-09:欄位內搜尋框不再是「欄位自己的零件」—— 點它 = 點欄位,照 field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」一:
  // 能打字的多選框裡有字不關、沒字切換。前置因此先打一個字(open-search 打「a」),量「有字時點它 → 選單仍開著」
  'F-combobox-input': { scene: 'fields', pre: 'open-search', target: { sel: '[data-gate-field="tags-search"] input[aria-autocomplete="list"]' },
    title: 'Combobox 欄位內搜尋:選單開著、框裡有字時點搜尋框 → 選單仍開著(點欄位 = 能打字的多選有字不關)', ok: (s) => calls(s, 'search') === 0 && s.fieldOpen === 1 },
  // 2026-12-24:欄位自己跳出的提示(放不下的全文、動作鈕的名稱)畫在 body、事件照元件樹冒到欄位 —— 點提示不算點那個欄位
  'F-tip-readonly': { scene: 'tips', hover: { sel: '[data-gate-field="tip-readonly"] input' }, target: TIP,
    title: '唯讀文字欄:點滑過出現的全文 → 焦點不跳進那一欄', ok: (s) => s.focusIn === null },
  'F-tip-typing': { scene: 'tips', pre: 'type-link', hover: { sel: '[data-gate-field="tip-link"] [data-field-clear] button' }, target: TIP,
    title: 'LinkInput 打到一半:點 × 的提示 → 焦點留在打字處、不當成離開欄位(不變紅框)', ok: (s) => s.focusIn === 'tip-link' && s.fieldErrors === 0 && calls(s, 'url') === 0 },
  'F-tip-date': { scene: 'tips', hover: { sel: '[data-gate-field="tip-due"] [data-field-clear] button' }, target: TIP,
    title: 'DatePicker:點 × 的提示 → 日曆不開、不清空', ok: (s) => calls(s, 'tipDue') === 0 && fieldQuiet(s) },
  'F-tip-range': { scene: 'tips', hover: { sel: '[data-gate-field="tip-trip"] [data-field-clear] button' }, target: TIP,
    title: 'DatePicker.Range:點 × 的提示 → 日曆不開、不清空', ok: (s) => calls(s, 'tipTrip') === 0 && fieldQuiet(s) },
  'F-tip-time': { scene: 'tips', hover: { sel: '[data-gate-field="tip-at"] [data-field-clear] button' }, target: TIP,
    title: 'TimePicker:點 × 的提示 → 面板不開、不清空', ok: (s) => calls(s, 'tipAt') === 0 && fieldQuiet(s) },
  'F-tip-select': { scene: 'tips', hover: { sel: '[data-gate-field="tip-owner"] [data-field-clear] button' }, target: TIP,
    title: 'Select:點 × 的提示 → 選單不開、不清空', ok: (s) => calls(s, 'tipOwner') === 0 && fieldQuiet(s) },
  'F-tip-label': { scene: 'tips', hover: { sel: '[data-gate-field="tip-label"] label [data-gate-long]' }, target: TIP,
    title: '欄位標籤裡放不下的字:點它的全文提示 → 焦點不搬進那個下拉、選單不開', ok: (s) => s.focusIn === null && calls(s, 'tipLabel') === 0 && fieldQuiet(s) },
  'F-tip-search-one': { scene: 'searches', pre: { type: '[data-gate-field="search-one"] [role="combobox"]' }, hover: { sel: '[data-gate-field="search-one"] [data-field-clear] button' }, target: TIP, then: 'b',
    title: '可搜尋的 Select 打字到一半:點 × 的提示 → 焦點留在搜尋框、接著打的字進得去、不清空', ok: (s) => s.focusIn === 'search-one' && s.typed === 'ab' && calls(s, 'searchOne') === 0 },
  'F-tip-search-many': { scene: 'searches', pre: { type: '[data-gate-field="search-many"] [role="combobox"]' }, hover: { sel: '[data-gate-field="search-many"] [data-field-clear] button' }, target: TIP, then: 'b',
    title: 'Combobox 在欄位裡打字到一半:點 × 的提示 → 焦點留在搜尋框、接著打的字進得去、不清空', ok: (s) => s.focusIn === 'search-many' && s.typed === 'ab' && calls(s, 'searchMany') === 0 },
  'F-tip-prompt': { scene: 'searches', pre: { type: '[data-gate-field="prompt"] textarea' }, hover: { sel: '[data-gate-field="prompt"] button[aria-label]' }, target: TIP, then: 'b',
    title: '助理輸入盒打字到一半:點按鈕的提示 → 焦點留在輸入盒、接著打的字進得去', ok: (s) => s.focusIn === 'prompt' && s.typed === 'ab' },
  'D-tip-sort': { scene: 'dt-sort', hover: { sel: '[data-gate="dt-sort"] [role="columnheader"] [role="button"] span' }, target: TIP,
    title: '可排序的表頭標題放不下:點全文提示 → 不排序', ok: (s) => s.dtSort === 'none' },
  'N-tip-item': { scene: 'nav', hover: { sel: '[data-gate="nav"] [data-sidebar="menu-label"]' }, target: TIP,
    title: '側欄項目名稱放不下:點全文提示 → 不執行那一項、選中的不換', ok: (s) => calls(s, 'nav') === 0 && s.navActive === 'home' },
  'N-end-star': { scene: 'nav-end', target: { sel: '[data-gate="nav-end"] [aria-label="評分"] > *', index: 3, through: NAV_ROW },
    title: '側欄列尾:點評分的星星 → 打分 1 次、不點那一項', ok: (s) => calls(s, 'rate') === 1 && calls(s, 'nav') === 0 },
  'N-end-track': { scene: 'nav-end', noMouse: true, target: { sel: SLIDER_TRACK, pick: 'end', through: NAV_ROW },
    title: '側欄列尾:點滑桿的軌道 → 值變、不點那一項', ok: (s) => calls(s, 'slide') >= 1 && calls(s, 'nav') === 0 },
  'N-end-field': { scene: 'nav-end', target: { sel: '[data-gate="nav-end"] [data-field-mode="edit"]', pick: 'edge', avoid: 'input', through: NAV_ROW },
    title: '側欄列尾:點輸入框的外框 → 焦點進輸入框、不點那一項', ok: (s) => s.focused === '備註' && calls(s, 'nav') === 0 },
  'N-end-off': { scene: 'nav-end', noMouse: true, target: { sel: `[data-gate-off] ${SLIDER_TRACK}`, pick: 'end', through: NAV_ROW },
    title: '側欄列尾:點停用的滑桿 → 什麼都不做、不點那一項', ok: (s) => calls(s, 'slide') === 0 && calls(s, 'nav') === 0 },
  'N-end-text': { scene: 'nav-end', control: true, target: { sel: '[data-gate-count]', through: NAV_ROW },
    title: '側欄列尾:點只給人看的筆數 → 點到那一項 1 次', ok: (s) => calls(s, 'nav') === 1 },
  'B-tip-link': { scene: 'crumbs', hover: { sel: '[data-gate-crumb="link"]' }, target: TIP,
    title: '麵包屑一般連結:點全文提示 → 它的 onClick 不動作', ok: (s) => calls(s, 'crumb') === 0 },
  'B-tip-button': { scene: 'crumbs', hover: { sel: '[data-gate-crumb="button"]' }, target: TIP,
    title: '麵包屑用產品自己的按鈕:點全文提示 → 它的 onClick 不動作', ok: (s) => calls(s, 'crumb') === 0 },
  'B-tip-element': { scene: 'crumbs', hover: { sel: '[data-gate-crumb="element"]' }, target: TIP,
    title: '麵包屑用產品自己的連結元素:點全文提示 → 不換頁', ok: (s) => calls(s, 'crumb') === 0 },
  'F-slot-menu': { scene: 'tips', pre: 'open-slot', opener: '選比例', target: { sel: '[role="menu"] [role="menuitem"]' },
    title: 'Input `endSlot` 裡的選單:滑鼠點選項 → 做 1 次、焦點回到那顆鈕', ok: (s) => calls(s, 'slotMenu') === 1 && s.active === '選比例' },
  'F-slot-popover': { scene: 'tips', pre: 'open-slot', opener: '篩選說明', target: { sel: '[data-gate-slot-popover] button' },
    title: 'Input `endSlot` 裡的彈出框:點裡面的按鈕 → 做 1 次、彈出框不收起', ok: (s) => calls(s, 'slotPopover') === 1 && s.slotPopover },
  'L-link-edit': { scene: 'link', target: { sel: '[data-gate="link"] [data-link-edit]' },
    title: 'LinkInput:點檢視態的鉛筆 → 進編輯 1 次', ok: (s) => calls(s, 'linkEdit') === 1 },
  'I-file-hover': { scene: 'file', hover: { text: 'Q3-財報.pdf', within: '[data-gate="file"]' }, target: { sel: '[data-gate="file"] button[aria-label^="下載"]' },
    title: 'FileItem:點滑過出現的下載鈕 → 下載 1 次、不開檔', ok: (s) => calls(s, 'download') === 1 && calls(s, 'open') === 0 },
  'I-file-action': { scene: 'file', target: { sel: '[data-gate="file"] [data-file-item-actions] button' },
    title: 'FileItem:點 actions 裡的刪除鈕 → 刪除 1 次、不開檔', ok: (s) => calls(s, 'del') === 1 && calls(s, 'open') === 0 },
  'I-file-text': { scene: 'file-end', target: { text: '待簽核', within: '[data-gate="file"]' },
    title: 'FileItem:點 actions 裡只給人看的字 → 開檔 1 次', ok: (s) => calls(s, 'open') === 1 && calls(s, 'del') === 0 },
  'I-file-gap': { scene: 'file-end', target: { sel: '[data-gate="file"] [data-file-item-actions]', pick: 'gap', avoid: 'button' },
    title: 'FileItem:點 actions 裡兩顆鈕中間的空隙 → 開檔 1 次', ok: (s) => calls(s, 'open') === 1 && calls(s, 'del') === 0 },
  'I-file-disabled': { scene: 'file-end', target: { sel: '[data-gate="file"] [role="img"][aria-disabled="true"]' },
    title: 'FileItem:點 actions 裡停用的評分 → 不開檔', ok: (s) => calls(s, 'open') === 0 },
  'I-file-loading': { scene: 'file-end', target: { sel: '[data-gate="file"] [role="img"][aria-busy="true"]' },
    title: 'FileItem:點 actions 裡載入中的評分 → 不開檔', ok: (s) => calls(s, 'open') === 0 },
  'I-file-field-off': { scene: 'file-end', target: { sel: '[data-gate="file"] [data-field-mode="disabled"]', pick: 'edge', avoid: 'input' },
    title: 'FileItem:點 actions 裡停用欄位的外框 → 不開檔', ok: (s) => calls(s, 'open') === 0 },
  'I-file-field-read': { scene: 'file-end', target: { sel: '[data-gate="file"] [data-field-mode="readonly"]', pick: 'edge', avoid: 'input' },
    title: 'FileItem:點 actions 裡唯讀欄位的外框 → 不開檔', ok: (s) => calls(s, 'open') === 0 },
  'C-file-row': { scene: 'file', control: true, target: { text: 'Q3-財報.pdf', within: '[data-gate="file"]' },
    title: 'FileItem:點整列(檔名)→ 開檔 1 次', ok: (s) => calls(s, 'open') === 1 && calls(s, 'download') === 0 && calls(s, 'del') === 0 },
  'S-sortable-end': { scene: 'sortable', target: { sel: '[data-gate="sortable"] button[aria-label="封存 看板"]' },
    title: 'SortableList:點列尾的鈕 → 封存 1 次、不選那一列', ok: (s) => calls(s, 'archive') === 1 && calls(s, 'pick') === 0 },
  'S-sortable-hover': { scene: 'sortable', hover: { text: '時間軸', within: '[data-gate="sortable"]' }, target: { sel: '[data-gate="sortable"] button[aria-label="封存 時間軸"]' },
    title: 'SortableList:點滑過才出現的列尾鈕 → 封存 1 次、不選那一列', ok: (s) => calls(s, 'archive') === 1 && calls(s, 'pick') === 0 },
  'S-sortable-star': { scene: 'sortable-score', target: { sel: '[data-gate="sortable"] [aria-label="評分"] > *', index: 3 },
    title: 'SortableList:點列尾評分的星星 → 打分 1 次、不選那一列', ok: (s) => calls(s, 'rate') === 1 && calls(s, 'pick') === 0 },
  'S-sortable-track': { scene: 'sortable-score', noMouse: true, target: { sel: SLIDER_TRACK, pick: 'end' },
    title: 'SortableList:點列尾滑桿的軌道 → 值變、不選那一列', ok: (s) => calls(s, 'slide') >= 1 && calls(s, 'pick') === 0 },
  'C-sortable-row': { scene: 'sortable', control: true, target: { text: '看板', within: '[data-gate="sortable"]' },
    title: 'SortableList:點列名 → 選那一列 1 次', ok: (s) => calls(s, 'pick') === 1 && last(s, 'pick') === 'board' && calls(s, 'archive') === 0 },
  'U-remove': { scene: 'upload', target: { sel: '[data-gate="upload"] [data-collection-remove]' },
    title: 'FileUpload:點清單的移除 × → onRemove 1 次', ok: (s) => calls(s, 'remove') === 1 },
  'T-chevron': { scene: 'tree', target: { sel: '[data-gate="tree"] [data-tree-chevron]' },
    title: 'TreeView:點展開箭頭 → 展開(onExpandedChange 1 次)、不選列', ok: (s) => s.treeExpanded === 'true' && calls(s, 'treeExp') === 1 && calls(s, 'treeSel') === 0 },
  'T-row': { scene: 'tree', target: { text: '品牌素材', within: '[data-gate="tree"]' },
    title: 'TreeView:點列 → 選那一列 1 次', ok: (s) => calls(s, 'treeSel') === 1 && same(last(s, 'treeSel'), ['brand']) },
  'T-end-count': { scene: 'tree-end', target: { text: '12', within: '[data-gate="tree-end"]' },
    title: 'TreeView 列尾:點筆數 → 選那一列 1 次', ok: (s) => calls(s, 'treeSel') === 1 && same(last(s, 'treeSel'), ['design']) && calls(s, 'endAct') === 0 },
  'T-end-gap': { scene: 'tree-end-multi', target: { sel: '[data-gate="tree-end"] [data-tree-actions]', pick: 'gap', avoid: 'button' },
    title: 'TreeView 列尾(多選):點兩顆鈕中間的空隙 → 勾那一列 1 次', ok: (s) => calls(s, 'treeSel') === 1 && same(last(s, 'treeSel'), ['design']) && calls(s, 'endAct') === 0 },
  'T-end-expand': { scene: 'tree-end-expand', target: { text: '12', within: '[data-gate="tree-end"]' },
    title: 'TreeView 列尾(點了要展開):點筆數 → 選那一列 1 次、不展開(開合只屬於點列的文字)', ok: (s) => calls(s, 'treeSel') === 1 && same(last(s, 'treeSel'), ['design']) && calls(s, 'treeExp') === 0 },
  'T-end-button': { scene: 'tree-end', target: { sel: '[data-gate="tree-end"] button[aria-label="刪除 設計"]' },
    title: 'TreeView 列尾:點刪除鈕 → 刪除 1 次、不選那一列', ok: (s) => calls(s, 'endAct') === 1 && calls(s, 'treeSel') === 0 },
  'T-end-field': { scene: 'tree-end', target: { sel: '[data-gate="tree-end"] [data-field-mode="edit"]', pick: 'edge', avoid: 'input' },
    title: 'TreeView 列尾:點輸入框的外框 → 焦點進輸入框、不選那一列', ok: (s) => s.focused === '金額' && calls(s, 'treeSel') === 0 },
  'T-end-star': { scene: 'tree-score', target: { sel: '[data-gate="tree-score"] [aria-label="評分"] > *', index: 3 },
    title: 'TreeView 列尾:點評分的星星 → 打分 1 次、不選那一列', ok: (s) => calls(s, 'rate') === 1 && calls(s, 'treeSel') === 0 },
  'T-end-track': { scene: 'tree-score', noMouse: true, target: { sel: SLIDER_TRACK, pick: 'end' },
    title: 'TreeView 列尾:點滑桿的軌道 → 值變、不選那一列', ok: (s) => calls(s, 'slide') >= 1 && calls(s, 'treeSel') === 0 },
  'T-end-drag': { scene: 'tree-score', noMouse: true, target: { sel: '[data-gate="tree-score"] [role="slider"][aria-valuemax="100"]', drag: [24, 12] },
    title: 'TreeView 列尾:拖滑桿的把手,拖到滑桿外面、同一列裡放開 → 值變、不選那一列', ok: (s) => calls(s, 'slide') >= 1 && calls(s, 'treeSel') === 0 },
  'T-key-slider': { scene: 'tree-score', noMouse: true, press: 'ArrowUp', target: { sel: '[data-gate="tree-score"] [role="slider"][aria-valuemax="100"]' },
    title: 'TreeView 列尾:焦點在滑桿上按 ↑ → 值加 1、焦點不換列', ok: (s) => last(s, 'slide')?.[0] === 21 && s.focused === '占比' },
  'T-key-star': { scene: 'tree-score', press: 'ArrowDown', target: { sel: '[data-gate="tree-score"] [aria-label="評分"] > *', index: 3 },
    title: 'TreeView 列尾:點第 4 顆星再按 ↓ → 3 分、焦點不換列', ok: (s) => last(s, 'rate') === 3 && s.focused === '評分' },
  'T-key-input': { scene: 'tree-input', press: 'End ArrowRight', target: { sel: '[data-gate="tree-input"] input' },
    title: 'TreeView 列尾:輸入框裡插入點在字尾按 → → 走到後面那顆 ⋯', ok: (s) => s.focused === '更多' },
  'T-key-input-mid': { scene: 'tree-input', press: 'Home ArrowRight Shift+ArrowRight Shift+ArrowRight ArrowRight', target: { sel: '[data-gate="tree-input"] input' },
    title: 'TreeView 列尾:插入點在字中間、選取中按 → → 照舊歸輸入框', ok: (s) => s.focused === '數量' },
  'T-key-input-hold': { scene: 'tree-input', press: 'Home hold:ArrowRight', target: { sel: '[data-gate="tree-input"] input' },
    title: 'TreeView 列尾:插入點在字首、按住 → 不放 → 停在輸入框字尾', ok: (s) => s.focused === '數量' && s.caret === 4 },
  'T-key-input-rtl': { scene: 'tree-input', press: 'End ArrowRight', target: { sel: '[data-gate="tree-input"] input[dir="rtl"]' },
    title: 'TreeView 列尾:由右到左的輸入框按 → → 照舊歸輸入框', ok: (s) => s.focused === '名稱' },
  'U-key-input': { scene: 'upload-input', press: 'End ArrowRight', target: { sel: '[data-gate="upload-input"] input[aria-label="數量"]' },
    title: 'FileUpload 檔案列:輸入框裡插入點在字尾按 → → 走到後面那顆 ⋯', ok: (s) => s.focused === '更多' },
  'M-key-input': { scene: 'command-input', press: 'End ArrowRight', target: { sel: '[data-gate="command-input"] [cmdk-item] input' },
    title: 'Command 清單列:輸入框裡插入點在字尾按 → → 走到後面那顆 ⋯', ok: (s) => s.focused === '更多' },
  'M-key-home': { scene: 'command-input', press: 'End Home', target: { sel: '[data-gate="command-input"] [cmdk-item] input' },
    title: 'Command 清單列:輸入框裡按 Home → 插入點到字首', ok: (s) => s.focused === '數量' && s.caret === 0 },
  'M-key-enter': { scene: 'command-input', press: 'Enter', target: { sel: '[data-gate="command-input"] [cmdk-item] input' },
    title: 'Command 清單列:輸入框裡按 Enter → 不選那一列', ok: (s) => s.focused === '數量' && s.enterPicked === 0 },
  'M-key-shortcut': { scene: 'command-input', press: 'Meta+k', target: { sel: '[data-gate="command-input"] [cmdk-item] input' },
    title: 'Command 清單列:焦點在輸入框按 ⌘K → 外層收得到、沒被記成已處理', ok: (s) => same(last(s, 'outerKey'), ['k', false]) },
  'T-key-input-ime': { scene: 'tree-input', composing: true, press: 'End ArrowRight', target: { sel: '[data-gate="tree-input"] input' },
    title: 'TreeView 列尾:輸入法組字中按 → → 照舊歸輸入框', ok: (s) => s.focused === '數量' },
  'T-null': { scene: 'tree-null', target: { sel: '[data-gate="tree"] [data-tree-chevron]' },
    title: 'TreeView:expandedIds / selectedIds 傳 null = 沒傳,點展開箭頭 → 展開', ok: (s) => s.treeExpanded === 'true' && calls(s, 'treeExp') === 1 && calls(s, 'treeSel') === 0 },
  'D-check': { scene: 'dt-multi', target: { sel: '[data-gate="dt-multi"] [role="cell"] [role="checkbox"]' },
    title: 'DataTable:點列的勾選框 → 選取那一列(變一次)', ok: (s) => calls(s, 'sel') === 1 && same(ids(last(s, 'sel')), ['r1']) },
  'D-cell': { scene: 'dt-multi', target: { sel: '[data-gate="dt-multi"] [role="cell"][data-column-id="__select__"]', index: 1, pick: 'edge', avoid: '[role="checkbox"]' },
    title: 'DataTable:點選取格空白處 → 選取那一列(變一次)', ok: (s) => calls(s, 'sel') === 1 && same(ids(last(s, 'sel')), ['r2']) },
  'D-header': { scene: 'dt-multi', target: { sel: '[data-gate="dt-multi"] [role="columnheader"] [role="checkbox"]' },
    title: 'DataTable:點表頭全選框 → 全選(變一次)', ok: (s) => calls(s, 'sel') === 1 && (last(s, 'sel')?.mode === 'all' || ids(last(s, 'sel'))?.length === 3) },
  'D-radio': { scene: 'dt-single', target: { sel: '[data-gate="dt-single"] [role="radio"]' },
    title: 'DataTable 單選:點單選鈕 → 選那一列(變一次)', ok: (s) => calls(s, 'sel') === 1 && same(ids(last(s, 'sel')), ['r1']) },
  'D-expander-edit': { scene: 'dt-edit', target: { sel: '[data-gate="dt-edit"] [data-dt-expander]' },
    title: 'DataTable 點格即編輯:點巢狀列展開箭頭 → 展開、不進編輯', ok: (s) => s.dtExpanded === 'true' && s.dtEditors === 0 },
  'C-dt-edit-cell': { scene: 'dt-edit', control: true, target: { text: '報表匯出', within: '[data-gate="dt-edit"]' },
    title: 'DataTable 點格即編輯:點一般資料格 → 進編輯', ok: (s) => s.dtEditors >= 1 },
  'D-expander-sheet': { scene: 'dt-sheet', target: { sel: '[data-gate="dt-sheet"] [data-dt-expander]' },
    title: 'DataTable 試算表:點巢狀列展開箭頭 → 展開、不放格游標', ok: (s) => s.dtExpanded === 'true' && !s.dtCursor },
  'A-rename': { scene: 'agent', hover: { text: 'Q3 客訴分類', within: '[cmdk-list]' }, target: { sel: '[data-history-row-actions] button', inItem: 'Q3 客訴分類', index: 0 },
    title: 'AgentPanel 歷史列:點改名 → 開改名對話框、不選那段對話', ok: (s) => calls(s, 'conv') === 0 && s.modal === 1 },
  'A-delete': { scene: 'agent', hover: { text: 'Q3 客訴分類', within: '[cmdk-list]' }, target: { sel: '[data-history-row-actions] button', inItem: 'Q3 客訴分類', index: 1 },
    title: 'AgentPanel 歷史列:點刪除 → 開刪除對話框、不選那段對話', ok: (s) => calls(s, 'conv') === 0 && s.modal === 1 },
  'C-agent-row': { scene: 'agent', control: true, target: { text: 'Q3 客訴分類', within: '[cmdk-list]' },
    title: 'AgentPanel 歷史列:點列 → 選那段對話 1 次', ok: (s) => calls(s, 'conv') === 1 && last(s, 'conv') === 'c2' },
}
const FIELD_TRIGGER_ROWS = ['F-tag-x', 'F-people-x', 'F-combobox-clear', 'F-select-clear']
/** 都點展開箭頭:箭頭自己壞了,兩列一起紅 */
const TREE_CHEVRON_ROWS = ['T-chevron', 'T-null']
const FILE_OFF_ROWS = ['I-file-disabled', 'I-file-loading', 'I-file-field-off', 'I-file-field-read']
const TREE_SCORE_ROWS = ['T-end-star', 'T-end-track', 'T-end-drag']
const SORTABLE_SCORE_ROWS = ['S-sortable-star', 'S-sortable-track']
const TREE_END_ROWS = ['T-end-count', 'T-end-gap', 'T-end-expand', 'T-end-button', 'T-end-field', ...TREE_SCORE_ROWS]
const FIELD_CLEAR_ROWS = ['F-combobox-clear', 'F-select-clear', 'F-date-clear', 'F-range-clear', 'F-time-clear']

/** 在某一行後面插一句擋冒泡(e = 該 handler 的事件參數) */
const stopAfter = (pattern) => (src) => replaceOnce(src, pattern, (m) => `${m}\n e.stopPropagation()`)
/** 改前那一格的 class;突變才用得到,所以另外交給樣式編譯(extraSources) */
const NAV_END_FEW = '[&_:is(button,a[href],[role=button],[tabindex])]:pointer-events-auto'
const MUTANTS = [
  { id: 'tag-x-stop', what: 'Tag 的 × 擋冒泡(2026-12-04 前的寫法)', file: 'components/Tag/tag.tsx', expectRed: ['F-tag-x'],
    apply: (src) => replaceOnce(src, /onClick=\{\(\) => onRemove\(\)\}/, 'onClick={(e) => { e.stopPropagation(); onRemove() }}') },
  { id: 'avatar-x-stop', what: '頭像 × 擋冒泡(2026-12-04 前的寫法)', file: 'components/PeoplePicker/person-display.tsx', expectRed: ['F-people-x'],
    apply: (src) => replaceOnce(src, /onClick=\{\(\) => onRemove\(\)\}/, 'onClick={(e) => { e.stopPropagation(); onRemove() }}') },
  { id: 'field-clear-stop', what: '一鍵清空 × 擋冒泡(2026-12-04 前 Select / Combobox / DatePicker / TimePicker 傳 stopPropagation)', file: 'components/Field/field-clear-button.tsx', expectRed: FIELD_CLEAR_ROWS,
    apply: (src) => replaceOnce(src, /onClick: \(e\) => pressFieldClear\(e, focusOwner, onClear\)/, 'onClick: (e) => { e?.stopPropagation(); pressFieldClear(e, focusOwner, onClear) }') },
  { id: 'combobox-input-stop', what: 'Combobox 欄位內搜尋框擋冒泡(2026-12-04 前的寫法)', file: 'components/Combobox/combobox.tsx', expectRed: ['F-combobox-input'],
    apply: (src) => replaceOnce(src, /<input ref=\{inputRef\} value=\{search\}/, '<input ref={inputRef} value={search} onClick={(e) => { e.stopPropagation(); setOpen(true) }}') },
  { id: 'field-click-always-toggles', what: '開著點欄位一律切換(2026-12-09 前:能打字的多選框裡有字也收)', file: 'lib/pointer-press.ts', expectRed: ['F-combobox-input'],
    apply: (src) => replaceOnce(src, /if \(!typeable\) return true\n\s*if \(closesOnPick\) return false\n\s*return !hasTypedText/, 'return true') },
  { id: 'trigger-no-skip', what: 'SelectMenu 觸發欄位不略過落在 × / Tag × 上的點擊(拿掉擋冒泡、卻沒換成觸發欄位自己判)', file: 'components/SelectMenu/select-menu.tsx', expectRed: FIELD_TRIGGER_ROWS,
    apply: (src) => replaceOnce(src, /\(!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, FIELD_TRIGGER_OWN_CLICK\)\)/, '!pressLandedInDom(e)') },
  { id: 'datepicker-trigger-no-skip', what: 'DatePicker 觸發欄位不略過落在 × 上的點擊', file: 'components/DatePicker/date-picker.tsx', expectRed: ['F-date-clear'],
    apply: (src) => replaceOnce(src, /!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, FIELD_TRIGGER_OWN_CLICK\)/, '!pressLandedInDom(e)') },
  { id: 'timepicker-trigger-no-skip', what: 'TimePicker 觸發欄位不略過落在 × 上的點擊', file: 'components/TimePicker/time-picker.tsx', expectRed: ['F-time-clear'],
    apply: (src) => replaceOnce(src, /!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, FIELD_TRIGGER_OWN_CLICK\)/, '!pressLandedInDom(e)') },
  { id: 'chrome-tip-jumps', what: '從欄位長出來、畫在 body 的東西也算外框(焦點跳進那一欄,選單還沒收到點擊就關)', file: 'components/Field/field-wrapper.tsx', expectRed: ['F-tip-readonly', 'F-slot-menu', 'F-slot-popover'],
    apply: (src) => replaceOnce(src, /if \(!pressLandedInDom\(event\)\) \{\n[^\n]*\n\s*return\n\s*\}/, '') },
  { id: 'chrome-tip-blurs', what: '點欄位的提示時,正在打字的那一欄也放掉焦點', file: 'components/Field/field-wrapper.tsx', expectRed: ['F-tip-typing'],
    apply: (src) => replaceOnce(src, /if \(!input\.readOnly\) keepFocusOnPointerPress\([^\n]*/, '') },
  { id: 'crumb-tip-navigates', what: '點麵包屑的全文提示也算點連結', file: 'components/Breadcrumb/breadcrumb.tsx', expectRed: ['B-tip-button', 'B-tip-element', 'B-tip-link'],
    apply: (src) => replaceOnce(src, /if \(pressLandedInDom\(event\)\) handler\?\.\(event\)\n\s*else event\.preventDefault\(\)/, 'handler?.(event)') },
  { id: 'crumb-tip-router', what: '點全文提示時沒有 preventDefault(React Router 的 Link 照樣換頁)', file: 'components/Breadcrumb/breadcrumb.tsx', expectRed: ['B-tip-element'],
    apply: (src) => replaceOnce(src, /\n\s*else event\.preventDefault\(\)/, '') },
  { id: 'crumb-link-tip-navigates', what: '一般連結寫法不過濾(0.1.0-beta.167:點全文提示就觸發那一項)', file: 'components/Breadcrumb/breadcrumb.tsx', expectRed: ['B-tip-link'],
    apply: (src) => replaceOnce(src, /(<LinkElement [^\n]*) onClick=\{props\.onClick && onlyOwnPress\(props\.onClick\)\}/, '$1') },
  { id: 'header-tip-sorts', what: '點表頭的全文提示也算點標題', file: 'components/DataTable/data-table.tsx', expectRed: ['D-tip-sort'],
    apply: (src) => replaceOnce(src, /pressLandedInDom\(e\) && (?=[^\n]*activateSort\()/, '') },
  { id: 'nav-tip-activates', what: '點側欄項目的全文提示也算點那一項', file: 'components/Sidebar/sidebar.tsx', expectRed: ['N-tip-item'],
    apply: (src) => replaceOnce(src, /if \(!pressLandedInDom\(e\)\) return\n/, '\n') },
  { id: 'nav-end-few', what: '側欄列尾只讓按鈕、連結與可聚焦的東西接指標(0.1.0-beta.168 前:滑桿軌道、輸入框點了變成點那一項)', file: 'lib/pointer-press.ts', expectRed: ['N-end-track', 'N-end-field', 'N-end-off'],
    apply: (src) => replaceOnce(src, /'row-own-click-takes-pointer'/, `'${NAV_END_FEW}'`) },
  { id: 'nav-end-none', what: '側欄列尾整格不接指標', file: 'components/Sidebar/sidebar.tsx', expectRed: ['N-end-star', 'N-end-track', 'N-end-field', 'N-end-off'],
    apply: (src) => replaceOnce(src, /\n\s*ROW_OWN_CLICK_TAKES_POINTER,\n/, '\n') },
  { id: 'tree-input-trap', what: '列尾的輸入框不放出 →(0.1.0-beta.168 前:後面的 ⋯ 鍵盤到不了)', file: 'components/TreeView/tree-view.tsx', expectRed: ['T-key-input'],
    apply: (src) => replaceOnce(src, /\n\s*caretAtEnd: [^\n]*/, '') },
  { id: 'tree-input-ime', what: '組字中也把 → 拿走', file: 'components/TreeView/tree-view.tsx', expectRed: ['T-key-input-ime'],
    apply: (src) => replaceOnce(src, /!isImeComposing\(e\) && /, '') },
  { id: 'tree-input-greedy', what: '不看插入點就把 → 拿走', file: 'components/TreeView/tree-view.tsx', expectRed: ['T-key-input-mid', 'T-key-input-hold', 'T-key-input-rtl'],
    apply: (src) => replaceOnce(src, / && releasesArrowRight\(target, e\.repeat\)/, '') },
  { id: 'input-hold', what: '按住 → 不放也會衝出輸入框', file: 'lib/roving-list-keyboard.ts', expectRed: ['T-key-input-hold'],
    apply: (src) => replaceOnce(src, /return !repeat && /, 'return ') },
  { id: 'input-rtl', what: '由右到左的輸入框也把 → 拿走', file: 'lib/roving-list-keyboard.ts', expectRed: ['T-key-input-rtl'],
    apply: (src) => replaceOnce(src, / && getComputedStyle\(el\)\.direction !== 'rtl'/, '') },
  { id: 'upload-input-trap', what: '檔案列的輸入框不放出 →', file: 'components/FileUpload/file-upload.tsx', expectRed: ['U-key-input'],
    apply: (src) => replaceOnce(src, /\n\s*caretAtEnd: [^\n]*/, '') },
  { id: 'command-input-trap', what: '指令清單列裡的輸入框不放出 →', file: 'components/Command/command-row-keys.ts', expectRed: ['M-key-input'],
    apply: (src) => replaceOnce(src, /releasesArrowRight\(target, event\.repeat\)/, 'false') },
  { id: 'command-input-steals', what: 'cmdk 搶走列裡輸入框的 Home / Enter(修前)', file: 'components/Command/command-row-keys.ts', expectRed: ['M-key-home', 'M-key-enter'],
    apply: (src) => replaceOnce(src, /\n\s*if \(isTextEntryElement\(target\) && isCmdkKey\(event\)\) event\.defaultPrevented = true/, '') },
  { id: 'command-input-swallows', what: '列裡輸入框的每一個鍵都記成有人處理', file: 'components/Command/command-row-keys.ts', expectRed: ['M-key-shortcut'],
    apply: (src) => replaceOnce(src, / && isCmdkKey\(event\)/, '') },
  { id: 'tree-key-steals', what: 'TreeView 搶走列尾滑桿、評分的 ↑ ↓(0.1.0-beta.168 前)', file: 'components/TreeView/tree-view.tsx', expectRed: ['T-key-slider', 'T-key-star'],
    apply: (src) => replaceOnce(src, /\n\s*controlAdjustsVertically: [^\n]*/, '') },
  { id: 'search-tip-blurs', what: '打字到一半按自己的提示,不算按在同一個控件上(焦點掉到頁面,接著打的字沒進去)', file: 'lib/pointer-press.ts', expectRed: ['F-tip-prompt', 'F-tip-search-many', 'F-tip-search-one'],
    apply: (src) => replaceOnce(src, /return !!layer\?\.querySelector\([^\n]*/, 'return false') },
  { id: 'label-tip-jumps', what: '點欄位標籤的提示也算點標籤(焦點搬進下拉)', file: 'components/Field/field.tsx', expectRed: ['F-tip-label'],
    apply: (src) => replaceOnce(src, /!label\.contains\(pressed\) \|\| isOwnPointerTarget/, 'isOwnPointerTarget') },
  { id: 'datepicker-tip-toggles', what: 'DatePicker 把點 × 的提示當成點欄位', file: 'components/DatePicker/date-picker.tsx', expectRed: ['F-tip-date'],
    apply: (src) => replaceOnce(src, /!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, FIELD_TRIGGER_OWN_CLICK\)/, 'pressLandedOnInner(e, FIELD_TRIGGER_OWN_CLICK)') },
  { id: 'range-tip-opens', what: 'DatePicker.Range 把點提示當成點外框', file: 'components/DatePicker/date-picker.tsx', expectRed: ['F-tip-range'],
    apply: (src) => replaceOnce(src, /if \(e\.button !== 0 \|\| !pressLandedInDom\(e\)\) return/, 'if (e.button !== 0) return') },
  { id: 'timepicker-tip-toggles', what: 'TimePicker 把點 × 的提示當成點欄位', file: 'components/TimePicker/time-picker.tsx', expectRed: ['F-tip-time'],
    apply: (src) => replaceOnce(src, /!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, FIELD_TRIGGER_OWN_CLICK\)/, 'pressLandedOnInner(e, FIELD_TRIGGER_OWN_CLICK)') },
  { id: 'select-tip-toggles', what: 'SelectMenu 把點 × 的提示當成點欄位', file: 'components/SelectMenu/select-menu.tsx', expectRed: ['F-tip-select'],
    apply: (src) => replaceOnce(src, /\(!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, FIELD_TRIGGER_OWN_CLICK\)\)/, 'pressLandedOnInner(e, FIELD_TRIGGER_OWN_CLICK)') },
  { id: 'link-edit-stop', what: 'LinkInput 鉛筆擋冒泡(2026-12-04 前的寫法)', file: 'components/LinkInput/link-input.tsx', expectRed: ['L-link-edit'],
    apply: (src) => replaceOnce(src, /onClick=\{\(\) => viewEditAction\.onClick\(\)\}/, 'onClick={(e) => { e.stopPropagation(); viewEditAction.onClick() }}') },
  { id: 'file-hover-stop', what: 'FileItem 滑過動作鈕擋冒泡(2026-12-04 前的寫法)', file: 'components/FileItem/file-item.tsx', expectRed: ['I-file-hover'],
    apply: (src) => replaceOnce(src, /onClick=\{\(\) => hoverAction\.onClick\(\)\}/, 'onClick={(e) => { e.stopPropagation(); hoverAction.onClick() }}') },
  // `actions` 有兩處畫法:收不起來的(只有一顆圖示鈕、FileUpload 的 ×)原樣畫,收得起來的交給 RowActions。兩處分開弄壞,各自要紅自己那幾列
  { id: 'file-actions-stop', what: 'FileItem `actions` 收不起來的那一層擋冒泡(2026-12-04 前的寫法;FileUpload 的 × 也在這一層)', file: 'components/FileItem/file-item.tsx', expectRed: ['I-file-action', 'U-remove', 'U-key-input'],
    apply: (src) => replaceOnce(src, /<span\n(\s*)data-file-item-actions=""/, (m, indent) => `${m}\n${indent}onClick={(e) => e.stopPropagation()}`) },
  { id: 'file-actions-row-stop', what: 'FileItem `actions` 收得起來的那一層(RowActions)擋冒泡', file: 'components/FileItem/file-item.tsx', expectRed: ['I-file-text', 'I-file-gap', ...FILE_OFF_ROWS],
    apply: (src) => replaceOnce(src, /<RowActions nodes=\{actionNodes\} data-file-item-actions=""/, (m) => `${m} onClick={(e) => e.stopPropagation()}`) },
  { id: 'file-row-no-skip', what: 'FileItem 整列不略過落在列裡按鈕 / actions 上的點擊', file: 'components/FileItem/file-item.tsx', expectRed: ['I-file-action', 'I-file-hover', ...FILE_OFF_ROWS],
    apply: (src) => replaceOnce(src, /if \(pressLandedInDom\(e\) && !pressLandedOnInner\(e, ROW_OWN_CLICK\)\) onClick\(\)/, 'if (pressLandedInDom(e)) onClick()') },
  { id: 'file-actions-whole', what: 'FileItem 整塊 actions 都當按鈕(0.1.0-beta.167:點裡面的字、鈕中間的空隙不開檔)', file: 'components/FileItem/file-item.tsx', expectRed: ['I-file-text', 'I-file-gap'],
    apply: (src) => replaceOnce(src, /pressLandedOnInner\(e, ROW_OWN_CLICK\)/, "pressLandedOnInner(e, ROW_OWN_CLICK + ', [data-file-item-actions]')") },
  { id: 'row-own-no-slider', what: '整列可點的共用清單不認評分與滑桿(0.1.0-beta.167:點星星、點軌道順便選那一列)', file: 'lib/pointer-press.ts', expectRed: [...TREE_SCORE_ROWS, ...SORTABLE_SCORE_ROWS],
    apply: (src) => replaceOnce(src, / \[role="slider"\], \[data-orientation\]:has\(\[role="slider"\]\),/, '') },
  { id: 'row-own-no-track', what: '共用清單只認滑桿的把手、不認軌道', file: 'lib/pointer-press.ts', expectRed: ['T-end-track', 'S-sortable-track'],
    apply: (src) => replaceOnce(src, / \[data-orientation\]:has\(\[role="slider"\]\),/, '') },
  { id: 'row-own-no-disabled', what: '共用清單不認停用、載入中的控件與唯讀欄位(點停用的評分、欄位外框會開檔)', file: 'lib/pointer-press.ts', expectRed: FILE_OFF_ROWS,
    apply: (src) => replaceOnce(src, /, \[data-field-mode="readonly"\], \[data-field-mode="disabled"\], \[aria-disabled="true"\], \[aria-busy="true"\]'/, "'") },
  { id: 'upload-remove-stop', what: 'FileUpload 移除 × 擋冒泡(2026-12-04 前的寫法)', file: 'components/FileUpload/file-upload.tsx', expectRed: ['U-remove'],
    apply: (src) => replaceOnce(src, /onClick=\{\(e\) => \{\n(\s*)focusAfterFileRemoval\(e\.currentTarget\)/, (m, indent) => `onClick={(e) => {\n${indent}e.stopPropagation()\n${indent}focusAfterFileRemoval(e.currentTarget)`) },
  { id: 'tree-chevron-stop', what: 'TreeView 展開箭頭擋冒泡(2026-12-04 前的寫法)', file: 'components/TreeView/tree-view.tsx', expectRed: TREE_CHEVRON_ROWS,
    apply: (src) => replaceOnce(src, /\(\) => \{\n(\s*)if \(disabled\) return\n(\s*)\/\/ 箭頭每點一下就開合一次/, (m, i1, i2) => `(e) => {\n${i1}e.stopPropagation()\n${i1}if (disabled) return\n${i2}// 箭頭每點一下就開合一次`) },
  { id: 'tree-row-stop', what: 'TreeView 列擋冒泡(2026-12-04 前的寫法)', file: 'components/TreeView/tree-view.tsx', expectRed: ['T-row', ...TREE_END_ROWS, 'T-key-slider', 'T-key-star', 'T-key-input', 'T-key-input-mid', 'T-key-input-hold', 'T-key-input-rtl', 'T-key-input-ime'],
    // 錨點 = handleRowClick 的守衛那一行(2026-12-05 TreeView 列 ⋯ 搬移選單加了 `!pressLandedInDom(e)` 與兩行註解,錨點跟著改)
    apply: stopAfter(/onClick\?\.\(e\)\n(?:\s*\/\/[^\n]*\n)*\s*if \(e\.defaultPrevented \|\| disabled \|\| !pressLandedInDom\(e\)\) return/) },
  { id: 'tree-row-no-skip', what: 'TreeView 列不略過落在展開箭頭上的點擊', file: 'components/TreeView/tree-view.tsx', expectRed: TREE_CHEVRON_ROWS,
    apply: (src) => replaceOnce(src, /\n\s*if \(pressLandedOnInner\(e, '\[data-tree-chevron\]'\)\) return/, '') },
  { id: 'tree-end-whole-cell', what: 'TreeView 列尾整個動作格都當按鈕(點筆數、空隙不選那一列)', file: 'components/TreeView/tree-view.tsx', expectRed: ['T-end-count', 'T-end-gap', 'T-end-expand'],
    apply: (src) => replaceOnce(src, /\n\s*if \(selectable && !pressLandedOnInner\(e, ROW_OWN_CLICK\)\) select\(id\)/, '') },
  { id: 'tree-end-no-skip', what: 'TreeView 列不略過落在列尾的鈕、欄位上的點擊(按鈕順便選那一列)', file: 'components/TreeView/tree-view.tsx', expectRed: ['T-end-button', 'T-end-field', ...TREE_SCORE_ROWS],
    apply: (src) => replaceOnce(src, /if \(selectable && !pressLandedOnInner\(e, ROW_OWN_CLICK\)\) select\(id\)/, 'if (selectable) select(id)') },
  { id: 'tree-null-expanded', what: 'TreeView 的 expandedIds 傳 null 當成受控(整棵樹畫不出來)', file: 'components/TreeView/tree-view.tsx', expectRed: ['T-null'],
    apply: (src) => replaceOnce(src, /controlledExpanded \?\? undefined/, 'controlledExpanded') },
  { id: 'tree-null-selected', what: 'TreeView 的 selectedIds 傳 null 當成受控(整棵樹畫不出來)', file: 'components/TreeView/tree-view.tsx', expectRed: ['T-null'],
    apply: (src) => replaceOnce(src, /controlledSelected \?\? undefined/, 'controlledSelected') },
  { id: 'dt-checkbox-stop', what: 'DataTable 列勾選框擋冒泡(2026-12-04 前的寫法)', file: 'components/DataTable/data-table.tsx', expectRed: ['D-check'],
    apply: (src) => replaceOnce(src, /e\.preventDefault\(\) {2}\/\/ 攔截 Radix 內部 toggle/, (m) => `e.stopPropagation(); ${m}`) },
  { id: 'dt-radio-stop', what: 'DataTable 單選鈕擋冒泡(2026-12-04 前的寫法)', file: 'components/DataTable/data-table.tsx', expectRed: ['D-radio'],
    apply: (src) => replaceOnce(src, /<RadioGroupItem\n(\s*)size=\{checkboxSize\}/, (m, indent) => `${m}\n${indent}onClick={(e) => e.stopPropagation()}`) },
  { id: 'dt-select-cell-stop', what: 'DataTable 選取格擋冒泡(2026-12-04 前的寫法)', file: 'components/DataTable/data-table.tsx', expectRed: ['D-cell'],
    apply: stopAfter(/if \(!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, SELECT_CELL_OWN_CLICK\)\) return/) },
  { id: 'dt-select-cell-no-skip', what: 'DataTable 選取格不略過落在勾選框 / 單選鈕上的點擊(切兩次)', file: 'components/DataTable/data-table.tsx', expectRed: ['D-check', 'D-radio'],
    apply: (src) => replaceOnce(src, /if \(!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, SELECT_CELL_OWN_CLICK\)\) return/, 'if (!pressLandedInDom(e)) return') },
  { id: 'dt-header-stop', what: 'DataTable 表頭全選框擋冒泡(2026-12-04 前的寫法)', file: 'components/DataTable/data-table.tsx', expectRed: ['D-header'],
    apply: (src) => replaceOnce(src, /checked=\{headerCheckedState\}/, 'checked={headerCheckedState}\n              onClick={(e) => e.stopPropagation()}') },
  { id: 'dt-header-no-skip', what: 'DataTable 表頭格不略過落在全選框上的點擊(切兩次)', file: 'components/DataTable/data-table.tsx', expectRed: ['D-header'],
    apply: (src) => replaceOnce(src, /if \(!pressLandedOnInner\(e, SELECT_CELL_OWN_CLICK\)\) toggleHeaderCheckbox\(\)/, 'toggleHeaderCheckbox()') },
  { id: 'dt-expander-stop', what: 'DataTable 巢狀列展開箭頭擋冒泡(2026-12-04 前的寫法)', file: 'components/DataTable/data-table.tsx', expectRed: ['D-expander-edit', 'D-expander-sheet'],
    apply: (src) => replaceOnce(src, /onClick=\{\(\) => toggleExpand\?\.\(\)\}/, 'onClick={(e) => { e.stopPropagation(); toggleExpand?.() }}') },
  { id: 'dt-edit-cell-no-skip', what: 'DataTable 點格即編輯的格不略過落在展開箭頭上的點擊', file: 'components/DataTable/data-table.tsx', expectRed: ['D-expander-edit'],
    apply: (src) => replaceOnce(src, /(\? \(e: React\.MouseEvent<HTMLElement>\) => \{\n\s*)if \(!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, CELL_OWN_CLICK\)\) return/, '$1if (!pressLandedInDom(e)) return') },
  { id: 'dt-sheet-cell-no-skip', what: 'DataTable 試算表格不略過落在展開箭頭上的點擊', file: 'components/DataTable/data-table.tsx', expectRed: ['D-expander-sheet'],
    apply: (src) => replaceOnce(src, /(CELL_OWN_CLICK;2026-12-04 BL-214 前它們擋冒泡\)\n\s*)if \(!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, CELL_OWN_CLICK\)\) return/, '$1if (!pressLandedInDom(e)) return') },
  { id: 'agent-action-stop', what: 'AgentPanel 歷史列的改名 / 刪除擋冒泡(2026-12-04 前的寫法)', file: 'components/AgentPanel/agent-panel.tsx', expectRed: ['A-delete', 'A-rename'],
    apply: (src) => replaceOnce(replaceOnce(src, /onClick: \(\) => onRename\(\),/, 'onClick: (e) => { e?.stopPropagation(); onRename() },'), /onClick: \(\) => onDelete\(\),/, 'onClick: (e) => { e?.stopPropagation(); onDelete() },') },
  { id: 'agent-row-no-skip', what: 'AgentPanel 歷史列選取不略過落在改名 / 刪除上的點擊', file: 'components/AgentPanel/agent-panel.tsx', expectRed: ['A-delete', 'A-rename'],
    apply: (src) => replaceOnce(src, /onSelect=\{\(\) => \{ if \(pressedRowActionRef\.current\) pressedRowActionRef\.current = false; else onSelect\(\) \}\}/, 'onSelect={onSelect}') },
  { id: 'sortable-end-no-skip', what: 'SortableList 可點的列不略過落在列尾後綴上的點擊', file: 'components/SortableList/sortable-list.tsx', expectRed: ['S-sortable-end', 'S-sortable-hover', ...SORTABLE_SCORE_ROWS],
    apply: (src) => replaceOnce(src, /pressLandedInDom\(event\) && !pressLandedOnInner\(event, ROW_OWN_CLICK\)/, 'pressLandedInDom(event)') },
  { id: 'popover-dropped-press-unguarded', what: 'PopoverContent 不補新版 Radix 弄丟的點外關閉(同一下點擊掛上蓋全頁的對話框 → 「來源」不關)', file: 'components/Popover/popover.tsx',
    // 只有延到 click 才判點外的 Radix + React 19 分得出來:popover 1.1.15 在按下那一刻就判完、React 18 上 1.3.2 也不丟那一下,同一個突變一列都不紅;
    // 範圍內最新版那棵樹(scripts/gates/static/ds-range-latest-root.mjs,popover 1.3.2 / dismissable-layer 1.2.2)上紅這兩列(2026-12-05 BL-261 本機實測);
    // 2026-12-13 起只紅 A-delete(ScrollArea 不再在掛載當下同步量 → 改名那一下沒有同步重繪、Radix 自己判得到;二分證據見檔頭)
    versionDependent: true,
    expectRed: DROPPED_PRESS_HOLE ? ['A-delete'] : [],
    apply: (src) => replaceOnce(src, /latest\.current\.onDropped\(press\.event\)/, 'void press') },
]

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Popover, PopoverAnchor, PopoverTrigger, PopoverContent, PopoverBody } from '@/design-system/components/Popover/popover'
import { Button } from '@/design-system/components/Button/button'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { Select } from '@/design-system/components/Select/select'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Input } from '@/design-system/components/Input/input'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink } from '@/design-system/components/Breadcrumb/breadcrumb'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { SortableList, SortableListItem } from '@/design-system/components/SortableList/sortable-list'
import { ItemInlineAction, ItemInlineActionButton, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Rating } from '@/design-system/components/Rating/rating'
import { Slider } from '@/design-system/components/Slider/slider'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { Command, CommandGroup, CommandItem, CommandList } from '@/design-system/components/Command/command'
import { TreeView, TreeItem } from '@/design-system/components/TreeView/tree-view'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { AgentPanelHeader, AgentPromptInput } from '@/design-system/components/AgentPanel/agent-panel'
import { SidebarProvider, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/design-system/components/Sidebar/sidebar'
import { Copy, Trash2, ChevronDown } from 'lucide-react'

window.__log = {}
const log = (k, v) => { (window.__log[k] ??= []).push(v === undefined ? null : JSON.parse(JSON.stringify(v))) }
const TAGS = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }, { value: 'c', label: 'Gamma' }]
const OWNERS = [{ value: 'alice', label: 'Alice' }, { value: 'bob', label: 'Bob' }]
const PEOPLE = [{ name: 'Alice Wang', description: '產品經理' }, { name: 'Bob Lin', description: '前端工程師' }]

function Fields() {
  const [tags, setTags] = React.useState(['a', 'b'])
  const [tags2, setTags2] = React.useState(['a'])
  const [search, setSearch] = React.useState(['a'])
  const [owner, setOwner] = React.useState('alice')
  const [people, setPeople] = React.useState(PEOPLE)
  const [due, setDue] = React.useState('2026-03-12')
  const [trip, setTrip] = React.useState(['2026-03-12', '2026-03-14'])
  const [at, setAt] = React.useState('10:00')
  const rec = (k, set) => (v) => { log(k, v); set(v) }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 320px)', gap: 24 }}>
      <div data-gate-field="tags"><Combobox aria-label="標籤" options={TAGS} value={tags} onChange={rec('tags', setTags)} /></div>
      <div data-gate-field="tags-clear"><Combobox aria-label="標籤(可清空)" options={TAGS} value={tags2} onChange={rec('tags2', setTags2)} clearable /></div>
      <div data-gate-field="tags-search"><Combobox aria-label="標籤(搜尋)" options={TAGS} value={search} onChange={rec('search', setSearch)} searchable searchIn="trigger" /></div>
      <div data-gate-field="owner"><Select aria-label="負責人" options={OWNERS} value={owner} onChange={rec('owner', setOwner)} clearable /></div>
      <div data-gate-field="people"><PeoplePicker aria-label="關注者" people={PEOPLE} value={people} onChange={rec('people', setPeople)} /></div>
      <div data-gate-field="due"><DatePicker aria-label="截止日" value={due} onChange={rec('due', setDue)} clearable /></div>
      <div data-gate-field="trip"><DatePicker.Range aria-label="出差日期" value={trip} onChange={rec('trip', setTrip)} clearable /></div>
      <div data-gate-field="at"><TimePicker aria-label="提醒時間" value={at} onChange={rec('at', setAt)} clearable /></div>
    </div>
  )
}
const DT_COLS = [{ accessorKey: 'task', header: '任務', meta: { type: 'string', width: 200 } }, { accessorKey: 'owner', header: '負責人', meta: { type: 'string', width: 140 } }]
const DT_ROWS = [{ id: 'r1', task: '首頁改版', owner: 'Alice' }, { id: 'r2', task: '結帳流程', owner: 'Bob' }, { id: 'r3', task: '客服工單', owner: 'Cara' }]
// 巢狀列的表:欄可編輯(meta.editable),「點格即編輯」與試算表格游標才有事可做(對照列 C-dt-edit-cell 證明量得到「進編輯」)
const EDIT_COLS = DT_COLS.map((c) => ({ ...c, meta: { ...c.meta, editable: true } }))
const NESTED = [{ id: 'p1', task: '行動版上線', owner: 'Alice', children: [{ id: 'k1', task: '登入頁', owner: 'Bob' }] }, { id: 'p2', task: '報表匯出', owner: 'Cara' }]
function DtNested({ sheet }) {
  const [expanded, setExpanded] = React.useState({})
  const [data, setData] = React.useState(NESTED)
  return (
    <div data-gate={sheet ? 'dt-sheet' : 'dt-edit'} style={{ width: 560 }}>
      <DataTable columns={EDIT_COLS} data={data} maxHeight="none" getRowId={(r) => r.id} inlineEdit spreadsheetMode={sheet}
        onCellCommit={(rowId, colId, value) => setData((prev) => prev.map((r) => r.id === rowId ? { ...r, [colId]: value } : r))}
        tableOptions={{ getSubRows: (r) => r.children, getRowCanExpand: (row) => Boolean(row.original.children?.length), state: { expanded }, onExpandedChange: setExpanded }} />
    </div>
  )
}
function Upload() {
  const [files, setFiles] = React.useState([{ id: 'f1', name: 'spec.pdf', status: 'completed' }, { id: 'f2', name: 'mockup.png', status: 'completed' }])
  return <div data-gate="upload" style={{ width: 420 }}><FileUpload files={files} onRemove={(id) => { log('remove', id); setFiles((fs) => fs.filter((f) => f.id !== id)) }} /></div>
}
function Tree(props) {
  return (
    <div data-gate="tree" style={{ width: 320 }}>
      <TreeView aria-label="專案檔案" onSelectedChange={(s) => log('treeSel', [...s])} onExpandedChange={(s) => log('treeExp', [...s])} {...props}>
        <TreeItem id="roadmap" label="產品路線圖"><TreeItem id="q3" label="Q3-plan.pdf" /></TreeItem>
        <TreeItem id="brand" label="品牌素材" />
      </TreeView>
    </div>
  )
}
/** 畫不出來時原地留一顆點得到的替身:那一列照樣判得出「沒展開」= 紅,不會變成整頁空白、量不到 */
class Caught extends React.Component {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() { return this.state.broken ? <div data-gate="tree"><button data-tree-chevron="">畫不出來</button></div> : this.props.children }
}
// 列尾的評分與滑桿:各記自己的值變了幾次
const Score = () => <Rating size="sm" defaultValue={1} aria-label="評分" onChange={(v) => log('rate', v)} />
const Volume = () => <div style={{ width: 120 }}><Slider defaultValue={[20]} max={100} aria-label="占比" onValueChange={(v) => log('slide', v)} /></div>
// 列尾動作格同時放只給人看的筆數與真的控件:同一格裡看「點到什麼」,不是看「點在動作格裡」
function TreeEnd(props) {
  const act = (icon, verb) => <ItemInlineAction action={{ icon, label: verb + ' 設計', onClick: () => log('endAct', verb) }} />
  return (
    <div data-gate="tree-end" style={{ width: 420 }}>
      <TreeView aria-label="團隊資料夾" onSelectedChange={(s) => log('treeSel', [...s])} onExpandedChange={(s) => log('treeExp', [...s])} {...props}>
        <TreeItem id="design" label="設計" actionsReveal={false} inlineActionsSlot={<><span>12</span>{act(Copy, '複製')}{act(Trash2, '刪除')}</>}>
          <TreeItem id="logo" label="標誌.fig" />
        </TreeItem>
        <TreeItem id="quote" label="報價單" actionsReveal={false} inlineActionsSlot={<Input aria-label="金額" defaultValue="1200" />} />
      </TreeView>
    </div>
  )
}
// 欄位自己跳出的提示:值放不下的唯讀欄、打到一半的網址、有值的四種可清空欄位(列距留給提示)
// 跟 React Router 的 Link 同一種寫法:先跑傳進來的 onClick,沒有被 preventDefault 才換頁
// 純文字的截斷層由麵包屑自己包,提示不在連結裡(BL-1336);產品自己在連結裡放圖示 + TruncatedText 時,提示仍是連結的子孫 → 量這一種
const RouterLink = React.forwardRef(({ onClick, ...props }, ref) => <a ref={ref} href="#northern" {...props} onClick={(e) => { onClick?.(e); if (e.defaultPrevented) return; e.preventDefault(); log('crumb', 'router') }} />)
function Crumbs() {
  const name = '北區經銷商二〇二六年第四季銷售與庫存調整專案'
  const label = <><span aria-hidden>▸</span><TruncatedText display="block">{name}</TruncatedText></>
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px', gap: 80, paddingTop: 80 }}>
      <Breadcrumb aria-label="一般連結"><BreadcrumbList><BreadcrumbItem><BreadcrumbLink href="#contract" data-gate-crumb="link" onClick={() => log('crumb', 'link')}>{label}</BreadcrumbLink></BreadcrumbItem></BreadcrumbList></Breadcrumb>
      <Breadcrumb aria-label="產品的按鈕"><BreadcrumbList><BreadcrumbItem><BreadcrumbLink asChild><button type="button" data-gate-crumb="button" onClick={() => log('crumb', 'button')}>{label}</button></BreadcrumbLink></BreadcrumbItem></BreadcrumbList></Breadcrumb>
      <Breadcrumb aria-label="產品的連結元素"><BreadcrumbList><BreadcrumbItem><BreadcrumbLink asChild><RouterLink data-gate-crumb="element">{label}</RouterLink></BreadcrumbLink></BreadcrumbItem></BreadcrumbList></Breadcrumb>
    </div>
  )
}
function Tips() {
  const rec = (k) => (v) => log(k, v)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 200px)', gap: 56, paddingTop: 40 }}>
      <div data-gate-field="tip-readonly"><Input mode="readonly" aria-label="合約名稱" value="採購部門年度設備汰換與維護合約明細表" /></div>
      <div data-gate-field="tip-link"><LinkInput aria-label="規格網址" value="" onChange={rec('url')} clearable /></div>
      <div data-gate-field="tip-due"><DatePicker aria-label="截止日" value="2026-03-12" onChange={rec('tipDue')} clearable /></div>
      <div data-gate-field="tip-trip" style={{ width: 260 }}><DatePicker.Range aria-label="出差日期" value={['2026-03-12', '2026-03-14']} onChange={rec('tipTrip')} clearable /></div>
      <div data-gate-field="tip-at"><TimePicker aria-label="提醒時間" value="10:00" onChange={rec('tipAt')} clearable /></div>
      <div data-gate-field="tip-owner"><Select aria-label="負責人" options={OWNERS} value="alice" onChange={rec('tipOwner')} clearable /></div>
      <div data-gate-field="tip-label"><Field><FieldLabel><span data-gate-long style={{ display: 'block', width: 90 }}><TruncatedText display="block">採購部門年度設備汰換與維護合約明細表</TruncatedText></span></FieldLabel><Select options={OWNERS} value="alice" onChange={rec('tipLabel')} /></Field></div>
      <div data-gate-field="slot-menu"><Input aria-label="比例" defaultValue="100%" endSlot={
        <DropdownMenu>
          <DropdownMenuTrigger asChild><ItemInlineActionButton aria-label="選比例" icon={ChevronDown} /></DropdownMenuTrigger>
          <DropdownMenuContent><DropdownMenuItem onSelect={() => log('slotMenu')}>200%</DropdownMenuItem></DropdownMenuContent>
        </DropdownMenu>
      } /></div>
      <div data-gate-field="slot-popover"><Input aria-label="篩選" defaultValue="狀態" endSlot={
        <Popover>
          <PopoverTrigger asChild><ItemInlineActionButton aria-label="篩選說明" icon={ChevronDown} /></PopoverTrigger>
          <PopoverContent data-gate-slot-popover><PopoverBody><Button size="sm" onClick={() => log('slotPopover')}>知道了</Button></PopoverBody></PopoverContent>
        </Popover>
      } /></div>
    </div>
  )
}
function Searches() {
  const [draft, setDraft] = React.useState('')
  const rec = (k) => (v) => log(k, v)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '240px', gap: 72, paddingTop: 40 }}>
      <div data-gate-field="search-one"><Select aria-label="負責人" searchable options={OWNERS} value="alice" onChange={rec('searchOne')} clearable /></div>
      <div data-gate-field="search-many"><Combobox aria-label="標籤" searchable searchIn="trigger" options={TAGS} value={['a']} onChange={rec('searchMany')} clearable /></div>
      <div data-gate-field="prompt" style={{ width: 360 }}><AgentPromptInput value={draft} onValueChange={setDraft} onSubmit={() => {}} onAddAttachment={() => {}} onRemoveAttachment={() => {}} /></div>
    </div>
  )
}
const SCENES = {
  searches: () => <Searches />,
  'dt-sort': () => <div data-gate="dt-sort" style={{ width: 320, paddingTop: 80 }}><DataTable columns={[{ ...DT_COLS[0], header: '採購部門年度設備汰換與維護合約明細表', enableSorting: true, meta: { type: 'string', width: 140 } }, DT_COLS[1]]} data={DT_ROWS} maxHeight="none" getRowId={(r) => r.id} /></div>,
  nav: () => (
    <SidebarProvider className="min-h-0" defaultActiveId="home">
      <div data-gate="nav" style={{ width: 200, paddingTop: 80 }}><SidebarMenu>
        <SidebarMenuItem><SidebarMenuButton id="contract" onClick={() => log('nav', 'contract')}>採購部門年度設備汰換與維護合約明細表</SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton id="home">首頁</SidebarMenuButton></SidebarMenuItem>
      </SidebarMenu></div>
    </SidebarProvider>
  ),
  'nav-end': () => (
    <SidebarProvider className="min-h-0">
      <div data-gate="nav-end" style={{ width: 320 }}><SidebarMenu>
        {[['quality', '品質', <Score />], ['volume', '音量', <Volume />], ['note', '備註', <div style={{ width: 96 }}><Input aria-label="備註" defaultValue="現貨" size="sm" /></div>],
          ['locked', '鎖定', <div data-gate-off style={{ width: 96 }}><Slider aria-label="鎖定的音量" disabled defaultValue={[20]} onValueChange={(v) => log('slide', v)} /></div>],
          ['orders', '訂單', <span data-gate-count>42 筆</span>]].map(([id, name, end]) => (
          <SidebarMenuItem key={id}><SidebarMenuButton id={id} onClick={() => log('nav', id)} inlineActionsSlot={end}>{name}</SidebarMenuButton></SidebarMenuItem>
        ))}
      </SidebarMenu></div>
    </SidebarProvider>
  ),
  fields: () => <Fields />,
  tips: () => <Tips />,
  crumbs: () => <Crumbs />,
  link: () => <div data-gate="link" style={{ width: 320 }}><LinkInput mode="view" aria-label="規格文件" value="https://example.com/spec" viewEditAction={{ onClick: () => log('linkEdit', 1) }} /></div>,
  sortable: () => {
    const archive = (name) => <Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label={'封存 ' + name} onClick={() => log('archive', name)} />
    return (
      <div data-gate="sortable" style={{ width: 320 }}>
        <SortableList items={['board', 'timeline']} onReorder={() => {}} getItemName={(id) => id}>
          <SortableListItem id="board" dragHandleLabel="拖曳重排" onSelect={() => log('pick', 'board')} endContent={archive('看板')}>看板</SortableListItem>
          <SortableListItem id="timeline" dragHandleLabel="拖曳重排" onSelect={() => log('pick', 'timeline')} endContent={<ItemSuffix hoverReveal>{archive('時間軸')}</ItemSuffix>}>時間軸</SortableListItem>
        </SortableList>
      </div>
    )
  },
  file: () => (
    <div data-gate="file" style={{ width: 420 }}>
      <FileItem name="Q3-財報.pdf" status="completed" onDownload={() => log('download', 1)} onClick={() => log('open', 1)}
        actions={<Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label="刪除 Q3-財報.pdf" onClick={() => log('del', 1)} />} />
    </div>
  ),
  // actions 裡同時放只給人看的字、兩顆鈕、停用的評分
  'file-end': () => (
    <div data-gate="file" style={{ width: 860 }}>
      <FileItem name="Q3-財報.pdf" onClick={() => log('open', 1)}
        actions={<><span>待簽核</span><Button variant="text" size="xs" iconOnly startIcon={Copy} aria-label="複製 Q3-財報.pdf" onClick={() => log('del', 1)} /><Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label="刪除 Q3-財報.pdf" onClick={() => log('del', 1)} /><Rating size="sm" disabled value={3} aria-label="評分" /><Rating size="sm" loading value={3} aria-label="評分" /><div style={{ width: 90 }}><Input size="sm" mode="disabled" aria-label="金額" value="1200" /></div><div style={{ width: 90 }}><Input size="sm" mode="readonly" aria-label="單號" value="A-120" /></div></>} />
    </div>
  ),
  'sortable-score': () => (
    <div data-gate="sortable" style={{ width: 420 }}>
      <SortableList items={['board', 'timeline']} onReorder={() => {}} getItemName={(id) => id}>
        <SortableListItem id="board" dragHandleLabel="拖曳重排" onSelect={() => log('pick', 'board')} endContent={<Score />}>看板</SortableListItem>
        <SortableListItem id="timeline" dragHandleLabel="拖曳重排" onSelect={() => log('pick', 'timeline')} endContent={<Volume />}>時間軸</SortableListItem>
      </SortableList>
    </div>
  ),
  'tree-score': () => (
    <div data-gate="tree-score" style={{ width: 420 }}>
      <TreeView aria-label="團隊資料夾" onSelectedChange={(s) => log('treeSel', [...s])}>
        <TreeItem id="design" label="設計" actionsReveal={false} inlineActionsSlot={<Score />} />
        <TreeItem id="quote" label="報價單" actionsReveal={false} inlineActionsSlot={<Volume />} />
      </TreeView>
    </div>
  ),
  'tree-input': () => (
    <div data-gate="tree-input" style={{ width: 420 }}>
      <TreeView aria-label="訂單" onSelectedChange={(s) => log('treeSel', [...s])}>
        <TreeItem id="quote" label="報價單" actionsReveal={false} inlineActionsSlot={<><div style={{ width: 96 }}><Input aria-label="數量" defaultValue="1200" size="sm" /></div><ItemInlineActionButton aria-label="更多" icon={ChevronDown} /></>} />
        <TreeItem id="name" label="客戶" actionsReveal={false} inlineActionsSlot={<><div style={{ width: 96 }}><Input dir="rtl" aria-label="名稱" defaultValue="שלום" size="sm" /></div><ItemInlineActionButton aria-label="更多" icon={ChevronDown} /></>} />
      </TreeView>
    </div>
  ),
  'upload-input': () => <div data-gate="upload-input" style={{ width: 460 }}><FileUpload files={[{ id: 'f1', name: 'spec.pdf', status: 'completed' }]} fileActions={() => <><div style={{ width: 96 }}><Input aria-label="數量" defaultValue="1200" size="sm" /></div><ItemInlineActionButton aria-label="更多" icon={ChevronDown} /></>} /></div>,
  'command-input': () => (
    <div data-gate="command-input" style={{ width: 360 }} onKeyDown={(e) => log('outerKey', [e.key, e.defaultPrevented])}>
      <Command><CommandList><CommandGroup>
        <CommandItem value="quote" onSelect={() => log('pick', 'quote')} endContent={<><div style={{ width: 96 }}><Input aria-label="數量" defaultValue="1200" size="sm" /></div><ItemInlineActionButton aria-label="更多" icon={ChevronDown} /></>}>報價單</CommandItem>
      </CommandGroup></CommandList></Command>
    </div>
  ),
  upload: () => <Upload />,
  tree: () => <Tree />,
  'tree-null': () => <Caught><Tree expandedIds={null} selectedIds={null} /></Caught>,
  'tree-end': () => <TreeEnd />,
  'tree-end-multi': () => <TreeEnd selectionMode="multiple" />,
  'tree-end-expand': () => <TreeEnd expandOnSelect />,
  'dt-multi': () => <div data-gate="dt-multi" style={{ width: 560 }}><DataTable columns={DT_COLS} data={DT_ROWS} maxHeight="none" getRowId={(r) => r.id} selectable="multi" onSelectionChange={(s) => log('sel', s)} /></div>,
  'dt-single': () => <div data-gate="dt-single" style={{ width: 560 }}><DataTable columns={DT_COLS} data={DT_ROWS} maxHeight="none" getRowId={(r) => r.id} selectable="single" onSelectionChange={(s) => log('sel', s)} /></div>,
  'dt-edit': () => <DtNested sheet={false} />,
  'dt-sheet': () => <DtNested sheet />,
  agent: () => (
    <div data-gate="agent" style={{ width: 420 }}>
      <AgentPanelHeader title="發布公告草稿" defaultHistoryOpen activeConversationId="c1"
        conversations={[{ id: 'c1', title: '發布公告草稿' }, { id: 'c2', title: 'Q3 客訴分類' }]}
        onSelectConversation={(id) => log('conv', id)} onRenameConversation={() => {}} onDeleteConversation={() => {}}
        onNewConversation={() => {}} onClose={() => {}} />
    </div>
  ),
}
function Scene() {
  const [s, setS] = React.useState(null)
  const [sourcesOpen, setSourcesOpen] = React.useState(true)
  window.__scene = (x) => { window.__log = {}; setSourcesOpen(true); setS(x) }
  window.__openSources = () => setSourcesOpen(true)
  if (!s) return <p id="idle">待命</p>
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', height: 40 }}>
        <Popover open={sourcesOpen} onOpenChange={setSourcesOpen}>
          <PopoverAnchor asChild><span id="sources-anchor" style={{ display: 'inline-block', width: 80, height: 32 }}>來源</span></PopoverAnchor>
          <PopoverContent id="sources" align="end" width="hug" minWidth={160} aria-label="來源" onOpenAutoFocus={(e) => e.preventDefault()}>
            <PopoverBody>我的行事曆</PopoverBody>
          </PopoverContent>
        </Popover>
      </div>
      <div id="stage" style={{ padding: 24 }}>{SCENES[s.name]()}</div>
    </div>
  )
}

/** 找目標(選擇器 / 字),回點擊座標;那一點最上層的元素要在目標裡(且不在 avoid 裡),否則回原因 */
window.__locate = (spec) => {
  const center = (r) => [r.left + r.width / 2, r.top + r.height / 2]
  const scope = spec.within ? document.querySelector(spec.within) : document
  if (!scope) return { why: '找不到範圍 ' + spec.within }
  let el = null
  if (spec.text) {
    const walk = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeValue.trim() === spec.text && n.parentElement.getBoundingClientRect().width > 0) { el = n.parentElement; break }
    }
  } else {
    let root = scope
    if (spec.inItem) root = [...document.querySelectorAll('[cmdk-item]')].find((n) => n.textContent.includes(spec.inItem))
    if (!root) return { why: '找不到清單項 ' + spec.inItem }
    el = [...root.querySelectorAll(spec.sel)].filter((n) => n.getBoundingClientRect().width > 0)[spec.index ?? 0] ?? null
  }
  if (!el) return { why: '找不到目標 ' + (spec.sel ?? spec.text) }
  el.scrollIntoView({ block: 'nearest' })
  const r = el.getBoundingClientRect()
  // 'gap' = 目標裡頭兩顆鈕中間的空隙
  const [first, second] = spec.pick === 'gap' ? [...el.querySelectorAll('button')].map((n) => n.getBoundingClientRect()) : []
  if (spec.pick === 'gap' && !(second && second.left > first.right)) return { why: '找不到兩顆鈕中間的空隙 ' + spec.sel }
  const [x, y] = spec.pick === 'edge' ? [r.left + 3, r.top + r.height / 2] : spec.pick === 'end' ? [r.right - 8, r.top + r.height / 2] : spec.pick === 'gap' ? [(first.right + second.left) / 2, first.top + first.height / 2] : center(r)
  const hit = document.elementFromPoint(x, y)
  if (!hit || !(el === hit || el.contains(hit) || (spec.through && hit.closest(spec.through)))) return { why: '目標被蓋住:' + (spec.sel ?? spec.text) + ' 那一點最上層是 ' + (hit?.outerHTML.slice(0, 160) ?? 'null') }
  if (spec.avoid && hit.closest(spec.avoid)) return { why: '點到了不該點的零件(' + spec.avoid + ')' }
  return { x, y }
}
window.__snap = () => {
  const q = (s) => document.querySelector(s)
  return {
    closed: !q('#sources[data-state="open"]'),
    reached: [...(window.__reached ?? [])].sort(),
    log: JSON.parse(JSON.stringify(window.__log)),
    fieldOpen: document.querySelectorAll('[data-gate-field] [aria-expanded="true"]').length,
    poppers: [...document.querySelectorAll('[data-radix-popper-content-wrapper]')].filter((w) => !w.querySelector('#sources') && !w.querySelector('[role="tooltip"]')).length,
    treeExpanded: q('[data-gate="tree"] [data-tree-chevron]')?.getAttribute('aria-expanded') ?? null,
    focused: document.activeElement?.getAttribute('aria-label') ?? null,
    dtExpanded: q('[data-gate^="dt-"] [data-dt-expander]')?.getAttribute('aria-expanded') ?? null,
    dtEditors: document.querySelectorAll('[data-gate^="dt-"] input, [data-gate^="dt-"] textarea').length,
    dtCursor: q('[data-gate^="dt-"] [data-data-table-outer]')?.getAttribute('data-escape-layer') === 'self',
    active: document.activeElement?.getAttribute('aria-label') ?? null,
    typed: document.activeElement?.value ?? null,
    caret: document.activeElement?.selectionStart ?? null,
    enterPicked: (window.__log.pick ?? []).length - (window.__beforeKeys ?? 0),
    dtSort: q('[data-gate="dt-sort"] [role="columnheader"]')?.getAttribute('aria-sort') ?? null,
    navActive: [...document.querySelectorAll('[data-gate="nav"] [data-active="true"]')].map((n) => n.textContent === '首頁' ? 'home' : 'contract').join(),
    slotPopover: !!document.querySelector('[data-gate-slot-popover]'),
    focusIn: document.activeElement?.closest('[data-gate-field]')?.dataset.gateField ?? null, // 焦點在哪一格欄位裡(不看讀屏名稱:Field 裡的控件名字在標籤上)
    fieldErrors: document.querySelectorAll('[data-gate-field] [data-error]').length,
    modal: [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter((d) => !d.closest('[data-radix-popper-content-wrapper]') && d.getBoundingClientRect().width > 0).length,
  }
}
createRoot(document.getElementById('root')).render(<TooltipProvider><main id="ready"><Scene /></main></TooltipProvider>)
`

const frames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))))))
const waitSourcesOpen = (page, id) => page.waitForSelector('#sources[data-state="open"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:「來源」浮層一開始就沒開`) })

async function runChecks(page) {
  const checks = []
  for (const [id, row] of Object.entries(ROWS)) {
    await page.mouse.move(2, 2)
    await page.evaluate(() => window.__scene(null))
    await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
    await page.evaluate((name) => window.__scene({ name }), row.scene)
    await page.waitForSelector('#stage', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:場景 ${row.scene} 沒有畫出來`) })
    // 場景自己一掛上就開的浮層(AgentPanel 歷史清單 defaultHistoryOpen)會把焦點搬進去、讓「來源」以「焦點移出」關掉 —— 等場景穩定後再開一次「來源」
    await untilSettled(page, `${id}:換場景`)
    await page.evaluate(() => window.__openSources())
    await waitSourcesOpen(page, id)
    await frames(page)
    if (row.pre === 'open-search') {
      // 前置:先點欄位打開選單(「來源」因此關),再把「來源」打開 —— 兩個浮層同時開著,才量得到「點搜尋框」
      const at = await page.evaluate(() => window.__locate({ sel: '[data-gate-field="tags-search"] [role="combobox"]' }))
      if (at.why) throw new InstrumentError(`${id}:前置 ${at.why}`)
      await page.mouse.click(at.x, at.y)
      await page.waitForFunction(() => document.querySelectorAll('[data-gate-field="tags-search"] [aria-expanded="true"]').length === 1, null, { timeout: WAIT_CAP_MS })
        .catch(() => { throw new InstrumentError(`${id}:前置點欄位沒打開選單`) })
      // 框裡先有字(能打字的多選:有字時點欄位不關、沒字切換 —— 這一列量的是「有字」那一格)
      await page.keyboard.type('a')
      await page.waitForFunction(() => document.querySelector('[data-gate-field="tags-search"] input[aria-autocomplete="list"]')?.value === 'a', null, { timeout: WAIT_CAP_MS })
        .catch(() => { throw new InstrumentError(`${id}:前置打的字沒進欄位內搜尋框`) })
      await page.evaluate(() => window.__openSources())
      await waitSourcesOpen(page, id)
      await frames(page)
    }
    if (row.pre === 'open-slot') {
      // 前置:先點欄位裡的那顆鈕打開它的浮層,再把「來源」打開
      const at = await page.evaluate((name) => window.__locate({ sel: `[data-gate-field] button[aria-label="${name}"]` }), row.opener)
      if (at.why) throw new InstrumentError(`${id}:前置 ${at.why}`)
      await page.mouse.click(at.x, at.y)
      await page.waitForSelector(row.target.sel, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:前置點了那顆鈕,浮層沒打開`) })
      await untilSettled(page, `${id}:打開欄位裡的浮層`)
      await page.evaluate(() => window.__openSources())
      await waitSourcesOpen(page, id)
      await frames(page)
    }
    if (row.pre === 'type-link') {
      // 前置:在網址欄打一段不是網址的字(× 才出現;離開欄位就會變紅框)
      await page.focus('[data-gate-field="tip-link"] input')
      await page.keyboard.type('abc')
      await page.waitForSelector(row.hover.sel, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:前置打了字,× 沒出現`) })
      await page.evaluate(() => window.__openSources())
      await waitSourcesOpen(page, id)
      await frames(page)
    }
    if (row.pre?.type) {
      // 前置:先打一個字,焦點握在打字的地方(「來源」因此關),再把「來源」打開
      await page.click(row.pre.type)
      await page.keyboard.type('a')
      await page.waitForFunction(() => document.activeElement?.value === 'a', null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:前置打的字沒進去`) })
      await untilSettled(page, `${id}:打了字`)
      await page.evaluate(() => window.__openSources())
      await waitSourcesOpen(page, id)
      await frames(page)
    }
    // Radix 在浮層打開後的下一個 timer 才開始聽 document 的 pointerdown(dismissable-layer 原始碼 setTimeout 0)—— 等影格再點(上方 frames)
    if (row.hover) {
      const h = await page.evaluate((spec) => window.__locate(spec), row.hover)
      if (h.why) throw new InstrumentError(`${id}:滑過的目標 ${h.why}`)
      await page.mouse.move(h.x, h.y)
      if (row.target.tip) await page.waitForSelector(row.target.sel, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:滑過之後提示沒出現`) })
      await frames(page)
    }
    const at = await page.evaluate((spec) => window.__locate(spec), row.target)
    if (at.why) throw new InstrumentError(`${id}:${at.why}`)
    await page.evaluate(() => {
      window.__log = {}
      window.__reached = new Set()
      if (!window.__listening) {
        window.__listening = true
        for (const type of ['pointerup', 'mousedown', 'mouseup', 'click']) document.addEventListener(type, () => window.__reached?.add(type))
      }
    })
    if (row.target.tip) await page.mouse.move(at.x, at.y, { steps: 4 }) // 沿路移進提示(一步跳過去,提示會先收掉)
    if (row.target.drag) {
      await page.mouse.move(at.x, at.y)
      await page.mouse.down()
      await page.mouse.move(at.x + row.target.drag[0], at.y + row.target.drag[1], { steps: 4 })
      await page.mouse.up()
    } else await page.mouse.click(at.x, at.y)
    // 新版要等 click 之後的 setTimeout 0 才關;等到「來源」關了,或 1 秒內沒關(沒關就是結果,不是儀器失效)
    await page.waitForFunction(() => !document.querySelector('#sources[data-state="open"]'), null, { timeout: 1000 }).catch(() => {})
    // 宿主「不該做的事」(開選單、選列、切兩次)都在這一下 click 的同步派發與下一次 render 裡發生 —— 等畫面停下(含排隊中的計時器)再看;
    // 「該做的事」若是延後出現(對話框),最多再等 1 秒
    await untilSettled(page, `${id}:點一下`)
    if (row.composing) await page.evaluate(() => { const p = KeyboardEvent.prototype; window.__composing = Object.getOwnPropertyDescriptor(p, 'isComposing'); Object.defineProperty(p, 'isComposing', { configurable: true, get: () => true }) }) // 組字中的按鍵:真的輸入法自動化開不出來,只換這一個欄位
    if (row.press) { await page.evaluate(() => { window.__beforeKeys = (window.__log.pick ?? []).length }); for (const key of row.press.split(' ')) { if (!key.startsWith('hold:')) { await page.keyboard.press(key); continue } for (let i = 0; i < 12; i++) await page.keyboard.down(key.slice(5)); await page.keyboard.up(key.slice(5)) } await untilSettled(page, `${id}:按 ${row.press}`) }
    if (row.composing) await page.evaluate(() => Object.defineProperty(KeyboardEvent.prototype, 'isComposing', window.__composing))
    if (row.then) { await page.keyboard.type(row.then); await untilSettled(page, `${id}:接著打字`) }
    let s = await page.evaluate(() => window.__snap())
    for (const end = Date.now() + 3_000; !(row.ok(s) && s.closed) && Date.now() < end;) { await page.waitForTimeout(50); s = await page.evaluate(() => window.__snap()) } // 固定等待:輪詢間隔,等的是「外層收了、裡層照規格」
    // 滑桿按下時擋瀏覽器預設(@radix-ui/react-slider onPointerDown 的 preventDefault),瀏覽器就不派 mousedown / mouseup —— 不是被攔下
    const reachedAll = ['click', ...(row.noMouse ? [] : ['mousedown', 'mouseup']), 'pointerup'].every((t) => s.reached.includes(t))
    const pass = s.closed && reachedAll && row.ok(s)
    checks.push({ id, kind: row.control ? 'control' : 'contract', title: `${row.title};「來源」關、${row.noMouse ? 'pointerup 與 click' : '四個事件'}到 document`, pass, detail: s })
  }
  return checks
}

async function runVariant(page, label, mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'inner-click-outside-dismiss-harness.tsx', mutate })
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: STYLE })
    const checks = await runChecks(page)
    if (pageErrors.length) throw new InstrumentError(`頁面例外:${pageErrors.join(' | ')}`)
    return { label, checks }
  } finally {
    dispose()
  }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(17)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    if (!c.pass) {
      const { log, ...rest } = c.detail
      console.log(`      實得:${JSON.stringify(rest)} 紀錄:${JSON.stringify(log)}`)
    }
  }
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
const verdictRedLine = (red) => `\n✗ 浮層開著時點元件裡的零件:${red.length} 條不符(${red.join(' / ')})—— SSOT item-anatomy.spec.md「suffix 可以塞什麼」Inline Action 列`

/**
 * 靜態盤點:DS 原始碼(不含 stories)裡每一處 `stopPropagation()` 都要在這張表、數目逐檔相等 —— 多一處 = 新的擋冒泡(紅,先照 pressLandedOnInner
 * 改由宿主略過;真有理由就加進表並寫理由),少一處 = 表要跟著收(紅,免得表留著空位讓之後的新增不被發現)。
 * 判定逐處讀過(2026-12-04,BL-214 同族盤點):下列都不是「點子元件時不讓宿主接到 click」那一型。
 */
const ALLOWED_STOPS = {
  'components/AgentPanel/agent-panel-fab.tsx': { n: 1, why: '拖曳放開後吞掉那一下 click(onClickCapture):那一下是拖曳、不是點擊,不該被任何人當成點擊(含「點外面關閉」)' },
  'components/ContextMenu/context-menu.tsx': { n: 1, why: '長按開出選單後吞掉放開那一下 click(handleClickCapture):同上,那一下是長按' },
  'components/TreeView/tree-view.tsx': { n: 1, why: '拖過之後放開(含按 Esc 取消後才放開)吞掉那一下 click(onClickCapture):同上,那一下是拖曳' },
  'components/Button/button.tsx': { n: 1, why: '停用 / 忙碌的鈕(aria-disabled,可聚焦)擋掉 click = 同原生 disabled 的控件不派發 click(HTML 規格 form-control-infrastructure「disabled」)' },
  'lib/focusable-disabled.ts': { n: 1, why: '同上(blockActivation,可聚焦的停用控件)' },
  'components/DropdownMenu/dropdown-menu-own-element.tsx': { n: 2, why: '選單項包使用端自己的連結或按鈕:停用時擋掉裡面那一顆的 click(同上);按在裡面那一顆時改由選單項按一次(relay 對那一列再派一次會冒泡的 click,document 照樣收得到),不擋就選兩次' },
  'patterns/resize-handle/resize-handle.tsx': { n: 2, why: 'pointerdown 隔離只在 consumer 開 isolatePointerDown(DataTable 欄寬:不讓 dnd-kit 欄位拖曳搶到;拖把手不是點擊)+ 鍵盤(←/→ 不冒泡到排序 / 欄位拖曳)' },
  'components/SelectMenu/select-menu-load-error.tsx': { n: 1, why: '鍵盤(清單寫著載入失敗時的 Tab / Shift+Tab,routeTabToRetry:不讓 Radix FocusScope 再繞回第一格):不是 click' },
  'components/Calendar/calendar-event-piece.tsx': { n: 1, why: '鍵盤(onKeyDown):不是 click' },
  'components/Calendar/calendar-month-keyboard.ts': { n: 4, why: '鍵盤(月格方向鍵 / Enter / F2、週數鈕的方向鍵 BL-004):不是 click' },
  'components/Calendar/calendar-time-grid.tsx': { n: 4, why: '鍵盤(時間格方向鍵 / Enter):不是 click' },
  'components/Coachmark/coachmark.tsx': { n: 1, why: '鍵盤(onKeyDown):不是 click' },
  'components/DataTable/data-table.tsx': { n: 1, why: '鍵盤(編輯中的 Tab,handleEditTab):不是 click' },
  'lib/overlay-scroll-handoff.ts': { n: 1, why: '滾輪(wheel,指標在捲軸上、那一下已接去捲背景時):不讓 Radix 在 document 上又捲浮層自己的清單,不然兩邊一起動;不是 click' },
  'lib/overlay-escape.ts': { n: 2, why: '鍵盤(Esc 只給最上面一層接、同一下不重送兩次):不是 click' },
  'lib/overlay-anchor-visibility.ts': { n: 1, why: '鍵盤(guardUnseenKeys,BL-1234:開啟者被捲走、浮層看不到時,按鍵只把開啟者捲回畫面,不往裡送):不是 click' },
  'lib/toast-focus.ts': { n: 1, why: '焦點事件(focusin / focusout,modal 開著時讓鍵盤進得了通知清單):不是 click' },
}
const STOP_LINE = /\bstopPropagation\(\)/
const isCommentLine = (line) => /^\s*(\/\/|\*|\/\*)/.test(line)
const countStops = (src) => src.split('\n').filter((l) => STOP_LINE.test(l) && !isCommentLine(l)).length
function stopInventoryProblems(srcDir) {
  const problems = []
  const found = {}
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name)
      if (entry.isDirectory()) { if (entry.name !== 'node_modules') walk(p); continue }
      if (!/\.(ts|tsx)$/.test(entry.name) || /\.stories\.tsx$/.test(entry.name)) continue
      const n = countStops(readFileSync(p, 'utf8'))
      if (n) found[relative(srcDir, p).split(sep).join('/')] = n
    }
  }
  walk(srcDir)
  if (!Object.keys(found).length) problems.push('盤點一處都沒找到 —— 掃描本身壞了(表裡至少有鍵盤那幾處)')
  for (const [file, n] of Object.entries(found)) {
    const allowed = ALLOWED_STOPS[file]?.n ?? 0
    if (n > allowed) problems.push(`${file}:${n} 處 stopPropagation(),表裡只准 ${allowed} 處 —— 新的擋冒泡改由宿主略過(lib/pointer-press.ts pressLandedOnInner),真有理由才加進 ALLOWED_STOPS`)
  }
  for (const [file, { n }] of Object.entries(ALLOWED_STOPS)) {
    if ((found[file] ?? 0) < n) problems.push(`${file}:表裡准 ${n} 處、實際 ${found[file] ?? 0} 處 —— 表要跟著收`)
  }
  return problems
}

/** 靜態:每個突變宣告的列存在、契約列每一條都被某個突變宣告會紅(分片時每片只跑部分突變,覆蓋在這裡驗) */
function declaredCoverageProblems() {
  const problems = []
  const contractIds = Object.entries(ROWS).filter(([, r]) => !r.control).map(([id]) => id)
  const declared = new Set()
  for (const m of MUTANTS) for (const id of m.expectRed) {
    if (!(id in ROWS)) problems.push(`${m.id}:宣告會紅的 ${id} 不在判定表`)
    else if (ROWS[id].control) problems.push(`${m.id}:宣告對照列 ${id} 會紅 —— 對照列必須全程綠`)
    declared.add(id)
  }
  const uncovered = contractIds.filter((id) => !declared.has(id))
  if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變宣告會讓它紅 —— 它的綠燈是零證據`)
  return problems
}

// 靜態盤點(不用瀏覽器,先跑):紅了照樣跑完瀏覽器那段,結束碼 1
const inventory = stopInventoryProblems(dsSourceDir(SOURCE_ROOT))
if (SELFTEST) {
  // 盤點的對照組:多插一處擋冒泡要多數到 1、註解行不算
  const probe = 'const a = 1\n'
  if (countStops(probe + 'onClick={(e) => { e.stopPropagation(); go() }}\n') !== 1 || countStops(probe + '  // e.stopPropagation()\n   * e.stopPropagation()\n') !== 0) inventory.push('盤點量具:插一處擋冒泡沒數到、或把註解數進去 —— 盤點不可信')
}
console.log(`── 擋冒泡盤點(${Object.keys(ALLOWED_STOPS).length} 個檔有准許的例外)──`)
if (inventory.length) { for (const p of inventory) console.log(`  ✗ ${p}`); process.exitCode = 1 } else console.log('  ✓ DS 原始碼的 stopPropagation() 逐檔與 ALLOWED_STOPS 相等')

const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS, NAV_END_FEW] })
/**
 * 基準與突變排同一個佇列,分幾個瀏覽器同時跑(`--lanes=<n>`);每一件自己重新打包、重新載入頁面,彼此不相干。
 * 預設是共用值的兩倍:這支幾乎都在等版面靜止與計時器,4 個瀏覽器同時跑時 4 核還閒著約八成(2026-12-25 實量)。
 */
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 2)
/** 判定與對照組的每個分頁都一樣開:互動之前就裝計時器帳本,untilSettled 才看得到排隊中的計時器 */
const openPage = async (b) => {
  const page = await (await b.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' })).newPage()
  await installPendingTimerLedger(page, { currentDocument: true })
  return page
}
const mutantLanes = pageLanes({
  launch: () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }),
  openPage,
})

let browser
try {
  const rootLabel = `${SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT}(@radix-ui/react-popover ${versions.popover ?? '?'} / react-dismissable-layer ${versions.layer ?? '?'} / react ${versions.react ?? '?'})`
  if (!versions.popover || !versions.layer || !versions.react) throw new InstrumentError(`這棵樹解析不到 Radix / React 版本(popover ${versions.popover} / dismissable-layer ${versions.layer} / react ${versions.react})`)
  if (!SELFTEST) {
    browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
    const result = await runVariant(await openPage(browser), `原始碼 = ${rootLabel}`, null)
    report(result)
    const red = redIds(result.checks)
    if (red.length) { console.log(verdictRedLine(red)); process.exitCode = 1 } else console.log(`\n✓ 浮層開著時點元件裡的零件:${result.checks.length} 條全綠(含 ${result.checks.filter((c) => c.kind === 'control').length} 條對照)`)
  } else {
    // 基準(= 一趟完整判定)與宣告覆蓋只在第 0 片跑(同 job 其他閘的做法:同一個 commit,其他片的突變紅燈歸因靠第 0 片的基準全綠)
    const problems = []
    const withBaseline = !SHARD || SHARD.k === 0
    if (withBaseline) problems.push(...declaredCoverageProblems())
    const mine = VERSION_DEPENDENT ? MUTANTS.filter((m) => m.versionDependent) : MUTANTS.filter((m, i) => !SHARD || i % SHARD.n === SHARD.k)
    if (VERSION_DEPENDENT && versions.deferOutside == null) throw new InstrumentError('這棵樹讀不出 Popover 是否延到 click 才判點外 —— 版本相依突變該紅哪幾列無從決定')
    const announceShard = () => { if (SHARD) console.log(`\n· 分片 ${SHARD.k}/${SHARD.n}:跑 ${mine.length} / ${MUTANTS.length} 個突變(${mine.map((m) => m.id).join(', ')})`) }
    if (!withBaseline) announceShard()
    const baselineLabel = `現行原始碼(selftest 基準 = 一趟完整判定,必須全綠)= ${rootLabel}`
    await runLanes({
      items: withBaseline ? [null, ...mine] : mine, lanes: LANES, ...mutantLanes, // null = 基準(原始碼不動)
      run: (m, { page }) => (m
        ? runVariant(page, `突變 ${m.id}:${m.what}`, mutantFor(SOURCE_ROOT, m.file, m.apply))
        : runVariant(page, baselineLabel, null)),
      onResult: (result, m) => {
        if (!m) {
          report(result)
          const red = redIds(result.checks)
          if (red.length) { console.log(verdictRedLine(red)); problems.push(`現行原始碼本身就紅(${red.join(' / ')}),突變的紅燈無法歸因`) }
          announceShard()
          return
        }
        report(result)
        const red = redIds(result.checks)
        const want = [...m.expectRed].sort()
        const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
        if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
        if (!red.length && want.length) problems.push(`${m.id}:一條都沒紅 —— 量具看不到這個根因`)
        if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
      },
    })
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(VERSION_DEPENDENT
        ? `\n✓ selftest(版本相依):基準全綠,${mine.map((m) => `${m.id} 紅 [${m.expectRed.join(', ') || '無'}]`).join(';')}(這棵樹 popover ${versions.popover}、${versions.deferOutside ? '延到 click 才判點外' : '按下當下判點外'}、react ${versions.react});其餘突變由完整 selftest 驗`
        : `\n✓ selftest:${mine.length} 個根因突變各自剛好紅了該紅的列(全部 ${MUTANTS.length} 個突變宣告涵蓋契約 ${Object.values(ROWS).filter((r) => !r.control).length} 條),對照列全程綠 —— 量具會紅`)
    }
  }
} catch (error) {
  if (error instanceof InstrumentError) {
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    process.exitCode = 1
  } else throw error
} finally {
  await browser?.close()
}
// 盤點的紅印在最前面,執行器的日誌只留最後幾行 —— 結尾再說一次,不然只看得到「突變都剛好紅」卻結束碼 1
// (2026-12-24 夜間整套 run 51499207979 就這樣,根因要另外重跑才找到)。
if (inventory.length) console.log(`\n✗ 擋冒泡盤點 ${inventory.length} 筆不符(逐筆在最前面),這一趟結束碼 1;第一筆:${inventory[0]}`)
