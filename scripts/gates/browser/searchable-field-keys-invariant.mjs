#!/usr/bin/env node
// @font-independent: Range 量的是選中人名的字寬與左緣,人名是英文(Alice Chen),而且拿同寬單人欄位的同一個名字當對照,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#A11y 預設 「`Backspace`,**關鍵字空白時** — **等於按「最後一個值」的 ×**」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#寬度軸(width: fill / hug) 「hug 欄位打開前後、打的字沒超過那段值之前欄寬不變」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#停用而已選的那一項 「不畫 ×,其餘長相不變」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#個別移除 「停用而已選的那一項沒有(見下方「停用而已選的那一項」)」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#全部清除 「`clearable` 在有可以拿掉的值時顯示 clear all 按鈕」
 * @gate-contract
 *   保證: 可搜尋的選單欄位(Select / Combobox / PeoplePicker;欄位內搜尋與浮層內搜尋兩條路)在「欄位上的按鍵與值的顯示」這五件事上照規格走
 *        —— 待辦總帳 2026-09-25-interaction-and-hover-remediation.md K1–K4:
 *     K1 Backspace:關鍵字空白時 = 按「最後一個值」的 ×(多選刪最後一個 Tag、只選「不限」刪掉「不限」;Select 單選只在 clearable 時清值);
 *        有關鍵字時只刪字;按住連發不連刪;組字中不刪;刪掉時讀屏念「已移除『X』」(select-menu.spec.md「A11y 預設」Keyboard Backspace 列);
 *        那句話只在它還是現況時掛著 —— 值又變了、焦點離開欄位就清掉(select-menu-removal-status.tsx (a)(b),2026-10-07 驗證回報「過期文字」)。
 *     K2 清單開著按一鍵清空 × → 反白回到第一個可選列(同打開一個空欄位;只選「不限」時第一列就是「不限」本身,照實量)。2026-12-09 起只管清完清單還開著的:
 *        多選的 ×、Select 單選的 Backspace(單選的 × 清完收起 → X 族)。
 *     X(2026-12-09)一鍵清空 ×(field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」二):框裡只有打的字也出現;單選清完收起、焦點回觸發欄位;
 *        多選清完不收、反白回第一列;沒值也沒字時不出現(對照列)。
 *     C(2026-12-09)開著時點欄位(同上「一」):能打字的單選(Select 可搜尋)點箭頭那一側 / 搜尋框不收;能打字的多選框裡有字時點欄位不收;
 *        框裡沒字時點欄位照舊收起(F1-inline-click-close 對照列)。
 *     I(2026-12-09)字打在欄位裡的欄位打開時後綴換成搜尋圖示、只聚焦不換、收起換回箭頭;浮層內搜尋打開仍是箭頭(對照列;field-controls.spec.md「下拉箭頭」段)。
 *     K3 焦點在欄位本身(觸發欄位,不是搜尋框)、清單關著時打一個字 = 打開清單、這個字進搜尋框(欄位內 / 浮層內兩種搜尋框);
 *        輸入法的第一鍵(keyCode 229 / 'Process')同樣把焦點交給搜尋框,接著的組字落在搜尋框裡(CDP Input.imeSetComposition 真的組字)。
 *        空白鍵維持「打開」、不打進關鍵字。D(2026-10-21)四頁設計規格的鍵盤段都寫到 K1 的 Backspace。
 *     F1 清單開著按過觸發欄位上的東西(Tag × / 搜尋框本身;× 2026-12-09 起自己收起,量在 X-select-close)再用 Esc 收起 → 焦點回觸發欄位,不掉到頁面上(select.spec.md「Clearable」清除後焦點、
 *        select-menu.spec.md「A11y 預設」「收起後焦點回觸發點的長相」);**範圍守住(同段)**:欄位內搜尋框握著焦點時點欄位收起,焦點留在搜尋框(對照列,修前修後都綠)。
 *     K4 只選「不限」× 欄位內搜尋:關著是一般已填值的黑字(與不可搜尋的「不限」逐格同位置、同色)、打開還沒打字變灰色提示且讀屏略過、
 *        插入點在 --field-px 那條線、一打字就讓位、字刪光回來、換行模式打長字欄高不變;PeoplePicker 多人只選 1 位 × 欄位內搜尋:
 *        打開時名字讓位給插入點(頭像留著,people-picker.spec.md §C open + inline-search 列),關著時名字回來。
 *        讓位不改欄寬(2026-10-07 驗證回報「hug 欄位一打開縮 69px」):依內容寬(width="hug")時打開、打的字沒超過值之前欄寬不變;
 *        只選「不限」依內容寬關著的欄寬、窄欄位長標籤的截斷寬都與不可搜尋的「不限」相同;多人 1 位窄欄位關著時名字與同寬單人欄位一樣完整
 *        (§C closed 列「= 單人 closed」;修前跟搜尋框那一格平分空間被切成「Alice C…」)。
 *     K1b(2026-10-13)浮層內搜尋(Combobox / PeoplePicker 多選的預設):清單關著、焦點在欄位本身按 Backspace = 刪最後一個值(與 K1 同規則、同播報);
 *        焦點在浮層裡的搜尋框按 Backspace 不刪值(對照列:(b) 不做)。
 *     K7(2026-10-13)單選(Select、PeoplePicker 單人)依內容寬:打開、打一個比值短的字、收起,欄寬都與關著相同(修前打開就撐成搜尋框的固有寬,151 → 204px)。
 *     F3(2026-10-28,FL-f3):欄位內搜尋的四個幾何缺陷,各列見下方「F3 各列」。
 *     L(2026-12-24,BL-1002)停用而已選的那一項(combobox.spec.md「停用而已選的那一項」):Tag 沒有 ×(欄位上與「+N」清單裡)、Backspace 跳過它、全部清除留著它;
 *        只剩它時清除鈕不出現(滑過、鍵盤焦點都不出現)、不留空位;PeoplePicker 多人的頭像同一份。
 *   紅: 任一列不符 → 逐列點名(哪一格、量到什麼、應為什麼)、exit 1。story 沒渲染 / 互動後版面不靜止 / 焦點一直在跳 = 儀器失效(INSTRUMENT-FAIL,exit 1),
 *        不得被讀成產品不符,也不得在 --selftest 裡被算成「弄壞後有抓到」。
 *   綠: 全部列符合。--selftest 兩部分:(1) 判定表 —— 每一列餵「正確形狀」必綠、「修前形狀」必紅、缺量測必判儀器失效;
 *        (2) 真對照組 —— 在頁面上把修法各拆掉一次(K1 Backspace 到不了元件 / K1 播報字清掉後又被放回去 / K3 欄位本身的字到不了元件 /
 *        K2 清空後的反白搬移被擋 / X 修前的 ×(只在有值時出現、單選清完不收)/ C 開著點欄位一律切換 / I 打開時仍是箭頭 /
 *        F1 按在觸發欄位上又被記成「按在外面」(X / C 各列同一下也紅,列上標 alsoUnder F1)/ K4 打開仍是黑字、打字仍並排 / K4 讓位後留下寬的量尺被拿掉 /
 *        K4 多人 1 位那一格又跟搜尋框平分空間),每一組都必須**各自**紅在自己那一族、該紅的每一列都紅(CONTROLS 的 reds / rows),而守 :384、點外面不搶焦點、
 *        空白鍵只打開這三條對照列全程綠。修前建置(2026-10-07 實測)本閘紅在 K1–K4 / F1 每一族。
 *        F1 那一組 2026-12-06 起在「按下當下判點外」的環境裡做(dismissable-layer 1.2 / popover 1.3 起延到 click 才判,見 emulatePressTimeOutsideJudgement),
 *        同環境、不拆修法的乾淨對照(CONTROLS 的 clean: true)必須全綠。
 *        不是抽籤 —— 量的是 DOM 狀態與幾何(activeElement、aria-expanded、data-selected、getBoundingClientRect、computed color),每一步之後都等版面靜止與焦點穩定再讀。
 *
 * F3 各列(2026-10-28,r-F3 研究查到的三個缺陷 + 一個老缺陷,FL-f3):
 *       F3P 依內容寬 + 空值 × 欄位內搜尋:欄寬 = 不可搜尋的同一欄(提示字整句放得下;combobox.spec.md「邊界案例」 / field-controls.spec.md「寬度軸」;修前量尺只有插入點寬,53.8 vs 89.13 / 120px);
 *       F3E 換行 × 每人一顆標籤撐滿一列 × 欄位內搜尋:關著的欄高 = 不可搜尋的同一欄(combobox.spec.md「空的時候不會自己佔一整列」;修前多一列,116 vs 88);
 *       F3K 頭像堆疊 × 依內容寬 × 編輯欄位:有幾個人就畫幾個頭像、沒有 +N(field-controls.spec.md「寬度軸」;修前 2 人只剩「+2」、6 人只畫 4 顆);
 *       F3V 換行 × 空值:提示字中線與單行欄位同高(field.spec.md「Control area:Inline vs Block」;修前偏上 1.5px)。
 *
 * owner:
 *   `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」(Keyboard Backspace / 打字列、Focus 段)與「搜尋關鍵字何時保留、何時清空」;
 *   `packages/design-system/src/components/SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」;
 *   `packages/design-system/src/components/PeoplePicker/people-picker.spec.md` §C;`packages/design-system/src/components/Select/select.spec.md`「Clearable」;
 *   `packages/design-system/src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」與「下拉箭頭」段(X / C / I 族)。
 * 2026-10-21(r1b fields F3 / N2):K1 補「不可搜尋 + clearable 的 Select」那一格(K1-select-plain;修前只認可搜尋的 Select);
 *   K3 補「打字把焦點搬進欄位內搜尋框之後,讀屏名稱仍是欄位名」(K3-inline-name / K3-people-name,CDP 算好的 AX 名稱;修前「搜尋選項 / 搜尋人員」),
 *   對照組「欄位內搜尋框的名字又變回『搜尋選項』」。
 *   D-K1-doc(r1b fields F7):Combobox / Select / SelectMenu / PeoplePicker 設計規格頁「無障礙與鍵盤」都寫到 K1 的 Backspace
 *   (讀者在頁面上看得到的字;修前四頁都沒有,K1 2026-10-07 上線後教學頁沒跟上),對照組「鍵盤段的 Backspace 那一列被拿掉」。
 * 用法:node scripts/gates/browser/searchable-field-keys-invariant.mjs [--build=storybook-static] [--selftest]
 */
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  closeBrowserBetweenRounds, launchBrowser, openStory, requireStorybookBuild, settleAfterInteraction, waitForFocusStable, ownSurfacePosition,
  StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { GEOMETRY_TOLERANCE_PX as EDGE_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = resolve(ROOT, arg('build', 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
const SETTLE_FRAMES = 10 // 與其他瀏覽器閘同值(named-constant-drift 閘:同名常數不得有第二個值)

export const STORIES = Object.freeze({
  select: 'design-system-components-select-展示--searchable',
  selectClearable: 'design-system-components-select-展示--clearable',
  ppSingle: 'design-system-components-peoplepicker-展示--single',
  keys: 'design-system-components-combobox-展示--field-keys-contract',
  unr: 'design-system-components-combobox-展示--unrestricted-inline-search',
  ppMulti: 'design-system-components-peoplepicker-展示--multi-inline-search',
  ppMultiDefault: 'design-system-components-peoplepicker-展示--multi',
  ppDisabled: 'design-system-components-peoplepicker-展示--disabled-person',
  yieldWidth: 'design-system-components-field-展示--inline-search-yield-width-contract',
  // 設計規格頁「無障礙與鍵盤」(D-K1-doc;2026-10-21 r1b fields F7)
  docCombobox: 'design-system-components-combobox-設計規格--accessibility',
  docSelect: 'design-system-components-select-設計規格--accessibility',
  docSelectMenu: 'design-system-components-selectmenu-設計規格--accessibility',
  docPeople: 'design-system-components-peoplepicker-設計規格--accessibility',
})
const DOC_CONTENT = '#storybook-root p, #storybook-root li'
const DOC_STORIES = ['docCombobox', 'docSelect', 'docSelectMenu', 'docPeople']
// 欄位的身分:aria-label、Field 標籤(aria-labelledby 指到的字)或該 story 裡第幾個觸發欄位(Select「搜尋」範例只有一個、沒有標籤)
export const FIELDS = Object.freeze({
  select: { index: 0 },
  // 不可搜尋 + 可清除的 Select(展示「可清除」,開場 In stock;2026-10-21 r1b fields F3)。用位置不用名字:
  // 那則範例的 aria-label 是同一批 N3 才補的,修前建置沒有 —— 以名字找,天然對照組會變成「找不到欄位」的儀器失效、量不到 F3 本身
  selectClearable: { index: 0 },
  ppSingle: { label: '負責人(edit mode demo)' },
  inline: { label: '商品分類(欄位內搜尋,可清空)' },
  popover: { label: '商品分類(浮層內搜尋,可清空)' },
  kept: { label: '商品分類(停用而已選,可清空)' },
  keptHidden: { label: '商品分類(停用而已選,收進 +N)' },
  ppKept: { label: '程式碼審查者' },
  unr: { label: '商品類別(欄位內搜尋)' },
  unrPlain: { label: '商品類別(對照)' },
  unrEmpty: { label: '商品類別(空值)' },
  unrNarrow: { label: '商品類別(窄欄位換行)' },
  ppOptional: { labelledBy: '選擇性出席者' },
  unrHug: { label: '商品類別(依內容寬,欄位內搜尋)' },
  unrHugPlain: { label: '商品類別(依內容寬,對照)' },
  unrLong: { label: '商品類別(窄欄位長標籤,欄位內搜尋)' },
  unrLongPlain: { label: '商品類別(窄欄位長標籤,對照)' },
  ppHug: { label: '審核人(依內容寬,欄位內搜尋)' },
  ppNarrow: { label: '審核人(窄欄位,欄位內搜尋)' },
  ppSingleNarrow: { label: '負責人(窄欄位,單人對照)' },
  ppMultiDefault: { label: '專案協作者(edit multi demo)' },
  ppSingleHug: { label: '負責人(依內容寬,單人)' },
  selectHug: { label: '出貨國家(依內容寬,可搜尋)' },
  // F3(2026-10-28)
  cbEmptyHug: { label: '商品類別(依內容寬,空值,欄位內搜尋)' },
  cbEmptyHugPlain: { label: '商品類別(依內容寬,空值,對照)' },
  ppEmptyHug: { label: '出席者(依內容寬,空值,欄位內搜尋)' },
  ppEmptyHugPlain: { label: '出席者(依內容寬,空值,對照)' },
  pillWrap: { label: '出席者(換行窄欄位,欄位內搜尋)' },
  pillWrapPlain: { label: '出席者(換行窄欄位,對照)' },
  stackHug2: { label: '協作者(依內容寬,2 人)' },
  stackHug6: { label: '協作者(依內容寬,6 人)' },
  wrapEmpty: { label: '商品類別(換行,空值)' },
  lineEmpty: { label: '商品類別(單行,空值)' },
})
const EMPTY_PLACEHOLDER = '選擇…'
const UNRESTRICTED_LABEL = '不限'
const LONG_UNRESTRICTED_LABEL = '不限(全部商品類別都可以)'
const PERSON = 'Alice Chen'

// ═══════════════════════════════════════════════════════════════════════════
// 判定(純函式;正式跑、--selftest 判定表與真對照組共用)
// ═══════════════════════════════════════════════════════════════════════════
//
// 每一列 = { id, family, name, judge(m) → { ok, detail } };m 是該列的量測(缺 = 儀器失效,不判)。
// 族:K1(含 K1b)/ K2 / X / C / I / K3 / F1 / K4 / K7 / L;GUARD = 對照列(修前修後都必須綠 —— 守 :384、點外面不搶、空白鍵只打開、組字中 / 連發不刪)。
const removedSay = (label) => `已移除『${label}』`
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const near = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= EDGE_TOLERANCE_PX
const check = (ok, detail) => ({ ok: !!ok, detail })

export const ROWS = [
  // ── K1 Backspace ──
  { id: 'K1-inline-last', family: 'K1', name: '欄位內搜尋 × 多選:關鍵字空白按 Backspace 刪最後一個 Tag,焦點與清單不動,念「已移除『Food』」',
    judge: (m) => check(eq(m.after.tags, ['Electronics']) && m.after.focus === 'input' && m.after.open && (m.after.status || '').includes(removedSay('Food')),
      `Tag ${JSON.stringify(m.before.tags)}→${JSON.stringify(m.after.tags)} 焦點=${m.after.focus} 開著=${m.after.open} 播報=「${m.after.status ?? '(沒有播報區)'}」`) },
  { id: 'K1-inline-keyword', family: 'GUARD', name: '有關鍵字時 Backspace 只刪字、不刪值',
    judge: (m) => check(m.after.keyword === '' && eq(m.after.tags, m.before.tags), `關鍵字「${m.before.keyword}」→「${m.after.keyword}」 Tag ${JSON.stringify(m.before.tags)}→${JSON.stringify(m.after.tags)}`) },
  { id: 'K1-inline-repeat', family: 'GUARD', name: '按住連發的 Backspace(repeat)不刪值',
    judge: (m) => check(eq(m.after.tags, m.before.tags), `Tag ${JSON.stringify(m.before.tags)}→${JSON.stringify(m.after.tags)}`) },
  { id: 'K1-inline-ime', family: 'GUARD', name: '輸入法組字中的 Backspace(isComposing / keyCode 229)不刪值',
    judge: (m) => check(eq(m.after.tags, m.before.tags), `Tag ${JSON.stringify(m.before.tags)}→${JSON.stringify(m.after.tags)}`) },
  { id: 'K1-inline-body', family: 'K1', name: '清單關著、焦點在欄位本身:Backspace 一樣刪最後一個,焦點不動',
    judge: (m) => check(eq(m.after.tags, []) && m.after.focus === 'field' && (m.after.status || '').includes(removedSay('Electronics')),
      `Tag ${JSON.stringify(m.before.tags)}→${JSON.stringify(m.after.tags)} 焦點=${m.after.focus} 播報=「${m.after.status ?? '(沒有播報區)'}」`) },
  { id: 'K1-unrestricted', family: 'K1', name: '只選「不限」:Backspace 刪掉「不限」、回到未選,念「已移除『不限』」',
    judge: (m) => check(!m.after.unrestrictedShown && m.after.placeholder === '選擇商品類別…' && (m.after.status || '').includes(removedSay(UNRESTRICTED_LABEL)),
      `「不限」還在=${m.after.unrestrictedShown} placeholder=「${m.after.placeholder}」 播報=「${m.after.status ?? '(沒有播報區)'}」`) },
  { id: 'K1-select-clearable', family: 'K1', name: 'Select 單選 clearable:Backspace 清掉值、念「已移除『日本』」',
    judge: (m) => check(m.after.mirror === '' && (m.after.status || '').includes(removedSay('日本')),
      `值「${m.before.mirror}」→「${m.after.mirror}」 播報=「${m.after.status ?? '(沒有播報區)'}」`) },
  { id: 'K1-select-body', family: 'K1', name: 'Select 單選 clearable:清單關著、焦點在欄位本身按 Backspace 也清掉',
    judge: (m) => check(m.after.mirror === '' && m.after.focus === 'field', `值「${m.before.mirror}」→「${m.after.mirror}」 焦點=${m.after.focus}`) },
  { id: 'K1-status-after-change', family: 'K1', name: '播報字不過期:Select 用 Backspace 清掉「日本」(念「已移除『日本』」)後再選「美國」→ 播報區清空',
    judge: (m) => check((m.removed.status || '').includes(removedSay('日本')) && m.after.mirror === 'us' && m.after.status === '',
      `清掉後播報=「${m.removed.status ?? '(沒有播報區)'}」 選「美國」後值=${m.after.mirror} 播報=「${m.after.status ?? '(沒有播報區)'}」`) },
  { id: 'K1-status-after-blur', family: 'K1', name: '播報字不過期:欄位內搜尋 × 多選用 Backspace 刪掉「Food」後點頁面空白處(焦點離開欄位)→ 播報區清空',
    judge: (m) => check((m.removed.status || '').includes(removedSay('Food')) && m.after.focus === 'body' && m.after.status === '',
      `刪掉後播報=「${m.removed.status ?? '(沒有播報區)'}」 點外面後焦點=${m.after.focus} 播報=「${m.after.status ?? '(沒有播報區)'}」`) },
  { id: 'K1-select-plain', family: 'K1', name: '不可搜尋 + clearable 的 Select:清單關著、焦點在欄位本身按 Backspace → 清掉值、念「已移除『In stock』」,焦點留在欄位(2026-10-21 r1b fields F3:修前只認可搜尋的 Select)',
    judge: (m) => check(m.before.mirror === 'in_stock' && m.after.mirror === '' && m.after.focus === 'field' && (m.after.status || '').includes(removedSay('In stock')),
      `值「${m.before.mirror}」→「${m.after.mirror}」 焦點=${m.after.focus} 播報=「${m.after.status ?? '(沒有播報區)'}」`) },
  { id: 'K1-select-required', family: 'GUARD', name: 'Select 單選沒開 clearable(必須有值):Backspace 不清值(開著、關著都一樣)',
    judge: (m) => check(m.open.mirror === PERSON && m.closed.mirror === PERSON, `開著按後=「${m.open.mirror}」 關著按後=「${m.closed.mirror}」`) },
  // ── K2 一鍵清空後反白 ──
  // ── X 一鍵清空 ×(2026-12-09;field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」二)──
  // alsoUnder F1:按 × 收起後焦點回觸發欄位,「按在觸發欄位上被記成按在外面」(F1 對照組)時焦點掉到頁面上 —— 同一下的兩面;
  // X-inline-typed 另 alsoUnder K2:多選只清到打的字也是「一鍵清空之後反白回第一列」那一格(K2 對照組擋掉反白搬移時同一列紅)
  { id: 'X-select-close', family: 'X', alsoUnder: ['F1'], name: 'Select 單選:清單開著按 × → 清掉值、收起、焦點回觸發欄位(2026-12-09 前不收、反白回第一列)',
    judge: (m) => check(m.before.open && m.before.mirror === 'jp' && !m.after.open && m.after.mirror === '' && m.after.focus === 'field',
      `按前開著=${m.before.open} 值=${m.before.mirror} → 按後開著=${m.after.open} 值=「${m.after.mirror}」 焦點=${m.after.focus}`) },
  { id: 'X-select-typed', family: 'X', alsoUnder: ['F1'], name: 'Select 可搜尋、還沒有值:打了字 × 就出現;按 × → 字清掉、收起',
    judge: (m) => check(m.typed.keyword === 'ja' && m.typed.clearShown && !m.after.open && m.after.keyword === '' && m.after.focus === 'field',
      `打字後關鍵字=「${m.typed.keyword}」 × 出現=${m.typed.clearShown} → 按後開著=${m.after.open} 關鍵字=「${m.after.keyword}」 焦點=${m.after.focus}`) },
  { id: 'X-inline-typed', family: 'X', alsoUnder: ['F1', 'K2'], name: '欄位內搜尋 × 多選、沒有值:打了字 × 就出現;按 × → 字清掉、清單不收、反白回第一列',
    judge: (m) => check(m.typed.keyword === 'fo' && m.typed.clearShown && m.after.open && m.after.keyword === '' && m.after.focus === 'input' && m.after.highlightIsFirst,
      `打字後關鍵字=「${m.typed.keyword}」 × 出現=${m.typed.clearShown} → 按後開著=${m.after.open} 關鍵字=「${m.after.keyword}」 焦點=${m.after.focus} 反白在第一列=${m.after.highlightIsFirst}`) },
  { id: 'X-select-empty', family: 'GUARD', name: '沒有值也沒打字:× 不出現(Select 可搜尋,打開還沒打字)',
    judge: (m) => check(m.after.open && !m.after.clearShown, `開著=${m.after.open} × 出現=${m.after.clearShown}`) },
  // ── C 開著時點欄位(2026-12-09;同上「一、點欄位」)──
  { id: 'C-select-arrow', family: 'C', alsoUnder: ['F1'], name: 'Select 可搜尋(能打字的單選):清單開著點欄位箭頭那一側 → 不收、焦點留在搜尋框',
    judge: (m) => check(m.after.open && m.after.focus === 'input', `開著=${m.after.open} 焦點=${m.after.focus}`) },
  { id: 'C-select-input', family: 'C', alsoUnder: ['F1'], name: 'Select 可搜尋:清單開著再點一下搜尋框 → 不收、焦點留在搜尋框(2026-12-09 前會收起,OE32)',
    judge: (m) => check(m.after.open && m.after.focus === 'input', `開著=${m.after.open} 焦點=${m.after.focus}`) },
  { id: 'C-inline-text', family: 'C', alsoUnder: ['F1'], name: '欄位內搜尋 × 多選:框裡有字時點欄位箭頭那一側 → 不收、字還在、焦點留在搜尋框',
    judge: (m) => check(m.after.open && m.after.keyword === 'fo' && m.after.focus === 'input', `開著=${m.after.open} 關鍵字=「${m.after.keyword}」 焦點=${m.after.focus}`) },
  // ── I 打開時後綴換成搜尋圖示(2026-12-09;field-controls.spec.md「下拉箭頭」段)──
  { id: 'I-select', family: 'I', name: 'Select 可搜尋:關著 = 箭頭;只聚焦沒打開 = 箭頭;打開 = 搜尋圖示(同一格:右緣距離跟箭頭差 ≤ 0.5px);收起 = 箭頭',
    judge: (m) => check(m.closed === 'chevron' && m.focused === 'chevron' && m.opened === 'search' && m.reclosed === 'chevron'
      && m.gapClosed != null && m.gapOpened != null && Math.abs(m.gapOpened - m.gapClosed) <= 0.5,
      `關著=${m.closed} 只聚焦=${m.focused} 打開=${m.opened} 收起=${m.reclosed} 右緣距離 關著 ${m.gapClosed} / 打開 ${m.gapOpened}`) },
  { id: 'I-inline', family: 'I', name: '欄位內搜尋 × 多選:打開 = 搜尋圖示;收起 = 箭頭',
    judge: (m) => check(m.opened === 'search' && m.reclosed === 'chevron', `打開=${m.opened} 收起=${m.reclosed}`) },
  { id: 'I-popover', family: 'GUARD', name: '浮層內搜尋(字不打在欄位裡):打開仍是箭頭(浮層裡已有搜尋圖示)',
    judge: (m) => check(m.opened === 'chevron', `打開=${m.opened}`) },
  // alsoUnder:這一列量的是「Backspace 清值之後」的反白 —— K1 那一下沒發生(K1 對照組)它也跟著紅,是同一件事的兩面,不算「別族也紅」
  { id: 'K2-select-backspace', family: 'K2', alsoUnder: ['K1'], name: 'Select:清單開著用 Backspace 清掉值(清單不收,× 才收),反白回第一列',
    judge: (m) => check(m.before.highlight === '日本' && m.after.highlightIsFirst, `按前反白=${m.before.highlight} 按後反白=${m.after.highlight}(第一列 ${m.after.first})`) },
  { id: 'K2-inline', family: 'K2', name: '欄位內搜尋 × 多選:清單開著按 ×,反白回第一列',
    judge: (m) => check(!m.before.highlightIsFirst && m.after.highlightIsFirst && m.after.aadIsHighlight && eq(m.after.tags, []),
      `按前反白=${m.before.highlight} 按後反白=${m.after.highlight}(第一列 ${m.after.first}) Tag=${JSON.stringify(m.after.tags)}`) },
  { id: 'K2-popover', family: 'K2', name: '浮層內搜尋 × 多選:清單開著按 ×,反白回第一列',
    judge: (m) => check(!m.before.highlightIsFirst && m.after.highlightIsFirst && eq(m.after.tags, []),
      `按前反白=${m.before.highlight} 按後反白=${m.after.highlight}(第一列 ${m.after.first}) Tag=${JSON.stringify(m.after.tags)}`) },
  { id: 'K2-unrestricted', family: 'K2', name: '只選「不限」按 ×:反白回第一列 —— 第一列就是「不限」本身(照實記錄:接著按 Enter 會選回「不限」)',
    judge: (m) => check(!m.before.highlightIsFirst && m.after.highlightIsFirst && m.after.firstIsUnrestricted,
      `按前反白=${m.before.highlight} 按後反白=${m.after.highlight} 第一列是「不限」=${m.after.firstIsUnrestricted}`) },
  // ── K3 焦點在欄位本身時打字 ──
  { id: 'K3-select', family: 'K3', name: 'Select:焦點在欄位本身、清單關著,打「ab」→ 清單打開、字依序進搜尋框',
    judge: (m) => check(m.after.open && m.after.focus === 'input' && m.after.keyword === 'ab', `開著=${m.after.open} 焦點=${m.after.focus} 關鍵字=「${m.after.keyword}」`) },
  { id: 'K3-inline', family: 'K3', name: '欄位內搜尋:焦點在欄位本身打「fo」→ 清單打開、字進欄位內搜尋框',
    judge: (m) => check(m.after.open && m.after.focus === 'input' && m.after.keyword === 'fo', `開著=${m.after.open} 焦點=${m.after.focus} 關鍵字=「${m.after.keyword}」`) },
  { id: 'K3-popover', family: 'K3', name: '浮層內搜尋:焦點在欄位本身打「fo」→ 浮層打開、字進浮層裡的搜尋框',
    judge: (m) => check(m.after.open && m.after.focus === 'popover-input' && m.after.keyword === 'fo', `開著=${m.after.open} 焦點=${m.after.focus} 關鍵字=「${m.after.keyword}」`) },
  { id: 'K3-ime-select', family: 'K3', name: 'Select:焦點在欄位本身,輸入法第一鍵(keyCode 229)→ 組字落在搜尋框、確認後關鍵字「我」',
    judge: (m) => check(m.after.open && m.after.focus === 'input' && m.after.keyword === '我', `開著=${m.after.open} 焦點=${m.after.focus} 關鍵字=「${m.after.keyword}」`) },
  { id: 'K3-ime-inline', family: 'K3', name: '欄位內搜尋:焦點在欄位本身,輸入法第一鍵 → 組字落在欄位內搜尋框',
    judge: (m) => check(m.after.open && m.after.focus === 'input' && m.after.keyword === '我', `開著=${m.after.open} 焦點=${m.after.focus} 關鍵字=「${m.after.keyword}」`) },
  { id: 'K3-ime-popover', family: 'K3', name: '浮層內搜尋:焦點在欄位本身,輸入法第一鍵 → 組字落在浮層裡的搜尋框',
    judge: (m) => check(m.after.open && m.after.focus === 'popover-input' && m.after.keyword === '我', `開著=${m.after.open} 焦點=${m.after.focus} 關鍵字=「${m.after.keyword}」`) },
  // 打字把焦點搬進欄位內搜尋框之後,讀屏念的名字仍是這個欄位(2026-10-21 r1b fields N2;瀏覽器算好的 AX 名稱,CDP,不是屬性代理)
  { id: 'K3-inline-name', family: 'K3', name: '欄位內搜尋(欄位用 aria-label 命名):焦點在欄位本身打字、焦點搬進欄位內搜尋框 → 搜尋框的讀屏名稱 = 欄位名(修前「搜尋選項」)',
    judge: (m) => check(m.after.focus === 'input' && !!m.fieldName && m.focusName === m.fieldName, `焦點=${m.after.focus} 欄位名=「${m.fieldName}」 搜尋框名=「${m.focusName}」`) },
  { id: 'K3-people-name', family: 'K3', name: 'PeoplePicker 多人 × 欄位內搜尋(欄位用 Field label 命名):打字之後搜尋框的讀屏名稱 = 欄位名(修前「搜尋人員」)',
    judge: (m) => check(m.after.focus === 'input' && !!m.fieldName && m.focusName === m.fieldName, `焦點=${m.after.focus} 欄位名=「${m.fieldName}」 搜尋框名=「${m.focusName}」`) },
  // ── D 設計規格頁寫到 K1(讀者看得到的字;2026-10-21 r1b fields F7)──
  { id: 'D-K1-doc', family: 'D', name: '設計規格頁「無障礙與鍵盤」:Combobox / Select / SelectMenu / PeoplePicker 四頁都寫到 Backspace(K1;修前四頁都沒有)',
    judge: (m) => check(m.pages.length === DOC_STORIES.length && m.pages.every((p) => p.backspace),
      m.pages.map((p) => `${p.story}:${p.backspace ? '有' : '沒有'} Backspace`).join(' / ')) },
  { id: 'K3-space', family: 'GUARD', name: '空白鍵在欄位本身仍是「打開清單」、不打進關鍵字',
    judge: (m) => check(m.after.open && m.after.keyword === '', `開著=${m.after.open} 關鍵字=「${m.after.keyword}」`) },
  // ── F1 按過觸發欄位上的東西再收起,焦點去哪 ──
  { id: 'F1-select-input-esc', family: 'F1', name: 'Select:清單開著點過搜尋框、再按 Esc → 焦點回觸發欄位(不掉到頁面上;2026-12-09 前量的是「按 × 再 Esc」,× 現在自己收起 → X-select-close)',
    judge: (m) => check(!m.after.open && m.after.focus === 'field', `Esc 後開著=${m.after.open} 焦點=${m.after.focus}`) },
  { id: 'F1-popover-tagx-esc', family: 'F1', name: '浮層內搜尋:清單開著按 Tag ×、再按 Esc → 焦點回觸發欄位',
    judge: (m) => check(m.afterClick.focus === 'popover-input' && !m.after.open && m.after.focus === 'field', `按 × 後焦點=${m.afterClick.focus} Esc 後開著=${m.after.open} 焦點=${m.after.focus}`) },
  { id: 'F1-inline-tagx-esc', family: 'F1', name: '欄位內搜尋:清單開著按 Tag ×、再按 Esc → 焦點落點與直接按 Esc 相同(觸發欄位)',
    judge: (m) => check(m.plain.focus === 'field' && m.after.focus === m.plain.focus && !m.after.open, `直接 Esc=${m.plain.focus} 按 × 再 Esc=${m.after.focus}`) },
  { id: 'F1-inline-click-close', family: 'GUARD', name: '守 select-menu.spec.md「收起後焦點回觸發點的長相」:欄位內搜尋框握著焦點、框裡沒字時點欄位收起,焦點留在搜尋框',
    judge: (m) => check(!m.after.open && m.after.focus === 'input', `收起=${!m.after.open} 焦點=${m.after.focus}`) },
  { id: 'F1-outside', family: 'GUARD', name: '點頁面空白處收起:焦點不被搶回觸發欄位',
    judge: (m) => check(!m.after.open && m.after.focus === 'body', `收起=${!m.after.open} 焦點=${m.after.focus}`) },
  // ── K4「不限」× 欄位內搜尋;PeoplePicker 多人 1 位 ──
  { id: 'K4-closed', family: 'GUARD', name: '只選「不限」× 欄位內搜尋,關著:與不可搜尋的「不限」同位置、同字級、同色(黑字、讀屏讀得到)',
    judge: (m) => check(m.inline && m.plain && near(m.inline.left, m.plain.left) && near(m.inline.top, m.plain.top) && m.inline.color === m.plain.color
      && m.inline.fontSize === m.plain.fontSize && !m.inline.ariaHidden && near(m.inline.left, m.line),
      `欄位內 ${JSON.stringify(m.inline)} 對照 ${JSON.stringify(m.plain)} 線=${m.line}`) },
  { id: 'K4-open', family: 'K4', name: '打開還沒打字:「不限」變灰色提示(= 空值提示字的灰)、讀屏略過,插入點在 --field-px 那條線',
    judge: (m) => check(m.label && m.label.color === m.mutedColor && m.label.ariaHidden && near(m.inputLeft, m.line) && near(m.label.left, m.line),
      `「不限」${JSON.stringify(m.label)} 提示灰=${m.mutedColor} 插入點左緣=${m.inputLeft} 線=${m.line}`) },
  { id: 'K4-typed', family: 'K4', name: '打「fo」:「不限」讓位(欄位上只剩打的字),字從 --field-px 那條線開始',
    judge: (m) => check(!m.labelShown && m.keyword === 'fo' && near(m.inputLeft, m.line), `「不限」還在=${m.labelShown} 關鍵字=「${m.keyword}」 插入點左緣=${m.inputLeft} 線=${m.line}`) },
  { id: 'K4-cleared', family: 'K4', name: '字刪光:灰色提示回來',
    judge: (m) => check(m.label && m.label.color === m.mutedColor && m.label.ariaHidden, `「不限」${JSON.stringify(m.label)} 提示灰=${m.mutedColor}`) },
  { id: 'K4-wrap', family: 'K4', name: '換行模式(窄欄位)打一長串字:欄高不變(值與關鍵字不並排,不會擠出第二列)',
    judge: (m) => check(near(m.typedHeight, m.closedHeight), `關著 ${m.closedHeight}px → 打字後 ${m.typedHeight}px`) },
  { id: 'K4-people-open', family: 'K4', name: 'PeoplePicker 多人只選 1 位 × 欄位內搜尋,打開:名字讓位給插入點(插入點就在原本名字那條線)、頭像留著不動、提示字空白',
    judge: (m) => check(!m.open.nameShown && m.open.avatars === 1 && m.open.placeholder === '' && near(m.open.inputLeft, m.closedNameLeft) && near(m.open.avatarLeft, m.closedAvatarLeft),
      `名字還在=${m.open.nameShown} 頭像=${m.open.avatars} placeholder=「${m.open.placeholder}」 插入點=${m.open.inputLeft}(關著時名字 ${m.closedNameLeft}) 頭像左緣=${m.open.avatarLeft}(關著 ${m.closedAvatarLeft})`) },
  { id: 'K4-people-typed', family: 'K4', name: 'PeoplePicker 多人 1 位:打「bo」時欄位上沒有名字(不是「Alice Chen bo」)',
    judge: (m) => check(!m.typed.nameShown && m.typed.keyword === 'bo', `名字還在=${m.typed.nameShown} 關鍵字=「${m.typed.keyword}」`) },
  { id: 'K4-hug-unrestricted', family: 'K4', name: '只選「不限」× 欄位內搜尋 × 依內容寬:關著欄寬 = 不可搜尋的「不限」;打開、打「b」時欄寬不變(「不限」讓位後留下它的寬)',
    judge: (m) => check(near(m.closed, m.plain) && near(m.opened, m.closed) && near(m.typed, m.closed) && m.typedKeyword === 'b',
      `關著 ${m.closed}px(不可搜尋 ${m.plain}px)→ 打開 ${m.opened}px → 打「${m.typedKeyword}」${m.typed}px`) },
  { id: 'K4-long-closed', family: 'K4', name: '只選「不限」× 欄位內搜尋,窄欄位長標籤關著:截斷位置與寬度與不可搜尋的「不限」相同',
    judge: (m) => check(m.inline && m.plain && near(m.inline.left, m.plain.left) && near(m.inline.width, m.plain.width),
      `欄位內 ${JSON.stringify(m.inline)} 對照 ${JSON.stringify(m.plain)}`) },
  { id: 'K4-people-hug', family: 'K4', name: 'PeoplePicker 多人 1 位 × 欄位內搜尋 × 依內容寬:打開、打「b」、收起,欄寬都與關著相同(名字讓位後留下它的寬)',
    judge: (m) => check(near(m.opened, m.closed) && near(m.typed, m.closed) && near(m.after, m.closed) && m.typedKeyword === 'b' && !m.openedNameShown,
      `關著 ${m.closed}px → 打開 ${m.opened}px(名字還在=${m.openedNameShown})→ 打「${m.typedKeyword}」${m.typed}px → 收起 ${m.after}px`) },
  { id: 'K4-people-narrow', family: 'K4', name: 'PeoplePicker 多人 1 位 × 欄位內搜尋,窄欄位關著:名字與同寬單人欄位一樣完整(放得下就不省略;§C closed「= 單人 closed」)',
    judge: (m) => check(m.multi && m.single && near(m.multi.visibleTextWidth, m.single.visibleTextWidth) && !m.multi.truncated && !m.single.truncated && near(m.multi.left, m.single.left),
      `多人 1 位 ${JSON.stringify(m.multi)} 單人 ${JSON.stringify(m.single)}`) },
  { id: 'K4-people-closed', family: 'GUARD', name: 'PeoplePicker 多人 1 位,關著:頭像 + 名字(與修前同)',
    judge: (m) => check(m.closed.nameShown && m.closed.avatars === 1, `名字=${m.closed.nameShown} 頭像=${m.closed.avatars}`) },
  // ── K1b 浮層內搜尋(兩者的預設)—— (a) 清單關著、焦點在欄位本身;(b) 焦點在浮層搜尋框不刪(對照列) ──
  { id: 'K1b-popover-closed', family: 'K1', name: '浮層內搜尋 × 多選(Combobox 預設):清單關著、焦點在欄位本身按 Backspace → 刪最後一個 Tag,焦點留在欄位、清單仍關著,念「已移除『X』」',
    judge: (m) => check(m.before.tags.length >= 1 && !m.before.open && eq(m.after.tags, m.before.tags.slice(0, -1)) && m.after.focus === 'field' && !m.after.open
      && (m.after.status || '').includes(removedSay(m.before.tags[m.before.tags.length - 1])),
      `Tag ${JSON.stringify(m.before.tags)}→${JSON.stringify(m.after.tags)} 焦點=${m.after.focus} 開著=${m.after.open} 播報=「${m.after.status ?? '(沒有播報區)'}」`) },
  { id: 'K1b-popover-open', family: 'GUARD', name: '浮層內搜尋:清單開著、焦點在浮層裡的搜尋框(關鍵字空白)按 Backspace → 不刪值(K1b (b) 不做)',
    judge: (m) => check(m.before.focus === 'popover-input' && eq(m.after.tags, m.before.tags) && m.after.open,
      `焦點=${m.before.focus} Tag ${JSON.stringify(m.before.tags)}→${JSON.stringify(m.after.tags)} 開著=${m.after.open}`) },
  { id: 'K1b-people-closed', family: 'K1', name: 'PeoplePicker 多人預設(浮層內搜尋、頭像堆疊):清單關著、焦點在欄位本身按 Backspace → 刪最後一位,焦點留在欄位,念「已移除『X』」',
    judge: (m) => check(m.before.people >= 2 && m.after.people === m.before.people - 1 && m.after.focus === 'field' && !m.after.open
      && (m.after.status || '').startsWith('已移除'),
      `人數 ${m.before.people}→${m.after.people} 焦點=${m.after.focus} 開著=${m.after.open} 播報=「${m.after.status ?? '(沒有播報區)'}」`) },
  // ── K7 單選 × 依內容寬:打開前後欄寬不變 ──
  { id: 'K7-people-hug', family: 'K7', name: 'PeoplePicker 單人 × 依內容寬:打開、打「b」、收起,欄寬都與關著相同(搜尋框那一格留下頭像 + 名字的寬)',
    judge: (m) => check(near(m.opened, m.closed) && near(m.typed, m.closed) && near(m.after, m.closed) && m.typedKeyword === 'b',
      `關著 ${m.closed}px → 打開 ${m.opened}px → 打「${m.typedKeyword}」${m.typed}px → 收起 ${m.after}px`) },
  { id: 'K7-select-hug', family: 'K7', name: 'Select 單選可搜尋 × 依內容寬:打開、打「b」、收起,欄寬都與關著相同',
    judge: (m) => check(near(m.opened, m.closed) && near(m.typed, m.closed) && near(m.after, m.closed) && m.typedKeyword === 'b',
      `關著 ${m.closed}px → 打開 ${m.opened}px → 打「${m.typedKeyword}」${m.typed}px → 收起 ${m.after}px`) },
  // ── L 停用而已選的那一項(2026-12-24,BL-1002;combobox.spec.md 同名段)──
  { id: 'L-tags', family: 'L', name: '停用而已選的 Food:Tag 還在、沒有 ×;另外兩顆照舊有 ×',
    judge: (m) => check(eq(m.at.tags, ['Electronics', 'Clothing', 'Food']) && eq(m.at.removable, ['Electronics', 'Clothing']),
      `Tag ${JSON.stringify(m.at.tags)} 有 × 的 ${JSON.stringify(m.at.removable)}`) },
  { id: 'L-overflow', family: 'L', name: '收進「+N」清單的 Food 一樣沒有 ×;清單裡其他的照舊有',
    judge: (m) => check(m.card.tags.includes('Food') && m.card.tags.length >= 2 && eq(m.card.removable, m.card.tags.filter((t) => t !== 'Food')),
      `清單 ${JSON.stringify(m.card.tags)} 有 × 的 ${JSON.stringify(m.card.removable)}`) },
  { id: 'L-backspace', family: 'L', name: 'Backspace 跳過 Food:先刪 Clothing、再刪 Electronics、只剩 Food 時不動也不播報',
    judge: (m) => check(eq(m.steps.map((x) => x.tags), [['Electronics', 'Food'], ['Food'], ['Food']]) && (m.steps[0].status || '').includes(removedSay('Clothing'))
      && !(m.steps[2].status || '').includes(removedSay('Food')),
      `三次之後 ${JSON.stringify(m.steps.map((x) => x.tags))} 播報 ${JSON.stringify(m.steps.map((x) => x.status))}`) },
  { id: 'L-clear', family: 'L', name: '按「清除全部」:其他的清掉、Food 留著',
    judge: (m) => check(m.before.clearShown && eq(m.after.tags, ['Food']), `按前 × 出現=${m.before.clearShown} → 按後 Tag ${JSON.stringify(m.after.tags)}`) },
  { id: 'L-clear-gone', family: 'L', name: '只剩 Food:「清除全部」不出現(滑過、鍵盤焦點都不出現)、箭頭左邊不留空位;打了字才出現,按了只清字',
    judge: (m) => check([m.rest, m.hover, m.focus].every((x) => eq(x.tags, ['Food']) && !x.clearShown && near(x.suffixRoom, m.plainRoom)) && m.typed.clearShown && eq(m.typedCleared.tags, ['Food']) && m.typedCleared.keyword === '',
      `× 出現 放著=${m.rest.clearShown} 滑過=${m.hover.clearShown} 鍵盤焦點=${m.focus.clearShown};內容到箭頭 ${m.rest.suffixRoom} / ${m.hover.suffixRoom} / ${m.focus.suffixRoom}px(沒有清除鈕的欄位 ${m.plainRoom}px);打字後 × 出現=${m.typed.clearShown},按後 Tag ${JSON.stringify(m.typedCleared.tags)} 關鍵字=「${m.typedCleared.keyword}」`) },
  { id: 'L-people', family: 'L', name: 'PeoplePicker 多人:停用而已選的 Diana 沒有移除 ×,Backspace 跳過這一位、只剩這一位時不動',
    judge: (m) => check(m.steps[0].people === 3 && eq(m.steps[0].removable, ['Bob Lin', 'Charlie Wu']) && eq(m.steps.map((x) => x.people), [3, 2, 1, 1])
      && (m.steps[1].status || '').includes(removedSay('Charlie Wu')) && (m.steps[2].status || '').includes(removedSay('Bob Lin')) && m.steps[3].removable.length === 0,
      `有 × 的 ${JSON.stringify(m.steps[0].removable)};人數 ${JSON.stringify(m.steps.map((x) => x.people))} 播報 ${JSON.stringify(m.steps.map((x) => x.status))}`) },
  // ── F3(2026-10-28)r-F3 研究查到的缺陷 ──
  { id: 'F3P-combobox-hug-empty', family: 'F3P', name: 'Combobox 依內容寬 + 空值 × 欄位內搜尋:關著欄寬 = 不可搜尋的同一欄(提示字整句放得下)',
    judge: (m) => check(near(m.inline, m.plain), `欄位內搜尋 ${m.inline}px / 不可搜尋 ${m.plain}px`) },
  { id: 'F3P-people-hug-empty', family: 'F3P', name: 'PeoplePicker 多人 依內容寬 + 空值 × 欄位內搜尋:關著欄寬 = 不可搜尋的同一欄',
    judge: (m) => check(near(m.inline, m.plain), `欄位內搜尋 ${m.inline}px / 不可搜尋 ${m.plain}px`) },
  { id: 'F3E-pill-wrap', family: 'F3E', name: 'PeoplePicker 每人一顆標籤 × 換行 × 窄欄位 × 欄位內搜尋:關著欄高 = 不可搜尋的同一欄(空的搜尋框不自己佔一列)',
    judge: (m) => check(near(m.inline, m.plain), `欄位內搜尋 ${m.inline}px / 不可搜尋 ${m.plain}px`) },
  { id: 'F3K-stack-hug', family: 'F3K', name: 'PeoplePicker 頭像堆疊 × 依內容寬 × 編輯欄位:2 人 / 6 人都畫出全部頭像、沒有 +N',
    judge: (m) => check(m.two.avatars === 2 && m.two.people === 2 && m.six.avatars === 6 && m.six.people === 6,
      `2 人:頭像 ${m.two.avatars}(握著 ${m.two.people});6 人:頭像 ${m.six.avatars}(握著 ${m.six.people})`) },
  { id: 'F3V-wrap-empty', family: 'F3V', name: 'Combobox 換行 × 空值:提示字中線與單行欄位同高(錨在 field-height / 2)',
    judge: (m) => check(m.wrap != null && m.line != null && near(m.wrap, m.line), `換行 ${m.wrap} / 單行 ${m.line}(提示字中線距欄位頂)`) },
]
const ROW_BY_ID = Object.fromEntries(ROWS.map((r) => [r.id, r]))

/** 判一份量測報告:{ [rowId]: measurement | { instrument: reason } }。缺量測 = 儀器失效(不判)。 */
export function judge(report, ids = ROWS.map((r) => r.id)) {
  const failures = []
  const instrument = []
  const passed = []
  for (const id of ids) {
    const row = ROW_BY_ID[id]
    const m = report[id]
    if (!m) { instrument.push(`${id}:沒有量到`); continue }
    if (m.instrument) { instrument.push(`${id}:${m.instrument}`); continue }
    let v
    try { v = row.judge(m) } catch (error) { instrument.push(`${id}:量測形狀不對(${error.message})`); continue }
    if (v.ok) passed.push(id)
    else failures.push({ id, family: row.family, line: `✗ [${row.family}] ${id} ${row.name} | ${v.detail}` })
  }
  return { failures, instrument, passed }
}

// ── 判定表(--selftest 第一部分):每一列「正確形狀」必綠、「修前形狀」必紅 ───────────────────────
const st = (o) => ({ open: true, focus: 'input', keyword: '', tags: [], status: '', mirror: '', highlight: 'x', highlightIsFirst: true, first: 'x', aadIsHighlight: true, firstIsUnrestricted: false, unrestrictedShown: false, placeholder: '', ...o })
const label = (o) => ({ left: 13, top: 6, color: 'rgba(0, 0, 0, 0.45)', fontSize: '14px', ariaHidden: true, ...o })
export const SAMPLES = {
  'K1-inline-last': { good: { before: st({ tags: ['Electronics', 'Food'] }), after: st({ tags: ['Electronics'], status: '已移除『Food』' }) },
    old: { before: st({ tags: ['Electronics', 'Food'] }), after: st({ tags: ['Electronics', 'Food'], status: null }) } },
  'K1-inline-keyword': { good: { before: st({ keyword: 'f', tags: ['Electronics'] }), after: st({ keyword: '', tags: ['Electronics'] }) },
    old: { before: st({ keyword: 'f', tags: ['Electronics'] }), after: st({ keyword: '', tags: [] }) } },
  'K1-inline-repeat': { good: { before: st({ tags: ['A', 'B'] }), after: st({ tags: ['A', 'B'] }) }, old: { before: st({ tags: ['A', 'B'] }), after: st({ tags: ['A'] }) } },
  'K1-inline-ime': { good: { before: st({ tags: ['A', 'B'] }), after: st({ tags: ['A', 'B'] }) }, old: { before: st({ tags: ['A', 'B'] }), after: st({ tags: ['A'] }) } },
  'K1-inline-body': { good: { before: st({ open: false, focus: 'field', tags: ['Electronics'] }), after: st({ open: false, focus: 'field', tags: [], status: '已移除『Electronics』' }) },
    old: { before: st({ open: false, focus: 'field', tags: ['Electronics'] }), after: st({ open: false, focus: 'field', tags: ['Electronics'] }) } },
  'K1-unrestricted': { good: { after: st({ unrestrictedShown: false, placeholder: '選擇商品類別…', status: '已移除『不限』' }) },
    old: { after: st({ unrestrictedShown: true, placeholder: '', status: null }) } },
  'K1-select-clearable': { good: { before: st({ mirror: 'jp' }), after: st({ mirror: '', status: '已移除『日本』' }) },
    old: { before: st({ mirror: 'jp' }), after: st({ mirror: 'jp', highlightIsFirst: false, status: null }) } },
  'L-tags': { good: { at: st({ tags: ['Electronics', 'Clothing', 'Food'], removable: ['Electronics', 'Clothing'] }) }, old: { at: st({ tags: ['Electronics', 'Clothing', 'Food'], removable: ['Electronics', 'Clothing', 'Food'] }) } },
  'L-overflow': { good: { card: { tags: ['Clothing', 'Food'], removable: ['Clothing'] } }, old: { card: { tags: ['Clothing', 'Food'], removable: ['Clothing', 'Food'] } } },
  'L-backspace': { good: { steps: [st({ tags: ['Electronics', 'Food'], status: '已移除『Clothing』' }), st({ tags: ['Food'], status: '已移除『Electronics』' }), st({ tags: ['Food'], status: '已移除『Electronics』' })] },
    old: { steps: [st({ tags: ['Electronics', 'Clothing'], status: '已移除『Food』' }), st({ tags: ['Electronics'], status: '已移除『Clothing』' }), st({ tags: [], status: '已移除『Electronics』' })] } },
  'L-clear': { good: { before: st({ clearShown: true }), after: st({ tags: ['Food'] }) }, old: { before: st({ clearShown: true }), after: st({ tags: [] }) } },
  'L-clear-gone': { good: { rest: st({ tags: ['Food'], suffixRoom: 8 }), hover: st({ tags: ['Food'], suffixRoom: 8 }), focus: st({ tags: ['Food'], suffixRoom: 8 }), plainRoom: 8, typed: st({ clearShown: true }), typedCleared: st({ tags: ['Food'] }) },
    old: { rest: st({ tags: ['Food'], suffixRoom: 8 }), hover: st({ tags: ['Food'], suffixRoom: 32, clearShown: true }), focus: st({ tags: ['Food'], suffixRoom: 32, clearShown: true }), plainRoom: 8, typed: st({ clearShown: true }), typedCleared: st({ tags: ['Food'] }) } },
  'L-people': { good: { steps: [st({ people: 3, removable: ['Bob Lin', 'Charlie Wu'] }), st({ people: 2, status: '已移除『Charlie Wu』', removable: ['Bob Lin'] }), st({ people: 1, status: '已移除『Bob Lin』', removable: [] }), st({ people: 1, status: '已移除『Bob Lin』', removable: [] })] },
    old: { steps: [st({ people: 3, removable: ['Bob Lin', 'Charlie Wu', 'Diana Huang'] }), st({ people: 2, status: '已移除『Diana Huang』', removable: ['Bob Lin', 'Charlie Wu'] }), st({ people: 1, status: '已移除『Charlie Wu』', removable: ['Bob Lin'] }), st({ people: 0, status: '已移除『Bob Lin』', removable: [] })] } },
  'K2-select-backspace': { good: { before: st({ highlight: '日本', highlightIsFirst: false }), after: st({ highlight: '台灣' }) },
    old: { before: st({ highlight: '日本', highlightIsFirst: false }), after: st({ highlight: '日本', highlightIsFirst: false }) } },
  'K1-select-body': { good: { before: st({ mirror: 'jp', focus: 'field' }), after: st({ mirror: '', focus: 'field' }) }, old: { before: st({ mirror: 'jp' }), after: st({ mirror: 'jp', focus: 'field' }) } },
  'K1-status-after-change': { good: { removed: st({ status: '已移除『日本』' }), after: st({ mirror: 'us', status: '' }) },
    old: { removed: st({ status: '已移除『日本』' }), after: st({ mirror: 'us', status: '已移除『日本』' }) } },
  'K1-status-after-blur': { good: { removed: st({ status: '已移除『Food』' }), after: st({ focus: 'body', status: '' }) },
    old: { removed: st({ status: '已移除『Food』' }), after: st({ focus: 'body', status: '已移除『Food』' }) } },
  'K1-select-plain': { good: { before: st({ open: false, focus: 'field', mirror: 'in_stock' }), after: st({ open: false, focus: 'field', mirror: '', status: '已移除『In stock』' }) },
    old: { before: st({ open: false, focus: 'field', mirror: 'in_stock' }), after: st({ open: false, focus: 'field', mirror: 'in_stock', status: null }) } },
  'K3-inline-name': { good: { after: st({ focus: 'input' }), fieldName: '商品分類', focusName: '商品分類' }, old: { after: st({ focus: 'input' }), fieldName: '商品分類', focusName: '搜尋選項' } },
  'K3-people-name': { good: { after: st({ focus: 'input' }), fieldName: '選擇性出席者', focusName: '選擇性出席者' }, old: { after: st({ focus: 'input' }), fieldName: '選擇性出席者', focusName: '搜尋人員' } },
  'K1-select-required': { good: { open: st({ mirror: PERSON }), closed: st({ mirror: PERSON }) }, old: { open: st({ mirror: '' }), closed: st({ mirror: PERSON }) } },
  'X-select-close': { good: { before: st({ mirror: 'jp' }), after: st({ open: false, focus: 'field', mirror: '' }) },
    old: { before: st({ mirror: 'jp' }), after: st({ open: true, focus: 'input', mirror: '' }) } },
  'X-select-typed': { good: { typed: st({ keyword: 'ja', clearShown: true }), after: st({ open: false, focus: 'field', keyword: '' }) },
    old: { typed: st({ keyword: 'ja', clearShown: false }), after: st({ open: true, keyword: 'ja' }) } },
  'X-inline-typed': { good: { typed: st({ keyword: 'fo', clearShown: true }), after: st({ keyword: '' }) },
    old: { typed: st({ keyword: 'fo', clearShown: false }), after: st({ keyword: 'fo' }) } },
  'X-select-empty': { good: { after: st({ clearShown: false }) }, old: { after: st({ clearShown: true }) } },
  'C-select-arrow': { good: { after: st({}) }, old: { after: st({ open: false, focus: 'field' }) } },
  'C-select-input': { good: { after: st({}) }, old: { after: st({ open: false, focus: 'field' }) } },
  'C-inline-text': { good: { after: st({ keyword: 'fo' }) }, old: { after: st({ open: false, keyword: '' }) } },
  'I-select': { good: { closed: 'chevron', focused: 'chevron', opened: 'search', reclosed: 'chevron', gapClosed: 12, gapOpened: 12 }, old: { closed: 'chevron', focused: 'chevron', opened: 'chevron', reclosed: 'chevron', gapClosed: 12, gapOpened: 12 } },
  'I-inline': { good: { opened: 'search', reclosed: 'chevron' }, old: { opened: 'chevron', reclosed: 'chevron' } },
  'I-popover': { good: { opened: 'chevron' }, old: { opened: 'search' } },
  'K2-inline': { good: { before: st({ highlightIsFirst: false }), after: st({}) }, old: { before: st({ highlightIsFirst: false }), after: st({ highlightIsFirst: false }) } },
  'K2-popover': { good: { before: st({ highlightIsFirst: false }), after: st({}) }, old: { before: st({ highlightIsFirst: false }), after: st({ highlightIsFirst: false }) } },
  'K2-unrestricted': { good: { before: st({ highlightIsFirst: false }), after: st({ firstIsUnrestricted: true }) }, old: { before: st({ highlightIsFirst: false }), after: st({ highlightIsFirst: false, firstIsUnrestricted: true }) } },
  'K3-select': { good: { after: st({ keyword: 'ab' }) }, old: { after: st({ open: false, focus: 'field', keyword: '' }) } },
  'K3-inline': { good: { after: st({ keyword: 'fo' }) }, old: { after: st({ open: false, focus: 'field', keyword: '' }) } },
  'K3-popover': { good: { after: st({ focus: 'popover-input', keyword: 'fo' }) }, old: { after: st({ open: false, focus: 'field', keyword: '' }) } },
  'K3-ime-select': { good: { after: st({ keyword: '我' }) }, old: { after: st({ open: false, focus: 'field', keyword: '' }) } },
  'K3-ime-inline': { good: { after: st({ keyword: '我' }) }, old: { after: st({ open: false, focus: 'field', keyword: '' }) } },
  'K3-ime-popover': { good: { after: st({ focus: 'popover-input', keyword: '我' }) }, old: { after: st({ open: false, focus: 'field', keyword: '' }) } },
  'K3-space': { good: { after: st({ keyword: '' }) }, old: { after: st({ keyword: ' ' }) } },
  'D-K1-doc': { good: { pages: ['docCombobox', 'docSelect', 'docSelectMenu', 'docPeople'].map((story) => ({ story, backspace: true })) },
    old: { pages: ['docCombobox', 'docSelect', 'docSelectMenu', 'docPeople'].map((story) => ({ story, backspace: false })) } },
  'F1-select-input-esc': { good: { after: st({ open: false, focus: 'field' }) }, old: { after: st({ open: false, focus: 'body' }) } },
  'F1-popover-tagx-esc': { good: { afterClick: st({ focus: 'popover-input' }), after: st({ open: false, focus: 'field' }) },
    old: { afterClick: st({ focus: 'popover-input' }), after: st({ open: false, focus: 'body' }) } },
  'F1-inline-tagx-esc': { good: { plain: st({ open: false, focus: 'field' }), after: st({ open: false, focus: 'field' }) },
    old: { plain: st({ open: false, focus: 'field' }), after: st({ open: false, focus: 'input' }) } },
  'F1-inline-click-close': { good: { after: st({ open: false, focus: 'input' }) }, old: { after: st({ open: false, focus: 'field' }) } },
  'F1-outside': { good: { after: st({ open: false, focus: 'body' }) }, old: { after: st({ open: false, focus: 'field' }) } },
  'K4-closed': { good: { line: 13, inline: label({ color: 'black', ariaHidden: false }), plain: label({ color: 'black', ariaHidden: false }) },
    old: { line: 13, inline: label({ color: 'black', ariaHidden: false, left: 20 }), plain: label({ color: 'black', ariaHidden: false }) } },
  'K4-open': { good: { line: 13, mutedColor: 'rgba(0, 0, 0, 0.45)', inputLeft: 13, label: label({}) },
    old: { line: 13, mutedColor: 'rgba(0, 0, 0, 0.45)', inputLeft: 45, label: label({ color: 'black', ariaHidden: false }) } },
  'K4-typed': { good: { line: 13, labelShown: false, keyword: 'fo', inputLeft: 13 }, old: { line: 13, labelShown: true, keyword: 'fo', inputLeft: 45 } },
  'K4-cleared': { good: { mutedColor: 'rgba(0, 0, 0, 0.45)', label: label({}) }, old: { mutedColor: 'rgba(0, 0, 0, 0.45)', label: label({ color: 'black', ariaHidden: false }) } },
  'K4-wrap': { good: { closedHeight: 32, typedHeight: 32 }, old: { closedHeight: 32, typedHeight: 57 } },
  'K4-people-open': { good: { closedNameLeft: 45, closedAvatarLeft: 13, open: { nameShown: false, avatars: 1, placeholder: '', inputLeft: 45, avatarLeft: 13 } },
    old: { closedNameLeft: 45, closedAvatarLeft: 13, open: { nameShown: true, avatars: 1, placeholder: '', inputLeft: 134, avatarLeft: 13 } } },
  'K4-people-typed': { good: { typed: { nameShown: false, keyword: 'bo' } }, old: { typed: { nameShown: true, keyword: 'bo' } } },
  'K4-hug-unrestricted': { good: { closed: 78, plain: 78, opened: 78, typed: 78, typedKeyword: 'b' }, old: { closed: 78, plain: 78, opened: 78, typed: 62.25, typedKeyword: 'b' } },
  'K4-long-closed': { good: { inline: { left: 13, width: 110 }, plain: { left: 13, width: 110 } }, old: { inline: { left: 13, width: 103.61 }, plain: { left: 13, width: 110 } } },
  'K4-people-hug': { good: { closed: 154.92, opened: 154.92, typed: 154.92, after: 154.92, typedKeyword: 'b', openedNameShown: false },
    old: { closed: 154.92, opened: 85.8, typed: 94.25, after: 154.92, typedKeyword: 'b', openedNameShown: false } },
  'K4-people-narrow': { good: { multi: { left: 45, visibleTextWidth: 69.13, truncated: false }, single: { left: 45, visibleTextWidth: 69.13, truncated: false } },
    old: { multi: { left: 45, visibleTextWidth: 41.09, truncated: true }, single: { left: 45, visibleTextWidth: 69.13, truncated: false } } },
  'K4-people-closed': { good: { closed: { nameShown: true, avatars: 1 } }, old: { closed: { nameShown: false, avatars: 1 } } },
  'K1b-popover-closed': { good: { before: st({ open: false, focus: 'field', tags: ['Electronics', 'Food'] }), after: st({ open: false, focus: 'field', tags: ['Electronics'], status: '已移除『Food』' }) },
    old: { before: st({ open: false, focus: 'field', tags: ['Electronics', 'Food'] }), after: st({ open: false, focus: 'field', tags: ['Electronics', 'Food'] }) } },
  'K1b-popover-open': { good: { before: st({ focus: 'popover-input', tags: ['Electronics', 'Food'] }), after: st({ focus: 'popover-input', tags: ['Electronics', 'Food'] }) },
    old: { before: st({ focus: 'popover-input', tags: ['Electronics', 'Food'] }), after: st({ focus: 'popover-input', tags: ['Electronics'] }) } },
  'K1b-people-closed': { good: { before: st({ open: false, focus: 'field', people: 4 }), after: st({ open: false, focus: 'field', people: 3, status: '已移除『David Hsu』' }) },
    old: { before: st({ open: false, focus: 'field', people: 4 }), after: st({ open: false, focus: 'field', people: 4 }) } },
  'K7-people-hug': { good: { closed: 151.02, opened: 151.02, typed: 151.02, after: 151.02, typedKeyword: 'b' }, old: { closed: 151.02, opened: 204.4, typed: 204.4, after: 151.02, typedKeyword: 'b' } },
  'K7-select-hug': { good: { closed: 96, opened: 96, typed: 96, after: 96, typedKeyword: 'b' }, old: { closed: 96, opened: 204.4, typed: 204.4, after: 96, typedKeyword: 'b' } },
  // F3:old = 52abc933 的建置放進同一批量測格實測(2026-10-28)
  'F3P-combobox-hug-empty': { good: { inline: 89.13, plain: 89.13 }, old: { inline: 53.8, plain: 89.13 } },
  'F3P-people-hug-empty': { good: { inline: 120, plain: 120 }, old: { inline: 53.8, plain: 120 } },
  'F3E-pill-wrap': { good: { inline: 88, plain: 88 }, old: { inline: 116, plain: 88 } },
  'F3K-stack-hug': { good: { two: { avatars: 2, people: 2 }, six: { avatars: 6, people: 6 } }, old: { two: { avatars: 0, people: 2 }, six: { avatars: 4, people: 6 } } },
  'F3V-wrap-empty': { good: { wrap: 16, line: 16 }, old: { wrap: 14.5, line: 16 } },
}

export function judgeTableSelftest() {
  const problems = []
  for (const row of ROWS) {
    const s = SAMPLES[row.id]
    if (!s) { problems.push(`${row.id}:判定表沒有樣本`); continue }
    const good = judge({ [row.id]: s.good }, [row.id])
    const bad = judge({ [row.id]: s.old }, [row.id])
    const missing = judge({}, [row.id])
    if (good.failures.length || good.instrument.length) problems.push(`${row.id}:正確形狀判紅 ${[...good.failures.map((f) => f.line), ...good.instrument].join(' / ')}`)
    if (bad.failures.length !== 1 || bad.failures[0].id !== row.id) problems.push(`${row.id}:修前形狀沒有紅`)
    if (missing.instrument.length !== 1 || missing.failures.length) problems.push(`${row.id}:缺量測沒有判成儀器失效`)
  }
  for (const id of Object.keys(SAMPLES)) if (!ROW_BY_ID[id]) problems.push(`判定表有樣本「${id}」卻沒有這一列`)
  return problems
}

// ═══════════════════════════════════════════════════════════════════════════
// 頁面端量測(以 page.evaluate 序列化傳入,不得引用外部變數)
// ═══════════════════════════════════════════════════════════════════════════
/** 頁面端:依 spec 找觸發欄位(與 pageRead 同一個判法;axNames 用它取欄位的 AX 名稱) */
function pageFieldOf(spec) {
  const fields = [...document.querySelectorAll('[role="combobox"]')].filter((el) => !el.closest('[data-radix-popper-content-wrapper]'))
  const nameOf = (el) => el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
    .map((id) => (document.getElementById(id)?.textContent || '').trim()).join(' ').trim()
  return (spec.index != null ? fields[spec.index] : fields.find((f) => (spec.label ? f.getAttribute('aria-label') === spec.label : nameOf(f) === spec.labelledBy))) ?? null
}
function pageRead({ spec, valueText }) {
  const fields = [...document.querySelectorAll('[role="combobox"]')].filter((el) => !el.closest('[data-radix-popper-content-wrapper]'))
  const nameOf = (el) => el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
    .map((id) => (document.getElementById(id)?.textContent || '').trim()).join(' ').trim()
  const el = spec.index != null ? fields[spec.index] : fields.find((f) => (spec.label ? f.getAttribute('aria-label') === spec.label : nameOf(f) === spec.labelledBy))
  if (!el) return { found: false }
  const listId = el.getAttribute('aria-controls')
  const list = listId ? document.getElementById(listId) : null
  const searchInput = el.querySelector('input:not([aria-hidden="true"])')
  const popInput = list ? list.querySelector('[cmdk-input]') : null
  const ae = document.activeElement
  const focus = ae === el ? 'field' : (searchInput && ae === searchInput) ? 'input' : (popInput && ae === popInput) ? 'popover-input'
    : (list && list.contains(ae)) ? 'popover' : (!ae || ae === document.body) ? 'body' : el.contains(ae) ? `in-field:${ae.tagName.toLowerCase()}` : `other:${ae.tagName.toLowerCase()}`
  const items = list ? [...list.querySelectorAll('[cmdk-item]')].filter((i) => i.getClientRects().length) : []
  const selectable = items.filter((i) => i.getAttribute('data-disabled') !== 'true' && i.getAttribute('aria-disabled') !== 'true')
  const hl = items.find((i) => i.getAttribute('data-selected') === 'true') || null
  const text = (n) => (n ? (n.textContent || '').trim() : null)
  const aad = (searchInput || popInput)?.getAttribute('aria-activedescendant') || null
  const statusEl = el.querySelector('[role="status"]')
  // 欄位上看得見的字(葉節點;排除播報區與輸入框):值的文字畫在哪、什麼顏色、讀屏看不看得到
  const leaves = [...el.querySelectorAll('span, div')].filter((n) => n.childElementCount === 0 && (n.textContent || '').trim()
    && !n.closest('[role="status"]') && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden')
  const box = el.getBoundingClientRect()
  const leafOf = (t) => {
    const n = leaves.find((x) => (x.textContent || '').trim() === t)
    if (!n) return null
    const r = n.getBoundingClientRect()
    const cs = getComputedStyle(n)
    // 看得見的字寬 = 盒寬與字本身寬(Range 量文字節點,不受盒子撐寬影響)取小:盒子撐滿(flex-1)時盒比字寬,字被省略時字比盒寬
    const range = document.createRange()
    range.selectNodeContents(n)
    const textWidth = range.getBoundingClientRect().width
    const tr = range.getBoundingClientRect()
    return { left: Math.round((r.left - box.left) * 100) / 100, top: Math.round((r.top - box.top) * 100) / 100, width: Math.round(r.width * 100) / 100,
      center: Math.round(((tr.top + tr.bottom) / 2 - box.top) * 100) / 100,
      visibleTextWidth: Math.round(Math.min(r.width, textWidth) * 100) / 100,
      truncated: n.scrollWidth > n.clientWidth + 1, color: cs.color, fontSize: cs.fontSize, ariaHidden: !!n.closest('[aria-hidden="true"]') }
  }
  const ruler = document.createElement('div')
  ruler.style.cssText = 'position:absolute;visibility:hidden;height:0;width:var(--field-px)'
  el.appendChild(ruler)
  const fieldPx = parseFloat(getComputedStyle(ruler).width)
  ruler.remove()
  const line = Math.round((parseFloat(getComputedStyle(el).borderLeftWidth || '0') + fieldPx) * 100) / 100
  const avatars = [...el.querySelectorAll('[data-avatar-size]')].filter((a) => a.getClientRects().length)
  const avatarLeft = avatars.length ? Math.round((Math.min(...avatars.map((a) => a.getBoundingClientRect().left)) - box.left) * 100) / 100 : null
  return {
    found: true,
    open: el.getAttribute('aria-expanded') === 'true',
    focus,
    keyword: (searchInput || popInput)?.value ?? '',
    placeholder: searchInput ? searchInput.getAttribute('placeholder') ?? '' : null,
    inputLeft: searchInput ? Math.round((searchInput.getBoundingClientRect().left - box.left) * 100) / 100 : null,
    tags: [...el.querySelectorAll('[data-tag-text]')].map((t) => (t.textContent || '').trim()),
    // 有移除 × 的是哪幾個(L 族;Tag 與頭像的 × 都帶 data-collection-remove,名稱「移除 X」)
    removable: [...el.querySelectorAll('[data-collection-remove]')].map((b) => (b.getAttribute('aria-label') || '').replace(/^移除\s*/, '')),
    mirror: el.querySelector('input[aria-hidden="true"]')?.value ?? null,
    status: statusEl ? (statusEl.textContent || '').trim() : null,
    highlight: text(hl),
    highlightIsFirst: !!hl && hl === selectable[0],
    first: text(selectable[0]),
    firstIsUnrestricted: !!selectable[0] && selectable[0].hasAttribute('data-unrestricted'),
    aadIsHighlight: !!hl && !!aad && aad === hl.id,
    unrestrictedShown: !!leafOf('不限'),
    label: valueText ? leafOf(valueText) : null,
    labelShown: valueText ? !!leafOf(valueText) : null,
    nameShown: valueText ? !!leafOf(valueText) : null,
    line,
    height: Math.round(box.height * 100) / 100,
    width: Math.round(box.width * 100) / 100,
    avatars: avatars.length,
    // 欄位握著幾個人(頭像堆疊:看得見的頭像 + 「+N」的 N;10 個以上畫面寫「9+」、後面的讀屏字才是真數量,所以取最後一個數字;K1b 量刪掉一位)
    people: avatars.length + (() => { const o = [...el.querySelectorAll('[data-overflow-indicator]')].find((x) => x.getClientRects().length); const n = o ? parseInt((o.textContent || '').match(/(\d+)\s*$/)?.[1] ?? '', 10) : 0; return Number.isFinite(n) ? n : 0 })(),
    avatarLeft,
    mutedColor: searchInput ? getComputedStyle(searchInput, '::placeholder').color : null,
    // 一鍵清空 × 有沒有畫出來(X 族)、後綴類型身份 indicator 是哪一個(I 族;看得見的才算,浮層裡的不算 —— el 是觸發欄位)
    clearShown: !![...el.querySelectorAll('[data-field-clear] button')].find((b) => b.getClientRects().length),
    // suffixGap:看得見的那個後綴圖示右緣到欄位右緣的距離(I 族:換圖不換位置 —— 打開時的搜尋圖示跟關著時的箭頭在同一格)
    ...(() => {
      const vis = (q) => [...el.querySelectorAll(q)].find((n) => n.getClientRects().length && getComputedStyle(n).display !== 'none')
      const search = vis('svg.lucide-search'); const chev = vis('svg.lucide-chevron-down')
      const icon = search || chev
      return {
        suffixIcon: search && !chev ? 'search' : chev && !search ? 'chevron' : search && chev ? 'both' : 'none',
        suffixGap: icon ? Math.round((box.right - icon.getBoundingClientRect().right) * 100) / 100 : null,
        // 內容那一格右緣到箭頭左緣(L 族:清除鈕不出現時不留空位 —— 有它時這一段會多出一顆按鈕的寬)
        suffixRoom: (() => {
          const boxes = [...el.children].filter((c) => !c.contains(icon) && c.querySelector('[data-tag-text], input:not([aria-hidden="true"])') && c.getClientRects().length)
          return icon && boxes.length ? Math.round((icon.getBoundingClientRect().left - Math.max(...boxes.map((c) => c.getBoundingClientRect().right))) * 100) / 100 : null
        })(),
      }
    })(),
  }
}

// 對照組(--selftest 第二部分):把修法在頁面上拆掉。每一支都是 addInitScript 的函式,只碰它負責的那一件。
// K1:Backspace 到不了元件(window 捕獲階段擋傳遞;不擋預設 → 關鍵字照樣刪得掉,只有「刪值」這條路被拆)
function controlNoBackspace() {
  window.addEventListener('keydown', (e) => { if (e.key === 'Backspace') e.stopPropagation() }, true)
}
// K3:欄位本身收到的一般字元 / 輸入法第一鍵到不了元件(空白、Enter、方向鍵照常 —— 只拆「打字 → 搜尋框」這條路)
function controlNoTypeRoute() {
  window.addEventListener('keydown', (e) => {
    const t = e.target
    if (!(t instanceof Element) || t.getAttribute('role') !== 'combobox' || t.closest('[data-radix-popper-content-wrapper]')) return
    if ((e.key.length === 1 && e.key !== ' ') || e.keyCode === 229 || e.key === 'Process') e.stopPropagation()
  }, true)
}
// K3(N2):欄位內搜尋框的名字又變回通用的「搜尋選項」(修前 combobox.tsx 只寫 aria-label={searchAriaLabel})
function controlGenericSearchName() {
  const strip = () => {
    for (const el of document.querySelectorAll('[role="combobox"] input:not([aria-hidden="true"])')) {
      if (el.closest('[data-radix-popper-content-wrapper]')) continue
      if (el.hasAttribute('aria-labelledby')) el.removeAttribute('aria-labelledby')
      if (el.getAttribute('aria-label') !== '搜尋選項') el.setAttribute('aria-label', '搜尋選項')
    }
  }
  new MutationObserver(strip).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label', 'aria-labelledby'] })
}
// D:設計規格頁鍵盤段的 Backspace 那一列被拿掉(= 修前四頁的樣子)
function controlDropBackspaceDoc() {
  const strip = () => {
    const root = document.getElementById('storybook-root')
    if (!root) return
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.nodeValue.includes('Backspace')) n.nodeValue = n.nodeValue.replaceAll('Backspace', '')
  }
  new MutationObserver(strip).observe(document, { subtree: true, childList: true, characterData: true })
}
// K2:清空之後「反白放回第一列」那一下(代發給清單根的 Home)被擋
function controlNoClearHighlight() {
  window.addEventListener('keydown', (e) => {
    if (!e.isTrusted && e.key === 'Home' && e.target instanceof Element && e.target.hasAttribute('cmdk-root')) e.stopPropagation()
  }, true)
}
/**
 * 環境:「點外面」照範圍下緣的時機判 —— 按下當下判,不延到 click(2026-12-06,BL-233 合回點;F1 對照組與它的乾淨對照共用)。
 *
 * @radix-ui/react-dismissable-layer 1.2.2 的 document pointerdown 監聽器(函式名 handlePointerDown,dist/index.mjs:300)遇到主鍵、
 * 而且浮層要求延後(popover 1.3.2 傳 `deferPointerDownOutside: true`,dist/index.mjs:278)時,不當下派「按在外面」,改等 click 才派
 * (dismissable-layer 1.2.2 dist/index.mjs:276–293)。1.1.11 沒有延後,滑鼠按下當下就派(dist/index.mjs:141–158)。
 * 延到 click 時,剛按下的 × / Tag × 已隨清除卸載:Radix 自己那道「按在觸發點上不關」(popover NonModal onInteractOutside 的
 * `context.triggerRef.current?.contains(target)`)認不出它,修前那個「旗標被記成按在外面、但清單沒關」的狀態就造不出來 ——
 * 對照組拆掉 DS 那道判斷時清單直接被關,K2 那一族跟著紅,F1 分不出來(CI 47655181678 searchable field keys (a):F1 紅 0/4;
 * 本機探針:新鎖檔不加本環境、按下當下認「按在觸發欄位」的對照組 → 按 × 後清單關、焦點在 body)。
 * DS 的範圍 `@radix-ui/react-popover ^1.1.15`(1.1.15 精確釘 dismissable-layer 1.1.11)—— 範圍下緣的消費端仍是按下當下判,F1 要守的就是那個時機。
 *
 * 做法:包住 document 上冒泡階段、名字是 handlePointerDown 的 pointerdown 監聽器(建置裡只有 dismissable-layer 這一支;Radix 發行檔用
 * `__name` 保留函式名),主鍵、非觸控的按下交給它時,把這個事件的 button 暫時讀成 1(非主鍵)—— 它因此走「當下派」那一支(= 1.1 的時機),
 * 呼叫完立刻還原(事件身分不變,其他監聽器讀到的照實)。觸控在 1.1 也延到 click,不動。1.1 的建置裡函式名被壓縮,本環境不包任何東西(它本來就當下判)。
 * 同一個環境、不拆 DS 那道判斷的乾淨對照 = CONTROLS 裡 clean: true 的那一組(必須全綠)。
 */
function emulatePressTimeOutsideJudgement() {
  const add = EventTarget.prototype.addEventListener
  const remove = EventTarget.prototype.removeEventListener
  const wrapped = new WeakMap()
  const isCapture = (options) => options === true || (typeof options === 'object' && options !== null && options.capture === true)
  EventTarget.prototype.addEventListener = function addEventListener(type, listener, options) {
    if (this === document && type === 'pointerdown' && !isCapture(options) && typeof listener === 'function' && listener.name === 'handlePointerDown') {
      let w = wrapped.get(listener)
      if (!w) {
        w = function pressTimeOutside(e) {
          if (e.button !== 0 || e.pointerType === 'touch') return listener.call(this, e)
          Object.defineProperty(e, 'button', { value: 1, configurable: true })
          try { return listener.call(this, e) } finally { delete e.button }
        }
        wrapped.set(listener, w)
      }
      return add.call(this, type, w, options)
    }
    return add.call(this, type, listener, options)
  }
  EventTarget.prototype.removeEventListener = function removeEventListener(type, listener, options) {
    return remove.call(this, type, (typeof listener === 'function' && wrapped.get(listener)) || listener, options)
  }
}
// F1:按在觸發欄位上又被記成「按在外面」—— SelectMenu 那一次 preventDefault 失效、Radix 自己防關閉的那一次照常(= 修前的旗標狀態)。
// 「按在觸發欄位上」照按下那一刻認(2026-12-06;M37:派「按在外面」的那一刻,按到的 × 可能已卸載,closest 找不到觸發欄位);
// 跟 emulatePressTimeOutsideJudgement 一起掛(見 CONTROLS)。
function controlTriggerCountsAsOutside() {
  const orig = Event.prototype.preventDefault
  const skipped = new WeakSet()
  const pressedOnTrigger = new WeakSet()
  window.addEventListener('pointerdown', (e) => {
    const t = e.target
    if (t instanceof Element && t.closest('[role="combobox"]') && !t.closest('[data-radix-popper-content-wrapper]')) pressedOnTrigger.add(e)
  }, true)
  Event.prototype.preventDefault = function preventDefault() {
    if (this.type === 'dismissableLayer.pointerDownOutside' && !skipped.has(this)) {
      const original = this.detail && this.detail.originalEvent
      if (original && pressedOnTrigger.has(original)) { skipped.add(this); return undefined }
    }
    return orig.call(this)
  }
}
// K4:「不限」打開後仍是黑字、讀屏讀得到,打字時仍與關鍵字並排;PeoplePicker 1 位打開時名字仍在(= 修前長相)
export function controlValueStaysBesideKeyword() {
  const fix = () => {
    for (const el of document.querySelectorAll('[role="combobox"]')) {
      const input = el.querySelector('input:not([aria-hidden="true"])')
      const name = el.getAttribute('aria-label') || ''
      if (name === '商品類別(欄位內搜尋)' || name === '商品類別(窄欄位換行)') {
        // 只認看得見的字(讓位後留下寬的量尺是 visibility:hidden,不是「值還在」)
        const leaf = [...el.querySelectorAll('span')].find((s) => s.childElementCount === 0 && (s.textContent || '').trim() === '不限' && !s.closest('[role="status"]') && getComputedStyle(s).visibility !== 'hidden')
        if (leaf && leaf.closest('[aria-hidden="true"]')) { leaf.closest('[aria-hidden="true"]').removeAttribute('aria-hidden') }
        if (leaf && leaf.style.color !== 'var(--foreground)') leaf.style.color = 'var(--foreground)'
        if (!leaf && input && input.value && !el.querySelector('[data-control-k4]')) {
          const s = document.createElement('span'); s.textContent = '不限'; s.setAttribute('data-control-k4', ''); input.parentElement.parentElement.insertBefore(s, input.parentElement)
        }
      }
      if (el.getAttribute('aria-expanded') === 'true' && input && el.querySelectorAll('[data-avatar-size]').length === 1 && !el.querySelector('[data-control-k4]')
        && ![...el.querySelectorAll('span')].some((s) => s.childElementCount === 0 && (s.textContent || '').trim() === 'Alice Chen' && getComputedStyle(s).visibility !== 'hidden')) {
        const s = document.createElement('span'); s.textContent = 'Alice Chen'; s.setAttribute('data-control-k4', ''); input.parentElement.parentElement.insertBefore(s, input.parentElement)
      }
    }
  }
  new MutationObserver(fix).observe(document, { subtree: true, childList: true, attributes: true, characterData: true, attributeFilter: ['aria-expanded', 'aria-hidden', 'value'] })
  document.addEventListener('input', fix, true)
}
// K4(換行模式):值不讓位、欄位又會換列(= 修前:值與關鍵字並排,放不下就擠出第二列)。只有「不限」時欄位現在根本不換列,光把值放回去做不出修前
function controlNarrowFieldWraps() {
  const wrap = () => {
    for (const el of document.querySelectorAll('[role="combobox"][aria-label="商品類別(窄欄位換行)"][aria-expanded="true"]')) {
      const input = el.querySelector('input:not([aria-hidden="true"])')
      const area = input?.parentElement?.parentElement
      if (!input?.value || !area || area.style.flexWrap === 'wrap') continue
      const value = document.createElement('span'); value.textContent = '不限'; area.insertBefore(value, input.parentElement)
      area.style.flexWrap = 'wrap'; el.style.height = 'auto'
    }
  }
  new MutationObserver(wrap).observe(document, { subtree: true, childList: true, attributes: true })
  document.addEventListener('input', wrap, true)
}
// K4(長標籤關著):標籤旁邊又替插入點留一格(= 修前:可用寬少一截,比不可搜尋的早截斷)
function controlLongLabelGivesWay() {
  const css = '[role="combobox"][aria-label="商品類別(窄欄位長標籤,欄位內搜尋)"] [data-inline-search-mirror] + span { margin-right: 6px !important }'
  const add = () => { if (document.head && !document.getElementById('gate-long-label')) { const el = document.createElement('style'); el.id = 'gate-long-label'; el.textContent = css; document.head.appendChild(el) } }
  add(); document.addEventListener('DOMContentLoaded', add)
}
// L(人員):停用而已選的 Diana 又有移除 ×
function controlDisabledPersonRemovable() {
  const add = () => {
    for (const person of document.querySelectorAll('[role="combobox"][aria-label="程式碼審查者"] [role="img"][aria-label="Diana Huang"]')) {
      if (person.parentElement.querySelector('[data-collection-remove]')) continue
      const x = document.createElement('button'); x.type = 'button'; x.setAttribute('data-collection-remove', 'true'); x.setAttribute('aria-label', '移除 Diana Huang'); person.after(x)
    }
  }
  new MutationObserver(add).observe(document, { subtree: true, childList: true })
}
// K1(播報字過期):播報區的字被清掉之後又被放回去(= 修前:「已移除『X』」一直留在欄位裡)
function controlStaleAnnouncement() {
  const last = new WeakMap()
  const restore = () => {
    for (const st of document.querySelectorAll('[role="combobox"] [role="status"]')) {
      const t = (st.textContent || '').trim()
      if (t) { last.set(st, t); continue }
      const prev = last.get(st)
      if (prev && !st.querySelector('[data-control-stale]')) {
        const s = document.createElement('span'); s.setAttribute('data-control-stale', ''); s.textContent = prev; st.appendChild(s)
      }
    }
  }
  new MutationObserver(restore).observe(document, { subtree: true, childList: true, characterData: true })
}
// K4(讓位後留下寬的量尺):搜尋框那一格裡、量尺以外的看不見的字被拿掉(= 本輪修前:依內容寬的欄位一打開 / 一打字就縮)
function controlNoYieldReserve() {
  const strip = () => {
    for (const input of document.querySelectorAll('[role="combobox"] input:not([aria-hidden="true"])')) {
      const cell = input.parentElement
      if (!cell) continue
      for (const s of cell.children) {
        if (s !== input && s.tagName === 'SPAN' && !s.hasAttribute('data-inline-search-mirror') && getComputedStyle(s).visibility === 'hidden' && s.style.display !== 'none') s.style.display = 'none'
      }
    }
  }
  new MutationObserver(strip).observe(document, { subtree: true, childList: true, characterData: true })
}
// K4(多人 1 位那一格的寬):那一格又跟搜尋框平分這一列剩下的空間(flex: 1 1 0% = 修前 PEOPLE_PICKER_LENGTH1_WRAPPER_CLASS 的 flex-1)
function controlNameSplitsWithSearch() {
  const split = () => {
    for (const input of document.querySelectorAll('[role="combobox"] input:not([aria-hidden="true"])')) {
      const cell = input.parentElement
      const area = cell?.parentElement
      if (!area) continue
      const avatars = area.querySelectorAll('[data-avatar-size]')
      if (avatars.length !== 1) continue
      // Tag 區的版面子項:直接子項,或包在 display:contents 外殼裡的子項(OverflowTagList 的清單外殼不佔版面)
      const items = [...area.children].flatMap((c) => (getComputedStyle(c).display === 'contents' ? [...c.children] : [c]))
      for (const w of items) if (w !== cell && w.querySelector('[data-avatar-size]') && w.style.flex !== '1 1 0%') w.style.flex = '1 1 0%'
    }
  }
  new MutationObserver(split).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-expanded'] })
}
// F3P:空值時欄位內搜尋框的量尺又只剩一個插入點寬(= 修前:依內容寬的欄位量不到提示字,提示字被切)
function controlMirrorCaretOnly() {
  const fix = () => {
    for (const m of document.querySelectorAll('[role="combobox"] [data-inline-search-mirror]')) {
      const input = m.parentElement?.querySelector('input:not([aria-hidden="true"])')
      if (input && !input.value && m.textContent !== ' ') m.textContent = ' '
    }
  }
  new MutationObserver(fix).observe(document, { subtree: true, childList: true, characterData: true })
}
// F3E:閒著的欄位內搜尋框又照量尺寬參與換列(= 修前 flex: 1 1 auto、沒有抵掉間距、Tag 換列判斷用 160px 上限)
function controlIdleSearchJoinsWrap() {
  const fix = () => {
    for (const input of document.querySelectorAll('[role="combobox"] input:not([aria-hidden="true"])')) {
      const cell = input.parentElement
      const area = cell?.parentElement
      if (!cell || !area || getComputedStyle(area).flexWrap !== 'wrap') continue
      if (cell.style.flex !== '1 1 auto') cell.style.flex = '1 1 auto'
      if (cell.style.marginLeft !== '0px') cell.style.marginLeft = '0px'
      if (area.style.getPropertyValue('--tag-max-inline-size')) area.style.removeProperty('--tag-max-inline-size')
    }
  }
  new MutationObserver(fix).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] })
}
// F3K:收起來的不再替自己佔寬(拿掉 Field/field.css 的墊片):外層貼齊內容時,外層只剩露出來的那幾個寬,收一顆、窄一點、再收一顆
//(= 修前編輯態的棘輪,那時是欄位自己依內容寬、量自己那一格)。只弄壞量的那兩欄
function controlStackGivesNoWidth() {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync('[role="combobox"][aria-label^="協作者(依內容寬"][data-field-hidden]::after { content: none !important }')
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
}
// F3V:換行欄位空值時又套換行幾何(上對齊 + Tag 上下內距)(= 修前:提示字頂在上內距,比單行偏上 1.5px)
function controlWrapGeometryWhenEmpty() {
  const fix = () => {
    for (const el of document.querySelectorAll('[role="combobox"]')) {
      if (el.getAttribute('aria-label') !== '商品類別(換行,空值)') continue
      if (el.style.alignItems !== 'flex-start') { el.style.alignItems = 'flex-start'; el.style.paddingTop = '3px'; el.style.paddingBottom = '3px'; el.style.height = 'auto' }
    }
  }
  new MutationObserver(fix).observe(document, { subtree: true, childList: true })
}
// X:修前的一鍵清空 ×(2026-12-09 前):只在有值時出現(框裡只有打的字 → 不畫)、單選清完不收(收了就再點開回來 —— 頁面上造得出的同一個結果)
function controlClearNeedsValue() {
  const sync = () => {
    for (const field of document.querySelectorAll('[role="combobox"]')) {
      const btn = field.querySelector('[data-field-clear]')
      if (!btn) continue
      const typed = field.querySelector('input:not([aria-hidden="true"])')?.value ?? ''
      const hasValue = !!field.querySelector('[data-tag-text]') || !!(field.querySelector('input[aria-hidden="true"]')?.value)
      const want = typed !== '' && !hasValue ? 'none' : ''
      if (btn.style.display !== want) btn.style.display = want
    }
  }
  new MutationObserver(sync).observe(document, { subtree: true, childList: true, characterData: true })
  document.addEventListener('input', () => setTimeout(sync, 0), true)
}
function controlClearKeepsOpen() {
  document.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-field-clear] button') : null
    const field = btn?.closest('[role="combobox"]')
    if (!field || field.getAttribute('aria-expanded') !== 'true') return
    setTimeout(() => { if (field.isConnected && field.getAttribute('aria-expanded') === 'false') field.click() }, 0)
  }, true)
}
// C:修前的開著點欄位 = 切換(能打字的也收):點在觸發欄位上(× / Tag × 以外)而清單開著 → 收起(送 Esc,頁面上造得出的同一個結果)
function controlOpenClickToggles() {
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null
    const field = t?.closest('[role="combobox"]')
    if (!field || field.closest('[data-radix-popper-content-wrapper]') || t.closest('[data-field-clear], [data-collection-remove]')) return
    if (field.getAttribute('aria-expanded') !== 'true') return
    setTimeout(() => {
      if (field.getAttribute('aria-expanded') === 'true') (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    }, 0)
  }, true)
}
// I:修前的後綴 —— 打開時仍是箭頭:觸發欄位裡的搜尋圖示不畫
function controlNoSearchIcon() {
  const css = '[role="combobox"] svg.lucide-search { display: none !important }'
  const add = () => { if (document.head && !document.getElementById('gate-no-search-icon')) { const el = document.createElement('style'); el.id = 'gate-no-search-icon'; el.textContent = css; document.head.appendChild(el) } }
  add(); document.addEventListener('DOMContentLoaded', add)
}
// L:同一則範例、同一個值,只把 Food 變回一般選項(網址參數 locked,FieldKeysContract)—— × 回來、Backspace 先刪它、全部清除連它一起清:量得到「拿得掉」,上面的「沒有 ×」才不是量不到
function controlUnlocked() {
  const u = new URL(location.href)
  if (!(u.searchParams.get('id') || '').endsWith('--field-keys-contract')) return
  u.searchParams.set('args', 'locked:!false')
  history.replaceState(null, '', u)
}
export const CONTROLS = [
  { family: 'L', title: 'Food 變回一般選項(× 回來、Backspace 先刪它、全部清除連它一起清)', init: controlUnlocked, rows: ['L-tags', 'L-overflow', 'L-backspace', 'L-clear', 'L-clear-gone'] },
  { family: 'L', title: '停用而已選的那一位又有移除 ×', init: controlDisabledPersonRemovable, rows: ['L-people'] },
  { family: 'K1', title: 'Backspace 到不了元件(修前:關鍵字空白按 Backspace 沒有反應)', init: controlNoBackspace },
  { family: 'K1', title: '播報字清掉後又被放回去(修前:「已移除『X』」選了別的、離開欄位後仍掛著)', init: controlStaleAnnouncement, rows: ['K1-status-after-change', 'K1-status-after-blur'] },
  { family: 'K2', title: '清空之後的反白搬移被擋(修前:反白停在剛被清掉的那一列)', init: controlNoClearHighlight },
  { family: 'K3', title: '欄位本身的字到不了元件(修前:焦點在欄位本身打字沒有反應)', init: controlNoTypeRoute },
  { family: 'K3', title: '欄位內搜尋框的名字又變回「搜尋選項」(修前:打字之後讀屏聽不出是哪個欄位)', init: controlGenericSearchName, rows: ['K3-inline-name', 'K3-people-name'] },
  { family: 'D', title: '設計規格頁鍵盤段的 Backspace 那一列被拿掉(修前:四頁都沒寫 K1)', init: controlDropBackspaceDoc, rows: ['D-K1-doc'] },
  { family: 'F1', title: '按在觸發欄位上被記成「按在外面」(修前:按過 × / Tag × / 搜尋框再 Esc,焦點掉到頁面上;在「按下當下判點外」的環境裡)', init: [emulatePressTimeOutsideJudgement, controlTriggerCountsAsOutside] },
  { family: 'F1', clean: true, title: '乾淨對照:「按下當下判點外」的環境、DS 那道判斷不拆 → 必須全綠(證明上一組紅是因為拆了它,不是環境本身)', init: [emulatePressTimeOutsideJudgement] },
  { family: 'X', title: '修前的一鍵清空 ×:只在有值時出現、單選清完不收(2026-12-09 前)', init: [controlClearNeedsValue, controlClearKeepsOpen] },
  { family: 'C', title: '修前的開著點欄位:能打字的也切換收起(2026-12-09 前;Combobox 欄位內搜尋框例外是另一條,這裡一併拆)', init: controlOpenClickToggles },
  { family: 'I', title: '修前的後綴:打開時仍是箭頭(2026-12-09 前)', init: controlNoSearchIcon },
  { family: 'K4', title: '值的文字打開後不讓位(修前:「不限 fo」/「Alice Chen bo」)', init: controlValueStaysBesideKeyword, reds: ['K4-open', 'K4-typed', 'K4-cleared', 'K4-people-open', 'K4-people-typed', 'K4-people-hug'] },
  { family: 'K4', title: '讓位後留下寬的量尺被拿掉(修前:依內容寬的欄位一打開 / 一打字就縮)', init: controlNoYieldReserve, rows: ['K4-hug-unrestricted', 'K4-people-hug'] },
  { family: 'K4', title: '多人 1 位那一格又跟搜尋框平分空間(修前:窄欄位名字被切成「Alice C…」)', init: controlNameSplitsWithSearch, rows: ['K4-people-narrow', 'K4-people-hug', 'K4-people-open'], reds: ['K4-people-narrow', 'K4-people-open'] },
  { family: 'K4', title: '值不讓位、窄欄位又換列(修前:打一長串字擠出第二列)', init: controlNarrowFieldWraps, rows: ['K4-wrap'] },
  { family: 'K4', title: '長標籤旁邊又替插入點留一格(修前:比不可搜尋的早截斷)', init: controlLongLabelGivesWay, rows: ['K4-long-closed'] },
  // K7:Select 搜尋框那一格裡的兩把量尺(關著時值的樣子、打的字)被拿掉 —— 與 K4 那一組同一支(拿掉搜尋框那一格裡看不見的字),只重跑 K7 那一段
  { family: 'K7', title: '單選搜尋框那一格的量尺被拿掉(修前:依內容寬的欄位一打開就撐成搜尋框的固有寬)', init: controlNoYieldReserve, rows: ['K7-people-hug', 'K7-select-hug'] },
  { family: 'F3P', title: '空值時量尺只剩一個插入點寬(修前:依內容寬的欄位提示字被切)', init: controlMirrorCaretOnly },
  { family: 'F3E', title: '閒著的搜尋框照量尺寬參與換列(修前:每個 Tag 撐滿一列時多一列空白)', init: controlIdleSearchJoinsWrap },
  { family: 'F3K', title: '收起來的不再替自己佔寬(修前:2 人只剩 +2、6 人只畫 4 顆)', init: controlStackGivesNoWidth },
  { family: 'F3V', title: '換行欄位空值時套換行幾何(修前:提示字偏上 1.5px)', init: controlWrapGeometryWhenEmpty },
]

// ═══════════════════════════════════════════════════════════════════════════
// 瀏覽器端操作與各列量測
// ═══════════════════════════════════════════════════════════════════════════
class ProbeError extends Error {}

function makeSession(page, server) {
  const read = async (spec, valueText = null) => {
    const r = await page.evaluate(pageRead, { spec, valueText })
    if (!r.found) throw new ProbeError(`找不到欄位 ${JSON.stringify(spec)}`)
    return r
  }
  const settle = async (what) => {
    const r = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
    if (!r.ok) throw new StoryRenderInstrumentError({ storyId: what, kind: 'dom-not-settled', reason: `互動之後 ${r.framesWaited} 格內版面沒有靜止(變動 ${r.lateChanges} 次)`, failedRequests: [] })
    const f = await waitForFocusStable(page, { frames: SETTLE_FRAMES })
    if (!f.ok) throw new ProbeError(`${what}:焦點一直在跳(${f.changes} 次,最後 ${f.active})`)
  }
  const open = async (storyId, waitFor = '[role="combobox"]') => {
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(storyId)}&viewMode=story`, { waitFor, settleFrames: SETTLE_FRAMES, notFound: server.notFound })
  }
  const handleOf = async (spec) => {
    const h = await page.evaluateHandle((s) => {
      const fields = [...document.querySelectorAll('[role="combobox"]')].filter((el) => !el.closest('[data-radix-popper-content-wrapper]'))
      const nameOf = (el) => el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
        .map((id) => (document.getElementById(id)?.textContent || '').trim()).join(' ').trim()
      return s.index != null ? fields[s.index] : fields.find((f) => (s.label ? f.getAttribute('aria-label') === s.label : nameOf(f) === s.labelledBy)) || null
    }, spec)
    const el = h.asElement()
    if (!el) throw new ProbeError(`找不到欄位 ${JSON.stringify(spec)}`)
    return el
  }
  /** 點觸發欄位自己的表面(不是 Tag / 頭像 / ×);prefer:'end' = 箭頭那一側 */
  const clickField = async (spec, what, prefer = 'center') => {
    const h = await handleOf(spec)
    const at = await ownSurfacePosition(h, { prefer })
    if (!at.ok) throw new ProbeError(`${what}:欄位上找不到可以點的表面(${at.why})`)
    await h.click({ position: at.position, timeout: 5_000 })
    await settle(what)
  }
  /** 滑到欄位(或欄位裡的 selector)上 */
  const hover = async (spec, what, selector = null) => {
    const h = await handleOf(spec)
    const target = selector ? await h.$(selector) : h
    if (!target) throw new ProbeError(`${what}:欄位裡找不到 ${selector}`)
    await target.hover({ timeout: 5_000 })
    await settle(what)
  }
  /** 滑到「+N」上,等浮出清單出現(清單有開啟延遲、在 portal 裡),讀裡面的 Tag 與其中有 × 的 */
  const readCard = async (spec, what) => {
    await hover(spec, what, '[data-overflow-indicator]')
    const card = page.locator('[data-radix-popper-content-wrapper]', { has: page.locator('[data-tag-text]') })
    try { await card.waitFor({ timeout: 5_000 }) } catch { throw new ProbeError(`${what}:浮出清單沒有出現`) }
    await settle(what)
    return card.evaluate((el) => ({
      tags: [...el.querySelectorAll('[data-tag-text]')].map((t) => (t.textContent || '').trim()),
      removable: [...el.querySelectorAll('[data-collection-remove]')].map((x) => (x.getAttribute('aria-label') || '').replace(/^移除\s*/, '')) }))
  }
  const clickIn = async (spec, selector, what) => {
    const h = await handleOf(spec)
    const target = await h.$(selector)
    if (!target) throw new ProbeError(`${what}:欄位裡找不到 ${selector}`)
    await target.click({ timeout: 5_000 })
    await settle(what)
  }
  const clickOption = async (textPattern, what) => {
    await page.locator('[data-radix-popper-content-wrapper] [cmdk-item]', { hasText: textPattern }).first().click({ timeout: 5_000 })
    await settle(what)
  }
  const focusField = async (spec, what) => {
    const h = await handleOf(spec)
    await h.evaluate((el) => el.focus())
    await settle(what)
  }
  const press = async (key, what) => { await page.keyboard.press(key); await settle(what) }
  const type = async (text, what) => { await page.keyboard.type(text); await settle(what) }
  /** 合成一顆 keydown 送給目前焦點(連發 / 組字的形狀 —— 真鍵盤無法在無頭瀏覽器造出) */
  const synth = async (init, what) => {
    await page.evaluate((i) => {
      const ev = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: i.key, code: i.key, repeat: !!i.repeat, isComposing: !!i.isComposing })
      if (i.keyCode) Object.defineProperty(ev, 'keyCode', { get: () => i.keyCode })
      ;(document.activeElement || document.body).dispatchEvent(ev)
    }, init)
    await settle(what)
  }
  /** 真的組字:輸入法第一鍵(keyCode 229 / Process)→ 組字中「ㄨ」→ 確認「我」(CDP;無頭瀏覽器沒有輸入法,這是能造出的最接近形狀) */
  let cdp = null
  const imeCompose = async (what) => {
    cdp ??= await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Process', code: 'KeyJ', windowsVirtualKeyCode: 229, nativeVirtualKeyCode: 229 })
    await cdp.send('Input.imeSetComposition', { text: 'ㄨ', selectionStart: 1, selectionEnd: 1 })
    await cdp.send('Input.insertText', { text: '我' })
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Process', code: 'KeyJ', windowsVirtualKeyCode: 229, nativeVirtualKeyCode: 229 })
    await settle(what)
  }
  /** 瀏覽器算好的讀屏名稱(CDP Accessibility,與讀屏拿到的同一份):目前焦點、與這個欄位的觸發欄位 */
  const axNames = async (spec) => {
    cdp ??= await page.context().newCDPSession(page)
    await cdp.send('Accessibility.enable')
    const nameOf = async (expression) => {
      const { result } = await cdp.send('Runtime.evaluate', { expression })
      if (!result.objectId) return null
      const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })
      return nodes[0]?.name?.value ?? null
    }
    const field = `(${pageFieldOf.toString()})(${JSON.stringify(spec)})`
    return { focusName: await nameOf('document.activeElement'), fieldName: await nameOf(field) }
  }
  const clickBlank = async (what) => {
    await page.mouse.click(1200, 1050)
    await settle(what)
  }
  /** 讀者在 story 畫面上看得到的字(D 族:設計規格頁寫了什麼) */
  const pageText = () => page.evaluate(() => document.getElementById('storybook-root')?.innerText ?? '')
  return { read, open, hover, readCard, clickField, clickIn, clickOption, focusField, press, type, synth, imeCompose, clickBlank, axNames, pageText }
}

