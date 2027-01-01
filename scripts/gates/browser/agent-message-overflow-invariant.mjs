#!/usr/bin/env node
// @font-independent: Range 用在 I 與 K。I:先把字換成固定的英文長網址(沒有中文字),再看有沒有多行、有沒有超出容器或撐寬頁面;沒多行就算紅,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)。K:只看每一行在第幾行、空白有沒有寬度,不比中文字寬
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#4. AgentMessage 「**長內容不撐破**(2026-12-01,BL-146;下游 workspace 回報):氣泡與代理回覆內文 `break-words`(長網址 / 長字串在最寬處斷行,同 InlineEdit 多行 view);附件長檔名照 Chip 的「長標籤」」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#4. AgentMessage 「換行、空行、行首縮排、連續空格都照輸入盒裡打的顯示」
// @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#7. AgentPromptInput 「總高驗算(標準密度):1+28(附件列)+30+40(工具列)+1=100;沒有附件 72」
// @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#邊界案例 「**Name / Subtitle 超長**:自然換行撐高 header,不截斷」
// @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#單行截斷 → tooltip(截斷才顯;2026-07-28) 「**限行數的字要能在字中間斷**」
// @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#單行截斷 → tooltip(截斷才顯;2026-07-28) 「**可換行的字也一樣**」
// @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#幾何典範 「沒有空白的長字(網址、檔名、編號)放不下時在字中斷行,不畫出欄外」
// @implements packages/design-system/src/components/Chip/chip.spec.md#長標籤 「標籤**單行**,chip 最寬 = 所在容器(`max-w-full`);放不下時標籤截斷(尾端省略號),**截斷了才**用 Tooltip 補全完整標籤」
// @implements packages/design-system/src/components/SegmentedControl/segmented-control.spec.md#iconOnly 是 group-level，不是 item-level 「包了 tooltip,選中樣式仍照「狀態」:選中那顆 `data-state="on"`、字與框 = primary」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#狀態 「`text-fg-disabled`(選中的那一個也是)；無 hover 色變化」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#Underline 與 TabsList border 的視覺關係 「**停用又選中的灰底線上下同色**」
// ═══════════════════════════════════════════════════════════════════════════
// AgentMessage 長網址 / 長字串不撐破泡泡,附件長檔名截斷 + Tooltip;包在 Tooltip 裡的切換項目選中記號不被蓋掉(BL-146,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/AgentPanel/agent-panel.spec.md`「4. AgentMessage(訊息)」長內容那一條;`components/Chip/chip.spec.md`「長標籤」;
//       `components/Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容」。
// 量(test-only 範例「長網址與長檔名:泡泡不撐破」):
//   A. 使用者泡泡:泡泡外框不超出訊息列(右緣 ≤ 列右緣 +0.5)、泡泡 scrollWidth ≤ clientWidth +1(長網址斷行,沒有水平溢出)
//   B. 代理回覆:內文容器 scrollWidth ≤ clientWidth +1
//   C. 附件 chip:外框在泡泡裡、標籤截斷(scrollWidth > clientWidth)、滑過 chip → Tooltip 出現且字 = 完整檔名
//   D. 短檔名 chip(對照):沒截斷、滑過不出 Tooltip
//   E. filter Chip 選中(Chip 展示「Default」,BL-146 規格核對必修 1):選中那顆 data-state="on"、框色與字色 = primary;未選那顆 data-state="off"
//      —— Chip 恆包截斷 Tooltip,修前 TooltipTrigger asChild 把 Tooltip 的 data-state(closed)蓋到項目上,選中與未選同色(chip.tsx 選中配色 = user 2026-07-06 定)
//   F. 同族:SegmentedControl 純圖示款(設計規格「Icon Only Matrix」)每一顆選中且可用的項目 data-state="on"、字色與框色 = primary(0.1.0-beta.157 就壞)
//   G. 停用 × 選中(Chip、SegmentedControl、Tabs、Sidebar 四個有「選中」的元件;SegmentedControl 有沒有原因各量一次):停用時選中的那一個跟停用但沒選中的同色(字、框;Tabs 選中的底線看 J、Sidebar 目前頁的底色不比),滑過都不變色
//      —— Tabs 修前少了 `disabled:data-[state=active]:`,選中的那一個停用後字不變灰、滑過才變灰(0.1.0-beta.130 起);Sidebar 停用的目前頁同一種錯;SegmentedControl 停用有原因(aria-disabled)又選中的那一項仍是主色、滑過再升一階(兩個都是 0.1.0-beta.168 修)
//   H. 限行數的字(選單列的名字與說明、看板卡標題、ItemContent):每一處都換成沒有空白的長網址 → 不橫向溢出(溢出 = 被切掉半個字、沒有「…」),而且真的有字被收起來
//      —— 修前 `line-clamp-N` 沒帶斷字,三則範例每一處都溢出(0.1.0-beta.167 就壞)
//   I. 可換行的字(Alert、Toast、FileItem 的說明,名片的名字與狀態訊息,Empty、Field 的說明與標籤、InlineEdit 多行檢視、Coachmark):每一處換成沒有空白的長網址 → 折成多行、整段看得見、整頁沒有變寬
//      —— 修前一行畫出去,被外框切掉(Alert、Toast、Empty)或跑出表單、整頁出橫向捲動(Field)(0.1.0-beta.167 就壞)
//   J. Tabs 停用又選中的灰底線(2px):上半與下半同色,淺色、深色各量一次(讀像素,差 ≤ 2 階)。下半疊在整排的灰線上,兩條都半透明
//      —— 修前下半比上半重(深色灰階 99 對 71、淺色 197 對 217;BL-814 同族)。每一趟另外把修法關掉再量一次:量不出差別 = 儀器失效
//   K. 使用者打的多行字照原樣:在新對話的輸入盒真的打字(Shift+Enter 換行)、貼上一段(空一行、行首縮排、連續空格)、按 Enter 送出 →
//      氣泡裡每一行在該在的那一行、每個空格都有寬度、選取的字 = 輸入盒裡的字、不溢出;代理那一側的內文不套(換行照舊當空格)。
//      同一段字也換進另外兩個顯示多行字的地方(InlineEdit 多行檢視、Textarea 檢視)
//      —— 修前氣泡把換行當空格,多行訊息擠成一行(0.1.0-beta.167 就壞)。每次另外把氣泡的保留關掉再量一次:量不出差別 = 儀器失效
//      同一段順便量兩件:輸入盒總高(標準密度 72,有附件 100);空對話的說明叫人拖檔案時,面板真的接得到
//   E / F 的 primary = 同頁一個框色與字色 = var(--primary)(= 建置裡 border-primary / text-primary 編出來的值)的探針計算值(不寫死色值);根因修法住 lib/toggle-under-tooltip.tsx
// 判定是純函式 judge;`--selftest` 跑判定表(修前形狀:泡泡溢出 / chip 撐破必紅)。
//
// Run: `node scripts/gates/browser/agent-message-overflow-invariant.mjs [--selftest]`(要 storybook-static)
//
// @gate-contract
//   保證: AgentMessage 的長網址 / 長字串不撐破泡泡,附件長檔名截斷且滑過出完整檔名的 Tooltip、短檔名不出;包在 Tooltip 裡的切換項目選中記號仍是自己的
//         (filter Chip 與 SegmentedControl 純圖示款選中那顆 data-state=on、框 / 字 = primary);停用時選中的跟沒選中的同色、滑過不變(Chip、SegmentedControl、Tabs、Sidebar),Tabs 那條灰底線上下兩半同色;
//         限行數的字遇到長網址會斷字、有「…」(選單列、看板卡、ItemContent);可換行的字遇到長網址折行、整段看得見(Alert、Toast、FileItem、Empty、Field 的說明與標籤、InlineEdit、Coachmark);
//         使用者打的多行字送出後照原樣(換行、空行、縮排、連續空格),代理那一側不套。量幾何、computed 色與真的打開的提示,不讀 class。
//   紅: 對照組:泡泡 / 附件不截斷的建置 A–D 紅(BL-146 commit 25efb929 訊息);bb60a595 建置(Tooltip 蓋掉選中記號)E / F 共 7 格紅並指名那顆
//       (284cc458 訊息);--selftest 判定表修前形狀必紅,現況與 --selftest 兩面由夜間分道跑(scripts/lib/gate-selftest-meta.mjs)。
//   綠: 修後建置必綠;幾何與色值是穩態量,提示先等前一顆真的收掉、再等這一顆的提示本身出現(等不到 = 儀器失效);primary 取同頁 var(--primary)
//       探針的計算值;重跑結果相同。

