// SELFTEST-STALE:儀器失效裡**每次都紅**的那一種(BL-403,0.1.0-beta.162)—— selftest / 對照組要改的原始碼片段(突變錨點)
// 找不到或不只一處:原始碼改了、selftest 沒跟上。它跟 INSTRUMENT-FAIL 印在同一行(仍是儀器失效:不是產品裁決、絕不略過),
// 但重跑一樣紅,所以 .github/workflows/ci-instrument-rerun.yml 的判表看到它就不自動重跑。
// 出處(突變錨點對不上的每一處)由 infra/governance/test/ci-workflow-scope.test.mjs「SELFTEST-STALE」那一題全掃。
// 不放進 browser-gate-markers.mjs 的理由:那一支經 launch-browser.mjs 被幾乎每一支瀏覽器閘 import,改它 = scripts/gates/static/ci-steps-for-changes.mjs
// 把全部瀏覽器閘列成要在本機跑;這個標記只有突變錨點的出處要印。本檔同樣不得 import 任何東西。
export const SELFTEST_STALE_MARKER = 'SELFTEST-STALE'
