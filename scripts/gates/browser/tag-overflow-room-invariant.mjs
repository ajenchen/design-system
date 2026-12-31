#!/usr/bin/env node
// @font-independent: 每一格都拿當下量到的標籤寬、「+N」寬與空位算放不放得下,不假設字多寬;Combobox 填滿寬欄位另外逐 0.25px 掃過各種放得下 / 放不下的寬度,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#單行溢出 「以量測為基礎:計算可用寬度,依序放入 Tag,放不下的隱藏。**每一個輸入都量真的,不猜**」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#欄位內搜尋框的寬度 「只有一顆也一樣讓位」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#禁止事項 「Tag 不可被外層 overflow-hidden 裁掉邊框——Tag 自身 shrink + 內部文字 truncate」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#單行溢出 「收了幾個都一樣跟外層要「全部露出來」的寬,分到多寬就露幾個、露幾個不改寬」
 * @implements packages/design-system/src/components/Tag/tag.spec.md#邊界案例 「畫面上有「…」就有全文、也多一個 Tab 停點,差不到 1px 也一樣;沒有「…」就都沒有」
 * @gate-contract
 *   保證: 單行 Tag 列(Combobox 文字標籤的檢視 / 唯讀 / 編輯態、PeoplePicker 標籤模式、DataTable 多選格、依內容寬的欄位、AgentPanel 附件列)
 *        **每一格畫出來的畫面**都不會「還有空位卻顯示 +N」,也不會畫出數字對不上的樣子(看得見的 Tag + N ≠ 總數、Tag 全收了卻沒有 +N)——
 *        兩種時序都量:一般(點擊後瀏覽器照常插畫格)與強制「點擊與 React 補畫之間沒有畫格」(React 排程訊息改在同一個工作裡跑;
 *        user 遠端隔離機器、Safari、Firefox 走的就是這條),頁面載入與點進編輯兩段都逐格看,不只看最後停下的樣子;
 *        另有兩段改容器寬逐格看:填滿寬欄位的寬度掃描(0.25px 一步,抓「+N」字寬不同造成的邊界窗)、依內容寬欄位的父層 192 → 400 → 120 → 400px(空間回來要放回去)。
 *        縮放中決定(2026-11-29 BL-040):同一個填滿寬欄位在每個門檻往上 0 / 1 / 2 / 4px,祖先 scale(.95) 中改寬、拿掉縮放後顯示的 = 不縮放時
 *        (Dialog / Popover 開場 zoom-in-95 時量畫面上的寬會多收;--selftest (4) 量法換回畫面上的寬必紅)。
 *        標籤不被切:上面每一則範例的每一個欄位(單行只有一顆 / 多顆 / 換行 / 單選標籤,含 AgentPanel 附件列)在原寬、200、122px,
 *        原字與 24 個字的長字下,看得見的標籤右緣都不超出裝它的那一列、也不壓到同一列的圖示 —— 放不下由標籤自己縮、字省略。
 *        選單列行尾的標籤照它自己的規矩(2026-12-27):同樣三種寬、兩種字,名字先讓、標籤不先截字,名字還有寬時標籤不超出那一列,也不壓到名字與圖示。
 *        單行只有一顆的可以用到那一列的內距右緣(真的會裁掉它的地方)、離圖示 4px 為止;唯讀用到離外框 4px(BL-1356)。多 1px 就紅。
 *        只有一顆也讓位(BL-931):欄位內搜尋、只留一顆標籤、欄寬 122px —— 沒打字時標籤在、插入點看得見;打一個字,字看得全;字刪光標籤回來。
 *        很多個多選欄位一起量(2026-12-26):放 2 個與 20 個,瀏覽器排版的次數一樣多(原始碼打包,不看建置)。四種:標籤在左、整組對齊的 `FieldGroup` 掛上(填滿寬、依內容寬各一);
 *        同一組改寬;表格格子掛上時同頁有一張寬隨內容變的小表單(小表單退回一個一個量,不連累表格)。
 *        有「…」⇔ 有全文(2026-12-27):十個字串 × 兩種大小,標籤最寬從「剛好放得下」少 2px 到多 2px 每 0.25px 一格,頁面縮放 100% / 80% / 110%、放大動畫中(scale .95)、從 0 開始放大時掛上的(scale 0,差 1.5px 以上才看)——
 *        放不下的每一格都多一個 Tab 停點(滑過就有全文),放得下的一格都沒有。
 *        瀏覽器字級不是 16(2026-12-27):字級 16 / 18 / 20 / 24 × 欄寬 160 / 320,單選、多選標籤、多人(標籤與多人另加停用、唯讀;唯讀沒有箭頭,看標籤那一格)的箭頭離外框右緣一樣遠(外框 1px + 0.75rem),
 *        輸入盒 160 到 700px 每 3px 一種寬,附件列的「+N」不超出內緣;寫死寬的多人欄(字級 20 寬 160 五位、字級 24 寬 232 八位)全部露出來;重新掛上、開著時才改字級都一樣。
 *        輸入盒拖窄再放寬(2026-12-27):同一個輸入盒 640 → 100 → 300 → 640px,附件列每一步露幾個都跟用那個寬重新打開相同。
 *   紅: 任一格畫面違反 → 點名 story / 格子 / 第幾格 / 看得見幾顆 / +N / 空位多寬 / 下一顆要多寬,exit 1。
 *        建置裡有單行 Tag 列、卻不在 `STORIES` 清單裡的 story → 紅(清單漏了;清單只是「這些一定要有 Tag 列」的釘子,不是取樣)。
 *        0fe34e2e(修前)實跑:DataTable「專案排程全功能整合」標籤格 RDM-101 / RDM-105 點進編輯 —— 一般時序先畫一格空白、再畫「+2」才變對;
 *        強制時序停在「+2」(兩顆其實都放得下 / backend 放得下)。
 *        2026-10-13 第一版修法(「+N」寬取最壞情況、不看外框父層)實跑 39 格紅:寬度掃描在空位 143.00–144.45px 那幾格顯示「+2」(其實 Electronics +1 要 142.50px);
 *        窄容器 192 → 400px 停在「Electronics +2」、120 → 400px 停在「+3」;DataTable 全功能範例 RDM-104 / 112 / 120 標籤格一載入就是「1 顆 +2」
 *        (空位 102.81px,多放一顆連「+1」只要 102.20px —— 舊判定拿現在的「+2」寬估,這三格也一直是綠的)。
 *   綠: 全部畫面都符合。--selftest:(1) 判定表 —— 正確形狀必綠、空白格 / 數字錯 / 有空位卻 +N(含「+N」字寬不同的邊界、收起數跨位數)必紅、缺量測必判儀器失效;
 *        (2) 真對照組 —— 在修好的建置上,RDM-101 編輯格疊一份修前那個畫面(Tag 區複製一份:收掉 backend、「+1」改成「+2」),逐格取樣必須在那一格紅;
 *        (3) 強制時序真的生效(被改走同一個工作的排程訊息 > 0),沒生效 = 儀器失效,不是綠。
 *        (5) 標籤改回不能縮(`flex-shrink: 0`,修前寫法)→ 只有一顆、換行、單選三種各自必紅(2026-12-23 修前 122px 時只有一顆的 18 顆切掉 15 顆);
 *            只有一顆的再多用 1px → 必紅。選單列行尾:名字不讓、名字和標籤一起縮、標籤脫離那一列的排版 → 三種各自必紅。
 *        (6) 打了字還當成沒打(量尺藏掉,量尺的字也讀成空的)→ 標籤照樣留著、不替字讓位,「打了字」那一步必紅(39f4f5f28 修前實跑:122px 時輸入框寬 0,打什麼都看不到)。
 *        (7) 掛上各算各的、掛上時外層貼齊內容的各算各的、改寬各算各的 → 各自剛好那幾種的排版次數跟著變多,必紅。
 *        (8) 量法換回整數、從 0 放大時照樣用畫面尺寸比、容差拿掉 → 前兩個漏、最後一個多冒,各自必紅。
 *        (9) 收起時抵銷的間隔改回直接記量到的 px → 可編輯的標籤與多人在字級 18 / 20 / 24 必紅;寫死的 4px 也拿去換算 → 停用、唯讀的標籤在 20 / 24 必紅;附件列的間距跟著字級放大 → 只有附件列紅;箭頭前的間隔寫死 8 → 只有寫死寬的多人欄紅。各自剛好那幾種。
 *        (10) 附件列那一格只記最窄的那一次 → 輸入盒拖窄之後放寬也露不回來,必紅。
 *        story 沒渲染 / 等不到靜止 / 一格都沒取樣到 / 找不到要量的格子 / 清單裡的 story 沒有 Tag 列 / 掃描沒看到預期的三種狀態
 *        = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過。
 *
 * owner:`packages/design-system/src/components/Combobox/combobox.spec.md`「單行溢出」(useOverflowCount);
 *   根因與修法:待辦 Q1(2026-10-13 user「…標籤,預設選了 backend spike 的 table cell,一點下去會直接變成+2,但明明空間還足夠…」)、K6(依內容寬縮成只剩 +N)。
 *
 * 看哪些 story(NO-SAMPLE):建置的 index.json 裡,story 檔的 import 圖會走到 `OverflowIndicator/overflow-tag-list.tsx` 的**全部** story
 *   (靜態的上界:沒 import 到就不可能畫出這條列;「標籤被切」另加兩則單選標籤的範例);一般時序逐則開、逐格判,有 Tag 列的就是成員。成員必須都在 `STORIES` 裡、`STORIES` 裡的必須都有 Tag 列;
 *   強制時序只重跑成員。
 *
 * 量法(頁面端,init script 從文件一開始就掛):
 *   - 找 Tag 列:`[data-overflow-list]` 底下一排 `div`(最後一個是「+N」那一格,其餘每格一顆 Tag),至少一格裡有 `[data-tag-root]`。修前修後同一個結構。
 *   - 取樣點 = 每一格的 ResizeObserver 回呼(每個 rAF 新建一個觀察 <html> 的 observer:它是最晚建立的,回呼排在元件自己的 observer 之後、
 *     畫面之前 —— 量到的就是這一格要畫的樣子;只用 rAF 會看到「元件還沒在同一格改正之前」的 DOM,造成假紅)。
 *   - 每格每列記:總數、看得見幾顆(wrapper 沒 hidden 且 Tag 有寬)、「+N」看不看得見與數字、空位 = 可放 Tag 的右界 − 最後一顆看得見的 Tag 右緣
 *     (右界 = 容器內容右緣;依內容寬的欄位加上「欄位還能長多寬」;欄位內搜尋框的量尺另扣;同一列裡不是 Tag 的東西(唯讀箭頭)擋住的地方不算)、
 *     被收起的 Tag 的自然寬(複製一份放在同一個容器裡、絕對定位看不見,量完即刪)、多放一顆時「+N」會顯示的那個數字的真寬
 *     (複製「+N」那一格、把字改成「+(收起數 − 1)」再量 —— 數字的字寬不一樣,不能拿現在這個數字代替)。只在狀態變了時記一筆。
 *   - 強制時序:MessageChannel 的 postMessage 改成 queueMicrotask(與調查用的 fast-machine.js 同一招),從文件一開始到結束都生效。
 *
 * 用法:node scripts/gates/browser/tag-overflow-room-invariant.mjs [--build=storybook-static] [--selftest] [--only=normal|forced]
 */
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync, existsSync, statSync } from 'node:fs'
import ts from 'typescript'
import { closeBrowserBetweenRounds, launchBrowser, openStory, requireStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError, INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'
import { bundleDsHarness, compileDsCss, InstrumentError, mountHarness, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { SUBPIXEL_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
const ONLY = arg('only', '')
const SETTLE_FRAMES = 10 // 與其他瀏覽器閘同值(named-constant-drift 閘:同名常數不得有第二個值)
/** 空位要比下一顆多出這麼多才算「放得下」(px):只吃次像素,不吃真的版面差 */
const ROOM_TOLERANCE_PX = SUBPIXEL_TOLERANCE_PX
/** 一段觀測窗至少要取樣到幾格,否則儀器失效 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「下限 5 格(位置是 AI 推導)」
const MIN_FRAMES = 5

export const ROADMAP = 'design-system-components-datatable-展示--roadmap-all-in-one'
/** DataTable「專案排程全功能整合」標籤欄:RDM-101 = backend + spike(編輯時 backend + +1)、RDM-105 = backend + qa(兩顆都放得下) */
export const ROADMAP_CELLS = Object.freeze(['RDM-101:tags', 'RDM-105:tags'])
/** 有單行 Tag 列的 story(釘子:每一則都必須找得到至少一條 Tag 列,找不到 = 儀器失效)。**完整性由閘自己驗**:
 *  一般時序把 import 圖走得到 OverflowTagList 的 story 全部開一次,有 Tag 列卻不在這裡的 → 紅(改了範例就要一起改這張清單)。 */
export const STORIES = Object.freeze([
  ROADMAP,
  'design-system-components-datatable-展示--roadmap-perf-budget',
  'design-system-components-datatable-展示--inline-edit',
  'design-system-components-datatable-展示--filter-panel-states',
  'design-system-components-combobox-展示--modes',
  'design-system-components-combobox-展示--modes-remove-focus-contract',
  'design-system-components-combobox-展示--size-alignment',
  'design-system-components-combobox-展示--search',
  'design-system-components-combobox-展示--searchable',
  'design-system-components-combobox-展示--inline-search-focus-contract',
  'design-system-components-combobox-展示--field-keys-contract',
  'design-system-components-combobox-展示--value-loading',
  'design-system-components-combobox-展示--remote-search',
  // 2026-11-27(fbug F4-2):「選項前綴:工作項類型」兩個多選欄位(類型 / 狀態)都是單行 Tag 列。同族 select / dropdownmenu 的 option-prefix 沒有 Tag 列
  'design-system-components-combobox-展示--option-prefix',
  'design-system-components-combobox-展示--unrestricted-option',
  'design-system-components-combobox-展示--unrestricted-contract',
  'design-system-components-combobox-展示--unrestricted-off-inert',
  'design-system-components-combobox-展示--in-data-table',
  // 分組與浮層寬度(2026-11-26 ufc 新增範例;多選那一欄有一條單行 Tag 列)
  'design-system-components-combobox-展示--groups-and-min-width',
  'design-system-components-combobox-設計規格--overview',
  'design-system-components-combobox-設計規格--inspector',
  'design-system-components-combobox-設計規格--size-matrix',
  'design-system-components-combobox-設計規格--state-behavior',
  'design-system-components-combobox-設計規格--tag-layout-probe',
  'design-system-components-combobox-設計原則--usage-guidance',
  'design-system-components-combobox-設計原則--wrap-rule',
  'design-system-components-peoplepicker-設計原則--usage-guidance',
  // 依內容寬的多選文字標籤(K6):三顆放得下 / 窄容器放不下
  'design-system-components-field-展示--inline-search-yield-width-contract',
  // 純顯示齊標籤的量測錨點(fields FL-pc4,C1 甲;test-only)—— 純顯示一覽裡的多選欄位有單行 Tag 列(垂直、水平兩種標籤位置各一條)
  'design-system-components-field-展示--view-alignment-contract',
  // 四種模式並排:可編輯、唯讀、停用、檢視的「標籤」都是多選 Combobox,各有一條單行 Tag 列
  'design-system-components-field-展示--value-instead-of-control',
  // AgentPanel 輸入盒附件列(與 Combobox 同一份 OverflowTagList)
  'design-system-components-agentpanel-展示--attachments',
  'design-system-components-agentpanel-展示--resizable-width',
  'design-system-components-agentpanel-設計規格--attachment-room',
  // 內部元件層(OverflowIndicator 的 Combobox 範例、SelectMenu 多選)—— 2026-10-13 第一次用 import 圖上界全掃時才找到
  'design-system-internal-overflowindicator-展示--combobox-tag-overflow',
  'design-system-components-selectmenu-展示--multi-select',
  'design-system-components-selectmenu-展示--space-toggles-multiple',
])
/** 寬度掃描(填滿寬):Electronics 105.48 + Food,「+2」34.97 /「+1」33.02px —— 第一版修法在容器 207.5–209.25px 顯示「+2」(其實 Electronics +1 放得下) */
export const SWEEP = Object.freeze({ story: 'design-system-components-combobox-展示--field-keys-contract', label: '商品分類(浮層內搜尋,可清空)', from: 250, to: 100, step: 0.25 })
/** 放在貼齊內容的外層裡的欄位:外面的寬改來改去,空間回來就要放回去(K6;第一版修法 192 → 400 停在「Electronics +2」、120 → 400 停在「+3」) */
export const HUG_RESIZE = Object.freeze({ story: 'design-system-components-field-展示--inline-search-yield-width-contract', label: '商品類別(依內容寬,窄容器)', widths: [192, 400, 120, 400], allFitAt: 400 })
/** 看哪些 story 的上界:import 圖走得到這個檔(OverflowTagList 的唯一實作) */
const TAG_LIST_SOURCE = 'packages/design-system/src/components/OverflowIndicator/overflow-tag-list.tsx'
const ORDERS = ONLY ? [ONLY] : ['normal', 'forced']

// ═══════════════════════════════════════════════════════════════════════════
// 判定(純函式;正式跑與 --selftest 判定表共用)
// ═══════════════════════════════════════════════════════════════════════════
/**
 * @param {{ total:number, visible:number, plus:number|null, plusW:number, plusNextW?:number, gap:number, space:number, hiddenW:number[] }} m 一格畫面裡的一列
 *   plusNextW = 多放一顆時「+N」會顯示的那個數字(收起數 − 1)的真寬;收起 ≥ 2 顆時必有
 * @returns {{ ok: boolean, kind: 'ok'|'blank'|'count'|'room'|'instrument', detail: string }}
 */
export function judge(m) {
  const num = (v) => typeof v === 'number' && Number.isFinite(v)
  if (!m || !num(m.total) || !num(m.visible) || !num(m.gap) || !num(m.space) || !Array.isArray(m.hiddenW)) {
    return { ok: false, kind: 'instrument', detail: `量測缺欄位:${JSON.stringify(m)}` }
  }
  if (m.total === 0) return { ok: true, kind: 'ok', detail: '沒有 Tag' }
  const hidden = m.total - m.visible
  if (m.plus == null) {
    if (m.visible === m.total) return { ok: true, kind: 'ok', detail: `${m.visible} 顆全顯示` }
    return { ok: false, kind: m.visible === 0 ? 'blank' : 'count', detail: `看得見 ${m.visible}/${m.total} 顆、沒有 +N(${m.visible === 0 ? '整列空白' : '有 Tag 不見了也沒有 +N'})` }
  }
  if (m.visible + m.plus !== m.total) return { ok: false, kind: 'count', detail: `看得見 ${m.visible} 顆 + 「+${m.plus}」≠ 總數 ${m.total}` }
  if (hidden !== m.hiddenW.length || m.hiddenW.some((w) => !num(w) || w <= 0)) {
    return { ok: false, kind: 'instrument', detail: `被收起的 Tag 量不到寬:${JSON.stringify(m.hiddenW)}` }
  }
  if (hidden >= 2 && !(num(m.plusNextW) && m.plusNextW > 0)) {
    return { ok: false, kind: 'instrument', detail: `量不到「+${hidden - 1}」的寬(多放一顆時要顯示的數字):${JSON.stringify(m.plusNextW)}` }
  }
  const lead = m.visible > 0 ? m.gap : 0
  // 收起來的全部攤開(不要 +N)放得下嗎
  const allNeed = lead + m.hiddenW.reduce((s, w, i) => s + w + (i > 0 ? m.gap : 0), 0)
  // 多放一顆、其餘仍收在 +N 裡放得下嗎 —— 「+N」用多放一顆之後真的會顯示的那個數字的寬(2026-10-13 前用現在這顆的寬當「保守估計」,
  // 正好看不到「+2 比 +1 寬 1.95px」那段窗:第一版修法在那段窗裡顯示「+2」,這支閘照樣綠)
  const oneMoreNeed = hidden >= 2 ? lead + m.hiddenW[0] + m.gap + m.plusNextW : allNeed
  const need = Math.min(allNeed, oneMoreNeed)
  if (need <= m.space - ROOM_TOLERANCE_PX) {
    return { ok: false, kind: 'room', detail: `還有空位卻顯示「+${m.plus}」:看得見 ${m.visible}/${m.total} 顆,空位 ${m.space.toFixed(2)}px,下一顆只要 ${need.toFixed(2)}px` }
  }
  return { ok: true, kind: 'ok', detail: `看得見 ${m.visible} 顆 +${m.plus}(空位 ${m.space.toFixed(2)}px < 下一顆 ${need.toFixed(2)}px)` }
}

// ═══════════════════════════════════════════════════════════════════════════
// 頁面端(init script;序列化注入,不得引用外部變數)
// ═══════════════════════════════════════════════════════════════════════════
/** 網址帶這個參數 = 這一頁走強制時序(single-process 沙箱開第二個 page / context 會 SIGTRAP,所以兩種時序共用一個 page、以網址切換) */
const FORCE_PARAM = 'tagRoomForceSync'
const FORCE_SCRIPT = `(() => {
  // 強制時序:React 排程訊息(MessageChannel)改在同一個工作裡跑 —— 點擊 / 掛載與 React 補畫之間不會插進畫格
  if (!new URLSearchParams(location.search).has('${FORCE_PARAM}')) return
  const Orig = window.MessageChannel
  const desc = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage')
  window.__forced = { count: 0 }
  window.MessageChannel = class extends Orig {
    constructor() {
      super()
      const p1 = this.port1, p2 = this.port2
      let handler = null
      Object.defineProperty(p1, 'onmessage', { configurable: true, get() { return handler }, set(fn) { handler = fn; desc.set.call(this, fn) } })
      const post = p2.postMessage.bind(p2)
      p2.postMessage = function (msg, ...rest) {
        if (handler) { window.__forced.count++; queueMicrotask(() => handler.call(p1, new MessageEvent('message', { data: msg }))); return }
        return post(msg, ...rest)
      }
    }
  }
})()`

const SAMPLER_SCRIPT = `(() => {
  const S = (window.__tagRoom = { frames: 0, records: [], last: new Map(), widthCache: new WeakMap(), plusCache: new WeakMap(), errors: [] })
  const num = (v) => parseFloat(v) || 0
  const keyOf = (list, i) => {
    const cell = list.closest('[data-cell-id]')
    if (cell) return 'cell:' + cell.getAttribute('data-cell-id')
    const field = list.closest('[role="combobox"], [data-field-mode]')
    const label = field && (field.getAttribute('aria-label') || field.getAttribute('aria-labelledby'))
    return (label ? 'field:' + label : 'list') + '#' + i
  }
  const naturalWidth = (wrapper, container) => {
    const root = wrapper.querySelector('[data-tag-root]')
    if (!root) return 0
    const sig = root.textContent + '|' + root.className + '|' + root.querySelectorAll('button').length
    const cached = S.widthCache.get(wrapper)
    if (cached && cached.sig === sig) return cached.w
    const clone = root.cloneNode(true)
    clone.removeAttribute('id')
    clone.style.position = 'absolute'; clone.style.visibility = 'hidden'; clone.style.left = '0'; clone.style.top = '0'
    clone.setAttribute('aria-hidden', 'true')
    container.appendChild(clone)
    const w = clone.getBoundingClientRect().width
    clone.remove()
    S.widthCache.set(wrapper, { sig, w })
    return w
  }
  // 「+N」那一格若顯示的是「+n」會多寬:複製那一格、把數字改成 n、絕對定位看不見放進同一個容器量,量完即刪
  const plusWidthAs = (ofWrap, n, container) => {
    // 快取以「這一格」為單位(同樣的 class 在不同密度的子樹裡字寬不同),內容 / class / 現在的寬任一變了就重量
    const sig = ofWrap.className + '|' + (ofWrap.firstElementChild ? ofWrap.firstElementChild.className : '') + '|' + ofWrap.textContent + '|' + ofWrap.getBoundingClientRect().width.toFixed(2) + '|' + n
    const hit = S.plusCache.get(ofWrap)
    if (hit && hit.sig === sig) return hit.w
    const clone = ofWrap.cloneNode(true)
    clone.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'))
    clone.removeAttribute('data-overflow-measure')
    const numLeaf = [...clone.querySelectorAll('*')].find((e) => !e.children.length && /^\\+\\s*\\d+$/.test((e.textContent || '').trim()))
    if (!numLeaf) return undefined
    numLeaf.textContent = '+' + n
    clone.style.position = 'absolute'; clone.style.visibility = 'hidden'; clone.style.left = '0'; clone.style.top = '0'
    clone.setAttribute('aria-hidden', 'true')
    container.appendChild(clone)
    const w = clone.getBoundingClientRect().width
    clone.remove()
    S.plusCache.set(ofWrap, { sig, w })
    return w
  }
  const measureList = (list) => {
    const container = list.parentElement
    const kids = [...list.children]
    if (kids.length < 2) return null
    const ofWrap = kids[kids.length - 1]
    const wrappers = kids.slice(0, -1)
    if (!wrappers.some((w) => w.querySelector('[data-tag-root]'))) return null
    const shownRoot = (w) => { if (w.hidden || !w.getClientRects().length) return null; const r = w.querySelector('[data-tag-root]'); return r && r.getBoundingClientRect().width > 0 ? r : null }
    const visibleRoots = wrappers.map(shownRoot)
    const visible = visibleRoots.filter(Boolean).length
    const leaf = [...ofWrap.querySelectorAll('*')].find((e) => !e.children.length && /^\\+\\s*\\d+$/.test((e.textContent || '').trim())
      && e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && e.getBoundingClientRect().width > 0)
    const plus = leaf ? parseInt(leaf.textContent.trim().slice(1), 10) : null
    const cs = getComputedStyle(container)
    const gap = num(cs.columnGap)
    const cr = container.getBoundingClientRect()
    let limit = cr.right - num(cs.paddingRight) - num(cs.borderRightWidth)
    const contentLeft = cr.left + num(cs.paddingLeft) + num(cs.borderLeftWidth)
    let reserve = 0
    for (const sib of container.children) {
      if (sib === list || !sib.getClientRects().length) continue
      const pos = getComputedStyle(sib).position
      if (pos === 'absolute' || pos === 'fixed') continue
      const mirror = sib.querySelector('[data-inline-search-mirror]')
      if (mirror) { const w = mirror.getBoundingClientRect().width; reserve = w > 0 ? gap + w : 0; continue }
      limit = Math.min(limit, sib.getBoundingClientRect().left - gap)
    }
    // 依內容寬的欄位(w-fit):右界可以一直長到欄位的父層內容右緣
    const field = container.closest('[data-field-mode]')
    if (field && /(^|\\s)w-fit(\\s|$)/.test(String(field.className)) && field.parentElement) {
      const p = field.parentElement, ps = getComputedStyle(p), pr = p.getBoundingClientRect()
      const ext = (pr.right - num(ps.paddingRight) - num(ps.borderRightWidth)) - field.getBoundingClientRect().right
      if (ext > 0) limit += ext
    }
    const lastRight = Math.max(contentLeft, ...visibleRoots.filter(Boolean).map((r) => r.getBoundingClientRect().right))
    const hiddenW = wrappers.filter((w, i) => !visibleRoots[i]).map((w) => naturalWidth(w, container))
    const hidden = wrappers.length - visible
    const plusNextW = leaf && hidden >= 2 ? plusWidthAs(ofWrap, hidden - 1, container) : undefined
    return { total: wrappers.length, visible, plus, plusW: leaf ? ofWrap.getBoundingClientRect().width : 0, plusNextW, gap, space: limit - lastRight - reserve, hiddenW }
  }
  const sample = () => {
    S.frames++
    try {
      const lists = [...document.querySelectorAll('[data-overflow-list]')]
      const seen = new Map()
      lists.forEach((list) => {
        const m = measureList(list)
        if (!m) return
        let key = keyOf(list, 0)
        if (seen.has(key)) { seen.set(key, seen.get(key) + 1); key = keyOf(list, seen.get(key)) } else seen.set(key, 0)
        const sig = m.total + '|' + m.visible + '|' + m.plus + '|' + m.space.toFixed(1) + '|' + m.hiddenW.map((w) => w.toFixed(1)).join(',')
        if (S.last.get(key) === sig) return
        S.last.set(key, sig)
        if (S.records.length < 20000) S.records.push({ frame: S.frames, t: +performance.now().toFixed(1), key, m })
      })
    } catch (e) { S.errors.push(String(e && e.message || e)) }
  }
  // 每個 rAF 新建一個 observer:最晚建立 → 回呼排在元件自己的 ResizeObserver 之後、畫面之前(= 這一格要畫的樣子)
  const tick = () => {
    const ro = new ResizeObserver(() => { ro.disconnect(); sample() })
    ro.observe(document.documentElement)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})()`

// ═══════════════════════════════════════════════════════════════════════════
// 量測
// ═══════════════════════════════════════════════════════════════════════════

/** 讀一段觀測窗的取樣並判定;回傳 { frames, findings[], lists } */
async function collect(page, { label, sinceFrame = 0, sinceRecord = 0, requireKeys = [] }) {
  const s = await page.evaluate(() => ({ frames: window.__tagRoom?.frames ?? -1, records: window.__tagRoom?.records ?? null, errors: window.__tagRoom?.errors ?? [] }))
  if (!s.records) throw new InstrumentError(`${label}:取樣器沒有掛上`)
  if (s.errors.length) throw new InstrumentError(`${label}:取樣器出錯:${s.errors.slice(0, 3).join(' / ')}`)
  const frames = s.frames - sinceFrame
  if (frames < MIN_FRAMES) throw new InstrumentError(`${label}:只取樣到 ${frames} 格(< ${MIN_FRAMES})—— 沒看到畫面就不能說畫面對`)
  const records = s.records.slice(sinceRecord)
  const keys = new Set(records.map((r) => r.key))
  for (const k of requireKeys) {
    if (!keys.has(k) && !s.records.some((r) => r.key === k)) throw new InstrumentError(`${label}:找不到要量的 Tag 列「${k}」`)
  }
  const findings = []
  for (const r of records) {
    const v = judge(r.m)
    if (v.kind === 'instrument') throw new InstrumentError(`${label} ${r.key} 第 ${r.frame} 格:${v.detail}`)
    if (!v.ok) findings.push(`${label} · ${r.key} · 第 ${r.frame} 格(${r.t}ms):${v.detail}`)
  }
  return { frames, findings, lists: keys.size, records: records.length }
}

async function newPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
  await page.addInitScript({ content: FORCE_SCRIPT })
  await page.addInitScript({ content: SAMPLER_SCRIPT })
  return page
}
const storyUrl = (origin, id, order) => `${origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story${order === 'forced' ? `&${FORCE_PARAM}=1` : ''}`

async function openAndSettle(page, url, id, notFound) {
  try {
    await openStory(page, url, { settleFrames: SETTLE_FRAMES, notFound })
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) throw new InstrumentError(`${id}:${error.detail ?? error.message}`)
    throw error
  }
}

/** 點進一格編輯,逐格看到靜止;回傳該段的 findings。forced 時要求強制時序真的生效 */
async function clickCell(page, cellId, order, label) {
  const sel = `[data-cell-id="${cellId}"]`
  const cell = page.locator(sel)
  if (!(await cell.count())) throw new InstrumentError(`${label}:找不到格子 ${cellId}`)
  await cell.scrollIntoViewIfNeeded()
  const settled0 = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  if (!settled0.ok) throw new InstrumentError(`${label}:捲到 ${cellId} 之後版面不靜止`)
  const before = await page.evaluate(() => ({ frames: window.__tagRoom.frames, records: window.__tagRoom.records.length, forced: window.__forced?.count ?? 0 }))
  const box = await cell.boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  const settled = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  if (!settled.ok) throw new InstrumentError(`${label}:點 ${cellId} 之後版面不靜止`)
  const edit = await page.evaluate((s) => !!document.querySelector(`${s} [role="combobox"]`), sel)
  if (!edit) throw new InstrumentError(`${label}:點 ${cellId} 沒有進入編輯(找不到觸發欄位)`)
  const forced = (await page.evaluate(() => window.__forced?.count ?? 0)) - before.forced
  if (order === 'forced' && forced <= 0) throw new InstrumentError(`${label}:強制時序沒有生效(這段沒有任何排程訊息被改走同一個工作)`)
  const out = await collect(page, { label: `${label} 點 ${cellId}`, sinceFrame: before.frames, sinceRecord: before.records, requireKeys: [`cell:${cellId}`] })
  // 回到檢視態(Esc 可能只收起清單)
  for (let i = 0; i < 2 && await page.evaluate((s) => !!document.querySelector(`${s} [role="combobox"]`), sel); i++) {
    await page.keyboard.press('Escape')
    await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  }
  return { ...out, forced }
}

/**
 * 要開哪些 story 的上界:index.json 裡 story 檔的 import 圖(TypeScript 的 preProcessFile,不吃註解與字串裡的範例碼)走得到 OverflowTagList 的全部 story。
 * 沒 import 到就不可能畫出這條列,所以這是上界;本地路徑(相對 / `@/design-system/` / `@qijenchen/design-system`)解析不到 = 儀器失效 ——
 * 建置能過代表真的 import 都解析得到,解析不到只會是這裡的對照表缺了一種寫法,那時上界就不可信。
 */
export function storyCandidates(index) {
  const target = resolve(ROOT, TAG_LIST_SOURCE)
  const aliases = [['@qijenchen/design-system', 'packages/design-system/src/index'], ['@/design-system/', 'packages/design-system/src/']]
  const resolveSpec = (from, spec) => {
    let base = null
    if (spec.startsWith('.')) base = resolve(dirname(from), spec)
    else {
      const a = aliases.find(([k]) => spec === k || spec.startsWith(k.endsWith('/') ? k : `${k}/`))
      if (!a) return { local: false }
      if (a[0] === '@qijenchen/design-system' && spec !== a[0]) return { local: false } // 子路徑(樣式等)不是元件模組
      base = resolve(ROOT, a[1] + spec.slice(a[0].length))
    }
    for (const ext of ['.tsx', '.ts', '/index.tsx', '/index.ts', '']) {
      const p = base + ext
      if (existsSync(p) && statSync(p).isFile()) return { local: true, path: p }
    }
    return { local: true, path: null }
  }
  // 每個檔只讀一次:先從全部 story 往下走出 import 圖,再從目標反過來找誰走得到。以前是逐則往下找、走不到的不快取(環會截斷),
  // 圖一大就一直重走同一批檔 —— 開第一頁之前先燒掉好幾分鐘 CPU
  const importers = new Map([[target, []]])
  const queue = []
  const visit = (file) => {
    if (importers.has(file)) return
    importers.set(file, [])
    queue.push(file)
  }
  const stories = []
  for (const entry of Object.values(index.entries)) {
    if (entry.type !== 'story') continue
    const file = resolve(ROOT, entry.importPath)
    if (!existsSync(file)) throw new InstrumentError(`index.json 的 ${entry.id} 指向不存在的檔 ${entry.importPath}(建置與工作樹不同版)`)
    stories.push({ id: entry.id, file })
    visit(file)
  }
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (!/\.(tsx?|jsx?|mjs)$/.test(file)) continue
    for (const { fileName } of ts.preProcessFile(readFileSync(file, 'utf8'), true, true).importedFiles) {
      const r = resolveSpec(file, fileName)
      if (!r.local) continue
      if (!r.path) throw new InstrumentError(`找 story 上界時解析不到 ${file.slice(ROOT.length + 1)} 的 import「${fileName}」(對照表缺這種寫法,上界不可信)`)
      visit(r.path)
      importers.get(r.path).push(file)
    }
  }
  const reached = new Set([target])
  for (const file of reached) for (const from of importers.get(file)) reached.add(from)
  return stories.filter((s) => reached.has(s.file)).map((s) => s.id).sort()
}

