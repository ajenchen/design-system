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
import { RELEASE_PACKAGE_NAMES, RELEASE_PUBLISH_ORDER } from '../../../release-bom-contract.mjs'

const gate = 'scripts/gates/static/check-clean-install-safety.mjs'
const run = (cwd) => spawnSync(process.execPath, ['--', gate, '--check'], { cwd, encoding: 'utf8' })
const baseline = run()
assert.equal(baseline.status, 0, baseline.stderr)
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
  console.log('✓ clean-install-safety 出貨套件及新增套件均抓到三種安裝腳本，清單外與打包腳本不誤擋')
} finally {
  rmSync(root, { recursive: true, force: true })
}
