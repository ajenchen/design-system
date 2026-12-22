#!/usr/bin/env node
// meta-test for action-bar-toolbar-invariant — 對照組必紅、現況必綠(gate-meta-test 家族)。
// 閘自帶 --selftest,兩組對照組各跑一輪、各自必紅:注入 `[data-toolbar-search]{min-width:auto!important}`(= 2026-09-16 修前的手抄工具列)→ 至少一格溢出 / 錯位;
// 注入 `[data-toolbar-search]{max-width:384px!important}`(上限改回 2026-11-26 前的 384)→ 至少一格搜尋框比規格上限寬;
// 「收合」段(2026-11-27 H31):改寫 story 程式裡 decideCollapsedCount 的「k = 0 不算觸發鈕」守門 → 全部放得下的那一段至少一格收了 / 出了觸發鈕。
// 「收文字」段(2026-12-01 BL-144):改寫 story 程式拿掉 iconOnlyFallback / 收進「…」不等全部收成圖示 → L2 紅;換樣子後不還焦點 → F1 紅。
// 「StrictMode」段(2026-12-06 BL-277):打包前改寫 hook 原始碼(拿掉「probe 還沒畫出來不量」/ 整段改回修前)→ M1 / M3 紅。
// 「標題列」段的 tabs 組(2026-12-06 BL-253):改寫 ChromeHeader 帶 tabsSlot 時第一列的 ref = null(修前)→ tabs 組 T4 紅。
// 需要已 build 的 storybook-static(CI 的瀏覽器 job 先 build)。
//
// 2026-09-25:原本手寫一份「exit 2 = 沒有 storybook-static → 略過」,與 lib/gate-selftest-meta.mjs 第一版同一個病
//(儀器失效也可能是 exit 2 → 被讀成略過)。跑法與判準改由共用實作決定:略過只認閘明確印出的
// MISSING-BUILD / STALE-BUILD / SKIPPED-ENV 標記,INSTRUMENT-FAIL 一律紅。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

// 夜間 meta-test 只需證明「量具會紅」:對照組只跑第 1 半(--selftest-half=1)(2026-12-06,BL-055 夜間第一次讀回 —— 現況 + 兩半對照組在 6 分上限被終止;PR 同一 commit 現況 238 秒、兩半 308 / 275 秒(run 47612195089))。
// 其餘第 2 半在每次 PR 的 CI(.github/workflows/ci.yml verify-browser-agent 第 d 格 test:action-bar-toolbar-selftest-2)都會跑完;實測與預算依據見 harness-source-inventory.json 該 lane 的 memberTimeoutOverrides 與 nightly-impl 報告。
runGateSelftestMeta('scripts/gates/browser/action-bar-toolbar-invariant.mjs', { selftestArgs: ['--selftest', '--selftest-half=1'] })

// 同一族(一排動作放不下時收進「⋯」):bulk-action-bar-overflow-invariant。不需要 storybook(DS 原始碼 harness),只需要 Chromium ——
// 所以掛在瀏覽器分道,不掛 PR 的 verify-static(那個 job 沒裝 Chromium)。出處:BL-633,批次操作列在 390 寬有 2–4 顆動作按不到。
runGateSelftestMeta('scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs')
