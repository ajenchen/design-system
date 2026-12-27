#!/usr/bin/env node
// meta-test for storybook-third-party-notices-invariant —— 現況必綠(沒有 storybook-static 時共用跑法認 MISSING-BUILD 略過)+ 對照組(--selftest)必紅 / 必綠,
// 外加「真的有人跑它」:package.json 的入口與 ci.yml 的呼叫。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { build } from 'vite'
import { judgeProjectNotices } from '../../../gates/browser/storybook-third-party-notices-invariant.mjs'
import { loadLicenseData, NEEDS_REVIEW, renderNotices, thirdPartyNoticesPlugin, THIRD_PARTY_NOTICES_FILE } from '../../../../packages/storybook-config/addons/third-party-notices/plugin.ts'
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

const GATE = 'scripts/gates/browser/storybook-third-party-notices-invariant.mjs'
const pkg = JSON.parse(readFileSync('package.json', 'utf8')).scripts
assert.equal(pkg['test:storybook-third-party-notices'], `node ${GATE} && node ${GATE} --selftest`, 'package.json 的 test:storybook-third-party-notices 必須同時跑判定與對照組')
const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
assert.match(ci, /\n\s+npm run test:storybook-third-party-notices\n/, 'ci.yml 必須呼叫 npm run test:storybook-third-party-notices(註解不算)')
console.log('✓ 入口與 CI 呼叫都在')

// 管理介面的內嵌圖示與預覽端的套件可能同時散布，兩條路徑都要保留一次授權全文。
{
  const path = 'packages/storybook-config/THIRD_PARTY_NOTICES.md'
  assert.ok(JSON.parse(readFileSync('packages/storybook-config/package.json', 'utf8')).files.includes('THIRD_PARTY_NOTICES.md'))
  const project = [{ path, title: 'Theme icons', text: readFileSync(path, 'utf8') }]
  const { name, version, license } = JSON.parse(readFileSync('node_modules/@storybook/icons/package.json', 'utf8'))
  const full = readFileSync('node_modules/@storybook/icons/LICENSE.md', 'utf8')
  const notice = { name, version, license, copyrights: [], source: [], licenseFiles: [{ file: 'LICENSE.md', text: full }], noticeFiles: [] }
  for (const entries of [[], [{ notice, files: ['preview.js'] }]]) {
    const text = renderNotices(entries, [], project)
    assert.equal(text.split(full).length, 2)
    assert.deepEqual(judgeProjectNotices(project, text), [])
    const config = { ...notice, name: '@qijenchen/storybook-config', licenseFiles: [], noticeFiles: [{ file: 'THIRD_PARTY_NOTICES.md', text: project[0].text }] }
    const consumer = renderNotices([...entries, { notice: config, files: ['manager.js'] }])
    assert.deepEqual(judgeProjectNotices(project, consumer), [])
    for (const bad of [text.replace(full, full.slice(0, 80)), text + full, text.replace('SunIcon', '')]) {
      assert.ok(judgeProjectNotices(project, bad).length)
    }
  }
}

