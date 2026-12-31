#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: dropdown-menu-keyboard-invariant 的純判定(judgeEscStep / judgeTabOut / judgeFabReturn / judgeSwitchRow / judgeRowToggle / judgeOwnElementRow / judgeOwnElementPress / judgeFunctionStyled / judgeDisabledOwnElement)分得出 pass / fail / instrument 三種結論,
 *         量不到(null / undefined / NaN / 焦點身分不明)一律回 instrument,不會被讀成通過或失敗
 *   紅: 舊行為的每一格(Esc 一次全關、Tab 被擋選單不動、點外面後焦點被搶回浮鈕、焦點掉到 body)都必須判 fail,
 *       量不到的每一格都必須判 instrument;任一格不符 → exit 1;寫錯情境(未知的關法)必須丟錯
 *   綠: 正確行為的每一格判 pass;純函式、不開瀏覽器、不讀時間,重複跑結果相同
 *
 * dropdown-menu-keyboard-invariant 的純判定表(不開瀏覽器;待辦總帳 B10 / B11)。
 * 每一支判定都有兩面對照(該 pass 的一格、該 fail 的一格),外加「沒量到」那幾格 ——
 * 量不到必須回 'instrument',不得被讀成 pass 或 fail(M37 第八個形狀:沒觀察到 ≠ 沒發生)。
 */
import assert from 'node:assert/strict'
import { judgeChipGroupDisabledMenu, judgeChipSingleMenu, judgeChipSinglePick, judgeDisabledOwnElement, judgeEscStep, judgeFabReturn, judgeFunctionStyled, judgeItemRemoval, judgeKeptOpen, judgeMenuShrink, judgeOpeningPress, judgePickedClosed, judgeQuickReturn, judgeOwnElementPress, judgeOwnElementRow, judgeRowToggle, judgeSwitchRow, judgeTabOut } from '../../../gates/browser/dropdown-menu-keyboard-invariant.mjs'

/** 開關列契約全對的一格(其餘格各改一個欄位) */
const SW_OK = { role: 'menuitemcheckbox', ariaChecked: 'false', switchState: 'unchecked', switchHidden: true, switchFocused: false, switchAfterLabel: true, endGap: 12, endGapMax: 13 }

/** 選單裡一列一般項目量到的樣子(其餘格各改一個欄位) */
const ROW_OK = { role: 'menuitem', text: '設定', left: 9, width: 206, height: 32, textLeft: 12, textTop: 6.9, hover: '反白 底 灰 框 無' }

/** 焦點那一項被拿掉:該接的都接到(其餘格各改一個欄位) */
const REMOVED_OK = { before: '複製連結', from: '複製連結', frames: ['刪除檔案', '刪除檔案'], down: '封存', expected: { to: '刪除檔案', down: '封存' } }

/** 打開選單的那一下放開:沒選到、留著(其餘格各改一個欄位) */
const PRESS_OK = { under: true, picked: 0, openAfter: 1, expected: { picked: 0, openAfter: 1 } }

