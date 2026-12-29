#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// 分頁列直接拖曳排序(TabsList enableReorder,BL-061,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/Tabs/tabs.spec.md`「拖曳排序」;共用拖曳規則 `ds-canonical/references/drag-canonical.md`
// (invariant 2 無意圖不 commit / 6 指標與鍵盤都能完成 / 7「情境 → 鍵位」分頁列 / 8 拖曳中 Esc 只取消拖曳 / 9 念名稱 + 位置、永不念 id)。
// 量 Tabs 展示「分頁拖曳排序(量測用)」(test-only)六格,每格 data-tab-order = 產品持有的順序(onReorder 收到就改):
//   P 指標(on-pointer):點一下(不移動)只切分頁、不改順序;按住「清單」拖到「看板」上放開 → 清單排到第 3;
//     再按住「看板」拖到「本週到期」上、放開前按 Esc → 順序不變、念「已取消」。
//   K 鍵盤(on-keyboard,自動啟用):焦點在「清單」按 Ctrl+Shift+Page Down 兩下 → 第 2、第 3(每下念「…第 n 項，共 4 項」)、焦點與選中
//     都留在清單;Ctrl+Shift+Page Up 一下 → 回第 2(反向鍵即 undo);第一個分頁按 Ctrl+Shift+Page Up → 不動。
//     Enter / 空白鍵不被拖曳吃掉(keydown 沒被 preventDefault、不念「已提起」);操作說明念 Ctrl+Shift+Page Up / Down;全程不念 view-* id。
//   O 不開開關(off,**不傳** enableReorder = 產品預設):沒有拖曳操作說明、沒有播報區;同一套指標拖曳與 Ctrl+Shift+Page Down → 順序不變
//     (= 指標與鍵盤程序的對照組:預設翻成開時這一格會紅)。
//   S 溢出捲動(scroll):按住第一個分頁拖到捲動區右緣停住 → 捲動區自己往右捲(dnd-kit autoScroll)。
//   D 停用(disabled):拖停用的「行事曆」→ 順序不變、它沒有拖曳操作說明。
//   M 手動啟用(manual,activationMode="manual"):方向鍵把焦點移到沒選中的「行事曆」→ Enter 啟用它;→ 到「看板」按空白鍵啟用它;
//     Ctrl+Shift+Page Down → 看板排到第 4、選中與焦點仍是看板(2026-12-01 規格核對:修前 Enter / 空白鍵被 dnd-kit 鍵盤感測器吃掉,手動模式無法啟用分頁)。
//   F 目前的分頁被停用(tabs.spec.md「目前的分頁被停用時」;範例「目前的分頁被停用(量測用)」十三格,第一個分頁「一般」固定停用、選的是「帳單」):
//     一開始就停用 → 選「成員」、通知一次、帳單內容沒掛載過;分頁包在產品元件裡 → 照樣選「成員」;之後才停用 → 換到「成員」、通知一次,
//     從停用到換好之間沒有任何一個畫面停在帳單;焦點在分頁上 / 在內容裡 → 焦點到「成員」,焦點在別處 → 不搶;
//     焦點在內容打開的對話框裡、對話框跟著收掉 → 到「成員」;分頁放在對話框、側板裡,焦點在內容、停用晚一點才到(伺服器通知)→ 到「成員」,不停在浮層本身;「成員」同時停用 → 直接換到「整合」,只通知一次;React 嚴格模式也只通知一次;
//     整排停用 → 留在帳單、不通知、底線是灰的(= 停用前後不同色,而且等於 --border),恢復後照舊;受控 → 不換、不通知;產品接著自己換頁,焦點原本在停用的分頁 → 跟過去。
// 判定是純函式 judge;`--selftest` 跑判定表(每一條各一個錯形狀必紅、正確形狀必綠)。
//
// Run: `node scripts/gates/browser/tabs-reorder-invariant.mjs [--selftest]`(要 storybook-static)
//
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#拖曳排序 「**順序由產品持有**:放下且順序真的變了才呼叫 `onReorder(values)`」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#拖曳排序 「**選填開關、預設不開**:不傳 `enableReorder` = 不能拖」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#目前的分頁被停用時 「自動換到畫面上第一個可用的分頁」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#目前的分頁被停用時 「產品自己控制(傳 `value`)時不替產品換」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#目前的分頁被停用時 「整排都停用時留在原本那一頁,字與底線都變灰」
// @gate-contract
//   保證: TabsList 開了 enableReorder 的分頁列,指標拖曳與鍵盤(Ctrl+Shift+Page Up / Page Down 每按一下移一格)都能把分頁搬到別的位置
//         (onReorder 收到新順序)、點一下不移動只切分頁、Enter / 空白鍵照舊是分頁的啟用鍵(兩種 activationMode 同一組鍵,不被拖曳吃掉)、
//         指標拖曳中 Esc 只取消、播報念分頁名稱與位置不念 value、捲動模式拖到邊緣會自己捲、停用的分頁不能拖;
//         不傳開關的分頁列拖了、按了移動鍵都不會變、沒有任何拖曳接線。量的是畫面上的順序(產品收到的 onReorder)與真實的鍵盤 / 指標事件。
//   紅: --selftest 判定表:指標沒排到第 3 / 點一下改了順序 / Esc 改了順序或沒念已取消 / 鍵盤沒排到或沒念位置 / 焦點或選中跑掉 / 反向鍵不回 /
//       到頭還動 / Enter 或空白鍵被吃掉 / 手動模式 Enter 或空白鍵啟用不了 / 播報念 id / 操作說明沒念新鍵位 /
//       沒開開關卻變了順序或帶了接線 / 捲動模式沒捲 / 停用的被拖動 各自必紅;現況與 --selftest 兩面由夜間分道跑(scripts/lib/gate-selftest-meta.mjs)。
//       每次實跑另有一組真瀏覽器對照:同一套指標拖曳與移動鍵套在不傳開關的那一格(O),順序必須不變 —— 程序本身沒作用時 P / K 會紅、O 照綠,
//       兩格結果不同才代表程序真的有拖動到東西;把預設翻成開時 O 紅。
//   綠: 現行建置必綠;量不到分頁 / 播報區 / 捲動區(範例改了)= INSTRUMENT,不讀成通過;順序是放開 / 按鍵後等畫面穩定再讀,重跑結果相同。