import { measuredSoFar, reportNotMeasured } from '../../lib/product-red-lines.mjs'
import { join } from 'node:path'
import { PNG } from 'pngjs'

/** @returns {string[]} 不符的那幾條 */
export function judge(m) {
  const bad = []
  if (!m?.user || !m?.agent || !m?.longChip || !m?.shortChip) return ['量不到泡泡 / 回覆 / 兩顆附件 chip(範例改了?)']
  if (!m?.filterChip || !m?.segIcon?.items?.length) return ['量不到 filter Chip 選中 / 未選兩顆,或 SegmentedControl 純圖示款選中的項目(範例改了?)']
  if (m.user.right > m.user.rowRight + 0.5) bad.push(`使用者泡泡右緣 ${m.user.right} 超出訊息列 ${m.user.rowRight}`)
  if (m.user.scrollW > m.user.clientW + 1) bad.push(`使用者泡泡水平溢出(scrollWidth ${m.user.scrollW} > clientWidth ${m.user.clientW})—— 長網址沒斷行`)
  if (m.agent.scrollW > m.agent.clientW + 1) bad.push(`代理回覆水平溢出(scrollWidth ${m.agent.scrollW} > clientWidth ${m.agent.clientW})`)
  if (m.longChip.right > m.user.right + 0.5) bad.push(`長檔名 chip 右緣 ${m.longChip.right} 超出泡泡 ${m.user.right}`)
  if (!m.longChip.truncated) bad.push('長檔名 chip 的標籤沒有截斷')
  if (m.longChip.tooltip !== m.longChip.full) bad.push(`長檔名 chip 滑過的 Tooltip「${m.longChip.tooltip}」≠ 完整檔名「${m.longChip.full}」`)
  if (m.shortChip.truncated) bad.push('短檔名 chip 不該截斷')
  if (m.shortChip.tooltip) bad.push(`短檔名 chip 滑過不該出 Tooltip(出了「${m.shortChip.tooltip}」)`)
  const fc = m.filterChip
  if (fc.on.state !== 'on') bad.push(`filter Chip 選中那顆 data-state="${fc.on.state}"(應 on)—— 選中記號被蓋掉`)
  if (fc.on.border !== fc.primary.border || fc.on.color !== fc.primary.color) bad.push(`filter Chip 選中那顆框 ${fc.on.border} / 字 ${fc.on.color} ≠ primary ${fc.primary.border} / ${fc.primary.color}`)
  if (fc.off.state !== 'off') bad.push(`filter Chip 未選那顆 data-state="${fc.off.state}"(應 off)`)
  for (const it of m.segIcon.items) {
    if (it.state !== 'on') bad.push(`SegmentedControl 純圖示款選中的「${it.label}」data-state="${it.state}"(應 on)`)
    if (it.color !== m.segIcon.primary.color || it.border !== m.segIcon.primary.border) bad.push(`SegmentedControl 純圖示款選中的「${it.label}」字 ${it.color} / 框 ${it.border} ≠ primary ${m.segIcon.primary.color} / ${m.segIcon.primary.border}`)
  }
  for (const [name, d] of Object.entries(m.disabledOn ?? {})) {
    if (!d?.on || !d?.off || !d?.onHover || !d?.offHover) { bad.push(`${name} 量不到停用的選中 / 未選兩個(範例改了?)`); continue }
    if (d.on !== d.off) bad.push(`${name} 停用時選中的那一個 ${d.on} ≠ 停用未選 ${d.off}(字 / 框)—— 選中的樣式蓋過停用`)
    if (d.onHover !== d.on) bad.push(`${name} 停用時滑過選中的那一個會變色:${d.on} → ${d.onHover}`)
    if (d.offHover !== d.off) bad.push(`${name} 停用時滑過沒選中的會變色:${d.off} → ${d.offHover}`)
  }
  for (const [name, list] of Object.entries(m.clamped ?? {})) {
    if (!list?.length) { bad.push(`${name} 量不到限行數的字(範例改了?)`); continue }
    const cut = list.filter((c) => c.scrollW > c.clientW + 1), whole = list.filter((c) => c.scrollH <= c.clientH + 1 && c.scrollW <= c.clientW + 1)
    if (cut.length) bad.push(`${name} ${cut.length}/${list.length} 處限行數的字,長網址被切掉半個字、沒有「…」(scrollWidth ${cut[0].scrollW} > clientWidth ${cut[0].clientW})`)
    if (whole.length) bad.push(`${name} ${whole.length} 處的長網址全部放得下,沒有量到截斷`)
  }
  if (Object.keys(m.clamped ?? {}).length !== 3) bad.push('限行數的字要量選單列、看板卡、ItemContent 三處')
  for (const [name, list] of Object.entries(m.wrapped ?? {})) {
    if (!list?.length) { bad.push(`${name} 量不到可換行的字(範例改了?)`); continue }
    const out = list.find((c) => c.lines < 2 || c.over > 1 || c.pageGrew > 0)
    if (out) bad.push(`${name} 的長網址沒有在字中斷行:${out.lines} 行、超出 ${out.over}px、整頁變寬 ${out.pageGrew}px`)
  }
  if (Object.keys(m.wrapped ?? {}).length !== WRAPPED.length) bad.push(`可換行的字要量 ${WRAPPED.map(([name]) => name).join('、')}`)
  for (const theme of ['light', 'dark']) {
    const [upper, lower] = m.deadTabLine?.[theme] ?? []
    if (upper === undefined || lower === undefined) bad.push(`Tabs 停用又選中的底線量不到(${theme};範例改了?)`)
    else if (Math.abs(upper - lower) > 2) bad.push(`Tabs 停用又選中的底線上下兩半不同色(${theme}):上 ${upper}、下 ${lower}(灰階)—— 下半跟整排的灰線疊在一起`)
  }
  for (const name of KEEPS) {
    const k = m.kept?.[name]
    if (!k) { bad.push(`${name} 量不到多行的字(範例改了?)`); continue }
    if (k.rows.join() !== KEPT_ROWS.join()) bad.push(`${name} 的多行字沒有照原樣換行:三行有字的行落在第 ${k.rows.join('、')} 行(應 ${KEPT_ROWS.join('、')},從 0 起算)`)
    if (k.flatSpaces) bad.push(`${name} 有 ${k.flatSpaces} 個空格被併掉`)
    if (k.copied !== k.typed) bad.push(`${name} 選取出來的字 ${JSON.stringify(k.copied)} ≠ 打的字 ${JSON.stringify(k.typed)}`)
    if (k.over > 1) bad.push(`${name} 的多行字超出 ${k.over}px`)
  }
  if (m.agentRows?.join() !== '0,0,0') bad.push(`代理那一側的內文不該套「照原樣」:三段字落在第 ${m.agentRows?.join('、')} 行(應都在第 0 行)`)
  if (m.prompt?.plain !== 72 || m.prompt?.withFiles !== 100) bad.push(`輸入盒總高(標準密度):沒有附件 ${m.prompt?.plain}(應 72)、有附件 ${m.prompt?.withFiles}(應 100)`)
  if (m.dropPromise) bad.push(`空對話叫人拖檔案進來(「${m.dropPromise}」),面板卻沒有接拖進來的檔案`)
  if (Object.keys(m.disabledOn ?? {}).length !== DISABLED_ON.length) bad.push(`停用 × 選中要量 ${DISABLED_ON.map(([name]) => name).join('、')}`)
  return bad
}
/**
 * G:停用 × 選中。名稱 / 範例 / 停用的項目 / 選中記號(屬性、選中的值、沒選中的值)。
 * 有選中記號的那兩格沒有「停用又選中」的範例:量同一個停用的項目,只換它的選中記號
 */
