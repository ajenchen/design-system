// BL-NEW-4(0.1.0-beta.167):控制面寫入 hook 在合約不合規時不再自鎖 —— 判「套用這次寫入之後」的合約。
// 錨例(2026-12-15,hooks 包):providers.json 先加了 schema 還不認得的 runtime.effortLabels,之後改 schema 補欄位、
// 改回 providers.json 的 Edit 全被 GOV-CONTRACT-001 擋(磁碟上那份合約不合規 → 什麼寫入都擋),只能 git stash 解。
// 兩面:修正那份正本的寫入 → 放行;寫別的檔、讓不合規變多(任一組 ruleId / kind / 檔的條數變多,或多出新的一組)或沒變少 → 照擋;
// 寫生成檔照擋。分組只到 ruleId / kind / 檔(hook-api.mjs violationWeights):同一組裡修掉兩條、換進一條別的錯,該組條數沒變多、
// 總數變少 → 放行(本檔不另判組內換了哪一種錯)。
// 對照組:evaluateHook 傳 diskOnlyContract: true(只看磁碟的舊判法)→ 三筆修正的寫入也被擋 = 錨例重現。
// (改用參數,不再用環境變數指到舊版 hook-api.mjs 再動態載入 —— harness 來源清單禁動態載入。)
import assert from 'node:assert/strict'
import { cp, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import test from 'node:test'
import { evaluateHook } from '../src/hook-api.mjs'
import { cleanup, makeRepository } from './helpers.mjs'

const BAD_FIELD = 'effortLabelsDraft'

async function brokenRepository(t, { badFields = [BAD_FIELD] } = {}) {
  const repoRoot = await makeRepository()
  t.after(() => cleanup(repoRoot))
  const canonical = resolve(repoRoot, 'canonical')
  await cp(resolve(import.meta.dirname, '../canonical'), canonical, { recursive: true })
  const providersPath = resolve(canonical, 'providers.json')
  const clean = await readFile(providersPath, 'utf8')
  const registry = JSON.parse(clean)
  const claude = registry.providers.find((provider) => provider.id === 'claude')
  for (const field of badFields) claude.runtime[field] = { 低: 'low' }
  const broken = `${JSON.stringify(registry, null, 2)}\n`
  await writeFile(providersPath, broken)
  return { repoRoot, manifestPath: resolve(canonical, 'manifest.json'), providersPath, schemaPath: resolve(canonical, 'schemas/providers.schema.json'), clean, broken }
}

const edit = (filePath, oldString, newString) => ({
  hook_event_name: 'PreToolUse',
  tool_name: 'Edit',
  tool_input: { file_path: filePath, old_string: oldString, new_string: newString, replace_all: false },
})
const write = (filePath, content) => ({ hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: filePath, content } })

const failing = (evaluated) => evaluated.result.diagnostics.filter((item) => ['FAIL', 'BLOCK', 'ERROR'].includes(item.outcome))
const kinds = (evaluated) => failing(evaluated).map((item) => item.evidence.kind)

test('錨例前提:磁碟上的 providers.json 多一個 schema 不認得的欄位 → 寫別的檔照擋(合約壞了不放行無關寫入)', async (t) => {
  const fixture = await brokenRepository(t)
  const unrelated = await evaluateHook({ provider: 'claude', repoRoot: fixture.repoRoot, manifestPath: fixture.manifestPath, input: write('src/allowed.ts', 'export const allowed = true\n') })
  assert.equal(unrelated.exitCode, 2)
  assert.ok(kinds(unrelated).includes('schema-validation-failed'), JSON.stringify(kinds(unrelated)))
})

// 三筆「修正那份合約」的寫入:正常格放行,對照組(diskOnlyContract)照擋 —— 兩邊用同一份夾具與輸入。
const FIXING_WRITES = {
  revertProviders: { badFields: [BAD_FIELD], input: async (fixture) => write(fixture.providersPath, fixture.clean) },
  patchSchema: {
    badFields: [BAD_FIELD],
    input: async (fixture) => {
      const schema = await readFile(fixture.schemaPath, 'utf8')
      const anchor = '"effortLabels": {'
      assert.equal(schema.split(anchor).length, 2, 'schema 裡 effortLabels 恰好一處(錨點)')
      return edit(fixture.schemaPath, anchor, `"${BAD_FIELD}": { "type": "object" },\n        ${anchor}`)
    },
  },
  dropOneOfTwo: {
    badFields: [BAD_FIELD, `${BAD_FIELD}2`],
    input: async (fixture) => {
      const registry = JSON.parse(fixture.broken)
      delete registry.providers.find((provider) => provider.id === 'claude').runtime[`${BAD_FIELD}2`]
      return write(fixture.providersPath, `${JSON.stringify(registry, null, 2)}\n`)
    },
  },
}
async function evaluateFixingWrite(t, name, extra = {}) {
  const { badFields, input } = FIXING_WRITES[name]
  const fixture = await brokenRepository(t, { badFields })
  return evaluateHook({ provider: 'claude', repoRoot: fixture.repoRoot, manifestPath: fixture.manifestPath, input: await input(fixture), ...extra })
}

