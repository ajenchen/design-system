#!/usr/bin/env node
// @gate-contract
//   保證: clean-install-safety 讀取 release BOM，清單增減時仍逐包檢查全部安裝腳本。
//   紅: 真實清單有錯、漏掉任一出貨套件或腳本、誤擋清單外套件、只因閘崩潰而紅。
//   綠: 真實清單和隔離對照皆符合預期。只寫暫存目錄，不改工作區的 package.json。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { runGateBaseline } from '../../../lib/gate-selftest-meta.mjs'
import { RELEASE_PACKAGE_NAMES, RELEASE_PUBLISH_ORDER } from '../../../release-bom-contract.mjs'

const GATE_ARGS = ['scripts/gates/static/check-clean-install-safety.mjs', '--check']
const [gate] = GATE_ARGS
const run = (cwd) => spawnSync(process.execPath, ['--', ...GATE_ARGS], { cwd, encoding: 'utf8' })
// CI 只跑這一支:真實原始碼的判定由下面這一次負責,閘的原文輸出照印
runGateBaseline(GATE_ARGS.slice())
assert.deepEqual([...RELEASE_PUBLISH_ORDER].sort(), [...RELEASE_PACKAGE_NAMES].sort())

const root = mkdtempSync(join(tmpdir(), 'clean-install-'))
try {
  mkdirSync(join(root, dirname(gate)), { recursive: true })
  copyFileSync(gate, join(root, gate))
  const setTrain = (names) => writeFileSync(join(root, 'scripts/release-bom-contract.mjs'),
    `export const RELEASE_PACKAGE_NAMES = ${JSON.stringify(names)}\n`)
  const next = '@fixture/new-package'
  const names = [...RELEASE_PACKAGE_NAMES, next]
  const manifest = (name, scripts) => {
    const dir = join(root, 'packages', name.split('/').at(-1))
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, scripts }))
  }
  // 鎖檔那一段的乾淨基準:沒有 overrides
  const json = (file, value) => writeFileSync(join(root, file), JSON.stringify(value))
  json('package.json', {})
  json('package-lock.json', { packages: {} })
  setTrain(names)
  for (const hook of ['preinstall', 'install', 'postinstall']) {
    for (const name of names) manifest(name, { [hook]: 'probe' })
    const red = run(root)
    assert.equal(red.status, 1, red.stderr)
    for (const name of names) {
      const line = red.stderr.split('\n').find((s) => s.includes(`${name}(`))
      assert.ok(line?.includes(`${hook}="probe"`), `漏檢 ${name} ${hook}\n${red.stderr}`)
    }
  }
  setTrain([next])
  manifest(next, { prepare: 'pack' })
  const green = run(root)
  assert.equal(green.status, 0, green.stderr)
  // overrides 壓掉工作區自己的範圍:鎖檔沒有那一筆 → 紅;有 → 綠(npm 10 的 npm ci 要它)
  json('package.json', { overrides: { dep: '~6.0.3' } })
  const lock = (nested) => json('package-lock.json', { packages: {
    'apps/x': { devDependencies: { dep: '^5.7.0' } }, 'node_modules/dep': { version: '6.0.3' },
    ...(nested && { 'apps/x/node_modules/dep': { version: nested } }),
  } })
  for (const nested of [null, '5.6.0']) {
    lock(nested)
    const red = run(root)
    assert.equal(red.status, 1, red.stdout)
    assert.ok(red.stderr.includes('apps/x 宣告 dep@^5.7.0'), red.stderr)
  }
  lock('5.9.3')
  const locked = run(root)
  assert.equal(locked.status, 0, locked.stderr)
  console.log('✓ clean-install-safety 鎖檔缺工作區那一筆或版本不在範圍內會紅,補上即綠')
  console.log('✓ clean-install-safety 出貨套件及新增套件均抓到三種安裝腳本，清單外與打包腳本不誤擋')
} finally {
  rmSync(root, { recursive: true, force: true })
}