/** 改容器寬、每一格畫面都判:寬度掃描(SWEEP)與依內容寬父層來回(HUG_RESIZE)共用。回傳 findings 與看到的狀態 */
async function resizeRow(page, { label, field, widths, holdFrames }) {
  const before = await page.evaluate(() => ({ frames: window.__tagRoom.frames, records: window.__tagRoom.records.length }))
  const res = await page.evaluate(async ({ field, widths, holdFrames }) => {
    const host = document.querySelector(`[aria-label="${field}"]`)
    if (!host) return { err: `找不到欄位「${field}」` }
    const frame = host.closest('[data-field-mode]') ?? host
    // 貼齊內容的外層自己有上限(max-w-full),改它的寬沒有用:改再外面那一層
    const parent = frame.parentElement.matches('.w-fit') ? frame.parentElement.parentElement : frame.parentElement
    const raf = () => new Promise((r) => requestAnimationFrame(() => r()))
    const shown = () => {
      const tags = [...frame.querySelectorAll('[data-tag-root]')].filter((t) => t.getClientRects().length && !t.closest('[hidden]')).length
      const plus = [...frame.querySelectorAll('[data-overflow-indicator]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map((e) => e.textContent.trim())
      return { tags, plus: plus[0] ?? null }
    }
    const states = new Set()
    const at = []
    for (const w of widths) {
      parent.style.width = `${w}px`
      for (let i = 0; i < holdFrames; i++) { await raf(); const s = shown(); states.add(`${s.tags}|${s.plus}`) }
      at.push({ w, ...shown() })
    }
    parent.style.width = ''
    return { states: [...states], at, total: frame.querySelectorAll('[data-tag-root]').length }
  }, { field, widths, holdFrames })
  if (res.err) throw new InstrumentError(`${label}:${res.err}`)
  await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  const out = await collect(page, { label, sinceFrame: before.frames, sinceRecord: before.records })
  if (out.frames < widths.length * holdFrames) throw new InstrumentError(`${label}:${widths.length * holdFrames} 步只取樣到 ${out.frames} 格 —— 有些寬度沒被看到`)
  return { ...out, ...res }
}

/**
 * 縮放中決定(2026-11-29 BL-040;workspace 回報 C4b「對話框開啟縮放動畫時多收」,同族 overflow-tag-list):
 * 填滿寬欄位先以 1px 粗掃找到每個門檻(顯示的 Tag 數變了的那一格),在門檻往上 0 / 1 / 2 / 4px 各量兩次 ——
 * 不縮放時改寬、與 #storybook-root 套 scale(.95)(= Dialog / Popover 開場 zoom-in-95 的中段)時改寬、拿掉縮放後看結果;
 * 拿掉縮放版面尺寸沒變,ResizeObserver 不叫,顯示的是縮放當下的決定。兩者必須相同。頁面端,以原始碼序列化傳入。
 */
const SCALE_PROBE = async ({ field, from, to }) => {
  const host = document.querySelector(`[aria-label="${field}"]`)
  if (!host) return { err: `找不到欄位「${field}」` }
  const frame = host.closest('[data-field-mode]') ?? host
  const parent = frame.parentElement
  const root = document.getElementById('storybook-root')
  if (!root) return { err: '找不到 #storybook-root' }
  const raf = () => new Promise((r) => requestAnimationFrame(() => r()))
  const shown = () => {
    const tags = [...frame.querySelectorAll('[data-tag-root]')].filter((t) => t.getClientRects().length && !t.closest('[hidden]')).length
    const plus = [...frame.querySelectorAll('[data-overflow-indicator]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map((e) => e.textContent.trim())
    return `${tags}|${plus[0] ?? null}`
  }
  const at = async (w) => { parent.style.width = `${w + 8}px`; await raf(); parent.style.width = `${w}px`; await raf(); await raf(); return shown() }
  const edges = []
  let prev = null
  for (let w = from; w >= to; w -= 1) {
    const s = await at(w)
    if (prev !== null && s.split('|')[0] !== prev.split('|')[0]) edges.push(w + 1)
    prev = s
  }
  const rows = []
  for (const e of edges) {
    for (const d of [0, 1, 2, 4]) {
      const w = e + d
      const plain = await at(w)
      root.style.transform = 'scale(.95)'
      root.style.transformOrigin = '0 0'
      await at(w)
      root.style.transform = ''
      root.style.transformOrigin = ''
      await raf(); await raf()
      rows.push({ w, plain, scaled: shown() })
    }
  }
  parent.style.width = ''
  return { edges, rows }
}
/** 對照組(--selftest (4)):getComputedStyle 的 width 換成畫面上的寬 = 修前「getBoundingClientRect 的寬 + 版面的內距 / 欄距」混用 */
const VISUAL_WIDTH_SCRIPT = `(() => {
  const orig = window.getComputedStyle.bind(window)
  window.getComputedStyle = (el, pseudo) => {
    const cs = orig(el, pseudo)
    if (pseudo || !(el instanceof Element)) return cs
    return new Proxy(cs, { get(t, p) { if (p === 'width') return el.getBoundingClientRect().width + 'px'; const v = Reflect.get(t, p, t); return typeof v === 'function' ? v.bind(t) : v } })
  }
})()`

/**
 * 標籤被切(2026-12-23):欄位縮窄、字變長時,看得見的標籤右緣不得超出裝它的那一列的內容右緣,也不得壓到同一列的圖示(下拉箭頭)。
 * 單行只有一顆不走「量完再收」那條路,換行與單選標籤也不走,所以那條路的判定看不到它們。頁面端,以原始碼序列化傳入。
 * 單行只有一顆的會先用掉右邊的留白才截字(combobox.spec.md「只選一個時先用掉右邊的空隙才截字」),界線照規格:那一列真的會裁掉它的地方(內距右緣)、
 * 離同一列的圖示 4px;唯讀的那一列不裁,界線 = 離外框 4px。換行、單行多顆、單選一點都不能超出內容右緣。
 * 選單列行尾的標籤不是標籤列(row-suffix.spec.md「列後面的東西:三個位置」),它不縮、由名字先讓 → 另一種判法:
 * 標籤跟同樣的字在原寬時一樣寬(沒有先截字)、不壓到名字;名字還有寬時不超出那一列的內容右緣。名字讓到 0 還放不下時超出是設計(列比行尾還窄),不算紅。
 */
const CLIP_WIDTHS = Object.freeze([null, 200, 122]) // null = 範例原寬;122 = 篩選面板停在下限時值欄的寬
/** 單選標籤(Select display="tag")不經 OverflowTagList,上界走不到 → 另外開這兩則只量標籤被切 */
const SINGLE_TAG_STORIES = Object.freeze(['design-system-components-select-設計規格--color-matrix', 'design-system-components-select-設計規格--size-matrix'])
const CLIP_LONG_TEXT = '很長的標籤名稱'.repeat(4).slice(0, 24)
const CLIP_KINDS = Object.freeze({ one: '單行只有一顆', many: '單行多顆', wrap: '換行', single: '單選', rowEnd: '選單列行尾' })
/** 單行只有一顆的標籤,離同一列的圖示、唯讀欄位的外框至少這麼多(combobox.spec.md「只選一個時先用掉右邊的空隙才截字」) */
// @value-source: packages/design-system/src/components/Combobox/combobox.spec.md 「編輯、檢視伸到離箭頭 4px,唯讀沒有箭頭,伸到離外框 4px(跟左邊一樣)」
const SOLE_GAP_PX = 4
const CLIP_PROBE = async ({ widths, longText, tolerance, soleGap }) => {
  const num = (v) => parseFloat(v) || 0
  const rowOf = (tag) => { const list = tag.closest('[data-overflow-list]'); return list ? list.parentElement : tag.parentElement }
  // 選單列行尾:記號那一層不成盒(contents),它外面那一格才是行尾;行尾的上一格是名字、外面是那一列
  const rowEndOf = (tag) => tag.closest('[data-line-end-text]')?.closest('[data-item-slot]') ?? null
  const hostOf = (tag) => {
    if (rowEndOf(tag)) return rowEndOf(tag).parentElement
    let host = tag.closest('[data-field-mode]') ?? (tag.closest('[data-overflow-list]') ? rowOf(tag) : null)
    for (let up = host; up; up = up.parentElement?.closest('[data-field-mode]')) host = up
    // 標題在左邊的欄位:標題有自己的固定寬,縮整列會把值那一格壓成 0 → 只縮值那一格
    if (host?.dataset.fieldOrientation === 'horizontal') host = [...host.children].find((c) => c.contains(tag)) ?? host
    return host
  }
  const tags = [...document.querySelectorAll('[data-tag-root]')].filter((t) => hostOf(t))
  const hosts = [...new Set(tags.map(hostOf))]
  const texts = tags.map((t) => t.querySelector('[data-tag-text]')?.firstChild).filter((n) => n?.nodeType === Node.TEXT_NODE)
  const before = { style: hosts.map((h) => h.getAttribute('style')), text: texts.map((n) => n.data) }
  const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(() => r())) }
  const seen = {}, bad = []
  for (const text of [null, longText]) {
    const full = new Map() // 選單列行尾的標籤在原寬時多寬
    texts.forEach((n, i) => { n.data = text ?? before.text[i] })
    for (const w of widths) {
      hosts.forEach((h, i) => { if (before.style[i] === null) h.removeAttribute('style'); else h.setAttribute('style', before.style[i]); if (w) Object.assign(h.style, { width: `${w}px`, minWidth: '0', maxWidth: `${w}px` }) })
      await settle()
      for (const tag of tags) {
        const r = tag.getBoundingClientRect()
        if (r.width === 0 || tag.closest('[hidden]')) continue
        const list = tag.closest('[data-overflow-list]'), row = rowOf(tag), host = hostOf(tag)
        const push = (kind, over, icon, why) => bad.push({ kind, w, long: text !== null, text: (tag.textContent || '').slice(0, 16), over: +over.toFixed(2), icon, why })
        if (rowEndOf(tag)) {
          const name = rowEndOf(tag).previousElementSibling?.getBoundingClientRect(), edge = host.getBoundingClientRect().right - num(getComputedStyle(host).paddingRight)
          if (w === null) full.set(tag, r.width)
          seen.rowEnd = (seen.rowEnd ?? 0) + 1
          if (r.width < full.get(tag) - tolerance) push('rowEnd', 0, false, `比原寬時窄 ${(full.get(tag) - r.width).toFixed(1)}px(名字還沒讓完就先截字)`)
          if (name?.width > tolerance && name.right > r.left + tolerance) push('rowEnd', 0, false, `壓到名字 ${(name.right - r.left).toFixed(1)}px`)
          if (!(name?.width <= tolerance) && r.right > edge + tolerance) push('rowEnd', r.right - edge, false)
          const onIcon = [...host.querySelectorAll('svg')].some((el) => { if (el.closest('[data-tag-root]')) return false; const q = el.getBoundingClientRect(); return q.width > 0 && q.left < r.right - tolerance && q.right > r.left + tolerance && q.top < r.bottom && q.bottom > r.top })
          if (onIcon) push('rowEnd', 0, true)
          continue
        }
        const kind = list ? (list.children.length > 2 ? 'many' : 'one') : getComputedStyle(row).flexWrap === 'wrap' ? 'wrap' : 'single'
        const cs = getComputedStyle(row)
        const sole = kind === 'one'
        const limit = sole && cs.overflowX !== 'visible' ? row.getBoundingClientRect().right - num(cs.borderRightWidth)
          : sole && host.dataset.fieldMode === 'readonly' ? host.getBoundingClientRect().right - soleGap
            : row.getBoundingClientRect().right - num(cs.paddingRight) - num(cs.borderRightWidth)
        // 量 4px 時用圖示不轉的寬:載入圖示在旋轉,外框會大到 22.6px,畫的圓其實沒有靠近
        const icon = [...host.querySelectorAll('svg')].find((el) => { if (el.closest('[data-tag-root]')) return false; const q = el.getBoundingClientRect(), left = sole ? (q.left + q.right - num(getComputedStyle(el).width)) / 2 : q.left; return q.width > 0 && left < r.right + (sole ? soleGap : 0) - tolerance && q.right > r.left && q.top < r.bottom && q.bottom > r.top })
        seen[kind] = (seen[kind] ?? 0) + 1
        if (r.right > limit + tolerance || icon) push(kind, r.right - limit, !!icon)
      }
    }
  }
  texts.forEach((n, i) => { n.data = before.text[i] })
  hosts.forEach((h, i) => { if (before.style[i] === null) h.removeAttribute('style'); else h.setAttribute('style', before.style[i]) })
  await settle()
  return { seen, bad }
}
/** 這一頁的標籤有沒有被切;回傳 { findings, seen: 每一種量了幾次 } */
async function tagClip(page, label) {
  const { seen, bad } = await page.evaluate(CLIP_PROBE, { widths: CLIP_WIDTHS, longText: CLIP_LONG_TEXT, tolerance: ROOM_TOLERANCE_PX, soleGap: SOLE_GAP_PX })
  return { seen, bad, findings: bad.map((b) => `${label}:${CLIP_KINDS[b.kind]}的標籤「${b.text}」在欄寬 ${b.w ? `${b.w}px` : '原寬'}${b.long ? '、長字' : ''}時${b.over > ROOM_TOLERANCE_PX ? `右緣超出那一列 ${b.over}px(被切)` : ''}${b.icon ? (b.kind === 'one' ? `離同一列的圖示不到 ${SOLE_GAP_PX}px` : '壓到同一列的圖示') : ''}${b.why ?? ''}`) }
}

/**
 * 只有一顆標籤也讓位給打的字(2026-12-23,BL-931)。單行只有一顆原本不走「量完再收」那條路,欄位窄時標籤佔滿整列、輸入框寬 0。
 * 一次量三步:還沒打字、打一個字、字刪光。`fits` 用輸入框自己的 scrollWidth 比看得見的寬,不靠量尺(對照組 (6) 就是讓量尺量不到、讀不到)。
 */
export const SOLE_SEARCH = Object.freeze({ story: 'design-system-components-combobox-展示--searchable', label: '文章標籤(欄位內搜尋)', width: 122, typed: 'e' })
/** @param {{ empty: object, typed: object, cleared: object }} m 每一步 { tags, plus, shown: 輸入框看得見的寬, need: 打的字的寬, tagW: 標籤沒讓位時的寬, row } */
export function soleSearchProblems({ empty, typed, cleared }) {
  if (!(empty.tagW + typed.need > typed.row)) throw new InstrumentError(`只有一顆:標籤 ${empty.tagW}px 和打的字 ${typed.need}px 一起也放得進 ${typed.row}px —— 不必讓位,什麼都沒驗到`)
  const out = []
  for (const [step, m] of [['還沒打字', empty], ['字刪光', cleared]]) if (m.tags !== 1 || m.plus || m.shown < 1) out.push(`${step}:標籤 ${m.tags} 顆${m.plus ? `、「${m.plus}」` : ''}、輸入框露出 ${m.shown}px(標籤要留著、自己縮,讓出插入點)`)
  if (typed.shown + 1 < typed.need) out.push(`打了字:字寬 ${typed.need}px,輸入框只露出 ${typed.shown}px —— 看不到自己打的字`)
  return out
}
async function soleSearch(page) {
  const field = page.locator(`[role="combobox"][aria-label="${SOLE_SEARCH.label}"]`)
  if (await field.count() !== 1) throw new InstrumentError(`只有一顆:找不到欄位「${SOLE_SEARCH.label}」`)
  const input = field.locator('input').last()
  const settle = async () => { if (!(await settleAfterInteraction(page, { frames: SETTLE_FRAMES })).ok) throw new InstrumentError('只有一顆:等不到靜止') }
  const read = () => field.evaluate((el) => {
    const list = el.querySelector('[data-overflow-list]'), row = list.parentElement, cs = getComputedStyle(row), box = row.getBoundingClientRect()
    const left = box.left + parseFloat(cs.paddingLeft), right = box.right - parseFloat(cs.paddingRight), round = (v) => Math.round(v * 10) / 10
    const input = [...el.querySelectorAll('input')].pop(), i = input.getBoundingClientRect(), plus = list.lastElementChild
    const tags = [...list.querySelectorAll('[data-tag-root]')].map((t) => t.getBoundingClientRect().width).filter((w) => w > 0)
    return { tags: tags.length, tagW: round(tags[0] ?? 0), plus: plus.getClientRects().length && getComputedStyle(plus).visibility !== 'hidden' ? plus.textContent.trim() : '', shown: round(Math.max(0, Math.min(i.right, right) - Math.max(i.left, left))), need: input.scrollWidth, row: round(right - left) }
  })
  await input.evaluate((el) => el.focus())
  for (let i = 0; i < 20 && await field.locator('[data-overflow-list] > div:not(:last-child)').count() > 1; i++) { await page.keyboard.press('Backspace'); await settle() }
  const tagW = (await read()).tagW
  await field.evaluate((el, w) => { for (const k of ['width', 'min-width', 'max-width']) el.style.setProperty(k, `${w}px`, 'important') }, SOLE_SEARCH.width)
  await settle()
  const empty = { ...await read(), tagW }
  await page.keyboard.type(SOLE_SEARCH.typed); await settle()
  const typed = await read()
  await page.keyboard.press('Backspace'); await settle()
  return { empty, typed, cleared: await read() }
}

// ── 很多個多選欄位掛上時一起量 ──────────────────────────────────────────
const BATCH_COUNTS = Object.freeze([2, 20])
const BATCH_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from './components/Tooltip/tooltip'
import { Field, FieldGroup, FieldLabel } from './components/Field/field'
import { Combobox } from './components/Combobox/combobox'
const OPTIONS = ['規劃中', '進行中', '待簽核'].map((label) => ({ value: label, label })), VALUE = OPTIONS.map((o) => o.value)
const root = createRoot(document.getElementById('root'))
const many = (n, one) => Array.from({ length: n }, (_, i) => one(i))
const one = <Combobox options={OPTIONS} value={VALUE} onChange={() => {}} />
const field = (i, fit) => <Field key={i}><FieldLabel>{'第 ' + (i + 1) + ' 關狀態'}</FieldLabel>{fit ? <div className="w-fit max-w-full">{one}</div> : one}</Field>
window.__fields = (n, kind, width) => flushSync(() => root.render(<TooltipProvider><p data-harness-ready>審核條件</p>{kind === 'table'
  ? <>{many(n, (i) => <div key={i} data-column-id="state" style={{ width: 150 }}><Combobox options={OPTIONS} value={VALUE} onChange={() => {}} /></div>)}<div style={{ display: 'grid', gridTemplateColumns: 'auto auto', width: 360 }}>{many(n && 4, (i) => i % 2 ? <Combobox key={i} options={OPTIONS} value={VALUE.slice(0, 1 + i % 3)} onChange={() => {}} /> : field(i))}</div></>
  : <FieldGroup orientation="horizontal" style={{ width }}>{many(n, (i) => field(i, kind === 'fit'))}</FieldGroup>}</TooltipProvider>))
window.__fields(0)`
const BATCH_KINDS = Object.freeze({ mount: '同一組掛上', fit: '同一組、外層貼齊內容,掛上', resize: '同一組改寬', table: '表格格子掛上、同頁有小表單' })
/** 2 個與 20 個各排版幾次(四種) */
async function batchLayouts(mutate) {
  const [code, css] = await Promise.all([bundleDsHarness({ root: ROOT, harness: BATCH_HARNESS, harnessName: 'tag-rows-batch.tsx', mutate }), compileDsCss({ root: ROOT, extraSources: [BATCH_HARNESS] })])
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage()
    await mountHarness(page, code, '[data-harness-ready]')
    await page.addStyleTag({ content: css })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    const layouts = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value
    /** 畫完再停兩格:尺寸的通知都送完 */
    const draw = (...args) => page.evaluate(async (a) => { window.__fields(...a); for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done)); return document.querySelectorAll('[data-overflow-list]').length }, args)
    const out = {}
    for (const kind of Object.keys(BATCH_KINDS)) {
      out[kind] = []
      for (const n of BATCH_COUNTS) {
        await draw(0)
        if (kind === 'resize') await draw(n, kind, 480)
        const before = await layouts()
        const lists = await draw(n, kind, kind === 'resize' ? 300 : 480)
        const want = kind === 'table' ? n + 4 : n
        if (lists !== want) throw new InstrumentError(`一起量(${BATCH_KINDS[kind]}):應有 ${want} 條 Tag 列,找到 ${lists}`)
        out[kind].push((await layouts()) - before)
      }
    }
    return out
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}
/** 哪幾種的排版次數跟著個數變多(個數多了 18,差不到 4 次的是核對與補量,不是各量各的) */
const BATCH_SLACK = 4
const batchRed = (counts) => Object.keys(BATCH_KINDS).filter((kind) => counts[kind][1] > counts[kind][0] + BATCH_SLACK)
const batchLine = (counts) => Object.entries(BATCH_KINDS).map(([kind, name]) => `${name} ${BATCH_COUNTS.map((n, i) => `${n} 個 ${counts[kind][i]} 次`).join('、')}`).join(';')
const BATCH_MUTANTS = Object.freeze([
  { what: '掛上各算各的', red: ['mount', 'fit', 'table'], find: /joining\.size > 1 \?/, put: 'false ?' },
  { what: '掛上時外層貼齊內容的各算各的(修前,那時是欄位自己依內容寬)', red: ['fit'], find: /      if \(!entry\) continue\n/, put: "      if (!entry) continue\n      if (each !== el && each.closest('.w-fit')) { joining.set(idOf(each), () => entry); continue }\n" },
  { what: '改寬各算各的', red: ['resize'], find: /^  run\(stale\)$/m, put: '  for (const one of stale) run(new Set([one]))' },
])

// ── 有「…」⇔ 有全文(BL:差不到 1px 時畫了「…」卻沒有全文)──
const CUT_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from './components/Tooltip/tooltip'
import { Tag } from './components/Tag/tag'
const root = createRoot(document.getElementById('root'))
window.__tags = (rows) => flushSync(() => root.render(<TooltipProvider><div data-harness-ready>{rows.map((r, i) => <div key={i} style={r.w ? { '--tag-max-inline-size': r.w + 'px' } : undefined}><Tag size={r.size} color="blue">{r.text}</Tag></div>)}</div></TooltipProvider>))
window.__tags([{ text: 'a', size: 'md' }])`
const CUT_TEXTS = Object.freeze(['API', '進行中', '第三季行動版', '2026-12-27', 'Alice Chen', 'WAVE Token', 'iiiiiiii', '¥1,200.50', 'LT-1024', '台北101 (3F)'])
const CUT_PAGES = Object.freeze([{ name: '100%', zoom: 1 }, { name: '80%', zoom: 0.8 }, { name: '110%', zoom: 1.1 }, { name: '放大動畫中', zoom: 1, transform: 'scale(.95)' }, { name: '從 0 開始放大', zoom: 1, transform: 'scale(0)', whole: true }]) // whole:畫面尺寸是 0,只能用整數比,差不到 1.5px 的不看
/** 每一種頁面:放不下的幾格、漏了全文的、放得下卻多冒的 */
async function cutSweep(mutate) {
  const [code, css] = await Promise.all([bundleDsHarness({ root: ROOT, harness: CUT_HARNESS, harnessName: 'tag-cut.tsx', mutate }), compileDsCss({ root: ROOT, extraSources: [CUT_HARNESS] })])
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage()
    await mountHarness(page, code, '[data-harness-ready]')
    await page.addStyleTag({ content: css })
    const out = []
    for (const at of CUT_PAGES) {
      out.push({ page: at.name, ...await page.evaluate(async ({ at, texts }) => {
        document.documentElement.style.zoom = String(at.zoom)
        document.getElementById('root').style.transform = at.transform ?? ''
        const frames = async () => { for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done)) }
        const tags = () => [...document.querySelectorAll('[data-tag-root]')]
        const list = texts.flatMap((text) => ['sm', 'md'].map((size) => ({ text, size })))
        window.__tags(list); await frames()
        const fit = tags().map((el) => parseFloat(getComputedStyle(el).width))
        // 0 那一格不看:剛好在版面單位 1/64px 的邊上
        const steps = Array.from({ length: 17 }, (_, i) => -2 + i / 4).filter((step) => step && (!at.whole || Math.abs(step) >= 1.5))
        const rows = list.flatMap((x, i) => steps.map((step) => ({ ...x, step, w: fit[i] + step })))
        window.__tags(rows); await frames()
        const shown = tags().map((el, i) => ({ ...rows[i], full: el.tabIndex === 0 }))
        const name = (x) => `「${x.text}」${x.size} ${x.step > 0 ? '多' : '少'} ${Math.abs(x.step)}px`
        return { cut: shown.filter((x) => x.step < 0).length, missing: shown.filter((x) => x.step < 0 && !x.full).map(name), extra: shown.filter((x) => x.step > 0 && x.full).map(name) }
      }, { at, texts: CUT_TEXTS }) })
    }
    return out
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}
const cutProblems = (sweep) => sweep.flatMap((x) => [x.missing.length && `頁面 ${x.page}:${x.missing.length} / ${x.cut} 格畫了「…」卻沒有全文(${x.missing.slice(0, 2).join('、')})`, x.extra.length && `頁面 ${x.page}:${x.extra.length} 格放得下卻多了提示與 Tab 停點(${x.extra.slice(0, 2).join('、')})`].filter(Boolean))
const CUT_MUTANTS = Object.freeze([
  { what: '換回整數比(修前)', find: /return text \+ \(inset \* box\) \/ outer > box \+ 0\.04/, put: 'return el.scrollWidth > el.clientWidth', red: '卻沒有全文' },
  { what: '從 0 開始放大時照樣用畫面尺寸比', find: /if \(!box\) return[^\n]*\n/, put: '\n', red: '卻沒有全文' },
  { what: '容差拿掉', find: / > box \+ 0\.04/, put: ' > box', red: '多了提示' },
])

