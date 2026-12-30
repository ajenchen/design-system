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
 *   保證: release BOM 所列套件的 package.json 不要求消費者跑 preinstall / install / postinstall;根目錄鎖檔 npm 10 也裝得起來的那一個已知條件成立 ——
 *        根目錄 overrides 壓到的套件,工作區自己宣告的範圍若不含根目錄鎖住的版本,鎖檔裡要有該工作區自己那一筆(範圍內的版本);一般修法是讓宣告跟 overrides 一致。
 *        npm 10.9.9 `npm ci` 少了它整個拒裝(`Missing: <套件>@<版本> from lock file`;2026-12-30 typescript 6 實測),而專案釘的 npm 11 重解鎖檔時不留那一筆。
 *        DS engines 寫 node >=22.13.0,那一版內附 npm 10。只驗這一個條件,不代表 npm 10 的其他差異
 *   紅: 名稱不符、列入發布卻標記 private、含安裝腳本或清單讀取失敗，指名來源並 exit 1；鎖住的版本不在工作區宣告的範圍內(又沒有自己那一筆)、範圍寫法判不了，指名工作區與套件並 exit 1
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

// 只認 `*`、`x.y.z`、`^x.y.z`、`~x.y.z`;其他寫法回 null(判不了 = 紅,不當成過)
const allows = (range, version) => {
  if (range === '*') return true
  const want = /^([~^]?)(\d+)\.(\d+)\.(\d+)$/.exec(range)
  if (!want) return null
  const got = /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? '')?.slice(1).map(Number)
  if (!got) return false
  const [op, ...min] = [want[1], ...want.slice(2).map(Number)]
  const notBelow = got[0] - min[0] || got[1] - min[1] || got[2] - min[2]
  if (notBelow < 0) return false
  if (!op) return notBelow === 0
  const fixed = op === '~' ? 2 : min[0] ? 1 : min[1] ? 2 : 3
  return min.slice(0, fixed).every((n, i) => got[i] === n)
}
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8'))
const overridden = Object.keys(readJson('package.json').overrides ?? {})
const locked = readJson('package-lock.json').packages
for (const [workspace, entry] of Object.entries(locked)) {
  if (!workspace || workspace.includes('node_modules/') || entry.link) continue
  const declared = { ...entry.dependencies, ...entry.devDependencies, ...entry.optionalDependencies }
  for (const name of overridden.filter((n) => declared[n])) {
    const version = (locked[`${workspace}/node_modules/${name}`] ?? locked[`node_modules/${name}`])?.version
    if (allows(declared[name], version) !== true) {
      violations.push(`  - package-lock.json:${workspace} 宣告 ${name}@${declared[name]},鎖檔給它的是 ${version ?? '(沒有)'};npm 10 會拒裝。把該工作區的宣告改成含鎖住版本的範圍(跟根目錄 overrides 一致)再重解鎖檔`)
    }
  }
}

if (violations.length) {
  console.error('❌ clean-install 不安全，請照下列各行修:安裝腳本改成顯式 setup 步驟;工作區宣告跟 overrides 對齊。')
  console.error(violations.join('\n'))
  process.exit(1)
}

console.log(`✓ clean-install-safety:${RELEASE_PACKAGE_NAMES.length} published package 皆無 consumer-install lifecycle script;鎖檔裡 overrides 壓到的工作區宣告都有範圍內版本`)