const TOGGLES = '#storybook-root :is([data-slot="chip"], [role="radio"], [role="tab"]):disabled'
const DISABLED_ON = [
  ['Chip', 'chip-設計規格--color-matrix', TOGGLES],
  ['SegmentedControl', 'segmentedcontrol-設計規格--state-behavior', TOGGLES],
  ['Tabs', 'tabs-設計規格--state-behavior', TOGGLES],
  ['Sidebar', 'sidebar-展示--icon-collapse', '#storybook-root [data-sidebar="menu-button"]:disabled', ['data-active', 'true', 'false']],
  ['SegmentedControl 停用有原因', 'segmentedcontrol-展示--view-switcher', '#storybook-root [role="radio"][aria-disabled="true"]', ['data-state', 'on', 'off']],
]
/** I:可換行的字。名稱 / 範例 / 那幾塊字 */
const ITEM_DESC = '[data-item-desc] > span:last-of-type'
const WRAPPED = [
  ['Alert', 'components-alert-展示--corner-action-group', ITEM_DESC],
  ['Toast', 'components-toast-展示--with-description', ITEM_DESC],
  ['FileItem', 'components-fileitem-展示--upload-manager-surface', ITEM_DESC],
  ['Empty', 'components-empty-展示--search-no-results', '[data-empty] > *'],
  ['Field', 'components-field-展示--form-validation', '[data-field-slot="description"]'],
  ['欄位標籤', 'components-field-展示--vertical', '[data-field-slot="label"] :is(label, span):not([aria-hidden])'],
  ['InlineEdit', 'components-calendar-設計規格--detail-open', '[data-empty="false"]:not(:has(.truncate)), [data-empty="false"]:not(:has(.truncate)) > span'],
  ['Coachmark', 'components-coachmark-展示--long-content', '[data-coachmark-content] :is(h3, p)'],
  ['名片的名字與職稱', 'components-profilecard-設計規格--overview', '[data-item-text] > span'],
  ['名片的狀態訊息與欄位值', 'components-profilecard-設計規格--overview', 'dl dd, dl dd > span'],
]
/** K:顯示使用者打的多行字的地方;這段字有字的行在第 0、1、3 行(第 2 行是空的) */
const KEEPS = ['我方氣泡', 'InlineEdit 多行檢視', 'Textarea 檢視']
const KEPT_TEXT = 'one\ntwo\n\n    three    end', KEPT_ROWS = [0, 1, 3]
const KEPT = { rows: KEPT_ROWS, flatSpaces: 0, typed: KEPT_TEXT, copied: KEPT_TEXT, over: 0 }
const WRAP = [{ lines: 4, over: 0, pageGrew: 0 }]
const DIS = { on: 'D', off: 'D', onHover: 'D', offHover: 'D' }
const CLAMP = [{ clientW: 200, scrollW: 200, clientH: 18, scrollH: 90 }]
const GOOD = {
  clamped: { 選單列: CLAMP, 看板卡: CLAMP, ItemContent: CLAMP },
  wrapped: Object.fromEntries(WRAPPED.map(([name]) => [name, WRAP])),
  disabledOn: Object.fromEntries(DISABLED_ON.map(([name]) => [name, DIS])),
  deadTabLine: { light: [217, 216], dark: [71, 70] },
  kept: Object.fromEntries(KEEPS.map((name) => [name, KEPT])),
  agentRows: [0, 0, 0],
  prompt: { plain: 72, withFiles: 100 },
  dropPromise: null,
  user: { right: 400, rowRight: 420, scrollW: 300, clientW: 300 },
  agent: { scrollW: 380, clientW: 380 },
  longChip: { right: 398, truncated: true, tooltip: 'x.pdf', full: 'x.pdf' },
  shortChip: { truncated: false, tooltip: null },
  filterChip: { on: { state: 'on', border: 'P', color: 'P' }, off: { state: 'off' }, primary: { border: 'P', color: 'P' } },
  segIcon: { items: [{ label: '清單', state: 'on', color: 'P', border: 'P' }], primary: { color: 'P', border: 'P' } },
}
const TABLE = [
  ['正確形狀', GOOD, true],
  ['修前:泡泡被長網址撐出列外', { ...GOOD, user: { right: 900, rowRight: 420, scrollW: 880, clientW: 880 } }, false],
  ['修前:泡泡裡長網址水平溢出', { ...GOOD, user: { ...GOOD.user, scrollW: 700 } }, false],
  ['修前:附件 chip 撐破泡泡、標籤不截斷', { ...GOOD, longChip: { right: 980, truncated: false, tooltip: null, full: 'x.pdf' } }, false],
  ['截斷了卻沒有 Tooltip', { ...GOOD, longChip: { ...GOOD.longChip, tooltip: null } }, false],
  ['沒截斷卻出 Tooltip', { ...GOOD, shortChip: { truncated: false, tooltip: 'a.csv' } }, false],
  ['修前:filter Chip 選中那顆被 Tooltip 蓋成 closed、與未選同色', { ...GOOD, filterChip: { on: { state: 'closed', border: 'N', color: 'N' }, off: { state: 'closed' }, primary: GOOD.filterChip.primary } }, false],
  ['修前:SegmentedControl 純圖示款選中那顆 closed、字色同未選', { ...GOOD, segIcon: { ...GOOD.segIcon, items: [{ label: '清單', state: 'closed', color: 'N', border: 'P' }] } }, false],
  ['SegmentedControl 量不到選中項目', { ...GOOD, segIcon: { items: [], primary: GOOD.segIcon.primary } }, false],
  ['修前:Tabs 停用時選中的字不變灰,滑過才變灰', { ...GOOD, disabledOn: { ...GOOD.disabledOn, Tabs: { on: 'F', off: 'D', onHover: 'D', offHover: 'D' } } }, false],
  ['修前:Sidebar 停用的目前頁字不變灰,滑過才變灰', { ...GOOD, disabledOn: { ...GOOD.disabledOn, Sidebar: { on: 'F', off: 'D', onHover: 'D', offHover: 'D' } } }, false],
  ['修前:SegmentedControl 停用有原因又選中的仍是主色、滑過再升一階', { ...GOOD, disabledOn: { ...GOOD.disabledOn, 'SegmentedControl 停用有原因': { ...DIS, on: 'P', onHover: 'PH' } } }, false],
  ['Chip 停用未選的滑過會變色', { ...GOOD, disabledOn: { ...GOOD.disabledOn, Chip: { ...DIS, offHover: 'H' } } }, false],
  ['修前:限行數的長網址不斷字、被切掉', { ...GOOD, clamped: { ...GOOD.clamped, 看板卡: [...CLAMP, { clientW: 286, scrollW: 2233, clientH: 21, scrollH: 21 }] } }, false],
  ['限行數的字放得下,沒量到截斷', { ...GOOD, clamped: { ...GOOD.clamped, 選單列: [{ clientW: 200, scrollW: 200, clientH: 18, scrollH: 18 }] } }, false],
  ['限行數的字少量一處', { ...GOOD, clamped: { 選單列: CLAMP, 看板卡: CLAMP } }, false],
  ['修前:Alert 的長網址一行畫出去,被外框切掉', { ...GOOD, wrapped: { ...GOOD.wrapped, Alert: [{ lines: 1, over: 298, pageGrew: 0 }] } }, false],
  ['修前:Empty 被長字撐寬,兩頭被外面那一層切掉', { ...GOOD, wrapped: { ...GOOD.wrapped, Empty: [{ lines: 1, over: 497, pageGrew: 0 }] } }, false],
  ['可換行的字少量一個元件', { ...GOOD, wrapped: { Alert: WRAP } }, false],
  ['修前:Tabs 停用又選中的底線,深色下半疊亮', { ...GOOD, deadTabLine: { ...GOOD.deadTabLine, dark: [71, 99] } }, false],
  ['修前:Tabs 停用又選中的底線,淺色下半疊深', { ...GOOD, deadTabLine: { ...GOOD.deadTabLine, light: [217, 197] } }, false],
  ['Tabs 停用又選中的底線少量一個主題', { ...GOOD, deadTabLine: { light: [217, 216] } }, false],
  ['修前:我方氣泡把換行當空格,多行擠成一行', { ...GOOD, kept: { ...GOOD.kept, 我方氣泡: { ...KEPT, rows: [0, 0, 0], flatSpaces: 6, copied: 'one two three end' } } }, false],
  ['只留換行、連續空格被併掉', { ...GOOD, kept: { ...GOOD.kept, 我方氣泡: { ...KEPT, flatSpaces: 7, copied: 'one\ntwo\n\nthree end' } } }, false],
  ['代理那一側也被套上照原樣', { ...GOOD, agentRows: KEPT_ROWS }, false],
  ['修前:名片的長名字一行畫出名片外', { ...GOOD, wrapped: { ...GOOD.wrapped, 名片的名字與職稱: [{ lines: 1, over: 141, pageGrew: 0 }] } }, false],
  ['修前:名片的狀態訊息長網址畫出名片外', { ...GOOD, wrapped: { ...GOOD.wrapped, 名片的狀態訊息與欄位值: [...WRAP, { lines: 1, over: 9, pageGrew: 0 }] } }, false],
  ['輸入盒的字那一段沒扣外框,總高多 2', { ...GOOD, prompt: { plain: 74, withFiles: 102 } }, false],
  ['修前:範例叫人把檔案拖進來,面板沒有接', { ...GOOD, dropPromise: '丟一個任務給代理,或把檔案拖進來。' }, false],
  ['多行的字少量一處', { ...GOOD, kept: { 我方氣泡: KEPT } }, false],
  ['少量一個元件', { ...GOOD, disabledOn: { Chip: DIS, Tabs: DIS } }, false],
  ['量不到', {}, false],
]
/** 量到一半打不開:只判已經量到的。提示與打的字晚一步才補上,先填成對的 */
const soFar = (m) => measuredSoFar(GOOD, {
  ...m, longChip: m.longChip && { tooltip: m.longChip.full, ...m.longChip }, shortChip: m.shortChip && { tooltip: null, ...m.shortChip },
  ...(m.kept && { kept: Object.fromEntries(Object.entries(m.kept).map(([name, k]) => [name, k && { ...k, typed: KEPT_TEXT }])) }),
})
const { tooltip: _later, ...CHIP_BEFORE_TIP } = GOOD.longChip
const SO_FAR_TABLE = [
  ['只量到泡泡,都對', { user: GOOD.user, agent: GOOD.agent, longChip: CHIP_BEFORE_TIP, shortChip: { truncated: false } }, true],
  ['只量到泡泡,已經撐出列外', { user: { right: 900, rowRight: 420, scrollW: 880, clientW: 880 }, agent: GOOD.agent, longChip: CHIP_BEFORE_TIP, shortChip: { truncated: false } }, false],
]
function selftest() {
  let f = 0
  for (const [name, m, want] of SO_FAR_TABLE) { const pass = judge(soFar(m)).length === 0; if (pass !== want) f++; console.log(`${pass === want ? '✓' : '✗'} selftest「量到一半打不開:${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`) }
  for (const [name, m, want] of TABLE) { const pass = judge(m).length === 0; if (pass !== want) f++; console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`) }
  return f
}
if (process.argv.includes('--selftest')) process.exit(selftest() ? 1 : 0)

const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } = await import('../../lib/launch-browser.mjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1280, height: 800 } })
const ID = 'design-system-components-agentpanel-展示--long-content-contract'
/** 範例裡的長檔名(agent-panel.stories.tsx LongContentContract 同一個字串) */
const LONG_FILE = '2026Q4-客戶回饋彙整-含附件與逐字稿-業務部-客服部-產品部-最終版-v12.xlsx'
let m = null
const bail = async (msg) => { const code = reportNotMeasured(msg, m ? judge(soFar(m)) : []); await br.close(); await sv.stop(); process.exit(code) }
try { await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(ID)}&viewMode=story`, { waitFor: '[data-probe="user-message"] button', settleFrames: 10, notFound: sv.notFound }) }
catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; await bail(e.message) }

