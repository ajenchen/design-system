#!/usr/bin/env node
// meta-test for avatar-presence-dot-position-invariant —— 現況必綠 + 對照組(--selftest 六個單一根因突變:換回貼角〔BL-758 修前〕、方形也套 45°、
// 點往外多 1px、洞不跟點、洞往外多 1px、fill 用基準 32)各自剛好紅該紅的格、每一格都被弄紅過(gate-meta-test 家族)。
// 不需要 storybook(DS 原始碼 harness),只需要 Chromium;略過只認閘印出的 SKIPPED-ENV,INSTRUMENT-FAIL 一律紅
//(判定由共用實作 lib/gate-selftest-meta.mjs 負責,不在這裡另寫一份)。出處:2026-12-20 下游回報名片 64px 頭像的狀態點浮在頭像旁邊(BL-758)。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/avatar-presence-dot-position-invariant.mjs')
