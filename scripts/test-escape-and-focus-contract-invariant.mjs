#!/usr/bin/env node
// meta-test for escape-and-focus-contract-invariant —— 現況必綠 + 對照組(--selftest:單一根因突變 ——
// LinkInput 看 raw defaultPrevented / 就地編輯不宣告 Esc 層 / DatePicker 草稿不宣告 / DatePicker 草稿的 Esc 不看 Radix 用掉 / DataTable 根不宣告 / Calendar 方塊不宣告 /
// 拖曳不宣告 / DataTable 拖曳中仍用 self 層 / Combobox 丟掉表單 props / 表單 Esc 不看 Radix 用掉 / 複合欄位 blur 一律轉呼叫 /
// 不記選單的觸發鈕 / FileUpload 不以被點的 × 為基準 / 結算 Enter 不 preventDefault / LinkInput Enter 一律 blur /
// DatePicker 收起日曆不還焦點 / Button 握著焦點仍轉原生 disabled / 改名「儲存」空白仍可按 / 改名「儲存」有字也按不了(2026-11-17 起照「Submit Button 狀態」第三列)/ 輸入盒不留焦點 / 輸入盒不接力 /
// 2026-10-07:DataTable 游標不看欄 / 守門不驗收 / DatePicker 替 consumer 認領 / Combobox「+N」卡不算欄位 / 可聚焦停用保留 aria-disabled 長相
// 2026-10-13:DataTable 連結格 / 開關格不宣告格內那一層
// 2026-10-21(r1b fields F1 / N1):彈出層關掉的那一下不補量欄位的 blur / 收起動畫期間不提早還焦點
// 2026-11-25:InlineEdit 自訂編輯容器不宣告 Esc 層 / 進編輯不把焦點補進編輯容器 / 編輯容器不看就近的那一層 / 不看 Radix 已用掉 / 只看不認領 /
//   Calendar 出格回長條 DOM 所在那一天(不記進格那一天)
// 2026-11-26(產品 canary 回報 C11 / C13 / C20):Dialog / Sheet 殼不抑制焦點框 / 背景頁側欄不看 modal / 不可收合側欄攔 ⌘B / 不可收合側欄寫 cookie /
//   行內動作鈕不看自身停用
// 2026-11-27(產品 canary 回報 H20):Popover 沒有觸發點時不還焦點 / 還焦點當成 modal(按在外面也搶回)
// 2026-12-04(b160 審查 N9):開啟落點不認 DS 下拉 / 不看 Tab 路 / Dialog、Sheet、Popover 退回自寫選擇器 /
//   還焦點只認 body / 焦點停在外框時鍵盤收起仍交給 Radix
// 2026-12-04(BL-078 規格核對):SortableList 拖曳中的 Esc 層只掛在清單根(焦點留在清單外時面板被關)
// —— 各自必須剛好紅它負責的契約列,對照列全程綠)必紅。跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from './lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/escape-and-focus-contract-invariant.mjs')
