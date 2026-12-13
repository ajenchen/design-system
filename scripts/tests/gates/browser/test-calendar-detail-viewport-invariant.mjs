#!/usr/bin/env node
// meta-test for calendar-detail-viewport-invariant —— 現況必綠(storybook-static:月 / 週 / 日 × 7 種視窗的事件詳情 V / P / S / N 列)
// + 對照組(--selftest:DS 原始碼打包進空白頁,單一根因突變,清單以腳本的 MUTANTS 為準 —— 拿掉整條改擺 = 修前、左右放不下直接推回首選側、
// 推回不留 8、上下側不留間隔、下方放不下就不試上方、首選側放得下也改擺、內文區不捲 —— 各自必須剛好紅它負責的列)必紅。
// 現況那一趟要已 build 的 storybook-static;對照組不需要。出處:BL-351;elevation.spec.md「擺放」第 3 條左右兩側都放不下。
// 跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/calendar-detail-viewport-invariant.mjs')