// 下游真的用 Vite 打包一個小專案。只看進入實物的模組。每一種「第三方資料不全」各跑兩次:
// 預設(使用端)照樣建得出來、有警告、聲明檔寫明要人看;strict(DS 自己出貨)中止並指名原因。
const root = mkdtempSync(join(tmpdir(), 'third-party-notices-'))
try {
  const REVIEW = NEEDS_REVIEW.replace(/[()]/g, '\\$&')
  const put = (path, text) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text) }
  const drop = (path) => rmSync(join(root, path), { recursive: true, force: true })
  const LICENSE = 'Copyright (c) Example\nTest license text'
  const install = (json = {}, files = { LICENSE }) => {
    drop('node_modules')
    put('node_modules/fixture/index.js', 'console.log("fixture")')
    if (json) put('node_modules/fixture/package.json', JSON.stringify({ name: 'fixture', version: '1.0.0', license: 'MIT', author: 'Ada', main: 'index.js', ...json }))
    for (const [file, text] of Object.entries(files)) put(`node_modules/fixture/${file}`, text)
  }
  const run = async (options = {}, extra = []) => {
    const warnings = []
    await build({
      root, configFile: false, plugins: [thirdPartyNoticesPlugin(options), ...extra], build: { modulePreload: false, minify: false, assetsInlineLimit: 0 },
      customLogger: { info() {}, warn: (m) => warnings.push(m), warnOnce: (m) => warnings.push(m), error() {}, clearScreen() {}, hasErrorLogged: () => false, hasWarned: false },
    })
    return { notices: readFileSync(join(root, 'dist', THIRD_PARTY_NOTICES_FILE), 'utf8'), warnings: warnings.join('\n') }
  }
  put('index.html', '<script type="module" src="./entry.js"></script>')

  // 沒打包進去的套件不管它
  install({ license: 'AGPL-3.0-only' })
  put('entry.js', 'console.log("local")')
  await run({ strict: true })

  const ENTRY = 'import "fixture"'
  const cases = [
    ['授權不在清單', () => install({ license: 'UNLICENSED' }), ENTRY, /UNLICENSED.*散布義務/, /its license, UNLICENSED, is not one/],
    ['沒寫授權', () => install({ license: undefined }), ENTRY, /散布義務/, /its license, UNKNOWN/],
    ['授權檔是空的', () => install({}, { LICENSE: ' ' }), ENTRY, /缺少授權全文/, /no license text is available/],
    ['沒附授權檔,也沒有標準全文', () => install({ license: 'BlueOak-1.0.0' }, {}), ENTRY, /散布義務|缺少授權全文/, /no license text is available|is not one that can be checked/],
    ['package.json 沒有版本', () => install({ version: undefined }), ENTRY, /沒有 name \/ version/, /package\.json has no name or version/],
    ['套件沒有 package.json', () => install(null), 'import "./node_modules/fixture/index.js"', /找不到 .*package\.json/, /has no package\.json/],
    ['同一版裝了兩份而授權檔不同', () => {
      install()
      put('node_modules/other/package.json', JSON.stringify({ name: 'other', version: '1.0.0', license: 'MIT', author: 'Bo', main: 'index.js' }))
      put('node_modules/other/index.js', 'import "fixture"')
      put('node_modules/other/LICENSE', LICENSE)
      put('node_modules/other/node_modules/fixture/package.json', JSON.stringify({ name: 'fixture', version: '1.0.0', license: 'MIT', author: 'Ada', main: 'index.js' }))
      put('node_modules/other/node_modules/fixture/index.js', 'console.log("second")')
      put('node_modules/other/node_modules/fixture/LICENSE', 'Copyright (c) Someone Else\nAnother text')
    }, 'import "fixture"\nimport "other"', /不同安裝位置的授權或聲明不一致/, /another installed copy of this version has different license files/],
    ['樣式的 @import 找不到主人', () => { install(); put('a.css', '@import "@/styles/x.css";\n.a{color:red}') }, `${ENTRY}\nimport "./a.css"`, /@import "@\/styles\/x\.css" 找不到/, /a\.css: an @import or @plugin in it could not be traced/, 'alias'],
    ['輸出帶 Tailwind 檔頭,卻沒裝 tailwindcss', () => { install(); put('a.css', '/*! tailwindcss v4 */\n.a{color:red}') }, `${ENTRY}\nimport "./a.css"`, /卻找不到已安裝的 tailwindcss/, /contains Tailwind CSS output/],
    ['字型讀不到授權', () => { install(); put('my.woff2', 'not a real font') }, `${ENTRY}\nimport url from "./my.woff2"\nconsole.log(url)`, /name 表|核對/, /its font file does not state a license/],
    ['axe-core 少了授權檔', () => {
      install()
      put('node_modules/axe-core/package.json', JSON.stringify({ name: 'axe-core', version: '4.0.0', license: 'MPL-2.0', main: 'axe.js', repository: 'https://github.com/dequelabs/axe-core' }))
      put('node_modules/axe-core/axe.js', '/*! axe\n * Copyright (c) 2015 Deque\n */\nconsole.log("axe")')
      put('node_modules/axe-core/LICENSE', 'Mozilla Public License')
    }, `${ENTRY}\nimport "axe-core"`, /LICENSE-3RD-PARTY\.txt/, /axe-core: its license files or source location differ/],
    ['Storybook 不是核對過的版本', () => {
      install()
      put('node_modules/storybook/package.json', JSON.stringify({ name: 'storybook', version: '99.0.0', license: 'MIT', author: 'Storybook' }))
      put('node_modules/storybook/LICENSE', LICENSE)
    }, ENTRY, null, /this Storybook version is not the one already checked/, 'manager'],
    ['Storybook 版本相同、管理介面的檔不同', () => {
      install()
      put('node_modules/storybook/package.json', JSON.stringify({ name: 'storybook', version: loadLicenseData().manager.version, license: 'MIT', author: 'Storybook' }))
      put('node_modules/storybook/LICENSE', LICENSE)
      put('node_modules/storybook/dist/manager/globals-runtime.js', 'changed')
    }, ENTRY, /manager 程式或內含模組聲明與已核對版本不符/, /its manager UI differs from the one already checked/, 'manager'],
    ['預先打包的檔跟核對過的不同', () => {
      const { name, version, module } = loadLicenseData().prebundled
      install()
      put(`node_modules/${name}/package.json`, JSON.stringify({ name, version, license: 'MIT', author: 'Ada' }))
      put(`node_modules/${name}/${module}`, 'console.log("changed")')
      put(`node_modules/${name}/LICENSE`, LICENSE)
    }, `${ENTRY}\nimport "./node_modules/${loadLicenseData().prebundled.name}/${loadLicenseData().prebundled.module}"`, /預先打包程式或內含模組聲明與已核對版本不符/, /its prebundled file differs/],
  ]
  // 使用端用別名寫的 @import:Vite 自己解得開,外掛的追蹤解不開
  const alias = { name: 'alias', enforce: 'pre', config: () => ({ resolve: { alias: { '@/styles/x.css': join(root, 'x.css') } } }) }
  put('x.css', '.x{color:blue}')
  for (const [what, setup, entry, error, reason, mode] of cases) {
    setup()
    put('entry.js', entry)
    const options = mode === 'manager' ? { managerEntries: [] } : {}
    const extra = mode === 'alias' ? [alias] : []
    const { notices, warnings } = await run(options, extra)
    assert.match(notices, new RegExp(`${REVIEW} \\(\\d+\\):`), `${what}:聲明檔開頭要列出需要人工確認的`)
    assert.match(notices, reason, `${what}:聲明檔要寫出原因`)
    assert.match(warnings, /\[third-party-notices\]/, `${what}:要印警告`)
    assert.match(notices, /^fixture (?:1\.0\.0|\(unknown version\))$/m, `${what}:其他套件照樣列`)
    if (error) await assert.rejects(run({ ...options, strict: true }, extra), error, `${what}:strict 要中止`)
    else await run({ ...options, strict: true }, extra)
  }
  // 有授權、有標準全文,只是沒寫作者:兩邊都建得出來,照實寫沒有版權行
  install({ author: undefined }, {})
  put('entry.js', ENTRY)
  for (const strict of [false, true]) {
    const { notices, warnings } = await run({ strict })
    assert.match(notices, /Copyright: \(套件沒有提供版權行 .*https:\/\/www\.npmjs\.com\/package\/fixture\/v\/1\.0\.0\)/)
    assert.match(notices, /Permission is hereby granted, free of charge/)
    assert.doesNotMatch(notices, new RegExp(REVIEW))
    assert.match(warnings, /fixture@1\.0\.0 沒有附授權檔/)
  }

  // 資料齊的:沒有警告、沒有「需要人工確認」;輸出的聲明檔被換掉:預設印警告照樣建,strict 中止
  install({}, { LICENSE, 'THIRD_PARTY_NOTICES.md': 'Additional attribution for adapted source' })
  for (const strict of [false, true]) {
    const { notices, warnings } = await run({ strict })
    assert.match(notices, /fixture 1\.0\.0[\s\S]*Test license text/)
    assert.match(notices, /Additional attribution for adapted source/)
    assert.doesNotMatch(notices, /Storybook manager UI \(sb-manager/)
    assert.doesNotMatch(notices, new RegExp(REVIEW))
    assert.doesNotMatch(warnings, /third-party-notices/)
    const truncate = { name: 'truncate-notices', enforce: 'post', generateBundle(_options, files) { files[THIRD_PARTY_NOTICES_FILE].source = 'THIRD-PARTY SOFTWARE NOTICES' } }
    if (strict) await assert.rejects(run({ strict }, [truncate]), /THIRD_PARTY_NOTICES.*不符/)
    else assert.match((await run({ strict }, [truncate])).warnings, /THIRD_PARTY_NOTICES.*不符/, '聲明檔被換掉:使用端要有警告')
  }
  assert.match(readFileSync('.storybook/main.ts', 'utf8'), /strict: true,/, 'DS 自己的 Storybook 要開 strict')
  console.log(`✓ 下游 Vite 實物:${cases.length} 種資料不全,使用端都建得出來並寫明、DS 出貨都中止;沒寫作者照實寫;聲明檔被換掉也一樣`)
} finally {
  rmSync(root, { recursive: true, force: true })
}

runGateSelftestMeta(GATE)
