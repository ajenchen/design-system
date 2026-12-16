#!/usr/bin/env node
// meta-test for description-item-first-line-invariant —— 現況必綠、五組對照(列打回 items-baseline;拿掉 Tag 的收法;一個 Tag 不靠行頂;
// 一組改收在每個 Tag;值底下的行內盒照基線放)各自指名該紅的格、不該紅的格不紅(gate-meta-test 家族)。
// 需要已 build 的 storybook-static;略過只認閘印出的 MISSING-BUILD / STALE-BUILD / SKIPPED-ENV,INSTRUMENT-FAIL 一律紅
//(判定由共用實作 lib/gate-selftest-meta.mjs 負責,不在這裡另寫一份)。出處:2026-12-16 下游回報水平 DescriptionItem 值以頭像開頭時
// 標籤比人名低約 6px(BL-597),與值是 Tag / 多人頭像疊時撐高那一行(BL-598)。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/description-item-first-line-invariant.mjs')