// ── 瀏覽器字級不是 16 時,箭頭位置 ──────────────────────────────────────
const FONT_SIZES = Object.freeze([16, 18, 20, 24]), FONT_WIDTHS = Object.freeze([160, 320])
const FONT_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from './components/Tooltip/tooltip'
import { Combobox } from './components/Combobox/combobox'
import { PeoplePicker } from './components/PeoplePicker/people-picker'
import { Select } from './components/Select/select'
import { AgentPromptInput } from './components/AgentPanel/agent-panel'
const TAGS = ['急', '文件', '需要後端', 'QA', '行動版 Safari', '法務'].map((label) => ({ value: label, label })), ALL = TAGS.map((o) => o.value)
const PEOPLE = ['Alice Chen', 'Bob Lin', 'Carol Wu', 'Dan Ho', 'Eve Su', 'Fay Kuo', 'Gus Yu', 'Hal Ma'].map((name) => ({ id: name, name })), noop = () => {}
const root = createRoot(document.getElementById('root'))
let mounted = 0
window.__fields = (width, remount) => flushSync(() => root.render(<TooltipProvider key={remount ? ++mounted : mounted}><div data-harness-ready>{Object.entries({
  單選: <Select options={TAGS} value={ALL[0]} onChange={noop} aria-label="單選" />,
  '標籤 2 顆': <Combobox options={TAGS} value={ALL.slice(0, 2)} onChange={noop} aria-label="標籤" />,
  '標籤 6 顆': <Combobox options={TAGS} value={ALL} onChange={noop} aria-label="標籤" />,
  '標籤 6 顆,停用': <Combobox options={TAGS} value={ALL} onChange={noop} disabled aria-label="標籤" />,
  '標籤 6 顆,唯讀': <Combobox options={TAGS} value={ALL} onChange={noop} mode="readonly" aria-label="標籤" />,
  '多人 2 位': <PeoplePicker multiple people={PEOPLE} value={PEOPLE.slice(0, 2)} onChange={noop} aria-label="多人" />,
  '多人 8 位': <PeoplePicker multiple people={PEOPLE} value={PEOPLE} onChange={noop} aria-label="多人" />,
  '多人 8 位,停用': <PeoplePicker multiple people={PEOPLE} value={PEOPLE} onChange={noop} disabled aria-label="多人" />,
  '多人 8 位,唯讀': <PeoplePicker multiple people={PEOPLE} value={PEOPLE} onChange={noop} mode="readonly" aria-label="多人" />,
  '多人 5 位,寫死寬 160': <PeoplePicker multiple width={160} people={PEOPLE} value={PEOPLE.slice(0, 5)} onChange={noop} aria-label="多人" />,
  '多人 8 位,寫死寬 232': <PeoplePicker multiple width={232} people={PEOPLE} value={PEOPLE} onChange={noop} aria-label="多人" />,
}).map(([kind, field]) => <div key={kind} data-kind={kind} style={{ width }}>{field}</div>)}{width === 320 && Array.from({ length: 181 }, (_, i) => <div key={'file' + i} data-files={160 + i * 3} style={{ width: 160 + i * 3 }}><AgentPromptInput value="" onValueChange={noop} onSubmit={noop} attachments={TAGS.map((o) => ({ id: o.value, label: o.label }))} onRemoveAttachment={noop} /></div>)}</div></TooltipProvider>))
window.__fields(320)`
/** 每一種字級、欄寬:各欄位箭頭離外框右緣幾 px、有沒有收起 */
async function fontSweep(mutate) {
  const [code, css] = await Promise.all([bundleDsHarness({ root: ROOT, harness: FONT_HARNESS, harnessName: 'field-font.tsx', mutate }), compileDsCss({ root: ROOT, extraSources: [FONT_HARNESS] })])
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage()
    await mountHarness(page, code, '[data-harness-ready]')
    await page.addStyleTag({ content: css })
    const out = []
    for (const width of FONT_WIDTHS) for (const remount of [true, false]) for (const font of [...FONT_SIZES, 16]) {
      const { rows, files } = await page.evaluate(async ({ font, width, remount }) => {
        document.documentElement.style.fontSize = font + 'px'
        window.__fields(width, remount)
        for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done))
        const files = [...document.querySelectorAll('[data-files]')].map((el) => {
          const plus = [...el.querySelectorAll('[data-overflow-list] > div')].at(-1), row = el.querySelector('[data-overflow-list]').closest('.overflow-x-clip')
          return { width: el.dataset.files, folded: !!plus?.getClientRects().length && getComputedStyle(plus).position !== 'absolute', over: plus && row ? plus.getBoundingClientRect().right - (row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight)) : null }
        }).filter((x) => x.folded)
        return { files, rows: [...document.querySelectorAll('[data-kind]')].map((el) => {
          const box = el.querySelector('[data-field-mode]'), arrow = [...(box?.querySelectorAll('svg') ?? [])].filter((x) => x.getClientRects().length && !x.closest('[data-tag-root], [data-avatar-size]')).at(-1)
          const end = arrow ?? [...(box?.children ?? [])].find((x) => x.style.contain) // 唯讀沒有箭頭:看標籤那一格連外距的右緣
          return { kind: el.dataset.kind, right: end ? box.getBoundingClientRect().right - end.getBoundingClientRect().right - (parseFloat(getComputedStyle(end).marginRight) || 0) : null, folded: [...(box?.querySelectorAll('[data-overflow-list] > div') ?? [])].slice(-1).some((plus) => plus.getClientRects().length && getComputedStyle(plus).position !== 'absolute' && /\+\d/.test(plus.textContent)) }
        }) }
      }, { font, width, remount })
      if (rows.length !== 11 || rows.some((x) => !Number.isFinite(x.right))) throw new InstrumentError(`字級 ${font}、欄寬 ${width}px:找不到箭頭(${rows.map((x) => `${x.kind} ${x.right}`).join('、')})`)
      if (width === 320 && files.length < 100) throw new InstrumentError(`字級 ${font}:181 種寬的附件列只有 ${files.length} 種收成「+N」`)
      out.push({ font, width, remount, rows, files })
    }
    if (!out.some((x) => x.font !== 16 && x.rows.some((row) => row.folded))) throw new InstrumentError('字級不是 16 時沒有任何欄位收起 —— 沒量到要抓的情況')
    return out
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}
/** 寫死寬、差一點點的:箭頭前的間隔也拿來用就全部露得完(PeoplePicker/avatar-stack-overflow.ts `spareOf`) */
const FONT_ALL_SHOWN = Object.freeze({ '多人 5 位,寫死寬 160': 20, '多人 8 位,寫死寬 232': 24 })
const fontProblems = (sweep) => sweep.flatMap((x) => {
  const at = `字級 ${x.font}(${x.remount ? '重新掛上' : '開著時改'})`, right = 1 + x.font * 0.75
  return [
    ...x.rows.filter((row) => Math.abs(row.right - right) > 0.6).map((row) => ({ font: x.font, kind: row.kind, text: `${at}、欄寬 ${x.width}px、${row.kind}:箭頭離外框右緣 ${row.right.toFixed(1)}px,應為 ${right.toFixed(1)}px` })),
    ...x.rows.filter((row) => x.width === 320 && FONT_ALL_SHOWN[row.kind] === x.font && row.folded).map((row) => ({ font: x.font, kind: row.kind, text: `${at}、${row.kind}:放得下卻收成「+N」` })),
    ...x.files.filter((file) => !(file.over <= ROOM_TOLERANCE_PX)).map((file) => ({ font: x.font, kind: '附件列', text: `${at}、輸入盒寬 ${file.width}px:附件列的「+N」超出內緣 ${file.over?.toFixed(1)}px` })),
  ]
})

const FONT_MUTANTS = Object.freeze([
  { what: '改回直接記量到的 px', file: 'lib/hug-room.ts', find: /Math\.round\(px\(getComputedStyle\(host\)\.columnGap\) \/ scale\)/, put: 'px(getComputedStyle(host).columnGap)', kinds: ['標籤 2 顆', '標籤 6 顆', '多人 2 位', '多人 8 位', '多人 8 位,停用', '多人 8 位,唯讀', '多人 5 位,寫死寬 160', '多人 8 位,寫死寬 232'], fonts: [18, 20, 24] },
  { what: '寫死的 4px 也拿去換算', file: 'lib/hug-room.ts', find: /px\(host\.style\.columnGap\) \|\| /, put: '', kinds: ['標籤 6 顆,停用', '標籤 6 顆,唯讀'], fonts: [20, 24] },
  { what: '箭頭前的間隔寫死 8', file: 'components/PeoplePicker/avatar-stack-overflow.ts', find: /parseFloat\(inFlow\(frame\) > 1 \? columnGap : paddingRight\) \|\| 0/, put: '(inFlow(frame) > 1 ? 8 : 12)', kinds: { '多人 5 位,寫死寬 160': [20], '多人 8 位,寫死寬 232': [24] } },
  { what: '附件列的間距跟著字級放大', file: 'components/AgentPanel/agent-panel.tsx', find: /style=\{\{ gap: TAG_ROW_GAP_PX \}\}/, put: "style={{ gap: '0.25rem' }}", kinds: ['附件列'], fonts: [18, 20, 24] },
])

/** 附件列(AgentPanel 輸入盒)拖窄再放寬:露幾個都跟用那個寬重新打開相同(BL-1297)。欄位的有範例頁在拖,附件列只有它 */
const FILES_WIDTHS = [640, 100, 300, 640]
const FILES_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from './components/Tooltip/tooltip'
import { AgentPromptInput } from './components/AgentPanel/agent-panel'
const FILES = ['第三季對帳單.xlsx', '合約.pdf', '現場照片.png', '付款排程.xlsx', '會議記錄.docx', '報價單.pdf'].map((label) => ({ id: label, label })), noop = () => {}
const root = createRoot(document.getElementById('root'))
let mounted = 0
window.__box = (width, remount) => flushSync(() => root.render(<TooltipProvider key={remount ? ++mounted : mounted}><div data-harness-ready style={{ width }}><AgentPromptInput value="" onValueChange={noop} onSubmit={noop} attachments={FILES} onRemoveAttachment={noop} /></div></TooltipProvider>))
window.__box(640)`
async function filesDragBack(mutate) {
  const [code, css] = await Promise.all([bundleDsHarness({ root: ROOT, harness: FILES_HARNESS, harnessName: 'files-drag.tsx', mutate }), compileDsCss({ root: ROOT, extraSources: [FILES_HARNESS] })])
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage()
    await mountHarness(page, code, '[data-harness-ready]')
    await page.addStyleTag({ content: css })
    const [dragged, fresh] = await page.evaluate(async (widths) => {
      const walk = async (remount) => {
        const out = []
        for (const [i, width] of widths.entries()) {
          window.__box(width, remount || i === 0)
          for (let frame = 0; frame < 6; frame++) await new Promise((done) => requestAnimationFrame(done))
          out.push([...document.querySelectorAll('[data-overflow-list] [data-tag-root]')].filter((tag) => tag.getClientRects().length).length)
        }
        return out
      }
      return [await walk(false), await walk(true)]
    }, FILES_WIDTHS)
    if (!(fresh[1] < fresh[2] && fresh[2] < fresh[0])) throw new InstrumentError(`附件列 ${FILES_WIDTHS.join(' / ')}px 重新打開各露 ${fresh.join(' / ')} 個:寬窄不同,露的個數沒有跟著變,量不到`)
    return { dragged, fresh, off: FILES_WIDTHS.flatMap((width, i) => (dragged[i] === fresh[i] ? [] : [`輸入盒拖到 ${width}px(第 ${i + 1} 步):附件列露 ${dragged[i]} 個,用這個寬重新打開露 ${fresh[i]} 個`])) }
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}

