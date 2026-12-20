#!/usr/bin/env node
// meta-test for defense-inventory-invariant(全部既有檢查的盤點表,BL-279 source[3] 第一段,0.1.0-beta.168)——
// 現況必綠 + 對照組(閘自己的 --selftest:新閘沒登記、登記的檢查被刪、族引到不存在的組成、新種類沒接讀數等 必紅)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
/**
 * @gate-contract
 *   保證: scripts/gates/static/defense-inventory-invariant.mjs 在該紅的時候會紅 —— 現況跑一次必須綠(每一道既有檢查都登記到一族、讀數形狀對),
 *         `--selftest` 跑一次必須綠(合成違規全部被抓到);兩面缺一不可,只跑現況的綠燈是零證據
 *   紅:   閘的判式被弄壞(例:新閘沒登記也放行)→ --selftest 的突變沒被抓到、本測試指名該突變並紅;現況真的有沒登記的檢查 → 現況那一面紅
 *   綠:   現況乾淨且每個突變都被抓到;判的是閘對固定輸入(真實 repo 與合成檔)的結果,不靠時序,重複跑結果相同
 */
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/static/defense-inventory-invariant.mjs')
