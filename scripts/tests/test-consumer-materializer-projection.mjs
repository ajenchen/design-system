#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「想得出任何一種情境,就是代理,換成直接量那個性質。」 sha:9b2e8a1a6b26
// (要保證的性質是「上一版的消費端驗證收得下出貨的 materializers」:直接拿這一版出貨的驗證實跑投影結果,不以「欄位名在表上」代替。)
// 消費端 manifest 的 materializers 投影(BL-533 upcompat 非必修,0.1.0-beta.166;前身 BL-532 只投影 hookViews)。
// 讀這份 manifest 的是消費端「已安裝的上一版」refresh-fork-launchers.mjs,它對五組每一項都做封閉比對(validateProviderMaterializers);
// providers.json 多一個 DS 自己才讀的欄位而沒投影掉,消費端就升不上來(0.1.0-beta.164 的 asyncHandlerField 事故,只發生在 hookViews)。
// 兩面:
//   · 五組每一項都加一個 DS 自己才讀的欄位 → 投影後全部拿掉,結果 = 乾淨來源的投影,消費端驗證收得下;
//   · 對照組:不投影(原樣)→ 消費端驗證在第一個多了欄位的那一項紅。
//   · 表 = 驗證的封閉比對:每一組每一項多一個欄位都紅、表上每個 engine 現行來源都有用到(沒有死登記)。
//   · 表上沒有的組或 engine → 投影丟錯指名,不默默放行、也不默默拿掉。
//   · 現行 providers.json 的投影 = build-fork-governance.mjs 寫進 fork/manifest.json 的那份(逐字,含順序)。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { CONSUMER_MATERIALIZER_KEYS, projectConsumerMaterializers, validateProviderMaterializers } from '../refresh-fork-launchers.mjs'

const ROOT = new URL('../../', import.meta.url)
const readJson = (path) => JSON.parse(readFileSync(new URL(path, ROOT), 'utf8'))
const source = readJson('packages/governance/canonical/providers.json').canonical.materializers
const withInternalField = () => {
  const catalog = structuredClone(source)
  for (const group of Object.keys(catalog)) for (const id of Object.keys(catalog[group])) catalog[group][id].dsOnlyGeneratorHint = 'generator-only'
  return catalog
}

test('internal field in every group → projection drops it, equals the clean projection, consumer validator accepts', () => {
  const projected = projectConsumerMaterializers(withInternalField())
  assert.deepEqual(projected, projectConsumerMaterializers(source))
  assert.doesNotMatch(JSON.stringify(projected), /dsOnlyGeneratorHint/)
  assert.doesNotThrow(() => validateProviderMaterializers(structuredClone(projected)))
})

test('control: without projection the consumer validator stops at the first leaked field', () => {
  assert.throws(() => validateProviderMaterializers(withInternalField()), /provider materializers\.instructionViews\.[a-z0-9-]+ has an open or incomplete shape/)
})

test('table = validator closed shape: one extra key on any item is red, and every table engine is used by the source', () => {
  const projected = projectConsumerMaterializers(source)
  for (const [group, engines] of Object.entries(CONSUMER_MATERIALIZER_KEYS)) {
    const used = new Set(Object.values(projected[group] || {}).map((item) => item.engine))
    assert.deepEqual([...used].sort(), Object.keys(engines).sort(), `${group}: table engines ≠ engines in providers.json`)
    for (const id of Object.keys(projected[group])) {
      const broken = structuredClone(projected)
      broken[group][id].extraConsumerKey = 'x'
      assert.throws(() => validateProviderMaterializers(broken), new RegExp(`\\.${group}\\.${id} `), `${group}.${id} accepted an extra key`)
    }
  }
})

test('unknown group or engine → projection throws and names it', () => {
  assert.throws(() => projectConsumerMaterializers({ ...structuredClone(source), agentViews: {} }), /\.agentViews: group has no consumer manifest projection/)
  const unknownEngine = structuredClone(source)
  unknownEngine.skillViews['agent-skills-directory-v1'].engine = 'skill-directory-v2'
  assert.throws(() => projectConsumerMaterializers(unknownEngine), /\.skillViews\.agent-skills-directory-v1: engine skill-directory-v2 has no consumer manifest projection/)
})

test('shipped fork manifest materializers = projection of the current providers.json (byte-for-byte, order included)', () => {
  const manifest = readJson('packages/design-system/ds-canonical/fork/manifest.json')
  assert.equal(JSON.stringify(manifest.materializers), JSON.stringify(projectConsumerMaterializers(source)))
})