import { join } from 'node:path'

const ORIGINAL = 'view-list,view-calendar,view-board,view-due'
const MOVED = 'view-calendar,view-board,view-list,view-due'
const AFTER1 = 'view-calendar,view-list,view-board,view-due'
const MANUAL_MOVED = 'view-list,view-calendar,view-due,view-board'

/** @returns {string[]} 違反的條(空 = 綠) */
export function judge(m) {
  const bad = []
  if (!m?.pointer || !m?.keyboard || !m?.off || !m?.scroll || !m?.disabled || !m?.manual || !m?.fallback) return ['INSTRUMENT:量不到某一格(範例改了?)']
  const { pointer: p, keyboard: k, off: o, scroll: s, disabled: d, manual: n } = m
  // F
  const f = m.fallback
  for (const [key, what] of [['initial', '一開始就停用'], ['wrapped', '分頁包在產品元件裡'], ['later', '之後才停用'], ['focusTab', '焦點在分頁上'], ['focusPanel', '焦點在內容裡'], ['focusOverlay', '焦點在內容打開的對話框裡'], ['strict', 'React 嚴格模式']]) {
    if (f[key].selected !== 'members') bad.push(`F ${what}:沒有換到第一個可用的「成員」(選中 = ${f[key].selected})`)
    if (f[key].changes !== 'members') bad.push(`F ${what}:沒有剛好通知一次換到「成員」(${f[key].changes || '沒通知'})`)
  }
  if (f.initial.mounted !== '0') bad.push(`F 一開始就停用:停用那一頁的內容掛載了 ${f.initial.mounted} 次`)
  if (f.later.badFrames !== 0) bad.push(`F 之後才停用:有 ${f.later.badFrames} 個畫面還停在停用的「帳單」`)
  if (!(f.later.frames > 0)) bad.push('INSTRUMENT:停用之後一個畫面都沒看到')
  if (f.later.focused === 'members') bad.push('F 焦點在別處,卻被搶到分頁上')
  if (f.both.selected !== 'integrations' || f.both.changes !== 'integrations') bad.push(`F 兩個同時停用:沒有一次換到「整合」(選中 ${f.both.selected}、通知 ${f.both.changes || '無'})`)
  if (f.follow.selected !== 'members' || f.follow.changes !== '' || f.follow.focused !== 'members') bad.push(`F 受控、產品自己換頁:焦點沒有跟到「成員」(選中 ${f.follow.selected}、通知 ${f.follow.changes || '無'}、焦點 ${f.follow.focused})`)
  for (const [key, what] of [['inDialog', '對話框'], ['inSheet', '側板']]) if (f[key].selected !== 'members') bad.push(`F 分頁在${what}裡:沒有換到「成員」(選中 = ${f[key].selected})`)
  for (const key of ['focusTab', 'focusPanel', 'focusOverlay', 'inDialog', 'inSheet']) if (f[key].focused !== 'members') bad.push(`F 焦點原本在停用的那一頁(${key}),沒有交給換到的分頁(焦點 = ${f[key].focused})`)
  if (f.all.selected !== 'billing' || f.all.changes !== '') bad.push(`F 整排停用:沒有留在原本那一頁(選中 ${f.all.selected}、通知 ${f.all.changes || '無'})`)
  if (f.all.line !== f.all.border || f.all.line === f.all.lineEnabled) bad.push(`F 整排停用:底線不是灰的(${f.all.line};--border ${f.all.border};可用時 ${f.all.lineEnabled})`)
  if (f.all.text !== f.all.textOther) bad.push(`F 整排停用:選中那顆的字沒有跟其他停用的一樣灰(${f.all.text};其他 ${f.all.textOther})`)
  if (f.controlled.selected !== 'billing' || f.controlled.changes !== '') bad.push(`F 受控:替產品換了頁(選中 ${f.controlled.selected}、通知 ${f.controlled.changes || '無'})`)
  // P
  if (p.clickOrder !== ORIGINAL) bad.push(`P 點一下(沒移動)就改了順序:${p.clickOrder}`)
  if (p.clickSelected !== 'view-board') bad.push(`P 點一下沒有切到被點的分頁(選中 = ${p.clickSelected})`)
  if (p.after !== MOVED) bad.push(`P 指標拖曳沒有把「清單」排到第 3:${p.after}`)
  if (p.cancelOrder !== MOVED) bad.push(`P 指標拖曳中按 Esc 後順序變了:${p.cancelOrder}`)
  if (!/已取消/u.test(p.cancelAnnounce ?? '')) bad.push(`P Esc 後沒有念「已取消」:「${p.cancelAnnounce}」`)
  // K
  if (k.step1 !== AFTER1) bad.push(`K Ctrl+Shift+Page Down 一下沒有把「清單」排到第 2:${k.step1}`)
  if (!/清單/u.test(k.step1Announce ?? '') || !/第 2 項，共 4 項/u.test(k.step1Announce ?? '')) bad.push(`K 第一下沒念名稱與位置:「${k.step1Announce}」`)
  if (k.step2 !== MOVED) bad.push(`K 第二下沒有排到第 3:${k.step2}`)
  if (!/第 3 項，共 4 項/u.test(k.step2Announce ?? '')) bad.push(`K 第二下沒念位置:「${k.step2Announce}」`)
  if (k.focusedAfter !== 'view-list' || k.selectedAfter !== 'view-list') bad.push(`K 移動後焦點 / 選中不在被搬的分頁(焦點 ${k.focusedAfter}、選中 ${k.selectedAfter})`)
  if (k.undo !== AFTER1) bad.push(`K Ctrl+Shift+Page Up 沒有退回一格(反向鍵即 undo):${k.undo}`)
  if (k.edgeOrder !== AFTER1) bad.push(`K 第一個分頁按 Ctrl+Shift+Page Up 還動了:${k.edgeOrder}`)
  if (k.enterPrevented !== false || k.spacePrevented !== false) bad.push(`K Enter / 空白鍵被拖曳吃掉了(keydown defaultPrevented:Enter ${k.enterPrevented}、空白 ${k.spacePrevented})`)
  if (/已提起/u.test(k.enterAnnounce ?? '')) bad.push(`K 按 Enter 開始了拖曳(念「${k.enterAnnounce}」)`)
  if (!k.instructions) bad.push('K 分頁的操作說明沒念 Ctrl+Shift+Page Up / Page Down')
  if ((k.heard ?? []).some((t) => /view-/u.test(t))) bad.push(`K 播報念了分頁的 value(內部 id):${k.heard.filter((t) => /view-/u.test(t)).join(' / ')}`)
  // O(對照:不傳開關)
  if (o.after !== ORIGINAL) bad.push(`O 沒開開關,指標拖了卻改了順序:${o.after}`)
  if (o.keyAfter !== ORIGINAL) bad.push(`O 沒開開關,按移動鍵卻改了順序:${o.keyAfter}`)
  if (o.instructions) bad.push('O 沒開開關的分頁卻帶了拖曳操作說明')
  if (o.liveRegion) bad.push('O 沒開開關卻有拖曳播報區(多了拖曳接線)')
  // S
  if (!s.canScroll) bad.push('INSTRUMENT:捲動那一格放得下(捲不動),量不到邊緣捲動')
  else if (!(s.scrollAfter > s.scrollBefore + 1)) bad.push(`S 拖到捲動區右緣停住,捲動區沒有自己捲(${s.scrollBefore} → ${s.scrollAfter})`)
  // D
  if (d.after !== ORIGINAL) bad.push(`D 停用的分頁被拖動了:${d.after}`)
  if (d.instructions) bad.push('D 停用的分頁帶了拖曳操作說明')
  // M
  if (n.focusedBeforeEnter !== 'view-calendar' || n.selectedBeforeEnter !== 'view-list') bad.push(`INSTRUMENT:手動啟用那一格沒有走到「焦點在沒選中的分頁」(焦點 ${n.focusedBeforeEnter}、選中 ${n.selectedBeforeEnter})`)
  else {
    if (n.selectedAfterEnter !== 'view-calendar') bad.push(`M 手動啟用時 Enter 啟用不了焦點所在的分頁(選中 = ${n.selectedAfterEnter})`)
    if (n.selectedAfterSpace !== 'view-board') bad.push(`M 手動啟用時空白鍵啟用不了焦點所在的分頁(選中 = ${n.selectedAfterSpace})`)
    if (n.after !== MANUAL_MOVED) bad.push(`M 手動啟用時 Ctrl+Shift+Page Down 沒有把「看板」排到第 4:${n.after}`)
    if (n.selectedAfterMove !== 'view-board' || n.focusedAfterMove !== 'view-board') bad.push(`M 移動後選中 / 焦點跑掉(選中 ${n.selectedAfterMove}、焦點 ${n.focusedAfterMove})`)
  }
  return bad
}