/** run 判出的產品紅;途中以「沒量到」停下時,最外層從這裡印已經有的 */
const productFindings = []
async function run({ build }) {
  requireStorybookBuild(build)
  const server = await startA11yStaticServer({ rootDirectory: build, defaultFile: 'iframe.html' })
  const index = JSON.parse(readFileSync(join(server.snapshot?.dir ?? build, 'index.json'), 'utf8'))
  for (const id of STORIES) if (!index.entries[id]) throw new InstrumentError(`${id}:建置裡沒有這則 story(改名了就要一起改這張清單)`)
  const candidates = storyCandidates(index)
  const outside = STORIES.filter((id) => !candidates.includes(id))
  if (outside.length) throw new InstrumentError(`清單裡的 ${outside.join('、')} 不在 import 圖的上界裡 —— 上界算錯了,不能拿它驗清單完整`)
  const browser = await launchBrowser()
  const findings = productFindings
  const lines = []
  const clipSeen = {}
  try {
    const page = await newPage(browser)
    for (const order of ORDERS) {
      // 一般時序:上界裡每一則都開、逐格判,順便點名成員;強制時序:只重跑成員(STORIES,上面已驗它等於成員)
      const ids = order === 'normal' ? [ROADMAP, ...candidates.filter((id) => id !== ROADMAP)] : STORIES
      const members = []
      for (const id of ids) {
        const url = storyUrl(server.origin, id, order)
        await openAndSettle(page, url, id, server.notFound)
        const label = `[${order}] ${id.replace(/^design-system-components-/, '')}`
        const load = await collect(page, { label: `${label} 載入`, requireKeys: id === ROADMAP ? ROADMAP_CELLS.map((c) => `cell:${c}`) : [] })
        const listed = STORIES.includes(id)
        if (listed && load.lists === 0) throw new InstrumentError(`${label}:一條單行 Tag 列都沒找到(清單裡的 story 應該都有)`)
        if (load.lists > 0) members.push(id)
        if (load.lists > 0 && !listed) findings.push(`${label}:有 ${load.lists} 條單行 Tag 列,卻不在 STORIES 清單裡(清單漏了 —— 加進去,強制時序才會重跑它)`)
        if (order === 'forced') {
          const forced = await page.evaluate(() => window.__forced?.count ?? 0)
          if (forced <= 0) throw new InstrumentError(`${label}:強制時序沒有生效`)
        }
        findings.push(...load.findings)
        if (load.lists > 0) lines.push(`  ${load.findings.length ? '✗' : '✓'} ${label} 載入:${load.lists} 條 Tag 列、${load.frames} 格、${load.records} 筆變化`)
        if (id === ROADMAP) {
          for (const cellId of ROADMAP_CELLS) {
            const c = await clickCell(page, cellId, order, label)
            findings.push(...c.findings)
            lines.push(`  ${c.findings.length ? '✗' : '✓'} ${label} 點 ${cellId} 進編輯:${c.frames} 格、${c.records} 筆變化${order === 'forced' ? `、改走同一工作的排程訊息 ${c.forced} 則` : ''}`)
          }
        }
        // 標籤被切只看版面,與排程時序無關 → 只在一般時序量;放在這一則的最後(改了寬與字)
        if (order === 'normal') {
          const clip = await tagClip(page, label)
          for (const [kind, n] of Object.entries(clip.seen)) clipSeen[kind] = (clipSeen[kind] ?? 0) + n
          findings.push(...clip.findings)
        }
      }
      if (order === 'normal') {
        const unlisted = members.filter((id) => !STORIES.includes(id)).length
        lines.push(`  ${unlisted ? '✗' : '✓'} [normal] import 圖上界 ${candidates.length} 則 story 全開過:${members.length} 則有單行 Tag 列(清單 ${STORIES.length} 則${unlisted ? `,漏了 ${unlisted} 則` : ''})`)
      }
      if (order === 'normal') {
        for (const id of SINGLE_TAG_STORIES) {
          await openAndSettle(page, storyUrl(server.origin, id, order), id, server.notFound)
          const clip = await tagClip(page, `[normal] ${id.replace(/^design-system-components-/, '')}`)
          if (!clip.seen.single) throw new InstrumentError(`${id}:一顆單選標籤都沒量到`)
          for (const [kind, n] of Object.entries(clip.seen)) clipSeen[kind] = (clipSeen[kind] ?? 0) + n
          findings.push(...clip.findings)
        }
        const missing = Object.keys(CLIP_KINDS).filter((kind) => !clipSeen[kind])
        if (missing.length) throw new InstrumentError(`標籤被切:${missing.map((kind) => CLIP_KINDS[kind]).join('、')}一次都沒量到`)
        lines.push(`  · [normal] 標籤被切:${Object.entries(CLIP_KINDS).map(([kind, name]) => `${name} ${clipSeen[kind] ?? 0} 次`).join('、')}`)
      }
      if (order === 'normal') {
        const label = '[normal] 只有一顆也讓位'
        await openAndSettle(page, storyUrl(server.origin, SOLE_SEARCH.story, order), SOLE_SEARCH.story, server.notFound)
        const m = await soleSearch(page)
        const bad = soleSearchProblems(m)
        findings.push(...bad.map((b) => `${label}(欄寬 ${SOLE_SEARCH.width}px):${b}`))
        lines.push(`  ${bad.length ? '✗' : '✓'} ${label}:欄寬 ${SOLE_SEARCH.width}px,沒打字標籤 ${m.empty.tags} 顆、輸入框露出 ${m.empty.shown}px;打「${SOLE_SEARCH.typed}」字寬 ${m.typed.need}px、露出 ${m.typed.shown}px、標籤 ${m.typed.tags} 顆 ${m.typed.plus}`)
      }
      if (order === 'normal') {
        const sweep = await cutSweep()
        findings.push(...cutProblems(sweep))
        lines.push(`有「…」⇔ 有全文:${sweep.map((x) => `頁面 ${x.page} 放不下的 ${x.cut} 格漏 ${x.missing.length}、放得下多冒 ${x.extra.length}`).join(';')}`)
        const fonts = await fontSweep(), off = fontProblems(fonts)
        findings.push(...off.map((x) => x.text))
        lines.push(`  ${off.length ? '✗' : '✓'} 瀏覽器字級 ${FONT_SIZES.join(' / ')}:${fonts.length} 種畫面、${fonts.reduce((n, x) => n + x.rows.length, 0)} 個欄位,箭頭位置不對 ${off.length} 個`)
        const files = await filesDragBack()
        findings.push(...files.off)
        lines.push(`  ${files.off.length ? '✗' : '✓'} 輸入盒拖窄再放寬 ${FILES_WIDTHS.join(' → ')}px:附件列露 ${files.dragged.join(' → ')} 個,重新打開各露 ${files.fresh.join(' / ')} 個`)
        const counts = await batchLayouts(), red = batchRed(counts)
        for (const kind of red) findings.push(`[normal] 很多個多選欄位(${BATCH_KINDS[kind]}):排版次數跟著個數變多(${BATCH_COUNTS.map((n, k) => `${n} 個 ${counts[kind][k]} 次`).join('、')}),每一個各逼瀏覽器排版一次`)
        lines.push(`  ${red.length ? '✗' : '✓'} [normal] 多選欄位一起量,排版次數:${batchLine(counts)}`)
      }
      // 改容器寬的兩段:決定只由 ResizeObserver → flushSync 這條路做,與 React 排程訊息無關,所以只跑一般時序
      if (order !== 'normal') continue
      {
        const label = `[normal] 寬度掃描 ${SWEEP.label}`
        await openAndSettle(page, storyUrl(server.origin, SWEEP.story, order), SWEEP.story, server.notFound)
        const widths = []
        for (let w = SWEEP.from; w >= SWEEP.to; w -= SWEEP.step) widths.push(w)
        for (let w = SWEEP.to + SWEEP.step; w <= SWEEP.from; w += SWEEP.step) widths.push(w)
        const r = await resizeRow(page, { label, field: SWEEP.label, widths, holdFrames: 1 })
        // 儀器要看得到它要抓的事:掃描範圍必須涵蓋「全顯示」「部分 + N」「只剩 +N」三種狀態,否則邊界窗可能不在範圍裡
        const kinds = new Set(r.states.map((st) => { const [tags, plus] = st.split('|'); return plus === 'null' ? 'all' : Number(tags) > 0 ? 'some' : 'none' }))
        if (kinds.size < 3) throw new InstrumentError(`${label}:${SWEEP.from} → ${SWEEP.to}px 只看到 ${[...kinds].join(' / ')} —— 範圍沒有跨過全部邊界`)
        findings.push(...r.findings)
        lines.push(`  ${r.findings.length ? '✗' : '✓'} ${label}:${SWEEP.from} → ${SWEEP.to} → ${SWEEP.from}px、每 ${SWEEP.step}px 一步,${r.frames} 格、${r.records} 筆變化`)
      }
      {
        const label = `[normal] 縮放中決定 ${SWEEP.label}`
        await openAndSettle(page, storyUrl(server.origin, SWEEP.story, order), SWEEP.story, server.notFound)
        const r = await page.evaluate(SCALE_PROBE, { field: SWEEP.label, from: Math.round(SWEEP.from), to: Math.round(SWEEP.to) })
        if (r.err) throw new InstrumentError(`${label}:${r.err}`)
        if (!r.rows.length) throw new InstrumentError(`${label}:${SWEEP.from} → ${SWEEP.to}px 沒找到任何門檻(沒量到 ≠ 沒問題)`)
        const diff = r.rows.filter((x) => x.plain !== x.scaled)
        for (const x of diff) findings.push(`${label}:容器 ${x.w}px 不縮放顯示「${x.plain}」、祖先 scale(.95) 中決定後顯示「${x.scaled}」(量法受縮放影響;lib/layout-box.ts)`)
        lines.push(`  ${diff.length ? '✗' : '✓'} ${label}:${r.edges.length} 個門檻、${r.rows.length} 個寬,祖先縮放中決定與不縮放相同`)
      }
      {
        const label = `[normal] 依內容寬父層來回 ${HUG_RESIZE.label}`
        await openAndSettle(page, storyUrl(server.origin, HUG_RESIZE.story, order), HUG_RESIZE.story, server.notFound)
        const r = await resizeRow(page, { label, field: HUG_RESIZE.label, widths: HUG_RESIZE.widths, holdFrames: SETTLE_FRAMES })
        // 逐格判之外再直接看結果:父層 400px 時三顆都要在、沒有 +N(判定的「空位」依內容寬時用父層右緣算;這裡不靠它也要紅)
        for (const a of r.at) if (a.w === HUG_RESIZE.allFitAt && (a.tags !== r.total || a.plus)) findings.push(`${label}:父層 ${a.w}px 時只顯示 ${a.tags}/${r.total} 顆${a.plus ? ` + 「${a.plus}」` : ''}(放得下卻沒放回去)`)
        findings.push(...r.findings)
        lines.push(`  ${r.findings.length ? '✗' : '✓'} ${label}:${r.at.map((a) => `${a.w}px → ${a.tags} 顆${a.plus ? ` ${a.plus}` : ''}`).join(' · ')}`)
      }
    }
  } finally {
    await closeBrowserBetweenRounds(browser)
    await server.stop?.()
  }
  return { findings, lines }
}