const cases = [
  // ── 打開選單的那一下放開 ──
  ['開著時變矮:還看得到', judgeMenuShrink({ before: -168, after: 0, moved: 227 }), 'pass'],
  ['開著時變矮:落在外面', judgeMenuShrink({ before: -168, after: 227, moved: 0 }), 'fail'],
  ['開著時變矮:看得到,但換成別項', judgeMenuShrink({ before: -168, after: 0, moved: 227, same: false }), 'fail'],
  ['開著時變矮:自己捲走,沒被拉回', judgeMenuShrink({ before: 107, after: 227, moved: 0, away: true }), 'pass'],
  ['開著時變矮:自己捲走,被拉回', judgeMenuShrink({ before: 107, after: 0, moved: 227, away: true }), 'fail'],
  ['開著時變矮:變矮前就看不到,不是自己捲走的', judgeMenuShrink({ before: 12, after: 0, moved: 5 }), 'instrument'],
  ['開著時變矮:說捲走了,其實還看得到', judgeMenuShrink({ before: -4, after: 0, moved: 0, away: true }), 'instrument'],
  ['開著時變矮:沒讀到目前那一項', judgeMenuShrink({ before: undefined, after: undefined, moved: NaN }), 'instrument'],
  ['打開選單的那一下放開:沒選到、選單留著', judgeOpeningPress(PRESS_OK), 'pass'],
  ['打開選單的那一下放開:選到指標底下那一項', judgeOpeningPress({ ...PRESS_OK, picked: 1, openAfter: 0 }), 'fail'],
  ['打開選單的那一下放開:沒選到但選單收了', judgeOpeningPress({ ...PRESS_OK, openAfter: 0 }), 'fail'],
  ['打開選單的那一下放開:按住拖過去卻沒選到', judgeOpeningPress({ ...PRESS_OK, expected: { picked: 1, openAfter: 0 } }), 'fail'],
  ['打開選單的那一下放開:選單沒蓋住指標', judgeOpeningPress({ ...PRESS_OK, under: false }), 'instrument'],
  ['打開選單的那一下放開:沒讀到選了幾項', judgeOpeningPress({ ...PRESS_OK, picked: undefined }), 'instrument'],
  // ── 淡出中又打開、馬上再收起 ──
  ['馬上再收起:收起那一刻就回觸發鈕', judgeQuickReturn({ opened: true, fading: true, at: '觸發鈕' }), 'pass'],
  ['馬上再收起:焦點還在淡出中的選單裡', judgeQuickReturn({ opened: true, fading: true, at: '淡出中的選單' }), 'fail'],
  ['馬上再收起:收起前焦點不在選單裡', judgeQuickReturn({ opened: false, fading: true, at: '觸發鈕' }), 'instrument'],
  ['馬上再收起:收起後已經不在淡出', judgeQuickReturn({ opened: true, fading: false, at: '觸發鈕' }), 'instrument'],
  // ── 焦點那一項被拿掉 ──
  ['焦點那一項被拿掉:接到下一項、↓ 走得動', judgeItemRemoval(REMOVED_OK), 'pass'],
  ['焦點那一項被拿掉:掉到頁面', judgeItemRemoval({ ...REMOVED_OK, frames: ['頁面', '頁面'], down: '頁面' }), 'fail'],
  ['焦點那一項被拿掉:晚一格才接到', judgeItemRemoval({ ...REMOVED_OK, frames: ['頁面', '刪除檔案'] }), 'fail'],
  ['焦點那一項被拿掉:接到了、↓ 走錯項', judgeItemRemoval({ ...REMOVED_OK, down: '預覽' }), 'fail'],
  ['焦點那一項被拿掉:拿掉之前焦點不在那一項', judgeItemRemoval({ ...REMOVED_OK, before: '預覽' }), 'instrument'],
  ['焦點那一項被拿掉:一格都沒讀到', judgeItemRemoval({ ...REMOVED_OK, frames: [] }), 'instrument'],
  // ── 選單項是使用端的元素(asChild)──
  ['asChild 按下去:動作一次、onSelect 一次、選單關', judgeOwnElementPress({ ran: 1, selected: 1, openAfter: 0 }), 'pass'],
  ['asChild 按下去:方向鍵走不到,什麼都沒跑', judgeOwnElementPress({ ran: 0, selected: 0, openAfter: 1 }), 'fail'],
  ['asChild 按下去:只關選單,沒替它按', judgeOwnElementPress({ ran: 0, selected: 1, openAfter: 0 }), 'fail'],
  ['asChild 按下去:onSelect 跑兩次', judgeOwnElementPress({ ran: 1, selected: 2, openAfter: 0 }), 'fail'],
  ['asChild 按下去:選單沒關', judgeOwnElementPress({ ran: 1, selected: 1, openAfter: 1 }), 'fail'],
  ['asChild 按下去:沒量到', judgeOwnElementPress({ ran: 1, selected: undefined, openAfter: 0 }), 'instrument'],
  ['asChild 樣式是函式:兩個都套用', judgeFunctionStyled({ weight: '700', spacing: '2px' }), 'pass'],
  ['asChild 樣式是函式:className 沒套用', judgeFunctionStyled({ weight: '400', spacing: '2px' }), 'fail'],
  ['asChild 樣式是函式:style 沒套用', judgeFunctionStyled({ weight: '700', spacing: 'normal' }), 'fail'],
  ['asChild 樣式是函式:那一列不在', judgeFunctionStyled({}), 'instrument'],
  ['asChild 列:跟一般項目一樣', judgeOwnElementRow({ plain: ROW_OK, row: { ...ROW_OK, width: 206.3 } }), 'pass'],
  ['asChild 列:<button> 縮成字的寬', judgeOwnElementRow({ plain: ROW_OK, row: { ...ROW_OK, width: 52 } }), 'fail'],
  ['asChild 列:字貼著左邊、列變矮', judgeOwnElementRow({ plain: ROW_OK, row: { ...ROW_OK, height: 21, textLeft: 0 } }), 'fail'],
  ['asChild 列:字不見了', judgeOwnElementRow({ plain: ROW_OK, row: { ...ROW_OK, text: '', textLeft: null, textTop: null } }), 'fail'],
  ['asChild 列:滑鼠滑過時多一圈鍵盤框', judgeOwnElementRow({ plain: ROW_OK, row: { ...ROW_OK, hover: '反白 底 灰 框 2px solid' } }), 'fail'],
  ['asChild 列:選單裡沒有這一列', judgeOwnElementRow({ plain: ROW_OK, row: null }), 'fail'],
  ['asChild 列:一般項目自己量不到', judgeOwnElementRow({ plain: { ...ROW_OK, textLeft: null }, row: ROW_OK }), 'instrument'],
  ['asChild 停用:都沒跑、選單開著', judgeDisabledOwnElement({ ranDisabled: 0, openAfter: 1, ranEnabled: 1 }), 'pass'],
  ['asChild 停用:Enter 跑了元素自己的 onClick', judgeDisabledOwnElement({ ranDisabled: 1, openAfter: 1, ranEnabled: 1 }), 'fail'],
  ['asChild 停用:選單被關掉', judgeDisabledOwnElement({ ranDisabled: 0, openAfter: 0, ranEnabled: 1 }), 'fail'],
  ['asChild 停用:沒停用的那一顆也沒跑(沒有眼睛)', judgeDisabledOwnElement({ ranDisabled: 0, openAfter: 1, ranEnabled: 0 }), 'instrument'],
  // ── Esc 一步:少一層 + 焦點在上一層那一項 ──
  ['Esc:3 → 2 層、焦點在上一層那一項', judgeEscStep({ openBefore: 3, openAfter: 2, activeText: '行動 App 改版', expectedText: '行動 App 改版' }), 'pass'],
  ['Esc:舊行為一次全關(3 → 0)', judgeEscStep({ openBefore: 3, openAfter: 0, activeText: '更多動作', expectedText: '行動 App 改版' }), 'fail'],
  ['Esc:層數對、焦點錯', judgeEscStep({ openBefore: 2, openAfter: 1, activeText: '複製連結', expectedText: '移動到' }), 'fail'],
  ['Esc:什麼都沒關(2 → 2)', judgeEscStep({ openBefore: 2, openAfter: 2, activeText: '移動到', expectedText: '移動到' }), 'fail'],
  ['Esc:層數量不到', judgeEscStep({ openBefore: 3, openAfter: null, activeText: '行動 App 改版', expectedText: '行動 App 改版' }), 'instrument'],
  ['Esc:焦點量不到', judgeEscStep({ openBefore: 3, openAfter: 2, activeText: null, expectedText: '行動 App 改版' }), 'instrument'],
  ['Esc:起始層數量不到(NaN)', judgeEscStep({ openBefore: Number.NaN, openAfter: 2, activeText: 'x', expectedText: 'x' }), 'instrument'],
  // ── Tab 離開:全關 + 落點 = 關著時按同一鍵的落點 ──
  ['Tab:全關、落點一致', judgeTabOut({ openAfter: 0, activeKey: 'BUTTON||分享', expectedKey: 'BUTTON||分享' }), 'pass'],
  ['Tab:舊行為選單不動', judgeTabOut({ openAfter: 3, activeKey: 'DIV||待辦', expectedKey: 'BUTTON||分享' }), 'fail'],
  ['Tab:關了但焦點掉到別處(例:頁尾)', judgeTabOut({ openAfter: 0, activeKey: 'BUTTON||頁尾', expectedKey: 'BUTTON||分享' }), 'fail'],
  ['Tab:焦點掉到 body(量到了,是產品失敗)', judgeTabOut({ openAfter: 0, activeKey: 'BODY', expectedKey: 'BUTTON||分享' }), 'fail'],
  ['Tab:焦點量不到(null)', judgeTabOut({ openAfter: 0, activeKey: null, expectedKey: 'BUTTON||分享' }), 'instrument'],
  ['Tab:關著時按 Tab 沒有落點(答案本身量不到)', judgeTabOut({ openAfter: 0, activeKey: 'BUTTON||分享', expectedKey: null }), 'instrument'],
  // ── 頁面邊緣:關著時按 Tab 會離開文件('BODY')→ 正本:焦點留在觸發點(keyboard-model-canonical.md「彈出框開著時按 Tab」;X20)──
  ['Tab 頁面邊緣:全關、焦點留在觸發鈕', judgeTabOut({ openAfter: 0, activeKey: 'BUTTON|開啟智慧代理|', expectedKey: 'BODY', triggerKey: 'BUTTON|開啟智慧代理|' }), 'pass'],
  ['Tab 頁面邊緣:焦點掉到 body(焦點遺失)', judgeTabOut({ openAfter: 0, activeKey: 'BODY', expectedKey: 'BODY', triggerKey: 'BUTTON|開啟智慧代理|' }), 'fail'],
  ['Tab 頁面邊緣:舊行為選單不動', judgeTabOut({ openAfter: 1, activeKey: 'DIV||開新對話', expectedKey: 'BODY', triggerKey: 'BUTTON|開啟智慧代理|' }), 'fail'],
  ['Tab 頁面邊緣:焦點跑到頁首某處', judgeTabOut({ openAfter: 0, activeKey: 'BUTTON||頁首', expectedKey: 'BODY', triggerKey: 'BUTTON|開啟智慧代理|' }), 'fail'],
  ['Tab 頁面邊緣:觸發鈕身分量不到', judgeTabOut({ openAfter: 0, activeKey: 'BUTTON|開啟智慧代理|', expectedKey: 'BODY', triggerKey: null }), 'instrument'],
  ['Tab 非邊緣:triggerKey 不影響判定(落點仍是下一站)', judgeTabOut({ openAfter: 0, activeKey: 'BUTTON||更多動作', expectedKey: 'BUTTON||分享', triggerKey: 'BUTTON||更多動作' }), 'fail'],
  // ── 浮鈕選單關閉後焦點 ──
  ['浮鈕 Esc → 回浮鈕', judgeFabReturn({ how: 'escape', openAfter: 0, focusOnFab: true }), 'pass'],
  ['浮鈕 Esc → 沒回浮鈕', judgeFabReturn({ how: 'escape', openAfter: 0, focusOnFab: false }), 'fail'],
  ['浮鈕點外面 → 不被搶回', judgeFabReturn({ how: 'outside', openAfter: 0, focusOnFab: false }), 'pass'],
  ['浮鈕點外面 → 舊行為搶回浮鈕', judgeFabReturn({ how: 'outside', openAfter: 0, focusOnFab: true }), 'fail'],
  ['浮鈕點外面 → 選單沒關', judgeFabReturn({ how: 'outside', openAfter: 1, focusOnFab: false }), 'fail'],
  ['浮鈕:焦點身分量不到', judgeFabReturn({ how: 'outside', openAfter: 0, focusOnFab: undefined }), 'instrument'],
  // ── 開關外觀的項目(indicator="switch",2026-11-27 H41):整列 = menuitemcheckbox,列尾開關只是畫面 ──
  ['開關列:契約全對', judgeSwitchRow(SW_OK), 'pass'],
  ['開關列:整列不是 menuitemcheckbox(例:menuitem)', judgeSwitchRow({ ...SW_OK, role: 'menuitem' }), 'fail'],
  ['開關列:開關狀態跟整列不一致', judgeSwitchRow({ ...SW_OK, switchState: 'checked' }), 'fail'],
  ['開關列:舊寫法 —— 開關還在無障礙樹裡', judgeSwitchRow({ ...SW_OK, switchHidden: false }), 'fail'],
  ['開關列:舊寫法 —— 開關拿得到焦點', judgeSwitchRow({ ...SW_OK, switchFocused: true }), 'fail'],
  ['開關列:開關不在字的右邊', judgeSwitchRow({ ...SW_OK, switchAfterLabel: false }), 'fail'],
  ['開關列:開關離列右緣超過右內距(沒貼列尾)', judgeSwitchRow({ ...SW_OK, endGap: 40 }), 'fail'],
  ['開關列:aria-checked 不是 true / false', judgeSwitchRow({ ...SW_OK, ariaChecked: 'mixed' }), 'fail'],
  ['開關列:開關元素量不到(null)', judgeSwitchRow({ ...SW_OK, switchState: null }), 'instrument'],
  ['開關列:位置量不到(NaN)', judgeSwitchRow({ ...SW_OK, endGap: Number.NaN }), 'instrument'],
  ['開關列:可否聚焦沒量到', judgeSwitchRow({ ...SW_OK, switchFocused: undefined }), 'instrument'],
  ['整列切換:翻面、選單開著、開關跟著翻', judgeRowToggle({ before: 'false', after: 'true', openAfter: 1, switchStateAfter: 'checked' }), 'pass'],
  ['整列切換:沒翻面(鍵盤 / 點擊被吞)', judgeRowToggle({ before: 'false', after: 'false', openAfter: 1, switchStateAfter: 'unchecked' }), 'fail'],
  ['整列切換:翻了但選單關了(當成一般動作項)', judgeRowToggle({ before: 'false', after: 'true', openAfter: 0, switchStateAfter: 'checked' }), 'fail'],
  ['整列切換:選單關了、列已卸載(切換後的值量不到)→ 量到「選了就關」', judgeRowToggle({ before: 'false', after: null, openAfter: 0, switchStateAfter: null }), 'fail'],
  ['整列切換:開關沒跟著翻', judgeRowToggle({ before: 'true', after: 'false', openAfter: 1, switchStateAfter: 'checked' }), 'fail'],
  ['整列切換:切換後 aria-checked 量不到', judgeRowToggle({ before: 'true', after: null, openAfter: 1, switchStateAfter: 'checked' }), 'instrument'],
  ['整列切換:層數量不到', judgeRowToggle({ before: 'true', after: 'false', openAfter: Number.NaN, switchStateAfter: 'unchecked' }), 'instrument'],
  // ── 明寫留著的單選(列密度)──
  ['留著的單選:選中、兩層都還開著', judgeKeptOpen({ checked: 'true', openAfter: 2, expectedOpen: 2 }), 'pass'],
  ['留著的單選:選完就關了、列已卸載', judgeKeptOpen({ checked: null, openAfter: 0, expectedOpen: 2 }), 'fail'],
  ['留著的單選:沒選中', judgeKeptOpen({ checked: 'false', openAfter: 2, expectedOpen: 2 }), 'fail'],
  ['留著的單選:選中與否量不到', judgeKeptOpen({ checked: null, openAfter: 2, expectedOpen: 2 }), 'instrument'],
  ['留著的單選:層數量不到', judgeKeptOpen({ checked: 'true', openAfter: Number.NaN, expectedOpen: 2 }), 'instrument'],
  ['一般單選:選中、關了、焦點回鈕', judgePickedClosed({ picked: true, openAfter: 0, focusBack: true }), 'pass'],
  ['一般單選:選完還開著(舊寫法)', judgePickedClosed({ picked: true, openAfter: 1, focusBack: false }), 'fail'],
  ['一般單選:關了、沒選到', judgePickedClosed({ picked: false, openAfter: 0, focusBack: true }), 'fail'],
  ['一般單選:關了、焦點掉到頁面', judgePickedClosed({ picked: true, openAfter: 0, focusBack: false }), 'fail'],
  ['一般單選:層數量不到', judgePickedClosed({ picked: true, openAfter: Number.NaN, focusBack: true }), 'instrument'],
  ['一般單選:觸發鈕找不到', judgePickedClosed({ picked: null, openAfter: 0, focusBack: null }), 'instrument'],
  // ── 單選 Chip 溢出選單(2026-11-27,規則 B)──
  ['Chip 單選選單:全是 menuitem、一項選中底色 = 目前那類', judgeChipSingleMenu({ items: 8, checkboxItems: 0, checkboxes: 0, selectedTexts: ['設計規範'], chipOnText: '設計規範' }), 'pass'],
  ['Chip 單選選單:舊長相 —— 全是勾選項', judgeChipSingleMenu({ items: 0, checkboxItems: 8, checkboxes: 0, selectedTexts: ['設計規範'], chipOnText: '設計規範' }), 'fail'],
  ['Chip 單選選單:選單裡還有勾選框', judgeChipSingleMenu({ items: 8, checkboxItems: 0, checkboxes: 8, selectedTexts: ['設計規範'], chipOnText: '設計規範' }), 'fail'],
  ['Chip 單選選單:沒有任何一項帶選中底色', judgeChipSingleMenu({ items: 8, checkboxItems: 0, checkboxes: 0, selectedTexts: [], chipOnText: '設計規範' }), 'fail'],
  ['Chip 單選選單:選中底色在別的項', judgeChipSingleMenu({ items: 8, checkboxItems: 0, checkboxes: 0, selectedTexts: ['全部'], chipOnText: '設計規範' }), 'fail'],
  ['Chip 單選選單:選單是空的(量不到項目)', judgeChipSingleMenu({ items: 0, checkboxItems: 0, checkboxes: 0, selectedTexts: [], chipOnText: '設計規範' }), 'instrument'],
  ['Chip 單選選單:目前選中的 chip 量不到', judgeChipSingleMenu({ items: 8, checkboxItems: 0, checkboxes: 0, selectedTexts: ['設計規範'], chipOnText: null }), 'instrument'],
  ['Chip 整排停用的選單:每一項停用、選取不變', judgeChipGroupDisabledMenu({ items: 8, disabledItems: 8, before: '全部', after: '全部' }), 'pass'],
  ['Chip 整排停用的選單:修前 —— 沒有一項停用、點了照樣改', judgeChipGroupDisabledMenu({ items: 8, disabledItems: 0, before: '全部', after: '工程筆記' }), 'fail'],
  ['Chip 整排停用的選單:只停用一部分', judgeChipGroupDisabledMenu({ items: 8, disabledItems: 7, before: '全部', after: '全部' }), 'fail'],
  ['Chip 整排停用的選單:看起來停用、點了卻會改', judgeChipGroupDisabledMenu({ items: 8, disabledItems: 8, before: '全部', after: '工程筆記' }), 'fail'],
  ['Chip 整排停用的選單:選單是空的(量不到項目)', judgeChipGroupDisabledMenu({ items: 0, disabledItems: 0, before: '全部', after: '全部' }), 'instrument'],
  ['Chip 整排停用的選單:選中的 chip 量不到', judgeChipGroupDisabledMenu({ items: 8, disabledItems: 8, before: null, after: null }), 'instrument'],
  ['Chip 單選選了一項:選單關、chip 選中', judgeChipSinglePick({ openAfter: 0, chipOnText: '工程筆記', picked: '工程筆記' }), 'pass'],
  ['Chip 單選選了一項:選單沒關', judgeChipSinglePick({ openAfter: 1, chipOnText: '工程筆記', picked: '工程筆記' }), 'fail'],
  ['Chip 單選選了一項:chip 沒變', judgeChipSinglePick({ openAfter: 0, chipOnText: '設計規範', picked: '工程筆記' }), 'fail'],
  ['Chip 單選選了一項:層數量不到', judgeChipSinglePick({ openAfter: null, chipOnText: '工程筆記', picked: '工程筆記' }), 'instrument'],
]

let bad = 0
for (const [name, got, want] of cases) {
  const ok = got === want
  if (!ok) bad++
  console.log(`${ok ? '✓' : '✗'} ${name} → ${got}${ok ? '' : `(應為 ${want})`}`)
}
assert.throws(() => judgeFabReturn({ how: 'blur', openAfter: 0, focusOnFab: false }), /未知的關法/)
console.log('✓ 未知的關法 → 丟錯(寫錯情境是程式錯誤,不是判定)')
if (bad) { console.log(`✗ ${bad} 格判定不符`); process.exit(1) }
console.log(`✅ dropdown-menu-keyboard 判定表 ${cases.length + 1} 格全對`)
