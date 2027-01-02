#!/usr/bin/env node
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#Cell 規則 「- **命中區**【Q6(定)、總帳更正 #3】:滑過有樣式變化的位置,按下去就必須觸發它」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#Cell 規則 「| 事件列 / 長條(含唯讀) | 開詳情(或呼叫 `onEventClick`);**不新增**(格子略過)」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#A11y 預設 「- **Esc / 點外面關閉**:Radix 處理(可被 `onEscapeKeyDown` / `onPointerDownOutside` 攔截)」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#現在時間線(D9) 「沒傳 `today` 時切進週 / 日當下取一次」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#鍵盤【VIEW-KB(定):甲 方向鍵走得到每個時段】 「週 / 日的停靠點 = 進格那一格(同 `Esc` 出格),不是那天的第一格」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「**詳情開著時事件被移走**:還在這一段 → 焦點給它的新列;不在 → 議程沒有日期停靠點,照 `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」給下一列」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「日期沒換、只是事件整份換了編號 → 原來位置的那一列」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「**從外面換日期,握著焦點的那一列不見了**:下一列 → 上一列(還畫著的)→ 新的第一列」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「議程本身(清空時)」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#A11y 預設 「- **握著焦點的那一格不見了,焦點不掉出格子區**」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#鍵盤【VIEW-KB(定):甲 方向鍵走得到每個時段】 「焦點到新的一段裡今天(不在就第一天)的**同一列**」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「- **從外面換日期,握著焦點的那一列不見了**」
// @implements packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md#消費者變異點 「**換字不必靠它**:hook 每次重畫比一次元素裡的文字(不觸發版面計算),字換了才在下一幀重量,DOM 節點不換」
/**
 * @gate-contract
 *   保證: 頁面上有一個非 modal 浮層開著(例:行事曆工具列的「來源」)時,點月曆裡的東西 —— 事件、「+N」、跨日長條的第 3 天、唯讀事件、日期鈕、
 *        格內空白、週檢視的事件方塊與時間格「+N」—— 那個浮層照「點外面關閉」關掉;同時月曆自己的命中區不變:點事件 / 「+N」/ 長條 / 唯讀事件
 *        **不新增**(onDateClick 0 次),點日期鈕新增 1 次(不是 2 次)。
 *        每一列直接量 Radix 判「外面的點擊有沒有被攔下」的那幾個事件 —— pointerup / mousedown / mouseup / click 都冒泡到 document
 *        (`@radix-ui/react-dismissable-layer` 1.2.1 `usePointerDownOutside`:其中任一個在 document 冒泡階段沒收到 = 被攔下、不關;
 *        `@radix-ui/react-popover` 1.3.1 起 PopoverContent 開 `deferPointerDownOutside`)。這幾個事件都到得了 document,與 Radix 哪一版無關;
 *        浮層實際有沒有關另外直接量(舊版 1.1.15 按下就關,新版要等到 click)。
 *        規則:`components/Calendar/calendar.spec.md`「命中區」(「不新增」由格子自己判、不擋冒泡)、`calendar-views.spec.md` 空白時段那條、
 *        `patterns/overlay-surface/overlay-surface.spec.md`「Esc / 點外面關閉」。
 *        2026-12-22 起同一份原始碼 harness 另量三件「資料或時間變了,月曆要跟上」的事(F / N / T 列):詳情開著時事件離開原位,Esc 後焦點有落點、不掉到 body
 *        (`calendar.spec.md`「事件詳情浮層」、`calendar-views.spec.md`「鍵盤」「議程」);沒傳 `today` 時切進週 / 日當下現在線就在此刻;
 *        工具列標題換字後,截斷才出全文、沒截斷不出(`truncated-text.spec.md`;字沒換的重畫不讀版面)。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造回一個根因突變(MUTANTS):事件 / 「+N」/ 日期鈕擋冒泡(2026-12-03 前的寫法)、
 *        格子不略過落在自己子元素上的點擊;每個突變必須**剛好**紅它負責的那幾列,契約列每一條都要被某個突變弄紅過。
 *   綠: 現行原始碼每列都量到且符合;對照列(點格內空白:新增 1 次、浮層關 —— 修前就對)在現行原始碼與每個突變上都綠。
 *        harness 載不起來 / 目標找不到或被蓋住 / 點了事件卻沒開事件(點擊沒落在它上面)/ 浮層一開始就沒開 = 儀器失效(INSTRUMENT-FAIL,exit 1)。
 *   版本: 每一趟印出這棵樹解析到的 @radix-ui/react-popover / react-dismissable-layer 版本。DS 鎖檔(1.1.15 / 1.1.11)上「浮層有沒有關」擋冒泡也會關
 *        (按下就關),所以契約以「事件到得了 document」為準、兩版都會紅;CI 另在範圍內最新依賴上跑一次判定(`scripts/gates/static/ds-range-latest-root.mjs`,
 *        消費端實際拿到的版本 —— 那裡擋冒泡就是浮層不關)。
 *   註: 2026-12-03 新增(BL-214 (B),下游回報 ws-1203-2「一個浮層開著時點 Calendar 的事件或「+N」,原本那個浮層不關(兩個同時開)」)。
 *        不需要 storybook(DS 原始碼打包進空白頁,`scripts/lib/ds-source-harness.mjs`)。
 *
 * ── 判定表(列名 = <檢視>-<點哪裡>)──
 *   M-event / M-more / M-bar-day3 / M-readonly   月檢視:點有時段的事件 / 「+N」/ 跨日長條的第 3 天 / 唯讀事件 → 浮層關、四個事件到 document、onDateClick 0
 *   M-date                                         月檢視:點日期鈕 → 浮層關、到 document、onDateClick 剛好 1
 *   W-tile / W-more                                週檢視:點事件方塊 / 時間格「+N」→ 浮層關、到 document、onDateClick 0
 *   F-week / F-day / F-week-bar                    週 / 日檢視詳情開著、事件被移走,Esc → 焦點在原本那一格(時段格 / 全天格)
 *   F-agenda-moved / -next / -gone / -last         議程:事件改到別天 → 它的新列;中間那一列移走 → 下一列;最後一列移走 → 上一列;清空 → 議程本身
 *   P-month / -today / P-week / P-day / P-view     從外面換月 / 週 / 日 / 檢視,握著焦點的那一格不見 → 新畫面的停靠點(週 / 日留在同一個時刻)(BL-1354)
 *   F-agenda-renew / P-agenda-renew / -renew-turn  議程:事件整份換了編號 → 原來位置那一列;同時換了日期 → 新的第一列
 *   P-agenda / -empty / P-tile / P-tile-week       議程換日期 → 還在的下一列 / 議程本身;握著焦點的事件被拿掉 → 它那一格
 *   P-detail-agenda                                議程詳情開著時從外面換日期,原本的列都不在了,關掉之後 → 新的第一列
 *   P-list / P-detail                              「+N」清單 / 詳情開著時從外面換月,關掉之後 → 新畫面的停靠點
 *   P-dialog / -week / -same / -program / P-no-scroll 從格子打開的產品對話框開著時、或打開的同一次更新裡換段,關掉之後 → 同上;頁面捲走以後接上,頁面不捲動
 *   P-outside / P-left                             焦點已經到外面 / 已經在頁面本身 → 不搶
 *   N-week / N-day                                 09:00 掛月檢視、14:00 切週 / 日 → 現在線在 14:00
 *   T-grow / T-shrink / T-idle                     工具列標題短 → 長有提示、長 → 短沒有(兩者 DOM 節點不換)、字沒換的重畫讀 scrollWidth 0 次
 *   C-turn-key / C-turn-week-key / C-turn-next     [對照] 使用者自己按 PageDown / 「下個月」→ 照舊
 *   C-focus-month / C-focus-stay / C-tip-long      [對照] 月檢視移走 → 日期鈕;沒移走 → 原方塊;標題一開始就長 → 有提示
 *   F 列的場景裡,行事曆後面還有一顆別的按鈕:開啟者不見、行事曆自己又沒接手時,共用的那一支(`lib/overlay-focus-return.ts` landingNear)會走到那一顆,
 *   不會剛好落回該去的格子 —— 少了這顆,拿掉行事曆自己的接手也全綠(2026-12-24)
 *   C-month-blank / C-week-blank                   [對照] 點格內空白 → 浮層關、到 document、onDateClick 1(修前就對;證明量具看得到「關」與「新增」)
 *
 * 用法:
 *   node scripts/gates/browser/calendar-outside-dismiss-invariant.mjs                判定(現行原始碼)
 *   node scripts/gates/browser/calendar-outside-dismiss-invariant.mjs --selftest     對照組(全部單一根因突變;基準 = 一趟完整判定)
 *   node scripts/gates/browser/calendar-outside-dismiss-invariant.mjs --selftest --shard=<k>/<n>   CI matrix 用:只在第 0 片跑,其他片印略過、exit 0
 *   node scripts/gates/browser/calendar-outside-dismiss-invariant.mjs --root=<dir>   改量另一棵原始碼(修改前的基準樹 / 範圍內最新依賴的樹)
 */
import { lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { PageException, freezeNow, pageExceptionControl, productLine, unheardControl, watchPage } from '../../lib/page-exceptions.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, WAIT_CAP_MS, bundleDsHarness, compileDsCss, mountHarness, radixOverlayVersions, mutantFor, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'

const SELFTEST = process.argv.includes('--selftest')
/** `--shard=<k>/<n>`:一趟數十秒,不值得分片,整支只在第 0 片跑 */
const SHARD = (() => {
  const raw = process.argv.find((a) => a.startsWith('--shard='))?.slice('--shard='.length)
  if (raw == null) return null
  const m = /^(\d+)\/(\d+)$/.exec(raw)
  if (!m || +m[1] >= +m[2]) { console.error(`✗ --shard=${raw} 格式錯(要 k/n、0 ≤ k < n)`); process.exit(1) }
  return { k: +m[1], n: +m[2] }
})()
if (SHARD && SHARD.k !== 0) { console.log(`· calendar-outside-dismiss:分片 ${SHARD.k}/${SHARD.n} 不跑(只在第 0 片跑)`); process.exit(0) }
const SOURCE_ROOT = resolveSourceRoot()
const VIEWPORT = { width: 1280, height: 800 }

const ROWS = {
  'M-event': { view: 'month', target: 'event', dates: 0, title: '月檢視:點有時段的事件' },
  'M-more': { view: 'month', target: 'more', dates: 0, title: '月檢視:點「+N」' },
  'M-bar-day3': { view: 'month', target: 'bar', dates: 0, title: '月檢視:點跨日長條的第 3 天' },
  'M-readonly': { view: 'month', target: 'readonly', dates: 0, title: '月檢視:點唯讀事件' },
  'M-date': { view: 'month', target: 'date', dates: 1, title: '月檢視:點日期鈕(新增剛好 1 次)' },
  'W-tile': { view: 'week', target: 'event', dates: 0, title: '週檢視:點事件方塊' },
  'W-more': { view: 'week', target: 'more', dates: 0, title: '週檢視:點時間格「+N」' },
  'C-month-blank': { view: 'month', target: 'blank', dates: 1, control: true, title: '月檢視:點格內空白(新增 1 次)' },
  'C-week-blank': { view: 'week', target: 'blank', dates: 1, control: true, title: '週檢視:點空白時段(新增 1 次)' },
}
/** 詳情開著時對事件做一件事再按 Esc(`keep` = 畫面上只留這幾筆):`gone` = 鍵盤打開、從 events 拿掉(詳情自己關;最後一下是滑鼠時照「非 modal 不搶焦點」不量)、`away` = 改到 4/20(離開看得見的範圍)、`moved` = 改到 3/14;expect = 焦點該在的選擇器 */
const FOCUS_ROWS = {
  'F-week': { view: 'week', id: 'e1', change: 'away', expect: '[data-calendar-slot="2026-03-12|18"]', title: '週檢視:事件移走 → 原本那一格(9:00)' },
  'F-day': { view: 'day', id: 'e1', change: 'gone', expect: '[data-calendar-slot="2026-03-12|18"]', title: '日檢視:事件移走 → 原本那一格(9:00)' },
  'F-week-bar': { view: 'week', id: 'bar', date: 17, at: 'center', change: 'away', expect: '[data-calendar-slot="2026-03-17|allday"]', title: '週檢視:跨日長條移走 → 點的那一天的全天格' },
  'F-agenda-moved': { view: 'agenda', id: 'e1', change: 'moved', expect: '[data-calendar-agenda-day="2026-03-14"] [data-calendar-event-id="e1"]', title: '議程:事件改到 3/14 → 它的新列' },
  'F-agenda-next': { view: 'agenda', id: 'e3', change: 'away', expect: '[data-was-next-row]', title: '議程:中間那一列移走 → 下一列' },
  'F-agenda-gone': { view: 'agenda', id: 'e2', keep: ['e1', 'e2'], change: 'away', expect: '[data-calendar-list-row][data-calendar-event-id="e1"]', title: '議程:最後一列移走 → 上一列' },
  'F-agenda-renew': { view: 'agenda', id: 'e3', change: 'renew', expect: '[data-calendar-list-row][data-calendar-event-id="2-e4"]', title: '議程:中間那一列拿掉、其他每一筆換了編號 → 原來位置那一列' },
  'F-agenda-last': { view: 'agenda', id: 'e1', keep: ['e1'], change: 'gone', expect: '[data-calendar-view="agenda"]', title: '議程:最後一筆移走 → 議程本身' },
  'C-focus-month': { view: 'month', id: 'e1', change: 'away', expect: '[data-calendar-day="2026-03-12"]', control: true, title: '月檢視:事件移走 → 日期鈕' },
  'C-focus-stay': { view: 'week', id: 'e1', change: null, expect: '[data-calendar-tile][data-calendar-event-id="e1"]', control: true, title: '週檢視:事件沒動 → 原方塊' },
}
/**
 * 產品從外面換日期 / 換檢視 / 拿掉事件(`act`),握著焦點的那一格不見了:焦點在 `at` → 應在 `expect`(`body` = 不搶)。
 * `left` = 換之前焦點先離開到哪裡;`open` = 換之前先按 Enter 打開浮層(`program` = 不按鍵,由程式打開)、`jump` = 打開的同一次更新裡就換日期、`then` = 換完再按的鍵;`press` = 使用者自己按的鍵(焦點不該被多搬一次)。14:00 = 第 28 格。
 */
const TURN_ROWS = {
  'P-month': { view: 'month', at: '[data-calendar-day="2026-03-12"]', act: { date: [2026, 6, 15] }, expect: '[data-calendar-day="2026-07-01"]', title: '月檢視:從外面換到 7 月 → 1 號' },
  'P-month-today': { view: 'month', from: [2026, 6, 15], at: '[data-calendar-day="2026-07-15"]', act: { date: [2026, 2, 12] }, expect: '[data-calendar-day="2026-03-20"]', title: '月檢視:從外面換回今天那個月 → 今天' },
  'P-week': { view: 'week', at: '[data-calendar-slot="2026-03-12|28"]', act: { date: [2026, 6, 15] }, expect: '[data-calendar-slot="2026-07-12|28"]', title: '週檢視:從外面換週 → 第一天的同一個時刻(14:00)' },
  'P-day': { view: 'day', at: '[data-calendar-slot="2026-03-12|28"]', act: { date: [2026, 6, 15] }, expect: '[data-calendar-slot="2026-07-15|28"]', title: '日檢視:從外面換日 → 那一天的同一個時刻(14:00)' },
  'P-agenda': { view: 'agenda', at: 'button[data-calendar-event-id="e1"]', act: { date: [2026, 2, 16] }, expect: 'button[data-calendar-list-row]', title: '議程:從外面換日期 → 還在的下一列' },
  'P-agenda-empty': { view: 'agenda', at: 'button[data-calendar-event-id="e1"]', act: { date: [2026, 6, 15] }, expect: '[data-calendar-view="agenda"]', title: '議程:換到沒有事件的日期 → 議程本身' },
  'P-agenda-renew': { view: 'agenda', at: 'button[data-calendar-event-id="e3"]', gone: 'e3', renew: true, expect: 'button[data-calendar-event-id="2-e4"]', title: '議程:握著焦點的事件拿掉、其他每一筆換了編號 → 原來位置那一列' },
  'P-agenda-renew-turn': { view: 'agenda', at: 'button[data-calendar-event-id="e3"]', gone: 'e3', renew: true, act: { date: [2026, 2, 16] }, expect: 'button[data-calendar-event-id="2-bar"]', title: '議程:換日期、事件也整份換了編號 → 新的第一列' },
  'P-view': { view: 'month', at: '[data-calendar-day="2026-03-12"]', act: { view: 'week' }, expect: '[data-calendar-slot="2026-03-08|18"]', title: '從外面由月換成週 → 週檢視的停靠點' },
  'P-tile': { view: 'month', at: '[data-calendar-event-id="e1"]', gone: 'e1', expect: '[data-calendar-day="2026-03-12"]', title: '月檢視:握著焦點的事件被拿掉 → 那一天' },
  'P-tile-week': { view: 'week', at: '[data-calendar-event-id="e1"]', gone: 'e1', expect: '[data-calendar-slot="2026-03-12|18"]', title: '週檢視:握著焦點的事件被拿掉 → 它那一格(9:00)' },
  'P-list': { view: 'month', at: '[data-calendar-more="2026-03-12"]', open: true, act: { date: [2026, 6, 15] }, expect: '[data-calendar-day="2026-07-01"]', title: '「+N」清單開著,從外面換到 7 月 → 1 號' },
  'P-detail': { view: 'month', at: '[data-calendar-event-id="e1"]', open: true, act: { date: [2026, 6, 15] }, then: 'Escape', expect: '[data-calendar-day="2026-07-01"]', title: '詳情開著,從外面換到 7 月再按 Esc → 1 號' },
  'P-detail-agenda': { view: 'agenda', at: 'button[data-calendar-event-id="e1"]', open: true, act: { date: [2026, 2, 19] }, then: 'Escape', expect: 'button[data-calendar-event-id="ro"]', title: '議程:詳情開著,從外面換到原本的列都不在的日期再按 Esc → 新的第一列' },
  'P-dialog': { view: 'month', at: '[data-calendar-day="2026-03-12"]', open: true, act: { date: [2026, 6, 15] }, then: 'Escape', expect: '[data-calendar-day="2026-07-01"]', title: '從日期打開產品的對話框,開著時換到 7 月,關掉 → 1 號' },
  'P-dialog-week': { view: 'week', at: '[data-calendar-slot="2026-03-12|28"]', open: true, act: { date: [2026, 6, 15] }, then: 'Escape', expect: '[data-calendar-slot="2026-07-12|28"]', title: '從時段打開對話框,開著時換週,關掉 → 第一天的同一個時刻' },
  'P-dialog-same': { view: 'month', at: '[data-calendar-day="2026-03-12"]', open: true, jump: [2026, 6, 15], then: 'Escape', expect: '[data-calendar-day="2026-07-01"]', title: '按日期,同一次更新裡打開對話框又換到 7 月,關掉 → 1 號' },
  'P-dialog-program': { view: 'month', at: '[data-calendar-day="2026-03-12"]', open: 'program', jump: [2026, 6, 15], then: 'Escape', expect: '[data-calendar-day="2026-07-01"]', title: '沒有按任何鍵,由程式在同一次更新裡打開對話框又換到 7 月,關掉 → 1 號' },
  'P-no-scroll': { view: 'month', at: '[data-calendar-day="2026-03-12"]', tall: true, act: { date: [2026, 6, 15] }, expect: '[data-calendar-day="2026-07-01"]', title: '頁面已經捲到行事曆下面 → 焦點接上,頁面不捲動' },
  'P-outside': { view: 'month', at: '[data-calendar-day="2026-03-12"]', left: '#after-calendar', act: { date: [2026, 6, 15] }, expect: '#after-calendar', title: '焦點已經到行事曆外面的按鈕 → 不搶' },
  'P-left': { view: 'month', at: '[data-calendar-day="2026-03-12"]', left: 'body', act: { date: [2026, 6, 15] }, expect: 'body', title: '焦點已經離開(在頁面本身)→ 不搶回來' },
  'C-turn-key': { view: 'month', at: '[data-calendar-day="2026-03-12"]', press: 'PageDown', expect: '[data-calendar-day="2026-04-12"]', control: true, title: '使用者自己按 PageDown → 下個月同一天' },
  'C-turn-week-key': { view: 'week', at: '[data-calendar-slot="2026-03-12|28"]', press: 'PageDown', expect: '[data-calendar-slot="2026-03-19|28"]', control: true, title: '週檢視自己按 PageDown → 下一週同一天同一個時刻' },
  'C-turn-next': { view: 'month', at: '[data-calendar-toolbar] button[aria-label="下個月"]', press: 'Enter', expect: '[data-calendar-toolbar] button[aria-label="下個月"]', control: true, title: '按「下個月」→ 焦點留在那一顆' },
}
/** 標題列寬:「2026年3月」放得下、跨月那一週的標題放不下(前提在頁面上量,不成立 = 儀器失效) */
const TITLE_WIDTH = 300
const MONTH_STOPPERS = ['M-event', 'M-more', 'M-bar-day3', 'M-readonly', 'M-date']

/** `block` = 這個突變碰得到的那一組列(不寫 = 點外面那一組);selftest 只跑那一組,基準一趟跑全部 */
const MUTANTS = [
  {
    id: 'tile-stop-propagation',
    what: '事件方塊的 onClick 擋冒泡(2026-12-03 前的寫法:不讓格子新增;長條與唯讀的事件同一支 onClick)',
    file: 'components/Calendar/calendar-event-piece.tsx', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: ['M-event', 'M-bar-day3', 'M-readonly', 'W-tile'],
    apply: (src) => replaceOnce(src, /(\n(\s*)\/\/ 不略過會在錯的日子新增[^\n]*\n)/, (m, line, indent) => `${line}${indent}e.stopPropagation()\n`),
  },
  {
    id: 'more-stop-propagation',
    what: '月格「+N」的 onClick 擋冒泡(2026-12-03 前的寫法)',
    file: 'components/Calendar/calendar-more-list.tsx',
    expectRed: ['M-more'],
    apply: (src) => replaceOnce(src, /style=\{\{ gridRow: trigger\.gridRow \}\}/, 'style={{ gridRow: trigger.gridRow }}\n            onClick={(e) => { e.stopPropagation() }}'),
  },
  {
    id: 'date-button-stop-propagation',
    what: '日期鈕的 onClick 擋冒泡(2026-12-03 前的寫法)',
    file: 'components/Calendar/calendar-month-grid.tsx', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: ['M-date'],
    apply: (src) => replaceOnce(src, /(\n(\s*)\/\/ 格子略過落在日期鈕上的點擊[^\n]*\n)/, (m, line, indent) => `${line}${indent}e.stopPropagation()\n`),
  },
  {
    id: 'month-cell-no-skip',
    what: '月格不略過落在日期鈕 / 事件 / 「+N」上的點擊(拿掉擋冒泡、卻沒換成格子自己判 —— 點事件也新增、點日期鈕新增兩次)',
    file: 'components/Calendar/calendar-month-grid.tsx', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: MONTH_STOPPERS,
    // 錨點帶下一行 `dayStopOf(e.currentTarget)`:只認日期格那一支。2026-12-04 BL-004(efde52360)週數格的整格 onClick 用了逐字相同的
    // 略過判斷,只比那一行會命中 2 次 → replaceOnce 照設計停下(PR #187 CI 第 0 片紅的就是這裡);週數格不在這支閘的契約列裡。
    apply: (src) => replaceOnce(src, /if \(!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, CALENDAR_OWN_CLICK\)\) return(\n\s*dayStopOf\(e\.currentTarget\))/, 'if (!pressLandedInDom(e)) return$1'),
  },
  {
    id: 'week-cell-no-skip',
    what: '週檢視的格子不略過落在事件方塊 / 「+N」上的點擊',
    file: 'components/Calendar/calendar-time-grid.tsx', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: ['W-tile', 'W-more'],
    apply: (src) => replaceOnce(src, /if \(!onDateActivate \|\| !pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, CALENDAR_OWN_CLICK\)\) return/, 'if (!onDateActivate || !pressLandedInDom(e)) return'),
  },
  {
    id: 'detail-no-slot-fallback',
    block: 'focus',
    what: '詳情關閉的後備只認月檢視的日期停靠點(2026-12-22 前)',
    file: 'components/Calendar/calendar-detail-state.ts',
    expectRed: ['F-week', 'F-day', 'F-week-bar'],
    // 新畫面的停靠點(BL-1354)也一起拿掉:點方塊時停靠點剛好在同一格,留著它量不出少了哪一條
    apply: (src) => replaceOnce(replaceOnce(src, /\n\s*\?\? \(target\.originSlot \? [^\n]*/, ''), /\n\s*\?\? calendarTabStop\(gridRef\.current\)/, ''),
  },
  {
    id: 'detail-no-origin-slot',
    block: 'focus',
    what: '詳情關閉時不認「原本那一格」,直接給停靠點(兩者不在同一格才看得出來:點的是長條的第 2 天)',
    file: 'components/Calendar/calendar-detail-state.ts',
    expectRed: ['F-week-bar'],
    apply: (src) => replaceOnce(src, /\n\s*\?\? \(target\.originSlot \? [^\n]*/, ''),
  },
  {
    id: 'agenda-no-grid-ref',
    block: 'focus',
    what: '議程沒接格子區的 ref(2026-12-22 前):找不到事件的新列,也沒有地方接力',
    file: 'components/Calendar/calendar-agenda.tsx',
    expectRed: ['F-agenda-moved', 'F-agenda-gone', 'F-agenda-renew', 'F-agenda-last'],
    apply: (src) => replaceOnce(src, /\n\s*ref=\{gridRef\}/, ''),
  },
  {
    id: 'relay-previous-first',
    block: 'focus',
    what: '接力順序顛倒:先找上一列、沒有才找下一列(議程與別的清單共用這一支)',
    file: 'lib/collection-removal-focus.ts',
    expectRed: ['F-agenda-next', 'F-agenda-renew'],
    apply: (src) => replaceOnce(src, /const target = next \?\? prev \?\? /, 'const target = prev ?? next ?? '),
  },
  {
    id: 'agenda-renew-lost',
    block: 'focus',
    what: '議程的事件整份換了編號時不照原本排第幾找(修前:都到第一列)',
    file: 'components/Calendar/calendar-detail-state.ts',
    expectRed: ['F-agenda-renew'],
    apply: (src) => replaceOnce(src, /, period === now \? \(\) => agendaRowsIn\(grid\) : undefined/, ''),
  },
  {
    id: 'agenda-renew-lost-turn',
    block: 'turn',
    what: '同上,握著焦點的是列本身',
    file: 'components/Calendar/calendar-detail-state.ts',
    expectRed: ['P-agenda-renew'],
    apply: (src) => replaceOnce(src, /, period === now \? \(\) => agendaRowsIn\(grid\) : undefined/, ''),
  },
  {
    id: 'agenda-renew-any-period',
    block: 'turn',
    what: '換了日期也照原本排第幾找(該到新的第一列)',
    file: 'components/Calendar/calendar-detail-state.ts',
    expectRed: ['P-agenda-renew-turn'],
    apply: (src) => replaceOnce(src, /period === now \? \(\) =>/, 'true ? () =>'),
  },
  {
    id: 'agenda-detail-skips-first',
    block: 'turn',
    what: '詳情關閉時不看換日期後的新列,直接到議程本身(修前)',
    file: 'components/Calendar/calendar-detail-state.ts',
    expectRed: ['P-detail-agenda'],
    apply: (src) => replaceOnce(src, /\? agendaSpot\(gridRef\.current, target\.agendaRows, period\)/, '? removalRelayTarget(target.agendaRows.rows, target.agendaRows.index, gridRef.current)'),
  },
  {
    id: 'turn-nobody-takes',
    block: 'turn',
    what: '握著焦點的那一格被換掉時沒有人接(2026-12-26 前)',
    file: 'components/Calendar/calendar-focus-keep.ts',
    expectRed: ['P-month', 'P-month-today', 'P-week', 'P-day', 'P-agenda', 'P-agenda-empty', 'P-agenda-renew', 'P-agenda-renew-turn', 'P-view', 'P-tile', 'P-tile-week', 'P-no-scroll', 'P-dialog', 'P-dialog-week', 'P-dialog-same', 'P-dialog-program'],
    apply: (src) => replaceOnce(src, /\n\s*relayRemovedFocus\([^\n]*/, ''),
  },
  {
    id: 'turn-stop-only',
    block: 'turn',
    what: '週 / 日換段後一律回停靠點,不留在同一個時刻',
    file: 'components/Calendar/calendar-focus-keep.ts',
    expectRed: ['P-week', 'P-day', 'P-dialog-week'],
    apply: (src) => replaceOnce(src, / \?\? slotAt\(`\$\{stopIso\}\|\$\{row\}`\)/, ''),
  },
  {
    id: 'turn-scrolls',
    block: 'turn',
    what: '接手時把頁面捲過去',
    file: 'components/Calendar/calendar-focus-keep.ts',
    expectRed: ['P-no-scroll'],
    apply: (src) => replaceOnce(src, /, \{ preventScroll: true \}\)/, ')'),
  },
  {
    id: 'turn-dialog-nobody',
    block: 'turn',
    what: '焦點在別處時不替拿掉的那一格留落點(全 DS 共用的那一支)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['P-dialog', 'P-dialog-week'],
    apply: (src) => replaceOnce(src, /\n\s*if \(!held\.layers\.some\([^\n]*/, ''),
  },
  {
    id: 'turn-dialog-same-update',
    block: 'turn',
    what: '重畫的同一次更新裡不接,等 DOM 變了才接:沒有按鍵、由程式同一刻打開的對話框記不到是從哪一格來的',
    file: 'components/Calendar/calendar-focus-keep.ts',
    expectRed: ['P-dialog-program'],
    apply: (src) => replaceOnce(src, /\n\s*useLayoutEffect\(\(\) => latest\.current\.keep\(\)\)/, ''),
  },
  {
    id: 'turn-list-day-only',
    block: 'turn',
    what: '「+N」清單關閉的退路只認它那一天',
    file: 'components/Calendar/calendar-more-list.tsx',
    expectRed: ['P-list'],
    apply: (src) => replaceOnce(src, /\(fallbackFocus\(\) \?\? calendarTabStop\(rootRef\.current\)\)/, 'fallbackFocus()'),
  },
  {
    id: 'turn-detail-day-only',
    block: 'turn',
    what: '詳情關閉的退路只認它那一天',
    file: 'components/Calendar/calendar-detail-state.ts',
    expectRed: ['P-detail'],
    apply: (src) => replaceOnce(src, /\n\s*\?\? calendarTabStop\(gridRef\.current\)/, ''),
  },
  {
    id: 'turn-steal',
    block: 'turn',
    what: '不管焦點還在不在行事曆裡,那一格被換掉就搶(焦點在對話框裡也搶)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['P-outside', 'P-left', 'P-dialog', 'P-dialog-week'],
    apply: (src) => replaceOnce(replaceOnce(src, /lost = !held\.left && isFocusLost\(now, host\)/, 'lost = true'), /\n\s*if \(!held\.layers\.some\([^\n]*/, ''),
  },
  {
    id: 'clock-only-interval',
    block: 'clock',
    what: '切進週 / 日不取時刻,等下一次每分鐘的更新(2026-12-22 前)',
    file: 'components/Calendar/calendar.tsx',
    expectRed: ['N-week', 'N-day'],
    apply: (src) => replaceOnce(src, /(if \(todayProp \|\| !timeView\) return\n)\s*setClockMs\(Date\.now\(\)\)\n/, '$1'),
  },
  {
    id: 'truncation-mount-once',
    block: 'title',
    what: '截斷只在掛載與外框變寬時量,換字不重量(2026-12-22 前)',
    file: 'hooks/use-truncated.ts',
    expectRed: ['T-grow', 'T-shrink'],
    apply: (src) => replaceOnce(src, / remeasureRef\.current\?\.\(\)/, ' void 0'),
  },
  {
    id: 'truncation-every-render',
    block: 'title',
    what: '每次重畫都重量,不看字有沒有換(會在每次重畫讀版面)',
    file: 'hooks/use-truncated.ts',
    expectRed: ['T-idle'],
    apply: (src) => replaceOnce(src, / && textRef\.current !== text\)/, ')'),
  },
]

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Popover, PopoverAnchor, PopoverContent, PopoverBody } from '@/design-system/components/Popover/popover'
import { flushSync } from 'react-dom'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'

const counts = { date: 0, event: 0, create: 0 }
window.__counts = counts
// 2026-03:3/12 五筆有時段(月格放不下 → 「+N」)、3/16–3/18 跨日長條、3/20 唯讀;週檢視 3/12 10:00 六筆重疊(時間格放不下 → 「+N」)
const T = (d, h, m = 0) => '2026-03-' + String(d).padStart(2, '0') + 'T' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0')
const EVENTS = [
  { id: 'e1', title: '設計審查', start: T(12, 9), end: T(12, 10), color: 'blue' },
  { id: 'e2', title: '客戶簡報', start: T(12, 10), end: T(12, 11), color: 'green' },
  { id: 'e3', title: '週會', start: T(12, 10), end: T(12, 11), color: 'orange' },
  { id: 'e4', title: '預算對齊', start: T(12, 10), end: T(12, 11), color: 'purple' },
  { id: 'e5', title: '招募面談', start: T(12, 10), end: T(12, 11), color: 'red' },
  { id: 'e6', title: '供應商通話', start: T(12, 10), end: T(12, 11), color: 'teal' },
  { id: 'e7', title: '一對一', start: T(12, 10), end: T(12, 11), color: 'blue' },
  { id: 'bar', title: '機房搬遷', start: '2026-03-16', end: '2026-03-19', allDay: true, color: 'orange' },
  { id: 'ro', title: '公司假日', start: '2026-03-20', end: '2026-03-21', allDay: true, readOnly: true },
]
function Scene() {
  const [s, setS] = React.useState(null)
  const [sourcesOpen, setSourcesOpen] = React.useState(true)
  const [events, setEvents] = React.useState(EVENTS)
  const [, redraw] = React.useReducer((n) => n + 1, 0)
  window.__scene = (x) => { setSourcesOpen(true); setEvents(x?.keep ? EVENTS.filter((e) => x.keep.includes(e.id)) : EVENTS); setS(x) }
  window.__change = (id, how) => setEvents((list) => how === 'renew' ? list.filter((e) => e.id !== id).map((e) => ({ ...e, id: '2-' + e.id })) : how === 'gone'
    ? list.filter((e) => e.id !== id)
    : list.map((e) => (e.id === id ? { ...e, allDay: false, ...(how === 'away' ? { start: '2026-04-20T09:00', end: '2026-04-20T10:00' } : { start: T(14, 9), end: T(14, 10) }) } : e)))
  const [turn, setTurn] = React.useState({})
  window.__redraw = redraw
  window.__both = flushSync
  window.__turn = (x) => setTurn((now) => (x ? { ...now, ...x } : {}))
  window.__sourcesOpen = sourcesOpen
  if (!s) return <p id="idle">待命</p>
  if (s.kind === 'turn') return (
    <>
      <div style={{ height: 700, width: 1100, display: 'flex' }}>
        <Calendar key={s.key} aria-label="團隊行事曆" views={['day', 'week', 'month', 'agenda']} view={turn.view ?? s.view} onViewChange={(view) => setTurn((now) => ({ ...now, view }))}
          referenceDate={turn.date ?? new Date(2026, 2, 12)} onReferenceDateChange={(date) => setTurn((now) => ({ ...now, date }))} today={new Date(2026, 2, 20)}
          locale="zh-TW" scrollTime="09:00" events={events} onDateClick={() => setTurn((now) => ({ ...now, dialog: true, ...(now.jump && { date: now.jump }) }))} onCreateEvent={() => {}} eventDetail={{ onEventChange: () => {} }} />
      </div>
      <button type="button" id="after-calendar">匯出</button>
      <Dialog open={!!turn.dialog} onOpenChange={(dialog) => setTurn((now) => ({ ...now, dialog }))}>
        <DialogContent><DialogHeader><DialogTitle>新增事件</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent>
      </Dialog>
      {s.tall && <div style={{ height: 3000 }} />}
    </>
  )
  if (s.kind) {
    const extra = s.kind === 'focus' ? { eventDetail: { onEventChange: () => {} }, today: new Date(2026, 2, 1) } : s.kind === 'title' ? { today: new Date(2026, 2, 1) } : {}
    return (
      <>
        <div style={{ height: 700, width: s.width ?? 1100, display: 'flex' }}>
          <Calendar key={s.key} aria-label="團隊行事曆" views={['day', 'week', 'month', 'agenda']} defaultView={s.view} defaultReferenceDate={new Date(2026, 2, s.date ?? 12)}
            locale="zh-TW" scrollTime="09:00" events={events} onDateClick={() => {}} onCreateEvent={() => {}} {...extra} />
        </div>
        {/* 行事曆後面的別的控件(產品頁面常有);為什麼要有見檔頭判定表「F 列的場景裡」 */}
        {s.kind === 'focus' && <button type="button" id="after-calendar">匯出</button>}
      </>
    )
  }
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
      <div style={{ height: 700, display: 'flex' }}>
        <Calendar key={s.view} aria-label="團隊行事曆" views={['week', 'month']} defaultView={s.view} referenceDate={new Date(2026, 2, 12)} today={new Date(2026, 2, 1)}
          locale="zh-TW" scrollTime="09:00" events={EVENTS}
          onDateClick={() => { counts.date++ }} onEventClick={() => { counts.event++ }} onCreateEvent={() => { counts.create++ }} />
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')).render(<TooltipProvider><main id="ready"><Scene /></main></TooltipProvider>)
`

/** 找目標、回它的點擊座標(DOM 上那一點最上層的元素要在目標裡,否則儀器失效) */
async function locate(page, view, target) {
  return page.evaluate(({ view, target }) => {
    const grid = document.querySelector('[role="grid"]')
    if (!grid) return { why: '找不到格陣' }
    let el = null; let x; let y
    const center = (r) => [r.left + r.width / 2, r.top + r.height / 2]
    if (target === 'event') {
      el = [...grid.querySelectorAll('[data-calendar-tile]')].find((n) => n.textContent.includes('設計審查'))
      if (el) [x, y] = center(el.getBoundingClientRect())
    } else if (target === 'more') {
      el = view === 'month'
        ? grid.querySelector('[data-calendar-more="2026-03-12"]')
        : [...grid.querySelectorAll('[data-calendar-more]')].find((n) => n.getAttribute('data-calendar-more-day') !== null || n.hasAttribute('data-calendar-start'))
      if (el) [x, y] = center(el.getBoundingClientRect())
    } else if (target === 'bar') {
      el = [...grid.querySelectorAll('[data-calendar-covers]')].find((n) => n.textContent.includes('機房搬遷'))
      const day3 = grid.querySelector('[data-calendar-day="2026-03-18"]')?.closest('[role="gridcell"]')
      if (el && day3) { const b = el.getBoundingClientRect(); const c = day3.getBoundingClientRect(); x = c.left + c.width / 2; y = b.top + b.height / 2 }
    } else if (target === 'readonly') {
      el = [...grid.querySelectorAll('[data-calendar-covers]')].find((n) => n.textContent.includes('公司假日'))
      if (el) [x, y] = center(el.getBoundingClientRect())
    } else if (target === 'date') {
      el = grid.querySelector('button[data-calendar-day="2026-03-25"]') ?? grid.querySelector('[data-calendar-day="2026-03-25"] button, [data-calendar-day="2026-03-25"]')
      if (el) [x, y] = center(el.getBoundingClientRect())
    } else if (target === 'blank') {
      if (view === 'month') {
        el = grid.querySelector('[data-calendar-day="2026-03-25"]')?.closest('[role="gridcell"]')
        if (el) { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.bottom - 6 }
      } else {
        el = grid.querySelector('[data-calendar-slot="2026-03-13|30"]') ?? [...grid.querySelectorAll('[data-calendar-slot^="2026-03-13|"]')].find((n) => !n.querySelector('[data-calendar-tile]') && /\\|\\d+$/.test(n.getAttribute('data-calendar-slot')))
        if (el) { el.scrollIntoView({ block: 'center' }); [x, y] = center(el.getBoundingClientRect()) }
      }
    }
    if (!el) return { why: '找不到目標 ' + view + '/' + target }
    const hit = document.elementFromPoint(x, y)
    if (!hit || !(el === hit || el.contains(hit))) return { why: '目標被蓋住:' + view + '/' + target + ' 那一點最上層是 ' + (hit?.outerHTML.slice(0, 120) ?? 'null') }
    return { x, y }
  }, { view, target })
}

async function runDismissChecks(page, checks) {
  for (const [id, row] of Object.entries(ROWS)) {
    await page.evaluate(() => window.__scene(null))
    await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
    await page.evaluate((view) => window.__scene({ view }), row.view)
    await page.waitForSelector('[role="grid"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:月曆沒有畫出來`) })
    await page.waitForSelector('#sources[data-state="open"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:「來源」浮層一開始就沒開`) })
    // Radix 在浮層打開後的下一個 timer 才開始聽 document 的 pointerdown(dismissable-layer 原始碼 setTimeout 0)—— 等兩個影格再點
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)))))
    const at = await locate(page, row.view, row.target)
    if (at.why) throw new InstrumentError(`${id}:${at.why}`)
    await page.evaluate(() => {
      Object.assign(window.__counts, { date: 0, event: 0, create: 0 })
      window.__reached = new Set()
      if (!window.__listening) {
        window.__listening = true
        for (const type of ['pointerup', 'mousedown', 'mouseup', 'click']) document.addEventListener(type, () => window.__reached?.add(type))
      }
    })
    await page.mouse.click(at.x, at.y)
    // 新版要等 click 之後的 setTimeout 0 才關;等到「來源」關了,或 1 秒內沒關(沒關就是結果,不是儀器失效)
    await page.waitForFunction(() => !document.querySelector('#sources[data-state="open"]'), null, { timeout: 1000 }).catch(() => {})
    const got = await page.evaluate(() => ({
      closed: !document.querySelector('#sources[data-state="open"]'),
      reached: [...window.__reached].sort(),
      counts: { ...window.__counts },
      moreList: !!document.querySelector('[data-calendar-more-list]'),
    }))
    if (row.target === 'event' && got.counts.event !== 1) throw new InstrumentError(`${id}:點了事件卻沒開事件(onEventClick ${got.counts.event} 次)—— 點擊沒落在事件上`)
    if (row.target === 'more' && !got.moreList) throw new InstrumentError(`${id}:點了「+N」清單沒開 —— 點擊沒落在「+N」上`)
    const reachedAll = ['click', 'mousedown', 'mouseup', 'pointerup'].every((t) => got.reached.includes(t))
    const pass = got.closed && reachedAll && got.counts.date === row.dates
    checks.push({ id, kind: row.control ? 'control' : 'contract', title: `${row.title} → 「來源」關、四個事件到 document、onDateClick ${row.dates} 次`, pass, detail: got })
  }
}

