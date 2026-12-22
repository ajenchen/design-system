#!/usr/bin/env node
// meta-test for row-suffix-first-line-invariant —— 現況必綠、對照組(判定表吃 2026-10-27 的錯誤數字;頁面上把群組動作打回
// `absolute top:8px` 舊寫法;每個被量的控件下推 3px、轉圈停在四分之一圈,每處位移必須正好 3px)必紅(gate-meta-test 家族)。
// 需要已 build 的 storybook-static;略過只認閘印出的 MISSING-BUILD / STALE-BUILD / SKIPPED-ENV,INSTRUMENT-FAIL 一律紅
//(判定由共用實作 lib/gate-selftest-meta.mjs 負責,不在這裡另寫一份)。出處:2026-10-27 側欄群組動作「+」偏上。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/row-suffix-first-line-invariant.mjs')

// 同一族(一列裡的東西對齊第一行字):description-item-first-line-invariant。不需要 storybook,只需要 Chromium。
// 出處:2026-12-16 下游回報水平 DescriptionItem 值以頭像開頭時標籤比人名低約 6px(BL-597),與值是 Tag / 多人頭像疊時撐高那一行(BL-598)。
runGateSelftestMeta('scripts/gates/browser/description-item-first-line-invariant.mjs')