// ═══════════════════════════════════════════════════════════════════════════
// --selftest
// ═══════════════════════════════════════════════════════════════════════════
const TABLE = [
  { name: '全顯示', m: { total: 2, visible: 2, plus: null, plusW: 0, gap: 4, space: 20, hiddenW: [] }, expect: 'ok' },
  { name: 'backend +1(spike 放不下)', m: { total: 2, visible: 1, plus: 1, plusW: 33, gap: 4, space: 50, hiddenW: [67.84] }, expect: 'ok' },
  { name: '修前「+2」:backend 放得下(RDM-101,編輯態可用 150px)', m: { total: 2, visible: 0, plus: 2, plusW: 35, plusNextW: 33, gap: 4, space: 150, hiddenW: [89.14, 67.84] }, expect: 'room' },
  { name: '修前「+2」:兩顆都放得下(RDM-105)', m: { total: 2, visible: 0, plus: 2, plusW: 35, plusNextW: 33, gap: 4, space: 150, hiddenW: [89.14, 49.97] }, expect: 'room' },
  { name: '修前一般時序的空白格(Tag 收了、+N 還沒畫)', m: { total: 2, visible: 0, plus: null, plusW: 0, gap: 4, space: 150, hiddenW: [89.14, 67.84] }, expect: 'blank' },
  { name: '數字錯(backend 看得見、+N 寫 2)', m: { total: 2, visible: 1, plus: 2, plusW: 35, gap: 4, space: 20, hiddenW: [67.84] }, expect: 'count' },
  { name: '多放一顆差 0.2px(次像素,不算有空位)', m: { total: 3, visible: 1, plus: 2, plusW: 35, plusNextW: 35, gap: 4, space: 104.6, hiddenW: [61.3, 50] }, expect: 'ok' },
  { name: '多放一顆還多 1px(有空位)', m: { total: 3, visible: 1, plus: 2, plusW: 35, plusNextW: 35, gap: 4, space: 105.3, hiddenW: [61.3, 50] }, expect: 'room' },
  // 「+N」字寬不一樣(2026-10-13 獨立驗證):Electronics 105.48 + Food 66.56,「+2」34.97 /「+1」33.02;容器 209.25px 時空位 144.25 ——
  // 第一版修法顯示「+2」,舊判定拿現在的「+2」寬估多放一顆(105.48 + 4 + 34.97 = 144.45 > 143.75)判綠;用「+1」的真寬(142.5)必紅
  { name: '「+N」字寬不同的邊界窗:+2 時空位夠放 Electronics +1', m: { total: 2, visible: 0, plus: 2, plusW: 34.97, plusNextW: 33.02, gap: 4, space: 144.25, hiddenW: [105.48, 66.56] }, expect: 'room' },
  { name: '同一格差 0.25px(剛好放不下)', m: { total: 2, visible: 0, plus: 2, plusW: 34.97, plusNextW: 33.02, gap: 4, space: 142.25, hiddenW: [105.48, 66.56] }, expect: 'ok' },
  // 收起數跨位數:「+10」41.69 →「+9」約 35.5,窗口 6px 起跳
  { name: '收起數跨位數(+10 → +9)的邊界窗', m: { total: 11, visible: 1, plus: 10, plusW: 41.69, plusNextW: 35.5, gap: 4, space: 108, hiddenW: [60, 50, 50, 50, 50, 50, 50, 50, 50, 50] }, expect: 'room' },
  { name: '缺量測', m: { total: 2, visible: 1, plus: 1, gap: 4, hiddenW: [] }, expect: 'instrument' },
  { name: '收起 ≥ 2 顆卻量不到「+(N−1)」的寬', m: { total: 3, visible: 1, plus: 2, plusW: 35, gap: 4, space: 104.6, hiddenW: [61.3, 50] }, expect: 'instrument' },
  { name: '收起的 Tag 量不到寬', m: { total: 2, visible: 1, plus: 1, plusW: 33, gap: 4, space: 10, hiddenW: [0] }, expect: 'instrument' },
]

