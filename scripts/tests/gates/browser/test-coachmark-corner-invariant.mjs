#!/usr/bin/env node
// meta-test for coachmark-corner-invariant —— 現況必綠;靜態三種壞法(距離寫成 loose、窄視窗條件 640、熱鍵改 Alt+K)各紅在 S1 / S2 / S3,
// 真建置注入離邊 32、Radix 非 modal 關閉層、吃掉熱鍵、吃掉 Esc、清掉播報字,各紅在 P1+P2 / D1 / H1 / E1 / A1(gate-meta-test 家族)。
// 需要已 build 的 storybook-static;略過只認閘印出的 MISSING-BUILD / STALE-BUILD / SKIPPED-ENV,INSTRUMENT-FAIL 一律紅
// (判定由共用實作 lib/gate-selftest-meta.mjs 負責,不在這裡另寫一份)。規格:coachmark.spec.md「固定在畫面右下角(不指定錨點)」。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/coachmark-corner-invariant.mjs')