// 每一段:開一則 story、做一串動作、回 { rowId: 量測 }。一段失敗(儀器)只讓那一段的列判成儀器失效,不吞掉其他段。
const SEGMENTS = [
  // K1 / K2 / K3 / F1 —— Combobox 欄位內搜尋(FieldKeysContract 第一格:Electronics + Food,可清空)
  { id: 'inline', story: STORIES.keys, rows: ['K1-inline-repeat', 'K1-inline-ime', 'K1-inline-last', 'K1-inline-keyword', 'K1-inline-body'],
    run: async (s) => {
      const f = FIELDS.inline
      const out = {}
      await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      let before = await s.read(f)
      await s.synth({ key: 'Backspace', repeat: true }, '連發 Backspace')
      out['K1-inline-repeat'] = { before, after: await s.read(f) }
      before = await s.read(f)
      await s.synth({ key: 'Backspace', isComposing: true }, '組字中 Backspace(isComposing)')
      await s.synth({ key: 'Backspace', keyCode: 229 }, '組字中 Backspace(keyCode 229)')
      out['K1-inline-ime'] = { before, after: await s.read(f) }
      before = await s.read(f)
      await s.press('Backspace', '關鍵字空白按 Backspace')
      out['K1-inline-last'] = { before, after: await s.read(f) }
      await s.type('f', '打 f')
      before = await s.read(f)
      await s.press('Backspace', '有關鍵字按 Backspace')
      out['K1-inline-keyword'] = { before, after: await s.read(f) }
      await s.press('Escape', 'Esc 收起')
      before = await s.read(f)
      if (before.open) throw new ProbeError('Esc 之後清單沒有收起')
      if (before.focus !== 'field') { await s.focusField(f, '把焦點放回欄位本身'); before = await s.read(f) }
      await s.press('Backspace', '欄位本身按 Backspace')
      out['K1-inline-body'] = { before, after: await s.read(f) }
      return out
    } },
  // 播報字離開欄位就清掉(K1;select-menu-removal-status.tsx (b))
  { id: 'inline-status', story: STORIES.keys, rows: ['K1-status-after-blur'],
    run: async (s) => {
      const f = FIELDS.inline
      await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      await s.press('Backspace', '關鍵字空白按 Backspace')
      const removed = await s.read(f)
      await s.clickBlank('點頁面空白處(焦點離開欄位)')
      return { 'K1-status-after-blur': { removed, after: await s.read(f) } }
    } },
  { id: 'inline-clear', story: STORIES.keys, rows: ['K2-inline', 'X-inline-typed', 'C-inline-text', 'I-inline'],
    run: async (s) => {
      const f = FIELDS.inline
      const out = {}
      await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      const opened = (await s.read(f)).suffixIcon
      await s.press('ArrowDown', '反白往下'); await s.press('ArrowDown', '反白往下')
      const before = await s.read(f)
      await s.clickIn(f, 'button[aria-label="清除全部"]', '按一鍵清空 ×')
      out['K2-inline'] = { before, after: await s.read(f) }
      // X:清空之後(沒有值)只打字,× 就要出現;按它清字、清單不收(× 沒出現 = 修前形狀,不按、照實量)
      await s.type('fo', '沒有值時打 fo')
      const typed = await s.read(f)
      if (typed.clearShown) await s.clickIn(f, 'button[aria-label="清除全部"]', '按一鍵清空 ×(只有打的字)')
      out['X-inline-typed'] = { typed, after: await s.read(f) }
      // C:框裡有字時點欄位(箭頭那一側)不收
      if (!(await s.read(f)).open) await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      if ((await s.read(f)).keyword === '') await s.type('fo', '打 fo')
      await s.clickField(f, '框裡有字時點欄位(箭頭那一側)', 'end')
      out['C-inline-text'] = { after: await s.read(f) }
      if ((await s.read(f)).open) await s.press('Escape', 'Esc 收起')
      out['I-inline'] = { opened, reclosed: (await s.read(f)).suffixIcon }
      return out
    } },
  { id: 'inline-type', story: STORIES.keys, rows: ['K3-inline', 'F1-inline-tagx-esc', 'F1-inline-click-close'],
    run: async (s) => {
      const f = FIELDS.inline
      const out = {}
      await s.focusField(f, '焦點放在欄位本身')
      await s.type('fo', '欄位本身打 fo')
      out['K3-inline'] = { after: await s.read(f) }
      await s.press('Escape', 'Esc 收起')
      // 直接 Esc 的落點(對照)
      await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      await s.press('Escape', '直接 Esc')
      const plain = await s.read(f)
      await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      await s.clickIn(f, 'button[aria-label="移除 Food"]', '按 Food 的 ×')
      await s.press('Escape', '按 × 之後 Esc')
      out['F1-inline-tagx-esc'] = { plain, after: await s.read(f) }
      await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      await s.clickField(f, '點欄位(箭頭那一側)收起', 'end')
      out['F1-inline-click-close'] = { after: await s.read(f) }
      return out
    } },
  { id: 'inline-ime', story: STORIES.keys, rows: ['K3-ime-inline'],
    run: async (s) => {
      const f = FIELDS.inline
      await s.focusField(f, '焦點放在欄位本身')
      await s.imeCompose('輸入法第一鍵 + 組字')
      return { 'K3-ime-inline': { after: await s.read(f) } }
    } },
  // 浮層內搜尋(FieldKeysContract 第二格)
  { id: 'popover', story: STORIES.keys, rows: ['K2-popover', 'K3-popover', 'F1-popover-tagx-esc', 'I-popover'],
    run: async (s) => {
      const f = FIELDS.popover
      const out = {}
      await s.clickField(f, '點開浮層內搜尋')
      out['I-popover'] = { opened: (await s.read(f)).suffixIcon }
      await s.press('ArrowDown', '反白往下'); await s.press('ArrowDown', '反白往下')
      let before = await s.read(f)
      await s.clickIn(f, 'button[aria-label="清除全部"]', '按一鍵清空 ×')
      out['K2-popover'] = { before, after: await s.read(f) }
      await s.press('Escape', 'Esc 收起')
      await s.focusField(f, '焦點放在欄位本身')
      await s.type('fo', '欄位本身打 fo')
      out['K3-popover'] = { after: await s.read(f) }
      await s.press('Escape', 'Esc 收起')
      // 重新選兩項,再量「按 Tag × 再 Esc」
      await s.clickField(f, '點開浮層內搜尋')
      await s.clickOption('Electronics', '選 Electronics')
      await s.clickOption('Food', '選 Food')
      before = await s.read(f)
      await s.clickIn(f, 'button[aria-label="移除 Food"]', '按 Food 的 ×')
      const afterClick = await s.read(f)
      await s.press('Escape', '按 × 之後 Esc')
      out['F1-popover-tagx-esc'] = { before, afterClick, after: await s.read(f) }
      return out
    } },
  { id: 'popover-ime', story: STORIES.keys, rows: ['K3-ime-popover'],
    run: async (s) => {
      const f = FIELDS.popover
      await s.focusField(f, '焦點放在欄位本身')
      await s.imeCompose('輸入法第一鍵 + 組字')
      return { 'K3-ime-popover': { after: await s.read(f) } }
    } },
  // Select 單選 searchable + clearable(「搜尋」範例,開場空值 → 先選「日本」)
  { id: 'select', story: STORIES.select, rows: ['I-select', 'X-select-empty', 'X-select-typed', 'X-select-close', 'K1-select-clearable', 'K2-select-backspace', 'K1-status-after-change', 'K3-select', 'K1-select-body', 'K3-space', 'C-select-arrow', 'C-select-input', 'F1-select-input-esc', 'F1-outside'],
    run: async (s) => {
      const f = FIELDS.select
      const out = {}
      const pickJapan = async () => { await s.clickField(f, '點開 Select'); await s.clickOption('日本', '選日本') }
      // I:後綴 indicator —— 關著 / 只聚焦沒打開 / 打開 / Esc 收起(開場空值)
      const r0 = await s.read(f)
      const icon = { closed: r0.suffixIcon, gapClosed: r0.suffixGap }
      await s.focusField(f, '焦點放在欄位本身(不打開)')
      icon.focused = (await s.read(f)).suffixIcon
      await s.clickField(f, '點開 Select(空值)')
      const r1 = await s.read(f)
      icon.opened = r1.suffixIcon; icon.gapOpened = r1.suffixGap
      out['X-select-empty'] = { after: await s.read(f) }
      await s.press('Escape', 'Esc 收起')
      icon.reclosed = (await s.read(f)).suffixIcon
      out['I-select'] = icon
      // X:沒有值、只打了字 → × 出現;按它清字並收起
      await s.clickField(f, '點開 Select(空值)')
      await s.type('ja', '打 ja')
      const typed = await s.read(f)
      if (typed.clearShown) await s.clickIn(f, 'button[aria-label="清除選取"]', '按清除 ×(只有打的字)')
      out['X-select-typed'] = { typed, after: await s.read(f) }
      if ((await s.read(f)).open) await s.press('Escape', 'Esc 收起')
      // X:有值時清單開著按 × → 清值、收起、焦點回觸發欄位
      await pickJapan()
      await s.clickField(f, '再點開(有值)')
      let before = await s.read(f)
      await s.clickIn(f, 'button[aria-label="清除選取"]', '按清除 ×')
      out['X-select-close'] = { before, after: await s.read(f) }
      if ((await s.read(f)).open) await s.press('Escape', 'Esc 收起')
      await pickJapan()
      await s.clickField(f, '再點開(有值)')
      before = await s.read(f)
      await s.press('Backspace', '關鍵字空白按 Backspace')
      out['K1-select-clearable'] = { before, after: await s.read(f) }
      out['K2-select-backspace'] = out['K1-select-clearable']
      // 播報字在值又變了之後清掉(K1;select-menu-removal-status.tsx (a)):清掉「日本」之後選「美國」
      await s.clickOption('美國', '清掉之後選美國')
      out['K1-status-after-change'] = { removed: out['K1-select-clearable'].after, after: await s.read(f) }
      if ((await s.read(f)).open) await s.press('Escape', 'Esc 收起')
      // 選完收起 → 焦點在欄位本身
      await pickJapan()
      if ((await s.read(f)).focus !== 'field') await s.focusField(f, '把焦點放回欄位本身')
      await s.type('ab', '欄位本身打 ab')
      out['K3-select'] = { after: await s.read(f) }
      await s.press('Escape', 'Esc 收起')
      if ((await s.read(f)).focus !== 'field') await s.focusField(f, '把焦點放回欄位本身')
      before = await s.read(f)
      await s.press('Backspace', '欄位本身按 Backspace')
      out['K1-select-body'] = { before, after: await s.read(f) }
      await s.focusField(f, '焦點放在欄位本身')
      await s.press(' ', '欄位本身按空白鍵')
      out['K3-space'] = { after: await s.read(f) }
      await s.press('Escape', 'Esc 收起')
      await pickJapan()
      // C:能打字的單選開著時點欄位(箭頭那一側 / 搜尋框)不收
      await s.clickField(f, '再點開(有值)')
      await s.clickField(f, '開著點欄位(箭頭那一側)', 'end')
      out['C-select-arrow'] = { after: await s.read(f) }
      if (!(await s.read(f)).open) await s.clickField(f, '再點開')
      await s.clickIn(f, 'input:not([aria-hidden="true"])', '再點一下搜尋框')
      out['C-select-input'] = { after: await s.read(f) }
      // F1:點過觸發欄位上的東西(搜尋框)之後 Esc 收起 → 焦點回觸發欄位
      if ((await s.read(f)).open) await s.press('Escape', '點過搜尋框之後 Esc')
      out['F1-select-input-esc'] = { after: await s.read(f) }
      await s.clickField(f, '再點開')
      await s.clickBlank('點頁面空白處')
      out['F1-outside'] = { after: await s.read(f) }
      return out
    } },
  { id: 'inline-name', story: STORIES.keys, rows: ['K3-inline-name'],
    run: async (s) => {
      const f = FIELDS.inline
      await s.focusField(f, '焦點放在欄位本身')
      await s.type('f', '欄位本身打 f')
      return { 'K3-inline-name': { after: await s.read(f), ...(await s.axNames(f)) } }
    } },
  { id: 'people-name', story: STORIES.ppMulti, rows: ['K3-people-name'],
    run: async (s) => {
      const f = FIELDS.ppOptional
      await s.focusField(f, '焦點放在欄位本身')
      await s.type('a', '欄位本身打 a')
      return { 'K3-people-name': { after: await s.read(f), ...(await s.axNames(f)) } }
    } },
  { id: 'docs', story: STORIES.docCombobox, waitFor: DOC_CONTENT, rows: ['D-K1-doc'],
    run: async (s) => {
      const pages = []
      for (const key of DOC_STORIES) {
        if (key !== 'docCombobox') await s.open(STORIES[key], DOC_CONTENT)
        const text = await s.pageText()
        // 四頁都教 Tab 移動與 Enter 操作，清單版不再重複頁名「無障礙與鍵盤」。
        if (!/\bTab\b/.test(text) || !/\bEnter\b/.test(text)) throw new ProbeError(`${key}:頁面上找不到鍵盤段(不是設計規格的無障礙頁?)`)
        pages.push({ story: key, backspace: text.includes('Backspace') })
      }
      return { 'D-K1-doc': { pages } }
    } },
  { id: 'select-plain', story: STORIES.selectClearable, rows: ['K1-select-plain'],
    run: async (s) => {
      const f = FIELDS.selectClearable
      await s.focusField(f, '焦點放在欄位本身(清單關著)')
      const before = await s.read(f)
      await s.press('Backspace', '欄位本身按 Backspace')
      return { 'K1-select-plain': { before, after: await s.read(f) } }
    } },
  { id: 'select-ime', story: STORIES.select, rows: ['K3-ime-select'],
    run: async (s) => {
      const f = FIELDS.select
      await s.focusField(f, '焦點放在欄位本身')
      await s.imeCompose('輸入法第一鍵 + 組字')
      return { 'K3-ime-select': { after: await s.read(f) } }
    } },
  // Select 單選沒開 clearable(PeoplePicker 單人 = Select 包裝,開場 Alice Chen)
  { id: 'select-required', story: STORIES.ppSingle, rows: ['K1-select-required'],
    run: async (s) => {
      const f = FIELDS.ppSingle
      await s.clickField(f, '點開', 'end')
      await s.press('Backspace', '開著按 Backspace')
      const openState = await s.read(f)
      await s.press('Escape', 'Esc 收起')
      if ((await s.read(f)).focus !== 'field') await s.focusField(f, '把焦點放回欄位本身')
      await s.press('Backspace', '關著按 Backspace')
      return { 'K1-select-required': { open: openState, closed: await s.read(f) } }
    } },
  // K4「不限」× 欄位內搜尋 + Backspace 刪「不限」+ × 後反白
  { id: 'unrestricted', story: STORIES.unr, rows: ['K4-closed', 'K4-open', 'K4-typed', 'K4-cleared', 'K2-unrestricted', 'K1-unrestricted'],
    run: async (s) => {
      const f = FIELDS.unr
      const out = {}
      const closed = await s.read(f, UNRESTRICTED_LABEL)
      const plain = await s.read(FIELDS.unrPlain, UNRESTRICTED_LABEL)
      out['K4-closed'] = { line: closed.line, inline: closed.label, plain: plain.label }
      const empty = await s.read(FIELDS.unrEmpty)
      await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      let o = await s.read(f, UNRESTRICTED_LABEL)
      out['K4-open'] = { line: o.line, mutedColor: empty.mutedColor, inputLeft: o.inputLeft, label: o.label }
      await s.type('fo', '打 fo')
      o = await s.read(f, UNRESTRICTED_LABEL)
      out['K4-typed'] = { line: o.line, labelShown: o.labelShown, keyword: o.keyword, inputLeft: o.inputLeft }
      await s.press('Backspace', '刪字'); await s.press('Backspace', '刪字')
      o = await s.read(f, UNRESTRICTED_LABEL)
      out['K4-cleared'] = { mutedColor: empty.mutedColor, label: o.label }
      await s.press('ArrowDown', '反白往下'); await s.press('ArrowDown', '反白往下')
      const before = await s.read(f)
      await s.clickIn(f, 'button[aria-label="清除全部"]', '按一鍵清空 ×')
      out['K2-unrestricted'] = { before, after: await s.read(f) }
      return out
    } },
  { id: 'unrestricted-backspace', story: STORIES.unr, rows: ['K1-unrestricted', 'K4-wrap'],
    run: async (s) => {
      const out = {}
      await s.clickIn(FIELDS.unr, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      await s.press('Backspace', '關鍵字空白按 Backspace')
      out['K1-unrestricted'] = { after: await s.read(FIELDS.unr) }
      await s.press('Escape', 'Esc 收起')
      const closed = await s.read(FIELDS.unrNarrow)
      await s.clickIn(FIELDS.unrNarrow, 'input:not([aria-hidden="true"])', '點窄欄位的搜尋框打開')
      await s.type('Furniture Lifestyle', '打一長串字')
      const typed = await s.read(FIELDS.unrNarrow)
      out['K4-wrap'] = { closedHeight: closed.height, typedHeight: typed.height }
      return out
    } },
  // PeoplePicker 多人 × 欄位內搜尋:「選擇性出席者」開場空值 → 選 1 位
  { id: 'people', story: STORIES.ppMulti, rows: ['K4-people-open', 'K4-people-typed', 'K4-people-closed'],
    run: async (s) => {
      const f = FIELDS.ppOptional
      await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
      await s.clickOption(PERSON, `選 ${PERSON}`)
      const o = await s.read(f, PERSON)
      await s.type('bo', '打 bo')
      const t = await s.read(f, PERSON)
      await s.press('Escape', 'Esc 收起')
      const c = await s.read(f, PERSON)
      return {
        'K4-people-open': { closedNameLeft: c.label?.left ?? null, closedAvatarLeft: c.avatarLeft, open: { nameShown: o.nameShown, avatars: o.avatars, placeholder: o.placeholder, inputLeft: o.inputLeft, avatarLeft: o.avatarLeft } },
        'K4-people-typed': { typed: { nameShown: t.nameShown, keyword: t.keyword } },
        'K4-people-closed': { closed: { nameShown: c.nameShown, avatars: c.avatars } },
      }
    } },
  // 讓位不改欄寬(K4;2026-10-07 驗證回報):依內容寬 / 窄欄位長標籤的「不限」各一對(欄位內搜尋 / 不可搜尋)
  { id: 'unrestricted-width', story: STORIES.yieldWidth, rows: ['K4-long-closed', 'K4-hug-unrestricted'],
    run: async (s) => {
      const out = {}
      const pick = (l) => l && { left: l.left, width: l.width }
      const long = await s.read(FIELDS.unrLong, LONG_UNRESTRICTED_LABEL)
      const longPlain = await s.read(FIELDS.unrLongPlain, LONG_UNRESTRICTED_LABEL)
      out['K4-long-closed'] = { inline: pick(long.label), plain: pick(longPlain.label) }
      const plain = await s.read(FIELDS.unrHugPlain)
      const closed = await s.read(FIELDS.unrHug)
      await s.clickIn(FIELDS.unrHug, 'input:not([aria-hidden="true"])', '點依內容寬欄位的搜尋框打開')
      const opened = await s.read(FIELDS.unrHug)
      await s.type('b', '打 b')
      const typed = await s.read(FIELDS.unrHug)
      out['K4-hug-unrestricted'] = { closed: closed.width, plain: plain.width, opened: opened.width, typed: typed.width, typedKeyword: typed.keyword }
      return out
    } },
  // PeoplePicker 多人 1 位:依內容寬打開前後欄寬、窄欄位關著名字完整(與同寬單人欄位比)
  { id: 'people-width', story: STORIES.yieldWidth, rows: ['K4-people-narrow', 'K4-people-hug'],
    run: async (s) => {
      const out = {}
      const pick = (l) => l && { left: l.left, visibleTextWidth: l.visibleTextWidth, truncated: l.truncated }
      const multi = await s.read(FIELDS.ppNarrow, PERSON)
      const single = await s.read(FIELDS.ppSingleNarrow, PERSON)
      out['K4-people-narrow'] = { multi: pick(multi.label), single: pick(single.label) }
      const closed = await s.read(FIELDS.ppHug, PERSON)
      await s.clickIn(FIELDS.ppHug, 'input:not([aria-hidden="true"])', '點依內容寬欄位的搜尋框打開')
      const opened = await s.read(FIELDS.ppHug, PERSON)
      await s.type('b', '打 b')
      const typed = await s.read(FIELDS.ppHug, PERSON)
      await s.press('Escape', 'Esc 收起')
      const after = await s.read(FIELDS.ppHug, PERSON)
      out['K4-people-hug'] = { closed: closed.width, opened: opened.width, typed: typed.width, after: after.width, typedKeyword: typed.keyword, openedNameShown: opened.nameShown }
      return out
    } },
  // K1b 浮層內搜尋:(a) 清單關著、焦點在欄位本身 Backspace 刪最後一個;(b) 焦點在浮層搜尋框 Backspace 不刪(對照列)
  { id: 'popover-backspace', story: STORIES.keys, rows: ['K1b-popover-closed', 'K1b-popover-open'],
    run: async (s) => {
      const f = FIELDS.popover
      const out = {}
      await s.focusField(f, '焦點放在欄位本身(清單關著)')
      let before = await s.read(f)
      if (before.open) throw new ProbeError('清單一開始就開著')
      await s.press('Backspace', '清單關著、欄位本身按 Backspace')
      out['K1b-popover-closed'] = { before, after: await s.read(f) }
      await s.clickField(f, '點開浮層內搜尋')
      before = await s.read(f)
      await s.press('Backspace', '浮層搜尋框(關鍵字空白)按 Backspace')
      out['K1b-popover-open'] = { before, after: await s.read(f) }
      return out
    } },
  { id: 'people-backspace', story: STORIES.ppMultiDefault, rows: ['K1b-people-closed'],
    run: async (s) => {
      const f = FIELDS.ppMultiDefault
      await s.focusField(f, '焦點放在欄位本身(清單關著)')
      const before = await s.read(f)
      if (before.open) throw new ProbeError('清單一開始就開著')
      await s.press('Backspace', '清單關著、欄位本身按 Backspace')
      return { 'K1b-people-closed': { before, after: await s.read(f) } }
    } },
  // K7 單選 × 依內容寬:PeoplePicker 單人(Select 包裝)與 Select 可搜尋,各量關著 / 打開 / 打 b / 收起
  { id: 'single-width', story: STORIES.yieldWidth, rows: ['K7-people-hug', 'K7-select-hug'],
    run: async (s) => {
      const out = {}
      for (const [row, f] of [['K7-people-hug', FIELDS.ppSingleHug], ['K7-select-hug', FIELDS.selectHug]]) {
        const closed = await s.read(f)
        await s.clickField(f, `點開 ${row}`, 'end')
        const opened = await s.read(f)
        if (!opened.open) throw new ProbeError(`${row}:點了沒有打開`)
        await s.type('b', '打 b')
        const typed = await s.read(f)
        await s.press('Escape', 'Esc 收起')
        const after = await s.read(f)
        out[row] = { closed: closed.width, opened: opened.width, typed: typed.width, after: after.width, typedKeyword: typed.keyword }
      }
      return out
    } },
]
// L(2026-12-24,BL-1002):停用而已選的那一項
SEGMENTS.push({ id: 'kept', story: STORIES.keys, rows: ['L-tags', 'L-overflow', 'L-backspace'],
  run: async (s) => {
    const f = FIELDS.kept
    const out = { 'L-tags': { at: await s.read(f) } }
    out['L-overflow'] = { card: await s.readCard(FIELDS.keptHidden, '滑到「+N」上') }
    await s.clickIn(f, 'input:not([aria-hidden="true"])', '點欄位內搜尋框打開')
    const steps = []
    for (const n of [1, 2, 3]) { await s.press('Backspace', `第 ${n} 次 Backspace`); steps.push(await s.read(f)) }
    out['L-backspace'] = { steps }
    return out
  } })
SEGMENTS.push({ id: 'kept-clear', story: STORIES.keys, rows: ['L-clear', 'L-clear-gone'],
  run: async (s) => {
    const f = FIELDS.kept
    await s.hover(f, '滑到欄位上')
    const before = await s.read(f)
    await s.clickIn(f, 'button[aria-label="清除全部"]', '按「清除全部」')
    const after = await s.read(f)
    await s.clickBlank('點頁面空白處(焦點離開欄位)')
    const rest = await s.read(f)
    await s.hover(f, '只剩 Food 時滑到欄位上')
    const hover = await s.read(f)
    await s.focusField(f, '只剩 Food 時鍵盤焦點在欄位上')
    const focus = await s.read(f)
    await s.type('b', '打 b')
    const typed = await s.read(f)
    if (typed.clearShown) await s.clickIn(f, 'button[aria-label="清除全部"]', '按 ×(只有打的字)')
    const typedCleared = await s.read(f)
    return { 'L-clear': { before, after }, 'L-clear-gone': { rest, hover, focus, typed, typedCleared, plainRoom: (await s.read(FIELDS.keptHidden)).suffixRoom } }
  } })
SEGMENTS.push({ id: 'kept-people', story: STORIES.ppDisabled, rows: ['L-people'],
  run: async (s) => {
    const f = FIELDS.ppKept
    await s.focusField(f, '焦點放在欄位本身(清單關著)')
    const steps = [await s.read(f)]
    for (const n of [1, 2, 3]) { await s.press('Backspace', `第 ${n} 次 Backspace`); steps.push(await s.read(f)) }
    return { 'L-people': { steps } }
  } })
// F3(2026-10-28):四種缺陷各一格,都在關著的狀態量(不互動)
SEGMENTS.push({ id: 'f3', story: STORIES.yieldWidth, rows: ['F3P-combobox-hug-empty', 'F3P-people-hug-empty', 'F3E-pill-wrap', 'F3K-stack-hug', 'F3V-wrap-empty'],
  run: async (s) => {
    const w = async (f) => (await s.read(f)).width
    const h = async (f) => (await s.read(f)).height
    const pick = (r) => ({ avatars: r.avatars, people: r.people })
    return {
      'F3P-combobox-hug-empty': { inline: await w(FIELDS.cbEmptyHug), plain: await w(FIELDS.cbEmptyHugPlain) },
      'F3P-people-hug-empty': { inline: await w(FIELDS.ppEmptyHug), plain: await w(FIELDS.ppEmptyHugPlain) },
      'F3E-pill-wrap': { inline: await h(FIELDS.pillWrap), plain: await h(FIELDS.pillWrapPlain) },
      'F3K-stack-hug': { two: pick(await s.read(FIELDS.stackHug2)), six: pick(await s.read(FIELDS.stackHug6)) },
      'F3V-wrap-empty': { wrap: (await s.read(FIELDS.wrapEmpty, EMPTY_PLACEHOLDER)).label?.center ?? null, line: (await s.read(FIELDS.lineEmpty, EMPTY_PLACEHOLDER)).label?.center ?? null },
    }
  } })
// K1-unrestricted 由 unrestricted-backspace 段量(unrestricted 段在 × 之後值已清空)
SEGMENTS.find((x) => x.id === 'unrestricted').rows = SEGMENTS.find((x) => x.id === 'unrestricted').rows.filter((r) => r !== 'K1-unrestricted')

async function measureAll(server, { segments = SEGMENTS, initScript = null } = {}) {
  const report = {}
  // 本 repo 的 Chromium 以 --single-process 起(lib/launch-browser.mjs SANDBOX_ARGS):一個瀏覽器只開得了一個分頁(第二個 newPage 回
  // 「browser has been closed」,實測)—— 每一輪量測自己起一個瀏覽器、只用一個分頁,各段靠 openStory 重新導覽歸零;對照組的 init script 掛在這個分頁上
  const browser = await launchBrowser()
  const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } })
  for (const script of [initScript].flat()) if (script) await page.addInitScript(script)
  const s = makeSession(page, server)
  try {
    for (const seg of segments) {
      try {
        await s.open(seg.story, seg.waitFor) // 段沒寫 waitFor = 等觸發欄位(open 的預設);設計規格的文字頁等段落
        Object.assign(report, await seg.run(s))
      } catch (error) {
        if (!(error instanceof StoryRenderInstrumentError) && !(error instanceof ProbeError) && !/Timeout/i.test(error?.name ?? '')) throw error
        for (const r of seg.rows) if (!report[r]) report[r] = { instrument: `${seg.id} 段停在半途 —— ${String(error.message).split('\n')[0]}` }
      }
    }
  } finally {
    await closeBrowserBetweenRounds(browser).catch(() => null)
  }
  return report
}