/** (5) 選單列行尾的對照組:每一種怎麼壞 → 要紅在哪一條。第一格是那一列的名字,行尾緊跟在它後面 */
const ROW_END_SELFTEST = Object.freeze({
  story: 'design-system-internal-menu-展示--disabled-row-dims-once',
  cases: [
    { name: '名字不讓', css: '[data-item-text] { flex: none !important }', expect: '右緣超出那一列' },
    { name: '名字和標籤一起縮', css: '[data-item-text] { flex: 0 1 auto !important } [data-item-slot="label-line-end"] { flex-shrink: 1 !important; min-width: 0 !important }', expect: '名字還沒讓完就先截字' },
    { name: '標籤脫離那一列的排版', css: '[role="option"] { position: relative } [data-item-slot="label-line-end"] { position: absolute !important; right: 12px }', expect: '壓到名字' },
  ],
})
/** (5) 用的範例:只有一顆(單行多選)、換行、單選標籤 */
const CLIP_SELFTEST_STORIES = Object.freeze(['design-system-components-combobox-展示--searchable', 'design-system-components-combobox-設計原則--wrap-rule', SINGLE_TAG_STORIES[0]])

async function selftest({ build }) {
  const bad = []
  for (const row of TABLE) {
    const v = judge(row.m)
    const kind = v.kind
    if (kind !== row.expect) bad.push(`判定表「${row.name}」:期望 ${row.expect},得到 ${kind}(${v.detail})`)
  }
  console.log(`(1) 判定表 ${TABLE.length} 列:${bad.length ? '✗' : '✓'}`)
  // (2) 真對照組:修好的建置上把 RDM-101 編輯格改成修前畫的樣子 → 逐格取樣必須在那一格紅
  requireStorybookBuild(build)
  const server = await startA11yStaticServer({ rootDirectory: build, defaultFile: 'iframe.html' })
  const browser = await launchBrowser()
  try {
    const page = await newPage(browser)
    for (const order of ['normal', 'forced']) {
      {
        await openAndSettle(page, storyUrl(server.origin, ROADMAP, order), ROADMAP, server.notFound)
        const c = await clickCell(page, 'RDM-101:tags', order, `[selftest ${order}]`)
        // (3) 強制時序生效:clickCell 在 forced 時已要求 > 0;這裡另記一行
        if (order === 'forced') console.log(`(3) 強制時序:點擊後 ${c.forced} 則排程訊息改走同一個工作 ✓`)
        // 進編輯,在那一格上疊一份「修前畫面」:Tag 區複製一份(backend 收掉、「+1」寫成「+2」),絕對定位疊在原處、透明、點不到。
        // 不直接改元件自己的 DOM:修好的元件看得到「+N」變寬(它比對每個數字的真寬),同一格就改回來 —— 改它只會量到它的自我修正,不是儀器。
        // 複製的那一份沒有任何元件在管,取樣器看到的就是修前那個畫面、同一個幾何。
        const sel = '[data-cell-id="RDM-101:tags"]'
        await cellToEdit(page, sel)
        const before = await page.evaluate(() => ({ frames: window.__tagRoom.frames, records: window.__tagRoom.records.length }))
        const done = await page.evaluate((s) => {
          const list = [...document.querySelectorAll(`${s} [data-overflow-list]`)][0]
          const container = list?.parentElement
          if (!container) return false
          const fake = container.cloneNode(true)
          fake.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'))
          fake.setAttribute('data-selftest-fake', '')
          const kids = [...fake.querySelector('[data-overflow-list]').children]
          const leaf = [...kids[kids.length - 1].querySelectorAll('*')].find((e) => !e.children.length && /^\+\d+$/.test(e.textContent.trim()))
          if (!kids[0] || !leaf) return false
          kids[0].hidden = true
          leaf.textContent = '+2'
          Object.assign(fake.style, { position: 'absolute', left: `${container.offsetLeft}px`, top: `${container.offsetTop}px`, width: `${container.getBoundingClientRect().width}px`, opacity: '0', pointerEvents: 'none' })
          container.after(fake)
          return true
        }, sel)
        if (!done) throw new InstrumentError(`[selftest ${order}] 找不到要改的 Tag 或 +N`)
        await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
        const out = await collect(page, { label: `[selftest ${order}] 改成修前畫面`, sinceFrame: before.frames, sinceRecord: before.records })
        await page.evaluate(() => document.querySelectorAll('[data-selftest-fake]').forEach((e) => e.remove()))
        const hit = out.findings.find((f) => f.includes('cell:RDM-101:tags') && f.includes('還有空位'))
        if (!hit) bad.push(`(2) [${order}] 把 RDM-101 改成修前「+2」之後沒紅(${out.findings.length} 筆:${out.findings.slice(0, 2).join(' / ')})`)
        else console.log(`(2) [${order}] 改成修前畫面 → 紅:${hit}`)
      }
    }
    // (4) 縮放中決定的對照組(BL-040):量法換回畫面上的寬 → 至少一個寬「縮放中決定」與「不縮放」不同
    {
      // 另開一個瀏覽器(同一個瀏覽器開第二個分頁在本機沙箱會被關掉;改寫過的量法也不能汙染正式那一頁)
      const vbrowser = await launchBrowser()
      const vpage = await newPage(vbrowser)
      await vpage.addInitScript({ content: VISUAL_WIDTH_SCRIPT })
      await openAndSettle(vpage, storyUrl(server.origin, SWEEP.story, 'normal'), SWEEP.story, server.notFound)
      const r = await vpage.evaluate(SCALE_PROBE, { field: SWEEP.label, from: Math.round(SWEEP.from), to: Math.round(SWEEP.to) })
      await closeBrowserBetweenRounds(vbrowser)
      if (r.err) throw new InstrumentError(`(4) 縮放對照組:${r.err}`)
      const diff = r.rows.filter((x) => x.plain !== x.scaled)
      if (!diff.length) bad.push(`(4) 量法換回畫面上的寬之後,${r.rows.length} 個門檻附近的寬「縮放中決定」都與不縮放相同 —— 這一段量不出修前的病`)
      else console.log(`(4) 量法換回畫面上的寬 → ${diff.length} / ${r.rows.length} 個寬不同(例:容器 ${diff[0].w}px 不縮放「${diff[0].plain}」、縮放中「${diff[0].scaled}」)`)
    }
    // (5) 標籤被切的對照組:標籤改回不能縮(修前的 shrink-0)→ 三種不走「量完再收」的列各自必紅;同一頁沒改時必綠
    {
      const cbrowser = await launchBrowser() // 理由同 (4):同一個瀏覽器開第二個分頁會被關掉
      const cpage = await newPage(cbrowser)
      const red = {}, clean = []
      let tooFar = 0
      for (const id of CLIP_SELFTEST_STORIES) {
        await openAndSettle(cpage, storyUrl(server.origin, id, 'normal'), id, server.notFound)
        clean.push(...(await tagClip(cpage, id)).findings)
        const reach = await cpage.addStyleTag({ content: '[data-overflow-list] > :has(> [data-tag-root]) { margin-inline-end: -5px !important }' }) // 留白 4,多用 1
        tooFar += (await tagClip(cpage, id)).bad.filter((b) => b.kind === 'one').length
        await reach.evaluate((el) => el.remove())
        await cpage.addStyleTag({ content: '[data-tag-root] { flex-shrink: 0 !important }' })
        for (const b of (await tagClip(cpage, id)).bad) red[b.kind] = (red[b.kind] ?? 0) + 1
      }
      {
        const { story, cases } = ROW_END_SELFTEST, page = cpage
        await openAndSettle(page, storyUrl(server.origin, story, 'normal'), story, server.notFound)
        const still = await tagClip(page, story)
        if (!still.seen.rowEnd) throw new InstrumentError(`${story}:一顆選單列行尾的標籤都沒量到`)
        clean.push(...still.findings)
        for (const { name, css, expect } of cases) {
          const style = await page.addStyleTag({ content: css })
          const hits = (await tagClip(page, story)).findings.filter((f) => f.includes(expect))
          await style.evaluate((el) => el.remove())
          if (!hits.length) bad.push(`(5) 選單列行尾:${name}之後沒紅「${expect}」`)
          else console.log(`(5) 選單列行尾:${name} → 紅 ${hits.length} 次,例:${hits[0]}`)
        }
      }
      await closeBrowserBetweenRounds(cbrowser)
      if (clean.length) bad.push(`(5) 沒改時就紅:${clean.slice(0, 3).join(' / ')}`)
      const missed = ['one', 'wrap', 'single'].filter((kind) => !red[kind])
      if (!tooFar) bad.push('(5) 只有一顆的再多用 1px 之後沒紅')
      else console.log(`(5) 只有一顆的再多用 1px → 紅 ${tooFar} 次`)
      if (missed.length) bad.push(`(5) 標籤改回不能縮之後,${missed.map((kind) => CLIP_KINDS[kind]).join('、')}沒紅`)
      else console.log(`(5) 標籤改回不能縮 → 紅:${Object.entries(red).map(([kind, n]) => `${CLIP_KINDS[kind]} ${n} 次`).join('、')}`)
    }
    // (6) 只有一顆也讓位的對照組:打了字還當成沒打 → 標籤留著,打的字必看不到;同一頁沒改時必綠。
    // 只藏量尺不夠:量得到量不到之外,決定還看量尺裡有沒有字(OverflowIndicator/overflow-tag-list.tsx `soleStays`),有字就收成「+1」
    for (const css of ['', '[data-inline-search-mirror] { display: none !important }']) {
      const sbrowser = await launchBrowser() // 理由同 (4)
      const spage = await newPage(sbrowser)
      await openAndSettle(spage, storyUrl(server.origin, SOLE_SEARCH.story, 'normal'), SOLE_SEARCH.story, server.notFound)
      if (css) {
        await spage.addStyleTag({ content: css })
        await spage.evaluate(() => {
          const text = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent')
          Object.defineProperty(Node.prototype, 'textContent', { ...text, get() { return this instanceof Element && this.matches('[data-inline-search-mirror]') ? '' : text.get.call(this) } })
        })
      }
      const problems = soleSearchProblems(await soleSearch(spage))
      await closeBrowserBetweenRounds(sbrowser)
      if (!css && problems.length) bad.push(`(6) 沒改時就紅:${problems.join(' / ')}`)
      if (css && !problems.some((x) => x.startsWith('打了字'))) bad.push(`(6) 打了字還當成沒打之後,只有一顆沒紅(${problems.join(' / ') || '0 筆'})`)
      else if (css) console.log(`(6) 打了字還當成沒打 → 紅:${problems.find((x) => x.startsWith('打了字'))}`)
    }
    // (8) 有「…」⇔ 有全文的對照組
    for (const m of CUT_MUTANTS) {
      const problems = cutProblems(await cutSweep((path, src) => (path.endsWith('hooks/use-truncated.ts') ? replaceOnce(src, m.find, m.put) : src)))
      if (!problems.length || !problems.every((x) => x.includes(m.red))) bad.push(`(8) ${m.what}:應該只紅「${m.red}」,得到 ${problems.join(' / ') || '沒有紅'}`)
      else console.log(`(8) ${m.what} → 紅:${problems[0]}`)
    }
    // (9) 字級的對照組:剛好那幾種欄位、那幾種字級紅
    for (const m of FONT_MUTANTS) {
      const problems = fontProblems(await fontSweep((path, src) => (path.endsWith(m.file) ? replaceOnce(src, m.find, m.put) : src)))
      const got = [...new Set(problems.map((x) => `${x.kind} ${x.font}`))].sort(), want = (m.fonts ? m.kinds.map((kind) => [kind, m.fonts]) : Object.entries(m.kinds)).flatMap(([kind, fonts]) => fonts.map((font) => `${kind} ${font}`)).sort()
      if (got.join() !== want.join()) bad.push(`(9) ${m.what}:應該剛好紅 ${want.join('、')},得到 ${got.join('、') || '沒有紅'}`)
      else console.log(`(9) ${m.what} → 紅 ${problems.length} 個:${problems[0].text}`)
    }
    // (10) 拖窄再放寬的對照組
    {
      const { off } = await filesDragBack((path, src) => (path.endsWith('lib/hug-room.ts') ? replaceOnce(src, /row\.px = layoutContentInlineSize\(row\.entry\.slot\)/, 'row.px = (row.entry.slot as any).__least = Math.min((row.entry.slot as any).__least ?? Infinity, layoutContentInlineSize(row.entry.slot))') : src))
      if (off.length !== 2) bad.push(`(10) 附件列那一格只記最窄的那一次:應該剛好放寬的兩步紅,得到 ${off.join(' / ') || '沒有紅'}`)
      else console.log(`(10) 附件列那一格只記最窄的那一次 → 紅:${off.join(' / ')}`)
    }
    // (7) 一起量的對照組:三種各拿掉一個條件,剛好那一種的次數跟著變多
    for (const m of BATCH_MUTANTS) {
      const counts = await batchLayouts((path, src) => (path.endsWith('lib/hug-room.ts') ? replaceOnce(src, m.find, m.put) : src))
      const red = batchRed(counts)
      if (red.join() !== m.red.join()) bad.push(`(7) ${m.what}:應該剛好紅 ${m.red.join()},得到 ${red.join() || '沒有紅'}(${batchLine(counts)})`)
      else console.log(`(7) ${m.what} → 紅:${batchLine(counts)}`)
    }
  } finally {
    await closeBrowserBetweenRounds(browser)
    await server.stop?.()
  }
  return bad
}

