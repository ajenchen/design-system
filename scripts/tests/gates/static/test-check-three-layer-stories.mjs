#!/usr/bin/env node
// @gate-contract
//   保證: 對真實全庫只讀。以暫存樣本逐一驗證主規格及三層對應。
//   紅: 任一負例未指名缺檔，或正例未通過，exit 1。
//   綠: 全庫與正反例都得到預期結果，exit 0。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runGateBaseline } from '../../../lib/gate-selftest-meta.mjs'

const GATE_ARGS = ['scripts/gates/static/check-three-layer-stories.mjs', '--check']
const gate = fileURLToPath(new URL('../../../gates/static/check-three-layer-stories.mjs', import.meta.url))
function check(cwd, missing = '') {
  const r = spawnSync(process.execPath, ['--', gate, '--check'], { cwd, encoding: 'utf8' })
  assert.ifError(r.error)
  assert.equal(r.status, missing ? 1 : 0, r.stdout + r.stderr)
  if (missing) assert.ok(r.stderr.includes(missing), r.stderr)
}

// CI 只跑這一支:真實原始碼的判定由下面這一次負責,閘的原文輸出照印
runGateBaseline(GATE_ARGS.slice())
const matrixFile = 'packages/design-system/src/story-governance/category-matrix.json'
const real = JSON.parse(readFileSync(matrixFile, 'utf8'))
const temp = mkdtempSync(join(tmpdir(), 'three-layers-'))
try {
  function sample(key, files, missing, internal = false, adjust = () => {}) {
    const cwd = join(temp, key)
    const dir = join(cwd, 'packages/design-system/src/components/Panel')
    mkdirSync(dir, { recursive: true })
    const fixture = structuredClone(real)
    adjust(fixture.categories)
    mkdirSync(join(cwd, 'packages/design-system/src/story-governance'), { recursive: true })
    writeFileSync(join(cwd, matrixFile), JSON.stringify(fixture))
    for (const f of files) {
      const md = ['---', 'component: Panel', 'internal: ' + internal, '---', '內文的例子不能改變分類', 'internal: true'].join('\n')
      writeFileSync(join(dir, f), f === 'panel.spec.md' ? md : '')
    }
    check(cwd, missing)
  }
  const stories = ['panel.stories.tsx', 'panel.anatomy.stories.tsx', 'panel.principles.stories.tsx']
  const all = ['panel.spec.md', ...stories]
  sample('complete', ['detail.spec.md', ...all])
  sample('internal', all.slice(0, 2), '', true)
  sample('missing-reference', [all[0], stories[2]], 'panel.stories.tsx', true)
  sample('matrix-controls-internal', all.slice(0, 2), 'panel.anatomy.stories.tsx', true, c => { c.internal.requiredStories = 'three-layer' })
  sample('missing-mode', all, 'component.requiredStories', false, c => { delete c.component.requiredStories })
  sample('unexpected-mode', all, 'internal.requiredStories', true, c => { c.internal.requiredStories = 'typo' })
  sample('public-cannot-bypass', all, 'component.requiredStories', false, c => { c.component.requiredStories = 'reference' })
  sample('no-spec', stories, '主規格')
  sample('ambiguous', ['notes.spec.md', 'info.spec.md', ...stories], '主規格不明')
  sample('only-spec', all.slice(0, 1), 'panel.stories.tsx')
  for (const story of stories) sample(story, all.map(f => f === story ? 'wrong-' + f : f), story)
} finally {
  rmSync(temp, { recursive: true, force: true })
}
console.log('✓ 主規格、三層同名、內部元件與補充文件的正反例通過')
