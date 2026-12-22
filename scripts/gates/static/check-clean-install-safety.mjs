#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「發布的套件不得要求安裝端跑 `preinstall`、`install` 或 `postinstall`。」
/**
 * check-clean-install-safety.mjs — PNG §14-17/§31。npm 安裝成品時可能停用 scripts 或沒有外網。
 * build-release-bom.mjs 逐包比對原始與封裝後的 package.json；此處只檢查直接出貨套件的安裝腳本。
 * prepare / prepublishOnly 在打包或發布端執行。相依套件、網路可用性與實際安裝另由消費端驗證。
 *
 * 用法:node scripts/gates/static/check-clean-install-safety.mjs [--check]
 *
 * @gate-contract
 *   保證: release BOM 所列套件的 package.json 不要求消費者跑 preinstall / install / postinstall
 *   紅: 名稱不符、列入發布卻標記 private、含安裝腳本或清單讀取失敗，指名來源並 exit 1
 *   綠: 全部核對通過時 exit 0，只讀檔、不連網
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { RELEASE_PACKAGE_NAMES } from '../../release-bom-contract.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const CONSUMER_INSTALL_HOOKS = ['preinstall', 'install', 'postinstall']

const violations = RELEASE_PACKAGE_NAMES.length ? [] : ['release BOM 沒有列出任何套件']
for (const name of RELEASE_PACKAGE_NAMES) {
  const pkgDir = `packages/${name.split('/').at(-1)}`
  const pkgPath = join(ROOT, pkgDir, 'package.json')
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
  if (pkg.name !== name || pkg.private === true) {
    violations.push(`  - ${pkgDir}/package.json 與 release BOM 不符：預期 ${name} 可發佈，實際 ${pkg.name} private=${pkg.private}`)
  }
  const scripts = pkg.scripts || {}
  const offending = CONSUMER_INSTALL_HOOKS.filter((h) => scripts[h])
  if (offending.length) {
    violations.push(`  - ${pkg.name}(${pkgDir}/package.json)含 consumer-install lifecycle script:${offending.map((h) => `${h}="${scripts[h]}"`).join(', ')}`)
  }
}

if (violations.length) {
  console.error('❌ clean-install 不安全，請核對發佈清單並移除安裝腳本。需要額外設定時提供顯式 setup 步驟。')
  console.error(violations.join('\n'))
  process.exit(1)
}

console.log(`✓ clean-install-safety:${RELEASE_PACKAGE_NAMES.length} published package 皆無 consumer-install lifecycle script`)
