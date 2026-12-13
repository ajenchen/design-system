'use strict';

/**
 * no-undefined-tailwind-utility 的判定不住在本外掛:唯一住處是 @qijenchen/design-system 出貨的
 * `ds-canonical/fork/consumer/lib/tailwind-utility.cjs`(正本 scripts/lib/tailwind-utility.cjs,build-fork-governance.mjs
 * 逐位元組出貨、進 lock)。消費端 governance:check(GOV-UNDEFINED-UTILITY-001)讀同一份,所以 ESLint 與消費端的判定不會分岔(M17,BL-431)。
 *
 * 找法:
 *   1. 本 monorepo:../../design-system/ds-canonical/fork/consumer/lib(本外掛與 DS 套件同在 packages/ 底下);
 *   2. 本外掛單獨安裝時:從 ESLint 的專案根解析已安裝的 @qijenchen/design-system(package.json 在 exports 裡)。
 * 找不到 = 沒有判定可用,丟錯(規則載入即失敗),不默默放行。
 */

const path = require('node:path');
const { existsSync } = require('node:fs');

const RELATIVE = ['ds-canonical', 'fork', 'consumer', 'lib', 'tailwind-utility.cjs'];

function locate() {
  const monorepo = path.join(__dirname, '..', '..', 'design-system', ...RELATIVE);
  if (existsSync(monorepo)) return monorepo;
  const tried = [monorepo];
  for (const base of [process.cwd(), __dirname]) {
    try {
      const packageJson = require.resolve('@qijenchen/design-system/package.json', { paths: [base] });
      const installed = path.join(path.dirname(packageJson), ...RELATIVE);
      if (existsSync(installed)) return installed;
      tried.push(installed);
    } catch (error) {
      tried.push(`${base} → @qijenchen/design-system(${error.code || error.message})`);
    }
  }
  throw new Error(`no-undefined-tailwind-utility:找不到 @qijenchen/design-system 出貨的判定 tailwind-utility.cjs(試過:${tried.join(';')})`);
}

module.exports = require(locate());