async function main() {
  requireStorybookBuild(join(BUILD, 'index.json'))
  if (SELFTEST) {
    const problems = judgeTableSelftest()
    if (problems.length) { console.error(`❌ searchable-field-keys selftest FAIL:判定表\n  ${problems.join('\n  ')}`); return 1 }
    console.log(`✓ 判定表:${ROWS.length} 列各自「正確形狀綠 / 修前形狀紅 / 缺量測 = 儀器失效」`)
  }
  const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
  try {
    const v = judge(await measureAll(server))
    for (const id of v.passed) console.log(`✓ [${ROW_BY_ID[id].family}] ${id} ${ROW_BY_ID[id].name}`)
    for (const f of v.failures) console.log(f.line)
    if (v.instrument.length) {
      console.error(`\n✗ INSTRUMENT-FAIL:${v.instrument.length} 列沒量到(不是產品不符,也不是對照組抓到)\n  ${v.instrument.join('\n  ')}`)
      const missing = [...new Set(server.notFound)]
      if (missing.length) console.error(`  同源 404 帳本:${missing.join(', ')}`)
      return 1
    }
    if (!SELFTEST) {
      if (v.failures.length) { console.log(`\n✗ ${v.failures.length} 列不符(族:${[...new Set(v.failures.map((f) => f.family))].join(' / ')})`); return 1 }
      console.log(`\n✓ 可搜尋欄位的按鍵與值顯示:${ROWS.length} 列全符合(K1 / K1b Backspace 與播報 / K2 清空後反白 / X 一鍵清空 × / C 開著點欄位 / I 打開時搜尋圖示 / K3 欄位本身打字 / F1 收起後焦點 / K4 值讓位給關鍵字、讓位不改欄寬 / K7 單選依內容寬打開不變寬 / L 停用而已選的那一項拿不掉 / D 設計規格頁寫到 K1 / F3 空值提示字放得下、換行不多一列、頭像堆疊依內容寬畫全、換行空值提示字同高)`)
      return 0
    }
    if (v.failures.length) { console.error(`❌ selftest FAIL:沒動頁面時就紅了(先修產品,對照組才有意義)`); return 1 }
    // 對照列(GUARD)本來就該全程綠;其餘每一列至少要有一組讓它紅,不然它壞了沒有人知道
    const wantedOf = (c, familyRows) => c.reds ?? c.rows ?? familyRows
    const covered = new Set(CONTROLS.filter((c) => !c.clean).flatMap((c) => wantedOf(c, ROWS.filter((row) => row.family === c.family).map((row) => row.id))))
    const neverRed = ROWS.filter((row) => row.family !== 'GUARD' && !covered.has(row.id)).map((row) => row.id)
    let ok = neverRed.length === 0
    if (!ok) console.log(`✗ 沒有任何一組對照讓這幾列紅過:${neverRed.join(', ')}`)
    for (const c of CONTROLS) {
      // 只重跑帶著這一族的段(段裡的對照列照樣判 —— 一組對照組把對照列也弄紅 = 它拆掉的不只一件事,算失敗);全部對照列已在上面不動頁面那一輪判過綠。
      // 對照組有寫 `rows`(只拆一族裡的一件事)時只重跑含那幾列的段 —— 省下的是時間,判準不變(紅仍須落在自己那一族、對照列與別族全程綠)
      const segments = SEGMENTS.filter((seg) => seg.rows.some((r) => (c.rows ? c.rows.includes(r) : ROW_BY_ID[r].family === c.family)))
      const ids = segments.flatMap((seg) => seg.rows)
      const r = judge(await measureAll(server, { segments, initScript: c.init }), ids)
      const red = r.failures.filter((f) => f.family === c.family)
      const guardRed = r.failures.filter((f) => f.family === 'GUARD')
      const otherRed = r.failures.filter((f) => f.family !== c.family && f.family !== 'GUARD' && !(ROW_BY_ID[f.id].alsoUnder ?? []).includes(c.family))
      const familyRows = ids.filter((id) => ROW_BY_ID[id].family === c.family)
      const inst = r.instrument.filter((x) => familyRows.some((id) => x.startsWith(`${id}:`)))
      if (c.clean) {
        const cleanPass = r.failures.length === 0 && r.instrument.length === 0
        console.log(`${cleanPass ? '✓' : '✗'} 乾淨對照 [${c.family}] ${c.title}:${cleanPass ? `${ids.length} 列全綠` : `紅 ${r.failures.map((f) => f.id).join(', ') || '—'}${r.instrument.length ? `;儀器失效 ${r.instrument.join(' / ')}` : ''}`}`)
        ok &&= cleanPass
        continue
      }
      // 該紅的每一列都要紅、別的不紅(BL-943):只看有沒有紅的話,十列裡九列壞掉看不出來。沒寫 reds → rows;再沒寫 → 這一族量到的全部
      const wanted = wantedOf(c, familyRows), redIds = red.map((f) => f.id)
      const silent = wanted.filter((id) => !redIds.includes(id)), extra = redIds.filter((id) => !wanted.includes(id))
      const caught = wanted.length > 0 && !silent.length && !extra.length && inst.length === 0
      const pass = caught && guardRed.length === 0 && otherRed.length === 0
      console.log(`${pass ? '✓' : '✗'} 對照組 [${c.family}] ${c.title}:紅 ${red.length}/${wanted.length} 列${silent.length ? `;該紅沒紅 ${silent.join(', ')}` : ''}${extra.length ? `;不該紅卻紅 ${extra.join(', ')}` : ''}${guardRed.length ? `;對照列被誤紅 ${guardRed.map((f) => f.id).join(', ')}` : ''}${otherRed.length ? `;別族也紅 ${otherRed.map((f) => f.id).join(', ')}` : ''}${inst.length ? `;儀器失效 ${inst.join(' / ')}` : ''}`)
      ok &&= pass
    }
    if (!ok) { console.error('❌ searchable-field-keys selftest FAIL'); return 1 }
    console.log(`✅ searchable-field-keys selftest PASS(判定表 ${ROWS.length} 列 + 不動頁面全綠 + ${CONTROLS.filter((c) => !c.clean).length} 組拆掉修法各自紅在自己那一族、對照列全程綠;${CONTROLS.filter((c) => c.clean).length} 組乾淨對照全綠)`)
    return 0
  } finally {
    await Promise.race([server.stop(), new Promise((r) => setTimeout(r, 3_000).unref?.())]).catch(() => null)
  }
}

const isMain = isDirectRun(import.meta.url)
if (isMain) process.exit(await main())
