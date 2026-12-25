#!/usr/bin/env node
// meta-test for storybook-third-party-notices-invariant —— 現況必綠(沒有 storybook-static 時共用跑法認 MISSING-BUILD 略過)+ 對照組(--selftest)必紅 / 必綠,
// 外加「真的有人跑它」:package.json 的入口與 ci.yml 的呼叫。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { build } from 'vite'
import { judgeProjectNotices } from '../../../gates/browser/storybook-third-party-notices-invariant.mjs'
import { renderNotices, thirdPartyNoticesPlugin, THIRD_PARTY_NOTICES_FILE } from '../../../../packages/storybook-config/addons/third-party-notices/plugin.ts'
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

// 下游真的用 Vite 打包一個小專案。只看進入實物的模組，未用到的相依不應阻擋。
const root = mkdtempSync(join(tmpdir(), 'third-party-notices-'))
try {
  const moduleDir = join(root, 'node_modules', 'fixture')
  mkdirSync(moduleDir, { recursive: true })
  const setLicense = (license) => writeFileSync(join(moduleDir, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0', license, main: 'index.js' }))
  writeFileSync(join(moduleDir, 'index.js'), 'console.log("fixture")')
  writeFileSync(join(moduleDir, 'LICENSE'), 'Copyright (c) Example\nTest license text')
  writeFileSync(join(root, 'index.html'), '<script type="module" src="./entry.js"></script>')
  const bundle = (extra = []) => build({
    root, configFile: false, logLevel: 'silent', plugins: [thirdPartyNoticesPlugin(), ...extra],
    build: { modulePreload: false, minify: false },
  })
  setLicense('AGPL-3.0-only')
  writeFileSync(join(root, 'entry.js'), 'console.log("local")')
  await bundle()
  writeFileSync(join(root, 'entry.js'), 'import "fixture"')
  await assert.rejects(bundle(), /fixture@1.0.0 .*AGPL-3.0-only/)
  setLicense('MIT')
  writeFileSync(join(moduleDir, 'THIRD_PARTY_NOTICES.md'), 'Additional attribution for adapted source')
  await bundle()
  const notices = readFileSync(join(root, 'dist', THIRD_PARTY_NOTICES_FILE), 'utf8')
  assert.match(notices, /fixture 1\.0\.0[\s\S]*Test license text/)
  assert.match(notices, /Additional attribution for adapted source/)
  assert.doesNotMatch(notices, /Storybook manager UI \(sb-manager/)
  await assert.rejects(bundle([{
    name: 'truncate-notices', enforce: 'post',
    generateBundle(_options, files) { files[THIRD_PARTY_NOTICES_FILE].source = 'THIRD-PARTY SOFTWARE NOTICES' },
  }]), /THIRD_PARTY_NOTICES.*不符/)
  writeFileSync(join(moduleDir, 'LICENSE'), ' ')
  await assert.rejects(bundle(), /缺少授權全文/)
  console.log('✓ 下游 Vite 實物：未打包不誤擋、未知義務與空授權檔被擋、完整聲明讀回、產物遭截短被擋')
} finally {
  rmSync(root, { recursive: true, force: true })
}

runGateSelftestMeta(GATE)
