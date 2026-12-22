#!/usr/bin/env node
// meta-test for bulk-action-bar-overflow-invariant —— 現況必綠 + 對照組(--selftest:每個單一根因突變剛好紅該紅的格、每一格都被弄紅過;gate-meta-test 家族)。
// 不需要 storybook(DS 原始碼 harness),只需要 Chromium;略過只認閘印出的 SKIPPED-ENV,INSTRUMENT-FAIL 一律紅
//(判定由共用實作 lib/gate-selftest-meta.mjs 負責)。出處:BL-633,批次操作列在 390 寬有 2–4 顆動作整顆在畫面外。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs')