const nextFrames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)))))
async function showScene(page, scene, ready) {
  await page.evaluate(() => window.__scene(null))
  await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
  await page.evaluate((x) => window.__scene(x), scene)
  await page.waitForSelector(ready, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${scene.key}:場景沒有畫出來(${ready})`) })
  await nextFrames(page)
}

async function runFocusChecks(page, checks) {
  for (const [id, row] of Object.entries(FOCUS_ROWS)) {
    const opener = `#ready [data-calendar-event-id="${row.id}"]:is(button, [role="button"])`
    await showScene(page, { kind: 'focus', key: id, view: row.view, date: row.date, keep: row.keep }, opener)
    // 滑鼠按在方塊頂端 = 按在它開始的那一格;鍵盤 = 焦點在方塊上按 Enter
    if (['gone', 'renew'].includes(row.change)) { await page.focus(opener); await page.keyboard.press('Enter') } else await page.click(opener, { timeout: WAIT_CAP_MS, position: row.at === 'center' ? undefined : { x: 12, y: 8 } }).catch(() => { throw new InstrumentError(`${id}:點不到事件`) })
    await page.waitForFunction(() => document.activeElement?.closest('[role="dialog"]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:詳情沒開,或焦點沒進詳情`) })
    await page.evaluate((selector) => {
      const rows = [...document.querySelectorAll('#ready button[data-calendar-list-row]')]
      rows[rows.indexOf(document.querySelector(selector)) + 1]?.setAttribute('data-was-next-row', '')
    }, opener)
    if (row.change) await page.evaluate(([eventId, how]) => window.__change(eventId, how), [row.id, row.change])
    await nextFrames(page)
    // 事件從 events 拿掉時詳情自己關;還在就按 Esc(欄位沒有在編輯,一下就關)
    if (await page.$('[role="dialog"][data-state="open"]')) await page.keyboard.press('Escape')
    await page.waitForSelector('[role="dialog"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:詳情沒關掉`) })
    await nextFrames(page)
    const got = await page.evaluate((expect) => {
      const el = document.activeElement
      return { pass: !!el && el === document.querySelector(expect), focus: el?.outerHTML.slice(0, 160) ?? null }
    }, row.expect)
    checks.push({ id, kind: row.control ? 'control' : 'contract', title: row.title, pass: got.pass, detail: got.focus })
  }
}

async function runTurnChecks(page, checks) {
  for (const [id, row] of Object.entries(TURN_ROWS)) {
    await page.evaluate(({ from, jump }) => { window.__turn(null); window.__turn({ ...(from && { date: new Date(...from) }), ...(jump && { jump: new Date(...jump) }) }) }, row)
    await showScene(page, { kind: 'turn', key: id, view: row.view, tall: row.tall }, `#ready ${row.at}`)
    await page.focus(`#ready ${row.at}`)
    const held = await page.evaluateHandle(() => document.activeElement)
    if (!await held.evaluate((el, at) => el.matches(at), row.at)) throw new InstrumentError(`${id}:焦點沒有停在 ${row.at}`)
    if (row.left) await held.evaluate((el, to) => (to === 'body' ? el.blur() : document.querySelector(to).focus()), row.left)
    if (row.open) {
      if (row.open === 'program') await page.evaluate((date) => window.__turn({ dialog: true, date: new Date(...date) }), row.jump); else await page.keyboard.press('Enter')
      await page.waitForFunction(() => document.activeElement?.closest('[role="dialog"]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:浮層沒開,或焦點沒進去`) })
    }
    if (row.press) await page.keyboard.press(row.press)
    if (row.gone) await page.evaluate(([eventId, how, date]) => window.__both(() => { window.__change(eventId, how); if (date) window.__turn({ date: new Date(...date) }) }), [row.gone, row.renew ? 'renew' : 'gone', row.renew && row.act?.date])
    const top = () => page.evaluate(() => window.scrollY)
    if (row.tall) await page.evaluate(() => window.scrollTo(0, 2000))
    const before = await top()
    if (row.tall && before < 1000) throw new InstrumentError(`${id}:頁面捲不下去(${before})`)
    if (row.act && !row.renew) await page.evaluate(({ date, view }) => window.__turn({ ...(date && { date: new Date(...date) }), ...(view && { view }) }), row.act)
    await nextFrames(page)
    if (row.then) await page.keyboard.press(row.then)
    if (row.open) await page.waitForSelector('[role="dialog"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:浮層沒關掉`) })
    if (row.open) await nextFrames(page)
    if (!row.at.startsWith('[data-calendar-toolbar]') && await held.evaluate((el) => el.isConnected)) throw new InstrumentError(`${id}:原本握著焦點的那一格還在 —— 量不到`)
    const got = await page.evaluate((expect) => {
      const el = document.activeElement
      return { pass: !!el && el === document.querySelector(expect), focus: el?.outerHTML.slice(0, 160) ?? null }
    }, row.expect)
    const moved = await top() - before
    checks.push({ id, kind: row.control ? 'control' : 'contract', title: row.title, pass: got.pass && moved === 0, detail: { focus: got.focus, 頁面捲動: moved } })
  }
}

async function runTitleChecks(page, checks) {
  const title = '[data-calendar-title] > span'
  const read = () => page.$eval(title, (el) => ({ text: el.textContent, cut: el.scrollWidth > el.clientWidth, same: el === window.__title }))
  // 應該有提示的兩處給到上限(1.5 秒在慢機器上會讀成「沒有提示」);應該沒有的那一處照舊 1.5 秒
  const tip = async (timeout = WAIT_CAP_MS) => {
    await page.mouse.move(1, 790)
    await page.waitForSelector('[role="tooltip"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('提示收不起來') })
    await page.hover(title)
    return page.waitForSelector('[role="tooltip"]', { state: 'attached', timeout }).then(() => true, () => false)
  }
  const scene = (date) => showScene(page, { kind: 'title', key: `title-${date}`, view: 'week', width: TITLE_WIDTH, date }, title)
    .then(() => page.$eval(title, (el) => { window.__title = el }))
  const want = (id, got, cut) => { if (got.cut !== cut) throw new InstrumentError(`${id}:標題「${got.text}」${cut ? '沒有' : ''}被截斷 —— 前提不成立(TITLE_WIDTH ${TITLE_WIDTH})`) }
  await scene(25)
  want('T-grow', await read(), false)
  // TruncatedText 要等指標在那段字上動過才開始量(truncated-text.tsx,2026-12-23):先動一次再移開,後面「字沒換不重量」「換字要重量」才測得到
  await page.hover(title); await page.mouse.move(1, 790)
  await page.evaluate(() => {
    window.__reads = 0
    const own = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth')
    Object.defineProperty(window.__title, 'scrollWidth', { configurable: true, get() { window.__reads++; return own.get.call(this) } })
  })
  await nextFrames(page)
  // 掛載後那兩次補量(下一幀、100ms)先跑完。不能等整頁靜止:突變 truncation-every-render 量了又重畫、重畫又量,永遠不會停,
  // 等靜止會把該紅的突變讀成沒量到。元件的 100ms 計時器先排,這裡後排一個同樣長的,一定比它晚到。固定等待:對齊 use-truncated 的 100ms 補量
  await page.evaluate(() => new Promise((r) => setTimeout(() => requestAnimationFrame(() => r()), 100))) // 固定等待:對齊 use-truncated 的 100ms 補量
  const idle = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
    window.__reads = 0
    for (let i = 0; i < 5; i++) { window.__redraw(); await frame(); await frame() }
    return window.__reads
  })
  checks.push({ id: 'T-idle', kind: 'contract', title: '標題字沒換、重畫 5 次 → 讀 scrollWidth 0 次', pass: idle === 0, detail: idle })
  const step = (name) => page.click(`[data-calendar-toolbar] button[aria-label="${name}"]`, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`按不到「${name}」`) })
  await step('下一週'); await nextFrames(page)
  const grown = await read(); want('T-grow', grown, true)
  const grownTip = await tip()
  checks.push({ id: 'T-grow', kind: 'contract', title: '標題換成放不下的字 → 有全文提示、節點不換', pass: grownTip && grown.same, detail: { ...grown, tip: grownTip } })
  await scene(31)
  const long = await read(); want('C-tip-long', long, true)
  const longTip = await tip()
  checks.push({ id: 'C-tip-long', kind: 'control', title: '標題一開始就放不下 → 有全文提示', pass: longTip, detail: { ...long, tip: longTip } })
  await step('上一週'); await nextFrames(page)
  const shrunk = await read(); want('T-shrink', shrunk, false)
  const shrunkTip = await tip(1500)
  checks.push({ id: 'T-shrink', kind: 'contract', title: '標題換成放得下的字 → 沒有提示、節點不換', pass: !shrunkTip && shrunk.same, detail: { ...shrunk, tip: shrunkTip } })
}

async function runClockChecks(page, checks) {
  for (const [view, name] of [['week', '週'], ['day', '日']]) {
    const id = `N-${view}`
    await freezeNow(page, new Date(2026, 2, 12, 9, 0, 0))
    await showScene(page, { kind: 'clock', key: id, view: 'month' }, '[data-calendar-view="month"], [role="grid"]')
    await freezeNow(page, new Date(2026, 2, 12, 14, 0, 0))
    await page.click(`[data-calendar-toolbar] [role="radio"]:has-text("${name}")`, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:切不到${name}檢視`) })
    await page.waitForSelector(`[data-calendar-view="${view}"] [data-calendar-now]`, { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:沒有現在線`) })
    await nextFrames(page)
    const off = await page.evaluate(() => {
      const line = document.querySelector('[data-calendar-now]').getBoundingClientRect()
      const slot = document.querySelector('[data-calendar-slot="2026-03-12|28"]').getBoundingClientRect()
      return line.top + line.height / 2 - slot.top
    })
    checks.push({ id, kind: 'contract', title: `09:00 掛月檢視、14:00 切${name}檢視 → 現在線在 14:00(±2)`, pass: Math.abs(off) <= 2, detail: { offsetFrom14: off } })
  }
}

const BLOCKS = { dismiss: runDismissChecks, focus: runFocusChecks, turn: runTurnChecks, title: runTitleChecks, clock: runClockChecks }

async function runVariant(page, label, mutate, blocks = Object.keys(BLOCKS), steps = async (to, checks) => { for (const block of blocks) await BLOCKS[block](to, checks) }) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'calendar-outside-dismiss-harness.tsx', mutate })
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, '#ready'), watch = watchPage(page, pageErrors)
  try {
    await page.addStyleTag({ content: STYLE })
    const checks = []
    await watch.judge(() => steps(page, checks))
    return { label, checks }
  } finally {
    watch.dispose()
    dispose()
  }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(14)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    if (!c.pass) console.log(`      實得:${JSON.stringify(c.detail)}`)
  }
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
const verdictRedLine = (red) => `\n✗ 月曆互動:${red.length} 條不符(${red.join(' / ')})—— 規則出處見檔頭判定表`