test('修正那份正本:改回 providers.json(拿掉多的欄位)→ 放行', async (t) => {
  const evaluated = await evaluateFixingWrite(t, 'revertProviders')
  assert.equal(evaluated.exitCode, 0, JSON.stringify(failing(evaluated)))
})

test('修正那份 schema:providers.schema.json 補上那個欄位(Edit)→ 放行', async (t) => {
  const evaluated = await evaluateFixingWrite(t, 'patchSchema')
  assert.equal(evaluated.exitCode, 0, JSON.stringify(failing(evaluated)))
})

test('不合規只減不增:兩個多的欄位拿掉一個 → 放行,剩下的照實附上(info,不擋)', async (t) => {
  const evaluated = await evaluateFixingWrite(t, 'dropOneOfTwo')
  assert.equal(evaluated.exitCode, 0, JSON.stringify(failing(evaluated)))
  assert.ok(evaluated.result.diagnostics.some((item) => item.outcome === 'PASS' && /Still failing after this write/.test(item.message) && item.evidence.kind === 'schema-validation-failed'))
})

test('對照組:只看磁碟的舊判法(diskOnlyContract)→ 上面三筆修正的寫入全被擋 = 錨例重現', async (t) => {
  for (const name of Object.keys(FIXING_WRITES)) {
    const evaluated = await evaluateFixingWrite(t, name, { diskOnlyContract: true })
    assert.equal(evaluated.exitCode, 2, name)
    assert.ok(kinds(evaluated).includes('schema-validation-failed'), `${name}:${JSON.stringify(kinds(evaluated))}`)
  }
})

test('對照:寫入讓不合規變多(再多加一個欄位)→ 照擋;不合規沒變(改同檔別處)→ 照擋', async (t) => {
  const fixture = await brokenRepository(t)
  const registry = JSON.parse(fixture.broken)
  registry.providers.find((provider) => provider.id === 'claude').runtime[`${BAD_FIELD}2`] = {}
  const worse = await evaluateHook({ provider: 'claude', repoRoot: fixture.repoRoot, manifestPath: fixture.manifestPath, input: write(fixture.providersPath, `${JSON.stringify(registry, null, 2)}\n`) })
  assert.equal(worse.exitCode, 2)
  const same = await evaluateHook({ provider: 'claude', repoRoot: fixture.repoRoot, manifestPath: fixture.manifestPath, input: write(fixture.providersPath, fixture.broken.replace('\n}\n', '\n}\n\n')) })
  assert.equal(same.exitCode, 2)
})

test('對照:修好合約的同一筆寫入不能順便放過別的檔;寫入後合約修好了,寫生成檔照擋', async (t) => {
  const fixture = await brokenRepository(t)
  // 一筆 Write 只寫一個檔:寫生成檔(合約仍是壞的)→ 擋
  const generated = await evaluateHook({ provider: 'claude', repoRoot: fixture.repoRoot, manifestPath: fixture.manifestPath, input: write('governance/generated/control-plane.json', '{}\n') })
  assert.equal(generated.exitCode, 2)
  // 合約在磁碟上修好之後,寫生成檔仍照 GOV-GENERATED-001 擋(一般流程沒被這次的放行改到)
  await writeFile(fixture.providersPath, fixture.clean)
  const afterFix = await evaluateHook({ provider: 'claude', repoRoot: fixture.repoRoot, manifestPath: fixture.manifestPath, input: write('governance/generated/control-plane.json', '{}\n') })
  assert.equal(afterFix.exitCode, 2)
  assert.deepEqual(kinds(afterFix), ['generated-artifact-write'])
})

test('讀不出寫入內容(Edit 的 old_string 不在檔裡)→ 照擋(fail closed)', async (t) => {
  const fixture = await brokenRepository(t)
  const evaluated = await evaluateHook({ provider: 'claude', repoRoot: fixture.repoRoot, manifestPath: fixture.manifestPath, input: edit(fixture.providersPath, '"這一段不在檔裡"', '""') })
  assert.equal(evaluated.exitCode, 2)
})
