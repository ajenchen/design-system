'use strict';

/**
 * no-undefined-tailwind-utility 的判定不住在本外掛:唯一住處是本套件出貨的
 * `ds-canonical/fork/consumer/lib/tailwind-utility.cjs`(正本 scripts/lib/tailwind-utility.cjs,build-fork-governance.mjs
 * 逐位元組出貨、進 lock)。消費端 governance:check(GOV-UNDEFINED-UTILITY-001)讀同一份,所以 ESLint 與消費端的判定不會分岔(M17,BL-431)。
 * 讀不到 = 沒有判定可用,規則載入即失敗,不默默放行。
 */

module.exports = require('../../../ds-canonical/fork/consumer/lib/tailwind-utility.cjs');