async function cellToEdit(page, sel) {
  if (await page.evaluate((s) => !!document.querySelector(`${s} [role="combobox"]`), sel)) return
  const box = await page.locator(sel).boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  const settled = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  if (!settled.ok || !(await page.evaluate((s) => !!document.querySelector(`${s} [role="combobox"]`), sel))) throw new InstrumentError('點不進編輯')
}

// ═══════════════════════════════════════════════════════════════════════════
const build = resolve(ROOT, arg('build', 'storybook-static'))
try {
  if (SELFTEST) {
    const bad = await selftest({ build })
    if (bad.length) { console.log(`\n✗ --selftest 失敗:\n  ${bad.join('\n  ')}`); process.exit(1) }
    console.log('\n✓ --selftest:判定表全對、疊上修前畫面兩種時序都紅、強制時序有生效、標籤改回不能縮時三種列都紅、打了字還當成沒打時只有一顆紅、多選欄位各量各的時紅')
  } else {
    const { findings, lines } = await run({ build })
    console.log(lines.join('\n'))
    if (findings.length) {
      console.log(`\n✗ ${findings.length} 處「還有空位卻顯示 +N」、數字對不上(combobox.spec.md「單行溢出」)或標籤被切(data-table.spec.md「禁止事項」):`)
      for (const f of findings.slice(0, 60)) console.log('  · ' + f)
      if (findings.length > 60) console.log(`  …另 ${findings.length - 60} 筆`)
      process.exit(1)
    }
    console.log(`\n✓ ${ORDERS.join(' / ')} 時序、上界內全部 story(清單 ${STORIES.length} 則有 Tag 列)與兩段改寬的每一格畫面都沒有「還有空位卻顯示 +N」,很多個多選欄位掛上時一起量`)
  }
} catch (error) {
  if (error instanceof InstrumentError) {
    console.log(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}(沒量到,不是產品裁決,也不算通過)`)
    if (productFindings.length) console.log(`❌ 同時有產品紅:\n  ${productFindings.slice(0, 60).join('\n  ')}`)
    process.exit(1)
  }
  throw error
}