const geo = () => pg.evaluate((LONG_FILE) => {
  const r = (el) => el?.getBoundingClientRect()
  const userMsg = document.querySelector('[data-probe="user-message"]')
  const bubble = userMsg?.firstElementChild
  const agentProse = document.querySelector('[data-probe="agent-message"]')?.firstElementChild
  // 附件 chip = 使用者泡泡裡的按鈕,依序:長檔名、短檔名(範例固定這個順序;完整檔名 = 範例的常數 LONG_FILE)
  const chips = bubble ? [...bubble.querySelectorAll('button')] : []
  const chip = (i, full) => { const c = chips[i]; const label = c?.querySelector('span.truncate'); return c ? { right: Math.round(r(c).right * 10) / 10, truncated: !!label && label.scrollWidth > label.clientWidth + 1, full } : null }
  return {
    user: bubble ? { right: Math.round(r(bubble).right * 10) / 10, rowRight: Math.round(r(userMsg).right * 10) / 10, scrollW: bubble.scrollWidth, clientW: bubble.clientWidth } : null,
    agent: agentProse ? { scrollW: agentProse.scrollWidth, clientW: agentProse.clientWidth } : null,
    longChip: chip(0, LONG_FILE),
    shortChip: chip(1, null),
  }
}, LONG_FILE)
m = await geo()
const tooltipOf = async (i) => {
  // 離開:移兩步(Radix 的提示在離開觸發點那一下先算「往提示走的寬限區」,下一個指標移動落在區外才關)
  await pg.mouse.move(0, 0); await pg.mouse.move(10, 10, { steps: 3 }); await settleAfterInteraction(pg, { frames: 6 })
  // 上一顆的提示要先真的收掉(關閉有延遲與淡出),否則量到的是上一顆的;3 秒收不掉 = 儀器失效
  const cleared = await pg.waitForFunction(() => !document.querySelector('[role="tooltip"]'), null, { timeout: 3000 }).then(() => true, () => false)
  if (!cleared) await bail('上一顆 chip 的 Tooltip 3 秒內沒收掉')
  const el = (await pg.$$('[data-probe="user-message"] button'))[i]; if (!el) return null
  const b = await el.boundingBox(); if (!b) return null
  // 真指標移到 chip 看得到的那段中間(不用 hover():它要求元素「穩定、沒被蓋住」,實測 30 秒逾時)
  await pg.mouse.move(b.x + Math.min(b.width / 2, 40), b.y + b.height / 2)
  // 提示有開啟延遲(500ms):等提示本身出現,最多 3 秒;沒出現 = null(短檔名那顆就該是 null)
  const shown = await pg.waitForSelector('[role="tooltip"]', { timeout: 3000 }).then(() => true, () => false)
  return shown ? (await pg.$eval('[role="tooltip"]', (t) => t.textContent.trim())) : null
}
if (m.longChip) m.longChip.tooltip = await tooltipOf(0)
if (m.shortChip) m.shortChip.tooltip = await tooltipOf(1)