const GOOD = {
  pointer: { clickOrder: ORIGINAL, clickSelected: 'view-board', after: MOVED, cancelOrder: MOVED, cancelAnnounce: '已取消移動分頁『看板』，回到原位' },
  keyboard: {
    step1: AFTER1, step1Announce: '已移動分頁『清單』，第 2 項，共 4 項', step2: MOVED, step2Announce: '已移動分頁『清單』，第 3 項，共 4 項',
    focusedAfter: 'view-list', selectedAfter: 'view-list', undo: AFTER1, edgeOrder: AFTER1, enterPrevented: false, spacePrevented: false,
    enterAnnounce: '已移動分頁『清單』，第 2 項，共 4 項', instructions: true, heard: ['已移動分頁『清單』，第 2 項，共 4 項'],
  },
  off: { after: ORIGINAL, keyAfter: ORIGINAL, instructions: false, liveRegion: false },
  scroll: { canScroll: true, scrollBefore: 0, scrollAfter: 180 },
  disabled: { after: ORIGINAL, instructions: false },
  manual: {
    focusedBeforeEnter: 'view-calendar', selectedBeforeEnter: 'view-list', selectedAfterEnter: 'view-calendar', selectedAfterSpace: 'view-board',
    after: MANUAL_MOVED, selectedAfterMove: 'view-board', focusedAfterMove: 'view-board',
  },
  fallback: {
    initial: { selected: 'members', changes: 'members', mounted: '0', focused: null },
    wrapped: { selected: 'members', changes: 'members', focused: null },
    later: { selected: 'members', changes: 'members', focused: null, badFrames: 0, frames: 12 },
    focusTab: { selected: 'members', changes: 'members', focused: 'members' },
    focusPanel: { selected: 'members', changes: 'members', focused: 'members' },
    focusOverlay: { selected: 'members', changes: 'members', focused: 'members' },
    strict: { selected: 'members', changes: 'members' },
    inDialog: { selected: 'members', focused: 'members' },
    inSheet: { selected: 'members', focused: 'members' },
    both: { selected: 'integrations', changes: 'integrations' },
    follow: { selected: 'members', changes: '', focused: 'members' },
    all: { selected: 'billing', changes: '', line: 'gray', border: 'gray', lineEnabled: 'blue', text: 'fg-disabled', textOther: 'fg-disabled' },
    controlled: { selected: 'billing', changes: '' },
  },
}
const w = (part, patch) => ({ ...GOOD, [part]: { ...GOOD[part], ...patch } })
const TABLE = [
  ['正確形狀', GOOD, true],
  ['指標沒排到第 3', w('pointer', { after: ORIGINAL }), false],
  ['點一下就改了順序', w('pointer', { clickOrder: MOVED }), false],
  ['點一下沒切分頁', w('pointer', { clickSelected: 'view-list' }), false],
  ['指標拖曳 Esc 改了順序', w('pointer', { cancelOrder: ORIGINAL }), false],
  ['指標拖曳 Esc 沒念已取消', w('pointer', { cancelAnnounce: '' }), false],
  ['鍵盤第一下沒排到', w('keyboard', { step1: ORIGINAL }), false],
  ['鍵盤第一下沒念位置', w('keyboard', { step1Announce: '已移動分頁『清單』' }), false],
  ['鍵盤第二下沒排到', w('keyboard', { step2: AFTER1 }), false],
  ['鍵盤移動後焦點跑掉', w('keyboard', { focusedAfter: null }), false],
  ['鍵盤移動切走了選中', w('keyboard', { selectedAfter: 'view-calendar' }), false],
  ['反向鍵不回', w('keyboard', { undo: MOVED }), false],
  ['到頭還動', w('keyboard', { edgeOrder: ORIGINAL }), false],
  ['Enter 被拖曳吃掉', w('keyboard', { enterPrevented: true }), false],
  ['空白鍵被拖曳吃掉', w('keyboard', { spacePrevented: true }), false],
  ['Enter 開始了拖曳', w('keyboard', { enterAnnounce: '已提起分頁『清單』' }), false],
  ['操作說明沒念新鍵位', w('keyboard', { instructions: false }), false],
  ['播報念 id', w('keyboard', { heard: ['已移動分頁『view-list』'] }), false],
  ['沒開開關卻變了順序(指標)', w('off', { after: MOVED }), false],
  ['沒開開關卻變了順序(鍵盤)', w('off', { keyAfter: AFTER1 }), false],
  ['沒開開關卻有操作說明', w('off', { instructions: true }), false],
  ['沒開開關卻有播報區', w('off', { liveRegion: true }), false],
  ['捲動模式沒捲', w('scroll', { scrollAfter: 0 }), false],
  ['捲不動 = 量不到', w('scroll', { canScroll: false }), false],
  ['一開始停用沒換頁', w('fallback', { initial: { ...GOOD.fallback.initial, selected: 'billing' } }), false],
  ['一開始停用沒通知', w('fallback', { initial: { ...GOOD.fallback.initial, changes: '' } }), false],
  ['一開始停用卻掛載了停用的內容', w('fallback', { initial: { ...GOOD.fallback.initial, mounted: '1' } }), false],
  ['包在產品元件裡沒換頁', w('fallback', { wrapped: { ...GOOD.fallback.wrapped, selected: 'billing' } }), false],
  ['之後停用通知兩次', w('fallback', { later: { ...GOOD.fallback.later, changes: 'members,members' } }), false],
  ['之後停用閃一下', w('fallback', { later: { ...GOOD.fallback.later, badFrames: 1 } }), false],
  ['換頁搶了別處的焦點', w('fallback', { later: { ...GOOD.fallback.later, focused: 'members' } }), false],
  ['分頁上的焦點掉了', w('fallback', { focusTab: { ...GOOD.fallback.focusTab, focused: null } }), false],
  ['內容裡的焦點掉了', w('fallback', { focusPanel: { ...GOOD.fallback.focusPanel, focused: null } }), false],
  ['對話框裡的焦點掉了', w('fallback', { focusOverlay: { ...GOOD.fallback.focusOverlay, focused: null } }), false],
  ['分頁在對話框裡,焦點停在對話框本身', w('fallback', { inDialog: { ...GOOD.fallback.inDialog, focused: null } }), false],
  ['分頁在側板裡,焦點停在側板本身', w('fallback', { inSheet: { ...GOOD.fallback.inSheet, focused: null } }), false],
  ['嚴格模式通知兩次', w('fallback', { strict: { selected: 'members', changes: 'members,members' } }), false],
  ['兩個同時停用連跳', w('fallback', { both: { selected: 'integrations', changes: 'members,integrations' } }), false],
  ['受控時產品換頁焦點沒跟', w('fallback', { follow: { ...GOOD.fallback.follow, focused: null } }), false],
  ['整排停用底線還是主色', w('fallback', { all: { ...GOOD.fallback.all, line: 'blue' } }), false],
  ['整排停用底線不見', w('fallback', { all: { ...GOOD.fallback.all, line: 'none' } }), false],
  ['整排停用字沒變灰', w('fallback', { all: { ...GOOD.fallback.all, text: 'black' } }), false],
  ['整排停用卻換了頁', w('fallback', { all: { ...GOOD.fallback.all, selected: 'members' } }), false],
  ['受控卻替產品換頁', w('fallback', { controlled: { selected: 'members', changes: 'members' } }), false],
  ['停用的被拖動', w('disabled', { after: 'view-calendar,view-list,view-board,view-due' }), false],
  ['停用的帶操作說明', w('disabled', { instructions: true }), false],
  ['手動模式 Enter 啟用不了', w('manual', { selectedAfterEnter: 'view-list' }), false],
  ['手動模式空白鍵啟用不了', w('manual', { selectedAfterSpace: 'view-calendar' }), false],
  ['手動模式移動鍵沒排到', w('manual', { after: ORIGINAL }), false],
  ['手動模式移動後選中跑掉', w('manual', { selectedAfterMove: 'view-calendar' }), false],
  ['手動啟用那一格沒走到前置狀態 = 量不到', w('manual', { selectedBeforeEnter: 'view-calendar' }), false],
]
function selftest() {
  let f = 0
  for (const [name, m, want] of TABLE) {
    const pass = judge(m).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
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
const pg = await br.newPage({ viewport: { width: 1280, height: 900 } })
const ID = 'design-system-components-tabs-展示--reorder-contract'
const done = async (code) => { await br.close(); await sv.stop(); process.exit(code) }
try { await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(ID)}&viewMode=story`, { waitFor: '[data-reorder-case="manual"] [role="tab"]', settleFrames: 10, notFound: sv.notFound }) }
catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; console.error(`✗ INSTRUMENT-FAIL ${e.message}`); await done(1) }

const sec = (c) => `[data-reorder-case="${c}"]`
const settle = () => settleAfterInteraction(pg, { frames: 8 })
const order = (c) => pg.getAttribute(sec(c), 'data-tab-order')
const tab = (c, value) => pg.locator(`${sec(c)} [role="tab"][id$="-trigger-${value}"]`)
const selected = (c) => pg.evaluate((s) => document.querySelector(`${s} [role="tab"][aria-selected="true"]`)?.id.replace(/^.*-trigger-/u, '') ?? null, sec(c))
const focused = () => pg.evaluate(() => (document.activeElement?.getAttribute('role') === 'tab' ? document.activeElement.id.replace(/^.*-trigger-/u, '') : null))
const announce = (c) => pg.evaluate((s) => document.querySelector(`${s} [data-drag-live-region]`)?.textContent ?? '', sec(c))
const hasLiveRegion = (c) => pg.evaluate((s) => !!document.querySelector(`${s} [data-drag-live-region]`), sec(c))
/** 這個分頁 aria-describedby 指到的字;`re` 給了就回傳「有沒有一段符合」 */
const describedText = (c, value) => tab(c, value).evaluate((el) => (el.getAttribute('aria-describedby') ?? '').split(/\s+/u).filter(Boolean)
  .map((id) => document.getElementById(id)?.textContent ?? '').join(' / '))
const center = async (loc) => { const b = await loc.boundingBox(); if (!b) throw new Error('量不到分頁位置'); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
/** 指標拖曳:按住 → 先移 12px(過 8px 啟動門檻)→ 分段移到目標中心(不放開) */
async function pointerDrag(from, to, { hold = 0 } = {}) {
  await pg.mouse.move(from.x, from.y)
  await pg.mouse.down()
  await pg.mouse.move(from.x + 12, from.y, { steps: 4 })
  await pg.mouse.move(to.x, to.y, { steps: 16 })
  if (hold) await pg.waitForTimeout(hold) // 固定等待:停在邊緣多久就是被驗的條件(自動捲動)
  await settle()
}
// keydown 冒泡到 window 時有沒有被 preventDefault(React 與 dnd-kit 的處理都在這之前跑完)
await pg.evaluate(() => { window.__keys = []; window.addEventListener('keydown', (e) => { window.__keys.push({ key: e.key, prevented: e.defaultPrevented }) }) })
const lastKeyPrevented = () => pg.evaluate(() => window.__keys.at(-1)?.prevented ?? null)
const MOVE_RIGHT = 'Control+Shift+PageDown'
const MOVE_LEFT = 'Control+Shift+PageUp'
const heard = []

const m = {}
try {
  // P
  await tab('on-pointer', 'view-board').click()
  await settle()
  const clickOrder = await order('on-pointer')
  const clickSelected = await selected('on-pointer')
  await pointerDrag(await center(tab('on-pointer', 'view-list')), await center(tab('on-pointer', 'view-board')))
  await pg.mouse.up(); await settle()
  const after = await order('on-pointer')
  // 再拖一次、放開前按 Esc:只取消拖曳
  await pointerDrag(await center(tab('on-pointer', 'view-board')), await center(tab('on-pointer', 'view-due')))
  await pg.keyboard.press('Escape'); await settle()
  await pg.mouse.up(); await settle()
  m.pointer = { clickOrder, clickSelected, after, cancelOrder: await order('on-pointer'), cancelAnnounce: await announce('on-pointer') }

  // K(自動啟用)
  await tab('on-keyboard', 'view-list').focus()
  await pg.keyboard.press('Enter'); await settle()
  const enterPrevented = await lastKeyPrevented()
  const enterAnnounce = await announce('on-keyboard')
  await pg.keyboard.press(' '); await settle()
  const spacePrevented = await lastKeyPrevented()
  await pg.keyboard.press(MOVE_RIGHT); await settle()
  const step1 = await order('on-keyboard'); const step1Announce = await announce('on-keyboard'); heard.push(step1Announce)
  await pg.keyboard.press(MOVE_RIGHT); await settle()
  const step2 = await order('on-keyboard'); const step2Announce = await announce('on-keyboard'); heard.push(step2Announce)
  const focusedAfter = await focused()
  const selectedAfter = await selected('on-keyboard')
  await pg.keyboard.press(MOVE_LEFT); await settle()
  const undo = await order('on-keyboard'); heard.push(await announce('on-keyboard'))
  await tab('on-keyboard', 'view-calendar').focus()
  await pg.keyboard.press(MOVE_LEFT); await settle()
  const edgeOrder = await order('on-keyboard')
  m.keyboard = {
    step1, step1Announce, step2, step2Announce, focusedAfter, selectedAfter, undo, edgeOrder, enterPrevented, spacePrevented, enterAnnounce, heard,
    instructions: /Ctrl\+Shift\+Page Up/u.test(await describedText('on-keyboard', 'view-board')) && /Ctrl\+Shift\+Page Down/u.test(await describedText('on-keyboard', 'view-board')),
  }

  // O(對照:不傳開關,同一套指標拖曳與移動鍵)
  const offInstructions = /提起|Ctrl\+Shift/u.test(await describedText('off', 'view-list'))
  await pointerDrag(await center(tab('off', 'view-list')), await center(tab('off', 'view-board')))
  await pg.mouse.up(); await settle()
  const offAfter = await order('off')
  await tab('off', 'view-list').focus()
  await pg.keyboard.press(MOVE_RIGHT); await settle()
  m.off = { after: offAfter, keyAfter: await order('off'), instructions: offInstructions, liveRegion: await hasLiveRegion('off') }

  // S:捲動區 = tablist 的父層(overflow-x: auto)
  const scroller = pg.locator(`${sec('scroll')} [data-slot="tabs-list"]`).locator('xpath=..')
  const geo = await scroller.evaluate((el) => { const r = el.getBoundingClientRect(); return { right: r.right, canScroll: el.scrollWidth > el.clientWidth + 1, scrollLeft: el.scrollLeft } })
  const first = await center(tab('scroll', 'view-list'))
  await pointerDrag(first, { x: geo.right - 6, y: first.y }, { hold: 900 })
  const scrollAfter = await scroller.evaluate((el) => el.scrollLeft)
  await pg.mouse.up(); await settle()
  m.scroll = { canScroll: geo.canScroll, scrollBefore: geo.scrollLeft, scrollAfter }

  // D
  const disabledInstructions = /提起|Ctrl\+Shift/u.test(await describedText('disabled', 'view-calendar'))
  await pointerDrag(await center(tab('disabled', 'view-calendar')), await center(tab('disabled', 'view-due')))
  await pg.mouse.up(); await settle()
  m.disabled = { after: await order('disabled'), instructions: disabledInstructions }

  // M:activationMode="manual"
  await tab('manual', 'view-list').focus()
  await pg.keyboard.press('ArrowRight'); await settle()
  const focusedBeforeEnter = await focused()
  const selectedBeforeEnter = await selected('manual')
  await pg.keyboard.press('Enter'); await settle()
  const selectedAfterEnter = await selected('manual')
  await pg.keyboard.press('ArrowRight'); await settle()
  await pg.keyboard.press(' '); await settle()
  const selectedAfterSpace = await selected('manual')
  await pg.keyboard.press(MOVE_RIGHT); await settle()
  m.manual = {
    focusedBeforeEnter, selectedBeforeEnter, selectedAfterEnter, selectedAfterSpace,
    after: await order('manual'), selectedAfterMove: await selected('manual'), focusedAfterMove: await focused(),
  }

  // F:目前的分頁被停用(另一則範例)
  await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent('design-system-components-tabs-展示--disabled-contract')}&viewMode=story`, { waitFor: '[data-disabled-case="controlled"] [role="tab"]', settleFrames: 10, notFound: sv.notFound })
  const box = (c) => `[data-disabled-case="${c}"]`
  const inCase = (c) => pg.locator(box(c))
  const readCase = async (c) => ({ ...await inCase(c).evaluate((el) => ({
    selected: el.querySelector('[role="tab"][aria-selected="true"]')?.id.replace(/^.*-trigger-/u, '') ?? null, changes: el.dataset.changes ?? '', mounted: el.dataset.billingMounted,
  })), focused: await focused() })
  const line = (c) => inCase(c).evaluate((el) => {
    const on = el.querySelector('[role="tab"][aria-selected="true"]'), other = el.querySelector('[role="tab"][aria-selected="false"]')
    const probe = el.appendChild(document.createElement('i')); probe.style.backgroundColor = 'var(--border)'
    const border = getComputedStyle(probe).backgroundColor; probe.remove()
    return { line: getComputedStyle(on, '::after').backgroundColor, border, text: getComputedStyle(on).color, textOther: getComputedStyle(other).color }
  })
  const fallback = { initial: await readCase('initial'), wrapped: await readCase('wrapped'), strict: await readCase('strict'), controlled: await readCase('controlled') }
  // 之後才停用:按外面的鈕;從停用起逐個畫面看選中的是不是還停在帳單
  await inCase('later').evaluate((el) => {
    window.__frames = { bad: 0, all: 0 }
    const look = () => {
      const billing = el.querySelector('[role="tab"][id$="-trigger-billing"]')
      if (billing.disabled) { window.__frames.all++; if (billing.getAttribute('aria-selected') === 'true') window.__frames.bad++ }
      if (window.__frames.all < 12) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await inCase('later').getByRole('button', { name: '切換停用' }).click()
  await pg.waitForFunction(() => window.__frames.all >= 12)
  const frames = await pg.evaluate(() => window.__frames)
  fallback.later = { ...await readCase('later'), badFrames: frames.bad, frames: frames.all }
  // 焦點在分頁上:用程式按外面的鈕,焦點不離開分頁
  await inCase('focus-tab').locator('[role="tab"][id$="-trigger-billing"]').focus()
  await inCase('focus-tab').getByRole('button', { name: '切換停用' }).evaluate((el) => el.click()); await settle()
  fallback.focusTab = await readCase('focus-tab')
  await inCase('focus-panel').getByRole('button', { name: '放棄帳單權限' }).focus()
  await pg.keyboard.press('Enter'); await settle()
  fallback.focusPanel = await readCase('focus-panel')
  await inCase('focus-overlay').getByRole('button', { name: '轉移帳單' }).click()
  await pg.getByRole('dialog').getByRole('button', { name: '轉移', exact: true }).focus()
  await pg.keyboard.press('Enter')
  await settle()
  fallback.focusOverlay = await readCase('focus-overlay')
  // 沒換頁時對話框不會跟著收:關掉它,後面幾格才量得下去
  if (await pg.getByRole('dialog').count()) { await pg.keyboard.press('Escape'); await pg.getByRole('dialog').waitFor({ state: 'detached' }) }
  for (const [key, id, open] of [['inDialog', 'in-dialog', '在對話框開啟設定'], ['inSheet', 'in-sheet', '在側板開啟設定']]) {
    await pg.getByRole('button', { name: open }).click()
    // 等浮層開好:它的焦點圈還沒作用時,內容卸載後焦點不會被它接走,量不到這一格要防的事。焦點已經在浮層裡 = 焦點圈作用了
    await inCase(id).waitFor(); await pg.waitForFunction((s) => document.querySelector(s)?.closest('[role="dialog"]')?.contains(document.activeElement), box(id)); await settle()
    await inCase(id).getByLabel('帳單備註').focus()
    await inCase(id).getByRole('button', { name: '切換停用' }).evaluate((el) => el.click()); await inCase(id).locator('[role="tab"][id$="-trigger-billing"][disabled]').waitFor(); await settle()
    fallback[key] = await readCase(id)
    await pg.keyboard.press('Escape'); await inCase(id).waitFor({ state: 'detached' })
  }
  await inCase('both').getByRole('button', { name: '切換停用' }).click(); await settle()
  fallback.both = await readCase('both')
  await inCase('controlled-follow').locator('[role="tab"][id$="-trigger-billing"]').focus()
  await inCase('controlled-follow').getByRole('button', { name: '切換停用' }).evaluate((el) => el.click()); await settle()
  await inCase('controlled-follow').getByRole('button', { name: '產品換到成員' }).evaluate((el) => el.click()); await settle()
  fallback.follow = await readCase('controlled-follow')
  fallback.all = { ...await readCase('all'), ...await line('all') }
  await inCase('all').getByRole('button', { name: '切換停用' }).click(); await settle()
  fallback.all.lineEnabled = (await line('all')).line
  m.fallback = fallback
} catch (e) {
  console.error(`✗ INSTRUMENT-FAIL 量測中斷:${String(e?.message ?? e).split('\n')[0]}`)
  await done(1)
}

const bad = judge(m)
console.log(JSON.stringify(m, null, 1))
if (bad.length) {
  console.error(`✗ tabs-reorder-invariant ${bad.length} 條(tabs.spec.md「拖曳排序」;packages/design-system/src/components/Tabs/tabs-reorder.tsx / tabs.tsx):`)
  for (const b of bad) console.error(`   - ${b}`)
  await done(1)
}
console.log('✓ tabs-reorder-invariant:指標 / Esc / 鍵盤移動鍵 / Enter 與空白鍵照舊啟用 / 播報 / 邊緣捲動 / 停用 / 手動啟用 / 不傳開關的對照 / 目前的分頁被停用 全符合')
await done(0)
