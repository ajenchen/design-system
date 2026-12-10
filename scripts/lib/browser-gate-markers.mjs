// 瀏覽器閘主動印出的標記(含義見 launch-browser.mjs 檔頭同名段落,本檔只放值)。
// 獨立成檔的理由:direct-run.mjs 等不需要瀏覽器的共用程式也要認這些標記;從 launch-browser.mjs import 會在載入時拉進 playwright,
// 沒裝套件的 job(例 packaging-canary「Rule-provenance debt due dates」)就整支起不來(0.1.0-beta.162,run 47904799887)。
// 本檔不得 import 任何東西(infra/governance/test/ci-workflow-scope.test.mjs「沒裝套件的 job」那一題守)。
export const SKIPPED_ENV_MARKER = 'SKIPPED-ENV'
export const BROWSER_REQUIRED_MARKER = 'BROWSER-REQUIRED'
export const MISSING_BUILD_MARKER = 'MISSING-BUILD'
export const STALE_BUILD_MARKER = 'STALE-BUILD'
export const INSTRUMENT_FAIL_MARKER = 'INSTRUMENT-FAIL'
// 儀器失效裡**每次都紅**的那一種(BL-403,0.1.0-beta.162):selftest / 對照組要改的原始碼片段(突變錨點)找不到或不只一處 ——
// 原始碼改了、selftest 沒跟上。它跟 INSTRUMENT-FAIL 印在同一行(仍是儀器失效:不是產品裁決、絕不略過),但重跑一樣紅,
// 所以 .github/workflows/ci-instrument-rerun.yml 看到它就不自動重跑(錨:合回點 2 行事曆月檢視閘 (1/3)「Overlay placement SSOT」)。
export const SELFTEST_STALE_MARKER = 'SELFTEST-STALE'
