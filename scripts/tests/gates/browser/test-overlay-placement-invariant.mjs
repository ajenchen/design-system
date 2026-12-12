#!/usr/bin/env node
// meta-test for overlay-placement-invariant —— 現況必綠 + 對照組(--selftest:單一根因突變,清單以腳本的 MUTANTS 為準 ——
// 欄位類選單不判 align(= 修前)/ 不比欄位寬也照位置判 / 容器一律當視窗 / 各浮層家族不經共用擺放 / 子選單改擺不換 alignOffset、
// 留著 sticky="partial" / HoverCard 碰撞邊距改回 12 / 子選單不傳碰撞邊距 —— 各自必須剛好紅它負責的契約列,對照列全程綠)必紅。
// 不需要 storybook(原始碼打包進空白頁)。出處:BL-352;elevation.spec.md「擺放」。
// 跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/overlay-placement-invariant.mjs')
