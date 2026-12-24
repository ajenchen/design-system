// 瀏覽器閘主動印出的五個標記(含義見 launch-browser.mjs 檔頭同名段落,本檔只放值)。
// 獨立成檔的理由:direct-run.mjs 等不需要瀏覽器的共用程式也要認這些標記;從 launch-browser.mjs import 會在載入時拉進 playwright,
// 沒裝套件的 job(例 packaging-canary「Rule-provenance debt due dates」)就整支起不來(0.1.0-beta.162,run 47904799887)。
// 本檔不得 import 任何東西(infra/governance/test/ci-workflow-scope.test.mjs「沒裝套件的 job」那一題守)。
export const SKIPPED_ENV_MARKER = 'SKIPPED-ENV'
export const BROWSER_REQUIRED_MARKER = 'BROWSER-REQUIRED'
export const MISSING_BUILD_MARKER = 'MISSING-BUILD'
export const STALE_BUILD_MARKER = 'STALE-BUILD'
export const INSTRUMENT_FAIL_MARKER = 'INSTRUMENT-FAIL'
// 下面兩個不是判定,只給人數次數:瀏覽器剛開就當掉、共用啟動又開了一次(launch-browser.mjs launchBrowser)。通過的自測不印輸出,
// 所以另記到這個環境變數指的檔;scripts/tools/run-gate-meta-tests.mjs 給檔名,跑完一支就讀出來印。
export const BROWSER_RELAUNCH_MARKER = 'BROWSER-RELAUNCH'
export const BROWSER_RELAUNCH_LOG_ENV = 'GATE_META_BROWSER_RELAUNCH_LOG'