// E / F:切換項目包在 Tooltip 裡,選中記號仍是自己的。指標先移開(不讓 hover 階的色混進來)
const openOrBail = async (id, waitFor, theme = 'light') => {
  await pg.mouse.move(0, 0)
  try { await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=theme:${theme}`, { waitFor, settleFrames: 10, notFound: sv.notFound }) }
  catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; await bail(e.message) }
}
/** 同頁(#storybook-root 裡,同主題)放一個框色與字色 = var(--primary) 的探針,讀它的計算值當 primary(不寫死色值) */
const PRIMARY_PROBE = () => { const p = document.createElement('span'); p.style.cssText = 'border:1px solid var(--primary);color:var(--primary)'; document.querySelector('#storybook-root').appendChild(p); const cs = getComputedStyle(p); const v = { border: cs.borderTopColor, color: cs.color }; p.remove(); return v }
await openOrBail('design-system-components-chip-展示--default', '#storybook-root [data-slot="chip"]')
m.filterChip = await pg.evaluate(`(() => {
  const primary = (${PRIMARY_PROBE.toString()})()
  const chips = [...document.querySelectorAll('#storybook-root [data-slot="chip"]')]
  const isOn = (b) => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-checked') === 'true'
  const on = chips.find((b) => isOn(b) && !b.disabled), off = chips.find((b) => !isOn(b) && !b.disabled)
  if (!on || !off) return null
  const read = (b) => { const cs = getComputedStyle(b); return { state: b.getAttribute('data-state'), border: cs.borderTopColor, color: cs.color } }
  return { on: read(on), off: read(off), primary }
})()`)
await openOrBail('design-system-components-segmentedcontrol-設計規格--icon-only-matrix', '#storybook-root [role="radio"]')
m.segIcon = await pg.evaluate(`(() => {
  const primary = (${PRIMARY_PROBE.toString()})()
  const items = [...document.querySelectorAll('#storybook-root [role="radio"][aria-checked="true"]')]
    .filter((b) => !b.disabled && b.getAttribute('data-disabled') == null && !b.textContent.trim())
    .map((b) => { const cs = getComputedStyle(b); return { label: b.getAttribute('aria-label'), state: b.getAttribute('data-state'), color: cs.color, border: cs.borderTopColor } })
  return { items, primary }
})()`)
// G:停用 × 選中。同一套讀法套每一格;元素先標記再滑過(停用的元素 Playwright 的 hover() 不肯動,所以用真指標座標)
m.disabledOn = {}
for (const [name, id, root, mark] of DISABLED_ON) {
  await openOrBail(`design-system-components-${id}`, root)
  const read = (on) => pg.evaluate(([root, on, mark]) => {
    const isOn = (b) => ['aria-pressed', 'aria-checked', 'aria-selected'].some((a) => b.getAttribute(a) === 'true')
    const el = [...document.querySelectorAll(root)].find((b) => mark || isOn(b) === on); if (!el) return null
    if (mark) el.setAttribute(mark[0], on ? mark[1] : mark[2])
    el.scrollIntoView({ block: 'center' })
    const cs = getComputedStyle(el), r = el.getBoundingClientRect()
    return { v: [cs.color, cs.borderTopColor].join(' | '), x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, [root, on, mark])
  const d = {}
  for (const [key, on] of [['on', true], ['off', false]]) {
    await pg.mouse.move(0, 0); await settleAfterInteraction(pg, { frames: 20 })
    const a = await read(on); if (!a) continue
    d[key] = a.v; await pg.mouse.move(a.x, a.y); await settleAfterInteraction(pg, { frames: 20 }); d[`${key}Hover`] = (await read(on)).v
  }
  m.disabledOn[name] = d
}
// J:底線正中那一行,TabsList 底邊往上數第 2、第 1 個像素
const deadTabLine = async () => {
  const at = await pg.evaluate(() => { const t = document.querySelector('#storybook-root [role="tab"][aria-selected="true"]:disabled'); if (!t) return null
    t.scrollIntoView({ block: 'center' }); const r = t.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(t.closest('[role="tablist"]').getBoundingClientRect().bottom) } })
  if (!at) return null
  const png = PNG.sync.read(await pg.screenshot({ clip: { x: at.x, y: at.y - 2, width: 1, height: 2 } }))
  return [0, 1].map((i) => Math.round(0.299 * png.data[4 * i] + 0.587 * png.data[4 * i + 1] + 0.114 * png.data[4 * i + 2]))
}
m.deadTabLine = {}
for (const theme of ['light', 'dark']) {
  await openOrBail('design-system-components-tabs-設計規格--state-behavior', TOGGLES, theme); await pg.mouse.move(0, 0); await settleAfterInteraction(pg, { frames: 20 })
  m.deadTabLine[theme] = await deadTabLine()
  await pg.addStyleTag({ content: '[role="tab"]::after{border-bottom-width:0!important;transition:none!important}' }); await settleAfterInteraction(pg, { frames: 20 })
  if (judge({ ...GOOD, deadTabLine: { ...GOOD.deadTabLine, [theme]: await deadTabLine() } }).length === 0) await bail(`J 段把修法關掉仍量不出上下兩半的差別(${theme})`)
}
// H:換字直接改頁面上的字(不重新渲染),量的是同一個元素、同一個寬
m.clamped = {}
for (const [name, id, waitFor] of [['選單列', 'internal-menu-展示--row-content', '[role="presentation"]'], ['看板卡', 'components-appshell-展示--board-view-by-status', '[data-card-title]'], ['ItemContent', 'patterns-item-anatomy--reading-modes', 'span']]) {
  await openOrBail(`design-system-${id}`, `#storybook-root ${waitFor}`)
  m.clamped[name] = await pg.evaluate((long) => {
    const els = [...document.querySelectorAll('#storybook-root *')].filter((e) => getComputedStyle(e).webkitLineClamp !== 'none' && e.getClientRects().length)
    for (const e of els) e.textContent = long
    return els.map((e) => ({ clientW: e.clientWidth, scrollW: e.scrollWidth, clientH: e.clientHeight, scrollH: e.scrollHeight }))
  }, `https://files.example.com/2026Q4/${'purchase_order_export_'.repeat(12)}final.xlsx`)
}
// I:窄畫面(480)才放不下;一塊一塊換字、量完換回來
await pg.setViewportSize({ width: 480, height: 800 })
m.wrapped = {}
for (const [name, id, selector] of WRAPPED) {
  await openOrBail(`design-system-${id}`, selector.replace(' > *', ''))
  m.wrapped[name] = await pg.evaluate(({ selector, long }) => {
    const textOf = (e) => [...e.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.data.trim())
    const round = (n) => Math.round(n * 10) / 10
    return [...document.querySelectorAll(selector)].filter((e) => e.getClientRects().length && textOf(e)).map((e) => {
      const text = textOf(e), box = e.parentElement, before = text.data, page = document.documentElement.scrollWidth
      text.data = long
      const range = document.createRange(); range.selectNodeContents(text)
      // 外框自己可能被長字撐寬(置中的盒跟著內容寬),所以另外比會裁切的那一層;都沒有就比視窗
      let clip = box; while (clip && getComputedStyle(clip).overflowX === 'visible') clip = clip.parentElement
      const t = range.getBoundingClientRect(), b = box.getBoundingClientRect(), c = clip && clip !== document.body ? clip.getBoundingClientRect() : { left: 0, right: innerWidth }
      const got = { lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size, over: round(Math.max(t.right - Math.min(b.right, c.right), Math.max(b.left, c.left) - t.left)), pageGrew: document.documentElement.scrollWidth - page }
      text.data = before
      return got
    })
  }, { selector, long: `https://files.example.com/2026Q4/${'purchase_order_export_'.repeat(5)}final.xlsx` })
}
await pg.setViewportSize({ width: 1280, height: 800 })
// K:先真的打字送出,再把同一段字換進另外兩處
/** 一塊字:有字的每一行在第幾行、幾個空格沒有寬度、選取出來的字、橫向超出多少 */
const readKept = (selector, put) => pg.evaluate(({ selector, put }) => {
  const box = [...document.querySelectorAll(selector)].find((e) => e.getClientRects().length); if (!box) return null
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let text = walker.nextNode()
  while (text && !text.data.trim()) text = walker.nextNode()
  if (!text) return null
  if (put) text.data = put
  const range = document.createRange(), lineHeight = parseFloat(getComputedStyle(text.parentElement).lineHeight)
  const rectAt = (from, to) => { range.setStart(text, from); range.setEnd(text, to); return range.getBoundingClientRect() }
  const tops = ['one', 'two', 'three'].map((w) => { const i = text.data.indexOf(w); return rectAt(i, i + w.length).top })
  const spaces = [...text.data].map((c, i) => (c === ' ' ? rectAt(i, i + 1).width : null)).filter((w) => w !== null)
  range.selectNodeContents(text); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range); const copied = sel.toString(); sel.removeAllRanges()
  return { rows: tops.map((t) => Math.round((t - tops[0]) / lineHeight)), flatSpaces: spaces.filter((w) => w === 0).length, copied, over: box.scrollWidth - box.clientWidth }
}, { selector, put })
// 輸入盒總高(標準密度)順便量:有附件、沒附件各一次
const promptHeight = () => pg.$eval('[aria-label="訊息"]', (t) => t.parentElement.getBoundingClientRect().height)
m.prompt = {}
await openOrBail('design-system-components-agentpanel-展示--resizable-width', '[aria-label="訊息"]')
m.prompt.withFiles = await promptHeight()
await openOrBail('design-system-components-agentpanel-展示--new-conversation', 'textarea')
m.prompt.plain = await promptHeight()
// 空對話的說明提到「拖」時,把檔案拖到那一句上面要有人接(沒人接,瀏覽器會改成打開那個檔)
m.dropPromise = await pg.evaluate(() => {
  const line = [...document.querySelectorAll('[data-empty] *')].find((e) => !e.children.length && e.textContent.includes('拖'))
  return line && line.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true })) ? line.textContent : null
})
await pg.locator('textarea').first().click()
await pg.keyboard.type('one'); await pg.keyboard.press('Shift+Enter'); await pg.keyboard.type('two')
await pg.keyboard.insertText(KEPT_TEXT.slice('one\ntwo'.length)) // 貼上那一段
const typed = await pg.locator('textarea').first().inputValue()
if (typed !== KEPT_TEXT) await bail(`輸入盒裡的字 ${JSON.stringify(typed)} ≠ 要打的那一段`)
await pg.keyboard.press('Enter')
await settleAfterInteraction(pg, { frames: 30 })
const BUBBLE = '[data-probe="typed-bubble"]' // 送出後,對話裡直接裝著那段字的那一層
await pg.evaluate(() => {
  const walker = document.createTreeWalker(document.querySelector('[role="log"]') ?? document.createElement('i'), NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) if (walker.currentNode.data.includes('three')) { walker.currentNode.parentElement.dataset.probe = 'typed-bubble'; return }
})
if (!(await pg.$(BUBBLE))) await bail('送出後對話裡沒有那段字')
m.kept = { 我方氣泡: await readKept(BUBBLE) }
await pg.addStyleTag({ content: `${BUBBLE}{white-space:normal!important}` })
if (judge({ ...GOOD, kept: { ...GOOD.kept, 我方氣泡: { ...(await readKept(BUBBLE)), typed } } }).length === 0) await bail('K 段把氣泡的保留關掉仍量不出差別')
await openOrBail(ID, '[data-probe="agent-message"]')
m.agentRows = (await readKept('[data-probe="agent-message"] p', KEPT_TEXT))?.rows
await openOrBail('design-system-components-calendar-設計規格--detail-open', '[data-empty="false"]')
m.kept['InlineEdit 多行檢視'] = await readKept(WRAPPED.find(([name]) => name === 'InlineEdit')[2], KEPT_TEXT)
await openOrBail('design-system-components-textarea-設計規格--mode-matrix', '[data-field-mode="view"]')
m.kept['Textarea 檢視'] = await readKept('[data-field-mode="view"]', KEPT_TEXT)
for (const k of Object.values(m.kept)) if (k) k.typed = KEPT_TEXT
await br.close(); await sv.stop()
const bad = judge(m)
console.log(JSON.stringify(m))
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : '\n✓ 全部通過(泡泡不撐破、長檔名截斷 + Tooltip、短檔名不出 Tooltip;filter Chip 與 SegmentedControl 純圖示款選中記號 = on、色 = primary;停用時選中的跟沒選中的同色、滑過不變,分頁的灰底線上下同色;限行數的長網址有「…」;可換行的長網址折行、不超出;使用者打的多行字照原樣)')
process.exit(bad.length ? 1 : 0)