const versions = radixOverlayVersions(SOURCE_ROOT)
const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })
/** 突變分幾個瀏覽器同時跑(`--lanes=<n>`);每個突變自己重新打包、重新載入頁面,彼此不相干 */
const LANES = lanesFromArgs()
/** 判定與對照組的每個分頁都一樣開 */
const openPage = async (b) => (await b.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' })).newPage()
const mutantLanes = pageLanes({
  launch: () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }),
  openPage,
})

let browser
try {
  browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  const page = await openPage(browser)
  const rootLabel = `${SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT}(@radix-ui/react-popover ${versions.popover ?? '?'} / react-dismissable-layer ${versions.layer ?? '?'})`
  if (!versions.popover || !versions.layer) throw new InstrumentError(`這棵樹解析不到 Radix 版本(popover ${versions.popover} / dismissable-layer ${versions.layer})`)
  if (!SELFTEST) {
    const result = await runVariant(page, `原始碼 = ${rootLabel}`, null)
    report(result)
    const red = redIds(result.checks)
    if (red.length) { console.log(verdictRedLine(red)); process.exitCode = 1 } else console.log(`\n✓ 月曆互動:${result.checks.length} 條全綠(含 ${result.checks.filter((c) => c.kind === 'control').length} 條對照)`)
  } else {
    const baseline = await runVariant(page, `現行原始碼(selftest 基準 = 一趟完整判定,必須全綠)= ${rootLabel}`, null)
    report(baseline)
    const problems = []
    // 頁面丟例外判產品紅、當掉與等不到判沒量到:走這支自己的那一趟、在停住「現在」之後驗(跟基準同一片)。後面三種全部閘共用,只有這支驗(every)
    problems.push(...await pageExceptionControl({ every: true, open: async () => { const b = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }); return { page: await (await b.newContext({ viewport: VIEWPORT })).newPage(), close: () => b.close() } }, go: (p, steps) => runVariant(p, '對照', null, [], async (to) => { await freezeNow(to, new Date(2026, 2, 12, 9, 0, 0)); await steps() }) }))
    // mountHarness 兜底的那道網(掛了沒有人看例外 → 結束時判產品紅),全部閘共用,在這支驗一次
    problems.push(...await unheardControl())
    if (redIds(baseline.checks).length) { console.log(verdictRedLine(redIds(baseline.checks))); problems.push(`現行原始碼本身就紅(${redIds(baseline.checks).join(' / ')}),突變的紅燈無法歸因`) }
    const contractIds = baseline.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
    const covered = new Set()
    await runLanes({
      items: MUTANTS, lanes: LANES, ...mutantLanes,
      run: (m, { page: lanePage }) => runVariant(lanePage, `突變 ${m.id}:${m.what}`, mutantFor(SOURCE_ROOT, m.file, m.apply), [m.block ?? 'dismiss']),
      onResult: (result, m) => {
        report(result)
        const red = redIds(result.checks)
        const want = [...m.expectRed].sort()
        const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
        if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
        if (!red.length) problems.push(`${m.id}:一條都沒紅 —— 量具看不到這個根因`)
        if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
        for (const id of red) covered.add(id)
      },
    })
    const uncovered = contractIds.filter((id) => !covered.has(id))
    if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(`\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的列(契約 ${contractIds.length} 條全被覆蓋),對照列全程綠 —— 量具會紅`)
    }
  }
} catch (error) {
  if (error instanceof PageException) {
    console.error(productLine(error))
    process.exitCode = 1
  } else if (error instanceof InstrumentError) {
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    process.exitCode = 1
  } else throw error
} finally {
  await browser?.close()
}
