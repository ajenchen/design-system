/**
 * CI job 名字常數(BL-340,2026-12-09):ci.yml 的 ci-scope / fan-in / 全套 job 名與「可略過 job 的 if」逐字。
 * 獨立成葉節點(不 import 任何東西、載入時不讀檔):release-orchestrator 經 lib/ci-full-suite.mjs 用到它,
 * 原本住在 scripts/gates/static/ci-steps-for-changes.mjs,那支載入時就讀 package.json → 發版自我稽核的假專案沒有 package.json,
 * 整組 rsa 測試 rc=1(98223118 hooks-linux 紅)。ci-steps-for-changes.mjs 照舊 re-export,既有 import 不動。
 */
export const SCOPE_JOB = 'ci-scope'
export const FAN_IN_JOB = 'verify'
/**
 * 「全套」job(BL-340;GitHub 上不是必過檢查,release:auto 照它判):只有全套那一輪才會產生全套那個名字的 check 而且綠。
 * 名字依 ci-scope 的 mode 分流(名字常數與 ci.yml 的 name 運算式只住 scripts/lib/ci-full-suite.mjs);判定 = fullSuiteVerdict(--full-suite)。
 */
export const FULL_SUITE_JOB = 'full-suite'
/** 可略過的 job 在 ci.yml 上的 if(逐字;ci-workflow-scope 測試逐 job 斷言) */
export const scopeCondition = (job) => `contains(fromJSON(needs.${SCOPE_JOB}.outputs.run), '${job}')`
